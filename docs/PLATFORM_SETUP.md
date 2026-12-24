# Public search and platform setup

[README](../README.md) · [Review workflow](REVIEW_DESK.md) · [Cloud analysis](REVIEW_DESK.md#optional-cloud-analysis)

Open **Public search** from the review desk, or go to `/live`. The connectors retrieve leads for a human reviewer. A display name, a follower count or a matching handle cannot establish account ownership.

![Public search with the available lookup types and example URL buttons](../qa/live-desktop.png)

## Try a lookup without credentials

1. Under **Try a public URL**, choose **GitHub** or **The Daily**. The button fills the search field.
2. Click **Search public sources**. Check the candidate and original link before choosing **Check platform**. Where available, **Search indexes** is a separate action.
3. Inspect the returned source, retrieval time and coverage. If the service is unavailable, record the gap or add the original evidence manually.
4. Choose **Continue in review desk** and confirm the import. The desk requires a fresh review of imported records. You can also export the search as JSON and import it later.

### Supported inputs

This table describes the requests implemented in this repository. A keyless attempt can still fail because of URL format, provider permissions, geography, content visibility, rate limits or network conditions.

| Connector | Input | What the app requests without private settings |
| --- | --- | --- |
| GitHub | Public user URL or platform-specific handle | Display name, bio, followers, following and public repository count |
| Apple Podcasts | Show or episode URL | Publisher, show details, episode count and up to five recent episodes when available |
| Bluesky | Public profile or full domain handle | Display name, description and available account counts |
| YouTube | Full video, Shorts or supported watch link | Public oEmbed author and title metadata |
| TikTok | Full public profile or video URL | Public oEmbed metadata with a matching author where available |
| Instagram | Full post or Reel URL | An embed availability check. If supported, the preview loads from Instagram. The app does not infer audience statistics from an embed. |

Use the full destination URL for shortened links. Do not paste access tokens into the search field. A name search may contact Wikipedia. Public index research can also use GDELT. Brave Search is optional and requires both a configured key and an explicit selection in the UI.

## Configure additional sources

The default setup has no private credentials. In a source checkout, create `.dev.vars` in the repository root or add missing fields to your existing file. In the extracted Mac version, place it next to **Start Review Desk.command**. The [configuration template](../.env.example) lists the recognized fields.

```sh
# Only create a new file when no private configuration exists.
test -e .dev.vars || cp .env.example .dev.vars
```

Restart the server after editing the file. The interface reports configuration presence. Access, token validity and permissions are checked only when the request runs.

| Use case | Private settings | Scope in this app |
| --- | --- | --- |
| YouTube channel statistics | `YOUTUBE_API_KEY` | Channel ID or handle lookup. Hidden counts stay unavailable. |
| Authorized TikTok profile | `TIKTOK_USERNAME`, `TIKTOK_ACCESS_TOKEN` | The configured account only. Set `TIKTOK_STATS=1` only with the relevant permission. |
| Instagram professional account discovery | `META_IG_USER_ID`, `META_ACCESS_TOKEN`, optionally `META_GRAPH_VERSION` | Professional account data accessible to the configured account. |
| Douyin | `DOUYIN_PROFILE_URL`, `DOUYIN_OPEN_ID`, `DOUYIN_ACCESS_TOKEN` | One pre-authorized profile bound to the configured URL. |
| Xiaohongshu | `XHS_PROFILE_URL`, `XHS_OPEN_ID`, `XHS_ACCESS_TOKEN` | One pre-authorized profile bound to the configured URL. |
| Additional web search | `BRAVE_SEARCH_API_KEY` | Optional search requests. Provider charges may apply. |

The app does not obtain or refresh OAuth tokens. Use only credentials and accounts you are authorized to access. Do not put private values in `.env.example`, browser variables, reports or issue attachments. Keep the server local. Public platform lookups are restricted to loopback hosts.

## Review and export

Live research distinguishes index dates from publication dates. It can store the latest five manually saved snapshots per subject in the current browser. Save a snapshot before changing the research scope. After the sources change, review them again.

Mark the relevance of each source, add original material and document your rationale. A Live export contains the subject, retrieved sources, coverage, human review and review status. Its automated score is null. The desk keeps its own records and report criteria.

The local research route allows eight POST requests per minute per client bucket. Resolving the subject and checking a platform are separate requests. Wait for the limit to reset before retrying. The [search implementation](../lib/live/search.ts) and [platform adapter](../lib/live/platforms.ts) define the accepted URLs and returned fields.
