import { startField } from './field.js';
import { WORLDS, rgb, ground } from './worlds.js';
import { makePlayer, readSoundCloud, ytReady } from './player.js';
import S, { PREVIEW, reportPlay, sortMusic } from './lib/music.js';
import * as DB from './lib/store.js';
import { NO_ADS, YOUTUBE_KEY, GOOGLE_CLIENT_ID } from './config.js';
import * as google from './lib/google.js';
import { readFiles, readText } from './lib/files.js';
import { platforms } from './platforms.js';

import { within } from './lib/net.js';
import { shows, tracks as showTracks } from './lib/concerts.js';
import { readSong } from './lib/mine.js';
import * as Free from './lib/free.js';
import * as C from './lib/catalog.js';
import * as app from './lib/install.js';
import { PACKS, FREE } from './lib/packs.js';
import * as F from './lib/feel.js'; import * as Y from './lib/years.js';

const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false || v === null) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else if (k === 'css') n.style.cssText = v; else n.setAttribute(k, v === true ? '' : v);
  }
  n.append(...kids.flat().filter((x) => x !== null && x !== undefined && x !== false));
  return n;
};
const icon = (d) => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`; return t.content.firstChild; };
const PLAY = 'M8 5.500v13l11-6.500z', PAUSE = 'M8 5v14M16 5v14', X = 'M6 6l12 12M18 6 6 18', PLUS = 'M12 5v14M5 12h14', HEART = 'M12 20s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7.200a4.300 4.300 0 0 1 7.500 2.600C19.500 15.400 12 20 12 20z';
const clock = (s) => { s = Math.floor(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`; };
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return (h >>> 0) / 2 ** 32; };
let toastTimer;
const toast = (m) => { $('#toast').textContent = m; $('#toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('#toast').classList.remove('show'), 4200); };

const field = startField($('#field'));
const me = await DB.load();
DB.whenFull(() => toast('This browser is out of space, so the last change was not saved.'));
const root = document.documentElement;
// The preview page carries its pictures in one file.
const packed = PREVIEW ? await fetch('data/img.json').then((r) => (r.ok ? r.json() : {})).catch(() => ({})) : {};
let songHue = 185;
const setHue = (h) => { songHue = h; const c = me.look.color, x = c === 'song' ? h : +c; root.style.setProperty('--h', x); field.set({ h: x / 360 }); if (me.look.style === 'live') field.world(world, rgb(WORLDS[world].l, WORLDS[world].c, x), rgb(...WORLDS[world].pop), rgb(...ground(WORLDS[world]))); };
// Which look this opening wears. The ones worn lately are passed over, so it always looks different from last time.
let world = 0;
const live = () => me.look.style === 'live';
function nextWorld() { const worn = (me.worn || []).filter((i) => i < WORLDS.length), left = WORLDS.map((_, i) => i).filter((i) => !worn.includes(i)), pool = left.length ? left : WORLDS.map((_, i) => i).filter((i) => i !== worn[0]); world = pool[Math.floor(Math.random() * pool.length)]; put({ worn: left.length ? [world, ...worn] : [world, ...worn.slice(0, 2)] }); }
const drawMe = () => { const pic = me.connected.soundcloud?.pic; $('#me span').textContent = me.name || me.connected.soundcloud?.name || 'Settings'; $('#me img')?.remove(); if (pic && (!PREVIEW || pic.startsWith('img/'))) { const i = el('img', { src: sized(pic, true), alt: '' }); i.onerror = () => i.remove(); $('#me').prepend(i); } };
function wear(look = me.look) { me.look = look; root.dataset.style = look.style; root.dataset.size = look.size; root.classList.toggle('nogl', !!field.off); field.style(look.style);
  if (look.style === 'live') { if (WORLDS[look.world]) world = look.world; const w = WORLDS[world], s = root.style; root.dataset.world = world; s.setProperty('--bh', w.b); s.setProperty('--hl', w.l); s.setProperty('--hc', w.c); s.setProperty('--pop', `oklch(${w.pop.join(' ')})`); s.setProperty('--lw', `${w.wide}%`); s.setProperty('--lh', w.heavy); s.setProperty('--lt', w.wide < 90 ? '-.005em' : '-.035em'); s.setProperty('--lg', w.wide < 90 ? '.09em' : '0em'); s.setProperty('--ls', `clamp(40px,${w.size},${w.max})`); if (!now.on) songHue = w.h; }
  setHue(songHue); drawMe(); document.querySelector('meta[name=theme-color]').content = getComputedStyle(root).getPropertyValue('--bg').trim(); }
// The app takes its color from the cover that is playing.
function tint(t) {
  if (!shown(t.art)) return; const i = new Image(); i.crossOrigin = 'anonymous';
  i.onload = () => { try { const c = document.createElement('canvas'); c.width = c.height = 12; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 12, 12); const d = x.getImageData(0, 0, 12, 12).data; let best = 0, hue = -1; const bins = new Array(24).fill(0);
    for (let p = 0; p < d.length; p += 4) { const [r, g, b] = [d[p] / 255, d[p + 1] / 255, d[p + 2] / 255], hi = Math.max(r, g, b), lo = Math.min(r, g, b), v = hi - lo; if (v < 0.08) continue; const h = hi === r ? ((g - b) / v + 6) % 6 : hi === g ? (b - r) / v + 2 : (r - g) / v + 4; bins[Math.floor(h * 4) % 24] += v; }
    bins.forEach((v, n) => { if (v > best) { best = v; hue = n * 15; } }); if (hue >= 0 && best > 0.6 && now.track?.id === t.id) setHue((hue + 30) % 360); } catch { /* the picture's site does not share its pixels */ } };
  i.src = sized(t.art, true);
}
const put = (part) => { Object.assign(me, part); DB.save(); };
const DAY = 864e5;
// What YouTube answered is kept for 30 days, the longest its rules allow.
const keep = { get: (k) => (me.videos[k]?.at > Date.now() - 30 * DAY ? me.videos[k].list : null), set: (k, list) => { me.videos[k] = { at: Date.now(), list }; DB.save(); } };
for (const k in me.videos) if (me.videos[k].at < Date.now() - 30 * DAY) delete me.videos[k];
const auth = () => { const token = google.token(), key = me.youtubeKey || YOUTUBE_KEY; return token ? { token } : key ? { key } : null; };
const say = (e) => (e.friendly || !/answered|did not answer|fetch|aborted|timeout/i.test(e.message) ? e.message : 'That service did not answer. Check your internet and try again in a moment.');

/* ---------- pieces ---------- */
// Real pictures: the cover it came with, or one looked up by name the first time it is on screen.
const NOTE = 'M9 18V6l10-2v12M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z', WAVES = 'M12 12h.01M8.500 15.500a5 5 0 0 1 0-7M15.500 8.500a5 5 0 0 1 0 7M5.600 18.400a9 9 0 0 1 0-12.800M18.400 5.600a9 9 0 0 1 0 12.800', FACE = 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20c.8-3.600 3.800-5.500 7.500-5.500s6.700 1.900 7.500 5.500';
const sized = (u, small) => { if (PREVIEW) return packed[u] ? `data:image/jpeg;base64,${packed[u]}` : u; u = u.replace(/^http:/, 'https:'); return small === 'mid' ? u.replace(/\/500x500-/, '/380x380-').replace(/\/600x600bb/, '/380x380bb') : small ? u.replace('-t500x500.', '-t200x200.').replace(/\/500x500-/, '/250x250-').replace(/\/600x600bb/, '/200x200bb') : u; };
const shown = (u) => u && (!PREVIEW || u.startsWith('img/'));
const picture = (src, t, small) => { const i = el('img', { class: 'art', src: sized(src, small), alt: '', loading: 'lazy', decoding: 'async' }); i.onerror = () => i.replaceWith(blank(t, small)); return i; };
function blank(t, small) {
  const radio = t.kind === 'station' || t.kind === 'page', n = el('span', { class: 'art none' }, icon(radio || t.kind === 'mix' ? WAVES : t.type === 'artist' ? FACE : NOTE), radio ? el('b', {}, t.title) : null);
  if (!radio && t.type !== 'podcast' && !t.looked) { n.item = { t, small }; seen.observe(n); } return n;
}
const pictures = new Map(), seen = new IntersectionObserver((l) => l.forEach(async (e) => {
  if (!e.isIntersecting) return; const n = e.target, { t, small } = n.item, k = t.type === 'artist' ? `a|${t.name}` : t.id; seen.unobserve(n);
  if (!pictures.has(k)) pictures.set(k, S.picture(t).catch(() => null)); const u = await pictures.get(k); if (!u || !n.isConnected) return;
  t.art = u; t.looked = true; const s = me.songs[t.id] || me.stations.find((x) => x.id === t.id) || me.faves.find((f) => t.type === f.type && f.name === t.name); if (s) { s.art = u; DB.save(); }
  n.replaceWith(picture(u, t, small));
}), { rootMargin: '200px' });
const cover = (t, small) => (shown(t.art) ? picture(t.art, t, small) : blank(t, small));
const STATION = new Set(['station', 'page', 'mix']);
const freeAir = new Set(FREE.map((t) => t.id)), quietAir = (t) => !noAds() || t.free || freeAir.has(t.id), onAir = () => me.stations.filter((t) => t.kind !== 'mix' && quietAir(t)), loud = () => me.stations.filter((t) => t.kind !== 'mix' && !quietAir(t)).length, mixes = () => (noAds() ? [] : me.stations).filter((t) => t.kind === 'mix').map((t) => ({ ...t, artist: 'Song mix' }));
const isSaved = (t) => (STATION.has(t.kind) ? me.stations.some((x) => x.id === t.id) : !!me.songs[t.id]?.liked);
function toggleSave(t) {
  const on = !isSaved(t);
  if (STATION.has(t.kind)) me.stations = on ? [t, ...me.stations] : me.stations.filter((x) => x.id !== t.id);
  else { const s = on ? DB.addSong(me, t) : me.songs[t.id]; s.liked = on ? Date.now() : 0; s.hearted = on || undefined; if (on) sort(); }
  DB.save(); paintNow(); document.querySelectorAll('.rows li').forEach((li) => { const h = li.querySelector('.heart'); if (h && li.dataset.id === t.id) paintHeart(h, t); });
}
const paintHeart = (b, t) => { const on = isSaved(t); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `${on ? 'Remove' : 'Add'} ${t.title} ${on ? 'from' : 'to'} ${STATION.has(t.kind) ? 'your stations' : 'favorites'}`); };
// A song with no free full version is shown, but dimmed, so nobody is surprised.
const NONE = NO_ADS === 'always' ? 'Not free without ads' : 'No free full version', LOCK = 'M6 11h12v9H6zM9 11V7a3 3 0 0 1 6 0v4';
const markRow = (t) => { for (const li of document.querySelectorAll('.rows li')) if (li.dataset.id === t.id && li.querySelector('.row small')) { li.classList.toggle('none', !!t.none); li.querySelector('.row small').textContent = t.none ? `${t.artist} · ${NONE}` : t.artist; } };
const rows = (list, remove) => el('ul', { class: 'rows' }, list.map((t) => {
  const heart = el('button', { class: 'icon heart', onclick: () => toggleSave(t) }, icon(HEART)); paintHeart(heart, t);
  const li = el('li', { 'data-id': t.id, class: t.none ? 'none' : undefined, 'aria-current': now.track?.id === t.id && 'true' },
    el('button', { class: 'row', onclick: () => play(t, list) }, cover(t, true), el('span', {}, el('b', {}, t.title), el('small', {}, t.off ? 'Off the air when last checked' : t.none ? `${t.artist} · ${NONE}` : t.artist)), lasts(t) ? el('i', { class: 'lasts', title: 'Keeps playing with your phone locked', role: 'img', 'aria-label': 'Keeps playing with your phone locked' }, icon(LOCK)) : null, t.duration ? el('i', {}, clock(t.duration)) : null), heart,
    remove ? el('button', { class: 'icon', 'aria-label': `Take ${t.title} out of this playlist`, onclick: () => { remove(t); li.remove(); } }, icon(X)) : null);
  return li;
}));
const shelf = (title, list, all) => el('section', {}, heading(title, all), el('div', { class: 'shelf' }, list.map((t) => el('button', { class: `tile${t.kind === 'station' ? ' live' : ''}`, onclick: () => play(t, list) }, cover(t, 'mid'), el('b', {}, t.title), el('small', {}, t.off ? 'Off the air when last checked' : t.artist)))));
const heading = (title, href) => (href ? el('div', { class: 'head' }, el('h2', {}, title), el('a', { href }, 'See all')) : el('h2', {}, title));
const view = (...kids) => $('#view').replaceChildren(...kids.flat().filter(Boolean));
const many = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

/* ---------- playlists ---------- */
const genres = () => DB.genreLists({ songs: Object.fromEntries(Object.entries(me.songs).filter(([, s]) => s.from.length || s.liked || s.plays > 1)) });
const allLists = () => { const own = DB.ownLists(me); return [...own.filter((l) => !l.from), ...genres(), ...own.filter((l) => l.from)]; };
const findList = (id) => (id.startsWith('mix-') ? moodList(id) : allLists().find((l) => l.id === id));
const mosaic = (l) => { if (shown(l.art)) return el('span', { class: 'mosaic', 'aria-hidden': 'true' }, cover({ ...l.songs[0], art: l.art }, true)); const art = [...new Map(l.songs.filter((s) => shown(s.art)).map((s) => [s.art, s])).values()].slice(0, 4), four = art.length === 4; return el('span', { class: `mosaic${four ? ' four' : ''}`, 'aria-hidden': 'true' }, four ? art.map((s) => cover(s, true)) : cover(art[0] || l.songs[0] || { id: l.name, looked: true })); };
const listTile = (l) => el('a', { class: 'plist', href: `#${l.id}` }, mosaic(l), el('b', {}, l.name), el('small', {}, `${many(l.songs.length, 'song')}${l.auto ? '' : l.from ? ` from ${P.get(l.from)?.name || 'your apps'}` : ', made by you'}`));
const mix = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const playButtons = (songs) => el('div', { class: 'two' }, el('button', { class: 'btn', onclick: () => play(songs[0], songs) }, 'Play'), el('button', { class: 'btn quiet', onclick: () => { const l = mix(songs); play(l[0], l); } }, 'Shuffle'));
function playlist(id) {
  const l = findList(id); if (!l) return view(el('p', { class: 'note' }, 'That playlist is gone.'), el('a', { class: 'btn', href: '#library' }, 'See your playlists'));
  const mine = !l.auto, title = el('h2', {}, l.name), stored = me.lists.find((x) => x.id === id), box = el('div'), filter = el('input', { type: 'search', placeholder: 'Filter these songs', 'aria-label': 'Filter these songs' });
  const draw = () => { const f = filter.value.toLowerCase(), songs = l.songs.filter((t) => `${t.title} ${t.artist}`.toLowerCase().includes(f)); box.replaceChildren(songs.length ? rows(songs.slice(0, 1000), mine ? (t) => { stored.ids = stored.ids.filter((x) => x !== t.id); l.songs = l.songs.filter((x) => x.id !== t.id); DB.save(); } : null) : el('p', { class: 'note' }, l.songs.length ? 'No song here matches that.' : 'Nothing here yet. Play a song, open the player and press Add to playlist.')); };
  filter.oninput = draw;
  const rename = () => { const i = el('input', { value: l.name, 'aria-label': 'Playlist name', maxlength: 80 }); title.replaceWith(el('form', { onsubmit: (e) => { e.preventDefault(); stored.name = i.value.trim() || l.name; DB.save(); playlist(id); } }, el('div', { class: 'field' }, i, el('button', { class: 'btn' }, 'Save')))); i.select(); };
  const drop = el('button', { class: 'btn quiet', onclick: () => { if (drop.dataset.sure) { me.lists = me.lists.filter((x) => x.id !== id); DB.save(); location.hash = '#library'; } else { drop.dataset.sure = 1; drop.textContent = 'Really delete it?'; } } }, 'Delete');
  view(el('section', { class: 'found' }, mosaic(l), el('div', {}, title, el('p', {}, l.mood ? 'Full songs, mixed for you.' : `${many(l.songs.length, 'song')}. ${l.auto ? 'Anywave keeps this one sorted as you add music.' : ''}`), el('div', { class: 'two' }, l.songs.length ? playButtons(l.songs) : null, mine ? el('button', { class: 'btn quiet', onclick: rename }, 'Rename') : null, mine ? drop : null))),
    l.songs.length > 8 ? el('div', { class: 'field', css: 'margin:0 0 16px' }, filter) : null, box); draw();
}
const pop = (...kids) => { const d = $('#pop'); d.replaceChildren(...kids, el('button', { class: 'btn quiet', onclick: () => d.close() }, 'Close')); if (!d.open) d.showModal(); return d; };
const newList = (name, ids = []) => { const l = { id: `pl-${Date.now().toString(36)}`, name: name.trim().slice(0, 80) || 'New playlist', ids }; me.lists.unshift(l); DB.save(); return l; };
function addTo(t) {
  const put1 = (l) => { DB.addSong(me, t); if (!l.ids.includes(t.id)) l.ids.push(t.id); DB.save(); $('#pop').close(); toast(`Added to ${l.name}.`); sort(); }, name = el('input', { placeholder: 'Name a new playlist', 'aria-label': 'Name a new playlist', maxlength: 80 });
  pop(el('h2', {}, 'Add to playlist'), el('form', { onsubmit: (e) => { e.preventDefault(); if (name.value.trim()) put1(newList(name.value)); } }, el('div', { class: 'field' }, name, el('button', { class: 'btn' }, 'Make it'))), el('div', { class: 'srcs', css: 'margin:18px 0' }, me.lists.filter((l) => !l.from).map((l) => el('button', { onclick: () => put1(l) }, l.name))));
}
// Sorting runs by itself after music comes in. The line on the front page says how far it is.
let sortNote = '';
const sort = () => sortMusic(me, (done, total) => { sortNote = done < total ? `Sorting your music by genre: ${done} of ${total} artists…` : ''; const n = $('#sorting'); if (n) n.textContent = sortNote; if (done && (done % 25 === 0 || done === total)) { DB.save(); if (document.body.dataset.view === 'home') drawLists(); } }).catch(() => { sortNote = ''; });

/* ---------- playing ---------- */
const now = { track: null, list: [], src: null, tried: new Set(), on: false, dur: 0, looked: null, counted: false, run: 0, msg: '' };
const player = makePlayer($('#media'), {
  state(on) { now.on = on; document.body.classList.toggle('sounding', on); if (on && now.at) { const at = now.at; now.at = 0; setTimeout(() => player.seek(at), 300); } if (on) { const had = now.msg || now.stuck; now.msg = ''; now.stuck = false; if (had) paintMore(); } paintNow(); field.set({ e: on ? 1 : 0.15 }); if ('mediaSession' in navigator) navigator.mediaSession.playbackState = on ? 'playing' : 'paused'; },
  time(s, d) {
    if (!Number.isFinite(d)) d = 0;
    now.dur = d || now.track?.duration || 0;
    if (!scrubbing) { $('#scrub').value = now.dur ? (s / now.dur) * 1000 : 0; $('#t0').textContent = clock(s); }
    if (document.hidden) { lockBar(s); if (!now.counted && s > 20) { now.counted = true; played(now.track); } return; }
    $('#scrub').style.setProperty('--v', `${$('#scrub').value / 10}%`); $('#dock').style.setProperty('--p', now.track?.kind === 'station' ? 0 : $('#scrub').value / 1000); $('#t1').textContent = clock(now.dur);
    // A play counts after 20 seconds, so skipped songs don't look like favourites.
    if (!now.counted && s > 20) { now.counted = true; played(now.track); }
  },
  // A live stream that stops is tried again. It never moves on to something else.
  next: () => (now.track?.kind === 'station' ? null : me.repeat === 'one' ? 'again' : lasts(upNext()) ? true : null), take: () => step(1), again: () => { now.counted = false; },
  end: () => (now.track?.kind === 'station' ? (now.back = (now.back || 0) + 1) < 4 && now.src ? (now.back < 2 ? (f) => f() : setTimeout)(() => now.track?.kind === 'station' && now.src && player.load(now.src, cover(now.track)), now.back > 1 ? 1500 : 0) : nextSource() : me.repeat === 'one' ? (now.counted = false, player.seek(0), player.play()) : step(1)),
  fail: () => nextSource(),
  tv(ok) { now.tv = ok; if (now.track) paintMore(); },
  tap() { now.on = false; now.stuck = now.src?.type === 'youtube'; now.msg = now.stuck ? 'Tap the picture to start.' : 'One more tap: press the big play button.'; paintNow(); paintMore(); },
  stall() { now.stuck = true; now.msg = 'This one is taking long to load.'; paintMore(); },
});

