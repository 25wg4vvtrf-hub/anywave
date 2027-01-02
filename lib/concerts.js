// Live Music Archive: whole concerts by bands that allow taping, kept by the Internet Archive. Full songs, no ads, for private listening only.
import { getJSON, cached } from './net.js';
import { norm } from './match.js';
const AT = 'https://archive.org', DAY = 864e5, MUSIC = /\b(tuning|crowd|banter|intro(duction)?|applause|encore break|stage talk)\b/i;
const band = (s) => norm(s).replace(/^the /, '');
const secs = (x) => String(x || 0).split(':').reduce((a, b) => a * 60 + Number(b), 0) || 0;
// The most-played shows of a band. Only bands with their own collection there, by the same name.
export const shows = (artist, n = 6) => cached(`shows:${norm(artist)}`, DAY, async () => {
  const name = String(artist).replace(/["\\()[\]{}:*?~^!/]/g, ' ').trim(); if (norm(name).length < 2) return [];
  const p = new URLSearchParams({ q: `collection:etree AND mediatype:etree AND (creator:"${name}" OR creator:"${name.replace(/^the /i, '')}")`, rows: '12', output: 'json' }); for (const f of ['identifier', 'title', 'creator', 'date']) p.append('fl[]', f); p.append('sort[]', 'downloads desc');
  return ((await getJSON(`${AT}/advancedsearch.php?${p}`, { timeout: 7000 })).response?.docs || []).filter((d) => band([d.creator].flat()[0]) === band(artist)).map((d) => ({ id: d.identifier, title: [d.title].flat()[0], artist: [d.creator].flat()[0], date: String(d.date || '').slice(0, 10), art: `${AT}/services/img/${encodeURIComponent(d.identifier)}` }));
}).then((l) => l.slice(0, n));
export const tracks = (show) => cached(`show:${show.id}`, DAY, async () => {
  const d = await getJSON(`${AT}/metadata/${encodeURIComponent(show.id)}`, { timeout: 8000 }), seen = new Set();
  const keep = ![d.metadata?.collection].flat().includes('stream_only'); // some bands allow listening, not downloading
  return (d.files || []).filter((f) => /mp3/i.test(f.format) && /\.mp3$/i.test(f.name) && f.title).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
    .map((f) => ({ title: String(f.title).replace(/\s*[->]+\s*$/, '').trim(), f })).filter(({ title }) => title && !MUSIC.test(title) && !seen.has(norm(title)) && seen.add(norm(title)))
    .map(({ title, f }) => ({ id: `live|${show.id}|${norm(title)}`, kind: 'song', title, artist: show.artist, album: show.title, art: show.art, duration: Math.round(secs(f.length)),
      sources: [{ type: 'audio', url: `${AT}/download/${encodeURIComponent(show.id)}/${f.name.split('/').map(encodeURIComponent).join('/')}`, label: `Live${show.date ? `, ${show.date.slice(0, 4)}` : ''}`, full: true, concert: true, down: keep ? `${AT}/cors/${encodeURIComponent(show.id)}/${f.name.split('/').map(encodeURIComponent).join('/')}` : undefined }] }));
});
// One song by name, from the band's best-known shows.
export async function liveVersion(want) {
  const l = await shows(want.artist, 4); if (!l.length) return [];
  const key = (s) => norm(String(s).replace(/\s*[([].*$/, '')), all = (await Promise.allSettled(l.map(tracks))).flatMap((r) => r.value || []);
  return all.filter((t) => key(t.title) === key(want.title)).slice(0, 2).flatMap((t) => t.sources);
}
