// "Sign in with Google". Google shows its own window; this page only gets a one-hour pass to read YouTube.
import { GOOGLE_CLIENT_ID } from '../config.js';
let pass = null;
export const token = () => (pass && pass.until > Date.now() ? pass.value : '');
export async function signIn() {
  if (token()) return token();
  if (!window.google?.accounts?.oauth2) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.onload = ok; s.onerror = () => no(new Error('Google’s sign-in did not load. An ad blocker may be stopping it.')); document.head.append(s); });
  return new Promise((ok, no) => {
    window.google.accounts.oauth2.initTokenClient({ client_id: GOOGLE_CLIENT_ID, scope: 'https://www.googleapis.com/auth/youtube.readonly',
      callback: (r) => { if (!r.access_token) return no(new Error('Google did not finish the sign-in.')); pass = { value: r.access_token, until: Date.now() + (r.expires_in - 60) * 1000 }; ok(pass.value); },
      error_callback: () => no(new Error('The Google window was closed before you finished.')) }).requestAccessToken();
  });
}
export const signOut = () => { if (token()) window.google?.accounts?.oauth2?.revoke(pass.value, () => {}); pass = null; };
