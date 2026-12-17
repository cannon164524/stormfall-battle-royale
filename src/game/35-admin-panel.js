/* =========================================================================
   ADMIN PANEL
   ========================================================================= */
const ADMIN_PASS = 'password123';

/* Session-only cheats: nothing here is written to the profile or localStorage,
   and every flag drops back to off when the page reloads. */
const admin = {
  unlocked: false,
  account: false,   // the panel belongs to the tester list, not the password
  god: false,
  aimbot: false,
  oneShot: false,
  infAmmo: false,
  infMats: false,
  speed: false,
};

function adminOn(key) { return admin.unlocked && !!admin[key]; }

const adminToVec = new THREE.Vector3();
const adminHeadVec = new THREE.Vector3();

/* Closest enemy near the crosshair with a clear line of sight: the aimbot
   target. Returns a normalised camera-to-head direction, or null. */
function adminAim(origin, dir, range) {
  let best = null, bestScore = Infinity;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.dropping) continue;
    if (state.teamMode && b.team === player.team) continue;
    const to = adminToVec.set(b.pos.x, b.pos.y + 1.72, b.pos.z).sub(origin);
    const dist = to.length();
    if (dist < 1 || dist > range) continue;
    to.divideScalar(dist);
    const dot = dir.dot(to);
    if (dot < 0.4) continue;
    const los = hitTest(origin, to, dist + 0.6, null, player.team);
    if (los.kind !== 'bot' || los.bot !== b) continue;
    const score = (1 - dot) * 120 + dist * 0.05;
    if (score < bestScore) { bestScore = score; best = b; }
  }
  if (!best) return null;
  return adminHeadVec.set(best.pos.x, best.pos.y + 1.72, best.pos.z).sub(origin).normalize();
}

function adminTopUpAmmo() {
  Object.keys(player.ammo).forEach((k) => { player.ammo[k] = Math.max(player.ammo[k], 999); });
  const it = currentItem();
  if (it && it.kind === 'weapon') it.mag = WEAPONS[it.type].mag;
}

function renderAdmin() {
  document.querySelectorAll('.adminChip').forEach((c) => {
    c.classList.toggle('on', adminOn(c.dataset.adm));
  });
  const meta = document.getElementById('adminMeta');
  if (meta) {
    meta.textContent = admin.unlocked
      ? (admin.account ? 'TESTER ACCOUNT · UNLOCKED' : 'UNLOCKED · SESSION ONLY')
      : 'LOCKED';
  }
  const entry = document.getElementById('adminEntry');
  if (entry) {
    // the panel belongs to the tester accounts: everyone else sees no ADMIN
    // button in the sidebar's foot at all, so there is no door to knock on
    entry.classList.toggle('hide', !admin.account);
    entry.classList.toggle('on', admin.unlocked);
    entry.textContent = admin.unlocked ? 'ADMIN ·' : 'ADMIN';
  }
}

function gateError(msg) {
  const input = document.getElementById('adminPass');
  const err = document.getElementById('adminErr');
  if (input) {
    input.classList.remove('err');
    void input.offsetWidth;
    input.classList.add('err');
    input.value = '';
  }
  if (err) err.textContent = msg;
}

function openAdminGate() {
  // only a tester account gets past this point: no button for anyone else,
  // so the gate never even opens for them
  if (!admin.account) return;
  // a listed account goes straight in, and so does an unlocked session
  if (admin.account) admin.unlocked = true;
  if (admin.unlocked) { renderAdmin(); switchTab('admin'); return; }
  const gate = document.getElementById('adminGate');
  if (!gate) return;
  gate.classList.remove('hide');
  const input = document.getElementById('adminPass');
  if (input) { input.value = ''; input.classList.remove('err'); }
  const err = document.getElementById('adminErr');
  if (err) err.textContent = '';
  setTimeout(() => { try { if (input) input.focus(); } catch (e) { /* ignore */ } }, 40);
}

function closeAdminGate() {
  const gate = document.getElementById('adminGate');
  if (gate) gate.classList.add('hide');
  const input = document.getElementById('adminPass');
  if (input) input.value = '';
}

