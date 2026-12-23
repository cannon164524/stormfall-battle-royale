/* =========================================================================
   WEBXR — VR with motion controllers (Meta Quest 3 Touch Plus layout)
   ========================================================================= */
/* Stormfall in VR runs in a Chromium browser that speaks WebXR: Chrome or Edge
   on Windows through OpenXR (SteamVR or Meta Quest Link), or the Quest Browser
   on a Quest 3 itself. The exe is an Electron window with no OpenXR, so the
   exe's Settings and the launcher open this same page in the browser at
   ?vr=1, on the loopback server the exe already serves the game from.

   The match is played with the controllers in your hands. The right hand aims
   and fires: every round, grenade, pocket item, melee swing and grapple leaves
   along the controller's pointing ray (aimOrigin / aimDir, read by 13-combat,
   15-grenades and 24-camera), and the weapon model rides that hand —
   fpView.root is hung on the right hand's ray space, the view-space sight
   ring is hidden, and the muzzle flash and the recoil kick are the gun's own.
   The left stick moves, relative to where you look; the right stick snaps the
   view 30 degrees at a time. The lobby, DEPLOY, the first/third card, What's
   New and the end cards are not drawn in a headset: they stay on the monitor
   and are clicked there, and the screen mirrors the headset.

   Touch Plus layout (xr-standard): buttons[0] trigger, [1] grip, [3]
   thumbstick press, [4] A / X, [5] B / Y; the stick is axes[2] / axes[3].
   Right trigger fires, right grip is steady aim, right A jumps, right B
   reloads, right stick turns and its press cycles the slot; left grip
   sprints, left trigger uses the pocket item, left X interacts, left Y
   heals, left stick press toggles build mode.

   Three's WebXRManager drives the frame loop itself once a session starts
   (renderer.setAnimationLoop, set in 37-boot), and puts the headset pose on
   the app's camera through the camera's parent at render time — so
   renderView() puts the camera under the rig for the render only, and the
   camera goes back into the scene with the head's world pose right after.
   Everything else in the game (the eye for first person, the body hidden,
   the gun muzzle for a tracer) reads the camera and fpView exactly as the
   flat first person did. */

const VR_CARD_QUERY = /[?&]vr\b/.test(location.search);
const VR_SNAP = Math.PI / 6;          // 30 degrees a flick
const VR_HUD_W = 0.56;                // the in-headset panel, in metres across
/* 'local' (the seated fallback, where the floor is not offered) puts the
   reference space origin at the head, not at the feet: the rig then sits an
   eye's height above player.pos, the same height the flat eye uses. */
const VR_EYE = typeof EYE === 'number' ? EYE : 1.58;

const webxr = {
  present: false,                     // a session is running
  starting: false,                    // requestSession is in flight
  supported: null,                    // true / false / null (not asked yet)
  checked: false,
  error: '',
  lastErr: '',                        // the last frame error, if one was caught
  floor: true,                        // 'local-floor' granted (false: 'local')
  cardOpen: VR_CARD_QUERY,            // the ?vr=1 card is up
  session: null,
  frame: null,
  rig: null,                          // the XR reference space: at the body, or the flat camera
  right: null,                        // the right hand's ray space (the gun lives here)
  leftSrc: null,
  rightSrc: null,
  prev: {},                           // last button/axis state, for the edges
  snapLatch: false,
  footFrame: false,                   // updateVrCamera ran this frame
  wasFoot: false,
  wasGulag: false,
  bodyYaw: 0,                         // the rig's yaw: snap turn turns this
  headPos: new THREE.Vector3(),
  headQuat: new THREE.Quaternion(),
  aim: { active: false, origin: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1) },
  mA: new THREE.Matrix4(),
  mB: new THREE.Matrix4(),
  mC: new THREE.Matrix4(),
  vP: new THREE.Vector3(),
  vQ: new THREE.Quaternion(),
  euler: new THREE.Euler(0, 0, 0, 'YXZ'),
  hud: null,
  hudT: 0,
};

/* A session is presenting, on this page, in this frame. */
function vrPresenting() {
  return !!(renderer && renderer.xr && renderer.xr.isPresenting);
}

/* VR is played on your own feet: any mode, in the same places the flat first
   person puts the eye — and in the gulag, which is played from the eye too.
   The menu, the bus, the cars, the kill cam, the space room and the lobby's
   own camera are the flat cameras, and the headset rides them. */
function vrOnFoot() {
  if (!vrPresenting()) return false;
  if (state.phase !== 'play' && state.phase !== 'drop') return false;
  if (!player.alive || player.out || player.knocked) return false;
  if (state.ended || state.killCam || spaceWorld.active) return false;
  if (player.driving && !player.rider) return false;
  if (player.inBus) return false;
  if (typeof irHoldsBody === 'function' && irHoldsBody()) return false;
  if (typeof photoModeOn === 'function' && photoModeOn()) return false;
  return true;
}

