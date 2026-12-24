import assert from "node:assert/strict";
import {test} from "node:test";
import ts from "typescript";
import {readFileSync} from "node:fs";
const file=readFileSync(new URL("../lib/review/engine.ts",import.meta.url),"utf8");
const code=ts.transpileModule(file,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {blank,makeEvidence,groups,assess,suggestions,link,parseDate,classify}=await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
function entry(text,origin,role="原始材料",url=""){
 return {...makeEvidence({text,event:"事件甲",origin,role,url}),status:"已核查",note:"核对原文"};
}
test("Only attributable primary or independent sources count, even when multiple sites repeat a claim",()=>{
 const c=blank().people[0];
 c.evidence=[entry("内容一","A"),entry("内容一。","B","独立报道"),entry("内容二","a"),entry("指称","D","公开指称"),entry("转载","E","转载"),entry("评论","F","评论意见")];
 assert.equal(groups(c)[0].origins,1);
 c.evidence.push(entry("原始报道","G","独立报道"));
 assert.equal(groups(c)[0].origins,2);
 c.evidence[6].status="排除";
 assert.equal(groups(c)[0].origins,1);
});
test("URL deduplication, no insecure links or tracking",()=>{
 const c=blank().people[0];
 c.evidence=[entry("甲","A","独立报道","https://example.com/x?utm_source=foo"),entry("乙","B","原始材料","https://example.com/x")];
 assert.equal(groups(c)[0].origins,1);
 assert.equal(link("javascript:alert(1)"),"");
 assert.equal(link("https://example.com/abc?access_token=secret#foo"),"https://example.com/abc");
});
test("Dates are validated, missing dates come last, denials preserve disagreement",()=>{
 const c=blank().people[0];
 assert.equal(parseDate("2026-02-29"),""); assert.equal(parseDate("发布于2024年2月29日"),"2024-02-29");
 c.evidence=[entry("未记录","A"),entry("2026年12月2日否认指称","B","当事人回应"),entry("2025-01-10 首发争议","C")];
 const g=groups(c)[0];assert(g.dispute&&g.response);assert.equal(g.items[0].date,"2025-01-10");assert.equal(g.items[2].date,"");
});
test("Unverified material, missing ownership, empty conditions or pending status keep a draft",()=>{
 const w=blank(),c=w.people[0];const check=()=>assess(c,w.brief).ready;
 c.decision="有条件合作";c.reason="已核对";c.evidence=[entry("首发材料","账号")];
 assert(!check());c.owner="确认";assert(!check());c.conditions="复审";assert(check());
 c.evidence.push(makeEvidence({text:"补充材料"}));assert(!check());c.evidence[1].status="排除";assert(check());
 c.evidence[0].note="";assert(!check());
});
test("No evidence means unknown. Campaign matching does not create a score",()=>{
 const w=blank(),c=w.people[0];
 Object.assign(w.brief,{tags:"旅行，摄影",audience:"读者",budget:"600",avoid:"虚假广告"});
 c.price="720";c.tags="摄影、数码";
 const a=assess(c,w.brief);assert.equal(a.topics.label,"摄影");assert.deepEqual(a.topics.missing,["旅行"]);assert.equal(a.audience.label,"待补资料");
 assert.equal(a.budget,"超出 CNY 120");assert(!a.ready);assert(!("score" in a));
 c.evidence=[entry("创作者否认虚假广告指控","A","当事人回应")];assert.equal(assess(c,w.brief).alerts.length,1);assert(!assess(c,w.brief).ready);
});
test("Similarity suggests related material without merging it",()=>{
 const c=blank().people[0];
 c.evidence=["相机测评未标注广告合作，网友质疑","关于相机测评未标注广告合作的回应","周末分享旅行日记"].map(text=>makeEvidence({text}));
 assert.equal(suggestions(c).length,1);assert.equal(groups(c).length,3);
});
test("Semantic hints require a margin and do not displace explicit signals",()=>{
 assert.equal(classify("一般材料",{topic:1,distance:.27,margin:.05}).topic,1);
 assert.equal(classify("一般材料",{topic:1,distance:.26,margin:.01}).topic,7);
 assert.equal(classify("危险挑战",{topic:1,distance:.15,margin:.18}).topic,0);
 assert.equal(classify("视频已经更正").role,"整改记录");
});

async function loadReviewModule(name,imports={}) {
 let src=readFileSync(new URL("../lib/review/"+name+".ts",import.meta.url),"utf8");
 for(const [key,value] of Object.entries(imports))src=src.replace('"./'+key+'"','"'+value+'"');
 const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
 return "data:text/javascript;base64,"+Buffer.from(js).toString("base64");
}
const {reviewCopy}=await import(await loadReviewModule("copy"));
const {sample,displaySample}=await import(await loadReviewModule("sample",{engine:await loadReviewModule("engine")}));
test("Review labels, gaps, compound import notices and quote currencies switch together",()=>{
 const {tr,source}=reviewCopy("en");
 for(const msg of ["复核剩余 3 条材料。","已加入 2 条，跳过 0 条重复。已使用本机语义模型和关键词，分类请复核。","已加入 1 条，跳过 1 条重复。语义服务不可用，仅用关键词分类。有 1 张截图需手动补录。","已导入 1 条材料，需重新核查。报价币种与需求不一致，原报价保留在材料中，不参与直接对比。"]){
  assert.doesNotMatch(tr(msg),/[一-龥]/);
  assert.equal(reviewCopy("zh").tr(msg),msg);
 }
 assert.equal(source("达人自述 · 报价（USD）"),"Creator statement · Quote (USD)");
 assert.equal(source("证据.csv · 第 2 行"),"证据.csv · Row 2");
});
test("Demo can round-trip in English without changing IDs, statuses, fit or reviewer edits",()=>{
 const original=sample(),en=displaySample(original,original,true);
 assert.equal(en.current,original.current);
 assert.deepEqual(displaySample(en,original,false),original);
 assert.equal(assess(en.people[0],en.brief).alerts.length,assess(original.people[0],original.brief).alerts.length);
 assert.equal(en.people[0].evidence[3].status,"已核查");
 en.people[0].reason="预算";
 en.people[0].evidence[0].text="核查原文";
 const back=displaySample(en,original,false);
 assert.equal(back.people[0].reason,"预算");
 assert.equal(back.people[0].evidence[0].text,"核查原文");
});
test("English interface keeps actual evidence and matched user tags in the original language",()=>{
 const {fit,excerpt}=reviewCopy("en");
 assert.equal(fit({hit:["预算","评论意见"],label:"预算、评论意见"}),"预算, 评论意见");
 assert.equal(excerpt({text:"已核查"}),"已核查");
 assert.match(excerpt({attachment:"id",text:"截图未识别，请查看原图并手动补录。"}),/^OCR/);
});