function adminUnlock() {
  // the password is a tester's second door only: it opens nothing for a
  // player who is not on the tester list, however it is reached
  if (!admin.account) { closeAdminGate(); return; }
  const input = document.getElementById('adminPass');
  if (!input || input.value.trim() !== ADMIN_PASS) {
    gateError('WRONG PASSWORD');
    sfx('reload');
    return;
  }
  admin.unlocked = true;
  closeAdminGate();
  renderAdmin();
  switchTab('admin');
  sfx('switch');
  toast('ADMIN UNLOCKED', 'sub');
}

function adminLock() {
  admin.unlocked = false;
  admin.god = false;
  admin.aimbot = false;
  admin.oneShot = false;
  admin.infAmmo = false;
  admin.infMats = false;
  admin.speed = false;
  renderAdmin();
  switchTab('play');
  toast('ADMIN LOCKED', 'sub');
}

function adminRefill() {
  if (!player.alive) { toast('START A MATCH FIRST', 'sub'); return; }
  player.hp = player.maxHp;
  player.shield = player.maxShield;
  player.overshield = player.maxOvershield;
  player.wood = Math.max(player.wood, 999);
  player.reloading = false;
  adminTopUpAmmo();
  refreshHotbar();
  sfx('heal');
  toast('REFILLED', 'sub');
}

function adminLoadout() {
  if (!player.alive) { toast('START A MATCH FIRST', 'sub'); return; }
  const picks = ['saltburst', 'coralgun', 'undertow', 'squall', 'deepwater'];
  for (let i = 0; i < picks.length && i < player.inv.length; i++) {
    player.inv[i] = makeWeapon(picks[i], 4);
  }
  player.slot = 0;
  player.reloading = false;
  adminTopUpAmmo();
  refreshHotbar();
  sfx('switch');
  toast('LEGENDARY LOADOUT', 'sub');
}

function adminKillAll() {
  if (state.phase !== 'play' && state.phase !== 'drop') { toast('START A MATCH FIRST', 'sub'); return; }
  let n = 0;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive) continue;
    n++;
    damageBot(b, 9999, 'You', true, b.pos.clone());
  }
  toast(n ? n + ' BOTS ELIMINATED' : 'NO BOTS LEFT', 'sub');
  sfx('switch');
}

/* A tester sets either ladder by hand: a soft reset is not a one-way door. */
function adminRankUp() {
  profile.rankRp = Math.max(0, Math.floor((profile.rankRp || 0) + 500));
  profile.reloadRp = Math.max(0, Math.floor((profile.reloadRp || 0) + 500));
  saveProfile();
  renderCompetitive();
  refreshWallet();
  sfx('switch');
  toast('RANK · ' + profile.rankRp + ' RP · ' + profile.reloadRp + ' RR', 'sub');
}

function adminRankClear() {
  profile.rankRp = 0;
  profile.reloadRp = 0;
  saveProfile();
  renderCompetitive();
  refreshWallet();
  sfx('reload');
  toast('RANK · BOTH LADDERS AT ZERO', 'sub');
}

/* A listed account holds the panel the moment it is signed in: no password,
   and the season gate opens for it. Signing out gives both back. */
function adminAccountGrant(name) {
  if (!isAdminAccount(name)) return false;
  const already = admin.unlocked && admin.account;
  adminAccountActive = true;
  admin.unlocked = true;
  admin.account = true;
  closeAdminGate();
  const closed = document.getElementById('seasonClosed');
  if (closed) closed.classList.add('hide');
  renderAdmin();
  if (!already) toast('TESTER ACCOUNT · ADMIN PANEL OPEN', 'sub');
  return true;
}

function adminAccountDrop() {
  adminAccountActive = false;
  if (!admin.account) return;
  admin.account = false;
  admin.unlocked = false;
  admin.god = false;
  admin.aimbot = false;
  admin.oneShot = false;
  admin.infAmmo = false;
  admin.infMats = false;
  admin.speed = false;
  renderAdmin();
  // a tester signing out on the admin tab goes back to the play room, since
  // the panel is no longer theirs to stand in
  if (state.menuTab === 'admin') switchTab('play');
}

/* ---- the time-locked tools: the shop line, the pass and the tide ---- */