// The bar on the lock screen.
let barAt = 0;
function lockBar(s) { if (!navigator.mediaSession?.setPositionState || Date.now() - barAt < 4000) return; barAt = Date.now(); try { if (now.track?.kind === 'station' || !now.dur) navigator.mediaSession.setPositionState(); else navigator.mediaSession.setPositionState({ duration: now.dur, position: Math.min(s, now.dur), playbackRate: 1 }); } catch { /* older phones */ } }
function played(t) {
  if (t.kind === 'station') return reportPlay(t.uuid);
  const s = DB.addSong(me, t); s.plays++; me.recent = [{ id: t.id, at: Date.now() }, ...me.recent.filter((r) => r.id !== t.id)].slice(0, 200); DB.save(); if (!s.genre) sort();
}
const openPage = (url) => { const a = el('a', { href: url, target: '_blank', rel: 'noopener' }); document.body.append(a); a.click(); a.remove(); };
async function play(track, list = [track]) {
  if (track.kind === 'page') return openPage(track.url);
  if (track.kind === 'mix') return playMix(track);
  if (!list.mix) now.mix = null;
  // Live radio only ever leads to live radio. Next and previous never land on a song or a mix from there.
  if (track.kind === 'station') list = list.filter((t) => t.kind === 'station');
  // Shuffle keeps the order it was given, so turning it off puts the songs back.
  if (list !== now.list) { now.order = list; if (me.shuffle && track.kind !== 'station' && !list.mix) list = shuffled(list, track); }
  const run = ++now.run;
  Object.assign(now, { track: { ...track, sources: [...(track.sources || [])] }, list, src: null, tried: new Set(), on: false, looked: null, counted: false, moved: false, back: 0, again: false, stuck: false, msg: '', at: now.at && now.track?.id === track.id ? now.at : 0 });
  if (!player.hush()) $('#media').replaceChildren(cover(track));
  // A song that follows by itself leaves people where they are. Only a tap opens the big player.
  if (innerWidth < 1000 && !now.follows) $('#stage').classList.add('open'); now.follows = false;
  const s = hash(track.id);
  setHue(Math.round(s * 360)); field.set({ s: 0.1 + s * 0.8, e: 0.6 }); tint(track);
  document.body.classList.add('playing'); $('#stage').hidden = $('#dock').hidden = false; delete $('#stage').dataset.type; $('#stage').toggleAttribute('data-live', track.kind === 'station');
  $('#scrub').value = 0; $('#scrub').style.setProperty('--v', '0%'); $('#t0').textContent = '0:00'; $('#t1').textContent = clock(track.duration);
  document.querySelectorAll('.rows li').forEach((li) => li.dataset.id === track.id ? li.setAttribute('aria-current', 'true') : li.removeAttribute('aria-current'));
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: track.title, artist: track.artist, artwork: shown(track.art) ? [{ src: sized(track.art) }] : [] });
  $('#dpic').replaceChildren(cover(track, true)); $('#dock').style.setProperty('--p', 0); bathe(track);
  paintNow(); paintMore();
  if (PREVIEW) return paintPreview();
  if (!now.track.sources.some((x) => x.full && may(x))) await lookEverywhere(run);
  if (run === now.run) { nextSource(); setTimeout(() => { if (run !== now.run) return; const rest = list.slice(list.findIndex((t) => t.id === track.id) + 1); ready(rest[0]); player.prime(firstOf(rest.find(lasts) || {})); }, 3000); }
}
// The next song is found while this one plays, so there is no wait between them.
async function ready(t) {
  if (!t || STATION.has(t.kind) || t.sources?.some((s) => s.full && may(s))) return;
  const r = await S.find({ title: t.title, artist: t.artist, duration: t.duration || 0 }, auth(), keep, undefined, noAds()).catch(() => null); if (r) { t.sources = [...r.sources.filter((s) => s.full), ...(t.sources || [])]; t.none = !t.sources.some((s) => s.full && may(s)) || undefined; markRow(t); }
}
// A station keeps going: when its songs run out, it gets more.
async function playMix(m) {
  const run = ++now.run; toast(`Tuning in ${m.title}…`);
  try {
    const no = new Set(me.blocked), list = (await S.mix(m.query || m.title)).filter((t) => !no.has(t.id)); if (run !== now.run) return;
    if (!list.length) return toast(`${m.title} has no songs right now.`);
    list.mix = true; now.mix = m; play(list[0], list);
  } catch (e) { toast(say(e)); }
}
async function lookEverywhere(run) {
  now.msg = 'Finding the song…'; paintMore();
  const slow = setTimeout(() => { if (run === now.run && now.msg === 'Finding the song…') { now.msg = 'Still looking. A few more seconds…'; paintMore(); } }, 4000);
  try {
    const t = now.track, k = C.known(t.id); if (k?.sources.some((s) => may(s) && !now.tried.has(sourceKey(s)))) { t.sources.push(...k.sources); now.msg = ''; return; }
    const r = await S.find({ title: t.title, artist: t.artist, duration: t.duration || 0 }, auth(), keep, now.tried, noAds());
    if (run !== now.run) return;
    const same = (a, b) => a.type === b.type && (a.id || a.url) === (b.id || b.url);
    for (const s of r.sources) if (!t.sources.some((x) => same(x, s))) t.sources.push(s);
    if (me.songs[t.id]) { DB.addSong(me, t); DB.save(); }
    now.looked = r.looked; now.msg = '';
  } catch (e) { if (run === now.run) { now.looked = []; now.msg = say(e); } } finally { clearTimeout(slow); }
}
// Stations without commercials, the ones that fit a kind of music first.
const freeFor = (...ids) => { const score = (t) => Math.min(...t.kinds.map((k) => { const i = ids.indexOf(k); return i < 0 ? 99 : i + t.kinds.indexOf(k) / 10; })); return [...FREE].sort((a, b) => score(a) - score(b)); };
// No ads: a switch that keeps out every source that can play one.
const noAds = () => NO_ADS === 'always' || (NO_ADS !== 'hidden' && (me.noAds ?? NO_ADS === 'on'));
const freeKind = (t) => C.artistIn(t.artist)?.genre || kinds.find((x) => x.sort === t.genre)?.id;
const may = (s) => !noAds() || !['youtube', 'soundcloud'].includes(s.type);
const radioFor = (t) => freeFor(C.artistIn(t.artist)?.genre || kinds.find((x) => x.sort === t.genre)?.id, ...ours().map((k) => k.id))[0];
const sourceKey = (s) => `${s.type}:${s.id || s.url}`;
// If one place fails (blocked video, removed track), try the next one without asking.
async function nextSource() {
  const run = now.run, t = now.track;
  const pick = () => { const left = t.sources.filter((s) => may(s) && !now.tried.has(sourceKey(s))); return left.find((s) => s.file) || left.find((s) => s.full) || left[0]; };
  let s = pick();
  if ((!s || !s.full) && !now.looked && t.kind !== 'station') { await lookEverywhere(run); if (run !== now.run) return; s = pick(); }
  // Everything on the artist's channel refused: ask the other places once, before giving up.
  if (!s?.full && !now.again && [...now.tried].some((k) => k.startsWith('youtube'))) { now.again = true; await lookEverywhere(run); if (run !== now.run) return; s = pick(); }
  // A station that moved: ask the list for today's address, once.
  if (!s && t.uuid && !now.moved) { now.moved = true; const [f] = await S.refresh([t]).catch(() => [t]); if (run !== now.run) return; s = f.sources.find((x) => !now.tried.has(sourceKey(x))); if (s) { t.sources = f.sources; me.stations = me.stations.map((x) => (x.id === t.id ? f : x)); DB.save(); } }
  if (!s && t.kind === 'station') now.msg = 'This station is not answering. It may be off the air, or it moved. Try another one with the same name.';
  if (!s && t.kind !== 'station') { const own = now.list.find((x) => x.id === t.id); if (own) own.none = true; markRow(t); }
  if (!s) { player.stop(); $('#media').replaceChildren(cover(t)); delete $('#stage').dataset.type; now.on = false; now.src = null; now.stuck = true; now.msg = t.kind === 'station' ? now.msg : noAds() ? '' : 'There is no free full version of this song that I can play.'; paintNow(); paintMore();
    // In a playlist or a mix the music goes on by itself.
    now.miss = (now.miss || 0) + 1; if (now.list.length > 1 && now.list.auto !== false && t.kind !== 'station' && now.miss < 4) setTimeout(() => { if (run === now.run && !now.src) step(1); }, 2500);
    return; }
  use(s);
}
// What keeps playing with the phone locked: anything that is plain sound. YouTube's and SoundCloud's own players stop, or may not go on to the next song.
const firstOf = (t) => { const l = (t.sources || []).filter(may); return l.find((s) => s.file) || l.find((s) => s.full); };
const lasts = (t) => !!t && (t.kind === 'station' || firstOf(t)?.type === 'audio');
const pocket = () => document.hidden && matchMedia('(pointer: coarse)').matches;
let nudge;
function use(s) {
  now.miss = 0;
  now.tried.add(sourceKey(s)); now.src = s; $('#stage').dataset.type = s.type; now.msg = ''; now.stuck = false; paintMore(); player.load(s, cover(now.track));
  // Phones often block a song from starting by itself, and some players don't say so.
  clearTimeout(nudge); nudge = setTimeout(() => { if (now.src === s && !now.on && !now.msg) { now.stuck = true; now.msg = s.type === 'youtube' ? 'If it has not started, tap the picture.' : 'Press the big play button to start.'; $('#stage').classList.add('open'); paintMore(); } }, 4500);
}
function step(d) {
  const from = now.list.findIndex((t) => t.id === now.track?.id) + d; let i = from; while (now.list[i]?.none) i += d; // songs that are known not to play are passed over
  // In a pocket, only plain sound can start. The others are passed over, and if none is left the next one waits until the app is open again.
  if (pocket() && now.list[i] && !lasts(now.list[i])) { const first = i; while (now.list[i] && (now.list[i].none || !lasts(now.list[i]))) i += d; if (!now.list[i]) { now.waits = now.list[first]; now.on = false; return paintNow(); } }
  if (!now.list[i] && d > 0 && me.repeat === 'all' && now.track?.kind !== 'station') i = now.list.findIndex((t) => !t.none);
  if (now.list[i]) { now.follows = true; play(now.list[i], now.list); } else if (now.mix && d > 0) playMix(now.mix); else { now.on = false; paintNow(); field.set({ e: 0.1 }); }
}
// The song that follows by itself, the way step() would choose it.
function upNext() { let i = now.list.findIndex((t) => t.id === now.track?.id) + 1; while (now.list[i] && (now.list[i].none || (pocket() && !lasts(now.list[i])))) i++; return now.list[i] || (me.repeat === 'all' ? now.list.find((t) => !t.none) : undefined); }
const shuffled = (list, first) => Object.assign([first, ...mix(list.filter((t) => t.id !== first.id))], { auto: list.auto, name: list.name });
function paintModes() {
  const r = me.repeat || 'off', a = $('#again'), m = $('#mix');
  m.setAttribute('aria-pressed', String(!!me.shuffle)); m.setAttribute('aria-label', me.shuffle ? 'Shuffle is on' : 'Shuffle is off');
  a.setAttribute('aria-pressed', String(r !== 'off')); a.dataset.mode = r; a.setAttribute('aria-label', { off: 'Repeat is off', all: 'Repeating the whole list', one: 'Repeating this song' }[r]);
}
$('#mix').onclick = () => { put({ shuffle: !me.shuffle }); if (now.track && !now.list.mix && now.order) now.list = me.shuffle ? shuffled(now.order, now.track) : now.order; paintModes(); paintLines(); };
$('#again').onclick = () => { put({ repeat: { off: 'all', all: 'one', one: 'off' }[me.repeat || 'off'] }); paintModes(); };
const toggle = () => { if (!now.src) return now.track && play(now.track, now.list); now.on ? player.pause() : player.play(); };

function paintNow() {
  const t = now.track; if (!t) return;
  const live = t.kind === 'station';
  $('#now').replaceChildren(el('b', {}, t.title), el('span', {}, live ? el('em', { class: 'livetag' }, 'Live') : null, t.artist));
  $('#dt').textContent = t.title; $('#da').textContent = live ? 'Live radio' : t.artist;
  for (const b of [$('#play'), $('#dplay')]) { b.replaceChildren(icon(now.on ? PAUSE : PLAY)); b.setAttribute('aria-label', now.on ? 'Pause' : 'Play'); b.firstChild.style.strokeWidth = now.on ? 4 : 1.7; }
  paintHeart($('#heart'), t);
}
// The cover's own colors run over the whole page. Shrinking it to a few dots and growing it again blurs it once, which is light work for a phone.
function bathe(t) {
  const box = $('#glow'), old = [...box.children], come = (n) => { if (now.track?.id !== t.id) return; n.className = 'wash'; box.append(n); n.offsetWidth; n.classList.add('in'); for (const o of old) { o.classList.remove('in'); setTimeout(() => o.remove(), 1400); } };
  const h = Math.round(hash(t.id) * 360), soft = () => come(el('div', { css: `background:radial-gradient(circle at 25% 15%,oklch(.6 .17 ${h}),transparent 60%),radial-gradient(circle at 85% 70%,oklch(.5 .16 ${(h + 70) % 360}),transparent 62%)` }));
  if (!shown(t.art)) return soft(); const i = new Image(); i.onerror = soft; i.src = sized(t.art, true);
  i.onload = () => { let from = i; for (const n of [32, 5, 12, 40, 160]) { const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, n, n); from = c; } come(from); };
}
// What comes next, in big letters that fade away down the page. Tap one to jump to it.
function paintLines() {
  const t = now.track, i = now.list.findIndex((x) => x.id === t?.id), up = now.list.slice(i + 1).filter((x) => !x.none).slice(0, 6), box = $('#lines'); box.hidden = !up.length;
  box.replaceChildren(el('h3', {}, t?.kind === 'station' ? 'Other stations' : 'Up next'), ...up.map((x, n) => el('button', { css: `--d:${n}`, onclick: () => { play(x, now.list); $('#stage').scrollTo({ top: 0, behavior: 'smooth' }); } }, el('b', {}, x.title), el('span', {}, x.artist))));
}
const TV = 'M7 17H4V5h16v12h-3M12 14l5 6H7z', DOWN = 'M12 4v11M7 11l5 5 5-5M5 20h14', OFF = 'M5.600 5.600l12.800 12.800M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', BELL = 'M12 3v9M6.300 6.800a8 8 0 1 0 11.400 0';
function paintMore() {
  const t = now.track, out = [], acts = [], live = t.kind === 'station', act = (d, name, go, on) => el('button', { onclick: go, 'aria-pressed': on === undefined ? undefined : String(on) }, icon(d), name);
  const s = now.src, clean = s && (t.free || freeAir.has(t.id) || s.file || may(s) && noAds());
  $('#from').replaceChildren(...(s ? [clean ? el('b', {}, 'No ads') : null, el('span', {}, live ? 'Live radio' : s.file ? 'On this device' : s.full ? s.label : `${s.label}, 30 seconds`)].filter(Boolean) : []));
  if (!STATION.has(t.kind)) { acts.push(act(PLUS, 'Add to playlist', () => addTo(t))); const d = [downBtn(t)].flat().filter(Boolean); for (const b of d) { const says = b.textContent; b.replaceChildren(icon(says === 'On this device' ? 'M5 12.500l4.500 4.500L19 7.500' : DOWN), says); } acts.push(...d); }
  if (live) { const on = me.autoplay?.id === t.id; acts.push(act(BELL, 'Play when Anywave opens', () => { put({ autoplay: on ? null : t }); if (!on && !isSaved(t)) toggleSave(t); toast(on ? 'Anywave opens quietly again.' : `${t.title} will play when Anywave opens.`); paintMore(); }, on)); }
  if (s?.type === 'audio' && now.tv) acts.push(act(TV, 'Play on the TV', () => player.tv()));
  if (t.who) acts.push(act(FACE, 'More by this artist', () => { $('#stage').classList.remove('open'); location.hash = `#by-${t.who.id}`; }));
  if (now.mix) acts.push(act(OFF, 'Don’t play this again', () => { const l = now.list, i = l.findIndex((x) => x.id === t.id); put({ blocked: [...me.blocked, t.id].slice(-2000) }); step(1); if (i >= 0) l.splice(i, 1); }));
  $('#acts').replaceChildren(...acts);
  if (now.msg) out.push(el('p', { class: 'note', role: 'status' }, now.msg));
  const settled = now.looked && (s ? !s.full : now.stuck);
  if (settled) {
    const k = radioFor(t), g = freeKind(t) || ours().map((x) => x.id).find(Free.has), like = g && Free.has(g) ? g : 'hip-hop';
    out.push(el('div', { class: 'adnote' }, el('h3', {}, noAds() ? 'This one isn’t free without ads' : 'No free full version'), el('p', {}, noAds() ? 'Anywave looked and found no full copy it can play without ads. These play right now:' : 'Here is what you can do:'), el('div', { class: 'choices' },
      el('button', { class: 'btn', onclick: () => startFree([like]) }, `Play free ${kinds.find((x) => x.id === like)?.name.toLowerCase() || 'songs'}`), k ? el('button', { class: 'btn quiet', onclick: () => play(k, FREE) }, `Play ${k.title} radio`) : null,
      el('a', { class: 'btn quiet', href: '#freegal', onclick: () => $('#stage').classList.remove('open') }, 'Get this song with a library card'))));
  } else if (now.stuck) {
    // Always a way on, whatever a song does.
    const left = t.sources.some((x) => may(x) && !now.tried.has(sourceKey(x))), next = now.list[now.list.findIndex((x) => x.id === t.id) + 1];
    out.push(el('div', { class: 'two stuck' }, !live && s && (left || !now.again) ? el('button', { class: 'btn', onclick: () => nextSource() }, 'Try another version') : null, next ? el('button', { class: 'btn quiet', onclick: () => step(1) }, live ? 'Next station' : 'Next song') : null));
  }
  if (s?.type === 'youtube') out.push(el('p', { class: 'note' }, 'This song plays from YouTube. It may show an ad, and it stops when you leave the app.'));
  if (s?.type === 'audio' && s.full) out.push(el('p', { class: 'note' }, s.concert ? 'Recorded at a concert, from the Internet Archive. Lock your phone and it keeps playing.' : 'Lock your phone or open another app. It keeps playing.'));
  for (const l of now.looked || []) if (l.error && !noAds()) out.push(el('p', { class: 'note' }, l.error));
  const more = t.sources.filter(may).filter((x, i, l) => x.full || i === l.findIndex((y) => !y.full)).slice(0, 8);
  if (more.length > 1 && !live) out.push(el('h3', {}, 'Other versions'), el('div', { class: 'srcs' }, more.map((x) => el('button', { 'aria-pressed': String(x === s), onclick: () => use(x) }, x.label + (x.full ? '' : ' (30 sec)')))));
  $('#more').replaceChildren(...out); paintLines(); paintModes();
}
const listenAt = (t) => { const s = encodeURIComponent(`${t.artist} ${t.title}`), a = (href, n) => el('a', { class: 'btn quiet', target: '_blank', rel: 'noopener', href }, n); return el('div', { class: 'srcs' }, a(`https://www.youtube.com/results?search_query=${s}`, 'YouTube'), a(`https://soundcloud.com/search?q=${s}`, 'SoundCloud'), a(`https://open.spotify.com/search/${s}`, 'Spotify'), a(`https://music.apple.com/us/search?term=${s}`, 'Apple Music')); };
function paintPreview() { const t = now.track; $('#more').replaceChildren(el('p', { class: 'note' }, 'This preview page is not allowed to play sound. Open the song here instead:'), listenAt(t), el('div', { class: 'srcs', css: 'margin-top:12px' }, el('button', { onclick: () => addTo(t) }, 'Add to playlist'))); if (innerWidth < 1000) $('#stage').classList.add('open'); played(t); }
let scrubbing = false;
$('#scrub').oninput = (e) => { scrubbing = true; $('#t0').textContent = clock((e.target.value / 1000) * now.dur); e.target.style.setProperty('--v', `${e.target.value / 10}%`); };
$('#scrub').onchange = (e) => { scrubbing = false; player.seek((e.target.value / 1000) * now.dur); };
const setVol = (v) => { player.volume(v); $('#vol').value = v; $('#vol').style.setProperty('--v', `${v}%`); try { localStorage.vol = v; } catch { /* private mode */ } };
$('#vol').oninput = (e) => setVol(+e.target.value);
let vol0 = 80; try { vol0 = +(localStorage.vol ?? 80); } catch { /* private mode */ } setVol(vol0);
$('#play').onclick = $('#dplay').onclick = toggle;
$('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1);
$('#heart').onclick = () => now.track && toggleSave(now.track);
$('#open').onclick = () => { $('#stage').classList.add('open'); $('#fold').focus(); };
$('#fold').onclick = () => { $('#stage').classList.remove('open'); $('#open').focus(); };
// On a phone, pull the player down to put it away. While it covers the screen, the background behind it rests.
new MutationObserver(() => field.rest($('#stage').classList.contains('open') && innerWidth < 1000)).observe($('#stage'), { attributes: true, attributeFilter: ['class'] });
{ let y0 = null; const st = $('#stage');
  st.addEventListener('touchstart', (e) => { y0 = innerWidth < 1000 && st.scrollTop <= 0 && e.touches.length === 1 && !e.target.closest('input') ? e.touches[0].clientY : null; }, { passive: true });
  st.addEventListener('touchmove', (e) => { if (y0 === null) return; const d = e.touches[0].clientY - y0; if (d < -8) { y0 = null; st.style.translate = ''; } else if (d > 8) st.style.translate = `0 ${d - 8}px`; }, { passive: true });
  const let1 = (e) => { if (y0 === null) return; const d = e.changedTouches[0].clientY - y0; y0 = null; st.style.translate = ''; if (d > 110 && e.type === 'touchend') st.classList.remove('open'); }; st.addEventListener('touchend', let1); st.addEventListener('touchcancel', let1);
}
if ('mediaSession' in navigator) for (const [k, f] of [['play', () => player.play()], ['pause', () => player.pause()], ['nexttrack', () => step(1)], ['previoustrack', () => step(-1)], ['seekto', (e) => { if (now.track?.kind !== 'station' && e.seekTo >= 0) player.seek(e.seekTo); }]]) try { navigator.mediaSession.setActionHandler(k, f); } catch { /* not on this phone */ }
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') $('#stage').classList.remove('open');
  if (e.target.closest('input,button,a') || e.metaKey || e.ctrlKey) return;
  if (e.key === ' ' && now.track) { e.preventDefault(); toggle(); }
  if (e.key === '/') { e.preventDefault(); $('#q').focus(); }
});

