// One person's music, kept in this browser only.
import { norm } from './match.js';
import { genreOf, OTHER } from './genres.js';

export const BLANK = () => ({ v: 1, onboarded: false, name: '', look: { style: 'live', world: null, color: 'song', size: 'normal' }, platforms: [], connected: {}, asked: {}, faves: [], songs: {}, lists: [], stations: [], recent: [], blocked: [], autoplay: null, youtubeKey: '', videos: {} });
let db = null, memory = null;
const open = () => new Promise((ok) => { try { const r = indexedDB.open('anywave', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); } catch { ok(null); } });
const tx = (mode, fn) => new Promise((ok, no) => { const t = db.transaction('kv', mode), q = fn(t.objectStore('kv')); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error); });
export async function load() { db = await open(); let d = null; try { d = db && await tx('readonly', (s) => s.get('me')); } catch { /* starts empty */ } return (memory = Object.assign(BLANK(), d)); }
let timer, onfail = () => {};
export const whenFull = (fn) => { onfail = fn; };
const write = () => { clearTimeout(timer); timer = 0; return db ? tx('readwrite', (s) => s.put(JSON.parse(JSON.stringify(memory)), 'me')).catch(() => onfail()) : Promise.resolve(); };
export const save = () => { timer ||= setTimeout(write, 250); };
export const flush = () => (timer ? write() : Promise.resolve());
// Music files people add. They stay in this browser.
export const putFile = (id, blob) => (db ? tx('readwrite', (s) => s.put(blob, `file|${id}`)) : Promise.reject(new Error('This browser does not keep files.')));
export const getFile = async (id) => (db ? (await tx('readonly', (s) => s.get(`file|${id}`))) || null : null);
export const wipe = () => { clearTimeout(timer); timer = 0; return db ? tx('readwrite', (s) => s.clear()) : Promise.resolve(); };

