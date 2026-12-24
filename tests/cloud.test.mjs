import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import ts from "typescript";

const src=readFileSync(new URL("../app/api/analysis/route.ts",import.meta.url),"utf8");
const code=ts.transpileModule(src.replace('import { env } from "cloudflare:workers";','const env=globalThis.fakeSettings; const fetch=globalThis.mockFetch;'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const host="provider.test",model="demo",key="test-value-only";
const complete={CRC_LLM_ENABLED:"1",CRC_LLM_ENDPOINT:"https://provider.test/v1/chat/completions",CRC_LLM_API_KEY:key,CRC_LLM_MODEL:model};
let sequence=0;
const local="http://127.0.0.1:5193";
const sample={confirm:true,language:"zh",model,host,excerpts:["An attributed claim","The reply"]};
const valid={summary:[{text:"Claim and response",refs:[1,2]}],conflicts:[],checks:[{text:"Check primary evidence",refs:[1]}]};
const reply=content=>Response.json({choices:[{message:{content:JSON.stringify(content)}}]});
async function harness(conf,upstream=()=>reply(valid)){
 const calls=[];
 globalThis.fakeSettings=conf;
 globalThis.mockFetch=async(...args)=>{calls.push(args);return upstream(...args)};
 const route=await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64")+"#"+(++sequence));
 delete globalThis.fakeSettings;
 delete globalThis.mockFetch;
 const get=(origin=local)=>route.GET(new Request(origin+"/api/analysis"));
 const post=(input=sample,origin=local)=>route.POST(new Request(local+"/api/analysis",{method:"POST",headers:{"content-type":"application/json",origin},body:JSON.stringify(input)}));
 return {calls,get,post};
}
test("Default and explicit off stay offline even with provider fields and a forged POST",async()=>{
 for(const config of [{},{...complete,CRC_LLM_ENABLED:"0"},{...complete,CRC_LLM_ENABLED:"true"}]){
  const h=await harness(config);
  assert.deepEqual(await (await h.get()).json(),{state:"off"});
  assert.equal((await h.post()).status,403);
  assert.equal(h.calls.length,0);
 }
});
test("Incomplete configuration and invalid endpoints never reach the network",async()=>{
 for(const url of ["","http://provider.test/chat/completions","https://user@provider.test/chat/completions","https://localhost/chat/completions","https://127.0.0.1/chat/completions","https://provider.test/chat/completions?key=oops","https://provider.test/wrong"]){
  const h=await harness({...complete,CRC_LLM_ENDPOINT:url});
  assert.deepEqual(await (await h.get()).json(),{state:"incomplete"});
  assert.equal((await h.post()).status,403);
  assert.equal(h.calls.length,0);
 }
});
test("Metadata check has no model call and exposes neither secrets nor full URL",async()=>{
 const h=await harness(complete);
 assert.deepEqual(await (await h.get()).json(),{state:"configured",model,host});
 assert.equal((await h.get("https://app.test")).status,403);
 assert.equal(h.calls.length,0);
});
test("Requires same origin, fresh consent, matching target and bounded evidence",async()=>{
 const h=await harness(complete);
 assert.equal((await h.post(sample,"https://other.test")).status,403);
 for(const partial of [{confirm:false},{confirm:1},{host:"other.test"},{model:"new"},{excerpts:[]},{excerpts:[" "]},{excerpts:["a".repeat(1501)]},{excerpts:Array(9).fill("a")},{excerpts:[{text:"test"}]},{language:"fr"},{extra:"a".repeat(66000)}])
  assert.equal((await h.post({...sample,...partial})).status,400);
 assert.equal(h.calls.length,0);
});
test("Only reviewed excerpts reach a fixed endpoint. No creator or brand metadata, credentials or client override in the prompt",async()=>{
 const h=await harness(complete);
 const r=await h.post({...sample,language:"en",name:"private-name",image:"private-image",endpoint:"https://bad.test",brand:"private-brand"});
 assert.deepEqual(await r.json(),valid);
 assert.equal(h.calls.length,1);
 const [url,options]=h.calls[0];
 assert.equal(url,complete.CRC_LLM_ENDPOINT);
 assert.equal(options.headers.Authorization,"Bearer "+key);
 assert.equal(options.redirect,"error");
 assert.doesNotMatch(options.body,/private-|bad.test|test-value-only/);
 const prompt=JSON.parse(options.body);
 assert.match(prompt.messages[0].content,/in English/);
 assert.deepEqual(JSON.parse(prompt.messages[1].content),sample.excerpts.map((text,i)=>({text,id:i+1})));
});
test("Bad citations, missing sections, provider errors and secret echoes fail without exposing upstream text",async()=>{
 for(const fake of [()=>reply({}),()=>reply({...valid,summary:[{text:"ok",refs:[3]}]}),()=>reply({...valid,checks:[{text:key,refs:[1]}]}),()=>new Response(key,{status:401}),()=>{throw Error(key)}]){
  const h=await harness(complete,fake);
  const r=await h.post();
  assert.equal(r.status,502);
  assert.ok(!(await r.text()).includes(key));
  assert.equal(h.calls.length,1);
 }
});
test("Requests are rate limited with no retries",async()=>{
 const h=await harness(complete);
 for(let i=0;i<4;i++)assert.equal((await h.post()).status,200);
 assert.equal((await h.post()).status,429);
 assert.equal(h.calls.length,4);
});
