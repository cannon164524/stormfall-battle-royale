/* Stormfall Launcher — the page side of the launcher window. The window is
   electron/main.cjs: it starts the game on PLAY, checks for updates when this
   page opens, and sends the state this page draws. The launcher and the game
   share one origin, so the profile here is the game's profile, read straight
   from the same localStorage. Without the window's bridge the launcher is
   still the launcher: PLAY walks to the game in this tab. */
(function () {
  var bridge = window.stormfall || null;
  var ROOT = (function () {
    var src = (document.currentScript && document.currentScript.src) || '';
    var at = src.indexOf('js/launcher.js');
    return at >= 0 ? src.slice(0, at) : '';
  })();

  var $ = function (sel) { return document.querySelector(sel); };
  var PAGE_KEY = 'stormfall.launcher.page';
  // the starred tiles, as a JSON list of their ids: the game, then each mode
  var FAV_KEY = 'stormfall.launcher.fav';

  // ---- the state the window sends -------------------------------------------
  var update = { phase: 'none', version: '', percent: 0, size: 0, error: '', notes: '', publishedAt: '', checkedAt: '' };
  var running = false;

  var pages = {
    home: $('#pageHome'), store: $('#pageStore'), library: $('#pageLibrary'),
    game: $('#pageGame'), downloads: $('#pageDownloads'), settings: $('#pageSettings'),
  };
  var navs = Array.prototype.slice.call(document.querySelectorAll('.railItem'));
  var backBtn = $('#backBtn');

  function show(name) {
    Object.keys(pages).forEach(function (key) { pages[key].classList.toggle('on', key === name); });
    navs.forEach(function (n) { n.classList.toggle('on', n.getAttribute('data-page') === name); });
    backBtn.classList.toggle('show', name !== 'library');
    if (name === 'store') loadStore();
    try { localStorage.setItem(PAGE_KEY, name); } catch (err) { /* private mode */ }
    if (name === 'game') profileRender();
  }

  // ---- the store: the game's own item shop -----------------------------------
  var storeLoaded = '';
  function loadStore() {
    var frame = $('#storeFrame');
    var src = ROOT + 'index.html?launcher=1#shop';
    if (storeLoaded !== src) {
      storeLoaded = src;
      frame.src = src;
    }
  }

  // the shop's BACK asks to leave: come home to the library
  window.addEventListener('message', function (event) {
    if (event.data === 'stormfall:launcher-back') show('library');
  });

  // ---- the sounds, the same files the game plays ------------------------------
  var audio = null;
  var sounds = {};
  function load(name) {
    if (!audio || name in sounds) return;
    sounds[name] = null;
    fetch(ROOT + 'assets/audio/' + name + '.wav')
      .then(function (res) { return res.ok ? res.arrayBuffer() : Promise.reject(new Error('missing')); })
      .then(function (bytes) { return audio.decodeAudioData(bytes); })
      .then(function (buffer) { sounds[name] = buffer; })
      .catch(function () { /* silent rather than broken */ });
  }
  function play(name, level) {
    load(name);
    var buffer = sounds[name];
    if (!buffer || !audio) return;
    var source = audio.createBufferSource();
    var gain = audio.createGain();
    source.buffer = buffer;
    gain.gain.value = level == null ? 0.4 : level;
    source.connect(gain);
    gain.connect(audio.destination);
    source.start();
  }
  function wake() {
    if (audio) return;
    try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch (err) { audio = null; }
    if (audio) { load('ui-click'); load('ui-switch'); }
  }
  window.addEventListener('pointerdown', wake, { once: true });
  window.addEventListener('keydown', wake, { once: true });
  document.addEventListener('pointerdown', function (event) {
    var el = event.target && event.target.closest ? event.target.closest('button, .railItem, .tile') : null;
    if (el) play('ui-click', 0.4);
  }, true);

  // ---- the profile, read from the same origin the game saves to --------------
  function readJSON(key) {
    try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch (err) { return null; }
  }
  function comma(n) { return String(n || 0).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  function profileRender() {
    var session = readJSON('stormfall.session.v2') || {};
    var profile = readJSON('stormfall.profile.v1') || {};
    var name = typeof session.name === 'string' ? session.name : '';
    var signed = !!name;
    var avatar = $('#avatarBtn');
    avatar.textContent = signed ? name.slice(0, 1) : 'G';
    avatar.title = signed ? 'Signed in as ' + name : 'Signed in as a guest';
    avatar.classList.toggle('signed', signed);
    $('#settingsAccount').textContent = signed ? 'SIGNED IN AS ' + name.toUpperCase() : 'GUEST · SIGN IN FOR V-BUCKS';
    $('#statVbucks').textContent = comma(profile.vbucks);
    $('#statRank').textContent = comma(profile.rankRp);
    $('#statReload').textContent = comma(profile.reloadRp);
    $('#statPass').textContent = profile.battlePass ? 'OWNED · ' + comma(profile.bpXp) + ' XP' : 'NOT OWNED';
  }

  // a buy in the shop iframe, or a sign-in in the game, lands here on focus
  var profileTimer = null;
  function profilePulse() {
    clearTimeout(profileTimer);
    profileTimer = setTimeout(profileRender, 60);
    profileTimer = setTimeout(profileRender, 900);
  }
  window.addEventListener('focus', profilePulse);
  window.addEventListener('storage', function (event) {
    if (event.key === 'stormfall.session.v2' || event.key === 'stormfall.profile.v1') profileRender();
  });

  // ---- every mode the game ships, straight from the lobby's list ---------------
  var MODES = [
    { group: 'BATTLE ROYALE', key: 'br', kicker: 'SOLO', name: 'BATTLE ROYALE', foot: 'DROP · LOOT · OUTLAST' },
    { group: 'BATTLE ROYALE', key: 'duel', kicker: 'HEAD TO HEAD', name: 'DUEL', foot: '1 OPPONENT · ONE LIFE EACH' },
    { group: 'BATTLE ROYALE', key: 'duos', kicker: 'BOT MATE', name: 'DUOS', foot: 'YOU + A MATE · KNOCK & REBOOT' },
    { group: 'BATTLE ROYALE', key: 'reload', kicker: '3 LIVES', name: 'RELOAD', foot: '15 PLAYERS · 3 LIVES' },
    { group: 'BATTLE ROYALE', key: 'reloadduos', kicker: 'SURVIVE', name: 'RELOAD DUOS', foot: 'YOUR MATE BRINGS YOU BACK' },
    { group: 'BATTLE ROYALE', key: 'blitz', kicker: 'FAST', name: 'BLITZ', foot: '7 MINUTES · FAST STORM' },
    { group: 'BATTLE ROYALE', key: 'rumble', kicker: '2 TEAMS', name: 'TEAM RUMBLE', foot: '6v12 · FIRST TO 30' },

    { group: 'RANKED', key: 'ranked', kicker: 'COMPETITIVE', name: 'RANKED', foot: 'THE LADDER · RP ON THE LINE' },
    { group: 'RANKED', key: 'rankedduos', kicker: 'RANKED · DUO', name: 'RANKED DUOS', foot: 'RANKED RULES WITH A MATE' },
    { group: 'RANKED', key: 'rankedreload', kicker: 'SEPARATE LADDER', name: 'RANKED RELOAD', foot: 'ITS OWN RELOAD RP' },

    { group: 'ARCADE', key: 'gungame', kicker: 'ARMS RACE', name: 'GUN GAME', foot: '13 WEAPONS · NO LOOT' },
    { group: 'ARCADE', key: 'sandbox', kicker: 'CREATIVE', name: 'SANDBOX', foot: 'INFINITE MATS · NO STORM' },
    { group: 'ARCADE', key: 'aimtest', kicker: 'LAB', name: 'AIM TESTING', foot: 'ZERO BLOOM · LEAD YOUR SHOTS' },
    { group: 'ARCADE', key: 'og', kicker: 'PLAYTEST', name: 'OG', foot: 'THE NAVY DAY-ONE BUILD' },

    { group: 'CHAPTER 2 · THE CALDERA', key: 'tiderace', kicker: 'NO STORM', name: 'TIDE RACE', foot: 'THE TIDE TO 9 M' },
    { group: 'CHAPTER 2 · THE CALDERA', key: 'riptide', kicker: 'ON THE WATER', name: 'RIPTIDE', foot: 'A HULL AT SPAWN' },
    { group: 'CHAPTER 2 · THE CALDERA', key: 'relic', kicker: 'CARRY IT OUT', name: 'RELIC RUN', foot: 'BANK IT FOR 5 SECONDS' },
  ];
  var MODE_KEY = 'stormfall.launcher.mode';
  var mode = '';
  try { mode = localStorage.getItem(MODE_KEY) || ''; } catch (err) { mode = ''; }
  // a mode the build no longer ships falls back to GAME DEFAULT
  var modeKnown = false;
  for (var i = 0; i < MODES.length; i++) if (MODES[i].key === mode) modeKnown = true;
  if (!modeKnown) mode = '';

  function modeName() {
    for (var i = 0; i < MODES.length; i++) if (MODES[i].key === mode) return MODES[i].name;
    return '';
  }

  function modeCard(key, kicker, name, foot, isDefault) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'modeCard' + (isDefault ? ' default' : '') + (mode === key ? ' on' : '');
    b.setAttribute('data-mode', key);
    var k = document.createElement('span'); k.className = 'mKick'; k.textContent = kicker;
    var n = document.createElement('b'); n.textContent = name;
    var f = document.createElement('span'); f.className = 'mFoot'; f.textContent = foot;
    b.appendChild(k); b.appendChild(n); b.appendChild(f);
    b.addEventListener('click', function () { pickMode(key); });
    return b;
  }

  function modeRender() {
    var grid = $('#modeGrid');
    if (!grid) return;
    grid.innerHTML = '';
    var defRow = document.createElement('div'); defRow.className = 'modeRow';
    defRow.appendChild(modeCard('', 'THE GAME DECIDES', 'GAME DEFAULT', 'WHATEVER YOU LAST QUEUED IN THE GAME', true));
    grid.appendChild(defRow);
    var groups = [];
    MODES.forEach(function (m) { if (groups.indexOf(m.group) < 0) groups.push(m.group); });
    groups.forEach(function (group) {
      var label = document.createElement('div'); label.className = 'modeGroupLabel'; label.textContent = group;
      var row = document.createElement('div'); row.className = 'modeRow';
      MODES.forEach(function (m) { if (m.group === group) row.appendChild(modeCard(m.key, m.kicker, m.name, m.foot, false)); });
      grid.appendChild(label);
      grid.appendChild(row);
    });
    var pick = $('#modePick');
    if (pick) pick.textContent = mode ? modeName() : 'GAME DEFAULT';
  }

  function pickMode(key) {
    var known = false;
    for (var i = 0; i < MODES.length; i++) if (MODES[i].key === key) known = true;
    mode = known ? key : '';
    try { localStorage.setItem(MODE_KEY, mode); } catch (err) { /* private mode */ }
    modeRender();
    ctaRender();
    play('ui-switch', 0.3);
  }

  // ---- starting the game -------------------------------------------------------
  function startGame() {
    if (running) { if (bridge) bridge.focusGame(); return; }
    if (update.phase === 'ready') { if (bridge) bridge.updateInstall(); return; }
    if (update.phase === 'available') {
      if (bridge) bridge.updateDownload();
      else window.open(ROOT + 'anticheat.html', '_self');
      return;
    }
    if (update.phase === 'failed') { show('downloads'); return; }
    if (bridge) bridge.launchGame(mode);
    else window.open(ROOT + 'anticheat.html' + (mode ? '?mode=' + encodeURIComponent(mode) : ''), '_self');
    play('ui-open', 0.4);
  }

  var cta = $('#ctaPlay');
  var ctaText = $('#ctaText');
  var ctaState = $('#ctaState');

  function size(bytes) {
    if (!bytes) return '';
    return bytes > 1048576 ? Math.round(bytes / 1048576) + ' MB' : Math.round(bytes / 1024) + ' KB';
  }

  function ctaRender() {
    // RUNNING stays clickable: it brings the game forward, as the line under it says
    if (running) {
      cta.textContent = 'RUNNING';
      cta.disabled = false;
      cta.classList.remove('update');
      ctaState.className = 'ctaState busy';
      ctaText.textContent = 'Stormfall is running · click to bring it forward';
      return;
    }
    if (update.phase === 'available' || update.phase === 'downloading' || update.phase === 'ready' || update.phase === 'failed') {
      cta.disabled = false;
      cta.classList.add('update');
      ctaState.className = update.phase === 'failed' ? 'ctaState err' : 'ctaState busy';
      if (update.phase === 'available') {
        cta.textContent = 'UPDATE · ' + size(update.size);
        ctaText.textContent = 'Version ' + update.version + ' is out · the download lives in Downloads';
        play('ui-switch', 0.3);
      } else if (update.phase === 'downloading') {
        cta.textContent = 'UPDATE · ' + (update.percent || 0) + '%';
        ctaText.textContent = 'Downloading ' + update.version + ' · ' + (update.percent || 0) + '%';
      } else if (update.phase === 'ready') {
        cta.textContent = 'RESTART';
        ctaText.textContent = update.version + ' is ready · restart installs it';
      } else {
        cta.textContent = 'UPDATE FAILED';
        ctaText.textContent = String(update.error || 'the download failed').slice(0, 120) + ' · see Downloads';
      }
      return;
    }
    cta.disabled = false;
    cta.classList.remove('update');
    ctaState.className = 'ctaState';
    cta.textContent = 'PLAY';
    ctaText.textContent = modeName()
      ? modeName() + ' · READY TO PLAY'
      : 'Ready to play · Chapter 2 · The Caldera';
  }

  cta.addEventListener('click', startGame);

  // ---- the library: every game, search, favorites, the two views, the menu ----
  // the favorites are a list of the tiles that are starred, so the game and
  // each of its modes can be starred on its own poster
  var favs = {};
  try {
    var savedFav = localStorage.getItem(FAV_KEY);
    if (savedFav === '1') favs.stormfall = true;            // the one game before the modes
    else if (savedFav) JSON.parse(savedFav).forEach(function (id) { favs[id] = true; });
  } catch (err) { favs = {}; }
  var tab = 'all';
  var view = 'grid';
  var query = '';

  /* The library lists games, and a mode is one: Stormfall itself is the first
     tile, and every mode the lobby ships is a tile of its own, with its own
     poster, its own heart, and its own place in the grid. */
  function games() {
    var list = [{
      id: 'stormfall', mode: '', name: 'Stormfall', kicker: 'THE GAME',
      foot: 'CHAPTER 2 · THE CALDERA', cover: 'cover.png',
    }];
    MODES.forEach(function (m) {
      list.push({
        id: 'mode:' + m.key, mode: m.key, name: m.name, kicker: m.kicker,
        foot: m.foot, cover: 'cover-' + m.key + '.png',
      });
    });
    return list;
  }

  var tiles = [];

  function tileBuild() {
    var grid = $('#libGrid');
    if (!grid) return;
    grid.innerHTML = '';
    tiles = [];
    games().forEach(function (game) {
      var el = document.createElement('div');
      el.className = 'tile';
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
      el.setAttribute('data-game', game.id);
      el.title = game.name + ' · ' + game.kicker;

      var poster = document.createElement('span');
      poster.className = 'poster';
      var img = document.createElement('img');
      img.alt = game.name;
      // a build whose pack predates the mode's poster falls back to the game's
      img.addEventListener('error', function () {
        if (img.getAttribute('data-fallback')) return;
        img.setAttribute('data-fallback', '1');
        img.src = ROOT + 'assets/cover.png';
      });
      img.src = ROOT + 'assets/' + game.cover;
      poster.appendChild(img);
      el.appendChild(poster);

      var star = document.createElement('button');
      star.type = 'button';
      star.className = 'tileStar';
      star.setAttribute('aria-label', 'Favorite');
      star.innerHTML = '&#9829;';
      el.appendChild(star);

      var meta = document.createElement('span');
      meta.className = 'meta';
      var name = document.createElement('span');
      name.className = 'name';
      name.textContent = game.name;
      var status = document.createElement('span');
      status.className = 'status';
      var go = document.createElement('button');
      go.type = 'button';
      go.className = 'go';
      go.innerHTML = '&#9654; Launch';
      status.appendChild(go);
      meta.appendChild(name);
      meta.appendChild(status);
      el.appendChild(meta);

      var more = document.createElement('button');
      more.type = 'button';
      more.className = 'tileMore';
      more.setAttribute('aria-label', 'More');
      more.innerHTML = '&#8943;';
      el.appendChild(more);

      var menu = document.createElement('div');
      menu.className = 'tileMenu hide';
      var verify = document.createElement('button');
      verify.type = 'button';
      verify.textContent = 'Verify files';
      var page = document.createElement('button');
      page.type = 'button';
      page.textContent = 'View game page';
      menu.appendChild(verify);
      menu.appendChild(page);
      el.appendChild(menu);

      el.addEventListener('click', function () { openGame(game); });
      el.addEventListener('keydown', function (event) {
        // the tile's own keys: a key pressed on the star or the Launch button is theirs
        if (event.target !== el) return;
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openGame(game); }
      });
      go.addEventListener('click', function (event) { event.stopPropagation(); launch(game); });
      star.addEventListener('click', function (event) {
        event.stopPropagation();
        setFav(game.id, !favs[game.id]);
        play(favs[game.id] ? 'ui-switch' : 'ui-click', 0.3);
      });
      more.addEventListener('click', function (event) {
        event.stopPropagation();
        menuOpen(menu);
      });
      verify.addEventListener('click', function (event) { event.stopPropagation(); menuClose(); verifyFiles(); });
      page.addEventListener('click', function (event) { event.stopPropagation(); menuClose(); openGame(game); });

      tiles.push({ game: game, el: el, star: star, menu: menu });
      grid.appendChild(el);
    });
  }

  // one tile menu open at a time, closed by a click anywhere else
  var openMenu = null;
  function menuOpen(menu) {
    var same = openMenu === menu;
    menuClose();
    if (same) return;
    menu.classList.remove('hide');
    openMenu = menu;
  }
  function menuClose() {
    if (!openMenu) return;
    openMenu.classList.add('hide');
    openMenu = null;
  }

  /* A tile's page is the game page with that game picked: the mode tiles pick
     their own mode, and the Stormfall tile keeps whatever is picked, its card
     saying GAME DEFAULT. */
  function openGame(game) {
    if (game.mode && game.mode !== mode) pickMode(game.mode);
    else play('ui-switch', 0.3);
    show('game');
  }
  function launch(game) {
    if (game.mode && game.mode !== mode) pickMode(game.mode);
    startGame();
  }

  function libRender() {
    var shown = 0;
    tiles.forEach(function (t) {
      var g = t.game;
      var match = !query
        || g.name.toLowerCase().indexOf(query) >= 0
        || g.kicker.toLowerCase().indexOf(query) >= 0
        || g.foot.toLowerCase().indexOf(query) >= 0;
      var on = match && (tab === 'all' || !!favs[g.id]);
      t.el.style.display = on ? '' : 'none';
      t.star.classList.toggle('on', !!favs[g.id]);
      if (on) shown++;
    });
    $('#libGrid').classList.toggle('listMode', view === 'list');
    $('#viewGrid').classList.toggle('on', view === 'grid');
    $('#viewList').classList.toggle('on', view === 'list');
    $('#tabAll').classList.toggle('on', tab === 'all');
    $('#tabFav').classList.toggle('on', tab === 'fav');
    var count = $('#libCount');
    var empty = $('#libEmpty');
    count.textContent = 'Showing ' + (shown ? '1 - ' + shown : '0 - 0') + ' of ' + tiles.length;
    empty.style.display = shown ? 'none' : 'block';
    empty.textContent = query
      ? 'No game in the library matches that search.'
      : tab === 'fav'
        ? 'Star a game from the heart on its poster to see it under Favorites.'
        : 'The library is empty.';
  }

  function setFav(id, on) {
    if (on) favs[id] = true;
    else delete favs[id];
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(Object.keys(favs)));
    } catch (err) { /* private mode */ }
    libRender();
  }

  $('#tabAll').addEventListener('click', function () { tab = 'all'; libRender(); play('ui-switch', 0.3); });
  $('#tabFav').addEventListener('click', function () { tab = 'fav'; libRender(); play('ui-switch', 0.3); });
  $('#tabPlus').addEventListener('click', function () { show('store'); });
  $('#viewGrid').addEventListener('click', function () { view = 'grid'; libRender(); });
  $('#viewList').addEventListener('click', function () { view = 'list'; libRender(); });

  $('#searchInput').addEventListener('input', function () {
    query = this.value.trim().toLowerCase();
    libRender();
  });

  // a click outside the open tile menu closes it
  document.addEventListener('click', function (event) {
    if (openMenu && !openMenu.contains(event.target)) menuClose();
  });

  function verifyNote(cls, title, body) {
    var old = $('#verifyNote');
    if (old) old.remove();
    var note = document.createElement('div');
    note.id = 'verifyNote';
    note.className = 'verifyNote ' + cls;
    note.innerHTML = '<b></b><span></span>';
    note.querySelector('b').textContent = title;
    note.querySelector('span').textContent = body;
    $('#pageLibrary').appendChild(note);
  }

  function verifyFiles() {
    if (!bridge || typeof bridge.verify !== 'function') {
      verifyNote('bad', 'THE LAUNCHER RUNS IN THE APP', 'The file check runs in the app, where the anti-cheat lives.');
      return;
    }
    verifyNote('ok', 'CHECKING…', 'Hashing the shipped files against the build manifest.');
    bridge.verify().then(function (res) {
      if (!res || !res.packaged) {
        verifyNote('ok', 'FILES OK · NOTHING TO CHECK', 'This is not a packaged build, so there is no manifest to check against.');
        return;
      }
      if (res.ok) {
        verifyNote('ok', 'FILES OK · ' + res.checked + ' CHECKED', 'Every shipped file matches the build manifest.');
        return;
      }
      var list = (res.failed || []).slice(0, 6).join(', ');
      verifyNote('bad', 'FILES CHANGED · ' + (res.failed || []).length + ' OF ' + res.checked,
        (list || 'The files could not be read.') + ' — the game blocks these at start. REPAIR downloads the published build from Downloads.');
    }).catch(function () {
      verifyNote('bad', 'THE CHECK COULD NOT RUN', 'Try again, or open the game: its anti-cheat runs the same check.');
    });
  }

  // ---- the release notes, escaped and linkified --------------------------------
  function notesHTML(text) {
    // escaped with fromCharCode, so no literal entity ever touches the file
    var AMP = String.fromCharCode(38);
    var esc = String(text || '')
      .replace(/&/g, AMP + 'amp;')
      .replace(/</g, AMP + 'lt;')
      .replace(/>/g, AMP + 'gt;');
    return esc.replace(/https?:\/\/[^\s&]+[^\s&.)]/g, function (url) {
      var open = String.fromCharCode(60) + 'a href="' + AMP + 'quot;' + url + AMP + 'quot;" target="_blank" rel="noopener noreferrer"' + String.fromCharCode(62);
      return open + url + String.fromCharCode(60) + '/a' + String.fromCharCode(62);
    });
  }
  function stamp(iso) {
    if (!iso) return '';
    var d = new Date(iso);
    if (isNaN(d)) return '';
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  }
  function clock(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d)) return '—';
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }

  function notesRender() {
    var text = String(update.notes || '').trim();
    var ver = update.version || '';
    $('#relVer').textContent = ver ? 'V ' + ver : '—';
    $('#homeRelVer').textContent = ver ? 'V ' + ver : 'THE RELEASE';
    if (text) {
      $('#dlNotes').innerHTML = notesHTML(text).replace(/\n{3,}/g, '\n\n');
      $('#homeNotes').innerHTML = notesHTML(text).replace(/\n{3,}/g, '\n\n');
    } else {
      $('#dlNotes').innerHTML = '<p class="notesEmpty">The newest release\'s notes show here after a check.</p>';
      $('#homeNotes').innerHTML = '<p class="notesEmpty">Press CHECK FOR UPDATES on the Downloads page for the newest release\'s notes.</p>';
    }
    $('#homeStamp').textContent = update.publishedAt ? stamp(update.publishedAt) : '';
    $('#dlLast').textContent = 'LAST CHECKED ' + clock(update.checkedAt);
  }

  // ---- the downloads page -------------------------------------------------------
  var dlState = $('#dlState');
  var dlBar = $('#dlBarI');
  var dlPct = $('#dlPct');
  var dlGet = $('#dlGet');
  var dlPage = $('#dlPage');

  function dlRender() {
    var phase = update.phase;
    var on = phase === 'downloading' || phase === 'ready';
    dlBar.parentElement.style.visibility = on ? '' : 'hidden';
    dlPct.style.display = on ? '' : 'none';
    dlBar.style.width = (phase === 'ready' ? 100 : update.percent || 0) + '%';
    dlPct.textContent = phase === 'ready' ? '100%' : (update.percent || 0) + '%';
    dlGet.style.display = phase === 'available' || phase === 'ready' ? '' : 'none';
    dlGet.textContent = phase === 'ready' ? 'RESTART' : 'GET';
    dlPage.style.display = phase === 'failed' ? '' : 'none';
    if (phase === 'checking') dlState.textContent = 'Checking GitHub for the newest release…';
    else if (phase === 'available') dlState.textContent = 'Version ' + update.version + ' is out · ' + size(update.size) + ' · GET downloads it into the app';
    else if (phase === 'downloading') dlState.textContent = 'Downloading ' + update.version + ' · ' + (update.percent || 0) + '%';
    else if (phase === 'ready') dlState.textContent = update.version + ' is ready · RESTART installs it now';
    else if (phase === 'failed') dlState.textContent = String(update.error || 'the download failed') + ' · RETRY checks again';
    else if (phase === 'current') dlState.textContent = 'This is the newest build · ' + update.version;
  }

  dlGet.addEventListener('click', function () {
    if (update.phase === 'ready' && bridge) bridge.updateInstall();
    else if (bridge) bridge.updateDownload();
  });
  dlPage.addEventListener('click', function () {
    if (bridge) bridge.openExternal('https://github.com/cannon164524/stormfall-battle-royale/releases/latest');
  });
  $('#dlCheck').addEventListener('click', function () {
    if (!bridge) {
      dlState.textContent = 'The check runs in the app, where the launcher is the window.';
      return;
    }
    // The line says it is asking at once, so the button always answers whether
    // or not the window's event arrives first.
    dlState.textContent = 'Checking GitHub for the newest release…';
    bridge.checkUpdate().catch(function () {
      dlState.textContent = 'The check could not run · press CHECK NOW to try again.';
    });
  });

  // ---- the settings page ---------------------------------------------------------
  $('#settingsBackup').addEventListener('click', function () { if (bridge) bridge.backUpProfile(); });
  $('#settingsRestore').addEventListener('click', function () { if (bridge) bridge.restoreProfile(); });
  $('#settingsData').addEventListener('click', function () { if (bridge) bridge.openData(); });
  var vrBtn = $('#settingsVr');
  if (vrBtn) vrBtn.addEventListener('click', function () {
    // VR is the game page in Chrome or Edge with ?vr=1: the window opens it on
    // its own loopback server; in a plain browser the page opens in a new tab
    if (bridge && bridge.playVr) { bridge.playVr(); return; }
    window.open(ROOT + 'index.html?vr=1', '_blank');
  });
  $('#settingsCheck').addEventListener('click', function () {
    // the check answers on the Downloads page, so the page opens with it
    show('downloads');
    if (bridge) bridge.checkUpdate();
  });
  $('#settingsSignIn').addEventListener('click', function () { startGame(); });
  $('#avatarBtn').addEventListener('click', function () { show('settings'); });
  $('#friendsBtn').addEventListener('click', function () { show('game'); });

  // ---- the rail, the back button, the keyboard -------------------------------------
  navs.forEach(function (n) {
    n.addEventListener('click', function () { show(n.getAttribute('data-page')); play('ui-switch', 0.3); });
  });
  backBtn.addEventListener('click', function () { show('library'); });

  document.addEventListener('keydown', function (event) {
    var key = event.key;
    if ((event.ctrlKey || event.metaKey) && (key === 'f' || key === 'F')) {
      event.preventDefault();
      var search = $('#searchInput');
      search.focus();
      search.select();
      return;
    }
    if (key === 'Escape') {
      if ($('#searchInput') === document.activeElement && $('#searchInput').value) {
        $('#searchInput').value = '';
        query = '';
        libRender();
        return;
      }
      if (openMenu) { menuClose(); return; }
      var on = Object.keys(pages).find(function (k) { return pages[k].classList.contains('on'); });
      if (on && on !== 'library') show('library');
      return;
    }
    if (key === 'Enter' && document.activeElement === $('#searchInput')) {
      event.preventDefault();
      startGame();
    }
  });

  // ---- the bridge ---------------------------------------------------------------------
  if (bridge) {
    bridge.onUpdate(function (state) {
      update = state || update;
      ctaRender();
      dlRender();
      notesRender();
    });
    bridge.onRunning(function (on) {
      running = !!on;
      ctaRender();
      tiles.forEach(function (t) {
        var go = t.el.querySelector('.go');
        if (go) go.textContent = running ? '\u25B6 Running' : '\u25B6 Launch';
      });
    });
    bridge.onRoom(function (code) {
      $('#roomCode').textContent = code || '\u2014';
      $('#roomLine').textContent = code
        ? 'MULTIPLAYER → JOIN, then the six-digit code.'
        : 'A stormfall://room link puts the code here, on the clipboard.';
    });
    bridge.party().then(function (info) {
      if (info && info.running) {
        $('#relayState').textContent = 'PARTY RELAY · PORT ' + info.port + ' · OK';
        $('#relayState').classList.remove('off');
      } else {
        $('#relayState').textContent = 'SUPABASE RELAY · THE PARTY RELAY COULD NOT START';
      }
    }).catch(function () {});
    bridge.version().then(function (v) {
      $('#settingsVer').textContent = v;
      $('#gameVer').textContent = v;
      $('#verLine').textContent = v;
    }).catch(function () {});
    if (bridge.paths) bridge.paths().then(function (p) {
      if (p && p.userData) $('#settingsDataPath').textContent = p.userData;
    }).catch(function () {});
    bridge.ready();
  } else {
    $('#relayState').textContent = 'THE LAUNCHER RUNS IN THE APP';
    $('#verLine').textContent = 'page build';
    $('#gameVer').textContent = 'page';
    $('#settingsVer').textContent = 'page build';
    $('#settingsDataPath').textContent = 'the app\'s own data folder';
    ctaText.textContent = 'Ready to play · the app runs the launcher and the game';
  }

  // ---- open where it was left -----------------------------------------------------------
  var open = 'library';
  try {
    var saved = localStorage.getItem(PAGE_KEY);
    if (saved && pages[saved]) open = saved;
  } catch (err) { /* private mode */ }
  show(open);
  tileBuild();
  libRender();
  modeRender();
  dlRender();
  notesRender();
  ctaRender();
  profileRender();

  /* ==========================================================================
     UI CRAFT — the twenty transitions, wired.

     Each block names the effect from the list in css/launcher.css and the part
     of the launcher it is drawn on. Nothing here adds a feature: every one of
     them is the launcher's existing interface, moving.
     ====================================================================== */

  var QUIET_KEY = 'stormfall.launcher.quiet';
  var root = document.documentElement;

  function uxQuietOn() { return root.classList.contains('uxQuiet'); }
  function uxQuiet(on) {
    root.classList.toggle('uxQuiet', !!on);
    var box = $('#settingsMotion');
    if (box) box.setAttribute('aria-checked', on ? 'true' : 'false');
    try { localStorage.setItem(QUIET_KEY, on ? '1' : '0'); } catch (err) { /* private mode */ }
  }
  try { if (localStorage.getItem(QUIET_KEY) === '1') uxQuiet(true); } catch (err) { /* private mode */ }
  var motionBox = $('#settingsMotion');
  if (motionBox) {
    motionBox.addEventListener('click', function () {
      uxQuiet(!uxQuietOn());
      uxToast(uxQuietOn() ? 'TRANSITIONS SETTLED' : 'TRANSITIONS ON', 'info');
    });
  }

  /* 2 · number pop-in — a value that changed lands from above */
  function uxPop(el) {
    if (!el || uxQuietOn()) return;
    el.classList.remove('uxPop');
    void el.offsetWidth;      // restart the animation rather than skip it
    el.classList.add('uxPop');
    setTimeout(function () { el.classList.remove('uxPop'); }, 520);
  }

  /* 3 · text state swaps — the old word leaves, the new one rises */
  function uxSwap(el) {
    if (!el || uxQuietOn()) return;
    el.classList.remove('uxSwapped');
    void el.offsetWidth;
    el.classList.add('uxSwapped');
  }

  /* 1 · 3D tilt — the pointer's place on a poster is the rotation */
  function uxTiltTiles() {
    Array.prototype.slice.call(document.querySelectorAll('.tile')).forEach(function (tile) {
      var poster = tile.querySelector('.poster');
      if (!poster || poster.dataset.uxTilt === '1') return;
      poster.dataset.uxTilt = '1';
      poster.classList.add('uxTilt');
      var glare = document.createElement('span');
      glare.className = 'uxGlare';
      poster.appendChild(glare);
      tile.addEventListener('pointermove', function (event) {
        if (uxQuietOn()) return;
        var r = poster.getBoundingClientRect();
        if (!r.width) return;
        var px = (event.clientX - r.left) / r.width;
        var py = (event.clientY - r.top) / r.height;
        poster.classList.add('uxTilting');
        poster.style.transform = 'perspective(760px) rotateY(' + ((px - 0.5) * 13).toFixed(2) +
          'deg) rotateX(' + ((0.5 - py) * 13).toFixed(2) + 'deg) translateZ(0)';
        poster.style.setProperty('--uxgx', (px * 100).toFixed(1) + '%');
        poster.style.setProperty('--uxgy', (py * 100).toFixed(1) + '%');
      });
      tile.addEventListener('pointerleave', function () {
        poster.classList.remove('uxTilting');
        poster.style.transform = '';
      });
    });
  }

  /* 4 · confetti burst — a press that worked, said in paper */
  function uxConfetti(el, count, colors) {
    if (uxQuietOn()) return;
    var host = document.createElement('div');
    host.className = 'uxConfetti';
    var r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
    var cx = r ? r.left + r.width / 2 : window.innerWidth / 2;
    var cy = r ? r.top + r.height / 2 : window.innerHeight / 2;
    var cols = colors || ['#2ab8f2', '#0074e4', '#9be84f', '#ff5d8f', '#ffb43a'];
    var n = count || 16;
    for (var i = 0; i < n; i++) {
      var bit = document.createElement('i');
      var ang = (Math.PI * 2 * i) / n + Math.random() * 0.6;
      var dist = 58 + Math.random() * 96;
      bit.style.left = cx + 'px';
      bit.style.top = cy + 'px';
      bit.style.width = (3 + Math.random() * 4).toFixed(1) + 'px';
      bit.style.height = (6 + Math.random() * 6).toFixed(1) + 'px';
      bit.style.background = cols[i % cols.length];
      bit.style.setProperty('--uxdx', (Math.cos(ang) * dist).toFixed(0) + 'px');
      bit.style.setProperty('--uxdy', (Math.sin(ang) * dist).toFixed(0) + 'px');
      bit.style.setProperty('--uxrot', (Math.random() * 540 - 270).toFixed(0) + 'deg');
      bit.style.animationDelay = (Math.random() * 90).toFixed(0) + 'ms';
      host.appendChild(bit);
    }
    document.body.appendChild(host);
    setTimeout(function () { if (host.parentNode) host.remove(); }, 1500);
  }

  /* 5 · gooey plus reveal — the library's + throws a mass, the mass becomes
        a menu, the menu's words arrive last */
  var plusBtn = $('#tabPlus');
  var gooMenu = null;
  function gooClose() {
    if (!gooMenu) return;
    gooMenu.remove();
    gooMenu = null;
    if (plusBtn) { plusBtn.classList.remove('uxGooOpen'); plusBtn.setAttribute('aria-expanded', 'false'); }
  }
  function gooOpen() {
    gooClose();
    if (!plusBtn) return;
    plusBtn.classList.add('uxGooOpen');
    plusBtn.setAttribute('aria-expanded', 'true');
    setTimeout(function () { if (plusBtn) plusBtn.classList.remove('uxGooOpen'); }, 700);
    gooMenu = document.createElement('div');
    gooMenu.className = 'uxGooMenu';
    var items = [
      ['OPEN THE STORE', function () { show('store'); }],
      ['OPEN THE GAME PAGE', function () { show('game'); }],
      ['CHECK FOR UPDATES', function () {
        show('downloads');
        if (bridge) bridge.checkUpdate();
        uxToast('ASKING GITHUB FOR THE NEWEST RELEASE', 'info');
      }],
    ];
    items.forEach(function (pair) {
      var b = document.createElement('button');
      b.type = 'button';
      b.textContent = pair[0];
      b.addEventListener('click', function (event) {
        event.stopPropagation();
        gooClose();
        pair[1]();
      });
      gooMenu.appendChild(b);
    });
    plusBtn.parentNode.appendChild(gooMenu);
  }
  if (plusBtn) {
    var blob = document.createElement('span');
    blob.className = 'uxGooBlob';
    plusBtn.appendChild(blob);
    plusBtn.setAttribute('aria-expanded', 'false');
    // captured on the document, so the tab's own click (it opens the Store on
    // its own) never runs as well: at the button itself the two listeners would
    // fire in the order they were added, and the tab's was added first
    document.addEventListener('click', function (event) {
      var hit = event.target && event.target.closest ? event.target.closest('#tabPlus') : null;
      if (!hit) return;
      event.stopPropagation();
      event.preventDefault();
      if (gooMenu) { gooClose(); return; }
      gooOpen();
      play('ui-switch', 0.3);
    }, true);
    document.addEventListener('click', function (event) {
      if (gooMenu && event.target !== plusBtn && !gooMenu.contains(event.target)) gooClose();
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') gooClose();
    });
  }

  /* 6 · icon swap — the rail's icon trades itself as its plate lights */
  function uxIconSwap(name) {
    if (uxQuietOn()) return;
    navs.forEach(function (n) {
      if (n.getAttribute('data-page') !== name) return;
      var icon = n.querySelector('svg');
      if (!icon) return;
      n.classList.remove('uxSwappedIcon');
      void n.offsetWidth;
      n.classList.add('uxSwappedIcon');
      setTimeout(function () { n.classList.remove('uxSwappedIcon'); }, 520);
    });
  }

  /* 7 · success check, drawing itself — the file check's answer */
  function uxCheckSvg(ok) {
    return '<svg class="uxCheck' + (ok ? '' : ' bad') + '" viewBox="0 0 20 20" aria-hidden="true">' +
      (ok
        ? '<circle cx="10" cy="10" r="9"/><path d="M5.4 10.3l3.1 3.2 6.1-6.6"/>'
        : '<circle cx="10" cy="10" r="9"/><path d="M6.4 6.4l7.2 7.2M13.6 6.4l-7.2 7.2"/>') +
      '</svg>';
  }

  /* 11 · input clear with dissolve — Escape empties the search by letting go */
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    var input = $('#searchInput');
    if (!input || document.activeElement !== input || !input.value) return;
    event.stopPropagation();
    event.preventDefault();
    input.classList.add('uxDissolve');
    setTimeout(function () {
      input.value = '';
      query = '';
      libRender();
      input.classList.remove('uxDissolve');
    }, 260);
  }, true);

  /* 12 · skeleton loader and reveal — what has not arrived yet is a quiet bar */
  function uxSkeletonNotes() {
    var box = $('#homeNotes');
    if (!box) return;
    box.innerHTML = '<div class="uxSkel uxSkelLine" style="width:64%;height:13px"></div>' +
      '<div class="uxSkel uxSkelLine"></div>' +
      '<div class="uxSkel uxSkelLine" style="width:48%"></div>';
  }
  function uxReveal(el) {
    if (!el || uxQuietOn()) return;
    el.classList.remove('uxRevealed');
    void el.offsetWidth;
    el.classList.add('uxRevealed');
    setTimeout(function () { el.classList.remove('uxRevealed'); }, 420);
  }
  function uxSkeletonPosters() {
    Array.prototype.slice.call(document.querySelectorAll('.tile .poster')).forEach(function (poster) {
      var img = poster.querySelector('img');
      if (!img) return;
      if (img.complete && img.naturalWidth) return;
      poster.classList.add('uxSkel');
      var done = function () { poster.classList.remove('uxSkel'); };
      img.addEventListener('load', done);
      img.addEventListener('error', done);
    });
  }

  /* 13 · text reveal — a page's title arrives word by word */
  function uxRevealText(head) {
    if (!head || uxQuietOn()) return;
    if (head.dataset.uxReveal === head.textContent) return;
    var words = String(head.textContent || '').trim().split(/\s+/);
    if (!words.length) return;
    head.dataset.uxReveal = head.textContent;
    head.classList.add('uxReveal');
    head.textContent = '';
    words.forEach(function (word, i) {
      var slot = document.createElement('span');
      var inner = document.createElement('i');
      inner.textContent = word;
      inner.style.animationDelay = (i * 55) + 'ms';
      slot.appendChild(inner);
      head.appendChild(slot);
      head.appendChild(document.createTextNode(' '));
    });
  }

  /* 15 · organic shimmer — two lights, drifting at their own speeds */
  Array.prototype.slice.call(document.querySelectorAll('.hero, .newsCard, .sideCard')).forEach(function (el) {
    el.classList.add('uxOrganic');
  });
  /* 14 · shimmer text — the build number, lit across the letters */
  ['#verLine', '#homeRelVer'].forEach(function (sel) {
    var el = $(sel);
    if (el) el.classList.add('uxShimmer');
  });

  /* 9 · card stack hover — the grid fans as one hand of cards */
  Array.prototype.slice.call(document.querySelectorAll('.tile')).forEach(function (t) { t.classList.add('uxStack'); });

  /* 17 · toast open and close — one at a time, bottom right */
  var toastHost = $('#uxToasts');
  var toastQueue = 0;
  function uxToast(text, kind) {
    if (!toastHost || !text) return;
    toastQueue++;
    if (toastQueue > 3) { if (toastHost.firstElementChild) toastHost.firstElementChild.remove(); }
    var el = document.createElement('div');
    el.className = 'uxToast' + (kind ? ' ' + kind : '');
    var mark = document.createElement('span');
    mark.className = 'uxToastMark';
    var body = document.createElement('span');
    body.textContent = String(text);
    el.appendChild(mark);
    el.appendChild(body);
    toastHost.appendChild(el);
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () {
        if (el.parentNode) el.remove();
        toastQueue = Math.max(0, toastQueue - 1);
      }, 240);
    }, 2600);
  }

  /* 18 · like button — the heart takes the press and throws a ring */
  document.addEventListener('click', function (event) {
    var star = event.target && event.target.closest ? event.target.closest('.tileStar') : null;
    if (!star) return;
    var wasOn = star.classList.contains('on');
    star.classList.remove('uxLiked');
    void star.offsetWidth;
    star.classList.add('uxLiked');
    setTimeout(function () { star.classList.remove('uxLiked'); }, 600);
    if (!wasOn) {
      uxConfetti(star, 9, ['#ff5d8f', '#ff8fa0', '#ffb43a']);
      uxToast('ADDED TO FAVORITES', 'ok');
    } else {
      uxToast('REMOVED FROM FAVORITES', 'info');
    }
  }, true);

  /* 19 · learn more hover — the rule sweeps, the text beneath makes room */
  var lmBtn = $('#lmBtn');
  if (lmBtn) {
    lmBtn.addEventListener('click', function () {
      var box = $('#learnMore');
      if (!box) return;
      var on = box.classList.toggle('open');
      lmBtn.setAttribute('aria-expanded', on ? 'true' : 'false');
      play(on ? 'ui-switch' : 'ui-click', 0.3);
    });
  }

  /* the effects that ride on functions the launcher already has ---------------------- */

  /* 3 · the call to action and its line, swapped rather than replaced */
  var baseCta = ctaRender;
  var lastCta = '';
  ctaRender = function () {
    var before = cta.textContent;
    baseCta();
    if (cta.textContent !== before) {
      uxSwap(cta);
      uxSwap(ctaText);
      if (lastCta && cta.textContent === 'RESTART') uxConfetti(cta, 18);
      lastCta = cta.textContent;
    }
  };

  /* 12 · the notes arrive after the check, so the box holds a skeleton until then */
  var baseNotes = notesRender;
  notesRender = function () {
    baseNotes();
    if (update.phase === 'checking') uxSkeletonNotes();
    else uxReveal($('#homeNotes'));
  };

  /* 16 · the tile menu grows out of its own corner, and leaves the same way */
  var baseMenuClose = menuClose;
  menuOpen = function (menu) {
    var same = openMenu === menu;
    baseMenuClose();
    if (same) return;
    menu.classList.remove('hide');
    openMenu = menu;
    menu.classList.remove('uxMorphOut');
    menu.classList.add('uxMorphIn');
    setTimeout(function () { menu.classList.remove('uxMorphIn'); }, 300);
  };
  menuClose = function () {
    if (!openMenu) return;
    var menu = openMenu;
    openMenu = null;
    menu.classList.remove('uxMorphIn');
    menu.classList.add('uxMorphOut');
    setTimeout(function () {
      menu.classList.remove('uxMorphOut');
      menu.classList.add('hide');
    }, 180);
  };

  /* 7 · the file check's answer is drawn, and also said as a toast */
  var baseVerifyNote = verifyNote;
  verifyNote = function (cls, title, body) {
    baseVerifyNote(cls, title, body);
    var note = $('#verifyNote');
    if (!note) return;
    var bold = note.querySelector('b');
    if (bold) bold.insertAdjacentHTML('afterbegin', uxCheckSvg(cls !== 'bad'));
    if (cls === 'bad') {
      note.classList.remove('uxShake');
      void note.offsetWidth;
      note.classList.add('uxShake');
    } else if (cls === 'ok') {
      uxReveal(note);
    }
  };

  /* 13 + 6 · a page change reveals its title and swaps the rail's icon */
  var baseShow = show;
  show = function (name) {
    baseShow(name);
    uxIconSwap(name);
    var page = pages[name];
    var head = page && page.querySelector('.libHead h1, .dlHead h1');
    if (head) uxRevealText(head);
  };

  /* 4 · the burst belongs on the two presses that start something */
  var baseStart = startGame;
  startGame = function () {
    var before = running;
    baseStart();
    if (!before) uxConfetti($('#ctaPlay'), 20);
  };

  /* 3 · the downloads page's line is the same text in five states */
  var baseDl = dlRender;
  var lastDl = '';
  dlRender = function () {
    baseDl();
    if (dlState.textContent !== lastDl) {
      uxSwap(dlState);
      lastDl = dlState.textContent;
    }
  };

  /* 7 · an update that has finished downloading says so, with the check drawn */
  if (bridge) {
    var lastPhase = '';
    bridge.onUpdate(function (state) {
      var next = (state && state.phase) || '';
      if (next === lastPhase) return;
      if (next === 'ready') uxToast('VERSION ' + (state.version || '') + ' IS READY · RESTART INSTALLS IT', 'ok');
      else if (next === 'available') uxToast('VERSION ' + (state.version || '') + ' IS OUT · GET DOWNLOADS IT', 'warn');
      else if (next === 'failed') uxToast('THE UPDATE COULD NOT BE DOWNLOADED', 'bad');
      else if (next === 'current') uxToast('THIS IS THE NEWEST BUILD', 'info');
      lastPhase = next;
    });
  }

  /* 2 + 3 · every number and every state word, watched once */
  function uxWatch(sel, onChange) {
    Array.prototype.slice.call(document.querySelectorAll(sel)).forEach(function (el) {
      var seen = el.textContent;
      var run = function () {
        if (el.textContent === seen) return;
        seen = el.textContent;
        onChange(el);
      };
      new MutationObserver(run).observe(el, { childList: true, characterData: true, subtree: true });
    });
  }
  uxWatch('#statVbucks, #statRank, #statReload, #statPass, #libCount, #dlPct, #gameVer, #settingsVer, #relVer', uxPop);
  uxWatch('#ctaText, #ctaPlay, #modePick, #homeRelVer', uxSwap);

  /* the tiles and their posters are built above; these two need the DOM they make */
  uxTiltTiles();
  uxSkeletonPosters();
  uxRevealText($('#pageLibrary .libHead h1'));
})();