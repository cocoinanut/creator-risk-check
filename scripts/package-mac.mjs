// Render the four static entry points from a local production build and bundle the same API logic for Node.
import ts from "typescript";
import {mkdir,cp,readFile,writeFile} from "node:fs/promises";
const out=".review-local/mac";
for(const dir of ["public","api","scripts",".review-local"])await mkdir(out+"/"+dir,{recursive:true});
for(const name of ["_next","favicon.svg","creator-intake.html"])await cp("dist/client/"+name,out+"/public/"+name,{recursive:true});
for(const route of ["home","review","live","evidence"]){
 const r=await fetch("http://127.0.0.1:5198/"+(route==="home"?"":route));
 const body=await r.text();
 if(!r.ok||!body.startsWith("<!DOCTYPE html>")||body.includes("seedy@sites.test"))throw Error(route);
 await writeFile(out+"/public/"+route+".html",body);
}
for(const [name,path] of Object.entries({analysis:"app/api/analysis/route.ts",search:"lib/live/search.ts",platforms:"lib/live/platforms.ts",route:"app/api/live/route.ts"})){
 const text=(await readFile(path,"utf8")).replace('import { env } from "cloudflare:workers";','const env=globalThis.reviewSettings;')
  .replace('"@/lib/live/search"','"./search.mjs"').replace('"@/lib/live/platforms"','"./platforms.mjs"').replace('"./search"','"./search.mjs"');
 const js=ts.transpileModule(text,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
 await writeFile(out+"/api/"+name+".mjs",js);
}
for(const f of ["scripts/standalone.mjs","scripts/review-local.mjs",".review-local/vision",".env.example","scripts/review-native.m"])await cp(f,out+"/"+f);
await cp("scripts/start-mac.command",out+"/Start Review Desk.command");
