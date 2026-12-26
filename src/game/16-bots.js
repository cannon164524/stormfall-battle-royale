/* =========================================================================
   BOTS
   ========================================================================= */
const SHIRTS = [0xc0392b, 0x8e44ad, 0x16a085, 0xd35400, 0x2c3e50, 0xe67e22, 0x2980b9, 0x27ae60, 0xb03a8a, 0x7f8c8d];
const PANTS = [0x2a3342, 0x3d3d3d, 0x4a3b2a, 0x1f2937, 0x5a4a3a];
const SKIN_TONES = [0xf0c9a0, 0xd8a878, 0xb07a4a, 0x8a5a36, 0xe8be98];

const BOT_NAMES = [
  'Ravager', 'SlyFox', 'NovaKid', 'Tundra', 'Blitz', 'Maverick', 'Onyx', 'Havoc', 'Pixel', 'Rogue',
  'Cipher', 'Wraith', 'Juno', 'Kodiak', 'Vortex', 'Echo', 'Saber', 'Moth', 'Tango', 'Zephyr',
  'Grim', 'Fable', 'Sparrow', 'Cobalt', 'Rift', 'Nyx', 'Bolt', 'Static', 'Drift', 'Quill',
  'Ember', 'Frost', 'Halo', 'Ironclad', 'Jinx', 'Kilo', 'Lynx', 'Mirage', 'Nimbus', 'Osprey',
  'Prowler', 'Quasar', 'Raptor', 'Sable', 'Talon', 'Umbra', 'Vesper', 'Warden', 'Xeno', 'Yeti',
];

const bots = [];
let botNamePool = [];
let botPhase = 0;

function botWeaponType(level) {
  // FORTNITE's bots carry Fortnite's own guns only — off its chest bag, never
  // a chapter gun (61-fortnite.js)
  if (isFortnite() && typeof fnBotPool === 'function') return pick(fnBotPool());
  if (mod('snipers')) return pick(allowedOnly(['magma', 'sporecaster', 'scopedar', 'magma']));
  if (mod('shotguns')) return pick(allowedOnly(['trenchbreaker', 'shotgun', 'doublebarrel', 'doublebarrel']));
  if (isGunGame()) return GUN_ORDER[Math.min(GUN_ORDER.length - 1, level || 0)];
  // a bot never picks up a blade: it only knows how to shoot
  return pick(lootPoolForMode().filter((t) => !WEAPONS[t].melee));
}

function botDmgMul() {
  const m = 0.42 + state.botTier * 0.3;
  // a FORTNITE bot hits softer than the chapter's: the Mini BR is a quarter
  // the island with the same lobby on it, so bots meet you far more often and
  // one life is the whole match (01-config.js, FN_BOT_DMG_MUL)
  return isFortnite() ? m * FN_BOT_DMG_MUL : m;
}

/* Bots on the big island hit each other more gently, so the lobby thins at a
   steady pace instead of collapsing in the first minutes. The bigger the
   lobby, the softer each hit lands — 40 players means twice the fights going
   at once, so each fight lasts longer and the match keeps its length.
   A harder lobby is dangerous enough without also being short: the higher the
   skill, the slower their own fights resolve, so a ranked or tournament match
   does not collapse into a duel in its first minute. Reload, Blitz and Gun Game
   keep their quick tempo. */
function botFightMul() {
  if (isBlitz() || isGunGame()) return 1;
  const n = Math.max(1, state.botsWanted || 20);
  const pace = mapTheme() === 'pirate' ? clamp(0.7 * Math.sqrt(20 / n), 0.42, 0.7) : 0.7;
  const tier = clamp(state.botTier || 0, 0, 1);
  return pace * (1 - tier * 0.45);
}

/* ==================== OPPONENT ARCHETYPES ====================
   The match loop's combat used to be one behaviour for everyone: close past
   30 m, back off under 9 m, strafe in between, fire. That is why every season
   felt the same. These five roles change how a bot actually fights — its gun,
   its preferred range, how it moves and when it breaks — so two encounters
   never play the same. The role rides on the bot and shows on the hit readout
   and the death card, so you learn to read and counter each one. */
const botRoles = ['rusher', 'sniper', 'builder', 'flanker', 'scout'];
let roleSpawnRng = Math.random;

const ROLE_LABEL = {
  rusher: 'RUSHER', sniper: 'SNIPER', builder: 'BUILDER', flanker: 'FLANKER', scout: 'SCOUT',
};
function roleName(b) { return b && b.role ? (ROLE_LABEL[b.role] || '') : ''; }

/* Roles only run where bots loot and fight for real. The labs and OG fix their
   own spawn rules, a mate follows its partner logic, and a boss holds its
   ground — none of those take a role. */
function rolePlaying() {
  return !(isOG() || isGunGame() || isAimTest() || isSandbox());
}
function roleBehaves(b) {
  return !!b.role && !b.mate && !b.boss && !b.remote;
}

/* Each role draws from the live pool, classified by the gun's own stats, so a
   vaulted gun never rolls in and any new release classifies itself. Long guns
   for the sniper, pumps and spray for the rusher, mid rifles for the builder
   and flanker, anything light for the scout. */
function gunRoleClass(t) {
  const d = WEAPONS[t];
  if (!d) return '';
  if (d.onHit === 'explode') return 'launcher';
  if ((d.pellets || 1) > 1) return 'shotgun';
  if (d.scoped || d.range >= 300) return 'long';
  if (d.auto && d.rpm >= 700) return 'spray';
  if (d.range <= 190 && d.rpm >= 260) return 'sidearm';
  return 'rifle';
}
/* What each archetype carries. The role owns both guns — the primary it fights
   at its range with, and a backup for the range it does not want. A rusher is
   a pump and an SMG, a sniper is a long gun and a pistol, a builder is a rifle
   and a shotgun for whoever pushes in. The class never changes with the lobby's
   difficulty: only the rarity and the mythic/exotic chance do. */
const ROLE_LOADOUT = {
  rusher: ['shotgun', 'spray'],
  sniper: ['long', 'sidearm'],
  builder: ['rifle', 'shotgun'],
  flanker: ['spray', 'rifle'],
  scout: ['sidearm', 'spray'],
};

/* Every gun of a class in the live pool. Filtered from the actual loot table,
   so a vaulted or disabled gun never rolls in. */
function roleClassPool(cls) {
  return lootPoolForMode().filter((t) => !WEAPONS[t].melee && gunRoleClass(t) === cls);
}

/* One gun of a class at the current tier. A role's special weapon stays inside
   its own class — a sniper can pull a mythic long gun, never a shotgun — so the
   archetype you read on the hit marker is still the archetype you are fighting.
   The roll comes from the seeded stream, so both party screens agree. */