/* Songs are kept once each. Playlists and the recent list point to them by id. */
const sameSource = (a, b) => a.type === b.type && (a.id || a.url) === (b.id || b.url);
export function addSong(me, t, from) {
  const s = me.songs[t.id];
  if (!s) { me.songs[t.id] = { id: t.id, kind: t.kind || 'song', title: t.title, artist: t.artist, art: t.art || undefined, alt: t.art ? undefined : t.alt, duration: t.duration || undefined, genre: genreOf(t.genre) || undefined, count: t.count || 0, plays: 0, liked: t.liked ? Date.now() : 0, from: from ? [from] : [], none: t.none || undefined, sources: keepable(t.sources) }; return me.songs[t.id]; }
  s.art ||= t.art; s.duration ||= t.duration; s.genre ||= genreOf(t.genre) || undefined; s.count = Math.max(s.count, t.count || 0);
  if (t.liked && !s.liked) s.liked = Date.now();
  if (from && !s.from.includes(from)) s.from.push(from);
  for (const x of keepable(t.sources)) if (!s.sources.some((y) => sameSource(x, y))) s.sources.push(x);
  if (s.sources.some((x) => x.full)) s.none = undefined;
  return s;
}
// Preview addresses stop working after a while, so only lasting ones are stored.
const keepable = (l) => (l || []).filter((x) => x.full && !/dzcdn|itunes/.test(x.url || '')).slice(0, 6);
// Bringing a platform in again replaces what it brought before, and never touches hearts or playlists made here.
// Playlists added by their own link (src) stay when only the profile is read again.
export function dropPlatform(me, from, linked = false) {
  me.lists = me.lists.filter((l) => l.from !== from || (linked && l.src)); delete me.connected[from];
  const used = new Set(me.lists.flatMap((l) => l.ids));
  for (const s of Object.values(me.songs)) if (s.from.includes(from)) { s.from = s.from.filter((x) => x !== from); if (!s.from.length && !s.hearted && !s.plays && !used.has(s.id)) delete me.songs[s.id]; else if (!s.hearted && !s.from.length) s.liked = 0; }
}
export function bringIn(me, from, { songs, lists = [], about = {} }) {
  dropPlatform(me, from, true); const now = Date.now();
  songs.forEach((t, i) => { const s = addSong(me, t, from); if (t.liked && !s.hearted) s.liked = now - i; });
  for (const l of lists) { const ids = l.songs.map((t) => addSong(me, t, from).id); if (ids.length) me.lists.push({ id: `pl-${now.toString(36)}-${me.lists.length}`, name: l.name, from, ids: [...new Set(ids)] }); }
  for (const l of me.lists) if (l.from === from) for (const i of l.ids) if (me.songs[i] && !me.songs[i].from.includes(from)) me.songs[i].from.push(from);
  me.connected[from] = { ...about, count: Object.values(me.songs).filter((s) => s.from.includes(from)).length, at: now };
  if (!me.platforms.includes(from)) me.platforms.push(from);
}
// One playlist by its own link. Adding it again refreshes it in place.
export function bringList(me, from, { name, src, art, songs }) {
  const ids = [...new Set(songs.map((t) => addSong(me, t, from).id))], now = Date.now(), old = me.lists.find((l) => l.src === src);
  if (old) Object.assign(old, { ids, art }); else me.lists.push({ id: `pl-${now.toString(36)}-${me.lists.length}`, name, from, src, art, ids });
  me.connected[from] = { at: now, ...me.connected[from], count: Object.values(me.songs).filter((s) => s.from.includes(from)).length };
  if (!me.platforms.includes(from)) me.platforms.push(from);
}
export const favorites = (me) => Object.values(me.songs).filter((s) => s.liked).sort((a, b) => b.liked - a.liked);
export const weight = (s) => s.count + s.plays * 2;
export const ranked = (me) => Object.values(me.songs).filter((s) => weight(s) > 0 && s.kind !== 'episode').sort((a, b) => weight(b) - weight(a));
const mainArtist = (a) => norm(String(a).split(/,|&| feat| ft\.| x | and /i)[0]);
export const artistKey = mainArtist;
// Playlists that make and update themselves, one for each genre.
export function genreLists(me) {
  const by = new Map();
  for (const s of Object.values(me.songs)) { if (s.kind === 'episode') continue; const g = s.genre || OTHER; if (!by.has(g)) by.set(g, []); by.get(g).push(s); }
  return [...by].map(([name, l]) => ({ id: `genre-${norm(name).replace(/ /g, '-')}`, name, auto: true, songs: l.sort((a, b) => weight(b) - weight(a) || b.liked - a.liked) })).sort((a, b) => (a.name === OTHER) - (b.name === OTHER) || b.songs.length - a.songs.length);
}
export const ownLists = (me) => me.lists.map((l) => ({ ...l, songs: l.ids.map((i) => me.songs[i]).filter(Boolean) }));

