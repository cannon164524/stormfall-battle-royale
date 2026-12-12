/* =========================================================================
   UI CRAFT
   ========================================================================= */
/* The lobby's twenty transitions, wired. The rules are at the end of
   css/game.css under the same name; this file only puts the classes on the
   things the lobby already draws, and never adds a feature of its own.

   Two things shape what is possible here:

   - The lobby's text is written by the game — setMode() sets #queueMode, the
     party code sets #partyAReady — so nothing in this file may take a lobby
     element's children. A swap is therefore an animation on the element
     itself (it keeps its text; the element moves), not a new span around it.
   - The single HTML file has the same lobby, so everything here works in both
     builds. The match has its own block, under html.desktop, and is only ever
     run there.

   Reduce motion (Settings → Reduce motion) and Performance mode both settle
   the whole thing in CSS; this file asks rather than fights. */

const UX_MOTION = () => !document.body.classList.contains('less-motion');
const UX_DESKTOP = () => document.documentElement.classList.contains('desktop');

/* The game's toast() writes into the match HUD, which is not on screen in the
   lobby, so every toast fired out here used to vanish. The lobby gets a host of
   its own and the same call lands in whichever is showing — the two lines below
   are the whole of that, and they are here at the top because boot() can raise
   a toast of its own before this file's bottom is reached. */
function uxLobbyToast(text, cls) {
  const host = document.getElementById('lobbyToasts');
  if (!host || !text) return;
  const el = document.createElement('div');
  el.className = 'uxToast' + (cls ? ' ' + cls : '');
  const mark = document.createElement('span');
  mark.className = 'uxToastMark';
  const body = document.createElement('span');
  body.textContent = String(text);
  el.appendChild(mark);
  el.appendChild(body);
  host.appendChild(el);
  while (host.childElementCount > 3) host.firstElementChild.remove();
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => { if (el.parentNode) el.remove(); }, 240);
  }, 2400);
}

const uxBaseToast = toast;
toast = function (text, cls) {
  const host = document.getElementById('lobbyToasts');
  if (state.phase === 'menu' && host) {
    uxLobbyToast(text, cls === 'sub' ? '' : cls);
    return;
  }
  uxBaseToast(text, cls);
};

/* ---------------- 2 · number pop-in ----------------
   A number that changed lands from above with a small overshoot. It is one
   class, removed again, so the same element can pop every time it changes. */
function uxPop(el) {
  if (!el || !UX_MOTION()) return;
  el.classList.remove('uxPop');
  void el.offsetWidth;              // restart, rather than skip, the animation
  el.classList.add('uxPop');
  clearTimeout(el.__uxPopT);
  el.__uxPopT = setTimeout(() => el.classList.remove('uxPop'), 560);
}

/* ---------------- 3 · text state swaps ---------------- */
function uxSwap(el) {
  if (!el || !UX_MOTION()) return;
  el.classList.remove('uxSwapped');
  void el.offsetWidth;
  el.classList.add('uxSwapped');
  clearTimeout(el.__uxSwapT);
  el.__uxSwapT = setTimeout(() => el.classList.remove('uxSwapped'), 400);
}

/* Watch a set of elements and say what happened to each. One observer for the
   lobby's numbers, one for its state words: the game writes all of them with
   textContent, so a mutation is the only reliable signal. */
function uxWatch(selector, onEach) {
  if (!window.MutationObserver) return;
  const list = document.querySelectorAll(selector);
  list.forEach((el) => {
    let seen = el.textContent;
    const check = () => {
      if (el.textContent === seen) return;
      seen = el.textContent;
      onEach(el);
    };
    new MutationObserver(check).observe(el, { childList: true, characterData: true, subtree: true });
  });
}