function roleGunForClass(cls, tier) {
  // FORTNITE's bots carry Fortnite's guns only: the same class pair, off
  // Fortnite's own bag and rungs (61-fortnite.js)
  if (isFortnite() && typeof fnBotGunForClass === 'function') {
    return fnBotGunForClass(cls, tier, roleSpawnRng);
  }
  const roll = () => roleSpawnRng();
  const special = 0.04 + (tier || 0) * 0.16;
  if (roll() < special) {
    const specials = mythicPoolForMode().concat(exoticPoolForMode())
      .filter((t) => gunRoleClass(t) === cls);
    if (specials.length) {
      const t = specials[Math.floor(roll() * specials.length)];
      const mythic = mythicPoolForMode().indexOf(t) >= 0;
      return makeWeapon(t, mythic ? R_MYTHIC : R_EXOTIC);
    }
  }
  let pool = roleClassPool(cls);
  if (!pool.length) pool = lootPoolForMode();
  const t = pool[Math.floor(roll() * pool.length)] || pool[0];
  return makeWeapon(t, rarityRoll(0.05 + (tier || 0) * 0.12));
}

function spawnBot(i) {
  const name = botNamePool[i % botNamePool.length] || ('Bot' + i);
  // out on the flanks, never down in the crater: the lava is the player's
  // problem, but a bot that spawns in it can never be reached
  const ang = Math.random() * TAU;
  const rad = 80 + Math.sqrt(Math.random()) * 140;
  const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
  const y = 160 + Math.random() * 90;
  const tier = state.botTier || 0;
  // FORTNITE's bots aim looser than the chapter's: the Mini BR is a quarter the
  // island with the whole lobby on it, and one life is the whole match
  const skill = isFortnite()
    ? clamp(FN_BOT_SKILL + tier * FN_BOT_SKILL_TIER + (Math.random() - 0.5) * 0.14, 0.2, FN_BOT_SKILL_MAX)
    : clamp(0.36 + tier * 0.58 + (Math.random() - 0.5) * 0.14, 0.2, 0.98);

  const rig = makeRig(pick(SHIRTS), pick(PANTS), pick(SKIN_TONES), undefined, 'bot' + bots.length);
  if (typeof webArtDressRig === 'function') webArtDressRig(rig, 'bot' + bots.length, true);
  rig.group.position.set(x, y, z);
  dynGroup.add(rig.group);

  const gunLevel = isGunGame() ? randInt(0, 2) : 0;

  /* Opponent archetypes. Every bot on a standard looted mode gets a role from
     the seeded stream, and the role decides both the gun it carries and, in
     updateBot, how it fights — so two bots are never the same encounter. Roles
     are rolled from the match seed, so the host and the guest agree on every
     one. Labs, OG, Gun Game, mates and bosses keep their fixed spawn rules. */
  const role = rolePlaying() ? botRoles[Math.floor(roleSpawnRng() * botRoles.length)] : '';
  const specialChance = isGunGame() || isOG() ? 0 : 0.06 + tier * 0.2;
  let w;
  let sidearm = null;
  if (role && ROLE_LOADOUT[role]) {
    // the archetype's own pair: its primary and the gun for the range it does
    // not want to fight at
    const pair = ROLE_LOADOUT[role];
    w = roleGunForClass(pair[0], tier);
    sidearm = roleGunForClass(pair[1], tier);
  } else if (Math.random() < specialChance) {
    // FORTNITE's special is its own top rungs — a Legendary or an Infinite off
    // Fortnite's chest bag, never a chapter mythic or exotic
    if (isFortnite() && typeof makeFnWeapon === 'function' && typeof fnBotPool === 'function') {
      w = makeFnWeapon(pick(fnBotPool()), Math.random() < 0.5 ? R_LEGENDARY : R_INFINITE);
    } else {
      w = Math.random() < 0.5 ? makeWeapon(pick(mythicPoolForMode()), R_MYTHIC) : makeWeapon(pick(exoticPoolForMode()), R_EXOTIC);
    }
  } else if (isFortnite() && typeof makeFnWeapon === 'function') {
    w = makeFnWeapon(botWeaponType(gunLevel), rarityRoll(0.05 + tier * 0.12));
  } else {
    w = makeWeapon(botWeaponType(gunLevel), rarityRoll(0.05 + tier * 0.12));
  }

  /* A real loadout, not one gun. A bot carries a second weapon in a class the
     first does not cover — a pump with an SMG behind it, a long rifle with a
     spray for what gets close — and swaps between them. Each weapon keeps its
     own magazine, so a swap never refunds ammo. The active gun is mirrored
     onto b.weapon, which every firing, feed and loot path already reads. */
  if (!sidearm && rolePlaying() && !isGunGame()) {
    const aCls = gunRoleClass(w.type);
    // pick a second class the primary lacks: long pairs with spray, close
    // pairs with spray or a longer poke, rifles pair with a shotgun or spray
    const fix = { long: ['spray', 'sidearm'], shotgun: ['spray', 'sidearm'],
      spray: ['shotgun', 'long'], sidearm: ['spray', 'shotgun'],
      rifle: ['shotgun', 'spray'], launcher: ['spray'] }[aCls] || ['spray'];
    if (isFortnite() && typeof fnBotPool === 'function' && typeof makeFnWeapon === 'function') {
      // FORTNITE's second gun is off its own bag too, never the chapter's
      const fnPool = fnBotPool().filter((t) => t !== w.type && fix.indexOf(gunRoleClass(t)) >= 0);
      if (fnPool.length) sidearm = makeFnWeapon(pick(fnPool), rarityRoll(0.05 + tier * 0.1));
    } else {
      const pool = lootPoolForMode().filter((t) => t !== w.type && fix.indexOf(gunRoleClass(t)) >= 0);
      if (pool.length) sidearm = makeWeapon(pick(pool), rarityRoll(0.05 + tier * 0.1));
    }
  }
  // Gun Game and the labs carry no real loadout: the ladder owns the gun, so
  // the loadout stays empty and respawn leaves the ladder's gun alone.
  const loadout = isGunGame() ? [] : (sidearm ? [w, sidearm] : [w]);
  if (!state.remoteJoin) setRigWeapon(rig, w.type);

  bots.push({
    name, skill, rig, role,
    morale: 0.35 + Math.random() * 0.3,   // scout/opportunist nerve; when it breaks, they break off
    repositionAt: 0,                       // sniper flank / flanker arc clock
    flankSign: Math.random() < 0.5 ? 1 : -1,
    builtAt: -99,                          // builder's last turtle
    disengageUntil: 0,
    pos: new THREE.Vector3(x, y, z),
    vel: new THREE.Vector3(0, -10, 0),
    yaw: Math.random() * TAU,
    hp: mod('glass') ? 55 : 100, shield: Math.random() < 0.45 ? 50 : 0,
    overshield: 50, pocketCd: 0,
    pocketType: pick(['shock', 'bubble', 'mist']),
    alive: true, dropping: true,
    team: 1, mate: false, knocked: false, bleed: 0, reviveT: 0, rebootT: 0,
    gunLevel,
    weapon: w, mag: w.mag, heat: 0, heatLock: 0,
    loadout, activeSlot: 0, swapUntil: 0, swapCd: 0, comboUntil: 0,
    nextFire: 0, reloadEnd: 0,
    target: null, think: Math.random() * 0.5,
    goal: null, goalTime: 0,
    strafe: Math.random() < 0.5 ? 1 : -1, strafeT: 0,
    buildCooldown: 0,
    moveT: Math.random() * 10,
    lastHit: -99,
    attackerPos: null,
    respawnsLeft: (isReload() || isReloadDuos()) ? RELOAD_LIVES - 1 : 0,
    respawnAt: 0,
    out: false,
    knock: null,
    hop: 0,
    stuckT: 0,
    avoidT: 0,
    avoidDir: 1,
  });
}

