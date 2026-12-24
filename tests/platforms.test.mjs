import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import ts from "typescript";
function compile(name, transform = s=>s) {
  const file = new URL("../lib/live/" + name + ".ts", import.meta.url);
  const src = transform(readFileSync(file,"utf8"));
  const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
  return "data:text/javascript;base64," + Buffer.from(js).toString("base64");
}
const search=compile("search");
const {profile,parseQuery}=await import(search);
const {lookup,readiness}=await import(compile("platforms",s=>s.replace('"./search"',JSON.stringify(search))));
const dy="https://www.douyin.com/user/ABC_123";
const xhs="https://www.xiaohongshu.com/user/profile/abc123";
const tt=profile("https://www.tiktok.com/@example");
const ok = body=>Response.json(body);
const secret="private-test-only";
const missing=()=>{throw Error("unexpected fetch")};
test("Mainland profile paths strip tracking parameters and reject posts, shortcuts and deceptive domains",()=>{
  for(const url of [dy,xhs]) assert.equal(parseQuery(url+"?xsec_token=hidden").candidate.url,url);
  for(const url of ["https://xhslink.com/abc","https://v.douyin.com/id","https://douyin.com/video/12345","https://xiaohongshu.com/explore/abc123","https://www.douyin.com.fake.com/user/12345","@a/../b"]) assert.throws(()=>parseQuery(url,"Instagram"));
});
test("Missing configuration is distinct from empty data and never calls a provider",async()=>{
  for(const url of [dy,xhs,"https://instagram.com/user","https://youtube.com/@user"]) {
    assert.deepEqual(Object.keys((await lookup(profile(url),{},missing))).sort(),["retrievedAt","status"]);
    assert.equal((await lookup(profile(url),{},missing)).status,"not_configured");
  }
  assert.equal(readiness({DOUYIN_ACCESS_TOKEN:secret}).Douyin,false);
});
test("TikTok public oEmbed checks the returned URL and discards markup",async()=>{
  const r=await lookup(tt,{},async url=>{
    assert.equal(new URL(url).hostname,"www.tiktok.com");
    assert.equal(new URL(url).searchParams.get("url"),"https://www.tiktok.com/@example");
    return ok({author_name:"Test",author_url:tt.url,html:secret});
  });
  assert.equal(r.account.displayName,"Test");
  assert.equal(r.account.followers,undefined);
  assert(!JSON.stringify(r).includes(secret));
  assert.equal((await lookup(tt,{},async()=>ok({author_name:"Test",author_url:"https://tiktok.com/@other"}))).error,"identity_mismatch");
});
test("TikTok Display checks username, requests metrics only if enabled, keeps real zeroes",async()=>{
  const env={TIKTOK_USERNAME:"example",TIKTOK_ACCESS_TOKEN:secret};
  const mismatch=await lookup(tt,env,async url=>{
    assert(!url.includes("follower_count"));
    return ok({data:{user:{username:"wrong"}}});
  });
  assert.equal(mismatch.error,"identity_mismatch");
  const r=await lookup(tt,{...env,TIKTOK_STATS:"1"},async(url,opts)=>{
    assert(url.includes("follower_count")); assert.equal(opts.headers.Authorization,"Bearer "+secret);
    return ok({data:{user:{display_name:"Test",username:"example",follower_count:0,video_count:32,is_verified:false}},error:{code:"ok"}});
  });
  assert.equal(r.account.followers,0); assert.equal(r.account.posts,32); assert.equal(r.account.badge,false);
});
for(const [label,prefix,url] of [["Douyin","DOUYIN",dy],["Xiaohongshu","XHS",xhs]]) {
  test(label+" matches both the configured URL and authorized open_id and hides user identifiers",async()=>{
    const env={[prefix+"_PROFILE_URL"]:url,[prefix+"_OPEN_ID"]:"test-open-id",[prefix+"_ACCESS_TOKEN"]:secret};
    const response=id=>({err_no:0,success:true,code:0,data:{nickname:"申请者",open_id:id,region:"private",union_id:secret}});
    const result=await lookup(profile(url),env,async(uri,opts)=>{
      if(prefix==="DOUYIN") {
        assert.equal(uri,"https://open.douyin.com/oauth/userinfo/");
        assert.equal(JSON.parse(opts.body).access_token,secret);
      } else {
        assert.equal(uri,"https://openaccount.xiaohongshu.com/api/sns/v1/oauth2/batch_get_min_user_info");
        assert.equal(opts.headers.Authorization,"Bearer "+secret);
      }
      return ok(response("test-open-id"));
    });
    assert.equal(result.account.displayName,"申请者");
    assert(!/test-open-id|private|union_id/.test(JSON.stringify(result)));
    assert.equal((await lookup(profile(url),env,async()=>ok(response("wrong")))).error,"identity_mismatch");
    assert.equal((await lookup(profile(url+"2"),env,missing)).error,"not_bound");
  });
}
test("Instagram queries Business Discovery via the configured operator and checks the target",async()=>{
  const env={META_ACCESS_TOKEN:secret,META_IG_USER_ID:"1234"};
  const target=profile("https://instagram.com/brand");
  const r=await lookup(target,env,async(uri,opts)=>{
    const url=new URL(uri);
    assert.equal(url.hostname,"graph.facebook.com");assert.equal(url.pathname,"/v27.0/1234");
    assert.match(url.searchParams.get("fields"),/^business_discovery.username\(brand\)/);
    assert(!uri.includes(secret)); assert.equal(opts.headers.Authorization,"Bearer "+secret);
    return ok({business_discovery:{username:"Brand",followers_count:215,media_count:3}});
  });
  assert.equal(r.account.followers,215);assert.equal(r.account.posts,3);
  assert.equal((await lookup(target,env,async()=>ok({business_discovery:{username:"someone"}}))).error,"identity_mismatch");
});
test("YouTube supports both channel IDs and handles, hidden subscriber count stays absent",async()=>{
  const channel="UC"+"a".repeat(22);
  for(const path of ["@example","channel/"+channel]){
    const result=await lookup(profile("https://youtube.com/"+path),{YOUTUBE_API_KEY:secret},async(uri,opts)=>{
      const url=new URL(uri);
      assert.equal(url.searchParams.get(path.startsWith("@")?"forHandle":"id"),path.startsWith("@")?"example":channel);
      assert.equal(opts.headers["X-Goog-Api-Key"],secret);
      return ok({items:[{id:channel,snippet:{title:"Channel"},statistics:{hiddenSubscriberCount:true,subscriberCount:"0",viewCount:"4321"}}]});
    });
    assert.equal(result.account.followers,undefined);assert.equal(result.account.views,4321);
  }
});
test("Provider errors, rate limits and malformed content never leak provider responses",async()=>{
  for(const [status,code] of [[429,"rate_limited"],[403,"access_denied"],[500,"provider_error"],[200,"provider_error"]]){
    const r=await lookup(tt,{},async()=>new Response(secret,{status}));
    assert.equal(r.error,code);assert(!JSON.stringify(r).includes(secret));
  }
});

