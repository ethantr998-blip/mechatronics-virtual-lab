// English / Vietnamese. Order: ?lang= in the address, then the saved choice, then the default of the build.
/* global LAB_DEFAULT_LANG */
const KEY = 'mvl.lang', web = typeof document !== 'undefined', ok = (l) => l === 'en' || l === 'vi';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const save = (l) => { try { localStorage.setItem(KEY, l); return localStorage.getItem(KEY) === l; } catch { return false; } };
const fallback = typeof LAB_DEFAULT_LANG === 'string' ? LAB_DEFAULT_LANG : 'auto';
const pick = () => {
  if (!web) return process.env.LAB_LANG === 'vi' ? 'vi' : 'en';
  const asked = new URLSearchParams(location.search).get('lang'); if (ok(asked)) { save(asked); return asked; }
  const saved = read(); if (ok(saved)) return saved;
  return ok(fallback) ? fallback : (navigator.language || 'en').slice(0, 2).toLowerCase() === 'vi' ? 'vi' : 'en';
};
export const LANG = pick();
export const tr = (vi, en) => (LANG === 'vi' ? vi : en);

export function translatePage() {
  document.documentElement.lang = LANG;
  // Static HTML is written in English; data-vi holds the Vietnamese version.
  if (LANG === 'vi') { for (const e of document.querySelectorAll('[data-vi]')) e.innerHTML = e.dataset.vi; for (const e of document.querySelectorAll('[data-vi-label]')) e.setAttribute('aria-label', e.dataset.viLabel); }
  for (const b of document.querySelectorAll('[data-lang]')) {
    b.setAttribute('aria-pressed', String(b.dataset.lang === LANG));
    b.addEventListener('click', () => { const l = b.dataset.lang; if (l === LANG) return; if (save(l) && !new URLSearchParams(location.search).has('lang')) { location.reload(); return; } const u = new URL(location.href); u.searchParams.set('lang', l); location.replace(u.href); });
  }
  for (const a of document.querySelectorAll('a[data-keep-lang]')) try { const u = new URL(a.getAttribute('href'), location.href); u.searchParams.set('lang', LANG); a.href = u.href; } catch { /* embedded page without a real address */ }
}
