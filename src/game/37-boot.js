/* =========================================================================
   BOOT
   ========================================================================= */
/* quick test hook: load the page with ?test in the URL and it skips the lobby
   and the What's New popup, dropping you straight into a match. flip the
   constant to true to make it always do that while testing. */
const TEST_QUICK_START = /[?&]test\b/.test(location.search);

function boot() {
  window.__sfBooted = true;
  // The watchdog (js/boot.js) says CANNOT CONNECT after nine seconds without
  // a boot. On a slow first load — the Quest's browser, a thin laptop — the
  // module can arrive after that and boot fine: the late boot takes the error
  // down again instead of leaving it over a working game.
  const bootErrEl = document.getElementById('bootError');
  if (bootErrEl) bootErrEl.classList.add('hide');
  wireAccountUI();
  // No sign-in, no items: guests get the default outfit only. A saved login
  // keeps everything on screen until the sign-in settles.
  if (!accountSaved()) applyGuestLimits();
  buildHotbarDOM();
  setBotCount(state.botsWanted);
  setMode(state.mode);
  // the menu backdrop is the island the next match will play on
  buildTerrain(mapTheme());
  paintTerrain(mapTheme());
  buildMinimapBase(mapTheme());
  populateWorld();
  resetStorm();
  resetRoll();
  refreshHotbar();
  if (pocketIconEl) pocketIconEl.innerHTML = GUN_ICONS.shockwave;
  refreshWallet();
  refreshRank();
  renderMods();
  renderOpts();
  applyOpts();
  renderKeybinds();
  // the version chip and the notes stamp are written here at boot, not only
  // when the card first opens: a returning player never sees that card
  setVersionUI();
  renderControlHints();
  renderAdmin();
  renderCompetitive();
  renderContracts();
  // the lobby opens on what you queued last time: the mode and the size — or on
  // the mode the launcher sent with this launch, which wins for this start only
  if (profile.botsWanted) setBotCount(profile.botsWanted);
  const launchMode = new URLSearchParams(location.search).get('mode') || '';
  if (MODE_KEYS.indexOf(launchMode) >= 0) {
    setMode(launchMode);
  } else if (profile.lastMode && MODE_KEYS.indexOf(profile.lastMode) >= 0 && !partyInParty()) {
    setMode(profile.lastMode);
  }
  state.mods = Object.assign({}, profile.mods || {});
  // The launcher's Store page is this page in an iframe: its #shop picks the
  // panel to open, after the boot's own play tab.
  const LAUNCHER_PANEL = String(location.hash || '').replace(/^#/, '').split('&')[0];
  const LAUNCHER_PANELS = ['locker', 'sprites', 'shop', 'pass', 'comp', 'mp', 'settings', 'admin'];
  // the admin panel is a tester's room: a launcher hash of #admin falls back
  // to the play room for every other account
  if (document.body.classList.contains('launcherShell') && LAUNCHER_PANELS.indexOf(LAUNCHER_PANEL) >= 0 && (LAUNCHER_PANEL !== 'admin' || admin.account)) switchTab(LAUNCHER_PANEL);
  else switchTab('play');
  showLoading();

  // The loading screen has to come down: the asset pass is guaranteed to settle
  // on its own, and this is the belt-and-braces call in case anything in the
  // boot sequence below hangs before it gets there.
  let booted = false;
  function finishBoot() {
    if (booted) return;
    booted = true;
    try { applyTextures(); } catch (e) { /* ignore */ }
    assets.ready = true;
    // the VR card's ENTER VR wakes up once the island is in (62-webxr.js)
    if (typeof vrRefreshUi === 'function') vrRefreshUi();
    // Shader compile used to block the loading screen. Let it compile behind it.
    setTimeout(() => { try { renderer.compile(scene, camera); } catch (e) { /* ignore */ } }, 40);
    // The notice goes up over the loading screen itself, so the lobby is never
    // painted first and then covered by it. It comes before the gate, the sprite
    // pick or the lobby on every cold start, and holds the screen for five
    // seconds.
    const afterNotice = () => {
      hideLoading();
      /* A first launch is shown how to play before anything else asks it for
         anything: the card goes up here, and the profile remembers it so it
         never comes back. Every launch after it falls straight through. */
      tutorialGate(() => {
        if (seasonIsClosed()) {
          showSeasonClosed();
        } else if (pendingStart) {
          pendingStart = false;
          // a pending CONTINUE RUN drops into its invasion; anything else is
          // the ordinary deploy
          startPendingMatch();
        } else if (TEST_QUICK_START) {
          startMatch();
        } else if (!profile.spritePicked) {
          openSpritePick(() => showWhatsNew());
        } else {
          showWhatsNew();
        }
      });
    };
    // The launcher's Store page runs this page in an iframe: the notice and
    // the notes card would sit over the shop, so the boot goes straight to it.
    if (document.body.classList.contains('launcherShell')) {
      hideLoading();
      if (seasonIsClosed()) showSeasonClosed();
      else showWhatsNew();
    } else {
      showSafetyNotice(afterNotice);
    }
    accountBoot();
    // a load that finds the old season's profile renewed the pass and the
    // ranks: say it once, and only on that load
    if (passRenewedThisLoad) {
      passRenewedThisLoad = false;
      toast('SEASON ' + VERSION.season + ' BEGINS · THE PASS HAS RENEWED', 'sub');
    }
    lastT = performance.now();
    // three's own loop: window frames flat, the headset's frames while a
    // WebXR session is presenting (62-webxr.js). vrLoop keeps the loop alive
    // if one frame throws — a throw inside the callback stops three's loop.
    renderer.setAnimationLoop(typeof vrLoop === 'function' ? vrLoop : animate);
  }

  loadAssets().then(function () {
    return (typeof webArtWait === 'function') ? webArtWait() : null;
  }).then(finishBoot);
  setTimeout(finishBoot, 12000);
}
/* ---------------- message of the day ----------------
   The Gist URL below is shared by every player: editing that Gist and pressing
   Update changes the card for everyone, no new build needed. If the fetch
   fails, the game falls back to MOTD_DEFAULT (or the last message it fetched).
   Keep the URL on the revision-less /raw/ form, or edits will not show.
   Schema: { id, tag, title, body, link, linkText, minVersion, maxVersion }. */
const MOTD_URL = 'https://gist.githubusercontent.com/cannon164524/53e30ebd0b724394a72dd6729b454936/raw/announcement.json';
const MOTD_DEFAULT = {
  id: 's12-the-rift-age',
  tag: 'MESSAGE OF THE DAY',
  title: 'SEASON 12 · THE RIFT AGE',
  body: 'The rift gates tore wider. Three of them are named portal places now — THE RIFTMOUTH, GLASSEYE and SPLITRIM — each with a rift zone that rolls its loot twice and a portal chest. Once the first storm ring closes, the sky tears open on its own clock: six tears inside the safe ring, each spilling a rare gun, and everything inside the ring rolled twice while it lasts. A new mode, RIFT RUSH, races the gates from the shore to the summit.',
  link: ''
};
const MOTD_CACHE_KEY = 'stormfall.motd.last';
const MOTD_DISMISS_KEY = 'stormfall.motd.dismissed';

function motdVersionCmp(a, b) {
  // read the leading digits of each segment, so a suffix never turns a number NaN
  const parts = (v) => String(v || '0').split('.').map((s) => parseInt(s, 10) || 0);
  const pa = parts(a);
  const pb = parts(b);
  for (let i = 0; i < 3; i++) {
    const x = pa[i] || 0, y = pb[i] || 0;
    if (x !== y) return x - y;
  }
  return 0;
}

function motdShow(data) {
  const card = document.getElementById('motd');
  if (!card) return;
  if (!data || typeof data !== 'object') return;
  const title = String(data.title || '').slice(0, 90);
  const body = String(data.body || '').slice(0, 600);
  if (!title && !body) { card.classList.add('hide'); return; }
  const running = versionString();
  // only a message that belongs to this season is shown: the shared Gist carried
  // an older season's announcement, and a cached copy of it would outlive it
  const m = /^s(\d+)-/i.exec(String(data.id || ''));
  if (m && parseInt(m[1], 10) < VERSION.season) { card.classList.add('hide'); return; }
  if (data.minVersion && motdVersionCmp(running, data.minVersion) < 0) { card.classList.add('hide'); return; }
  if (data.maxVersion && motdVersionCmp(running, data.maxVersion) > 0) { card.classList.add('hide'); return; }
  const id = data.id === undefined || data.id === null ? '' : String(data.id);
  if (id) {
    try { if (localStorage.getItem(MOTD_DISMISS_KEY) === id) { card.classList.add('hide'); return; } } catch (e) { /* ignore */ }
  }

  const tagEl = document.getElementById('motdTag');
  const titleEl = document.getElementById('motdTitle');
  const bodyEl = document.getElementById('motdBody');
  const linkEl = document.getElementById('motdLink');
  if (tagEl) tagEl.textContent = String(data.tag || 'MESSAGE OF THE DAY').slice(0, 40);
  if (titleEl) titleEl.textContent = title;
  if (bodyEl) bodyEl.textContent = body;
  if (linkEl) {
    const href = String(data.link || '');
    if (/^https:\/\//i.test(href)) {
      linkEl.href = href;
      linkEl.textContent = String(data.linkText || 'OPEN LINK').slice(0, 40);
      linkEl.classList.remove('hide');
    } else {
      linkEl.classList.add('hide');
      linkEl.removeAttribute('href');
    }
  }
  card.dataset.id = id;
  card.classList.remove('hide');
}

async function loadMotd() {
  if (!MOTD_URL) {
    motdShow(MOTD_DEFAULT);
    return;
  }
  let data = MOTD_DEFAULT;
  try {
    const raw = localStorage.getItem(MOTD_CACHE_KEY);
    if (raw) data = JSON.parse(raw);
  } catch (e) { /* ignore */ }

  try {
    const base = MOTD_URL;
    const res = await fetch(base + (base.indexOf('?') >= 0 ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
    if (res.ok) {
      const parsed = JSON.parse(await res.text());
      if (parsed && typeof parsed === 'object') {
        data = parsed;
        try { localStorage.setItem(MOTD_CACHE_KEY, JSON.stringify(parsed)); } catch (e) { /* ignore */ }
      }
    }
  } catch (e) { /* offline: keep the last good message */ }

  motdShow(data);
}

const motdCloseEl = document.getElementById('motdClose');
if (motdCloseEl) motdCloseEl.addEventListener('click', () => {
  const card = document.getElementById('motd');
  if (!card) return;
  const id = card.dataset.id || '';
  if (id) { try { localStorage.setItem(MOTD_DISMISS_KEY, id); } catch (e) { /* ignore */ } }
  card.classList.add('hide');
});

/* ---------------- weapon stats from the shared Gist ----------------
   The Gist's weapons.json overrides only the numbers it names, so a buff or
   nerf is one edit and no new build. Shape: { "rail": { "dmg": 100 }, ... }.
   Each gun also carries its own switches: "disabled": true hides it everywhere,
   "disabled": false releases one that is in no pool, and "startingWeapon": true
   puts it in the spawn loadout (five slots). Missing weapons and fields keep
   the values in WEAPONS. */
const WEAPON_STATS_URL = 'https://gist.githubusercontent.com/cannon164524/53e30ebd0b724394a72dd6729b454936/raw/weapons.json';
const WEAPON_STATS_CACHE = 'stormfall.weapons.remote';
const WEAPON_TUNABLE = {
  dmg: [1, 500],
  rpm: [10, 1200],
  mag: [1, 200],
  reload: [0.2, 12],
  spread: [0, 0.2],
  ads: [0, 0.2],
  pellets: [1, 40],
  hs: [1, 6],
  range: [10, 900],
  bulletSpeed: [50, 2000],
  burst: [1, 12],
  scopedFov: [10, 90],
  siphon: [0, 50],
  knockForce: [0, 40],
  blastR: [0, 10],
  blastDmg: [0, 200],
  chainR: [0, 20],
  chainMul: [0, 1],
  freezeTime: [0, 6],
  ricochetR: [0, 12],
  ricochetMul: [0, 1],
};

function applyWeaponStats(data) {
  if (!data || typeof data !== 'object') return 0;
  let changed = 0;

  WEAPON_FLAGS.disabled = new Set();
  WEAPON_FLAGS.extra = [];
  WEAPON_FLAGS.starting = [];

  /* One boolean per gun, no lists to keep in sync. disabled: true pulls it out
     of every pool; disabled: false on a gun that belongs to no pool puts it in,
     which is how a finished weapon is held back and then released. */
  const known = knownWeaponIds();
  const list = (data.weapons && typeof data.weapons === 'object') ? data.weapons : data;
  for (const type in list) {
    if (!Object.prototype.hasOwnProperty.call(WEAPONS, type)) continue;
    const tune = list[type];
    if (!tune || typeof tune !== 'object') continue;
    if (tune.disabled === true) {
      WEAPON_FLAGS.disabled.add(type);
      changed++;
    } else if (tune.disabled === false && !known.has(type) && WEAPON_FLAGS.extra.indexOf(type) < 0) {
      WEAPON_FLAGS.extra.push(type);
      changed++;
    }
    if (tune.startingWeapon === true) WEAPON_FLAGS.starting.push(type);
    const def = WEAPONS[type];
    for (const key in tune) {
      if (!Object.prototype.hasOwnProperty.call(WEAPON_TUNABLE, key)) continue;
      const v = Number(tune[key]);
      if (!Number.isFinite(v)) continue;
      const [lo, hi] = WEAPON_TUNABLE[key];
      const next = Math.min(hi, Math.max(lo, v));
      if (def[key] !== next) { def[key] = next; changed++; }
    }
  }
  if (Array.isArray(data.rarity)) {
    for (let i = 0; i < data.rarity.length && i < RARITY.length; i++) {
      const m = Number(data.rarity[i]);
      if (!Number.isFinite(m)) continue;
      const next = Math.min(3, Math.max(0.5, m));
      if (RARITY[i].mult !== next) { RARITY[i].mult = next; changed++; }
    }
  }
  // Console only: confirms a Gist release reached the game without naming it on screen.
  if (WEAPON_FLAGS.extra.length) console.log('[weapons] released: ' + WEAPON_FLAGS.extra.join(', '));
  return changed;
}

function loadWeaponStats() {
  try {
    const raw = localStorage.getItem(WEAPON_STATS_CACHE);
    if (raw) applyWeaponStats(JSON.parse(raw));
  } catch (e) { /* ignore */ }

  if (!WEAPON_STATS_URL) return;
  fetch(WEAPON_STATS_URL + '?t=' + Date.now(), { cache: 'no-store' })
    .then((res) => res.ok ? res.text() : null)
    .then((text) => {
      if (!text) return;
      const data = JSON.parse(text);
      if (!data || typeof data !== 'object') return;
      const changed = applyWeaponStats(data);
      try { localStorage.setItem(WEAPON_STATS_CACHE, JSON.stringify(data)); } catch (e) { /* ignore */ }
      if (changed > 0) {
        console.log('[weapons] remote stats applied: ' + changed + ' value' + (changed === 1 ? '' : 's'));
        setTimeout(() => {
          if (typeof toast === 'function') toast(changed + ' WEAPON STATS UPDATED', 'sub');
        }, 2200);
      }
    })
    .catch((e) => {
      // Console only, so a broken Gist does not nag players: this is your hint
      // that the JSON itself failed to parse or fetch.
      console.warn('[weapons] remote stats not applied: ' + (e && e.message ? e.message : e));
    });
}

loadWeaponStats();
boot();
loadMotd();
