/* =========================================================================
   CAMERA — over-the-shoulder rig that pins the character to one screen spot
   ========================================================================= */
let camFov = 76;
let scopeAmount = 0;
const camRig = {
  pos: new THREE.Vector3(),
  ready: false,
  bobT: 0,
  landDip: 0,
  recoil: 0,
  shake: 0,
};

function shake(a) {
  if (settingOn('motion')) return;   // the calm switch takes the shake out
  camRig.shake = Math.max(camRig.shake, a);
}

function angLerp(a, b, t) {
  const d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return a + d * t;
}

/* Kill cam: the lens leaves your body and settles behind whoever got you, a
   slow push-in on the angle the shot came from. With no killer (the storm, a
   fall, drowning) it holds your last view while the world slows. */
function updateKillCam(dt) {
  const kc = state.killCam;
  if (!kc) return;
  kc.t = (kc.t || 0) + dt;
  scopeAmount = 0;
  camFov = lerp(camFov, 58, 1 - Math.exp(-4 * dt));
  if (Math.abs(camera.fov - camFov) > 0.01) {
    camera.fov = camFov;
    camera.updateProjectionMatrix();
  }
  const b = kc.bot;
  // the lens holds the last good framing if the killer goes down before the
  // card does: an empty sea behind the card is worse than the same shot
  if (b && b.alive && !b.out) {
    if (!kc.lastPos) kc.lastPos = new THREE.Vector3();
    kc.lastPos.copy(b.pos);
    kc.lastYaw = b.yaw;
  }
  const p = kc.lastPos;
  if (!p) return;
  const yaw = kc.lastYaw || 0;
  const ease = 1 - Math.pow(1 - clamp(kc.t / 1.1, 0, 1), 3);
  const back = 7.6 - ease * 2.6;                   // push in as it settles
  const want = new THREE.Vector3(
    p.x - Math.sin(yaw) * back,
    p.y + 2.8 - ease * 1.0,
    p.z - Math.cos(yaw) * back
  );
  const floorY = Math.max(terrainHeight(want.x, want.z), TERRAIN_FLOOR) + 1.5;
  if (want.y < floorY) want.y = floorY;
  // the tide climbs in this build, so the lens also stays clear of the surface:
  // a kill cam under the sea shows nothing but water
  const seaY = waterSurfaceAt(want.x, want.z) + 1.3;
  if (want.y < seaY) want.y = seaY;
  if (!camRig.ready) { camRig.pos.copy(want); camRig.ready = true; }
  else camRig.pos.lerp(want, 1 - Math.exp(-6 * dt));
  camera.position.copy(camRig.pos);
  camera.lookAt(p.x, p.y + 1.5, p.z);
}

/* The friend who is out watches the one still playing: the same shot the kill cam
   holds, kept on the body that is still in it rather than on the one that got
   them. In a team party that is the mate; in a free-for-all it is the host. */
function spectateTarget() {
  // a waiting player is still watching: the reboot clock is not a body in the match
  if (player.alive || (!player.out && !player.rebooting)) return null;
  if (state.phase !== 'play' && state.phase !== 'drop') return null;
  if (isDuos()) return mateOf();
  if (!state.partyDuo) return null;
  if (state.netGuest) {
    return net.hostAlive ? { pos: net.hostPos, yaw: net.hostYaw || 0 } : null;
  }
  const m = bots[0];
  return (m && m.remote && m.alive && !m.out) ? m : null;
}