/* Where the shot leaves and which way it goes: the right hand's ray while VR
   is presenting, the lens otherwise — the flat game reads exactly what it
   always did. */
function aimOrigin(out) {
  if (vrPresenting() && webxr.aim.active) return out.copy(webxr.aim.origin);
  return out.copy(camera.position);
}

function aimDir(out) {
  if (vrPresenting() && webxr.aim.active) return out.copy(webxr.aim.dir);
  return camera.getWorldDirection(out);
}

/* ---------------- the rig and the hands ---------------- */

function vrEnsureRig() {
  if (webxr.rig) return;
  webxr.rig = new THREE.Group();
  webxr.rig.name = 'xrRig';
}

/* The rig is the game body: the reference space sits at the player's feet,
   yawed to the body, so the headset stands in the body's own height — or an
   eye's height above the feet in the seated 'local' fallback. */
function vrFloorOff() {
  return webxr.floor ? 0 : VR_EYE;
}

function vrRigToBody() {
  const rig = webxr.rig;
  if (!rig) return;
  rig.position.set(player.pos.x, player.pos.y + vrFloorOff(), player.pos.z);
  webxr.vQ.setFromEuler(webxr.euler.set(0, webxr.bodyYaw, 0));
  rig.quaternion.copy(webxr.vQ);
  rig.updateMatrixWorld(true);
}

function vrFindSources() {
  webxr.leftSrc = null;
  webxr.rightSrc = null;
  const session = webxr.session || (renderer.xr.getSession ? renderer.xr.getSession() : null);
  if (!session || !session.inputSources) return;
  const list = session.inputSources;
  let unnamed = 0;
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if (!s || !s.gamepad) continue;
    if (s.handedness === 'right' && !webxr.rightSrc) webxr.rightSrc = s;
    else if (s.handedness === 'left' && !webxr.leftSrc) webxr.leftSrc = s;
    else if (s.handedness !== 'left' && s.handedness !== 'right') {
      // a runtime that reports no hand: the first pad is the right hand
      if (unnamed === 0 && !webxr.rightSrc) webxr.rightSrc = s;
      else if (!webxr.leftSrc) webxr.leftSrc = s;
      unnamed++;
    }
  }
  if (!webxr.rightSrc && !webxr.leftSrc) {
    // nothing handedness-tagged at all: first gamepad right, second left
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const s = list[i];
      if (!s || !s.gamepad) continue;
      if (n === 0) webxr.rightSrc = s;
      else if (n === 1) webxr.leftSrc = s;
      n++;
    }
  }
}

/* The head and the right hand in world space, for this frame: the head from
   the XR camera's own pose, the hand from the frame's pose for the right
   input source. Both are relative to the reference space, which is the rig. */
function vrUpdatePose() {
  if (!vrPresenting() || !webxr.rig) return;
  const rig = webxr.rig;
  rig.updateMatrixWorld(true);

  const xrCam = renderer.xr.getCamera();
  webxr.mA.multiplyMatrices(rig.matrixWorld, xrCam.matrix);
  webxr.vP.setFromMatrixPosition(webxr.mA);
  webxr.vQ.setFromRotationMatrix(webxr.mA);
  webxr.headPos.copy(webxr.vP);
  webxr.headQuat.copy(webxr.vQ);

  let handM = null;
  const src = webxr.rightSrc;
  const space = renderer.xr.getReferenceSpace ? renderer.xr.getReferenceSpace() : null;
  if (src && src.targetRaySpace && webxr.frame && space) {
    try {
      const pose = webxr.frame.getPose(src.targetRaySpace, space);
      if (pose) {
        webxr.mB.fromArray(pose.transform.matrix);
        webxr.mC.multiplyMatrices(rig.matrixWorld, webxr.mB);
        handM = webxr.mC;
      }
    } catch (e) { handM = null; }
  }

  if (handM && webxr.right) {
    webxr.right.matrixAutoUpdate = false;
    webxr.right.matrix.copy(handM);
    webxr.right.matrixWorldNeedsUpdate = true;
    webxr.right.visible = true;
    webxr.vP.setFromMatrixPosition(handM);
    webxr.vQ.setFromRotationMatrix(handM);
    webxr.aim.origin.copy(webxr.vP);
    webxr.aim.dir.set(0, 0, -1).applyQuaternion(webxr.vQ);
    webxr.aim.active = true;
  } else {
    // no tracked hand (a lone headset, or the hand is out of the headset):
    // the eyes are the aim, straight ahead
    webxr.aim.origin.copy(webxr.headPos);
    webxr.aim.dir.set(0, 0, -1).applyQuaternion(webxr.headQuat);
    webxr.aim.active = true;
    if (webxr.right) webxr.right.visible = false;
  }
}

