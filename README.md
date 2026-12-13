# LifeBridge SevaSaathi

**Build 1.6** · **135 automated tests**

**LIFEBridge AI · Selected Scenario 6: Community Crisis Coordination · PromptWars × NEXORA**

**Live demo:** https://rdsteam18.github.io/sevasaathi-ai/

## Problem
During floods, food shortages and other crises, people report needs through scattered texts, photos and recordings. Residents and coordinators need to know what help is needed, where, how urgently, and what remains unverified.

## Solution
**Problem → Solution → Impact:** fragmented requests → clear, prioritized, bilingual help requests and explainable matching → fewer incomplete messages and better handoffs to verified responders. The prototype tracks saved requests and self-reported status, not actual response times or people helped.

## AI role
- **Offline:** transparent English/Hindi/Hinglish keyword classifier, separate urgency scoring with reasons, and explainable same-city matching. Results show 60 points for the need type and 40 for the same area, 24 for fictional city-wide coverage or 16 for a different area in the same city.
- **Gemini:** opt-in live multimodal analysis using Google’s [Gemini 3.5 Flash-Lite](https://aistudio.google.com/docs/models/gemini-3.5-flash-lite) of a short description and one anonymized image, screenshot or audio file. It can improve both drafts and flag potential danger, but cannot clear a locally flagged emergency. Use your own temporary, quota-limited key and choose **Send to Gemini**. The response is schema-checked; an invalid response, network failure or cancellation preserves the offline draft. Editing a request cancels the pending call and hides stale results. The default path works without a key.
- **Safety:** crisis contacts and recommended safety steps are selected by the app, not fabricated by the model. AI-assisted coding was used in development.

## Features
- Seven help types: food, shelter, medicine, blood, rescue, transport and volunteers.
- People affected, approximate location, urgency clues and a direct danger override.
- Ranked sample matches with a fit score and reason. Directory entries are fictional and cannot be contacted or dispatched. Government links are listed separately.
- Bilingual help request and trusted-contact SOS drafts; copy and download. The app sends nothing.
- Safety steps, a “Keep ready” list, six interactive samples, local tracking and a dashboard with separate sample and actual local counts.

## Demo
1. Click **Try a sample flood report** to run offline triage in one step. Use **Open Hindi draft** or **Open SOS draft**. See urgent guidance and official 112 above clearly labelled sample matches.
2. Load **Food for 50 people · sample**. Compare suggested community resources and why they match.
3. Switch Hindi/English, copy or download a draft, and save a local ID. Show sample counts separately.
4. Open the Gemini panel and opt in with a temporary key and a fictional or anonymized image/audio to show a live model-generated draft. Do not show the key in a video or screenshot.

## Submission materials

Use the [submission description and before/after protocol](SUBMISSION.md), [fictional flood media](flood-sample-fixture.png), and [three-case benchmark](EVIDENCE.md).

## Screenshots and presentation

The [one-minute demo script and shot list](DEMO.md) show the flood triage, Hindi draft, SOS, and food-matching flow. Use fictional reports for screenshots and video.

## Tech
One page. Pure HTML, CSS and vanilla JavaScript; no framework, build, CDN or external dependency. GitHub Pages hosts the app; no login is needed to open it. Internet and a valid key are required only for Gemini.

## How to run
Open `index.html` locally with the source files beside it. For GitHub Pages choose **Settings → Pages → Deploy from a branch → main → /(root)**.

## Architecture

The app has no build step or client dependencies. The main files are:

| File | Responsibility |
| --- | --- |
| `index.html` | Semantic report form, results, local case list and dashboard. |
| `styles.css` | Responsive layout, visible focus states, and reduced-motion support. |
| `app.js` | Constants and sample data; intake validation; triage, matching and bilingual drafts; case storage; optional Gemini; UI rendering; event handlers. |
| `tests.js` | Named unit and regression cases under seven groups, with CLI and visible browser results. |
| `ui.test.js` | Node built-in fake-DOM tests of form, storage and draft interactions. |
| `.github/workflows/test.yml` | Runs `npm test` on every push with Node.js 22. |
| `qa.html` / `qa.js` | Browser checks for reflow, labels, focus and text resizing. |
| `benchmark.js` | Reproducible comparison using fictional handoff examples only. |

The form validates and normalizes input before the decision engine runs.
The browser layer keeps intake validation, cancellable Gemini enhancement,
urgency display, and match-card rendering in separate functions. The engine
returns a result object; UI functions render it without recalculating the scores.
Saving writes only case metadata to browser storage. The offline form, including
Enter, never calls Gemini. The test runner is loaded only with `?test=1`.

## How the AI triage works

1. Normalize Hindi, English and Hinglish text and look for weighted category terms.
   A user-selected help type takes precedence over a keyword match.
2. Calculate urgency separately using the unchanged category baselines, waiting
   time, access concerns and vulnerable or large groups. Immediate danger uses the
   explicit danger flag or the existing danger signals, not a high score alone.
3. Rank fictional same-city resources by need and area. The visible reasons explain
   the fit; they do not confirm availability or promise dispatch.
4. Generate English and Hindi drafts. If the user selects **Send to Gemini**, the
   app validates the response before refining the result. Failed or canceled calls
   leave the offline result in place.

## Testing

- Run `npm test` from the repository root (Node.js 22+). No dependency install
  is required. This runs `node tests.js` and `node ui.test.js`.
- Build 1.6: **119/119 core + 16/16 fake-DOM UI = 135 passed, 0 failed**.
  The UI suite covers required fields, accessibility states, safe draft rendering,
  metadata-only saving, invalid stored data, bilingual toggles, edit invalidation,
  persisted case status, rejected media headers, Gemini fallback and cancellation,
  metadata-only rewrites of legacy cases, and keyboard/language markup.
- Run `npm run test:coverage` for the combined V8 coverage of `app.js` from
  the core and fake-DOM suites. On Node 24.24.0, the measured baseline was
  **95.03% lines, 90.31% branches, and 88.07% functions**. The coverage runner
  groups the core suite as one test file; use `npm test` for individual case
  totals. Coverage does not include the browser QA harness.
- Format source with Prettier 3.6.2 using the checked-in `.prettierrc`.
- Open the [browser test panel](https://rdsteam18.github.io/sevasaathi-ai/?test=1&v=1.6)
  for the 119 core results. The separate fake-DOM suite runs in Node only.
  The normal app does not load the browser test runner.
- GitHub Actions runs `npm test` on every push using Node.js 22. The
  [layout harness](https://rdsteam18.github.io/sevasaathi-ai/qa.html) checks
  responsive layout and accessibility behaviors separately. Mocked and
  negative API tests do not replace a successful live Gemini check.

## Accessibility
Semantic HTML, landmarks and skip link; explicit form labels, keyboard focus, text-based chart values, live statuses, mobile layout and reduced motion. Color is not the only priority indicator. Full WCAG AA conformance has not been independently audited.

## Security and responsible use
No hardcoded or stored keys. The optional Gemini key is used only for the immediate HTTPS request to Google and is cleared from the input. The standard Analyze offline action and Enter in the form never send to Gemini. An explicit button is required; recognizable links, email addresses and long digit strings are filtered from shared drafts and outbound text. This is not anonymity protection. The app does not redact attachments; any media sent to Gemini must be anonymized by the user beforehand. Never use private data or live identifiable photos for testing. Text is rendered with `textContent`, input size is bounded and the declared media type is checked against the file header, and downloads contain plain text. Only case metadata is saved locally. Legacy records are validated and only the
seven supported fields are retained when browser storage is next written. No personal data is required, no location lookup is performed, and no messages are sent. If anyone is in immediate danger in India, call [112](https://112.gov.in/). Do not rely on a sample match or AI score to make emergency decisions.

## Future scope
Replace fictional providers with consented, jurisdiction-verified entries, service area, availability timestamp and a verified coordinator. No cross-city matches or invented contact details are shown. Add language and accessibility testing with communities, a server-side model gateway with abuse controls, time-limited privacy-preserving requests, and measure median time from intake to a verified referral, the proportion of requests acknowledged, and the rate of completed handoffs. Compare against manually forwarded messages in a consented pilot; do not count sample matches as impact.
