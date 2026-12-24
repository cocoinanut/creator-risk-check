import { lookup, readiness, type Settings } from "@/lib/live/platforms";
import { env } from "cloudflare:workers";
import { InputError, retrieve, targetFor } from "@/lib/live/search";
const headers = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};
const budgets = new Map<string, { count: number; reset: number }>();
let gdeltNext = 0;
function key() {
  return (
    env as unknown as Record<string, string>
  ).BRAVE_SEARCH_API_KEY?.trim();
}
function local(request: Request) {
  return ["127.0.0.1", "localhost", "[::1]"].includes(new URL(request.url).hostname);
}
const settings = env as unknown as Settings;
export async function GET(request: Request) {
  return Response.json(
    {
      braveConfigured: Boolean(key()),
      providers: ["Wikipedia", "GDELT"],
      platforms: local(request) ? readiness(settings) : null,
      scoringAvailable: false,
    },
    { headers },
  );
}
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin)
    return Response.json({ error: "invalid_origin" }, { status: 403, headers });
  if (!request.headers.get("content-type")?.includes("application/json"))
    return Response.json({ error: "invalid_query" }, { status: 415, headers });
  const now = Date.now();
  for (const [id, b] of budgets) if (b.reset < now) budgets.delete(id);
  const id =
    // Cloudflare supplies this header at its edge. Local requests share a bucket;
    // never trust a caller-supplied user ID as a quota identity.
    request.headers.get("cf-connecting-ip") ||
    "local";
  const budget = budgets.get(id) || { count: 0, reset: now + 60000 };
  if (budget.count >= 8 || budgets.size > 1000)
    return Response.json(
      { error: "rate_limited" },
      { status: 429, headers: { ...headers, "Retry-After": "60" } },
    );
  budget.count++;
  budgets.set(id, budget);
  try {
    if (Number(request.headers.get("content-length")) > 4096)
      throw new InputError("invalid_query");
    // Bound bytes while reading, including chunked bodies with no Content-Length.
    const reader = request.body?.getReader();
    if (!reader) throw new InputError("invalid_query");
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4096) {
        await reader.cancel();
        throw new InputError("invalid_query");
      }
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length; }
    const body = new TextDecoder().decode(bytes);
    let data;
    try {
      data = JSON.parse(body);
    } catch {
      throw new InputError("invalid_query");
    }
    if (!data || !["discover", "report", "platform"].includes(data.action))
      throw new InputError("invalid_query");
    if (data.action !== "discover" && data.confirmed !== true)
      throw new InputError("identity_required");
    if (data.action === "platform") {
      if (!local(request) || !origin)
        return Response.json({ error: "local_only" }, { status: 403, headers });
      const target = typeof data.query === "string" && data.query.length <= 2048 ? targetFor(data.query) : null;
      if (!target) throw new InputError("invalid_profile");
      const {items, ...official} = await lookup(target, settings);
      const a = official.account;
      const sources = items?.length ? items : a ? [{
        id:target.url,url:target.url,title:a.contentTitle || a.displayName,
        excerpt:a.contentTitle ? a.displayName : (a.bio || target.name),
        retrievedAt:official.retrievedAt,publishedAt:null,indexedAt:null,
        provider:a.via,publisher:new URL(target.url).hostname,
        scope:target.kind === "content" ? "official_content" : "official_profile",
      }] : [];
      return Response.json({ query: target.name, retrievedAt: official.retrievedAt, candidates: [],
        sources, coverage: [], official, score: null, evidenceStrength: "low" }, { headers });
    }
    if (data.action === "report") {
      if (now < gdeltNext)
        return Response.json(
          { error: "rate_limited" },
          { status: 429, headers: { ...headers, "Retry-After": "6" } },
        );
      gdeltNext = now + 6000;
    }
    const result = await retrieve(data.action, data.query, data.platform, {
      braveKey: data.includeBrave === true ? key() : undefined,
    });
    return Response.json(result, { headers });
  } catch (e) {
    return Response.json(
      { error: e instanceof InputError ? e.message : "request_failed" },
      { status: e instanceof InputError ? 400 : 502, headers },
    );
  }
}