/* ---------- search and links ---------- */
const LINK = /https?:\/\/|^(www\.|m\.)?[\w-]+(\.[\w-]+)*\.(com|be|co|fm|net|org|link|app)\/\S/i;
let asked = 0;
async function ask(text) {
  text = text.trim(); if (!text) return;
  if (location.hash !== '#results') history.pushState(null, '', '#results'); // so Back leaves the results
  const run = ++asked; document.body.dataset.view = 'results'; nav(); scrollTo(0, 0); field.set({ e: 1 });
  try { await (LINK.test(text) ? link(text, () => run === asked) : search(text, () => run === asked)); }
  catch (e) { if (run === asked) view(el('p', { class: 'note' }, say(e)), el('button', { class: 'btn', onclick: () => ask(text) }, 'Try again')); }
  if (run === asked && !now.on) field.set({ e: 0.1 });
}
const plainName = (s) => s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/&/g, 'and').replace(/^the\s+/, '').replace(/[^\p{L}\p{N}]/gu, '');
async function search(text, live) {
  const got = {}, looking = el('ul', { class: 'steps' }, el('li', { class: 'live' }, `Looking everywhere for “${text}”`)), spots = Object.fromEntries([...(noAds() ? ['top', 'mine', 'free', 'star', 'songs', 'videos'] : ['top', 'star', 'mine', 'songs', 'videos', 'free']), 'radio', 'shows2', 'shows'].map((k) => [k, el('div', { class: 'part' })]));
  view(looking, ...Object.values(spots));
  const open = async (s) => { view(el('p', { class: 'note' }, `Opening ${s.name}…`)); try { const list = await S.episodes(s.feed); view(el('section', {}, el('h2', {}, s.name), rows(list))); } catch { toast(`${s.name} does not let other sites read its episodes.`); ask(text); } };
  const fill = (k, t, node) => { if (live() && node) { spots[k].replaceChildren(el('section', {}, el('h2', {}, t), node)); looking.hidden = true; } };
  const songs = (k, t, l) => { if (l?.length) { l.auto = false; fill(k, t, rows(l)); } };
  if (PREVIEW) fill('top', `Find “${text}” on`, listenAt({ title: text, artist: '' }));
  const w = text.toLowerCase().split(/\s+/), mine = Object.values(me.songs).filter((s) => w.every((x) => `${s.title} ${s.artist}`.toLowerCase().includes(x))).slice(0, 5);
  songs('mine', 'In your music', mine);
  // A name of an artist opens everything they have, right here in the results.
  let star = null;
  const who = PREVIEW ? null : await within(S.artistCalled(text), 3500, null).catch(() => null); if (!live()) return;
  if (who && plainName(who.name) === plainName(text) && who.fans > 200) { star = who; spots.star.replaceChildren(...artistParts(who, live)); looking.hidden = true; }
  // Asking for a station by name or number puts live radio on top, so nobody taps a song by mistake.
  const wantsRadio = /\b(radio|fm|am|station)\b|^\d{2,4}([.,]\d)?$|^[kw][a-z]{2,3}$/i.test(text);
  const air = S.stations({ q: text }).then((l) => { l = l.filter(quietAir); if (l.length) fill(wantsRadio || l.some((t) => t.title.toLowerCase() === text.toLowerCase()) ? 'top' : 'radio', 'Live radio', stationRows(l.slice(0, 6))); return l; }).catch(() => []);
  const r = await S.search(text, auth(), keep, (k, l) => {
    got[k] = l;
    if (k === 'songs' && !star) { songs('songs', 'Songs', l); warm(l.slice(0, 8), live); }
    if (k === 'free') l = l.filter((t) => !/_.*_|official (music |lyric )?video|\b(edit|bootleg|flip)\b/i.test(t.title)), songs('free', noAds() ? 'Free in full, no ads' : 'Free in full on Audius', l.slice(0, 8));
    if (k === 'shows' && l.length && !noAds()) fill('shows', 'Podcasts', el('div', { class: 'shelf' }, l.map((s) => el('button', { class: 'tile', onclick: () => open(s) }, cover(s), el('b', {}, s.name), el('small', {}, s.by)))));
  });
  if (live() && !PREVIEW && !star) { const l = await within(shows(text), 7000, []).catch(() => []); if (live() && l.length) spots.shows2.replaceChildren(concertShelf(l)); }
  if (live() && !noAds()) songs('videos', 'On YouTube', r.videos);
  await air; if (!live() || !looking.isConnected) return; looking.hidden = true;
  if (!Object.values(spots).some((x) => x.childNodes.length)) view(el('p', { class: 'note' }, r.failed.length ? 'The music services did not answer. Check your internet and try again.' : 'Nothing by that name. Try the artist and the song together, or paste a link to it.'), r.failed.length ? el('button', { class: 'btn', onclick: () => ask(text) }, 'Try again') : null);
}
// The first results are looked up while people read them, so a tap plays right away. Phones only let a video start by itself when it starts right at the tap.
async function warm(list, live) { if (PREVIEW) return; for (const t of noAds() ? list.slice(0, 6) : list) { if (!live()) return; if (noAds() || !C.known(t.id)) await ready(t); } }
async function link(text, live) {
  if (PREVIEW) return view(el('p', { class: 'note' }, 'Links open on the full website. This preview page is not allowed to look things up.'));
  // Someone's own SoundCloud pasted into the search bar: bring it all in.
  if (/soundcloud\.(com|app)/i.test(text)) { view(el('p', { class: 'note' }, 'Opening SoundCloud…')); const k = await S.soundcloudLink(text).catch(() => null); if (!live()) return; if (k && k.kind !== 'track') { pasted = text; location.hash = '#add-soundcloud'; return; } }
  const pl = S.playlistId(text), dz = S.deezerId(text, 'playlist');
  if (pl || dz) {
    view(el('p', { class: 'note' }, 'Opening the playlist…'));
    if (pl && noAds()) return view(el('p', { class: 'note' }, 'That is a YouTube playlist. Anywave plays nothing from YouTube, because YouTube puts ads in the music.'));
    if (pl && !auth()) return view(el('p', { class: 'note' }, 'To open YouTube playlists, turn on full songs first. It’s free.'), el('a', { class: 'btn', href: '#options-youtube' }, 'Turn it on'));
    const l = dz ? await S.deezerPlaylist(dz) : { name: 'YouTube playlist', songs: await S.youtubeList(pl, auth()) }; if (!live()) return;
    const b = el('button', { class: 'btn quiet', onclick: () => { for (const t of l.songs) DB.addSong(me, t); location.hash = `#${newList(l.name, l.songs.map((t) => t.id)).id}`; sort(); } }, 'Keep this playlist');
    return view(el('section', { class: 'found' }, mosaic(l), el('div', {}, el('h2', {}, l.name), el('p', {}, many(l.songs.length, 'song')), el('div', { class: 'two' }, playButtons(l.songs), b))), rows(l.songs));
  }
  const s1 = el('li', { class: 'live' }, 'Opening the link'), s2 = el('li', {}, 'Working out which song it is'), s3 = el('li', {}, 'Finding somewhere to play it');
  const steps = el('ul', { class: 'steps' }, s1, s2, s3); view(steps);
  const r = await S.resolve(S.findLink(text)); if (!live()) return;
  if (!r.track) { view(el('p', { class: 'note' }, `I opened the ${r.from} link, but it does not say which song it uses. Here is its text, in case it helps you search:`), el('p', {}, r.clue || '')); return; }
  if (r.station) { const list = [r.track]; view(el('section', {}, el('h2', {}, 'Live radio'), rows(list))); play(r.track); return; }
  const t = r.track, label = () => (isSaved(t) ? 'Remove from favorites' : 'Add to favorites');
  const saveBtn = el('button', { class: 'btn', onclick: () => { toggleSave(t); saveBtn.textContent = label(); } }, label());
  view(el('section', { class: 'found' }, cover(t), el('div', {}, el('h2', {}, t.title), el('p', {}, [t.artist, r.known ? `found from a ${r.from} link` : `playing straight from ${r.from}. I could not match it to a released song.`].filter(Boolean).join(', ')),
    saveBtn)));
  play(t);
}
$('#ask').onsubmit = (e) => { e.preventDefault(); $('#q').blur(); ask($('#q').value); };
$('#q').onpaste = () => setTimeout(() => { if (/^https?:\/\/\S+$/.test($('#q').value.trim())) $('#ask').requestSubmit(); });

