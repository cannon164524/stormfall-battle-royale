/* =========================================================================
   REPORTS / ANTI-CHEAT
   ========================================================================= */
const BAN_MIN = 10;
const BAN_MAX = 30;

function competitiveMatch() { return isRanked() || !!state.tourneyId; }

function banLeft() { return Math.max(0, (profile.banUntil || 0) - Date.now()); }

/* Feed line that is not an elimination ("ANTI-CHEAT banned X"). */
function feedNote(html) {
  const row = document.createElement('div');
  row.className = 'feedRow';
  row.innerHTML = html;
  feedEl.appendChild(row);
  while (feedEl.childElementCount > 5) feedEl.firstElementChild.remove();
  setTimeout(() => { if (row.parentNode) row.remove(); }, 7000);
}

/* Lobby banner, PLAY lock and the suspension countdown, all in one place. */
function refreshSuspension() {
  const secs = Math.ceil(banLeft() / 1000);
  const locked = secs > 0;
  const banner = document.getElementById('suspBanner');
  if (banner) banner.classList.toggle('hide', !locked);
  const secsEl = document.getElementById('suspSecs');
  if (secsEl) secsEl.textContent = secs + 's';
  const play = document.getElementById('playBtn');
  if (play) play.disabled = locked || (net.connected && !net.isHost);
  const overlay = document.getElementById('reported');
  if (overlay && !overlay.classList.contains('hide')) {
    if (locked) {
      const banSecs = document.getElementById('banSecs');
      if (banSecs) banSecs.textContent = secs + 's';
    } else {
      overlay.classList.add('hide');
    }
  }
}

/* Busted in a ranked or tournament match: out of the match, into a timeout. */
function kickForCheating(reason) {
  const secs = randInt(BAN_MIN, BAN_MAX);
  profile.banUntil = Date.now() + secs * 1000;
  saveProfile();
  cheatSeen = 0;
  admin.god = false;
  admin.aimbot = false;
  admin.oneShot = false;
  admin.infAmmo = false;
  admin.infMats = false;
  admin.speed = false;
  renderAdmin();
  const overlay = document.getElementById('reported');
  const reasonEl = document.getElementById('banReason');
  const secsEl = document.getElementById('banSecs');
  if (reasonEl) reasonEl.textContent = 'CHEATING · ' + reason;
  if (secsEl) secsEl.textContent = secs + 's';
  if (overlay) overlay.classList.remove('hide');
  backToMenu();
  sfx('death');
  refreshSuspension();
}

let cheatSeen = 0;
let suspAcc = 0;

/* Watches for the dev cheats being used in ranked or tournament play. */
function updateAntiCheat(dt) {
  suspAcc += dt;
  if (suspAcc >= 0.25) { suspAcc = 0; refreshSuspension(); }

  if (state.phase !== 'play' && state.phase !== 'drop') { cheatSeen = 0; return; }
  if (!competitiveMatch() || banLeft() > 0) { cheatSeen = 0; return; }

  let seen = null;
  for (const k in ADMIN_LABEL) {
    if (adminOn(k)) { seen = ADMIN_LABEL[k]; break; }
  }
  if (!seen) { cheatSeen = Math.max(0, cheatSeen - dt * 2); return; }
  cheatSeen += dt;
  if (cheatSeen >= 2.5) kickForCheating(seen);
}

/* ---------------- manual reports ---------------- */
let reportBot = null;
let reportReason = 'AIMBOT';

function openReport() {
  if (state.phase !== 'play' && state.phase !== 'drop') {
    toast('REPORTS OPEN DURING A MATCH', 'sub');
    return;
  }
  const el = document.getElementById('report');
  const list = document.getElementById('reportList');
  if (!el || !list) return;

  reportBot = null;
  list.innerHTML = '';
  const alive = bots.filter((b) => b.alive && !b.dropping)
    .sort((a, b) => a.pos.distanceTo(player.pos) - b.pos.distanceTo(player.pos))
    .slice(0, 8);

  if (!alive.length) { toast('NO PLAYERS TO REPORT', 'sub'); return; }

  alive.forEach((b) => {
    const row = document.createElement('button');
    row.className = 'repRow';
    row.innerHTML = '<b>' + b.name + '</b><span>' + Math.round(b.pos.distanceTo(player.pos)) + 'M</span>';
    row.addEventListener('click', () => {
      reportBot = b;
      list.querySelectorAll('.repRow').forEach((r) => r.classList.remove('sel'));
      row.classList.add('sel');
      sfx('switch');
    });
    list.appendChild(row);
  });

  document.querySelectorAll('.repReason').forEach((r) => {
    r.classList.toggle('sel', r.dataset.reason === reportReason);
  });

  el.classList.remove('hide');
  sfx('switch');
}

function closeReport() {
  const el = document.getElementById('report');
  if (el) el.classList.add('hide');
  reportBot = null;
}

function submitReport() {
  if (!reportBot) { toast('PICK A PLAYER FIRST', 'sub'); return; }
  const b = reportBot;
  closeReport();

  if (!competitiveMatch()) {
    toast('REPORTS COUNT IN RANKED AND TOURNAMENTS', 'sub');
    return;
  }

  const secs = randInt(BAN_MIN, BAN_MAX);
  b.alive = false;
  b.out = true;
  b.respawnAt = 0;
  b.dropping = false;
  b.knocked = false;
  if (b.rig) b.rig.group.visible = false;

  feedNote('<b>ANTI-CHEAT</b> banned ' + b.name + ' · ' + reportReason);
  toast(b.name.toUpperCase() + ' SUSPENDED ' + secs + 's', 'sub');
  sfx('switch');
  checkMatchEnd();
}

const reportBtnEl = document.getElementById('reportBtn');
if (reportBtnEl) reportBtnEl.addEventListener('click', () => { audioInit(); openReport(); });
const reportCancelEl = document.getElementById('reportCancel');
if (reportCancelEl) reportCancelEl.addEventListener('click', closeReport);
const reportSubmitEl = document.getElementById('reportSubmit');
if (reportSubmitEl) reportSubmitEl.addEventListener('click', submitReport);

document.querySelectorAll('.repReason').forEach((r) => {
  r.addEventListener('click', () => {
    reportReason = r.dataset.reason;
    document.querySelectorAll('.repReason').forEach((o) => {
      o.classList.toggle('sel', o === r);
    });
    sfx('switch');
  });
});

const banSkullEl = document.getElementById('banSkull');
if (banSkullEl) banSkullEl.innerHTML = SKULL_SVG;

