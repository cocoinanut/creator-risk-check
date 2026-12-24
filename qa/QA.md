# Verification guide

[README](../README.md) · [Release boundaries](PUBLIC_RELEASE.md)

## Reproduce the checks

Use Node.js 22.13 or newer and npm from the repository root.

```sh
npm ci
npm test
npx tsc --noEmit
npm run build
```

The offline tests exercise fictional scoring, identity parsing, source attribution, provider errors, request boundaries, evidence grouping, conditional decisions, English backup exports, legacy restore and simulated cloud analysis. No live model key is needed.

## Browser acceptance checklist

| Scenario | Expected result |
| --- | --- |
| Open the app with a previous non-English preference | Navigation, dialogs, labels, examples, form and report render in English. |
| Open the fictional review and inspect Events | An allegation, a repost and a response remain separate within one group. |
| Upload a small English CSV and open a record | The date, event and source type are mapped correctly. The record starts pending. |
| Import the downloaded creator form | Consent and an HTTPS profile are required. Creator statements need separate verification. |
| Mark an attributable primary record verified and record identity and rationale | A conditional review stays in draft until the conditions are filled in. |
| Back up, restore and reload | Data stays in the same browser and retains original evidence and decisions. |
| Open Cloud analysis with the default configuration | The panel shows Off. A direct analysis POST is rejected and no provider request occurs. |
| Export a report | HTML includes the report and references. Images from the evidence library are omitted. |

## Screen references

[Events](timeline.png) · [Compare](compare.png) · [Public search](live-desktop.png) · [Scoring examples](desktop.png)

| Review desk on mobile | Public search on mobile |
| --- | --- |
| ![Mobile review desk](mobile.png) | ![Mobile search](live-mobile.png) |

The checks cover product behavior with sample data. Provider approval, real-model output quality, evidence truth and reviewer agreement require separate evaluation.