/* ---------------- 4 · confetti burst ---------------- */
function uxConfetti(el, count, colors) {
  if (!UX_MOTION()) return;
  const host = document.createElement('div');
  host.className = 'uxConfetti';
  const r = el && el.getBoundingClientRect ? el.getBoundingClientRect() : null;
  const cx = r && r.width ? r.left + r.width / 2 : window.innerWidth / 2;
  const cy = r && r.height ? r.top + r.height / 2 : window.innerHeight / 2;
  const cols = colors || ['#4fc3ff', '#9be84f', '#ffc844', '#ff5d8f', '#dfe4ff'];
  const n = count || 16;
  for (let i = 0; i < n; i++) {
    const bit = document.createElement('i');
    const ang = (Math.PI * 2 * i) / n + Math.random() * 0.6;
    const dist = 58 + Math.random() * 96;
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
  setTimeout(() => { if (host.parentNode) host.remove(); }, 1500);
}

/* ---------------- 1 · 3D tilt ----------------
   The mode cards are the lobby's posters: the pointer's place on one is its
   rotation, with a highlight that follows the same point. The card's own
   hover already moves it up two pixels, so the inline transform here is only
   there while the pointer is, and is cleared the moment it leaves. */
function uxTiltCards() {
  document.querySelectorAll('.modeBtn').forEach((card) => {
    if (card.dataset.uxTilt === '1') return;
    card.dataset.uxTilt = '1';
    card.classList.add('uxTilt');
    if (!card.querySelector('.uxGlare')) {
      const glare = document.createElement('span');
      glare.className = 'uxGlare';
      card.appendChild(glare);
    }
    card.addEventListener('pointermove', (event) => {
      if (!UX_MOTION() || event.pointerType === 'touch') return;
      const r = card.getBoundingClientRect();
      if (!r.width) return;
      const px = (event.clientX - r.left) / r.width;
      const py = (event.clientY - r.top) / r.height;
      card.classList.add('uxTilting');
      card.style.transform = 'perspective(780px) rotateY(' + ((px - 0.5) * 10).toFixed(2) +
        'deg) rotateX(' + ((0.5 - py) * 10).toFixed(2) + 'deg) translateY(-2px)';
      card.style.setProperty('--uxgx', (px * 100).toFixed(1) + '%');
      card.style.setProperty('--uxgy', (py * 100).toFixed(1) + '%');
    });
    const rest = () => {
      card.classList.remove('uxTilting');
      card.style.transform = '';
    };
    card.addEventListener('pointerleave', rest);
    card.addEventListener('pointercancel', rest);
  });
}

/* ---------------- 5 · gooey plus reveal ----------------
   The lobby size's plus throws a mass. The mode list already opens out of the
   mode bar; its own rule in the stylesheet blurs it into shape. */
function uxGooeyPlus() {
  ['botPlus', 'botMinus'].forEach((id) => {
    const btn = document.getElementById(id);
    if (!btn || btn.dataset.uxGoo === '1') return;
    btn.dataset.uxGoo = '1';
    const blob = document.createElement('span');
    blob.className = 'uxGooBlob';
    btn.appendChild(blob);
    btn.addEventListener('pointerdown', () => {
      if (!UX_MOTION()) return;
      btn.classList.remove('uxGooOpen');
      void btn.offsetWidth;
      btn.classList.add('uxGooOpen');
      setTimeout(() => btn.classList.remove('uxGooOpen'), 660);
    });
  });
}

/* ---------------- 7 · success check, drawing itself ----------------
   The tick is drawn by CSS under a moving mask on the chips that light, so
   there is nothing to do here but let the class land — which the game already
   does. This is the one that needs no script; it is named here so the list of
   twenty reads complete in one place. */

/* ---------------- 12 · skeleton loader and reveal ----------------
   The open-rooms list comes from a server. Until it answers, the list holds
   its shape: three rows of the height a room row has, sweeping. */
function uxRoomsSkeleton() {
  const box = document.getElementById('mpRooms');
  if (!box) return;
  const paint = () => {
    // a real row arrived, or the panel is closed: the skeleton is done
    if (box.querySelector('.roomRow, .roomEmpty')) {
      box.querySelectorAll('.roomSkel').forEach((s) => s.remove());
      return;
    }
    if (box.querySelector('.roomSkel')) return;
    if (!document.getElementById('mpRoomsState')) return;
    for (let i = 0; i < 3; i++) {
      const row = document.createElement('div');
      row.className = 'uxSkel roomSkel';
      box.appendChild(row);
    }
  };
  paint();
  new MutationObserver(paint).observe(box, { childList: true });
}

/* ---------------- 13 · text reveal ----------------
   A panel's title arrives word by word. The titles are written once, in the
   markup, so taking their words apart here is safe: nothing rewrites them. */
function uxRevealText(head) {
  if (!head || !UX_MOTION()) return;
  const text = String(head.textContent || '').trim();
  if (!text || head.dataset.uxReveal === text) return;
  head.dataset.uxReveal = text;
  const words = text.split(/\s+/);
  head.classList.add('uxReveal');
  head.textContent = '';
  words.forEach((word, i) => {
    const slot = document.createElement('span');
    const inner = document.createElement('i');
    inner.textContent = word;
    inner.style.animationDelay = (i * 55) + 'ms';
    slot.appendChild(inner);
    head.appendChild(slot);
    head.appendChild(document.createTextNode(' '));
  });
}

function uxRevealPanels() {
  document.querySelectorAll('.menuPanel').forEach((panel) => {
    let wasOpen = !panel.classList.contains('hide');
    new MutationObserver(() => {
      const open = !panel.classList.contains('hide');
      if (open && !wasOpen) {
        const title = panel.querySelector('.mpTitle');
        if (title && !title.dataset.uxReveal) uxRevealText(title);
        const body = panel.querySelector('.mpScroll');
        if (body) {
          body.classList.remove('uxRevealed');
          void body.offsetWidth;
          body.classList.add('uxRevealed');
        }
      }
      wasOpen = open;
    }).observe(panel, { attributes: true, attributeFilter: ['class'] });
  });
}

/* ---------------- 15 · organic shimmer ----------------
   The hero and the message card take the two drifting lights; the classes are
   all this needs. */

/* ---------------- 17 · toast open and close ----------------
   The host and the function that fills it are at the top of this file, where
   toast() itself is re-pointed; this is only the note that says where they are
   drawn (css/game.css, `#lobbyToasts`). */

/* ---------------- 19 · learn more hover ----------------
   A mode card that has more to say says it when pointed at. MODE_DEFS already
   carries every mode's rules, so the line is the mode's own, not new copy. */
function uxModeLearnMore() {
  document.querySelectorAll('.modeBtn').forEach((btn) => {
    const key = btn.dataset.mode;
    const def = MODE_DEFS[key];
    if (!def || btn.querySelector('.modeMore')) return;
    const line = document.createElement('span');
    line.className = 'modeMore';
    const rules = Array.isArray(def.rules) && def.rules.length ? def.rules.join(' · ') : (def.kicker || '');
    line.innerHTML = rules;
    btn.appendChild(line);
  });
}

/* ---------------- 20 · checkbox check ----------------
   The modifiers are a multi-select, so each chip carries a box. The tick is a
   span whose two borders turn into place when the chip is on. */
function uxModifierChecks() {
  document.querySelectorAll('.modChip').forEach((chip) => {
    if (chip.querySelector('.uxTick')) return;
    const tick = document.createElement('span');
    tick.className = 'uxTick';
    chip.appendChild(tick);
  });
}

/* ---------------- 10 · error state shake ----------------
   The two gates and the account card put their reason in an empty box; when
   the box fills, it shakes. CSS does the first shake; this makes the second
   and third reason shake too, since the element is no longer "newly" filled. */
function uxErrorShake(el) {
  if (!el || !UX_MOTION()) return;
  el.classList.remove('uxShake');
  void el.offsetWidth;
  el.classList.add('uxShake');
  clearTimeout(el.__uxShakeT);
  el.__uxShakeT = setTimeout(() => el.classList.remove('uxShake'), 500);
}

/* ---------------- 11 · input clear, with dissolve ----------------
   Escape in one of the lobby's free-text fields lets the words go instead of
   wiping them: they lose their edges, then the field is empty. */
function uxDissolveFields() {
  const fields = ['mpCodeInput', 'mpServerInput', 'accUser', 'accPass', 'adminPass'];
  fields.forEach((id) => {
    const input = document.getElementById(id);
    if (!input || input.dataset.uxDissolve === '1') return;
    input.dataset.uxDissolve = '1';
    input.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !input.value) return;
      event.stopPropagation();
      event.preventDefault();
      input.classList.add('uxDissolve');
      const was = input.value;
      setTimeout(() => {
        input.value = '';
        input.classList.remove('uxDissolve');
        // anything listening to the field is told, once, after the words go
        input.dispatchEvent(new Event('input', { bubbles: true }));
        if (was) input.dispatchEvent(new Event('change', { bubbles: true }));
      }, 260);
    });
  });
}

