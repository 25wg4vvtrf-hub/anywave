// Genre names differ between services. This puts them into one set, so playlists don't split in two.
const RULES = [
  ['Gospel & Christian', /gospel|christian|worship|praise/], ['Kids', /\bkids\b|children|lullab/], ['Holiday', /christmas|holiday/],
  ['K-Pop & Asian', /k-?pop|j-?pop|c-?pop|asian|anime/], ['Afrobeats', /afro|amapiano|african/], ['Reggae & Dancehall', /reggae(?!t)|dancehall|ska\b|dub\b|soca/],
  ['Latin', /reggaeton|latin|salsa|bachata|cumbia|merengue|mexican|corrido|norte|banda|mariachi|ranchera|bolero|brazil|funk carioca|sertanejo|bossa/],
  ['R&B', /r ?(&|n|and) ?b|rnb|slow jam/], ['Soul & Funk', /soul|funk|motown|disco/], ['Hip-Hop & Rap', /hip.?hop|rap\b|trap|drill|phonk|boom bap|freestyle|type beat|\bbeats?\b/],
  ['Metal', /metal|deathcore|metalcore/], ['Country', /country|bluegrass|americana|honky/], ['Jazz', /jazz|swing|big band/], ['Blues', /blues/],
  ['Classical', /classical|opera|orchestra|baroque|piano/], ['Movies & Games', /film|soundtrack|score|game|musical/],
  ['Chill', /lo-?fi|chill|ambient|sleep|downtempo/], ['Dance & Electronic', /dance|electro|edm|house|techno|trance|dubstep|drum ?(&|n) ?bass|garage|synth|bass\b|jersey|club/],
  ['Alternative & Indie', /alternative|indie|emo|grunge|shoegaze|new wave/], ['Folk', /folk|singer.?songwriter|acoustic/], ['Rock', /rock|punk|hardcore/], ['India', /india|bollywood|punjabi|desi|tamil/], ['Pop', /pop/],
];
export const genreOf = (name) => { const s = String(name || '').toLowerCase(); return s ? RULES.find(([, re]) => re.test(s))?.[0] || '' : ''; };
export const OTHER = 'Everything else';
