/* =========================================================================
   INPUT
   ========================================================================= */
const keys = {};

/* Rebindable actions. Mouse buttons are stored as Mouse0 / Mouse1 / Mouse2. */
const KEY_ACTIONS = [
  { id: 'forward', label: 'MOVE FORWARD', def: 'KeyW' },
  { id: 'back', label: 'MOVE BACK', def: 'KeyS' },
  { id: 'left', label: 'MOVE LEFT', def: 'KeyA' },
  { id: 'right', label: 'MOVE RIGHT', def: 'KeyD' },
  { id: 'sprint', label: 'SPRINT', def: 'ShiftLeft' },
  { id: 'dash', label: 'DASH', def: 'AltLeft' },
  { id: 'slide', label: 'SLIDE / MANTLE', def: 'ControlLeft' },
  { id: 'jump', label: 'JUMP', def: 'Space' },
  { id: 'fire', label: 'FIRE / GRAPPLE', def: 'Mouse0' },
  { id: 'aim', label: 'AIM DOWN SIGHTS', def: 'Mouse2' },
  { id: 'reload', label: 'RELOAD', def: 'KeyR' },
  { id: 'interact', label: 'INTERACT', def: 'KeyE' },
  { id: 'build', label: 'BUILD MODE', def: 'KeyQ' },
  { id: 'pocket', label: 'POCKET ITEM', def: 'KeyF' },
  { id: 'heal', label: 'QUICK HEAL', def: 'KeyH' },
  { id: 'drop', label: 'DROP ITEM', def: 'KeyG' },
  { id: 'salvage', label: 'SALVAGE A GUN', def: 'KeyX' },
  { id: 'inventory', label: 'INVENTORY', def: 'KeyI' },
  { id: 'emote', label: 'EMOTE WHEEL', def: 'KeyB' },
];
let keyCapture = null;

function bindOf(action) {
  let custom = null;
  try { custom = profile.keys ? profile.keys[action] : null; } catch (e) { custom = null; }
  if (custom) return custom;
  for (let i = 0; i < KEY_ACTIONS.length; i++) {
    if (KEY_ACTIONS[i].id === action) return KEY_ACTIONS[i].def;
  }
  return '';
}

function actionForCode(code) {
  for (let i = 0; i < KEY_ACTIONS.length; i++) {
    if (bindOf(KEY_ACTIONS[i].id) === code) return KEY_ACTIONS[i].id;
  }
  return '';
}

function codeLabel(code) {
  if (!code) return '—';
  if (code.indexOf('Mouse') === 0) {
    const n = parseInt(code.slice(5), 10);
    return n === 0 ? 'LMB' : n === 2 ? 'RMB' : 'M' + n;
  }
  const map = {
    Space: 'SPACE', ShiftLeft: 'L SHIFT', ShiftRight: 'R SHIFT',
    ControlLeft: 'L CTRL', ControlRight: 'R CTRL', AltLeft: 'L ALT', AltRight: 'R ALT',
    ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT',
    Tab: 'TAB', Enter: 'ENTER', Backspace: 'BACKSPACE', CapsLock: 'CAPS',
  };
  if (map[code]) return map[code];
  if (code.indexOf('Key') === 0) return code.slice(3);
  if (code.indexOf('Digit') === 0) return code.slice(5);
  if (code.indexOf('Numpad') === 0) return 'NUM ' + code.slice(6);
  return code.toUpperCase();
}

function keyHeld(action) {
  const code = bindOf(action);
  return code ? !!keys[code] : false;
}

function updateMoveFromKeys() {
  const f = (keyHeld('forward') ? 1 : 0) - (keyHeld('back') ? 1 : 0);
  const r = (keyHeld('right') ? 1 : 0) - (keyHeld('left') ? 1 : 0);
  input.fwd = f;
  input.right = r;
  input.sprint = keyHeld('sprint');
  input.slideHeld = keyHeld('slide');
}