/* ---------- home ---------- */
const P = new Map(platforms.map((p) => [p.id, p]));
const faces = (title, list) => el('section', {}, el('h2', {}, title), el('div', { class: 'shelf' }, list.map((a) => el('button', { class: 'tile person', onclick: () => artist(a) }, cover(a, 'mid'), el('b', {}, a.name)))));
async function artist(a) {
  if (PREVIEW) return view(el('section', {}, el('h2', {}, a.name), listenAt({ title: a.name, artist: '' })));
  const id = a.id || (await S.artistCalled(a.name).catch(() => null))?.id; if (!id) return ask(a.name);
  location.hash = `#artist-${id}`;
}
// Long lists start short, with one button for the rest.
const grow = (title, list, n, draw) => { const box = el('div'), put1 = (k) => { box.replaceChildren(draw(list.slice(0, k))); if (k < list.length) box.append(el('button', { class: 'btn quiet all', onclick: () => put1(list.length) }, `Show all ${list.length}`)); }; put1(n); return el('section', {}, el('h2', {}, title), box); };
const records = (list) => el('div', { class: 'plists' }, list.map((a) => el('a', { class: 'plist', href: `#album-${a.id}` }, el('span', { class: 'mosaic', 'aria-hidden': 'true' }, picture(a.art, { looked: true, kind: 'song' }, 'mid')), el('b', {}, a.title), el('small', {}, a.year))));
// Which of these songs play in full, from the artist's own channel. Marks the rows as it finds out.
function check(name, id, songs, live, note) {
  if (PREVIEW) return;
  if (noAds()) { S.audius(name).catch(() => []).then((free) => { if (!live()) return; const own = free.filter((t) => t.sure && plainName(t.artist) === plainName(name)); let n = 0;
    for (const t of songs()) { const m = own.find((x) => plainName(x.title) === plainName(t.title)); if (m) { t.sources = [...m.sources]; n++; } else if (!t.sources?.some((s) => s.full && may(s))) t.none = true; markRow(t); }
    if (note) note.textContent = n ? `${n} of these play in full without ads.` : `Anywave found no copies of ${name}’s songs without ads. Play starts free songs of the same kind.`; }); return; }
  S.stock(name, id, (have, end) => { if (!live()) return; for (const t of songs()) { if (t.sources?.some((s) => s.full)) continue; const l = C.known(t.id)?.sources || have(t); if (l.length) { t.sources = [...l]; t.none = undefined; markRow(t); } else if (end) { t.none = true; markRow(t); } } if (end && note) { const all = songs(), n = all.filter((t) => !t.none).length; note.textContent = n === all.length ? '' : n ? `${n} of these ${all.length} play in full for free.` : 'None of these play in full for free.'; } }, live).catch(() => {});
}
// Everything an artist has out, and who sounds like them. Used for their own page and when someone searches their name.
function artistParts(a, live) {
  const top = el('div', {}, el('p', { class: 'note' }, 'Getting their songs…')), disc = el('div'), stage = el('div'), like = el('div'), note = el('p', { class: 'note', role: 'status' }), me1 = { type: 'artist', name: a.name, art: a.art }; let songs = [];
  const b = el('button', { class: 'btn quiet', onclick: () => { flipFave(me1); b.textContent = isFave(me1) ? 'Following' : 'Follow'; } }, isFave(me1) ? 'Following' : 'Follow'), go = el('button', { class: 'btn', onclick: () => { const l = songs.filter((t) => !t.none); if (l.length) play(l[0], l); else if (noAds()) { const g = C.artistIn(a.name)?.genre; startFree(g && Free.has(g) ? [g] : ours().map((k) => k.id)); } else if (songs.length) play(songs[0], songs); } }, 'Play'), mixIt = el('button', { class: 'btn quiet', onclick: () => { const l = mix(songs.filter((t) => !t.none)); if (l.length) play(l[0], l); } }, 'Shuffle');
  const got = (l) => { if (!live()) return; songs = l; if (!l.length) return top.replaceChildren(); top.replaceChildren(grow('Top songs', l, 8, (x) => rows(x))); top.querySelector('h2').after(note); check(a.name, a.id, () => songs, live, note); };
  S.topOf(a.id).then(got).catch((e) => live() && top.replaceChildren(el('p', { class: 'note' }, say(e))));
  S.recordsOf(a.id).then(({ albums, singles }) => live() && disc.replaceChildren(...[albums.length ? grow(`${albums.length} album${albums.length === 1 ? '' : 's'}`, albums, 8, records) : null, singles.length ? grow(`${singles.length} single${singles.length === 1 ? '' : 's'} and EPs`, singles, 6, records) : null].filter(Boolean))).catch(() => {});
  S.related2(a.id).then((l) => live() && l.length && like.replaceChildren(faces(`More like ${a.name}`, l))).catch(() => {});
  within(shows(a.name), 8000, []).then((l) => live() && l.length && stage.replaceChildren(concertShelf(l))).catch(() => {});
  return [el('section', { class: 'star' }, el('div', { class: 'starpic', 'aria-hidden': 'true' }, cover(a)), el('div', { class: 'startxt' }, el('h2', {}, a.name), el('div', { class: 'two' }, go, mixIt, b))), top, like, disc, stage];
}
const concertShelf = (l) => el('section', {}, el('h2', {}, `${l[0].artist} in concert`), el('div', { class: 'shelf' }, l.map((c) => el('button', { class: 'tile', onclick: async () => { toast('Opening the concert…'); const t = await showTracks(c).catch(() => []); if (t.length) play(t[0], t); else toast('That concert did not open. Try another one.'); } }, cover({ ...c, kind: 'song', looked: true }, 'mid'), el('b', {}, c.title.replace(/^.* Live at /i, '')), el('small', {}, `Whole concert, ${c.date.slice(0, 4)}`)))));
async function artistPage(id) {
  const run = asked, live = () => run === asked; view(el('p', { class: 'note' }, 'Opening…'));
  try { const a = await S.artistById(id); if (live()) view(...artistParts(a, live)); } catch (e) { if (live()) view(el('p', { class: 'note' }, say(e)), el('button', { class: 'btn', onclick: route }, 'Try again')); }
}
async function albumPage(id) {
  const run = asked, live = () => run === asked; view(el('p', { class: 'note' }, 'Opening…'));
  try {
    const a = await S.recordById(id); if (!live()) return; const note = el('p', { class: 'note', role: 'status' }), ok = () => { const l = a.songs.filter((t) => !t.none); return l.length ? l : a.songs; };
    view(el('section', { class: 'found' }, el('span', { class: 'mosaic', 'aria-hidden': 'true' }, picture(a.art, { looked: true, kind: 'song' })), el('div', {}, el('h2', {}, a.title), el('p', {}, el('a', { href: `#artist-${a.artist.id}` }, a.artist.name), `${a.year ? `, ${a.year}` : ''}. ${many(a.songs.length, 'song')}.`), el('div', { class: 'two' }, el('button', { class: 'btn', onclick: () => { const l = ok(); if (noAds() && l[0]?.none) { const g = C.artistIn(a.artist.name)?.genre; return startFree(g && Free.has(g) ? [g] : ours().map((k) => k.id)); } play(l[0], l); } }, 'Play'), el('button', { class: 'btn quiet', onclick: () => { const l = mix(ok()); play(l[0], l); } }, 'Shuffle')))), note, rows(a.songs));
    check(a.artist.name, a.artist.id, () => a.songs, live, note);
  } catch (e) { if (live()) view(el('p', { class: 'note' }, say(e)), el('button', { class: 'btn', onclick: route }, 'Try again')); }
}
/* ---------- downloads ---------- */
// Only where the song's own site allows it: concerts from bands that permit it, and Audius songs whose artist turned downloads on.
const downFrom = (t) => t.sources.find((s) => s.down && may(s)), onDevice = (t) => me.songs[t.id]?.sources.some((s) => s.file);
async function keepFile(t, tell = () => {}) {
  const s = downFrom(t); if (!s || onDevice(t)) return;
  const r = await fetch(s.down); if (!r.ok) throw new Error('That song could not be downloaded right now.');
  const total = Number(r.headers.get('content-length')) || 0, parts = []; let got = 0; const read = r.body.getReader();
  for (;;) { const { done, value } = await read.read(); if (done) break; parts.push(value); got += value.length; if (total) tell(Math.min(99, Math.round((got / total) * 100))); }
  if (got < 30000) throw new Error('That song could not be downloaded right now.');
  await DB.putFile(t.id, new Blob(parts, { type: 'audio/mpeg' })); navigator.storage?.persist?.().catch(() => {});
  const file = { type: 'audio', id: `file:${t.id}`, file: t.id, label: 'On this device', full: true }; DB.addSong(me, { ...t, sources: [file] }, 'files'); t.sources.unshift(file); fileList(); DB.save();
}
const fileList = () => { const ids = Object.values(me.songs).filter((s) => s.from.includes('files')).map((s) => s.id), l = me.lists.find((x) => x.from === 'files'); if (l) { l.ids = ids; l.name = 'Downloads'; } else if (ids.length) me.lists.unshift({ id: 'pl-files', name: 'Downloads', from: 'files', ids }); };
const downFail = (e) => (/quota/i.test(e.name) ? 'This device is out of space.' : /could not|does not/.test(e.message) ? e.message : 'That song could not be downloaded right now.');
function downBtn(t) {
  if (onDevice(t)) return el('button', { class: 'ok', disabled: true }, 'On this device'); if (!downFrom(t)) return null;
  const b = el('button', { onclick: async () => { b.disabled = true; b.textContent = 'Downloading…'; try { await keepFile(t, (p) => { b.textContent = `Downloading ${p}%`; }); toast('Downloaded. It plays without internet now.'); if (now.track?.id === t.id) paintMore(); } catch (e) { toast(downFail(e)); b.disabled = false; b.textContent = 'Download'; } } }, 'Download');
  const rest = now.list.filter((x) => x.sources?.length && downFrom(x) && !onDevice(x)); if (rest.length < 3 || !now.src?.concert) return b;
  const all = el('button', { onclick: async () => { all.disabled = true; let n = 0; for (const x of rest) { all.textContent = `Downloading ${n + 1} of ${rest.length}`; try { await keepFile(x); n++; } catch (e) { toast(downFail(e)); if (/quota/i.test(e.name)) break; } } toast(`${many(n, 'song')} downloaded.`); if (now.track) paintMore(); } }, 'Download the concert');
  return [b, all];
}
// Freegal has no way for other apps to play from it, so this is the shortest honest path: get the song there, drop it in here.
function freegal() {
  view(el('section', { class: 'one' }, el('a', { class: 'back', href: '#connect' }, 'Add music'), el('h2', {}, 'Free songs with a library card'), el('p', { class: 'note' }, 'Many public libraries give you Freegal for free. There are no ads, and many libraries let you keep a few songs each week. Anywave never sees your library card.'),
    steps([{ text: 'Open Freegal and pick your library. Sign in there with your library card.', go: ['Open Freegal', 'https://www.freegalmusic.com/'] }, { text: 'Find your song and press Download. This is easiest on a computer, where the song lands in your Downloads folder.' }, { text: 'Come back here and choose the song. It plays in full, with no ads.', body: filePick() }], () => {})));
}
// One row with the person's own music. Everything else of theirs is a tap away in My music.
function drawLists() {
  const box = $('#lists'); if (!box) return;
  const all = allLists(), own = all.filter((x) => !x.auto), auto = all.filter((x) => x.auto && x.name !== 'Everything else' && x.songs.length > 3);
  const fav = DB.favorites(me), recent = me.recent.map((x) => me.songs[x.id]).filter(Boolean);
  const tiles = [fav.length ? { id: 'favorites', name: 'Favorites', songs: fav } : null, recent.length > 2 ? { id: 'mix-recent', name: 'Played lately', songs: recent, auto: true } : null, ...own.slice(0, 8), ...auto.slice(0, 6)].filter(Boolean);
  const waits = Object.keys(me.asked || {}).filter((x) => P.has(x) && !me.connected[x]); box.hidden = !tiles.length && !waits.length && !sortNote;
  box.replaceChildren(heading('My music', '#library'), el('p', { class: 'note', id: 'sorting', role: 'status' }, sortNote), ...waits.map((x) => el('p', { class: 'waiting' }, `Did the email from ${x === 'youtube' ? 'Google' : P.get(x).name} arrive?`, el('a', { class: 'btn quiet', href: `#add-${x}` }, 'Add the file'))),
    el('div', { class: 'shelf lists' }, tiles.map(listTile)));
}
// The starter music. kinds: Pop, Country, Kids and so on, each with artists whose full songs play right away.
const kinds = await C.load().catch(() => []);
// Once: songs by well-known artists lose Audius copies saved under the old, looser matching. The right ones are found again when played.
if (!me.rematched) { for (const t of Object.values(me.songs)) if (C.artistIn(t.artist) && t.sources?.some((x) => x.label === 'Audius')) t.sources = t.sources.filter((x) => x.label !== 'Audius'); put({ rematched: true }); }
const liked = () => me.faves.filter((f) => f.type === 'genre').map((f) => kinds.find((k) => k.name === f.name)).filter(Boolean), people = () => me.faves.filter((f) => f.type === 'artist');
const moods = new Map(), extra = new Map();
const mineFrom = () => { const a = people().map((f) => C.artistIn(f.name) || extra.get(f.name.toLowerCase())).filter((x) => x?.tracks.length); return a.length > 2 ? a : [...new Set([...a, ...(liked().length ? liked() : kinds.slice(0, 6)).flatMap((k) => k.artists.slice(0, a.length ? 4 : 8))])]; };
// The kinds of music to suggest from: the ones picked, else the ones the picked artists belong to, else a bit of everything.
const ours = () => { const l = liked(); if (l.length) return l; const g = new Set(people().map((f) => C.artistIn(f.name)?.genre)), k = kinds.filter((x) => g.has(x.id)); return k.length ? k : kinds.slice(0, 6); };
const ERA = { 'mix-new': ['new', 'Newer hits'], 'mix-old': ['old', 'Older hits'] };
function moodList(id, fresh) {
  if (id === 'mix-recent') return { id, name: 'Played lately', auto: true, songs: me.recent.map((x) => me.songs[x.id]).filter(Boolean) };
  if (ERA[id]) { const of = ours(), key = of.map((k) => k.id).join(); if (moods.get(id)?.key !== key) moods.set(id, { id, key, name: ERA[id][1], auto: true, mood: true, songs: C.hits(of, ERA[id][0]) }); return moods.get(id); }
  const k = kinds.find((x) => `mix-${x.id}` === id); if (!k && id !== 'mix-mine') return null;
  if (fresh || !moods.has(id)) moods.set(id, { id, name: k ? k.name : 'My mix', auto: true, mood: true, songs: C.mixOf(k ? k.artists : mineFrom()) });
  return moods.get(id);
}
// The artist in the picture is the one that plays first.
const freeIds = (id) => (kinds.some((k) => `mix-${k.id}` === id) ? [id.slice(4)] : ours().map((k) => k.id));
// Songs without ads for these kinds of music. Where there are none, a station without commercials plays.
async function startFree(ids) {
  let l = Free.ready(ids); if (!l) { toast('Getting songs without ads…'); l = await Free.songs(ids); }
  if (l.length) { l = mix(l.slice(0, 30)).concat(l.slice(30)); return play(l[0], l); } const f = freeFor(...ids); play(f[0], f);
}
async function freePage(ids, name) {
  const run = asked; view(el('p', { class: 'note' }, 'Getting songs without ads…')); const l = await Free.songs(ids); if (run !== asked) return; const f = freeFor(...ids);
  if (!l.length) return view(el('section', { class: 'one' }, el('h2', {}, name), el('p', { class: 'note' }, 'There are no free songs of this kind right now. These stations have no commercials.')), shelf('No commercials', f.slice(0, 8)));
  view(el('section', { class: 'found' }, mosaic({ name, songs: l }), el('div', {}, el('h2', {}, name), el('p', {}, `${many(l.length, 'full song')} by independent artists. No ads.`), el('div', { class: 'two' }, el('button', { class: 'btn', onclick: () => play(l[0], l) }, icon(PLAY), 'Play'), el('button', { class: 'btn quiet', onclick: () => { const m = mix(l); play(m[0], m); } }, 'Shuffle')))), grow('Songs', l, 30, (x) => rows(x)), shelf('No commercials', f.slice(0, 8)));
}
// A small artist's own page: everything they put out for free.
const fans = (n) => `${n.toLocaleString('en')} follower${n === 1 ? '' : 's'}`;
async function byPage(id) {
  const run = asked; view(el('p', { class: 'note' }, 'Opening…'));
  try { const a = await Free.person(id); if (run !== asked) return; const l = a.songs, pic = { type: 'artist', name: a.name, art: a.art, looked: true };
    view(el('section', { class: 'star' }, el('div', { class: 'starpic', 'aria-hidden': 'true' }, cover(pic)), el('div', { class: 'startxt' }, el('h2', {}, a.name), el('p', { class: 'note' }, [fans(a.fans), a.from].filter(Boolean).join(', ')), l.length ? el('div', { class: 'two' }, el('button', { class: 'btn', onclick: () => play(l[0], l) }, 'Play'), el('button', { class: 'btn quiet', onclick: () => { const m = mix(l); play(m[0], m); } }, 'Shuffle')) : null)), l.length ? grow('Songs', l, 20, (x) => rows(x)) : el('p', { class: 'note' }, 'They have no songs out right now.'));
  } catch (e) { if (run === asked) view(el('p', { class: 'note' }, say(e)), el('button', { class: 'btn', onclick: route }, 'Try again')); }
}
// Home without YouTube: what people play this month, and people hardly anyone knows yet.
async function drawFree() {
  const ids = ours().map((k) => k.id), had = !!Free.ready(ids), [hot, low] = await Promise.all([Free.songs(ids), Free.under(ids)]); if (document.body.dataset.view !== 'home' || !$('#hot')) return;
  if (!had && hot.length) $('.deckbox')?.replaceWith(deck(cardsFor()));
  const put1 = (box, title, list, tile, link) => { box.hidden = !list.length; if (list.length) box.replaceChildren(el('div', { class: 'head' }, el('h2', {}, title), link), el('div', { class: 'shelf' }, list.map(tile))); };
  const song1 = (l) => (t) => el('button', { class: 'tile', onclick: () => play(t, l) }, cover(t, 'mid'), el('b', {}, t.title), el('small', {}, t.artist));
  const pick = hot.slice(6, 26), fresh = low.filter((t) => !pick.some((x) => x.id === t.id)), acts = low.map((t) => t.who).filter((w) => w.art);
  put1($('#hot'), 'Big this month', pick, song1(hot), el('a', { href: '#mix-mine' }, 'See all')); put1($('#under'), 'Underground', (fresh.length > 7 ? fresh : low).slice(0, 20), song1(fresh.length > 7 ? fresh : low));
  put1($('#meet'), 'New artists', acts.slice(0, 14), (w) => el('a', { class: 'tile person', href: `#by-${w.id}` }, cover({ type: 'artist', name: w.name, art: w.art, looked: true }, 'mid'), el('b', {}, w.name), el('small', {}, fans(w.fans))));
}
const start = (id, lead) => { if (noAds()) return startFree(freeIds(id)); const l = moodList(id, true); if (!l?.songs.length) return toast('The music did not load. Check your internet.'); const i = lead ? l.songs.findIndex((t) => t.artist === lead) : -1; if (i > 0) l.songs.unshift(...l.songs.splice(i, 1)); location.hash = `#${id}`; play(l.songs[0], l.songs); };
// An artist who is not in the starter music still joins the mix, once their songs are known.
const learn = () => Promise.all(people().filter((f) => !C.artistIn(f.name) && !extra.has(f.name.toLowerCase())).slice(0, 12).map(async (f) => { const l = await S.songsBy(f.name).catch(() => []); if (l.length) { extra.set(f.name.toLowerCase(), { name: f.name, art: f.art, tracks: l.slice(0, 10) }); moods.delete('mix-mine'); } }));
const kindTile = (k, onclick, on) => el('button', { type: 'button', class: 'kind', css: `--k:${Math.round((kinds.indexOf(k) * 137.5 + 340) % 360)}`, onclick, 'aria-pressed': on === undefined ? undefined : String(on) }, picture(k.face, k, 'mid'), el('b', {}, k.name), on === undefined ? el('i', { 'aria-hidden': 'true' }, icon(PLAY)) : el('i', { 'aria-hidden': 'true' }, icon('M5 12.500l4.500 4.500L19 7.500')));
for (const k of kinds) k.face = (k.artists.find((a) => a.name === k.cover) || k.artists[0]).art;
async function share() {
  const url = location.origin + location.pathname, d = { title: 'Anywave', text: 'Pick what you like and it plays music. Free, nothing to install.', url };
  try { if (navigator.share) return await navigator.share(d); await navigator.clipboard.writeText(url); toast('Link copied. Paste it in a message.'); } catch (e) { if (e.name !== 'AbortError') pop(el('h2', {}, 'Send this link'), el('p', {}, url)); }
}
// Today's charts are read once per visit, in the background, and join the newer hits the next time they are shown.
const charts = new Set();
async function readCharts() {
  for (const k of ours().filter((x) => x.chart && !charts.has(x.id)).slice(0, 3)) {
    charts.add(k.id); const l = await S.newest(k.chart).catch(() => []), into = moods.get('mix-new'); if (!into) return;
    const ids = new Set(ours().map((x) => x.id)), add = l.filter((t) => ids.has(C.artistIn(t.artist)?.genre || k.id) && !into.songs.some((x) => x.id === t.id)); add.forEach((t, i) => into.songs.splice(8 + i * 3, 0, t));
  }
}
let meet = null;
// New to this person: not picked, saved or played. Stays the same during a visit, unless they ask for others.
function newArtists(again) {
  const of = ours(), key = of.map((k) => k.id).join(), met = new Set([...people().map((f) => f.name), ...Object.values(me.songs).map((t) => t.artist)].map((n) => n.toLowerCase()));
  if (again || meet?.key !== key) meet = { key, list: C.others(of, (n) => met.has(n.toLowerCase())) };
  return meet.list.filter((a) => !met.has(a.name.toLowerCase())).slice(0, 12);
}
function drawNew(again) {
  const l = newArtists(again), box = $('#meet'); if (!box) return; box.hidden = l.length < 2;
  box.replaceChildren(el('div', { class: 'head' }, el('h2', {}, 'New artists'), el('button', { class: 'more', onclick: () => drawNew(true) }, 'Show others')), el('div', { class: 'shelf' }, l.map((a) => el('button', { class: 'tile person', onclick: () => artist(a) }, cover(a, 'mid'), el('b', {}, a.name), el('small', {}, kinds.find((k) => k.id === a.genre)?.name)))));
}
// The switch itself. What someone saved is hidden while it is on, never removed.
const adSwitch = () => (NO_ADS === 'hidden' || NO_ADS === 'always' || PREVIEW ? null : el('button', { class: 'adswitch', role: 'switch', 'aria-checked': String(noAds()), onclick: () => { put({ noAds: !noAds() }); player.stop(); Object.assign(now, { on: false, src: null }); if (now.track) { document.body.classList.remove('playing'); $('#stage').hidden = $('#dock').hidden = true; $('#media').replaceChildren(); now.track = null; } if (!noAds()) ytReady().catch(() => {}); route(); toast(noAds() ? 'No ads is on. Only music and radio without ads will play.' : 'No ads is off. Full songs from YouTube are back, and some play an ad.'); } }, el('span', {}, el('b', {}, 'No ads'), el('small', {}, noAds() ? `On. Radio without commercials, and your own music.${loud() ? ` ${many(loud(), 'station')} with commercials hidden.` : ''}` : 'Off. Turn it on to keep every ad out.')), el('i', { 'aria-hidden': 'true' })));
// The front page opens on one big living photo. Swiping, or tapping a face below it, brings the next one.
const big = (u) => (PREVIEW ? sized(u) : sized(u).replace(/\/500x500-/, '/1000x1000-')), DICE = 'M5 5h14v14H5zM9 9h.01M15 15h.01M12 12h.01M15 9h.01M9 15h.01';
function deck(cards) {
  const row = el('div', { class: 'deck', role: 'group', 'aria-label': 'Swipe to choose, tap to play' }, cards.map((c) => el('button', { class: 'play1', onclick: (e) => { field.touch(e.clientX, e.clientY); c.go(); } }, el('span', { class: 'pics', 'aria-hidden': 'true' }, live() && !field.off ? null : c.art && picture(c.art, { looked: true, kind: 'song' })), el('span', { class: 'cardtxt' }, el('b', {}, c.title), el('small', {}, c.sub)), el('i', { 'aria-hidden': 'true' }, icon(c.icon || PLAY)))));
  const faces = el('div', { class: 'faces', role: 'group', 'aria-label': 'Choose what to play' }, cards.map((c, n) => el('button', { 'aria-label': c.title, onclick: () => { const k = row.children[n]; row.scrollTo({ left: k.offsetLeft - row.offsetLeft - (row.clientWidth - k.offsetWidth) / 2, behavior: 'smooth' }); } }, c.art ? picture(c.art, { looked: true, kind: 'song' }, true) : icon(WAVES), c.icon === DICE ? el('i', { 'aria-hidden': 'true' }, icon(DICE)) : null)));
  let at = -1, tick = 0, wait;
  const look = () => {
    tick = 0; const mid = row.scrollLeft + row.clientWidth / 2; let n = 0, near = 1e9; [...row.children].forEach((k, i) => { const d = Math.abs(k.offsetLeft - row.offsetLeft + k.offsetWidth / 2 - mid); if (d < near) { near = d; n = i; } }); if (n === at) return; const first = at < 0; at = n; [...row.children].forEach((x, i) => x.classList.toggle('mid', i === n));
    [...faces.children].forEach((x, i) => x.setAttribute('aria-pressed', String(i === n))); const f = faces.children[n]; if (!first) faces.scrollTo({ left: f.offsetLeft - faces.offsetLeft - faces.clientWidth / 2 + f.offsetWidth / 2, behavior: 'smooth' });
    clearTimeout(wait); wait = setTimeout(() => cards[n].art && field.photo(big(cards[n].art)), first ? 0 : 90); if (!now.on) { setHue(live() ? WORLDS[world].h : cards[n].hue); field.set({ s: 0.1 + ((n * 0.17) % 0.8), e: 0.25 }); }
  };
  row.onscroll = () => { tick ||= requestAnimationFrame(look); }; requestAnimationFrame(look);
  return el('section', { class: 'deckbox' }, row, faces);
}
// The same for everyone on one day, and new the next morning.
const dayOf = () => new Date().toLocaleDateString('en-CA'), daily = (l, salt, n) => l.map((t) => [hash(`${dayOf()}${salt}${t.id || t.name}`), t]).sort((a, b) => a[0] - b[0]).slice(0, n).map((x) => x[1]);
function todays() { const all = ours().flatMap((k) => k.artists.concat(k.fresh || [])), one = daily(all, 'who', 24).map((a) => daily(a.tracks.slice(0, 5), 'song', 1)[0]).filter((t) => t && shown(t.art)); return [...new Map(one.map((t) => [t.id, t])).values()].slice(0, 12); }
// Another face for each card every time the app is opened. They stay put while it is open.
let cast = null;
function cardsFor() {
  const of = ours(), ids = of.map((k) => k.id), hueOf = (x) => Math.round(hash(x) * 360), free = freeFor(...ids), quiet = noAds(), h = new Date().getHours(), hello = h < 5 ? 'Hello, night owl' : h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening', heads = mineFrom().filter((a) => shown(a.art));
  const key = heads.map((a) => a.name).join(); if (cast?.key !== key) { const was = me.faced || []; cast = { key, used: new Set() }; cast.pick = (l) => { const ok = l.filter((a) => shown(a.art) && !cast.used.has(a.name)), a = mix(ok.filter((x) => !was.includes(x.name)))[0] || mix(ok)[0] || l[0]; if (a) cast.used.add(a.name); return a; }; cast.mine = cast.pick(heads); cast.lucky = cast.pick(of.flatMap((k) => k.artists)); cast.kinds = [...mix(liked()), ...mix(kinds.filter((k) => !liked().includes(k)))].slice(0, 6).map((k) => [k, cast.pick(k.artists.slice(0, 12))]); put({ faced: [...cast.used, ...was].slice(0, 40) }); }
  const sings = quiet ? Free.ready(ids) : null, songCard = (title, n, l, go) => ({ title, sub: `${l[n].title}, ${l[n].artist}`, art: l[n].art, go: go || (() => play(l[n], l)) });
  if (sings?.length > 12) { const by = (k) => (Free.has(k.id) ? Free.ready([k.id]) : null); return [
    { ...songCard('My mix', 0, sings), hue: 185 }, { ...songCard(new Date().toLocaleDateString('en', { weekday: 'long' }), 1 + Math.floor(hash(dayOf()) * 11), sings), hue: 20 },
    { title: 'Surprise me', sub: 'One tap, a song you don’t know', icon: DICE, art: cast.lucky && sings[12].art, hue: 300, go: () => { const m = mix(sings); play(m[0], m); } },
    ...cast.kinds.map(([k, a]) => { const l = by(k), f = freeFor(k.id); return { title: k.name, sub: Free.has(k.id) ? 'Full songs, no ads' : `${f[0].title}. No commercials.`, art: l?.[0]?.art || k.art || a.art, hue: hueOf(k.name), go: () => (Free.has(k.id) ? startFree([k.id]) : play(f[0], f)) }; })]; }
  const radio = (k, l) => { const f = freeFor(...l); return { title: k, sub: `${f[0].title}. No commercials.`, go: () => play(f[0], f) }; }, song = quiet ? null : todays()[0];
  const mine = cast.mine && { ...(quiet ? radio('My radio', ids) : { title: 'My mix', sub: `${hello}${me.name ? `, ${me.name}` : ''}. ${cast.mine.name} is up first.`, go: () => start('mix-mine', cast.mine.name) }), art: cast.mine.art, hue: 185 };
  const day = song && { title: new Date().toLocaleDateString('en', { weekday: 'long' }), sub: `Today’s song: ${song.title}, ${song.artist}`, art: C.artistIn(song.artist)?.art || song.art, hue: 20, go: () => play(song, todays()) };
  const lucky = { title: 'Surprise me', sub: quiet ? 'A station you have not picked' : 'One tap, a song you may not know', icon: DICE, art: cast.lucky?.art, hue: 300, go: () => { if (quiet) { const l = mix(FREE); return play(l[0], l); } const l = mix(mix(kinds).slice(0, 5).flatMap((k) => mix(k.artists.concat(k.fresh || [])).slice(0, 6).flatMap((a) => mix(a.tracks).slice(0, 1)))); if (l.length) play(l[0], l); } };
  const more = cast.kinds.map(([k, a]) => ({ ...(quiet ? radio(k.name, [k.id]) : { title: k.name, sub: `${a.name} is up first`, go: () => start(`mix-${k.id}`, a.name) }), art: a.art, hue: hueOf(k.name) }));
  return [mine, day, lucky, ...more].filter(Boolean);
}
// Slide to a year and hear what was big then.
let year = 0;
function timeMachine() {
  const of = ours(), last = 2025, first = 1959; year ||= 1964 + Math.floor(Math.random() * 60);
  const big = el('output', { class: 'year' }, String(year)), pics = el('div', { class: 'yearpics', 'aria-hidden': 'true' }), line = el('p', { class: 'note' }), slide = el('input', { type: 'range', min: first, max: last, value: year, 'aria-label': 'Year' }); let list = [], wait;
  const find = async () => { const y = year, d = await Y.load().catch(() => null); if (y !== year) return; if (!d) { line.textContent = 'The hits did not load. Check your internet.'; return; } list = Y.top(d, year); pics.replaceChildren(...list.slice(0, 4).map((t) => cover(t, 'mid'))); line.textContent = `No. 1: ${list[0].title}, ${list[0].artist}`; };
  const show = () => { year = +slide.value; big.textContent = year; slide.style.setProperty('--v', `${((year - first) / (last - first)) * 100}%`); };
  slide.oninput = () => { show(); clearTimeout(wait); wait = setTimeout(find, 140); }; show(); find();
  return el('section', { class: 'time' }, el('h2', {}, 'Time machine'), el('div', { class: 'timebox' }, el('div', {}, big, line, slide, el('div', { class: 'two' }, el('button', { class: 'btn', onclick: () => { location.hash = `year=${year}`; } }, 'See the top 50'), el('button', { class: 'btn', onclick: () => { const t = list.find((x) => !x.none); if (t) play(t, list); } }, 'Play'))), pics));
}
// One year's 50 biggest songs, in order, to play or save.
async function yearPage(y) {
  const run = asked; year = y; view(el('p', { class: 'note' }, 'Getting the hits…'));
  try {
    const d = await Y.load(); if (run !== asked) return; const l = Y.top(d, y), ok = l.filter((t) => !t.none), name = `Top 50 of ${y}`; if (!l.length) return view(el('p', { class: 'note' }, 'There is no list for that year.'), el('a', { class: 'btn', href: '#home' }, 'Back to Home'));
    const go = (k, n) => (d[k] ? el('a', { class: 'btn quiet', href: `#year=${k}` }, n) : null), list = el('div', { class: 'ranked' }, rows(l));
    view(el('section', { class: 'found yeartop' }, mosaic({ name, songs: l }), el('div', {}, el('h2', {}, name), el('p', {}, noAds() ? 'Most of these hits have no free copy without ads, so they don’t play here. You can still keep the list.' : ok.length === l.length ? 'All of them play in full.' : `${ok.length} of ${l.length} play in full. The dimmed ones have no free full version that I could find, so they are skipped.`),
      el('div', { class: 'two' }, noAds() ? null : el('button', { class: 'btn', onclick: () => play(ok[0], l) }, 'Play'), noAds() ? null : el('button', { class: 'btn quiet', onclick: () => { const m = mix(ok); play(m[0], m); } }, 'Shuffle'), el('button', { class: 'btn quiet', onclick: (e) => { for (const t of l) DB.addSong(me, t); newList(name, l.map((t) => t.id)); sort(); e.currentTarget.disabled = true; e.currentTarget.textContent = 'Saved'; toast('Saved. It’s in My music.'); } }, 'Save playlist')))),
      list, el('div', { class: 'two' }, go(y - 1, `${y - 1}`), go(y + 1, `${y + 1}`)), el('p', { class: 'note' }, 'Ranked by Billboard’s year-end chart for the United States, as listed on ', el('a', { href: `https://en.wikipedia.org/wiki/Billboard_Year-End_Hot_100_singles_of_${y}`, target: '_blank', rel: 'noopener' }, 'Wikipedia'), ' (CC BY-SA).'));
  } catch (e) { if (run === asked) view(el('p', { class: 'note' }, say(e)), el('button', { class: 'btn', onclick: route }, 'Try again')); }
}
// Everything that goes on when the phone is locked or another app is open.
function locked() {
  const own = Object.values(me.songs).filter((s) => s.sources?.some((x) => x.file)), q = (n, h) => el('a', { class: 'btn quiet', target: '_blank', rel: 'noopener', href: h }, n);
  view(el('section', { class: 'askmood' }, el('h1', {}, 'Lock your phone. It keeps playing.'), el('p', { class: 'note' }, 'Start anything on this page, then lock your phone or open a game.')),
    el('section', {}, el('h2', {}, 'Songs by mood'), el('p', { class: 'note' }, 'Full songs by independent artists. No ads.'), el('div', { class: 'chips moods' }, ['hype', 'chill', 'happy', 'sad', 'love', 'party', 'gym', 'nightdrive', 'study', 'sleep', 'confident', 'heartbreak'].map((i) => F.moodOf.get(i)).filter(Boolean).map((m) => el('a', { class: 'chip', css: `--k:${m.h}`, href: `#locked=${encodeURIComponent(m.name)}` }, m.name)))),
    onAir().length ? shelf('My radio stations', onAir(), '#radio') : null, shelf('Radio without commercials', freeFor(...ours().map((k) => k.id))),
    el('section', {}, el('h2', {}, 'Your own songs'), own.length ? playButtons(own) : null, own.length ? rows(own.slice(0, 50)) : el('p', { class: 'note' }, 'Music files you own, and songs you download here, keep playing too.'), own.length ? null : el('a', { class: 'btn quiet', href: '#connect' }, 'Add songs you own')),
    noAds() ? null : el('section', { class: 'world' }, el('h2', {}, 'Want the big hits with your phone locked?'), el('p', {}, 'Those play here from YouTube, and YouTube stops them when you leave. These apps keep playing when your phone is locked. Their free versions have ads.'), el('div', { class: 'srcs' }, q('Spotify', 'https://open.spotify.com/'), q('Pandora', 'https://www.pandora.com/'), q('SoundCloud', 'https://soundcloud.com/'))));
}
// Today's songs, newer hits and older hits share one row.
let era = 'today';
function hitsRow() {
  const box = el('section'), draw = () => { const l = era === 'today' ? { songs: todays() } : moodList(era); box.replaceChildren(el('div', { class: 'head' }, el('h2', {}, 'Hits for you'), era === 'today' ? el('small', {}, 'New every day') : el('a', { href: `#${era}` }, 'See all')), el('div', { class: 'flip', role: 'group', 'aria-label': 'Which hits' }, [['today', 'Today'], ['mix-new', 'Newer'], ['mix-old', 'Older']].map(([id, n]) => el('button', { 'aria-pressed': String(era === id), onclick: () => { era = id; draw(); } }, n))), el('div', { class: 'shelf' }, l.songs.slice(0, 12).map((t) => el('button', { class: 'tile', onclick: () => play(t, l.songs) }, cover(t, 'mid'), el('b', {}, t.title), el('small', {}, t.year ? `${t.artist}, ${t.year}` : t.artist))))); }; draw(); return box;
}
async function home() {
  const air = onAir().length ? shelf('My radio stations', onAir(), '#radio') : null, full = kinds.length && !noAds();
  view(kinds.length ? deck(cardsFor()) : el('p', { class: 'note' }, 'The music list did not load. Check your internet and open Anywave again.'),
    air, mixes().length ? shelf('My song mixes', mixes()) : null,
    noAds() ? el('section', { id: 'hot', hidden: true }) : null, noAds() ? el('section', { id: 'under', hidden: true }) : null,
    el('section', { id: 'lists' }), full ? timeMachine() : null, full ? hitsRow() : null,
    el('section', { id: 'meet' }),
    kinds.length ? el('section', {}, el('h2', {}, 'Every kind of music'), el('div', { class: 'shelf kindrow' }, [...liked(), ...kinds.filter((k) => !liked().includes(k))].map((k) => kindTile(k, () => { if (noAds() && !Free.has(k.id)) { const f = freeFor(k.id); play(f[0], f); } else if (noAds()) location.hash = `#mix-${k.id}`; else start(`mix-${k.id}`); })))) : null,
    adSwitch(),
    PREVIEW ? null : el('a', { class: 'adswitch', href: '#locked' }, el('span', {}, el('b', {}, 'Lock your phone, keep listening'), el('small', {}, 'Songs and radio that don’t stop when you leave')), icon(LOCK)),
    PREVIEW ? null : el('section', { class: 'world' }, el('h2', {}, 'Know someone who loves music?'), el('p', {}, 'They get their own empty Anywave, free, on any phone or computer.'), el('div', { class: 'two' }, el('button', { class: 'btn', onclick: share }, 'Share to the world'), canInstall() ? el('button', { class: 'btn quiet', onclick: getApp }, 'Get the app') : null)));
  drawLists(); if (noAds()) { $('#meet').hidden = true; if (!PREVIEW) drawFree(); } else drawNew(); if (!PREVIEW) setTimeout(readCharts, 5000);
}

