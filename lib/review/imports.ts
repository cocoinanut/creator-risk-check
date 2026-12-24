import {reviewCopy} from "./copy";
import {unzipSync,strFromU8} from "fflate";
import {link,makeEvidence,person,uid,roles, type Creator,type Row,type Semantic} from "./engine";
export const helper="http://127.0.0.1:5197";
const val=(x:unknown)=>typeof x==="string"?x.trim().slice(0,10000):typeof x==="number"&&Number.isFinite(x)?String(x):"";
async function native(path:string,data:Blob|string){
 const res=await fetch(helper+"/"+path,{method:"POST",headers:{"X-Review-Local":"1"},body:data,signal:AbortSignal.timeout(39000)});
 if(!res.ok) throw Error("本机服务暂不可用");
 return res.json();
}
export function csv(s:string){
 const rows:string[][]=[];let row:string[]=[],value="",quote=false;
 const delimiter=s.split(/\r?\n/)[0].includes("\t")?"\t":",";
 for(let i=0;i<=s.length;i++){
  const ch=s[i]??"\n";
  if(ch==='"'){if(quote&&s[i+1]==='"'){value+='"';i++}else quote=!quote}
  else if(!quote&&(ch===delimiter||ch==="\n")){
   row.push(value.trim());value="";
   if(ch==="\n"){rows.push(row);row=[]}
  }else if(ch!=="\r")value+=ch;
 }
 if(quote)throw Error("CSV 引号未闭合");
 return rows;
}
const english=reviewCopy("en");
const englishRoles=new Map(roles.map(role=>[english.tr(role).toLowerCase(),role]));
function table(cells:string[][],name:string):Row[]{
 const titles=(cells[0]||[]).map(v=>v?.toLowerCase().trim()||"");
 const find=(re:RegExp)=>titles.findIndex(v=>re.test(v));
 const col={text:find(/^(摘录|正文|原文|评论|内容|文案|文本|text|comment|excerpt|content)$/),event:find(/^(事件|事件名称|event)$/),
  role:find(/^(类型|来源类型|role|source type|type)$/),date:find(/^(日期|时间|date|发布时间)$/),url:find(/^(原文链接|链接|网址|url|link)$/),source:find(/^(来源|媒体|发布者|source|publisher)$/)};
 const header=Object.values(col).some(i=>i>=0);
 return cells.flatMap((row,i)=>{
  if((!i&&header)||!row.some(v=>v?.trim()))return [];
  const rawDate=row[col.date]||"";
  const date=/^\d{5}(\.\d+)?$/.test(rawDate)?new Date((Math.floor(+rawDate)-25569)*86400000).toISOString().slice(0,10):rawDate;
  const text=col.text>=0?row[col.text]:row.filter(Boolean).join(" · ");
  if(!text?.trim())return [];
  return [{source:name+" · 第 "+(i+1)+" 行",origin:row[col.source],date,url:row[col.url],role:englishRoles.get(row[col.role]?.trim().toLowerCase())||row[col.role],event:row[col.event],text}];
 });
}
function workbook(data:Uint8Array,name:string){
 let size=0;
 const files=unzipSync(data,{filter:f=>{
  if(!/^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/.test(f.name))return false;
  size+=f.originalSize;
  if(size>16000000)throw Error("工作表解压后过大，请拆分");
  return true;
 }});
 const xml=(f:Uint8Array)=>{
   const text=strFromU8(f);if(/<!DOCTYPE/i.test(text))throw Error("工作表格式不支持");
   const doc=new DOMParser().parseFromString(text,"application/xml");
   if(doc.querySelector("parsererror"))throw Error("工作表格式无法读取");return doc;
 };
 const shared=files["xl/sharedStrings.xml"]?[...xml(files["xl/sharedStrings.xml"]).querySelectorAll("si")].map(si=>si.textContent||""):[];
 return Object.entries(files).filter(([path])=>path.includes("worksheets/")).flatMap(([path,f])=>{
  const rows=[...xml(f).querySelectorAll("row")].map(r=>{
   const values:string[]=[];
   for(const c of r.querySelectorAll("c")){
    const letters=c.getAttribute("r")?.match(/^[A-Z]{1,3}/)?.[0]||"";
    const i=letters?[...letters].reduce((n,x)=>n*26+x.charCodeAt(0)-64,0)-1:values.length;
    if(i>512)continue;
    const v=c.querySelector("v")?.textContent||"";
    values[i]=c.getAttribute("t")==="s"?shared[+v]||"":c.getAttribute("t")==="inlineStr"?c.querySelector("is")?.textContent||"":v;
   }return values;
  });
  return table(rows,name+" · "+path.split("/").pop()!.replace(".xml",""));
 });
}
export function lines(text:string,source:string):Row[]{
 return text.split(/\r?\n/).map((text,i)=>({source:source+" · 第 "+(i+1)+" 行",text:text.trim()})).filter(x=>x.text);
}
export async function analyze(rows:Row[]){
 if(!rows.length)throw Error("未读取到内容，请检查表头或粘贴原文");
 if(rows.length>500||rows.some(r=>(r.text?.length||0)>10000))throw Error("请分批导入，每批最多 500 行，每行不超过 1 万字");
 let scores:Semantic[]=[];
 try{
  for(let i=0;i<rows.length;i+=200){
   const result=await native("classify",JSON.stringify(rows.slice(i,i+200).map(r=>r.text?.slice(0,500))));
   if(!Array.isArray(result)||result.length!==Math.min(200,rows.length-i))throw Error();
   scores.push(...result);
  }
 }catch{scores=[]}
 return {items:rows.map((r,i)=>makeEvidence(r,scores[i])),semantic:scores.length>0};
}
export function payload(input:unknown){
 const obj=input as Record<string,unknown>;
 if(!obj||typeof obj!=="object")throw Error("不支持此文件");
 const rows:Row[]=[];const images:Record<string,string>={};
 if(obj.kind==="creator-intake-v1"){
  const c=person(val(obj.name));
  if(!c.name||!link(obj.profile)||obj.consent!==true)throw Error("资料表缺少姓名、主页或同意确认");
  c.profile=link(obj.profile);c.tags=val(obj.tags);c.audience=val(obj.audience);
  if(/^\d+(\.\d+)?$/.test(val(obj.price)))c.price=val(obj.price);
  const add=(key:string,label:string)=>{if(val(obj[key]))rows.push({source:"达人自述 · "+label,role:"达人自述",origin:c.name,text:val(obj[key])})};
  for(const [k,label] of Object.entries({tags:"内容方向",audience:"受众说明",partnerships:"近期合作",response:"历史争议及回应",price:"报价（"+val(obj.currency)+"）",terms:"合作条件"}))add(k,label);
  if(!rows.length)rows.push({source:"达人自述",role:"达人自述",text:c.name+" "+c.profile});
  return {c,rows,currency:val(obj.currency),images};
 }
 if(obj.schemaVersion===2){
  const d=obj as {subject?:{name:string;url:string};retrieval?:{sources:Record<string,string>[]};humanReview?:{evidence:Record<string,string>[];sourceStates:Record<string,string>;notes:string;reason:string}};
  const c=person(val(d.subject?.name));
  if(!c.name)throw Error("缺少审核对象");
  c.profile=link(d.subject?.url);
  const rev=d.humanReview;
  for(const s of d.retrieval?.sources||[]){
    const state=rev?.sourceStates?.[s.id];
    if(state==="excluded")continue;
    rows.push({source:val(s.provider),url:link(s.url),date:val(s.publishedAt),text:[val(s.title),val(s.excerpt)].filter(Boolean).join(" · "),role:state==="claim"?"公开指称":state==="opinion"?"评论意见":"检索线索"});
  }
  for(const e of rev?.evidence||[])rows.push({source:"Live 补充资料",url:link(e.url),text:val(e.excerpt),event:val(e.event),role:roles[["original","independent","claim","opinion","repost","response","followup"].indexOf(e.role)]});
  for(const note of [rev?.notes,rev?.reason])if(val(note))rows.push({source:"上一轮审核意见",text:val(note),role:"评论意见"});
  if(!rows.length)rows.push({source:"Live 待查对象",url:c.profile,text:c.name});
  return {c,rows,currency:"",images};
 }
 throw Error("仅支持 Live v2 审核导出或达人回传表，请检查 JSON 文件");
}
export async function readMaterials(files:File[]){
 const rows:Row[]=[]; const images:Creator["images"]={};let warnings=0;
 for(const f of files){
  if(f.size>10*1024*1024)throw Error(f.name+" 超过 10 MB，请先拆分");
  if(/\.(png|jpe?g|webp)$/i.test(f.name)){
   const id=uid();
   const src=await new Promise<string>((resolve,reject)=>{const fr=new FileReader();fr.onload=()=>resolve(String(fr.result));fr.onerror=reject;fr.readAsDataURL(f)});
   if(!/^data:image\/(png|jpeg|webp);base64,/i.test(src))throw Error("只支持 PNG、JPG 或 WebP 截图");
   images[id]=src;
   let text="";
   try{text=val((await native("ocr",f) as {text:string}).text)}catch{/* Keep the image for manual entry. */}
   if(!text)warnings++;
   rows.push({source:f.name,attachment:id,text:text||"截图未识别，请查看原图并手动补录。"});
  }else if(/\.xlsx$/i.test(f.name))rows.push(...workbook(new Uint8Array(await f.arrayBuffer()),f.name));
  else if(/\.(csv|tsv|txt|md)$/i.test(f.name)){
   const buf=await f.arrayBuffer(); let text="";
   try{text=new TextDecoder("utf-8",{fatal:true}).decode(buf)}catch{text=new TextDecoder("gb18030").decode(buf)}
   rows.push(...(/\.(csv|tsv)$/i.test(f.name)?table(csv(text),f.name):lines(text,f.name)));
  }else throw Error("请使用 XLSX、CSV、TSV、TXT、MD 或图片。旧版 XLS 请另存为 XLSX。");
 }
 return {rows,images,warnings};
}