/* ---------------- 18 · like button ----------------
   A press that worked, with a ring. The chips and the pocket item are the
   lobby's toggles; their press is CSS, their sound is the game's own. */

/* ---------------- 4 · the burst, on the two presses that start something ---- */
function uxDeployBurst() {
  const deploy = document.getElementById('playBtn');
  if (deploy && deploy.dataset.uxBurst !== '1') {
    deploy.dataset.uxBurst = '1';
    deploy.addEventListener('click', () => uxConfetti(deploy, 20), true);
  }
  const ready = document.getElementById('partyReadyBtn');
  if (ready && ready.dataset.uxBurst !== '1') {
    ready.dataset.uxBurst = '1';
    ready.addEventListener('click', () => {
      if (ready.classList.contains('on')) return;   // un-readying throws nothing
      setTimeout(() => uxConfetti(ready, 12, ['#4fc3ff', '#9be84f']), 20);
      uxLobbyToast('READY · THE HOST CAN DEPLOY', 'good');
    }, true);
  }
}

/* ---------------- the wiring ----------------
   Everything above is definitions; this is where the lobby is read once, at
   boot. toast() was re-pointed at the top of the file. */
function uxCraftInit() {
  document.getElementById('lobbyHero')?.classList.add('uxOrganic');
  const motd = document.getElementById('motd');
  if (motd) motd.classList.add('uxOrganic');

  const kicker = document.getElementById('heroKicker');
  if (kicker) kicker.classList.add('uxShimmer');
  const runTop = document.querySelector('.scRunTop b');
  if (runTop && runTop.parentElement) runTop.parentElement.classList.add('uxShimmer');
  const wnVer = document.querySelector('.wnVersion b');
  if (wnVer) wnVer.classList.add('uxShimmer');

  uxTiltCards();
  uxGooeyPlus();
  uxModeLearnMore();
  uxModifierChecks();
  uxDissolveFields();
  uxRoomsSkeleton();
  uxRevealPanels();
  uxDeployBurst();

  // 2 · every number the lobby shows, popped when it changes
  uxWatch('#cashAmount, #vbAmount, #botCount, #rankRp, #passXp, #passTier, #queueBots, #infLevelTag, #scRunLevel', uxPop);
  // 3 · every state word the lobby swaps
  uxWatch('#queueMode, #mbMode, #verTag, #queueSub, #partyMode, #partyAReady, #partyBReady, #runReadyMine, #runReadyTheirs, #mpStatus', uxSwap);
  // 10 · the reasons a card gives for not going through
  uxWatch('#accErr, #adminErr', uxErrorShake);
}

/* The match, on Windows only: the same verbs on the HUD. The single HTML file
   never gets here — it has no `.desktop` on its root, because there is no app
   around it — and the lobby above is untouched by this. */
function uxCraftDesktop() {
  if (!UX_DESKTOP()) return;
  uxWatch('#ammoMag, #hpNum, #shieldNum, #aliveCount, #stormTime, #matWoodBig, #matGoldBig, #bwLvl, #thPts, #scoreBlue, #scoreRed', uxPop);
  uxWatch('#stormLabel, #stormTag, #lastFoe, #dcTitle', uxSwap);
}

/* the launcher's Store page runs this page in a frame: it opens straight into
   a panel, so there is no lobby there to craft */
if (!document.body.classList.contains('launcherShell')) {
  uxCraftInit();
  uxCraftDesktop();
}
