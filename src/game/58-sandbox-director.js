/* =========================================================================
   THE SANDBOX DIRECTOR — playtest tools
   Everything the island does on its own clock can be fired by hand, so a test
   does not wait out a storm, a gap or an eruption.

   - F8 (or the F9 admin panel's DIRECTOR button) drops the panel over the
     match. It offers the caldera's own entries — eruption, ash storm, end ash,
     wake the Emberwing, spawn a boss — the Rift Age's — Rift Storm now, close
     it — the storm's next phase, and the tide at either mark. Each button calls
     the engine's own function, so what the panel fires is exactly what the
     island would have done.
   - The seed box prints the match's seed and takes another for the next match:
     a reported island can be played again, exactly.
   - POI teleport puts the body at a town, a portal, the summit or the shore.
   - Give gun hands any gun in the game at any rarity, into the last free slot.
   - The performance readout (a Settings switch) shows frame time, FPS, draw
     calls, triangles and the entity counts, over the match's own HUD.

   Nothing here writes to a profile except the seed, which rides in
   `profile.sandboxSeed` so it survives the trip back to the lobby.
   ========================================================================= */

const DIRECTOR_KEY = 'F8';

/* The panel's state (`director`) is in 01-config, beside the other match
   state, so the boot's performance readout can read it before this module is
   loaded. */

function directorShown() { return director.open; }

/* Who may open it: the lobby panel's own lock, or sandbox, where the whole point
   is to try things. */
function directorAllowed() {
  if (typeof admin !== 'undefined' && admin.unlocked) return true;
  return isSandbox();
}

function directorOpen() {
  if (!directorAllowed()) { toast('THE DIRECTOR IS FOR TESTERS AND SANDBOX', 'sub'); return; }
  const el = document.getElementById('director');
  if (!el) return;
  director.open = true;
  el.classList.remove('hide');
  clearCombatInput();
  if (document.pointerLockElement) document.exitPointerLock();
  directorRender();
  sfx('switch');
}

function directorClose() {
  const el = document.getElementById('director');
  if (!el) return;
  director.open = false;
  el.classList.add('hide');
  if (!COARSE && (state.phase === 'play' || state.phase === 'drop')) lockPointer();
}

function directorToggle() {
  if (director.open) directorClose(); else directorOpen();
}

/* ---- the seed ---- */
function directorSeedNow() {
  return (state.matchSeed >>> 0).toString(36).toUpperCase();
}

function directorSeedSet(text) {
  const raw = String(text || '').trim();
  if (!raw) { toast('A SEED IS NEEDED', 'sub'); return; }
  // a base-36 seed from the box, or any plain number
  let n = NaN;
  if (/^[0-9]+$/.test(raw)) n = parseInt(raw, 10);
  else n = parseInt(raw, 36);
  if (!isFinite(n) || n <= 0) { toast('THAT IS NOT A SEED', 'sub'); return; }
  profile.sandboxSeed = n >>> 0;
  saveProfile();
  toast('NEXT MATCH SEED · ' + (profile.sandboxSeed >>> 0).toString(36).toUpperCase(), 'sub');
  directorRender();
}

function directorSeedClear() {
  profile.sandboxSeed = 0;
  saveProfile();
  toast('NEXT MATCH TAKES A RANDOM SEED', 'sub');
  directorRender();
}

/* startMatch reads this before it rolls its own: a seed the Director set is the
   one the next match builds on. */
function directorTakeSeed() {
  const n = profile.sandboxSeed >>> 0;
  if (!n) return 0;
  profile.sandboxSeed = 0;
  saveProfile();
  return n;
}

/* ---- the events ---- */
function directorErupt() {
  if (!calderaIsland()) { toast('THE DAY-ONE ISLAND HAS NO VENT', 'sub'); return; }
  if (!calderaLive()) {
    // the volcano only runs once the first ring has closed: start its clock
    calderaBeginCycle();
  }
  // straight into the surge, so the blast is a second away and not a gap away
  caldera.era = 'surge';
  caldera.timer = 0.4;
  toast('THE VENT IS SURGING', 'sub');
}

function directorAsh() {
  if (!calderaIsland()) { toast('THE DAY-ONE ISLAND HAS NO ASH', 'sub'); return; }
  calderaBeginAsh();
  toast('THE WIND IS CARRYING ASH', 'sub');
}

function directorAshEnd() {
  calderaLiftAsh();
  toast('THE ASH IS LIFTING', 'sub');
}

function directorWakeWing() {
  if (!calderaIsland()) { toast('THE DAY-ONE ISLAND HAS NO EMBERWING', 'sub'); return; }
  calderaWakeWing();
  toast('THE EMBERWING IS UP', 'sub');
}

