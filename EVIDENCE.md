# Controlled handoff evidence

**Three fictional Ahmedabad scenarios. No live emergency, external service, or live Gemini call.**

On this three-case fixture set, the same facts went from **12/18 handoff checklist items in raw messages to 18/18 in the app's handoff view**. All three raw messages already shared the need, location, number of people, and a time or danger clue. The app did not discover more facts. It consistently added a next action and an explicit unverified label.

| Fictional case | Same starting facts | Offline triage | Next action presented | Raw → handoff |
|---|---|---|---|---|
| Flood relief | Nikol, Ahmedabad; 12 people; rising water and blocked roads | Rescue · High 97/100 · possible immediate danger | Get to safety if possible; call [112](https://112.gov.in/) if anyone may be in immediate danger. | 4/6 → 6/6 |
| Food for 50 people | Maninagar, Ahmedabad; 50 people; food needed tonight | Food · High 83/100 · no immediate-danger flag | Confirm meal count and a safe distribution point with a verified relief group. | 4/6 → 6/6 |
| Shelter for an older couple | Paldi, Ahmedabad; two people; safe shelter needed tonight | Shelter · High 71/100 · no immediate-danger flag | Confirm availability, hours and accessibility with an official relief desk before traveling. | 4/6 → 6/6 |

## Reproduce

1. Run `node benchmark.js` from the repository root.
2. It loads the three existing sample reports and gives both paths the same known facts. The raw message appends the city so the unstructured baseline is not penalized for information available to the form.
3. Score each path on six equally weighted checklist items: need, area and city, number affected, urgency clue or reason, relevant next action to verify or contact help, and an explicit unverified label. A raw phrase counts if it clearly conveys the item without a field label.
4. The app path uses its existing offline validation, analysis, English draft and response steps; it does not call Gemini or a resource provider.

One developer run on Node v24.24.0, Linux/x64 measured **0.275 ms/report** for offline validation plus analysis: median of seven batch averages, 600 reports per batch, following warm-up. Reruns vary. This is **not** human completion time, browser end-to-end performance, network latency, or the time to get help.

## What this does and does not establish

- The examples show more complete handoff information in these three scripted cases and demonstrate the distinction between high priority and possible immediate danger.
- This is a small, non-independent fixture set, not real-world model accuracy, human testing, proof of faster emergency response, or proof of provider availability. Sample directory entries are fictional and are not counted as verified routes.
- A next pilot should recruit consenting coordinators, evaluate unseen multilingual reports, and measure time to a verified referral, percentage of handoffs with complete information, and false-negative/false-positive emergency flags. Do not collect private crisis details for a public demo.
