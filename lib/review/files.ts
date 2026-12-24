import {reviewCopy} from "./copy";
import {z} from "zod";
import {link,roles,states, type Workspace} from "./engine";
const text=z.string().max(20000);
const id=z.string().uuid();
const ev=z.object({id,code:text.optional(),source:text,url:text.transform(link),date:text,text,role:text.refine(r=>roles.includes(r)),topic:z.number().int().min(0).max(7),event:text,status:text.refine(s=>states.includes(s)),note:text,method:text,origin:text,attachment:id.optional()});
const person=z.object({id,name:text,profile:text,tags:text,audience:text,price:text,owner:text,decision:text.refine(s=>["待复核","进入候选","有条件合作","暂缓合作"].includes(s)),reason:text,conditions:text,evidence:z.array(ev).max(5000),images:z.record(id,z.string().regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/))});
const schema=z.object({people:z.array(person).min(1).max(200),current:id,brief:z.object({brand:text,campaign:text,tags:text,audience:text,avoid:text,budget:text,currency:text,goal:text})});
// V2 backups use English labels. Keep the legacy internal codes so existing IndexedDB
// workspaces and V1 backups retain their decision and evidence semantics.
const {tr,source,excerpt}=reviewCopy("en");
const originalLabels=new Map([...states,...roles,"待复核","进入候选","有条件合作","暂缓合作","关键词","人工调整","待人工分类","本机语义模型"].map(v=>[tr(v),v]));
export function serializeBackup(w:Workspace){
 const people=w.people.map(c=>({...c,name:c.name==="候选人 1"?"Creator 1":c.name,decision:tr(c.decision),
   evidence:c.evidence.map(e=>({...e,text:excerpt(e),method:tr(e.method),role:tr(e.role),status:tr(e.status),source:source(e.source)}))}));
 return JSON.stringify({kind:"crc-workspace-v2",workspace:{...w,people}});
}
export function restore(raw:unknown,english=false):Workspace{
 if(english && raw && typeof raw==="object" && "people" in raw && Array.isArray(raw.people)){
  const legacy=(v:string)=>originalLabels.get(v)??v;
  raw={...raw,people:raw.people.map(c=>c&&Array.isArray(c.evidence)?{...c,decision:legacy(c.decision),
    evidence:c.evidence.map((e:Record<string,string>)=>e?{...e,role:legacy(e.role),status:legacy(e.status),method:legacy(e.method)}:e)}:c)};
 }
 const x=schema.safeParse(raw);
 if(!x.success||!x.data.people.some(p=>p.id===x.data.current)||new Set(x.data.people.map(p=>p.id)).size!==x.data.people.length)
  throw Error("无法识别此备份，未更改当前资料。");
 return x.data;
}
export function download(name:string,content:string,type="application/json"){
 const a=document.createElement("a");
 a.href=URL.createObjectURL(new Blob([content],{type:type+";charset=utf-8"}));
 a.download=name.replace(/[/\\:*?"<>|]/g,"-");a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
}
export function downloadReport(name:string){

 const section=document.querySelector("#review-report");
 if(!section)return;
 const copy=section.cloneNode(true) as HTMLElement;
 copy.querySelectorAll("button").forEach(n=>n.remove());
 download(name+"-partnership-review.html",'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Creator Risk Check · Partnership review</title><style>body{font:15px/1.8 system-ui;color:#18313a;max-width:870px;margin:36px auto;padding:0 22px;overflow-wrap:anywhere}h1,h2,h3,a,b{color:#125e52}h2{font-size:18px;border-top:1px solid #cbdad8;padding-top:18px;margin-top:24px}h3{font-size:16px}p{white-space:pre-wrap;margin:5px 0}small{color:#657785}article{break-inside:avoid;padding:12px 0;border-bottom:1px solid #e6eeec}span{margin-right:10px}section{margin-bottom:18px}a{text-decoration:underline}a[href^="https"]::after{content:" (" attr(href) ")";font-size:12px}strong{display:block}img{max-width:100%}</style><body>'+copy.outerHTML+'</body></html>',"text/html")
}