function directorSpawnBoss() {
  if (state.phase !== 'play' && state.phase !== 'drop') { toast('START A MATCH FIRST', 'sub'); return; }
  const before = bots.length;
  spawnBosses(mulberry32((state.matchSeed >>> 0) ^ 0x5b055));
  const made = bots.length - before;
  toast(made ? made + ' BOSS' + (made === 1 ? '' : 'ES') + ' SPAWNED' : 'NO TOWN LEFT TO HOLD', 'sub');
  sfx('unlock');
}

function directorRiftStorm() {
  if (!riftAgeIsland()) { toast('THE DAY-ONE ISLAND HAS NO RIFT', 'sub'); return; }
  riftStormOpen();
  if (!riftAge.active) toast('THE RIFT STORM NEEDS THE FIRST RING CLOSED', 'sub');
}

function directorRiftStormEnd() {
  riftStormClose(false);
}

function directorNextPhase() {
  if (!storm.active) { toast('THIS MODE HAS NO STORM', 'sub'); return; }
  // skip the wait: the next phase closes now
  if (storm.state === 'waiting') storm.timer = 0.1;
  else storm.timer = Math.min(storm.timer, 0.1);
  toast('STORM PHASE · NEXT', 'sub');
}

function directorTide(high) {
  if (!tide.live) { toast('THE TIDE IS OFF IN THIS MODE', 'sub'); return; }
  tide.offset = high ? tide.max : 0;
  if (waterMesh) waterMesh.position.y = WATER_Y + tide.offset;
  toast(high ? 'TIDE · HIGH' : 'TIDE · LOW', 'sub');
}

/* ---- the teleports ---- */
function directorTeleport(kind, index) {
  if (!player.alive) { toast('START A MATCH FIRST', 'sub'); return; }
  let x = 0, z = 0, label = '';
  if (kind === 'town') {
    const seat = townSeats[index];
    if (!seat) return;
    x = seat.x; z = seat.z; label = seat.name;
  } else if (kind === 'portal') {
    const at = riftPortalCentre(index);
    if (!at) return;
    x = at.x; z = at.z; label = at.name;
  } else if (kind === 'summit') {
    x = 0; z = 0; label = 'THE CALDERA';
  } else if (kind === 'shore') {
    const a = Math.random() * TAU;
    x = Math.cos(a) * 286; z = Math.sin(a) * 286; label = 'THE SHORE';
  }
  const y = Math.max(terrainHeight(x, z), TERRAIN_FLOOR) + 0.12;
  player.pos.set(x, y, z);
  player.vel.set(0, 0, 0);
  player.onGround = true;
  player.dropping = false;
  player.noFallUntil = state.time + 2;
  if (player.rig) {
    player.rig.group.position.copy(player.pos);
    player.rig.group.visible = true;
  }
  camRig.ready = false;
  sfx('gate');
  toast('TELEPORTED · ' + label, 'sub');
  directorClose();
}

/* ---- give a gun ---- */
function directorGiveGun(type, rarity) {
  if (!player.alive) { toast('START A MATCH FIRST', 'sub'); return; }
  const key = WEAPONS[type] ? type : 'emberburst';
  const r = clamp(Number(rarity) || 0, 0, R_INFINITE);
  const item = makeWeapon(key, r);
  const at = giveItem(item);
  if (at >= 0) {
    player.slot = at;
    refreshHotbar();
    sfx('unlock');
    toast(RARITY[r].name.toUpperCase() + ' ' + WEAPONS[key].name.toUpperCase(), 'sub');
  } else {
    toast('THAT WAS SPENT OR DROPPED · CHECK YOUR FEET', 'sub');
  }
}

/* ---- the performance readout ---- */
function directorSample(dtBase) {
  if (!settingOn('perfHud')) return;
  director.acc += dtBase;
  director.frames++;
  if (director.acc >= 0.5) {
    director.fps = Math.round(director.frames / director.acc);
    director.frameMs = (director.acc / Math.max(1, director.frames)) * 1000;
    director.acc = 0;
    director.frames = 0;
    directorPaintPerf();
  }
}

function directorPaintPerf() {
  const el = document.getElementById('perfHud');
  if (!el) return;
  const info = renderer.info;
  const calls = info && info.render ? info.render.calls : 0;
  const tris = info && info.render ? info.render.triangles : 0;
  let botCount = 0, lootCount = 0;
  for (let i = 0; i < bots.length; i++) if (bots[i].alive) botCount++;
  for (let i = 0; i < loot.length; i++) if (!loot[i].dead) lootCount++;
  const rows = [
    ['FPS', String(director.fps)],
    ['FRAME', director.frameMs.toFixed(1) + ' MS'],
    ['DRAW CALLS', String(calls)],
    ['TRIANGLES', tris > 999999 ? (tris / 1e6).toFixed(2) + 'M' : Math.round(tris / 1000) + 'K'],
    ['BOTS', botCount + ' / ' + bots.length],
    ['LOOT', String(lootCount)],
    ['WILDLIFE', String(wildlife.list.length)],
    ['RIFTS', String(riftAge.stormTears.length) + (riftAge.active ? ' OPEN' : '')],
    ['PIXEL SCALE', pixelScale.toFixed(2)],
  ];
  el.innerHTML = rows.map((r) => '<div class="pfRow"><span>' + r[0] + '</span><b>' + r[1] + '</b></div>').join('');
}

