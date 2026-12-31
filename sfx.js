// Notta sound effects: suara "Notta!" di loading screen + bunyi imut saat tombol dipencet.
(() => {
  const BASE = './sfx/';
  const FILES = {
    splash: 'notta-splash.mp3',
    tap: 'notta-tap.mp3',
    pill: 'notta-pill.mp3',
    open: 'notta-open.mp3',
    close: 'notta-close.mp3',
    success: 'notta-success.mp3',
    notif: 'notta-notif.mp3',
  };
  const VOLUME = { splash: 0.9, tap: 0.5, pill: 0.4, open: 0.5, close: 0.4, success: 0.55, notif: 0.5 };
  const MUTE_KEY = 'notta_sfx_muted';

  let muted = localStorage.getItem(MUTE_KEY) === '1';
  let ctx = null;
  const buffers = {};
  const loading = {};

  const getCtx = () => {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    return ctx;
  };

  const load = (name) => {
    if (buffers[name]) return Promise.resolve(buffers[name]);
    if (loading[name]) return loading[name];
    const c = getCtx();
    if (!c) return Promise.resolve(null);
    loading[name] = fetch(BASE + FILES[name])
      .then((r) => r.arrayBuffer())
      .then((ab) => new Promise((res, rej) => c.decodeAudioData(ab, res, rej)))
      .then((buf) => (buffers[name] = buf))
      .catch(() => null);
    return loading[name];
  };

  let lastPlay = 0;
  const play = async (name) => {
    if (muted || !FILES[name]) return false;
    const now = performance.now();
    if (name !== 'splash' && now - lastPlay < 60) return false;
    lastPlay = now;
    const c = getCtx();
    if (!c) return false;
    if (c.state === 'suspended') {
      try { await c.resume(); } catch { return false; }
    }
    if (c.state !== 'running') return false;
    const buf = await load(name);
    if (!buf) return false;
    const src = c.createBufferSource();
    const gain = c.createGain();
    gain.gain.value = VOLUME[name] ?? 0.5;
    src.buffer = buf;
    src.connect(gain).connect(c.destination);
    src.start();
    return true;
  };

  // Preload semua suara kecil di latar.
  Object.keys(FILES).forEach((n) => load(n));

  // ===== Suara "Notta!" di loading screen =====
  // Browser sering memblokir suara sebelum pengguna mengetuk layar.
  // Coba putar langsung; kalau diblokir, putar di ketukan pertama selama splash masih tampil.
  let splashPlayed = false;
  const splashVisible = () => {
    const s = document.getElementById('appSplash');
    return s && s.style.display !== 'none' && !s.classList.contains('hide');
  };
  const trySplash = async () => {
    if (splashPlayed) return;
    if (await play('splash')) splashPlayed = true;
  };
  trySplash();
  const firstGesture = () => {
    if (!splashPlayed && splashVisible()) trySplash();
    else splashPlayed = true;
    window.removeEventListener('pointerdown', firstGesture, true);
  };
  window.addEventListener('pointerdown', firstGesture, true);

  // Putar lagi saat splash muncul kembali (balik dari aplikasi lain).
  const splashEl = document.getElementById('appSplash');
  if (splashEl) {
    new MutationObserver(() => {
      if (splashEl.classList.contains('playing') && splashVisible() && ctx && ctx.state === 'running') {
        play('splash');
      }
    }).observe(splashEl, { attributes: true, attributeFilter: ['class', 'style'] });
  }

  // ===== Bunyi tombol (event delegation) =====
  const RULES = [
    ['#btnSoundToggle', null],
    ['#btnCloseModal, .modal-close', 'close'],
    ['#fabMainBtn, #btnOpenQuickAdd, #btnOpenProfile, #btnPushNotify, #btnOpenCoupleSpace', 'open'],
    ['.subnav-pill, .market-cat-chip, .mood-chip, .theme-dot, .conv-pill', 'pill'],
    ['button[type="submit"], .btn-primary, .btn-rose', 'success'],
    ['.nav-btn, .mnav-btn, .quick-tile, .home-showcase-grid > *, [data-goto], [data-goto-market], .fab-menu-list button, .btn, .btn-circle, .link-btn', 'tap'],
  ];
  document.addEventListener('click', (e) => {
    for (const [sel, sound] of RULES) {
      if (e.target.closest(sel)) {
        if (sound) play(sound);
        return;
      }
    }
  }, true);

  // ===== Bunyi notif saat toast muncul & tutup modal lewat latar =====
  const toast = document.getElementById('toast');
  if (toast) {
    new MutationObserver(() => {
      if (!toast.classList.contains('hidden')) play('notif');
    }).observe(toast, { attributes: true, attributeFilter: ['class'], childList: true });
  }

  // ===== Tombol mute / unmute =====
  const ICON_ON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>';
  const ICON_OFF = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m22 9-6 6M16 9l6 6"/></svg>';
  const renderToggle = () => {
    const b = document.getElementById('btnSoundToggle');
    if (!b) return;
    b.innerHTML = muted ? ICON_OFF : ICON_ON;
    b.title = muted ? 'Suara Notta mati (ketuk untuk nyalakan)' : 'Suara Notta nyala (ketuk untuk matikan)';
    b.setAttribute('aria-label', b.title);
    b.classList.toggle('is-muted', muted);
  };
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#btnSoundToggle')) return;
    muted = !muted;
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    renderToggle();
    if (!muted) play('success');
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', renderToggle);
  else renderToggle();

  window.nottaSfx = { play, isMuted: () => muted };
})();
