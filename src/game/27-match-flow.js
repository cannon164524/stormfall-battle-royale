/* =========================================================================
   MATCH FLOW
   ========================================================================= */
const menuScatterDone = false;

function resetPlayerForMatch() {
  // out past the crater: a ground start in the caldera must not be a lava bath
  const ang = Math.random() * TAU;
  const rad = 82 + Math.sqrt(Math.random()) * 100;
  player.pos.set(Math.cos(ang) * rad, 165, Math.sin(ang) * rad);
  player.vel.set(0, 0, 0);
  player.yaw = Math.random() * TAU;
  player.pitch = -0.25;
  player.spriteId = profile.sprite || '';
  player.spriteExtracted = true;
  player.maxHp = (mod('glass') ? 55 : 100) + (hasSpritePower('hp') ? 25 : 0);
  player.hp = player.maxHp;
  player.shield = hasSpritePower('shield') ? 25 : 0;
  player.lumenReady = hasSpritePower('lumen');
  player.overshield = player.maxOvershield;
  player.lastDamage = -99;
  player.pocketCd = 0;
  player.alive = true;
  player.onGround = false;
  player.dropping = true;
  player.glider = false;
  player.driving = null;
  player.rider = false;
  player.inBus = false;
  player.swimming = false;
  player.breath = BREATH_MAX;
  player.drowning = false;
  player.drownAcc = 0;
  player.team = 0;
  player.knocked = false;
  player.bleed = 0;
  player.reviveT = 0;
  player.out = false;
  player.rebooting = false;
  player.channel = null;
  player.relic = false;
  player.slot = 0;
  player.gunLevel = 0;
  player.inv = makeStartingInventory();
  const sw = player.inv[0] ? player.inv[0].type : defaultStartWeapon();
  player.boons = [];
  player.attach = [];
  player.lock = { target: null, t: 0, ready: false };
  player.marked = false;
  player.noFallUntil = 0;
  player.slowUntil = 0;
  player.slowMul = 1;
  document.body.classList.remove('bossMarked');
  pixelScale = 1;
  qualityDrops = 0;
  qualityAcc = 0;
  qualityFrames = 0;
  applyGraphics();
  renderBoons();
  renderBoonList();
  player.ammo = ammoKit(sw);
  player.ammo[WEAPONS[sw].ammo] = isGunGame() ? 240 : 90;
  player.wood = isSandbox() ? 9999 : 400;
  // FORTNITE keeps its own three piles and starts you empty, with a pickaxe:
  // the materials are the ones you go and take off the island (61-fortnite.js)
  player.brick = 0;
  player.metal = 0;
  player.buildMat = 'wood';
  if (isFortnite()) player.wood = FN_MAT_START;
  // the gold a daily crate paid is the purse this match is played with: the
  // bank on the profile is emptied into the body's hands here
  // (51-daily-crate.js)
  player.gold = Math.max(0, Math.floor(profile.gold || 0));
  if (player.gold > 0) { profile.gold = 0; saveProfile(); }
  player.kills = 0;
  player.damage = 0;
  player.nextFire = 0;
  player.reloading = false;
  player.using = null;
  player.lastHitBy = '';
  player.rig = null;
  player.grappleTo = null;
  player.grappleUntil = 0;
  player.nextGrapple = 0;
  player.coyote = 0;
  // slice 2 movement tech, reset with everything else
  player.stamina = 100;
  player.dashCd = 0;
  player.dashingUntil = 0;
  player.slidingUntil = 0;
  player.mantlingUntil = 0;
  input.dashJust = false;
  input.slideHeld = false;
  player.respawnsLeft = (isReload() || isReloadDuos()) ? RELOAD_LIVES - 1 : 0;
  player.respawnAt = 0;
  player.nextThrow = 0;
  aimDown = false;
  rigYaw = player.yaw;
  camRig.ready = false;
  camRig.recoil = 0;
  camRig.landDip = 0;
  player.bloom = 0;
  crosshairGap = 8;
  buildState.active = false;
  buildState.piece = 'wall';
  input.fwd = 0; input.right = 0;
  input.fire = false; input.fireJust = false;
  input.lookDX = 0; input.lookDY = 0; input.jump = false;
  state.alive = state.botsWanted + 1;
}

function plannedBotCount() {
  switch (state.mode) {
    case 'reload': return RELOAD_TOTAL - 1;
    case 'rankedreload': return RELOAD_TOTAL - 1;
    case 'rumble': return RUMBLE_TEAMMATES + RUMBLE_ENEMIES;
    case 'duos': return DUO_ENEMY_TEAMS * 2 + 1;
    case 'rankedduos': return DUO_ENEMY_TEAMS * 2 + 1;
    case 'reloadduos': return DUO_ENEMY_TEAMS * 2 + 1;
    case 'sandbox': return 0;
    // a duel is the one opponent: a party duel is the friend as the rival, so
    // the single slot is theirs either way
    case 'duel': return 1;
    default: return state.botsWanted;
  }
}

function defaultStartWeapon() {
  if (isOG()) return 'pistol';   // OG drops you in with the day-one sidearm
  if (mod('snipers')) return 'magma';
  if (mod('shotguns')) return 'trenchbreaker';
  return 'emberburst';
}

/* The spawn loadout: every weapon flagged startingWeapon in weapons.json, in
   file order, capped at five slots. Falls back to the mode's default pistol. */
function startingLoadout() {
  // the Edge event: the spawn is the Edge alone, whatever the mode's own rule
  if (edgeEventOn()) return ['infiniteedge'];
  if (isGunGame()) return [GUN_ORDER[0]];
  const chosen = WEAPON_FLAGS.starting.filter((t) => WEAPONS[t] && weaponAllowed(t));
  const list = chosen.length ? chosen : allowedOnly([defaultStartWeapon()]);
  const out = [];
  // The run's own gun, once the run is past level 10: the spawn loadout is
  // the only place it is ever handed out, so no loot roll and no chest has it.
  const runGun = infiniteRunGun();
  if (runGun) out.push(runGun);
  for (const t of list) {
    if (t === runGun) continue;
    if (weaponAllowed(t) && out.indexOf(t) < 0) out.push(t);
    if (out.length >= 5) break;
  }
  return out.length ? out : [defaultStartWeapon()];
}

function startWeaponType() {
  // the Edge event hands the Edge to the body in the rig as well, so the hands
  // hold the gun the bag actually carries
  if (edgeEventOn()) return 'infiniteedge';
  return isOG() ? 'pistol' : startingLoadout()[0];
}

/* A starting gun keeps its own class: an Exotic leaves the box Exotic, not a
   plain Common copy of itself. Ordinary guns still start at Common. */
function startingRarity(type) {
  // the run's own gun arrives as itself: no other rarity is ever rolled for it
  if (type === 'infinite') return R_INFINITE;
  // the Edge is a mythic melee, and the event hands it out as one
  if (type === 'infiniteedge') return R_MYTHIC;
  if (type.indexOf('exotic_') === 0) return R_EXOTIC;
  if (type.indexOf('mythic_') === 0) return R_MYTHIC;
  return 0;
}

function makeStartingInventory() {
  let inv;
  // FORTNITE drops you in with empty hands and a pickaxe: no gun at all, which
  // is how a Fortnite drop starts (61-fortnite.js)
  if (isFortnite()) return [null, null, null, null, null];
  // The Edge event overrides even OG's day-one sidearm: the one gun everybody
  // spawns with is the Edge, until the clock runs out.
  if (edgeEventOn()) inv = [makeWeapon('infiniteedge', R_MYTHIC), null, null, null, null];
  // OG drops you in with the original day-one sidearm.
  else if (isOG()) inv = [makeWeapon('pistol', 0), null, null, null, null];
  else {
    const load = startingLoadout();
    inv = [null, null, null, null, null];
    for (let i = 0; i < load.length && i < inv.length; i++) inv[i] = makeWeapon(load[i], startingRarity(load[i]));
  }
  // the gun a daily crate opened rides in the kit, in the last free slot
  // (51-daily-crate.js)
  dailyCrateGunInto(inv);
  return inv;
}

