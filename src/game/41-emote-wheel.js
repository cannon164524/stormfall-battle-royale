/* =========================================================================
   EMOTE WHEEL
   ========================================================================= */
/* Hold the emote key and four emotes open around the crosshair: the pointer
   picks one — up dances, right waves, down sits, left points — and letting go
   plays it. Your own body does the pose, the friend's screen draws the same
   pose on your body and hears it where you stand, and the emote ends the
   moment you move or fire. It opens in the pre-game lobby as well, and a
   knocked body or the storm's last ring cannot emote at all. */
const EMOTES = [
  { id: 'dance', label: 'DANCE' },
  { id: 'wave', label: 'WAVE' },
  { id: 'sit', label: 'SIT' },
  { id: 'point', label: 'POINT' },
];
const EMOTE_IDS = EMOTES.map((em) => em.id);
const EMOTE_SOUND = { dance: 'emoteDance', wave: 'emoteWave', sit: 'emoteSit', point: 'emotePoint' };
/* Where each emote sits on the wheel, as an atan2 angle of the pointer from
   the middle: up (top), right, down, left — the same order as EMOTES. */
const EMOTE_DIRS = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
const EMOTE_WHEEL_MIN = 30;      // pixels the pointer must leave the middle to pick

const emote = { id: '', t0: 0 };
const emoteWheel = { open: false, dx: 0, dy: 0, pick: -1 };

function emoteWheelOpen() { return emoteWheel.open; }

/* The storm's last ring: the final countdown, its collapse, and the quiet
   after it. Nothing may be started through it. */
function stormLastRing() {
  if (!storm.active) return false;
  if (storm.state === 'done') return true;
  return storm.phase >= STORM_PHASES.length - 1;
}

function emoteAllowed() {
  if (state.phase !== 'play' && state.phase !== 'staging') return false;
  if (!player.alive || player.out || player.knocked) return false;
  if (player.dropping || player.inBus || player.driving || player.rider) return false;
  if (gulag.active || state.ended) return false;
  if (stormLastRing()) return false;
  return true;
}

/* Moving or firing is what takes an emote off the body. */
function emoteWantsOut() {
  if (input.fwd || input.right || input.jump || input.slideHeld) return true;
  if (input.fire || input.fireJust || input.dashJust) return true;
  // a dash, a slide or a mantle is asked for on its own key, not through the
  // move axes: the body is moving even before the axes say so
  if (state.time < (player.dashingUntil || 0) || state.time < (player.slidingUntil || 0)) return true;
  if (state.time < (player.mantlingUntil || 0)) return true;
  return false;
}

function playEmote(id) {
  if (!emoteAllowed() || EMOTE_IDS.indexOf(id) < 0) return;
  emote.id = id;
  emote.t0 = state.time;
  if (player.rig) player.rig.emote = { id: id, t0: state.time };
  if (net.connected) netSend({ t: 'emote', id: id });
  const kind = EMOTE_SOUND[id];
  if (kind) sfx(kind);
}

function stopEmote(send) {
  if (!emote.id) return;
  emote.id = '';
  emote.t0 = 0;
  if (player.rig) player.rig.emote = null;
  if (send !== false && net.connected) netSend({ t: 'emote', id: '' });
}

function emoteReset() {
  emote.id = '';
  emote.t0 = 0;
  emoteWheel.open = false;
  emoteWheel.dx = 0;
  emoteWheel.dy = 0;
  emoteWheel.pick = -1;
  const el = document.getElementById('emoteWheel');
  if (el) {
    el.classList.add('hide');
    el.classList.remove('hasPick');
    const picks = el.querySelectorAll('.ewPick');
    for (let i = 0; i < picks.length; i++) picks[i].classList.remove('on');
  }
  if (player.rig) player.rig.emote = null;
  if (net.remoteRig) net.remoteRig.emote = null;
  for (let i = 0; i < bots.length; i++) {
    if (bots[i] && bots[i].rig) bots[i].rig.emote = null;
  }
}

/* The sound of a friend's emote is heard where their body stands. */
function sfxEmote(id, pos) {
  const kind = EMOTE_SOUND[id];
  if (!kind || !pos) return;
  sfxPanned(kind, pos);
}

/* ---------------- the wheel ---------------- */
function emoteCanOpen() {
  if (keyCapture) return false;
  if (invOpen || vendOpen || fitPickerOpen) return false;
  const hold = document.getElementById('holdCard');
  if (hold && !hold.classList.contains('hide')) return false;
  return emoteAllowed();
}

