// The 50 biggest songs of each year: Billboard's year-end ranking, as listed on Wikipedia (CC BY-SA). tools/years.py builds data/years.json.
import { trackId } from './sources.js';
const CDN = 'https://cdn-images.dzcdn.net/images/cover'; let data = null;
export const load = () => (data ||= fetch(new URL('../data/years.json', import.meta.url)).then((r) => (r.ok ? r.json() : Promise.reject(new Error('The hits did not load. Check your internet and try again.')))).catch((e) => { data = null; throw e; }));
// A song without a video on the artist's own channel is marked, never swapped for another one.
export const top = (d, year) => (d[year] || []).map(([title, artist, duration, pic, yt], n) => ({ id: trackId(artist, title), kind: 'song', title, artist, year, rank: n + 1, duration: duration || undefined, art: pic ? `${CDN}/${pic}/500x500-000000-80-0-0.jpg` : undefined, none: yt ? undefined : true, sources: yt ? [{ type: 'youtube', id: yt, label: 'YouTube', full: true }] : [] }));