window.addEventListener('keydown', (e) => {
  if (e.code !== 'Escape') return;
  const el = document.getElementById('report');
  if (el && !el.classList.contains('hide')) closeReport();
});

/* =========================================================================
   ACCOUNTS — sign in on any device
   Accounts are Supabase Auth accounts, not rows with a password of our own:
   a username signs in as <name>@stormfall.invalid, an address that cannot
   receive mail, so no one is ever emailed. Supabase holds the password hash
   and issues the session; the page holds only the project URL and the PUBLIC
   publishable key. The player may read their own row, but the table takes no
   writes from anyone: every save goes through sf_save_profile(), which owns the
   wallet, the ladders and the owned list and hands the accepted numbers back.
   No password is kept on this device: only the refresh token.
   Setup: run supabase-setup.sql once in the SQL editor, and turn OFF
   "Confirm email" in Authentication → Providers → Email, or a new account is
   made without a session and cannot sign in.
   ========================================================================= */
const SUPABASE_URL = 'https://jvihxqhfczbiaoasdjrb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_K9EujgFCkHfmbidCQ1EaBw_R7c40FQF';
const ACCOUNT_EMAIL_DOMAIN = 'stormfall.invalid';
const SESSION_KEY = 'stormfall.session.v2';
const LEGACY_ACCOUNT_KEY = 'stormfall.account.v1';
const ACCOUNT_USER_RE = /^[A-Za-z0-9_]{3,16}$/;
const ACCOUNT_PASS_MIN = 6;

/* The old build kept the password itself in localStorage. Take it out on
   every load, whoever is signed in. */
try { localStorage.removeItem(LEGACY_ACCOUNT_KEY); } catch (e) { /* ignore */ }

const account = { name: '', uid: '', access: '', refresh: '', expiresAt: 0, signedIn: false, busy: false, mode: 'in', saveTimer: 0, pushSeq: 0 };

/* The address a username signs in with. Lower case, so Cannon and cannon are
   one account; the domain cannot receive mail, so nothing is ever sent. */
function accountEmail(name) {
  return String(name || '').trim().toLowerCase() + '@' + ACCOUNT_EMAIL_DOMAIN;
}

function accountSaved() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const a = JSON.parse(raw);
    if (!a || typeof a.name !== 'string' || !a.name) return null;
    if (typeof a.refresh !== 'string' || !a.refresh) return null;
    return a;
  } catch (e) { return null; }
}

function accountStoreSession() {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({
      name: account.name,
      uid: account.uid,
      access: account.access,
      refresh: account.refresh,
      expiresAt: account.expiresAt,
    }));
  } catch (e) { /* ignore */ }
}

function accountForget() {
  try {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(LEGACY_ACCOUNT_KEY);
  } catch (e) { /* ignore */ }
}

/* One call to Supabase Auth. Throws an Error carrying the HTTP status, so a
   caller can tell a wrong password from being offline. */