function placeOnGround(e) {
  e.pos.y = Math.max(terrainHeight(e.pos.x, e.pos.z), TERRAIN_FLOOR) + 0.12;
  e.dropping = false;
  e.onGround = true;
  e.vel.set(0, 0, 0);
  if (e.rig) e.rig.group.position.copy(e.pos);
}

function positionFighters() {
  if (groundStart()) {
    for (const b of bots) placeOnGround(b);
    placeOnGround(player);
  }
  // A duel is two bodies in one place, not a drop across an island: the one
  // opponent stands at fighting range in front of you, so the match opens on
  // the fight instead of on a walk.
  if (isDuel()) {
    const b = bots[0];
    if (b) {
      const a = Math.atan2(player.pos.x, player.pos.z) + Math.PI;
      b.pos.set(player.pos.x + Math.sin(a) * DUEL_RANGE, 0, player.pos.z + Math.cos(a) * DUEL_RANGE);
      placeOnGround(b);
    }
  }
  if (isRumble()) {
    const a = teamSpawnPoint(0);
    player.pos.set(a.x, Math.max(terrainHeight(a.x, a.z), TERRAIN_FLOOR) + 0.12, a.z);
    player.dropping = false;
    player.onGround = true;
    player.vel.set(0, 0, 0);
    if (player.rig) player.rig.group.position.copy(player.pos);
    for (const b of bots) {
      const p = teamSpawnPoint(b.team);
      b.pos.set(p.x, Math.max(terrainHeight(p.x, p.z), TERRAIN_FLOOR) + 0.12, p.z);
      b.dropping = false;
      b.vel.set(0, 0, 0);
      if (b.rig) b.rig.group.position.copy(b.pos);
    }
  }
  if (isDuos()) {
    const m = mateOf();
    if (m) {
      m.pos.set(player.pos.x + rand(-6, 6), player.pos.y, player.pos.z + rand(-6, 6));
      if (m.rig) m.rig.group.position.copy(m.pos);
      m.goal = new THREE.Vector3(player.pos.x, player.pos.y, player.pos.z);
    }
  }
}

function badgeText() {
  // an Infinite Invasion: the badge names the World Level and how many Infinites
  // are still standing — a Showdown has no cap, so it counts them all
  if (invMatch.active) {
    if (invMatch.showdown) return 'INFINITE SHOWDOWN · <b>' + infiniteLeft() + '</b> INFINITES';
    return 'INFINITE INVASION · WL <b>' + invMatch.world + '</b> · <b>' + infiniteLeft() + '</b> INFINITES';
  }
  if (isRumble()) return 'RUMBLE · <b>BLUE v RED</b>';
  if (isRankedReload()) return 'RANKED RELOAD · <b>' + rankInfo(rankedRp()).name + '</b>';
  if (isReloadDuos()) return 'RELOAD DUOS · <b>MATE SURVIVES 20s</b>';
  if (isDuos()) return (isRanked() ? 'RANKED DUOS · <b>' + rankInfo(profile.rankRp || 0).name + '</b>' : 'DUOS · <b>YOU + MATE</b>');
  if (isGunGame()) return 'GUN GAME · <b>1/' + GUN_ORDER.length + '</b>';
  if (isReload()) return 'RELOAD · <b>3</b> LIVES';
  if (isRanked()) return 'RANKED · <b>' + rankInfo(profile.rankRp || 0).name + '</b>';
  if (isSandbox()) return 'SANDBOX · <b>CREATIVE</b>';
  if (isAimTest()) return 'AIM TEST · <b>0</b> BLOOM · ALL ROUNDS TRAVEL';
  if (state.mode === 'tiderace') return 'TIDE RACE · <b>' + tide.offset.toFixed(1) + '</b> M';
  if (state.mode === 'riptide') return 'RIPTIDE · <b>ON THE WATER</b>';
  if (state.mode === 'relic') return 'RELIC RUN · <b>' + (player.relic ? 'CARRY IT OUT' : 'FIND THE RELIC') + '</b>';
  if (riftRushIsMode()) return 'RIFT RUSH · GATE <b>' + Math.min(riftRush.step + 1, riftRush.list.length) + '/' + riftRush.list.length + '</b>';
  if (isFortnite()) return 'FORTNITE · <b>' + (fnMatCount()) + '</b> ' + fnMatForBuild().name;
  if (isBlitz()) return 'BLITZ · LV <b>' + (state.blitzLvl || 1) + '</b> · ' + (state.blitzXp || 0) + '/' + blitzNeed();
  if (isDuel()) return 'DUEL · <b>1V1</b>';
  return 'SOLO · <b>' + (bots.filter((b) => b.alive && !b.boss && !b.hench && !b.out).length + 1) + '</b> ALIVE';
}

/* ---- Blitz progression: kills and storm circles level you up, each level
   hands you a random mythic or exotic (or drops it if the bag is full). ---- */
function blitzNeed() { return 2 + ((state.blitzLvl || 1) - 1) * 2; }

let blitzWheelLvl = -1;
let blitzWheelPct = -1;

/* Ring gauge on the right: level in the middle, progress round the rim. */
function updateBlitzWheel() {
  const el = document.getElementById('blitzWheel');
  if (!el) return;
  const on = isBlitz() && (state.phase === 'play' || state.phase === 'drop');
  el.classList.toggle('hide', !on);
  if (!on) return;

  const lvl = state.blitzLvl || 1;
  if (lvl !== blitzWheelLvl) {
    const b = document.getElementById('bwLvl');
    if (b) b.textContent = String(lvl);
    blitzWheelLvl = lvl;
  }
  const pct = clamp((state.blitzXp || 0) / blitzNeed(), 0, 1);
  const rounded = Math.round(pct * 100);
  if (rounded !== blitzWheelPct) {
    const f = document.getElementById('bwFill');
    if (f) f.style.strokeDashoffset = String(263.89 * (1 - pct));
    blitzWheelPct = rounded;
  }
}

function blitzGrantReward() {
  const mythic = Math.random() < 0.5;
  const type = mythic ? pick(mythicPoolForMode()) : pick(exoticPoolForMode());
  const item = makeWeapon(type, mythic ? R_MYTHIC : R_EXOTIC);
  let free = -1;
  for (let i = 0; i < player.inv.length; i++) {
    if (!player.inv[i]) { free = i; break; }
  }
  if (free >= 0) {
    player.inv[free] = item;
    player.slot = free;
    refreshHotbar();
    showRareFind(item, 'BLITZ LEVEL ' + state.blitzLvl, 'ADDED TO YOUR INVENTORY');
  } else {
    spawnLoot(player.pos.x + rand(-1.6, 1.6), player.pos.y, player.pos.z + rand(-1.6, 1.6), item);
    showRareFind(item, 'BLITZ LEVEL ' + state.blitzLvl, 'NO FREE SLOT · DROPPED AT YOUR FEET');
  }
}

function blitzAddXp(n) {
  if (!isBlitz() || !n) return;
  if (!state.blitzLvl) { state.blitzLvl = 1; state.blitzXp = 0; }
  state.blitzXp += n;
  let levels = 0;
  while (state.blitzXp >= blitzNeed()) {
    state.blitzXp -= blitzNeed();
    state.blitzLvl++;
    levels++;
  }
  if (!levels) return;
  const badge = document.getElementById('modeBadge');
  if (badge) badge.innerHTML = badgeText();
  toast('BLITZ LEVEL ' + state.blitzLvl, '');
  for (let i = 0; i < levels; i++) blitzGrantReward();
}