/* ---------------- controllers ---------------- */

function vrEdge(key, down) {
  const was = !!webxr.prev[key];
  webxr.prev[key] = !!down;
  return !!down && !was;
}

function vrBtn(g, i) {
  const b = g && g.buttons ? g.buttons[i] : null;
  return !!(b && (b.pressed || (b.value || 0) > 0.5));
}

/* The Touch Plus thumbstick is axes[2] / axes[3] (the touchpad's axes[0] /
   axes[1] are placeholders); a runtime that puts it on [0] / [1] is read too. */
function vrStick(g) {
  if (!g || !g.axes || g.axes.length < 2) return { x: 0, y: 0 };
  let x = g.axes.length >= 4 ? (g.axes[2] || 0) : (g.axes[0] || 0);
  let y = g.axes.length >= 4 ? (g.axes[3] || 0) : (g.axes[1] || 0);
  if (g.axes.length >= 4 && x === 0 && y === 0 &&
      ((g.axes[0] || 0) !== 0 || (g.axes[1] || 0) !== 0)) {
    x = g.axes[0] || 0;
    y = g.axes[1] || 0;
  }
  const dz = 0.18;
  const m = Math.hypot(x, y);
  if (m < dz) return { x: 0, y: 0 };
  const k = Math.min(1, (m - dz) / (1 - dz)) / m;
  return { x: x * k, y: y * k };
}

function vrPulse(hand, strength, ms) {
  const src = hand === 'left' ? webxr.leftSrc : webxr.rightSrc;
  const g = src && src.gamepad;
  if (!g) return;
  const acts = g.hapticActuators;
  const act = acts && acts[0];
  if (!act || typeof act.pulse !== 'function') return;
  try {
    const p = act.pulse(strength, ms || 40);
    if (p && typeof p.catch === 'function') p.catch(function () { /* no haptics */ });
  } catch (e) { /* no haptics */ }
}

function vrNextSlot() {
  if (!player.inv) return;
  for (let k = 1; k <= 5; k++) {
    const s = (player.slot + k) % 5;
    if (player.inv[s]) { selectSlot(s); return; }
  }
}

/* The buttons, once a frame. Sticks move and turn; the trigger fires the held
   thing; the grips steady the aim and sprint; the face buttons jump, reload,
   interact, heal, pocket and build. */
function vrReadHands() {
  const lg = webxr.leftSrc && webxr.leftSrc.gamepad;
  const rg = webxr.rightSrc && webxr.rightSrc.gamepad;
  const live = state.phase !== 'menu' && state.phase !== 'over';
  const ls = vrStick(lg);
  const rs = vrStick(rg);

  if (!live) {
    input.fwd = 0;
    input.right = 0;
    input.sprint = false;
    input.fire = false;
    input.jump = false;
    aimDown = false;
    return;
  }

  // the left stick: move where you look
  input.fwd = clamp(-ls.y, -1, 1);
  input.right = clamp(ls.x, -1, 1);
  input.sprint = vrBtn(lg, 1);                 // left grip held: sprint

  // the right stick: a 30 degree snap turn per flick
  if (rs.x > 0.7) {
    if (!webxr.snapLatch) {
      webxr.snapLatch = true;
      webxr.bodyYaw -= VR_SNAP;
    }
  } else if (rs.x < -0.7) {
    if (!webxr.snapLatch) {
      webxr.snapLatch = true;
      webxr.bodyYaw += VR_SNAP;
    }
  } else if (Math.abs(rs.x) < 0.35) {
    webxr.snapLatch = false;
  }

  // the right trigger: fire, and stay firing while it is held
  const fireDown = vrBtn(rg, 0);
  if (vrEdge('fire', fireDown)) {
    input.fireJust = true;
    vrPulse('right', 0.55, 45);
  }
  input.fire = fireDown;

  // the right grip: steady aim (tighter spread, a slower walk)
  aimDown = vrBtn(rg, 1);

  // right A jumps (and mantles), right B reloads
  const jumpDown = vrBtn(rg, 4);
  if (vrEdge('jump', jumpDown)) tryMantle();
  input.jump = jumpDown;
  if (vrEdge('reload', vrBtn(rg, 5))) startReload();

  // left X interacts, left Y heals, left trigger is the pocket item,
  // left stick press toggles build mode
  if (vrEdge('interact', vrBtn(lg, 4))) interact();
  if (vrEdge('heal', vrBtn(lg, 5))) quickHeal();
  if (vrEdge('pocket', vrBtn(lg, 0))) usePocket();
  if (vrEdge('build', vrBtn(lg, 3))) toggleBuild();

  // right stick press: the next gun — or, in build mode, the next piece
  if (vrEdge('swap', vrBtn(rg, 3))) {
    if (buildState.active) {
      const pieces = ['wall', 'floor', 'ramp'];
      const i = pieces.indexOf(buildState.piece);
      buildState.piece = pieces[(i + 1) % pieces.length];
      toast('PLACE ' + buildState.piece.toUpperCase(), 'sub');
      sfx('switch');
    } else {
      vrNextSlot();
    }
  }
}

