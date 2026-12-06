/* Stormfall — the desktop shell, on the page's side.
 *
 * In a browser the two "play fullscreen" buttons open a tab of their own. In the
 * app the window is already the screen, so they set the window instead and the
 * page never leaves. Nothing here runs when the game is opened in a browser. */
(function () {
  var desk = window.stormfall;
  if (!desk || typeof desk.setFullscreen !== 'function') return;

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