function directorSyncPerfHud() {
  const el = document.getElementById('perfHud');
  if (!el) return;
  el.classList.toggle('hide', !settingOn('perfHud'));
  if (settingOn('perfHud')) directorPaintPerf();
}

/* ---- the panel's own drawing ---- */
function directorRender() {
  const seedEl = document.getElementById('directorSeedNow');
  if (seedEl) seedEl.textContent = directorSeedNow();
  const pendEl = document.getElementById('directorSeedNext');
  if (pendEl) {
    const n = profile.sandboxSeed >>> 0;
    pendEl.textContent = n ? 'NEXT: ' + n.toString(36).toUpperCase() : 'NEXT: RANDOM';
  }
  // the teleport buttons are built from the island itself
  const towns = document.getElementById('directorTowns');
  if (towns) {
    towns.innerHTML = townSeats.map((s, i) =>
      '<button class="dirBtn" data-town="' + i + '">' + s.name + '</button>').join('') || '<span class="dirNone">NO TOWNS</span>';
  }
  const portals = document.getElementById('directorPortals');
  if (portals) {
    const list = [];
    for (let p = 0; p * 2 < riftGates.list.length; p++) {
      list.push('<button class="dirBtn" data-portal="' + p + '">' + riftPortalName(p) + '</button>');
    }
    portals.innerHTML = list.join('') || '<span class="dirNone">NO PORTALS</span>';
  }
  const perfSw = document.getElementById('directorPerfSw');
  if (perfSw) perfSw.classList.toggle('on', settingOn('perfHud'));
}

/* ---- the wiring ---- */
window.addEventListener('keydown', (e) => {
  if (keyCapture || e.repeat) return;
  if (e.code === DIRECTOR_KEY) {
    if (state.phase !== 'play' && state.phase !== 'drop') return;
    e.preventDefault();
    directorToggle();
    return;
  }
  if (e.code === 'Escape' && director.open) {
    e.preventDefault();
    directorClose();
  }
}, true);

const directorCloseEl = document.getElementById('directorClose');
if (directorCloseEl) directorCloseEl.addEventListener('click', directorClose);
const directorEl = document.getElementById('director');
if (directorEl) {
  directorEl.addEventListener('click', (e) => {
    if (e.target === directorEl) { directorClose(); return; }
    const b = e.target.closest ? e.target.closest('button') : null;
    if (!b) return;
    const d = b.dataset;
    if (d.ev) { directorRun(d.ev); return; }
    if (d.town !== undefined) { directorTeleport('town', Number(d.town)); return; }
    if (d.portal !== undefined) { directorTeleport('portal', Number(d.portal)); return; }
    if (d.tp) { directorTeleport(d.tp); return; }
    if (d.give) { directorGiveGun(d.give, Number(b.dataset.rarity || 4)); return; }
    if (b.id === 'directorSeedSet') {
      const inp = document.getElementById('directorSeedInput');
      directorSeedSet(inp ? inp.value : '');
      return;
    }
    if (b.id === 'directorSeedClear') { directorSeedClear(); return; }
    if (b.id === 'directorPerfSw') { setSetting('perfHud', !settingOn('perfHud')); directorRender(); return; }
  });
}

function directorRun(ev) {
  switch (ev) {
    case 'erupt': directorErupt(); break;
    case 'ash': directorAsh(); break;
    case 'ashend': directorAshEnd(); break;
    case 'wing': directorWakeWing(); break;
    case 'boss': directorSpawnBoss(); break;
    case 'rift': directorRiftStorm(); break;
    case 'riftend': directorRiftStormEnd(); break;
    case 'phase': directorNextPhase(); break;
    case 'tidehi': directorTide(true); break;
    case 'tidelo': directorTide(false); break;
    default: break;
  }
}

/* The Director's own frame: the readout's sample, and the panel's numbers kept
   honest while it is up. */
function updateDirector(dtBase) {
  directorSample(dtBase);
  if (director.open && (director.acc > 0.2)) directorRender();
}

/* The admin panel's F9 card gets a way in, since the two are one set of tools. */
const adminMidDirectorEl = document.getElementById('adminMidDirector');
if (adminMidDirectorEl) {
  adminMidDirectorEl.addEventListener('click', () => { audioInit(); directorOpen(); });
}