function adminShopNext() {
  const now = Date.now();
  // the line is (day - epoch), so one day off the anchor is the next 12:55
  let e = (profile.shopEpoch || shopCycle(now)) - 1;
  if (e === 0) e = -1;   // 0 is the "never anchored" value
  profile.shopEpoch = e;
  profile.pearlCycle = 0;   // the simulated refresh also frees the pearl again
  saveProfile();
  shopCycleShown = shopCycle(now);
  renderShop();
  sfx('switch');
  toast('ITEM SHOP · LINE ADVANCED', 'sub');
}

function adminShopFree() {
  const ids = freeShopNow();
  if (!ids.length) { toast('TODAY\'S LINE IS ALREADY YOURS', 'sub'); return; }
  profile.freeShop = { until: shopRefreshAt(Date.now()), ids: ids };
  saveProfile();
  renderShop();
  sfx('switch');
  toast('ITEM SHOP · ' + ids.length + ' FREE TO REDEEM', 'sub');
}

function adminShopClear() {
  profile.freeShop = null;
  saveProfile();
  renderShop();
  sfx('reload');
  toast('ITEM SHOP · FREE LINE CLEARED', 'sub');
}

function adminPassXp() {
  profile.battlePass = true;
  awardBpXp(500);
  renderPass();
  sfx('switch');
  toast('BATTLE PASS · +500 XP', 'sub');
}

function adminTideToggle() {
  if (!tide.live) { toast('THE TIDE IS OFF IN THIS MODE', 'sub'); return; }
  if (tide.offset >= tide.max - 0.01) tide.offset = 0;
  else tide.offset = tide.max;
  // the sea plane only follows the tide while it is climbing, so set it here
  if (waterMesh) waterMesh.position.y = WATER_Y + tide.offset;
  sfx('switch');
  toast(tide.offset > 0 ? 'TIDE · HIGH' : 'TIDE · LOW', 'sub');
}

const adminEntryEl = document.getElementById('adminEntry');
if (adminEntryEl) adminEntryEl.addEventListener('click', () => { audioInit(); openAdminGate(); });
const adminCancelEl = document.getElementById('adminCancel');
if (adminCancelEl) adminCancelEl.addEventListener('click', closeAdminGate);
const adminSubmitEl = document.getElementById('adminSubmit');
if (adminSubmitEl) adminSubmitEl.addEventListener('click', adminUnlock);
const adminLockEl = document.getElementById('adminLock');
if (adminLockEl) adminLockEl.addEventListener('click', adminLock);
const adminRefillEl = document.getElementById('adminRefill');
if (adminRefillEl) adminRefillEl.addEventListener('click', adminRefill);
const adminLoadoutEl = document.getElementById('adminLoadout');
if (adminLoadoutEl) adminLoadoutEl.addEventListener('click', adminLoadout);
const adminKillAllEl = document.getElementById('adminKillAll');
if (adminKillAllEl) adminKillAllEl.addEventListener('click', adminKillAll);
const adminRankUpEl = document.getElementById('adminRankUp');
if (adminRankUpEl) adminRankUpEl.addEventListener('click', adminRankUp);
const adminRankClearEl = document.getElementById('adminRankClear');
if (adminRankClearEl) adminRankClearEl.addEventListener('click', adminRankClear);
const adminShopNextEl = document.getElementById('adminShopNext');
if (adminShopNextEl) adminShopNextEl.addEventListener('click', adminShopNext);
const adminShopFreeEl = document.getElementById('adminShopFree');
if (adminShopFreeEl) adminShopFreeEl.addEventListener('click', adminShopFree);
const adminShopClearEl = document.getElementById('adminShopClear');
if (adminShopClearEl) adminShopClearEl.addEventListener('click', adminShopClear);
const adminPassXpEl = document.getElementById('adminPassXp');
if (adminPassXpEl) adminPassXpEl.addEventListener('click', adminPassXp);
const adminTideEl = document.getElementById('adminTide');
if (adminTideEl) adminTideEl.addEventListener('click', adminTideToggle);

const gateEl = document.getElementById('adminGate');
if (gateEl) {
  gateEl.addEventListener('click', (e) => { if (e.target === gateEl) closeAdminGate(); });
}
const adminPassEl = document.getElementById('adminPass');
if (adminPassEl) {
  adminPassEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); adminUnlock(); }
    else if (e.key === 'Escape') { e.preventDefault(); closeAdminGate(); }
  });
}

