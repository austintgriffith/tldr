// Injected into the active tab via chrome.scripting.executeScript. Must be
// self-contained (no closures over popup state).
//
// Picks the text to summarize:
//   1. selected text, if there is a real chunk of it
//   2. the biggest <article> / <main> / [role=main], if it holds most of the page
//   3. the whole body
function readPage(maxChars) {
  const tidy = (s) => String(s || '').replace(/ /g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  const out = (text, source) => {
    const full = tidy(text);
    return {
      title: document.title || '',
      url: location.href,
      source,
      chars: full.length,
      truncated: full.length > maxChars,
      text: full.slice(0, maxChars),
    };
  };

  const sel = String(window.getSelection() || '');
  if (sel.trim().length >= 200) return out(sel, 'selection');

  const body = document.body ? document.body.innerText || '' : '';
  let best = null, bestLen = 0;
  for (const el of document.querySelectorAll('article, main, [role="main"]')) {
    const n = (el.innerText || '').length;
    if (n > bestLen) { best = el; bestLen = n; }
  }
  if (best && bestLen > 1500 && bestLen > body.length * 0.3) return out(best.innerText, 'article');
  if (tidy(body).length < 80) return { error: 'There is not enough text on this page to summarize.' };
  return out(body, 'page');
}