function emotePickFromPointer() {
  const m = Math.hypot(emoteWheel.dx, emoteWheel.dy);
  if (m < EMOTE_WHEEL_MIN) return -1;
  const a = Math.atan2(emoteWheel.dy, emoteWheel.dx);
  let best = 0;
  let bd = Math.PI * 2;
  for (let i = 0; i < EMOTE_DIRS.length; i++) {
    let d = Math.abs(a - EMOTE_DIRS[i]);
    if (d > Math.PI) d = Math.PI * 2 - d;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}

function renderEmoteWheel() {
  const pick = emotePickFromPointer();
  if (pick === emoteWheel.pick) return;
  emoteWheel.pick = pick;
  const el = document.getElementById('emoteWheel');
  if (!el) return;
  el.classList.toggle('hasPick', pick >= 0);
  const picks = el.querySelectorAll('.ewPick');
  for (let i = 0; i < picks.length; i++) picks[i].classList.toggle('on', i === pick);
}

function openEmoteWheel() {
  if (emoteWheel.open) return;
  emoteWheel.open = true;
  emoteWheel.dx = 0;
  emoteWheel.dy = 0;
  emoteWheel.pick = -1;
  const el = document.getElementById('emoteWheel');
  if (el) {
    el.classList.remove('hide', 'hasPick');
    const picks = el.querySelectorAll('.ewPick');
    for (let i = 0; i < picks.length; i++) picks[i].classList.remove('on');
  }
  sfx('switch');
}

function closeEmoteWheel(commit) {
  if (!emoteWheel.open) return;
  const idx = commit ? emotePickFromPointer() : -1;
  emoteWheel.open = false;
  emoteWheel.dx = 0;
  emoteWheel.dy = 0;
  emoteWheel.pick = -1;
  const el = document.getElementById('emoteWheel');
  if (el) {
    el.classList.add('hide');
    el.classList.remove('hasPick');
    const picks = el.querySelectorAll('.ewPick');
    for (let i = 0; i < picks.length; i++) picks[i].classList.remove('on');
  }
  if (idx >= 0) playEmote(EMOTES[idx].id);
}

/* Per frame, before the body moves: the emote is dropped the moment the body
   is asked to move or fire, and the wheel is put away with it. */
function updateEmote(dt) {
  const live = emoteAllowed();
  if (!live || emoteWantsOut()) {
    if (emoteWheel.open) closeEmoteWheel(false);
    if (emote.id) stopEmote();
    return;
  }
  if (emoteWheel.open) renderEmoteWheel();
}

/* ---------------- input ---------------- */
window.addEventListener('keydown', (e) => {
  if (keyCapture || e.repeat) return;
  if (actionForCode(e.code) !== 'emote') return;
  if (!emoteCanOpen()) return;
  e.preventDefault();
  openEmoteWheel();
});

window.addEventListener('keyup', (e) => {
  if (actionForCode(e.code) !== 'emote') return;
  if (!emoteWheel.open) return;
  e.preventDefault();
  closeEmoteWheel(true);
});

document.addEventListener('mousedown', (e) => {
  if (keyCapture) return;
  if (actionForCode('Mouse' + e.button) !== 'emote') return;
  if (!emoteCanOpen()) return;
  e.preventDefault();
  openEmoteWheel();
});

document.addEventListener('mouseup', (e) => {
  if (actionForCode('Mouse' + e.button) !== 'emote') return;
  if (!emoteWheel.open) return;
  closeEmoteWheel(true);
});

/* Under pointer lock the wheel reads the motion of the mouse; without it the
   pointer's own place against the middle of the screen. */
document.addEventListener('mousemove', (e) => {
  if (!emoteWheel.open) return;
  if (document.pointerLockElement === canvas) {
    emoteWheel.dx += e.movementX || 0;
    emoteWheel.dy += e.movementY || 0;
  } else {
    emoteWheel.dx = e.clientX - window.innerWidth / 2;
    emoteWheel.dy = e.clientY - window.innerHeight / 2;
  }
  const m = Math.hypot(emoteWheel.dx, emoteWheel.dy);
  const cap = 150;
  if (m > cap) {
    emoteWheel.dx = (emoteWheel.dx / m) * cap;
    emoteWheel.dy = (emoteWheel.dy / m) * cap;
  }
});

/* losing the window lets the wheel go without choosing anything */
window.addEventListener('blur', () => { if (emoteWheel.open) closeEmoteWheel(false); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && emoteWheel.open) closeEmoteWheel(false);
});

