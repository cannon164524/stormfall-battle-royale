/* Stormfall Launcher — the page side of the launcher window. The window is
   electron/main.cjs: it starts the game on PLAY, checks for updates when this
   page opens, and sends the state this page draws. Without the window's bridge
   the launcher is still the launcher: PLAY walks to the game in this tab. */
(function () {
  var bridge = window.stormfall || null;
  var ROOT = (function () {
    var src = (document.currentScript && document.currentScript.src) || '';
    var at = src.indexOf('js/launcher.js');
    return at >= 0 ? src.slice(0, at) : '';
  })();

  var $ = function (sel) { return document.querySelector(sel); };

  // ---- the state the window sends -------------------------------------------
  var update = { phase: 'none', version: '', percent: 0, size: 0, error: '' };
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
  }

  // ---- the store: the game's own item shop ------------------------------------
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

  // ---- starting the game -------------------------------------------------------
  function startGame() {
    if (running) { if (bridge) bridge.focusGame(); return; }
    if (update.phase === 'ready') { if (bridge) bridge.updateInstall(); return; }
    if (update.phase === 'available' || update.phase === 'failed') {
      if (bridge) bridge.updateDownload();
      else window.open(ROOT + 'anticheat.html', '_self');
      return;
    }
    if (bridge) bridge.launchGame();
    else window.open(ROOT + 'anticheat.html', '_self');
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
    if (running) {
      cta.textContent = 'RUNNING';
      cta.disabled = true;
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
        ctaText.textContent = String(update.error || 'the download failed').slice(0, 120);
      }
      return;
    }
    cta.disabled = false;
    cta.classList.remove('update');
    ctaState.className = 'ctaState';
    cta.textContent = 'PLAY';
    ctaText.textContent = 'Ready to play · Season 10 · Drowned Coast';
  }

  cta.addEventListener('click', startGame);

  // ---- the library, the search, the rail ---------------------------------------
  $('#stormTile').addEventListener('click', function () { show('game'); });
  $('#stormTile').addEventListener('keydown', function (event) {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); show('game'); }
  });
  $('#tilePlay').addEventListener('click', function (event) { event.stopPropagation(); startGame(); });

  navs.forEach(function (n) {
    n.addEventListener('click', function () { show(n.getAttribute('data-page')); play('ui-switch', 0.3); });
  });
  backBtn.addEventListener('click', function () { show('library'); });

  $('#searchInput').addEventListener('input', function () {
    var q = this.value.trim().toLowerCase();
    var hit = !q || 'stormfall'.indexOf(q) >= 0;
    $('#stormTile').style.display = hit ? '' : 'none';
    $('#libEmpty').style.display = hit ? 'none' : 'block';
  });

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
    else if (phase === 'failed') dlState.textContent = String(update.error || 'the download failed');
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
    if (bridge) bridge.checkUpdate();
    else dlState.textContent = 'The check runs in the app, where the launcher is the window.';
  });

  // ---- the settings page ---------------------------------------------------------
  $('#settingsBackup').addEventListener('click', function () { if (bridge) bridge.backUpProfile(); });
  $('#settingsRestore').addEventListener('click', function () { if (bridge) bridge.restoreProfile(); });
  $('#settingsData').addEventListener('click', function () { if (bridge) bridge.openData(); });
  $('#settingsCheck').addEventListener('click', function () { if (bridge) bridge.checkUpdate(); else show('downloads'); });

  // ---- the friends and the room code -------------------------------------------------
  $('#friendsBtn').addEventListener('click', function () { show('game'); });

  // ---- the bridge ---------------------------------------------------------------------
  if (bridge) {
    bridge.onUpdate(function (state) {
      update = state || update;
      ctaRender();
      dlRender();
    });
    bridge.onRunning(function (on) {
      running = !!on;
      ctaRender();
      var go = $('#tilePlay');
      if (go) go.textContent = running ? '\u25B6 Running' : '\u25B6 Launch';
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
    bridge.ready();
  } else {
    $('#relayState').textContent = 'THE LAUNCHER RUNS IN THE APP';
    $('#verLine').textContent = 'playtest build';
    $('#gameVer').textContent = 'playtest';
    $('#settingsVer').textContent = 'playtest build';
    ctaText.textContent = 'Ready to play · the app runs the launcher and the game';
  }

  show('library');
  dlRender();
  ctaRender();
})();