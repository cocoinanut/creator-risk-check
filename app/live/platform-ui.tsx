"use client";

import type { Outcome } from "@/lib/live/platforms";
import type { Candidate } from "@/lib/live/search";
import { ExternalLink, CheckCircle2, Database, Video, Camera, Code2, Podcast, Music2, AtSign } from "lucide-react";

const platforms = [
  ["GitHub", "Public developer profile and repositories", "https://docs.github.com/en/rest/users/users"],
  ["Apple Podcasts", "Publisher, show and recent episodes", "https://performance-partners.apple.com/search-api"],
  ["Bluesky", "Bio, followers, follows and posts", "https://docs.bsky.app/docs/api/app-bsky-actor-get-profile"],
  ["TikTok", "Public display name · stats with consent", "https://developers.tiktok.com/docs/en/embed-creator-profiles/"],
  ["Douyin", "Authorized nickname · full profile URL", "https://developer.open-douyin.com/docs/resource/zh-CN/dop/develop/openapi/account-permission/get-account-open-info"],
  ["Instagram", "Professional profiles · public metrics", "https://developers.facebook.com/docs/instagram-platform/instagram-api-with-facebook-login/business-discovery"],
  ["Xiaohongshu", "Authorized nickname · full profile URL", "https://openaccount.xiaohongshu.com/docs/scope"],
  ["YouTube", "Public channels · subscribers and views", "https://developers.google.com/youtube/data/docs/channels/list"],
];

const free = [
  {id:"YouTube", icon:Video, text:"Video or Shorts URL", fields:"Author and title", doc:"https://oembed.com/"},
  {id:"TikTok", icon:Music2, text:"Profile or video URL", fields:"Display name and title",doc:"https://developers.tiktok.com/docs/en/embed-creator-profiles/"},
  {id:"Instagram", icon:Camera, text:"Post or Reel URL", fields:"Public embed preview only",doc:"https://developers.facebook.com/docs/graph-api/reference/instagram-oembed/"},
  {id:"Apple Podcasts",icon:Podcast,text:"Show or episode URL",fields:"Publisher, count and episodes",doc:platforms[1][2]},
  {id:"GitHub",icon:Code2,text:"Profile URL or @handle",fields:"Bio, audience and repos",doc:platforms[0][2]},
  {id:"Bluesky",icon:AtSign,text:"Profile or full @handle",fields:"Bio, followers and posts",doc:platforms[2][2]},
] as const;