/* ---------------- the weapon in the right hand ---------------- */

function vrGunUpdate(dt) {
  const v = fpView;
  if (!v.root) return;
  const holding = currentItem();
  const type = player.using ? 'heal' : (holding ? (holding.kind === 'weapon' ? holding.type : holding.kind) : null);
  if (type !== v.type) fpSetType(type);
  // the ring and the post are built for the flat eye: in the hand they would
  // sit in the wrong plane
  v.sights.visible = false;
  v.root.visible = vrOnFoot() && !!type && v.root.parent === webxr.right;

  const kick = v.kick * v.kick * FP_RECOIL;
  const bloomK = v.bloomT > 0 ? v.bloomT / FP_BLOOM_TIME : 0;
  if (v.gun) {
    v.gun.rotation.set(kick * 0.45 + v.bloomY * bloomK, Math.PI - v.bloomX * bloomK, 0);
    v.gun.position.set(0, 0, kick * 0.03);
  }
  // the same clocks the flat view model keeps (updateFirstPersonView)
  v.kick = Math.max(0, v.kick - dt * 7.5);
  v.bloomT = Math.max(0, v.bloomT - dt);
  if (v.flashT > 0) {
    v.flashT = Math.max(0, v.flashT - dt);
    v.flash.material.opacity = v.flashT > 0 ? (v.flashT / 0.055) * 0.95 : 0;
  }
}

/* ---------------- the HUD in the headset ---------------- */

function vrBuildHud() {
  if (webxr.hud) return;
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 128;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(VR_HUD_W, VR_HUD_W * 0.25), mat);
  mesh.position.set(0, -0.30, -0.95);
  mesh.renderOrder = 999;
  mesh.frustumCulled = false;
  mesh.visible = false;
  camera.add(mesh);
  webxr.hud = { cv: cv, ctx: cv.getContext('2d'), tex: tex, mesh: mesh };
}

function vrBar(ctx, x, y, w, h, pct, col) {
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(x, y, w, h);
  if (pct > 0) {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, Math.max(2, w * clamp(pct, 0, 1)), h);
  }
}

function vrAliveCount() {
  let alive = 0;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (b.alive && !b.boss && !b.hench) alive++;
  }
  if (state.netGuest && net.connected && net.hostAlive) alive++;
  if (player.alive) alive++;
  return alive;
}