async function accountAuth(path, opts) {
  const o = opts || {};
  const headers = { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' };
  if (o.token) headers.Authorization = 'Bearer ' + o.token;
  const res = await fetch(SUPABASE_URL + '/auth/v1' + path, {
    method: o.method || 'POST',
    headers: headers,
    body: o.body ? JSON.stringify(o.body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch (e) { data = null; }
  if (!res.ok) {
    const msg = (data && (data.msg || data.error_description || data.message || data.error)) || ('HTTP ' + res.status);
    const err = new Error(msg);
    err.status = res.status;
    err.code = data && (data.error_code || data.code);
    throw err;
  }
  return data || {};
}

/* Takes the session out of a signup or sign-in reply. False when there is no
   session, which is what an account still waiting on email confirmation gets. */
function accountTakeSession(out, name) {
  if (!out || !out.access_token || !out.user || !out.user.id) return false;
  account.access = out.access_token;
  account.refresh = out.refresh_token || account.refresh;
  account.expiresAt = Date.now() + (Number(out.expires_in) || 3600) * 1000;
  account.uid = out.user.id;
  account.name = name;
  account.signedIn = true;
  accountStoreSession();
  return true;
}

/* A usable access token, refreshed when it is close to expiring. */
async function accountToken() {
  if (account.access && Date.now() < account.expiresAt - 60000) return account.access;
  if (!account.refresh) throw new Error('NO SESSION');
  const out = await accountAuth('/token?grant_type=refresh_token', { body: { refresh_token: account.refresh } });
  if (!accountTakeSession(out, account.name)) throw new Error('NO SESSION');
  return account.access;
}

function accountRestHeaders(token, extra) {
  const h = { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + token };
  return extra ? Object.assign(h, extra) : h;
}

/* The profile the account holds, or null when it has none yet. */
async function accountPull() {
  const token = await accountToken();
  const res = await fetch(SUPABASE_URL + '/rest/v1/sf_profiles?id=eq.' + encodeURIComponent(account.uid) + '&select=username,profile', {
    headers: accountRestHeaders(token),
  });
  if (!res.ok) { const err = new Error('HTTP ' + res.status); err.status = res.status; throw err; }
  const rows = await res.json();
  if (!Array.isArray(rows) || !rows.length) return null;
  return rows[0].profile || null;
}

/* Writes this device's profile through the server's validator, which owns the
   wallet, both ladders and the owned list. Returns the profile it stored: the
   client adopts the balances back, so a save cannot invent money. */
async function accountPush() {
  const token = await accountToken();
  const res = await fetch(SUPABASE_URL + '/rest/v1/rpc/sf_save_profile', {
    method: 'POST',
    headers: accountRestHeaders(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ p_profile: accountProfilePayload() }),
  });
  if (!res.ok) { const err = new Error('HTTP ' + res.status); err.status = res.status; throw err; }
  return res.json();
}

/* Takes back the fields the server owns. Deliberately writes localStorage
   rather than calling saveProfile(), which would queue another save and loop. */
function accountMergeServer(stored) {
  if (!stored || typeof stored !== 'object') return false;
  let changed = false;
  const vb = Math.floor(Number(stored.vbucks));
  if (isFinite(vb) && vb !== profile.vbucks) { profile.vbucks = clamp(vb, 0, VB_CAP); changed = true; }
  const cash = Math.floor(Number(stored.cash));
  if (isFinite(cash) && cash >= 0 && cash !== profile.cash) { profile.cash = cash; changed = true; }
  const rp = Math.floor(Number(stored.rankRp));
  if (isFinite(rp) && rp >= 0 && rp !== profile.rankRp) { profile.rankRp = rp; changed = true; }
  const rr = Math.floor(Number(stored.reloadRp));
  if (isFinite(rr) && rr >= 0 && rr !== profile.reloadRp) { profile.reloadRp = rr; changed = true; }
  if (Array.isArray(stored.owned)) {
    for (let i = 0; i < stored.owned.length; i++) {
      const id = stored.owned[i];
      if (typeof id !== 'string' || !id) continue;
      if (profile.owned.indexOf(id) < 0) { profile.owned.push(id); changed = true; }
    }
  }
  if (profile.owned.indexOf('default') < 0) { profile.owned.push('default'); changed = true; }
  if (!ownsSkin(profile.equipped)) { profile.equipped = 'default'; changed = true; }
  if (!changed) return false;
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch (e) { /* ignore */ }
  refreshWallet();
  refreshRank();
  renderLocker();
  renderShop();
  renderPass();
  return true;
}

/* The profile the server keeps: the local profile, minus anything that is
   per-device (the sprite pick flag and motd dismissal stay on the device). */
function accountProfilePayload() {
  const copy = Object.assign({}, profile);
  delete copy.spritePicked;
  return copy;
}

/* Saves are batched: a burst of changes becomes one write about two seconds later. */
function scheduleAccountSave() {
  if (!account.signedIn) return;
  clearTimeout(account.saveTimer);
  account.saveTimer = setTimeout(pushAccountSave, 2000);
}

async function pushAccountSave() {
  if (!account.signedIn) return;
  // only the newest save may write its answer back over local play: an older
  // reply landing late would hand back a balance the player has already spent
  const seq = ++account.pushSeq;
  try {
    const stored = await accountPush();
    if (seq === account.pushSeq) accountMergeServer(stored);
    accountStatus('SAVED TO ACCOUNT');
  } catch (e) {
    // a token that expired mid-session is dropped so the retry refreshes it
    if (e && e.status === 401) account.access = '';
    accountStatus('COULD NOT SAVE · WILL RETRY');
    clearTimeout(account.saveTimer);
    account.saveTimer = setTimeout(pushAccountSave, 15000);
  }
}

/* Replaces the local profile with the one the account holds. */
function adoptProfile(remote) {
  if (!remote || typeof remote !== 'object' || !Object.keys(remote).length) return false;
  profile = loadProfileFrom(remote);
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch (e) { /* ignore */ }
  refreshWallet();
  refreshRank();
  renderLocker();
  renderShop();
  renderPass();
  renderSprites();
  return true;
}

function accountStatus(text) {
  const el = document.getElementById('accEntry');
  if (el) el.textContent = account.signedIn ? account.name.toUpperCase() : 'SIGN IN';
  const note = document.getElementById('accStatus');
  if (note) note.textContent = text || '';
  // the name plate over the outfit is the account's name
  if (typeof renderFrontEnd === 'function') renderFrontEnd();
}

function accountSetMode(mode) {
  account.mode = mode;
  document.getElementById('accTabIn').classList.toggle('active', mode === 'in');
  document.getElementById('accTabUp').classList.toggle('active', mode === 'up');
  document.getElementById('accTitle').textContent = mode === 'in' ? 'SIGN IN' : 'CREATE ACCOUNT';
  document.getElementById('accSubmit').textContent = mode === 'in' ? 'SIGN IN' : 'CREATE';
  document.getElementById('accPass').setAttribute('autocomplete', mode === 'in' ? 'current-password' : 'new-password');
  document.getElementById('accErr').textContent = '';
}

function openAccountGate(mode) {
  const gate = document.getElementById('accountGate');
  if (!gate) return;
  accountSetMode(mode || 'in');
  gate.classList.remove('hide');
  setTimeout(() => { const u = document.getElementById('accUser'); if (u && !u.value) u.focus(); }, 60);
}

function closeAccountGate() {
  const gate = document.getElementById('accountGate');
  if (gate) gate.classList.add('hide');
}

/* Checks the username and password on this device before anything is sent. */
function accountValidate(name, pass, mode) {
  if (!ACCOUNT_USER_RE.test(name)) return 'USE 3 TO 16 LETTERS, NUMBERS OR _';
  if (pass.length < ACCOUNT_PASS_MIN) return 'PASSWORD NEEDS AT LEAST 6 CHARACTERS';
  if (mode === 'up' && pass.length > 72) return 'PASSWORD IS TOO LONG';
  return '';
}

async function accountSubmit() {
  if (account.busy) return;
  const nameEl = document.getElementById('accUser');
  const passEl = document.getElementById('accPass');
  const errEl = document.getElementById('accErr');
  const name = (nameEl.value || '').trim();
  const pass = passEl.value || '';
  const bad = accountValidate(name, pass, account.mode);
  if (bad) { errEl.textContent = bad; sfx('reload'); return; }
  // A listed tester name opens the panel here as well, so the dev tools are
  // reachable even while the account service cannot be used.
  adminAccountGrant(name);

  account.busy = true;
  errEl.textContent = account.mode === 'in' ? 'SIGNING IN…' : 'CREATING…';
  try {
    if (account.mode === 'up') {
      const out = await accountAuth('/signup', {
        body: { email: accountEmail(name), password: pass, data: { username: name } },
      });
      if (!accountTakeSession(out, name)) {
        errEl.textContent = 'ACCOUNT MADE · CONFIRM EMAIL IS ON — TURN IT OFF IN SUPABASE';
        return;
      }
      // a new account takes this device's profile up with it
      finishSignIn(name, false, null);
    } else {
      const out = await accountAuth('/token?grant_type=password', {
        body: { email: accountEmail(name), password: pass },
      });
      if (!accountTakeSession(out, name)) { errEl.textContent = 'COULD NOT SIGN IN · TRY AGAIN'; sfx('reload'); return; }
      let remote = null;
      try { remote = await accountPull(); } catch (e) { remote = null; }
      finishSignIn(name, true, remote);
    }
  } catch (e) {
    const msg = String((e && e.message) || '');
    if (/already registered|already been registered|user exists/i.test(msg)) errEl.textContent = 'THAT USERNAME IS TAKEN';
    else if (/invalid login credentials|invalid_grant|invalid password/i.test(msg)) errEl.textContent = 'WRONG USERNAME OR PASSWORD';
    else if (/email not confirmed/i.test(msg)) errEl.textContent = 'EMAIL CONFIRMATION IS ON — TURN IT OFF IN SUPABASE';
    else if (e && e.status) errEl.textContent = 'ACCOUNT ERROR · ' + msg.toUpperCase().slice(0, 56);
    else errEl.textContent = 'NO CONNECTION · TRY AGAIN';
    sfx('reload');
  } finally {
    account.busy = false;
  }
}

function finishSignIn(username, fromServer, remote) {
  account.name = username;
  account.signedIn = true;
  // a listed tester account opens the panel here, once the account is real
  adminAccountGrant(username);
  accountStoreSession();
  // Signing in pulls the account's profile; only push back if it was empty.
  if (fromServer) {
    const used = adoptProfile(remote);
    if (!used) scheduleAccountSave();
  } else {
    scheduleAccountSave();
  }
  accountStatus('SIGNED IN');
  closeAccountGate();
  sfx('unlock');
  toast('SIGNED IN · ' + username.toUpperCase(), 'sub');
}

/* No sign-in, no items: the lobby hands a guest the default outfit and
   nothing else. The account keeps everything server-side, so signing back in
   brings it all back. */
function applyGuestLimits() {
  if (account.signedIn) return;
  profile.owned = ['default'];
  profile.equipped = 'default';
  profile.battlePass = false;
}

function accountSignOut() {
  clearTimeout(account.saveTimer);
  const token = account.access;
  if (token) accountAuth('/logout', { token: token }).catch(() => { /* offline logout is still a logout */ });
  account.name = '';
  account.uid = '';
  account.access = '';
  account.refresh = '';
  account.expiresAt = 0;
  account.signedIn = false;
  adminAccountDrop();
  accountForget();
  accountStatus('');
  applyGuestLimits();
  saveProfile();
  refreshWallet();
  renderLocker();
  renderShop();
  renderPass();
  toast('SIGNED OUT · ITEMS NEED AN ACCOUNT', 'sub');
}

/* On boot: if a saved session exists, refresh it quietly and pull the account
   profile. Otherwise show the gate. An expired or revoked refresh token is the
   only thing that sends a player back to the gate. */
async function accountBoot() {
  const saved = accountSaved();
  if (!saved) { openAccountGate('in'); return; }
  account.name = saved.name;
  account.uid = saved.uid || '';
  account.access = saved.access || '';
  account.refresh = saved.refresh;
  account.expiresAt = Number(saved.expiresAt) || 0;
  // The tester account keeps its panel even while the account service is
  // unreachable: the panel is local and this device already holds its session.
  adminAccountGrant(saved.name);
  try {
    await accountToken();
    if (!account.uid) {
      const me = await accountAuth('/user', { method: 'GET', token: account.access });
      if (me && me.id) { account.uid = me.id; accountStoreSession(); }
    }
    if (!account.uid) throw new Error('NO SESSION');
    account.signedIn = true;
    adminAccountGrant(account.name);
    const remote = await accountPull();
    if (remote) adoptProfile(remote);
    else scheduleAccountSave();
    accountStatus('SIGNED IN');
  } catch (e) {
    const status = e && e.status;
    if (status === 400 || status === 401 || (e && e.message === 'NO SESSION')) {
      accountForget();
      account.signedIn = false;
      applyGuestLimits();
      saveProfile();
      refreshWallet();
      renderLocker();
      openAccountGate('in');
      return;
    }
    // Offline, not signed out: keep what is on screen and never push it, so a
    // network blip cannot overwrite the account with a guest's default profile.
    account.signedIn = false;
    accountStatus('OFFLINE · SIGN IN TO SYNC YOUR ITEMS');
  }
}

function wireAccountUI() {
  const entry = document.getElementById('accEntry');
  if (entry) entry.addEventListener('click', () => {
    if (account.signedIn) {
      if (confirm('Sign out of ' + account.name + ' on this device?')) accountSignOut();
    } else {
      openAccountGate('in');
    }
  });
  document.getElementById('accTabIn').addEventListener('click', () => accountSetMode('in'));
  document.getElementById('accTabUp').addEventListener('click', () => accountSetMode('up'));
  document.getElementById('accSubmit').addEventListener('click', accountSubmit);
  document.getElementById('accPlay').addEventListener('click', closeAccountGate);
  const pass = document.getElementById('accPass');
  const user = document.getElementById('accUser');
  const onKey = (e) => {
    if (e.key === 'Enter') { e.preventDefault(); accountSubmit(); }
    else if (e.key === 'Escape') { e.preventDefault(); closeAccountGate(); }
    e.stopPropagation();
  };
  pass.addEventListener('keydown', onKey);
  user.addEventListener('keydown', onKey);
}

/* Typing in the account fields must not move or fire the player. */
window.addEventListener('keydown', (e) => {
  const t = e.target;
  if (!t || (t.tagName !== 'INPUT' && t.tagName !== 'TEXTAREA' && !t.isContentEditable)) return;
  if (e.target.id && e.target.id.indexOf('acc') === 0) e.stopImmediatePropagation();
}, true);

/* =========================================================================
   INFINITE RUN
   A win is a level. The victory card was a card; a win now takes the camera up
   with the island falling away for ten seconds, then asks whether to continue
   the run. Continuing drops you into an island already half-way through its
   match: storm closing, loot picked over, survivors dug in.
   ========================================================================= */
let spaceTimers = [];
let spaceLevelShown = 0;
/* The ascent runs in the 3D world, not on the DOM: this holds the tube, the
   lifted rig and the camera it follows. */
const spaceWorld = {
  active: false, t: 0, group: null, rig: null, start: null, startY: 0,
  level: 1, phase: 'lift', planet: null, stars: null, oldFogNear: 0, oldFogFar: 0,
  camPos: null, lookPos: null, slamX: 0, slamY: 0, slamZ: 0,
};

function clearSpaceTimers() {
  for (let i = 0; i < spaceTimers.length; i++) clearTimeout(spaceTimers[i]);
  spaceTimers = [];
}

function hideSpaceCine() {
  clearSpaceTimers();
  const el = document.getElementById('spaceCine');
  if (el) el.classList.add('hide');
  const menu = document.getElementById('runMenu');
  if (menu) menu.classList.add('hide');
  const cleared = document.getElementById('scCleared');
  if (cleared) cleared.classList.remove('out');
  endSpaceWorld();
  // the Infinite Royale transition rides on the same exit: every way out of
  // the match that took the ascent down takes the transition down too, except
  // the impact stage, which is dissolving itself over the next match (48-…)
  if (typeof irCineClear === 'function') irCineClear();
}

/* Strip every 3D piece the ascent added and put the sky back. */
function endSpaceWorld() {
  if (!spaceWorld.active) return;
  spaceWorld.active = false;
  spaceWorld.phase = 'lift';
  if (spaceWorld.group) {
    if (spaceWorld.group.parent) spaceWorld.group.parent.remove(spaceWorld.group);
    spaceWorld.group.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material && !_matCache[o.material.__matKey]) o.material.dispose();
    });
  }
  spaceWorld.group = null;
  spaceWorld.rig = null;
  // the next shot starts from wherever the lens is then, not from the last one
  spaceWorld.camPos = null;
  spaceWorld.lookPos = null;
  scene.fog.near = spaceWorld.oldFogNear || 260;
  scene.fog.far = spaceWorld.oldFogFar || 800;
  if (skyMat) {
    skyMat.uniforms.uTop.value.setHex(0x2f8ad0);
    skyMat.uniforms.uHor.value.setHex(0xd2e8ef);
    skyMat.uniforms.uLow.value.setHex(0x9dc6cf);
  }
  camRig.ready = false;
}

