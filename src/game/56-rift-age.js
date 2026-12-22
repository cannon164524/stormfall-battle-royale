/* =========================================================================
   THE RIFT AGE — portal POIs, rift zones and the Rift Storm
   Chapter 2's second season tears the island open.

   - THE PORTAL POIs: the three rift-gate pairs of 49-rift-gates.js become three
     named places — THE RIFTMOUTH, GLASSEYE and SPLITRIM — printed on both maps.
     Each gate of a pair carries a rift zone (RIFT_ZONE_R) of its own.
   - THE RIFT ZONES: a piece of ground the tear has bled into. Loot on it is
     rolled twice and keeps the better roll, so a gun found inside a zone is a
     rarer gun than the same gun found outside one, and each zone holds a portal
     chest that pays an extra gun.
   - THE RIFT STORM: the season's live event. Once the first storm ring has
     closed, the sky tears open on a cycle that tightens as the storm does: a
     card, a violet sky, and six tears at seeded spots inside the safe ring. Each
     tear spills a rare-or-better gun or a boon; stepping into one throws you out
     of another, and a bot that reaches one goes through too. While it runs,
     every piece of loot inside the safe ring has already been rolled twice.
   ========================================================================= */

const RIFT_PORTAL_NAMES = ['THE RIFTMOUTH', 'GLASSEYE', 'SPLITRIM'];
const RIFT_SKY_TOP = new THREE.Color(0x2a0a4a);
const RIFT_SKY_HOR = new THREE.Color(0x6a1f8a);
const RIFT_SKY_LOW = new THREE.Color(0x180a26);
const RIFT_FOG = new THREE.Color(0x3a1250);

function riftAgeRng() {
  if (!riftAge.rng) riftAge.rng = mulberry32(((state.matchSeed || 1) ^ 0x7a11f00d) >>> 0);
  return riftAge.rng();
}

function riftAgeIsland() { return mapTheme() === 'volcanic'; }

/* ---- THE PORTAL POIs ---- */
function riftPortalName(pair) {
  return RIFT_PORTAL_NAMES[pair % RIFT_PORTAL_NAMES.length];
}

/* The middle of a pair: where its name is printed on the maps. */
function riftPortalCentre(pair) {
  const a = riftGates.list[pair * 2];
  const b = riftGates.list[pair * 2 + 1];
  if (!a || !b) return null;
  return { x: (a.x + b.x) * 0.5, z: (a.z + b.z) * 0.5, name: riftPortalName(pair), pair };
}

/* Is this spot inside a rift zone? The zones are the gates' own ground. */
function inRiftZone(x, z) {
  for (let i = 0; i < riftGates.list.length; i++) {
    const g = riftGates.list[i];
    if (Math.hypot(x - g.x, z - g.z) <= RIFT_ZONE_R) return true;
  }
  return false;
}

/* A gun rolled inside a zone is rolled twice and keeps the better one; the
   item that lands is the better of the two, at the better of the rarities. */
function riftBetterRoll(item) {
  if (!item || item.kind !== 'weapon') return item;
  const second = makeWeapon(item.type, rarityRoll(0.2));
  return second.rarity > item.rarity ? second : item;
}

/* The zones are laid after the gates: the ground around each one is brought
   into the tear, a few extra items are dropped on it (the second roll), and one
   chest in each zone becomes its portal chest. */