function vrPaintHud() {
  const h = webxr.hud;
  if (!h) return;
  const ctx = h.ctx;
  const W = h.cv.width, H = h.cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(6,11,18,0.74)';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(122,200,255,0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);

  // health and shield, left
  const hpPct = clamp(player.hp / Math.max(1, player.maxHp), 0, 1);
  const totalSh = (player.shield || 0) + (player.overshield || 0);
  const maxSh = Math.max(1, (player.maxShield || 100) + (player.maxOvershield || 0));
  const shPct = clamp(totalSh / maxSh, 0, 1);
  vrBar(ctx, 54, 26, 120, 18, hpPct, hpPct <= 0.35 ? '#ff5d5d' : '#7be86a');
  vrBar(ctx, 54, 58, 120, 18, shPct, '#4fc3ff');
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(210,226,240,0.75)';
  ctx.font = '800 14px Inter, system-ui, sans-serif';
  ctx.fillText('HP', 12, 36);
  ctx.fillText('SH', 12, 68);
  ctx.fillStyle = '#f2f8ff';
  ctx.font = '800 19px Inter, system-ui, sans-serif';
  ctx.fillText(String(Math.ceil(player.hp)), 182, 36);
  ctx.fillText(String(Math.ceil(totalSh)), 182, 68);

  // the gun in hand, middle
  const it = currentItem();
  let mag = '—', res = '', name = 'EMPTY';
  if (it && it.kind === 'weapon') {
    const w = gunStats(it) || WEAPONS[it.type];
    name = String((w && w.name) || it.type || 'GUN').toUpperCase();
    if (weaponUsesAmmo(it)) {
      mag = String(it.mag || 0);
      res = '/ ' + ((w && player.ammo[w.ammo]) || 0);
    } else if (w && w.melee) {
      mag = '∞';
      res = 'BLADE';
    } else if (w && w.spin) {
      mag = '∞';
      res = 'MINIGUN';
    } else {
      mag = '∞';
      res = player.overheated ? 'OVERHEAT' : 'HEAT ' + Math.round(clamp(player.heat || 0, 0, 1) * 100) + '%';
    }
  } else if (it && it.kind === 'heal') {
    name = 'HEAL';
    mag = 'x' + (it.count || 0);
  } else if (it && it.kind === 'grenade') {
    name = 'GRENADE';
    mag = 'x' + (it.count || 0);
  } else if (it) {
    name = String(it.kind || '').toUpperCase();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 44px Archivo, Inter, system-ui, sans-serif';
  ctx.fillText(mag, 320, 54);
  if (res) {
    ctx.fillStyle = 'rgba(210,226,240,0.82)';
    ctx.font = '800 15px Inter, system-ui, sans-serif';
    ctx.fillText(res, 320, 88);
  }
  ctx.fillStyle = 'rgba(160,190,220,0.72)';
  ctx.font = '800 10px Inter, system-ui, sans-serif';
  ctx.fillText(name, 320, 110);

  // who is left and the storm, right
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(210,226,240,0.72)';
  ctx.font = '800 11px Inter, system-ui, sans-serif';
  ctx.fillText('ALIVE', 500, 22);
  ctx.fillStyle = '#f2f8ff';
  ctx.font = '900 28px Archivo, Inter, system-ui, sans-serif';
  ctx.fillText(String(vrAliveCount()), 500, 44);
  ctx.font = '800 12px Inter, system-ui, sans-serif';
  if (!storm.active) {
    ctx.fillStyle = 'rgba(210,226,240,0.72)';
    ctx.fillText('STORM · OPEN', 500, 82);
  } else if (storm.state === 'waiting') {
    ctx.fillStyle = 'rgba(210,226,240,0.78)';
    ctx.fillText('STORM IN', 500, 78);
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 20px Archivo, Inter, system-ui, sans-serif';
    ctx.fillText(Math.ceil(Math.max(0, storm.timer)) + 's', 500, 100);
  } else if (storm.state === 'closing') {
    ctx.fillStyle = '#ff8a3c';
    ctx.fillText('SHRINKING', 500, 78);
    ctx.fillStyle = '#f2f8ff';
    ctx.font = '900 20px Archivo, Inter, system-ui, sans-serif';
    ctx.fillText(fmtTime(storm.timer), 500, 100);
  } else {
    ctx.fillStyle = '#ff8a3c';
    ctx.fillText('FINAL CIRCLE', 500, 82);
  }
}

function vrHudUpdate(dt) {
  const h = webxr.hud;
  if (!h) return;
  h.mesh.visible = true;
  webxr.hudT += dt;
  if (webxr.hudT < 0.25) return;
  webxr.hudT = 0;
  vrPaintHud();
  h.tex.needsUpdate = true;
}

/* ---------------- the frame ---------------- */

/* At the top of animate(), before the match steps: the hands' pose, the aim
   and the controller buttons. On foot the head also turns the body — the
   left stick is always head-relative. */
function vrBeforeFrame(dt, frame) {
  webxr.footFrame = false;
  if (!vrPresenting()) return;
  webxr.frame = frame || null;
  vrFindSources();
  const foot = vrOnFoot();
  if (foot) {
    // the gulag drops you facing the man opposite, as the flat room does
    const inGulag = !!gulag.active;
    if (inGulag && !webxr.wasGulag) webxr.bodyYaw = Math.PI;
    webxr.wasGulag = inGulag;
    if (!webxr.wasFoot) webxr.bodyYaw = player.yaw;
    webxr.wasFoot = true;
    vrRigToBody();
    vrUpdatePose();
    vrReadHands();
    // a snap turn moved the rig, and the head pose moved with it: the look
    // the body walks along is taken again after the turn
    vrRigToBody();
    vrUpdatePose();
    webxr.vP.set(0, 0, -1).applyQuaternion(webxr.headQuat);
    player.yaw = Math.atan2(webxr.vP.x, webxr.vP.z);
    player.pitch = clamp(Math.asin(clamp(webxr.vP.y, -1, 1)), -1.15, 0.95);
    input.lookDX = 0;
    input.lookDY = 0;
  } else {
    webxr.wasFoot = false;
    vrUpdatePose();
    vrReadHands();
  }
}

/* Called from updateCamera() instead of the flat cameras while VR is on
   your feet: the headset is the eye, the camera is handed the head's world
   pose (so the flat game's lens readers are right), and the gun in the hand
   steps. */
function updateVrCamera(dt) {
  webxr.footFrame = true;
  vrRigToBody();
  vrUpdatePose();
  camera.position.copy(webxr.headPos);
  camera.quaternion.copy(webxr.headQuat);
  fpSyncViewClass(true);
  vrGunUpdate(dt);
  vrHudUpdate(dt);
  camRig.recoil *= Math.exp(-8 * dt);
  if (Math.abs(camRig.recoil) < 0.0003) camRig.recoil = 0;
  camRig.shake *= Math.exp(-7 * dt);
}

/* The render: the rig takes the base pose (the body on foot, or the flat
   camera the game composed in every other view), the camera becomes its
   child at identity so the XR runtime puts the headset pose on it, and after
   the render the camera goes back into the scene at the head's world pose. */
function vrRender() {
  const rig = webxr.rig;
  if (!rig) {
    renderer.render(scene, camera);
    return;
  }
  const foot = webxr.footFrame;
  if (foot) {
    rig.position.set(player.pos.x, player.pos.y + vrFloorOff(), player.pos.z);
    rig.quaternion.setFromEuler(webxr.euler.set(0, webxr.bodyYaw, 0));
  } else {
    rig.position.copy(camera.position);
    rig.quaternion.copy(camera.quaternion);
  }
  rig.updateMatrixWorld(true);
  rig.add(camera);
  camera.position.set(0, 0, 0);
  camera.quaternion.identity();
  if (webxr.hud && !foot) webxr.hud.mesh.visible = false;
  renderer.render(scene, camera);

  const xrCam = renderer.xr.getCamera();
  webxr.vP.setFromMatrixPosition(xrCam.matrixWorld);
  webxr.vQ.setFromRotationMatrix(xrCam.matrixWorld);
  webxr.headPos.copy(webxr.vP);
  webxr.headQuat.copy(webxr.vQ);
  scene.add(camera);
  camera.position.copy(webxr.headPos);
  camera.quaternion.copy(webxr.headQuat);
  camera.updateMatrixWorld(true);
}

/* ---------------- the session ---------------- */

function vrEnsureRight() {
  if (webxr.right) return webxr.right;
  const g = new THREE.Group();
  g.matrixAutoUpdate = false;
  g.name = 'xrRightHand';
  webxr.right = g;
  return g;
}

function vrSessionStart() {
  webxr.session = renderer.xr.getSession ? renderer.xr.getSession() : null;
  webxr.present = true;
  webxr.starting = false;
  webxr.error = '';
  webxr.lastErr = '';
  webxr.frame = null;
  webxr.prev = {};
  webxr.snapLatch = false;
  webxr.footFrame = false;
  webxr.wasFoot = false;
  webxr.wasGulag = false;
  webxr.bodyYaw = player.yaw;
  webxr.hudT = 0;
  scopeAmount = 0;

  vrEnsureRig();
  scene.add(webxr.rig);
  const right = vrEnsureRight();
  scene.add(right);
  right.visible = false;

  // the weapon model is the gun in the right hand
  fpInit();
  if (fpView.root) {
    right.add(fpView.root);
    fpView.root.position.set(0, 0, 0);
    fpView.root.rotation.set(0, 0, 0);
    fpView.root.visible = false;
    if (fpView.sights) fpView.sights.visible = false;
  }
  vrBuildHud();
  if (webxr.hud) webxr.hud.mesh.visible = false;

  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch (e) { /* ignore */ }
  }
  clearCombatInput();
  document.body.classList.add('vr-mode');
  fpSyncViewClass(true);
  try {
    const n = webxr.session && webxr.session.inputSources ? webxr.session.inputSources.length : 0;
    console.log('[stormfall] VR session started · space=' + (webxr.floor ? 'local-floor' : 'local') +
      ' · sources=' + n);
  } catch (e) { /* console only */ }
  vrRefreshUi();
}

