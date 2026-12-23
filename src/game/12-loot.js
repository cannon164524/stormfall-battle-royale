/* =========================================================================
   LOOT
   ========================================================================= */
const loot = [];
const LOOT_LIFE = 60;      // seconds a floor item sits before it despawns
const LOOT_MAX = 150;      // hard cap so a long match can never pile up models

/* Real 3D models for floor loot instead of plain cubes. */
function buildLootModel(item) {
  const g = new THREE.Group();

  /* The page build draws every floor item as one plate in its own colour: a
     gun model is a dozen meshes, and a town square can hold a dozen guns laid
     out on the floor. The ring and the beam still carry the rarity colour. */
  if (PAGE_BUILD) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 0.4), mat(itemColorHex(item), true));
    g.add(plate);
    return g;
  }

  if (item.kind === 'weapon') {
    const built = buildWeaponModel(item.type);
    built.group.scale.setScalar(1.45);
    g.add(built.group);
  } else if (item.kind === 'grenade') {
    const built = buildWeaponModel('grenade');
    built.group.scale.setScalar(2.1);
    g.add(built.group);
  } else if (item.kind === 'grappler') {
    const built = buildWeaponModel('grappler');
    built.group.scale.setScalar(2.0);
    g.add(built.group);
  } else if (item.kind === 'boon') {
    const shell = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.32, 0.4), mat(itemColorHex(item), true));
    g.add(shell);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 8, 22), mat(0xeaf3ff, true));
    band.rotation.x = Math.PI / 2;
    band.position.y = 0.2;
    g.add(band);
  } else if (item.kind === 'sprite') {
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), mat(itemColorHex(item), true));
    g.add(orb);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.025, 6, 22), mat(0xeaf3ff, true));
    halo.rotation.x = Math.PI / 2;
    g.add(halo);
  } else if (item.kind === 'heal') {
    if (item.type === 'medkit') {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.34, 0.36), mat(0xd8dde4, true));
      g.add(body);
      const cv = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.05), mat(0xe8432f, true));
      cv.position.set(0, 0, 0.19);
      g.add(cv);
      const ch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, 0.05), mat(0xe8432f, true));
      ch.position.set(0, 0, 0.19);
      g.add(ch);
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.1), mat(0x9aa4b0, true));
      lid.position.set(0, 0.19, 0);
      g.add(lid);
    } else if (item.type === 'bandage') {
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 10), mat(0xe8dfc8, true));
      roll.rotation.z = Math.PI / 2;
      g.add(roll);
      const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.168, 0.08, 10), mat(0xb9ad90, true));
      stripe.rotation.z = Math.PI / 2;
      g.add(stripe);
    } else {
      const built = buildWeaponModel('heal');
      built.group.scale.setScalar(1.9);
      g.add(built.group);
    }
  } else if (item.kind === 'gold') {
    for (let i = 0; i < 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.13, 0.2), mat(0xffc844, true));
      bar.position.set((i - 1) * 0.05, i * 0.13, 0);
      bar.rotation.y = i * 0.22;
      g.add(bar);
    }
    const shine = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.02, 0.26),
      new THREE.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: 0.7 })
    );
    shine.position.y = 0.4;
    g.add(shine);
  } else if (item.kind === 'token') {
    // a doubloon standing on edge, skull-side out
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.08, 20), mat(0xffd451, true));
    coin.rotation.x = Math.PI / 2;
    coin.rotation.z = 0.3;
    g.add(coin);
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.31, 0.1, 20), mat(0xd8a828, true));
    face.rotation.x = Math.PI / 2;
    face.rotation.z = 0.3;
    g.add(face);
    for (let i = 0; i < 2; i++) {
      const bone = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.1), mat(0x3a2a10, true));
      bone.position.z = 0.07;
      bone.rotation.z = 0.3 + (i ? -0.75 : 0.75);
      g.add(bone);
    }
  } else if (item.kind === 'relic') {
    // a cut stone standing on a ring, held up off the ground
    const stone = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), mat(0xffe066, true));
    stone.position.y = 0.24;
    g.add(stone);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 24), mat(0xfff3b0, true));
    band.rotation.x = Math.PI / 2;
    g.add(band);
  } else if (item.kind === 'rod') {
    // a rod on the ground with its float at the tip
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.5), mat(0x7a5a30, true));
    pole.rotation.x = 0.5;
    g.add(pole);
    const bob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), mat(0xff4d5e, true));
    bob.position.set(0, -0.42, 0.7);
    g.add(bob);
  } else if (item.kind === 'vaultkey') {
    // a gold key: ring, shaft, tooth
    const ringK = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 16), mat(0xffc844, true));
    g.add(ringK);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.08), mat(0xffc844, true));
    shaft.position.set(0.36, 0, 0);
    g.add(shaft);
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.08), mat(0xffc844, true));
    tooth.position.set(0.56, -0.1, 0);
    g.add(tooth);
  } else if (item.kind === 'mat') {
    // a stack of material: three blocks in its own colour
    const col = item.mat === 'brick' ? 0x9a6b52 : (item.mat === 'metal' ? 0x8f9aa8 : 0xb98a53);
    for (let i = 0; i < 3; i++) {
      const block = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.34), mat(col, true));
      block.position.set((i - 1) * 0.1, i * 0.2, 0);
      block.rotation.y = i * 0.4;
      g.add(block);
    }
  } else if (item.kind === 'shard') {
    // a rift shard: a sliver of standing light in a ring
    const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), mat(0xc06bff, true));
    g.add(shard);
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 6, 18), mat(0xe8d4ff, true));
    band.rotation.x = Math.PI / 2;
    band.position.y = -0.12;
    g.add(band);
  } else if (item.kind === 'lantern') {
    // the rift lantern: a lamp of violet glass with a tear standing in it
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.4, 0.34), mat(0x3a2a4a, true));
    g.add(body);
    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.26, 0.24),
      new THREE.MeshBasicMaterial({ color: 0xc06bff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    glass.position.y = 0.06;
    g.add(glass);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 14), mat(0xc06bff, true));
    hoop.position.y = 0.28;
    hoop.rotation.y = Math.PI / 2;
    g.add(hoop);
  } else if (item.kind === 'ember') {
    // a heap of ember ore: dark rocks with a glowing seam in them
    for (let i = 0; i < 3; i++) {
      const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.2 - i * 0.025, 0), mat(0x2e2622, true));
      rock.position.set((i - 1) * 0.19, 0.07 + i * 0.08, (i % 2) * 0.1 - 0.05);
      rock.rotation.set(i * 0.4, i * 0.7, 0);
      g.add(rock);
    }
    const seam = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff7a2a }));
    seam.position.set(0, 0.24, 0);
    g.add(seam);
  } else {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.3), mat(0x4a5568, true));
    g.add(box);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.32), mat(0x8f9aa8, true));
    band.position.y = 0.06;
    g.add(band);
  }

  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function spawnLoot(x, y, z, item) {
  const g = new THREE.Group();
  const col = itemColorHex(item);

  const model = buildLootModel(item);
  model.position.y = 0.45;
  g.add(model);

  const special = item.kind === 'token' || item.kind === 'relic' ||
    (item.kind === 'boon' && BOONS[item.type] && BOONS[item.type].medal) ||
    (item.kind === 'weapon' && item.rarity >= R_ASCENDANT);
  let halo = null;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(special ? 0.45 : 0.3, special ? 0.72 : 0.46, special ? 28 : 20),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: special ? 0.75 : 0.5, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(special ? 0.3 : 0.16, special ? 0.5 : 0.3, special ? 6.4 : 3.4, special ? 10 : 6, 1, true),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: special ? 0.4 : 0.2, depthWrite: false, side: THREE.DoubleSide })
  );
  beam.position.y = special ? 3.2 : 2.2;
  g.add(beam);

  if (special) {
    halo = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 24),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.18, depthWrite: false })
    );
    halo.rotation.x = -Math.PI / 2;
    halo.position.y = 0.04;
    g.add(halo);
  }

  g.position.set(x, y, z);
  dynGroup.add(g);
  loot.push({ x, y, z, item, mesh: g, box: model, ring, beam, halo, special, t: rand(0, 6), age: 0, life: (item.kind === 'token' || item.kind === 'relic' || (item.kind === 'boon' && BOONS[item.type] && BOONS[item.type].medal)) ? 900 : LOOT_LIFE + rand(0, 8), dead: false });
  while (loot.length > LOOT_MAX) {
    const old = loot.shift();
    if (!old) break;
    old.dead = true;
    if (old.mesh.parent) old.mesh.parent.remove(old.mesh);
  }
}

