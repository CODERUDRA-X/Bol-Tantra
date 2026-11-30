// Bol-Tantra content script: listens (Web Speech), scrapes the DOM, asks the Brain, injects values, reads back.
(() => {
  if (window.__boltantra) return;
  window.__boltantra = true;

  const MAX_TURNS = 8, LOW_CONF = 0.6, SILENCE_MS = 2000;
  const docEl = document.documentElement;
  const registry = new Map();  // key -> element | element[] (radio group)
  const labels = new Map();    // key -> human label
  const filled = new Map();    // key -> { label, value }
  let busy = false, recog = null, interrupted = false, lastAsked = null, speechLang = 'hi-IN', uid = 0, pending = null, celebrated = false;
  const rejected = new Map();   // key -> reason, filled when strict validation rejects a value
  const reject = (k, why) => { rejected.set(k, why); return false; };
  const SENSITIVE = /aadhaar|aadhar|mobile|phone|\bpan\b|account|card|otp|cvv/i; // values never sent to the AI
  const REJECT_MSG = {
    mobile: 'Mobile number 10 digit ka hona chahiye. Kripya dobara, dheere dheere bataiye.',
    aadhaar: 'Aadhaar number 12 digit ka hota hai. Kripya dobara bataiye.',
    number: 'Yeh sankhya sahi nahi lagi, kripya dobara bataiye.',
    date: 'Yeh tareekh sahi nahi hai, kripya dusri tareekh bataiye.',
  };

  /* ---------- extension/key status flags (the demo portal reads these) ---------- */
  docEl.dataset.boltantra = 'ready';
  const syncKey = () => chrome.storage.local.get('geminiKey')
    .then(({ geminiKey }) => { docEl.dataset.boltantraKey = geminiKey ? 'set' : 'missing'; }).catch(() => {});
  syncKey();
  try { chrome.storage.onChanged.addListener(syncKey); } catch (_) { /* context invalidated */ }

  /* ---------- Overlay UI (shadow DOM = no CSS clashes with host page) ---------- */
  const host = document.createElement('div');
  host.style.cssText = 'all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483647';
  const sh = host.attachShadow({ mode: 'open' });
  sh.innerHTML = `<style>
    *{box-sizing:border-box;font-family:system-ui,'Noto Sans Devanagari',sans-serif}
    #glow{position:fixed;inset:0;opacity:0;transition:opacity .4s;box-shadow:inset 0 0 120px 20px rgba(255,120,0,.55),inset 0 0 40px 6px rgba(255,200,60,.85)}
    #glow.on{opacity:1;animation:br 1.6s ease-in-out infinite}
    @keyframes br{50%{opacity:.5}}
    #fab{position:fixed;right:22px;bottom:22px;width:64px;height:64px;border:0;border-radius:50%;font-size:28px;cursor:pointer;
      pointer-events:auto;color:#fff;background:linear-gradient(135deg,#ff7a18,#e11d48);box-shadow:0 6px 24px rgba(225,29,72,.55);display:none}
    #fab.rec{animation:pl 1.2s infinite}
    @keyframes pl{0%{box-shadow:0 0 0 0 rgba(225,29,72,.7)}100%{box-shadow:0 0 0 22px rgba(225,29,72,0)}}
    #panel{position:fixed;left:50%;top:16px;transform:translate(-50%,-150%);transition:transform .35s;pointer-events:auto;
      width:min(580px,92vw);background:rgba(15,23,42,.95);color:#f8fafc;border-radius:16px;padding:14px 18px;
      border:1px solid #fb923c;box-shadow:0 0 34px rgba(251,146,60,.6)}
    #panel.on{transform:translate(-50%,0)}
    #st{font-weight:700;font-size:15px;line-height:1.4}
    #tx{font-size:13px;color:#cbd5e1;margin-top:6px;min-height:18px;font-style:italic}
    #chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
    .chip{border:1px solid #fb923c;background:#1e293b;color:#fed7aa;border-radius:999px;padding:6px 12px;cursor:pointer;font-size:12px}
    .chip:hover{background:#9a3412}
  </style><div id="glow"></div><canvas id="cf" style="position:fixed;inset:0;pointer-events:none"></canvas>
  <div id="panel"><div id="st"></div><div id="tx"></div><div id="chips"></div></div>
  <button id="fab" title="Bol-Tantra: boliye">🎤</button>`;
  document.body.appendChild(host);
  const $ = (id) => sh.getElementById(id);
  const ui = {
    show(st, tx) {
      $('panel').classList.add('on'); $('glow').classList.add('on');
      $('st').textContent = st; if (tx !== undefined) $('tx').textContent = tx;
    },
    hide(ms = 0) {
      setTimeout(() => {
        if (busy) return;
        $('panel').classList.remove('on'); $('glow').classList.remove('on'); $('chips').innerHTML = '';
      }, ms);
    },
  };

  /* ---------- DOM traversal: build a schema of every fillable field ---------- */
  function collectFields() {
    const out = [];
    const walk = (root) => root.querySelectorAll('*').forEach((el) => {
      if (el.shadowRoot && el !== host) walk(el.shadowRoot); // open shadow DOM (web components)
      if (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) out.push(el);
    });
    walk(document);
    const skip = ['hidden', 'password', 'submit', 'button', 'reset', 'file', 'image', 'search'];
    return out.filter((el) => !el.disabled && !el.readOnly && !skip.includes(el.type)
      && getComputedStyle(el).visibility !== 'hidden' && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  }

  function labelOf(el) {
    let t = '';
    if (el.id) { const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`); if (l) t = l.innerText; }
    if (!t) { const l = el.closest('label'); if (l) t = l.innerText; }
    if (!t) t = el.getAttribute('aria-label') || '';
    if (!t && el.getAttribute('aria-labelledby')) t = el.getAttribute('aria-labelledby').split(' ').map((i) => document.getElementById(i)?.innerText || '').join(' ');
    if (!t) t = el.placeholder || el.previousElementSibling?.innerText || el.parentElement?.previousElementSibling?.innerText || '';
    return (t || el.name || el.id || '')
      .replace(/\s+/g, ' ').replace(/\*/g, '').trim();
  }

  function collectSchema() {
    registry.clear(); labels.clear();
    const schema = [];
    for (const el of collectFields()) {
      const radio = el.type === 'radio';
      let key = radio ? (el.name || el.id) : (el.id || el.name || (el.dataset.btId ||= 'bt_' + (++uid)));
      if (!key) continue;
      if (!radio && registry.has(key)) key = (el.dataset.btKey ||= key + '_' + (++uid)); // duplicate ids/names on the page
      const required = el.required || el.getAttribute('aria-required') === 'true';
      if (radio) {
        const item = schema.find((s) => s.key === key);
        if (item) { registry.get(key).push(el); item.options.push(labelOf(el)); if (el.checked) item.value = labelOf(el); continue; }
        const legend = el.closest('fieldset')?.querySelector('legend')?.innerText.replace(/\*/g, '').trim();
        registry.set(key, [el]); labels.set(key, legend || key);
        schema.push({ key, label: legend || key, type: 'radio', required, options: [labelOf(el)], value: el.checked ? labelOf(el) : '' });
        continue;
      }
      registry.set(key, el); labels.set(key, labelOf(el));
      const item = { key, label: labelOf(el), type: el instanceof HTMLSelectElement ? 'select' : el instanceof HTMLTextAreaElement ? 'textarea' : el.type, required, value: SENSITIVE.test(key + ' ' + labelOf(el)) && el.value ? '(filled)' : el.value };
      if (el instanceof HTMLSelectElement) {
        item.options = [...el.options].filter((o) => o.value !== '').map((o) => o.text.trim());
        item.value = el.value ? el.selectedOptions[0].text.trim() : '';
      }
      if (el.type === 'checkbox') item.value = el.checked ? 'true' : '';
      schema.push(item);
    }
    return schema;
  }
  const requiredMissing = (schema) => schema.filter((s) => s.required && !s.value);

  /* ---------- Injection: native prototype setters + synthetic events (React/Angular/Vue safe) ---------- */
  const nativeSet = (el, v) => {
    const proto = el instanceof HTMLSelectElement ? HTMLSelectElement.prototype
      : el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); // bypasses React's value tracker
  };
  const fire = (el) => {
    el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: el.value }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
  };
  const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9\u0900-\u097f]+/g, ' ').trim();
  const fuzzy = (cands, v) => { const n = norm(v); return cands.find((c) => norm(c.label) === n) || cands.find((c) => norm(c.label).includes(n) || n.includes(norm(c.label))); };

  function applyField(key, raw) {
    const ent = registry.get(key);
    if (!ent) return false;
    const v = String(raw).trim();
    let target;
    if (Array.isArray(ent)) {                                   // radio group
      const m = fuzzy(ent.map((e) => ({ el: e, label: labelOf(e) + ' ' + e.value })), v);
      if (!m) return false;
      m.el.click(); target = m.el;
    } else if (ent.type === 'checkbox') {
      const want = !/^(false|no|nahi|0)$/i.test(v);
      if (ent.checked !== want) ent.click();
      target = ent;
    } else if (ent instanceof HTMLSelectElement) {
      const m = fuzzy([...ent.options].filter((o) => o.value !== '').map((o) => ({ o, label: o.text })), v);
      if (!m) return false;
      ent.focus({ preventScroll: true }); nativeSet(ent, m.o.value); fire(ent); target = ent;
    } else {
      let val = v;
      const hint = (key + ' ' + (labels.get(key) || '')).toLowerCase();
      if (ent.type === 'number') {
        const n = parseInt(v.replace(/\D/g, ''), 10);
        if (Number.isNaN(n) || (ent.min !== '' && n < +ent.min) || (ent.max !== '' && n > +ent.max)) return reject(key, 'number');
        val = String(n);
      }
      if (ent.type === 'tel' || /mobile|phone|aadhaar|aadhar/.test(hint)) {
        val = v.replace(/[^\d+]/g, '');
        if (/mobile|phone/.test(hint)) {                                   // Indian mobile: 10 digits, starts 6-9
          val = val.replace(/^(\+91|91|0)(?=\d{10}$)/, '');
          if (!/^[6-9]\d{9}$/.test(val)) return reject(key, 'mobile');
        }
        if (/aadhaar|aadhar/.test(hint) && !/^\d{12}$/.test(val)) return reject(key, 'aadhaar');
      }
      if (ent.type === 'date' && (!/^\d{4}-\d{2}-\d{2}$/.test(v) || (ent.min && v < ent.min) || (ent.max && v > ent.max))) return reject(key, 'date');
      ent.focus({ preventScroll: true }); nativeSet(ent, val); fire(ent); target = ent;
    }
    filled.set(key, { label: labels.get(key) || key, value: ['tel', 'number'].includes(target.type) ? target.value : v, type: target.type });
    target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    target.animate?.([{ boxShadow: '0 0 0 5px rgba(255,140,0,.9)' }, { boxShadow: '0 0 0 0 rgba(255,140,0,0)' }], { duration: 1500 });
    return true;
  }

  /* ---------- Ears: Web Speech recognition with silence detection ---------- */
  function listen() {
    return new Promise((resolve) => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) return resolve({ error: 'NO_SR' });
      recog = new SR();
      recog.lang = speechLang; recog.continuous = true; recog.interimResults = true;
      let fin = '', interim = '', confs = [];
      let timer = setTimeout(() => recog.stop(), 9000);       // nobody spoke at all
      const bump = () => { clearTimeout(timer); timer = setTimeout(() => recog.stop(), SILENCE_MS); };
      $('fab').classList.add('rec');
      recog.onresult = (e) => {
        interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) { fin += r[0].transcript + ' '; confs.push(r[0].confidence); } else interim += r[0].transcript;
        }
        $('tx').textContent = '“' + (fin + interim).trim() + '”';
        bump();
      };
      recog.onerror = (e) => { clearTimeout(timer); resolve({ error: e.error }); };
      recog.onend = () => {
        clearTimeout(timer); $('fab').classList.remove('rec');
        const c = confs.length ? confs.reduce((a, b) => a + b, 0) / confs.length : 0;
        resolve({ text: (fin || interim).trim(), confidence: c });
      };
      recog.start();
    });
  }

  /* ---------- Mouth: Hinglish TTS ---------- */
  function say(text) {
    ui.show('🔊 ' + text);
    return new Promise((res) => {
      if (!('speechSynthesis' in window)) return res();
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'hi-IN'; u.rate = 0.92;
      const voice = speechSynthesis.getVoices().find((v) => v.lang === 'hi-IN');
      if (voice) u.voice = voice;
      u.onend = u.onerror = () => res();
      speechSynthesis.speak(u);
    });
  }

  /* ---------- Voice Read-Back (privacy fix for shared CSC computers) ---------- */
  const HI = [[/aadhaar|aadhar/i, 'Aadhaar number'], [/mobile|phone|contact/i, 'mobile number'], [/name|naam/i, 'naam'],
    [/age|umar/i, 'umar'], [/date|tarikh/i, 'tareekh'], [/reason|complaint|symptom/i, 'bimari ka karan'],
    [/gender/i, 'ling'], [/dept|department/i, 'vibhag'], [/slot|time/i, 'samay'], [/address|pata/i, 'pata']];
  const hiLabel = (k, l) => (HI.find(([re]) => re.test(k + ' ' + l)) || [])[1] || l.toLowerCase();
  const spell = (s) => s.replace(/\D/g, '').split('').join(' ');

  async function readBack() {
    const items = [...filled.entries()].map(([k, f]) => ({ k, ...f })).filter((i) => i.type !== 'checkbox');
    if (!items.length) return;
    const nameItem = items.find((i) => /name|naam/i.test(i.k + i.label) && !/father|husband|guardian|\bpita\b|\bpati\b/i.test(i.k + ' ' + i.label));
    const who = nameItem ? nameItem.value.split(' ')[0] + ' ji' : 'Ji';
    const parts = items.map((i) => hiLabel(i.k, i.label));
    const list = parts.length > 1 ? parts.slice(0, -1).join(', ') + ' aur ' + parts[parts.length - 1] : parts[0];
    await say(`${who}, maine aapka ${list} bhar diya hai.`);
    for (const i of items.filter((x) => x.type === 'tel' || /aadhaar|aadhar|mobile/i.test(x.k + x.label))) {
      await say(`Aapka ${hiLabel(i.k, i.label)} ${spell(i.value)} hai.`); // digit-by-digit confirmation
    }
    const btn = document.querySelector('button[type=submit],input[type=submit]');
    btn?.animate?.([{ boxShadow: '0 0 0 0 rgba(34,197,94,.9)' }, { boxShadow: '0 0 0 18px rgba(34,197,94,0)' }], { duration: 1200, iterations: 5 });
    await say("Sahi hai toh 'Submit' click karein.");
  }

  /* ---------- Celebration: dependency-free confetti (MV3 forbids remote scripts) ---------- */
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = $('cf'), g = c.getContext('2d'); c.width = innerWidth; c.height = innerHeight;
    const cols = ['#ff9933', '#138808', '#ffffff', '#2563eb', '#e11d48'];
    const P = Array.from({ length: 140 }, () => ({ x: innerWidth / 2, y: innerHeight * 0.55, vx: (Math.random() - 0.5) * 16,
      vy: -Math.random() * 15 - 4, s: 5 + Math.random() * 6, r: Math.random() * 6, c: cols[Math.floor(Math.random() * cols.length)] }));
    let f = 0;
    (function tick() {
      g.clearRect(0, 0, c.width, c.height);
      for (const p of P) { p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.r += 0.2; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.s / 2, -p.s / 2, p.s, p.s * 0.6); g.restore(); }
      if (++f < 110) requestAnimationFrame(tick); else g.clearRect(0, 0, c.width, c.height);
    })();
  }

  /* ---------- Confirmation: voice "sahi hai" submits, anything else is treated as a correction ---------- */
  const submitBtn = () => document.querySelector('button[type=submit],input[type=submit]');
  const YES = /(^|\s)(sahi|theek|thik|haan|han|yes|correct|submit|jama)(\s|$)|सही|ठीक|हाँ|हां|जमा/i;
  const NO = /galat|nahi|nahin|wrong|change|badal|गलत|नहीं|बदल/i;
  async function confirmLoop() {
    ui.show("🎙️ 'Sahi hai' boliye, ya jo galat hai woh bataiye...", '');
    const { text } = await listen();
    if (!text) return {};
    if (YES.test(text) && !NO.test(text)) {
      if (requiredMissing(collectSchema()).length) return {};          // never submit an incomplete form
      await say('Theek hai, form submit kar raha hoon.');
      submitBtn()?.click();
      return { submitted: true };
    }
    return { correction: text };
  }

  /* ---------- Ambiguous date -> date-picker chips (next Mon-Sun) ---------- */
  function showDateChips(key) {
    const d = new Date(), mon = new Date(d);
    mon.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7));
    const box = $('chips'); box.innerHTML = '';
    for (let i = 0; i < 7; i++) {
      const day = new Date(mon); day.setDate(mon.getDate() + i);
      const b = document.createElement('button');
      b.className = 'chip';
      b.textContent = day.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
      b.onclick = () => {
        applyField(key, day.toLocaleDateString('en-CA'));
        box.innerHTML = ''; interrupted = true;
        speechSynthesis.cancel(); recog?.abort();
      };
      box.appendChild(b);
    }
  }

  const errMsg = (e = '') => e === 'KEY_NOT_SET' ? '⚠️ Please set your Gemini Key in the settings'
    : e === 'KEY_INVALID' ? '🔑 Gemini key galat hai. Popup ke Settings me check karein.' : '❌ ' + (e || 'Koi jawab nahi mila');

  /* ---------- Main conversation loop ---------- */
  async function runSession() {
    if (busy) return;
    busy = true; filled.clear(); lastAsked = null; celebrated = false;
    try {
      const st = await chrome.storage.local.get('speechLang');
      speechLang = st.speechLang || 'hi-IN';
      for (let turn = 0; turn < MAX_TURNS; turn++) {
        const schema = collectSchema();
        if (!schema.length) { ui.show('❌ Is page par koi form nahi mila.'); break; }
        if (interrupted) {                                   // date chip was tapped
          interrupted = false;
          if (!requiredMissing(collectSchema()).length) { await readBack(); const c = await confirmLoop(); if (!c.correction) break; pending = c.correction; }
        }
        let heard;
        if (pending) { heard = { text: pending, confidence: 1 }; pending = null; }
        else { ui.show('🎙️ Boliye, main sun raha hoon...', ''); heard = await listen(); }
        const { text, confidence, error } = heard;
        if (interrupted) continue;
        if (error === 'NO_SR') { ui.show('❌ Is browser me voice recognition nahi hai. Chrome/Edge use karein.'); break; }
        if (error === 'not-allowed') { ui.show('🎤 Mic ki permission dein (address bar me 🔒 → Microphone → Allow).'); break; }
        if (error && !['no-speech', 'aborted'].includes(error)) { ui.show('❌ Speech error: ' + error); break; }
        if (!text || (confidence > 0 && confidence < LOW_CONF)) {   // never hallucinate on noisy audio
          await say('Shor ke karan sunayi nahi diya, kripya thoda zor se bolein.');
          continue;
        }
        ui.show('✨ Bol-Tantra AI is working...', '“' + text + '”');
        const res = await chrome.runtime.sendMessage({ type: 'PROCESS', transcript: text, schema, lastAsked });
        if (!res || res.error) { ui.show(errMsg(res?.error)); break; }

        let n = 0; rejected.clear();
        for (const [k, v] of Object.entries(res.fields)) if (applyField(k, v)) n++;
        if (n > 0 && document.querySelector('[data-bol-tantra-debug]')) {
          window.postMessage({ type: 'BOL_TANTRA_DEBUG', payload: res.fields }, '*');
        }
        ui.show(`${res.mode === 'offline' ? '⚡' : '✅'} ${n} field bhare gaye`,
          res.notice === 'KEY_NOT_SET' ? '⚠️ Please set your Gemini Key in the settings (basic offline mode)' : '“' + text + '”');
        if (rejected.size) {                                   // strict validation failed: ask again, never keep bad data
          const [k, why] = [...rejected][0]; lastAsked = k;
          await say(REJECT_MSG[why] || 'Yeh sahi nahi laga, kripya dobara bataiye.');
          continue;
        }

        if (res.ambiguous) { lastAsked = res.ambiguous.key; showDateChips(lastAsked); await say(res.ambiguous.prompt); continue; }
        const miss = requiredMissing(collectSchema());
        if (miss.length) {
          lastAsked = miss[0].key;
          await say(res.prompt || `Ji, ${miss[0].label} bataiye.`);
          continue;
        }
        if (!celebrated) { celebrated = true; confetti(); }   // form complete
        await readBack();
        const c = await confirmLoop();
        if (c.correction) { pending = c.correction; continue; }
        break;
      }
    } catch (e) {
      ui.show(errMsg(String(e.message || e)));
    } finally {
      busy = false; $('fab').classList.remove('rec'); ui.hide(7000);
    }
  }

  $('fab').addEventListener('click', runSession);
  // Show the mic only on pages that actually have a form (re-checked for SPAs).
  const refreshFab = () => { $('fab').style.display = collectFields().length ? 'block' : 'none'; };
  let fabT; new MutationObserver(() => { clearTimeout(fabT); fabT = setTimeout(refreshFab, 400); }).observe(document.body, { childList: true, subtree: true });
  refreshFab();
  document.addEventListener('submit', () => { filled.clear(); lastAsked = null; pending = null; }, true); // nothing lingers on shared PCs

  chrome.runtime.onMessage.addListener((msg, _s, send) => {
    if (msg.type === 'PING') send({ ok: true });
    if (msg.type === 'START_LISTEN') { runSession(); send({ started: true }); }
    return true;
  });
})();
