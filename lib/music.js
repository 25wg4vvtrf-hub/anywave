// The one place the app asks for music, on the real site and on the preview page.
import { PREVIEW } from './net.js';
import * as live from './sources.js';
import * as radio from './radio.js';
import * as preview from './preview.js';
import { genreOf } from './genres.js';
import { artistKey, weight } from './store.js';
export { PREVIEW };
const S = PREVIEW ? { ...live, ...preview } : { ...live, stations: radio.stations, refresh: radio.refresh };
export default S;
export const reportPlay = PREVIEW ? () => {} : radio.reportPlay;

// Gives every song a genre. Songs by one artist share it, so a big library takes one question per artist.
let sorting = null;
export const sortMusic = (me, tell) => (sorting ||= sort(me, tell).finally(() => { sorting = null; }));
async function sort(me, tell) {
  const songs = () => Object.values(me.songs).filter((s) => s.kind !== 'episode'), known = new Map();
  if (PREVIEW) for (const [k, g] of await preview.genreMap()) known.set(k, genreOf(g));
  for (const s of songs()) if (s.genre) known.set(artistKey(s.artist), known.get(artistKey(s.artist)) || s.genre);
  const wait = new Map();
  for (const s of songs()) { if (s.genre || s.asked) continue; const k = artistKey(s.artist), g = known.get(k); if (g) s.genre = g; else if (!PREVIEW) { if (!wait.has(k)) wait.set(k, []); wait.get(k).push(s); } }
  const jobs = [...wait.values()].map((l) => l.sort((a, b) => weight(b) - weight(a))).sort((a, b) => b.length - a.length);
  let done = 0; const total = jobs.length; tell(0, total);
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (jobs.length) {
      const l = jobs.shift(); let hit = null, failed = false;
      for (const s of l.slice(0, 2)) { try { const d = await S.describe(s); if (d) { s.art ||= d.art; s.duration ||= d.duration; } if (d?.genre) { hit = genreOf(d.genre); break; } } catch { failed = true; } }
      // Uploads often put the title first, or are a slowed or sped-up copy.
      if (!hit && !failed) { const s = l[0]; try { hit = genreOf(await S.genreBy(s.artist)) || genreOf((await S.describe({ artist: s.title, title: s.artist }))?.genre) || genreOf(await S.genreBy(s.title)); } catch { failed = true; } }
      for (const s of l) { if (hit) s.genre = hit; if (!failed) s.asked = true; }
      tell(++done, total);
    }
  }));
  // Covers for the songs people see first.
  if (!PREVIEW) for (const s of songs().filter((x) => !x.art && !x.noart).sort((a, b) => weight(b) - weight(a) || b.liked - a.liked).slice(0, 150)) { try { const u = await S.picture(s); if (u) s.art = u; else s.noart = true; } catch { break; } }
  tell(total, total);
}