/* The colourful tube, the stars around it and the planet below. */
function buildSpaceWorld() {
  const g = new THREE.Group();
  const base = new THREE.Vector3(player.pos.x, player.pos.y + 0.1, player.pos.z);
  spaceWorld.start = base.clone();
  spaceWorld.startY = base.y;

  const tubeMats = [
    new THREE.MeshBasicMaterial({ color: 0x37f6ff, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    new THREE.MeshBasicMaterial({ color: 0xb45cff, transparent: true, opacity: 0.26, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
    new THREE.MeshBasicMaterial({ color: 0xff5bd6, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }),
  ];
  for (let i = 0; i < tubeMats.length; i++) {
    const r = 3.4 - i * 0.85;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.12, 1450, 24, 1, true), tubeMats[i]);
    cyl.position.set(base.x, base.y + 700, base.z);
    g.add(cyl);
  }
  // rings climbing the tube, so the lift has motion in the world too
  const ringCols = [0x37f6ff, 0xb45cff, 0xff5bd6, 0xffe066];
  for (let i = 0; i < 40; i++) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.1, 0.055, 6, 28),
      new THREE.MeshBasicMaterial({ color: ringCols[i % ringCols.length], transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(base.x, base.y + 5 + i * 34, base.z);
    g.add(ring);
  }
  // a pool of starlight around the top, seen once the camera leaves the island
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(420 * 3);
  for (let i = 0; i < 420; i++) {
    const a = Math.random() * TAU;
    const rr = 70 + Math.random() * 560;
    starPos[i * 3] = base.x + Math.cos(a) * rr;
    starPos[i * 3 + 1] = base.y + 80 + Math.random() * 1250;
    starPos[i * 3 + 2] = base.z + Math.sin(a) * rr;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xeaf6ff, size: 2.2, sizeAttenuation: true, transparent: true, opacity: 0.9, depthWrite: false }));
  g.add(stars);
  spaceWorld.stars = stars;

  // a planet far below, so the island is visibly falling away
  const planet = new THREE.Mesh(
    new THREE.SphereGeometry(260, 24, 18),
    new THREE.MeshBasicMaterial({ color: 0x1d6c8f })
  );
  planet.position.set(base.x + 90, base.y - 900, base.z + 130);
  g.add(planet);
  spaceWorld.planet = planet;

  dynGroup.add(g);
  spaceWorld.group = g;
  spaceWorld.oldFogNear = scene.fog.near;
  spaceWorld.oldFogFar = scene.fog.far;
  scene.fog.near = 380;
  scene.fog.far = 1900;
  if (skyMat) {
    skyMat.uniforms.uTop.value.setHex(0x01020a);
    skyMat.uniforms.uHor.value.setHex(0x071427);
    skyMat.uniforms.uLow.value.setHex(0x030611);
  }
}

