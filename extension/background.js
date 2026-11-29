// Bol-Tantra "Brain": turns a noisy Hinglish transcript + live form schema into validated JSON.
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL = 'gemini-flash-latest'; // alias, used if the pinned model id is not found
const API = 'https://generativelanguage.googleapis.com/v1beta/models/';

const SYSTEM = `You are Bol-Tantra, a voice form-filling brain for semi-literate Indian users.
Input JSON: {today, weekday, transcript, lastAsked, schema[]}. Transcript is speech-to-text of Hinglish / Indian English with heavy accents and may contain recognition errors.
Each schema item: key, label, type, required, options, value (current).
RULES:
1. Map speech ONLY to keys present in schema. Never invent keys. Never hallucinate: if a value was not said, omit the key.
2. Self-correction / disfluency: the FINAL intent wins. "Mera naam Rahul... nahi, Ramesh Kumar likho" => Ramesh Kumar. "Age 24... sorry 26" => 26. Ignore fillers (um, matlab, haan, likho, bharo).
3. Number words to digits: "pachees"=25, "chhabbees"=26, "paintalis"=45, "nau aath saat chhe paanch chaar teen do ek shunya"=9876543210. Mobile/Aadhaar/number types: digits only.
4. Dates as YYYY-MM-DD using "today". kal=tomorrow, parso=day after, aaj=today, "agle Monday"=next Monday. If the date is vague ("agle hafte", "next week") do NOT fill it; set "ambiguous" to {"key":<date key>,"prompt":"Agla hafta yani kaunsi tarikh? Monday ya Tuesday?"}.
5. select/radio: return exactly one string from options (bukhar=>Fever, khansi/zukaam=>Cough / Cold, pet dard=>Stomach Pain, sir dard=>Headache, subah=>Morning slot, dopahar=>Afternoon slot). Free-text symptoms may also go into a textarea key.
6. Names: Proper Case, no honorifics (drop "ji"). Checkbox: "true"/"false".
7. If lastAsked is set, a short answer (just digits or a word) belongs to that key.
8. "missing": required keys still empty after your fill. "prompt": ONE polite Roman-script Hinglish sentence asking for the first missing field using the person's first name, e.g. "Amit ji, form pura karne ke liye apna mobile number bataiye." Empty string if nothing missing.
Return ONLY JSON: {"fields":{"<key>":"<value>"},"missing":["<key>"],"prompt":"","ambiguous":null}`;

chrome.runtime.onMessage.addListener((msg, _sender, send) => {
  if (msg.type !== 'PROCESS') return;
  process(msg).then(send).catch((e) => send({ error: String(e.message || e) }));
  return true; // async response
});

const call = (model, key, body) => fetch(`${API}${model}:generateContent`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
  body: JSON.stringify(body),
});

async function process({ transcript, schema, lastAsked }) {
  const { geminiKey, geminiModel } = await chrome.storage.local.get(['geminiKey', 'geminiModel']);
  if (!geminiKey) throw new Error('KEY_NOT_SET');
  const now = new Date();
  const payload = {
    today: now.toLocaleDateString('en-CA'),
    weekday: now.toLocaleDateString('en-US', { weekday: 'long' }),
    transcript, lastAsked: lastAsked || null, schema,
  };
  // NOTE: Gemini 3.x rejects temperature/top_p/top_k, so none are sent.
  const body = {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: 'user', parts: [{ text: JSON.stringify(payload) }] }],
    generationConfig: { responseMimeType: 'application/json' },
  };
  const model = geminiModel || DEFAULT_MODEL;
  let res = await call(model, geminiKey, body);
  if (res.status === 404 && model !== FALLBACK_MODEL) res = await call(FALLBACK_MODEL, geminiKey, body);
  if (res.status === 400 || res.status === 403) {
    const t = await res.text();
    throw new Error(/API key|API_KEY|permission/i.test(t) ? 'KEY_INVALID' : `Gemini ${res.status}: ${t.slice(0, 160)}`);
  }
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  const data = await res.json();
  const raw = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '{}';
  let parsed;
  try { parsed = JSON.parse(raw.replace(/```json|```/g, '').trim()); }
  catch { throw new Error('AI ka jawab samajh nahi aaya, dobara boliye.'); }
  return validate(parsed, schema);
}

// Strict type validation: only known keys, coerce numbers/phones/dates, drop junk.
function validate(out, schema) {
  const byKey = Object.fromEntries(schema.map((s) => [s.key, s]));
  const fields = {};
  for (const [k, v] of Object.entries(out.fields || {})) {
    const s = byKey[k];
    if (!s || v === null || v === '' || typeof v === 'object') continue;
    let val = String(v).trim();
    if (s.type === 'number') { const n = parseInt(val.replace(/\D/g, ''), 10); if (Number.isNaN(n)) continue; val = String(n); }
    else if (s.type === 'tel') val = val.replace(/[^\d+]/g, '');
    else if (s.type === 'date' && !/^\d{4}-\d{2}-\d{2}$/.test(val)) continue;
    else if (/aadhaar|aadhar/i.test(k + s.label)) val = val.replace(/\D/g, '');
    fields[k] = val;
  }
  const amb = out.ambiguous && byKey[out.ambiguous.key] ? { key: out.ambiguous.key, prompt: String(out.ambiguous.prompt || 'Kaunsi tarikh?') } : null;
  return { fields, missing: (out.missing || []).filter((k) => byKey[k]), prompt: String(out.prompt || ''), ambiguous: amb };
}
