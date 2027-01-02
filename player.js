// One set of controls over four kinds of player: YouTube, SoundCloud, Vimeo and plain audio.
const scripts = {};
const script = (src) => (scripts[src] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete scripts[src]; no(new Error('blocked')); }; document.head.append(s); }));
let ytWait = null;
export const ytReady = () => (ytWait ||= (async () => { if (window.YT?.Player) return; const p = new Promise((ok) => { window.onYouTubeIframeAPIReady = ok; }); await script('https://www.youtube.com/iframe_api'); if (!window.YT?.Player) await p; })().catch((e) => { ytWait = null; throw e; }));

export function makePlayer(box, on) {
  let cur = null, run = 0, volume = 80, yt = null;
  // Plain sound (radio, free songs) goes on behind other apps and games and with the phone locked, and can go to a TV by AirPlay.
  const audio = new Audio(); audio.setAttribute('x-webkit-airplay', 'allow'); audio.hidden = true; document.body.append(audio);
  const tv = (e) => on.tv?.(e.availability === 'available' && !!audio.webkitShowPlaybackTargetPicker); audio.addEventListener('webkitplaybacktargetavailabilitychanged', tv);

  const kinds = {
    async audio(src, live, art) {
      box.replaceChildren(art);
      // Some stations send their sound in small parts, which most browsers need help with.
      let hls = null;
      if (src.hls && !audio.canPlayType('application/vnd.apple.mpegurl')) { const { default: Hls } = await import('./lib/hls.js'); if (!live()) return; hls = new Hls({ enableWorker: false }); hls.on(Hls.Events.ERROR, (_, d) => { if (d.fatal && live()) on.fail(); }); hls.loadSource(src.url); hls.attachMedia(audio); } else audio.src = src.url;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older phones */ }
      const plain = !hls; let rested = false;
      audio.volume = volume / 100;
      audio.onplay = () => live() && on.state(true); audio.onpause = () => { if (live()) { rested = true; on.state(false); } };
      audio.onended = () => live() && on.end(); audio.onerror = () => live() && on.fail();
      audio.ontimeupdate = () => live() && on.time(audio.currentTime, audio.duration || 0);
      // After a pause, live radio is opened afresh: it joins what is on now, and iPhones stay silent otherwise.
      cur = { play: () => { if (src.live && rested && plain) audio.src = src.url; rested = false; return audio.play().catch((e) => { if (live() && e.name === 'NotAllowedError') on.tap(); }); }, pause: () => audio.pause(), seek: (s) => { audio.currentTime = s; }, vol: (v) => { audio.volume = v / 100; }, stop: () => { hls?.destroy(); audio.pause(); audio.removeAttribute('src'); audio.load(); } };
      cur.play();
    },
    // One YouTube player is kept from song to song. Phones let it go on to the next song by itself that way.
    async youtube(src, live) {
      await ytReady(); if (!live()) return;
      if (yt?.ready && box.contains(yt.p.getIframe())) { yt.live = live; yt.p.loadVideoById(src.id); yt.p.setVolume(volume); cur = yt.ctl; return; }
      const el = document.createElement('div'); box.replaceChildren(el);
      const me = yt = { live, ready: false }, now = () => yt === me && me.live();
      const p = me.p = new window.YT.Player(el, {
        width: '100%', height: '100%', videoId: src.id, playerVars: { autoplay: 1, playsinline: 1, rel: 0, origin: location.origin },
        events: {
          onReady: () => { if (yt !== me) return; me.ready = true; if (!now()) return; p.setVolume(volume); p.playVideo(); },
          onStateChange: (e) => { if (!now()) return; if (e.data === 0) on.end(); else if (e.data === 1) on.state(true); else if (e.data === 2) on.state(false); },
          onError: () => now() && on.fail(), onAutoplayBlocked: () => now() && on.tap(),
        },
      });
      const timer = setInterval(() => me.ready && now() && on.time(p.getCurrentTime?.() || 0, p.getDuration?.() || 0), 400);
      me.ctl = cur = { yt: true, play: () => p.playVideo?.(), pause: () => p.pauseVideo?.(), seek: (s) => p.seekTo?.(s, true), vol: (v) => p.setVolume?.(v), stop: () => { clearInterval(timer); if (yt === me) yt = null; try { p.destroy?.(); } catch { /* already gone */ } } };
    },
    async soundcloud(src, live) {
      await script('https://w.soundcloud.com/player/api.js'); if (!live()) return;
      const f = frame(`https://w.soundcloud.com/player/?${new URLSearchParams({ url: src.url, auto_play: 'true', visual: 'true', hide_related: 'true', show_comments: 'false' })}`);
      box.replaceChildren(f);
      const w = window.SC.Widget(f), E = window.SC.Widget.Events; let dur = 0;
      w.bind(E.READY, () => { if (!live()) return; w.setVolume(volume); w.getDuration((d) => { dur = d / 1000; }); w.play(); });
      w.bind(E.PLAY, () => { if (live()) { on.state(true); w.getDuration((d) => { dur = d / 1000; }); } });
      w.bind(E.PAUSE, () => live() && on.state(false)); w.bind(E.FINISH, () => live() && on.end()); w.bind(E.ERROR, () => live() && on.fail());
      w.bind(E.PLAY_PROGRESS, (e) => live() && on.time(e.currentPosition / 1000, dur));
      cur = { play: () => w.play(), pause: () => w.pause(), seek: (s) => w.seekTo(s * 1000), vol: (v) => w.setVolume(v), stop() {} };
    },
    async vimeo(src, live) {
      await script('https://player.vimeo.com/api/player.js'); if (!live()) return;
      const f = frame(`https://player.vimeo.com/video/${encodeURIComponent(src.id)}?autoplay=1`); box.replaceChildren(f);
      const p = new window.Vimeo.Player(f);
      p.on('play', () => live() && on.state(true)); p.on('pause', () => live() && on.state(false)); p.on('ended', () => live() && on.end());
      p.on('error', () => live() && on.fail()); p.on('timeupdate', (e) => live() && on.time(e.seconds, e.duration));
      p.setVolume(volume / 100).catch(() => {});
      cur = { play: () => p.play().catch(() => live() && on.tap()), pause: () => p.pause(), seek: (s) => p.setCurrentTime(s), vol: (v) => p.setVolume(v / 100), stop() {} };
    },
  };
  return {
    async load(src, art) {
      const id = ++run, live = () => id === run;
      if (!(cur?.yt && src.type === 'youtube')) { cur?.stop(); cur = null; }
      try { await kinds[src.type](src, live, art); } catch { if (live()) on.fail(); }
    },
    stop() { run++; cur?.stop(); cur = null; box.replaceChildren(); },
    // Between two songs: quiet, but a YouTube player stays where it is.
    hush() { run++; if (cur?.yt) { cur.pause(); return true; } cur?.stop(); cur = null; return false; },
    play: () => cur?.play(), pause: () => cur?.pause(), seek: (s) => cur?.seek(s),
    volume: (v) => { volume = v; cur?.vol(v); },
    tv: () => audio.webkitShowPlaybackTargetPicker?.(),
  };
}
const frame = (src) => { const f = document.createElement('iframe'); f.src = src; f.allow = 'autoplay; encrypted-media; fullscreen'; f.title = 'Player'; return f; };