function spawnBots(n) {
  bots.length = 0;
  // the same names in the same order on both screens, so an index means the
  // same fighter to the host and to the friend
  const rng = mulberry32((state.matchSeed >>> 0) ^ 0x9e3779b9);
  // a second seeded stream, just for roles, so adding roles never reshuffles
  // the names the two screens already agree on
  roleSpawnRng = mulberry32((state.matchSeed >>> 0) ^ 0x51ed270b);
  botNamePool = BOT_NAMES.slice();
  for (let i = botNamePool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const t = botNamePool[i];
    botNamePool[i] = botNamePool[j];
    botNamePool[j] = t;
  }
  for (let i = 0; i < n; i++) spawnBot(i);
}

/* =========================================================================
   BOSSES — the caldera's four, each holding a named place. They are bots
   underneath, so every system already knows how to hit them, but they carry
   nine hundred health, never get knocked down, wear a noMods mythic of their
   own, and leave a medallion behind when they fall. The fourth, the Riftkeeper,
   holds THE RIFTMOUTH (16-bots.js + 59-riftkeeper.js).
   ========================================================================= */
const BOSS_NAMES = ['CALDERA WARDEN', 'ASH TYRANT', 'SLAGMAW', 'THE RIFTKEEPER'];
const BOSS_GUNS = ['warden_mythic', 'ash_mythic', 'slagmaw_mythic', 'riftkeeper_mythic'];
const BOSS_MEDALS = ['med_warden', 'med_ember', 'med_crust', 'med_rift'];

/* A boss soaks five hundred and fifty points of damage, so it pays for that in
   the fight: a quarter of the damage of a normal bot, and three times the spray.
   Both are applied on top of whatever botFire would do for an ordinary bot. */
const BOSS_DMG_MUL = 0.25;
const BOSS_AIM_ERR_MUL = 3;

function spawnBosses(rng) {
  rng = rng || Math.random;
  // a duel is the one opponent: a boss would make it a lobby again.
  // FORTNITE is its own game and has none of the caldera's bosses or their
  // medallions: the Warden's medallion would mark the player, and on the Mini
  // BR every bot on the island is inside the mark's 140 m reach
  if (isOG() || isGunGame() || isAimTest() || isSandbox() || isDuel() || isFortnite()) return;
  const spots = worldPOIs.slice();
  // the three town bosses take a square each; the Riftkeeper takes THE RIFTMOUTH
  const hasKeeper = typeof riftkeeperHome === 'function' && !!riftkeeperHome();
  const want = Math.min(BOSS_NAMES.length, spots.length + (hasKeeper ? 1 : 0));
  for (let i = 0; i < want; i++) {
    const isKeeper = hasKeeper && i === BOSS_NAMES.length - 1;
    const poi = isKeeper ? (riftkeeperHome() || { x: 0, z: 0 }) : spots.splice(Math.floor(rng() * spots.length), 1)[0];
    if (!poi) break;
    const before = bots.length;
    spawnBot(before);
    const b = bots[before];
    if (!b) continue;
    const bx = poi.x + (rng() * 10 - 5);
    const bz = poi.z + (rng() * 10 - 5);
    b.pos.set(bx, Math.max(terrainHeight(bx, bz), TERRAIN_FLOOR) + 0.12, bz);
    b.vel.set(0, 0, 0);
    b.dropping = false;
    b.boss = true;
    // which of the four it is decides its gun, its medallion and its name
    b.bossIndex = i;
    b.role = '';   // a boss holds its ground; it never reads as an archetype
    b.name = BOSS_NAMES[i] || BOSS_NAMES[0];
    b.skill = 0.95;
    b.hp = 550;
    b.shield = 50;
    b.overshield = 50;
    b.team = 1;
    b.mate = false;
    b.weapon = makeWeapon(BOSS_GUNS[i] || 'warden_mythic', R_MYTHIC);
    b.mag = WEAPONS[b.weapon.type].mag;
    // a boss carries only the mythic it was given: no role pair, no second gun
    b.loadout = [b.weapon];
    b.activeSlot = 0;
    b.maxHp = b.hp;

    // a health bar over the head: the same billboarded plate the boats carry
    const bar = new THREE.Group();
    const barBack = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 0.46),
      new THREE.MeshBasicMaterial({ color: 0x0b1214, transparent: true, opacity: 0.75, depthWrite: false })
    );
    const barFill = new THREE.Mesh(
      new THREE.PlaneGeometry(3.5, 0.28),
      new THREE.MeshBasicMaterial({ color: 0xff4d5e, transparent: true, opacity: 0.95, depthWrite: false })
    );
    barFill.position.z = 0.02;
    bar.add(barBack, barFill);
    bar.visible = false;
    bar.renderOrder = 12;
    dynGroup.add(bar);
    b.bar = bar;
    b.barFill = barFill;

    if (b.rig) {
      b.rig.group.position.copy(b.pos);
      b.rig.group.scale.setScalar(1.5);
      if (!state.remoteJoin) setRigWeapon(b.rig, b.weapon.type);
    }
  }
}

/* Bosses carry their health over their head, so the fight reads at a glance. */
function updateBossBars() {
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.boss || !b.bar) continue;
    const on = b.alive && !b.out && !b.dropping && !b.knocked;
    b.bar.visible = on;
    if (!on) continue;
    b.bar.position.set(b.pos.x, b.pos.y + 3.4, b.pos.z);
    b.bar.quaternion.copy(camera.quaternion);
    const frac = clamp(b.hp / (b.maxHp || 900), 0, 1);
    b.barFill.scale.x = Math.max(0.001, frac);
    b.barFill.position.x = -(1 - frac) * 3.5 / 2;
  }
}

function assignTeams() {
  for (let i = 0; i < bots.length; i++) {
    bots[i].team = 1;
    bots[i].mate = false;
  }
  if (state.partyDuo && !state.partyTeam) {
    // a free-for-all party: the friend is their own team, so the bots still
    // fight one another and both of you fight everyone
    if (bots[0]) { bots[0].team = 2; bots[0].mate = false; }
    return;
  }
  if (!state.teamMode) return;
  if (isRumble()) {
    const mates = Math.min(RUMBLE_TEAMMATES, bots.length);
    for (let i = 0; i < mates; i++) bots[i].team = 0;
  } else if (isDuos()) {
    if (bots[0]) { bots[0].team = 0; bots[0].mate = true; bots[0].role = ''; }
    for (let i = 1; i < bots.length; i++) bots[i].team = 1 + Math.floor((i - 1) / 2);
  }
}

