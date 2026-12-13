# LifeBridge SevaSaathi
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

## Testing
`node tests.js` or open the live URL with `?test=1` and inspect the browser console. You can also enter `runSevaSaathiTests()` in the console. Build 1.2: **53 automated tests** cover safety-critical Hindi/Hinglish cues, localized counts, field limits, contact filtering, matching, stale requests, schema validation and mocked Gemini success/failures. [Layout harness](https://rdsteam18.github.io/sevasaathi-ai/qa.html) measures the app at 320 CSS pixels and under 200% text-size stress. Negative and mocked tests do not replace a valid-key end-to-end Gemini check.
Manual: try a keyboard-only report; load all six samples; check 112 for a rescue case; try a missing location and invalid count; switch Hindi and download; save, toggle and reload a case; try an invalid Gemini key and check fallback; verify successful live Gemini separately with an authorized key and synthetic inputs.

## Accessibility
Semantic HTML, landmarks and skip link; explicit form labels, keyboard focus, text-based chart values, live statuses, mobile layout and reduced motion. Color is not the only priority indicator. Full WCAG AA conformance has not been independently audited.

## Security and responsible use
No hardcoded or stored keys. The optional Gemini key is used only for the immediate HTTPS request to Google and is cleared from the input. The standard Analyze offline action and Enter in the form never send to Gemini. An explicit button is required; recognizable links, email addresses and long digit strings are filtered from shared drafts and outbound text. This is not anonymity protection. Never use private data or live identifiable photos for testing. Text is rendered with `textContent`, input size is bounded and the declared media type is checked against the file header, and downloads contain plain text. Only case metadata is saved locally. No personal data is required, no location lookup is performed, and no messages are sent. If anyone is in immediate danger in India, call [112](https://112.gov.in/). Do not rely on a sample match or AI score to make emergency decisions.

## Future scope
Replace fictional providers with consented, jurisdiction-verified entries, service area, availability timestamp and a verified coordinator. No cross-city matches or invented contact details are shown. Add language and accessibility testing with communities, a server-side model gateway with abuse controls, time-limited privacy-preserving requests, and measure median time from intake to a verified referral, the proportion of requests acknowledged, and the rate of completed handoffs. Compare against manually forwarded messages in a consented pilot; do not count sample matches as impact.