function riftZonesSetup() {
  riftAge.zones.length = 0;
  if (!riftAgeIsland() || !riftGates.list.length) return;
  for (let i = 0; i < riftGates.list.length; i++) {
    const g = riftGates.list[i];
    riftAge.zones.push({ x: g.x, z: g.z, r: RIFT_ZONE_R, gate: g, pair: g.pair });
  }
  // the loot already on the ground inside a zone is rolled again
  for (let i = 0; i < loot.length; i++) {
    const l = loot[i];
    if (l.dead || !inRiftZone(l.x, l.z)) continue;
    if (l.item && l.item.kind === 'weapon') {
      const better = riftBetterRoll(l.item);
      if (better !== l.item) { l.item = better; rebuildLootMesh(l); }
    }
  }
  // ... and each zone gets the second roll on the ground it covers
  for (let z = 0; z < riftAge.zones.length; z++) {
    const zone = riftAge.zones[z];
    for (let n = 0; n < RIFT_ZONE_DROPS; n++) {
      let px = 0, pz = 0, ok = false;
      for (let t = 0; t < 30 && !ok; t++) {
        const a = riftAgeRng() * TAU;
        const d = 3 + riftAgeRng() * (zone.r - 4);
        px = zone.x + Math.cos(a) * d;
        pz = zone.z + Math.sin(a) * d;
        if (terrainHeight(px, pz) > waterSurfaceAt(px, pz) + 0.6) ok = true;
      }
      if (!ok) continue;
      spawnLoot(px, terrainHeight(px, pz), pz, rollLootItem(null, 0.25));
    }
    // a portal chest: the zone's own, marked so opening it pays an extra gun
    let best = null, bd = 1e9;
    for (let c = 0; c < chests.length; c++) {
      const ch = chests[c];
      if (ch.deep) continue;
      const d = Math.hypot(ch.x - zone.x, ch.z - zone.z);
      if (d < zone.r && d < bd) { bd = d; best = ch; }
    }
    if (best) {
      best.portal = true;
      if (best.glow) best.glow.material.opacity = 1;
      if (best.beam) best.beam.material.color.setHex(0xc06bff);
    } else {
      // no chest in this zone: put one down on its ground
      for (let t = 0; t < 30; t++) {
        const a = riftAgeRng() * TAU;
        const d = 4 + riftAgeRng() * (zone.r - 6);
        const px = zone.x + Math.cos(a) * d;
        const pz = zone.z + Math.sin(a) * d;
        const y = terrainHeight(px, pz);
        if (y < waterSurfaceAt(px, pz) + 0.8) continue;
        addChest(px, pz, y);
        const made = chests[chests.length - 1];
        if (made) {
          made.portal = true;
          if (made.beam) made.beam.material.color.setHex(0xc06bff);
        }
        break;
      }
    }
  }
}

/* A loot mesh is rebuilt when the item under it changes (a zone's second roll
   turned a Common into a Legendary). */
function rebuildLootMesh(l) {
  if (!l || l.dead) return;
  if (l.mesh && l.mesh.parent) l.mesh.parent.remove(l.mesh);
  const col = itemColorHex(l.item);
  const g = new THREE.Group();
  const model = buildLootModel(l.item);
  model.position.y = 0.45;
  g.add(model);
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.3, 0.46, 20),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  g.add(ring);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.16, 0.3, 3.4, 6, 1, true),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide })
  );
  beam.position.y = 2.2;
  g.add(beam);
  g.position.set(l.x, l.y, l.z);
  dynGroup.add(g);
  l.mesh = g;
  l.box = model;
  l.ring = ring;
  l.beam = beam;
}

/* The portal names on both maps. The minimap prints them a little smaller, and
   the full map sets them like a town's name. */
function drawRiftPortalsOnMap(ctx, toXY, pxPerM, k, big) {
  if (!riftAgeIsland() || !riftGates.list.length) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const font = big ? Math.max(10, Math.min(17, 8 + big * 3)) : 9;
  for (let p = 0; p * 2 < riftGates.list.length; p++) {
    const at = riftPortalCentre(p);
    if (!at) continue;
    const [x, y] = toXY(at.x, at.z);
    ctx.font = '800 ' + font + 'px Archivo, Inter, system-ui, sans-serif';
    ctx.lineWidth = big ? 4 : 3.5;
    ctx.strokeStyle = 'rgba(6,3,12,.9)';
    ctx.strokeText(at.name, x, y - (big ? 12 : 9));
    ctx.fillStyle = 'rgba(206,168,255,.97)';
    ctx.fillText(at.name, x, y - (big ? 12 : 9));
  }
  ctx.restore();
}

/* ---- THE RIFT STORM ---- */
/* The gap between two storms tightens with the storm's own clock, exactly as the
   caldera's eruption does. */
function riftStormGap() {
  const span = Math.max(1, STORM_PHASES.length - 1 - 1);
  const t = clamp((storm.phase - 1) / span, 0, 1);
  return lerp(RIFT_STORM_GAP_MAX, RIFT_STORM_GAP_MIN, t);
}

function riftStormLive() {
  return riftAgeIsland() && storm.active && storm.state !== 'done' && storm.phase >= 1 &&
    !isSandbox() && !isAimTest() && !isGunGame();
}

function riftStormReset() {
  riftStormClose(true);
  player.riftSafeTear = null;
  for (let i = 0; i < bots.length; i++) bots[i].riftSafeTear = null;
  riftAge.timer = 0;
  riftAge.active = false;
  riftAge.started = 0;
  riftAge.rng = null;
  riftAge.zones.length = 0;
  riftAge.stormTears.length = 0;
}

