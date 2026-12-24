"use client";
import Link from "next/link";
import {useEffect,useState,useRef, type ReactNode} from "react";
import {ScanLine,Globe,Plus,FileUp,Download,UsersRound,Layers3,ClipboardList,FileText,Columns3,ChevronRight,ArrowUpRight,Trash2,FolderOpen,Check,Printer} from "lucide-react";
import {assess,suggestions,blank,person,roles,dimensions,states,link,type Workspace,type Creator,type Evidence,type Brief} from "@/lib/review/engine";
import {analyze,lines,payload,readMaterials,helper} from "@/lib/review/imports";
import {access} from "@/lib/review/store";
import {download,downloadReport,restore,serializeBackup} from "@/lib/review/files";

import {reviewCopy} from "@/lib/review/copy";
import {sample,displaySample} from "@/lib/review/sample";
import {Compare,Report,ref} from "./report";
import {CloudAnalysis} from "./cloud";
import "./review.css";
const tabs=["录入材料","事件核查","品牌适配","候选对比","审核报告"];
const icons=[Layers3,ClipboardList,FolderOpen,Columns3,FileText];
const login="review-handoff";
function Field({label,value,on,tip="",type="text",area=false}:{label:string;value:string;on:(v:string)=>void;tip?:string;type?:string;area?:boolean}){
 const {tr}=reviewCopy("en");
 return <label>{tr(label)}{area?<textarea placeholder={tr(tip)} rows={3} value={value} onChange={e=>on(e.target.value)}/>:<input type={type} min={type==="number"?0:undefined} step={type==="number"?"0.01":undefined} value={value} placeholder={tr(tip)} onChange={e=>on(type==="number"&&Number(e.target.value)<0?"":e.target.value)}/>}</label>
}
function Select({label,value,on,options}:{label:string;value:string;on:(s:string)=>void;options:string[]}){
 const {tr}=reviewCopy("en");
 return <label>{tr(label)}<select value={value} onChange={e=>on(e.target.value)}>{options.map(x=><option key={x} value={x}>{tr(x)}</option>)}</select></label>
}
function Card({title,desc,children}:{title:ReactNode;desc?:string;children:ReactNode}){
 const {tr}=reviewCopy("en");
 return <section className="rc-card"><h2>{typeof title==="string"?tr(title):title}</h2>{desc&&<p>{tr(desc)}</p>}{children}</section>
}
function Editor({e,c,patch,remove}:{c:Creator;e:Evidence;patch:(v:Partial<Evidence>)=>void;remove:()=>void}){
 const {tr,source,excerpt}=reviewCopy("en");
 return <details className="rc-entry" id={"ev-"+e.id}>
  <summary><span>{ref(c,e)}</span><div><b>{e.event||tr(dimensions[e.topic])}</b> <small>{e.date||"Date unknown"} · {tr(e.role)}</small><p>{excerpt(e).slice(0,135)}{e.text.length>135?"…":""}</p></div><span className={"flag f"+states.indexOf(e.status)}>{tr(e.status)}</span><ChevronRight size={15}/></summary>
  <div className="rc-editor"><small>{source(e.source)}{"　· Classification method　"}{tr(e.method)}</small>
  {/* Local data URLs must not pass through a remote image optimizer. */}
  {/* eslint-disable-next-line @next/next/no-img-element */}
  {e.attachment && c.images[e.attachment]&&<details><summary>{"View original screenshot"}</summary><img alt={"Locally imported evidence screenshot"} src={c.images[e.attachment]}/></details>}
  <Field label="Original text or excerpt" area value={excerpt(e)} on={text=>patch({text})}/>
  <div className="rc-pair">
  <label>{"Event name"}<input list="events" value={e.event} placeholder={"Choose an event or enter a new name"} onChange={v=>patch({event:v.target.value})}/></label>
  <Field label="Event date" type="date" value={e.date} on={date=>patch({date})}/>
  <Select label="Category" value={dimensions[e.topic]} on={s=>patch({topic:dimensions.indexOf(s),method:"人工调整"})} options={dimensions}/>
  <Select label="Source type" value={e.role} options={roles} on={role=>patch({role})}/>
  <Field label="Publisher or original source" tip="For reposts, name the original publisher" value={e.origin} on={origin=>patch({origin})}/>
  <Field label="Original URL" tip="https://" value={e.url} on={url=>patch({url})}/>
  </div>
  {e.url&&(link(e.url)?<a href={link(e.url)} target="_blank" rel="noreferrer">{"Open source ↗"}</a>:<small>{"Enter a full HTTPS URL."}</small>)}
  <Field label="Verification notes" tip="What did you verify? What remains uncertain?" value={e.note} on={note=>patch({note})}/>
  <div className="rc-actions"><Select label="Verification status" value={e.status} options={states} on={status=>patch({status})}/>
  <button className="danger" onClick={remove}><Trash2 size={14}/>{" Delete evidence"}</button></div></div>
 </details>
}
export default function Review(){
 
 const {tr,fit,excerpt}=reviewCopy("en");
 
 const [ws,set]=useState<Workspace|null>(null);
 const [tab,go]=useState(0),[paste,write]=useState(""),[msg,say]=useState(""),[busy,wait]=useState(false),[ready,available]=useState(false);
 const [saved,save]=useState("正在载入"),[filter,show]=useState("全部"),[demo,simulate]=useState(false);
 const [origin,setOrigin]=useState(""),[date,setDate]=useState(""),[event,setEvent]=useState("");
 const [incoming,handoff]=useState("");
 const seq=useRef(0);
 useEffect(()=>{
   let live=true;
   async function start(){
    const demoMode=new URLSearchParams(location.search).get("demo")==="1";
    let current:Workspace|undefined;
    let storage=true;
    if(!demoMode)try{current=await access();}catch{storage=false}
    if(!live)return;
    const seed=demoMode?sample():null;set(seed?displaySample(seed,seed,true):current||blank());simulate(demoMode);save(demoMode?"演示数据 · 不保存":storage?"保存在本浏览器":"存储不可用 · 请下载备份");
    if(!demoMode)try{handoff(sessionStorage.getItem(login)||"")}catch{}
    fetch(helper+"/status",{signal:AbortSignal.timeout(3000)}).then(r=>r.json()).then(x=>{if(live)available(!!(x as {local?:boolean}).local)}).catch(()=>{});
   }
   void start();return()=>{live=false};
 },[]);
 if(!ws)return <main className="rc-loading">{"Opening your local review desk…"}</main>;
 const w=ws,c=w.people.find(p=>p.id===w.current)!,b=w.brief,a=assess(c,b);
 function commit(next:Workspace){
   set(next);if(demo)return;
   const n=++seq.current;save("保存中…");
   access(next).then(()=>{if(n===seq.current)save("已保存至本浏览器")}).catch(()=>{if(n===seq.current)save("无法保存 · 请下载备份")});
 }
 function change(part:Partial<Creator>){commit({...w,people:w.people.map(p=>p.id===c.id?{...p,...part}:p)})}
 function brief(part:Partial<Brief>){commit({...w,brief:{...b,...part}})}
 function switchTo(id:string,nextTab=0){
  if(!discard())return;
  commit({...w,current:id});go(nextTab);reset();say("");
 }
 function reset(){write("");show("全部");setDate("");setOrigin("");setEvent("")}
 function discard(){return !paste.trim()||confirm("Switching creators will discard unsubmitted text. Continue?")}
 function add(){
  const name=prompt("Enter a creator name or handle")?.trim();if(!name||!discard())return;
  const p=person(name);commit({...w,people:[...w.people,p],current:p.id});go(0);reset();say("");
 }
 function remove(){
  if(!confirm(`Delete ${displayName(c)} and all local evidence? This cannot be undone.`))return;
  const people=w.people.filter(x=>x.id!==c.id);if(!people.length)people.push(person("候选人 1"));
  commit({...w,people,current:people[0].id});go(0);reset();say("");
 }
 function edit(e:Evidence,part:Partial<Evidence>){
  change({evidence:c.evidence.map(row=>row.id!==e.id?row:{...row,...part,
   ...(part.status===undefined&&part.note===undefined?{status:"待核查"}:{})})});
 }
 function erase(e:Evidence){
  if(!confirm("Delete this evidence and its screenshot?"))return;
  const images={...c.images};if(e.attachment)delete images[e.attachment];
  change({images,evidence:c.evidence.filter(r=>r.id!==e.id)});
 }
 async function run(task:()=>Promise<void>){
  wait(true);say("正在本机读取并分析材料…");
  try{await task()}catch(e){say(e instanceof Error?e.message:"文件读取失败，请检查格式。")}finally{wait(false)}
 }
 async function importRows(files?:File[]){
  if(files&&files.reduce((n,f)=>n+f.size,0)>40*1024*1024)throw Error("请分批导入，每批最多 40 MB");
  const source=files?await readMaterials(files):{rows:lines(paste,"粘贴材料").map(r=>({...r,url:link(origin),origin:link(origin)?new URL(link(origin)).hostname:origin,date,event})),images:{},warnings:0};
  const {items,semantic}=await analyze(source.rows);
  if(c.evidence.length+items.length>5000)throw Error("单人最多 5000 条，请先分档。");
  const key=(e:Evidence)=>[e.text,e.url,e.origin,e.date,e.event,e.attachment].join("\n");
  const seen=new Set(c.evidence.map(key));
  const unique=items.filter(e=>{if(seen.has(key(e)))return false;seen.add(key(e));return true});
  change({images:{...c.images,...source.images},evidence:[...c.evidence,...unique]});
  if(!files)reset();show("全部");
  say("已加入 "+unique.length+" 条，跳过 "+(items.length-unique.length)+" 条重复。"+(semantic?"已使用本机语义模型和关键词，分类请复核。":"语义服务不可用，仅用关键词分类。")+(source.warnings?"有 "+source.warnings+" 张截图需手动补录。":""));
 }
 async function importJSON(raw:string,fromLive=false){
   let input; try{input=JSON.parse(raw)}catch{throw Error("JSON 文件格式错误。")}
   if(input?.kind==="crc-workspace-v1"||input?.kind==="crc-workspace-v2"){
    const backup=restore(input.workspace,input.kind==="crc-workspace-v2");
    if(!confirm("Restoring replaces all creators and the current campaign brief. Have you saved your work?")){say("已取消恢复");return}
    commit(backup);go(0);reset();say("已恢复工作台备份。");return;
   }
   const bundle=payload(input);
   const {items}=await analyze(bundle.rows);
   const p=bundle.c;p.evidence=items;
   const mismatch=bundle.currency&&bundle.currency!==b.currency&&p.price;
   if(mismatch)p.price="";
   const empty=w.people.length===1&&["候选人 1","Creator 1"].includes(c.name)&&!c.evidence.length&&!c.price&&!c.owner&&!c.profile&&!c.reason&&!c.tags&&!c.audience&&!c.conditions&&c.decision==="待复核";
   const other=w.people.filter(o=>o.profile&&o.profile===p.profile);
   const target=other.length===1&&confirm(`${other[0].name} has the same profile. Append the evidence to that record? Cancel to create a separate profile.`)?other[0]:undefined;
   const merged=target?{...target,evidence:[...target.evidence,...p.evidence],tags:target.tags||p.tags,audience:target.audience||p.audience,price:target.price||p.price}:p;
   commit({...w,people:target?w.people.map(o=>o.id===target.id?merged:o):[...(empty?[]:w.people),p],current:merged.id});
   if(fromLive){sessionStorage.removeItem(login);handoff("")}
   reset();go(0);say("已导入 "+items.length+" 条材料，需重新核查。"+(mismatch?"报价币种与需求不一致，原报价保留在材料中，不参与直接对比。":""));
 }
 function backup(){download("creator-review-backup.json",serializeBackup(w))}
 const proposed=tab===1?suggestions(c):[];
 function join(x:Evidence,y:Evidence){
  const event=prompt("Check both excerpts, then enter a shared event name.",x.text.slice(0,28))?.trim();
  if(!event)return;
  change({evidence:c.evidence.map(e=>e===x||e===y?{...e,event,status:"待核查"}:e)});
  say("已归组。请确认来源是否独立，必要时修改事件名称拆分。");
 }
 const list=c.evidence.filter(e=>filter==="全部"||e.status===filter);
 const title="Creator Risk Check";
 const displayName=(p:Creator)=>p.name==="候选人 1"?"Creator 1":p.name;
 return <div className="rc-root">
  <header className="rc-header"><Link prefetch={false} href="/" className="rc-brand"><span><ScanLine size={21}/></span>{title}</Link>
  <div className="rc-actions"><a href="/live"><Globe size={16}/>{" Public search"}</a><button onClick={backup}><Download size={15}/>{" Back up"}</button></div></header>
  <main className="rc-main">
   <div className="rc-top"><div><small>PARTNERSHIP REVIEW</small><h1>{"Creator review desk"}</h1></div>
    <div className="rc-actions"><span className="rc-status"><i/>{tr(saved)}</span><a className="rc-btn" href={demo?"/review":"/review?demo=1"}>{tr(demo?"返回我的资料":"体验虚构案例")} <ArrowUpRight size={15}/></a></div>
   </div>
   {demo&&<div className="rc-warn">{"This example is fictional. Changes last for this demo only. Return to My workspace for real reviews."}</div>}
   {incoming&&<div className="rc-msg">{"A public search is ready to import."}<button onClick={()=>void run(()=>importJSON(incoming,true))} disabled={busy}>{"Import results →"}</button> <button onClick={()=>{handoff("");sessionStorage.removeItem(login)}}>{"Dismiss"}</button></div>}
   <fieldset disabled={busy} className="rc-layout">
    <aside className="rc-side">
     <div className="rc-side-title"><b><UsersRound size={16}/>{" Creators · "}{w.people.length}</b><button aria-label={"Add creator"} onClick={add}><Plus size={18}/></button></div>
     <div className="rc-roster">{w.people.map(p=><button key={p.id} className={p.id===c.id?"selected":""} onClick={()=>switchTo(p.id,tab===3?0:tab)}>
      <span>{(displayName(p)||"?").slice(0,1)}</span><div><b>{displayName(p)||"Untitled"}</b><small>{p.evidence.length}{p.evidence.length===1?" record · ":" records · "}{tr(assess(p,b).ready?p.decision:"待复核")}</small></div></button>)}</div>
     <button className="rc-add" onClick={add}><Plus size={15}/>{" Add creator"}</button>
     <div className="rc-transfer"><b>{"Collect and import"}</b><a href="/creator-intake.html" download={"creator-intake.html"}><Download size={15}/>{" Download creator form"}</a>
     <label className="rc-file"><FileUp size={15}/>{" Import form / JSON"}<input type="file" accept=".json" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f&&discard())void run(async()=>{if(f.size>200*1024*1024)throw Error("文件过大");await importJSON(await f.text())})}}/></label>
     <p>{"Import a completed form, a public search export or a local backup. The form works offline. Ask for screenshots separately."}</p></div>
     <div className="rc-local"><b>{tr(ready?"本机语义与 OCR 就绪":"本机基础模式")}</b><p>{tr(ready?"截图识别和基础分类在本机完成。":"可手动录入及规则分类。需使用 Mac 启动器开启识别。")}</p></div>
     <CloudAnalysis key={c.id} creator={c}/>
    </aside>
    <div className="rc-body">
     <nav>{tabs.map((t,i)=>{const Icon=icons[i];return <button key={i} aria-current={tab===i?"page":undefined} onClick={()=>{go(i);say("")}}><Icon size={16}/>{tr(t)}</button>})}</nav>
     {msg&&<div role="status" className="rc-msg">{tr(msg)}</div>}
     {tab===0&&<>
      <Card title="Creator profile"><div className="rc-pair"><Field label="Name or handle" value={displayName(c)} on={name=>change({name})}/><Field label="Public profile" value={c.profile} tip="https://" on={profile=>change({profile})}/></div>
       <div className="rc-actions rc-bottom"><small>{"Evidence and decisions are saved separately for each creator."}</small><button className="danger" onClick={remove}>{"Delete profile"}</button></div></Card>
      <Card title="Add evidence" desc="Each line becomes a separate lead. After import, check the text, adjust categories and group related records.">
       <label className="rc-drop"><FileUp size={24}/><b>{"Choose files or drop them here"}</b><small>{"Screenshots (PNG, JPG, WebP) · Excel (XLSX) · CSV / TSV · TXT / MD"}</small>
        <input aria-label={"Upload evidence"} type="file" accept=".png,.jpg,.jpeg,.webp,.xlsx,.csv,.tsv,.txt,.md" multiple onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value="";if(files.length)void run(()=>importRows(files))}}/></label>
       <div className="rc-actions rc-bottom"><small>{"Up to 10 MB per file and 500 rows per batch. Check OCR results against the original."}</small><button onClick={()=>download("evidence-template.csv","\ufeffDate,Event,Source,URL,Role,Text\r\n","text/csv")}>{"Download CSV template ↓"}</button></div>
       <textarea aria-label={"Paste evidence"} className="rc-paste" rows={4} value={paste} onChange={v=>write(v.target.value)} placeholder={"Paste posts, comments, public statements or interview excerpts…"}/>
       {paste&&<div className="rc-three"><Field label="Source or original URL" value={origin} on={setOrigin}/><Field label="Event name" value={event} on={setEvent}/><Field label="Publication date" type="date" value={date} on={setDate}/></div>}
       <div className="rc-actions rc-bottom"><small>{"Suggestions preserve the original text. Verify each claim before relying on it."}</small><button className="solid" disabled={!paste.trim()} onClick={()=>void run(()=>importRows())}>{"Analyze and add "}<ChevronRight size={15}/></button></div>
      </Card>
      <Card title={"Evidence library · "+c.evidence.length}>
       <div className="rc-actions rc-bottom"><select aria-label={"Filter evidence"} value={filter} onChange={e=>show(e.target.value)}>{["全部",...states].map(x=><option key={x} value={x}>{tr(x)}</option>)}</select><button onClick={()=>go(1)}>{"View timeline →"}</button></div>
       <datalist id="events">{[...new Set(c.evidence.map(e=>e.event).filter(Boolean))].map(t=><option key={t} value={t}/>)}</datalist>
       {!list.length&&<p>{"No matching records. Upload files, paste text or import public search results."}</p>}
       {list.map(e=><Editor key={e.id} c={c} e={e} patch={p=>edit(e,p)} remove={()=>erase(e)}/>)}
      </Card></>}
     {tab===1&&<>
      <Card title="Event timeline" desc="Events are ordered by earliest date. Use the same event name to group records. Unnamed records stay separate.">
       <div className="rc-stats">{[[a.events.length,"事件组"],[a.pending,"待核查"],[a.events.filter(g=>g.origins>=2).length,"多来源"],[a.events.filter(g=>g.dispute).length,"不同说法"]].map(([v,t])=><div key={t}><b>{v}</b>{tr(String(t))}</div>)}</div>
       <p>{"Counts include verified primary sources and independent reports with attribution and review notes. Duplicate publishers, URLs and excerpts count once. Source counts alone cannot establish what happened."}</p>
       {proposed.length>0&&<div className="rc-box"><h3>{"Possible matches"}</h3>
        <p>{"These excerpts share wording. Check the people and dates before grouping. Both originals will be kept."}</p>
        {proposed.map(({a:x,b:y})=><div className="rc-suggest" key={y.id}><p>{ref(c,x)}　{x.text.slice(0,90)}</p><p>{ref(c,y)}　{y.text.slice(0,90)}</p><button className="rc-btn" onClick={()=>join(x,y)}>{"Group records"}</button></div>)}
       </div>}
       {!a.events.length&&<button className="rc-btn" onClick={()=>go(0)}>{"Add evidence first"}</button>}
       {a.events.map(g=><article className="rc-group" key={g.items[0].id}><h3>{g.items[0].event||tr(dimensions[g.items[0].topic])+" · "+excerpt(g.items[0]).slice(0,28)}</h3><small>{tr(g.label)}　·　{g.origins}{g.origins===1?" qualifying source · ":" qualifying sources ·　"}{tr(g.response?"已收录回应或整改":"尚缺回应或整改")}</small>
        {g.items.map(e=><button className="rc-node" key={e.id} onClick={()=>{go(0);show("全部");setTimeout(()=>{const el=document.getElementById("ev-"+e.id) as HTMLDetailsElement;if(el){el.open=true;el.scrollIntoView({block:"center"})}},100)}}>
         <b>{e.date||"Date unknown"}</b><span>{ref(c,e)} · {tr(e.role)} · {tr(e.status)}<small>{excerpt(e).slice(0,180)}</small></span><ChevronRight size={16}/></button>)}</article>)}
      </Card>
      <Card title="Reviewer decision" desc="Document your checks and mark the supporting records in the evidence library. The report stays in draft until the review is complete.">
       <Field label="Identity verification" value={c.owner} on={owner=>change({owner})} tip="For example, verified profile links or a statement by the creator"/>
       <Select label="Decision" value={c.decision} options={["待复核","进入候选","有条件合作","暂缓合作"]} on={decision=>change({decision})}/>
       <Field label="Rationale" area value={c.reason} on={reason=>change({reason})} tip="Cite record IDs and explain any limitations"/>
       <Field label="Partnership conditions" area value={c.conditions} on={conditions=>change({conditions})} tip="For example, pre-publication review or clear sponsorship labels"/>
       <button className="solid" onClick={()=>go(4)}>{"View report"}</button>
      </Card></>}
     {tab===2&&<>
      <Card title="Campaign brief · All creators" desc="Separate content and audience tags with commas. Use one currency for all quotes. Currency conversion is unavailable.">
       <div className="rc-pair">{(["brand","campaign","tags","audience","avoid","budget"] as const).map((k,i)=><Field key={k} label={["品牌名称","活动名称","期望内容方向","目标受众","品牌关注词","单人预算上限"][i]} value={b[k]} tip={["","","数码、摄影","大学生、摄影爱好者","危险挑战、虚假广告",""][i]} type={k==="budget"?"number":"text"} on={v=>brief({[k]:v})}/>)}</div>
       <Select label="Currency" value={b.currency} options={["CNY","USD","EUR","GBP","HKD"]} on={currency=>{if(w.people.some(p=>p.price)||b.budget){if(!confirm("Changing currency clears the budget and all quotes to avoid incorrect conversions. Continue?"))return}commit({...w,brief:{...b,currency,budget:""},people:w.people.map(p=>({...p,price:""}))})}}/>
       <Field label="Campaign goals and deliverables" area value={b.goal} on={goal=>brief({goal})}/></Card>
      <Card title={<>{displayName(c)}{" · Creator details"}</>}><div className="rc-three"><Field label="Content topics" value={c.tags} on={tags=>change({tags})}/><Field label="Audience tags" value={c.audience} on={audience=>change({audience})}/><Field label={"Quote "+b.currency} value={c.price} type="number" on={price=>change({price})}/></div>
       <div className="rc-box"><h3>{"Fit summary"}</h3><p>{"Shared topics　"}{fit(a.topics)}　 · 　{"Shared audiences　"}{fit(a.audience)}</p><p>{"Budget　"}{tr(a.budget)}</p><p>{"Unmatched targets　"}{[...a.topics.missing,...a.audience.missing].join(", ")||"None"}</p>
       <p>{"Terms to review　"}{a.alerts.map(x=>x.word+" ("+x.rows.map(e=>ref(c,e)).join(", ")+")").join(", ")||"No matches or no terms set"}</p></div>
       <p>{"Comparison uses exact tags and submitted quotes. Watch terms may appear in denials or quotations. Assess the campaign goals separately."}</p>
       <button className="solid" onClick={()=>go(3)}>{"Compare all creators"}</button>
      </Card></>}
     {tab===3&&<Compare brief={b} people={w.people.map(p=>({...p,name:displayName(p)}))} choose={id=>switchTo(id,2)}/>}
     {tab===4&&<><div className="rc-actions rc-report-actions"><span>{a.ready?<><Check size={15}/>{" Decision recorded"}</>:"Draft · Available for review"}</span><button className="rc-btn" onClick={()=>window.print()}><Printer size={15}/>{" Print / PDF"}</button><button className="solid" onClick={()=>downloadReport(displayName(c))}><Download size={15}/>{" Export HTML report"}</button></div><Report c={{...c,name:displayName(c)}} b={b} demo={demo}/></>}
    </div>
   </fieldset>
  </main>
 </div>
}