test("YouTube canonicalizes public clips and Shorts without reclassifying them as profiles",async()=>{
  const canonical = "https://www.youtube.com/watch?v=jNQXAC9IVRw";
  for (const query of ["https://youtu.be/jNQXAC9IVRw?si=private","https://youtube.com/shorts/jNQXAC9IVRw?feature=share",canonical]) {
    const {candidate}=parseQuery(query);
    assert.equal(candidate.url,canonical);
    assert.equal(profile(query),null);
    const out=await lookup(candidate,{YOUTUBE_API_KEY:secret},async(uri,opts)=>{
      assert.equal(opts.redirect,"manual");
      const u=new URL(uri);
      assert.equal(u.origin,"https://www.youtube.com");
      assert.equal(u.searchParams.get("url"),canonical);
      assert(!JSON.stringify([uri,opts]).includes(secret));
      return ok({author_name:"Test Author",author_url:"https://www.youtube.com/@test",title:"Clip",html:"private"});
    });
    assert.equal(out.account.contentTitle,"Clip");
    assert.equal(out.account.creatorUrl,"https://youtube.com/@test");
    assert.equal(out.account.followers,undefined);
    assert(!JSON.stringify(out).includes("private"));
  }
});
test("TikTok video matches returned creator and excludes HTML and share tracking",async()=>{
  const {candidate}=parseQuery("https://www.tiktok.com/@test/video/7123456789012345678?utm_source=hidden");
  const out=await lookup(candidate,{},async uri=>{
    assert(!uri.includes("hidden"));
    return ok({author_name:"Test",author_url:"https://www.tiktok.com/@test",title:"Video",html:secret});
  });
  assert.equal(out.account.contentTitle,"Video");
  assert(!JSON.stringify(out).includes(secret));
  const wrong=await lookup(candidate,{},async()=>ok({author_url:"https://tiktok.com/@other"}));
  assert.equal(wrong.error,"identity_mismatch");
});
test("Instagram post preview uses no token or provider HTML in the result",async()=>{
  for(const path of ["p","reel"]){
    const {candidate}=parseQuery("https://instagram.com/"+path+"/Abcd_E-1/?igsh=private");
    const out=await lookup(candidate,{META_ACCESS_TOKEN:secret,META_IG_USER_ID:"123"},async(uri,opts)=>{
      assert(!JSON.stringify([uri,opts]).includes(secret));
      assert(new URL(uri).pathname.endsWith("/instagram_oembed"));
      assert(!uri.includes("igsh"));
      return ok({provider_name:"Instagram",html:secret});
    });
    assert.equal(out.instagramPreview,true);
    assert(!out.account);assert(!JSON.stringify(out).includes(secret));
  }
});
test("Only show-matched Apple Podcast episodes with approved URLs are retained",async()=>{
  const {candidate}=parseQuery("https://podcasts.apple.com/us/podcast/the-daily/id1200361736?i=4455");
  const out=await lookup(candidate,{},async uri=>{
    assert.equal(new URL(uri).hostname,"itunes.apple.com");
    return ok({results:[
      {kind:"podcast",collectionId:1200361736,collectionName:"Show",artistName:"Publisher",trackCount:10},
      {kind:"podcast-episode",collectionId:1200361736,trackName:"Episode",trackId:55,trackViewUrl:"https://other.invalid",releaseDate:"2025-07-05T10:00:00Z"},
      {kind:"podcast-episode",collectionId:321,trackName:"Unrelated",trackId:56},
    ]});
  });
  assert.equal(out.account.episodes,10);
  assert.equal(out.items.length,1); assert.equal(out.items[0].title,"Episode");
  assert.equal(out.items[0].url,"https://podcasts.apple.com/us/podcast/id1200361736?i=55");
  assert(!JSON.stringify(out).includes("other.invalid"));
});
test("Public GitHub and Bluesky check handles and preserve zeroes",async()=>{
  for(const [platform,handle,result] of [["GitHub","example",{login:"example",followers:5,public_repos:0}],["Bluesky","bsky.app",{handle:"bsky.app",followersCount:5,postsCount:0}]]){
    const {candidate}=parseQuery("@"+handle,platform);
    const out=await lookup(candidate,{},async()=>ok(result));
    assert.equal(out.account.followers,5);
    assert.equal(out.account.publicRepos??out.account.posts,0);
    const wrong=await lookup(candidate,{},async()=>ok({login:"other",handle:"other"}));
    assert.equal(wrong.error,"identity_mismatch");
  }
});
test("Redirects are never followed and unknown short URLs fail locally",async()=>{
  for(const q of ["https://youtube.com/watch?v=short","https://youtu.be/a/b","https://youtube.com/watch?v=jNQXAC9IVRw&v=other","https://github.com/user/repo","https://podcasts.apple.com.invalid/us/podcast/id123456","https://instagram.com/reel/12","https://bsky.app/profile/aa.bsky.social/post/id"])assert.throws(()=>parseQuery(q));
  const result=await lookup(tt,{},async (uri,opts)=>{
    assert.equal(opts.redirect,"manual");
    return new Response(null,{status:302,headers:{location:"https://example.com/"}});
  });
  assert.equal(result.error,"provider_error");
});