/* Called every frame while the ascent, the float or the slam is on screen. */
function updateSpaceCine(dt) {
  if (!spaceWorld.active) return;
  spaceWorld.t += dt;
  const t = spaceWorld.t;
  const rig = spaceWorld.rig;
  if (!rig) return;
  rig.group.visible = true;
  rig.group.rotation.y = player.yaw + t * 0.35;

  // the way down: from space into the island, at a fall that keeps growing,
  // so the hand-off to the match has no cut in it
  if (spaceWorld.phase === 'slam') {
    // the way down starts from a standstill as well: the body hangs for a beat,
    // then the fall takes hold and keeps picking up speed, so it arrives fast
    // and lands hard instead of dropping the whole height in one frame
    const s = clamp(t / 2.6, 0, 1);
    const fall = clamp((s - 0.16) / 0.84, 0, 1);
    const pose = fall;
    const y = spaceWorld.slamY * (1 - fall * fall);
    rig.group.position.set(spaceWorld.slamX, y, spaceWorld.slamZ);
    rig.group.rotation.x = -pose * 0.5;
    rig.body.rotation.x = -0.12 - pose * 0.3;
    rig.armGun.rotation.x = -0.35 - pose * 0.9;
    rig.elbowGun.rotation.x = 0;
    rig.armOff.rotation.x = -0.25 - pose * 0.9;
    rig.elbowOff.rotation.x = 0;
    rig.legL.rotation.x = 0.16 + pose * 0.4;
    rig.legR.rotation.x = -0.12 + pose * 0.4;
    if (spaceWorld.group) spaceWorld.group.position.y = 0;
    if (s >= 1) {
      hideSpaceCine();
      startInfiniteRunMatch();
    }
    return;
  }

  // the climb has to be felt: the tube takes the weight first, so the lift starts
  // at a standstill, opens up through the middle and settles as it reaches space.
  // A smoothstep has no speed at either end, so the body never shoots off the
  // ground in the first frame and never snaps into place at the top
  const rise = clamp(t / 5.2, 0, 1);
  const ease = rise * rise * (3 - 2 * rise);
  const y = spaceWorld.startY + ease * 900;
  rig.group.position.set(spaceWorld.start.x, y + Math.sin(t * 0.9) * (ease > 0.98 ? 0.5 : 0), spaceWorld.start.z);
  rig.group.rotation.x = 0;
  // a slow arms-out float: shoulders open, legs trail
  rig.body.rotation.x = -0.12;
  rig.armGun.rotation.x = -0.35;
  rig.elbowGun.rotation.x = 0;
  rig.armOff.rotation.x = -0.25;
  rig.elbowOff.rotation.x = 0;
  rig.legL.rotation.x = 0.16;
  rig.legR.rotation.x = -0.12;
  if (spaceWorld.planet) spaceWorld.planet.position.y = spaceWorld.startY - 900 - ease * 260;
  if (spaceWorld.group) spaceWorld.group.position.y = Math.sin(t * 0.4) * 0.4;
}

