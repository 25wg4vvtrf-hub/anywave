// What each music service allows an independent app to do, checked 1 January 2027.
// how: link (public profile), file (the person's own download), stations, radio, list (paste only). more: shown after "Something else".
export const platforms = [
  { id: 'spotify', name: 'Spotify', how: 'file', tag: 'In a minute, or bring every song', wait: 'usually within a few days', why: 'Spotify only lets small apps sign in five people, so this is the way that works for everyone.',
    steps: [{ text: 'Open Spotify’s privacy page and sign in there.', go: ['Open Spotify', 'https://www.spotify.com/account/privacy/'] }, { text: 'On that page, find “Download your data”. Keep “Account data” ticked and press “Request data”.' }, { text: 'Spotify sends you an email. Open it and press the button to confirm.' }] },
  { id: 'apple', name: 'Apple Music', how: 'file', tag: 'In a minute, or bring every song', wait: 'within about seven days', why: 'Apple only offers sign-in to apps that pay for its developer program, so this is the free way.',
    steps: [{ text: 'Open Apple’s privacy page and sign in there.', go: ['Open Apple', 'https://privacy.apple.com/'] }, { text: 'Press “Request a copy of your data”, tick “Apple Media Services information”, then press Continue until it is sent.' }] },
  { id: 'youtube', name: 'YouTube Music', how: 'file', tag: 'In a minute, or bring every song', wait: 'often the same day', why: 'This brings in what you listened to, which YouTube does not share with apps any other way.',
    steps: [{ text: 'Open Google Takeout and sign in there.', go: ['Open Google Takeout', 'https://takeout.google.com/'] }, { text: 'Press “Deselect all”. Then scroll down and tick only “YouTube and YouTube Music”.' }, { text: 'Press “Next step”, then “Create export”.' }] },
  { id: 'soundcloud', name: 'SoundCloud', how: 'link', tag: 'Paste one link, done', hint: 'Paste your link here', find: { text: 'In the SoundCloud app, tap your picture to open your profile, press Share, then Copy link. Paste it here and Anywave does the rest.', go: ['Open SoundCloud', 'https://soundcloud.com/'] } },
  { id: 'pandora', name: 'Pandora', how: 'stations', tag: 'Type your station names', why: 'Pandora does not let any other app into an account. Anywave makes its own version of each station instead, with that artist and music like it.' },
  { id: 'radio', name: 'Live radio', how: 'radio', tag: 'Find your station by name' },
  { id: 'amazon', name: 'Amazon Music', how: 'list', more: true, tag: 'Paste a list of songs', why: 'Amazon does not let apps like this one connect.' },
  { id: 'tidal', name: 'Tidal', how: 'list', more: true, tag: 'Paste a list of songs', why: 'Tidal does not let apps like this one connect.' },
  { id: 'deezer', name: 'Deezer', how: 'link', more: true, tag: 'Paste one link, done', hint: 'deezer.com/profile/…', find: { text: 'Need your link? Open your own profile on the Deezer website and copy the address at the top of the page.', go: ['Open Deezer', 'https://www.deezer.com/'] } },
  { id: 'iheart', name: 'iHeartRadio', how: 'radio', more: true, tag: 'Find your station by name' },
  { id: 'tunein', name: 'TuneIn', how: 'radio', more: true, tag: 'Find your station by name' },
  { id: 'other', name: 'Another app', how: 'list', more: true, tag: 'Paste a list of songs' },
];