function clearLoot() {
  for (const l of loot) if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
  loot.length = 0;
}

/* Something rare that falls out of a body does not pop: it lifts out of the
   corpse with a pulse of light, and only lands — with its card — after a beat.
   A common drop still lands at once. */
const RARE_DROP_DELAY = 1.15;
const pendingDrops = [];

function dropLoot(items, x, y, z, mine) {
  let rare = false;
  for (let i = 0; i < items.length; i++) if (chestDropIsRare(items[i])) rare = true;
  if (!rare) {
    for (let i = 0; i < items.length; i++) {
      spawnLoot(x + rand(-1.3, 1.3), y + 0.3, z + rand(-1.3, 1.3), items[i]);
    }
    return;
  }
  const at = new THREE.Vector3(x, y + 0.8, z);
  impactFX(at);
  shockwaveFX(at, 3.4);
  sfx('unlock');
  // it lifts out of the body: a lit stone climbing through a beam, so the drop
  // reads as one thing coming out rather than a card appearing from nowhere
  const fx = new THREE.Group();
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.3, 0),
    new THREE.MeshBasicMaterial({ color: 0xffd451, transparent: true, opacity: 0.9, depthWrite: false })
  );
  fx.add(gem);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.36, 3.4, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffd451, transparent: true, opacity: 0.24, depthWrite: false, side: THREE.DoubleSide })
  );
  beam.position.y = 1.6;
  fx.add(beam);
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.3, 0.55, 20),
    new THREE.MeshBasicMaterial({ color: 0xffd451, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })
  );
  halo.rotation.x = -Math.PI / 2;
  fx.add(halo);
  fx.position.set(x, y + 0.4, z);
  dynGroup.add(fx);
  pendingDrops.push({ at: state.time + RARE_DROP_DELAY, items, x, y, z, fx, gem, mine: !!mine });
}

