// Reads the file a person downloads from another music app, zipped or not, and turns it into songs and playlists.
import { readList } from './importer.js';
import { norm, splitTitle, cleanArtist, cleanTitle } from './match.js';

const view = (b) => new DataView(b.buffer, b.byteOffset, b.byteLength);
const WANT = /streaming.?history|your.?library|playlist\d*\.json|play history|play activity|watch.?history|library songs|liked|favou?rites|songs|tracks|playlist|history/i;
const SKIP = /video_\d|podcast|audiobook|search|payment|inference|identity|address|device|read.?me|subscri|comment/i;
export async function unzip(bytes, depth = 0) {
  const v = view(bytes), out = []; let end = bytes.length - 22;
  while (end >= 0 && v.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('This zip file did not download completely. Download it again and try once more.');
  let at = v.getUint32(end + 16, true); const n = v.getUint16(end + 10, true);
  for (let i = 0; i < n && v.getUint32(at, true) === 0x02014b50; i++) {
    const how = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true), full = v.getUint32(at + 24, true), nl = v.getUint16(at + 28, true), local = v.getUint32(at + 42, true);
    const path = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nl)), file = path.split('/').pop();
    at += 46 + nl + v.getUint16(at + 30, true) + v.getUint16(at + 32, true);
    const inner = /\.zip$/i.test(file) && depth < 2;
    if (!inner && (!/\.(json|csv|txt|html?)$/i.test(file) || !WANT.test(path) || SKIP.test(file) || full > 3e8)) continue;
    const from = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true), part = bytes.subarray(from, from + size);
    const data = how === 0 ? part : new Uint8Array(await new Response(new Blob([part]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
    if (inner) out.push(...await unzip(data, depth + 1)); else out.push({ name: path, text: new TextDecoder().decode(data) });
  }
  return out;
}
const topic = (c = '') => / - Topic$|VEVO$/i.test(c);
const fromTube = (title, channel, url) => {
  const video = url?.match(/[?&]v=([\w-]{11})/)?.[1];
  const s = topic(channel) && !/VEVO$/i.test(channel) ? { title: cleanTitle(title), artist: cleanArtist(channel) } : splitTitle(title, channel);
  return { ...s, count: 1, video };
};
const plainText = (s) => s.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

// One file. Returns { items, lists, liked }.
export function readFile({ name, text }) {
  const file = name.split('/').pop();
  let data; if (/^\s*[[{]/.test(text)) try { data = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { /* not JSON */ }
  const first = Array.isArray(data) ? data[0] : data;
  // YouTube and YouTube Music history from Google Takeout. Only music is taken, other videos are left alone.
  if (Array.isArray(data) && data.some((x) => x?.titleUrl && x?.header)) return { items: data.filter((x) => x.titleUrl && x.subtitles?.[0]?.name && (x.header === 'YouTube Music' || topic(x.subtitles[0].name))).map((x) => fromTube(x.title.replace(/^(Watched|Listened to)\s+/i, ''), x.subtitles[0].name, x.titleUrl)) };
  if (/watch.?history/i.test(file) && /<html|<div/i.test(text)) {
    const items = [];
    for (const c of text.split(/class="outer-cell/).slice(1)) { const m = c.match(/<a href="([^"]*watch\?v=[^"]+)">([\s\S]*?)<\/a>\s*<br>\s*<a href="[^"]*">([\s\S]*?)<\/a>/); if (m && (/>\s*YouTube Music\s*</.test(c) || topic(m[3]))) items.push(fromTube(plainText(m[2]), plainText(m[3]), plainText(m[1]))); }
    return { items };
  }
  // Spotify: what was played. A play counts from 30 seconds on.
  if (Array.isArray(data) && first && ('msPlayed' in first || 'ms_played' in first)) return { items: data.filter((x) => (x.msPlayed ?? x.ms_played) >= 30000).map((x) => ({ title: x.trackName || x.master_metadata_track_name, artist: x.artistName || x.master_metadata_album_artist_name, count: 1 })).filter((x) => x.title && x.artist) };
  if (Array.isArray(data?.tracks) && data.tracks.some((t) => t?.track && t?.artist)) return { liked: true, items: data.tracks.map((t) => ({ title: t.track, artist: t.artist, count: 0 })) };
  if (Array.isArray(data?.playlists)) return { items: [], lists: data.playlists.map((p) => ({ name: String(p.name || 'Playlist'), items: (p.items || p.tracks || []).map((x) => x.track || x).filter((t) => (t?.trackName || t?.title) && (t.artistName || t.artist)).map((t) => ({ title: t.trackName || t.title, artist: t.artistName || t.artist, count: 0 })) })).filter((p) => p.items.length) };
  const r = readList(text), sure = r.how === 'table' || r.how === 'json';
  if (!sure && !/\.txt$|^pasted$/i.test(name)) return { items: [] };
  const liked = /liked|favou?rites|library/i.test(file);
  // A playlist exported by itself keeps its name.
  return /playlist/i.test(name) && !liked ? { items: [], lists: [{ name: file.replace(/\.\w+$/, ''), items: r.items }] } : { items: r.items, liked, how: r.how };
}
export async function readFiles(files) {
  const parts = [];
  for (const f of files) {
    const bytes = new Uint8Array(await f.arrayBuffer());
    if (bytes[0] === 0x50 && bytes[1] === 0x4b) parts.push(...await unzip(bytes)); else parts.push({ name: f.name, text: new TextDecoder().decode(bytes) });
  }
  return combine(parts.map(readFile));
}
export const readText = (text) => combine([readFile({ name: 'pasted', text })]);
// The same song in several files becomes one song with all its plays.
export function combine(reads) {
  const songs = new Map(), lists = [];
  const add = (x, liked) => {
    if (!x.title || !x.artist || x.title.length > 200 || x.artist.length > 200) return null;
    const k = `${norm(x.artist)}|${norm(x.title)}`, old = songs.get(k);
    if (old) { old.count += x.count; old.liked ||= liked; old.video ||= x.video; } else songs.set(k, { title: x.title, artist: x.artist, count: x.count, liked, video: x.video });
    return k;
  };
  for (const r of reads) { r.items.forEach((x) => add(x, !!r.liked)); for (const l of r.lists || []) lists.push({ name: l.name, keys: [...new Set(l.items.map((x) => add(x, false)).filter(Boolean))] }); }
  return { how: reads.find((r) => r.how)?.how, songs: [...songs].map(([key, s]) => ({ key, ...s })).sort((a, b) => b.count - a.count).slice(0, 8000), lists };
}