function updateSpectateCam(dt, m) {
  scopeAmount = 0;
  camFov = lerp(camFov, 62, 1 - Math.exp(-4 * dt));
  if (Math.abs(camera.fov - camFov) > 0.01) {
    camera.fov = camFov;
    camera.updateProjectionMatrix();
  }
  const yaw = m.yaw || 0;
  const want = new THREE.Vector3(
    m.pos.x - Math.sin(yaw) * 6.4,
    m.pos.y + 3.2,
    m.pos.z - Math.cos(yaw) * 6.4
  );
  const floorY = Math.max(terrainHeight(want.x, want.z), TERRAIN_FLOOR) + 1.5;
  if (want.y < floorY) want.y = floorY;
  // the tide climbs in this build, so the lens also stays clear of the surface
  const seaY = waterSurfaceAt(want.x, want.z) + 1.3;
  if (want.y < seaY) want.y = seaY;
  if (!camRig.ready) { camRig.pos.copy(want); camRig.ready = true; }
  else camRig.pos.lerp(want, 1 - Math.exp(-5 * dt));
  camera.position.copy(camRig.pos);
  camera.lookAt(m.pos.x, m.pos.y + 1.4, m.pos.z);
}

function updateCamera(dt) {
  if (spaceWorld.active) { updateSpaceCamera(dt); return; }
  // photo mode composes its own free camera (54-photo-mode.js)
  if (typeof photoModeOn === 'function' && photoModeOn()) return;
  // the Infinite Royale transition films its own shots (48-…): the match's
  // shoulder rig stands down for the beats rather than fighting the cut
  if (typeof irHoldsBody === 'function' && irHoldsBody()) return;
  // VR on foot: the headset is the eye and the controllers are the hands
  // (62-webxr.js); every other view below is the flat camera the headset rides
  if (typeof vrPresenting === 'function' && vrPresenting() &&
      typeof vrOnFoot === 'function' && vrOnFoot()) {
    updateVrCamera(dt);
    return;
  }
  fpSyncViewClass(firstPersonActive());
  if (state.killCam) {
    // the death card gets its beat first, then the lens lets go of whoever got
    // you and follows the one still in it instead
    updateKillCam(dt);
    if (state.killCam.t < 2.2 || !spectateTarget()) return;
    state.killCam = null;
  }
  // a friend who is out watches the one still in it, in any party
  const watched = spectateTarget();
  if (watched) { updateSpectateCam(dt, watched); return; }
  // FIRST PERSON: no boom, no shoulder — the eye. Battle Royale and Duos only.
  if (firstPersonActive()) { updateFirstPersonCamera(dt); return; }
  if (player.inBus) { updateBusCamera(dt); return; }
  if (player.driving) { updateVehicleCamera(dt); return; }
  const aspect = camera.aspect || (window.innerWidth / Math.max(1, window.innerHeight));
  const specMate = (!player.alive && player.out && isDuos()) ? mateOf() : null;
  const viewPos = specMate ? specMate.pos : player.pos;
  const viewYaw = specMate ? specMate.yaw : player.yaw;
  const ads = (!specMate && aimDown && !player.using) ? 1 : 0;
  const dropping = specMate ? false : player.dropping;
  const item = currentItem();

  // ---- target view ------------------------------------------------------
  let adsFov = 62;
  if (ads && item && item.kind === 'weapon') {
    const wd = gunStats(item);
    if (wd && wd.scopedFov) adsFov = wd.scopedFov;
  }
  let fov = lerp(76, adsFov, ads);
  if (dropping) fov = 84;

  const speed2d = specMate ? 0 : Math.hypot(player.vel.x, player.vel.z);
  fov += clamp((speed2d - 6.5) / 2.5, 0, 1) * 3;

  const pitch = clamp((specMate ? 0.04 : player.pitch) + camRig.recoil, -1.3, 1.1);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const yaw = viewYaw;

  const fwd = new THREE.Vector3(Math.sin(yaw) * cp, sp, Math.cos(yaw) * cp);
  const right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
  const up = new THREE.Vector3().crossVectors(right, fwd);

  // ---- scope blend -------------------------------------------------------
  const scopedNow = !!(!dropping && ads && item && item.kind === 'weapon' && gunStats(item).scoped);
  scopeAmount = lerp(scopeAmount, scopedNow ? 1 : 0, 1 - Math.exp(-14 * dt));
  if (scopeLabelEl && scopedNow) {
    const wNow = gunStats(item);
    scopeLabelEl.textContent = wNow.scope === 'reddot'
      ? 'RED DOT · ' + (wNow.zoom || '2X')
      : wNow.scope === 'chevron'
        ? (wNow.zoom || '2X') + ' CHEVRON'
        : wNow.scope === 'marksman'
          ? (wNow.zoom || '4X') + ' MARKSMAN'
          : (wNow.zoom || '8X') + ' SCOPE';
  }

  // ---- rig shape: character pinned to a fixed fraction of the screen ----
  let dist = dropping ? 6.4 : lerp(4.3, 2.4, ads);
  const tanV = Math.tan((fov * 0.5) * Math.PI / 180);
  const ndcX = Math.abs((dropping ? 0.5 : 0.37) * 2 - 1);
  const ndcY = Math.abs(1 - (dropping ? 0.6 : 0.635) * 2);
  let shoulder = dist * ndcX * tanV * aspect;
  let upOff = dist * ndcY * tanV;
  if (scopeAmount > 0.01) {
    dist = lerp(dist, 0.85, scopeAmount);
    shoulder = lerp(shoulder, 0.2, scopeAmount);
    upOff = lerp(upOff, 0.12, scopeAmount);
  }

  const head = new THREE.Vector3(viewPos.x, viewPos.y + 1.5, viewPos.z);
  const wanted = head.clone()
    .addScaledVector(fwd, -dist)
    .addScaledVector(right, shoulder)
    .addScaledVector(up, upOff);

  // ---- pull the camera in against geometry ------------------------------
  const toCam = wanted.clone().sub(head);
  const wantLen = toCam.length();
  const dirCam = toCam.clone().normalize();
  let maxLen = wantLen;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.dead) continue;
    const t = rayBox(head, dirCam, c);
    if (t > 0.3 && t < maxLen) maxLen = t;
  }
  maxLen = Math.max(1.0, maxLen - 0.35);
  const target = head.clone().addScaledVector(dirCam, Math.min(wantLen, maxLen));

  const floorY = Math.max(terrainHeight(target.x, target.z), TERRAIN_FLOOR) + 0.7;
  if (target.y < floorY) target.y = floorY;

  // ---- smooth follow (supple, still never clips through walls) ----------
  if (!camRig.ready) {
    camRig.pos.copy(target);
    camRig.ready = true;
  } else {
    camRig.pos.lerp(target, 1 - Math.exp(-16 * dt));
  }

  const fromHead = camRig.pos.clone().sub(head);
  if (fromHead.length() > maxLen) {
    camRig.pos.copy(head.clone().addScaledVector(fromHead.normalize(), maxLen));
  }
  const camFloor = Math.max(terrainHeight(camRig.pos.x, camRig.pos.z), TERRAIN_FLOOR) + 0.6;
  if (camRig.pos.y < camFloor) camRig.pos.y = camFloor;

  // ---- head bob / breathing / landing dip -------------------------------
  const bobAmt = (player.onGround && !dropping) ? clamp(speed2d / 8.8, 0, 1) : 0;
  camRig.bobT += dt * (6.5 + speed2d * 1.2);
  const bobY = (Math.sin(camRig.bobT * 2) * 0.03 + Math.sin(camRig.bobT) * 0.008) * bobAmt;
  const bobX = Math.sin(camRig.bobT) * 0.045 * bobAmt;
  const breathe = Math.sin(state.time * 1.6) * 0.006;
  camRig.landDip = Math.max(0, camRig.landDip - dt * 2.4);
  // Slice 2 · the slide dips the camera low and a dash adds a quick FOV kick,
  // which camFov consumers (camera.fov = camFov) pick up every frame — so both
  // reads in run+ in the sneak, on a foot moving or not.
  const slideDip = player.slidingUntil > state.time ? 0.16 : 0;
  const dip = Math.max(camRig.landDip * camRig.landDip * 1.1, slideDip);
  if (player.dashingUntil > state.time) camFov = 82;
  else if (camFov === 82) camFov = 76;

  camera.position.copy(camRig.pos)
    .addScaledVector(up, bobY + breathe - dip)
    .addScaledVector(right, bobX);

  if (camRig.shake > 0.001) {
    camera.position.x += rand(-1, 1) * camRig.shake;
    camera.position.y += rand(-1, 1) * camRig.shake;
    camera.position.z += rand(-1, 1) * camRig.shake;
    camRig.shake *= Math.exp(-7 * dt);
  }

  // ---- orientation: exactly the aim direction, no roll ------------------
  const basis = new THREE.Matrix4().makeBasis(right, up, fwd.clone().negate());
  camera.quaternion.setFromRotationMatrix(basis);

  // ---- fov --------------------------------------------------------------
  camFov = lerp(camFov, fov, 1 - Math.exp(-9 * dt));
  if (Math.abs(camera.fov - camFov) > 0.01) {
    camera.fov = camFov;
    camera.updateProjectionMatrix();
  }

  // ---- recoil recovery --------------------------------------------------
  camRig.recoil *= Math.exp(-8 * dt);
  if (Math.abs(camRig.recoil) < 0.0003) camRig.recoil = 0;
}