/* Once a frame: a rare drop lifts out of the body it came from. */
function updatePendingDrops() {
  for (let i = pendingDrops.length - 1; i >= 0; i--) {
    const p = pendingDrops[i];
    if (p.fx) {
      const k = clamp(1 - (p.at - state.time) / RARE_DROP_DELAY, 0, 1);
      p.fx.position.y = p.y + 0.4 + k * 1.7;     // it comes up out of the body
      if (p.gem) {
        p.gem.position.y = 0.4 + k * 1.2;
        p.gem.rotation.y += 0.14;
        p.gem.scale.setScalar(1 + Math.sin(state.time * 9) * 0.12);
      }
    }
    if (state.time < p.at) continue;
    pendingDrops.splice(i, 1);
    if (p.fx && p.fx.parent) p.fx.parent.remove(p.fx);
    for (let j = 0; j < p.items.length; j++) {
      spawnLoot(p.x + rand(-1.3, 1.3), p.y + 0.3, p.z + rand(-1.3, 1.3), p.items[j]);
    }
    // the card is yours only: another body's rare find lifts, but it does not
    // tell you what it was
    if (p.mine) {
      for (let j = 0; j < p.items.length; j++) {
        if (!chestDropIsRare(p.items[j])) continue;
        showRareFind(p.items[j], 'RARE DROP', 'IT CAME UP OUT OF THE BODY');
        break;
      }
    }
  }
}

/* ---- Relic Run: one relic on the crown cay, banked at an extraction site ---- */
const RELIC_BANK_TIME = 5;

function makeRelic() {
  return { kind: 'relic', name: 'The Relic' };
}

function spawnRelic() {
  for (let t = 0; t < 80; t++) {
    const a = Math.random() * TAU;
    // anywhere on the island: the caldera has no crown cay to put it on
    const rad = Math.random() * 150;
    const x = Math.cos(a) * rad, z = Math.sin(a) * rad;
    const y = terrainHeight(x, z);
    if (y < 8) continue;
    spawnLoot(x, y, z, makeRelic());
    return;
  }
}

/* Banking it ends the run: this is the whole win condition of the mode. */
function bankRelic() {
  if (!player.relic) return;
  player.relic = false;
  const hud = document.getElementById('hud');
  if (hud) hud.classList.remove('relic');
  sfx('win');
  toast('RELIC BANKED · THE RUN IS YOURS', '');
  endMatch(true, 'The Relic');
}

function lootWeaponType() {
  if (mod('snipers')) return pick(allowedOnly(['magma', 'sporecaster', 'sniper', 'scopedar', 'magma']));
  if (mod('shotguns')) return pick(allowedOnly(['trenchbreaker', 'shotgun', 'doublebarrel', 'doublebarrel']));
  return pick(lootPoolForMode());
}

/* Ammo the player actually needs: types of the guns they carry, then the driest. */
function ammoTypeForPlayer() {
  const types = ['light', 'medium', 'heavy', 'shells', 'cells'];
  const held = [];
  for (let i = 0; i < player.inv.length; i++) {
    const it = player.inv[i];
    if (it && it.kind === 'weapon') held.push(WEAPONS[it.type].ammo);
  }
  let best = 'medium', bestScore = -1e9;
  for (let i = 0; i < types.length; i++) {
    const k = types[i];
    const score = (held.indexOf(k) >= 0 ? 1000 : 0) - (player.ammo[k] || 0);
    if (score > bestScore) { bestScore = score; best = k; }
  }
  return best;
}

/* The infinite run pays out. Every level above the first tilts the rarity roll
   up, and past INFINITE_LEVEL the run's own tier unlocks: a gun that is in no
   pool at all. Nothing but the spawn loadout hands it over — no loot roll and
   no chest — so a run that has climbed that far drops with it. */
const INFINITE_LEVEL = 10;

function infiniteLevel() {
  return Math.max(1, Math.floor(profile.infiniteLevel || 1));
}

function infiniteLootBonus() {
  // the World Level decides the roll in an invasion: the highest Infinite
  // Level anyone brought into the match
  const lvl = invMatch.active ? invMatch.world : infiniteLevel();
  return Math.min(0.18, (lvl - 1) * 0.02);
}

/* Past level 10, and not before: a run at exactly ten has not earned it. */
function infiniteTierOpen() {
  return !isOG() && infiniteLevel() > INFINITE_LEVEL;
}

