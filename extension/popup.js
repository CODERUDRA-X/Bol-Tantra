// Popup is only a trigger + settings. Speech recognition runs in content.js (page context)
// because mic permission prompts close the popup and break Web Speech API there.
const $ = (id) => document.getElementById(id);
const setStatus = (t) => ($('status').textContent = t);

async function refresh() {
  const s = await chrome.storage.local.get(['geminiKey', 'geminiModel', 'speechLang']);
  $('warn').hidden = !!s.geminiKey;
  $('key').placeholder = s.geminiKey ? '•••••••• (saved)' : 'Paste key (sirf is browser me save hoti hai)';
  $('model').value = s.geminiModel || '';
  $('lang').value = s.speechLang || 'hi-IN';
  if (!s.geminiKey) $('settings').open = true;
}

$('save').addEventListener('click', async () => {
  const patch = { geminiModel: $('model').value.trim(), speechLang: $('lang').value };
  if ($('key').value.trim()) patch.geminiKey = $('key').value.trim();
  await chrome.storage.local.set(patch);
  $('key').value = '';
  setStatus('Settings save ho gayi ✅');
  refresh();
});

async function ensureContentScript(tabId) {
  try { await chrome.tabs.sendMessage(tabId, { type: 'PING' }); }
  catch { await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] }); }
}

$('mic').addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || /^(chrome|edge|about|chrome-extension):/.test(tab.url || '')) {
      return setStatus('Is page par extension nahi chalta. Koi normal website kholiye.');
    }
    await ensureContentScript(tab.id);
    await chrome.tabs.sendMessage(tab.id, { type: 'START_LISTEN' });
    $('mic').classList.add('live');
    setTimeout(() => window.close(), 600);
  } catch (e) { setStatus('Error: ' + e.message); }
});

refresh();
