// Stations that are missing from the public list, or that are easier to keep as a set. A link ending in #stations=socal saves the whole set.
const heart = (n) => `https://stream.revma.ihrhls.com/zc${n}`, triton = (n) => `https://playerservices.streamtheworld.com/api/livestream-redirect/${n}`, logo = (p) => `https://i.iheart.com/v3/re/assets.brands/${p}?ops=fit(400,400)`;
const make = (id, title, artist, urls, homepage, art) => ({ id: `radio|${id}`, kind: 'station', title, artist, homepage, art, sources: urls.map((url) => ({ type: 'audio', url, label: 'Live', full: true, live: true, hls: /\.m3u8$/.test(url) })) });
export const PACKS = { socal: { name: 'Southern California', stations: [
  make('kfi', 'KFI AM 640', 'Los Angeles · news and talk', [heart(177), `${heart(177)}/hls.m3u8`], 'https://kfiam640.iheart.com/', logo('7724e1260428f5b03568e97c0280f35c')),
  make('kday', '93.5 KDAY', 'Los Angeles · old school hip hop', [triton('KDAYFMAAC_SC'), triton('KDAYFMAAC.aac')], 'https://www.935kday.com/'),
  make('kggi', '99.1 KGGI', 'Riverside · hit music', [heart(209), `${heart(209)}/hls.m3u8`], 'https://991kggi.iheart.com/'),
  make('kpwr', 'Power 106', 'Los Angeles · hip hop', [triton('KPWRAAC.aac'), 'https://14943.live.streamtheworld.com/KPWRAAC.aac'], 'https://www.power106.com/', 'https://upload.wikimedia.org/wikipedia/en/8/81/KPWR_Los_Angeles_Power_106_FM_logo.jpg'),
  make('ktmq', 'Q103.3', 'Temecula · rock', [heart(5130), `${heart(5130)}/hls.m3u8`], 'https://q1033.iheart.com/', logo('63f9116c52398de39f539db6')),
  make('krth', 'K-Earth 101', 'Los Angeles · classic hits · KRTH', ['https://live.amperwave.net/direct/audacy-krthfmaac-imc', 'https://live.amperwave.net/manifest/audacy-krthfmaac-imc'], 'https://www.audacy.com/kearth101'),
] } };
const plain = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
export const packed = (q) => { const w = String(q).split(/[\s-]+/).map(plain).filter((x) => x && !/^(fm|am|radio|the)$/.test(x)); return w.join('').length < 2 ? [] : Object.values(PACKS).flatMap((p) => p.stations).filter((t) => w.every((x) => plain(`${t.title} ${t.artist} ${t.id}`).includes(x))); };