/* ---------------- crosshair bloom / scope overlay ---------------- */
const crosshairEl = document.getElementById('crosshair');
const scopeEl = document.getElementById('scope');
const scopeLabelEl = document.getElementById('scopeLabel');
let crosshairGap = 8;

function updateCrosshair(dt) {
  if (!crosshairEl) return;

  if (scopeEl) {
    const held = currentItem();
    const sc = (held && held.kind === 'weapon' && WEAPONS[held.type].scope) || '';
    if (sc) scopeEl.dataset.scope = sc;
    scopeEl.style.opacity = String(clamp(scopeAmount, 0, 1).toFixed(2));
    scopeEl.classList.toggle('hide', scopeAmount < 0.03);
  }
  /* First person: aiming down the sights is the reticle — the notch and the
     post are the sight picture, and a floating crosshair drawn over them covers
     the one thing the eye is lining up through. Third person keeps its
     crosshair, aimed or not. */
  const fpAds = firstPersonActive() && aimDown && !player.using;
  crosshairEl.style.opacity = (player.alive && scopeAmount < 0.5 && !fpAds) ? '0.95' : '0';

  const it = currentItem();
  let gapPx = 6;
  if (it && it.kind === 'weapon') {
    const w = WEAPONS[it.type];
    player.bloom = Math.max(0, (player.bloom || 0) - w.spread * 3.4 * dt);
    const spr = currentSpread(w);
    const fovRad = (camera.fov || 76) * Math.PI / 180;
    gapPx = (spr / Math.tan(fovRad / 2)) * (window.innerHeight / 2);
  } else {
    player.bloom = 0;
  }
  const targetGap = clamp(gapPx, 1.5, 74);
  const rate = targetGap > crosshairGap ? 46 : 14;
  crosshairGap = lerp(crosshairGap, targetGap, 1 - Math.exp(-rate * dt));
  const g = clamp(crosshairGap, 1.5, 46);
  crosshairEl.style.setProperty('--gap', g.toFixed(1) + 'px');
  crosshairEl.style.setProperty('--dot', (g > 15 ? 0 : 1).toFixed(2));
  crosshairEl.classList.toggle('ads', !!aimDown);

  const held = currentItem();
  const shotgun = !!(held && held.kind === 'weapon' && WEAPONS[held.type].pellets > 1);
  crosshairEl.classList.toggle('shotgun', shotgun);
  if (shotgun) crosshairEl.style.setProperty('--pel', (g * 1.05 + 6).toFixed(1) + 'px');

  let grapIn = false;
  const grappling = !!(held && held.kind === 'grappler');
  if (grappling) {
    const o = aimOrigin(new THREE.Vector3());
    const d = aimDir(new THREE.Vector3());
    const gh = hitTest(o, d, GRAPPLER_RANGE, null, player.team);
    grapIn = gh.kind !== 'none';
  }
  crosshairEl.classList.toggle('grapIn', grapIn);
  crosshairEl.classList.toggle('grapOut', grappling && !grapIn);
}

