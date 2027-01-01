// Turns whatever a person can get out of another music app into a list of songs:
// a CSV or text export, a JSON file, or text copied straight from a web page.
import { norm } from './match.js';

const COLS = { title: /^(title|song|song ?(name|title)|track|track ?(name|title)|name)$/i, artist: /^(artist|artist ?names?( 1)?|artists|artist\(s\)|performer|creator|container ?artist ?name)$/i, count: /^(plays?|play ?count|count|times ?played)$/i, both: /^track ?description$/i };
const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

function table(text, sep) {
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; }
    else if (c === '"' && !cell) quoted = true;
    else if (c === sep) { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
function fromTable(text) {
  for (const sep of [',', '\t', ';']) {
    const rows = table(text, sep), head = (rows[0] || []).map(clean), at = (re) => head.findIndex((h) => re.test(h));
    const t = at(COLS.title), a = at(COLS.artist), n = at(COLS.count), b = at(COLS.both);
    // Apple Music writes "Artist - Song" in one column.
    if (b >= 0) return rows.slice(1).flatMap((r) => { const m = clean(r[b]).match(/^(.+?) - (.+)$/); return m ? [{ artist: m[1], title: m[2], count: n >= 0 ? parseInt(r[n], 10) || 1 : 1 }] : []; });
    if (t >= 0 && a >= 0 && t !== a) return rows.slice(1).map((r) => ({ title: clean(r[t]), artist: clean(r[a]), count: n >= 0 ? parseInt(r[n], 10) || 1 : 1 }));
  }
  return null;
}
function fromJSON(text) {
  let data; try { data = JSON.parse(text); } catch { return null; }
  const out = [], walk = (v, depth) => {
    if (!v || typeof v !== 'object' || depth > 8) return;
    if (Array.isArray(v)) return v.forEach((x) => walk(x, depth + 1));
    const keys = Object.keys(v), plain = (k) => k.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ');
    const get = (re) => { const k = keys.find((x) => re.test(plain(x)) && /string|number/.test(typeof v[x])); return k && v[k]; };
    const title = get(COLS.title), artist = get(COLS.artist);
    if (title && artist) out.push({ title: clean(title), artist: clean(artist), count: parseInt(get(COLS.count), 10) || 1 });
    else keys.forEach((k) => walk(v[k], depth + 1));
  };
  walk(data, 0);
  return out;
}
// Bits of page furniture that come along when someone copies a page.
const JUNK = /^(\d+|\d{1,2}:\d{2}(:\d{2})?|play|pause|shuffle|more|thumbs? ?(up|down)|songs?|tracks?|artists?|albums?|stations?|playlists?|explicit|e|collect(ed)?|share|sort.*|filter.*|view all|my collection|my thumbs up|now playing|recent(ly played)?|•|\+|…|\.\.\.)$/i;

export function readList(text) {
  text = String(text || '').replace(/^\uFEFF/, '');
  let how = 'table', items = fromJSON(text); if (items) how = 'json'; else items = fromTable(text);
  if (!items) {
    const lines = text.split(/\r?\n/).map(clean).filter((l) => l && !JUNK.test(l));
    const dash = lines.filter((l) => /\s[-–—]\s/.test(l)).length, by = lines.filter((l) => /\sby\s/i.test(l)).length;
    if (by > lines.length * 0.6 && by >= dash) { how = 'by'; items = lines.flatMap((l) => { const m = l.match(/^(.*\S)\s+by\s+(.+)$/i); return m ? [{ title: m[1], artist: m[2], count: 1 }] : []; }); }
    else if (dash > lines.length * 0.6) { how = 'dash'; items = lines.flatMap((l) => { const m = l.match(/^(.+?)\s+[-–—]\s+(.+)$/); return m ? [{ artist: m[1].replace(/^\d+[.)]\s*/, ''), title: m[2], count: 1 }] : []; }); }
    else { how = 'pairs'; items = []; for (let i = 0; i + 1 < lines.length; i += 2) items.push({ title: lines[i], artist: lines[i + 1], count: 1 }); }
  }
  // The same song twice means it was played or liked twice.
  const seen = new Map();
  for (const x of items) {
    if (!x.title || !x.artist || x.title.length > 200 || x.artist.length > 200) continue;
    const k = `${norm(x.artist)}|${norm(x.title)}`, old = seen.get(k);
    if (old) old.count += x.count; else seen.set(k, { ...x });
  }
  return { how, items: [...seen.values()].slice(0, 20000) };
}
