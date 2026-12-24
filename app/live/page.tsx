"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Search,
  Globe,
  ExternalLink,
  FileText,
  ScanLine,
  Check,
  LoaderCircle,
  Download,
  X,
  Settings2,
} from "lucide-react";

import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
  SheetClose,
} from "@/components/ui/sheet";
import type { Candidate, LiveResult, Source } from "@/lib/live/search";
import { Directory, PlatformResult } from "./platform-ui";
import type { Outcome } from "@/lib/live/platforms";
import { publicUrl } from "@/lib/live/search";
import "./live.css";
type Report = LiveResult & { official?: Outcome };
const scopes: Record<string, string> = {
  reference: "Encyclopedia references; not identity verification",
  profiles: "Profile candidates in the search index",
  recent: "Index dates within three years; coverage is incomplete",
  response: "Public response queries within three years",
  history: "Additional search without a date restriction",
  news_3months: "News index from the last three months, up to 20 items",
  web: "Optional web search disabled",
  official_content: "Public platform metadata, not a content assessment",
  official_profile: "Platform profile, ownership unverified",
  content_not_fetched: "Content URL parsed, not yet retrieved",
  profile_not_fetched: "Profile URL parsed; platform data not retrieved",
};
const errors: Record<string, string> = {
  local_only: "Use a local address for platform access.",
  invalid_query: "Enter a 2–180 character name, @handle or profile URL without search operators.",
  invalid_profile: "Enter a supported HTTPS profile or content URL. Expand short links in your browser first.",
  platform_required: "Choose the platform for this @handle.",
  identity_required: "Confirm the research subject first.",
  rate_limited: "Search is rate limited. Please try again later.",
  access_denied: "Provider denied access. Check service credentials or access.",
  provider_error: "The provider did not return valid data.",
  connection_failed: "The provider could not be reached or timed out.",
  request_failed: "Search failed. Please try again later.",
};
export default function LivePage() {


  const [configured, setConfigured] = useState<boolean | null>(null);
  const [query, setQuery] = useState("");
  const [includeBrave, setIncludeBrave] = useState(false);
  const [platform, setPlatform] = useState("");
  const [result, setResult] = useState<Report | null>(null);
  const [available, setAvailable] = useState<Record<string, boolean> | null>();
  const [marks, setMarks] = useState<Record<string,string>>({});
  const [subject, setSubject] = useState<Candidate | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [drawer, setDrawer] = useState<Source | null>(null);
  const [filter, setFilter] = useState("all");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => {
    fetch("/api/live")
      .then((r) => {
        if (!r.ok) throw new Error();
        return r.json() as Promise<{ braveConfigured: boolean; platforms: Record<string, boolean> | null }>;
      })
      .then((d) => { setConfigured(d.braveConfigured); setAvailable(d.platforms); })
      .catch(() => setConfigured(null));
    return () => controller.current?.abort();
  }, []);
  const [lastAction, setLastAction] = useState<"discover" | "report" | "platform">("discover");
  async function request(action: "discover" | "report" | "platform", candidate?: Candidate) {
    setLastAction(action);
    controller.current?.abort();
    const abort = new AbortController();
    controller.current = abort;
    setBusy(action);
    setError("");
    setResult(null);
    setMarks({});
    setDrawer(null);
    setFilter("all");
    if (action === "discover") setSubject(null);
    else setSubject(candidate!);
    try {
      const response = await fetch("/api/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: abort.signal,
        body: JSON.stringify({
          action,
          query: candidate
            ? candidate.kind !== "reference"
              ? candidate.url
              : candidate.name
            : query,
          platform,
          confirmed: action !== "discover",
          includeBrave: configured === true && includeBrave,
        }),
      });
      const data = (await response.json()) as Report & { error?: string };
      if (!response.ok) throw new Error(data.error || "request_failed");
      if (!abort.signal.aborted) {
        if (action === "report" && result?.official && subject?.id === candidate?.id) {
          data.official = result.official;
          const original = result.sources.filter(s=>s.scope.startsWith("official_"));
          data.sources = [...original,...data.sources.filter(s=>!original.some(item=>item.id===s.id))];
        }
        setResult(data);
      }
    } catch (e) {
      if (!abort.signal.aborted)
        setError(
          e instanceof Error && errors[e.message]
            ? e.message
            : "request_failed",
        );
    } finally {
      if (!abort.signal.aborted) setBusy("");
    }
  }
  const date = (s: string | null) =>
    s
      ? new Date(s).toLocaleString("en-GB", {
          timeZoneName: "short",
        })
      : "Not supplied; check the original";
  const list =
    result?.sources.filter((s) => filter === "all" || s.provider === filter) ||
    [];
  return (
    <div className="shell live-shell">
      <header className="topbar">
        <Link className="brand" href="/">
          <span className="brandmark">
            <ScanLine size={24} />
          </span>
          Creator Risk Check
        </Link>
        <div className="live-header-actions">
          <Link href="/" className="live-back">
            <ArrowLeft size={15} /> {"Demo cases"}
          </Link>
          <a className="review-goto" href="/review">{"Review desk"}</a>
          
        </div>
      </header>
      <main className="live-main">
        <div className="live-heading">
          <div>
            <div className="live-kicker">
              <span /> LIVE · {"PUBLIC SOURCE RESEARCH"}
            </div>
            <h1>{"Start with real sources."}</h1>
            <p>
              {"Confirm the subject. Review the evidence. Make the decision."}
            </p>
          </div>
          <span className="live-pill">
            {"Research preview · no automated score"}
          </span>
        </div>
        <form
          className="live-search"
          onSubmit={(e) => {
            e.preventDefault();
            request("discover");
          }}
        >
          <Search size={21} />
          <input
            aria-label={"Search public sources"}
            placeholder={"Profile, public video, podcast URL, name or @handle"}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            maxLength={2048}
            required
            disabled={!!busy}
          />
          <button className="primary" disabled={!!busy}>
            {busy ? (
              <LoaderCircle className="live-spin" size={17} />
            ) : (
              <Search size={17} />
            )}{" "}
            {"Search public sources"}
          </button>
        </form>
        {query.trim().startsWith("@") && (
          <label className="live-platform">
            {"Which platform is this @handle on?"}
            <select
              aria-label={"Account platform"}
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              disabled={!!busy}
            >
              <option value="">{"Choose platform"}</option>
              {["YouTube", "Instagram", "TikTok", "Bluesky", "GitHub"].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
        )}
        <div className="live-source-note">
          <Globe size={15} />
          <span>{"Free sources by default"}</span>
          {configured && <label><input type="checkbox" checked={includeBrave} onChange={e=>setIncludeBrave(e.target.checked)} />
            {"Enable Brave Search (charges may apply)"}</label>}
          <a href="#live-setup">{"Source setup"}</a>
        </div>
        {!subject && !busy && <Directory available={available} pick={(url)=>{
          setQuery(url); setResult(null); setError(""); setSubject(null);
          document.querySelector<HTMLInputElement>(".live-search input")?.focus();
        }} />}
        {busy && (
          <section className="live-panel live-loading" aria-live="polite">
            <LoaderCircle className="live-spin" />
            <div>
              <h2>
                {busy === "discover"
                  ? "Finding potential matches…"
                  : "Retrieving public sources…"}
              </h2>
              <p>
                {"Platform queries take up to 10 seconds. Public indexes may take 20–90 seconds."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                controller.current?.abort();
                setBusy("");
                setSubject(null);
              }}
            >
              {"Cancel"}
            </button>
          </section>
        )}
        {error && (
          <div className="live-error" role="alert">
            {errors[error]}
            <button
              onClick={() =>
                request(lastAction, subject || undefined)
              }
            >
              {"Retry"}
            </button>
          </div>
        )}
        {result && !subject && (
          <section className="live-panel">
            <div className="live-section-head">
              <h2>{"01 / Confirm the subject"}</h2>
              <span>
                {result.candidates.length} {"candidates"}
              </span>
            </div>
            <p className="live-muted">
              {"Check the profile first. Platform lookup contacts only that platform. Index search sends the query to public providers."}
            </p>
            {!result.candidates.length && (
              <div className="live-empty">
                <h3>
                  {"No candidate could be confirmed"}
                </h3>
                <p>
                  {"No match does not mean no risk. Try an exact social profile URL or configure web search for wider coverage."}
                </p>
              </div>
            )}
            {result.candidates.map((c) => (
              <article className="live-candidate" key={c.id}>
                <div className="live-monogram">
                  {c.name.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <strong>{c.name}</strong>
                  <small>
                    {c.platform} ·{" "}
                    {c.kind === "content" ? "Content · owner unverified" : c.kind === "profile"
                      ? "Unverified profile"
                      : "Reference entry"}
                  </small>
                  <p>{c.description}</p>
                  <a href={c.url} target="_blank" rel="noopener noreferrer">
                    {"Check source"}{" "}
                    <ExternalLink size={12} />
                  </a>
                </div>
                <div className="platform-actions">
                  {c.kind !== "reference" && <button className="primary" onClick={() => request("platform", c)}>
                    {"Check platform"}
                  </button>}
                  {c.kind !== "content" && !(["Douyin","Xiaohongshu"].includes(c.platform)) && <button className={c.kind === "profile" ? "alt-action" : "primary"} onClick={() => request("report", c)}>
                    {"Search indexes"}
                  </button>}
                </div>
              </article>
            ))}
          </section>
        )}
        {result && subject && (
          <>
            {result.official && <PlatformResult outcome={result.official} subject={subject}
              web={subject.kind !== "content" && !result.coverage.length && !["Douyin", "Xiaohongshu"].includes(subject.platform) ? () => request("report", subject) : undefined}
              retry={!result.coverage.length ? () => request("platform", subject) : undefined} />}
            <section className="live-risk-card">
              <div>
                <div className="live-kicker">
                  {"SELECTED SUBJECT · OWNERSHIP UNVERIFIED"}
                </div>
                <h2>{result.official?.account?.contentTitle || subject.name}</h2>
                <a href={subject.url} target="_blank" rel="noopener noreferrer">
                  {subject.platform} <ExternalLink size={14} />
                </a>
                <p>
                  {"Verify account ownership, original content and responses before deciding."}
                </p>
                <small>
                  {"Retrieved: "}
                  {date(result.retrievedAt)}
                </small>
              </div>
              <div className="live-no-score">
                <strong>—</strong>
                <b>{"Not scored"}</b>
                <span>{"Evidence sufficiency: low"}</span>
              </div>
            </section>
            <div className="live-stats">
              <div>
                <strong>{result.sources.length}</strong>
                <span>{"deduplicated source leads"}</span>
              </div>
              <div>
                <strong>
                  {result.coverage.filter((c) => c.status === "checked").length + (result.official?.status === "checked" ? 1 : 0)}
                </strong>
                <span>
                  {"queries returned successfully"}
                </span>
              </div>
              <div>
                <strong>0 / 6</strong>
                <span>
                  {"dimensions ready for auto-scoring"}
                </span>
              </div>
            </div>
            <div className="live-columns">
              <section className="live-panel">
                <div className="live-section-head">
                  <h2>
                    {"02 / Sources & evidence leads"}
                  </h2>
                  <select
                    aria-label={"Filter sources"}
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="all">{"All sources"}</option>
                    {[...new Set(result.sources.map((s) => s.provider))].map(
                      (p) => (
                        <option key={p}>{p}</option>
                      ),
                    )}
                  </select>
                </div>
                <p className="live-muted">
                  {"Check original links for identity and context. Metadata and search results cannot substantiate claims alone."}
                </p>
                {!list.length && (
                  <div className="live-empty">
                    {"No sources. Add original evidence under Human review."}
                  </div>
                )}
                {list.map((s) => (
                  <article className="live-source" key={s.id}>
                    <div className="live-source-meta">
                      <span>{s.provider}</span>
                      <span>{s.publisher}</span>
                    </div>
                    <button
                      className="live-source-title"
                      onClick={() => setDrawer(s)}
                    >
                      {s.title}
                    </button>
                    <p>
                      {s.excerpt ||
                        "This index supplied a title and link without a content excerpt."}
                    </p>
                    <div className="live-source-bottom">
                      <span>{markLabel(marks[s.id])}</span>
                      <button onClick={() => setDrawer(s)}>
                        <FileText size={14} />{" "}
                        {"Evidence details"}
                      </button>
                    </div>
                  </article>
                ))}
              </section>
              <ReviewPanel key={subject.id} subject={subject} result={result} onMarks={setMarks} />
            </div>
          </>
        )}
        {result && result.coverage.length > 0 && !result.candidates.some(c=>c.kind !== "reference") && (
          <section className="live-panel">
            <div className="live-section-head">
              <h2>{"Source coverage & gaps"}</h2>
              <small>{date(result.retrievedAt)}</small>
            </div>
            <div className="live-coverage">
              {result.coverage.map((c, i) => (
                <div key={i}>
                  <strong>{c.provider}</strong>
                  <span className={"coverage-state " + c.status}>
                    {c.status === "checked"
                      ? "Queried"
                      : c.status === "unavailable"
                        ? "Unavailable"
                        : "Not configured"}
                  </span>
                  <p>{scopes[c.scope]}</p>
                  <small>
                    {c.status === "checked"
                      ? `${c.count} ${"indexed results; not comprehensive"}`
                      : c.error
                        ? errors[c.error]
                        : "No data retrieved from this source"}
                  </small>
                </div>
              ))}
            </div>
            <div className="live-gap">
              <strong>{"Not covered in this search"}</strong>
              <p>
                {"Complete platform histories, video/audio, deleted content, comment samples, authorized audience data, contracts and private performance. Indexed pages do not constitute a platform audit. The news index queries only three months; three-year content and material older events still need review."}
              </p>
            </div>
          </section>
        )}
        {!result && !busy && !error && (
          <div className="live-intro">
            <div>
              <span>01</span>
              <h3>{"Confirm identity"}</h3>
              <p>
                {"Disambiguate names and choose a platform for handles."}
              </p>
            </div>
            <div>
              <span>02</span>
              <h3>{"Inspect real sources"}</h3>
              <p>
                {"Keep original links, retrieval dates and coverage gaps."}
              </p>
            </div>
            <div>
              <span>03</span>
              <h3>{"Record your review"}</h3>
              <p>
                {"Verify original material and responses before deciding."}
              </p>
            </div>
          </div>
        )}
        <details className="live-panel live-setup" id="live-setup">
          <summary>
            <span className="live-setup-label">
              <Settings2 size={17} aria-hidden="true" />
              {"Source setup & capabilities"}
            </span>
          </summary>
          <div>
            <h3>{"Official platform setup"}</h3>
            <p>{"Set private .dev.vars using .env.example and restart. TikTok supports public lookup attempts. Douyin and Xiaohongshu require pre-authorized accounts, Instagram account metrics require a professional account, and YouTube channel metrics require an API key."}</p>
            <h3>{"Basic public sources"}</h3>
            <p>
              {"Wikipedia and GDELT need no API key here, but access depends on the network and provider. Encyclopedia entries help identify subjects; news indexes provide leads. Many creators will not be covered."}
            </p>
            <h3>Brave Search</h3>
            <p>
              {"Set BRAVE_SEARCH_API_KEY in the project .dev.vars file and restart. Keys stay on the server; never enter them in search or commit them to GitHub. Hosted deployments require a separate server secret."}
            </p>
            <p>
              {"When configured: candidate search makes up to one request; research makes up to three (recent, responses, historical). Charges and limits depend on your provider plan."}
            </p>
            <a
              href="https://api-dashboard.search.brave.com/documentation/quickstart"
              target="_blank"
              rel="noopener noreferrer"
            >
              {"Official setup guide"}{" "}
              <ExternalLink size={13} />
            </a>
            <p>
              {"This version does not generate AI risk judgments. Search snippets are leads; scores, audiences and brand fit need fuller original material and a validated review method."}
            </p>
          </div>
        </details>
      </main>
      <Sheet
        open={!!drawer}
        onOpenChange={(open) => {
          if (!open) setDrawer(null);
        }}
      >
        <SheetContent className="live-drawer" showCloseButton={false}>
          <SheetClose
            className="live-drawer-close"
            aria-label={"Close evidence"}
          >
            <X size={20} />
          </SheetClose>
          <SheetTitle>{"Source details"}</SheetTitle>
          <SheetDescription>
            {"Source record · content and attribution unverified"}
          </SheetDescription>
          {drawer && (
            <>
              <span className="live-pill">
                {markLabel(marks[drawer.id])} · {"Not a finding"}
              </span>
              <h2>{drawer.title}</h2>
              <a
                className="live-origin"
                href={drawer.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {"Open original source"}{" "}
                <ExternalLink size={15} />
              </a>
              <p className="live-url">{drawer.url}</p>
              <dl>
                <dt>{"Publisher / provider"}</dt>
                <dd>
                  {drawer.publisher} / {drawer.provider}
                </dd>
                <dt>{"Original publication date"}</dt>
                <dd>{date(drawer.publishedAt)}</dd>
                <dt>
                  {"Index discovery or update date (not publication)"}
                </dt>
                <dd>{date(drawer.indexedAt)}</dd>
                <dt>{"Retrieved at"}</dt>
                <dd>{date(drawer.retrievedAt)}</dd>
              </dl>
              <h3>{"Source excerpt"}</h3>
              <p>
                {drawer.excerpt ||
                  "No content excerpt was returned. Open the source to read it."}
              </p>
              <h3>{"What this supports"}</h3>
              <p>
                {"Only that the provider returned this lead at retrieval time. It does not independently establish an event, account ownership or current partnership risk."}
              </p>
              <h3>
                {"Limitations & alternative explanations"}
              </h3>
              <p>
                {"Snippets may be truncated, outdated or about a namesake. Reposts may repeat one event. Index dates may reflect discovery or updates. Check originals, responses, follow-ups and independent sources. No negative results does not imply low risk."}
              </p>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
function markLabel(mark: string) {
  return ({relevant:"Relevant", claim:"Unverified claim",
    opinion:"Opinion", excluded:"Excluded"} as Record<string,string>)[mark] || "Unreviewed lead";
}
type Evidence = { url:string; excerpt:string; event:string; role:string };
type Review = {
  evidence: Evidence[];
  snapshot?: string;
  checked: boolean[];
  notes: string;
  decision: string;
  reason: string;
  sourceStates: Record<string, string>;
};
const emptyReview = (): Review => ({
  evidence: [],
  checked: [false, false, false],
  notes: "",
  decision: "pending",
  reason: "",
  sourceStates: {},
});
function ReviewPanel({
  subject,
  result, onMarks,
}: {
  subject: Candidate;
  result: Report;
  onMarks: (marks: Record<string, string>) => void;
}) {

  const [entry, setEntry] = useState<Evidence>({url:subject.kind === "content" ? subject.url : "",excerpt:"",event:"",role:"original"});
  const [feedback, setFeedback] = useState("");

  const roles: Record<string,string> = {original:"Original", repost:"Repost", response:"Response", followup:"Follow-up", claim:"Allegation"};
  const snapshot = JSON.stringify([result.official?.account ?? null, result.sources.map(s=>[s.id,s.title,s.excerpt]).sort(),result.coverage.map(c=>[c.provider,c.status])]);
  const key = `creator-risk-live-review-v1:${subject.id}`;
  const [initial] = useState(() => {
    let previous = false;
    let history: {at:string; contents:string}[] = [];
    let review = emptyReview();
    try {
      const archive = JSON.parse(localStorage.getItem(key+":history") || "[]");
      if (Array.isArray(archive)) history = archive.filter(x=>x && typeof x.contents==="string" && typeof x.at==="string");
      const r = JSON.parse(localStorage.getItem(key) || "null");
      if (
        r &&
        Array.isArray(r.checked) &&
        r.checked.length === 3 &&
        r.checked.every((v: unknown) => typeof v === "boolean") &&
        typeof r.notes === "string" &&
        typeof r.reason === "string" &&
        ["pending", "candidate", "hold"].includes(r.decision) &&
        r.sourceStates &&
        typeof r.sourceStates === "object"
      )
      {
        const evidence = Array.isArray(r.evidence) ? r.evidence.filter((e:Evidence)=>e && typeof e.url==="string" && publicUrl(e.url) && typeof e.excerpt==="string" && typeof e.event==="string" && typeof e.role==="string") : [];
        if (r.snapshot === snapshot) review = {...r,evidence};
        else {
          previous = true;
          review = {...emptyReview(), evidence, notes:[r.notes,r.reason].filter(Boolean).join("\n")};
        }
      }
      return {review, previous, history, saved:true};
    } catch {
      return {review, previous, history, saved:false};
    }
  });
  const [history, setHistory] = useState(initial.history);
  const [review, setReview] = useState<Review>(initial.review);
  const [saved, setSaved] = useState(initial.saved);
  const previous = initial.previous;
  useEffect(() => { onMarks(review.sourceStates); }, [review.sourceStates, onMarks]);
  function update(change: Partial<Review>) {
    const next = {...review,...change};
    setReview(next);
    try {
      localStorage.setItem(key, JSON.stringify({...next,snapshot}));
      setSaved(true);
    } catch { setSaved(false); }
  }
  const cited = result.sources.filter(s=>review.sourceStates[s.id]==="relevant").map(s=>s.url);
  const draft = review.decision === "pending" || !review.reason.trim() || !review.checked.every(Boolean)
    || (!cited.length && !review.evidence.some(e=>["original","response","followup"].includes(e.role)));
  function exportData() {
    return JSON.stringify({
      schemaVersion: 2, exportedAt: new Date().toISOString(), subject, retrieval: result,
      humanReview: {...review,snapshot:undefined}, relevantSources: cited,
      reviewStatus: draft ? "draft" : "recorded", automatedScore: null,
    }, null, 2);
  }
  function archive() {
    try {
      const next = [{at:new Date().toISOString(), contents:exportData()},...history].slice(0,5);
      localStorage.setItem(key+":history", JSON.stringify(next));
      setHistory(next);
      setFeedback("Snapshot saved locally.");
    } catch { setFeedback("Could not save. Download instead."); }
  }
  function download(contents: string) {
    const url = URL.createObjectURL(
      new Blob([contents], {
        type: "application/json",
      }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = "creator-risk-research.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const checks = [
    "Verify account ownership; cross-platform merging needs public links or a creator statement.",
    "Read originals, responses and follow-ups; deduplicate reposts and separate facts, allegations and opinions.",
    "Request recent sponsorship disclosures, authorized audience data and explanations of material past events.",
  ];
  return (
    <aside className="live-panel live-review">
      <div className="live-section-head">
        <h2>{"03 / Human review"}</h2>
        <span>{review.checked.filter(Boolean).length}/3</span>
      </div>
      <p className="live-muted">
        {"Saved in this browser. Save a snapshot before adding indexes or changing the review."}
      </p>
      {previous && <p className="review-alert">{"Sources changed or came from an older version. Notes and evidence retained. Review again."}</p>}
      <details className="evidence-editor" open={!result.sources.length}>
        <summary>{"Add evidence"} · {review.evidence.length}</summary>
        <form onSubmit={e=>{
          e.preventDefault();
          const url = publicUrl(entry.url.trim());
          if(!url || !entry.excerpt.trim() || !entry.event.trim()) return setFeedback("Add an event, a valid HTTPS source and an excerpt.");
          if(review.evidence.some(v=>v.url===url && v.event===entry.event.trim())) return setFeedback("Source already added to this event.");
          update({evidence:[...review.evidence,{...entry,url,event:entry.event.trim(),excerpt:entry.excerpt.trim()}]});
          setEntry({...entry,url:"",excerpt:""});
          setFeedback("");
        }}>
          <label>{"Event · use the same name to group"}
            <input required maxLength={100} value={entry.event} onChange={e=>setEntry({...entry,event:e.target.value})}/></label>
          <label>{"Source type"}<select value={entry.role} onChange={e=>setEntry({...entry,role:e.target.value})}>
            {Object.entries(roles).map(([v,n])=><option key={v} value={v}>{n}</option>)}</select></label>
          <label>{"Source URL"}<input type="url" required placeholder="https://" maxLength={2048} value={entry.url} onChange={e=>setEntry({...entry,url:e.target.value})}/></label>
          <label>{"Excerpt and date"}<textarea required maxLength={2500} value={entry.excerpt} onChange={e=>setEntry({...entry,excerpt:e.target.value})}/></label>
          <button className="alt-action">{"Add evidence"}</button>
        </form>
      </details>
      {[...new Set(review.evidence.map(e=>e.event))].map(event=><section className="review-event" key={event}>
        <b>{event}</b>
        {review.evidence.filter(e=>e.event===event).map(e=><div key={e.url}>
          <a href={e.url} target="_blank" rel="noopener noreferrer">{roles[e.role]} ↗</a>
          <p>{e.excerpt}</p>
          <button type="button" onClick={()=>update({evidence:review.evidence.filter(v=>v!==e)})}>{"Remove"}</button>
        </div>)}
      </section>)}
      <span aria-live="polite">{feedback}</span>
      {checks.map((c, i) => (
        <label className="live-check" key={i}>
          <input
            type="checkbox"
            checked={review.checked[i]}

            onChange={(e) =>
              update({
                checked: review.checked.map((v, j) =>
                  i === j ? e.target.checked : v,
                ),
              })
            }
          />
          <span>{c}</span>
        </label>
      ))}
      <label>
        {"Human partnership decision"}
        <select
          value={review.decision}

          onChange={(e) => update({ decision: e.target.value })}
        >
          <option value="pending">
            {"Further review required"}
          </option>
          <option value="candidate">
            {"Consider for shortlist (human)"}
          </option>
          <option value="hold">
            {"Recommend holding (human)"}
          </option>
        </select>
      </label>
      <label>
        {"Reasoning & unresolved questions"}
        <textarea
          value={review.reason}

          maxLength={5000}
          onChange={(e) => update({ reason: e.target.value })}
          placeholder={"Cite sources and explain how gaps affect your decision."}
        />
      </label>
      {draft && (
        <small className="live-error">
          {"Draft · choose a decision, complete checks, give reasons and mark a relevant source or add primary evidence."}
        </small>
      )}
      <details>
        <summary>{"Triage each source"}</summary>
        {result.sources.map((s) => (
          <label className="live-triage" key={s.id}>
            <a href={s.url} target="_blank" rel="noopener noreferrer">
              {s.title} <ExternalLink size={11} />
            </a>
            <select
              aria-label={`${"Source status"}: ${s.title}`}
              value={review.sourceStates[s.id] || "unreviewed"}
              onChange={(e) =>
                update({
                  sourceStates: {
                    ...review.sourceStates,
                    [s.id]: e.target.value,
                  },
                })
              }
            >
              <option value="unreviewed">{"Unreviewed"}</option>
              <option value="relevant">
                {"Reviewed: relevant"}
              </option>
              <option value="claim">
                {"Public allegation: unverified"}
              </option>
              <option value="opinion">
                {"Comment or opinion"}
              </option>
              <option value="excluded">
                {"Exclude: unrelated or duplicate"}
              </option>
            </select>
          </label>
        ))}
      </details>
      <label>
        {"Review notes"}
        <textarea
          value={review.notes}

          maxLength={10000}
          onChange={(e) => update({ notes: e.target.value })}
        />
      </label>
      <small aria-live="polite">
        {saved ? <Check size={13} /> : null}{" "}
        {saved
          ? "Saved in this browser only"
          : "Browser storage unavailable; export your notes"}
      </small>
      <button className="live-export review-goto" onClick={()=>{
        try{sessionStorage.setItem("review-handoff",exportData());
          // Force a full navigation so the offline build can read this tab’s handoff.
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign("/review")}
        catch{setFeedback("Export JSON and import it in the review desk.")}
      }}>{"Continue in review desk →"}</button>
      <button className="live-export" onClick={()=>download(exportData())}>
        <Download size={15} />{" "}
        {"Export sources & review"}
      </button>
      <button className="alt-action" onClick={archive}>{"Save snapshot"}</button>
      <small>{"Last 5 local snapshots per subject."}</small>
      {history.map((h,i)=><div className="history-row" key={h.at}>
        <button onClick={()=>download(h.contents)}>↓ {new Date(h.at).toLocaleString("en-GB")}</button>
        <button onClick={()=>{
          const next=history.filter((_,j)=>j!==i);
          try { localStorage.setItem(key+":history",JSON.stringify(next)); setHistory(next); }
          catch { setSaved(false); }
        }}>{"Delete"}</button>
      </div>)}
    </aside>
  );
}