function interact() {
  if (state.phase === 'staging' || player.inBus) return;
  if (player.driving) { exitVehicle(); return; }
  if (!player.alive || player.dropping || player.knocked) return;
  // a rift gate the HUD has offered is the one E takes: step through to its twin
  if (interactTarget && interactTarget.type === 'gate') { useRiftGate(interactTarget.obj); return; }
  // a knocked enemy: the finish option beats a chest or a van; reviving keeps running
  const downed = nearestKnockedEnemy(3.6);
  if (downed) { finishKnocked(downed); return; }
  const car = nearestVehicle(player.pos, 4.6);
  if (car) { boardVehicle(car); return; }
  const ride = nearestRideBoat(player.pos, 4.6);
  if (ride) { boardAsPassenger(ride); return; }
  if (vendOpen) { closeVending(); return; }
  if (interactTarget) {
    if (interactTarget.type === 'finish') finishKnocked(interactTarget.obj);
    else if (interactTarget.type === 'chest') openChest(interactTarget.obj);
    else if (interactTarget.type === 'deep') startChannel('deep', interactTarget.obj);
    else if (interactTarget.type === 'levee') raiseLevee(interactTarget.obj);
    else if (interactTarget.type === 'ride') boardAsPassenger(interactTarget.obj);
    else if (interactTarget.type === 'loot') pickupLoot(interactTarget.obj);
    else if (interactTarget.type === 'dig') digSprite(interactTarget.obj);
    else if (interactTarget.type === 'van') startChannel('reboot', interactTarget.obj);
    else if (interactTarget.type === 'extract') interactWithSite(interactTarget.obj);
    else if (interactTarget.type === 'relicbank') startChannel('relic', interactTarget.obj);
    else if (interactTarget.type === 'vending') openVending(interactTarget.obj);
    else if (interactTarget.type === 'vault') startChannel('vault', interactTarget.obj);
    else if (interactTarget.type === 'bench') startChannel('bench', interactTarget.obj);
    return;
  }
  const relicSite = (player.relic && state.mode === 'relic') ? nearestExtractSite(player.pos, EXTRACT_RANGE) : null;
  if (relicSite) { startChannel('relic', relicSite); return; }
  const site = (player.spriteId && !player.spriteExtracted) ? nearestExtractSite(player.pos, EXTRACT_RANGE) : null;
  if (site) { interactWithSite(site); return; }
  const van = mateNeedsReboot() ? nearestVan(player.pos, 3.6) : null;
  if (van) { startChannel('reboot', van); return; }
  const chest = nearestChest(3.2);
  if (chest) {
    if (chest.deep) startChannel('deep', chest); else openChest(chest);
    return;
  }
  const shore = nearestLeveeSpot();
  if (shore) { raiseLevee(shore); return; }
  const vm = nearestVending(player.pos, 3.4);
  if (vm) { buyVending(vm); return; }
  const l = nearestLoot(3.2);
  if (l) pickupLoot(l);
}

/* Execute-or-revive: walk up to a knocked opponent and finish them off
   (alternatively let the revive chain tick as before). Now you can take the
   kill even in a knock mode, or risk the revive to deny a reboot. Player-side
   control is the same interact key — finishing is instant, reviving isn't: you
   deliberately interrupt the other team's revive to force a reboot that they
   may not be able to deliver. */
function nearestKnockedEnemy(range) {
  let best = null, bd = range;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || !b.knocked) continue;
    if (state.teamMode && b.team === player.team) continue;
    const d = player.pos.distanceTo(b.pos);
    if (d < bd) { best = b; bd = d; }
  }
  return best;
}

function finishKnocked(b) {
  if (!b || !b.alive || !b.knocked) return;
  b.knocked = false;
  b.bleed = 0;
  damageBot(b, 500, 'You', false, b.pos.clone(), player);
  toast('FINISHED ' + String(b.name || '').toUpperCase(), 'sub');
  shake(0.22);
  hitmarker(true);
  sfx('death');
}

function toggleBuild() {
  if (mod('nobuild')) { toast('BUILDING DISABLED', 'sub'); sfx('reload'); return; }
  if (!player.alive || player.knocked || player.driving || player.inBus || state.phase === 'staging') return;
  buildState.active = !buildState.active;
  if (buildState.active) toast('BUILD MODE', 'sub');
}

function selectSlot(i) {
  if (i < 0 || i > 4) return;
  const changed = player.slot !== i;
  player.slot = i;
  player.reloading = false;
  player.ventEnd = 0;
  player.reloadEnd = 0;
  player.using = null;
  equipHeatSync();
  if (changed) sfx('switch');
  refreshHotbar();
}

function quickHeal() {
  if (!player.alive || player.dropping || player.knocked || player.using) return;
  let best = -1;
  for (let i = 0; i < player.inv.length; i++) {
    const it = player.inv[i];
    if (!it || it.kind !== 'heal') continue;
    const h = HEALS[it.type];
    if (!h) continue;
    const hpNeed = h.hp > 0 && player.hp < player.maxHp;
    const shNeed = h.shield > 0 && player.shield < player.maxShield;
    if (!hpNeed && !shNeed) continue;
    best = i;
    break;
  }
  if (best < 0) { toast('NO HEALS', 'sub'); return; }
  player.slot = best;
  refreshHotbar();
  startUse();
}

