/* Stormfall — the desktop shell, on the page's side.
 *
 * In a browser the two "play fullscreen" buttons open a tab of their own. In the
 * app the window is already the screen, so they set the window instead and the
 * page never leaves. Nothing here depends on the app: without the bridge the
 * page is exactly the browser build. */
(function () {
  var desk = window.stormfall;
  var onPage = !!desk && typeof desk.setFullscreen === 'function';
  var Ctx = window.AudioContext || window.webkitAudioContext;
  var audio = null;
  var sounds = {};

  /* Real sound files, from assets/audio, for the UI. The game's own sound, if a
     build has any, is left alone: this only ever plays on a click. */
  function load(name) {
    if (!audio || name in sounds || !window.fetch) return;
    sounds[name] = null;
    fetch('assets/audio/' + name + '.wav')
      .then(function (res) { return res.ok ? res.arrayBuffer() : Promise.reject(new Error('missing')); })
      .then(function (bytes) { return audio.decodeAudioData(bytes); })
      .then(function (buffer) { sounds[name] = buffer; })
      .catch(function () { /* the UI stays silent instead of breaking */ });
  }

  function play(name, level) {
    load(name);
    var buffer = sounds[name];
    if (!buffer) return;
    var source = audio.createBufferSource();
    var gain = audio.createGain();
    source.buffer = buffer;
    gain.gain.value = level == null ? 0.45 : level;
    source.connect(gain);
    gain.connect(audio.destination);
    source.start();
  }

  function wake() {
    if (audio || !Ctx) return;
    try { audio = new Ctx(); } catch (e) { audio = null; }
    if (!audio) return;
    load('ui-click');
    load('ui-switch');
  }

  window.addEventListener('pointerdown', wake, { once: true });
  window.addEventListener('keydown', wake, { once: true });

  /* Every button in the shell and the game clicks; tabs switch. Captured, so a
     button that stops the event still sounds. */
  document.addEventListener('pointerdown', function (event) {
    var el = event.target && event.target.closest
      ? event.target.closest('button, .tab, .modeBtn, .card, .tier, .slot, .invSlot')
      : null;
    if (!el || !audio) return;
    if (el.classList.contains('tab')) play('ui-switch', 0.32);
    else play('ui-click', 0.4);
  }, true);

  /* The lobby gets the pack's own backdrop under its gradient: a real texture
     file instead of a flat colour. */
  var menu = document.getElementById('menu');
  if (menu) {
    var backdrop = document.createElement('div');
    backdrop.style.cssText = 'position:absolute;inset:0;z-index:1;pointer-events:none;opacity:.22;' +
      'background-image:url(assets/textures/water.png),url(assets/menu.png);' +
      'background-size:256px,cover;background-position:center,center;background-repeat:repeat,no-repeat';
    menu.appendChild(backdrop);
  }

  if (!onPage) return;

  document.documentElement.classList.add('desktop');

  /* What the two launchers get back instead of a window: a document that takes
     writing and does nothing, and a location that takes being pointed
     somewhere. They only ever check for null, fill it in, and close it. */
  var quiet = {
    document: {
      open: function () {},
      write: function () {},
      close: function () {},
      getElementById: function () { return null; },
    },
    location: { href: '', replace: function () {}, assign: function () {} },
    close: function () {},
    focus: function () {},
    postMessage: function () {},
  };

  var openTab = window.open;
  window.open = function (url) {
    var target = typeof url === 'string' ? url : '';
    if (target === 'about:blank' || target.indexOf('#fullscreen') >= 0) {
      desk.setFullscreen(true);
      return quiet;
    }
    return openTab.apply(this, arguments);
  };
})();
