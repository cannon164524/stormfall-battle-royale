/* Stormfall — the update bar, in the game.
 *
 * It used to be a Windows dialog and a browser tab. It is a bar now, drawn in the
 * game's own HUD: the version that is out, a progress bar while it downloads
 * itself into the app, and RESTART when it is ready. Nothing here runs in a
 * browser: without the window's bridge the page is exactly the browser build.
 * The window sends the state — it is `electron/main.cjs` that asks GitHub, tails
 * the download and swaps the exe — so this file only draws it. */
(function () {
  var bridge = window.stormfall;
  if (!bridge || typeof bridge.onUpdate !== 'function') return;

  var STYLE_ID = 'sfUpdateStyle';
  if (!document.getElementById(STYLE_ID)) {
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = [
      '#sfUpdate{position:fixed;top:84px;left:50%;transform:translateX(-50%);z-index:58;display:none;',
      'align-items:center;gap:14px;padding:9px 14px 9px 16px;max-width:min(620px,94vw);',
      'background:linear-gradient(180deg,rgba(14,28,50,.96),rgba(5,11,22,.97));',
      'border:1px solid rgba(79,195,255,.36);',
      'clip-path:polygon(0 0,calc(100% - 14px) 0,100% 14px,100% 100%,14px 100%,0 calc(100% - 14px));',
      'box-shadow:0 16px 40px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.06);',
      "font-family:'Barlow Semi Condensed','Helvetica Neue',Arial,sans-serif;color:#eaf3ff}",
      '#sfUpdate.on{display:flex}',
      '#sfUpdate .sfuDot{width:8px;height:8px;border-radius:50%;background:#4fc3ff;',
      'box-shadow:0 0 10px rgba(79,195,255,.9);flex:none}',
      "#sfUpdate .sfuBody{display:flex;flex-direction:column;gap:1px;min-width:0}",
      "#sfUpdate .sfuKicker{font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;",
      'font-size:9px;font-weight:700;letter-spacing:.24em;color:rgba(234,243,255,.55);',
      'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:280px}',
      "#sfUpdate .sfuText{font-family:'Anton',Impact,sans-serif;font-style:italic;font-size:15px;",
      'line-height:1.05;letter-spacing:.02em;color:#fff;white-space:nowrap}',
      '#sfUpdate .sfuBar{width:130px;height:5px;background:rgba(255,255,255,.12);overflow:hidden;flex:none}',
      '#sfUpdate .sfuBar i{display:block;height:100%;width:0%;',
      'background:linear-gradient(90deg,#7fe3ff,#4b9cff);transition:width .2s linear}',
      '#sfUpdate .sfuPct{font-family:Anton,Impact,sans-serif;font-size:13px;color:#8fe3ff;min-width:34px;text-align:right}',
      "#sfUpdate button{font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif;font-size:10.5px;",
      'font-weight:700;letter-spacing:.18em;padding:7px 14px;cursor:pointer;',
      'border:1px solid rgba(79,195,255,.45);background:rgba(79,195,255,.14);color:#cfe9ff}',
      '#sfUpdate button.main{border:0;color:#04121e;background:linear-gradient(180deg,#8fe8ff,#3fb6e8);',
      'box-shadow:0 8px 20px rgba(40,150,220,.35)}',
      '#sfUpdate button:hover{filter:brightness(1.12)}',
      '#sfUpdate .sfuClose{padding:5px 9px;border-color:rgba(255,255,255,.2);',
      'background:none;color:rgba(234,243,255,.55);font-size:12px}',
    ].join('');
    document.head.appendChild(style);
  }

  var bar = document.createElement('div');
  bar.id = 'sfUpdate';
  bar.innerHTML =
    '<span class="sfuDot"></span>' +
    '<span class="sfuBody"><span class="sfuKicker">STORMFALL UPDATE</span>' +
    '<span class="sfuText"></span></span>' +
    '<span class="sfuBar"><i></i></span>' +
    '<span class="sfuPct"></span>' +
    '<button class="main sfuGo" type="button">GET</button>' +
    '<button class="sfuPage" type="button">PAGE</button>' +
    '<button class="sfuClose" type="button">×</button>';
  document.body.appendChild(bar);

  var kicker = bar.querySelector('.sfuKicker');
  var text = bar.querySelector('.sfuText');
  var track = bar.querySelector('.sfuBar');
  var fill = bar.querySelector('.sfuBar i');
  var pct = bar.querySelector('.sfuPct');
  var go = bar.querySelector('.sfuGo');
  var page = bar.querySelector('.sfuPage');
  var close = bar.querySelector('.sfuClose');
  var timer = 0;

  function size(bytes) {
    if (!bytes) return '';
    return bytes > 1048576 ? Math.round(bytes / 1048576) + ' MB' : Math.round(bytes / 1024) + ' KB';
  }

  function show(on) {
    bar.classList.toggle('on', !!on);
  }

  function render(state) {
    if (!state || typeof state.phase !== 'string') return;
    clearTimeout(timer);
    var phase = state.phase;
    var version = state.version || '';

    show(phase === 'available' || phase === 'downloading' || phase === 'ready' ||
      phase === 'failed' || phase === 'current');
    if (!bar.classList.contains('on')) return;

    kicker.textContent = 'STORMFALL UPDATE';
    track.style.display = phase === 'downloading' ? '' : 'none';
    pct.style.display = phase === 'downloading' || phase === 'ready' ? '' : 'none';
    page.style.display = phase === 'failed' || (phase === 'available' && !state.portable) ? '' : 'none';
    go.style.display = phase === 'available' || phase === 'ready' ? '' : 'none';
    go.classList.toggle('main', phase === 'available' || phase === 'ready');

    if (phase === 'available') {
      go.textContent = 'GET';
      fill.style.width = '0%';
      pct.textContent = '';
      text.textContent = version + ' IS OUT' + (state.size ? ' · ' + size(state.size) : '');
    } else if (phase === 'downloading') {
      go.textContent = 'GET';
      text.textContent = 'DOWNLOADING ' + version;
      fill.style.width = (state.percent || 0) + '%';
      pct.textContent = (state.percent || 0) + '%';
    } else if (phase === 'ready') {
      go.textContent = 'RESTART';
      text.textContent = version + ' IS READY';
      fill.style.width = '100%';
      pct.textContent = '100%';
    } else if (phase === 'failed') {
      kicker.textContent = String(state.error || 'THE UPDATE FAILED').toUpperCase().slice(0, 120);
      text.textContent = 'COULD NOT GET ' + version;
    } else if (phase === 'current') {
      text.textContent = 'UP TO DATE · ' + version;
      timer = setTimeout(function () { show(false); }, 4000);
    }
  }

  go.addEventListener('click', function () {
    if (update.phase === 'ready') bridge.updateInstall();
    else bridge.updateDownload();
  });

  page.addEventListener('click', function () {
    bridge.openExternal('https://github.com/cannon164524/stormfall-battle-royale/releases/latest');
  });

  close.addEventListener('click', function () {
    show(false);
    bridge.updateDismiss();
  });

  var update = { phase: 'none' };
  bridge.onUpdate(function (state) {
    update = state || update;
    render(update);
  });
})();
