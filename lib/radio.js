// Live radio. Stations come from Radio Browser, a free public list kept by volunteers.
import { getJSON, cached } from './net.js';
import { packed } from './packs.js';

const HOSTS = ['de1.api.radio-browser.info', 'fi1.api.radio-browser.info', 'all.api.radio-browser.info'];
let good = 0;
async function ask(path) {
  let last;
  for (let i = 0; i < HOSTS.length; i++) {
    const n = (good + i) % HOSTS.length;
    try { const r = await getJSON(`https://${HOSTS[n]}/json/${path}`, { timeout: 5000 }); good = n; return r; } catch (e) { last = e; }
  }
  throw last;
}
// A secure page may only play secure streams, so the rest open on the station's own site.
// iHeart's streams answer on the secure address too.
const safe = (u) => String(u || '').replace(/^http:\/\/stream\.revma\.ihrhls\.com\//, 'https://stream.revma.ihrhls.com/');
export const fromRadio = (x, s = { ...x, url: safe(x.url), url_resolved: safe(x.url_resolved) }) => (/^https:/.test(s.url_resolved || s.url) || !/^https?:/.test(s.homepage) ? live(s) : { ...live(s), kind: 'page', artist: 'Opens its own player', url: s.homepage.replace(/^http:/, 'https:'), sources: [] });
const live = (s) => ({
  id: `radio|${s.stationuuid}`, kind: 'station', title: String(s.name).replace(/\s+/g, ' ').trim(), homepage: /^https?:\/\//.test(s.homepage) ? s.homepage : undefined, artist: [s.state || s.country, s.tags?.split(',').filter(Boolean).slice(0, 2).join(', ')].filter(Boolean).join(' · '),
  art: /^https?:\/\//.test(s.favicon) ? s.favicon : undefined, uuid: s.stationuuid, free: /\b(ad|ads|commercial)[- ]?free\b|\bno (ads|commercials)\b|non[- ]?commercial|listener[- ]supported/i.test(s.tags || '') || undefined, cc: s.countrycode || undefined,
  sources: [{ type: 'audio', url: s.url_resolved || s.url, label: 'Live', full: true, live: true, hls: !!s.hls || /\.m3u8(\?|$)/i.test(s.url_resolved || s.url) }],
});
// near: the visitor's own country, so that 101.1 means the one at home. lat and lon are rounded to about 10 km before they leave the device.
export async function stations({ q = '', country = '', tag = '', near = '', lat, lon }) {
  const p = new URLSearchParams({ hidebroken: 'true', order: 'clickcount', reverse: 'true', limit: '60' });
  if (q) p.set('name', q); if (tag) p.set('tag', tag); if (Number.isFinite(lat) && Number.isFinite(lon)) { p.set('geo_lat', lat.toFixed(1)); p.set('geo_long', lon.toFixed(1)); p.set('geo_distance', '90000'); } if (/^[a-z]{2}$/i.test(country)) p.set('countrycode', country.toUpperCase());
  const list = await cached(`radio:${p}`, 6e5, () => ask(`stations/search?${p}`)), seen = new Set();
  const ours = q ? packed(q) : [], named = new Set(ours.map((t) => t.sources[0].url));
  return [...ours, ...list.filter((s) => /^https?:\/\//.test(s.url_resolved || s.url)).map((s) => fromRadio(s))].filter((t) => ours.includes(t) || !named.has(t.sources[0]?.url))
    .filter((t) => { const k = t.title.toLowerCase(); return !seen.has(k) && seen.add(k); })
    .filter((t) => t.kind === 'page' || /^https:/.test(t.sources[0].url)).sort((a, b) => ours.includes(b) - ours.includes(a) || (near ? (b.cc === near.toUpperCase()) - (a.cc === near.toUpperCase()) : 0) || (a.kind === 'page') - (b.kind === 'page') || !!a.sources[0]?.hls - !!b.sources[0]?.hls).slice(0, 40); // plain streams start more reliably
}
// The list asks apps to report a play, so popular stations rank right. It is told the station only.
export const reportPlay = (uuid) => (/^[0-9a-f-]{36}$/i.test(uuid) ? ask(`url/${uuid}`) : Promise.resolve()).catch(() => {});

// Saved stations change address now and then. This asks the list for today's address of each one.
export async function refresh(list) {
  const ids = list.map((t) => t.uuid).filter((u) => /^[0-9a-f-]{36}$/i.test(u || '')); if (!ids.length) return list;
  const fresh = new Map((await ask(`stations/byuuid?uuids=${ids.join(',')}`)).map((s) => [s.stationuuid, s]));
  return list.map((t) => { const s = fresh.get(t.uuid); if (!s) return t; const n = live({ ...s, url: safe(s.url), url_resolved: safe(s.url_resolved) }); return { ...t, art: n.art || t.art, artist: n.kind === 'page' ? t.artist : n.artist || t.artist, homepage: n.homepage, sources: n.sources, off: !s.lastcheckok || undefined, checked: Date.now() }; });
}
