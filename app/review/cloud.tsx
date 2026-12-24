"use client";
import {useEffect,useRef,useState} from "react";
import {Cloud,CloudOff,X,ArrowUpRight,ShieldCheck} from "lucide-react";

import type {Creator} from "@/lib/review/engine";
import {ref} from "./report";

type Config = {state:"configured";host:string;model:string} | {state:"loading"|"off"|"incomplete"|"unavailable"};
type Draft = {code:string;id:string;text:string};
type Result = Record<"summary"|"conflicts"|"checks", {text:string;refs:number[]}[]>;
const template="CRC_LLM_ENABLED=0\nCRC_LLM_ENDPOINT=\nCRC_LLM_MODEL=\nCRC_LLM_API_KEY=";

export function CloudAnalysis({creator}:{creator:Creator}) {
 const language = "en" as const;

 const dialog=useRef<HTMLDialogElement>(null);
 const [config,configure]=useState<Config>({state:"loading"});
 const [drafts,edit]=useState<Draft[]>([]);
 const [error,fail]=useState("");
 const [working,wait]=useState(false);
 const [result,show]=useState<Result|null>(null);
 const [consent,confirm]=useState(false);
 const [filter,search]=useState("");
 useEffect(()=>{
  const control=new AbortController();
  fetch("/api/analysis",{cache:"no-store",signal:AbortSignal.any([control.signal,AbortSignal.timeout(5000)])})
   .then(async r=>{if(!r.ok)throw Error();return r.json() as Promise<Config>})
   .then(c=>{if(!control.signal.aborted)configure(c)})
   .catch(()=>{if(!control.signal.aborted)configure({state:"unavailable"})});
  return ()=>control.abort();
 },[]);
 const enabled=config.state==="configured";
 const label={
  loading:"Loading",off:"Off",incomplete:"Check setup",
  configured:"Configured",unavailable:"Unavailable"
 }[config.state];
 const messages:Record<string,string>={
  invalid:"Check the excerpts and settings, then refresh and confirm again.",
  credentials:"Check your local key and model permissions.",
  rate:"Too many requests. Try again later.",
  timeout:"Request timed out. No automatic retry.",
  format:"Invalid response format or references. The result was discarded.",
  provider:"Analysis failed. Check the provider, model and local settings."
 };
 const available=creator.evidence.filter(e=>e.status!=="排除"&&e.text.trim()&&!drafts.some(d=>d.id===e.id));
 const matches=available.filter(e=>!filter||[ref(creator,e),e.text,e.event].join(" ").toLowerCase().includes(filter.toLowerCase()));
 function change(next:Draft[]){edit(next);confirm(false);show(null);fail("")}
 function close(){if(!working)dialog.current?.close()}
 const canSend=enabled&&drafts.length>0&&drafts.every(d=>d.text.trim())&&consent&&!working;
 async function analyze(){
  if(!canSend||config.state!=="configured")return;
  wait(true);fail("");show(null);confirm(false);
  try{
   const response=await fetch("/api/analysis",{
    method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(50000),
    body:JSON.stringify({confirm:true,host:config.host,model:config.model,language,excerpts:drafts.map(d=>d.text)})
   });
   const data=await response.json() as Result|{error:string};
   if("error" in data){fail(data.error);return}
   if(!response.ok){fail("provider");return}
   show(data);
  }catch(e){fail(e instanceof Error&&e.name==="TimeoutError"?"timeout":"provider")}
  finally{wait(false)}
 }
 return <>
  <button type="button" className="cloud-entry" onClick={()=>dialog.current?.showModal()}>
   {enabled?<Cloud size={16}/>:<CloudOff size={16}/>}
   {"Cloud analysis"}<span>{label}</span>
  </button>
  <dialog ref={dialog} className="cloud-panel" aria-labelledby="cloud-title"
    onCancel={e=>{if(working)e.preventDefault()}} onClose={()=>{change([]);search("")}}>
   <div className="cloud-bar"><h2 id="cloud-title">{"Cloud-assisted review"}</h2>
    <button type="button" disabled={working} onClick={close} aria-label={"Close"}><X size={19}/></button>
   </div>
   <div className="cloud-content">
    <div className="cloud-notice">
     <b><ShieldCheck size={17}/>{enabled?config.host+" · "+config.model:"Cloud analysis"+" · "+label}</b>
     <p>{enabled?"No automatic connection test is performed. Check the destination before each request.":
     "Preview excerpts on this device. No data will be sent to a model provider. Local review remains available."}</p>
    </div>
    <details className="cloud-setup"><summary>{"How to configure a model"}</summary>
     <p>{"To enable later, add these lines to .dev.vars in the extracted Mac app folder. Keep your key out of the browser and chat."}</p>
     <pre>{template}</pre>
     <p>{"Supply a trusted HTTPS URL ending in /chat/completions, model name and API key. Set the switch to 1, stop the old server and restart from the extracted folder. To disable, change it to 0 and restart."}</p>
    </details>
    <fieldset disabled={working}>
     <h3>{"Select evidence"} · {drafts.length} / 8</h3>
     <p>{"Only the text below and temporary reference numbers are shared as evidence. Remove personal and unrelated details. Edits leave originals intact."}</p>
     {available.length>10&&<input aria-label={"Find evidence"} placeholder={"Search by ID, event or text"} value={filter} onChange={e=>search(e.target.value)}/>}
     {available.length>0?<select value="" disabled={drafts.length>=8} aria-label={"Add excerpt"} onChange={ev=>{
      const e=available.find(x=>x.id===ev.target.value);if(!e)return;
      change([...drafts,{id:e.id,code:ref(creator,e),text:e.text.slice(0,1500)}]);search("");
     }}><option value="" disabled>{"Choose a record to preview…"}</option>
      {matches.slice(0,100).map(e=><option key={e.id} value={e.id}>{ref(creator,e)} · {e.text.slice(0,64)}</option>)}</select>:
      !drafts.length&&<p>{"Add some evidence first. Excluded records are hidden."}</p>}
     {drafts.map((d,i)=><div className="cloud-row" key={d.id}>
      <div><b>[{i+1}] {d.code}</b><small>{d.text.length} / 1500</small><button type="button" onClick={()=>change(drafts.filter(x=>x!==d))}>{"Remove"}</button></div>
      <textarea rows={3} aria-label={d.code} maxLength={1500} value={d.text} onChange={ev=>change(drafts.map(x=>x===d?{...d,text:ev.target.value}:x))}/>
      {(creator.evidence.find(e=>e.id===d.id)?.text.length||0)>1500&&<small>{"Initially limited to the first 1,500 characters."}</small>}
     </div>)}
     {enabled&&<label className="cloud-confirm"><input type="checkbox" checked={consent} onChange={e=>confirm(e.target.checked)}/>{"I am authorized to share these excerpts and approve this request to "}{config.host}{". Charges may apply."}</label>}
     <div className="cloud-send"><small>{"Draft only. Reports stay unchanged."}</small>
      <button type="button" className="solid" disabled={!canSend} onClick={analyze}>{working?"Analyzing…":"Send and analyze"}<ArrowUpRight size={14}/></button>
     </div>
    </fieldset>
    {error&&<p role="alert">{messages[error]||messages.provider}</p>}
    {result&&<div className="cloud-result" aria-live="polite">
     <h3>{"Model draft · Verify manually"}</h3>
     <p>{"Verify each citation against the excerpt numbers. Closing clears this draft."}</p>
     {(["summary","conflicts","checks"] as const).map((section,i)=><section key={section}>
      <b>{["Summary","Conflicting accounts","Next checks"][i]}</b>
      {result[section].map((row,k)=><p key={k}>{row.text} <strong>{row.refs.map(n=>"["+n+"]").join(" ")}</strong></p>)}
      {!result[section].length&&<p>{"No items returned."}</p>}
     </section>)}
    </div>}
   </div>
  </dialog>
 </>
}