/* The lens follows the character up the tube and back down: it sits just above
   and behind the body, easing after it rather than being pinned to it, so the shot
   reads as a camera keeping up with someone instead of snapping into place. */
function updateSpaceCamera(dt) {
  const rig = spaceWorld.rig;
  if (!rig) return;
  const t = spaceWorld.t;
  const rigPos = rig.group.position;
  const slam = spaceWorld.phase === 'slam';
  const yaw = rig.group.rotation.y;   // the lens stays behind the body it follows
  // it sits a little further back and higher than the body, so the character is
  // always in the frame: the body is never under the lens or behind it
  const back = slam ? 11 : 12;
  const high = slam ? 4.2 : 5;
  const want = new THREE.Vector3(
    rigPos.x - Math.sin(yaw) * back,
    rigPos.y + high,
    rigPos.z - Math.cos(yaw) * back
  );
  const head = new THREE.Vector3(rigPos.x, rigPos.y + 1.2, rigPos.z);
  if (!spaceWorld.camPos) spaceWorld.camPos = camera.position.clone();
  if (!spaceWorld.lookPos) spaceWorld.lookPos = head.clone();
  // one smoothing for the position, one for what it is looking at: both start
  // from where the shot already was, so nothing jumps at the hand-off. If the
  // lens is a long way off, it covers that gap quickly, so the character is
  // never left a speck far below it.
  const k = 1 - Math.exp(-10 * dt);
  const gap = spaceWorld.camPos.distanceTo(want);
  const a = gap > 60 ? Math.max(k, 0.22) : k;
  spaceWorld.camPos.lerp(want, a);
  spaceWorld.lookPos.lerp(head, Math.max(a, 0.35));
  camera.position.copy(spaceWorld.camPos);
  camera.lookAt(spaceWorld.lookPos.x, spaceWorld.lookPos.y, spaceWorld.lookPos.z);
  camRig.pos.copy(spaceWorld.camPos);
  camRig.ready = true;
  const fov = slam ? 72 : 66;
  if (Math.abs(camera.fov - fov) > 0.2) {
    camera.fov += (fov - camera.fov) * Math.min(1, dt * 4);
    camera.updateProjectionMatrix();
  }
}

function startSpaceCine(level) {
  const el = document.getElementById('spaceCine');
  if (!el) return;
  clearSpaceTimers();
  endSpaceWorld();
  spaceLevelShown = Math.max(1, Math.floor(level || profile.infiniteLevel || 1));
  document.getElementById('scRunLevel').textContent = String(spaceLevelShown);
  document.getElementById('runMenu').classList.add('hide');
  el.classList.remove('hide', 'launch');
  el.classList.add('on');
  // the win's word effect: STORM CLEARED sits over the top of the whole climb
  const cleared = document.getElementById('scCleared');
  if (cleared) {
    cleared.classList.remove('out');
    cleared.style.animation = 'none';
    void cleared.offsetWidth;
    cleared.style.animation = '';
  }

  // the world ascent
  spaceWorld.active = true;
  spaceWorld.t = 0;
  spaceWorld.rig = player.rig;
  spaceWorld.level = spaceLevelShown;
  buildSpaceWorld();
  if (player.rig) {
    player.rig.group.visible = true;
    player.rig.group.rotation.x = 0;
  }

  // the tube's colours are already in 3D; the DOM keeps only the level readout
  const stars = document.getElementById('scStars');
  const warp = document.getElementById('scWarp');
  if (stars) stars.innerHTML = '';
  if (warp) warp.innerHTML = '';

  /* This card is the ascent's own. A Run win never reaches startSpaceCine(): the
     Infinite Royale transition draws the same CONTINUE / PAUSE on its own
     results screen (48-…), so the two can never stand on the screen at once. */
  spaceTimers.push(setTimeout(() => {
    const menu = document.getElementById('runMenu');
    if (!menu) return;
    // a party run is continued by both screens: the card starts unready
    runReadyReset();
    menu.classList.remove('hide');
    renderRunMenu();
  }, 10000));
}

function continueInfiniteRun() {
  if (!canContinueRun() || isOG()) return;
  // A party run is continued by both screens: each press is that screen's own
  // ready switch, and one side cannot drop the pair back in alone.
  if (partyInParty()) {
    if (net.isHost) {
      runReady.host = !runReady.host;
      netSend({ t: 'runready', host: runReady.host });
    } else {
      runReady.guest = !runReady.guest;
      // the run card is the friend's last word on this match: the next start
      // message from the host belongs to the next run, not to this one
      if (typeof net !== 'undefined' && net) state.netGuest = false;
      netSend({ t: 'runready', guest: runReady.guest });
    }
    renderRunMenu();
    sfx('switch');
    if (net.isHost && runReadyBoth()) startNextRun();
    return;
  }
  startNextRun();
}

/* Both screens have pressed, or nobody else is here: the card goes and the way
   down starts. In a party the friend's screen is started by the host's own start
   message, which carries the point the slam fell into. */
function startNextRun() {
  runReadyReset();
  const menu = document.getElementById('runMenu');
  if (menu) menu.classList.add('hide');
  // the word effect has had its moment: it fades out as the slam starts
  const cleared = document.getElementById('scCleared');
  if (cleared) cleared.classList.add('out');
  // The Infinite Royale transition owns the way down while it is on screen:
  // it runs the portal, the dive and the landing itself, and calls
  // startInfiniteRunMatch() from its impact beat (48-…). Nothing else may
  // start the next match under it.
  if (typeof irOnResults === 'function' && irOnResults()) {
    irContinue();
    return;
  }
  // the way down runs in the world: the body falls out of space into the island
  // and the match takes over exactly where it lands, with no cut in between
  const a = Math.random() * TAU;
  const r = 52;
  spaceWorld.phase = 'slam';
  spaceWorld.t = 0;
  spaceWorld.slamX = Math.cos(a) * r;
  spaceWorld.slamZ = Math.sin(a) * r;
  spaceWorld.slamY = spaceWorld.rig ? Math.max(120, spaceWorld.rig.group.position.y) : 900;
  if (spaceWorld.planet) spaceWorld.planet.visible = false;
  if (spaceWorld.stars) spaceWorld.stars.visible = false;
}

/* The run card says whether each screen has pressed it. You are one side, the
   friend is the other, and the host starts the run once both read READY. */
