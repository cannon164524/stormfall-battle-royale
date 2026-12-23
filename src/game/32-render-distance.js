/* =========================================================================
   RENDER DISTANCE
   ========================================================================= */
/* The page build draws less of the island: 105 m instead of 140 m, which is
   where a Chromebook's frame budget goes furthest. Bots, props and loot all
   read this same number. */
const RENDER_DIST = PAGE_BUILD ? 105 : 140;
let rdAccum = 0;

function updateRenderDistance(dt) {
  const menu = state.phase === 'menu';
  const center = menu ? camera.position : player.pos;
  /* VR draws every frame twice, one per eye, at the headset's own resolution,
     so the headset keeps less of the island in view than a monitor does — and
     the lobby, whose camera looks at the whole 520 m island, keeps far less
     (62-webxr.js owns both numbers: vrDrawScale widens as frames land). */
  const headset = typeof vrPresenting === 'function' && vrPresenting();
  const R = menu
    ? (typeof vrMenuDistance === 'function' ? vrMenuDistance() : 520)
    : (headset ? RENDER_DIST * vrDrawScale() : RENDER_DIST);

  scene.fog.near = menu ? 300 : (mapTheme() === 'future' ? R * 0.62 : R * 4);
  scene.fog.far = menu ? 950 : (mapTheme() === 'future' ? R * 1.12 : R * 9);

  rdAccum += dt;
  if (rdAccum < 0.12) return;
  rdAccum = 0;

  for (let i = 0; i < renderNodes.length; i++) {
    const n = renderNodes[i];
    const dx = n.cx - center.x, dz = n.cz - center.z;
    const lim = R + n.r;
    n.obj.visible = (dx * dx + dz * dz) <= lim * lim;
  }

  // A bot is a rig of a few dozen meshes: the page build draws them closer in
  // (62% of its draw distance) so a screen full of fighters does not turn into
  // a thousand draw calls. A headset pulls them in the same way.
  const botR = R * (PAGE_BUILD ? 0.62 : (headset ? 0.72 : 0.85));
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.rig) continue;
    const dx = b.pos.x - center.x, dz = b.pos.z - center.z;
    b.rig.group.visible = b.alive && (dx * dx + dz * dz) <= botR * botR;
  }

  const lootR = R * (headset ? 0.52 : 0.6);
  for (let i = 0; i < loot.length; i++) {
    const l = loot[i];
    if (l.dead) continue;
    const dx = l.x - center.x, dz = l.z - center.z;
    l.mesh.visible = (dx * dx + dz * dz) <= lootR * lootR;
  }

  for (let i = 0; i < corpses.length; i++) {
    const c = corpses[i];
    const dx = c.g.position.x - center.x, dz = c.g.position.z - center.z;
    c.g.visible = (dx * dx + dz * dz) <= R * R;
  }
}

function updateLootVisuals(dt) {
  for (let i = loot.length - 1; i >= 0; i--) {
    const l = loot[i];
    if (l.dead) { loot.splice(i, 1); continue; }
    l.t += dt;
    l.age += dt;
    const left = l.life - l.age;
    if (left <= 0) {
      l.dead = true;
      if (l.mesh.parent) l.mesh.parent.remove(l.mesh);
      disposeTree(l.mesh);
      loot.splice(i, 1);
      continue;
    }
    l.box.rotation.y += dt * 1.4;
    l.box.position.y = 0.45 + Math.sin(l.t * 2.4) * 0.12;
    const fade = left < 6 ? Math.max(0, left / 6) : 1;
    if (fade < 1) {
      l.mesh.scale.setScalar(0.6 + fade * 0.4);
      l.mesh.position.y = l.y - (1 - fade) * 0.6;
    }
    if (l.special) {
      const pulse = 0.5 + Math.sin(l.t * 3.2) * 0.5;
      if (l.ring) l.ring.material.opacity = (0.45 + pulse * 0.35) * fade;
      if (l.beam) l.beam.material.opacity = (0.22 + pulse * 0.24) * fade;
      if (l.halo) l.halo.material.opacity = (0.08 + pulse * 0.2) * fade;
    } else {
      if (l.ring) l.ring.material.opacity = (0.32 + Math.sin(l.t * 2.4) * 0.18) * fade;
      if (l.beam) l.beam.material.opacity = 0.2 * fade;
    }
  }
}

function autoPickup() {
  if (!player.alive || player.dropping || player.knocked) return;
  for (let i = loot.length - 1; i >= 0; i--) {
    const l = loot[i];
    if (l.dead || (l.item.kind !== 'ammo' && l.item.kind !== 'gold')) continue;
    if (Math.hypot(l.x - player.pos.x, l.z - player.pos.z) < 3.2 && Math.abs(l.y - player.pos.y) < 2.5) {
      pickupLoot(l);
    }
  }
}