// Read a public SoundCloud list (likes, uploads or a playlist) through SoundCloud's own player. No account keys needed.
// The player loads a long list in parts, and only when it gets near the end, so this steps to the end until nothing new comes.
export async function readSoundCloud(url, { all = false, progress = () => {} } = {}) {
  await script('https://w.soundcloud.com/player/api.js');
  const f = frame(`https://w.soundcloud.com/player/?${new URLSearchParams({ url, auto_play: 'false' })}`);
  f.style.cssText = 'position:fixed;left:-900px;width:400px;height:400px'; f.ariaHidden = 'true'; f.tabIndex = -1;
  document.body.append(f);
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const limit = (p, ms, why) => Promise.race([p, wait(ms).then(() => { throw new Error(why); })]);
  try {
    const w = window.SC.Widget(f), E = window.SC.Widget.Events;
    const read = () => limit(new Promise((ok) => w.getSounds((l) => ok(l || []))), 8000, 'timeout');
    await limit(new Promise((ok, no) => { w.bind(E.READY, ok); w.bind(E.ERROR, () => no(new Error('private'))); }), 15000, 'timeout');
    let list = await read(); progress(list.length);
    if (!all) return list;
    w.setVolume(0);
    w.bind(E.PLAY, () => w.pause());
    for (let quiet = 0, round = 0; quiet < 2 && round < 120 && list.length; round++) {
      w.skip(list.length - 1);
      let more = list;
      for (let i = 0; i < 8 && more.length <= list.length; i++) { await wait(500); more = await read(); }
      quiet = more.length > list.length ? 0 : quiet + 1;
      if (more.length > list.length) { list = more; progress(list.length); }
    }
    return list;
  } finally { f.remove(); }
}
