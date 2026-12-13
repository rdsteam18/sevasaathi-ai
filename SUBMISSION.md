# PromptWars x NEXORA — LifeBridge SevaSaathi

**Project title:** LifeBridge SevaSaathi  
**Track:** LIFEBridge AI, Scenario 6: Community Crisis Coordination  
**Public repository:** https://github.com/rdsteam18/sevasaathi-ai  
**Working demo:** https://rdsteam18.github.io/sevasaathi-ai/

## Paste-ready project description
LifeBridge SevaSaathi turns fragmented community crisis reports in Hindi, English or Hinglish into a structured request a coordinator can review. It identifies the type of help, explains urgency, separates immediate danger from high priority, and ranks clearly fictional example resources by need and area. Residents can review bilingual drafts and an SOS message, then choose how to share them. Official emergency links are separate; the app does not dispatch help. Its offline flow works without a login or API key. Optional, opt-in Gemini multimodal analysis can interpret anonymized photos or audio and refine the drafts. A small three-case comparison checks how many required handoff fields are present before and after structuring; it does not measure real-world response times.

## Gemini before/after demo protocol
1. Open the live app and choose **Try a sample flood report**. Show the raw Hinglish report beside the offline category, urgency reasons, matches and draft.
2. Download the included fictional **flood-sample-fixture.png** from the repo. It is a constructed scene card, not a real disaster photograph. It includes a fictional observation absent from the raw text: a school gate is reported closed.
3. On the app, expand **Optional Gemini**, insert your temporary key privately, select the fixture, then choose **Send to Gemini**. Do not include the key or personal data in any recording.
4. Capture the **Gemini assisted** badge and read the extra observation only if the output actually mentions it as an unverified report. If Gemini declines or misses it, say what happened. A screenshot showing **Offline analysis** is not proof of a successful Gemini call.

## 60-second speaking script
“During a crisis, a forwarded message often misses basic details. LifeBridge SevaSaathi turns Hindi, English or Hinglish reports into a clearer handoff. Here’s a fictional flood report. It flags immediate danger and puts India’s official 112 above the sample matches. Each match explains which need and location drove its score. I can open the Hindi draft or copy a trusted-contact SOS; nothing is sent for me. The offline flow works without a key. With an opted-in Gemini key, I can add anonymized media and ask Gemini to refine the draft. We tested three fictional requests for handoff completeness. The next step is to test verified referrals with real community partners, not to assume that demo matches represent help delivered.”

## Final checklist
- Submit both links, a short description, and a genuine screenshot or short demo video.
- Demonstrate a valid-key Gemini response where possible. Do not describe mocked or offline evidence as a live Gemini result.
- Avoid faces, names, exact addresses, credentials and actual personal records.
- Submit on your Hack2skill account before **5 PM IST**.
