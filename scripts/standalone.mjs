import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {resolve,extname,sep} from "node:path";
import {parseEnv} from "node:util";
const base=fileURLToPath(new URL("../",import.meta.url));
const root=resolve(base,"public");
const port=Number(process.env.REVIEW_PORT||5193);
const host="127.0.0.1:"+port;
const opt=process.argv[2];
const values=opt?parseEnv(await readFile(opt,"utf8")):{};
const allowed=/^(BRAVE_SEARCH_API_KEY|YOUTUBE_API_KEY|TIKTOK_(ACCESS_TOKEN|USERNAME|STATS)|DOUYIN_(ACCESS_TOKEN|OPEN_ID|PROFILE_URL)|META_(ACCESS_TOKEN|IG_USER_ID|GRAPH_VERSION)|XHS_(ACCESS_TOKEN|OPEN_ID|PROFILE_URL))$/;
globalThis.reviewSettings=Object.fromEntries(Object.entries(values).filter(([k])=>allowed.test(k)));
// Cloud review is opt-in only in the launch directory. Never inherit it from the legacy desktop fallback.
if (opt && resolve(opt) === resolve(base,".dev.vars")) {
  for(const key of ["CRC_LLM_ENABLED","CRC_LLM_ENDPOINT","CRC_LLM_MODEL","CRC_LLM_API_KEY"])
    if(values[key])globalThis.reviewSettings[key]=values[key];
}
const analysis=await import("../api/analysis.mjs");
const api=await import("../api/route.mjs");
const types={".css":"text/css",".svg":"image/svg+xml",".json":"application/json",".js":"text/javascript",".mjs":"text/javascript",".woff2":"font/woff2",".html":"text/html; charset=utf-8"};
const pages=new Map([["/","home"],["/review","review"],["/live","live"],["/evidence","evidence"]]);
const server=createServer(async(req,res)=>{
 const fail=(code)=>{res.writeHead(code);res.end()};
 try{
   if(req.headers.host!==host && req.headers.host!=="localhost:"+port)return fail(403);
   const origin="http://"+req.headers.host;
   const url=new URL(req.url,origin);
   if(url.origin!==origin)return fail(400);
   res.setHeader("X-Content-Type-Options","nosniff");
   res.setHeader("Cache-Control","no-store");
   const cloud=url.pathname==="/api/analysis";
   if(cloud||url.pathname==="/api/live"){
     if(cloud&&req.method==="POST"&&req.headers["content-type"]?.split(";")[0].trim()!=="application/json")return fail(415);
     if(req.method!=="GET"&&req.method!=="POST")return fail(405);
     if(req.method==="POST"&&req.headers.origin!==origin)return fail(403);
     const chunks=[];let size=0;
     for await(const chunk of req){size+=chunk.length;if(size>(cloud?65536:4096))return fail(413); chunks.push(chunk)}
     const request=new Request(url,{method:req.method,headers:{"content-type":req.headers["content-type"]||"",origin},
        body:req.method==="POST"?Buffer.concat(chunks):undefined});
     const answer=await (cloud?analysis:api)[req.method](request);
     res.writeHead(answer.status,Object.fromEntries(answer.headers));res.end(Buffer.from(await answer.arrayBuffer()));return;
   }
   if(!["GET","HEAD"].includes(req.method))return fail(405);
   const pathname=url.pathname.replace(/\/$/,"")||"/";
   const name=pages.get(pathname);
   const file=name?resolve(root,name+".html"):resolve(root,"."+decodeURIComponent(pathname));
   if(!file.startsWith(root+sep)||!Object.hasOwn(types,extname(file)))return fail(404);
   const data=await readFile(file);
   res.writeHead(200,{"content-type":types[extname(file)]});
   res.end(req.method==="HEAD"?undefined:data);
 }catch{fail(404)}
});
server.listen(port,"127.0.0.1",()=>console.log("Creator Risk Check · http://"+host+"/review"));
