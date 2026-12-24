
import {reviewCopy} from "@/lib/review/copy";
import {assess,dimensions,link,type Brief,type Creator,type Evidence} from "@/lib/review/engine";
export const ref=(c:Creator,e:Evidence)=>e.code||"E"+String(c.evidence.indexOf(e)+1).padStart(2,"0");
export function Compare({people,brief,choose}:{people:Creator[];brief:Brief;choose:(id:string)=>void}){
 const {tr,fit}=reviewCopy("en");
 const data=people.map(c=>({c,a:assess(c,brief)}));
 const rows:[string,(row:typeof data[number])=>string][]=[
  ["内容方向重合",({a})=>fit(a.topics)],["目标受众重合",({a})=>fit(a.audience)],
  ["报价",({c})=>c.price?brief.currency+" "+c.price:"Missing"],["预算",({a})=>tr(a.budget)],
  ["已核查 / 可用材料",({a})=>a.verified.length+" / "+a.valid.length],
  ["品牌关注词",({a})=>a.alerts.map(t=>t.word).join(", ")||tr(a.valid.length?"未命中，不代表安全":"暂无资料")],
  ["多来源事件",({a})=>String(a.events.filter(g=>g.origins>=2).length)],
  ["不同说法",({a})=>String(a.events.filter(g=>g.dispute).length)],
  ["优先补查",({a})=>tr(a.summary)],["合作判断",({a,c})=>(a.ready?"":"Draft · ")+tr(c.decision)],["附加条件",({c})=>c.conditions||"Not provided"]];
 return <div className="rc-card"><h2>{"Compare creators"}</h2><p>{"All creators share one brief and currency. Tags match exactly. Missing evidence carries no numerical risk score."}</p>
 {people.length<2&&<p className="rc-warn">{"Add another creator to compare them side by side."}</p>}
 <div className="rc-scroll"><table><thead><tr><th>{"Criteria"}</th>{data.map(({c})=><th key={c.id}><button onClick={()=>choose(c.id)}>{c.name} ↗</button></th>)}</tr></thead><tbody>{rows.map(([key,render])=><tr key={key}><th>{tr(key)}</th>{data.map(row=><td key={row.c.id}>{render(row)}</td>)}</tr>)}</tbody></table></div></div>
}
export function Report({c,b,demo}:{c:Creator;b:Brief;demo:boolean}){
 const {tr,fit,source,excerpt}=reviewCopy("en");
 const a=assess(c,b);
 return <section id="review-report" className="rc-card rc-report">
   <small>CREATOR RISK CHECK　/　{demo?"Fictional example · ":""}{new Date().toLocaleDateString("en-US")}　/　{tr(a.ready?"已记录人工判断":"草稿 · 待复核")}</small>
   <h1>{c.name||"Unnamed creator"}{" · Partnership review"}</h1>
   <p>{[b.brand,b.campaign].filter(Boolean).join(" · ")||"Brand and campaign missing"}</p>
   {link(c.profile)&&<a href={link(c.profile)} target="_blank" rel="noreferrer">{c.profile}</a>}
   <div className="rc-box"><strong>{tr(a.ready?"人工判断":"拟议判断（草稿）")}　{tr(c.decision)}</strong>
    <p>{c.reason||"No rationale recorded yet."}</p><p>{"Partnership conditions　"}{c.conditions||"Not provided"}</p><p>{"Identity check　"}{c.owner||"Unverified"}</p></div>
   <p>{`Included: ${a.valid.length} · Verified: ${a.verified.length} · Excluded: ${c.evidence.length-a.valid.length}. `}{tr(a.summary)}</p>
   <h2>{"01　Campaign fit"}</h2>
   <p>{"Campaign goals　"}{b.goal||"Not provided"}</p>
   <p>{"Content topics　"}{c.tags||"Missing"}{"　/　Target "}{b.tags||"Not set"}{"　/　Overlap "}{fit(a.topics)}</p>
   <p>{"Audience　"}{c.audience||"Missing"}{"　/　Target "}{b.audience||"Not set"}{"　/　Overlap "}{fit(a.audience)}</p>
   <p>{"Budget "}{b.budget||"Missing"}{"　/　Quote "}{c.price||"Missing"} {b.currency}　／　{tr(a.budget)}</p>
   <p>{"Watch terms　"}{b.avoid||"Not set"}{"　/　Matches "}{a.alerts.map(x=>x.word+(" (")+x.rows.map(e=>ref(c,e)).join(", ")+(")")).join(", ")||"None"}{". Check the context of each match."}</p>
   <h2>{"02　Evidence across six categories"}</h2>
   {a.dimensionsSummary.map(d=><p key={tr(d.name)}><b>{tr(d.name)}</b>　{d.items.length?"Verified "+d.items.filter(e=>e.status==="已核查").length+" / "+d.items.length+"　"+d.items.map(e=>ref(c,e)).join(", "):"No evidence"}</p>)}
   <h2>{"03　Events and follow-up"}</h2>
   {!a.events.length&&<p>{"No events to display."}</p>}
   {a.events.map(g=><article key={g.items[0].id}><b>{g.items[0].event||tr(dimensions[g.items[0].topic])+" · "+excerpt(g.items[0]).slice(0,28)}</b>　{tr(g.label)} · {g.origins}{g.origins===1?" qualifying source · ":" qualifying sources · "}{tr(g.response?"有回应或整改材料":"未收录回应")}
    {g.items.map(e=><p key={e.id}>{e.date||"Date unknown"}　{ref(c,e)}　{tr(e.role)} · {tr(e.status)}　{excerpt(e).slice(0,120)}{e.text.length>120?"…":""}</p>)}</article>)}
   <h2>{"04　Next checks"}</h2>{a.gaps.map(g=><p key={g}>• {tr(g)}</p>)}{!a.gaps.length&&<p>{"Check contractual terms and evidence dates before making a final decision."}</p>}
   <h2>{"Appendix　Evidence index"}</h2>
   {a.valid.map(e=><article key={e.id}><b>{ref(c,e)}　{source(e.source)}</b>　{e.origin}　{tr(e.status)}　{tr(e.method)}
    <p>{excerpt(e)}</p>{e.note&&<p>{"Reviewer notes　"}{e.note}</p>}
    {link(e.url)&&<a href={link(e.url)} rel="noreferrer" target="_blank">{"Open original source"}</a>}
    {e.attachment&&<small>{"The original screenshot remains in the local workspace and is omitted from this report."}</small>}</article>)}
   <small>{"This report covers only the submitted evidence. Classification accuracy has not been calibrated. Source counts cannot establish facts, and missing data does not imply low risk."}</small>
 </section>
}
