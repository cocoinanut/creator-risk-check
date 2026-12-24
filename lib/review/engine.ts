export const dimensions = ["内容安全","争议与声誉","社区反馈","商业行为","账号可信度","活跃稳定性","回应与整改","背景资料"];
export const roles = ["原始材料","独立报道","公开指称","评论意见","转载","当事人回应","整改记录","达人自述","检索线索"];
export const states = ["待核查","已核查","排除"];
export type Evidence = {
 id:string; code?:string; source:string; url:string; date:string; text:string; role:string; topic:number; event:string;
 status:string; note:string; method:string; origin:string; attachment?:string;
};
export type Creator = {
 id:string; name:string; profile:string; tags:string; audience:string; price:string; owner:string;
 decision:string; reason:string; conditions:string; evidence:Evidence[]; images:Record<string,string>;
};
export type Brief={brand:string; campaign:string; tags:string; audience:string; avoid:string; budget:string; currency:string; goal:string};
export type Workspace={people:Creator[]; brief:Brief; current:string};
export type Row=Partial<Pick<Evidence,"source"|"url"|"date"|"text"|"role"|"event"|"attachment"|"origin">>;
export type Semantic={topic:number; distance:number; margin:number};
export function uid(){return crypto.randomUUID() as string}
export function person(name:string):Creator{return {id:uid(),name,profile:"",tags:"",audience:"",price:"",owner:"",decision:"待复核",reason:"",conditions:"",evidence:[],images:{}}}
export function blank():Workspace {
 const c=person("候选人 1");
 return {people:[c],current:c.id,brief:{brand:"",campaign:"",tags:"",audience:"",avoid:"",budget:"",currency:"CNY",goal:""}};
}
export function link(v:unknown){
 if(typeof v!=="string"||!v.trim()||v.length>2048)return "";
 try{const u=new URL(v); if(u.protocol!=="https:"||u.username||u.password)return "";
 u.hash=""; for(const key of [...u.searchParams.keys()])if(/^(utm_|igsh|si$|xsec_token|fbclid|access_token)/i.test(key))u.searchParams.delete(key);
 return u.href;
 }catch{return ""}
}
export function parseDate(v:string){
 const m=v.match(/(?:^|[^0-9])(20\d{2}|19\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})日?/);
 if(!m)return "";
 const iso=m[1]+"-"+m[2].padStart(2,"0")+"-"+m[3].padStart(2,"0");
 const ms=Date.parse(iso);
 return Number.isFinite(ms)&&new Date(ms).toISOString().slice(0,10)===iso?iso:"";
}
const signals=[
 /危险|伤害|暴力|霸凌|安全隐患|危险挑战|危险驾驶|unsafe|injur|violent|dangerous/i,
 /歧视|侮辱|引发争议|抵制|抄袭|侵权|造谣|道德争议|boycott|racis|plagiar|controvers|copyright/i,
 /评论区|投诉|差评|网暴|骚扰|恶评|粉丝不满|负面反馈|complaint|backlash|harass/i,
 /未披露|未标[注明]|隐瞒合作|广告|虚假宣传|夸大|带货|商单|售假|违约|诱导消费|sponsor|disclos|mislead|false claim/i,
 /刷粉|买粉|假粉|造假|冒名|冒充|伪造数据|机器人账号|fake follow|impersonat|inflated follower/i,
 /失联|停更|断更|延期|跳票|拖更|逾期|延迟交付|missed deadline|inactiv|delay/i,
 /澄清|道歉|致歉|整改|更正|下架|回应|辟谣|否认|apologi|corrected|clarif|remov|denied/i
];
export function classify(text:string, semantic?:Semantic){
 const topic=signals.findIndex(re=>re.test(text));
 const role=/转载|转发|repost|republish/i.test(text)?"转载":/整改|更正|已删除|已下架|撤回|corrected|removed/i.test(text)?"整改记录":/回应|道歉|致歉|声明|澄清|否认|response|apologi|denied/i.test(text)?"当事人回应":/据称|被指|涉嫌|曝料|爆料|疑似|传闻|alleged|accused/i.test(text)?"公开指称":/网友|评论区|粉丝留言|comment/i.test(text)?"评论意见":"检索线索";
 if(topic>=0)return {topic,role,method:"关键词"};
 if(semantic && semantic.topic>=0 && semantic.topic<7 && semantic.distance<0.28 && semantic.margin>=0.035)
   return {topic:semantic.topic,role,method:"本机语义模型"};
 return {topic:7,role,method:"待人工分类"};
}
export function makeEvidence(row:Row,semantic?:Semantic):Evidence{
 const text=(row.text||"").trim();
 const inferred=classify(text,semantic);
 const url=link(row.url);
 const id=uid();
 return {id,code:"E"+id.slice(0,7).toUpperCase(),source:row.source?.trim()||"手动输入",url,text,date:parseDate(row.date||"")||parseDate(text),
  role:row.role&&roles.includes(row.role)?row.role:inferred.role, topic:inferred.topic,
  event:row.event?.trim()||"",status:"待核查",note:"",method:inferred.method,
  origin:row.origin?.trim()|| (url?new URL(url).hostname.replace(/^www\./,""):""),attachment:row.attachment};
}
export function groups(c:Creator){
 const map=new Map<string,Evidence[]>();
 c.evidence.filter(e=>e.status!=="排除").forEach(e=>{
  const key=e.event.trim()?"event:"+e.event.trim():"id:"+e.id;
  if(!map.has(key))map.set(key,[]);
  map.get(key)!.push(e);
 });
 return [...map.values()].map(items=>{
  items.sort((a,b)=>(a.date||"9999").localeCompare(b.date||"9999"));
  const verified=items.filter(e=>e.status==="已核查");
  const eligible=verified.filter(e=>["原始材料","独立报道"].includes(e.role)&&e.origin.trim()&&e.note.trim());
  const origins=new Set<string>(),quotes=new Set<string>(),links=new Set<string>();
  for(const e of eligible){
   const quote=e.text.toLowerCase().replace(/[\s\p{P}]/gu,"");
   const url=link(e.url);if(!quote||quotes.has(quote)||(url&&links.has(url)))continue;
   quotes.add(quote);if(url)links.add(url);origins.add(e.origin.trim().toLowerCase());
  }
  const response=items.some(e=>["当事人回应","整改记录"].includes(e.role));
  const dispute=items.some(e=>/否认|未证实|不属实|澄清|辟谣|denied|disput|false allegation/i.test(e.text));
  const pending=items.some(e=>e.status==="待核查");
  return {title:items[0].event||dimensions[items[0].topic]+" · "+items[0].text.slice(0,28),items,origins:origins.size,response,dispute,pending,
   label:dispute?"存在不同说法":origins.size>=2?"多来源待比对":origins.size===1?"单一来源":"缺少已核查原始依据"};
 }).sort((a,b)=>(a.items[0].date||"9999").localeCompare(b.items[0].date||"9999"));
}
const tokens=(s:string)=>[...new Set(s.split(/[;；，,、\n|]+/).map(t=>t.trim()).filter(Boolean))];
export function assess(c:Creator,b:Brief){
 const valid=c.evidence.filter(e=>e.status!=="排除");
 const verified=valid.filter(e=>e.status==="已核查");
 const pending=valid.length-verified.length;
 const fit=(target:string,actual:string)=>{
  const want=tokens(target), have=tokens(actual).map(t=>t.toLowerCase());
  const hit=want.filter(t=>have.includes(t.toLowerCase()));
  return {hit,missing:want.filter(t=>!hit.includes(t)),label:!want.length?"未设要求":!have.length?"待补资料":hit.length?hit.join("、"):"未见标签重合"};
 };
 const topics=fit(b.tags,c.tags), audience=fit(b.audience,c.audience);
 const alerts=tokens(b.avoid).flatMap(word=>{
  const rows=valid.filter(e=>e.text.toLowerCase().includes(word.toLowerCase()));
  return rows.length?[{word,rows}]:[];
 });
 const cost=!!b.budget&&!!c.price?Number(c.price)-Number(b.budget):null;
 const budget=cost===null?"报价或预算待补":cost>0?"超出 "+b.currency+" "+Number(cost.toFixed(2)).toLocaleString():"预算内";
 const events=groups(c);
 const gaps:string[]=[];
 if(!c.owner.trim())gaps.push("确认主页与合作方的归属依据");
 if(!verified.some(e=>["独立报道","原始材料"].includes(e.role)&&e.note.trim()&&e.origin.trim()))gaps.push("核查至少一份原始材料或独立报道并填写来源和核查说明");
 if(pending)gaps.push("复核剩余 "+pending+" 条材料");
 if(events.some(g=>g.dispute))gaps.push("逐项核对不同说法、时间和原始记录");
 if(alerts.length)gaps.push("复查品牌关注词的语境及回应，避免将否认当作事实");
 if(cost!==null&&cost>0)gaps.push("确认预算或协商报价");
 if(b.audience&&!c.audience)gaps.push("索取授权受众资料");
 const ready=!!c.owner.trim() && !pending && verified.some(e=>["独立报道","原始材料"].includes(e.role)&&e.note.trim()&&e.origin.trim()) &&
    !!c.reason.trim() && c.decision!=="待复核" && (c.decision!=="有条件合作"||!!c.conditions.trim());
 const dimensionsSummary=dimensions.slice(0,6).map((name,i)=>({name,items:valid.filter(e=>e.topic===i)}));
 return {topics,audience,alerts,budget,events,gaps,ready,valid,verified,pending,dimensionsSummary,
  summary:!valid.length?"暂无可用材料，请先补充证据。":gaps.length?gaps[0]+"。":"核查步骤已完成，请由负责人确认合作条件。"};
}

