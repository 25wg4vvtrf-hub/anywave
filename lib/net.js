// Requests from the browser to the music services. Only public, keyless addresses are used unless a key is added.
export const PREVIEW = typeof document !== 'undefined' && document.querySelector('meta[name=anywave]')?.content === 'preview';
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const offline = () => Object.assign(new Error('This preview page cannot reach the music services.'), { friendly: true, offline: true });

// Deezer answers web pages through a script tag only, and allows about 50 questions in 5 seconds.
let calls = 0, turn = Promise.resolve();
const slot = () => (turn = turn.then(() => wait(115)));
async function jsonp(url, timeout) {
  for (let go = 0; ; go++) {
    await slot();
    const d = await new Promise((ok, no) => {
      const name = `anywave${++calls}`, s = document.createElement('script');
      const done = (fn, v) => { clearTimeout(t); s.remove(); window[name] = () => {}; setTimeout(() => delete window[name], 30000); fn(v); };
      const t = setTimeout(() => done(no, new Error('Deezer did not answer')), timeout);
      window[name] = (v) => done(ok, v); s.onerror = () => done(no, new Error('Deezer did not answer'));
      s.src = `${url}${url.includes('?') ? '&' : '?'}output=jsonp&callback=${name}`; document.head.append(s);
    });
    if (d?.error?.code === 4 && go < 2) { await wait(5000); continue; }
    return d;
  }
}
export async function getJSON(url, opts = {}) {
  if (PREVIEW) throw offline();
  const host = new URL(url).hostname;
  if (host === 'api.deezer.com' && typeof document !== 'undefined') return jsonp(url, opts.timeout || 12000);
  const r = await fetch(url, { headers: opts.headers, signal: AbortSignal.timeout(opts.timeout || 12000) });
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
