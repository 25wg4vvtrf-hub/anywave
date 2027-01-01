// Text work: clean up messy video titles and score how well two songs match.
const NOISE = /\b(official|lyrics?|lyric|audio|video|visuali[sz]er|music video|mv|m\/v|hd|hq|4k|explicit|clean version|full song|with lyrics|remaster(ed)?( \d{4})?|\d{4} remaster(ed)?|prod\.?.*|free download|out now|premiere)\b/i;

export const norm = (s = '') => s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
  .replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const words = (s) => new Set(norm(s).split(' ').filter(Boolean));

export function cleanTitle(s = '') {
  let t = s.replace(/[([{]([^)\]}]*)[)\]}]/g, (m, inner) => (NOISE.test(inner) ? ' ' : m));
  t = t.replace(/\s[|｜]\s.*$/, '').replace(/#[\p{L}\p{N}_]+/gu, ' ');
  t = t.replace(/\s+(official\s+)?(music\s+|lyric\s+)?(video|audio|visuali[sz]er)\s*$/i, '');
  return t.replace(/\s+/g, ' ').replace(/^[\s\-–—]+|[\s\-–—]+$/g, '').trim();
}

export const cleanArtist = (s = '') => s.replace(/\s+-\s+Topic$/i, '').replace(/VEVO$/i, '')
  .replace(/\s+(official|music|records)$/i, '').trim();

// "Artist - Song (Official Video)" posted by "ArtistVEVO" -> { artist, title }
export function splitTitle(rawTitle, uploader = '') {
  const title = cleanTitle(rawTitle);
  const parts = title.split(/\s+[-–—]\s+/);
  if (parts.length >= 2) {
    const [a, b] = [parts[0], parts.slice(1).join(' - ')];
    // Some uploads put the song first. The uploader tells us which side is the artist.
    if (uploader && overlap(b, cleanArtist(uploader)) > 0.8 && overlap(a, cleanArtist(uploader)) < 0.3) return { artist: b, title: a };
    return { artist: a, title: b.replace(/^["“](.*)["”]$/, '$1') };
  }
  return { artist: cleanArtist(uploader), title };
}

// The song name without its guests, for searching and matching.
export const bare = (t = '') => t.replace(/\s*[([](feat|ft|with)\b[^)\]]*[)\]]/gi, '').replace(/\s(feat|ft)\.?\s.*$/i, '').trim() || t;

// How much of `a` is found in `b`, 0 to 1.
export function overlap(a, b) {
  const A = words(a), B = words(b);
  if (!A.size) return 0;
  let n = 0;
  for (const w of A) if (B.has(w)) n++;
  return n / A.size;
}

const VARIANTS = ['remix', 'live', 'cover', 'karaoke', 'instrumental', 'sped', 'slowed', 'nightcore', 'acoustic', 'reverb', '8d', 'reaction', 'tutorial', 'mashup', 'bootleg', 'boot', 'edit', 'flip', 'rework', 'tribute', 'vs'];

// Score a candidate for a wanted song, 0 to 1.
export function score(want, got) {
  const all = `${got.artist || ''} ${got.title || ''}`;
  const title = overlap(bare(want.title), all);
  const artist = want.artist ? overlap(want.artist.split(/,|&| x | feat\.? | ft\.? /i)[0], all) : 0.6;
  let s = title * 0.6 + artist * 0.4;
  const w = words(`${want.title} ${want.artist || ''}`), g = words(all);
  for (const v of VARIANTS) if (g.has(v) !== w.has(v)) s -= 0.25;
  if (want.duration && got.duration) {
    const gap = Math.abs(want.duration - got.duration);
    if (gap <= 4) s += 0.08;
    else if (gap > 45) s -= 0.15;
  }
  return Math.max(0, Math.min(1, s));
}