window.addEventListener('keydown', (e) => {
  if (keyCapture) return;
  if (e.code !== 'Escape') return;
  const el = document.getElementById('rankRecap');
  if (el && !el.classList.contains('hide')) closeRankedRecap();
});

window.addEventListener('keydown', (e) => {
  if (keyCapture) return;
  // PHOTO MODE holds the match: the free camera owns the keys and the pointer,
  // and the body takes no command until the frame is closed (54-photo-mode.js)
  if (typeof photoModeOn === 'function' && photoModeOn()) {
    keys[e.code] = false;
    return;
  }
  const act = actionForCode(e.code);
  if (e.repeat) {
    if (act === 'jump') e.preventDefault();
    return;
  }
  keys[e.code] = true;
  updateMoveFromKeys();
  if (act === 'jump') e.preventDefault();

  if (state.phase === 'menu' || state.phase === 'over') return;

  if (vendOpen) {
    if (e.code === 'Escape' || act === 'interact') {
      e.preventDefault();
      closeVending();
      return;
    }
    const vendDigit = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
    if (vendDigit >= 0) {
      e.preventDefault();
      buyVending(vendOpen, vendDigit);
      return;
    }
    e.preventDefault();
    return;
  }

  if (act === 'fire') { input.fire = true; input.fireJust = true; }
  if (act === 'aim') aimDown = true;
  if (act === 'heal') quickHeal();

  if (act === 'inventory' || e.code === 'Tab') {
    e.preventDefault();
    toggleInventory();
    return;
  }
  if (e.code === 'Escape') {
    if (invOpen) toggleInventory(false);
    return;
  }
  if (invOpen) return;
  if (act === 'drop') {
    if (player.knocked) { e.preventDefault(); giveUpKnocked(); } else dropCurrentItem();
    return;
  }

  if (act === 'dash') { e.preventDefault(); tryDash(); }
  if (act === 'slide') { e.preventDefault(); trySlide(); }
  if (act === 'jump') { input.jump = true; tryMantle(); }
  input.slideHeld = keyHeld('slide');
  // FORTNITE: B cycles the build material when the build is not already out,
  // and V does it any time; empty hands are the pickaxe (61-fortnite.js)
  if (isFortnite()) {
    if (act === 'build' && !buildState.active) { e.preventDefault(); fnCycleMat(); return; }
    if (e.code === 'KeyV') { e.preventDefault(); fnCycleMat(); return; }
  }
  if (act === 'pocket') usePocket();
  if (act === 'reload') startReload();
  if (act === 'interact') interact();
  if (act === 'build') toggleBuild();
  if (act === 'salvage') salvageGun();

  const digit = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'].indexOf(e.code);
  if (digit >= 0) {
    if (buildState.active) {
      buildState.piece = ['wall', 'floor', 'ramp'][Math.min(2, digit)];
      toast('PLACE ' + buildState.piece.toUpperCase(), 'sub');
    } else {
      selectSlot(digit);
    }
  }
});

window.addEventListener('keyup', (e) => {
  keys[e.code] = false;
  updateMoveFromKeys();
  const act = actionForCode(e.code);
  if (act === 'jump') input.jump = false;
  if (act === 'fire') input.fire = false;
  if (act === 'aim') aimDown = false;
  if (act === 'slide') input.slideHeld = false;
});

function lockPointer() {
  if (COARSE) return;
  try {
    const p = canvas.requestPointerLock && canvas.requestPointerLock();
    if (p && typeof p.catch === 'function') p.catch(function () {});
  } catch (e) { /* ignore */ }
}

canvas.addEventListener('click', () => {
  if (invOpen) return;
  if (typeof photoModeOn === 'function' && photoModeOn()) return;
  if (state.phase !== 'menu' && state.phase !== 'over') {
    if (!document.pointerLockElement) lockPointer();
  }
});

document.addEventListener('mousemove', (e) => {
  // the emote wheel reads the pointer as a direction: the camera stands still
  // while it is open, so pushing toward an emote does not spin the view
  if (typeof photoModeOn === 'function' && photoModeOn()) return;
  if (emoteWheelOpen()) return;
  if (document.pointerLockElement === canvas) {
    input.lookDX += e.movementX || 0;
    input.lookDY += e.movementY || 0;
  } else if (e.target === canvas && (state.phase === 'play' || state.phase === 'drop' ||
    state.phase === 'staging' || state.phase === 'bus')) {
    // Fallback for environments where pointer lock is unavailable
    input.lookDX += (e.movementX || 0) * 0.8;
    input.lookDY += (e.movementY || 0) * 0.8;
  }
});

