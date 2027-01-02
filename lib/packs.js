// Stations that are missing from the public list, or that are easier to keep as a set. A link ending in #stations=socal saves the whole set.
const heart = (n) => `https://stream.revma.ihrhls.com/zc${n}`, triton = (n) => `https://playerservices.streamtheworld.com/api/livestream-redirect/${n}`, logo = (p) => `https://i.iheart.com/v3/re/assets.brands/${p}?ops=fit(400,400)`;
const make = (id, title, artist, urls, homepage, art) => ({ id: `radio|${id}`, kind: 'station', title, artist, homepage, art, sources: urls.map((url) => ({ type: 'audio', url, label: 'Live', full: true, live: true, hls: /\.m3u8$/.test(url) })) });
export const PACKS = { socal: { name: 'Southern California', stations: [
  make('kfi', 'KFI AM 640', 'Los Angeles · news and talk', [heart(177), `${heart(177)}/hls.m3u8`], 'https://kfiam640.iheart.com/', logo('7724e1260428f5b03568e97c0280f35c')),
  make('kday', '93.5 KDAY', 'Los Angeles · old school hip hop', [triton('KDAYFMAAC_SC'), triton('KDAYFMAAC.aac')], 'https://www.935kday.com/'),
  make('kggi', '99.1 KGGI', 'Riverside · hit music', [heart(209), `${heart(209)}/hls.m3u8`], 'https://991kggi.iheart.com/'),
  make('kpwr', 'Power 106', 'Los Angeles · hip hop', [triton('KPWRAAC.aac'), 'https://14943.live.streamtheworld.com/KPWRAAC.aac'], 'https://www.power106.com/', 'https://upload.wikimedia.org/wikipedia/en/8/81/KPWR_Los_Angeles_Power_106_FM_logo.jpg'),
  make('ktmq', 'Q103.3', 'Temecula · rock', [heart(5130), `${heart(5130)}/hls.m3u8`], 'https://q1033.iheart.com/', logo('63f9116c52398de39f539db6')),
  make('krth', 'K-Earth 101', 'Los Angeles · classic hits · KRTH 101.1', ['https://live.amperwave.net/direct/audacy-krthfmaac-imc', 'https://live.amperwave.net/manifest/audacy-krthfmaac-imc'], 'https://www.audacy.com/kearth101'),
] } };
const plain = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
export const packed = (q) => { const w = String(q).split(/[\s-]+/).map(plain).filter((x) => x && !/^(fm|am|radio|the)$/.test(x)); return w.join('').length < 2 ? [] : Object.values(PACKS).flatMap((p) => p.stations).filter((t) => w.every((x) => plain(`${t.title} ${t.artist} ${t.id}`).includes(x))); };
// Stations paid for by listeners or the public, with no commercials between songs. kinds: the ids in data/catalog.json they suit.
const soma = (f, h = 'ice6') => [h, 'ice6', 'ice4', 'ice2'].filter((x, i, l) => l.indexOf(x) === i).map((x) => `https://${x}.somafm.com/${f}-128-mp3`), fip = (n) => [`https://icecast.radiofrance.fr/${n}-hifi.aac`, `https://stream.radiofrance.fr/${n}/${n}_hifi.m3u8?id=radiofrance`], rf = (id) => `https://www.radiofrance.fr/pikapi/images/${id}/2048`;
export const FREE = [
  [['hip-hop'], 'fiphiphop', 'FIP Hip-Hop', 'Hip hop, old and new', fip('fiphiphop'), rf('5c52d959-7ea2-4c9e-b298-5aab893a9b86')],
  [['r-b', 'hip-hop'], 'fipgroove', 'FIP Groove', 'Soul, funk and R&B', fip('fipgroove'), rf('95cf76c3-26bc-404e-be1c-b81666188c3f')],
  [['pop'], 'fippop', 'FIP Pop', 'Pop, old and new', fip('fippop'), rf('867b3aac-d06c-4f79-85a3-fc1565526889')],
  [['rock'], 'rprock', 'Radio Paradise Rock', 'Rock', ['https://stream.radioparadise.com/rock-320', 'https://stream.radioparadise.com/rock-64', 'https://stream.radioparadise.com/rock-flac'], 'https://radioparadise.com/apple-touch-icon.png'],
  [['country'], 'bootliquor', 'Boot Liquor', 'Country and Americana', ['https://ice6.somafm.com/bootliquor-320-mp3', 'https://ice6.somafm.com/bootliquor-128-aac'], 'https://somafm.com/img3/bootliquor-400.jpg'],
  [['soul-and-motown', 'oldies', 'r-b'], '7soul', 'Seven Inch Soul', 'Soul from the original 45s', soma('7soul', 'ice2'), 'https://somafm.com/img3/7soul-400.jpg'],
  [['70s-and-80s', 'rock'], 'seventies', 'Left Coast 70s', 'Mellow 70s rock', soma('seventies'), 'https://somafm.com/img3/seventies400.jpg'],
  [['70s-and-80s', 'pop'], 'u80s', 'Underground 80s', '80s new wave and synth pop', soma('u80s'), 'https://somafm.com/img3/u80s-400.png'],
  [['oldies', 'jazz'], 'illstreet', 'Illinois Street Lounge', 'Classic lounge and easy listening', soma('illstreet'), 'https://somafm.com/img3/illstreet-400.jpg'],
  [['gospel'], 'klove', 'K-LOVE', 'Christian hits', ['https://maestro.emfcdn.com/stream_for/k-love/airable/aac', 'https://maestro.emfcdn.com/stream_for/k-love/tunein'], undefined],
  [['latin'], 'bossa', 'Bossa Beyond', 'Bossa nova and samba from Brazil', ['https://ice5.somafm.com/bossa-256-mp3', 'https://ice6.somafm.com/bossa-128-aac'], 'https://somafm.com/logos/400/bossa-400.jpg'],
  [['dance'], 'fipelectro', 'FIP Electro', 'Dance and electronic', fip('fipelectro'), rf('bf85964f-395a-4e6a-beb4-6cc0590d20bb')],
  [['dance'], 'beatblender', 'Beat Blender', 'Deep house and downtempo', soma('beatblender', 'ice4'), 'https://somafm.com/img3/beatblender-400.jpg'],
  [['jazz'], 'fipjazz', 'FIP Jazz', 'Jazz', fip('fipjazz'), rf('2de59c50-9912-401e-9d1f-95a2f0b66567')],
  [['classical'], 'pianozen', 'France Musique Piano Zen', 'Calm piano', ['https://icecast.radiofrance.fr/francemusiquepianozen-hifi.aac'], undefined],
  [['pop', 'rock', 'kids'], 'rpmain', 'Radio Paradise', 'A bit of everything, picked by people', ['https://stream.radioparadise.com/aac-320', 'https://stream.radioparadise.com/aac-64'], 'https://radioparadise.com/apple-touch-icon.png'],
].map(([kinds, id, title, artist, urls, art]) => ({ ...make(id, title, artist, urls, undefined, art), kinds, free: true }));