/* The gun the run drops with, or '' while the run is not far enough: the
   starting loadout is the only place it ever comes from. */
function infiniteRunGun() {
  return infiniteTierOpen() ? 'infinite' : '';
}

function rollLootItem(rng, bonus) {
  // FORTNITE is its own game: its own guns at its own rarities, its own
  // consumables and utility, and none of the chapter's pool (61-fortnite.js)
  if (isFortnite()) return fnLootRoll('floor');
  if (isGunGame()) return makeAmmo(pick(['light', 'medium', 'shells', 'heavy']), randInt(40, 90));
  if (!isOG() && Math.random() < 0.03) return makeWeapon(pick(mythicPoolForMode()), R_MYTHIC);
  if (!isOG() && Math.random() < 0.03) return makeWeapon(pick(exoticPoolForMode()), R_EXOTIC);
  // the Volcanic Minigun is its own roll, and a rare one: about one floor drop
  // in ninety, so seeing one still means something
  if (!isOG() && Math.random() < 0.011) return makeWeapon('vulcanminigun', R_EXOTIC);
  // Ascendant sits between Legendary and Mythic: a high roll on an ordinary gun.
  if (!isOG() && Math.random() < 0.05) return makeWeapon(lootWeaponType(), R_ASCENDANT);
  if (!isOG() && Math.random() < 0.06) return makeGrappler();
  // a fishing rod now and then: the shore and the shallows pay out
  if (!isOG() && Math.random() < 0.07) return makeRod();
  // The Rift Age's kit, seeded in the floor: the lantern and shards are the
  // season's finds, the steam and the mine its grenades, the flask its heal.
  if (!isOG() && !isReload() && Math.random() < 0.05) return makeLantern();
  if (!isOG() && !isReload() && Math.random() < 0.09) return makeRiftShard(1);
  if (!isOG() && !isReload() && Math.random() < 0.06) return makeGrenade('steam', 1);
  if (!isOG() && !isReload() && Math.random() < 0.05) return makeGrenade('embermine', 1);
  if (!isOG() && !isReload() && Math.random() < 0.05) return makeHeal('thermal', 1);
  // fittings are floor loot like anything else — and common, because they are
  // the chapter's whole build: about one drop in four
  if (!isOG() && Math.random() < 0.24) return makeAttachment(pickAttachment());
  if (Math.random() < ammoDropChance()) return makeAmmo(ammoTypeForPlayer(), randInt(30, 60));
  if (!isOG() && Math.random() < 0.18) return makeBoon(pick(BOON_TYPES));
  if (!isOG() && Math.random() < 0.06) return makeSpritePod(pick(SPRITE_IDS));
  const r = (rng ? rng() : Math.random()) + (bonus || 0);
  if (r < 0.40) {
    return makeWeapon(lootWeaponType(), rarityRoll((bonus || 0) + infiniteLootBonus()));
  }
  // ammo is its own roll above; this ladder is guns, heals, grenades and gold
  if (r < 0.60) return makeHeal(pick(['bandage', 'mini', 'shield', 'medkit']), 1);
  if (r < 0.72) return makeGrenade(pick(['shockwave', 'shockwave', 'impulse', 'frag', 'steam', 'embermine']), 1);
  if (r < 0.84) return makeHeal(pick(['mini', 'shield', 'thermal']), 2);
  if (r < 0.94) return makeHeal(pick(['slurp', 'chug']), 1);
  if (isOG()) return makeAmmo(ammoTypeForPlayer(), randInt(30, 60));   // no gold in OG
  return makeGold(25);
}

function scatterLoot(rng) {
  // FORTNITE's island is a quarter the size and loot-dense: the same spread
  // over a smaller island with a denser floor
  const fn = isFortnite();
  const n = fn ? 96 : ((isBlitz() || isSandbox()) ? 92 : 60);
  const spread = isBlitz() ? 0.62 : 1;
  const reach = fn ? mapRadius('mini') : 300;
  const inner = fn ? 8 : 25;
  for (let i = 0; i < n; i++) {
    const ang = rng() * TAU;
    const rad = (inner + Math.sqrt(rng()) * (reach - inner)) * spread;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    const y = terrainHeight(x, z);
    if (y < 2) continue;
    let item = rollLootItem(rng, 0);
    // a rift zone rolls its own ground twice and keeps the better gun
    // (56-rift-age.js): the zones are laid after the gates, so this reads them
    if (mapTheme() === 'volcanic' && typeof inRiftZone === 'function' && item.kind === 'weapon' && inRiftZone(x, z)) {
      item = riftBetterRoll(item);
    }
    spawnLoot(x, y, z, item);
  }
}

/* Season 6 runs on long guns, so every match seeds a handful of guaranteed
   ones across the whole island — and one within a short walk of where you land,
   so a scoped rifle is never a whole-match search. */
const SEED_LONG_GUNS = ['magma', 'sporecaster', 'sporecaster', 'scopedar', 'sniper', 'magma', 'sporecaster'];

