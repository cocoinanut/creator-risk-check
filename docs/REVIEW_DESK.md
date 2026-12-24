# Review desk guide

[README](../README.md) · [Platform setup](PLATFORM_SETUP.md) · [Troubleshooting](#troubleshooting)

## Start a workspace

Run `npm ci` and `npm run dev` from the project root and open `/review` on the address printed in the terminal. To explore fictional records, use `/review?demo=1`. Demo edits last until you leave or reload the page.

If you have the prebuilt Apple silicon Mac package, extract the folder and double-click **Start Review Desk.command**. It requires Node.js 22.13 or newer. Keep the terminal open and visit [the local workspace](http://127.0.0.1:5193/review). Press Control+C to stop the server. The packaged version includes the macOS helper.

**Keep the address consistent.** The browser treats localhost and 127.0.0.1 as different sites. A port change also creates a different storage location. Use **Back up** before moving to another browser or changing projects.

## 1. Collect evidence

Create a profile in **Evidence**. Use a public profile link and confirm that it belongs to the intended creator. Each creator has a separate record. All candidates share the current brand brief.

| Input | How to prepare it |
| --- | --- |
| Pasted text, TXT or Markdown | Use one lead per line. Add the source, original date and event name where known. |
| CSV, TSV or XLSX | Use the downloadable template. Include a Text column. Use ISO dates such as 2026-08-04. Save older XLS workbooks as XLSX first. |
| PNG, JPG or WebP | Remove unrelated personal details. Compare OCR output with the image before marking it verified. |
| JSON | Import a returned creator form, a Live v2 export or a workspace backup. These have different effects, described below. |

Material uploads allow 10 MB per file, 40 MB per batch and 500 records per batch. Text records can contain up to 10,000 characters. XLSX uses saved values. Macros and formulas are never executed. The importer tries UTF-8 for text files and falls back to GB18030.

A small fictional CSV example follows. The URLs are placeholders. Replace them with actual sources before verifying any record.

```csv
Date,Event,Source,URL,Role,Text
2026-08-04,Disclosure question,Viewer,https://example.org/claim,Public allegation,A viewer questioned whether the post was sponsored.
2026-08-05,Disclosure question,Roundup,https://example.org/repost,Repost,The roundup repeated the same viewer comment.
2026-08-07,Disclosure question,Creator,https://example.org/reply,Creator response,The creator said a disclosure was added later.
```

Other roles include Primary source, Independent reporting, Commentary, Corrective action, Creator statement and Search lead. New records start pending. An automatically suggested category may be wrong.

### Request information from a creator

Select **Download creator form**. Send the HTML file through your usual channel. The creator opens it in a browser, fills it out, consents to the review and downloads a JSON file. They return that file to you and share redacted screenshots separately. The form does not submit to a server.

Use **Import form / JSON**. A matching profile URL lets you append the records to an existing profile. Treat self-reported data as a lead. A quote in a different currency stays in the evidence and is excluded from direct price comparisons.

## 2. Review an event

- Open a record to check its original wording, date, publisher, link, category and source type. Record what you checked and what remains uncertain.
- Give records the same event name to group them. Check suggested matches manually. Different people or dates can make similar wording misleading.
- The timeline uses the earliest available date. Unknown dates appear last. An allegation, a repost and a response can describe one event without providing three independent confirmations.
- Qualifying sources require **Verified** status, an original publisher, verification notes and either **Primary source** or **Independent reporting**. Repeated publishers, duplicate URLs and matching excerpts do not raise the count. The reviewer still needs to check independence.
- Excluded material stays in the workspace and is omitted from the report. A response or correction is evidence of a response, which may leave the underlying claim unresolved.

## 3. Compare candidates

Set a brand, campaign, goals, target tags, watch terms and budget in **Brand fit**. Use comma-separated tags. Matching uses whole tags and ignores case. A watch term can appear in a quotation or denial, so inspect each hit in context. The app does not translate tags or convert currencies. Switching currency clears existing prices and the budget after confirmation.

Use **Compare** to look at rates, overlap, missing evidence and follow-up questions side by side. A blank field means the information is missing.

## 4. Record a decision and export

Under **Events**, document how you verified the identity and explain your decision. A completed review requires no pending records, at least one qualifying source, an identity check, a rationale and a decision. **Proceed with conditions** also requires written conditions. A draft is exportable at any time.

In **Report**, choose **Export HTML report** or **Print / PDF**. Check sources and redact sensitive details before sharing. Backups contain the full workspace, including screenshots, and are unencrypted. Importing a backup replaces all candidates and the shared brief after confirmation. Both legacy v1 and English v2 backups are supported.

## Optional cloud analysis

Cloud analysis is off by default. No API account is needed for local review. The app checks local settings when it opens. This check makes no model request.

1. Use a provider that accepts non-streaming Chat Completions requests with Bearer authentication and can return structured JSON. Confirm the provider's retention policy, location and charges before sharing data.
2. Add the following keys to a private `.dev.vars` file at the repository root or next to the extracted Mac launcher. Keep any existing platform settings. Never put keys in client code, screenshots or source control.

```dotenv
CRC_LLM_ENABLED=0
CRC_LLM_ENDPOINT=
CRC_LLM_MODEL=
CRC_LLM_API_KEY=
```

3. Enter the complete trusted HTTPS endpoint ending in `/chat/completions`, a model identifier and the API key. Set the switch to `1` only when ready. Restart the server and refresh. **Configured** means the settings passed local validation. The first approved request tests connectivity. To disable, reset the switch to `0` and restart.
4. Open **Cloud analysis** and select up to eight excerpts. Each starts with the first 1,500 characters at most. Check the text and remove names, private details and links you do not have permission to share. Editing the preview leaves the original untouched and clears prior consent.
5. Confirm the destination and authorize this request. The server sends instructions, an English output requirement and the numbered excerpts. It does not attach files, creator profiles, campaign fields or reviewer notes. Any information left inside the excerpts is transmitted.
6. Check **Summary**, **Conflicting accounts** and **Next checks** against the numbered excerpts. The server checks reference ranges. It cannot determine whether a citation supports a claim. Closing clears the draft. It does not change the report or the decision.

The adapter permits one active request and four attempts per minute per running instance. Requests time out after 45 seconds without automatic retries. A provider may charge for a timed-out request. A malformed response or invalid citation is discarded. This release was tested with simulated responses only.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Empty workspace after restarting | Return to the original browser, hostname and port. If necessary, restore your private backup. |
| OCR unavailable | On macOS, run `sh scripts/review-local.sh` in a second terminal. The helper listens on 127.0.0.1:5197. Manual edits remain available. |
| Report stays in draft | Check open records, identity notes, source attribution, decision rationale and any required conditions. |
| Off or incomplete cloud settings | Check the local configuration file, the switch and the full endpoint. Restart from the folder containing your settings. |
| No public search results | Review [provider coverage](PLATFORM_SETUP.md), check the original URL and record missing evidence explicitly. |
