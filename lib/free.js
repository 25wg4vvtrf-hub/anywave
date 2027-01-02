// Full songs without ads, from independent artists on Audius. This is what fills Anywave instead of YouTube.
import { getJSON, cached, within } from './net.js';
import { AUDIUS, fromAudius } from './sources.js';

const HOUR = 36e5, SMALL = 5000;
// What Audius calls each kind of music here. Kinds that are not listed have no good match there, so they play radio without commercials.
const GENRE = { pop: ['Pop'], 'hip-hop': ['Hip-Hop/Rap', 'Trap'], 'r-b': ['R&B/Soul'], rock: ['Rock', 'Alternative'], country: ['Country'], '70s-and-80s': ['Funk'], 'soul-and-motown': ['R&B/Soul', 'Funk'], latin: ['Latin'], dance: ['House', 'Electronic'], jazz: ['Jazz'], classical: ['Classical'] };
export const has = (id) => !!GENRE[id];
// Beats without words, hour-long mixes and other people's songs in a new coat are left out.
const SKIP = /\b(type beat|beats?|instrumental|podcast|episode|mixtape|megamix|dj set|live set|mix|flip|bootleg|edit|mashup|remix|cover|snippet|preview|demo|test|sample pack|nft)\b|vol(ume)?\.? ?\d/i;
const fair = (t) => t.user && t.is_streamable !== false && !t.is_delete && !t.is_unlisted && !t.is_stream_gated && t.duration >= 75 && t.duration <= 480 && !SKIP.test(t.title) && !/\([^)]* x [^)]*\)/i.test(t.title) && !/\bbeats?\b/i.test(t.user.name);
const plain = (s = '') => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const song = (t) => {
  // Many write their own name in front of the title. Once is enough.
  const [, lead, rest] = t.title.match(/^(.{2,40}?)\s+[-–]\s+(.+)$/) || [], me = plain(t.user.name), who = plain(lead), own = who && (me.includes(who) || (who.length > 3 && who.includes(me) && me));
  const title = (own ? rest : t.title).replace(/\s*[([](audius exclusive|prod\b[^)\]]*|official[^)\]]*|explicit|master|out now)[)\]]/gi, '').trim() || t.title;
  return { ...fromAudius({ ...t, title }), who: { id: t.user.id, name: t.user.name, art: t.user.profile_picture?.['480x480'], fans: t.user.follower_count || 0 } };
};
const ask = (path) => within(cached(`free:${path}`, HOUR, () => getJSON(`${AUDIUS}/${path}${path.includes('?') ? '&' : '?'}app_name=anywave`)), 9000, null).then((d) => d?.data || [], () => []);
const few = (l, most) => { const n = new Map(), ids = new Set(); return l.filter((t) => !ids.has(t.id) && ids.add(t.id) && (n.set(t.who.id, (n.get(t.who.id) || 0) + 1).get(t.who.id) <= most)); };
const zip = (piles) => { const out = []; for (let i = 0; piles.some((p) => p[i]); i++) for (const p of piles) if (p[i]) out.push(p[i]); return out; };

// What is ready right now, so a tap can start the music at once. Phones only allow sound that starts right at a tap.
const box = new Map(), key = (ids) => ids.filter(has).join();
export const ready = (ids) => box.get(key(ids));
// The songs people play most in these kinds of music, this month's and all-time ones in turns.
export async function songs(ids) {
  const k = key(ids); if (!k) return []; if (box.has(k)) return box.get(k);
  const genres = [...new Set(ids.flatMap((i) => GENRE[i] || []))].slice(0, 6), time = (t) => Promise.all(genres.map((g) => ask(`tracks/trending?genre=${encodeURIComponent(g)}&time=${t}&limit=100`)));
  const [month, ever] = await Promise.all([time('month'), time('allTime')]);
  const l = few(zip([zip(month), zip(ever)]).filter(fair).map(song), 2).slice(0, 120); if (l.length) box.set(k, l); return l;
}
// People with few followers, one song each: the underground.
export async function under(ids) {
  const [mine, all] = await Promise.all([songs(ids), ask('tracks/trending/underground?limit=100')]);
  return few([...mine.filter((t) => t.who.fans < SMALL), ...all.filter(fair).map(song)], 1).slice(0, 40);
}
export async function person(id) {
  const [u, l] = await Promise.all([ask(`users/${encodeURIComponent(id)}`), ask(`users/${encodeURIComponent(id)}/tracks?limit=100&sort=plays`)]), one = Array.isArray(u) ? u[0] : u; if (!one?.name) throw new Error('That artist did not open.');
  return { id, name: one.name, art: one.profile_picture?.['480x480'], fans: one.follower_count || 0, from: one.location || '', songs: few(l.map((t) => ({ ...t, user: t.user || one })).filter((t) => t.is_streamable !== false && !t.is_delete && !t.is_unlisted && !t.is_stream_gated).map(song), 100) };
}