function chooseBotGoal(b) {
  const dx = b.pos.x - storm.center.x, dz = b.pos.z - storm.center.z;
  const d = Math.hypot(dx, dz);
  const safeR = Math.max(6, storm.radius - 14);
  if (d > safeR) {
    const ang = Math.random() * TAU;
    const rad = Math.random() * safeR * 0.75;
    return new THREE.Vector3(storm.center.x + Math.cos(ang) * rad, b.pos.y, storm.center.z + Math.sin(ang) * rad);
  }
  let bestChest = null, bd = 95;
  for (const c of chests) {
    if (c.opened) continue;
    const dd = Math.hypot(c.x - b.pos.x, c.z - b.pos.z);
    if (dd < bd) { bd = dd; bestChest = c; }
  }
  if (bestChest && Math.random() < 0.75) {
    return new THREE.Vector3(bestChest.x, bestChest.y, bestChest.z);
  }
  const ang = Math.random() * TAU;
  const rad = Math.random() * safeR * 0.9;
  return new THREE.Vector3(storm.center.x + Math.cos(ang) * rad, b.pos.y, storm.center.z + Math.sin(ang) * rad);
}

function acquireTarget(b) {
  const now = state.time;

  // Whoever just shot this bot is the target, bot or player, for a few
  // seconds. Without this, bots forget a rival the moment it stops being the
  // closest thing and the fight between them dies out.
  const hitBack = b.retaliate;
  if (hitBack && hitBack.alive && !hitBack.dropping && !hitBack.knocked && !hitBack.out &&
      now - (b.retaliateAt || -99) < 6 &&
      !(state.teamMode && hitBack.team === b.team) &&
      b.pos.distanceTo(hitBack.pos) < 92) {
    return hitBack;
  }

  const playerOk = player.alive && !player.dropping && !player.knocked && !player.out && !player.inBus &&
    (!state.teamMode || player.team !== b.team);

  // The human should not be the whole lobby's target. The cap is deliberately
  // low: a couple of bots can pressure you, the rest fight each other.
  let onPlayer = 0;
  for (let i = 0; i < bots.length; i++) {
    if (bots[i] !== b && bots[i].target === player) onPlayer++;
  }
  const playerCap = 2 + Math.round((state.botTier || 0) * 2);

  // A marked player is the boss: the whole lobby knows where they are, and the
  // nearest fighters come for them instead of trading with each other. A few
  // more than the cap hunt the boss, never the whole lobby — on a small island
  // 140 m is every bot there is.
  if (playerOk && player.marked && onPlayer < playerCap + 3 && b.pos.distanceTo(player.pos) < 140) return player;

  let best = null, bestScore = Infinity;
  for (let i = 0; i < bots.length; i++) {
    const o = bots[i];
    if (o === b || !o.alive || o.dropping || o.knocked || o.out) continue;
    if (state.teamMode && o.team === b.team) continue;
    const d = b.pos.distanceTo(o.pos);
    if (d > 88) continue;
    // A little noise per bot means two bots side by side do not always pick
    // the same victim.
    const score = d * (0.88 + Math.random() * 0.24);
    if (score < bestScore) { bestScore = score; best = o; }
  }
  if (playerOk) {
    const d = b.pos.distanceTo(player.pos);
    const reach = onPlayer >= playerCap ? 22 : 58;
    if (d < reach) {
      // The human has to be clearly closer than any bot to be chosen.
      const score = d * 1.18 * (0.92 + Math.random() * 0.16);
      if (score < bestScore) { bestScore = score; best = player; }
    }
  }
  if (!best && b.target && b.target.alive && b.pos.distanceTo(b.target.pos) < 90) return b.target;
  return best;
}

/* ---------------- bot loadouts ----------------
   A bot knows its own guns. It picks the slot that fits the range, fires the
   close gun once and swaps to spray for the follow-up, keeps an automatic on
   target through its whole magazine, and reaches for the second gun instead of
   standing through a long reload. Swapping costs a short raise time and a
   cooldown, so it is a decision, not a flicker. b.weapon always mirrors the
   active slot, so firing, the kill feed and the loot drop read one gun as
   before. */
function botActiveWeapon(b) {
  if (!b.loadout || !b.loadout.length) return b.weapon;
  return b.loadout[b.activeSlot || 0] || b.loadout[0];
}

function botSwapTo(b, slot, quick) {
  if (!b.loadout || slot === (b.activeSlot || 0)) return;
  const w = b.loadout[slot];
  if (!w) return;
  b.activeSlot = slot;
  b.weapon = w;
  b.mag = w.mag;
  // a combo swap (pump into spray) is quicker than a cold re-range
  const raise = quick ? 0.22 : 0.42;
  b.swapUntil = state.time + raise * (1.1 - (b.skill || 0) * 0.4);
  b.swapCd = state.time + (quick ? 1.1 : 2.0);
  b.reloadEnd = 0;   // putting one gun away does not finish the other's reload
  setRigWeapon(b.rig, w.type);
}

/* Which gun should be out at this range. Returns a slot index, or -1 to keep
   the current one. */
function botBestSlot(b, dist) {
  if (!b.loadout || b.loadout.length < 2) return -1;
  let best = -1, bestScore = -Infinity;
  for (let i = 0; i < b.loadout.length; i++) {
    const w = b.loadout[i];
    const d = WEAPONS[w.type];
    if (!d) continue;
    // a dry gun with a long reload is the worst choice; a fresh mag is the best
    const ammo = weaponUsesAmmo(w) ? (w.mag || 0) : 1;
    const reach = d.range;
    // fit: how well the gun's reach suits the distance, with a close bonus for
    // shotguns and spray up close and for long guns at range
    const cls = gunRoleClass(w.type);
    let fit = 1 - Math.abs(dist - reach * 0.55) / (reach * 0.55 + dist + 1);
    if ((cls === 'shotgun' || cls === 'spray') && dist < 16) fit += 0.5;
    if (cls === 'long' && dist > 40) fit += 0.5;
    if (cls === 'shotgun' && dist > 45) fit -= 0.6;
    if (cls === 'long' && dist < 12) fit -= 0.7;
    const score = fit + (ammo > 0 ? 0.4 : -1.2) + (i === (b.activeSlot || 0) ? 0.08 : 0);
    if (score > bestScore) { bestScore = score; best = i; }
  }
  return best;
}