const runReady = { host: false, guest: false };

function runReadyReset() {
  runReady.host = false;
  runReady.guest = false;
}

function runReadyBoth() {
  return runReady.host && runReady.guest;
}

function renderRunMenu() {
  const menu = document.getElementById('runMenu');
  // the Infinite Royale transition draws the same two switches on its own
  // results screen (48-…): it is told before the older card is touched, so a
  // picture that is on screen never goes stale behind a hidden card
  if (typeof irRefreshResults === 'function' && typeof irOnResults === 'function' && irOnResults()) {
    irRefreshResults();
  }
  if (!menu) return;
  const cont = document.getElementById('runContinue');
  const note = document.getElementById('runNote');
  const bestEl = document.getElementById('scRunBest');
  if (bestEl) bestEl.textContent = String(infiniteBest());
  const titleEl = document.getElementById('scRunTitle');
  const runNow = runPlaylist() && !state.tourneyRunId;
  if (titleEl) titleEl.textContent = runNow ? 'YOU ARE AN INFINITE' : 'CONTINUE THE RUN?';
  // the top line names the Infinite Level and the record on a Run; any other
  // queue only continues itself, so it has no Infinite Level to show
  const topEl = menu.querySelector('.scRunTop');
  if (topEl) {
    topEl.innerHTML = runNow
      ? 'INFINITE LEVEL <b id="scRunLevel">' + infiniteLevelNow() +
        '</b> · BEST <b id="scRunBest">' + infiniteBest() + '</b>'
      : 'CONTINUE RUN';
  }
  const mineEl = document.getElementById('runReadyMine');
  const theirsEl = document.getElementById('runReadyTheirs');
  const inParty = partyInParty();
  const iAmHost = typeof net !== 'undefined' && net && net.isHost;
  const mine = iAmHost ? runReady.host : runReady.guest;
  const theirs = iAmHost ? runReady.guest : runReady.host;

  if (mineEl) {
    mineEl.classList.toggle('hide', !inParty);
    mineEl.textContent = 'YOU · ' + (mine ? 'READY' : 'NOT READY');
    mineEl.classList.toggle('on', mine);
  }
  if (theirsEl) {
    theirsEl.classList.toggle('hide', !inParty);
    theirsEl.textContent = 'FRIEND · ' + (theirs ? 'READY' : 'NOT READY');
    theirsEl.classList.toggle('on', theirs);
  }

  if (!canContinueRun()) {
    cont.disabled = true;
    note.textContent = (state.tourneyRunId && !tourneyRunOpen())
      ? 'THAT TOURNAMENT IS FINISHED · END THE RUN'
      : 'THIS MODE CANNOT CONTINUE · END THE RUN';
    return;
  }
  if (isOG()) {
    cont.disabled = true;
    note.textContent = 'OG ENDS ON ITS OWN SCREEN · END THE RUN';
    return;
  }
  if (inParty) {
    cont.disabled = false;
    cont.textContent = mine ? 'CANCEL READY' : 'CONTINUE RUN';
    note.textContent = runReadyBoth()
      ? 'BOTH READY · THE HOST DROPS YOU BOTH BACK IN'
      : mine
        ? (iAmHost ? 'READY · WAITING FOR THE FRIEND' : 'READY · THE HOST STARTS IT')
        : 'BOTH PLAYERS HAVE TO PRESS CONTINUE';
    return;
  }
  cont.disabled = false;
  cont.textContent = 'CONTINUE RUN';
  if (tourneyRunOpen()) {
    note.textContent = 'CONTINUE RUN · TOURNAMENT GAME ' + tourneyRunNextGame() + '/' + TOURNEY_GAMES;
  } else if (isRanked()) {
    note.textContent = 'CONTINUE RUN · ' + (isRankedReload() ? 'RELOAD' : 'RANKED') + ' · ' +
      rankedRp() + ' RP · ' + rankInfo(rankedRp()).name;
  } else {
    note.textContent = 'YOU INVADE A LIVE MATCH WITH THE LOADOUT YOU JUST WON · +' +
      (INF_SHIELD_STEP * Math.max(0, Math.min(INF_SHIELD_CAP, infiniteLevelNow()))) +
      ' SHIELD · TAKE A BREAK TO KEEP THE RUN FOR LATER';
  }
}

/* A tournament run only continues into the next game of the same event: once
   the event is over, or it has been withdrawn, the run ends with it. */
function tourneyRunOpen(id) {
  const tid = id === undefined ? state.tourneyRunId : id;
  if (!tid) return false;
  const t = profile.tourney;
  const def = tourneyDef(tid);
  return !!(t && def && t.id === tid && !t.done);
}

function tourneyRunNextGame() {
  const t = profile.tourney;
  if (!t) return 1;
  return Math.min(TOURNEY_GAMES, t.games + 1);
}

function canContinueRun() {
  // a party run can be continued: both screens press it, and the two of you drop
  // back in together, so the party itself is no longer a reason to refuse
  if (isSandbox() || isAimTest()) return false;
  // a tournament with no game left cannot be continued either
  if (state.tourneyRunId && !tourneyRunOpen()) return false;
  return true;
}

function endInfiniteRun() {
  hideSpaceCine();
  backToMenu();
}

/* Drop into a match that has been running: storm in its middle phase, most of
   the lobby already gone, the survivors on the ground and the player arriving
   from the sky with a workable kit rather than a fresh spawn. Where it lands
   is the point the slam fell into — or, from the lobby's CONTINUE RUN, the
   point the run picked. */
function startInfiniteRunMatch(landX, landZ) {
  /* A run does not quietly drop the queue it was in: a tournament continues
     into the next game of that same event, and a ranked match continues into
     another ranked match, because the mode is the one the last match ended in
     and nothing here changes it. When the event is over, the run ends. */
  const tourId = state.tourneyRunId;
  state.tourneyRunId = null;
  if (tourId && !tourneyRunOpen(tourId)) {
    toast('THAT TOURNAMENT IS FINISHED · END THE RUN', 'sub');
    endInfiniteRun();
    return;
  }
  if (tourId) {
    const t = profile.tourney;
    const def = tourneyDef(tourId);
    state.tourneyId = tourId;
    setMode(t.mode || (def && (def.mode || def.modes[0])) || 'br');
  }
  // A party run continues as a party: the friend is the same mate slot in the
  // next match, so the flags the start message carries stay as they are. Alone,
  // a continued run is a fresh solo lobby.
  if (!(typeof net !== 'undefined' && net && net.connected)) {
    state.netSetup = null;
    state.partyDuo = false;
    state.partyTeam = false;
  }
  startMatch();
  // where the slam was aimed: the same point the descent fell into, unless
  // the lobby's CONTINUE RUN picked the point itself
  const ax = typeof landX === 'number' ? landX : (spaceWorld.slamX || 0);
  const az = typeof landZ === 'number' ? landZ : (spaceWorld.slamZ || 0);
  runDropJoin(ax, az);
  // The friend's screen builds the island from the seed the start message
  // carries: the point the slam fell into goes with it, so the two drop in
  // together instead of the friend landing in a fresh match.
  if (typeof net !== 'undefined' && net && net.connected && net.isHost) {
    netSend({ t: 'runjoin', x: +ax.toFixed(1), z: +az.toFixed(1) });
  }
}