function startMatch() {
  if (seasonIsClosed()) { showSeasonClosed(); return; }
  audioInit();
  gulagReset();
  state.ended = false;
  state.time = 0;
  state.paused = false;
  closeFitPicker();
  net.remoteRig = null;
  // a match this screen took over from a host is a match of its own now
  state.tookOverMatch = false;
  state.netGuest = false;
  // the lag badge starts from this moment, not from the lobby's last packet.
  // lastSnapAt stays 0: it is the host's clock, so only a snapshot can set it
  net.guestAt = Date.now();
  net.snapArrivedAt = Date.now();

  const def = modeDef();
  state.teamMode = !!def.toggle;
  // The host's setup is the match's setup: one seed, the same modifiers and the
  // same lobby size, so both screens build the same loot, hulls, bosses and
  // currents instead of two versions of the same island.
  const setup = state.netSetup;
  // a seed the Sandbox Director set is the one this match builds on, exactly
  // (58-sandbox-director.js); otherwise the host's, otherwise a fresh one
  const dirSeed = (typeof directorTakeSeed === 'function') ? directorTakeSeed() : 0;
  state.matchSeed = dirSeed || (setup && setup.seed ? (setup.seed >>> 0) : ((Math.random() * 0x7fffffff) | 0));
  state.mods = setup && setup.mods ? Object.assign({}, setup.mods) : Object.assign({}, profile.mods || {});
  // a duel is one opponent, so the floor is one body: a floor of ten turned
  // every duel the host started into a lobby on the friend's screen
  if (setup && setup.bots) state.botsWanted = clamp(Math.round(setup.bots), 1, 40);
  // A party is a party on the guest too: the start message set these flags, and
  // rebuilding them here would switch the friend's own body back on.
  if (net.isHost || !net.connected) {
    state.partyDuo = !!(net.connected && net.isHost && partyInParty());
    state.partyTeam = !!(state.partyDuo && state.teamMode);
  }
  const tDef = state.tourneyId ? tourneyDef(state.tourneyId) : null;
  state.botTier = isRanked() ? rankBotTier()
    : tDef ? clamp(0.32 + tDef.tier * 0.08, 0.3, 0.95)
    : 0.4;
  state.score = { 0: 0, 1: 0 };
  state.tourPoints = 0;
  state.tourPlaceAwarded = 0;
  state.rpPoints = 0;
  state.rpPlaceAwarded = 0;
  state.blitzLvl = 1;
  state.blitzXp = 0;
  blitzWheelLvl = -1;
  blitzWheelPct = -1;
  // a fresh match is nobody's invasion: the Run only follows from here
  invMatchReset();
  // a normal full Battle Royale or Duos match is invaded halfway through
  infinitePlanMidInvasion();

  const botCount = plannedBotCount();
  // every seeded piece of the world draws from this one stream, in the same
  // order on both screens, so positions line up
  const worldRng = mulberry32(state.matchSeed >>> 0);

  bullets.length = 0;
  tracerPool.length = 0;
  fx.length = 0;
  pendingDrops.length = 0;
  net.botShots.length = 0;
  clearWorld();
  resetDeathCine();
  // The island this mode plays on: the mesh, the map art, the collision grid
  // and every spawn read the same height field.
  buildTerrain(mapTheme());
  paintTerrain(mapTheme());
  buildMinimapBase(mapTheme());
  populateWorld();
  setTideForMatch();
  // the drowned quarter sits at the waterline: every match starts with it dry
  if (drownedQuarter.built && tide.live) toast('THE DROWNED QUARTER IS OPEN · THE TIDE WILL TAKE IT', 'sub');
  setSeaMotionForMatch(worldRng);
  scatterLoot(worldRng);
  if (!isGunGame()) seedLongGunLoot();
  // Relic Run plants the one relic the match is played for
  if (state.mode === 'relic') spawnRelic();
  resetStorm();
  resetRoll();
  resetPlayerForMatch();
  player.pocketType = profile.pocket || 'shock';
  player.pocketCd = 0;
  createPlayerRig();
  // a new match starts with no emote on and no wheel left open from the last one
  emoteReset();
  // A party friend is a real fighter in the match. In a team mode they are on
  // your team, and in every other mode they are their own team — the same mate
  // slot is their body either way, driven by their own screen's input.
  spawnBots(botCount);
  assignTeams();
  if (state.partyDuo) {
    const m = bots[0];
    if (m) {
      m.remote = true;
      m.mate = state.partyTeam;
      m.team = state.partyTeam ? 0 : 2;
      m.name = net.friendName || 'FRIEND';
      m.alive = true;
      m.out = false;
      m.dropping = false;
      m.knocked = false;
      m.hp = 100;
      m.shield = 100;
      m.overshield = 0;
      m.maxHp = 100;
      if (m.rig) m.rig.group.visible = false;
    }
  }
  positionFighters();
  spawnVehicles(worldRng);
  spawnBosses(worldRng);
  // the island's own life: town henchmen and vaults, benches, supply crates
  setupIslandLife();
  // Rift Rush lays its own route of gates up the mountain and puts you at its
  // foot (57-rift-rush.js)
  riftRushSetup();
  // Riptide puts the nearest hull under you: no bus, no drop
  if (state.mode === 'riptide') riptideStart();
  // A drop seeds its long gun when the player lands; a ground start seeds it here.
  state.landGunSeeded = false;
  if (!player.dropping && !isGunGame()) {
    seedLongGunNear(player.pos);
    if (!isOG()) seedLandingFitting(player.pos);
    state.landGunSeeded = true;
  }
  state.alive = bots.filter((b) => !b.boss && !b.hench).length + 1;

  if (net.connected) {
    netEnsureRemoteRig();
    if (net.isHost) {
      netSend({
        t: 'start', bots: botCount, mode: state.mode, party: state.partyDuo ? 1 : 0,
        seed: state.matchSeed, mods: state.mods,
      });
    }
  }

  storm.active = !noStorm();
  if (storm.active && isBlitz()) {
    storm.state = 'closing';
    storm.phase = 1;
    storm.startRadius = 300;
    storm.radius = 300;
    storm.startCenter = { x: 0, z: 0 };
    storm.targetRadius = 300 * STORM_PHASES[0].radius;
    storm.targetCenter = { x: rand(-45, 45), z: rand(-45, 45) };
    storm.shrinkTotal = 24;
    storm.timer = 24;
    storm.dps = 1;
  } else if (storm.active) {
    storm.timer = STORM_PHASES[0].wait * stormScale();
    storm.dps = 0;
  }

  document.getElementById('menu').classList.add('hide');
  document.getElementById('end').classList.add('hide');
  document.getElementById('respawn').classList.add('hide');
  hideDownOverlay();
  hideRankedRecap();
  document.getElementById('hud').classList.add('on');
  document.getElementById('touch').classList.toggle('hide', !COARSE);

  // a drop match opens in the lobby and then on the bus; a ground start just plays
  if (player.dropping && usesBus()) beginStaging();
  else state.phase = player.dropping ? 'drop' : 'play';
  refreshHotbar();
  const badge = document.getElementById('modeBadge');
  if (badge) badge.innerHTML = badgeText();
  const stormInfo = document.getElementById('stormInfo');
  if (stormInfo) stormInfo.classList.toggle('hide', noStorm());
  const teamScore = document.getElementById('teamScore');
  if (teamScore) teamScore.classList.toggle('hide', !isRumble());
  updateScoreHUD();
  const quit = document.getElementById('quitBtn');
  if (quit) quit.classList.toggle('hide', !!state.netGuest);

  const startToast = {
    rumble: 'TEAM RUMBLE', duos: 'DUOS · STAY TOGETHER', reloadduos: 'RELOAD DUOS',
    gungame: 'GUN GAME · UPGRADE ON ELIM', blitz: 'BLITZ',
    sandbox: 'SANDBOX · BUILD ANYTHING', ranked: 'RANKED · ' + rankInfo(profile.rankRp || 0).name,
    rankedduos: 'RANKED DUOS · ' + rankInfo(profile.rankRp || 0).name,
    rankedreload: 'RANKED RELOAD · ' + rankInfo(profile.reloadRp || 0).name,
    reload: 'RELOAD · 3 LIVES',
    aimtest: 'AIM TESTING · 0 BLOOM',
    duel: 'DUEL · 1V1 · ONE OPPONENT',
    fortnite: 'FORTNITE · THE MINI BR',
  }[state.mode] || 'DROPPING IN';
  const hint = isRumble() ? 'ENDLESS RESPAWNS · FIRST TO 30'
    : isDuel() ? 'ONE OPPONENT · ONE LIFE EACH'
    : isReloadDuos() ? 'IF YOU DIE YOUR MATE MUST SURVIVE 20s'
    : isDuos() ? 'YOUR MATE CAN REVIVE AND REBOOT YOU'
    : isSandbox() ? 'INFINITE MATS · NO STORM'
    : isAimTest() ? 'NO BLOOM · EVERY ROUND HAS TO BE LED'
    : isFortnite() ? 'FORTNITE LOOT · BUILD IN WOOD, BRICK OR METAL · THE PICKAXE TAKES IT'
    : isGunGame() ? 'THE DIE ROLLS EVERY 30S · YOUR NAME IS IN IT'
    : isBlitz() ? 'THE STORM IS ALREADY CLOSING'
    : isRankedReload() ? 'RELOAD RP · YOUR BR RANK IS SAFE'
    : isRanked() ? 'EARN RP FOR ELIMS AND PLACEMENT'
    : 'LOOT UP · SURVIVE THE STORM';
  toast(startToast, '');
  setTimeout(() => toast(hint, 'sub'), 1200);
  // the Edge event is a rule of the build, not a switch in a menu: it says so
  // once as the match opens, so nobody wonders where their gun went
  if (edgeEventOn()) setTimeout(() => toast('THE EDGE ONLY · UNTIL THU 2:35 PM', 'sub'), 1800);
  if (state.partyDuo) {
    setTimeout(() => toast(state.partyTeam
      ? 'YOUR FRIEND IS ON YOUR TEAM'
      : 'YOUR FRIEND IS IN THIS MATCH · NOT ON YOUR TEAM', 'sub'), 2400);
  }
  if (tDef && profile.tourney) {
    setTimeout(() => toast('TOURNAMENT · GAME ' +
      Math.min(TOURNEY_GAMES, profile.tourney.games + 1) + '/' + TOURNEY_GAMES, 'sub'), 2400);
  }

  if (!COARSE) lockPointer();
}