export function Directory({available,pick}:{available?:Record<string,boolean>|null;pick:(url:string)=>void}) {
  
  return <section className="live-panel directory">
    <div className="live-section-head">
      <h2><Database size={17}/> {"Free lookups"}</h2>
      <span>{available===null ? "Local only" : "No API key · public content only"}</span>
    </div>
    <div className="free-grid">
      {free.map(({id,icon:Icon,text,fields,doc})=><a key={id} href={doc} target="_blank" rel="noopener noreferrer">
        <Icon size={19}/><div><strong>{id}</strong><span>{text}</span><small>{fields}</small></div><ExternalLink size={13}/>
      </a>)}
    </div>
    <div className="free-try">
      <b>{"Try a public URL"}</b>
      <button onClick={()=>pick("https://podcasts.apple.com/us/podcast/the-daily/id1200361736")}>The Daily ↗</button>
      <button onClick={()=>pick("https://github.com/github")}>GitHub ↗</button>
      <span>{"Click to fill. Confirm to fetch."}</span>
    </div>
    <details className="access-list">
      <summary>{"Channel statistics and authorized accounts"}</summary>
      <p>{"YouTube channel statistics require a project key with quota. Douyin and Xiaohongshu need full profiles and prior consent. Configuration does not verify access."}</p>
      <div className="directory-grid">{platforms.slice(3).map(([id,detail,href])=>
        <a key={id} href={href} target="_blank" rel="noopener noreferrer">
          <strong>{id} <ExternalLink size={12}/></strong>
          <span>{detail}</span>
          <small className={available?.[id] ? "configured" : ""}>{available===undefined ? "Unknown" :
            available?.[id] ? "Configured" : id==="YouTube" ? "Key required" : "Authorization required"}</small>
        </a>)}</div>
    </details>
  </section>;
}
const issues: Record<string, string> = {
  identity_mismatch: "Account mismatch. No data attached.",
  configuration_error: "Check server account configuration.",
  not_bound: "No authorization bound to this profile.",
  no_profile: "No accessible profile. Check the URL and account type.",
  access_denied: "Access denied. Check token validity and scopes.",
  rate_limited: "Rate limited. Please retry later.",
  connection_failed: "Connection failed or timed out. No profile retrieved.",
};
export function PlatformResult({outcome:o,subject,web,retry}:{outcome:Outcome;subject:Candidate;web?:()=>void;retry?:()=>void}) {
  
  const a=o.account;
  const row=platforms.find(p=>p[0]===subject.platform)!;
  const docs = (subject.kind==="content" ? free.find(p=>p.id===subject.platform)?.doc : null) || row[2];
  const fields = ({
    Instagram:"META_IG_USER_ID · META_ACCESS_TOKEN", Douyin:"DOUYIN_PROFILE_URL · DOUYIN_OPEN_ID · DOUYIN_ACCESS_TOKEN",
    Xiaohongshu:"XHS_PROFILE_URL · XHS_OPEN_ID · XHS_ACCESS_TOKEN", YouTube:"YOUTUBE_API_KEY", TikTok:"TIKTOK_USERNAME · TIKTOK_ACCESS_TOKEN"
  } as Record<string,string>)[subject.platform];
  const stats = [
    [subject.platform === "YouTube" ? "Subscribers" : "Followers",a?.followers],
    ["Public repos",a?.publicRepos],["Episodes",a?.episodes],
    ["Following",a?.following],["Posts",a?.posts],["Likes",a?.likes],["Views",a?.views],
  ] as const;
  const issue=issues[o.error || ""];
  return <section className="live-panel official" aria-live="polite">
    <div className="live-section-head"><h2>{row[0]} · {"Platform data"}</h2>
      <span>{new Date(o.retrievedAt).toLocaleString("en-GB")}</span></div>
    {o.instagramPreview && subject.platform==="Instagram" ? <>
      <p>{"Original post preview only. No account statistics. The embed is not saved."}</p>
      <iframe className="ig-preview" title={"Instagram post"} src={subject.url+"embed/captioned/"} sandbox="allow-scripts allow-same-origin allow-popups" referrerPolicy="no-referrer" />
    </> : a ? <>
      <h3>{a.displayName} {a.badge && <CheckCircle2 aria-label={"Platform badge"} size={16}/>}</h3>
      <p>{a.via} · {a.binding === "content" ? "Public attribution only. Check creator ownership." : a.binding === "operator" ? "Authorized ID matches. Operator-supplied profile mapping requires manual verification." : "Platform data alone does not establish ownership."}</p>
      {a.contentTitle && <p className="content-title">{a.contentTitle}</p>}
      {a.creatorUrl && <a className="creator-url" href={a.creatorUrl} target="_blank" rel="noopener noreferrer">{"Open creator profile"} ↗</a>}
      {a.bio && <p>{a.bio}</p>}
      <div className="platform-stats">{stats.map(([name,value])=>value !== undefined && <div key={name}><b>{value.toLocaleString("en-GB")}</b>{name}</div>)}</div>
      {a.followers === undefined && <p>{"Audience size unavailable. Missing values are not zero."}</p>}
    </> : o.status==="not_configured" ? <>
      <h3>{"Setup required"}</h3>
      <p>{"Set these server variables privately and restart."}</p>
      <code>{fields}</code>
      {["YouTube","Instagram"].includes(subject.platform) && <p>{subject.platform==="YouTube"
        ? "Use a public video or Shorts link for a keyless lookup."
        : "Use a public post or Reel for a keyless preview."}</p>}
    </> : <p>{issue ? issue : "Invalid platform response. Check permissions or retry."}</p>}
    <div className="platform-actions">
      {web && <button className="alt-action" onClick={web}>{"Add public indexes"}</button>}
      {!a && !o.instagramPreview && retry && <button className="alt-action" onClick={retry}>{"Retry platform"}</button>}
      <a href={docs} target="_blank" rel="noopener noreferrer">{"Documentation"} ↗</a>
    </div>
  </section>;
}