function botFire(b, target) {
  if (state.time < b.nextFire || state.time < b.reloadEnd) return;
  if (state.time < (b.swapUntil || 0)) return;   // raising the other gun
  if (state.time < (b.flinchUntil || 0)) return; // staggered by a headshot
  const def = WEAPONS[b.weapon.type];
  // A boss hits for half. Everything this shot does reads from here.
  // The room's one opponent hits soft: it is there to be beaten, not to be a wall.
  const roomFoe = !!b.gulag;
  // a Fortnite gun fires with its own page's number at the rarity it holds,
  // already divided by the rarity factor the damage path puts back on below
  const fnBase = def.fnWeapon && typeof gunStats === 'function' ? gunStats(b.weapon) : null;
  const shot = (fnBase ? fnBase.dmg : def.dmg) * (b.boss ? BOSS_DMG_MUL : 1) * (roomFoe ? 0.5 : 1);
  if (state.time < (b.heatLock || 0)) return;
  const d = b.pos.distanceTo(target.pos);
  const reach = def.range;
  if (d > reach) return;

  b.lastShotAt = state.time;
  const usesAmmo = weaponUsesAmmo(b.weapon);
  if (usesAmmo) {
    if ((b.weapon.mag || 0) <= 0) {
      const w = WEAPONS[b.weapon.type];
      // rather than stand through a long reload, reach for the second gun if
      // it is loaded and suits this range
      if ((b.loadout || []).length > 1 && state.time >= (b.swapCd || 0)) {
        const alt = botBestSlot(b, d);
        if (alt >= 0 && alt !== (b.activeSlot || 0) &&
            (b.loadout[alt].mag || 0) > 0 && (w.reload || 2) > 1.2) {
          botSwapTo(b, alt, true);
          return;
        }
      }
      // the gun reloads to the magazine it holds at this rarity, and takes this
      // rarity's reload: a Fortnite gun's page prints both (fnBase)
      b.weapon.mag = fnBase ? fnBase.mag : w.mag;
      b.mag = b.weapon.mag;
      b.reloadEnd = state.time + (fnBase ? fnBase.reload : (w.reload || 2));
      return;
    }
    b.weapon.mag = Math.max(0, (b.weapon.mag || 0) - 1);
    b.mag = b.weapon.mag;
  } else {
    b.heat = (b.heat || 0) + heatPerShot(def) * (def.burst || 1);
    if (b.heat >= 1) { b.heat = 0.5; b.heatLock = state.time + 1.8; }
  }
  b.nextFire = state.time + (60 / (fnBase ? fnBase.rpm : def.rpm)) * (1 + rand(0, 0.35)) * (roomFoe ? 1.45 : 1);
  /* The room's opponent never gets a burst, and never fires faster than about
     one shot a second: at that cadence a duel is decided by who lands what
     rather than by who is holding the fastest spray. */
  if (roomFoe) b.nextFire = Math.max(b.nextFire, state.time + 0.9 + Math.random() * 0.7);
  if (!roomFoe && def.auto && Math.random() < 0.05) b.nextFire = state.time + 0.45 + Math.random() * 0.8;

  /* The combo. A slow, single-shot gun — a pump, a bolt, a lever — is one good
     hit and then a long recovery, so a smart bot swaps straight to its spray
     for the follow-up instead of waiting out the pump. An automatic keeps
     spraying: no swap while there is still a magazine to empty and the range
     fits. */
  const clsNow = gunRoleClass(b.weapon.type);
  const slowShot = !def.auto || clsNow === 'long';
  if (slowShot && (b.loadout || []).length > 1 && state.time >= (b.swapCd || 0)) {
    const alt = botBestSlot(b, d);
    if (alt >= 0 && alt !== (b.activeSlot || 0)) {
      const altCls = gunRoleClass(b.loadout[alt].type);
      const altDef = WEAPONS[b.loadout[alt].type];
      // only swap into something that can actually follow up fast here
      if (altDef && altDef.auto && (b.loadout[alt].mag || 0) > 0 &&
          (altCls === 'spray' || altCls === 'shotgun' || d < 30)) {
        b.comboUntil = state.time + 2.2;
        botSwapTo(b, alt, true);
      }
    }
  }

  const bSpeed = def.bulletSpeed || (isAimTest() ? AIM_TEST_SPEED : 0);
  const eye = new THREE.Vector3(b.pos.x, b.pos.y + 1.5, b.pos.z);
  const aimPoint = new THREE.Vector3(
    target.pos.x,
    target.pos.y + (Math.random() < 0.22 ? 1.7 : 0.95),
    target.pos.z
  );
  // A travelling round needs a lead, and a good bot reads it better than a
  // rookie. Strafing out of the line is what makes the round miss. The room's
  // opponent does not lead at all: it is not trying to out-think you.
  if (bSpeed && target.vel && !roomFoe) {
    const lead = Math.min(1.2, d / bSpeed) * (0.35 + b.skill * 0.65);
    aimPoint.x += target.vel.x * lead;
    aimPoint.z += target.vel.z * lead;
    aimPoint.y += clamp(target.vel.y * lead, -1.2, 1.2);
  }
  // A bot is at its best against you, not against its own kind: the wider
  // spread between them keeps the lobby alive instead of thinning it in a minute.
  const err = ((1 - b.skill) * 0.17 + 0.03) * (b.boss ? BOSS_AIM_ERR_MUL : 1) *
    (target === player ? 1 : 1.5) * (roomFoe ? 1.45 : 1);
  aimPoint.x += (Math.random() - 0.5) * err * d;
  aimPoint.y += (Math.random() - 0.5) * err * d * 0.6;
  aimPoint.z += (Math.random() - 0.5) * err * d;

  const dir = aimPoint.clone().sub(eye).normalize();
  const hit = hitTest(eye, dir, reach, b, b.team);
  // the friend's screen would otherwise see no muzzle flash and hear no shot:
  // the snapshot carries one short entry per shot it can draw
  if (net.isHost && net.connected && hit.point && net.botShots.length < 48) {
    net.botShots.push([
      +eye.x.toFixed(1), +eye.y.toFixed(1), +eye.z.toFixed(1),
      +hit.point.x.toFixed(1), +hit.point.y.toFixed(1), +hit.point.z.toFixed(1),
      def.sfx || 'ar',
    ]);
  }
  flashMuzzle(b.rig);
  const land = (resolved) => {
    const h = resolved || hit;
    // a Fortnite gun's headshot multiplier is its own page's, at this rarity
    const hsMul = fnBase ? fnBase.hs : def.hs;
    if (h.kind === 'player') {
      const m = RARITY[b.weapon.rarity].mult;
      hurtPlayer(shot * m * botDmgMul() * anomalyDamageMul() * (h.head ? hsMul * 0.7 : 1), b.name, false, eye);
    } else if (h.kind === 'bot' && h.bot) {
      const m = RARITY[b.weapon.rarity].mult;
      damageBot(h.bot, shot * m * botDmgMul() * botFightMul() * anomalyDamageMul() * (h.head ? hsMul : 1), b.name, h.head, h.point, b);
    } else if (h.kind === 'world' && h.col) {
      damageCollider(h.col, shot * 0.55 * anomalyDamageMul());
    } else if (h.kind === 'vehicle') {
      const m = RARITY[b.weapon.rarity].mult;
      damageVehicle(h.vehicle, shot * m * botDmgMul() * anomalyDamageMul(), b.name, h.point);
    }
  };
  if (bSpeed) {
    const flight = travelDistanceFor(eye, dir, reach, b, b.team, hit.dist);
    const end = eye.clone().addScaledVector(dir, flight);
    spawnTravelBullet(
      eye, end, bSpeed, land, laserTint(b.weapon.type),
      () => hitTest(eye, dir, reach, b, b.team)
    );
  } else { tracerFX(eye, hit.point, laserTint(b.weapon.type)); land(); }
  sfxPanned(def.sfx, b.pos);
}

