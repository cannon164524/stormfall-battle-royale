/* Stormfall — Season 10. The boot watchdog: if the module has not started
   after nine seconds the game says so instead of showing a blue void. */
setTimeout(function () {
    if (!window.__sfBooted) {
      var e = document.getElementById('bootError');
      if (e) e.classList.remove('hide');
    }
  }, 9000);
