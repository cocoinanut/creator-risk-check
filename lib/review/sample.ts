import {blank,person,makeEvidence,type Row} from "./engine";
export function sample(){
 const w=blank();
 w.brief={brand:"晴川影像（虚构）",campaign:"口袋相机春季推广",goal:"用实拍教程面向入门摄影用户，合作内容须清楚标识广告。",tags:"数码、摄影",audience:"大学生、摄影爱好者",avoid:"未标注广告、危险挑战",budget:"18000",currency:"CNY"};
 const a=person("周末开箱局 · 虚构"),b=person("林间手记 · 虚构");
 Object.assign(a,{tags:"数码、摄影",audience:"大学生",price:"16000",owner:"演示资料中的账号互链与合作邮箱一致。"});
 const rows:Row[]=[
 {date:"2026-08-04",event:"合作标识争议",role:"公开指称",origin:"评论区",text:"有观众称某次开箱未标注广告，原帖尚待核对。"},
 {date:"2026-08-05",event:"合作标识争议",role:"转载",origin:"汇总帖",text:"转载前一日评论，并未附首发截图。"},
 {date:"2026-08-07",event:"合作标识争议",role:"当事人回应",origin:"创作者",text:"创作者回应已在置顶评论补充合作说明。"},
 {date:"2026-09-12",event:"相机测评合作",role:"原始材料",origin:"演示主页",text:"本期相机测评由品牌赞助，文首标明广告。"}];
 a.evidence=rows.map((r,i)=>makeEvidence({...r,source:"虚构材料 "+(i+1)}));a.evidence[3].status="已核查";a.evidence[3].note="示例原文有合作标识，不足以说明其他历史合作。";
 Object.assign(b,{tags:"摄影、旅行",audience:"摄影爱好者",price:"21000"});
 b.evidence=[makeEvidence({source:"虚构自述",role:"达人自述",text:"每周更新旅行摄影教程，近期没有同品类合作。"})];
 return {...w,people:[a,b],current:a.id};
}

// Only the built-in, untouched fields in the fictional workspace have bilingual counterparts.
const pairs:Record<string,string>={
 "晴川影像（虚构）":"Clearbrook Imaging (fictional)",
 "口袋相机春季推广":"Spring pocket camera launch",
 "用实拍教程面向入门摄影用户，合作内容须清楚标识广告。":"Create hands-on tutorials for beginner photographers. Clearly disclose sponsorships.",
 "数码、摄影":"Tech, photography","大学生、摄影爱好者":"Students, photography enthusiasts",
 "未标注广告、危险挑战":"undisclosed ad, dangerous stunt",
 "周末开箱局 · 虚构":"Weekend Unboxed · Fictional","林间手记 · 虚构":"Forest Notes · Fictional",
 "大学生":"Students","演示资料中的账号互链与合作邮箱一致。":"The linked profiles and contact email agree in the sample materials.",
 "合作标识争议":"Sponsorship disclosure dispute","评论区":"Comments",
 "有观众称某次开箱未标注广告，原帖尚待核对。":"A viewer alleged an undisclosed ad in an unboxing video. The original post is unverified.",
 "汇总帖":"Roundup post","转载前一日评论，并未附首发截图。":"A repost quotes the previous day’s comment without the original screenshot.",
 "创作者":"Creator","创作者回应已在置顶评论补充合作说明。":"The creator said a pinned comment now discloses the partnership.",
 "相机测评合作":"Sponsored camera review","演示主页":"Sample profile",
 "本期相机测评由品牌赞助，文首标明广告。":"This camera review is sponsored. The post begins with an ad disclosure.",
 "示例原文有合作标识，不足以说明其他历史合作。":"This example discloses sponsorship. It says nothing about other past partnerships.",
 "摄影、旅行":"Photography, travel","摄影爱好者":"Photography enthusiasts",
 "每周更新旅行摄影教程，近期没有同品类合作。":"I publish travel photography tutorials weekly and have no recent partnerships in this category.",
 "虚构自述":"Sample statement","虚构材料 1":"Sample 1","虚构材料 2":"Sample 2","虚构材料 3":"Sample 3","虚构材料 4":"Sample 4"
};
type Sample=ReturnType<typeof sample>;
export function displaySample(work:Sample,original:Sample,english:boolean){
 function fields<T extends object>(current:T,seed:T){
  const out={...current};
  for(const key of Object.keys(seed) as (keyof T)[]){
   const zh=seed[key];
   if(typeof zh!=="string"||!Object.hasOwn(pairs,zh))continue;
   if(current[key]===zh||current[key]===pairs[zh])out[key]=(english?pairs[zh]:zh) as T[keyof T];
  }
  return out;
 }
 return {...work,brief:fields(work.brief,original.brief),people:work.people.map(c=>{
  const seed=original.people.find(x=>x.id===c.id);
  if(!seed)return c;
  return {...fields(c,seed),evidence:c.evidence.map(e=>{
   const row=seed.evidence.find(x=>x.id===e.id);
   return row?fields(e,row):e;
  })};
 })};
}