function longGunSeeds() {
  return allowedOnly(SEED_LONG_GUNS);
}

function seedLongGunLoot() {
  const seeds = longGunSeeds();
  for (let i = 0; i < seeds.length; i++) {
    for (let t = 0; t < 50; t++) {
      const ang = Math.random() * TAU;
      const rad = 35 + Math.sqrt(Math.random()) * 290;
      const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
      const y = terrainHeight(x, z);
      if (y < 2.4) continue;
      if (!siteFreeAt(x, z, 1.2)) continue;
      spawnLoot(x, y, z, makeWeapon(seeds[i], rarityRoll(0.1)));
      break;
    }
  }
}

function seedLongGunNear(pos) {
  const type = pick(allowedOnly(['magma', 'sporecaster', 'sporecaster', 'scopedar']));
  let fallback = null;
  for (let t = 0; t < 80; t++) {
    const ang = Math.random() * TAU;
    const rad = 9 + Math.random() * 10;
    const x = pos.x + Math.cos(ang) * rad;
    const z = pos.z + Math.sin(ang) * rad;
    const y = terrainHeight(x, z);
    if (y < 2.2) continue;
    if (!fallback) fallback = { x, y, z };
    if (!siteFreeAt(x, z, 1.0)) continue;
    spawnLoot(x, y, z, makeWeapon(type, rarityRoll(0.15)));
    return;
  }
  // landed inside a POI: put it down anyway rather than skip the guarantee
  if (fallback) spawnLoot(fallback.x, fallback.y, fallback.z, makeWeapon(type, rarityRoll(0.15)));
}

/* One fitting lands with you: the chapter's build should be in your hands from
   the first minute, not hidden in a chest across the island. */
function seedLandingFitting(pos) {
  for (let t = 0; t < 40; t++) {
    const ang = Math.random() * TAU;
    const rad = 2.5 + Math.random() * 4;
    const x = pos.x + Math.cos(ang) * rad;
    const z = pos.z + Math.sin(ang) * rad;
    const y = terrainHeight(x, z);
    if (y < 2) continue;
    spawnLoot(x, y, z, makeAttachment(pickAttachment()));
    return;
  }
}

function giveItem(item) {
  if (!item) return -1;
  if (item.kind === 'boon') return -3;
  if (item.kind === 'gold') {
    player.gold = (player.gold || 0) + (item.amount || 50);
    return -4;
  }
  if (item.kind === 'ammo') {
    const count = item.count || 30;
    const at = item.ammoType;
    if (at) {
      player.ammo[at] = Math.min(999, (player.ammo[at] || 0) + count);
      toast('+' + count + ' ' + String(at).toUpperCase(), 'sub');
    }
    return -2;
  }
  if (item.kind === 'weapon') {
    const at = WEAPONS[item.type].ammo;
    if (player.ammo[at] < 24) player.ammo[at] = Math.min(999, player.ammo[at] + 30);
  }
  if (item.kind === 'heal' || item.kind === 'grenade') {
    for (let i = 0; i < 5; i++) {
      const s = player.inv[i];
      if (s && s.kind === item.kind && s.type === item.type) { s.count += item.count; return i; }
    }
  }
  for (let i = 0; i < 5; i++) {
    if (!player.inv[i]) { player.inv[i] = item; player.slot = i; equipHeatSync(); return i; }
  }
  const old = player.inv[player.slot];
  player.inv[player.slot] = item;
  if (old) dropItem(old);
  equipHeatSync();
  return player.slot;
}

function dropItem(item) {
  if (!item) return;
  spawnLoot(player.pos.x + rand(-1, 1), player.pos.y, player.pos.z + rand(-1, 1), item);
}

function currentItem() { return player.inv[player.slot]; }

/* Emitter heat belongs to the weapon, not the player: every gun keeps its own
   cell bank, so an overheated shotgun stays hot while a fresh SMG is cold. */
function itemHeat(it) { return (it && it.kind === 'weapon') ? clamp(it.heat || 0, 0, 1) : 0; }
function equipHeatSync() {
  const it = currentItem();
  if (it && it.kind === 'weapon') {
    player.heat = itemHeat(it);
    player.overheated = !!it.overheated;
    player.lastShotAt = (typeof it.lastShotAt === 'number') ? it.lastShotAt : -99;
  } else {
    player.heat = 0;
    player.overheated = false;
    player.lastShotAt = -99;
  }
}

function nearestLoot(radius) {
  let best = null, bd = radius;
  for (const l of loot) {
    if (l.dead) continue;
    const d = Math.hypot(l.x - player.pos.x, l.z - player.pos.z);
    if (d < bd && Math.abs(l.y - player.pos.y) < 3.5) { bd = d; best = l; }
  }
  return best;
}