/* Three walls in a U around a bot, facing the threat. */
function buildBox(b, threat) {
  if (mod('nobuild')) return;
  let tx = b.pos.x + Math.sin(b.yaw) * 10;
  let tz = b.pos.z + Math.cos(b.yaw) * 10;
  if (threat) { tx = threat.x; tz = threat.z; }
  const dx = tx - b.pos.x, dz = tz - b.pos.z;
  let ax = Math.abs(dx) >= Math.abs(dz) ? Math.sign(dx) : 0;
  let az = ax === 0 ? Math.sign(dz) : 0;
  if (ax === 0 && az === 0) az = 1;
  placeWall(wallSpecAt(b.pos.x, b.pos.z, ax, az, b.pos.y), 0xa07a4c, true);
  const px = ax !== 0 ? 0 : 1;
  const pz = ax !== 0 ? 1 : 0;
  placeWall(wallSpecAt(b.pos.x, b.pos.z, px, pz, b.pos.y), 0xa07a4c, true);
  placeWall(wallSpecAt(b.pos.x, b.pos.z, -px, -pz, b.pos.y), 0xa07a4c, true);
}

function botBuild(b) {
  if (b.boss) return;   // a boss does not box up
  if (state.time < b.buildCooldown || mod('nobuild')) return;
  const src = b.attackerPos || (b.target ? b.target.pos : null);
  if (!src) return;
  b.buildCooldown = state.time + 5;
  if (b.skill > 0.55) {
    buildBox(b, src);
  } else {
    const dx = src.x - b.pos.x, dz = src.z - b.pos.z;
    const cardX = Math.abs(dx) > Math.abs(dz) ? Math.sign(dx) : 0;
    const cardZ = cardX === 0 ? Math.sign(dz) : 0;
    placeWall(wallSpecAt(b.pos.x, b.pos.z, cardX, cardZ, b.pos.y), 0xa07a4c, true);
  }
}

