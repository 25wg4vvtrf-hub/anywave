// Requests from the browser to the music services. Only public, keyless addresses are used unless a key is added.
export const PREVIEW = typeof document !== 'undefined' && document.querySelector('meta[name=anywave]')?.content === 'preview';
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const offline = () => Object.assign(new Error('This preview page cannot reach the music services.'), { friendly: true, offline: true });

// Deezer answers web pages through a script tag only, and allows about 50 questions in 5 seconds.
// What someone is waiting for goes ahead of work in the background, such as sorting a big library.
let calls = 0, ticking = false;
const soon = [], later = [];
const tick = () => { const go = soon.shift() || later.shift(); if (!go) { ticking = false; return; } ticking = true; go(); setTimeout(tick, 115); };
const slot = (slow) => new Promise((ok) => { (slow ? later : soon).push(ok); if (!ticking) tick(); });
// An answer within ms, or else the fallback. The work itself goes on, so a second try is quick.
export const within = (p, ms, fallback) => new Promise((ok, no) => { const t = setTimeout(() => ok(fallback), ms); Promise.resolve(p).then((v) => { clearTimeout(t); ok(v); }, (e) => { clearTimeout(t); no(e); }); });
async function jsonp(url, timeout, slow) {
  for (let go = 0; ; go++) {
    await slot(slow);
    const d = await new Promise((ok, no) => {
      const name = `anywave${++calls}`, s = document.createElement('script');
      const done = (fn, v) => { clearTimeout(t); s.remove(); window[name] = () => {}; setTimeout(() => delete window[name], 30000); fn(v); };
      const t = setTimeout(() => done(no, new Error('Deezer did not answer')), timeout);
      window[name] = (v) => done(ok, v); s.onerror = () => done(no, new Error('Deezer did not answer'));
      s.src = `${url}${url.includes('?') ? '&' : '?'}output=jsonp&callback=${name}`; document.head.append(s);
    });
    if (d?.error?.code === 4 && go < (slow ? 2 : 1)) { await wait(slow ? 5000 : 2000); continue; }
    return d;
  }
}
export async function getJSON(url, opts = {}) {
  if (PREVIEW) throw offline();
  const host = new URL(url).hostname;
  if (host === 'api.deezer.com' && typeof document !== 'undefined') return jsonp(url, opts.timeout || 8000, opts.slow);
  const r = await fetch(url, { headers: opts.headers, signal: AbortSignal.timeout(opts.timeout || 8000) });
  if (!r.ok) { const body = await r.json().catch(() => null); throw Object.assign(new Error(`${host} answered ${r.status}`), { status: r.status, body }); }
  return r.json();
}
// A page or feed from a pasted link. Browsers only allow this when that site permits it.
export async function getPage(link, { max = 8e6 } = {}) {
  if (PREVIEW) throw offline();
  const r = await fetch(link, { signal: AbortSignal.timeout(12000) });
  if (!r.ok) throw new Error(`${new URL(link).hostname} answered ${r.status}`);
  const type = r.headers.get('content-type') || '';
  if (/^(audio\/|application\/ogg)/.test(type) && !/mpegurl|scpls/i.test(type)) { r.body?.cancel().catch(() => {}); return { url: r.url || link, type, text: '', station: r.headers.get('content-length') ? '' : new URL(link).hostname }; }
  return { url: r.url || link, type, text: (await r.text()).slice(0, max) };
}
const store = new Map();
export async function cached(key, ms, fn) {
  const hit = store.get(key); if (hit && hit.until > Date.now()) return hit.value;
  const value = await fn(); if (store.size > 800) store.delete(store.keys().next().value);
  store.set(key, { value, until: Date.now() + ms }); return value;
}