/* A spot for a tear: on land, inside the safe ring, away from the last one. */
function riftStormSpot() {
  const r = Math.min(storm.radius * 0.82, 260);
  for (let t = 0; t < 70; t++) {
    const a = riftAgeRng() * TAU;
    const d = Math.sqrt(riftAgeRng()) * r;
    const x = storm.center.x + Math.cos(a) * d;
    const z = storm.center.z + Math.sin(a) * d;
    if (terrainHeight(x, z) < waterSurfaceAt(x, z) + 0.8) continue;
    let clash = false;
    for (let i = 0; i < riftAge.stormTears.length; i++) {
      const o = riftAge.stormTears[i];
      if (Math.hypot(o.x - x, o.z - z) < RIFT_TEAR_GAP) { clash = true; break; }
    }
    if (clash) continue;
    return { x, z };
  }
  return null;
}

/* One tear: a ring of light standing on the ground, drawn with the gates' own
   glow so the season reads as one thing. */
function riftTearBuild(x, z, i) {
  const y = Math.max(terrainHeight(x, z), TERRAIN_FLOOR);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const R = RIFT_GATE_R;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(R + 0.2, 0.2, 8, 34),
    new THREE.MeshBasicMaterial({
      color: 0xc06bff, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false,
    })
  );
  ring.position.y = R + 0.3;
  g.add(ring);
  const veil = new THREE.Mesh(
    new THREE.CircleGeometry(R + 0.05, 26),
    new THREE.MeshBasicMaterial({
      color: 0x7a2fd0, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false,
    })
  );
  veil.position.y = R + 0.3;
  g.add(veil);
  scene.add(g);
  return { x, z, y, i, g, ring, veil, t: riftAgeRng() * 4, open: true };
}

function riftTearsClear() {
  for (let i = 0; i < riftAge.stormTears.length; i++) {
    const t = riftAge.stormTears[i];
    if (t.g && t.g.parent) t.g.parent.remove(t.g);
    t.g.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material && o.material.dispose) o.material.dispose();
    });
  }
  riftAge.stormTears.length = 0;
}

/* Tear the sky open. */
function riftStormOpen() {
  if (riftAge.active) return;
  riftAge.active = true;
  riftAge.started = state.time;
  riftAge.timer = RIFT_STORM_TIME;
  riftTearsClear();
  // nobody is standing in a tear that has only just opened
  player.riftSafeTear = null;
  for (let i = 0; i < bots.length; i++) bots[i].riftSafeTear = null;
  for (let i = 0; i < RIFT_TEAR_COUNT; i++) {
    const spot = riftStormSpot();
    if (!spot) continue;
    riftAge.stormTears.push(riftTearBuild(spot.x, spot.z, i));
    // each tear spills one thing the moment it opens
    const roll = riftAgeRng();
    const item = roll < 0.62
      ? makeWeapon(lootWeaponType(), riftRollRarity())
      : makeBoon(pick(BOON_TYPES));
    spawnLoot(spot.x + rand(-1.1, 1.1), terrainHeight(spot.x, spot.z) + 0.4, spot.z + rand(-1.1, 1.1), item);
  }
  // everything already lying inside the safe ring is rolled again
  for (let i = 0; i < loot.length; i++) {
    const l = loot[i];
    if (l.dead || outsideStorm(l.x, l.z)) continue;
    if (l.item && l.item.kind === 'weapon') {
      const better = riftBetterRoll(l.item);
      if (better !== l.item) { l.item = better; rebuildLootMesh(l); }
    }
  }
  riftSkyTint(true);
  showEventBanner('THE RIFT STORM', 'THE SKY TEARS OPEN · SIX TEARS ON THE ISLAND · LOOT INSIDE THE RING IS ROLLED TWICE', RIFT_ICON);
  sfx('riftstorm');
}

/* Let it close: the tears burst, the sky goes back, the card says so. */
function riftStormClose(silent) {
  if (!riftAge.active) {
    riftTearsClear();
    riftSkyTint(false);
    return;
  }
  riftAge.active = false;
  riftAge.timer = riftStormGap();
  for (let i = 0; i < riftAge.stormTears.length; i++) {
    const t = riftAge.stormTears[i];
    if (typeof riftGateBurst === 'function') riftGateBurst(t.x, t.y + RIFT_GATE_R, t.z, 0xc06bff);
  }
  riftTearsClear();
  riftSkyTint(false);
  if (!silent) {
    showEventBanner('THE RIFT STORM PASSES', 'THE TEARS CLOSE AND THE SKY SETTLES', RIFT_ICON);
    sfx('riftend');
  }
}