/* ---------- mood ---------- */
// Type a word, a feeling or a whole sentence. lib/feel.js works out what is meant, and the songs are the ones people gathered for it.
const SAY = ['hype', 'driving alone at 2am', 'I just got the job!!', 'villain walking away from an explosion', 'crying in the shower', 'cleaning the house on a Sunday', 'when she texts you back', 'gym rage', 'watching the sunset with my best friends', 'I miss my grandma', 'getting ready with the girls', 'lock in'];
const FIRST = ['hype', 'sad', 'villain', 'love', 'edits', 'chill', 'happy', 'gym', 'nightdrive', 'heartbreak', 'aura', 'party'];
const goMood = (text, at = location.hash.startsWith('#locked=') ? 'locked' : 'mood') => { const v = text.trim().slice(0, 300); if (!v) return false; const h = `#${at}=${encodeURIComponent(v)}`; if (location.hash === h) route(); else location.hash = h; return true; };
function moodBox(value = '') {
  const input = el('input', { type: 'text', value, maxlength: 300, placeholder: SAY[0], 'aria-label': 'A word, a feeling or a whole sentence', autocomplete: 'off', enterkeyhint: 'go' }); let n = 0;
  const turn = setInterval(() => { if (!input.isConnected) return clearInterval(turn); if (!input.value && document.activeElement !== input) input.placeholder = SAY[n = (n + 1) % SAY.length]; }, 2600);
  return el('form', { class: 'field pill moodbox', onsubmit: (e) => { e.preventDefault(); if (goMood(input.value)) input.blur(); else input.focus(); } }, input, el('button', { class: 'btn', 'aria-label': 'Find songs' }, icon('M5 12h14M13 6l6 6-6 6')));
}
const moodTile = (d, m) => { const l = (d.moods.get(m.id) || []).slice(0, 14).map((i) => d.songs[i]).filter((t) => t.art), t = daily(l.map((x) => ({ ...x, id: x.title })), m.id, 1)[0]; return el('a', { class: 'kind', css: `--k:${m.h}`, href: `#mood=${encodeURIComponent(m.name)}` }, t ? picture(t.art, { looked: true, kind: 'song' }, 'mid') : null, el('b', {}, m.name)); };
async function mood() {
  const run = asked, box = el('div', { class: 'kinds' }), rest = el('div'); view(el('section', { class: 'askmood' }, el('h1', {}, 'What’s the mood?'), moodBox(), el('p', { class: 'note' }, 'Type a word, a feeling or a whole sentence.')), el('section', {}, el('h2', {}, 'Or tap one'), box, rest));
  try { const d = await F.load(); if (run !== asked) return; const list = [...FIRST.map((i) => F.moodOf.get(i)), ...F.MOODS.filter((m) => !FIRST.includes(m.id))].filter((m) => m && d.moods.get(m.id)?.length), draw = (k) => { box.replaceChildren(...list.slice(0, k).map((m) => moodTile(d, m))); rest.replaceChildren(k < list.length ? el('button', { class: 'btn quiet all', onclick: () => draw(list.length) }, `Show all ${list.length} moods`) : ''); }; draw(12); }
  catch (e) { if (run === asked) box.replaceWith(el('p', { class: 'note' }, say(e))); }
}
const asTrack = (t) => { if (t.id) return t; const id = S.trackId(t.artist, t.title); return C.known(id) ? { ...C.known(id), art: t.art || C.known(id).art } : { id, kind: 'song', title: t.title, artist: t.artist, art: t.art, duration: t.duration, sources: t.yt ? [{ type: 'youtube', id: t.yt, label: 'YouTube', full: true }] : [] }; };
async function moodFor(text, calm = noAds()) {
  const run = asked, live1 = () => run === asked, heard = F.read(text), known = [...heard.moods, ...heard.styles].sort((a, b) => b[1] - a[1]), lead = F.moodOf.get(known[0]?.[0]), quick = heard.words <= 2 && known.length && !(heard.moods.length && heard.styles.length);
  const long = text.length > 30, title = el('h1', { class: heard.care ? 'mid' : long ? 'long' : text.length > 14 ? 'mid' : undefined }, heard.care ? 'Songs to hold on to' : text), say1 = el('p', { class: 'heard', role: 'status' }), acts = el('div', { class: 'two' }), box = el('div', { class: 'moodlist' }), tilt = el('div', { class: 'chips' }), care = el('div');
  const color = () => { if (lead && !now.on) { root.style.setProperty('--mh', lead.h); setHue(lead.h); } }; color();
  const names = () => el('span', { class: 'hearing' }, known.map(([id]) => el('a', { class: 'chip', href: `#mood=${encodeURIComponent(F.moodOf.get(id).name)}` }, F.moodOf.get(id).name)));
  if (heard.care) care.replaceChildren(el('div', { class: 'care' }, el('p', { class: 'big' }, 'If you’re thinking about hurting yourself, you don’t have to go through it alone.'), el('p', {}, 'In the US, call or text 988 any time, day or night. It’s free. Anywhere else, this page lists a number near you.'), el('div', { class: 'two' }, el('a', { class: 'btn', href: 'tel:988' }, 'Call 988'), el('a', { class: 'btn quiet', href: 'https://findahelpline.com', target: '_blank', rel: 'noopener' }, 'Find a number'))));
  view(moodBox(heard.care ? '' : text), care, el('section', { class: 'moodtop' }, title, say1, acts), box, tilt);
  const wait = (m) => { if (live1() && !list.length) say1.replaceChildren(known.length ? names() : '', el('span', { class: 'dots3' }, m)); };
  let list = [], lean = [], found = [], people = 0, guess = false; const shownKeys = new Set(), key = (t) => F.same(t.artist, t.title);
  const other = () => el('span', { class: 'hearing' }, ['hype', 'happy', 'sad', 'love', 'chill'].map((id) => el('a', { class: 'chip', href: `#mood=${encodeURIComponent(F.moodOf.get(id).name)}` }, F.moodOf.get(id).name)));
  const draw = () => {
    if (!live1()) return; if (!list.length) { say1.replaceChildren(el('span', {}, 'I don’t know that one yet. Say it another way, add how it feels, or tap one of these.'), other()); acts.replaceChildren(); return; }
    if (guess) say1.replaceChildren(el('span', {}, people > 2 ? 'I don’t know that one as a mood yet. These come from playlists people gave that name. Or tap a mood.' : 'I don’t know that one as a mood yet, so these are songs with those words in the name. Or tap a mood.'), other()); else say1.replaceChildren(known.length ? names() : '', el('span', {}, calm ? `${many(list.length, 'song')} without ads, from independent artists. They keep playing with your phone locked.` : `${many(list.length, 'song')}${people > 2 ? `, with help from ${people} playlists people made for this` : ''}.`));
    acts.replaceChildren(el('button', { class: 'btn', onclick: () => { const l = list.filter((t) => !t.none); play(l[0] || list[0], list); } }, icon(PLAY), 'Play'), el('button', { class: 'btn quiet', onclick: () => { const l = mix(list.filter((t) => !t.none)); if (l.length) play(l[0], l); } }, 'Shuffle'), el('button', { class: 'btn quiet', onclick: (e) => { for (const t of list) DB.addSong(me, t); newList(heard.care ? 'Songs to hold on to' : text[0].toUpperCase() + text.slice(1, 60), list.map((t) => t.id)); sort(); e.currentTarget.disabled = true; e.currentTarget.textContent = 'Saved'; toast('Saved. It’s in My music.'); } }, 'Save playlist'));
    box.replaceChildren(grow('', list, 30, (l) => rows(l))); box.querySelector('h2')?.remove();
    const lead1 = list.find((t) => t.art); if (lead1 && live()) field.photo(big(lead1.art));
  };
  const build = async (skip = new Set()) => { const l = (await F.songsFor(heard, { found, lean, skip, avoid: heard.care ? ['sad', 'heartbreak', 'lonely', 'grief', 'emo', 'villain', 'missing'] : [], max: 100 })).map(asTrack); if (!live1()) return; list = l; l.forEach((t) => shownKeys.add(key(t))); draw(); warm(l.filter((t) => !t.sources.length).slice(0, 6), live1); };
  const turn = (id) => async () => { lean = id ? [id] : []; await build(id ? undefined : shownKeys); if (live1()) scrollTo({ top: 0, behavior: 'smooth' }); };
  try {
    if (calm) { wait(noAds() ? 'Finding songs without ads…' : 'Finding songs that keep playing…'); list = !known.length ? [] : await S.quietMood(F.quietFor(heard), heard.care ? '' : heard.left.slice(0, 2).join(' ')); return draw(); }
    wait(quick ? 'Getting the songs…' : 'Reading what you wrote…'); await F.load(); if (!live1()) return;
    if (quick) await build(); else setTimeout(() => wait('Looking through playlists people made for this…'), 900);
    const asks = F.questions(text, heard), more = PREVIEW ? null : await within(S.gathered(asks, F.same, F.gist, live1), 11000, null).catch(() => null); if (!live1()) return;
    found = more?.songs || []; people = more?.people || 0; guess = !known.length; if (guess && found.length < 30 && !PREVIEW) { people = 0; found = await S.named(text).catch(() => []); } if (!live1()) return;
    // A quick answer stays as it is. What people's playlists add goes below it.
    if (quick) { const have = new Set(list.map(key)), add = found.filter((t) => !have.has(key(t))).slice(0, 50).map(asTrack); if (add.length) { list = [...list, ...add]; add.forEach((t) => shownKeys.add(key(t))); draw(); } } else await build();
    if (live1() && list.length) tilt.replaceChildren(...[['hype', 'More hype'], ['chill', 'Calmer'], ['sad', 'Sadder'], ['happy', 'Happier'], ['edits', 'More like an edit']].filter(([id]) => !known.some(([k]) => k === id) && !(heard.care && !['chill', 'happy'].includes(id))).map(([id, n]) => el('button', { class: 'chip', onclick: turn(id) }, n)), el('button', { class: 'chip', onclick: turn(null) }, 'Different songs'), heard.care || !known.length ? '' : el('a', { class: 'chip', href: `#locked=${encodeURIComponent(text)}` }, icon(LOCK), 'Keeps playing when locked'));
  } catch (e) { if (live1()) say1.textContent = say(e); }
}