function playerWaiting() {
  if (isGunGame()) return player.respawnAt > 0;
  if (isReload() && player.respawnAt > 0) return true;
  if (isReloadDuos()) return player.respawnAt > 0 || mateAlive();
  if (isRumble()) return true;
  if (isDuos()) return !mateGone();
  return false;
}

/* How many are in the match at all: a boss stands on the island as a bonus and
   is not a placement, so bosses stay out of this count — the lobby card, the
   alive badge and the death card all read the same number. */
function matchTotal() {
  let n = 1;
  for (let i = 0; i < bots.length; i++) if (!bots[i].boss && !bots[i].hench) n++;
  return n;
}

function placementNow(win) {
  if (win) return 1;
  if (isRumble()) return state.score[player.team] >= RUMBLE_TARGET ? 1 : 2;
  if (isDuos()) {
    const teams = new Set();
    for (const b of bots) {
      if (b.team === player.team || b.out || !b.alive) continue;
      teams.add(b.team);
    }
    return teams.size + 1;
  }
  let aliveBots = 0;
  for (const b of bots) if ((isReload() ? !b.out : b.alive) && !b.boss && !b.hench) aliveBots++;
  return aliveBots + 1;
}

const CREST_CROWN = '<svg viewBox="0 0 64 64" fill="currentColor"><path d="M8 22l10 10 14-20 14 20 10-10-4 28H12z"/><rect x="12" y="50" width="40" height="6" rx="2"/></svg>';
const CREST_SKULL = SKULL_SVG;

function showEndScreen(win) {
  // the end card is not the match: the view model is put away here, or it
  // would hang over the card as a gun nobody is holding
  fpSyncViewClass(false);
  const endEl = document.getElementById('end');
  const crest = document.getElementById('endCrest');
  if (crest) crest.innerHTML = win ? CREST_CROWN : CREST_SKULL;
  const cf = document.getElementById('endConfetti');
  if (cf) {
    cf.innerHTML = '';
    if (win) {
      const colors = ['#ffd166', '#ff8a1e', '#ffe9a8', '#7fe3ff', '#ffffff', '#ffb347'];
      for (let i = 0; i < 80; i++) {
        const c = document.createElement('i');
        c.style.left = rand(1, 99).toFixed(1) + '%';
        c.style.background = pick(colors);
        c.style.width = (5 + Math.random() * 6).toFixed(1) + 'px';
        c.style.height = (8 + Math.random() * 10).toFixed(1) + 'px';
        c.style.animationDuration = (2.2 + Math.random() * 3.4).toFixed(2) + 's';
        c.style.animationDelay = (Math.random() * 2.6).toFixed(2) + 's';
        cf.appendChild(c);
      }
    }
  }
  endEl.classList.remove('lose', 'win');
  void endEl.offsetWidth;
  endEl.classList.add(win ? 'win' : 'lose');
  endEl.classList.remove('hide');

  if (win) {
    // stats count up under the crown
    const kEl = document.getElementById('statKills');
    const dEl = document.getElementById('statDmg');
    const kTo = parseInt(kEl ? kEl.textContent : '0', 10) || 0;
    const dTo = parseInt(dEl ? dEl.textContent : '0', 10) || 0;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 900);
      const e = 1 - Math.pow(1 - t, 3);
      if (kEl) kEl.textContent = String(Math.round(kTo * e));
      if (dEl) dEl.textContent = String(Math.round(dTo * e));
      if (t < 1) requestAnimationFrame(tick);
    };
    if (kEl) kEl.textContent = '0';
    if (dEl) dEl.textContent = '0';
    requestAnimationFrame(tick);
  }
}

/* ---- daily contracts: three, keyed to the day, counted as you play ----
   They pay battle-pass XP, so the pass climbs without the shop. */
const CONTRACT_DEFS = [
  { id: 'kills', name: 'ELIMINATE', goal: 6, stat: 'kills', pay: 120 },
  { id: 'matches', name: 'PLAY MATCHES', goal: 3, stat: 'matches', pay: 80 },
  { id: 'wins', name: 'WIN A MATCH', goal: 1, stat: 'wins', pay: 200 },
];

function contractDay() { return Math.floor(Date.now() / 86400000); }

function ensureContracts() {
  const day = contractDay();
  const c = profile.contracts;
  if (!c || c.day !== day) {
    profile.contracts = { day, kills: 0, matches: 0, wins: 0, paid: [] };
    saveProfile();
  }
}

function contractAdd(stat, n) {
  if (!n) return;
  ensureContracts();
  const c = profile.contracts;
  c[stat] = (c[stat] || 0) + n;
  for (let i = 0; i < CONTRACT_DEFS.length; i++) {
    const d = CONTRACT_DEFS[i];
    if (d.stat !== stat) continue;
    if (c[stat] < d.goal || c.paid.indexOf(d.id) >= 0) continue;
    c.paid.push(d.id);
    profile.bpXp = (profile.bpXp || 0) + d.pay;
    toast('CONTRACT DONE · ' + d.name + ' · +' + d.pay + ' BP XP', 'sub');
    setTimeout(claimBpTiers, 400);
  }
  saveProfile();
  renderContracts();
}

function renderContracts() {
  const el = document.getElementById('contractList');
  if (!el) return;
  ensureContracts();
  const c = profile.contracts;
  el.innerHTML = '';
  for (let i = 0; i < CONTRACT_DEFS.length; i++) {
    const d = CONTRACT_DEFS[i];
    const have = Math.min(d.goal, c[d.stat] || 0);
    const done = have >= d.goal;
    const row = document.createElement('div');
    row.className = 'ctRow' + (done ? ' done' : '');
    row.innerHTML = '<span>' + d.name + '</span><b>' + have + '/' + d.goal + '</b>' +
      '<span class="ctBar"><i style="width:' + Math.round((have / d.goal) * 100) + '%"></i></span>';
    el.appendChild(row);
  }
}

