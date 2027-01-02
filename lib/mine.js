// Reads the name, artist and cover inside music files people own (MP3 and M4A), so they show up like any other song. Files never leave the device.
const text = (b, enc) => { const d = enc === 1 || enc === 2 ? new TextDecoder(enc === 2 || (b[0] === 0xfe && b[1] === 0xff) ? 'utf-16be' : 'utf-16le') : new TextDecoder(enc === 3 ? 'utf-8' : 'windows-1252'); return d.decode(b).replace(/^\ufeff/, '').split('\0')[0].trim(); };
const big = (b, i) => ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0, soft = (b, i) => (b[i] << 21) | (b[i + 1] << 14) | (b[i + 2] << 7) | b[i + 3], tag = (b, i, n = 4) => String.fromCharCode(...b.subarray(i, i + n));
function id3(b) {
  const out = {}, v = b[3]; let i = 10; const end = Math.min(b.length, 10 + soft(b, 6));
  while (i + 10 < end) {
    const k = tag(b, i), n = v === 4 ? soft(b, i + 4) : big(b, i + 4); if (!/^[A-Z0-9]{4}$/.test(k) || !n) break; const d = b.subarray(i + 10, Math.min(end, i + 10 + n)); i += 10 + n;
    if (k === 'TIT2') out.title = text(d.subarray(1), d[0]); else if (k === 'TPE1') out.artist = text(d.subarray(1), d[0]); else if (k === 'TALB') out.album = text(d.subarray(1), d[0]);
    else if (k === 'APIC' && !out.pic) { let p = 1; while (d[p] && p < d.length) p++; const type = new TextDecoder().decode(d.subarray(1, p)); p += 2; if (d[0] === 1 || d[0] === 2) { while (p + 1 < d.length && (d[p] || d[p + 1])) p += 2; p += 2; } else { while (d[p] && p < d.length) p++; p++; } out.pic = new Blob([d.subarray(p)], { type: type || 'image/jpeg' }); }
  }
  return out;
}
function mp4(b) {
  const out = {}, names = { '\xa9nam': 'title', '\xa9ART': 'artist', '\xa9alb': 'album' };
  const walk = (i, end) => { while (i + 8 <= end) { const n = big(b, i), k = tag(b, i + 4); if (n < 8 || i + n > end) return; if (['moov', 'udta', 'ilst'].includes(k)) walk(i + 8, i + n); else if (k === 'meta') walk(i + 12, i + n); else if (names[k]) out[names[k]] = new TextDecoder().decode(b.subarray(i + 24, i + n)).trim(); else if (k === 'covr') out.pic = new Blob([b.subarray(i + 24, i + n)]); i += n; } };
  walk(0, b.length); return out;
}
async function small(pic) { const i = await createImageBitmap(pic), c = document.createElement('canvas'), k = Math.min(1, 320 / Math.max(i.width, i.height)); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.82); }
export async function readSong(file) {
  let t = {};
  try { const head = new Uint8Array(await file.slice(0, 12).arrayBuffer()); if (tag(head, 0, 3) === 'ID3') t = id3(new Uint8Array(await file.slice(0, 10 + soft(head, 6)).arrayBuffer())); else if (tag(head, 4) === 'ftyp') t = mp4(new Uint8Array(await file.arrayBuffer())); } catch { /* the file name still says enough */ }
  const name = file.name.replace(/\.\w+$/, '').replace(/_/g, ' ').replace(/^\d{1,3}[\s.)-]+/, '').trim(), [a, ...r] = name.split(/\s+-\s+/);
  const length = await new Promise((ok) => { const x = new Audio(), u = URL.createObjectURL(file), done = (v) => { clearTimeout(late); URL.revokeObjectURL(u); ok(v); }, late = setTimeout(() => done(0), 4000); x.preload = 'metadata'; x.onloadedmetadata = () => done(Number.isFinite(x.duration) ? Math.round(x.duration) : 0); x.onerror = () => done(-1); x.src = u; });
  return { title: t.title || (r.length ? r.join(' - ') : name) || 'Song', artist: t.artist || (r.length ? a : ''), album: t.album, duration: length, art: t.pic ? await small(t.pic).catch(() => undefined) : undefined };
}
