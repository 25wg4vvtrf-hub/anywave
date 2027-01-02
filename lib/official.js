// Full songs from an artist's own YouTube channel, with no key: Wikidata knows the channel,
// YouTube's own player lists the channel's most popular videos, and YouTube's link service names them.
import { CHANNELS } from './channels.js';
import { getJSON, cached, within } from './net.js';
import { score, splitTitle, bare, overlap } from './match.js';
import { ytReady } from '../player.js';
const EXTRA = /\b(teaser|trailer|behind the scenes|making of|interview|reaction|karaoke|tutorial|snippet|preview|commentary|cover|tour|episode|vlog|rehearsal|dance practice|announcement|medley|choreography)\b/i;
export function fit(want, v) {
  if (EXTRA.test(v.title) && !EXTRA.test(want.title)) return 0;
  const s = splitTitle(v.title, v.by), back = overlap(bare(s.title), `${want.title} ${want.artist} ${v.by}`);
  return back < 0.5 ? 0 : score(want, { artist: `${want.artist} ${s.artist}`, title: v.title }) * (0.7 + 0.3 * back);
}
const DAY = 864e5, lead = (a) => String(a).split(/,|&| feat\.? | ft\.? | x /i)[0].trim();
const ask = async (where) => (await getJSON(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(`SELECT DISTINCT ?y ?n WHERE { ${where} ?a p:P2397 ?s. ?s ps:P2397 ?y. OPTIONAL { ?s pq:P1810 ?n } } LIMIT 12`)}`)).results.bindings.map((b) => ({ id: b.y.value, name: b.n?.value || '' }));
export const channels = (artist, deezerId) => cached(`channel:${artist}`, DAY, async () => {
  if (CHANNELS[artist]) return CHANNELS[artist].map((id) => ({ id, name: '' }));
  let l = deezerId ? await ask(`?a wdt:P2722 "${Number(deezerId)}".`) : [];
  if (!l.length) { const n = JSON.stringify(artist); l = await ask(`?a rdfs:label ${n}@en. { ?a wdt:P106/wdt:P279* wd:Q639669 } UNION { ?a wdt:P31/wdt:P279* wd:Q215380 }.`); }
  return l.filter((c) => /^UC[\w-]{22}$/.test(c.id)).sort((a, b) => /topic/i.test(a.name) - /topic/i.test(b.name)).slice(0, 3);
});
// A small player that only reads a channel's list. It never plays.
async function videosOn(channel, newest) {
  await ytReady();
  const read = (list) => new Promise((ok) => {
    const box = document.createElement('div'), spot = document.createElement('div'); box.style.cssText = 'position:fixed;left:-900px;top:0;width:220px;height:220px'; box.ariaHidden = 'true'; box.append(spot); document.body.append(box);
    let p, timer; const done = (l) => { clearInterval(timer); clearTimeout(stop); try { p?.destroy(); } catch { /* already gone */ } box.remove(); ok(l); }, stop = setTimeout(() => done([]), 5000);
    p = new window.YT.Player(spot, { playerVars: { listType: 'playlist', list, origin: location.origin }, events: { onReady: () => { let n = 0; timer = setInterval(() => { const l = p.getPlaylist?.(); if (l?.length || n++ > 12) done(l || []); }, 250); }, onError: () => done(p.getPlaylist?.() || []) } });
  });
  if (newest) return read(`UU${channel.slice(2)}`);
  const l = await read(`UULP${channel.slice(2)}`); return l.length ? l : read(`UU${channel.slice(2)}`);
}
const named = async (id) => { const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, { signal: AbortSignal.timeout(4000) }); if (!r.ok) return null; const o = await r.json(); return { id, title: o.title, by: o.author_name }; };
const shelves = new Map();
// Everything read so far for an artist is kept, so their next song is quick.
const shelf = async (artist, deezerId) => { const chans = await channels(artist, deezerId), lists = await Promise.all(chans.map((c) => videosOn(c.id))), ids = []; for (let i = 0; i < 100; i++) for (const l of lists) if (l[i] && !ids.includes(l[i])) ids.push(l[i]); return { ids, seen: [], more: chans.map((c) => c.id) }; };
// The channel's newest uploads, once its most popular ones are all read.
async function deeper(s) { if (!s.more.length) return false; const c = s.more.shift(), have = new Set([...s.ids, ...s.seen.map((v) => v.id), ...(s.had || [])]); s.ids.push(...(await videosOn(c, true)).filter((x) => !have.has(x))); return s.ids.length > 0 || deeper(s); }
const readOn = async (s, n) => { if (!s.ids.length && !await deeper(s)) return false; const go = s.ids.splice(0, n); (s.had ||= []).push(...go); s.seen.push(...(await Promise.all(go.map((id) => named(id).catch(() => null)))).filter(Boolean)); return true; };
export async function official(want, deezerId) {
  const artist = lead(want.artist); if (!artist) return [];
  const s = await open(artist, deezerId), song = { ...want, artist };
  while (!best(s, song).length && s.seen.length < 260 && await readOn(s, 15));
  return asSource(best(s, song));
}
const best = (s, song) => s.seen.map((v) => ({ v, s: fit(song, v) })).filter((x) => x.s >= 0.8).sort((a, b) => b.s - a.s);
const asSource = (l) => l.slice(0, 2).map((x) => ({ type: 'youtube', id: x.v.id, label: 'YouTube', full: true, score: 1 + x.s }));
function open(artist, deezerId) {
  if (!shelves.has(artist)) { const p = (async () => shelf(artist, await within(deezerId(artist), 3000, 0).catch(() => 0)))(); shelves.set(artist, p); p.then((s) => s.ids.length || shelves.delete(artist), () => shelves.delete(artist)); }
  return shelves.get(artist);
}
// For an artist's page: reads their channel bit by bit and says which songs can be played in full.
export async function stock(name, deezerId, tell, live = () => true) {
  const artist = lead(name), s = await open(artist, async () => deezerId), have = (t) => asSource(best(s, { title: t.title, artist, duration: t.duration || 0 }));
  tell(have, false); while (live() && s.seen.length < 260 && await readOn(s, 20)) tell(have, false);
  tell(have, true);
}