function vrSessionEnd() {
  webxr.present = false;
  webxr.session = null;
  webxr.frame = null;
  webxr.leftSrc = null;
  webxr.rightSrc = null;
  webxr.prev = {};
  webxr.snapLatch = false;
  webxr.footFrame = false;
  webxr.wasFoot = false;
  webxr.wasGulag = false;
  webxr.aim.active = false;
  document.body.classList.remove('vr-mode');
  if (webxr.hud) webxr.hud.mesh.visible = false;

  // the gun goes back to the eye for the flat first person
  if (fpView.root) {
    camera.add(fpView.root);
    fpView.root.position.set(0, 0, 0);
    fpView.root.rotation.set(0, 0, 0);
    fpView.root.visible = false;
    fpView.type = null;   // the next view-model step rebuilds the sight visibility
  }
  if (fpView.gun) {
    fpView.gun.rotation.set(0, Math.PI, 0);
    fpView.gun.position.set(0, 0, 0);
  }
  if (webxr.right && webxr.right.parent) webxr.right.parent.remove(webxr.right);
  if (webxr.rig && webxr.rig.parent) webxr.rig.parent.remove(webxr.rig);
  scene.add(camera);
  camera.position.copy(webxr.headPos);
  camera.quaternion.copy(webxr.headQuat);
  camera.updateMatrixWorld(true);

  aimDown = false;
  input.fire = false;
  input.fireJust = false;
  input.jump = false;
  input.sprint = false;
  input.fwd = 0;
  input.right = 0;
  updateMoveFromKeys();
  camRig.ready = false;
  scopeAmount = 0;
  applyGraphics();
  if (VR_CARD_QUERY) webxr.cardOpen = true;
  console.log('[stormfall] VR session ended');
  vrRefreshUi();
}

