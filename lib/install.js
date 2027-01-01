// Keeping Anywave as an app: which device this is, what to press there, and the browser's own install button where it has one.
const A = (d) => `<path d="${d}"/>`, DOTS = A('M5 12h.01M12 12h.01M19 12h.01'), DOTS3 = A('M12 5h.01M12 12h.01M12 19h.01'), SHARE = A('M12 15V3.500M8 7l4-3.500L16 7M8 10.500H5.500v10h13v-10H16'), ADD = A('M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zM12 8.500v7M8.500 12h7'), DOWN = A('M4 5h16v11H4zM9 20h6M12 7.500v6M9.500 11l2.500 2.500 2.500-2.500'), CHECK = A('M5 12.500l4.500 4.500L19 7.500'), OPEN = A('M14 4h6v6M20 4l-9 9M18 14v6H4V6h6');
export function device(n = navigator) {
  const ua = n.userAgent, ios = /iPhone|iPod/.test(ua) ? 'iPhone' : /iPad/.test(ua) || (/Macintosh/.test(ua) && n.maxTouchPoints > 1) ? 'iPad' : '', inside = /FBAN|FBAV|Instagram|Snapchat|TikTok|musical_ly|BytedanceWebview|Line\/|; wv\)/i.test(ua);
  const add = [[ADD, 'Scroll down and tap “Add to Home Screen”'], [CHECK, 'Tap “Add”. Done!']];
  if (ios && inside) return { name: ios, ios: true, steps: [[DOTS, 'Tap the menu dots on this page'], [OPEN, 'Tap “Open in Safari” or “Open in browser”'], [DOWN, 'Tap “Get the app” again there']] };
  if (ios && /CriOS|EdgiOS|FxiOS/.test(ua)) return { name: ios, ios: true, steps: [[SHARE, 'Tap this share button, next to the address or in the menu'], ...add] };
  if (ios === 'iPad') return { name: ios, ios: true, steps: [[SHARE, 'Tap this share button at the top'], ...add] };
  if (ios) return { name: ios, ios: true, steps: [...(Number(ua.match(/Version\/(\d+)/)?.[1]) >= 26 ? [[DOTS, 'Tap the three dots next to the address, at the bottom'], [SHARE, 'Tap “Share”']] : [[SHARE, 'Tap this share button at the bottom']]), ...add] };
  if (/SamsungBrowser/.test(ua)) return { name: 'phone', prompts: true, steps: [[A('M5 7h14M5 12h14M5 17h14'), 'Tap the three lines at the bottom of the screen'], [ADD, 'Tap “Add to” or “Add page to”, then “Home screen”'], [CHECK, 'Tap “Add” or “Install”. Done!']] };
  if (/Android/.test(ua)) return inside ? { name: 'phone', steps: [[DOTS3, 'Tap the three dots at the top'], [OPEN, 'Tap “Open in Chrome” or “Open in browser”'], [DOWN, 'Tap “Get the app” again there']] } : { name: 'phone', prompts: !/Firefox/.test(ua), steps: [[DOTS3, 'Tap the three dots at the corner of the screen'], [DOWN, 'Tap “Add to Home screen” or “Install app”'], [CHECK, 'Tap “Install”. Done!']] };
  if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Firefox/.test(ua)) return { name: 'Mac', steps: [[SHARE, 'Press the share button at the top of Safari'], [ADD, 'Press “Add to Dock”'], [CHECK, 'Press “Add”. Done!']] };
  if (/Firefox/.test(ua)) return { name: 'computer', steps: [[OPEN, 'Open this page in Chrome or Edge'], [DOWN, 'Press “Get the app” again there']] };
  return { name: 'computer', prompts: true, steps: [[DOWN, 'Press the small install picture at the right end of the address bar, at the top'], [CHECK, 'Press “Install”. Done!']] };
}
// On a computer the open app can stay on the bar at the bottom of the screen.
export function pinSteps(n = navigator) {
  const ua = n.userAgent, look = A('M4 4h16v16H4zM4 16h16M8 18h.1');
  if (/Windows/.test(ua)) return { where: 'bar at the bottom', steps: [[look, 'Find the Anywave picture on the bar at the bottom of your screen'], [A('M12 3a6 6 0 0 1 6 6v6a6 6 0 0 1-12 0V9a6 6 0 0 1 6-6zM12 3v7h6'), 'Click it with the right mouse button'], [CHECK, 'Press “Pin to taskbar”. Done!']] };
  if (/Macintosh/.test(ua) && !(n.maxTouchPoints > 1)) return { where: 'Dock', steps: [[look, 'Find the Anywave picture in the Dock'], [A('M12 3a6 6 0 0 1 6 6v6a6 6 0 0 1-12 0V9a6 6 0 0 1 6-6zM12 3v7h6'), 'Hold the control key and click it'], [CHECK, 'Press “Options”, then “Keep in Dock”. Done!']] };
  return null;
}
export const inApp = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let offer = null; const waiting = new Set();
// The browser hands over its install button once someone has been here for about half a minute.
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); offer = e; waiting.forEach((f) => f()); });
export const ready = () => !!offer;
export const whenReady = (f) => { waiting.add(f); return () => waiting.delete(f); };
export async function install() { const e = offer; if (!e) return null; offer = null; e.prompt(); return (await e.userChoice).outcome === 'accepted'; }