function endMatch(win, killerName) {
  if (state.ended) return;
  state.ended = true;
  state.phase = 'over';
  player.channel = null;
  player.knocked = false;
  hideDownOverlay();
  closeReport();

  // a tournament match is its own queue: it never climbs or ends the Run —
  // read before the tournament block clears state.tourneyId
  const runMatch = runPlaylist() && !state.tourneyId;
  if (!win && runMatch) {
    infiniteLoseRun();
    // the Run's own card over the death screen: the break, or the Anchor that
    // saved it — the card says which and leaves on its own (44-infinite)
    if (state.runLost) showInfiniteEnd('lose', state.runLost, 0);
    else if (state.runAnchored) {
      showInfiniteEnd('saved', 0, Math.max(1, Math.floor(profile.infiniteLevel || 0)));
    }
  }

  const placement = placementNow(!!win);

  let tourRes = null;
  if (state.tourneyId) {
    syncTourPlacement(placement);
    tourRes = recordTourneyGame(!!win, placement, state.tourPoints);
    // The run remembers which event it was in: a win with a game left asks
    // CONTINUE RUN for the next game of that same tournament, and a win with
    // none left ends the run rather than dropping into a plain match.
    state.tourneyRunId = state.tourneyId;
    state.tourneyId = null;
  } else {
    state.tourneyRunId = null;
  }

  const endEl = document.getElementById('end');
  document.getElementById('endPlace').textContent = '#' + placement;
  document.getElementById('endTitle').textContent = win ? 'STORM CLEARED' : (isRumble() ? 'DEFEAT' : 'ELIMINATED');

  let sub;
  if (win) {
    sub = isRumble() ? 'YOUR TEAM TOOK THE RUMBLE'
      : isDuos() ? 'LAST TEAM STANDING'
      : 'YOU ARE THE LAST ONE STANDING';
  } else if (isRumble()) {
    sub = 'RED TOOK THE RUMBLE';
  } else {
    sub = 'ELIMINATED BY ' + String(killerName || 'THE STORM').toUpperCase() +
      ' — PLACED #' + placement + ' OF ' + matchTotal();
  }

  let rankRecap = null;
  if (isRanked()) {
    syncRankPlacement(placement);
    const reload = isRankedReload();
    const perKill = reload ? 10 : 12;
    const beforeRp = rankedRp();
    const cutoff = reload ? 8 : 5;
    const lossRp = Math.round(rankLossFor(rankInfo(beforeRp).tier, reload) *
      (1 - 0.5 * lobbyRankBonus()));
    const killRp = player.kills * perKill;
    const rawGain = state.rpPoints + (state.rpPlaceAwarded === 0 && placement > cutoff ? lossRp : 0);
    setRankedRp(beforeRp + rawGain);
    const gain = rankedRp() - beforeRp;
    saveProfile();
    refreshRank();
    sub += ' · ' + (gain >= 0 ? '+' : '') + gain + ' RP · ' + rankInfo(rankedRp()).name;
    rankRecap = {
      beforeRp, afterRp: rankedRp(), gain, rawGain,
      killRp, placeRp: rawGain - killRp, kills: player.kills, placement, win: !!win,
      perKill, ladder: reload ? 'RELOAD' : 'BATTLE ROYALE',
    };
  }

  if (tourRes) {
    sub += ' · TOURNEY +' + tourRes.pts + ' PTS';
    if (tourRes.done) sub += tourRes.won ? ' · PAID $' + tourRes.prize : ' · NO PAYOUT';
    state.tourneyReturn = true;
  }

  // the Run: a loss ends it — an Infinite Anchor may have saved it, and the
  // card says which happened. A win in a Run playlist climbs it one level.
  if (!win && state.runLost) sub += ' · RUN ENDED · WAS INFINITE LEVEL ' + state.runLost;
  else if (!win && state.runAnchored) sub += ' · INFINITE ANCHOR · RUN SAVED';
  else if (win && runMatch) {
    sub += ' · INFINITE LEVEL ' + (Math.floor(profile.infiniteLevel || 0) + 1);
  }

  document.getElementById('endSub').textContent = sub;
  document.getElementById('statKills').textContent = player.kills;
  document.getElementById('statDmg').textContent = Math.round(player.damage);
  document.getElementById('statTime').textContent = fmtTime(state.time);

  if (win) {
    // A win in a Battle Royale or Duos playlist is a level: the Run climbs one
    // Infinite Level, the record notes it, and the loadout the win was taken
    // with is the one the invasion drops with. Other playlists leave the Run
    // where it is and continue their own queue.
    const runWin = runMatch;
    const runFrom = Math.floor(profile.infiniteLevel || 0);
    const bestBefore = infiniteBest();
    if (runWin) infiniteWinRun(); else saveProfile();
    state.timeScale = 0.35;
    // A Run win's announcement is the transition's own banner (48-…): firing
    // the VICTORY card here would put a second banner up for the same win, and
    // the HUD it lives in is already on its way off the screen.
    if (!runWin) {
      announce({
        kind: 'good', kicker: 'VICTORY', title: 'STORM CLEARED',
        sub: 'THE STORM HAS PASSED',
        icon: CREST_CROWN, dur: 3200,
      });
    }
    // A Run win plays the Infinite Royale transition — banner, lift, then the
    // warp results, then the portal, the dive and the landing into the next
    // match (48-…). The Run's
    // own card is not fired for it, and neither is the older 3D ascent: the
    // transition's badge is the counter and its overlay is the whole screen, so
    // the island underneath stays exactly where the win left it.
    if (runWin) {
      const runTo = Math.floor(profile.infiniteLevel || 0);
      setTimeout(() => irStart({ from: runFrom, to: runTo, best: runTo > bestBefore }), 700);
    } else {
      setTimeout(() => startSpaceCine(0), 900);
    }
  } else if (isOG()) {
    // the day-one build ended on the end screen itself, not in a cinematic
    showEndScreen(false);
  } else {
    startDeathCine(String(killerName || 'The Storm'), placement, matchTotal(), rankRecap);
  }
  document.getElementById('respawn').classList.add('hide');
  toggleInventory(false);
  hideVending();
  document.getElementById('touch').classList.add('hide');
  if (document.pointerLockElement) document.exitPointerLock();
  if (win) {
    awardBpXp(500);
    victoryFanfare();
  }
  if (player.spriteId && (player.spriteExtracted || win)) {
    if (!ownsSprite(player.spriteId)) {
      profile.sprites = profile.sprites || {};
      profile.sprites[player.spriteId] = { xp: 0 };
    }
    spriteGainXP(player.spriteId, player.kills * 40 + (win ? 150 : 0) + (placement <= 5 ? 60 : 0));
  }
  // the day's contracts count what the match did, and pay the pass for it
  contractAdd('matches', 1);
  contractAdd('kills', player.kills || 0);
  if (win) contractAdd('wins', 1);
  if (net.isHost && net.connected) {
    // In a free-for-all party each screen ends for itself: this one says the
    // host's body is out, and the friend's screen takes its own win or loss.
    if (state.partyDuo && !state.partyTeam) netSend({ t: 'hostOut', by: String(killerName || 'The Storm') });
    else netSend({ t: 'end', win: !!win, killer: killerName || 'The Storm' });
  }
  // The ranked recap now lives inside the cinematic — only the unlock reveals
  // wait for the controls to settle.
  setTimeout(processRevealQueue, state.deathCine ? 2600 : 750);
}

/* The death cinematic: a second of the kill itself, a red gradient wash,
   then the controls slide in at the edges while the middle of the screen
   stays open on the lobby still fighting around your body. The win runs the
   same shape in gold — crown, confetti and a slow count-up. */
let dcTimers = [];

function beginCine(win) {
  const cine = document.getElementById('deathCine');
  if (!cine) return false;
  cine.classList.remove('on', 'controls', 'win', 'slam', 'dock', 'by');
  void cine.offsetWidth;
  cine.classList.add('on');
  document.body.classList.add('death-ui');
  const veil = document.getElementById('deathVeil');

  // The kill and the win land the same way: the word blown in over the middle
  // of the screen with a burst, a flash and a shock ring and the frame jolting,
  // over an island that blurs out. Then it rides up to the top where the title
  // sits and the island comes back into focus, the line under it drops in, and
  // the usual menu slides in last. Only the colour differs: red, or gold.
  if (win) cine.classList.add('win');
  cine.classList.add('slam');
  shake(win ? 0.4 : 0.85);
  dcTimers.push(setTimeout(() => veil.classList.add('on'), 60));
  dcTimers.push(setTimeout(() => cine.classList.remove('slam'), 200));
  dcTimers.push(setTimeout(() => {
    cine.classList.add('dock');     // the word rides up to the top
    veil.classList.add('clear');    // and the island comes back into focus
  }, 1700));
  dcTimers.push(setTimeout(() => cine.classList.add('by'), 2700));
  dcTimers.push(setTimeout(() => {
    veil.classList.add('soft');
    cine.classList.add('controls');
  }, 3350));
  return true;
}