/* What went wrong with the session, in words the player can act on. */
function vrErrorText(err) {
  const name = err && err.name ? String(err.name) : '';
  const msg = err && err.message ? String(err.message) : String(err || '');
  if (name === 'NotSupportedError') {
    return 'NO HEADSET SESSION — NO OPENXR RUNTIME OR NO HEADSET · ' +
      'START STEAMVR OR QUEST LINK (SETTINGS → GENERAL → OPENXR RUNTIME → SET META QUEST LINK AS ACTIVE), THEN PRESS ENTER VR';
  }
  if (name === 'SecurityError') {
    return 'VR WAS REFUSED — PRESS ENTER VR AGAIN ON THIS PAGE';
  }
  if (name === 'InvalidStateError') {
    return 'THE HEADSET IS BUSY — CLOSE ANY OTHER VR TAB AND PRESS ENTER VR';
  }
  return 'NO HEADSET SESSION — ' + (name ? name + ': ' : '') + msg + ' · PRESS ENTER VR TO TRY AGAIN';
}

async function vrStart() {
  if (vrPresenting() || webxr.starting) return;
  if (!navigator.xr) {
    webxr.error = 'THIS BROWSER HAS NO WEBXR — OPEN IN CHROME OR EDGE';
    vrRefreshUi();
    return;
  }
  webxr.starting = true;
  webxr.error = '';
  webxr.lastErr = '';
  vrRefreshUi();
  let session = null;
  try {
    renderer.xr.enabled = true;
    try {
      // the floor at your feet, so the headset stands at its real height
      session = await navigator.xr.requestSession('immersive-vr', {
        requiredFeatures: ['local-floor'],
        optionalFeatures: ['bounded-floor'],
      });
      webxr.floor = true;
      renderer.xr.setReferenceSpaceType('local-floor');
    } catch (errFloor) {
      // a seated-only runtime that does not offer the floor space: 'local'
      // puts the origin at the head, and vrFloorOff() lifts the rig by an eye
      session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor'],
      });
      webxr.floor = false;
      renderer.xr.setReferenceSpaceType('local');
    }
    await renderer.xr.setSession(session);
    webxr.cardOpen = false;
    webxr.starting = false;
    webxr.checked = true;
    webxr.supported = true;
    vrRefreshUi();
  } catch (err) {
    webxr.starting = false;
    if (session) { try { session.end(); } catch (e) { /* already over */ } }
    webxr.error = vrErrorText(err);
    console.warn('[stormfall] VR session failed:', err);
    vrRefreshUi();
  }
}

/* ---------------- the page's side ---------------- */

function vrBridge() {
  return (window.stormfall && typeof window.stormfall.playVr === 'function') ? window.stormfall : null;
}

function vrGoClicked() {
  const bridge = vrBridge();
  if (bridge) {
    try { bridge.playVr(); } catch (e) { /* the page stays flat */ }
    return;
  }
  vrStart();
}

async function vrCheckSupport() {
  if (webxr.checked) return webxr.supported;
  try {
    if (!navigator.xr || typeof navigator.xr.isSessionSupported !== 'function') {
      webxr.supported = false;
    } else {
      webxr.supported = !!(await navigator.xr.isSessionSupported('immersive-vr'));
    }
  } catch (e) {
    webxr.supported = false;
  }
  webxr.checked = true;
  vrRefreshUi();
  return webxr.supported;
}