/* ---------- a link or file that sets Anywave up for someone else ---------- */
const str = (v, n = 300) => (typeof v === 'string' ? v.slice(0, n) : '');
const web = (u) => (typeof u === 'string' && u.length < 3000 && /^https:\/\//i.test(u) ? u : undefined);
const num = (v) => (Number.isFinite(v) && v > 0 ? v : undefined);
const list = (l, fn, n) => (Array.isArray(l) ? l.slice(0, n).flatMap(fn) : []);
const source = (s) => { if (!s || !['audio', 'youtube', 'soundcloud', 'vimeo'].includes(s.type)) return []; const byId = s.type === 'youtube' || s.type === 'vimeo'; if (byId ? !/^[\w-]{1,20}$/.test(s.id) : !web(s.url)) return []; return [{ type: s.type, ...(byId ? { id: s.id } : { url: s.url }), label: str(s.label, 40), full: !!s.full, live: !!s.live, hls: !!s.hls }]; };
const track = (t) => { if (!t || !str(t.id) || !str(t.title) || !['song', 'video', 'episode', 'station', 'page', 'mix'].includes(t.kind) || (t.kind === 'page' && !web(t.url))) return []; return [{ id: str(t.id), kind: t.kind, title: str(t.title), artist: str(t.artist), art: web(t.art), duration: num(t.duration), genre: str(t.genre, 40) || undefined, uuid: str(t.uuid, 36) || undefined, url: web(t.url), query: str(t.query) || undefined, homepage: web(t.homepage), sources: list(t.sources, source, 10) }]; };
const fave = (f) => (f && ['artist', 'genre', 'podcast'].includes(f.type) && str(f.name) && (f.type !== 'podcast' || web(f.feed)) ? [{ type: f.type, name: str(f.name), id: num(f.id), art: web(f.art), feed: web(f.feed) }] : []);
const songOf = (s) => track(s).map((t) => ({ ...t, count: num(s.count) || 0, plays: num(s.plays) || 0, liked: num(s.liked) || 0, hearted: !!s.hearted || undefined, from: list(s.from, (x) => (str(x, 20) ? [str(x, 20)] : []), 12) }));
const lookOf = (k = {}) => ({ style: ['dial', 'daylight', 'dots'].includes(k?.style) ? k.style : 'live', world: Number.isInteger(k?.world) && k.world >= 0 && k.world < 20 ? k.world : null, color: /^(song|\d{1,3})$/.test(k?.color) ? k.color : 'song', size: k?.size === 'large' ? 'large' : 'normal' });
export const pack = (me, { all = false, key = false } = {}) => ({ anywave: 2, name: me.name, look: me.look, faves: me.faves, stations: me.stations, autoplay: me.autoplay, platforms: me.platforms, ...(all ? { songs: me.songs, lists: me.lists, connected: me.connected } : {}), ...(key && me.youtubeKey ? { youtubeKey: me.youtubeKey } : {}) });
export function unpack(d) {
  if (d?.anywave !== 2) return null;
  const songs = {}; for (const s of list(Object.values(d.songs && typeof d.songs === 'object' ? d.songs : {}), songOf, 20000)) songs[s.id] = s;
  return { ...BLANK(), onboarded: true, name: str(d.name, 30) || 'Me', look: lookOf(d.look), faves: list(d.faves, fave, 500), stations: list(d.stations, track, 300), autoplay: track(d.autoplay)[0] || null, platforms: list(d.platforms, (x) => (/^[a-z]{2,20}$/.test(x) ? [x] : []), 30), songs,
    lists: list(d.lists, (l) => (str(l?.id, 40) && str(l.name) ? [{ id: str(l.id, 40).replace(/[^\w-]/g, ''), name: str(l.name, 80), from: str(l.from, 20) || undefined, src: str(l.src, 60) || undefined, art: web(l.art), ids: list(l.ids, (i) => (Object.hasOwn(songs, i) ? [i] : []), 10000) }] : []), 1000),
    connected: Object.fromEntries(Object.entries(d.connected && typeof d.connected === 'object' ? d.connected : {}).slice(0, 20).map(([k, v]) => [str(k, 20), { profile: str(v?.profile, 200), name: str(v?.name, 60) || undefined, pic: web(v?.pic), count: num(v?.count) || 0, at: num(v?.at) || 0 }])), youtubeKey: /^[\w-]{20,80}$/.test(d.youtubeKey) ? d.youtubeKey : '' };
}
const b64 = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const squeeze = async (bytes, S) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new S('deflate-raw'))).arrayBuffer());
export const toLink = async (d) => b64(await squeeze(new TextEncoder().encode(JSON.stringify(d)), CompressionStream));
export const fromLink = async (s) => { try { const raw = atob(s.replace(/-/g, '+').replace(/_/g, '/')); return JSON.parse(new TextDecoder().decode(await squeeze(Uint8Array.from(raw, (c) => c.charCodeAt(0)), DecompressionStream))); } catch { return null; } };