/* The violet sky: the island's own colours are held aside and eased back. */
function riftSkyTint(on) {
  if (!skyMat || !skyMat.uniforms) return;
  const u = skyMat.uniforms;
  if (on) {
    if (!riftAge.skySaved) {
      riftAge.skySaved = {
        top: u.uTop.value.clone(),
        hor: u.uHor.value.clone(),
        low: u.uLow.value.clone(),
        fog: scene.fog ? scene.fog.color.clone() : null,
      };
    }
    riftAge.skyMix = 1;
    u.uTop.value.copy(RIFT_SKY_TOP);
    u.uHor.value.copy(RIFT_SKY_HOR);
    u.uLow.value.copy(RIFT_SKY_LOW);
    if (scene.fog) scene.fog.color.copy(RIFT_FOG);
  } else if (riftAge.skySaved) {
    u.uTop.value.copy(riftAge.skySaved.top);
    u.uHor.value.copy(riftAge.skySaved.hor);
    u.uLow.value.copy(riftAge.skySaved.low);
    if (scene.fog && riftAge.skySaved.fog) scene.fog.color.copy(riftAge.skySaved.fog);
    riftAge.skySaved = null;
    riftAge.skyMix = 0;
  }
}

/* A rare-or-better rarity for what a tear spills: Rare, Epic or Legendary. */
function riftRollRarity() {
  const r = Math.random();
  if (r > 0.9) return R_LEGENDARY;
  if (r > 0.62) return 3;      // Epic
  return 2;                    // Rare
}

/* Step into a tear: out of another one, with a burst and a cooldown. */
function useRiftTear(tear) {
  if (!tear || !riftAge.active) return false;
  if (state.ended) return false;
  if (!player.alive || player.dropping || player.knocked || player.driving || player.inBus) return false;
  if (state.time < (player.riftCdUntil || 0)) {
    toast('THE RIFT IS STILL SETTLING', 'sub');
    return false;
  }
  const others = riftAge.stormTears.filter((t) => t !== tear && t.open);
  if (!others.length) return false;
  const to = others[Math.floor(Math.random() * others.length)];
  const ox = player.pos.x, oy = player.pos.y, oz = player.pos.z;
  const ny = Math.max(terrainHeight(to.x, to.z), TERRAIN_FLOOR) + 0.12;
  player.pos.set(to.x, ny, to.z);
  // the tear you come out of does not throw you straight back: it stays
  // asleep until you have walked out of it (player.riftSafeTear)
  player.riftSafeTear = to;
  player.vel.set(0, 0, 0);
  player.onGround = true;
  player.yaw = Math.atan2(to.x - tear.x, to.z - tear.z);
  player.riftCdUntil = state.time + ((typeof hasBoon === 'function' && hasBoon('med_rift')) ? RIFT_TEAR_CD * 0.5 : RIFT_TEAR_CD);
  player.noFallUntil = Math.max(player.noFallUntil || 0, state.time + 2.2);
  // the Rift Medallion and its set pay for the arrival, exactly as a gate does
  if (typeof hasBoon === 'function' && hasBoon('med_rift')) {
    player.shield = Math.min(player.maxShield, player.shield + 5);
    player.riftShieldUntil = state.time + 3;
  }
  if (typeof hasSet === 'function' && hasSet('rift')) {
    player.overshield = Math.min(player.maxOvershield, (player.overshield || 0) + 30);
    player.riftSetUntil = state.time + 4;
  }
  if (player.rig) {
    player.rig.group.position.set(to.x, ny, to.z);
    player.rig.group.rotation.set(0, player.yaw + Math.PI, 0);
    player.rig.group.visible = true;
  }
  if (camRig.pos) {
    camRig.pos.x += to.x - ox;
    camRig.pos.y += ny - oy;
    camRig.pos.z += to.z - oz;
    camRig.ready = true;
  }
  if (typeof riftGateBurst === 'function') {
    riftGateBurst(tear.x, tear.y + RIFT_GATE_R, tear.z, 0xc06bff);
    riftGateBurst(to.x, ny + 1.2, to.z, 0x37f6ff);
  }
  sfx('gate');
  return true;
}