/* ---------- radio ---------- */
// One row per station, with a plain Add button. Tapping the row plays it first, so people can check it is the right one.
const stationRows = (list) => el('ul', { class: 'rows stations' }, list.map((t) => {
  const add = el('button', { class: 'add', onclick: () => { toggleSave(t); paint(); toast(isSaved(t) ? `${t.title} is in your stations.` : `${t.title} removed.`); drawMine(); } }), paint = () => { const on = isSaved(t); add.textContent = on ? 'Added' : 'Add'; add.setAttribute('aria-pressed', String(on)); add.setAttribute('aria-label', `${on ? 'Remove' : 'Add'} ${t.title}`); }; paint();
  return el('li', { 'data-id': t.id, 'aria-current': now.track?.id === t.id && 'true' }, el('button', { class: 'row', onclick: () => play(t, list) }, cover(t, true), el('span', {}, el('b', {}, t.title), el('small', {}, t.kind === 'page' ? 'Opens its own player' : t.artist))), add);
}));
let editing = false;
function drawMine() {
  const box = $('#mine'); if (!box) return; const l = onAir(); box.hidden = !l.length || !!$('.foundst')?.childNodes.length; if (!l.length) { editing = false; return; }
  box.replaceChildren(el('div', { class: 'head' }, el('h2', {}, 'My stations'), el('button', { class: 'more', onclick: () => { editing = !editing; drawMine(); } }, editing ? 'Done' : 'Remove some')),
    el('div', { class: 'dials' }, l.map((t) => el('button', { class: 'dial1', 'aria-label': editing ? `Remove ${t.title}` : `Play ${t.title}`, onclick: () => { if (editing) { toggleSave(t); drawMine(); } else play(t, l); } }, cover(t, 'mid'), el('b', {}, t.title), el('small', {}, t.off ? 'Off the air when last checked' : t.artist), editing ? el('i', {}, icon(X)) : null))));
}
const KINDS = ['hip hop', 'country', 'oldies', 'classic rock', 'pop', 'gospel', 'latin', 'jazz', 'news', 'talk', 'sports', 'classical', 'christian'];
function radio() {
  editing = false; const country = (navigator.language.split('-')[1] || '').slice(0, 2), box = el('div', { class: 'foundst' }), finder = stationFinder(box, country), ids = ours().map((k) => k.id), home = el('div');
  const back = () => { finder.clear(); home.hidden = false; drawMine(); }; finder.onshow = (on) => { home.hidden = on; $('#mine').hidden = on || !onAir().length; };
  home.append(shelf('No commercials', freeFor(...ids)), ...(noAds() ? [] : Object.values(PACKS).map((p) => shelf(p.name, p.stations))));
  view(el('section', { class: 'addst' }, el('h2', {}, 'Add a station'), finder.form, el('div', { class: 'chips line1' }, navigator.geolocation && !PREVIEW ? el('button', { class: 'chip near', onclick: finder.near }, icon('M12 21s-7-6-7-11.500a7 7 0 0 1 14 0C19 15 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z'), 'Near me') : null, KINDS.map((k) => el('button', { class: 'chip', onclick: () => finder.kind(k) }, k[0].toUpperCase() + k.slice(1)))), finder.note), box, el('section', { id: 'mine' }), home);
  drawMine(); finder.back = back;
}
const NO_RADIO = 'The station list did not answer. Try again in a moment.';
function stationFinder(box, country = '', max = 30) {
  const input = el('input', { type: 'search', placeholder: 'Name or number', 'aria-label': 'Station name, number or a link', autocomplete: 'off', enterkeyhint: 'search' }), note = el('p', { class: 'note', role: 'status' }), me1 = { form: null, note, onshow() {}, back() {} };
  let turn = 0, wait;
  const show = (title, list, none) => { note.textContent = ''; me1.onshow(true); box.replaceChildren(el('section', {}, el('div', { class: 'head' }, el('h2', {}, title), el('button', { class: 'more', onclick: () => { input.value = ''; me1.back(); } }, 'Close')), list.length ? stationRows(list.slice(0, max)) : el('p', { class: 'note' }, none || 'No station by that name. Try the number, the city, or a shorter name.'))); };
  const run = async (title, q, none) => { const n = ++turn; note.textContent = 'Looking…'; try { const l = (await S.stations({ near: country, ...q })).filter(quietAir); if (n === turn) show(title, l, noAds() ? 'No station without commercials by that name. No ads is on, so the others are left out.' : none); } catch { if (n === turn) note.textContent = NO_RADIO; } };
  const go = async (e) => {
    e?.preventDefault(); clearTimeout(wait); const v = input.value.trim(); if (!v) return me1.back();
    if (!LINK.test(v)) return run(`“${v}”`, { q: v });
    const n = ++turn, url = /^https?:/i.test(v) ? v : `https://${v}`, host = new URL(url).hostname.replace(/^www\./, '');
    note.textContent = 'Opening the link…';
    if (!PREVIEW) { const r = await S.resolve(url).catch(() => null); if (n !== turn) return; if (r?.station) return show('Your station', [r.track]); }
    // Station pages can't be read from a browser, but their name is often in the address.
    const name = host.split('.').slice(0, -1).pop().replace(/[-_]/g, ' ').replace(/radio$|fm$/i, (x) => ` ${x}`).trim(), t = { id: `page|${url}`, kind: 'page', title: host, artist: 'Opens its own player', url: url.replace(/^http:/, 'https:'), sources: [] };
    const l = await S.stations({ q: name, near: country }).catch(() => []); if (n !== turn) return;
    show(l.length ? 'Is it one of these?' : 'Keep it as a button', [...l.slice(0, 8), t]);
  };
  // Results come up while typing.
  input.oninput = () => { clearTimeout(wait); const v = input.value.trim(); if (!v) { turn++; note.textContent = ''; return me1.back(); } if (v.length > 1 && !LINK.test(v)) wait = setTimeout(go, 350); };
  const near = () => { note.textContent = 'Your phone or computer may ask to share where you are. It is only used to find stations close by.'; navigator.geolocation.getCurrentPosition((p) => run('Near you', { lat: p.coords.latitude, lon: p.coords.longitude }, 'No stations came up near you. Try the name or number.'), () => { note.textContent = 'I could not see where you are. Type a name, a number or your city instead.'; }, { timeout: 12000, maximumAge: 36e5 }); };
  return Object.assign(me1, { form: el('form', { onsubmit: go }, el('div', { class: 'field pill' }, input, el('button', { class: 'btn' }, 'Find'))), show, near, clear: () => { turn++; note.textContent = ''; box.replaceChildren(); }, kind: (k) => run(k[0].toUpperCase() + k.slice(1), { tag: k, country }) });
}

/* ---------- library ---------- */
let tab = 'Playlists';
function library() {
  const sets = { Playlists: allLists(), Songs: Object.values(me.songs).filter((s) => s.from.length || s.liked || s.plays), Artists: people(), 'Your sound': null };
  const box = el('div');
  view(el('div', { class: 'tabs' }, Object.entries(sets).map(([k, v]) => el('button', { 'aria-pressed': String(k === tab), onclick: () => { tab = k; library(); } }, `${k} ${v?.length || ''}`))), box);
  if (tab === 'Playlists') {
    const name = el('input', { placeholder: 'Name a new playlist', 'aria-label': 'Name a new playlist', maxlength: 80 }), group = (t, l) => (l.length ? el('section', {}, el('h2', {}, t), el('div', { class: 'plists' }, l.map(listTile))) : null);
    box.append(el('form', { css: 'margin-bottom:36px;max-width:520px', onsubmit: (e) => { e.preventDefault(); if (name.value.trim()) location.hash = `#${newList(name.value).id}`; else name.focus(); } }, el('div', { class: 'field' }, name, el('button', { class: 'btn' }, 'Make it'))),
      ...[group('Made by you', sets.Playlists.filter((l) => !l.auto && !l.from)), group('By genre', sets.Playlists.filter((l) => l.auto)), ...[...new Set(me.lists.map((l) => l.from).filter(Boolean))].map((f) => group(f === 'files' ? 'On this device' : `From ${P.get(f)?.name || f}`, sets.Playlists.filter((l) => l.from === f)))].filter(Boolean));
    if (!sets.Playlists.length) box.append(el('p', { class: 'note' }, 'Your playlists show up here once you bring in music or make one.'), el('a', { class: 'btn', href: '#connect' }, 'Add my music'));
  } else if (tab === 'Artists') box.append(goBtn(people().length ? 'Change my artists' : 'Pick artists I like', () => intro('people', true)), el('div', { class: 'picks' , css: 'margin-top:28px' }, people().map((a) => el('button', { class: 'tile person', onclick: () => artist(a) }, cover(C.artistIn(a.name) || a), el('b', {}, a.name)))));
  else if (tab === 'Songs') songList(box, sets.Songs.sort((a, b) => a.title.localeCompare(b.title)), 'Songs you bring in, play or heart show up here.'); else box.append(sound());
}
function songList(box, songs, empty) {
  const filter = el('input', { type: 'search', placeholder: 'Filter these songs', 'aria-label': 'Filter these songs' }), out = el('div');
  const draw = () => { const f = filter.value.toLowerCase(), l = songs.filter((t) => `${t.title} ${t.artist}`.toLowerCase().includes(f)); out.replaceChildren(l.length ? rows(l.slice(0, 1000)) : el('p', { class: 'note' }, songs.length ? 'No song here matches that.' : empty)); };
  filter.oninput = draw; if (songs.length > 8) box.append(el('div', { class: 'field', css: 'margin:0 0 16px' }, filter)); box.append(out); draw();
}
function favorites() {
  const l = DB.favorites(me), box = el('div'); view(el('section', { class: 'found' }, l.length ? mosaic({ name: 'Favorites', songs: l }) : null, el('div', {}, el('h2', {}, 'Favorites'), el('p', {}, many(l.length, 'song')), l.length ? playButtons(l) : null)), box);
  songList(box, l, 'Press the heart on any song and it lands here.');
}
function sound() {
  const songs = DB.ranked(me); if (!songs.length) return el('p', { class: 'note' }, 'Play some music, or bring yours in from another app, and your top songs, artists and genres show up here.');
  const tally = (key) => { const m = new Map(); for (const s of songs) { const k = key(s); if (k) m.set(k, (m.get(k) || 0) + DB.weight(s)); } return [...m].sort((a, b) => b[1] - a[1]).slice(0, 10); };
  const list = (title, pairs, press) => (pairs.length ? el('section', {}, el('h2', {}, title), el('ol', {}, pairs.map(([k, n, x]) => el('li', { css: `--w:${Math.max(4, (n / pairs[0][1]) * 100)}%` }, el('span', {}, press ? el('button', { css: 'padding:0;text-align:left;min-height:32px', onclick: () => press(x || k) }, k) : k))))) : null);
  const top = songs.slice(0, 10);
  return el('div', { class: 'sound' }, list('Most played songs', top.map((s) => [`${s.title}, ${s.artist}`, DB.weight(s), s]), (t) => play(t, top)), list('Top artists', tally((s) => s.artist), (n) => artist({ type: 'artist', name: n })), list('Top genres', tally((s) => s.genre)));
}