function updateBot(b, dt) {
  if (!b.alive || b.out) return;
  // a party friend has no AI: their own screen moves them, so only the body
  // on this screen follows what it is told
  if (b.remote) {
    if (b.rig) {
      b.rig.group.position.copy(b.pos);
      b.rig.group.rotation.y = b.yaw;
      b.rig.group.rotation.x = b.knocked ? 1.25 : 0;
    }
    return;
  }
  const bDef = WEAPONS[b.weapon ? b.weapon.type : ''] || { rpm: 100 };
  if (state.time - (b.lastShotAt || -99) > heatDelayFor(bDef)) {
    b.heat = Math.max(0, (b.heat || 0) - dt * 0.30);
  }
  if (b.knocked) { updateBotCrawl(b, dt); return; }

  // a boat carries them: no walking, no swimming, just the hull — an arriving
  // Infinite leaves the hull for its drop rather than sitting in it for good
  if (b.boat) {
    if (b.infArriving) botLeaveBoat(b);
    else return;
  }
  if (waterDepthAt(b.pos.x, b.pos.z) > 1.15 && state.time > (b.boatTryAt || 0)) {
    b.boatTryAt = state.time + 1.2;
    botTryBoat(b);
    if (b.boat) return;
  }

  if (b.dropping) {
    b.vel.y -= 38 * (gravityNow() / GRAVITY) * dt;
    b.vel.y = Math.max(b.vel.y, -58);
    b.pos.y += b.vel.y * dt;
    const g = groundHeightAt(b.pos.x, b.pos.z, b.pos.y, Math.max(STEP_UP, -b.vel.y * dt + 0.05));
    // a bot that comes down over deep water floats instead of sinking
    if (waterDepthAt(b.pos.x, b.pos.z) > 1.2 && b.pos.y <= WATER_Y - 0.4) {
      b.pos.y = WATER_Y - 0.35;
      b.vel.y = 0;
      b.dropping = false;
      b.goal = chooseBotGoal(b);
      b.goalTime = state.time + 9;
      if (b.infArriving) {
        b.infArriving = false;
        infiniteArrivalFX(b.pos, { scale: 1 });
      }
    } else if (b.pos.y <= g) {
      b.pos.y = g;
      b.vel.y = 0;
      b.dropping = false;
      b.goal = chooseBotGoal(b);
      b.goalTime = state.time + 9;
      // an arriving Infinite: the gold column and ring land with the body
      if (b.infArriving) {
        b.infArriving = false;
        infiniteArrivalFX(b.pos, { scale: 1 });
      }
    }
    b.rig.group.position.copy(b.pos);
    return;
  }

  b.think -= dt;
  if (b.think <= 0) {
    b.think = 0.34 - state.botTier * 0.14 + Math.random() * 0.22;
    if (b.mate) {
      mateDecision(b);
    } else {
      b.target = acquireTarget(b);
    }
    if (!b.goal || state.time > b.goalTime) {
      if (!b.mate) {
        b.goal = chooseBotGoal(b);
        b.goalTime = state.time + 9;
      }
    }
    const tgt = b.target && b.target.alive ? b.target : null;
    // Re-range: on a think tick, if the live target's distance suits the other
    // gun better, swap to it — but never mid-combo (that swap already handled
    // in botFire), and respect the raise cooldown so it is a real decision.
    if (tgt && (b.loadout || []).length > 1 && state.time >= (b.swapCd || 0) &&
        state.time >= (b.swapUntil || 0) && state.time >= (b.comboUntil || 0)) {
      const dist = b.pos.distanceTo(tgt.pos);
      const want = botBestSlot(b, dist);
      if (want >= 0 && want !== (b.activeSlot || 0)) botSwapTo(b, want, false);
    } else if (!tgt && (b.loadout || []).length > 1 && (b.activeSlot || 0) !== 0 &&
               state.time >= (b.swapCd || 0)) {
      botSwapTo(b, 0, false);   // out of contact: the primary comes back out
    }
    if (tgt && (b.pocketCd || 0) <= 0 && b.pos.distanceTo(tgt.pos) < 14) {
      const pt = b.pocketType || 'shock';
      if (pt === 'shock') {
        if (b.hp + b.shield < 45 && Math.random() < 0.35) botPocketEscape(b, tgt);
        else if (Math.random() < 0.09) botPocketThrow(b, tgt);
      } else if (b.hp + b.shield < 70 && Math.random() < 0.12) {
        spawnPocketEffect(pt, b.pos.clone());
        b.pocketCd = POCKETS[pt].cd;
      }
    }
  }
  b.pocketCd = Math.max(0, (b.pocketCd || 0) - dt);

  const target = b.target && b.target.alive ? b.target : null;
  let moveX = 0, moveZ = 0, speed = 5.6;

  if (target) {
    const dx = target.pos.x - b.pos.x, dz = target.pos.z - b.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    b.yaw = Math.atan2(dx, dz);
    b.attackerPos = target.pos.clone();

    // Strafe in place — the baseline weave, shared by every role that is not
    // repositioning this frame.
    const weave = (sp) => {
      b.strafeT -= dt;
      if (b.strafeT <= 0) { b.strafeT = 0.9 + Math.random() * 1.8; b.strafe = Math.random() < 0.5 ? 1 : -1; }
      moveX = (-dz / d) * b.strafe;
      moveZ = (dx / d) * b.strafe;
      speed = sp;
    };
    // Off-bearings a bot runs to when it gives ground or works an angle. It
    // keeps the storm's safe side when the fight is near the edge.
    const retreat = (sp, side) => {
      const nx = dx / d, nz = dz / d;
      moveX = -nx * 0.82 + (-nz) * 0.57 * side;
      moveZ = -nz * 0.82 + nx * 0.57 * side;
      speed = sp;
    };
    const hurt = b.hp + b.shield + (b.overshield || 0);

    if (b.hench) {
      /* A henchman holds its town: leashed to its post, and when hit it backs to
         the cover behind its own building; otherwise it closes and weaves. */
      const hx = b.home ? b.home.x - b.pos.x : 0, hz = b.home ? b.home.z - b.pos.z : 0;
      const hd = Math.hypot(hx, hz);
      if (hd > 38) {
        moveX = hx / hd; moveZ = hz / hd; speed = 6.4;
        b.yaw = Math.atan2(dx, dz);
      } else if (b.coverPos && state.time < (b.coverUntil || 0)) {
        const cdx = b.coverPos.x - b.pos.x, cdz = b.coverPos.z - b.pos.z;
        const cd = Math.hypot(cdx, cdz);
        if (cd > 1.6) { moveX = cdx / cd; moveZ = cdz / cd; speed = 6.2; }
        else speed = 0;
        b.yaw = Math.atan2(dx, dz);
      } else if (d > 28) { moveX = dx / d; moveZ = dz / d; speed = 6.0; }
      else if (d < 8) { moveX = -dx / d; moveZ = -dz / d; speed = 4.6; }
      else weave(4.2);

    } else if (!roleBehaves(b)) {
      // the day-one behaviour: mates, bosses and the labs keep it
      if (d > 30) { moveX = dx / d; moveZ = dz / d; speed = 6.6; }
      else if (d < 9) { moveX = -dx / d; moveZ = -dz / d; speed = 4.6; }
      else weave(4.4);

    } else if (b.role === 'rusher') {
      /* Closes and stays closed. No back-off band at all: the whole threat is
         the pump in your face. Only breaks off when nearly dead. */
      if (hurt < 22) retreat(6.8, b.flankSign);
      else if (d > 9) { moveX = dx / d; moveZ = dz / d; speed = 7.4; }
      else weave(4.0);

    } else if (b.role === 'sniper') {
      /* Wants the horizon. Too close, or freshly shot, and it breaks off to a
         new vantage before it will fire again. */
      const pushed = d < 26 || state.time - (b.lastHit || -99) < 1.6;
      if (pushed) {
        if (state.time > (b.repositionAt || 0)) {
          b.repositionAt = state.time + 4;
          b.goal = chooseBotGoal(b);
          b.goalTime = state.time + 5;
          b.flankSign = -b.flankSign;
        }
        retreat(7.2, b.flankSign);
      } else if (d < 40) { moveX = -dx / d; moveZ = -dz / d; speed = 5.2; }
      else if (d > 78) { moveX = dx / d; moveZ = dz / d; speed = 5.6; }
      else { speed = 0; }   // set: holds the angle and shoots

    } else if (b.role === 'builder') {
      /* Turtles. Throws a wall toward the threat the moment it is pressed and
         holds behind it, peeking to fire; it never chases. */
      const recentHit = state.time - (b.lastHit || -99) < 2.2;
      if (recentHit && state.time - (b.builtAt || -99) > 6 && !mod('nobuild')) {
        buildBox(b, target.pos);
        b.builtAt = state.time;
      }
      if (d > 42) { /* out of its band: holds the ground rather than push */ speed = 0; }
      else if (d < 10) { moveX = -dx / d; moveZ = -dz / d; speed = 3.6; }
      else weave(recentHit ? 1.6 : 3.4);

    } else if (b.role === 'flanker') {
      /* Does not trade down the middle. Commits to a wide arc off the target
         bearing, then fires as it comes around the side. */
      if (state.time > (b.repositionAt || 0)) {
        b.repositionAt = state.time + 2.6;
        b.flankSign = Math.random() < 0.5 ? 1 : -1;
      }
      if (d > 46) { moveX = dx / d; moveZ = dz / d; speed = 6.8; }
      else if (d < 8) { moveX = -dx / d; moveZ = -dz / d; speed = 5.2; }
      else {
        // arc in: mostly sideways, a little forward, so it gains the angle
        const nx = dx / d, nz = dz / d;
        moveX = (-nz) * b.flankSign + nx * 0.35;
        moveZ = nx * b.flankSign + nz * 0.35;
        speed = 6.6;
      }

    } else {
      /* Scout / opportunist: the baseline weave, but with a nerve that breaks.
         Below its morale it disengages, relocates, then comes back on a new
         bearing instead of dying where it stands. */
      if (state.time < (b.disengageUntil || 0)) retreat(7.2, b.flankSign);
      else {
        if (hurt < 45 * b.morale + 20 && Math.random() < 0.05) {
          b.disengageUntil = state.time + 3.2;
          b.flankSign = -b.flankSign;
          b.goal = chooseBotGoal(b);
          b.goalTime = state.time + 6;
        }
        if (d > 30) { moveX = dx / d; moveZ = dz / d; speed = 6.6; }
        else if (d < 9) { moveX = -dx / d; moveZ = -dz / d; speed = 4.6; }
        else weave(4.6);
      }
    }
    botFire(b, target);
  } else if (b.goal) {
    const dx = b.goal.x - b.pos.x, dz = b.goal.z - b.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > 3) {
      moveX = dx / d; moveZ = dz / d;
      speed = 6.4;
      b.yaw = Math.atan2(dx, dz);
      if (d < 10) {
        for (let ci = 0; ci < chests.length; ci++) {
          const c = chests[ci];
          if (c.opened) continue;
          if (Math.hypot(c.x - b.pos.x, c.z - b.pos.z) > 3.2) continue;
          c.opened = true;
          c.lid.rotation.x = -1.1;
          c.glow.material.opacity = 0.12;
          c.beam.material.opacity = 0.03;
          if (Math.random() < 0.65) b.shield = Math.min(100, b.shield + 50);
          if (b.weapon.rarity < R_ASCENDANT) {
            if (WEAPONS[b.weapon.type].fnWeapon && typeof makeFnWeapon === 'function') {
              // a Fortnite gun steps one rung up its own ladder, never past
              // Legendary (61-fortnite.js)
              const cur = b.weapon.rarity;
              const nxt = typeof fnNextRung === 'function' ? fnNextRung(b.weapon.type, cur) : cur;
              if (nxt > cur && nxt <= R_LEGENDARY) {
                b.weapon = makeFnWeapon(b.weapon.type, nxt);
                b.mag = b.weapon.mag;
                setRigWeapon(b.rig, b.weapon.type);
              }
            } else {
              b.weapon = makeWeapon(b.weapon.type, Math.min(R_LEGENDARY, b.weapon.rarity + 1));
              b.mag = WEAPONS[b.weapon.type].mag;
              setRigWeapon(b.rig, b.weapon.type);
            }
          }
        }
      }
    } else {
      if (!b.mate) {
        b.goal = chooseBotGoal(b);
        b.goalTime = state.time + 8;
      }
    }
  }

  const sd = Math.hypot(b.pos.x - storm.center.x, b.pos.z - storm.center.z);
  if (sd > storm.radius - 6 && storm.dps > 0) {
    const ang = Math.atan2(storm.center.z - b.pos.z, storm.center.x - b.pos.x);
    moveX = Math.cos(ang); moveZ = Math.sin(ang);
    speed = 8.4;
    b.goal = new THREE.Vector3(storm.center.x, b.pos.y, storm.center.z);
    b.goalTime = state.time + 3;
  }

  if (b.frozenUntil > state.time) speed *= 0.45;

  if (moveX || moveZ) {
    const sx = b.pos.x, sz = b.pos.z;

    // obstacle avoidance: if the way ahead is blocked, slide along it
    if (b.avoidT > 0) {
      b.avoidT -= dt;
      const pxv = -moveZ * b.avoidDir, pzv = moveX * b.avoidDir;
      moveX = pxv * 0.95 + moveX * 0.25;
      moveZ = pzv * 0.95 + moveZ * 0.25;
      const ml = Math.hypot(moveX, moveZ) || 1;
      moveX /= ml;
      moveZ /= ml;
    }

    const sp = speed * (anomalyUnstoppable() ? 1.25 : 1);
    // a boss holds its own ground: it will not walk out into the sea
    if (b.boss && terrainHeight(b.pos.x + moveX * sp * dt, b.pos.z + moveZ * sp * dt) < -0.4 &&
        terrainHeight(b.pos.x, b.pos.z) > -0.4) {
      moveX = 0;
      moveZ = 0;
    }
    b.pos.x += moveX * sp * dt;
    b.pos.z += moveZ * sp * dt;
    resolveCollisions(b.pos, b.pos.y, b.boss ? 0.62 : 0.45, b.boss ? 2.5 : 1.7);
    b.moveT += dt;

    const moved = Math.hypot(b.pos.x - sx, b.pos.z - sz);
    if (moved < speed * dt * 0.35) b.stuckT += dt;
    else b.stuckT = Math.max(0, b.stuckT - dt * 2.5);

    if (b.stuckT > 0.3 && b.avoidT <= 0) {
      const pxv = -moveZ, pzv = moveX;
      const leftFree = sideClear(b.pos.x + pxv * 2.6, b.pos.z + pzv * 2.6, b.pos.y);
      const rightFree = sideClear(b.pos.x - pxv * 2.6, b.pos.z - pzv * 2.6, b.pos.y);
      // keep the side we already committed to unless it is the blocked one
      if (leftFree && !rightFree) b.avoidDir = 1;
      else if (!leftFree && rightFree) b.avoidDir = -1;
      else if (!leftFree && !rightFree) b.avoidDir = -b.avoidDir;
      b.avoidT = 0.9 + Math.random() * 0.6;
      b.stuckT = 0;
    }
  } else {
    b.stuckT = Math.max(0, b.stuckT - dt * 2.5);
  }

  if (b.knock) {
    b.pos.x += b.knock.x * dt;
    b.pos.z += b.knock.z * dt;
    b.knock.multiplyScalar(Math.exp(-2.2 * dt));
    resolveCollisions(b.pos, b.pos.y, b.boss ? 0.62 : 0.45, b.boss ? 2.5 : 1.7);
    if (b.knock.lengthSq() < 1.5) b.knock = null;
  }
  b.pos.y = groundHeightAt(b.pos.x, b.pos.z, b.pos.y);
  if (waterDepthAt(b.pos.x, b.pos.z) > 1.15 && b.pos.y < WATER_Y - 0.35) b.pos.y = WATER_Y - 0.35;

  const r = Math.hypot(b.pos.x, b.pos.z);
  if (r > 320) { b.pos.x *= 320 / r; b.pos.z *= 320 / r; }

  b.rig.group.position.copy(b.pos);
  if (b.hop > 0) {
    b.hop = Math.max(0, b.hop - dt * 6);
    b.rig.group.position.y = b.pos.y + b.hop;
  }
  const staggerAmnt = Math.max(0, (b.flinchUntil || 0) - state.time) * 2.5;
  b.rig.group.rotation.y = b.yaw + (b.flinchYaw || 0) * staggerAmnt;
  b.rig.group.rotation.x = staggerAmnt > 0.5 ? (1.15 * (staggerAmnt || 0.5)) : 0;
  b.rig.group.rotation.z = staggerAmnt > 0 ? Math.sin(state.time * 31) * 0.14 * staggerAmnt : 0;
  // a rig that is culled by distance is not animated either: its limbs are
  // twenty-odd transforms nobody is looking at
  if (b.rig.group.visible) animateRig(b.rig, (moveX || moveZ) ? speed : 0, state.time + b.moveT * 0.6);
}