/* The nearest gun lying on the ground, for breaking down rather than taking. */
function nearestGunLoot(radius) {
  let best = null, bd = radius;
  for (const l of loot) {
    if (l.dead || !l.item || l.item.kind !== 'weapon') continue;
    const d = Math.hypot(l.x - player.pos.x, l.z - player.pos.z);
    if (d < bd && Math.abs(l.y - player.pos.y) < 3.5) { bd = d; best = l; }
  }
  return best;
}

/* X over a gun on the ground breaks it down: more wood the rarer it is, and
   one in eight gives up a boon instead of a plank. */
function salvageGun() {
  if (state.phase !== 'play' || !player.alive) return;
  if (player.dropping || player.knocked || player.driving || player.inBus) return;
  const l = nearestGunLoot(3.2);
  if (!l) { toast('NO GUN TO SALVAGE', 'sub'); sfx('reload'); return; }
  const wood = Math.round((12 + (l.item.rarity || 0) * 14) * (hasBoon('scav') ? 1.5 : 1));
  player.wood = Math.min(999, player.wood + wood);
  let boon = '';
  if (Math.random() < 0.12) {
    const type = pick(BOON_TYPES);
    if (addBoon(type)) boon = BOONS[type].name;
  }
  l.dead = true;
  if (l.mesh && l.mesh.parent) l.mesh.parent.remove(l.mesh);
  sfx('build');
  toast('SALVAGED · +' + wood + ' WOOD' + (boon ? ' · ' + boon.toUpperCase() : ''), 'sub');
  refreshHotbar();
}

function pickupLoot(l) {
  if (!l || l.dead) return;
  if (l.item.kind === 'relic') {
    // one relic a match: it goes on your back, not in the bag
    l.dead = true;
    if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
    if (player.relic) { toast('YOU ALREADY CARRY THE RELIC', 'sub'); return; }
    player.relic = true;
    sfx('unlock');
    toast('THE RELIC IS YOURS · BANK IT AT AN EXTRACTION SITE', '');
    document.getElementById('hud').classList.add('relic');
    return;
  }
  if (l.item.kind === 'token') {
    // a pearl that cannot be claimed yet stays on the ground rather than
    // being picked up and thrown away
    if (!account.signedIn) {
      toast('DEEP PEARL · SIGN IN TO CLAIM TODAY\'S SHOP', 'sub');
      sfx('reload');
      return;
    }
    l.dead = true;
    if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
    // the pearl is held on the account, and the store asks how to spend it
    claimDeepPearl();
    sfx('unlock');
    return;
  }
  if (l.item.kind === 'vaultkey') {
    l.dead = true;
    if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
    player.vaultKeys = player.vaultKeys || [];
    if (player.vaultKeys.indexOf(l.item.town) < 0) player.vaultKeys.push(l.item.town);
    sfx('unlock');
    showEventBanner('VAULT KEY TAKEN', itemLabel(l.item).toUpperCase() + ' · ITS VAULT IS ON YOUR MAP', GUN_ICONS.vaultkey);
    toast('VAULT KEY · THE VAULT IS ON YOUR MAP', 'sub');
    return;
  }
  if (l.item.kind === 'gold') {
    l.dead = true;
    if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
    player.gold = (player.gold || 0) + (l.item.amount || 50);
    sfx('purchase');
    toast('+' + (l.item.amount || 50) + ' GOLD', 'sub');
    updateHudGold();
    return;
  }
  if (l.item.kind === 'boon') {
    if (!addBoon(l.item.type)) {
      toast('ALREADY HAVE ' + BOONS[l.item.type].name.toUpperCase(), 'sub');
      sfx('reload');
      return;
    }
    l.dead = true;
    if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
    sfx('unlock');
    toast('BOON · ' + BOONS[l.item.type].name.toUpperCase(), 'sub');
    return;
  }
  if (l.item.kind === 'ember') {
    // a heap of ember ore goes into your build stock: the mountain's own
    l.dead = true;
    if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
    const add = l.item.count || 30;
    player.wood = Math.min(999, player.wood + add);
    sfx('pickup');
    toast('EMBER ORE · +' + add + ' WOOD', 'sub');
    refreshHotbar();
    return;
  }
  if (l.item.kind === 'mat') {
    // FORTNITE's materials lie on the floor as their own pickup (61-fortnite.js)
    l.dead = true;
    if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
    const add = l.item.amount || 30;
    fnMatGive(l.item.mat || 'wood', add);
    sfx('pickup');
    toast('+' + add + ' ' + String(l.item.mat || 'wood').toUpperCase(), 'sub');
    refreshHotbar();
    return;
  }
  if (l.item.kind === 'shard') {
    // the season's material: kept on the body and spent at a bench
    // (60-rift-gear.js)
    l.dead = true;
    if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
    const add = l.item.amount || 1;
    riftShardTake(add);
    sfx('pickup');
    return;
  }
  if (l.item.kind === 'attach') {
    if (!collectAttachment(l.item)) return;   // pouch full or already carried
    l.dead = true;
    if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
    sfx('pickup');
    // the fitting says what it is: the pouch is not the only place it shows
    toast('FITTING · ' + itemLabel(l.item).toUpperCase(), 'sub');
    return;
  }
  l.dead = true;
  if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
  const res = giveItem(l.item);
  sfx('pickup');
  if (res !== -2 && l.item.kind === 'weapon') {
    toast(RARITY[l.item.rarity].name + ' ' + WEAPONS[l.item.type].name, 'sub');
  } else if (l.item.kind !== 'ammo') {
    // every pickup says its name, so what went into the bag is never a guess
    const ct = l.item.count > 1 ? ' ×' + l.item.count : '';
    toast((itemLabel(l.item) || 'ITEM').toUpperCase() + ct, 'sub');
  }
  refreshHotbar();
}