const ADMIN_LABEL = {
  god: 'GOD MODE', aimbot: 'AIMBOT', oneShot: 'ONE SHOT',
  infAmmo: 'INFINITE AMMO', infMats: 'INFINITE MATS', speed: 'SUPER SPEED',
};

document.querySelectorAll('.adminChip').forEach((c) => {
  c.addEventListener('click', () => {
    if (!admin.unlocked) return;
    const key = c.dataset.adm;
    admin[key] = !admin[key];
    if (key === 'infAmmo' && admin.infAmmo) adminTopUpAmmo();
    if (key === 'infMats' && admin.infMats) player.wood = Math.max(player.wood, 999);
    renderAdmin();
    refreshHotbar();
    sfx('switch');
    toast((admin[key] ? 'ON · ' : 'OFF · ') + ADMIN_LABEL[key], 'sub');
  });
});

/* ---- the mid-match panel: F9 ----
   The admin panel is a tab of the lobby menu, so a match had none. F9 drops
   this one over the HUD for a tester account (or one who has unlocked the
   panel), and Escape or F9 closes it. The chips are the lobby panel's own, so
   a toggle reads on both sides, and the one thing this one gives a match is
   the Volcanic Minigun in the slot in your hands. */
const adminMidEl = document.getElementById('adminMid');

function adminMidShown() {
  return !!adminMidEl && !adminMidEl.classList.contains('hide');
}

function adminMidOpen() {
  if (!adminMidEl) return;
  if (!admin.unlocked) { toast('ADMIN IS LOCKED', 'sub'); return; }
  adminMidEl.classList.remove('hide');
  renderAdmin();
  // the cursor has to be free to press anything: the pointer is let go, and
  // the trigger is dropped with it
  clearCombatInput();
  if (document.pointerLockElement) document.exitPointerLock();
  sfx('switch');
}

function adminMidClose() {
  if (!adminMidEl) return;
  adminMidEl.classList.add('hide');
  // back into the match: the pointer is the crosshair again
  if (!COARSE && (state.phase === 'play' || state.phase === 'drop')) lockPointer();
}

function adminMidToggle() {
  if (adminMidShown()) adminMidClose(); else adminMidOpen();
}

/* The Volcanic Minigun goes into the slot in your hands, so the panel closes
   onto a minigun already in them: no belt to load, no magazine to run dry —
   hold the trigger and it spins up until it is a laser. */
function adminGiveMinigun() {
  if (!admin.unlocked) return;
  if (!player.alive) { toast('START A MATCH FIRST', 'sub'); return; }
  const it = makeWeapon('vulcanminigun', R_EXOTIC);
  const slot = player.slot >= 0 && player.slot < player.inv.length ? player.slot : 0;
  player.inv[slot] = it;
  player.slot = slot;
  player.reloading = false;
  refreshHotbar();
  updateAmmoReadout();
  sfx('unlock');
  toast('EXOTIC MINIGUN · VOLCANIC MINIGUN', 'sub');
  setTimeout(() => toast('HOLD FIRE · IT SPINS UP UNTIL IT IS A LASER', 'sub'), 1300);
}

window.addEventListener('keydown', (e) => {
  if (keyCapture || e.repeat) return;
  if (e.code === 'F9') {
    if (state.phase !== 'play' && state.phase !== 'drop') return;
    e.preventDefault();
    adminMidToggle();
    return;
  }
  if (e.code === 'Escape' && adminMidShown()) {
    e.preventDefault();
    adminMidClose();
  }
}, true);

const adminMidCloseEl = document.getElementById('adminMidClose');
if (adminMidCloseEl) adminMidCloseEl.addEventListener('click', adminMidClose);
const adminMidMinigunEl = document.getElementById('adminMidMinigun');
if (adminMidMinigunEl) {
  adminMidMinigunEl.addEventListener('click', () => { audioInit(); adminGiveMinigun(); adminMidClose(); });
}
const adminMidRefillEl = document.getElementById('adminMidRefill');
if (adminMidRefillEl) adminMidRefillEl.addEventListener('click', () => { audioInit(); adminRefill(); });
const adminMidKillEl = document.getElementById('adminMidKill');
if (adminMidKillEl) adminMidKillEl.addEventListener('click', () => { audioInit(); adminKillAll(); });

