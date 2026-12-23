/* =========================================================================
   FORTNITE — Fortnite's own loot pool, on the Mini BR island
   This is a separate game inside the shell, not a mode of the chapter's BR: its
   own rarities, its own guns with their own numbers, its own consumables, and
   none of the app's systems (no Cinder set, no medallions, no gulag, no Run, no
   caldera features).

   THE NUMBERS ARE FORTNITE'S, PER RARITY. Every entry carries the weapon page's
   ALL RARITIES table as it stands: damage, headshot damage, fire rate, magazine,
   reload, structure damage. Nothing is scaled by a rarity factor here — the
   engine's own RARITY multiplier is divided back out in `fnStats`, so what a gun
   fires with is the page's number at the rarity it was found at, and nothing
   else. The sources are in /scratchpad/Fortnite loot pool stats.md: fortnite.gg,
   Battle Royale, v44.10, Dec 2026.

   RARITIES: Fortnite's ladder is Common, Uncommon, Rare, Epic, Legendary,
   Infinite. The engine's RARITY table already names index 0–4 the same way and
   index 8 "Infinite", so a Fortnite gun is built on those indices and its stats
   come from the table, never from RARITY[x].mult.
   ========================================================================= */

/* The six rungs, in the engine's own index order. */
const FN_RARITIES = [0, 1, 2, 3, 4, 8];

function fnRarityIndex(i) {
  return FN_RARITIES[clamp(i | 0, 0, FN_RARITIES.length - 1)];
}

/* ---- THE GUNS ----
   Each gun: its category, its ammo class, its scope, and `t`, the table of
   rarities it exists in. A row is
     [dmg, hsDmg, ratePerSecond, mag, reload, structDmg]
   exactly as the weapon page prints it. `pellets` splits a shotgun's per-shot
   damage across its buck so the engine's cone still works: the per-shot total
   and the DPS are the page's either way.
   Anything not stated in a row (a magazine that never changes, a rate that never
   changes) is written once on the gun and used for every rarity. */