// A chest always holds a gun, so this rolls a weapon and never a utility item.
function rollChestWeapon() {
  // an Infinite Chest: in an invasion the World Level rolls the gun up to the
  // top tier of the season — Infinite Rarity, which no ordinary chest holds
  // (in FORTNITE that is Fortnite's own Infinite rung, off its chest bag)
  if (infiniteChestChance() > 0 && Math.random() < infiniteChestChance()) return infiniteRarityWeapon();
  // FORTNITE's chests roll Fortnite's pool (61-fortnite.js)
  if (isFortnite()) return fnWeaponRoll('chest');
  if (!isOG() && Math.random() < 0.03) return makeWeapon(pick(mythicPoolForMode()), R_MYTHIC);
  if (!isOG() && Math.random() < 0.03) return makeWeapon(pick(exoticPoolForMode()), R_EXOTIC);
  // a chest in fifty holds the minigun; it is a find, not a guarantee
  if (!isOG() && Math.random() < 0.02) return makeWeapon('vulcanminigun', R_EXOTIC);
  if (Math.random() < 0.05) return makeWeapon(lootWeaponType(), R_ASCENDANT);
  return makeWeapon(lootWeaponType(), rarityRoll(0.18 + infiniteLootBonus()));
}

/* A chest holding something rare does not just pop open: the lid grinds up
   while the whole chest shakes, and only once it is open does the find land on
   screen. A common chest still opens at a touch. */
const RARE_OPEN_TIME = 2.6;

function chestDropIsRare(d) {
  return d.kind === 'token' ||
    (d.kind === 'boon' && BOONS[d.type] && BOONS[d.type].medal) ||
    (d.kind === 'weapon' && d.rarity >= R_ASCENDANT);
}

function openChest(c, extra) {
  if (!c || c.opened) return;
  if (quarterFlooded(c)) {
    // the drowned quarter: the sea is over its floor, so the lid stays shut
    toast('THE DROWNED QUARTER IS UNDER THE TIDE · WAIT FOR IT TO DROP', 'sub');
    sfx('reload');
    return;
  }
  c.opened = true;

  // The chest table, fixed: one weapon, then a heal 50% or a boon 50% (never
  // both), a grappler 25%, and fifty gold. Nothing else is dropped.
  let gun = rollChestWeapon();
  // a portal chest (56-rift-age.js) is inside a rift zone, where a gun rolls
  // twice and keeps the better of the two
  if (c.portal && typeof riftBetterRoll === 'function') {
    const second = rollChestWeapon();
    gun = second.rarity > gun.rarity ? second : gun;
  }
  const drops = [gun];
  if (isFortnite()) {
    // FORTNITE's chest: the gun plus one of its own consumables or throwables,
    // and a little material — no boons, no fittings, no gold, no pearl
    const rest = fnChestRoll();
    for (let i = 1; i < rest.length; i++) drops.push(rest[i]);
  } else if (isOG()) {
    // Season 1 chests: a gun, a heal and plenty of ammo. No boons, grapplers,
    // gold or tokens — the wood burst stays.
    drops.push(makeHeal(pick(['bandage', 'mini', 'shield']), 1));
    drops.push(makeAmmo(ammoTypeForPlayer(), randInt(45, 90)));
  } else if (Math.random() < 0.5) {
    drops.push(makeHeal(pick(['bandage', 'mini', 'shield', 'medkit']), 1));
  } else {
    drops.push(makeBoon(pick(BOON_TYPES)));
  }
    // a chest in two carries a fitting for whatever you are holding
  if (!isOG() && !isFortnite() && Math.random() < 0.55) drops.push(makeAttachment(pickAttachment()));
  if (!isOG() && !isFortnite() && Math.random() < 0.25) drops.push(makeGrappler());
  if (!isOG() && !isFortnite()) drops.push(makeGold(Math.round(50 * anomalyGoldMul())));
  // One chest in a hundred hides the season's deep pearl — but only if one has
  // not already been found since the last shop refresh.
  if (!isOG() && !isFortnite() && !pearlFoundThisCycle() && Math.random() < DEEP_PEARL_CHANCE) drops.push(makeToken());
  if (extra) for (let i = 0; i < extra.length; i++) drops.push(extra[i]);

  let rare = false;
  for (let i = 0; i < drops.length; i++) if (chestDropIsRare(drops[i])) rare = true;
  if (!rare) { finishChestOpen(c, drops, gun); return; }

  // the lid stays shut for now: updateChests grinds it open while the whole
  // chest shakes, and the find only lands once it is fully open
  c.opening = { t: 0, drops, gun };
  if (c.beam) c.beam.material.opacity = 0.4;
  if (c.glow) c.glow.material.opacity = 1;
  sfx('reload');
  toast('SOMETHING IS IN THE CHEST…', 'sub');
}

