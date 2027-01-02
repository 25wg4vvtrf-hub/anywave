// Stands in for the music services on the preview page, which is not allowed to reach them.
import { norm } from './match.js';
const file = (n) => fetch(new URL(`../data/${n}.json`, import.meta.url)).then((r) => r.json());
let got = null;
const data = { then: (...a) => (got ||= Promise.all([file('artists'), file('charts'), file('stations'), file('tops'), file('pics').catch(() => ({}))])).then(...a) };
const IDS = { Pop: 132, 'Rap/Hip Hop': 116, 'R&B': 165, Rock: 152, Country: 84, Dance: 113, Alternative: 85, 'Latin Music': 197, Reggaeton: 122, Christian: 186, 'Soul & Funk': 169, Jazz: 129, Electro: 106, Metal: 464, Reggae: 144, Blues: 153, Classical: 98, 'African Music': 2, Folk: 466 };
const song = ([title, artist, duration, genre]) => ({ id: `${norm(artist)}|${norm(title)}`, kind: 'song', title, artist, duration, genre, sources: [] });
const person = (name) => ({ type: 'artist', name });
export const genres = async () => Object.entries(IDS).map(([name, id]) => ({ type: 'genre', id, name }));
export const genreMap = async () => new Map(Object.entries((await data)[0]).flatMap(([g, l]) => l.map((n) => [norm(n), g])));
export const topArtists = async (id) => { const [full, , , tops] = await data, a = Object.fromEntries(Object.entries(full).map(([g, l]) => [g, l.filter((n) => tops[n])])); if (id) return (a[Object.keys(IDS).find((k) => IDS[k] === Number(id))] || []).map(person); const ls = Object.keys(IDS).map((k) => a[k] || []), out = []; for (let i = 0; i < 4; i++) for (const l of ls.slice(0, 11)) if (l[i]) out.push(person(l[i])); return out; };
export const chart = async (id) => { const c = (await data)[1]; return (c[id] || Object.values(c).flatMap((l) => l.slice(0, 2))).map(song); };
export const related = async (name) => { const [full, , , tops] = await data, a = Object.fromEntries(Object.entries(full).map(([g, x]) => [g, x.filter((n) => tops[n])])), l = Object.values(a).find((x) => x.some((n) => norm(n) === norm(name))) || [], i = l.findIndex((n) => norm(n) === norm(name)); return l.slice(Math.max(0, i - 5), i + 8).filter((n) => norm(n) !== norm(name)).map(person); };
const all = async () => { const d = await data; return [...Object.values(d[1]).flat(), ...Object.entries(d[3]).flatMap(([a, l]) => l.map(([t, s]) => [t, a, s]))].map(song).filter((t, i, l) => l.findIndex((x) => x.id === t.id) === i); };
export const songsBy = async (name) => (await all()).filter((t) => norm(t.artist) === norm(name));
export const suggest = async (q) => Object.values((await data)[0]).flat().filter((n) => norm(n).includes(norm(q))).slice(0, 6).map(person);
export const suggestArtists = suggest;
export const search = async (q, auth, keep, tell = () => {}) => { const songs = (await all()).filter((t) => norm(q).split(' ').every((w) => norm(`${t.artist} ${t.title}`).includes(w))).slice(0, 20); tell('songs', songs); return { failed: [], songs }; };
export const station4 = async (name) => ({ track: { id: `mix|${norm(name)}`, kind: 'mix', title: name.replace(/\s+radio$/i, ''), artist: 'Your station', query: name, sources: [] } });
export const mix = async (name) => { const l = await all(), a = l.filter((t) => norm(t.artist) === norm(name)); return [...a, ...l.filter(() => Math.random() < .3)].slice(0, 30); };
export const stations = async ({ q = '', tag = '' }) => (await data)[2].filter((s) => norm(`${s.title} ${s.artist}`).includes(norm(q || tag)));
export const refresh = async (l) => l;
export const describe = async () => null;
export const genreBy = async () => null;
// Artist photos travel with this page. A song without its own cover shows its artist.
export const picture = async (t) => { const p = (await data)[4], name = t.type === 'artist' ? t.name : t.kind === 'mix' ? t.title : t.artist, k = name && Object.keys(p).find((n) => norm(n) === norm(name) || norm(name).startsWith(`${norm(n)} `)); return k ? p[k] : null; };
export const find = async () => ({ sources: [], looked: [] });
export const newest = async () => [];
