<div align="center">

<img src="assets/Bol-Tantra%20Voice-First%20Banner.png" alt="Bol-Tantra: The Voice-First OS for Bharat" width="100%" />

<br/>

### 🎙️ &nbsp;*"Boliye, form bhar jayega."*

**A voice-first Chrome extension that turns any complex web form into a Hinglish conversation.**
Speak naturally. Correct yourself mid-sentence. Hear it read back. Done.

<br/>

[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-FF9933?style=for-the-badge&logo=googlechrome&logoColor=white&labelColor=2C3A56)](extension/manifest.json)
[![Gemini](https://img.shields.io/badge/Brain-Gemini%20Flash--Lite-FF9933?style=for-the-badge&logo=googlegemini&logoColor=white&labelColor=2C3A56)](extension/background.js)
[![Hinglish](https://img.shields.io/badge/Speech-Hinglish%20%C2%B7%20hi--IN%20%C2%B7%20en--IN-138808?style=for-the-badge&labelColor=2C3A56)](#-smart-hinglish-understanding)
[![Docker](https://img.shields.io/badge/Demo-docker%20compose%20up-2496ED?style=for-the-badge&logo=docker&logoColor=white&labelColor=2C3A56)](#-quick-start)

![Dependencies](https://img.shields.io/badge/runtime%20dependencies-0-22C55E?style=flat-square&labelColor=2C3A56)
![Backend](https://img.shields.io/badge/backend-none-22C55E?style=flat-square&labelColor=2C3A56)
![Build](https://img.shields.io/badge/build%20step-none-22C55E?style=flat-square&labelColor=2C3A56)
![Works offline](https://img.shields.io/badge/offline%20fallback-yes-FF9933?style=flat-square&labelColor=2C3A56)
![Hackathon](https://img.shields.io/badge/Scaler%20%C3%97%20Wispr-Hackathon-E11D48?style=flat-square&labelColor=2C3A56)

<br/>

<img src="assets/visuals/voice-to-form (2).svg" alt="Animated demo: a Hinglish sentence with a self-correction becomes a filled OPD form" width="100%" />

</div>

<br/>

## 📑 Table of contents

[The problem](#-the-problem) · [What it does](#-what-it-does) · [See it](#-see-it) · [Features](#-features) · [Architecture](#-architecture) · [The conversation loop](#-the-conversation-loop) · [Smart Hinglish understanding](#-smart-hinglish-understanding) · [Resilience](#-resilience) · [Strict validation](#-strict-validation) · [Privacy](#-privacy--safety) · [Quick start](#-quick-start) · [Configuration](#-configuration) · [Project structure](#-project-structure) · [By the numbers](#-by-the-numbers) · [Known limitations](#-known-limitations) · [Roadmap](#-roadmap)

<br/>

## 🇮🇳 The problem

<img src="assets/visuals/problem.svg" alt="886M internet users, 55% rural, 98% access Indic-language content. Yet forms are English-first." width="100%" />

India's next hundreds of millions of users are rural, mobile-first and comfortable in **Hindi, Hinglish and regional languages**, but government and healthcare forms are still English-labelled, keyboard-heavy and unforgiving of a single wrong digit. At a Common Service Centre ([CSC](https://www.digitalindia.gov.in/di_ecosystem/csc-e-governance-services-india-ltd/): the access points for citizen e-services) a 12-field form can mean ten minutes of hunting for keys, one typo in a mobile number, and starting over.

> **Hackathon theme:** *Everyday access for all / Public infrastructure.*
> Bol-Tantra makes the forms that already exist speak the user's language. No new portal required.

<br/>

## ✨ What it does

1. **Tap 🎤** on any page that has a form.
2. **Speak** in Hinglish, however messy: *"Mera naam Rahul… nahi, Ramesh Kumar likho, umar pachees, mobile nau aath saat chhe paanch chaar teen do ek shunya, bukhar hai, kal subah."*
3. **Watch** the fields fill in, correctly typed, validated, with a glowing overlay.
4. **Listen** as Bol-Tantra asks for anything missing and reads your mobile number back digit by digit.
5. Say **"sahi hai"**. The form submits. Nothing is sent until the user confirms.

<br/>

## 📸 See it

<div align="center">
<img src="assets/visuals/showcase.png" alt="Bol-Tantra filling the Jan Seva Kendra OPD form, with the extension popup beside it" width="100%" />
<sub>Captured from the real extension code running in Chromium (microphone mocked). Field values come from the built-in offline parser.</sub>
</div>

<br/>

<table>
<tr>
<td width="50%" align="center"><b>Before</b><br/><img src="assets/screenshots/portal-empty.png" alt="Empty Jan Seva Kendra demo portal" width="100%"/></td>
<td width="50%" align="center"><b>After one sentence</b><br/><img src="assets/screenshots/portal-filled.png" alt="Same portal, filled by voice, with confetti" width="100%"/></td>
</tr>
</table>

<br/>

## 🚀 Features

<img src="assets/visuals/features.svg" alt="Eight headline features of Bol-Tantra" width="100%" />

<br/>

| | Feature | How it works |
|---|---|---|
| 🔄 | **Self-correction** | The *final* intent wins: *"Age 24… sorry 26"* → `26`. Fillers (`um`, `matlab`, `haan`, `likho`, `bharo`) are ignored. |
| 🔢 | **Number words → digits** | `pachees` → 25 · `nau aath saat chhe paanch chaar teen do ek shunya` → `9876543210`. Roman and Devanagari. |
| 📅 | **Date intelligence** | `kal`, `parso`, `aaj`, `somvar`…`ravivar`, *"agle hafte Monday"* → ISO date. Vague ("agle hafte") → tap-to-pick date chips. |
| 🛡️ | **Strict validation** | Bad values are **never** filled; the user is asked again. See [rules](#-strict-validation). |
| 🔊 | **Voice Read-Back** | Before Submit, digits are spoken one by one: *"Aapka mobile number 9 8 7 6 5 4 3 2 1 0 hai."* |
| 🎧 | **Noise guard** | Recognition confidence `< 0.6` is never sent to the AI: *"Shor ke karan sunayi nahi diya…"* |
| ⚛️ | **Framework-safe fill** | Native prototype setters + `input` / `change` / `blur` events, so React, Angular and Vue state really updates. |
| 🌐 | **Shadow-DOM aware** | Walks the DOM *and* open shadow roots (web components). |
| 📴 | **Offline fallback** | No key? API down? A rule-based Hindi + Devanagari parser keeps working. |
| 🎉 | **Delight** | Glow overlay, pulsing mic, dependency-free confetti when the form completes (respects `prefers-reduced-motion`). |

<br/>

## 🧱 Architecture

Bol-Tantra is built like a body: **Ears, Eyes, Brain, Hands, Mouth**.

<img src="assets/visuals/anatomy.svg" alt="The five organs: Ears, Eyes, Brain, Hands, Mouth" width="100%" />

<br/>

| Organ | File | Job |
|---|---|---|
| 👂 **Ears** | `content.js` | Web Speech recognition runs **in the page** (popups lose mic permission), silence detection, confidence `< 0.6` → "Shor ke karan…" |
| 👁️ **Eyes** | `content.js` | Walks DOM + open shadow roots, builds a schema (label, type, options, required, current value) |
| 🧠 **Brain** | `background.js` | Gemini Flash-Lite with `responseMimeType: application/json`, Hinglish disfluency rules, strict type validation |
| ✋ **Hands** | `content.js` | Native prototype setters + `input` / `change` / `blur` events so React / Angular / Vue state updates |
| 👄 **Mouth** | `content.js` | Hinglish TTS: missing-field prompts and the **Voice Read-Back** before Submit |
| 🎛️ **Overlay** | `content.js` | Shadow-DOM glowing "Bol-Tantra AI is working…" panel, date-picker chips for "agle hafte" |

### System view

<img src="assets/visuals/architecture.svg" alt="System architecture: browser tab, service worker, speech service and Gemini API" width="100%" />

### End-to-end sequence

```mermaid
%%{init: {'theme':'base','themeVariables':{'primaryColor':'#2C3A56','primaryTextColor':'#F8FAFC','primaryBorderColor':'#FF9933','lineColor':'#FF9933','actorBkg':'#2C3A56','actorBorder':'#FF9933','actorTextColor':'#F8FAFC','signalColor':'#FF9933','signalTextColor':'#F8FAFC','noteBkgColor':'#FFF7ED','noteTextColor':'#0f172a'}}}%%
sequenceDiagram
    autonumber
    actor U as User
    participant C as content.js
    participant S as Speech service
    participant B as background.js
    participant G as Gemini API
    U->>C: Tap the floating mic
    C->>S: Start recognition (hi-IN)
    U->>S: "Ramesh Kumar likho, umar pachees..."
    S-->>C: transcript + confidence
    C->>C: collectSchema() walks DOM and shadow roots
    C->>B: PROCESS {transcript, schema, lastAsked}
    alt key set and API reachable
        B->>G: generateContent (JSON mode)
        G-->>B: {fields, missing, prompt, ambiguous}
        B->>B: validate() against the schema
    else no key, 429/5xx chain exhausted, or offline
        B->>B: offlineParse() rule-based
    end
    B-->>C: validated fields
    C->>C: applyField(): strict checks, native setter, events
    C->>U: Hinglish TTS: next missing field or Voice Read-Back
    U->>C: "Sahi hai"
    C->>C: click Submit, clear session state
```

<br/>

## 🔁 The conversation loop

<img src="assets/visuals/conversation-loop.svg" alt="Listen, gate, think, fill, checks, read-back, submit, with retry and correction loops" width="100%" />

Each session runs for at most **8 turns**. Every failure path ends in a polite Hinglish question, never a silent wrong fill.

<br/>

## 💬 Smart Hinglish understanding

The Brain's system prompt encodes the rules a human clerk would apply:

| Spoken | Understood as | Rule |
|---|---|---|
| *"Mera naam Rahul… nahi, Ramesh Kumar likho"* | `Ramesh Kumar` | Final intent wins |
| *"Age 24… sorry 26"* | `26` | Self-correction |
| *"nau aath saat chhe paanch chaar teen do ek shunya"* | `9876543210` | Digit words → digits |
| *"kal"* / *"parso"* / *"aaj"* | tomorrow / day after / today | Computed from the real `today` |
| *"agle hafte Monday"* | Monday of the **next** calendar week | Weeks start Monday |
| *"agle hafte"* (no day) | ❓ asks, shows date chips | Vague dates are never guessed |
| *"bukhar"* · *"khansi"* · *"pet dard"* · *"sir dard"* | `Fever` · `Cough / Cold` · `Stomach Pain` · `Headache` | Mapped to the form's own options |
| *"subah"* / *"dopahar"* | Morning / Afternoon slot | Slot radios |
| *"संजय कपूर"* | `Sanjay Kapoor` | Names transliterated to Roman |
| *"Suresh ji"* | `Suresh` | Honorifics dropped |

Weekdays: `somvar/peer` Mon · `mangalvar` Tue · `budhvar` Wed · `guruvar/veervar` Thu · `shukravar` Fri · `shanivar` Sat · `ravivar` Sun.

### Verified: the offline parser, live

These outputs are from actually running `offlineParse()` from `background.js` against the demo form's schema (no API key, no network):

| Utterance | Filled |
|---|---|
| *"Mera naam Rahul… nahi, Ramesh Kumar likho, umar pachees, mobile nau aath … shunya, bukhar hai, kal subah"* | `patientName: Ramesh Kumar` · `mobile: 9876543210` · `reason: Fever` · `apptDate: tomorrow` · `slot: Morning` |
| *"मेरा नाम संजय कपूर उम्र 45 … खांसी है परसों दोपहर"* | `patientName: संजय कपूर` · `age: 45` · `mobile: 9876543210` · `reason: Cough / Cold` · `slot: Afternoon` |
| *"my name is Priya Sharma age 31 female mobile 9876501234 headache agle hafte monday"* | `patientName: Priya Sharma` · `age: 31` · `gender: Female` · `mobile` · `reason: Headache` · `apptDate: next-week Monday` |

<br/>

## 🛟 Resilience

<img src="assets/visuals/fallback-chain.svg" alt="Model fallback chain ending in the offline parser" width="100%" />

| Situation | Behaviour |
|---|---|
| Model id unknown (`404`) | Try the next model in the chain: `gemini-3.5-flash-lite` → `gemini-3.6-flash` → `gemini-flash-latest` |
| `429` / `500` / `502` / `503` / `504` | One retry after 700 ms, per model |
| No key, network failure, other API error | Rule-based **offline parser** (name, age, mobile, reason, date, gender, slot; Hindi + Devanagari). The panel says "⚠️ Please set your Gemini Key in the settings" |
| `400` / `403` (bad key) | Clear message: *"Gemini key galat hai"* |
| Model returns junk JSON | *"AI ka jawab samajh nahi aaya, dobara boliye."* |

> Gemini 3.x rejects `temperature` / `top_p` / `top_k`, so none are sent.

<br/>

## ✅ Strict validation

Validation happens **twice**: once on the Brain's output (`validate()` in `background.js`), once at injection time (`applyField()` in `content.js`).

| Field | Rule | If it fails |
|---|---|---|
| Mobile | Strip `+91` / `91` / `0`, then exactly **10 digits starting 6-9** | *"Mobile number 10 digit ka hona chahiye…"* |
| Aadhaar | Exactly **12 digits** | *"Aadhaar number 12 digit ka hota hai…"* |
| Number (age…) | Digits only, respects `min` / `max` | *"Yeh sankhya sahi nahi lagi…"* |
| Date | `YYYY-MM-DD`, respects `min` / `max` | *"Yeh tareekh sahi nahi hai…"* |
| Select / radio | Must fuzzy-match one real option | Not filled |
| Unknown keys | Anything not in the page's schema is dropped | Ignored |

**Voice submit:** after the read-back, saying *"sahi hai"* submits, but only if every required field is filled. Anything else is treated as a correction.

<br/>

## 🔐 Privacy &amp; safety

<img src="assets/visuals/privacy.svg" alt="What stays on device, what the browser speech service sees, what Gemini receives" width="100%" />

- **No backend, no PII storage.** The API key lives only in `chrome.storage.local`.
- **Sensitive-field masking:** values of fields matching `aadhaar | mobile | phone | pan | account | card | otp | cvv` already on the page are replaced with `(filled)` before anything is sent.
- **Be aware:** what you *say* is the transcript, and the transcript goes to Gemini as text, spoken digits included. Raw audio goes only to the browser's own speech service.
- **Prompt-injection aware:** field labels, options and values come from an *untrusted web page*; the Brain is told to treat them strictly as data.
- **Shared-computer friendly:** digits are read back one by one, session state is cleared on submit, and an incomplete form is never submitted.

<br/>

## ⚡ Quick start

### 1 · Run the demo portal (judges, no keys needed)

```bash
docker compose up --build        # open http://localhost:3000
```

The **Jan Seva Kendra** mock portal loads with **no keys and no `.env`**. Without a Gemini key the page shows *"⚠️ Please set your Gemini Key in the settings"* and the offline parser takes over.

### 2 · Load the extension (Chrome / Edge / Kiwi)

<table>
<tr>
<td width="62%">

1. Open `chrome://extensions` and switch on **Developer mode**
2. Click **Load unpacked** and select the `extension/` folder
3. Open the popup → **⚙️ Settings** → paste your [Gemini API key](https://aistudio.google.com/apikey) (stored only in `chrome.storage.local`)
4. Open <http://localhost:3000>, click **🎤** and speak:

> *"Mera naam Rahul… nahi, Ramesh Kumar likho, umar pachees, mobile nau aath saat chhe paanch chaar teen do ek shunya, bukhar hai, kal subah."*

</td>
<td width="38%" align="center">
<img src="assets/screenshots/popup.png" alt="Extension popup with settings" width="260"/>
</td>
</tr>
</table>

<details>
<summary><b>Troubleshooting</b></summary>

| Symptom | Fix |
|---|---|
| "Mic ki permission dein" | Address bar 🔒 → Microphone → **Allow** |
| "Is browser me voice recognition nahi hai" | Use Chrome or Edge (Web Speech API required) |
| No 🎤 button on a page | The button only appears on pages that have fillable fields |
| Popup says it can't run | It doesn't run on `chrome://`, `edge://`, `about:` pages. Open a normal site |
| "Gemini key galat hai" | Re-check the key in Settings |

</details>

<br/>

## 🔧 Configuration

| Setting | Where | Default |
|---|---|---|
| Gemini API key | Popup → ⚙️ Settings (`chrome.storage.local`) | none |
| Model | Popup → ⚙️ Settings | `gemini-3.5-flash-lite` |
| Speech language | Popup → ⚙️ Settings | `hi-IN` (Hinglish / Hindi); `en-IN` (Indian English) |

`.env.example` documents the defaults (`GEMINI_API_KEY`, `GEMINI_MODEL`). The extension itself reads the key from the popup, never from the environment, and **a real key must never be committed**.

<details>
<summary><b>Tunable constants</b> (in <code>content.js</code> / <code>background.js</code>)</summary>

| Constant | Value | Meaning |
|---|---|---|
| `MAX_TURNS` | 8 | Max conversation turns per session |
| `LOW_CONF` | 0.6 | Below this recognition confidence, ask the user to repeat |
| `SILENCE_MS` | 2000 | Silence that ends an utterance |
| No-speech timeout | 9000 ms | Nobody spoke at all |
| Retry delay | 700 ms | One retry on 429 / 5xx |
| Panel auto-hide | 7000 ms | After the session ends |

</details>

<br/>

## 📁 Project structure

```text
Bol-Tantra/
├── extension/                 # Chrome MV3 extension (load this folder)
│   ├── manifest.json          #   permissions: activeTab, scripting, storage
│   ├── content.js             #   Ears · Eyes · Hands · Mouth · Overlay (373 lines)
│   ├── background.js          #   Brain: Gemini call, fallback chain, validate(), offlineParse()
│   ├── popup.html / .js / .css#   mic trigger + settings
├── web-host/
│   └── index.html             # "Jan Seva Kendra" OPD demo portal (no framework, no keys)
├── assets/
│   ├── visuals/               # README graphics (SVG / PNG)
│   └── screenshots/           # real UI captures
├── Dockerfile                 # nginx:1.27-alpine serves the portal + the extension folder
├── docker-compose.yml         # localhost:3000 → 80
└── .env.example
```

**Tech:** JavaScript (ES2020, no bundler) · Chrome Extensions Manifest V3 · Web Speech API (recognition + synthesis) · Google Gemini `generateContent` · nginx · Docker Compose.

<br/>

## 📊 By the numbers

<img src="assets/visuals/loc.svg" alt="Lines of code per file and zero dependencies" width="100%" />

<br/>

## 🚧 Known limitations

Honest notes, so nobody is surprised:

- Works on the **top frame** only (content script does not run in iframes) and **open** shadow roots only.
- Web Speech recognition needs **Chrome / Edge** and, in practice, a network connection.
- The offline parser is intentionally basic: it does not map dropdowns like Hospital or Department, and it understands digit *words* only for phone-length runs (use digits for age).
- The popup offers `hi-IN` and `en-IN`; other Indian languages are not yet exposed.
- Aadhaar is checked for length (12 digits), not for the Verhoeff checksum.

<br/>

## 🧭 Roadmap

- [ ] More languages in Settings (Tamil, Bengali, Marathi, Telugu…)
- [ ] Aadhaar Verhoeff checksum + PIN-code lookup
- [ ] Multi-frame support (`all_frames`) for embedded government forms
- [ ] Dropdown-aware offline mode (hospital, department, state)
- [ ] On-device speech recognition for fully offline use

<br/>

---

<div align="center">

<img src="assets/Bol-Tantra%20Orange%20Soundwave%20Logo.png" alt="Bol-Tantra logo" width="140" />

**Bol-Tantra** · *The Voice-First OS for Bharat*

Built for the **Scaler × Wispr Hackathon** · Theme: *Everyday access for all / Public infrastructure*

Made with ❤️ by **CODERUDRA-X (Shreyansh Srivastava)**

<sub>Sources: <a href="https://ibef.org/news/india-s-internet-users-to-exceed-900-million-in-2025-driven-by-indic-languages">IBEF, citing IAMAI × Kantar "Internet in India 2024"</a> · <a href="https://www.digitalindia.gov.in/di_ecosystem/csc-e-governance-services-india-ltd/">Digital India: CSC e-Governance Services</a></sub>

</div>
