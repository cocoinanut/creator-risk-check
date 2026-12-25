![Creator Risk Check. Review evidence, compare creators and document your partnership decision.](docs/cover.png)

# Creator Risk Check

[**Try the interactive demo**](https://cocoinanut.github.io/creator-risk-check/) · [**Download v0.2.0**](https://github.com/cocoinanut/creator-risk-check/releases/tag/v0.2.0) · [**Sample report (PDF)**](https://cocoinanut.github.io/creator-risk-check/sample-report.pdf)

A local-first workspace for influencer marketing teams. Trace a claim to its original source, compare creators against a campaign brief and record why you would proceed or pause.

**Start with the repost.** Open the [fictional campaign](https://cocoinanut.github.io/creator-risk-check/) and inspect record **E02**. Does it independently confirm the viewer’s claim? Compare three creators, pick one and print your decision. The guided demo needs no installation, sign-in or API key. It resets on refresh.

![23-second walkthrough of inspecting a repost, comparing three fictional creators and putting a partnership on hold](docs/walkthrough.gif)

[Run locally](#quick-start) · [Review guide](docs/REVIEW_DESK.md) · [Example CSV](docs/example-evidence.csv) · [Public sources](docs/PLATFORM_SETUP.md) · [Changelog](CHANGELOG.md) · [Launch kit](docs/LAUNCH_KIT.md)

## Quick start

**Apple silicon Mac** — Download the [Mac ZIP from the release](https://github.com/cocoinanut/creator-risk-check/releases/tag/v0.2.0), extract it and open **Start Review Desk.command** with Node.js 22.13 or newer installed. Keep the terminal open and visit [the local workspace](http://127.0.0.1:5193/review). The preview package is unsigned.

**From source** — Follow the steps below for the full workspace. The bundled local walkthrough uses two creators. The browser demo above adds a third candidate and only accepts fictional inputs.

You need **Node.js 22.13 or newer**, npm and Git. The sample cases and manual review workflow run without API keys. The interface, offline intake form and report templates are in English. Original evidence keeps its own language.

```sh
git clone https://github.com/cocoinanut/creator-risk-check.git
cd creator-risk-check
npm ci
npm run dev
```

Open [the fictional review](http://localhost:5173/review?demo=1). If the terminal prints a different address, append `/review?demo=1` to it. Keep the server running while you work. Press **Control+C** to stop it.

For your own project, open [the review desk](http://localhost:5173/review). Use the same browser, hostname and port each time. Browser storage is separate for each address.

## Walk through a case

![Evidence timeline for the fictional disclosure dispute in the full workspace](qa/timeline.png)

A viewer says a camera review lacked an ad disclosure. A roundup repeats the claim, and the creator says they added a disclosure later. What can the team actually establish?

1. Open **Events** for **Weekend Unboxed**. Three entries describe the same dispute. The repost adds no independent confirmation.
2. Select a timeline entry to inspect its excerpt, publisher and verification status in **Evidence**. The separate sponsored review documents one disclosure. It cannot settle the earlier allegation.
3. Open **Brand fit**, then **Compare**. The sample budget is CNY 18,000. Weekend Unboxed quotes CNY 16,000. Forest Notes quotes CNY 21,000 and matches a different audience segment.
4. Open **Report**. The sample remains a draft because evidence still needs review. Export HTML or use **Print / PDF** to share the outstanding questions.

The sample is fictional and resets on reload. It never replaces your saved workspace.

![Two fictional candidates compared by content, audience, price, evidence coverage and next checks](qa/compare.png)

## Choose a starting point

| You have… | Open | What happens |
| --- | --- | --- |
| A spreadsheet, screenshots or pasted text | [Review desk](http://localhost:5173/review) | Import records, check their sources and group related events. |
| A name, handle or public link | [Public search](http://localhost:5173/live) | Confirm the subject, inspect available sources, then bring selected research into the desk for review. |
| A creator willing to share details | [Offline intake form](public/creator-intake.html) | Download the HTML file, send it to the creator and import the JSON they return. |
| A question about the illustrative scoring model | [Scoring examples](http://localhost:5173/) | Explore three fictional cases and inspect the example weights and source records. |

**Real creators receive no automatic risk score.** A missing result can mean a service was unavailable or an account was inaccessible. The reviewer records the decision, the evidence and any conditions.

## What runs locally

| Capability | Setup | Data boundary |
| --- | --- | --- |
| Evidence review, comparisons and reports | Included | Workspace data stays in the current browser. |
| Screenshot OCR and semantic suggestions | Optional macOS helper | Apple Vision and NaturalLanguage process inputs on the Mac. Keyword rules and manual review work without the helper. |
| Public research | Optional [provider settings](docs/PLATFORM_SETUP.md) | Searches send queries or selected public URLs to the relevant providers. Availability varies. |
| Cloud-assisted review | **Off by default** · [Set up later](docs/REVIEW_DESK.md#optional-cloud-analysis) | Each request requires explicit approval. Only the selected excerpts and temporary numbers are included as evidence. |

For local OCR on macOS, install the Xcode Command Line Tools and run the following in a **second terminal** from the repository root. Keep it running alongside the app.

```sh
sh scripts/review-local.sh
```

## Save and share safely

- **Back up** downloads a plaintext JSON file with your records and original screenshots. Store it privately. Restoring a backup replaces the current workspace after confirmation.
- **Export HTML report** includes evidence excerpts and links. Screenshot files stay out of the report. Check the content before sharing it.
- This is a single-reviewer application. It has no shared accounts, team permissions, hosted intake service or continuous monitoring. Keep the server on loopback.

## Development

The UI uses React and TypeScript with Vinext. The same research and analysis routes run in the local Workers preview and the packaged Mac server.

```sh
npm test
npx tsc --noEmit
npm run build
```

| Path | Responsibility |
| --- | --- |
| [app/review](app/review) and [lib/review](lib/review) | Intake, local storage, evidence grouping, comparison and reports |
| [app/live](app/live) and [lib/live](lib/live) | Identity selection, platform connectors and source coverage |
| [app/api/analysis](app/api/analysis) | Server-side, opt-in cloud model adapter |
| [lib/demo-data.ts](lib/demo-data.ts) | Fictional examples and illustrative scoring rules |
| [tests](tests) | Offline regression tests with simulated provider responses |

See the [design decisions](docs/CASE_STUDY.md), [verification notes](qa/QA.md) and [release boundaries](qa/PUBLIC_RELEASE.md). For help, [open an issue](https://github.com/cocoinanut/creator-risk-check/issues) with reproduction steps and fictional data. Omit credentials, private screenshots and workspace backups.

## License

Third-party components retain their own licenses. No additional reuse license is granted for the original project code in this release.