/* The drop into a run already at war, applied on both screens from the same
   point and the same seed: the storm part spent, the survivors dug in, an
   arriving body 92 seconds in with a workable kit. Every draw comes from the
   match seed, so the friend's island is this one. A Run in a Battle Royale or
   Duos playlist takes the Infinite Invasion instead (44-…). */
function runDropJoin(ax, az) {
  // The way down is over: the ascent drove the lens from up in space, and on
  // the friend's screen nothing had taken it away — the run card was pressed,
  // the match started, and the body stayed up there with the camera on it.
  hideSpaceCine();
  const rr = mulberry32((state.matchSeed >>> 0) ^ 0x51f1a7);
  const rpick = (arr) => (arr.length ? arr[Math.floor(rr() * arr.length)] : null);
  state.phase = 'play';
  state.time = 92;
  player.inBus = false;
  // the body is already on the ground: the slam is not a fall and never bills
  player.dropping = false;
  player.glider = false;
  player.alive = true;
  player.out = false;
  player.knocked = false;
  player.onGround = true;
  player.vel.set(0, 0, 0);
  player.pos.set(ax, Math.max(terrainHeight(ax, az), TERRAIN_FLOOR) + 0.12, az);

  // the Infinite Invasion: a Run in a Battle Royale or Duos playlist drops
  // into the live match with everything the Invasion brings — 30 to 50 percent
  // of the lobby still standing, up to twelve Infinites, a World Level, the
  // winning loadout and +5 Shield for every invasion the Run has made
  if (runPlaylist() && onARun()) {
    infiniteInvasionJoin(ax, az, rr);
    return;
  }

  // the slam: light, dust and a shockwave, no damage to anyone
  groundBurst(player.pos.clone(), 1.2);
  shockwaveFX(player.pos.clone(), 4.2);
  impactFX(player.pos.clone());
  shake(0.4);
  camRig.landDip = Math.max(camRig.landDip || 0, 0.55);
  setTimeout(() => groundBurst(player.pos.clone(), 0.7), 140);
  setTimeout(() => groundBurst(player.pos.clone(), 0.45), 290);

  // the storm is half spent: circle 4, closing soon, over the landing point
  if (!noStorm()) {
    storm.active = true;
    storm.phase = 4;
    storm.state = 'waiting';
    storm.radius = 120;
    storm.startRadius = 120;
    storm.targetRadius = 120;
    storm.center = { x: ax, z: az };
    storm.startCenter = { x: ax, z: az };
    storm.targetCenter = { x: ax, z: az };
    storm.timer = 9;
    storm.shrinkTotal = 18;
    storm.dps = 5;
    storm.pulled = false;
  }

  // survivors already on the ground: a random share of the lobby is still up,
  // scattered inside the circle, and the rest are out. It is a random share,
  // not the ones nearest you — that left the island nearly empty.
  const live = bots.filter((b) => b && !b.boss && !b.hench);
  const keep = Math.max(3, Math.round(live.length * 0.42));
  let placed = 0;
  for (let i = 0; i < live.length; i++) {
    const b = live[i];
    if (placed < keep) {
      placed++;
      b.dropping = false;
      b.out = false;
      b.alive = true;
      b.knocked = false;
      b.hp = 60 + rr() * 40;
      b.shield = rr() < 0.5 ? 50 : 0;
      b.overshield = 25;
      // dug in around the landing point, inside the storm circle
      const ba = rr() * TAU;
      const br = Math.sqrt(rr()) * Math.max(8, storm.active ? storm.radius * 0.8 : 90);
      const bx = ax + Math.cos(ba) * br;
      const bz = az + Math.sin(ba) * br;
      b.pos.set(bx, Math.max(terrainHeight(bx, bz), TERRAIN_FLOOR) + 0.12, bz);
      b.vel.set(0, 0, 0);
      b.goal = null;
      b.target = null;
      if (b.rig) {
        b.rig.group.visible = true;
        b.rig.group.position.copy(b.pos);
      }
    } else {
      b.alive = false;
      b.out = true;
      b.dropping = false;
      b.knocked = false;
      if (b.rig) b.rig.group.visible = false;
    }
  }
  state.alive = bots.filter((b) => !b.boss && !b.hench && b.alive && !b.out).length + 1;

  // a run kit: two usable guns, ammo and heals, not a bare spawn
  const pool = lootPoolForMode();
  const g1 = rpick(pool) || 'pistol';
  const rest = pool.filter((t) => t !== g1);
  const g2 = rest.length ? rpick(rest) : g1;
  player.inv = [
    makeWeapon(g1, 2), makeWeapon(g2, 1),
    makeHeal('shield', 2), makeHeal('mini', 3), makeHeal('bandage', 2),
  ];
  player.slot = 0;
  player.ammo = ammoKit(g1);
  player.ammo[WEAPONS[g1].ammo] = 150;
  player.ammo[WEAPONS[g2].ammo] = Math.max(player.ammo[WEAPONS[g2].ammo] || 0, 120);
  player.hp = player.maxHp;
  player.shield = 50;
  player.overshield = player.maxOvershield;
  player.pocketCd = 0;
  refreshHotbar();
  // the rig is rebuilt by startMatch, so the slam has to be aimed at the new
  // body's landing point again
  if (player.rig) {
    player.rig.group.visible = true;
    setRigWeapon(player.rig, g1);
  }
  groundBurst(player.pos.clone(), 1.15);
  setTimeout(() => groundBurst(player.pos.clone(), 0.75), 130);
  setTimeout(() => groundBurst(player.pos.clone(), 0.5), 260);
  toast('CONTINUE RUN · ' + modeDef().name, '');
  setTimeout(() => toast('THE ISLAND IS ALREADY AT WAR · LAND RUNNING', 'sub'), 1200);
}

