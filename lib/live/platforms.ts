import { profile, targetFor, type Candidate, type Platform, type Source } from "./search";

export type Settings = Record<string, string | undefined>;
export type Account = {
  via: string;
  displayName: string;
  bio?: string;
  followers?: number;
  following?: number;
  posts?: number;
  likes?: number;
  views?: number;
  badge?: boolean;
  binding: "username" | "operator" | "channel" | "content";
  contentTitle?: string;
  creatorUrl?: string;
  publicRepos?: number;
  episodes?: number;
};
export type Outcome = {
  status: "checked" | "not_configured" | "unavailable";
  account?: Account;
  instagramPreview?: true;
  items?: Source[];
  error?: string;
  retrievedAt: string;
};
const requirements = {
  TikTok: ["TIKTOK_ACCESS_TOKEN", "TIKTOK_USERNAME"],
  Douyin: ["DOUYIN_ACCESS_TOKEN", "DOUYIN_OPEN_ID", "DOUYIN_PROFILE_URL"],
  Instagram: ["META_ACCESS_TOKEN", "META_IG_USER_ID"],
  Xiaohongshu: ["XHS_ACCESS_TOKEN", "XHS_OPEN_ID", "XHS_PROFILE_URL"],
  YouTube: ["YOUTUBE_API_KEY"],
  GitHub: [], Bluesky: [], "Apple Podcasts": [],
};
export function readiness(env: Settings) {
  return Object.fromEntries(Object.entries(requirements).map(([name, keys]) =>
    [name, keys.every(k => !!env[k]?.trim())])) as Record<Platform, boolean>;
}
function count(v: unknown) {
  if (typeof v === "string" && /^\d+$/.test(v)) v = Number(v);
  return typeof v === "number" && Number.isSafeInteger(v) && v >= 0 ? v : undefined;
}
function clean(v: unknown, n = 120) {
  return typeof v === "string" ? v.trim().slice(0, n) : "";
}
class Failure extends Error {}
function fail(code = "provider_error"): never { throw new Failure(code); }
export async function lookup(target: Candidate, env: Settings, fetcher = fetch): Promise<Outcome> {
  const retrievedAt = new Date().toISOString();
  const platform = target.platform as Platform;
  const ready = readiness(env)[platform];
  const handle = target.name.replace(/^@/, "");
  const matches = (v: unknown) => clean(v).toLowerCase() === handle.toLowerCase();
  const ok = (account: Account): Outcome => {
    if (!account.displayName) fail();
    return { status: "checked", retrievedAt, account };
  };
  const auth = (token: string) => ({ Authorization: "Bearer " + token.trim() });
  async function call(url: URL | string, options: RequestInit = {}) {
    const res = await fetcher(String(url), { ...options, redirect: "manual", signal: AbortSignal.timeout(10000) });
    if (res.status === 429 || (res.status === 403 && res.headers.get("x-ratelimit-remaining") === "0")) fail("rate_limited");
    if (res.status === 401 || res.status === 403) fail("access_denied");
    if (res.status === 404) fail("no_profile");
    if (!res.ok) fail();
    const raw = await res.text();
    if (raw.length > 500000) fail();
    try {
      const data = JSON.parse(raw);
      if (data && typeof data === "object") return data;
    } catch { /* Discard provider responses. */ }
    fail();
  }
  try {
    const parsed = targetFor(target.url);
    if (!parsed || parsed.platform !== platform || parsed.name !== target.name ||
        parsed.kind !== target.kind || parsed.url !== target.url) fail("invalid_profile");
    if (target.kind === "content") {
      if (platform === "Instagram") {
        const url = new URL("https://graph.facebook.com/v27.0/instagram_oembed");
        url.searchParams.set("url",target.url);
        url.searchParams.set("omitscript","true");
        const data = await call(url);
        if (typeof data.html !== "string" || !data.html.trim() || (data.provider_name && data.provider_name !== "Instagram")) fail();
        // Only the embed availability flag leaves the server, never provider HTML or inferred account data.
        return {status:"checked",retrievedAt,instagramPreview:true};
      }
      if (platform === "Apple Podcasts") {
        const url = new URL("https://itunes.apple.com/lookup");
        url.searchParams.set("id",target.name.slice(2));
        url.searchParams.set("country",new URL(target.url).pathname.split("/")[1]);
        url.searchParams.set("entity","podcastEpisode");
        url.searchParams.set("limit","5");
        const data = await call(url);
        const show = data.results?.[0];
        if (!show) fail("no_profile");
        if (show.kind !== "podcast" || "id"+show.collectionId !== target.name) fail("identity_mismatch");
        const outcome = ok({via:"Apple Podcasts · iTunes Lookup", binding:"content", displayName:clean(show.artistName),
          contentTitle:clean(show.collectionName,300), episodes:count(show.trackCount)});
        const items: Source[] = [];
        for (const episode of data.results.slice(1,6)) {
          if (episode?.kind !== "podcast-episode" || episode.collectionId !== show.collectionId ||
              !count(episode.trackId) || !clean(episode.trackName)) continue;
          const link = target.url+"?i="+episode.trackId;
          if (items.some(item=>item.url===link)) continue;
          const published = Date.parse(episode.releaseDate);
          items.push({id:link,url:link,title:clean(episode.trackName,300),publisher:"podcasts.apple.com",
            excerpt:clean(show.collectionName,300),publishedAt:Number.isFinite(published)?new Date(published).toISOString():null,
            retrievedAt,indexedAt:null,provider:"Apple Podcasts",scope:"official_content"});
        }
        return {...outcome,items};
      }
      const tik = platform === "TikTok";
      if (!tik && platform !== "YouTube") fail("invalid_profile");
      const url = new URL(tik ? "https://www.tiktok.com/oembed" : "https://www.youtube.com/oembed");
      url.searchParams.set("url",target.url);
      if (!tik) url.searchParams.set("format","json");
      const data = await call(url);
      if (data.provider_name && clean(data.provider_name).toLowerCase() !== platform.toLowerCase()) fail("identity_mismatch");
      const creator = typeof data.author_url === "string" ? profile(data.author_url) : null;
      if (tik && (!creator || creator.platform !== "TikTok" || !matches(creator.name.slice(1)))) fail("identity_mismatch");
      if (creator && creator.platform !== platform) fail("identity_mismatch");
      return ok({via:platform+" oEmbed",binding:"content",displayName:clean(data.author_name),
        contentTitle:clean(data.title,500),creatorUrl:creator?.url});
    }
    if (platform === "GitHub") {
      const u = await call("https://api.github.com/users/"+encodeURIComponent(handle),
        {headers:{"User-Agent":"Creator-Risk-Check","Accept":"application/vnd.github+json"}});
      if (!matches(u.login)) fail("identity_mismatch");
      return ok({via:"GitHub REST API",binding:"username",displayName:clean(u.name)||clean(u.login),
        followers:count(u.followers),following:count(u.following),bio:clean(u.bio,500),publicRepos:count(u.public_repos)});
    }
    if (platform === "Bluesky") {
      const url = new URL("https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile");
      url.searchParams.set("actor",handle);
      const u = await call(url);
      if (!matches(u.handle)) fail("identity_mismatch");
      return ok({via:"Bluesky AppView",binding:"username",displayName:clean(u.displayName)||clean(u.handle),
        followers:count(u.followersCount),following:count(u.followsCount),bio:clean(u.description,500),posts:count(u.postsCount)});
    }
    if (!ready && platform !== "TikTok") return { status: "not_configured", retrievedAt };
    if (platform === "TikTok") {
      if (!ready || !matches(env.TIKTOK_USERNAME?.trim().replace(/^@/, ""))) {
        const url = new URL("https://www.tiktok.com/oembed");
        url.searchParams.set("url", "https://www.tiktok.com/@" + handle);
        const data = await call(url);
        if (typeof data.author_url !== "string" || profile(data.author_url)?.url.toLowerCase() !== target.url.toLowerCase()) fail("identity_mismatch");
        return ok({ via: "TikTok oEmbed", displayName: clean(data.author_name), binding: "username" });
      }
      const fields = "display_name,username,bio_description,is_verified" +
        (env.TIKTOK_STATS === "1" ? ",follower_count,following_count,likes_count,video_count" : "");
      const data = await call("https://open.tiktokapis.com/v2/user/info/?fields=" + fields,
        { headers: auth(env.TIKTOK_ACCESS_TOKEN!) });
      if (data.error?.code && data.error.code !== "ok") fail(data.error.code === "rate_limit_exceeded" ? "rate_limited" : "access_denied");
      const u = data.data?.user;
      if (!matches(u?.username)) fail("identity_mismatch");
      return ok({ via: "TikTok Display API", displayName: clean(u.display_name), bio: clean(u.bio_description, 500),
        binding: "username", badge: typeof u.is_verified === "boolean" ? u.is_verified : undefined,
        followers: count(u.follower_count), following: count(u.following_count), posts: count(u.video_count), likes: count(u.likes_count) });
    }
    if (platform === "Instagram") {
      const id = env.META_IG_USER_ID!.trim();
      const version = env.META_GRAPH_VERSION?.trim() || "v27.0";
      if (!/^\d+$/.test(id) || !/^v\d+\.\d+$/.test(version)) fail("configuration_error");
      const url = new URL("https://graph.facebook.com/" + version + "/" + id);
      url.searchParams.set("fields", "business_discovery.username(" + handle + "){username,name,biography,followers_count,follows_count,media_count}");
      const data = await call(url, { headers: auth(env.META_ACCESS_TOKEN!) });
      const u = data.business_discovery;
      if (!u) fail("no_profile");
      if (!matches(u.username)) fail("identity_mismatch");
      return ok({ via: "Instagram Business Discovery", displayName: clean(u.name) || clean(u.username),
        binding: "username", bio: clean(u.biography, 500), followers: count(u.followers_count), following: count(u.follows_count), posts: count(u.media_count) });
    }
    if (platform === "Douyin" || platform === "Xiaohongshu") {
      const dy = platform === "Douyin";
      const prefix = dy ? "DOUYIN_" : "XHS_";
      const token = env[prefix + "ACCESS_TOKEN"]!.trim();
      const id = env[prefix + "OPEN_ID"]!.trim();
      const bound = profile(env[prefix + "PROFILE_URL"]!.trim());
      if (!bound || bound.platform !== platform) fail("configuration_error");
      if (bound.url !== target.url) fail("not_bound");
      const data = dy ? await call("https://open.douyin.com/oauth/userinfo/", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ access_token: token, open_id: id }),
      }) : await call("https://openaccount.xiaohongshu.com/api/sns/v1/oauth2/batch_get_min_user_info", {
        method: "POST", headers: { "Content-Type": "application/json", ...auth(token) }, body: "{}",
      });
      if (dy ? Number(data.err_no ?? data.data?.error_code) !== 0 || Number(data.data?.error_code ?? 0) !== 0
             : data.code !== 0 || data.success !== true) fail("access_denied");
      if (data.data?.open_id !== id) fail("identity_mismatch");
      return ok({ via: dy ? "Douyin OAuth" : "Xiaohongshu OAuth", displayName: clean(data.data.nickname), binding: "operator" });
    }
    if (platform !== "YouTube") fail("invalid_profile");
    const url = new URL("https://www.googleapis.com/youtube/v3/channels");
    url.searchParams.set("part", "snippet,statistics");
    const isId = target.url.includes("/channel/");
    url.searchParams.set(isId ? "id" : "forHandle", handle);
    const u = (await call(url, { headers: { "X-Goog-Api-Key": env.YOUTUBE_API_KEY!.trim() } })).items?.[0];
    if (!u) fail("no_profile");
    if (!u.id || (isId && u.id !== handle)) fail("identity_mismatch");
    return ok({ via: "YouTube Data API", displayName: clean(u.snippet?.title), binding: "channel",
      bio: clean(u.snippet?.description, 500), followers: u.statistics?.hiddenSubscriberCount ? undefined : count(u.statistics?.subscriberCount),
      posts: count(u.statistics?.videoCount), views: count(u.statistics?.viewCount) });
  } catch (error) {
    return { status: "unavailable", retrievedAt, error: error instanceof Failure ? error.message : "connection_failed" };
  }
}