/* What is inside lands here, however the chest got open. */
function finishChestOpen(c, drops, gun) {
  const a0 = Math.random() * TAU;
  for (let i = 0; i < drops.length; i++) {
    const a = a0 + (i * TAU) / drops.length;
    const r = 1.0 + (i % 2) * 0.25;
    spawnLoot(c.x + Math.cos(a) * r, c.y + 0.6, c.z + Math.sin(a) * r, drops[i]);
  }

  // the lid is fully up, the glow is out and the chest sits straight again
  if (c.lid) {
    c.lid.rotation.x = -1.1;
    c.lid.position.z = -0.42;
    c.lid.position.y = 0.86;
  }
  if (c.mesh) {
    c.mesh.position.set(c.x, c.y, c.z);
    c.mesh.rotation.z = 0;
  }
  if (c.glow) c.glow.material.opacity = 0.12;
  if (c.beam) c.beam.material.opacity = 0.03;

  if (c.deep) {
    showRareFind(drops[drops.length - 1], 'DEEP CHEST', 'A MEDALLION OUT OF THE SEA FLOOR');
    toast('DEEP CHEST OPENED · THE SEA PAYS', 'sub');
  } else {
    if (gun.rarity >= R_INFINITE) {
      showRareFind(gun, 'INFINITE CHEST', 'INFINITE RARITY · ONLY AN INVASION ROLLS IT');
      toast('INFINITE CHEST OPENED', 'sub');
    } else if (gun.rarity >= R_ASCENDANT) {
      showRareFind(gun, c.portal ? 'PORTAL CHEST' : 'RARE CHEST FIND',
        c.portal ? 'A GUN OUT OF THE RIFT · ROLLED TWICE' : 'GRAB IT BEFORE IT VANISHES');
      toast(c.portal ? 'PORTAL CHEST OPENED' : 'CHEST OPENED', 'sub');
    }
    for (let i = 0; i < drops.length; i++) {
      if (drops[i].kind === 'token') {
        showRareFind(drops[i], 'DEEP PEARL', 'PICK IT UP TO MAKE TODAY\'S SHOP FREE');
        break;
      }
    }
    if (gun.rarity < R_ASCENDANT) toast('CHEST OPENED', 'sub');
  }

  const woodMul = hasBoon('scav') ? 1.5 : 1;
  // Fortnite's chests pay materials, not the chapter's wood counter alone
  if (isFortnite()) fnMatGive('wood', randInt(20, 40));
  else player.wood = Math.min(999, player.wood + Math.round(randInt(30, 60) * woodMul));
  sfx('chest');
  refreshHotbar();
}

/* Once a frame: a rare chest shakes itself open, and the lid only gives way in
   the second half, so the pop-up never lands before the lid is up. */
function updateChests(dt) {
  for (let i = 0; i < chests.length; i++) {
    const c = chests[i];
    const o = c.opening;
    if (!o) continue;
    o.t += dt;
    const p = clamp(o.t / RARE_OPEN_TIME, 0, 1);
    const lid = clamp((p - 0.5) / 0.5, 0, 1);
    const e = lid * lid * (3 - 2 * lid);
    if (c.lid) {
      c.lid.rotation.x = -1.1 * e;
      c.lid.position.z = -0.42 * e;
      c.lid.position.y = 0.76 + 0.1 * e;
    }
    const amt = 0.055 * (1 - p) + 0.02;
    if (c.mesh) {
      c.mesh.position.set(
        c.x + Math.sin(state.time * 47) * amt,
        c.y + Math.abs(Math.sin(state.time * 33)) * amt * 0.8,
        c.z + Math.cos(state.time * 41) * amt
      );
      c.mesh.rotation.z = Math.sin(state.time * 51) * amt * 0.5;
    }
    if (c.beam) c.beam.material.opacity = 0.16 + 0.4 * (1 - p);
    if (c.glow) c.glow.material.opacity = 0.85 + Math.sin(state.time * 40) * 0.15;
    if (p >= 1) {
      c.opening = null;
      finishChestOpen(c, o.drops, o.gun);
    }
  }
}

function nearestChest(radius) {
  let best = null, bd = radius;
  for (const c of chests) {
    if (c.opened) continue;
    const d = Math.hypot(c.x - player.pos.x, c.z - player.pos.z);
    if (d < bd && Math.abs(c.y - player.pos.y) < 4) { bd = d; best = c; }
  }
  return best;
}