/* ---------- bringing music in ---------- */
const landed = (id) => { DB.save(); sort(); return many(me.connected[id].count, 'song'); };
async function bringSoundCloud(text, tell) {
  const links = S.soundcloudLinks(text), done = []; let last = null;
  for (const l of links) try { done.push(await bringSoundCloudLink(l, tell)); } catch (e) { last = e; }
  if (!done.length) throw last;
  return done.length > 1 ? `${done.slice(0, -1).join(', ')} and ${done.at(-1)}` : done[0];
}
async function bringSoundCloudLink(text, tell) {
  const got = []; tell('Opening SoundCloud…'); const link = await S.soundcloudLink(text), name = link.title, one = link.kind === 'playlist';
  if (link.kind === 'track') throw new Error('That link is for one song. Paste the link to your profile or a playlist instead.');
  tell(one ? `Found the playlist ${name}…` : `Found ${name}. Looking through the music…`);
  const read = (url, liked) => readSoundCloud(url, { all: true, progress: (n) => tell(`Found ${got.length + n} songs so far. Keep this page open…`) }).then((l) => got.push(...l.map((s) => ({ ...s, liked })))).catch((e) => { lost = e; });
  let lost = null;
  if (one) await read(link.url, false); else { await read(`${link.url}/favorites`, true); await read(link.url, false); }
  tell(`Found ${got.length} songs. Putting them in playlists…`);
  // Some songs come as bare numbers. Their names are looked up, and every song keeps its place.
  const isBare = (s) => !s.title || !s.permalink_url, bare = [...new Set(got.filter(isBare).map((s) => s.id))], named = new Map();
  if (bare.length) for (const t of await S.describeSoundCloud(bare, (n) => tell(`Found ${got.length} songs. Getting their names: ${n} of ${bare.length}…`))) named.set(t.sources[0].url.split('/').pop(), t);
  const songs = got.flatMap((s) => { const t = isBare(s) ? named.get(String(s.id)) : { ...S.fromSoundCloud(s), genre: s.genre }; return t ? [{ ...t, liked: s.liked }] : []; });
  if (!songs.length) throw new Error(lost?.message === 'blocked' ? 'This browser blocked SoundCloud. Turn off your ad blocker for this page and try again.' : one ? `The playlist ${name} is private or empty.` : `I found ${name} on SoundCloud, but there are no public likes or songs on it. Check that this is your profile.`);
  if (one) { DB.bringList(me, 'soundcloud', { name, src: link.src, art: link.pic, songs }); DB.save(); sort(); return `the playlist ${name} (${many(songs.length, 'song')})`; }
  DB.bringIn(me, 'soundcloud', { songs, about: { profile: link.page, name, pic: link.pic } }); drawMe(); return landed('soundcloud');
}
async function bringDeezer(text, tell) {
  const id = S.deezerId(text); if (!id) throw new Error(/link\.deezer\.com/i.test(text) ? 'That is Deezer’s short link, which hides the address. Open it in your browser, then copy the address at the top of the page.' : 'That is not a Deezer profile link. It looks like deezer.com/profile/12345.');
  tell('Opening your Deezer…'); const r = await S.deezerUser(id, tell); if (!r.songs.length && !r.lists.length) throw new Error('Nothing public came back. In Deezer’s settings, make your profile and playlists public.');
  DB.bringIn(me, 'deezer', { songs: r.songs, lists: r.lists, about: { profile: text.trim() } }); return landed('deezer');
}
async function bringYouTube(tell) {
  tell('Waiting for Google…'); await google.signIn(); tell('Reading your liked songs…');
  const a = auth(), songs = (await S.youtubeList('LL', a, true)).map((t) => ({ ...t, liked: true })), lists = [];
  for (const p of (await S.youtubeLists(a)).slice(0, 30)) { tell(`Reading ${p.name}…`); const l = await S.youtubeList(p.id, a, true).catch(() => []); if (l.length) lists.push({ name: p.name, songs: l }); }
  if (!songs.length && !lists.length) throw new Error('Google connected, but there are no liked songs or music playlists on that account.');
  DB.bringIn(me, 'youtube', { songs, lists, about: { signedIn: true } }); return landed('youtube');
}
// One app at a time. Each screen asks for one thing.
const WAIT = 'That did not work this time. Check your internet and try again.';
let pasted = '';
const only = (p) => PREVIEW && p.how === 'link';
const added = (p, line, next) => [el('p', { class: 'big ok' }, line), el('div', { class: 'strip', 'aria-hidden': 'true' }, Object.values(me.songs).filter((s) => s.from.includes(p.id) && shown(s.art)).slice(0, 10).map((s) => cover(s, true))), el('div', { class: 'go' }, next)];
const goBtn = (label, fn, quiet) => el('button', { type: 'button', class: quiet ? 'btn quiet' : 'btn', onclick: fn }, label);
const outBtn = ([label, href], fn) => el('a', { class: 'btn', href, target: '_blank', rel: 'noopener', onclick: fn }, label);
// Shows one step, then the next.
function steps(list, done, last = 'Done', at = 0) {
  const box = el('div', { class: 'step' });
  const draw = () => { const s = list[at], end = at === list.length - 1; box.replaceChildren(el('small', {}, `Step ${at + 1} of ${list.length}`), el('p', { class: 'big' }, s.text), s.body || '', el('div', { class: 'go' }, s.go ? outBtn(s.go) : null, s.body ? null : goBtn(end ? last : 'Next', () => { if (end) done(); else { at++; draw(); } }, !!s.go), at ? goBtn('Back', () => { at--; draw(); }, true) : null)); };
  draw(); return box;
}
// p: which app. next: the buttons to show once it worked. pick: opens the artist picker.
function guide(p, next, pick) {
  const box = el('div', { class: 'guide1' }), show = (...k) => box.replaceChildren(...k.flat().filter(Boolean)), finish = (line) => show(added(p, line, next()), p.id === 'soundcloud' ? moreLists() : null);
  // A profile link does not list its playlists, so each one comes in by its own link.
  function moreLists() {
    const input = el('input', { placeholder: 'Paste a playlist link', 'aria-label': 'SoundCloud playlist link', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }), btn = el('button', { class: 'btn' }, 'Add it'), note = el('p', { class: 'note', role: 'status' }), have = el('div', { class: 'plists' });
    const draw = () => have.replaceChildren(...DB.ownLists(me).filter((l) => l.from === p.id).map(listTile)); draw();
    const go = async (e) => {
      e.preventDefault(); if (!input.value.trim() || btn.disabled) return input.focus(); btn.disabled = true; note.className = 'note';
      try { const n = await bringSoundCloud(input.value, (m) => { note.textContent = m; }); note.textContent = `Added ${n}.`; input.value = ''; draw(); } catch (x) { note.textContent = say(x); note.className = 'note bad'; }
      btn.disabled = false;
    };
    input.onpaste = () => setTimeout(() => input.form.requestSubmit());
    return el('div', { class: 'instead' }, el('p', { class: 'big' }, 'Add your SoundCloud playlists'), el('p', {}, 'In the SoundCloud app, open a playlist, press Share, then Copy link. Paste it here. You can paste several.'), el('form', { onsubmit: go }, el('div', { class: 'field' }, input, btn), note), have);
  }
  const instead = (why) => el('div', { class: 'instead' }, el('p', {}, why), goBtn('Start with artists I like', pick, true));
  const again = me.connected[p.id];
  if (only(p)) show(el('p', { class: 'big' }, again ? `Your ${p.name} is already here.` : `${p.name} can’t connect on this page.`), el('p', {}, `This is the silent preview of Anywave, and Claude pages are not allowed to contact other sites. ${again ? 'Add more playlists' : `${p.name} connects`} on the full Anywave website.`), el('p', {}, 'You can still start here. Pick artists you like and Anywave makes your playlists from them.'), el('div', { class: 'go' }, goBtn('Start with artists I like', pick)));
  else if (p.how === 'link') linkStep(); else if (p.how === 'file') (again || me.asked?.[p.id] ? fileStep : chooseStep)(); else if (p.how === 'stations') stationStep(); else if (p.how === 'radio') radioStep(); else listStep();
  function linkStep() {
    const input = el('input', { placeholder: p.hint, 'aria-label': `Your ${p.name} profile link`, value: again?.profile || '', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false' }), btn = el('button', { class: 'btn' }, again ? 'Update' : 'Connect'), note = el('p', { class: 'note', role: 'status' });
    const go = async (e) => {
      e.preventDefault(); if (!input.value.trim()) return input.focus(); btn.disabled = true; btn.textContent = 'Connecting…'; note.className = 'note';
      try { const n = await (p.id === 'deezer' ? bringDeezer : bringSoundCloud)(input.value, (m) => { note.textContent = m; }); finish(`${n[0].toUpperCase()}${n.slice(1)} came in from ${p.name}.`); }
      catch (x) { note.textContent = say(x); note.className = 'note bad'; btn.disabled = false; btn.textContent = 'Try again'; }
    };
    input.onpaste = () => setTimeout(() => { if (/^https?:\/\/\S+$/.test(input.value.trim())) input.form.requestSubmit(); });
    if (pasted) { input.value = pasted; pasted = ''; setTimeout(() => input.form.requestSubmit()); }
    show(el('p', { class: 'big' }, `Paste the link to your ${p.name} profile.`), el('form', { onsubmit: go }, el('div', { class: 'field' }, input, btn), note), el('div', { class: 'instead' }, el('p', {}, p.find.text), el('a', { class: 'btn quiet', target: '_blank', rel: 'noopener', href: p.find.go[1] }, p.find.go[0])), el('p', { class: 'note' }, `Anywave never asks for your ${p.name} password. It reads what is public on your profile.`), again && p.id === 'soundcloud' ? moreLists() : null);
  }
  // The quick way first. The complete way means waiting for an email, so that is said up front.
  function chooseStep() {
    show(el('p', { class: 'big' }, `How do you want to bring your ${p.name} music?`), el('div', { class: 'choose' },
      el('button', { type: 'button', onclick: pick }, el('b', {}, 'Tap the artists I play'), el('small', {}, 'Takes a minute. Music plays right away.')),
      el('button', { type: 'button', onclick: askStep }, el('b', {}, 'Bring every song and playlist'), el('small', {}, `${p.name === 'YouTube Music' ? 'Google' : p.name.split(' ')[0]} emails you a file, ${p.wait}. I’ll show you how.`))));
  }
  function askStep() {
    show(el('p', { class: 'note' }, p.why), p.id === 'youtube' && GOOGLE_CLIENT_ID && !PREVIEW ? googleBtn() : null,
      steps(p.steps, () => { me.asked = { ...me.asked, [p.id]: Date.now() }; DB.save(); show(el('p', { class: 'big' }, `Done. ${p.name === 'YouTube Music' ? 'Google' : p.name.split(' ')[0]} will email you a file, ${p.wait}.`), el('p', {}, 'Come back here when it arrives. The front page reminds you. Until then, pick some artists and Anywave makes playlists from them.'), el('div', { class: 'go' }, goBtn('Start with artists I like', pick))); }, 'I did that'),
      el('button', { type: 'button', class: 'plain', onclick: fileStep }, 'I already have the file'));
  }
  function googleBtn() { const note = el('p', { class: 'note', role: 'status' }), b = goBtn('Sign in with Google', async () => { b.disabled = true; try { finish(`${await bringYouTube((m) => { note.textContent = m; })} came in from YouTube.`); } catch (x) { note.textContent = say(x); b.disabled = false; } }); return el('div', { class: 'instead' }, el('p', {}, 'The quick way: sign in and bring your liked songs and playlists.'), b, note); }
  function fileStep() {
    const file = el('input', { type: 'file', multiple: true, accept: '.zip,.json,.csv,.txt,.tsv,.html', hidden: true }), note = el('p', { class: 'note', role: 'status' }), btn = goBtn('Choose the file', () => file.click());
    file.onchange = async () => {
      const files = [...file.files]; file.value = ''; if (!files.length) return; btn.disabled = true; note.className = 'note'; note.textContent = 'Reading your music…'; await new Promise((ok) => setTimeout(ok, 30));
      try { const r = await readFiles(files); if (!r.songs.length) throw new Error(`There is no music in that file. Choose the one ${p.id === 'youtube' ? 'Google' : p.name} sent you. Its name usually ends in .zip.`); finish(`${keepSongs(p, r)}${r.lists.length ? ` and ${many(r.lists.length, 'playlist')}` : ''} came in from ${p.name}.`); }
      catch (x) { note.textContent = say(x); note.className = 'note bad'; btn.disabled = false; }
    };
    show(el('p', { class: 'big' }, again ? `Have a newer file from ${p.name}?` : `Got the email? Download the file, then choose it here.`), el('p', { class: 'note' }, 'You don’t need to open or unzip it. It is read on this device and is not uploaded anywhere.'), file, el('div', { class: 'go' }, btn), note,
      el('button', { type: 'button', class: 'plain', onclick: askStep }, 'I still need to ask for it'));
  }
  function stationStep() {
    const names = el('textarea', { placeholder: 'Fleetwood Mac Radio\nMotown\nToday’s Country', 'aria-label': 'Station names, one on each line' }), note = el('p', { class: 'note', role: 'status' }), btn = el('button', { class: 'btn' }, 'Make my stations');
    show(el('p', { class: 'big' }, 'Type the names of your Pandora stations, one on each line.'), el('p', { class: 'note' }, p.why), el('form', { onsubmit: async (e) => {
      e.preventDefault(); const list = [...new Set(names.value.split(/\n|;/).map((x) => x.trim()).filter(Boolean))].slice(0, 40); if (!list.length) return names.focus();
      btn.disabled = true; note.className = 'note'; const { made, missed } = await makeStations(list, (i) => { note.textContent = `Making stations: ${i} of ${list.length}…`; });
      for (const r of made) { if (!isSaved(r.track)) toggleSave(r.track); if (r.fave && !isFave(r.fave)) flipFave(r.fave); }
      if (made.length) { me.connected.pandora = { stations: (me.connected.pandora?.stations || 0) + made.length, at: Date.now() }; DB.save(); }
      if (!missed.length) return finish(`${many(made.length, 'station')} made. Find ${made.length === 1 ? 'it' : 'them'} on your front page, under My song mixes.`);
      btn.disabled = false; names.value = missed.join('\n'); note.className = 'note bad'; note.textContent = `${made.length ? `Made ${many(made.length, 'station')}. ` : ''}I could not make ${missed.join(', ')}. Try just the artist’s name.`;
    } }, names, el('div', { class: 'go' }, btn), note));
  }
  function radioStep() { const out = el('div'), f = stationFinder(out, (navigator.language.split('-')[1] || '').slice(0, 2), 8); show(el('p', { class: 'big' }, 'Which station do you listen to?'), f.form, f.note, out, el('p', { class: 'note' }, 'Press Add on a station to keep it on your front page.'), el('div', { class: 'go' }, next())); }
  function listStep() {
    const area = el('textarea', { placeholder: 'Dreams by Fleetwood Mac\nJolene by Dolly Parton', 'aria-label': 'Your songs, one on each line', spellcheck: 'false' }), note = el('p', { class: 'note', role: 'status' });
    const go = (e) => { e.preventDefault(); if (!area.value.trim()) return area.focus(); const r = readText(area.value); if (!r.songs.length) { note.className = 'note bad'; note.textContent = 'I could not find songs in that. Write one on each line, like: Jolene by Dolly Parton.'; return; } finish(`${keepSongs(p, r)} came in.`); };
    show(el('p', { class: 'big' }, 'Type or paste your songs, one on each line.'), el('p', { class: 'note' }, `${p.why ? `${p.why} ` : ''}Write each one like this: Jolene by Dolly Parton.`), el('form', { onsubmit: go }, area, el('div', { class: 'go' }, el('button', { class: 'btn' }, 'Add these songs')), note), instead('Don’t have a list? Start from the artists you play most.'));
  }
  return box;
}
function keepSongs(p, r) {
  const by = new Map(r.songs.map((x) => [x.key, { id: S.trackId(x.artist, x.title), kind: 'song', title: x.title, artist: x.artist, count: x.count, liked: x.liked, sources: x.video ? [{ type: 'youtube', id: x.video, label: 'YouTube', full: true }] : [] }]));
  DB.bringIn(me, p.id, { songs: [...by.values()], lists: r.lists.map((l) => ({ name: l.name, songs: l.keys.map((k) => by.get(k)).filter(Boolean) })) }); if (me.asked) delete me.asked[p.id]; return landed(p.id);
}
async function makeStations(list, tell) { const made = [], missed = []; for (const n of list) { tell(made.length + missed.length + 1); const r = await S.station4(n).catch(() => null); if (r?.track) made.push(r); else missed.push(n); } return { made, missed }; }
const status = (p) => { const c = me.connected[p.id]; return c ? (c.stations ? `${many(c.stations, 'station')} added` : `${many(c.count, 'song')} added`) : me.asked?.[p.id] ? 'Waiting for the email' : only(p) ? 'Connects on the full website' : p.tag; };
function appTiles(open) {
  const box = el('div', { class: 'apps' }), tile = (p) => el('button', { type: 'button', class: me.connected[p.id] ? 'has' : null, onclick: () => open(p) }, el('b', {}, p.name), el('small', {}, status(p)));
  const more = el('button', { type: 'button', onclick: () => { const first = tile(rest[0]); more.replaceWith(first, ...rest.slice(1).map(tile)); first.focus(); } }, el('b', {}, 'Something else'), el('small', {}, 'Amazon, Tidal, Deezer, iHeart and others')), rest = platforms.filter((p) => p.more && !me.connected[p.id]);
  const main = platforms.filter((p) => !p.more || me.connected[p.id]);
  // The one that connects in a minute goes first, where it can.
  if (!PREVIEW) main.sort((a, b) => (b.how === 'link') - (a.how === 'link'));
  box.append(...main.map(tile), more); return box;
}
/* ---------- add music ---------- */
// Songs people own: from a CD, a download or their library. Whole, no ads, and they play on behind other apps.
function filePick() {
  const pick = el('input', { type: 'file', multiple: true, accept: 'audio/*,.mp3,.m4a,.aac,.wav,.flac,.ogg', hidden: true }), note = el('p', { class: 'note', role: 'status' }), btn = el('button', { class: 'btn', onclick: () => pick.click() }, 'Choose music files');
  pick.onchange = async () => {
    const files = [...pick.files]; if (!files.length) return; btn.disabled = true; let n = 0, bad = 0, full = false; sortNote ||= ' '; navigator.storage?.persist?.().catch(() => {});
    for (const f of files) {
      note.textContent = `Adding ${n + bad + 1} of ${files.length}…`;
      try { const s = await readSong(f); if (s.duration < 0) { bad++; continue; } const id = S.trackId(s.artist, s.title); await DB.putFile(id, new Blob([f], { type: f.type || 'audio/mpeg' })); DB.addSong(me, { id, kind: 'song', ...s, sources: [{ type: 'audio', id: `file:${id}`, file: id, label: 'Your file', full: true }] }, 'files'); n++; }
      catch (x) { if (/quota/i.test(x.name)) { full = true; break; } bad++; }
    }
    fileList();
    if (sortNote === ' ') sortNote = ''; await DB.flush(); DB.save(); btn.disabled = false; pick.value = '';
    note.replaceChildren(`${n ? `${many(n, 'song')} added. ` : ''}${bad ? `${many(bad, 'file')} could not be read. ` : ''}${full ? 'This device is out of space.' : ''}`, n ? el('a', { href: '#pl-files' }, 'Open Downloads') : ''); if (n) sort();
  };
  return el('div', { class: 'own' }, pick, btn, note);
}
const ownFiles = () => el('section', {}, el('h2', {}, 'Add songs you own'), el('p', { class: 'note' }, 'They play in full with no ads, even behind other apps and without internet. The files stay on this device.'), filePick(), el('a', { class: 'card', href: '#freegal', css: 'max-width:640px;margin-top:22px' }, el('b', {}, 'Get free songs with a library card'), el('small', {}, 'Freegal has more than 20 million songs and no ads')));
function connect(id) {
  const p = P.get(id);
  if (p) return view(el('section', { class: 'one' }, el('a', { class: 'back', href: '#connect' }, 'All apps'), el('h2', {}, p.name), guide(p, () => [el('a', { class: 'btn', href: '#home' }, 'See my playlists'), el('a', { class: 'btn quiet', href: '#connect' }, 'Add another app')], () => intro('taste', true))));
  view(el('section', {}, el('h2', {}, 'Where is your music now?'), el('p', { class: 'note' }, 'Tap the app you use. I’ll show you one step at a time.'), appTiles((x) => { location.hash = `#add-${x.id}`; })),
    el('section', { class: 'instead' }, el('h2', {}, 'The easy way'), el('p', {}, 'Tap the artists you listen to there. It takes a minute and their songs play right away.'), goBtn('Tap my artists', () => intro('people', true))), PREVIEW ? null : ownFiles());
}

/* ---------- settings ---------- */
function options(open) {
  const nameBox = el('input', { value: me.name, placeholder: 'Your name', 'aria-label': 'Your name', maxlength: 30 }); nameBox.onchange = () => { put({ name: nameBox.value.trim() }); wear(); };
  const row = (id, name, about, body) => { const d = el('details', { class: 'way', name: 'way', open: open === id }, el('summary', {}, el('span', {}, el('b', {}, name), el('small', {}, about)))); let drawn = false; const fill = () => { if (d.open && !drawn) { drawn = true; d.append(el('div', {}, body())); } }; d.ontoggle = fill; fill(); return d; };
  view(el('section', { class: 'one' }, el('h2', {}, 'Settings'), el('div', { class: 'ways' },
    row('look', 'How it looks', 'Style, color and text size', looks),
    PREVIEW || noAds() ? null : row('youtube', 'Find even more full songs', auth() ? 'On' : 'Optional. Most songs already play in full', fullSongs),
    adSwitch() ? row('noads', 'No ads', noAds() ? 'On' : 'Off', adSwitch) : null,
    row('name', 'Your name', me.name || 'Not set', () => el('div', { class: 'field' }, nameBox, goBtn('Save', () => { nameBox.onchange(); toast('Saved.'); }))),
    PREVIEW ? null : row('family', 'Set it up for a parent or friend', 'They open one link and it’s ready', handOver),
    canInstall() ? row('app', 'Get the app', `Keep Anywave on your ${app.device().name}`, () => goBtn('Get the app', getApp)) : null,
    PREVIEW ? null : row('move', 'Use it on another device', 'Take your music to your phone or computer', moveOver),
    row('erase', 'Start over', 'Erase everything in this browser', eraser))));
}
function fullSongs() {
  if (auth()) return [el('p', { class: 'ok' }, 'Full songs are on.'), me.youtubeKey ? goBtn('Turn off', () => { put({ youtubeKey: '' }); options('youtube'); }, true) : null].filter(Boolean);
  const input = el('input', { type: 'password', placeholder: 'Paste the key', 'aria-label': 'YouTube key', autocomplete: 'off' }), note = el('p', { class: 'note', role: 'status' });
  const form = el('form', { onsubmit: async (e) => { e.preventDefault(); const k = input.value.trim(); if (!k) return input.focus(); note.className = 'note'; note.textContent = 'Checking with Google…'; try { await S.checkYouTube(k); put({ youtubeKey: k }); options('youtube'); toast('Full songs are on.'); } catch (x) { note.textContent = say(x); note.className = 'note bad'; } } }, el('div', { class: 'field' }, input, el('button', { class: 'btn' }, 'Turn on')), note);
  return [el('p', { class: 'note' }, 'You don’t need this. Anywave already finds full songs on the artists’ own YouTube channels. With a free Google key it can also search all of YouTube, for 100 songs a day.'),
    steps([{ text: 'Open Google and sign in. Type Anywave as the project name and press Create.', go: ['Open Google', 'https://console.cloud.google.com/projectcreate'] }, { text: 'Open the YouTube page and press the blue Enable button.', go: ['Open the YouTube page', 'https://console.cloud.google.com/apis/library/youtube.googleapis.com'] }, { text: 'Open the keys page. Press “Create credentials”, choose “API key”, and copy the long code it shows.', go: ['Open the keys page', 'https://console.cloud.google.com/apis/credentials'] }, { text: 'Paste the code here.', body: form }], () => {})];
}
const save = (name, d) => { const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify(d)], { type: 'application/json' })), download: name }); document.body.append(a); a.click(); a.remove(); };
// A parent or friend opens one link and finds everything ready.
function handOver() {
  const f = (label, node) => el('label', { class: 'line' }, el('span', {}, label), node), name = el('input', { placeholder: 'Mom', maxlength: 30 }), fm = el('textarea', { placeholder: 'WTAM 1100\nKISS FM', rows: 3 }), st = el('textarea', { placeholder: 'Fleetwood Mac Radio\nMotown', rows: 3 }), style = el('select', {}, STYLES.map(([id, n]) => el('option', { value: id, selected: id === 'daylight' }, n))), big = el('input', { type: 'checkbox', checked: true }), key = el('input', { type: 'checkbox' }), out = el('div', { role: 'status' }), btn = el('button', { class: 'btn' }, 'Make their link');
  const lines = (t) => t.value.split(/\n|;/).map((x) => x.trim()).filter(Boolean).slice(0, 20);
  const make = async (e) => {
    e.preventDefault(); btn.disabled = true; out.replaceChildren(el('p', { class: 'note' }, 'Finding their stations…'));
    const live = [], missed = []; for (const q of lines(fm)) { const [t] = await S.stations({ q }).catch(() => []); if (t) live.push(t); else missed.push(q); }
    const r = await makeStations(lines(st), () => {}); missed.push(...r.missed);
    const d = { ...DB.pack({ ...DB.BLANK(), name: name.value.trim() || 'You', look: { style: style.value, color: 'song', size: big.checked ? 'large' : 'normal' }, stations: [...live, ...r.made.map((x) => x.track)], faves: r.made.map((x) => x.fave).filter(Boolean), youtubeKey: me.youtubeKey }, { key: key.checked }) };
    const url = `${location.origin}${location.pathname}#setup=${await DB.toLink(d)}`, box = el('input', { value: url, readonly: true, 'aria-label': 'Their link', onfocus: (x) => x.target.select() }), copy = el('button', { type: 'button', class: 'btn', onclick: async () => { try { await navigator.clipboard.writeText(url); copy.textContent = 'Copied'; } catch { box.select(); } } }, 'Copy link');
    out.replaceChildren(el('p', {}, `Ready. Send this link to ${name.value.trim() || 'them'}. It opens with ${live.concat(r.made.map((x) => x.track)).map((t) => t.title).join(', ') || 'no stations yet'}.`), missed.length ? el('p', { class: 'note' }, `Not found: ${missed.join(', ')}. Try a shorter name.`) : '', el('div', { class: 'field' }, box, copy)); btn.disabled = false;
  };
  return [el('p', { class: 'note' }, 'Fill this in for them. They open your link once and never have to set anything up.'), el('form', { class: 'lines', onsubmit: make }, f('Their name', name), f('Radio stations they listen to, one on each line', fm), f('Pandora stations they like, one on each line', st), f('How it looks', style), el('label', { class: 'tick' }, big, 'Large text'), me.youtubeKey ? el('label', { class: 'tick' }, key, 'Let them play full songs with my YouTube key. Only send the link to people you trust.') : null, el('div', {}, btn)), out];
}
function moveOver() {
  const pick = el('input', { type: 'file', accept: '.anywave,.json', hidden: true }); pick.onchange = async () => { const d = DB.unpack(await pick.files[0].text().then(JSON.parse).catch(() => null)); if (d) takeOver(d); else toast('That is not an Anywave file.'); };
  return [el('p', {}, 'On this device, save your music as a file. Send it to the other device, open Anywave there, and choose it here.'), pick, el('div', { class: 'two' }, goBtn('Save my music', () => save('My music.anywave', DB.pack(me, { all: true, key: true }))), goBtn('Open a saved file', () => pick.click(), true))];
}
function eraser() { const b = goBtn('Erase my music', async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Yes, erase it all'; return; } google.signOut(); await DB.wipe(); location.hash = ''; location.reload(); }, true); return [el('p', { class: 'note' }, 'This erases your music, playlists and settings from this browser. It can’t be undone.'), b]; }
async function takeOver(d) { const from = location.hash.startsWith('#setup=') ? location.hash : ''; Object.assign(me, d, { cameFrom: from }); DB.save(); await DB.flush(); history.replaceState(null, '', location.pathname); location.reload(); }

/* ---------- looks ---------- */
const STYLES = [['live', 'Live', 'A new look every time you open it'], ['dial', 'Dial', 'A lit tuner from a good old radio'], ['daylight', 'Daylight', 'Bright, round and easy to read'], ['dots', 'Dots', 'Black, white and a grid']];
function looks(short) {
  const box = el('div'), set = (part) => { const look = { ...me.look, ...part }; wear(look); put({ look }); draw(); };
  const draw = () => box.replaceChildren(
    el('div', { class: 'looks' }, STYLES.map(([id, name, about]) => el('button', { type: 'button', class: 'look', 'aria-pressed': String(me.look.style === id), onclick: () => set({ style: id }) }, el('i', { 'data-l': id, 'aria-hidden': 'true' }, name), el('b', { class: 'sr' }, name), el('small', {}, about)))),
    live() ? el('div', { class: 'swatches', role: 'group', 'aria-label': 'Which look' }, el('button', { type: 'button', 'aria-pressed': String(!WORLDS[me.look.world]), onclick: () => set({ world: null }) }, 'New every time'), WORLDS.map((w, i) => el('button', { type: 'button', 'aria-pressed': String(me.look.world === i), onclick: () => set({ world: i }) }, w.name))) : '',
    short || me.look.style === 'dial' ? '' : el('div', { class: 'swatches', role: 'group', 'aria-label': 'Color' }, el('button', { type: 'button', 'aria-pressed': String(me.look.color === 'song'), onclick: () => set({ color: 'song' }) }, 'Color follows the song'), [[25, 'Red'], [55, 'Orange'], [95, 'Yellow'], [150, 'Green'], [200, 'Teal'], [255, 'Blue'], [300, 'Purple'], [350, 'Pink']].map(([h, n]) => el('button', { type: 'button', class: 'dot', css: `--c:${h}`, 'aria-label': n, 'aria-pressed': String(me.look.color === String(h)), onclick: () => set({ color: String(h) }) }))),
    el('div', { class: 'swatches', role: 'group', 'aria-label': 'Text size' }, [['normal', 'Normal text'], ['large', 'Large text']].map(([id, n]) => el('button', { type: 'button', 'aria-pressed': String(me.look.size === id), onclick: () => set({ size: id }) }, n))));
  draw(); return box;
}

/* ---------- favorites and first open ---------- */
const sameFave = (a, b) => a.type === b.type && a.name.toLowerCase() === b.name.toLowerCase();
const isFave = (f) => me.faves.some((x) => sameFave(x, f));
const flipFave = (f) => put({ faves: isFave(f) ? me.faves.filter((x) => !sameFave(x, f)) : [...me.faves, f] });
const sheet = (...kids) => { const b = $('#first'); b.hidden = false; $('#app').inert = true; document.body.classList.add('intro'); b.replaceChildren(el('div', {}, kids)); b.scrollTop = 0; const h = b.querySelector('h1'); h.tabIndex = -1; h.focus({ preventScroll: true }); };
const shut = () => { $('#app').inert = false; $('#first').hidden = true; $('#first').replaceChildren(); document.body.classList.remove('intro'); };
// Keeping it as an app. The browser's own install button where there is one, otherwise the few taps for this device.
const canInstall = () => !PREVIEW && !app.inApp() && (app.ready() || !me.installed);
const logo = () => el('img', { class: 'logo', src: 'icon-192.png', alt: '', width: 96, height: 96 });
const pic = (p) => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"${/h\.01/.test(p) ? ' class="dots"' : ''}>${p}</svg>`; return t.content.firstChild; };
const taps = (steps) => el('ol', { class: 'taps' }, steps.map(([p, t]) => el('li', {}, el('i', {}, pic(p)), el('b', {}, t))));
// Once, on a computer: how to keep the app one click away.
function afterInstall() {
  const d = app.pinSteps(), go = () => { if (me.onboarded) { shut(); route(); } else intro('kinds'); };
  if (!d || me.askedPin) return go();
  put({ askedPin: true }); sheet(logo(), el('h1', {}, 'Keep it one click away'), el('p', {}, `Put Anywave on the ${d.where}, so you just press it and it opens.`), taps(d.steps), el('div', { class: 'bar' }, el('div', { class: 'go' }, goBtn(me.onboarded ? 'Back to my music' : 'Next, pick my music', go))));
}
async function getApp() {
  if (app.ready()) { const yes = await app.install().catch(() => false); if (yes) { put({ installed: true }); toast('Anywave is on its way to your apps.'); afterInstall(); } return; }
  const d = app.device(), box = el('div', { class: 'quick' }), leave = () => { off(); if (me.onboarded) { shut(); route(); } else intro('kinds'); };
  const press = () => { box.replaceChildren(el('p', { class: 'big' }, 'It’s ready. Press the button.'), goBtn('Install Anywave', () => { off(); getApp(); })); }, off = app.whenReady(press);
  if (d.prompts) box.append(el('p', { class: 'wait' }, 'Your install button shows up here in about half a minute. Or do it yourself now:'));
  // On an iPhone the app starts empty, so what was picked here travels inside the address that gets saved.
  if (d.ios && (me.faves.length || me.stations.length)) { document.querySelector('link[rel=manifest]')?.remove(); history.replaceState(null, '', `${location.pathname}#setup=${await DB.toLink(DB.pack({ ...me, platforms: [] }))}`); }
  sheet(logo(), el('h1', {}, `Put it on your ${d.name}`), box, taps(d.steps), el('p', {}, d.ios ? 'Then open Anywave from your Home Screen, like any other app.' : 'Then open Anywave like any other app.'), el('div', { class: 'bar' }, el('div', { class: 'go' }, goBtn(me.onboarded ? 'Back to my music' : 'Keep using it here', leave, true))));
}
addEventListener('appinstalled', () => { put({ installed: true }); if (me.onboarded && $('#first').hidden) route(); });
// First open: get the app or stay here, tap kinds of music, tap faces, and it plays.
function intro(step = canInstall() && !me.askedApp ? 'app' : 'kinds', only = false) {
  if (step === 'app') { put({ askedApp: true }); return sheet(logo(), el('h1', {}, 'Get the app?'), el('p', {}, `Keep Anywave on your ${app.device().name}, like any other app. It’s free and there is nothing to sign up for.`), el('div', { class: 'choose' }, el('button', { type: 'button', onclick: getApp }, el('b', {}, 'Yes, get the app'), el('small', {}, 'It gets its own picture to tap')), el('button', { type: 'button', onclick: () => { if (me.onboarded) { shut(); route(); } else intro('kinds'); } }, el('b', {}, 'Not now'), el('small', {}, 'Use it right here')))); }
  const done = () => { put({ onboarded: true }); shut(); if (location.hash && location.hash !== '#home') location.hash = '#home'; else route(); };
  const bar = (...b) => el('div', { class: 'bar' }, el('div', { class: 'go' }, b)), count = (n) => (only ? null : el('p', { class: 'count' }, `Step ${n} of 2`));
  if (step === 'taste') step = 'people';
  if (step === 'kinds' && kinds.length) {
    const next = goBtn('Next', () => intro('people', only)), flip = (k, b) => { flipFave({ type: 'genre', name: k.name }); const on = liked().includes(k); b.setAttribute('aria-pressed', String(on)); if (on) setHue(Math.round(hash(k.name) * 360)); sync(); };
    const sync = () => { next.textContent = liked().length || only ? 'Next' : 'I like everything'; };
    sheet(count(1), el('h1', {}, 'What do you like?'), el('p', {}, 'Tap the music you love. Tap as many as you want.'), el('div', { class: 'kinds' }, kinds.map((k) => { const b = kindTile(k, () => flip(k, b), liked().includes(k)); return b; })), bar(next)); return sync();
  }
  const from = liked().length ? liked() : kinds, grid = el('div', { class: 'picks' }), seenNames = new Set(), ideas = el('div', { class: 'picks' }), input = el('input', { placeholder: 'Type a name', 'aria-label': 'Look for a singer or band', autocomplete: 'off', enterkeyhint: 'search' });
  const go = goBtn('Play my music', async () => { if (only) { moods.delete('mix-mine'); learn(); return done(); } put({ onboarded: true }); shut(); learn(); if (kinds.length) start('mix-mine'); else done(); });
  const face = (a) => { const f = { type: 'artist', name: a.name, art: a.art }; const b = el('button', { type: 'button', class: 'pick', 'aria-pressed': String(isFave(f)), onclick: () => { flipFave(f); for (const x of document.querySelectorAll('.pick')) if (x.dataset.name === a.name.toLowerCase()) x.setAttribute('aria-pressed', String(isFave(f))); if (isFave(f)) setHue(Math.round(hash(f.name) * 360)); } }, cover(a, true), a.name); b.dataset.name = a.name.toLowerCase(); return b; };
  const add = (a) => { if (!seenNames.has(a.name.toLowerCase())) { seenNames.add(a.name.toLowerCase()); grid.append(face(a)); } };
  for (const f of people()) add(C.artistIn(f.name) || f);
  const each = from.length > 4 ? 6 : 24; for (let i = 0; i < each; i++) for (const k of from) if (k.artists[i]) add(k.artists[i]);
  let wait, n = 0;
  input.oninput = () => { clearTimeout(wait); const v = input.value.trim(), id = ++n; if (v.length < 2) return ideas.replaceChildren(); wait = setTimeout(async () => { const l = await S.suggestArtists(v).catch(() => []); if (id === n) ideas.replaceChildren(...(l.length ? l.slice(0, 6).map((a) => face(C.artistIn(a.name) || a)) : [el('p', { class: 'note', css: 'grid-column:1/-1' }, 'No one by that name. Try a shorter one.')])); }, 350); };
  sheet(count(2), el('h1', {}, 'Who do you love?'), el('p', {}, 'Tap the faces you like. Then press the big button.'), el('form', { class: 'look-for', onsubmit: (e) => { e.preventDefault(); input.blur(); } }, el('label', {}, 'Someone else?', input)), ideas, grid, bar(go, goBtn('Back', () => intro('kinds', only), true)));
  if (only) go.textContent = 'Done';
}
$('#new').onclick = (e) => { const b = e.currentTarget.getBoundingClientRect(); nextWorld(); wear({ ...me.look, world: null }); put({ look: me.look }); field.touch(b.left + b.width / 2, b.bottom); };
$('#me').onclick = () => { location.hash = '#options'; };

/* ---------- moving around ---------- */
const nav = () => document.querySelectorAll('nav a').forEach((a) => (a.hash.slice(1) === document.body.dataset.view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
const PAGES = { locked, freegal, mood, home, library, connect, radio, favorites, options };
function route() {
  asked++; const h = location.hash.slice(1), list = /^(genre|pl|mix)-/.test(h), deep = h.match(/^(artist|album)-(\d+)$/), felt = /^(mood|locked)=/.test(h), by = h.match(/^by-(\w+)$/), free1 = noAds() && /^mix-/.test(h) && h !== 'mix-recent', yr = h.match(/^year=(\d{4})$/), [, page, sub] = h.match(/^(add|options)-(\w+)$/) || [], v = page ? (page === 'add' ? 'connect' : 'options') : Object.hasOwn(PAGES, h) ? h : 'home';
  document.body.dataset.view = felt ? (h[0] === 'm' ? 'mood' : 'locked') : yr ? 'year' : by ? 'artist' : deep ? 'artist' : list ? (h.startsWith('mix-') ? 'mix' : 'library') : v; $('#q').value = ''; nav(); scrollTo(0, 0); document.body.classList.toggle('felt', felt); felt ? moodFor(decodeURIComponent(h.slice(h.indexOf('=') + 1).replace(/%(?![\da-f]{2})/gi, '%25')), h[0] === 'l' || undefined) : yr ? yearPage(+yr[1]) : by ? byPage(by[1]) : free1 ? freePage(freeIds(h), kinds.find((k) => `mix-${k.id}` === h)?.name || 'Free songs for you') : deep ? (deep[1] === 'artist' ? artistPage : albumPage)(deep[2]) : list ? playlist(h) : PAGES[v](sub);
}
addEventListener('hashchange', route);
let wasOn = false;
addEventListener('pagehide', () => DB.flush());
// A YouTube song stops when people leave the app. It picks up where it was when they come back.
addEventListener('visibilitychange', () => { if (document.hidden) { DB.flush(); wasOn = now.on && now.src?.type === 'youtube'; } else if (now.waits) { const t = now.waits; now.waits = null; toast('The next song needs Anywave open. Here it is.'); play(t, now.list); } else if (wasOn) { wasOn = false; setTimeout(() => { if (!now.on && now.src?.type === 'youtube') player.play(); }, 500); } });
document.querySelectorAll('a[href^="#"]').forEach((a) => a.addEventListener('click', () => { if (a.hash === location.hash || (!location.hash && a.hash === '#home')) route(); }));
// Once the page is up, the song player is fetched, so the first tap can start the music. Radio never needs it.
const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 2500 }) : setTimeout(f, 900));
if (!PREVIEW) {
  idle(() => (noAds() ? Free.songs(ours().map((k) => k.id)) : ytReady().catch(() => {})));
  // New versions arrive by themselves. An open app looks for one every few minutes and each time someone comes back to it.
  const sw = navigator.serviceWorker, had = sw?.controller; let fresh = false, touched = Date.now();
  for (const e of ['pointerdown', 'keydown', 'scroll', 'touchmove']) addEventListener(e, () => { touched = Date.now(); }, { passive: true, capture: true });
  // It is put in place only when nobody would notice: no music playing or starting, nothing open, half typed or being added.
  const free = () => !now.on && !(now.track && !now.src && !now.stuck) && $('#first').hidden && !$('#pop').open && !['results', 'connect', 'options'].includes(document.body.dataset.view) && !sortNote
    && !(document.activeElement?.matches('input,textarea') && document.activeElement.type !== 'range') && !$('.foundst')?.childNodes.length && Date.now() - touched > 4000;
  const renew = async () => {
    if (!fresh || !free()) return; fresh = false; await DB.flush();
    // The place on the page and a paused song are still there afterwards.
    try { sessionStorage.place = JSON.stringify({ world, hash: location.hash, y: scrollY, track: now.track, list: now.list.slice(0, 200), mix: now.mix, at: now.track?.kind === 'station' ? 0 : ($('#scrub').value / 1000) * now.dur, open: $('#stage').classList.contains('open') }); } catch { /* too big or not allowed: it opens at the top */ }
    location.reload();
  };
  if (sw) {
    sw.addEventListener('controllerchange', () => { if (had) { fresh = true; if (Date.now() - performance.timeOrigin < 12000) touched = 0; renew(); } });
    setInterval(renew, 2000);
    idle(() => sw.register('sw.js').then((g) => {
      const look = () => { if (navigator.onLine !== false) g?.update().catch(() => {}); };
      setInterval(look, 5 * 6e4); addEventListener('online', look); addEventListener('visibilitychange', () => { if (!document.hidden) look(); });
    }).catch(() => {}));
  }
}
// The preview page can't reach SoundCloud, so its owner's public likes come with it.
const gift = PREVIEW && await fetch('data/me.json').then((r) => (r.ok ? r.json() : null)).catch(() => null);
if (gift && me.gift !== gift.at) { DB.bringIn(me, 'soundcloud', { songs: gift.songs, about: gift.about }); for (const l of gift.lists || []) DB.bringList(me, 'soundcloud', l); me.gift = gift.at; me.onboarded = true; DB.save(); }
if (PREVIEW) $('#hint').textContent = 'This is the silent preview. Songs open in YouTube, SoundCloud, Spotify or Apple Music.';

// YouTube's rules: what a sign-in brought is refreshed or dropped within 30 days.
if (me.connected.youtube?.signedIn && me.connected.youtube.at < Date.now() - 30 * DAY) { DB.dropPlatform(me, 'youtube'); DB.save(); toast('Sign in to YouTube again under Connect to refresh those songs.'); }
// A link that brings a set of stations. It adds to what someone has and never takes anything away.
const set = !PREVIEW && PACKS[location.hash.match(/^#stations=(\w+)$/)?.[1]];
if (set) {
  const first = !me.onboarded, have = new Set(me.stations.map((t) => t.id)); put({ stations: [...me.stations, ...set.stations.filter((t) => !have.has(t.id))], onboarded: true }); await DB.flush();
  history.replaceState(null, '', `${location.pathname}#home`); setTimeout(() => { toast(`${set.stations.length} radio stations are ready.`); if (first && canInstall()) intro('app'); }, 0);
}
// Back after an update: the same place, with the paused song waiting.
let place = null; try { place = JSON.parse(sessionStorage.place || 'null'); delete sessionStorage.place; } catch { /* nothing kept */ }
const given = location.hash.startsWith('#setup=') ? DB.unpack(await DB.fromLink(location.hash.slice(7))) : null;
// The look that was the only dark one before is now the one that changes.
if (!['live', 'dial', 'daylight', 'dots'].includes(me.look.style)) put({ look: { ...me.look, style: 'live', world: null } });
if (WORLDS[place?.world]) world = place.world; else nextWorld();
wear();
// Phones keep an app open in the background for days. Coming back after a while counts as opening it.
let left = 0;
addEventListener('visibilitychange', () => { if (document.hidden) { left = Date.now(); return; } if (left && Date.now() - left > 20 * 6e4 && !now.on && live() && !WORLDS[me.look.world]) { nextWorld(); cast = null; year = 0; wear(); if (document.body.dataset.view === 'home' && scrollY < 200) route(); } });
if (given && !me.onboarded) await takeOver(given);
else {
  route();
  if (given && location.hash === me.cameFrom) history.replaceState(null, '', location.pathname);
  else if (given) { history.replaceState(null, '', location.pathname); pop(el('h2', {}, `Set up for ${given.name}?`), el('p', { class: 'note' }, 'This browser already has music in it. Using this link replaces it.'), el('button', { class: 'btn', onclick: () => takeOver(given) }, `Use ${given.name}’s setup`)); }
  else if (!PREVIEW && app.inApp() && app.pinSteps() && !me.askedPin) afterInstall(); else if (!me.onboarded) intro(); else if (me.autoplay && quietAir(me.autoplay) && !PREVIEW && !place) play(me.autoplay);
  if (place && place.hash === location.hash) {
    if (place.track) {
      Object.assign(now, { track: place.track, list: place.list, mix: place.mix, at: place.at, dur: place.track.duration || 0 }); if (place.mix) now.list.mix = true;
      document.body.classList.add('playing'); $('#stage').hidden = $('#dock').hidden = false; $('#stage').classList.toggle('open', place.open); $('#stage').toggleAttribute('data-live', place.track.kind === 'station');
      $('#media').replaceChildren(cover(place.track)); $('#dpic').replaceChildren(cover(place.track, true)); tint(place.track); paintNow(); paintMore();
    }
    requestAnimationFrame(() => scrollTo(0, place.y));
  }
  sort();
  // Stations change their address now and then, so each opening checks them.
  if (me.stations.some((t) => t.uuid)) S.refresh(me.stations).then((l) => { me.stations = me.stations.map((t) => l.find((x) => x.id === t.id) || t); DB.save(); }).catch(() => {});
}