function startDeathCine(killerName, placement, total, rankRecap) {
  state.deathCine = true;
  // kill cam: the world drops to a third speed, and the lens follows whoever
  // got you instead of holding your own last view
  state.timeScale = 0.3;
  let killer = null;
  const nm = String(killerName || '');
  for (let i = 0; i < bots.length; i++) {
    if (bots[i].name === nm) { killer = bots[i]; break; }
  }
  state.killCam = { bot: killer, t: 0 };
  camRig.ready = false;
  document.getElementById('dcTitle').textContent = 'ELIMINATED';
  document.getElementById('dcCrest').innerHTML = '';
  document.getElementById('dcConfetti').innerHTML = '';
  document.getElementById('dcHint').textContent = killer
    ? 'KILL CAM · THE SHOT THAT GOT YOU'
    : 'WATCHING THE LOBBY · BOTS KEEP FIGHTING';
  document.getElementById('dcKiller').textContent =
    'BY ' + killerName.toUpperCase() + (killer && killer.role ? ' · ' + roleName(killer) : '') +
    ' — PLACED #' + placement + ' OF ' + total;
  paintCineRank(rankRecap);
  document.getElementById('dcKills').textContent = player.kills;
  document.getElementById('dcDmg').textContent = Math.round(player.damage);
  document.getElementById('dcPlace').textContent = '#' + placement;
  document.getElementById('dcTime').textContent = fmtTime(state.time);
  if (!beginCine()) { showEndScreen(false); return; }
}

function startVictoryCine(subText, placement, total, rankRecap) {
  state.deathCine = true;
  document.getElementById('dcTitle').textContent = 'STORM CLEARED';
  document.getElementById('dcCrest').innerHTML = CREST_CROWN;
  document.getElementById('dcKiller').textContent =
    String(subText || 'LAST ONE STANDING').toUpperCase() + ' — PLACED #' + placement + ' OF ' + total;
  document.getElementById('dcHint').textContent = 'WATCHING THE ISLAND · THE STORM HAS PASSED';
  paintCineRank(rankRecap);
  document.getElementById('deathVeil').classList.add('gold');
  const cf = document.getElementById('dcConfetti');
  cf.innerHTML = '';
  const colors = ['#ffd166', '#ff8a1e', '#ffe9a8', '#7fe3ff', '#ffffff', '#ffb347'];
  for (let i = 0; i < 80; i++) {
    const c = document.createElement('i');
    c.style.left = rand(1, 99).toFixed(1) + '%';
    c.style.background = pick(colors);
    c.style.width = (5 + Math.random() * 6).toFixed(1) + 'px';
    c.style.height = (8 + Math.random() * 10).toFixed(1) + 'px';
    c.style.animationDuration = (2.2 + Math.random() * 3.4).toFixed(2) + 's';
    c.style.animationDelay = (Math.random() * 2.6).toFixed(2) + 's';
    cf.appendChild(c);
  }
  if (!beginCine(true)) { showEndScreen(true); return; }
  document.getElementById('deathCine').classList.add('win');
  const kEl = document.getElementById('dcKills');
  const dEl = document.getElementById('dcDmg');
  const kTo = player.kills;
  const dTo = Math.round(player.damage);
  const start = performance.now();
  const tick = (now) => {
    const t = Math.min(1, (now - start) / 900);
    const e = 1 - Math.pow(1 - t, 3);
    kEl.textContent = String(Math.round(kTo * e));
    dEl.textContent = String(Math.round(dTo * e));
    if (t < 1) requestAnimationFrame(tick);
  };
  kEl.textContent = '0';
  dEl.textContent = '0';
  requestAnimationFrame(tick);
}

function resetDeathCine() {
  state.deathCine = false;
  state.killCam = null;
  state.timeScale = 1;
  camRig.ready = false;
  dcTimers.forEach(clearTimeout);
  dcTimers = [];
  document.getElementById('deathCine').classList.remove('on', 'controls', 'win', 'slam', 'dock', 'by');
  document.getElementById('deathVeil').classList.remove('on', 'soft', 'gold', 'clear');
  document.getElementById('dcConfetti').innerHTML = '';
  document.getElementById('dcRpCell').style.display = 'none';
  document.getElementById('dcRankBanner').classList.add('hide');
  document.body.classList.remove('death-ui');
}

/* The ranked recap folds into the cinematic instead of popping its own card:
   an RP cell in the bottom strip, and a RANK UP / DOWN banner under the title. */
function paintCineRank(d) {
  const cell = document.getElementById('dcRpCell');
  if (!d) { cell.style.display = 'none'; document.getElementById('dcRankBanner').classList.add('hide'); return; }
  const after = rankInfo(d.afterRp);
  const before = rankInfo(d.beforeRp);
  const rpEl = document.getElementById('dcRp');
  rpEl.textContent = (d.gain >= 0 ? '+' : '') + d.gain + ' RP';
  rpEl.classList.toggle('neg', d.gain < 0);
  document.getElementById('dcRank').textContent = after.name + ' · ' + d.ladder;
  cell.style.display = '';
  const banner = document.getElementById('dcRankBanner');
  if (after.tier > before.tier) banner.textContent = 'RANK UP';
  else if (after.tier < before.tier) banner.textContent = 'RANK DOWN';
  else banner.textContent = '';
  banner.classList.toggle('down', after.tier < before.tier);
  banner.classList.toggle('hide', !banner.textContent);
}
document.getElementById('dcMenu').addEventListener('click', () => { audioInit(); backToMenu(); });
document.getElementById('runContinue').addEventListener('click', continueInfiniteRun);
document.getElementById('runEnd').addEventListener('click', endInfiniteRun);

function backToMenu() {
  // The host is leaving the match, not the party: the friend's screen takes
  // the match over instead of losing it with nobody running the bots.
  if (net.connected && net.isHost &&
      (state.phase === 'play' || state.phase === 'drop' || state.phase === 'staging')) {
    netSend({ t: 'hostleft' });
  }
  gulagReset();
  emoteReset();
  bigMapReset();
  resetDeathCine();
  // leaving the match takes photo mode with it: the free camera is the match's
  // (54-photo-mode.js)
  if (typeof photoExit === 'function') photoExit();
  // the crown goes with the match it was won in (52-kill-leader.js)
  if (typeof killLeaderReset === 'function') {
    killLeaderReset();
    const kl = document.getElementById('killLead');
    if (kl) kl.classList.add('hide');
  }
  hideSpaceCine();
  // leaving for the lobby takes the Infinite Royale transition with it, hand-off
  // stages and all: this is the one exit that may not be interrupted (48-…)
  if (typeof irCleanup === 'function') { irCleanup(); irAuroraClear(); }
  // the lobby has its own camera, so the view model goes away with the match:
  // the match's camera is the only thing that ever put it away before
  fpSyncViewClass(false);
  // The guest flag belongs to the finished match: cleared here, the next start
  // message from the host is accepted instead of ignored as a duplicate.
  state.netGuest = false;
  state.partyDuo = false;
  state.partyTeam = false;
  // a finished match leaves nobody ready: both players press again
  party.hostReady = false;
  party.guestReady = false;
  if (partyInParty()) {
    if (net.isHost) partySendState();
    else netSend({ t: 'ready', ready: false });   // the host must see the guest drop ready
  }
  renderParty();
  renderTokenOffer();
  document.getElementById('end').classList.add('hide');
  document.getElementById('respawn').classList.add('hide');
  document.getElementById('menu').classList.remove('hide');
  document.getElementById('hud').classList.remove('on');
  document.getElementById('touch').classList.add('hide');
  hideDownOverlay();
  hideRankedRecap();
  closeReport();
  hideRareFind();
  const teamScore = document.getElementById('teamScore');
  if (teamScore) teamScore.classList.add('hide');
  const stormInfo = document.getElementById('stormInfo');
  if (stormInfo) stormInfo.classList.remove('hide');
  const quit = document.getElementById('quitBtn');
  if (quit) quit.classList.add('hide');
  toggleInventory(false);
  hideVending();
  hideSpaceCine();
  switchTab('play');
  if (state.tourneyReturn) {
    state.tourneyReturn = false;
    switchTab('comp');
  }
  refreshWallet();
  setVersionUI();
  state.phase = 'menu';
  state.ended = false;
  state.time = 0;
  state.tourneyId = null;
  state.tourneyRunId = null;

  clearWorld();
  populateWorld();
  resetStorm();
  resetRoll();
  player.rig = null;
  player.grappleTo = null;
  player.grappleUntil = 0;
  if (document.pointerLockElement) document.exitPointerLock();
  setTimeout(processRevealQueue, 420);
}

