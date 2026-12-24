// Local image and semantic processing. Never listen outside loopback.
import {createServer} from "node:http";
import {spawn} from "node:child_process";
import {fileURLToPath} from "node:url";
const binary=fileURLToPath(new URL("../.review-local/vision",import.meta.url));
const origins=new Set(["5193","5196","5173"].flatMap(p=>["http://localhost:"+p,"http://127.0.0.1:"+p]));
let busy=false;
createServer(async(req,res)=>{
  const origin=req.headers.origin;
  const send=(status,data)=>{res.writeHead(status,{"content-type":"application/json","cache-control":"no-store"});res.end(data)};
  if(!origins.has(origin)||req.headers.host!=="127.0.0.1:5197") return send(403,"{}");
  res.setHeader("Access-Control-Allow-Origin",origin);
  res.setHeader("Access-Control-Allow-Headers","content-type,x-review-local");
  res.setHeader("Access-Control-Allow-Methods","GET,POST,OPTIONS");
  if(req.method==="OPTIONS") return send(204,"");
  if(req.url==="/status" && req.method==="GET") return send(200,'{"local":true}');
  if(req.method!=="POST"||!["/ocr","/classify"].includes(req.url)||req.headers["x-review-local"]!=="1") return send(400,"{}");
  if(busy) return send(429,"{}");
  const parts=[]; let size=0;
  try{
    for await(const chunk of req){size+=chunk.length;if(size>10*1024*1024) return send(413,"{}");parts.push(chunk)}
    if(busy) return send(429,"{}");
    busy=true;
    const child=spawn(binary,[req.url.slice(1)],{stdio:["pipe","pipe","ignore"],timeout:35000});
    const out=[];child.stdout.on("data",c=>out.push(c));child.stdin.on("error",()=>{});
    child.on("error",()=>{});child.on("close",code=>{busy=false;send(code===0?200:422,code===0?Buffer.concat(out):"{}")});
    child.stdin.end(Buffer.concat(parts));
  }catch{send(400,"{}")}
}).listen(5197,"127.0.0.1");