const FN_WEAPONS = {
  /* ---- Assault rifles ---- */
  fn_crownholder: {
    name: 'Crown Holder AR', ammo: 'medium', auto: true, sfx: 'ar',
    scoped: true, scope: 'marksman', zoom: '2X', scopedFov: 42,
    spread: 0.026, ads: 0.0002, range: 300,
    t: {
      0: [32, 56, 4.0, 27, 2.53, 22],
      1: [33, 57.8, 4.0, 27, 2.42, 23],
      2: [35, 61.3, 4.0, 27, 2.30, 24],
      3: [37, 64.8, 4.0, 27, 2.19, 25],
      4: [39, 68.3, 4.0, 27, 2.07, 26],
      8: [44, 81.4, 4.4, 27, 2.55, 28],
    },
  },
  fn_shieldbreaker: {
    name: 'Shield Breaker AR', ammo: 'medium', auto: true, sfx: 'ar',
    shieldBonus: 1.5, spread: 0.030, ads: 0.012, range: 240,
    t: {
      0: [12, 18, 12.25, 33, 3.41, 10],
      1: [13, 19.5, 12.25, 33, 3.26, 11],
      2: [13, 19.5, 12.25, 33, 3.10, 12],
      3: [14, 21, 12.25, 33, 2.95, 13],
      4: [15, 22.5, 12.25, 33, 2.79, 13],
      8: [15, 22.5, 12.0, 30, 2.64, 14],
    },
  },
  fn_striker: {
    name: 'Striker AR', ammo: 'medium', auto: true, sfx: 'ar',
    spread: 0.028, ads: 0.012, range: 245,
    t: {
      0: [19, 28.5, 7.9, 25, 3.19, 17],
      1: [20, 30, 7.9, 25, 3.05, 18],
      2: [21, 31.5, 7.9, 25, 2.90, 19],
      3: [22, 33, 7.9, 25, 2.76, 20],
      4: [23, 34.5, 7.9, 25, 2.61, 21],
      8: [25, 37.5, 7.9, 40, 2.47, 23],
    },
  },

  /* ---- Shotguns ---- */
  /* The Knock Tally: fully automatic, and every pellet lands for twice the
     page's buck. Every elimination the gun takes goes on its tally: two more
     shells in the magazine, with no cap — and a Run that carries the gun on
     into the next match carries the tally with it. */
  fn_knocktally: {
    name: 'Knock Tally Shotgun', ammo: 'shells', auto: true, sfx: 'shotgun',
    pellets: 10, spread: 0.040, ads: 0.030, range: 70, knockTally: true, dmgMul: 2,
    t: {
      0: [28.8, 43.2, 6.0, 12, 2.86, 20.7],
      1: [29.7, 44.6, 6.0, 12, 2.73, 21.6],
      2: [31.5, 47.3, 6.0, 12, 2.60, 22.5],
      3: [34.2, 51.3, 6.0, 12, 2.39, 23.4],
      4: [36.0, 54.0, 6.0, 12, 2.21, 25.2],
      8: [37.8, 56.7, 6.0, 12, 2.08, 26.1],
    },
  },
  fn_shatterpoint: {
    name: 'Shatterpoint Shotgun', ammo: 'shells', auto: false, sfx: 'shotgun',
    spread: 0.018, ads: 0.008, range: 190, slug: true,
    t: {
      0: [79, 126.4, 0.96, 5, 4.84, 59],
      1: [84, 134.4, 0.96, 5, 4.62, 62],
      2: [88, 140.8, 0.96, 5, 4.40, 65],
      3: [92, 147.2, 0.96, 5, 4.18, 68],
      4: [97, 155.2, 0.96, 5, 3.96, 72],
      8: [80, 140, 0.80, 3, 4.89, 0],
    },
  },
  fn_thunder: {
    name: 'Thunder Shotgun', ammo: 'shells', auto: false, sfx: 'doublebarrel',
    pellets: 10, twoRounds: true, spread: 0.052, ads: 0.038, range: 62,
    t: {
      0: [89.1, 160, 0.76, 8, 6.83, 47.3],
      1: [94.6, 165, 0.76, 8, 6.47, 50.6],
      2: [101.2, 170, 0.76, 8, 6.10, 52.8],
      3: [107.8, 175, 0.76, 8, 5.73, 55.0],
      4: [113.3, 180, 0.76, 8, 5.37, 58.3],
      8: [116.6, 190, 0.76, 8, 5.19, 60.5],
    },
  },

  /* ---- SMGs ---- */
  fn_stampede: {
    name: 'Stampede SMG', ammo: 'light', auto: true, sfx: 'smg',
    sprintFire: true, spread: 0.046, ads: 0.024, range: 130,
    t: {
      0: [13, 21.5, 14, 40, 1.49, 11],
      1: [13, 21.5, 14, 40, 1.42, 11],
      2: [14, 23.1, 14, 40, 1.35, 12],
      3: [15, 24.8, 14, 40, 1.28, 13],
      4: [15, 24.8, 14, 40, 1.22, 13],
      8: [15, 24.8, 14, 40, 1.22, 13],
    },
  },
  fn_hailstorm: {
    name: 'Hailstorm', ammo: 'light', auto: true, sfx: 'smg',
    slowOnHit: 0.5, spread: 0.036, ads: 0.018, range: 165, bulletSpeed: 190,
    t: {
      0: [16, 24, 11.5, 40, 2.75, 18],
      1: [17, 25.5, 11.5, 40, 2.63, 19],
      2: [18, 27, 11.5, 40, 2.50, 20],
      3: [19, 28.5, 11.5, 40, 2.38, 21],
      4: [20, 30, 11.5, 40, 2.25, 22],
      8: [21, 31.5, 11.5, 40, 2.13, 23],
    },
  },
  fn_veiled: {
    name: 'Veiled Precision SMG', ammo: 'light', auto: true, sfx: 'smg',
    scoped: true, scope: 'reddot', zoom: '2X', scopedFov: 40, suppressed: true,
    spread: 0.020, ads: 0.006, range: 170,
    t: {
      0: [14, 23.1, 10.4, 28, 2.26, 13],
      1: [15, 24.8, 10.4, 28, 2.15, 13],
      2: [16, 26.4, 10.4, 28, 2.05, 14],
      3: [17, 28.1, 10.4, 28, 1.95, 15],
      4: [18, 29.7, 10.4, 28, 1.85, 15],
      8: [18, 29.7, 10.4, 28, 1.85, 15],
    },
  },

  /* ---- Pistols ---- */
  fn_lastgasp: {
    name: 'Last Gasp Pistol', ammo: 'medium', auto: false, sfx: 'pistol',
    lastRoundBonus: 2.2, spread: 0.014, ads: 0.005, range: 200,
    t: {
      0: [48, 88.8, 2.25, 5, 2.42, 40],
      1: [50, 92.5, 2.25, 5, 2.31, 42],
      2: [53, 98.1, 2.25, 5, 2.20, 44],
      3: [56, 103.6, 2.25, 5, 2.09, 46],
      4: [58, 107.3, 2.25, 5, 1.98, 48],
      8: [65, 113.8, 2.25, 5, 1.87, 69],
    },
  },
  fn_lancehead: {
    name: 'Lancehead Pistol', ammo: 'light', auto: false, sfx: 'pistol',
    spread: 0.013, ads: 0.005, range: 185,
    t: {
      0: [17, 25.5, 7.7, 21, 2.97, 14],
      1: [18, 27, 7.7, 21, 2.84, 14],
      2: [19, 28.5, 7.7, 21, 2.70, 15],
      3: [20, 30, 7.7, 21, 2.57, 16],
      4: [21, 31.5, 7.7, 21, 2.43, 17],
      8: [42, 63, 3.9, 12, 2.30, 280],
    },
  },

  /* ---- Marksman ---- */
  fn_wallwarden: {
    name: 'Wall Warden DMR', ammo: 'medium', auto: false, sfx: 'sniper',
    scoped: true, scope: 'marksman', zoom: '4X', scopedFov: 30, thermal: true,
    spread: 0.020, ads: 0.0002, range: 380, bulletSpeed: 520,
    t: {
      // no Common row: the DMR starts at Uncommon
      1: [52, 96.2, 2.0, 10, 3.26, 43],
      2: [55, 101.8, 2.0, 10, 3.10, 45],
      3: [58, 107.3, 2.0, 10, 2.95, 47],
      4: [61, 112.9, 2.0, 10, 2.79, 50],
      8: [64, 118.4, 1.8, 10, 2.64, 115],
    },
  },

  /* ---- Melee ---- */
  fn_treelights: {
    name: 'Chomping Treelights', ammo: 'light', auto: false, sfx: 'throw',
    melee: true, range: 4.6, spread: 0, ads: 0, t: { 3: [70, 70, 1.6, 0, 0, 0] },
  },
  fn_stormbreaker: {
    name: 'Stormbreaker', ammo: 'light', auto: false, sfx: 'throw',
    melee: true, range: 4.2, spread: 0, ads: 0, t: {
      1: [50, 50, 1.5, 0, 0, 0],
      2: [50, 50, 1.5, 0, 0, 0],
      4: [50, 50, 1.5, 0, 0, 0],
    },
  },
  fn_mjolnir: {
    name: 'Mjolnir', ammo: 'light', auto: false, sfx: 'throw',
    melee: true, range: 4.2, spread: 0, ads: 0, t: { 8: [80, 80, 1.4, 0, 0, 0] },
  },
};