/* Downed bots crawl toward the nearest living team mate. */
function updateBotCrawl(b, dt) {
  let tx = 0, tz = 0, has = false;
  for (let i = 0; i < bots.length; i++) {
    const o = bots[i];
    if (o === b || !o.alive || o.knocked || o.out || o.dropping) continue;
    if (state.teamMode && o.team !== b.team) continue;
    tx = o.pos.x; tz = o.pos.z; has = true; break;
  }
  if (!has && player.alive && !player.knocked && !player.out &&
      (!state.teamMode || player.team === b.team)) {
    tx = player.pos.x; tz = player.pos.z; has = true;
  }
  let moveX = 0, moveZ = 0;
  if (has) {
    const dx = tx - b.pos.x, dz = tz - b.pos.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d > 2.2) { moveX = dx / d; moveZ = dz / d; }
    b.yaw = Math.atan2(dx, dz);
  }
  b.pos.x += moveX * 1.5 * dt;
  b.pos.z += moveZ * 1.5 * dt;
  resolveCollisions(b.pos, b.pos.y, 0.45, 1.7);
  b.pos.y = groundHeightAt(b.pos.x, b.pos.z, b.pos.y);
  if (waterDepthAt(b.pos.x, b.pos.z) > 1.15 && b.pos.y < WATER_Y - 0.35) b.pos.y = WATER_Y - 0.35;
  if (b.rig) {
    b.rig.group.position.copy(b.pos);
    b.rig.group.rotation.y = b.yaw;
    b.rig.group.rotation.x = 1.25;
  }
}

/* The duos bot partner: fight back when attacked, then revive, reboot, regroup. */
function mateDecision(b) {
  b.reviving = false;

  // lock in: someone is shooting at us (or is right on top of us)
  const threat = acquireTarget(b);
  const engaged = threat && (state.time - (b.lastHit || -99) < 2.5 || b.pos.distanceTo(threat.pos) < 14);
  if (engaged) {
    b.target = threat;
    return;
  }

  if (player.alive && player.knocked) {
    b.reviving = true;
    b.target = null;
    b.goal = new THREE.Vector3(player.pos.x, player.pos.y, player.pos.z);
    b.goalTime = state.time + 1.0;
    return;
  }
  if (!player.alive && player.out && rebootVans.length) {
    const van = nearestVan(b.pos, 500);
    if (van) {
      b.target = null;
      b.goal = new THREE.Vector3(van.x, van.y, van.z);
      b.goalTime = state.time + 3;
      return;
    }
  }
  const t = acquireTarget(b);
  b.target = t;
  if (!t) {
    const ang = player.yaw;
    b.goal = new THREE.Vector3(
      player.pos.x - Math.sin(ang) * 5,
      player.pos.y,
      player.pos.z - Math.cos(ang) * 5
    );
    b.goalTime = state.time + 1.2;
  }
}