document.addEventListener('mousedown', (e) => {
  if (keyCapture) return;
  if (typeof photoModeOn === 'function' && photoModeOn()) return;
  if (bigMap.open) return;   // the map is taking the click: no shot is fired at it
  if (state.phase === 'menu' || state.phase === 'over') return;
  if (invOpen) return;
  const act = actionForCode('Mouse' + e.button);
  if (act === 'fire') { input.fire = true; input.fireJust = true; }
  if (act === 'aim') aimDown = true;
});

document.addEventListener('mouseup', (e) => {
  if (keyCapture) return;
  const act = actionForCode('Mouse' + e.button);
  if (act === 'fire') input.fire = false;
  if (act === 'aim') aimDown = false;
});

document.addEventListener('contextmenu', (e) => e.preventDefault());

/* A held trigger must not survive losing the window. Alt-tab, Esc, clicking
   outside the page or the browser dropping pointer lock can all swallow the
   mouseup, which left input.fire stuck true: an automatic gun then kept firing
   and reloading by itself, so the reserve drained with nobody pulling the
   trigger. Clear every combat input whenever focus or lock is lost. */
function clearCombatInput() {
  input.fire = false;
  input.fireJust = false;
  input.jump = false;
  input.slideHeld = false;
  aimDown = false;
}
window.addEventListener('blur', clearCombatInput);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) clearCombatInput();
});
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement) clearCombatInput();
});
window.addEventListener('pointerup', (e) => {
  if (e.pointerType === 'mouse' && e.button === 0) input.fire = false;
});
window.addEventListener('pointercancel', clearCombatInput);

/* ---------------- touch ---------------- */
const stickEl = document.getElementById('stick');
const knobEl = document.getElementById('stickKnob');
let stickId = null;
const stickCenter = { x: 0, y: 0 };

if (COARSE) document.getElementById('touch').classList.remove('hide');

stickEl.addEventListener('pointerdown', (e) => {
  stickId = e.pointerId;
  const r = stickEl.getBoundingClientRect();
  stickCenter.x = r.left + r.width / 2;
  stickCenter.y = r.top + r.height / 2;
  stickEl.setPointerCapture(e.pointerId);
  e.preventDefault();
});

stickEl.addEventListener('pointermove', (e) => {
  if (e.pointerId !== stickId) return;
  let dx = e.clientX - stickCenter.x;
  let dy = e.clientY - stickCenter.y;
  const max = 44;
  const m = Math.hypot(dx, dy);
  if (m > max) { dx = (dx / m) * max; dy = (dy / m) * max; }
  knobEl.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  input.right = dx / max;
  input.fwd = -dy / max;
  e.preventDefault();
});

function releaseStick(e) {
  if (e.pointerId !== stickId) return;
  stickId = null;
  knobEl.style.transform = 'translate(0,0)';
  input.right = 0;
  input.fwd = 0;
}
stickEl.addEventListener('pointerup', releaseStick);
stickEl.addEventListener('pointercancel', releaseStick);

let lookId = null;
let lookX = 0, lookY = 0;
canvas.addEventListener('pointerdown', (e) => {
  if (!COARSE) return;
  lookId = e.pointerId;
  lookX = e.clientX;
  lookY = e.clientY;
});
canvas.addEventListener('pointermove', (e) => {
  if (!COARSE || e.pointerId !== lookId) return;
  input.lookDX += (e.clientX - lookX) * 1.5;
  input.lookDY += (e.clientY - lookY) * 1.5;
  lookX = e.clientX;
  lookY = e.clientY;
});
canvas.addEventListener('pointerup', (e) => { if (e.pointerId === lookId) lookId = null; });
canvas.addEventListener('pointercancel', (e) => { if (e.pointerId === lookId) lookId = null; });

document.querySelectorAll('#touchBtns .tbtn').forEach((btn) => {
  const act = btn.dataset.act;
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (act === 'fire') { input.fire = true; input.fireJust = true; }
    else if (act === 'jump') input.jump = true;
    else if (act === 'build') toggleBuild();
    else if (act === 'reload') startReload();
    else if (act === 'inv') toggleInventory();
    else if (act === 'pocket') usePocket();
    else if (act === 'use') interact();
    else if (act === 'dash') tryDash();
    else if (act === 'slide') { input.slideHeld = true; trySlide(); }
  });
  btn.addEventListener('pointerup', (e) => {
    e.preventDefault();
    if (act === 'fire') input.fire = false;
    if (act === 'jump') input.jump = false;
    if (act === 'slide') input.slideHeld = false;
  });
});

