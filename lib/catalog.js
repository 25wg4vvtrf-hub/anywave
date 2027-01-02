// The starter music: for each kind of music, well-known artists and their own full songs on YouTube.
// Made by tools/catalog.mjs. Everything in it plays without an account or a key.
import { trackId } from './sources.js';
const CDN = 'https://cdn-images.dzcdn.net/images', SEASON = /christmas|silver bells|holiday|drummer boy|let it snow|merry|chestnuts|noel|feliz|marshmallow world|xmas|santa|navidad|jingle|sleigh|snow\b|rudolph|reindeer|silent night|holy night|winter wonderland/i;
let data = null, byId = new Map(), byName = new Map();
export const load = () => (data ||= fetch(new URL('../data/catalog.json', import.meta.url)).then((r) => (r.ok ? r.json() : Promise.reject(new Error('The music list did not load. Check your internet and open this page again.')))).then((d) => {
  // fresh: artists with a recent hit. They are suggested, and are not among the faces on the first screen.
  for (const g of d) for (const a of [...g.artists, ...(g.fresh ||= [])]) {
    a.type = 'artist'; a.genre = g.id; a.art = a.pic && `${CDN}/artist/${a.pic}/500x500-000000-80-0-0.jpg`;
    a.tracks = a.songs.map(([title, duration, art, yt, year]) => { const t = { year: year || undefined, id: trackId(a.name, title), kind: 'song', title, artist: a.name, duration: duration || undefined, art: art ? `${CDN}/cover/${art}/500x500-000000-80-0-0.jpg` : `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`, genre: g.sort, sources: [{ type: 'youtube', id: yt, label: 'YouTube', full: true }] }; byId.set(t.id, t); return t; });
    a.art ||= a.tracks.find((t) => t.art)?.art;
    if (!byName.has(a.name.toLowerCase())) byName.set(a.name.toLowerCase(), a);
  }
  return d.filter((g) => g.artists.length);
}).catch((e) => { data = null; throw e; }));
export const known = (id) => byId.get(id);
export const artistIn = (name) => byName.get(String(name).toLowerCase());
const shuffle = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// One song from each artist in turn, biggest songs first, so a mix never gets stuck on one voice.
export function mixOf(artists, max = 60) {
  const winter = new Date().getMonth() === 11, piles = shuffle(artists).map((a) => { const l = a.tracks.filter((t) => winter || !SEASON.test(t.title)); return [...shuffle(l.slice(0, 4)), ...shuffle(l.slice(4))]; }), out = [];
  for (let i = 0; out.length < max && piles.some((p) => p[i]); i++) for (const p of piles) if (p[i]) out.push(p[i]);
  return [...new Map(out.map((t) => [t.id, t])).values()].slice(0, max);
}
// Big songs from the last few years, or from at least 15 years back, one kind of music and one artist at a time.
const NOW = new Date().getFullYear(), isNew = (t) => t.year >= NOW - 4, isOld = (t) => t.year && t.year <= NOW - 15;
const turns = (piles, max) => { const out = []; for (let i = 0; out.length < max && piles.some((p) => p[i]); i++) for (const p of piles) if (p[i]) out.push(p[i]); return out.slice(0, max); };
export const hits = (of, era, max = 80) => {
  const fits = era === 'new' ? isNew : isOld;
  const l = turns(of.map((g) => { const piles = shuffle([...g.fresh, ...g.artists]).map((a) => a.tracks.filter((t) => fits(t) && !SEASON.test(t.title)).slice(0, 5)); return turns(era === 'new' ? piles : piles.map((p) => [...shuffle(p.slice(0, 3)), ...p.slice(3)]), 40); }), max);
  return [...new Map(l.map((t) => [t.id, t])).values()];
};
// Songs from around one year, the closest first.
export const around = (of, year, max = 40) => turns(shuffle(of.flatMap((g) => g.artists.concat(g.fresh || []))).map((a) => a.tracks.filter((t) => t.year && Math.abs(t.year - year) <= 1 && !SEASON.test(t.title)).sort((x, y) => Math.abs(x.year - year) - Math.abs(y.year - year)).slice(0, 4)), max);
// Artists in those kinds that the person has not picked, saved or played yet.
export const others = (of, known, max = 40) => [...new Map(turns(of.map((g) => shuffle([...g.fresh, ...g.artists]).filter((a) => a.tracks.length && !known(a.name))), max).map((a) => [a.name.toLowerCase(), a])).values()];