/* ------------------------------------------------------------------------ */
const botRangeEl = document.getElementById('botRange');
const botCountEl = document.getElementById('botCount');
let lobbySaveT = null;

function setBotCount(n) {
  state.botsWanted = clamp(Math.round(n), 10, 40);
  botRangeEl.value = String(state.botsWanted);
  botCountEl.textContent = state.botsWanted;
  // the size you queued is remembered, saved once the slider settles
  profile.botsWanted = state.botsWanted;
  clearTimeout(lobbySaveT);
  lobbySaveT = setTimeout(saveProfile, 500);
  document.querySelectorAll('.mcount').forEach((el) => {
    el.textContent = String(state.botsWanted);
  });
  const def = modeDef();
  const q = document.getElementById('queueMode');
  if (q && def.queue) q.textContent = def.short + ' — ' + def.queue(state.botsWanted);
  renderFrontEnd();
}
botRangeEl.addEventListener('input', () => setBotCount(parseInt(botRangeEl.value, 10)));
document.getElementById('botMinus').addEventListener('click', () => { setBotCount(state.botsWanted - 1); sfx('reload'); });
document.getElementById('botPlus').addEventListener('click', () => { setBotCount(state.botsWanted + 1); sfx('reload'); });

/* ---------------- game mode selection ---------------- */
/* ---------------- a party in the lobby ----------------
   A party is this player and one friend, connected over the room relay. The
   host picks the mode, both players ready up, and the host can start only when
   both are ready. Modes that need state the relay does not carry are locked
   while a party is together: ranked ladders, gun game's per-player tiers, the
   aim lab, sandbox builds and the shared relic all desync or break. */
/* A party is two players in the same match, whatever the mode. In Duos, Reload
   Duos and Rumble they are one team; in every other mode they are each their
   own team, so they fight each other as well as the bots. Only the modes whose
   per-player state cannot cross the relay stay locked. */
const PARTY_MODES = ['br', 'duel', 'duos', 'reload', 'reloadduos', 'blitz', 'rumble', 'og', 'tiderace', 'riptide', 'riftrush', 'fortnite'];

const party = {
  hostReady: false,
  guestReady: false,
  applying: false,
};

function partyInParty() { return !!(typeof net !== 'undefined' && net && net.connected); }
function partyModeOk(m) { return PARTY_MODES.indexOf(m) >= 0; }

function partyModeName(m) {
  const def = MODE_DEFS[m];
  return def ? def.name.toUpperCase() : String(m || 'BR').toUpperCase();
}

/* The bar, both pips, the mode cards and the deploy button all read from here. */
function renderParty() {
  const on = partyInParty();
  const iAmHost = !!(on && net.isHost);
  const bar = document.getElementById('partyBar');
  if (bar) bar.classList.toggle('hide', !on);

  const aWho = document.getElementById('partyAWho');
  const bWho = document.getElementById('partyBWho');
  const aReady = document.getElementById('partyAReady');
  const bReady = document.getElementById('partyBReady');
  const modeEl = document.getElementById('partyMode');
  const modeLabel = document.getElementById('partyModeLabel');
  const readyBtn = document.getElementById('partyReadyBtn');
  const btn = document.getElementById('playBtn');

  if (aWho) aWho.textContent = iAmHost ? 'YOU · HOST' : 'HOST';
  if (bWho) bWho.textContent = iAmHost ? 'FRIEND' : 'YOU';
  if (aReady) {
    aReady.textContent = party.hostReady ? 'READY' : 'NOT READY';
    aReady.classList.toggle('on', party.hostReady);
  }
  if (bReady) {
    bReady.textContent = party.guestReady ? 'READY' : 'NOT READY';
    bReady.classList.toggle('on', party.guestReady);
  }
  if (modeEl) modeEl.textContent = partyModeName(state.mode);
  if (modeLabel) modeLabel.textContent = iAmHost ? 'MODE · YOU PICK' : 'MODE · HOST PICKS';

  if (readyBtn) {
    const mine = iAmHost ? party.hostReady : party.guestReady;
    readyBtn.textContent = mine ? 'CANCEL READY' : 'READY UP';
    readyBtn.classList.toggle('on', mine);
  }

  // The mode cards are split by what the party becomes: the modes that put the
  // two of you on one team, and the ones that make you rivals in the match.
  const teamNow = !!(MODE_DEFS[state.mode] && MODE_DEFS[state.mode].toggle);
  const rule = document.getElementById('partyRule');
  if (rule) {
    rule.textContent = teamNow ? 'ONE TEAM · BOTS ARE THE ENEMY' : 'RIVALS · BOTS AND EACH OTHER';
    rule.classList.toggle('team', teamNow);
  }
  document.querySelectorAll('.modeBtn').forEach((b) => {
    const pickable = on && iAmHost && partyModeOk(b.dataset.mode);
    b.classList.toggle('locked', on && !pickable);
    b.disabled = on && !pickable;
    const def = MODE_DEFS[b.dataset.mode];
    const teamMode = !!(def && def.toggle);
    const active = b.dataset.mode === state.mode;
    const show = on && (iAmHost ? pickable : active);
    let tag = b.querySelector('.partyTag');
    if (!show) {
      if (tag) tag.remove();
      return;
    }
    if (!tag) {
      tag = document.createElement('span');
      tag.className = 'partyTag';
      b.appendChild(tag);
    }
    const want = teamMode ? 'ON YOUR TEAM' : 'VS BOTS + FRIEND';
    if (tag.textContent !== want) tag.textContent = want;
    tag.classList.toggle('team', teamMode);
    tag.classList.toggle('rivals', !teamMode);
  });

  if (btn) {
    // a Run turns the button into CONTINUE RUN: it slams into a live match
    // instead of opening a fresh lobby
    const runNow = runPlaylist() && onARun();
    if (!on) {
      btn.disabled = false;
      btn.textContent = runNow ? 'CONTINUE RUN' : 'DEPLOY';
    } else if (iAmHost) {
      const both = party.hostReady && party.guestReady;
      btn.disabled = !both;
      btn.textContent = both ? (runNow ? 'CONTINUE RUN' : 'START MATCH') : 'WAITING FOR READY';
    } else {
      btn.disabled = true;
      btn.textContent = 'HOST STARTS';
    }
  }

  const q = document.getElementById('queueMode');
  if (q && on) q.textContent = 'PARTY · ' + partyModeName(state.mode) + ' — ' + plannedBotCount() + ' OPPONENTS';
  renderInfinitePanel();
}

function partyToggleReady() {
  if (!partyInParty()) return;
  if (net.isHost) {
    party.hostReady = !party.hostReady;
    partySendState();
  } else {
    party.guestReady = !party.guestReady;
    netSend({ t: 'ready', ready: party.guestReady });
  }
  renderParty();
  sfx('switch');
}

/* The host tells the guest the mode and whether it is ready. */
function partySendState() {
  if (!partyInParty() || !net.isHost) return;
  netSend({ t: 'party', mode: state.mode, hostReady: party.hostReady });
}

function partyReset() {
  party.hostReady = false;
  party.guestReady = false;
  party.applying = false;
  renderParty();
}