/* ---------------- the poses ----------------
   animateRig() has already written this frame's stance; every limb the emote
   uses is set here, so the body stands in the pose and nothing of the walk is
   left in it. `t` is the shared clock, so the same emote moves the same way on
   both screens. */
function applyEmotePose(rig, t) {
  const em = rig.emote;
  if (!em || !em.id) return;
  const e = Math.max(0, t - (em.t0 || 0));
  rig.body.position.x = 0;
  rig.body.position.y = 0;
  rig.body.position.z = 0;
  rig.body.rotation.x = 0;
  rig.body.rotation.y = 0;
  rig.body.rotation.z = 0;
  rig.legL.position.y = 0.4;
  rig.legR.position.y = 0.4;
  rig.legL.position.z = 0;
  rig.legR.position.z = 0;
  rig.legL.rotation.x = 0;
  rig.legR.rotation.x = 0;
  rig.armGun.rotation.x = POSE.gunRest.sh;
  rig.armGun.rotation.z = 0.14;
  rig.elbowGun.rotation.x = POSE.gunRest.el;
  rig.armOff.rotation.x = POSE.offRest.sh;
  rig.armOff.rotation.z = -0.18;
  rig.elbowOff.rotation.x = POSE.offRest.el;
  rig.mount.rotation.x = GUN_LEVEL;
  rig.mount.rotation.z = 0;

  if (em.id === 'dance') {
    // a bounce on the beat, the hips swaying and the arms trading places
    const beat = e * 6.6;
    const swing = Math.sin(beat);
    const sway = Math.sin(beat * 0.5);
    const bounce = Math.abs(swing);
    rig.body.position.y = bounce * 0.12 - 0.02;
    rig.body.position.x = sway * 0.15;
    rig.body.rotation.z = sway * 0.17;
    rig.body.rotation.y = swing * 0.32;
    rig.body.rotation.x = -0.05 + bounce * 0.07;
    rig.legL.rotation.x = -Math.max(0, swing) * 0.4;
    rig.legR.rotation.x = -Math.max(0, -swing) * 0.4;
    rig.armGun.rotation.x = -1.2 + swing * 0.55;
    rig.elbowGun.rotation.x = -0.7 - swing * 0.35;
    rig.armOff.rotation.x = -1.2 - swing * 0.55;
    rig.elbowOff.rotation.x = -0.7 + swing * 0.35;
    rig.armGun.rotation.z = 0.22;
    rig.armOff.rotation.z = -0.22;
    rig.mount.rotation.x = GUN_LEVEL - swing * 0.3;
  } else if (em.id === 'wave') {
    // the free arm up over the shoulder, the hand swinging hello
    const w = e * 8.4;
    rig.body.rotation.z = Math.sin(e * 1.9) * 0.045;
    rig.armOff.rotation.x = -2.3;
    rig.armOff.rotation.z = -0.32 + Math.sin(w) * 0.5;
    rig.elbowOff.rotation.x = -0.5 + Math.sin(w) * 0.22;
    rig.armGun.rotation.x = POSE.gunRest.sh + 0.16;
  } else if (em.id === 'sit') {
    // sat down with the legs out in front, breathing
    const br = Math.sin(e * 1.7) * 0.012;
    rig.body.position.y = -0.36 + br;
    rig.body.rotation.x = -0.14;
    rig.legL.position.y = 0.2;
    rig.legR.position.y = 0.2;
    rig.legL.position.z = 0.33;
    rig.legR.position.z = 0.33;
    rig.legL.rotation.x = -1.42;
    rig.legR.rotation.x = -1.48 + Math.sin(e * 3.1) * 0.05;
    rig.armGun.rotation.x = 0.2 + br;
    rig.elbowGun.rotation.x = -0.3;
    rig.armOff.rotation.x = 0.24 + br;
    rig.elbowOff.rotation.x = -0.26;
  } else if (em.id === 'point') {
    // the free arm straight out ahead, jabbing at what is in front
    const jab = Math.sin(e * 3.4) * 0.06;
    rig.body.rotation.y = 0.12;
    rig.body.rotation.x = -0.06;
    rig.armOff.rotation.x = -1.52 - jab;
    rig.armOff.rotation.z = -0.08;
    rig.elbowOff.rotation.x = 0.05;
    rig.armGun.rotation.x = POSE.gunRest.sh + 0.14;
  }
}