function handleCombatInput() {
  if (!player.alive || player.dropping || player.knocked || (player.driving && !player.rider) || player.inBus ||
      invOpen || vendOpen) { input.fireJust = false; return; }
  // Staggered in the GULAG: a single-shot gun is down until the head clears,
  // but an automatic stays in the hands — it just sprays wild.
  if (state.time < (player.stunUntil || 0)) {
    const held = currentItem();
    if (!held || held.kind !== 'weapon' || !WEAPONS[held.type].auto) {
      input.fireJust = false; return;
    }
  }
  if (buildState.active) {
    if (input.fireJust) placeBuild();
  } else if (!player.using) {
    const it = currentItem();
    if (it && it.kind === 'weapon') {
      const auto = WEAPONS[it.type].auto;
      if (auto ? input.fire : input.fireJust) playerFire();
    } else if (!it && isFortnite()) {
      // FORTNITE: empty hands are the pickaxe, and the pickaxe is what takes
      // the island's wood, brick and metal (61-fortnite.js)
      if (input.fire || input.fireJust) fnPickaxeSwing();
    } else if (it && it.kind === 'heal') {
      if (input.fireJust) startUse();
    } else if (it && it.kind === 'grenade') {
      if (input.fireJust) throwGrenade();
    } else if (it && it.kind === 'rod') {
      if (input.fireJust) fishingFire();
    } else if (it && it.kind === 'grappler') {
      if (input.fireJust) grappleFire();
    } else if (it && it.kind === 'sprite') {
      if (input.fireJust) equipBackSprite();
    } else if (it && it.kind === 'lantern') {
      // the Rift Age's lantern: plant a tear, then come back through it
      // (60-rift-gear.js)
      if (input.fireJust && typeof riftLanternUse === 'function') riftLanternUse();
    }
  }
  input.fireJust = false;
}

function updateSun() {
  const v = (!player.alive && player.out && isDuos()) ? (mateOf() || player) : player;
  sun.position.set(v.pos.x + SUN_OFFSET.x, v.pos.y + SUN_OFFSET.y, v.pos.z + SUN_OFFSET.z);
  sun.target.position.set(v.pos.x, v.pos.y, v.pos.z);
  sun.target.updateMatrixWorld();
  if (skyMesh) skyMesh.position.copy(camera.position);
}

let menuT = 0;
function updateMenuCamera(dt) {
  // The match's camera is what puts the view model away, and it does not run
  // here: without this the gun stayed drawn over the lobby after every match.
  fpSyncViewClass(false);
  /* In a headset the lobby camera is the player's view, not a backdrop: an
     orbit under your eyes is the one thing guaranteed to make someone put the
     controllers down. The island holds still while VR presents (62-webxr.js
     draws the lobby panel itself). */
  const held = typeof vrPresenting === 'function' && vrPresenting();
  if (!held) menuT += dt * 0.05;
  const r = 245;
  camera.position.set(Math.cos(menuT) * r, 105 + Math.sin(menuT * 0.8) * 16, Math.sin(menuT) * r);
  camera.lookAt(0, 16, 0);
  if (Math.abs(camera.fov - 62) > 0.01) {
    camera.fov = 62;
    camera.updateProjectionMatrix();
  }
  if (skyMesh) skyMesh.position.copy(camera.position);
  sun.position.set(SUN_OFFSET.x, SUN_OFFSET.y, SUN_OFFSET.z);
  sun.target.position.set(0, 0, 0);
  sun.target.updateMatrixWorld();
}

