const BRIDGE = 'http://127.0.0.1:8794';
const MAX_CHARS = 120000;
const $status = document.getElementById('status');
const $out = document.getElementById('out');
const $engine = document.getElementById('engine');
const NAMES = { claude: 'Claude', codex: 'GPT' };
const SOURCES = { selection: 'your selected text', article: 'the main article', page: 'the whole page' };

let engine = 'claude';
let runId = 0;

function setStatus(cls, html) { $status.className = cls; $status.innerHTML = html; }
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function paintEngine() { for (const b of $engine.querySelectorAll('button')) b.classList.toggle('on', b.dataset.e === engine); }

function asText(r) {
  return [...(r.simple ? [r.simple, ''] : []), r.what, '', r.short, '', ...r.points.map((p) => '- ' + p)].join('\n');
}

function show(r, cached) {
  setStatus('', '');
  const src = SOURCES[r.source] || 'the page';
  const cut = r.truncated ? `, first ${Math.round(MAX_CHARS / 1000)}k characters only` : '';
  $out.innerHTML =
    (r.simple ? `<div class="label">In plain English</div><div class="simple">${esc(r.simple)}</div>` : '') +
    `<div class="label">What this is</div><div class="what">${esc(r.what)}</div>` +
    `<div class="label">In short</div><div class="short">${esc(r.short)}</div>` +
    (r.points.length ? `<div class="label">TLDR</div><ul>${r.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : '') +
    `<div class="dim">${esc(NAMES[r.engine] || r.engine)} · ${esc(r.model || '')}${r.account ? ' · ' + esc(r.account.replace('token:', '')) : ''} · from ${esc(src)}${cut}${cached ? ' · saved from earlier' : ''}</div>` +
    `<div class="row"><button class="btn" id="again">Redo</button><button class="btn" id="copy">Copy</button></div>`;
  document.getElementById('again').addEventListener('click', () => run(true));
  document.getElementById('copy').addEventListener('click', async (e) => {
    await navigator.clipboard.writeText(asText(r));
    e.target.textContent = 'Copied';
  });
}

async function run(fresh) {
  const id = ++runId;
  $out.innerHTML = '';
  setStatus('', '<span class="spin"></span>Reading the page…');
  let tab, page;
  try {
    [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !/^(https?|file):/.test(tab.url || '')) {
      return setStatus('err', 'Chrome doesn\'t let extensions read this page.');
    }
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: readPage, args: [MAX_CHARS] });
    page = res && res.result;
    if (!page || page.error) return setStatus('err', esc(page?.error || 'Could not read this page.'));
  } catch (e) {
    return setStatus('err', 'Could not read the page: ' + esc(e.message));
  }

  // Results are kept for the browser session, so reopening the popup on the same page is instant.
  const key = `tldr:${engine}:${page.source === 'selection' ? 'sel:' + page.chars + ':' : ''}${page.url}`;
  if (!fresh) {
    const hit = (await chrome.storage.session.get(key))[key];
    if (hit) return show(hit, true);
  }

  const started = Date.now();
  const tick = () => setStatus('', `<span class="spin"></span>${NAMES[engine]} is reading ${Math.round(page.chars / 1000)}k characters… ${Math.round((Date.now() - started) / 1000)}s`);
  tick();
  const timer = setInterval(() => (id === runId ? tick() : clearInterval(timer)), 1000);
  let r;
  try {
    const resp = await fetch(BRIDGE + '/tldr', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ engine, title: page.title, url: page.url, text: page.text }),
    });
    r = await resp.json();
    if (!resp.ok || r.error) throw new Error(r.error || `bridge HTTP ${resp.status}`);
  } catch (e) {
    clearInterval(timer);
    if (id !== runId) return;
    const hint = /Failed to fetch/.test(e.message) ? 'Bridge not running. Start it: <code>sh bridge/install.sh</code>' : esc(e.message);
    return setStatus('err', '⚠️ ' + hint);
  }
  clearInterval(timer);
  r.source = page.source; r.truncated = page.truncated;
  await chrome.storage.session.set({ [key]: r });
  if (id === runId) show(r, false);
}

$engine.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b || b.dataset.e === engine) return;
  engine = b.dataset.e; paintEngine();
  await chrome.storage.local.set({ engine });
  run(false);
});

(async () => {
  const st = await chrome.storage.local.get('engine');
  if (st.engine === 'codex' || st.engine === 'claude') engine = st.engine;
  paintEngine();
  run(false);
})();
