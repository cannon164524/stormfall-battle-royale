/* =========================================================================
   THE INFINITE ANNOUNCER
   The lines the Infinite events are called with, after Fortnite: Infinite:

   - "Infinite arrival, Level ___" when Infinites come into a match (the Run's
     own level past ten is "unknown");
   - "Infinite Showdown" when the match is an Infinite Showdown;
   - "Infinite eliminated" when you take an Infinite out;
   - "Infinite Royale!" when the match is won and the Run climbs.

   Every line is spoken in the device's own voice and captioned in #annCap, the
   same way the Gulag says "What happened?" — so on a phone with no voice the
   caption still carries the line. The caption lives beside #gulagCap in
   index.html and wears the same shape, with the Infinite gold at its edge.
   ========================================================================= */

let infiniteCapTimer = 0;

function infiniteSay(line) {
  const text = String(line || '');
  if (!text) return;
  const cap = document.getElementById('annCap');
  const txt = document.getElementById('annLine');
  if (cap && txt) {
    txt.textContent = text;
    cap.classList.remove('hide');
  }
  clearTimeout(infiniteCapTimer);
  infiniteCapTimer = setTimeout(() => {
    const c = document.getElementById('annCap');
    if (c) c.classList.add('hide');
  }, 3200);
  if (!('speechSynthesis' in window) || !window.SpeechSynthesisUtterance) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = 0.95;
    u.pitch = 0.85;
    const voices = speechSynthesis.getVoices();
    const v = voices.find((x) => /^en/i.test(x.lang) && !/female/i.test(x.name) &&
      /daniel|aaron|fred|alex|david|tom|male/i.test(x.name)) ||
      voices.find((x) => /^en/i.test(x.lang));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch (e) { /* no speech here: the caption carries the line */ }
}

/* One line, or a list said one after another with a beat between each. */
function infiniteAnnounce(lines) {
  const list = Array.isArray(lines) ? lines : [lines];
  let at = 0;
  for (let i = 0; i < list.length; i++) {
    const line = list[i];
    if (!line) continue;
    if (at === 0) infiniteSay(line);
    else setTimeout(() => infiniteSay(line), at);
    at += 3200;
  }
}

/* A fresh match clears any caption the last one left on screen. */
function infiniteAnnounceReset() {
  clearTimeout(infiniteCapTimer);
  const cap = document.getElementById('annCap');
  if (cap) cap.classList.add('hide');
}