// Propose, never auto-merge. Require multiple specific shared fragments.
export function suggestions(c:Creator){
 const buckets=new Map<string,Evidence[]>();
 const candidates:{a:Evidence;b:Evidence;score:number}[]=[];
 const shingles=(s:string)=>{
   const normalized=s.toLowerCase().slice(0,450).replace(/\d{4}[-/.年]\d{1,2}[-/.月]\d{1,2}日?/g,"").replace(/[^\p{L}\p{N}]/gu,"");
   return new Set(Array.from({length:Math.max(0,normalized.length-2)},(_,i)=>normalized.slice(i,i+3)));
 };
 const words=new Map<string,Set<string>>();
 for(const e of c.evidence){
  if(e.status==="排除"||e.event.trim()||e.text.length<7)continue;
  const pieces=shingles(e.text), overlaps=new Map<Evidence,number>();
  words.set(e.id,pieces);
  for(const s of pieces){
   const seen=buckets.get(s)||[];
   if(seen.length<15)for(const prev of seen)overlaps.set(prev,(overlaps.get(prev)||0)+1);
   if(seen.length<15)seen.push(e);buckets.set(s,seen);
  }
  let top:Evidence|undefined,score=0;
  for(const [prev,n] of overlaps){
   if(n<4)continue;
   const ratio=n/Math.max(1,Math.min(pieces.size,words.get(prev.id)!.size));
   if(ratio>=.36&&ratio>score){top=prev;score=ratio}
  }
  if(top)candidates.push({a:top,b:e,score});
 }
 return candidates.sort((a,b)=>b.score-a.score).slice(0,8);
}