function animate(now, frame) {
  const dtRaw = (now - lastT) / 1000;
  lastT = now;
  const dtBase = clamp(isFinite(dtRaw) ? dtRaw : 0.016, 0, 0.05);
  const dt = dtBase * (state.timeScale || 1);
  // the kill cam holds its slow speed for a moment before the world runs again
  if (state.timeScale < 1) {
    const ramp = (state.killCam && state.killCam.t < 1.9) ? 0 : dtBase * 0.5;
    state.timeScale = Math.min(1, state.timeScale + ramp);
  }
  // VR: the hands, the aim and the controller buttons, before the match steps
  if (typeof vrBeforeFrame === 'function') vrBeforeFrame(dt, frame);

  /* Adaptive resolution: only ever drops, and never during the first seconds
     while the world is still settling. Re-sizing the drawing buffer is
     expensive, so doing it both ways made the frame time worse, not better.
     The page build reacts in a second but trims only a little at a time —
     0.045 of the pixel ratio, four times at most, down to 0.62 — because a
     blocky image is not the trade it is making: the lighter world it draws
     and the slower HUD are what buy the frames. The exe keeps its bigger
     steps and its 0.6 floor. */
  qualityAcc += dtBase;
  qualityFrames++;
  const qWindow = PAGE_BUILD ? 1 : 3;
  const qTarget = PAGE_BUILD ? 55 : 50;
  const qStep = PAGE_BUILD ? 0.045 : 0.15;
  const qDrops = PAGE_BUILD ? 4 : 3;
  if (qualityAcc >= qWindow) {
    const fps = qualityFrames / qualityAcc;
    qualityAcc = 0;
    qualityFrames = 0;
    if (!document.hidden && state.phase !== 'menu' && state.time > 4 &&
        !(typeof vrPresenting === 'function' && vrPresenting()) &&
        fps < qTarget && pixelScale > MIN_PIXEL_SCALE && qualityDrops < qDrops) {
      pixelScale = Math.max(MIN_PIXEL_SCALE, pixelScale - qStep);
      qualityDrops++;
      applyGraphics();
    }
  }

  if (state.phase === 'menu') {
    updateMenuCamera(dt);
    updateRenderDistance(dt);
    updateLootVisuals(dt);
    updateFX(dt);
    updateLava(dt);
    updateAntiCheat(dtBase);
    renderView();
    return;
  }

  // The fitting picker holds the match: nothing steps while the card is up, so
  // choosing a fitting is not done with a bot shooting at you.
  if (fitPickerOpen) {
    updateHUD();
    renderView();
    return;
  }

  state.time += dt;
  /* VR: the page's DOM HUD is not drawn in a headset (body.vr-mode hides it;
     the HUD in the eye is the canvas panel in 62-webxr.js), so its DOM passes
     — nameplates, the last-foe markers, the crosshair, damage numbers and the
     minimap canvas — are left out and the HUD itself is repainted slower. */
  const headset = typeof vrPresenting === 'function' && vrPresenting();

  // THE GULAG: the room is its own small fight, so the island's own updates sit
  // this frame out while it runs
  if (gulag.active) {
    updateGulag(dt);
    updateEmote(dt);
    if (bigMap.open) closeBigMap();
    updatePlayer(dt);
    if (gulag.phase === 'fight') handleCombatInput();
    else input.fireJust = false;
    updateCamera(dt);
    if (!headset) updateNameplates();
    updateFX(dt);
    if (!headset) updateDamageNumbers();
    updateCorpses(dt);
    if (!headset) updateCrosshair(dt);
    updateSun();
    updateHUD();
    renderView();
    return;
  }

  if (state.phase === 'staging' && state.time >= state.stageEnd) startBus();
  if (bus) updateBus(dt);
  if (state.phase === 'drop' && !player.dropping) state.phase = 'play';

  /* PHOTO MODE holds the whole match: nothing steps while the frame is being
     composed, so a frozen eruption or a body in the air is still there when the
     card comes down. Only the free camera moves (54-photo-mode.js). */
  if (photoModeOn()) {
    updatePhotoMode(dtBase);
    // the nameplates and the world's own distance pass do not run, so what the
    // lens sees is what the frame gets
    renderView();
    return;
  }

  // the emote wheel and the body's emote: before the body moves, so a key held
  // down this frame takes the pose off before the legs answer it
  updateEmote(dt);
  updatePlayer(dt);
  if (player.gulagDrop && player.onGround) gulagLanded();
  updateSpaceCine(dt);
  updateKnock(dt);
  updateCamera(dt);
  if (!headset) updateNameplates();
  if (!headset) updateLastFoe();
  updateRenderDistance(dt);
  // The reticle writes CSS every update, which forces a style pass; 30 Hz is
  // plenty and leaves the frame to the world.
  chAcc += dt;
  if (chAcc >= 0.033) {
    if (!headset) updateCrosshair(chAcc);
    chAcc = 0;
  }
  if (state.netGuest) {
    updateGuestBots(dt);
  } else {
    /* Bots think in staggered slices: half of them a frame on the exe, a third
       of them a frame on the page build, with the step passed in so their
       timers stay honest. A Chromebook's CPU is sharing one core with the
       canvas, so the page gives the brains notice. */
    const botStep = PAGE_BUILD ? 3 : 2;
    botPhase = (botPhase + 1) % botStep;
    for (let i = botPhase; i < bots.length; i += botStep) {
      const b = bots[i];
      if (state.phase === 'staging') continue;                                // still loading in
      if (b.releaseAt !== undefined && state.time < b.releaseAt) continue;    // still on the bus
      updateBot(b, dt * botStep);
    }
  }
  updateShieldRegen(dt);
  updateNet(dt);
  // the storm waits for the field: it does not tick while the lobby fills or the bus flies
  if (state.phase !== 'staging' && state.phase !== 'bus') updateStorm(dt);
  // a normal full match is invaded halfway through: the seed says when, and
  // both screens of a party reach it on the same clock
  updateInfiniteInvasion();
  updateGunRoll(dt);
  updateTide(dt);
  updateSeaMotion(dt);
  updateBreath(dt);
  updateAnomaly(dt);
  updateVehicles(dt);
  updateIslandLife(dt);
  updateLava(dt);
  // the volcano: the eruption's cycle, its flows, bombs, ash, vents and the
  // Emberwing (47-caldera.js)
  updateCaldera(dt);
  // the rift gates: their light, the storm that closes them, and the flashes
  // a step leaves behind (49-rift-gates.js)
  updateRiftGates(dt);
  // the Rift Age: the portal zones and the Rift Storm that tears the sky open
  // (56-rift-age.js)
  updateRiftAge(dt);
  // Rift Rush's own route, and the summit beacon (57-rift-rush.js)
  updateRiftRush(dt);
  // the Riftkeeper's ground at THE RIFTMOUTH (59-riftkeeper.js)
  updateRiftkeeper(dt);
  // the kill leader's crown, standing over whoever holds it (52-kill-leader.js)
  updateKillLeader(dt);
  // the ash flats' wildlife: crabs and hens foraging, fleeing, scattering
  // (53-wildlife.js)
  updateWildlife(dt);
  // the town squares' launch pads: a body on foot over one is thrown
  // (55-launch-pads.js)
  updateLaunchPads(dt);
  // the Rift Age's gear: steam clouds, ember mines, the lantern and the cart
  // (60-rift-gear.js)
  updateRiftGear(dt);
  // the Sandbox Director's own frame: its performance readout (58-…)
  updateDirector(dtBase);
  updateAimLock(dt);
  updateLockMark();
  updateBossBars();
  updateChests(dt);
  updatePendingDrops(dt);
  updateGrenades(dt);
  updatePocketEffects(dt);
  updateRespawns();
  updateLootVisuals(dt);
  updateExtractSites(dt);
  updateFX(dt);
  if (!headset) updateDamageNumbers();
  updateCorpses(dt);
  updateSun();
  handleCombatInput();
  autoPickup();
  updateBuildGhost();
  hudAcc += dt;
  /* The HUD writes a pile of DOM every tick, which is CPU time a Chromebook
     would rather give the canvas: the page build repaints it 12 times a
     second instead of 20, and VR — whose HUD is the panel in the headset —
     six times a second, because its HUD is not on screen at all. */
  if (hudAcc >= (headset ? 0.15 : (PAGE_BUILD ? 0.08 : 0.05))) {
    hudAcc = 0;
    updateTourPlacement();
    updateRankPlacement();
    updateHUD();
    /* the minimap is a 256 px canvas redrawn by hand, and it is the most
       expensive thing the HUD does. The page build gives it every third tick:
       at four frames a second an arrow does not read any slower. */
    mapAcc++;
    if (!headset && (!PAGE_BUILD || (mapAcc % 3) === 0)) drawMinimap();
  }
  // the frame chip, twice a second, only while it is switched on
  fpsClock += dt;
  fpsFrames++;
  if (fpsClock >= 0.5) {
    const chip = document.getElementById('fpsTag');
    if (chip && !chip.classList.contains('hide')) {
      chip.textContent = Math.round(fpsFrames / fpsClock) + ' FPS';
    }
    fpsClock = 0;
    fpsFrames = 0;
  }
  updateAntiCheat(dtBase);

  if (state.phase === 'play' && !player.alive && !state.ended && !playerWaiting()) {
    endMatch(false, player.lastHitBy || 'The Storm');
  }

  updateNetLink();
  /* The Infinite Royale transition's own beat (48-…): the pink rim light of the
     banner and the daylight it swings the storm over to, then the landing's
     aurora. Both read the real frame time, not the win's slow-motion clock, or
     the beats would take three times the lengths IR_CINE gives them — and both
     come after every other light in the frame, so the ash storm's dimming
     cannot overwrite the daylight on the way out. */
  updateIRCine(dtBase);
  updateIRAurora(dtBase);
  renderView();
}

window.addEventListener('resize', () => {
  // the XR session owns the drawing buffer while presenting; the flat layout
  // is laid back on session end (applyGraphics in 28-profile)
  if (typeof vrPresenting === 'function' && vrPresenting()) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