function vrRefreshUi() {
  const bridge = vrBridge();
  const setState = document.getElementById('vrSetState');
  const cardState = document.getElementById('vrCardState');
  const enterBtn = document.getElementById('vrEnterBtn');
  const goBtn = document.getElementById('vrGo');
  const card = document.getElementById('vrCard');
  let msg = '';
  let label = 'ENTER VR';
  let off = false;
  if (vrPresenting()) {
    msg = 'VR RUNNING — THE HEADSET IS IN THE MATCH';
    label = 'VR RUNNING';
    off = true;
  } else if (webxr.starting) {
    msg = 'ASKING THE HEADSET FOR A SESSION…';
    label = 'STARTING…';
    off = true;
  } else if (typeof assets !== 'undefined' && assets && !assets.ready) {
    msg = 'LOADING THE ISLAND…';
    label = 'LOADING…';
    off = true;
  } else if (webxr.error) {
    msg = webxr.error;
  } else if (webxr.lastErr) {
    msg = 'VR STOPPED ON A FRAME ERROR — ' + String(webxr.lastErr).slice(0, 90) + ' · PRESS ENTER VR AGAIN';
  } else if (bridge) {
    msg = 'THE EXE HAS NO OPENXR — THIS OPENS THE PAGE IN CHROME OR EDGE AT ?vr=1';
    label = 'OPEN IN BROWSER';
  } else if (!navigator.xr) {
    msg = 'THIS BROWSER HAS NO WEBXR — OPEN IN CHROME OR EDGE';
  } else if (webxr.supported === null || webxr.supported === undefined) {
    msg = 'LOOKING FOR A HEADSET…';
  } else if (!webxr.supported) {
    msg = 'NO VR HEADSET FOUND — START STEAMVR OR QUEST LINK (QUEST LINK: SETTINGS → GENERAL → ' +
      'OPENXR RUNTIME → SET META QUEST LINK AS ACTIVE), THEN PRESS ENTER VR';
  } else {
    msg = 'HEADSET READY — PUT IT ON AND PRESS ENTER VR';
  }
  if (setState) setState.textContent = msg;
  if (cardState) cardState.textContent = msg;
  if (enterBtn) { enterBtn.textContent = label; enterBtn.disabled = off; }
  if (goBtn) {
    goBtn.textContent = bridge ? 'OPEN IN BROWSER' : 'ENTER VR';
    goBtn.disabled = off;
  }
  if (card) card.classList.toggle('hide', !webxr.cardOpen || vrPresenting());
}

function vrBoot() {
  if (renderer && renderer.xr) {
    renderer.xr.enabled = true;
    // the headset's own resolution is a lot of pixels for a Chromebook-class
    // GPU and far too many for the Quest's own browser: the framebuffer is
    // drawn a little under the recommended size (foveation stays at its max)
    try {
      renderer.xr.setFramebufferScaleFactor(COARSE || PAGE_BUILD ? 0.7 : 0.9);
      renderer.xr.setFoveation(1);
    } catch (e) { /* older runtime: the default scale */ }
    renderer.xr.addEventListener('sessionstart', vrSessionStart);
    renderer.xr.addEventListener('sessionend', vrSessionEnd);
  }
  const go = document.getElementById('vrGo');
  if (go) go.addEventListener('click', vrGoClicked);
  const enter = document.getElementById('vrEnterBtn');
  if (enter) enter.addEventListener('click', vrGoClicked);
  const close = document.getElementById('vrClose');
  if (close) close.addEventListener('click', () => { webxr.cardOpen = false; vrRefreshUi(); });
  if (navigator.xr && typeof navigator.xr.addEventListener === 'function') {
    navigator.xr.addEventListener('devicechange', () => {
      webxr.checked = false;
      webxr.supported = null;
      vrRefreshUi();
      vrCheckSupport();
    });
  }
  vrRefreshUi();
  vrCheckSupport();
}

/* The animation loop (37-boot hands this to renderer.setAnimationLoop). A
   throw inside the frame callback would otherwise stop three's loop for good
   — flat and in the headset alike — so the frame is wrapped: the loop keeps
   running and the error is said once a second, then on the VR card. */
let vrErrAt = 0;
function vrLoop(now, frame) {
  try {
    animate(now, frame);
  } catch (err) {
    const t = performance.now();
    if (t - vrErrAt > 1000) {
      vrErrAt = t;
      webxr.lastErr = String(err && err.message ? err.message : err).slice(0, 120);
      console.error('[stormfall] frame error:', err);
      if (!vrPresenting()) vrRefreshUi();
    }
  }
}

/* A hit, and a hit taken, are felt in the hand that holds the gun: the flat
   game's own functions stay as they were — this only adds the pulse. */
if (typeof hitmarker === 'function') {
  const vrHitmarkerBase = hitmarker;
  hitmarker = function (kill, shield) {
    vrHitmarkerBase(kill, shield);
    if (vrPresenting()) vrPulse('right', kill ? 0.8 : 0.35, kill ? 80 : 30);
  };
}
if (typeof shake === 'function') {
  const vrShakeBase = shake;
  shake = function (a) {
    vrShakeBase(a);
    if (vrPresenting() && (a || 0) >= 0.12) vrPulse('right', 0.28, 45);
  };
}

vrBoot();