/* Once a frame: the event's clock, its tears turning, and anyone who walks in. */
function updateRiftAge(dt) {
  if (!riftAgeIsland()) return;
  // the tears' own light
  for (let i = 0; i < riftAge.stormTears.length; i++) {
    const t = riftAge.stormTears[i];
    t.t += dt;
    const beat = Math.sin(t.t * 1.9 + i);
    if (t.ring) t.ring.material.opacity = 0.9 * (0.8 + 0.2 * beat);
    if (t.veil) t.veil.material.opacity = 0.24 * (0.75 + 0.25 * beat);
    if (t.ring) t.ring.rotation.z += dt * 0.6;
  }
  if (!riftStormLive()) {
    if (riftAge.active) riftStormClose(true);
    return;
  }
  // a gap that has never opened starts its own clock once the first ring closes
  if (!riftAge.started) {
    riftAge.started = 1;
    riftAge.timer = riftStormGap();
    return;
  }
  if (riftAge.active) {
    riftAge.timer -= dt;
    /* The player standing in a tear goes through it — but not the one they
       came out of: a tear stays asleep for whoever just landed on it until
       they have walked out of its ring, so arriving is never a loop. */
    const pSafe = player.riftSafeTear;
    if (pSafe && Math.hypot(player.pos.x - pSafe.x, player.pos.z - pSafe.z) > RIFT_GATE_R + 0.8) {
      player.riftSafeTear = null;
    }
    if (player.alive && !player.dropping && !player.knocked && !player.driving && !player.inBus) {
      for (let i = 0; i < riftAge.stormTears.length; i++) {
        const t = riftAge.stormTears[i];
        if (t === player.riftSafeTear) continue;
        if (Math.hypot(player.pos.x - t.x, player.pos.z - t.z) < RIFT_GATE_R * 0.72) {
          useRiftTear(t);
          break;
        }
      }
    }
    // ... and so does a bot that reaches one
    for (let b = 0; b < bots.length; b++) {
      const bot = bots[b];
      if (!bot.alive || bot.out || bot.dropping || bot.boss || bot.hench) continue;
      const bSafe = bot.riftSafeTear;
      if (bSafe && Math.hypot(bot.pos.x - bSafe.x, bot.pos.z - bSafe.z) > RIFT_GATE_R + 0.8) {
        bot.riftSafeTear = null;
      }
      if (state.time < (bot.riftCdUntil || 0)) continue;
      for (let i = 0; i < riftAge.stormTears.length; i++) {
        const t = riftAge.stormTears[i];
        if (t === bot.riftSafeTear) continue;
        if (Math.hypot(bot.pos.x - t.x, bot.pos.z - t.z) > RIFT_GATE_R * 0.72) continue;
        const others = riftAge.stormTears.filter((o) => o !== t && o.open);
        if (!others.length) break;
        const to = others[Math.floor(Math.random() * others.length)];
        bot.pos.set(to.x, Math.max(terrainHeight(to.x, to.z), TERRAIN_FLOOR) + 0.12, to.z);
        bot.vel.set(0, 0, 0);
        bot.riftCdUntil = state.time + RIFT_TEAR_CD;
        bot.riftSafeTear = to;
        bot.goal = null;
        if (bot.rig) bot.rig.group.position.copy(bot.pos);
        break;
      }
    }
    if (riftAge.timer <= 0) riftStormClose(false);
    return;
  }
  // the gap: count down to the next tear
  riftAge.timer -= dt;
  if (riftAge.timer <= 0) riftStormOpen();
}

/* Laid once a match, after the gates: the zones, the names and the clock. */
function riftAgeSetup() {
  riftStormReset();
  riftZonesSetup();
  riftAge.started = 0;
  riftAge.timer = 0;
}

/* ---- the HUD line: the storm's own clock, in the season's colour ---- */
function drawRiftStormOnMap(ctx, toXY, pxPerM, k) {
  if (!riftAge.active || !riftAge.stormTears.length) return;
  ctx.save();
  for (let i = 0; i < riftAge.stormTears.length; i++) {
    const t = riftAge.stormTears[i];
    const [x, y] = toXY(t.x, t.z);
    const r = Math.max(4, RIFT_GATE_R * pxPerM * 1.4) * k;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.strokeStyle = '#c06bff';
    ctx.lineWidth = 2.2 * k;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, r * 0.42, 0, TAU);
    ctx.fillStyle = 'rgba(192,107,255,.75)';
    ctx.fill();
  }
  ctx.restore();
}

const RIFT_ICON = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round">' +
  '<path d="M20 8c8 10-6 16 2 26s-2 16 4 22"/><path d="M44 8c-8 10 6 16-2 26s2 16-4 22"/>' +
  '<path d="M8 32h10M46 32h10" stroke-width="3" opacity=".7"/></svg>';
