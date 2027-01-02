// Every place the app looks for music.
import { getJSON, getPage, cached, within } from './net.js';
import { liveVersion } from './concerts.js';
import { official, stock as stockOf } from './official.js';
export const stock = stockOf;
import { overlap, score, splitTitle, cleanTitle, bare, norm } from './match.js';

const DAY = 864e5, HOUR = 36e5;
const q = (o) => new URLSearchParams(Object.entries(o).filter(([, v]) => v !== undefined && v !== '')).toString();
export const trackId = (artist, title) => `${norm(artist)}|${norm(title)}`;
const unescape = (s = '') => s.replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
  .replace(/&#(x?)([0-9a-f]+);/gi, (_, x, n) => { const c = parseInt(n, x ? 16 : 10); return c <= 0x10ffff ? String.fromCodePoint(c) : ''; })
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();

/* ---------- Apple's public catalogue: names and covers ---------- */
const big = (u) => u?.replace(/\/\d+x\d+bb/, '/600x600bb');
const fromApple = (r) => ({
  id: trackId(r.artistName, r.trackName), kind: 'song', title: r.trackName, artist: r.artistName, album: r.collectionName,
  art: big(r.artworkUrl100), duration: Math.round((r.trackTimeMillis || 0) / 1000),
  sources: [], // names and covers only: 30-second previews are never played
});
const apple = (params) => cached(`apple:${q(params)}`, DAY, () => getJSON(`https://itunes.apple.com/search?${q(params)}`, { timeout: 5000 })).then((d) => d.results || []);

const dedupe = (list) => { const seen = new Set(); return list.filter((t) => !seen.has(t.id) && seen.add(t.id)); };
// Apple stops answering for a while after about 20 searches a minute, so Deezer covers artists and steps in for songs.
const deezer = async (path, params, slow) => { const d = await cached(`deezer:${path}${q(params)}`, HOUR, () => getJSON(`https://api.deezer.com/${path}?${q(params)}`, { slow })); if (d.error) throw new Error(d.error.message || 'Deezer error'); return d.data || []; };
const fromDeezer = (t) => ({
  id: trackId(t.artist?.name, t.title), kind: 'song', title: t.title, artist: t.artist?.name || '', album: t.album?.title || 'Single', art: t.album?.cover_big, duration: t.duration,
  sources: [],
});
export const songs = async (term, limit = 25) => {
  try { return dedupe((await apple({ term, media: 'music', entity: 'song', limit })).filter((r) => r.trackName).map(fromApple)); }
  catch { return dedupe((await deezer('search', { q: term, limit })).map(fromDeezer)); }
};
/* ---------- Recommendations: top artists, genres, and who is like whom ---------- */
const photo = (a) => (a?.picture_big && !/\/artist\/\//.test(a.picture_big) ? a.picture_big : undefined);
const person = (a) => ({ type: 'artist', name: a.name, art: photo(a) });
export const genres = async () => (await deezer('genre', {})).filter((g) => g.id !== 0).map((g) => ({ type: 'genre', id: g.id, name: g.name }));
export const topArtists = async (genre) => (await deezer(genre ? `genre/${Number(genre)}/artists` : 'chart/0/artists', { limit: 60 })).slice(0, 60).map(person);
export const chart = async (genre) => dedupe((await deezer(`chart/${Number(genre) || 0}/tracks`, { limit: 40 })).map(fromDeezer));
// What came out in the last year and a half and is on a genre's chart today.
export const newest = async (genre) => {
  const out = [], since = new Date(Date.now() - 548 * 864e5).toISOString().slice(0, 10);
  for (const t of (await deezer(`chart/${Number(genre)}/tracks`, { limit: 40 })).slice(0, 25)) {
    if (out.length > 7) break; if (HOLIDAY.test(`${t.title} ${t.album?.title}`) || !t.album?.id) continue;
    const a = await cached(`album:${t.album.id}`, DAY, () => getJSON(`https://api.deezer.com/album/${Number(t.album.id)}`, { slow: true })).catch(() => null);
    if (a?.release_date >= since) out.push({ ...fromDeezer(t), year: Number(a.release_date.slice(0, 4)) });
  }
  return dedupe(out);
};
const artistNamed = async (name, slow) => (await deezer('search/artist', { q: name, limit: 5 }, slow)).sort((x, y) => (norm(y.name) === norm(name)) - (norm(x.name) === norm(name)))[0];
const deezerIdOf = async (name) => (await artistNamed(name))?.id;
export const related = async (name) => { const a = await artistNamed(name); return a ? (await deezer(`artist/${a.id}/related`, { limit: 12 })).map(person) : []; };
// Stations made from a name, the way Pandora's are: an artist, a genre or a song, plus music like it.
const stationName = (s) => s.replace(/\s+(radio|station|mix)\s*$/i, '').replace(/^today['’]?s\s+(?=\w+$)/i, '').trim() || s.trim();
// Common station names that are neither an artist nor a genre in the catalogue, by who they are known for.
const KNOWN = {
  motown: 'The Temptations, Marvin Gaye, The Supremes, Stevie Wonder, Smokey Robinson & The Miracles, Four Tops, Jackson 5',
  '50s oldies fifties doo wop': 'Elvis Presley, The Platters, Chuck Berry, Buddy Holly, Little Richard, Fats Domino, Sam Cooke',
  '60s sixties': 'The Beatles, The Beach Boys, The Supremes, Aretha Franklin, The Rolling Stones, Otis Redding, Simon & Garfunkel',
  '70s seventies': 'Fleetwood Mac, Stevie Wonder, Eagles, Bee Gees, Elton John, Earth, Wind & Fire, ABBA',
  'disco': 'Donna Summer, Bee Gees, Chic, Gloria Gaynor, KC & the Sunshine Band, Sister Sledge',
  '80s eighties': 'Michael Jackson, Prince, Whitney Houston, Madonna, Phil Collins, Cyndi Lauper, Duran Duran',
  '90s nineties': 'TLC, Mariah Carey, Nirvana, Boyz II Men, Backstreet Boys, Alanis Morissette, Brandy',
  '2000s': 'Beyoncé, Usher, Nelly, Alicia Keys, Coldplay, Rihanna, OutKast',
  gospel: 'Kirk Franklin, CeCe Winans, Yolanda Adams, Marvin Sapp, Tamela Mann, Donnie McClurkin, Fred Hammond',
  'smooth jazz': 'Kenny G, George Benson, Grover Washington, Jr., Boney James, Dave Koz, Norman Brown',
  'classic rock': 'Led Zeppelin, Queen, AC/DC, Aerosmith, The Rolling Stones, Journey, Boston',
  'soft rock': 'Chicago, Bread, Air Supply, Lionel Richie, Toto, Christopher Cross',
  'classic country': 'Dolly Parton, Johnny Cash, George Jones, Patsy Cline, Merle Haggard, Conway Twitty, Loretta Lynn',
  'old school r b slow jams quiet storm': 'Luther Vandross, Anita Baker, Keith Sweat, Jodeci, The Isley Brothers, Teddy Pendergrass',
  'old school hip hop': 'Run–D.M.C., LL Cool J, A Tribe Called Quest, Eric B. & Rakim, Public Enemy, Salt-N-Pepa',
  christmas: 'Nat King Cole, Mariah Carey, Bing Crosby, Andy Williams, Brenda Lee',
};
function known(k) {
  const mine = k.split(' ').filter((w) => !/^(hits|music|songs|the|and|greatest|best|of|classics?)$/.test(w) || /^classic /.test(k) && w === 'classic');
  if (!mine.length) return null;
  const hit = Object.entries(KNOWN).filter(([key]) => { const words = key.split(' '); return mine.every((w) => words.includes(w)); }).sort((a, b) => a[0].length - b[0].length)[0];
  // Names with a comma in them are written out here, so split on ", " only before a capital that starts a new act.
  return hit && hit[1].replace('Earth, Wind', 'Earth\u0000 Wind').replace('Washington, Jr.', 'Washington\u0000 Jr.').split(', ').map((x) => x.replace('\u0000', ','));
}
async function seed(name) {
  const n = stationName(name), k = norm(n);
  const genre = (await genres()).find((g) => ` ${norm(g.name)} `.includes(` ${k} `) || norm(g.name.replace(/&/g, '')) === norm(n.replace(/&/g, '').replace(/\band\b/gi, '')));
  if (genre) return { genre };
  const group = known(k);
  if (group) return { group };
  const artist = await artistNamed(n);
  // Tiny accounts often borrow the name of a song or a decade, so an artist needs some listeners.
  if (artist && artist.nb_fan > 3000 && overlap(n, artist.name) > 0.6 && overlap(artist.name, n) > 0.6) return { artist };
  // A song name: use the artist of the best-known song called that.
  const hit = (await deezer('search', { q: n, limit: 50 })).filter((t) => overlap(n, `${t.title} ${t.artist?.name}`) > 0.7 && overlap(bare(t.title), `${n} `) > 0.6).sort((a, b) => b.rank - a.rank)[0];
  return hit ? { artist: { id: hit.artist.id, name: hit.artist.name, picture_big: hit.artist.picture_big }, song: hit } : {};
}
export async function station4(name) {
  const s = await seed(name);
  if (!s.genre && !s.artist && !s.group) return null;
  return { track: { id: `mix|${norm(stationName(name))}`, kind: 'mix', title: stationName(name), artist: 'Your station', art: s.song?.album?.cover_big || photo(s.artist) || (s.group && photo(await artistNamed(s.group[0]).catch(() => null))) || undefined, query: name, sources: [] }, fave: s.artist ? person(s.artist) : s.genre || null };
}
const shuffle = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// Holiday songs stay out of every station that isn't about them.
const HOLIDAY = /christmas|xmas|santa|navidad|jingle|rudolph|o holy night|silent night|winter wonderland|let it snow|auld lang|sleigh|noel|hark the herald|holly (&|and)|deck the hall|first nowell/i;
export const mix = async (name) => { const l = await mixOf(name); return HOLIDAY.test(name) ? l : l.filter((t) => !HOLIDAY.test(`${t.title} ${t.album}`)); };
async function mixOf(name) {
  const s = await seed(name), top = (id, limit) => deezer(`artist/${id}/top`, { limit });
  if (s.genre) return dedupe(shuffle(await chart(s.genre.id)));
  let own, others;
  if (s.group) {
    const acts = await Promise.all(s.group.map((n) => artistNamed(n).catch(() => null)));
    const all = (await Promise.allSettled(acts.filter(Boolean).map((a) => top(a.id, 15)))).flatMap((r) => r.value || []);
    return dedupe(shuffle(all).map(fromDeezer)).slice(0, 60);
  }
  if (s.artist) {
    const near = shuffle((await deezer(`artist/${s.artist.id}/related`, { limit: 20 })).slice(0, 14)).slice(0, 9);
    own = await top(s.artist.id, 30);
    others = (await Promise.allSettled(near.map((a) => top(a.id, 8)))).flatMap((r) => r.value || []);
  } else return [];
  // About one song in three is the artist the station is named after.
  if (s.song) own.unshift(s.song);
  const a = s.song ? [s.song, ...shuffle(own.slice(1))] : shuffle(own), b = shuffle(others), out = [];
  while (out.length < 45 && (a.length || b.length)) { if (a.length) out.push(a.shift()); out.push(...b.splice(0, 2)); }
  return dedupe(out.map(fromDeezer));
}
// Cover, length and genre for a song we only know by name.
export async function describe(want) {
  const list = await deezer('search', { q: `${want.artist} ${bare(want.title)}`, limit: 4 }, true);
  const best = list.map((t) => ({ t, s: score(want, { title: t.title, artist: t.artist?.name }) })).sort((a, b) => b.s - a.s)[0];
  if (!best || best.s < 0.7) return null;
  const album = await cached(`album:${best.t.album?.id}`, 7 * DAY, () => getJSON(`https://api.deezer.com/album/${Number(best.t.album?.id)}`, { slow: true })).catch(() => null);
  return { art: best.t.album?.cover_big, duration: best.t.duration, genre: album?.genres?.data?.[0]?.name };
}
// A picture for something that came without one: the song's cover, or the artist's photo.
export async function picture(t) {
  if (t.type === 'artist') return photo(await artistNamed(t.name, true));
  if (t.type === 'genre') return undefined;
  if (t.kind === 'mix') return (await station4(t.query || t.title))?.track.art;
  const d = await describe(t); return d?.art || photo(await knownArtist(t.artist)) || t.alt;
}
const knownArtist = async (name) => { const a = name && await artistNamed(name, true); return a && a.nb_fan > 300 && overlap(name, a.name) > 0.9 && overlap(a.name, name) > 0.6 ? a : null; };
// The genre of an artist, for songs whose own title is not in the catalogue: remixes, slowed versions, uploads by fans.
export async function genreBy(name) {
  const a = await knownArtist(name); if (!a) return null;
  for (const t of await deezer(`artist/${a.id}/top`, { limit: 2 }, true)) { const d = await cached(`album:${t.album?.id}`, 7 * DAY, () => getJSON(`https://api.deezer.com/album/${Number(t.album?.id)}`, { slow: true })).catch(() => null); if (d?.genres?.data?.[0]) return d.genres.data[0].name; }
  return null;
}
export const songsBy = async (name) => {
  const a = await artistNamed(name);
  return a ? dedupe((await deezer(`artist/${a.id}/top`, { limit: 25 })).map(fromDeezer)) : songs(name);
};
/* ---------- An artist's page: everything they have out, and who is like them ---------- */
export const artistById = async (id) => { const a = await cached(`artist:${Number(id)}`, DAY, () => getJSON(`https://api.deezer.com/artist/${Number(id)}`)); if (!a?.name) throw friendly('That artist did not open. Try the search.'); return { ...person(a), id: a.id, fans: a.nb_fan }; };
export const artistCalled = async (name) => { const a = await artistNamed(name); return a && { ...person(a), id: a.id, fans: a.nb_fan }; };
export const topOf = async (id) => dedupe((await deezer(`artist/${Number(id)}/top`, { limit: 100 })).map(fromDeezer));
export const related2 = async (id) => (await deezer(`artist/${Number(id)}/related`, { limit: 20 })).map((a) => ({ ...person(a), id: a.id }));
// Newest first. The same record is often listed more than once.
export async function recordsOf(id) {
  const all = []; for (let index = 0; index < 400; index += 100) { const l = await deezer(`artist/${Number(id)}/albums`, { limit: 100, index }); all.push(...l); if (l.length < 100) break; }
  const seen = new Set(), list = all.sort((a, b) => String(b.release_date).localeCompare(String(a.release_date))).filter((a) => { const k = `${a.record_type}|${norm(a.title)}`; return !seen.has(k) && seen.add(k); }).map((a) => ({ id: a.id, title: a.title, art: a.cover_big, year: String(a.release_date || '').slice(0, 4), kind: a.record_type }));
  return { albums: list.filter((a) => a.kind === 'album' || a.kind === 'compile'), singles: list.filter((a) => a.kind !== 'album' && a.kind !== 'compile') };
}
export async function recordById(id) {
  const a = await cached(`record:${Number(id)}`, DAY, () => getJSON(`https://api.deezer.com/album/${Number(id)}`)); if (!a?.title) throw friendly('That album did not open. Try again in a moment.');
  const songs = (await deezer(`album/${Number(id)}/tracks`, { limit: 200 })).map((t) => ({ ...fromDeezer({ ...t, album: a }), artist: t.artist?.name || a.artist?.name || '' }));
  return { id: a.id, title: a.title, art: a.cover_big, year: String(a.release_date || '').slice(0, 4), artist: { id: a.artist?.id, name: a.artist?.name }, songs: dedupe(songs) };
}
/* ---------- Mood: what people gathered under the same words ---------- */
// Public playlists whose names say what was asked. Each person counts once, and a short list says more than a huge one.
export async function gathered(asks, same, gist, live = () => true) {
  const key = (x) => { const g = gist(x).map(norm); return g.length ? g : norm(x).split(' '); }, lists = new Map(), users = new Set();
  const found = await Promise.all(asks.map((a) => within(deezer('search/playlist', { q: a, limit: 50 }), 6000, []).catch(() => [])));
  found.forEach((l, n) => { const want = key(asks[n]); let took = 0; for (const p of l) { const name = norm(p.title), hit = want.filter((w) => name.includes(w)).length; if (took >= (n ? 5 : 10) || lists.size >= 20) break; if (p.nb_tracks < 6 || p.nb_tracks > 500 || users.has(p.user?.id) || (want.length && hit < Math.ceil(want.length * 0.6))) continue; users.add(p.user?.id); lists.set(p.id, [1 - n * 0.14, asks[n]]); took++; } });
  const votes = new Map(), prints = new Set(); let people = 0;
  await Promise.all([...lists].map(async ([id, [w, ask]]) => {
    const l = live() ? await within(deezer(`playlist/${id}/tracks`, { limit: 200 }), 6000, []).catch(() => []) : [], print = l.slice(0, 8).map((t) => t.id).join(); if (!l.length || prints.has(print)) return; prints.add(print); people++;
    const mine = new Set(); for (const t of l) { if (!t.title || !t.artist?.name || !(t.duration > 50)) continue; const k = same(t.artist.name, t.title_short || t.title); if (mine.has(k)) continue; mine.add(k); const e = votes.get(k) || { t, n: 0, votes: 0, asks: [] }; e.n++; e.asks.push(ask); e.votes += w / Math.log(8 + l.length); votes.set(k, e); }
  }));
  const all = [...votes.values()], many = all.filter((e) => e.n > 1), pick = many.length >= 25 ? many : all;
  for (const e of pick) e.votes += ((e.t.rank || 0) / 1e6) * 0.12;
  return { people, songs: pick.sort((a, b) => b.votes - a.votes).slice(0, 120).map((e) => ({ ...fromDeezer(e.t), votes: e.votes, asks: e.asks, clean: !e.t.explicit_lyrics })) };
}
// Songs with these words in the name, for when nobody made a playlist of it.
export const named = async (text) => (await within(deezer('search', { q: text, limit: 60 }), 6000, []).catch(() => [])).filter((t) => overlap(text, t.title) >= 0.6).sort((a, b) => (b.rank || 0) - (a.rank || 0)).map((t, i) => ({ ...fromDeezer(t), votes: 1 - i / 80, clean: !t.explicit_lyrics }));
// Full songs without ads, by the mood the artist gave them.
export async function quietMood(moods, words) {
  const ask = (p) => within(cached(`audius-mood:${q(p)}`, HOUR, () => getJSON(`${AUDIUS}/tracks/search?${q({ sort_method: 'popular', limit: 100, app_name: 'anywave', ...p })}`)), 7000, null).then((d) => d?.data || [], () => []);
  const l = (await Promise.all([...moods.flatMap((m) => [words ? ask({ query: words, mood: m }) : [], ask({ query: '', mood: m })]), words ? ask({ query: words }) : []])), out = [], seen = new Set();
  for (let i = 0; i < 100; i++) for (const x of l) { const t = x[i]; if (!t || seen.has(t.id) || t.duration < 60 || t.duration > 600 || t.is_stream_gated || /\b(mix|podcast|episode|set)\b/i.test(t.title)) continue; seen.add(t.id); out.push(fromAudius(t)); }
  return out.slice(0, 100);
}
export const podcasts = async (term, limit = 6) => (await apple({ term, media: 'podcast', entity: 'podcast', limit })).filter((r) => r.feedUrl)
  .map((r) => ({ type: 'podcast', name: r.collectionName, by: r.artistName, art: big(r.artworkUrl100) || r.artworkUrl600, feed: r.feedUrl }));

export const suggestArtists = async (term) => (await deezer('search/artist', { q: term, limit: 8 })).map(person);
export async function suggest(term) {
  const [artists, shows] = await Promise.allSettled([deezer('search/artist', { q: term, limit: 5 }), podcasts(term, 4)]);
  return [
    ...(artists.value || []).map((a) => person(a)),
    ...(shows.value || []),
  ];
}

/* ---------- Podcasts: full episodes straight from the show's own feed ---------- */
const tag = (xml, name) => unescape(xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'))?.[1]);
const seconds = (s = '') => s.split(':').reduce((n, p) => n * 60 + (Number(p) || 0), 0);
export function parseFeed(xml, limit = 20) {
  const head = xml.split(/<item[\s>]/i)[0];
  const show = tag(head, 'title');
  const cover = head.match(/<itunes:image[^>]*href="([^"]+)"/i)?.[1];
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || [];
  return items.slice(0, limit).flatMap((x) => {
    const url = unescape(x.match(/<enclosure[^>]*\surl=["']([^"']+)["']/i)?.[1]);
    if (!/^https?:\/\//.test(url)) return [];
    const title = tag(x, 'title');
    return [{
      id: trackId(show, title), kind: 'episode', title, artist: show, date: tag(x, 'pubDate'),
      art: unescape(x.match(/<itunes:image[^>]*href="([^"]+)"/i)?.[1] || cover), duration: seconds(tag(x, 'itunes:duration')),
      sources: [{ type: 'audio', url, label: 'Podcast feed', full: true }],
    }];
  });
}
export const episodes = (feed) => cached(`feed:${feed}`, HOUR, async () => parseFeed((await getPage(feed, { max: 8e6 })).text));

/* ---------- Audius: full songs, free to stream ---------- */
export const AUDIUS = 'https://api.audius.co/v1';
export const fromAudius = (t) => ({
  id: trackId(t.user?.name, t.title), kind: 'song', title: t.title, artist: t.user?.name || '', art: t.artwork?.['480x480'], duration: t.duration, sure: !!t.user?.is_verified,
  sources: [{ type: 'audio', url: `${AUDIUS}/tracks/${encodeURIComponent(t.id)}/stream?app_name=anywave`, label: 'Audius', full: true, down: t.is_downloadable && !t.is_download_gated ? `${AUDIUS}/tracks/${encodeURIComponent(t.id)}/download?app_name=anywave` : undefined }],
});
export const audius = async (term) => ((await cached(`audius:${term}`, HOUR, () => getJSON(`${AUDIUS}/tracks/search?${q({ query: term, app_name: 'anywave' })}`))).data || [])
  .filter((t) => t.is_streamable !== false && !t.is_delete).slice(0, 15).map(fromAudius);

/* ---------- Deezer profiles and playlists: anything its owner left public ---------- */
async function deezerAll(path, max = 2000) { const out = []; for (let index = 0; index < max; index += 100) { const l = await deezer(path, { limit: 100, index }); out.push(...l); if (l.length < 100) break; } return dedupe(out.filter((t) => t.title && t.artist).map(fromDeezer)); }
export const deezerId = (text, kind) => text.match(kind === 'playlist' ? /deezer\.com\/(?:\w\w\/)?playlist\/(\d+)/i : /deezer\.com\/(?:\w\w\/)?(?:profile|user)\/(\d+)/i)?.[1];
export const deezerPlaylist = async (id) => { const p = await getJSON(`https://api.deezer.com/playlist/${id}?limit=1`); if (p.error) throw friendly('That Deezer playlist is private or gone.'); return { name: p.title, songs: await deezerAll(`playlist/${id}/tracks`) }; };
export async function deezerUser(id, progress = () => {}) {
  const user = await getJSON(`https://api.deezer.com/user/${id}`); if (user.error) throw friendly('There is no public Deezer profile at that link.');
  const all = (await deezer(`user/${id}/playlists`, { limit: 100 })).filter((p) => !p.is_loved_track), liked = (await deezerAll(`user/${id}/tracks`).catch(() => [])).map((t) => ({ ...t, liked: true })), lists = [];
  const todo = all.slice(0, 40).map((p, i) => [p, i]), n = todo.length; let done = 0;
  await Promise.all(Array.from({ length: 5 }, async () => { while (todo.length) { const [p, i] = todo.shift(); lists[i] = { name: p.title, songs: await deezerAll(`playlist/${p.id}/tracks`).catch(() => []) }; progress(`Reading your playlists: ${++done} of ${n}…`); } }));
  return { name: user.name, songs: liked, lists };
}
const friendly = (m) => Object.assign(new Error(m), { friendly: true });

/* ---------- YouTube: needs the free key. Google allows 100 searches a day, so answers are kept. ---------- */
const yt = (path, params, { key, token }) => getJSON(`https://www.googleapis.com/youtube/v3/${path}?${q({ ...params, key: token ? '' : key })}`, token ? { headers: { authorization: `Bearer ${token}` } } : {});
export async function youtube(term, auth, keep) {
  const k = norm(term);
  const had = keep?.get(k); if (had) return had.map((v) => fromYouTube(...v));
  const d = await yt('search', { part: 'snippet', type: 'video', videoEmbeddable: 'true', maxResults: 8, q: term }, auth);
  const list = (d.items || []).filter((i) => i.id?.videoId).map((i) => [i.id.videoId, unescape(i.snippet.title), unescape(i.snippet.channelTitle)]);
  keep?.set(k, list);
  return list.map((v) => fromYouTube(...v));
}
// A whole YouTube playlist, or the liked videos of whoever signed in ("LL").
export async function youtubeList(id, auth, music = false) {
  const out = []; let pageToken;
  do {
    const d = await yt('playlistItems', { part: 'snippet', playlistId: id, maxResults: 50, pageToken }, auth);
    for (const { snippet: s } of d.items || []) if (s.resourceId?.videoId && s.videoOwnerChannelTitle) out.push({ ...fromYouTube(s.resourceId.videoId, s.title, s.videoOwnerChannelTitle), topic: / - Topic$|VEVO$/i.test(s.videoOwnerChannelTitle) });
    pageToken = d.nextPageToken;
  } while (pageToken && out.length < 3000);
  if (!music) return out;
  // Likes mix songs with every other kind of video. Google marks the music ones.
  const ok = new Set(out.filter((t) => t.topic).map((t) => t.id)), ask = out.filter((t) => !t.topic);
  for (let i = 0; i < ask.length; i += 50) { const part = ask.slice(i, i + 50), d = await yt('videos', { part: 'snippet', id: part.map((t) => t.sources[0].id).join(',') }, auth), cat = new Map(d.items.map((v) => [v.id, v.snippet.categoryId])); for (const t of part) if (cat.get(t.sources[0].id) === '10') ok.add(t.id); }
  return out.filter((t) => ok.has(t.id));
}
export const youtubeLists = async (auth) => (await yt('playlists', { part: 'snippet,contentDetails', mine: 'true', maxResults: 50 }, auth)).items.map((p) => ({ id: p.id, name: p.snippet.title, n: p.contentDetails.itemCount }));
const fromYouTube = (id, rawTitle, channel) => {
  const s = splitTitle(rawTitle, channel);
  return { id: trackId(s.artist, s.title), kind: 'video', ...s, rawTitle, art: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`, sources: [{ type: 'youtube', id, label: 'YouTube', full: true }] };
};

// Ask Google for one known video. This costs almost nothing and says at once whether the key works.
export async function checkYouTube(key) {
  if (!key) return;
  const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?${q({ part: 'id', id: 'jNQXAC9IVRw', key })}`, { signal: AbortSignal.timeout(9000) });
  if (r.ok) return;
  const d = await r.json().catch(() => ({})), why = JSON.stringify(d.error || '');
  const say = /API_KEY_INVALID|not valid|badRequest/i.test(why) ? 'Google does not know this key. Copy it again, with nothing before or after it.'
    : /SERVICE_DISABLED|accessNotConfigured|has not been used/i.test(why) ? 'The key works, but YouTube is not turned on for it yet. Do step 2, wait a minute, then try again.'
      : /BLOCKED|referer|restrict/i.test(why) ? 'The key has a limit that blocks this app. In Google’s key settings, set application restrictions to None.'
        : /quota/i.test(why) ? 'This key has used up today’s searches. It starts again at midnight Pacific time.' : `Google refused the key (code ${r.status}).`;
  throw Object.assign(new Error(say), { friendly: true, status: 400 });
}

/* ---------- SoundCloud ---------- */
// The uploader's own photo is not a cover, so it is only used when no cover can be found.
const BLANKS = /default_avatar|avatars-default/;
const bigSC = (u, face) => (u && /avatars?-/.test(u) === face && !BLANKS.test(u) ? u.replace('-large.', '-t500x500.') : undefined);
export const fromSoundCloud = (t) => {
  const s = splitTitle(t.title || '', t.user?.username || ''), bareText = (x) => /[\p{L}\p{N}]/u.test(x);
  // Some uploads are named with invisible letters.
  const noName = !bareText(s.title); if (noName) s.title = 'Untitled'; if (!bareText(s.artist)) s.artist = 'Unknown artist';
  return {
    id: noName ? `sc|${t.permalink_url}` : trackId(s.artist, s.title), kind: 'song', ...s, art: bigSC(t.artwork_url, false), alt: bigSC(t.artwork_url, true) || bigSC(t.user?.avatar_url, true),
    duration: Math.round((t.duration || 0) / 1000),
    sources: [{ type: 'soundcloud', url: t.permalink_url, label: 'SoundCloud', full: t.access ? t.access === 'playable' : true }],
  };
};
export function profileName(input = '') {
  const s = input.trim().replace(/^@/, '');
  const m = s.match(/soundcloud\.com\/([\w-]+)/i);
  const name = m ? m[1] : s;
  return /^[\w-]{2,60}$/.test(name) && !/^(discover|you|search|stream|upload|pages)$/i.test(name) ? name.toLowerCase() : null;
}
// Whatever someone pastes: a profile, a link shared from the phone app, a playlist, or just their name.
export async function soundcloudLink(text) {
  const typed = text.trim(), found = typed.match(/(?:https?:\/\/)?[\w.-]*soundcloud\.(?:com|app\.goo\.gl)\/[^\s]+/i)?.[0], name = found ? '' : profileName(typed.replace(/\s+/g, '-'));
  if (!found && !name) throw friendly('That is not a SoundCloud link. It looks like soundcloud.com/yourname.');
  if (/soundcloud\.com\/(you|discover|feed|stream|upload|library)(\/|\?|$)/i.test(found || '')) throw friendly('That address only works for you. On your SoundCloud profile, press Share, then Copy link, and paste that.');
  // The part after the question mark only tells SoundCloud who shared it.
  const url = found ? (/^https?:/i.test(found) ? found : `https://${found}`).replace(/[?#].*$/, '') : `https://soundcloud.com/${name}`;
  const o = await oembed('https://soundcloud.com/oembed', url).catch((e) => { throw e.status === 404 || e.status === 403 ? friendly(found ? 'SoundCloud does not know that link, or it is private. Copy it again and try once more.' : `There is no SoundCloud profile at soundcloud.com/${name}. Paste your profile link instead.`) : e; });
  const html = (o.html || '').replace(/%2F/gi, '/').replace(/%3A/gi, ':'), id = (k) => html.match(new RegExp(`/${k}/(?:soundcloud:${k}:)?(\\d+)`))?.[1], user = id('users'), list = id('playlists');
  if (user) return { kind: 'user', title: o.title, url: `https://api.soundcloud.com/users/${user}`, page: o.author_url || url, pic: o.thumbnail_url };
  if (list) {
    // A private playlist's share link carries a key that the player needs too.
    const end = ` by ${o.author_name}`, key = html.match(/secret_token(?:=|%3D)(s-\w+)/i)?.[1] || url.match(/\/(s-\w+)(?:[/?]|$)/)?.[1], pic = o.thumbnail_url;
    return { kind: 'playlist', title: o.title.endsWith(end) ? o.title.slice(0, -end.length) : o.title, src: `soundcloud:${list}`, pic: /placeholder/.test(pic || '') ? undefined : pic, url: `https://api.soundcloud.com/playlists/${list}${key ? `?secret_token=${key}` : ''}` };
  }
  return { kind: 'track', title: o.title };
}
export const soundcloudLinks = (text) => [...new Set(text.match(/(?:https?:\/\/)?[\w.-]*soundcloud\.(?:com|app\.goo\.gl)\/[^\s,]+/gi) || [text])];
// Names for tracks the SoundCloud player only gave us as numbers.
export async function describeSoundCloud(ids, progress = () => {}) {
  const out = [], todo = ids.filter((i) => /^\d+$/.test(String(i))); let done = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (todo.length) {
      const url = `https://api.soundcloud.com/tracks/${todo.shift()}`;
      try {
        const o = await oembed('https://soundcloud.com/oembed', url);
        out.push(fromSoundCloud({ title: o.title.replace(new RegExp(` by ${o.author_name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), ''), user: { username: o.author_name }, artwork_url: o.thumbnail_url, permalink_url: url }));
      } catch { /* private or removed */ }
      progress(++done);
    }
  }));
  return dedupe(out);
}

/* ---------- Paste a link ---------- */
export const playlistId = (text) => { const id = text.match(/(?:youtube\.com|youtu\.be)\/[^\s]*[?&]list=([\w-]+)/i)?.[1]; return id && !/^(RD|WL|LL|LM)/.test(id) ? id : null; };
const oembed = (endpoint, url) => cached(`oe:${url}`, DAY, () => getJSON(`${endpoint}?${q({ format: 'json', url })}`));
export function youtubeId(u) {
  const h = u.hostname.replace(/^(www|m|music)\./, '');
  let id;
  if (h === 'youtu.be') id = u.pathname.slice(1);
  else if (h === 'youtube.com' || h === 'youtube-nocookie.com') id = u.searchParams.get('v') || u.pathname.match(/^\/(?:shorts|embed|live|v)\/([^/]+)/)?.[1];
  return /^[\w-]{11}$/.test(id || '') ? id : null;
}
export const findLink = (text) => text.match(/https?:\/\/[^\s<>"]+/i)?.[0]
  || (/^(www\.|m\.)?[\w-]+(\.[\w-]+)*\.(com|be|co|fm|net|org|link|app)\/\S+$/i.test(text.trim()) ? `https://${text.trim()}` : null);

const meta = (html, p) => unescape(html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${p}["'][^>]*?content=["']([^"']*)["']`, 'i'))?.[1]
  || html.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*?(?:property|name)=["']${p}["']`, 'i'))?.[1]);

const station = (name, url, art, hls) => ({ id: `radio|${url}`, kind: 'station', title: name, artist: new URL(url).hostname, art, sources: [{ type: 'audio', url, label: 'Live', full: true, live: true, hls }] });
const STREAM = /\.(mp3|aac|ogg|opus|m3u8|pls|m3u)(\?|$)|\/(stream|listen|live)(\b|\/|;|\?)|:\d{4,5}\/|streamtheworld|icecast|shoutcast|streamguys|radio\.co\/s|zeno\.fm\//i;
// A link straight to a station's sound. A browser can't search inside a station's web page, so that is handled by name.
async function asStation(link) {
  let u = new URL(link); if (u.protocol === 'http:') { u.protocol = 'https:'; }
  if (!STREAM.test(link)) return null;
  if (/\.(pls|m3u)(\?|$)/i.test(link)) { const next = (await getPage(u.href).catch(() => null))?.text.match(/^(?:File\d+=)?(https?:\/\/\S+)/im)?.[1]; if (!next) throw friendly('Paste the address inside that playlist file instead. This page is not allowed to open it.'); u = new URL(next.replace(/^http:/, 'https:')); }
  return station(u.hostname, u.href, undefined, /\.m3u8(\?|$)/i.test(u.href));
}

async function readLink(link) {
  const u = new URL(link), h = u.hostname.replace(/^(www|m|music|open|on|vm|vt)\./, '');
  const yt = youtubeId(u);
  if (yt) {
    const o = await oembed('https://www.youtube.com/oembed', `https://www.youtube.com/watch?v=${yt}`);
    return { from: 'YouTube', track: fromYouTube(yt, o.title, o.author_name) };
  }
  if (h === 'soundcloud.com' || h === 'soundcloud.app.goo.gl') {
    const o = await oembed('https://soundcloud.com/oembed', link);
    const real = decodeURIComponent(o.html?.match(/[?&;]url=([^&"]+)/)?.[1] || link);
    const t = fromSoundCloud({ title: o.title.replace(/ by [^]*$/, (m) => (m.slice(4) === o.author_name ? '' : m)), user: { username: o.author_name }, artwork_url: o.thumbnail_url, permalink_url: real });
    return { from: 'SoundCloud', track: t };
  }
  if (h === 'vimeo.com') {
    const o = await oembed('https://vimeo.com/api/oembed.json', link);
    const s = splitTitle(o.title, o.author_name);
    return { from: 'Vimeo', track: { id: trackId(s.artist, s.title), kind: 'video', ...s, art: o.thumbnail_url, duration: o.duration, sources: [{ type: 'vimeo', id: String(o.video_id), label: 'Vimeo', full: true }] } };
  }
  if (h === 'tiktok.com') {
    const o = await oembed('https://www.tiktok.com/oembed', link);
    const sound = unescape(o.html?.match(/♬\s*([^"<]+)/)?.[1]);
    if (sound && !/^(original sound|sonido original|son original)/i.test(sound)) {
      const at = sound.lastIndexOf(' - ');
      return { from: 'TikTok', guess: at > 0 ? { title: sound.slice(0, at), artist: sound.slice(at + 3) } : { title: sound, artist: '' } };
    }
    return { from: 'TikTok', guess: { title: cleanTitle(o.title), artist: '' }, weak: true };
  }
  if (u.hostname === 'music.apple.com') {
    const id = u.searchParams.get('i') || u.pathname.match(/\/song\/(?:[^/]+\/)?(\d+)/)?.[1];
    if (id && /^\d+$/.test(id)) {
      const r = (await getJSON(`https://itunes.apple.com/lookup?${q({ id })}`)).results?.[0];
      if (r) return { from: 'Apple Music', track: fromApple(r) };
    }
  }
  const dz = u.hostname.endsWith('deezer.com') && link.match(/\/track\/(\d+)/)?.[1];
  if (dz) { const t = await getJSON(`https://api.deezer.com/track/${dz}`); if (t.title) return { from: 'Deezer', track: fromDeezer(t) }; }
  if (u.hostname === 'open.spotify.com') {
    const o = await oembed('https://open.spotify.com/oembed', link).catch(() => null);
    if (o?.title) return { from: 'Spotify', guess: { title: o.title, artist: '' }, weak: true };
    throw friendly('Spotify does not let this page read that link. Type the song’s name instead.');
  }
  const file = /\.(mp3|m4a|wav|flac|ogg|opus)(\?|$)/i.test(u.pathname) && !/stream|live|radio|;/i.test(link);
  const radio = file ? null : await asStation(link);
  if (radio) return { from: radio.title, station: true, track: radio };
  const page = file ? { url: link.replace(/^http:/, 'https:'), type: 'audio/' } : await getPage(link).catch(() => { throw friendly(`${u.hostname.replace(/^www\./, '')} does not let other sites look inside its pages. Type the song’s name instead and I will find it.`); });
  if (/^audio\//.test(page.type)) {
    const name = decodeURIComponent(new URL(page.url).pathname.split('/').pop()).replace(/\.\w+$/, '').replace(/[_+]/g, ' ');
    const s = splitTitle(name);
    return { from: u.hostname, track: { id: trackId(s.artist, s.title), kind: 'song', ...s, sources: [{ type: 'audio', url: page.url, label: u.hostname, full: true }] } };
  }
  const title = meta(page.text, 'og:title') || unescape(page.text.match(/<title[^>]*>([^<]*)/i)?.[1]);
  if (!title) throw new Error('I could not read a song name from that page.');
  const s = splitTitle(title);
  return { from: meta(page.text, 'og:site_name') || u.hostname, guess: s, weak: !s.artist };
}

export async function resolve(link) {
  const r = await readLink(link);
  if (r.station) return { from: r.from, known: true, station: true, track: r.track };
  const want = r.track || r.guess;
  const exact = r.track?.kind === 'song' && r.track.album;
  let match = null;
  if (!exact) {
    const list = await songs(`${want.artist} ${bare(want.title)}`.trim(), 10).catch(() => []);
    const best = list.map((t) => ({ t, s: score(want, t) })).sort((a, b) => b.s - a.s)[0];
    // A weak clue (a caption, a page title) needs a closer match before the app claims it knows the song.
    if (best && best.s >= (r.weak || !want.artist ? 0.8 : 0.7)) match = best.t;
  }
  if (!r.track && !match) {
    if (r.weak) return { from: r.from, known: false, clue: want.title };
    return { from: r.from, known: true, track: { id: trackId(want.artist, want.title), kind: 'song', ...want, sources: [] } };
  }
  const track = match ? { ...match, sources: [...(r.track?.sources || []), ...match.sources] } : r.track;
  return { from: r.from, known: !!(match || exact), track };
}

/* ---------- Look everywhere for one song ---------- */
// Never keeps anyone waiting for long: each place gets a few seconds, then the next best answer is used.
export async function find(want, auth, keep, skip = new Set(), noAds = false) {
  const term = `${want.artist || ''} ${bare(want.title)}`.trim();
  // The artist's own channel comes first. The other places are only asked when it has nothing.
  const own = want.artist && !noAds ? (await within(official(want, deezerIdOf), 9000, []).catch(() => [])).filter((s) => !skip.has(`${s.type}:${s.id}`)) : [];
  if (own.length) return { sources: own, looked: [{ name: 'YouTube', ok: true }] };
  // On Audius anyone can name a song after a hit. Only the artist's own checked account, with a song of the same length, counts as that song.
  const theirs = (l) => l.filter((t) => t.sure && norm(t.artist) === norm(want.artist || '') && norm(bare(t.title)) === norm(bare(want.title)) && (!want.duration || Math.abs(t.duration - want.duration) <= 8));
  const jobs = [['Audius', audius(term).then(theirs)]];
  if (noAds && want.artist) jobs.push(['Live Music Archive', liveVersion(want).then((l) => l.map((s) => ({ title: want.title, artist: want.artist, sources: [s] })))]);
  if (auth && !noAds) jobs.push(['YouTube', youtube(term, auth, keep)]);
  jobs.push(['Apple and Deezer', songs(term, 10)]);
  const done = await Promise.allSettled(jobs.map(([, p]) => within(p, 6000).then((v) => v || Promise.reject(new Error('no answer')))));
  const hits = [], looked = [];
  done.forEach((d, i) => {
    looked.push({ name: jobs[i][0], ok: d.status === 'fulfilled', error: d.reason?.status === 403 && jobs[i][0] === 'YouTube' ? 'YouTube refused, or today’s 100 searches are used up.' : undefined });
    if (d.status !== 'fulfilled') return;
    const ranked = d.value.map((t) => ({ t, s: score(want, { ...t, title: t.rawTitle || t.title }) })).filter((x) => x.s >= 0.8).sort((a, b) => b.s - a.s);
    for (const { t, s } of ranked.slice(0, 3)) for (const src of t.sources) hits.push({ ...src, score: s });
  });
  hits.sort((a, b) => (b.full - a.full) || (b.score - a.score));
  return { sources: hits, looked };
}

// tell: gets each part as it arrives, so the songs show without waiting for the slowest place.
export async function search(term, auth, keep, tell = () => {}) {
  const jobs = { songs: songs(term, 25), free: audius(term), shows: podcasts(term, 6) };
  const names = Object.keys(jobs), done = await Promise.allSettled(names.map((n) => within(jobs[n], n === 'songs' ? 14000 : 7000).then((v) => { if (!v) throw new Error('no answer'); tell(n, v); return v; })));
  const out = { failed: [] };
  names.forEach((n, i) => { out[n] = done[i].status === 'fulfilled' ? done[i].value : (out.failed.push(n), []); });
  // Spend a YouTube search only when the catalogues don't know the song.
  const best = Math.max(0, ...[...out.songs, ...out.free].map((t) => overlapTerm(term, t)));
  if (auth && best < 0.99) out.videos = await youtube(term, auth, keep).catch(() => (out.failed.push('YouTube'), []));
  return out;
}
const overlapTerm = (term, t) => { const w = norm(term).split(' '), all = new Set(norm(`${t.artist} ${t.title}`).split(' ')); return w.filter((x) => all.has(x)).length / w.length; };