/* The engine's weapon table is where every system looks a gun up, so the
   Fortnite guns are registered there with their Common row as the base — but
   `fnStats` is what `gunStats` returns, so what a gun actually fires is the row
   for the rarity it was found at. */
Object.assign(WEAPONS, {
  fn_crownholder: { name: 'Crown Holder AR', ammo: 'medium', dmg: 32, rpm: 240, mag: 27, reload: 2.53, spread: 0.026, ads: 0.0002, pellets: 1, hs: 1.75, range: 300, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 42, scope: 'marksman', fnWeapon: true },
  fn_shieldbreaker: { name: 'Shield Breaker AR', ammo: 'medium', dmg: 12, rpm: 735, mag: 33, reload: 3.41, spread: 0.030, ads: 0.012, pellets: 1, hs: 1.5, range: 240, auto: true, sfx: 'ar', fnWeapon: true },
  fn_striker: { name: 'Striker AR', ammo: 'medium', dmg: 19, rpm: 474, mag: 25, reload: 3.19, spread: 0.028, ads: 0.012, pellets: 1, hs: 1.5, range: 245, auto: true, sfx: 'ar', fnWeapon: true },
  fn_knocktally: { name: 'Knock Tally Shotgun', ammo: 'shells', dmg: 5.76, rpm: 360, mag: 12, reload: 2.86, spread: 0.040, ads: 0.030, pellets: 10, hs: 1.5, range: 70, auto: true, sfx: 'shotgun', fnWeapon: true },
  fn_shatterpoint: { name: 'Shatterpoint Shotgun', ammo: 'shells', dmg: 79, rpm: 57.6, mag: 5, reload: 4.84, spread: 0.018, ads: 0.008, pellets: 1, hs: 1.6, range: 190, auto: false, sfx: 'shotgun', bulletSpeed: 260, fnWeapon: true },
  fn_thunder: { name: 'Thunder Shotgun', ammo: 'shells', dmg: 8.91, rpm: 45.6, mag: 8, reload: 6.83, spread: 0.052, ads: 0.038, pellets: 10, hs: 1.8, range: 62, auto: false, sfx: 'doublebarrel', fnWeapon: true },
  fn_stampede: { name: 'Stampede SMG', ammo: 'light', dmg: 13, rpm: 840, mag: 40, reload: 1.49, spread: 0.046, ads: 0.024, pellets: 1, hs: 1.65, range: 130, auto: true, sfx: 'smg', fnWeapon: true },
  fn_hailstorm: { name: 'Hailstorm', ammo: 'light', dmg: 16, rpm: 690, mag: 40, reload: 2.75, spread: 0.036, ads: 0.018, pellets: 1, hs: 1.5, range: 165, auto: true, sfx: 'smg', bulletSpeed: 190, fnWeapon: true },
  fn_veiled: { name: 'Veiled Precision SMG', ammo: 'light', dmg: 14, rpm: 624, mag: 28, reload: 2.26, spread: 0.020, ads: 0.006, pellets: 1, hs: 1.65, range: 170, auto: true, sfx: 'smg', scoped: true, zoom: '2X', scopedFov: 40, scope: 'reddot', fnWeapon: true },
  fn_lastgasp: { name: 'Last Gasp Pistol', ammo: 'medium', dmg: 48, rpm: 135, mag: 5, reload: 2.42, spread: 0.014, ads: 0.005, pellets: 1, hs: 1.85, range: 200, auto: false, sfx: 'pistol', fnWeapon: true },
  fn_lancehead: { name: 'Lancehead Pistol', ammo: 'light', dmg: 17, rpm: 462, mag: 21, reload: 2.97, spread: 0.013, ads: 0.005, pellets: 1, hs: 1.5, range: 185, auto: false, sfx: 'pistol', fnWeapon: true },
  fn_wallwarden: { name: 'Wall Warden DMR', ammo: 'medium', dmg: 52, rpm: 120, mag: 10, reload: 3.26, spread: 0.020, ads: 0.0002, pellets: 1, hs: 1.85, range: 380, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', bulletSpeed: 520, fnWeapon: true },
  fn_treelights: { name: 'Chomping Treelights', ammo: 'light', dmg: 70, rpm: 96, mag: 0, reload: 0, spread: 0, ads: 0, pellets: 1, hs: 1, range: 4.6, auto: false, sfx: 'throw', melee: true, noMods: true, fnWeapon: true },
  fn_stormbreaker: { name: 'Stormbreaker', ammo: 'light', dmg: 50, rpm: 90, mag: 0, reload: 0, spread: 0, ads: 0, pellets: 1, hs: 1, range: 4.2, auto: false, sfx: 'throw', melee: true, noMods: true, fnWeapon: true },
  fn_mjolnir: { name: 'Mjolnir', ammo: 'light', dmg: 80, rpm: 84, mag: 0, reload: 0, spread: 0, ads: 0, pellets: 1, hs: 1, range: 4.2, auto: false, sfx: 'throw', melee: true, noMods: true, fnWeapon: true },
});
/* FORTNITE's guns wear their own art for the inventory too: the painter in
   10-items-rarity-weapons.js reads each gun just registered and draws it. */
for (const type in FN_WEAPONS) paintGunArt(type);

/* A Fortnite gun's body: each of them rides a gun model the game already
   builds, chosen by what it is. */
Object.assign(SPECIAL_BASE, {
  fn_crownholder: 'redeye',
  fn_shieldbreaker: 'ar',
  fn_striker: 'ar',
  fn_knocktally: 'shotgun',
  fn_shatterpoint: 'lever',
  fn_thunder: 'doublebarrel',
  fn_stampede: 'smg',
  fn_hailstorm: 'smg',
  fn_veiled: 'smg',
  fn_lastgasp: 'pistol',
  fn_lancehead: 'pistol',
  fn_wallwarden: 'hunting',
  fn_treelights: 'harpoon',
  fn_stormbreaker: 'harpoon',
  fn_mjolnir: 'harpoon',
});

/* ---- THE STAT ROW ----
   The row a gun fires with at the rarity it was found at: damage, headshot
   multiplier, rounds a minute, magazine, reload, structure damage. */
function fnRow(type, rarity) {
  const g = FN_WEAPONS[type];
  if (!g) return null;
  const r = fnRarityIndex(rarity);
  return g.t[r] || g.t[FnLowestRarity(g)] || null;
}

function FnLowestRarity(g) {
  const keys = Object.keys(g.t).map(Number).sort((a, b) => a - b);
  return keys.length ? keys[0] : 0;
}

/* The gun as it actually fires. This is what `gunStats` returns for a Fortnite
   weapon, so every path that reads a gun — damage, headshot, rate, magazine,
   reload, structure damage — reads the page's own numbers.
   Every damage path in the engine multiplies a gun's damage by
   RARITY[rarity].mult on the way out, so the page's number is divided by that
   multiplier here and the two cancel: what lands is the page's own figure at
   that rarity, never Common's times a factor. */
function fnStats(type, rarity) {
  const g = FN_WEAPONS[type];
  if (!g) return null;
  const r = fnRarityIndex(rarity);
  const row = fnRow(type, r);
  if (!row) return null;
  const pellets = g.pellets || 1;
  const perShot = row[0];
  const hsTotal = row[1];
  // the engine's own rarity factor, taken back out of the page's number
  const rm = (RARITY[r] && RARITY[r].mult) || 1;
  // the gun's own quirk on its buck: the Knock Tally's pellet lands for twice
  // the page's number
  const buck = g.dmgMul || 1;
  return {
    name: g.name,
    ammo: g.ammo,
    // damage per round: a shotgun's per-shot total split across its buck
    dmg: (perShot / pellets / rm) * buck,
    pellets,
    // the page's own rate, as rounds a minute
    rpm: row[2] * 60,
    mag: row[3],
    reload: row[4],
    // the headshot MULTIPLIER the page's HS damage implies at this rarity
    hs: perShot > 0 ? hsTotal / perShot : 1,
    range: g.range || 250,
    spread: g.spread === undefined ? 0.03 : g.spread,
    ads: g.ads === undefined ? 0.012 : g.ads,
    auto: !!g.auto,
    sfx: g.sfx || 'ar',
    scoped: !!g.scoped,
    scope: g.scope,
    zoom: g.zoom,
    scopedFov: g.scopedFov,
    bulletSpeed: g.bulletSpeed,
    melee: !!g.melee,
    // Fortnite's structure damage, carried for the pickaxe and the build maths
    structDmg: row[5],
    // the page's damage as it stands, for a reader that wants it raw
    pageDmg: perShot / pellets,
    rarityMult: rm,
    // the guns' own quirks
    shieldBonus: g.shieldBonus,
    sprintFire: g.sprintFire,
    slowOnHit: g.slowOnHit,
    slug: g.slug,
    twoRounds: g.twoRounds,
    knockTally: g.knockTally,
    lastRoundBonus: g.lastRoundBonus,
    suppressed: g.suppressed,
    thermal: g.thermal,
    fnWeapon: true,
  };
}

/* ---- THE KNOCK TALLY'S TALLY ----
   Every elimination the Knock Tally takes goes on its tally: two more shells in
   its magazine, with no cap. The tally rides the gun itself, so a Run that
   carries the gun on into the next match carries its tally with it, and a Run
   that ends takes the tally with it. */
const FN_TALLY_STEP = 2;         // shells the tally adds to the magazine a kill
function fnTallyBonus(it) { return FN_TALLY_STEP * Math.max(0, Math.floor(it.tally || 0)); }

/* One elimination with the gun in hand: the tally climbs one and the magazine
   it holds grows by the two shells it just earned. */
function fnTallyCredit(weaponType) {
  if (weaponType !== 'fn_knocktally') return false;
  const it = typeof currentItem === 'function' ? currentItem() : null;
  if (!it || it.kind !== 'weapon' || it.type !== 'fn_knocktally') return false;
  it.tally = Math.max(0, Math.floor(it.tally || 0)) + 1;
  it.mag = (it.mag || 0) + FN_TALLY_STEP;
  toast('KNOCK TALLY · ' + (it.mag || 0) + ' IN THE MAG · +' + FN_TALLY_STEP + ' A KILL', 'sub');
  if (typeof refreshHotbar === 'function') refreshHotbar();
  return true;
}

/* A FORTNITE kit for a Run carried in with no loadout on file: two of Fortnite's
   own guns off its chest bag, and its own heals in the other three slots. */
function fnRunKit() {
  const g1 = fnPickFromBag(FN_CHEST_BAG);
  const g2 = fnPickFromBag(FN_CHEST_BAG);
  return [
    makeFnWeapon(g1, 2), makeFnWeapon(g2, 1),
    makeHeal('fn_smallshield', 2), makeHeal('fn_shieldpotion', 1), makeHeal('fn_medkit', 1),
  ];
}

/* ---- THE BOTS' GUNS ----
   A FORTNITE bot carries only Fortnite's own guns: the same chest bag the
   world drops from, at Fortnite's own rungs, so every gun a bot holds is one
   the player can find — never a chapter gun, a mythic or an exotic. The melee
   hammers never go to a bot (a bot only knows how to shoot), so the bag is
   the guns alone. */
function fnBotPool() {
  return FN_CHEST_BAG.filter((e) => !WEAPONS[e[0]].melee).map((e) => e[0]);
}

/* The Fortnite guns of one role class — a rusher's shotguns, a sniper's long
   guns — read off the same gunRoleClass the chapter's pool is sorted by. */
function fnBotClassPool(cls) {
  return fnBotPool().filter((t) => typeof gunRoleClass === 'function' && gunRoleClass(t) === cls);
}

/* One bot gun of a class at the current tier. The special roll is a Legendary
   or an Infinite off the same class; the ordinary roll takes the chapter's
   rarity spread (Common to Legendary) straight onto Fortnite's rungs. Every
   draw comes from the roll given, so a party's two screens agree on it. */
function fnBotGunForClass(cls, tier, roll) {
  const r = roll || Math.random;
  const special = 0.04 + (tier || 0) * 0.16;
  if (r() < special) {
    const top = fnBotClassPool(cls);
    if (top.length) {
      const t = top[Math.floor(r() * top.length)];
      return makeFnWeapon(t, r() < 0.25 ? R_INFINITE : R_LEGENDARY);
    }
  }
  let pool = fnBotClassPool(cls);
  if (!pool.length) pool = fnBotPool();
  const t = pool[Math.floor(r() * pool.length)] || pool[0];
  return makeFnWeapon(t, rarityRoll(0.05 + (tier || 0) * 0.12));
}

/* The next rung up Fortnite's ladder that this gun is printed in: the rung
   above the one it holds, or the same one when it is already at its top. */
function fnNextRung(type, rarity) {
  const g = FN_WEAPONS[type];
  if (!g) return rarity;
  const r = fnRarityIndex(rarity);
  let best = null;
  for (const k in g.t) {
    const n = Number(k);
    if (n > r && (best === null || n < best)) best = n;
  }
  return best === null ? r : best;
}

/* The magazine a FORTNITE gun fills to at the rarity it holds: its own row's
   number, never the Common row's. Every other gun fills to its base row. */
function fnGunMag(it) {
  if (!it || !WEAPONS[it.type]) return 0;
  if (!WEAPONS[it.type].fnWeapon || typeof fnStats !== 'function') return WEAPONS[it.type].mag;
  const s = fnStats(it.type, it.rarity);
  return s && s.mag !== undefined ? s.mag : WEAPONS[it.type].mag;
}

/* Build one: the rarity must be a row the gun is printed in — a Wall Warden DMR
   cannot be Common, an Mjolnir is Infinite only. */
function makeFnWeapon(type, rarity) {
  const g = FN_WEAPONS[type];
  if (!g) return makeWeapon('fn_striker', 0);
  let r = fnRarityIndex(rarity);
  if (!g.t[r]) r = fnRarityIndex(FnLowestRarity(g));
  const row = g.t[r];
  return {
    kind: 'weapon', type, rarity: r, mag: row[3],
    name: RARITY[r].name + ' ' + g.name,
    fn: true,
  };
}

/* ---- THE POOL ----
   Only the guns Fortnite's Battle Royale loot pool carries. Spawn weights are
   the published chest and floor rates, kept relative: a gun with a 7.5% chest
   rate comes up about three times as often as one with 2.4%. */
const FN_CHEST_BAG = [
  // [type, chest rate]
  ['fn_crownholder', 9.2],
  ['fn_shieldbreaker', 7.1],
  ['fn_striker', 6.4],
  ['fn_knocktally', 7.5],
  ['fn_shatterpoint', 7.5],
  ['fn_thunder', 7.5],
  ['fn_stampede', 9.4],
  ['fn_hailstorm', 7.0],
  ['fn_veiled', 2.4],
  ['fn_lastgasp', 7.5],
  ['fn_lancehead', 5.6],
  ['fn_wallwarden', 2.8],
  // the melee guns are in Fortnite's pool too: the page's own chest rates
  ['fn_treelights', 2.8],
  ['fn_stormbreaker', 1.7],
];

const FN_FLOOR_BAG = [
  ['fn_crownholder', 5.7],
  ['fn_shieldbreaker', 1.0],
  ['fn_striker', 0.92],
  ['fn_knocktally', 1.2],
  ['fn_shatterpoint', 1.2],
  ['fn_thunder', 1.2],
  ['fn_stampede', 1.1],
  ['fn_hailstorm', 0.81],
  ['fn_veiled', 0.27],
  ['fn_lastgasp', 1.2],
  ['fn_lancehead', 0.93],
  ['fn_wallwarden', 0.41],
  ['fn_treelights', 0.14],
  ['fn_stormbreaker', 0.1],
  // Mjolnir is a map pickup and nothing else: never in a chest, and on the
  // floor it is a find of its own
  ['fn_mjolnir', 0.04],
];

function fnPickFromBag(bag) {
  let total = 0;
  for (let i = 0; i < bag.length; i++) total += bag[i][1];
  let r = Math.random() * total;
  for (let i = 0; i < bag.length; i++) {
    r -= bag[i][1];
    if (r <= 0) return bag[i][0];
  }
  return bag[bag.length - 1][0];
}

/* Fortnite's rarity spread for what the world drops: Common and Uncommon are
   the body of the floor, Legendary is a find and Infinite is almost never. */
function fnRarityRoll(good) {
  const r = Math.random() + (good || 0);
  if (r > 0.995) return 8;      // Infinite
  if (r > 0.965) return 4;      // Legendary
  if (r > 0.88) return 3;       // Epic
  if (r > 0.70) return 2;       // Rare
  if (r > 0.40) return 1;       // Uncommon
  return 0;                     // Common
}

/* A gun the map hands out: the bag decides which, the spread decides the rung,
   and a gun that has no such rung falls to the nearest one it does have. The
   World Level tilts the roll the way it does the chapter's (infiniteLootBonus),
   so a high-level invasion's chests lean up the ladder. */
function fnWeaponRoll(where) {
  const bag = where === 'chest' ? FN_CHEST_BAG : FN_FLOOR_BAG;
  const type = fnPickFromBag(bag);
  const g = FN_WEAPONS[type];
  let r = fnRarityRoll((where === 'chest' ? 0.12 : 0.04) +
    (typeof infiniteLootBonus === 'function' ? infiniteLootBonus() : 0));
  if (!g.t[r]) {
    // step down to the nearest rung this gun is printed in
    const want = r;
    let best = null, bd = 1e9;
    for (const k in g.t) {
      const d = Math.abs(Number(k) - want);
      if (d < bd) { bd = d; best = Number(k); }
    }
    r = best === null ? 0 : best;
  }
  return makeFnWeapon(type, r);
}

/* ---- CONSUMABLES ----
   Fortnite's own, with its own caps. Each maps onto the engine's heal pipeline
   through a `capHp`/`capShield` the use path reads. */
Object.assign(HEALS, {
  fn_bandage: { name: 'Bandage', icon: 'bandage', time: 3.5, hp: 15, capHp: 75, color: '#e8e0d0' },
  fn_smallshield: { name: 'Small Shield Potion', icon: 'minishield', time: 2.0, shield: 25, capShield: 50, color: '#7fd8ff' },
  fn_shieldpotion: { name: 'Shield Potion', icon: 'shield', time: 4.0, shield: 50, capShield: 100, overTime: true, color: '#3fa9f5' },
  fn_medkit: { name: 'Med Kit', icon: 'medkit', time: 10.0, hp: 100, capHp: 100, overTime: true, color: '#e8e0d0' },
  fn_slurp: { name: 'Slurp Juice', icon: 'chugjug', time: 2.0, hp: 25, shield: 25, overTime: true, color: '#b06bff' },
  fn_chugsplash: { name: 'Chug Splash', icon: 'chugjug', time: 0.6, hp: 20, shield: 20, color: '#7d5bff' },
  fn_flopper: { name: 'Flopper', icon: 'bandage', time: 1.0, hp: 40, capHp: 100, color: '#8fd3ff' },
  fn_slurpfish: { name: 'Slurpfish', icon: 'chugjug', time: 1.0, hp: 40, shield: 40, color: '#b06bff' },
  fn_shieldfish: { name: 'Shield Fish', icon: 'shield', time: 1.0, shield: 50, capShield: 100, color: '#3fa9f5' },
  fn_smallfry: { name: 'Small Fry', icon: 'bandage', time: 0.8, hp: 25, capHp: 100, color: '#8fd3ff' },
  fn_apple: { name: 'Apple', icon: 'bandage', time: 0.8, hp: 5, capHp: 100, color: '#d84a3a' },
  fn_goldapple: { name: 'Golden Apple', icon: 'chugjug', time: 1.2, hp: 100, capHp: 100, color: '#ffd451' },
  fn_pepper: { name: 'Pepper', icon: 'chugjug', time: 0.8, hp: 0, sprintBoost: 8, color: '#e8563a' },
});

/* Fortnite's utility, on the engine's item kinds. */
Object.assign(GRENADES, {
  fn_clinger: { name: 'Clinger', icon: 'frag', color: '#c8ff4a', radius: 3.2, force: 12, dmg: 100, sticks: true },
  fn_shockwave: { name: 'Shockwave Grenade', icon: 'shockwave', color: '#7fd6ff', radius: 12, force: 54, noFall: true },
  fn_crashpad: { name: 'Crash Pad Jr.', icon: 'impulse', color: '#5eead4', radius: 6, force: 62, selfOnly: true, noFall: true, placed: true },
  fn_blizzard: { name: 'Blizzard Grenade', icon: 'mist', color: '#cfefff', radius: 6, force: 0, steam: true },
  fn_shieldkeg: { name: 'Shield Keg', icon: 'shield', color: '#3fa9f5', radius: 0, force: 0, shieldKeg: true },
});

/* One floor item, Fortnite's way: a gun from its bag, a consumable, a
   throwable, ammo, or a little wood. */
function fnLootRoll(where) {
  const r = Math.random();
  if (r < 0.52) return fnWeaponRoll(where === 'chest' ? 'chest' : 'floor');
  if (r < 0.70) {
    // the consumables Fortnite's floor actually carries
    const h = pick(['fn_bandage', 'fn_smallshield', 'fn_shieldpotion', 'fn_medkit',
      'fn_slurp', 'fn_flopper', 'fn_shieldfish', 'fn_slurpfish']);
    return makeHeal(h, 1);
  }
  if (r < 0.78) return makeHeal(pick(['fn_apple', 'fn_smallfry', 'fn_pepper']), 1);
  if (r < 0.88) return makeGrenade(pick(['fn_shockwave', 'fn_crashpad', 'fn_clinger', 'fn_blizzard']), 1);
  if (r < 0.96) return makeAmmo(ammoTypeForPlayer(), randInt(24, 48));
  return makeWoodBundle(30);
}

/* Fortnite keeps materials on the body, not in gold: a bundle of wood is a
   floor item of its own. */
function makeWoodBundle(n) {
  return { kind: 'mat', mat: 'wood', amount: n || 30, name: 'Wood' };
}

/* A chest: a gun at the better rung, plus a consumable or a throwable. */
function fnChestRoll() {
  const items = [fnWeaponRoll('chest')];
  const r = Math.random();
  if (r < 0.55) items.push(makeHeal(pick(['fn_bandage', 'fn_smallshield', 'fn_shieldpotion', 'fn_medkit']), 1));
  else if (r < 0.8) items.push(makeGrenade(pick(['fn_shockwave', 'fn_crashpad', 'fn_clinger']), 1));
  else items.push(makeWoodBundle(50));
  return items;
}

/* ---- THE MATERIALS ----
   Fortnite builds in three, at three strengths: wood 150, brick 300, metal
   450 for a piece. */
const FN_MATS = [
  { id: 'wood', name: 'WOOD', hp: 150, color: 0xb98a53 },
  { id: 'brick', name: 'BRICK', hp: 300, color: 0x9a6b52 },
  { id: 'metal', name: 'METAL', hp: 450, color: 0x8f9aa8 },
];

function fnMatIndex(id) {
  for (let i = 0; i < FN_MATS.length; i++) if (FN_MATS[i].id === id) return i;
  return 0;
}

function fnMatForBuild() {
  return FN_MATS[fnMatIndex(player.buildMat || 'wood')] || FN_MATS[0];
}

/* What is in your hands for building: the selected material's own pile. */
function fnMatCount() {
  const m = player.buildMat || 'wood';
  return player[m] || 0;
}

function fnMatSpend(n) {
  const m = player.buildMat || 'wood';
  player[m] = Math.max(0, (player[m] || 0) - n);
}

function fnMatGive(id, n) {
  player[id] = Math.min(999, (player[id] || 0) + n);
}

/* The next material along: wood to brick to metal and round again. */
function fnCycleMat() {
  const i = (fnMatIndex(player.buildMat || 'wood') + 1) % FN_MATS.length;
  player.buildMat = FN_MATS[i].id;
  toast('BUILDING IN ' + FN_MATS[i].name, 'sub');
  refreshHotbar();
  sfx('switch');
}

/* ---- THE PICKAXE ----
   Every Fortnite player carries one: swing it at a tree for wood, a rock for
   brick, a car for metal. It is not a gun in the bag — it is what the hands do
   when nothing is held, and Q brings it back out. */
const FN_PICKAXE = {
  name: 'Pickaxe', ammo: 'light', dmg: 20, rpm: 110, mag: 0, reload: 0,
  spread: 0, ads: 0, pellets: 1, hs: 1, range: 3.4, auto: false, sfx: 'throw',
  melee: true, noMods: true, structDmg: 50,
};

/* A swing at whatever is in front of you: a fighter takes the damage, a tree,
   rock or car gives up materials. */
function fnPickaxeSwing() {
  if (!player.alive || player.knocked || player.dropping) return;
  if (state.time < (player.nextFire || 0)) return;
  player.nextFire = state.time + 60 / FN_PICKAXE.rpm;
  player.lastShotAt = state.time;
  player.bloom = 0;
  sfx('hit');
  camRig.recoil += 0.04;
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  const origin = new THREE.Vector3(player.pos.x, player.pos.y + 1.2, player.pos.z);
  // a body in the arc
  let hitAny = false;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.out || b.dropping) continue;
    if (state.teamMode && b.team === player.team) continue;
    const dx = b.pos.x - player.pos.x, dz = b.pos.z - player.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > FN_PICKAXE.range + 0.6) continue;
    const dot = (dx / (d || 1)) * fx + (dz / (d || 1)) * fz;
    if (dot < 0.35) continue;
    damageBot(b, FN_PICKAXE.dmg, 'You', false, b.pos.clone().setY(b.pos.y + 1.1));
    tracerFX(origin, b.pos.clone().setY(b.pos.y + 1.1), 0xdfe8f0);
    hitAny = true;
  }
  // a prop: the swing takes its hit points and pays in its own material. A
  // tree gives wood, a boulder brick, and a car the metal it is made of.
  const hit = hitTest(origin, new THREE.Vector3(fx, 0, fz), FN_PICKAXE.range, null, player.team);
  if (hit.kind === 'vehicle' && hit.vehicle) {
    fnMatGive('metal', FN_HARVEST_PER_SWING);
    damageVehicle(hit.vehicle, FN_PICKAXE.structDmg, 'You', hit.point);
    impactFX(hit.point);
    hitAny = true;
    toast('+' + FN_HARVEST_PER_SWING + ' METAL', 'sub');
  } else if (hit.kind === 'world' && hit.col) {
    const c = hit.col;
    const mat = c.kind === 'tree' ? 'wood' : (c.kind === 'rock' ? 'brick' : null);
    if (mat) {
      fnMatGive(mat, FN_HARVEST_PER_SWING);
      damageCollider(c, FN_PICKAXE.structDmg);
      impactFX(hit.point);
      hitAny = true;
      toast('+' + FN_HARVEST_PER_SWING + ' ' + String(mat).toUpperCase(), 'sub');
    }
  }
  if (hitAny) { hitmarker(false); shake(0.03); }
  refreshHotbar();
}