function setMode(m) {
  // In a party the host picks from the co-op modes, and the guest is only
  // following the host. Anything else would put the two players in a match
  // the relay cannot keep together.
  if (partyInParty() && !party.applying) {
    if (!net.isHost) {
      toast('THE HOST PICKS THE MODE', 'sub');
      sfx('reload');
      return;
    }
    if (!partyModeOk(m)) {
      toast('NOT IN A PARTY · THAT MODE BREAKS CO-OP', 'sub');
      sfx('reload');
      return;
    }
  }
  state.mode = MODE_KEYS.indexOf(m) >= 0 ? m : 'br';
  // the lobby opens on the mode you queued last time
  if (profile.lastMode !== state.mode) {
    profile.lastMode = state.mode;
    saveProfile();
  }
  // OG mode reskins the whole interface to the navy day-one build.
  document.body.classList.toggle('og-ui', state.mode === 'og');
  const tag = document.querySelector('.tagline');
  if (tag) tag.innerHTML = state.mode === 'og' ? 'OG BUILD · <b>v1.0.0</b>' : 'CHAPTER <b>' + CHAPTER + '</b>';
  const def = modeDef();
  document.querySelectorAll('.modeBtn').forEach((b) => {
    b.classList.toggle('active', b.dataset.mode === state.mode);
  });
  const seat = document.getElementById('botSeatEl');
  if (seat) seat.classList.toggle('hide', !def.adjustable);
  const info = document.getElementById('reloadInfo');
  if (info) {
    info.classList.toggle('hide', !def.rules);
    const box = info.querySelector('.reloadRules');
    if (box && def.rules) box.innerHTML = def.rules.map((r) => '<span>' + r + '</span>').join('');
  }
  const q = document.getElementById('queueMode');
  if (q) {
    const n = plannedBotCount();
    q.textContent = def.short + ' — ' + (def.queue ? def.queue(n) : 'FIRST TO ' + RUMBLE_TARGET);
  }
  const sub = document.getElementById('queueSub');
  if (sub) sub.textContent = def.desc;
  const mb = document.getElementById('mbMode');
  if (mb) mb.textContent = def.name.toUpperCase();
  // the card's own two lines over the yellow button
  renderFrontEnd();
  const menuEl = document.getElementById('menu');
  if (menuEl) menuEl.classList.remove('modesOpen', 'settingsOpen');
  // the bus lines are only worth picking in a mode that opens on the bus
  setBusRoute(busRoute ? busRoute.id : '');
  refreshRank();
  renderInfinitePanel();
  // tell the friend what the host just picked
  if (partyInParty() && net.isHost) partySendState();
}

/* ---------------- versioning ----------------
   SEASON . RELEASE . PATCH — the first number is the season, and it bumps by
   one whenever a new season opens. Chapter 2 Season 1 was Season 11 (11.0.0
   through 11.34.0); Chapter 2 Season 2 is Season 12 and opens at 12.0.0.
   - the first number is the season: everything Season 12 ships reads 12.x
   - the second moves on every change once the season is running, and the patch
     is the launch's own 0
   - the second counts past nine inside the same season: 12.10.0 follows 12.9.0,
     and the first number only moves when the next season opens
   The build is never gated: seasonIsClosed() returns false for it, so the game
   is always playable and the launch gate stays out of the way.
   VERSION_PREV is always the version string this build replaced, and the
   notes card is rewritten with every release so it shows only that update.
   ------------------------------------------------- */
const VERSION = { season: 12, release: 33 };
const VERSION_PREV = '12.32.0';
/* The chapter's own number: everything on screen reads CHAPTER 2, while the
   version's first number is the season, not the chapter. */
const CHAPTER = 2;

function versionString() {
  return VERSION.season + '.' + VERSION.release + '.0';
}

function setVersionUI() {
  const v = 'v' + versionString();
  document.querySelectorAll('#verTag, #wnVersion').forEach((el) => {
    el.textContent = v;
  });
  const hist = document.getElementById('wnHist');
  if (hist) hist.textContent = 'FROM v' + VERSION_PREV;
  const lvl = document.getElementById('wnLevel');
  if (lvl) lvl.textContent = 'RELEASE NOTES';
  const kicker = document.getElementById('heroKicker');
  if (kicker) kicker.textContent = 'CHAPTER ' + CHAPTER;
  // the season tag on the in-game mode badge reads the chapter
  document.body.style.setProperty('--seasonTag', '"C' + CHAPTER + '"');
  // the Infinite Royale: the hero's tag, the lobby's panel and the dock's
  // CONTINUE RUN all read from the same place
  renderInfinitePanel();
  // and the card in the corner: the mode's two lines and its chip
  if (typeof renderFrontEnd === 'function') renderFrontEnd();
}

/* ---------------- tester accounts ----------------
   Accounts that hold the developer panel without the password, listed by
   username in lower case. This file is the whole client, so the list is a
   testing convenience and never real security: it opens the panel, the
   time-locked tools and the season gate for those names, and only those. */
const ADMIN_ACCOUNTS = ['cannon164'];
let adminAccountActive = false;

function isAdminAccount(name) {
  const n = String(name || '').trim().toLowerCase();
  return !!n && ADMIN_ACCOUNTS.indexOf(n) >= 0;
}

/* ---------------- launch gate ----------------
   Season 11 is shipping, so the gate never closes: the dates are kept so the
   countdown has something to read if it is ever turned back on, but the build
   is always open. */
const LAUNCH_AT = new Date('2026-12-07T08:30:00-08:00').getTime();
const CLOSE_AT = new Date('2027-03-06T10:00:00-08:00').getTime();

function launchMsLeft() { return LAUNCH_AT - Date.now(); }
function closeMsLeft() { return CLOSE_AT - Date.now(); }
function seasonEnded() { return closeMsLeft() <= 0; }        // shut after the close
/* The build ships open: the gate is kept for a future season but never applied. */
function seasonIsClosed() { return false; }

function fmtCountdown(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => (n < 10 ? '0' + n : String(n));
  return d + 'D ' + pad(h) + 'H ' + pad(m) + 'M ' + pad(s) + 'S';
}

/* The lobby line counts down in minutes, so it only repaints once a minute. */
function fmtShort(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const pad = (n) => (n < 10 ? '0' + n : String(n));
  return d + 'D ' + pad(h) + 'H ' + pad(m) + 'M';
}

function updateSeasonTimer() {
  // the line over DEPLOY names the build
  const el = document.getElementById('seasonTimer');
  if (el) {
    const text = 'CHAPTER ' + CHAPTER + ' · <b>v' + versionString() + '</b>';
    if (el.dataset.t !== text) {
      el.dataset.t = text;
      el.innerHTML = text;
    }
  }
}

function showSeasonClosed() {
  const ended = seasonEnded();
  const kicker = document.getElementById('scKicker');
  if (kicker) kicker.textContent = ended ? 'SEASON ' + VERSION.season + ' · CLOSED' : 'SEASON ' + VERSION.season;
  const title = document.getElementById('scTitle');
  if (title) {
    title.textContent = ended ? 'THE SEASON IS OVER.' : "IT'S TIME FOR A NEW ERA OF STORMFALL.";
  }
  const note = document.getElementById('scNote');
  if (note) {
    note.innerHTML = ended
      ? 'THE NEXT SEASON LANDS ON THIS SCREEN FIRST'
      : 'DOORS OPEN MONDAY 7 DECEMBER<br>8:30 AM PST';
  }
  const el = document.getElementById('seasonClosed');
  if (el) el.classList.remove('hide');
  const menu = document.getElementById('menu');
  if (menu) menu.classList.add('hide');
  const end = document.getElementById('end');
  if (end) end.classList.add('hide');
  const hud = document.getElementById('hud');
  if (hud) hud.classList.remove('on');
  const wn = document.getElementById('whatsNew');
  if (wn) wn.classList.add('hide');
}

/* One tick a second drives both clocks, lifts the gate when the open passes,
   and raises it again for good when the close lands — even mid-match. */
function tickLaunchGate() {
  updateSeasonTimer();
  const el = document.getElementById('seasonClosed');
  if (seasonIsClosed()) {
    if (!el || !el.classList.contains('hide')) return;
    if (state.phase === 'play' || state.phase === 'drop') {
      try { backToMenu(); } catch (e) { /* the card covers whatever is left */ }
    }
    showSeasonClosed();
    return;
  }
  if (el && !el.classList.contains('hide')) {
    el.classList.add('hide');
    const menu = document.getElementById('menu');
    if (menu) menu.classList.remove('hide');
  }
}

updateSeasonTimer();
setInterval(tickLaunchGate, 1000);

