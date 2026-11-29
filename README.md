# 🎙️ Bol-Tantra — "Boliye, form bhar jayega" :)

Voice-first Chrome extension (MV3) that turns any complex web form into a Hinglish conversation.
Built for the **Scaler x Wispr Hackathon** (theme: Everyday access for all / Public infrastructure).

## Run (judges)
```bash
docker compose up --build        # open http://localhost:3000
```
The Jan Seva Kendra mock portal loads with **no keys and no .env**. Without a Gemini key the page shows
"⚠️ Please set your Gemini Key in the settings".

## Use the extension (Chrome / Edge / Kiwi)
1. `chrome://extensions` → Developer mode → **Load unpacked** → `extension/`
2. Popup → ⚙️ Settings → paste your Gemini key (stored only in `chrome.storage.local`)
3. Open http://localhost:3000, click 🎤 and speak:
   *"Mera naam Rahul... nahi, Ramesh Kumar likho, umar pachees, mobile nau aath saat chhe paanch chaar teen do ek shunya, bukhar hai, kal subah."*

## Architecture
| Piece | File | Job |
|---|---|---|
| Ears | `content.js` | Web Speech recognition runs **in the page** (popups lose mic permission), silence detection, confidence < 0.6 → "Shor ke karan..." |
| Eyes | `content.js` | Walks DOM + open shadow roots, builds schema (label, type, options, required, current value) |
| Brain | `background.js` | Gemini 3.8 Flash, `responseMimeType: application/json`, Hinglish disfluency rules, strict type validation |
| Hands | `content.js` | Native prototype setters + `input/change/blur` events so React/Angular/Vue state updates |
| Mouth | `content.js` | Hinglish TTS: missing-field prompts and the **Voice Read-Back** before Submit |
| Overlay | `content.js` | Shadow-DOM glowing "Bol-Tantra AI is working..." panel, date-picker chips for "agle hafte" |

Model: default `gemini-3.8-flash`, falls back to the `gemini-flash-latest` alias on 404; editable in Settings.
Gemini 3.x rejects `temperature/top_p/top_k`, so none are sent.

## Privacy
No backend, no PII storage. Audio goes to the browser speech service; transcript + field labels go to Gemini
(text only). Key stays local. Digits (mobile/Aadhaar) are read back one by one before Submit.

## Layout
`extension/` · `web-host/` · `docs/PITCH_DECK.md` · `docs/VIDEO_SCRIPT.md` · `Dockerfile` · `docker-compose.yml` · `.env.example`
