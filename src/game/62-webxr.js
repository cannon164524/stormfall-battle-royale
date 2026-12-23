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
   and are clicked there, and the screen mirrors the headset. The lobby panel
   in the headset has a party page of its own: create a room (a 6-digit code a
   flat friend types in on the MULTIPLAYER panel), join one on the code pad,
   ready up and start — the same relay and the same party rules as the flat
   page. A headset player in a match sends both hands and their gun to the
   other screen every beat (vrNetPose), which poses that body's arms on the
   flat rig (vrPoseRig): the flat player sees the controllers move.

   The optics are real things on the gun, the way Population: One does them, not
   a button: each gun carries its own sight on the barrel line above the hand —
   an iron ring and post, a holographic window with a red dot or a chevron in
   it, or a scope tube. Aiming is physical. Bring the sight up to your eye, put
   your eye behind it and look along the barrel: the floating hip reticle — the
   same point in the world the shot would land on, through hitTest — goes away,
   the holo reticle hangs along the barrel's own line from your eye (zero
   parallax: what it covers is what the round hits), and a sniper's or
   marksman's scope blacks out the world around the lens and magnifies it (the
   eyes' own projections scaled by the gun's scoped fov) for as long as the eye
   is actually at the eyepiece. Take your head away and it is a tube on a gun
   again.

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
   flat first person did.

   A headset is not a monitor. It draws the frame twice, once per eye, at its
   own resolution, and the browser counts the page as hung when frames stop
   coming — "this page isn't responding" while the room sits behind the lens.
   Two things follow, and both live here:

   - the frame cost is the session's, not the match's (vrPerfTick): the
     headset opens on a short draw distance and widens it only while frames
     arrive fast (drawScale, read by 32-render-distance). The lobby's own
     camera looks at the whole island, 520 m of props, twice per eye — the
     heaviest view in the game — and vrMenuDistance() cuts it down to a
     backdrop while the headset is in.
   - every step is written to localStorage before it is taken (vrLog), so an
     attempt that stops — a session granted but no frames, a frame error, a
     dead loop — is readable afterwards on the monitor, where the page can be
     seen. ?vrtest=1 swaps the island for a grid and a cube: if the cube draws
     and the island does not, the runtime is fine and the world is what is too
     heavy, which is the one thing worth knowing from here. */

const VR_CARD_QUERY = /[?&]vr\b/.test(location.search);
/* ?vrtest=1, or the flag the card's button leaves in storage — a host can drop
   a query string on the way to the page (the preview does), and the test has to
   survive that. */
const VR_TEST_KEY = 'stormfall.vr.test';
const VR_TEST_QUERY = /[?&]vrtest\b/.test(location.search) || vrTestFlag();
function vrTestFlag() {
  try { return localStorage.getItem(VR_TEST_KEY) === '1'; } catch (e) { return false; }
}
/* The Quest's own browser has no desktop card behind it: it opens smaller.
   (03-renderer names the same device to keep 4x MSAA off the XR framebuffer.) */
const VR_STANDALONE = XR_DEVICE;
const VR_SNAP = Math.PI / 6;          // 30 degrees a flick
const VR_HUD_W = 0.56;                // the in-headset panel, in metres across
const VR_HUD_Y = -0.36;               // where that panel sits in front of the eye
const VR_HUD_Z = -0.95;
const VR_PROMPT_BAND = 56;             // the top of the HUD: what X will do
/* How much of the island the headset draws: a share of RENDER_DIST, from the
   smallest the profile will ever go on its own (VR_DRAW_MIN, ~40 m) to nearly
   the flat game's (VR_DRAW_MAX). It opens low and climbs (vrPerfTick). */
const VR_DRAW_MIN = 0.28;
const VR_DRAW_MAX = 0.85;
const VR_LOG_KEY = 'stormfall.vr.log';
/* Set when a session has gone quiet, so the next press asks the runtime for
   the older XR path instead of the one that just died (vrUseBaseLayer). */
const VR_LEGACY_KEY = 'stormfall.vr.legacy';
function vrLegacyWanted() {
  try { return localStorage.getItem(VR_LEGACY_KEY) === '1'; } catch (e) { return false; }
}
function vrLegacySet(on) {
  try { localStorage.setItem(VR_LEGACY_KEY, on ? '1' : '0'); } catch (e) { /* no storage */ }
}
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
  // both hands in the world, as this frame put them: the other screen draws
  // this body's arms from these (vrNetPose, vrPoseRig)
  rightPos: new THREE.Vector3(),
  rightQuat: new THREE.Quaternion(),
  rightActive: false,
  leftPos: new THREE.Vector3(),
  leftQuat: new THREE.Quaternion(),
  leftActive: false,
  aim: { active: false, origin: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1) },
  mA: new THREE.Matrix4(),
  mB: new THREE.Matrix4(),
  mC: new THREE.Matrix4(),
  vP: new THREE.Vector3(),
  vQ: new THREE.Quaternion(),
  euler: new THREE.Euler(0, 0, 0, 'YXZ'),
  hud: null,
  hudT: 0,
  // the crosshair in the world where the shot will land, and the scope lens
  // that covers the eyes while aiming down a scoped gun (vrReticleUpdate,
  // vrScopeUpdate)
  reticle: null,
  scope: null,
  scopeAmt: 0,
  // the optic on the gun and the eye behind it (vrSightUpdate): which sight
  // is on the gun, whether the eye is lined up through it, and how far up it
  // is — plus the holographic reticle that floats along the barrel
  sight: null,
  sightKind: '',
  sightOn: false,
  aimAmt: 0,
  holo: null,
  menu: null,                         // the lobby panel in the headset (vrBuildMenu)
  menuLatch: false,
  note: '',                           // a line the panel says for a moment (vrSay)
  noteUntil: 0,
  joinCode: '',                       // the six digits being typed on the join page
  // the headset's own budget: how much of the island it draws, how long the
  // last frames took, and whether the last second was so slow the world had to
  // be taken in hard (vrPerfTick)
  drawScale: VR_DRAW_MAX,
  frameMs: 0,
  frames: 0,
  probe: 0,
  logT: 0,
  heavy: false,
  lastFrameAt: 0,
  test: VR_TEST_QUERY,                // ?vrtest=1: a grid and a cube, not the island
  diag: '',                           // the stage the session is in, in words
  layers: '',                         // 'projection' or 'gl-layer': which XR path three took
  legacy: false,                      // the older XRWebGLLayer path was asked for, and granted
  lost: false,                        // the GPU context was lost out from under the session
  revived: false,                     // one more frame was asked for after the frames stopped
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
  if (vrPresenting() && webxr.scopeAmt > 0.5) return out.copy(webxr.headPos);
  if (vrPresenting() && webxr.aim.active) return out.copy(webxr.aim.origin);
  return out.copy(camera.position);
}

function aimDir(out) {
  // through a scope the eyes are the sight: the round goes straight down the
  // middle of the lens (the scope overlay's crosshair), as in the flat game
  if (vrPresenting() && webxr.scopeAmt > 0.5) return out.set(0, 0, -1).applyQuaternion(webxr.headQuat);
  if (vrPresenting() && webxr.aim.active) return out.copy(webxr.aim.dir);
  return camera.getWorldDirection(out);
}

/* ---------------- the headset's budget ----------------
   A page in a headset is judged by whether it keeps producing frames, and
   this one draws a battle royale twice per eye. So the session opens small
   and earns the island back: the draw distance is a share of RENDER_DIST
   (32-render-distance reads it), it climbs while frames come in fast and
   falls the moment they do not. A frame over a fifth of a second is not a
   frame rate — it is the browser deciding the page is gone — so that takes
   the world in all the way to VR_DRAW_MIN until it recovers. */

function vrDrawScale() {
  if (!vrPresenting()) return 1;
  return webxr.drawScale;
}

/* The lobby camera orbits the island at 245 m looking at the middle of it, and
   the flat game draws 520 m of props for that view. Twice per eye, with every
   prop, bot and loot box on the map, that is the heaviest frame the game ever
   asks for — and it is the frame ENTER VR is usually pressed on. In a headset
   the lobby is a backdrop, not a postcard: a few hundred metres of island. */
function vrMenuDistance() {
  if (!vrPresenting()) return 520;
  return 90 + webxr.drawScale * 130;
}

function vrPerfText() {
  const ms = webxr.frameMs;
  const fps = ms > 0 ? Math.round(1000 / ms) : 0;
  return fps + ' FPS · DRAW ' + webxr.drawScale.toFixed(2) + ' · ' + webxr.frames + ' FRAMES';
}

function vrPerfTick(dt) {
  if (!vrPresenting()) return;
  webxr.frames++;
  webxr.lastFrameAt = performance.now();
  const ms = dt * 1000;
  if (ms > 0 && ms < 2000) webxr.frameMs = webxr.frameMs ? webxr.frameMs * 0.9 + ms * 0.1 : ms;
  webxr.probe += dt;
  if (webxr.probe < 1.2) return;
  webxr.probe = 0;
  const avg = webxr.frameMs;
  let next = webxr.drawScale;
  if (avg > 90) {
    // a fifth of a second a frame: the compositor is already calling the page
    // hung — take everything but what is in front of the player
    next = VR_DRAW_MIN;
    webxr.heavy = true;
  } else if (avg > 34) {
    next = webxr.drawScale - 0.16;          // under 30 fps
  } else if (avg > 22) {
    next = webxr.drawScale - 0.07;          // under 45 fps
  } else if (avg < 14) {
    next = webxr.drawScale + 0.05;          // 70 fps and up: widen
  }
  if (webxr.heavy && avg < 20) webxr.heavy = false;
  next = clamp(next, VR_DRAW_MIN, VR_DRAW_MAX);
  const changed = Math.abs(next - webxr.drawScale) > 0.004;
  if (changed) {
    webxr.drawScale = next;
    rdAccum = 1;                            // re-cull on the next frame
  }
  // a steady session is written down now and then rather than every second:
  // localStorage is synchronous, and this runs inside the headset's frame budget
  webxr.logT += 1.2;
  if (changed || webxr.logT >= 6) {
    webxr.logT = 0;
    vrLog('running', vrPerfText());
  }
}

/* ---------------- what happened last time ----------------
   A headset session that stops cannot be read from inside the headset, and
   the page's console is on a monitor nobody is looking at. So each step is
   written down before it is taken: the card then says where the last attempt
   stopped, on the screen, in words. */
function vrLog(stage, extra) {
  webxr.diag = extra ? stage + ' · ' + extra : stage;
  try {
    // the session ending is not news: a stall, a loss or a refusal that came
    // before it is what the next start needs to know
    if (stage === 'ended') {
      const prev = vrLogRead();
      if (prev && (prev.stage === 'stalled' || prev.stage === 'failed' || prev.stage === 'error' ||
          prev.stage === 'contextlost')) return;
    }
    localStorage.setItem(VR_LOG_KEY, JSON.stringify({
      stage: stage, extra: extra || '', at: Date.now(), v: versionString(),
      frames: webxr.frames, ms: Math.round(webxr.frameMs || 0),
      draw: +webxr.drawScale.toFixed(2), test: !!webxr.test,
      layers: webxr.layers, lost: !!webxr.lost,
    }));
  } catch (e) { /* a browser with no storage: the card still has the stage */ }
}

function vrLogRead() {
  try {
    const raw = localStorage.getItem(VR_LOG_KEY);
    const rec = raw ? JSON.parse(raw) : null;
    return rec && typeof rec === 'object' ? rec : null;
  } catch (e) { return null; }
}

/* The last attempt, in one line. A run that reached 'running' worked; one that
   stopped at a step names the step; 'stalled' means the session was granted and
   the frames stopped. */
function vrLogText() {
  const rec = vrLogRead();
  if (!rec || !rec.stage) return '';
  const ago = rec.at ? Math.max(1, Math.round((Date.now() - rec.at) / 60000)) : 0;
  const when = ago ? ago + ' MIN AGO' : 'JUST NOW';
  if (rec.stage === 'running' || rec.stage === 'ended') {
    return 'LAST ATTEMPT WORKED' + (rec.ms ? ' · ' + rec.ms + ' MS' : '') + ' · DRAW ' + rec.draw +
      (rec.test ? ' · TEST' : '') + ' · ' + when;
  }
  if (rec.stage === 'stalled') {
    return 'LAST ATTEMPT STOPPED — ' + (rec.extra || 'NO FRAMES') + ' · ' + when +
      ' — PRESS ENTER VR TO TRY AGAIN';
  }
  if (rec.stage === 'error') {
    return 'LAST ATTEMPT DIED MID-FRAME — ' + (rec.extra || 'NO MESSAGE') + ' · ' + when;
  }
  if (rec.stage === 'contextlost') {
    return 'LAST ATTEMPT LOST THE GPU CONTEXT' + (rec.extra ? ' — ' + rec.extra : '') + ' · ' + when;
  }
  if (rec.stage === 'failed') {
    return 'LAST ATTEMPT REFUSED — ' + (rec.extra || 'NO REASON GIVEN') + ' · ' + when;
  }
  return 'LAST ATTEMPT STOPPED AT: ' + String(rec.stage || '').toUpperCase() +
    (rec.extra ? ' · ' + rec.extra : '') + ' · ' + when;
}

/* A session can be granted and then deliver nothing — the loop dies inside the
   runtime, the GPU context goes away, or a frame blocks. Timers still run
   between frames, so this says so while the page is alive to write it down, and
   gives the headset back: a session whose frames have stopped is not going to
   start again, and leaving it up is what the browser reports as a hung page. */
let vrWatchTimer = 0;
function vrWatchStart() {
  vrWatchStop();
  vrWatchTimer = setInterval(() => {
    if (!vrPresenting()) { vrWatchStop(); return; }
    const idle = performance.now() - (webxr.lastFrameAt || performance.now());
    if (idle <= 3500) return;
    const gl = renderer && renderer.getContext ? renderer.getContext() : null;
    const lost = gl && typeof gl.isContextLost === 'function' ? gl.isContextLost() : false;
    webxr.lost = !!lost;
    /* Before the session is written off: the page is alive and the session is
       still presenting, so ask for one more frame with three's own callback.
       A loop that died (rather than a runtime that went away) comes back. */
    if (!lost && !webxr.revived && webxr.session && typeof webxr.session.__sfArm === 'function') {
      webxr.revived = true;
      try {
        if (webxr.session.__sfArm()) {
          webxr.lastFrameAt = performance.now();
          vrLog('revive', 'ASKED FOR ONE MORE FRAME AFTER ' + webxr.frames + ' · ' + webxr.layers);
          return;
        }
      } catch (e) { /* the session is over */ }
    }
    vrLog(lost ? 'contextlost' : 'stalled',
      'NO FRAMES FOR ' + (idle / 1000).toFixed(1) + 'S AFTER ' + webxr.frames + ' FRAME' +
        (webxr.frames === 1 ? '' : 'S') +
        (webxr.frameMs ? ' · ' + webxr.frameMs.toFixed(1) + 'MS/FRAME' : '') +
        (webxr.layers ? ' · ' + webxr.layers.toUpperCase() : '') +
        (document.hidden ? ' · THE PAGE WAS HIDDEN' : '') +
        (lost ? ' · THE GPU CONTEXT IS GONE' : ''));
    vrWatchStop();
    // the next press asks for the older XR path rather than the one that died
    vrLegacySet(true);
    vrRefreshUi();
    const s = webxr.session || (renderer.xr.getSession ? renderer.xr.getSession() : null);
    if (s) { try { s.end(); } catch (e) { /* already over */ } }
  }, 800);
}

function vrWatchStop() {
  if (vrWatchTimer) { clearInterval(vrWatchTimer); vrWatchTimer = 0; }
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

  webxr.rightActive = false;
  if (handM && webxr.right) {
    webxr.right.matrixAutoUpdate = false;
    webxr.right.matrix.copy(handM);
    webxr.right.matrixWorldNeedsUpdate = true;
    webxr.right.visible = true;
    webxr.vP.setFromMatrixPosition(handM);
    webxr.vQ.setFromRotationMatrix(handM);
    webxr.aim.dir.set(0, 0, -1).applyQuaternion(webxr.vQ);
    // the round leaves along the gun's sight line, not the hand: the optic sits
    // VR_SIGHT_UP over the controller, where the model's sight is put
    webxr.aim.origin.copy(webxr.vP)
      .addScaledVector(vrSight.up.set(0, 1, 0).applyQuaternion(webxr.vQ), VR_SIGHT_UP);
    webxr.aim.active = true;
    webxr.rightPos.copy(webxr.vP);
    webxr.rightQuat.copy(webxr.vQ);
    webxr.rightActive = true;
  } else {
    // no tracked hand (a lone headset, or the hand is out of the headset):
    // the eyes are the aim, straight ahead
    webxr.aim.origin.copy(webxr.headPos);
    webxr.aim.dir.set(0, 0, -1).applyQuaternion(webxr.headQuat);
    webxr.aim.active = true;
    if (webxr.right) webxr.right.visible = false;
  }

  // the left hand: no ray hangs on it, but the other screen is shown both hands
  // of anyone in a headset, so its pose is kept beside the right one
  webxr.leftActive = false;
  const lsrc = webxr.leftSrc;
  if (lsrc && lsrc.targetRaySpace && webxr.frame && space) {
    try {
      const lpose = webxr.frame.getPose(lsrc.targetRaySpace, space);
      if (lpose) {
        webxr.mB.fromArray(lpose.transform.matrix);
        webxr.mC.multiplyMatrices(rig.matrixWorld, webxr.mB);
        webxr.leftPos.setFromMatrixPosition(webxr.mC);
        webxr.leftQuat.setFromRotationMatrix(webxr.mC);
        webxr.leftActive = true;
      }
    } catch (e) { /* no left hand this frame */ }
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

/* ---------------- the pose the other screen is shown ---------------- */

/* What the headset is doing with its hands, for the flat screen on the other
   end: where each hand is in the world and which way it points, so the body
   that screen draws for this player moves its arms with the controllers it
   cannot see. Null when this screen is not in a headset. */
function vrNetPose() {
  if (!vrPresenting()) return null;
  // on your own feet in a match: the bus, a car and the lobby are the flat
  // cameras, and the rig's frame is not the body's there
  if (typeof vrOnFoot === 'function' && !vrOnFoot()) return null;
  const out = {};
  if (webxr.rightActive) {
    out.r = [
      +webxr.rightPos.x.toFixed(2), +webxr.rightPos.y.toFixed(2), +webxr.rightPos.z.toFixed(2),
      +webxr.rightQuat.x.toFixed(3), +webxr.rightQuat.y.toFixed(3), +webxr.rightQuat.z.toFixed(3),
      +webxr.rightQuat.w.toFixed(3),
    ];
  }
  if (webxr.leftActive) {
    out.l = [
      +webxr.leftPos.x.toFixed(2), +webxr.leftPos.y.toFixed(2), +webxr.leftPos.z.toFixed(2),
      +webxr.leftQuat.x.toFixed(3), +webxr.leftQuat.y.toFixed(3), +webxr.leftQuat.z.toFixed(3),
      +webxr.leftQuat.w.toFixed(3),
    ];
  }
  return (out.r || out.l) ? out : null;
}

/* The gun the other screen should draw in this body's hands: the one the
   headset is holding, or '' for empty hands. */
function vrNetWeapon() {
  if (!vrPresenting()) return '';
  if (typeof vrOnFoot === 'function' && !vrOnFoot()) return '';
  const it = typeof currentItem === 'function' ? currentItem() : null;
  return it && it.kind === 'weapon' ? it.type : '';
}

/* A line the lobby panel says for a moment — the flat page's toasts are DOM,
   and a headset never sees them. */
function vrSay(text, ms) {
  webxr.note = String(text || '');
  webxr.noteUntil = performance.now() + (ms || 2800);
  if (webxr.menu) webxr.menu.dirty = true;
}

/* ---------------- a headset player, drawn on a flat screen ----------------
   The other screen already has this body in the world, walking and breathing
   like every other body; the hands are what the flat player cannot see. Each
   arm is reached from its shoulder to where that hand was in the headset — a
   two-bone reach in world space, the elbow bending down the way an arm does —
   and the gun in the right hand is turned to where the controller pointed. */
const VR_REST_DOWN = new THREE.Vector3(0, -1, 0);
const vrIk = {
  s: new THREE.Vector3(), to: new THREE.Vector3(), dir: new THREE.Vector3(),
  axis: new THREE.Vector3(), u: new THREE.Vector3(), u2: new THREE.Vector3(),
  e: new THREE.Vector3(), f: new THREE.Vector3(), loc: new THREE.Vector3(),
  hand: new THREE.Vector3(), want: new THREE.Quaternion(), hq: new THREE.Quaternion(),
  flip: new THREE.Quaternion(), pq: new THREE.Quaternion(), iq: new THREE.Quaternion(),
  eq: new THREE.Quaternion(), le: new THREE.Quaternion(), q: new THREE.Quaternion(),
  axisY: new THREE.Vector3(0, 1, 0),
};
vrIk.flip.setFromAxisAngle(vrIk.axisY, Math.PI);

function vrArmReach(rig, arm, elbow, hand) {
  const S = arm.getWorldPosition(vrIk.s);
  const to = vrIk.to.copy(hand).sub(S);
  const dist = to.length();
  if (dist < 0.001) return;
  const dir = vrIk.dir.copy(to).divideScalar(dist);
  const reach = ARM_UPPER + ARM_LOWER + 0.04;
  const d = clamp(dist, 0.14, reach - 0.02);
  // the upper arm: rotated off the shoulder-to-hand line so the elbow sits
  // below it, the way a bent arm hangs
  const axis = vrIk.axis.crossVectors(dir, VR_REST_DOWN);
  if (axis.lengthSq() < 1e-5) axis.set(1, 0, 0).applyQuaternion(rig.group.getWorldQuaternion(vrIk.pq));
  axis.normalize();
  const bend = Math.acos(clamp((ARM_UPPER * ARM_UPPER + d * d - reach * reach) / (2 * ARM_UPPER * d), -1, 1));
  const u = vrIk.u.copy(dir).applyQuaternion(vrIk.q.setFromAxisAngle(axis, bend));
  const u2 = vrIk.u2.copy(dir).applyQuaternion(vrIk.q.setFromAxisAngle(axis, -bend));
  if (u2.y < u.y) u.copy(u2);
  const elbowAt = vrIk.e.copy(S).addScaledVector(u, ARM_UPPER);
  const fore = vrIk.f.copy(hand).sub(elbowAt).normalize();
  // the shoulder: the arm hangs along its own -Y, turned onto the upper arm
  const pq = arm.parent.getWorldQuaternion(vrIk.pq);
  vrIk.loc.copy(u).applyQuaternion(vrIk.iq.copy(pq).invert());
  arm.quaternion.setFromUnitVectors(VR_REST_DOWN, vrIk.loc);
  arm.updateWorldMatrix(true, false);
  // the elbow bends onto the forearm, in the turned arm's own frame
  const eq = elbow.parent.getWorldQuaternion(vrIk.eq);
  vrIk.loc.copy(fore).applyQuaternion(vrIk.le.copy(eq).invert());
  elbow.quaternion.setFromUnitVectors(VR_REST_DOWN, vrIk.loc);
  elbow.updateWorldMatrix(false, true);
}

/* Pose a remote rig from a headset pose (r / l: world position and rotation of
   each hand, from vrNetPose) and the weapon it holds. Falls back to the flat
   walk when no hand came through. Returns true when the pose was applied. */
function vrPoseRig(rig, pose, weapon, speed, t) {
  if (!rig || !pose) return false;
  const r = pose.r, l = pose.l;
  if (!r && !l) return false;
  animateRig(rig, speed === undefined ? 2 : speed, t);
  rig.group.updateMatrixWorld(true);
  if (typeof weapon === 'string' && typeof setRigWeapon === 'function') {
    setRigWeapon(rig, weapon || null);
  }
  if (r) {
    vrArmReach(rig, rig.armGun, rig.elbowGun, vrIk.hand.set(r[0], r[1], r[2]));
    if (r.length >= 7) {
      // the gun's bore (+Z on the mount) points where the controller's ray (-Z) does
      vrIk.hq.set(r[3], r[4], r[5], r[6]);
      vrIk.want.copy(vrIk.hq).multiply(vrIk.flip);
      rig.mount.parent.getWorldQuaternion(vrIk.pq);
      rig.mount.quaternion.copy(vrIk.pq.invert()).multiply(vrIk.want);
      rig.mount.updateWorldMatrix(false, true);
    }
  }
  if (l) {
    vrArmReach(rig, rig.armOff, rig.elbowOff, vrIk.hand.set(l[0], l[1], l[2]));
  }
  return true;
}

/* ---------------- the weapon in the right hand ---------------- */

function vrGunUpdate(dt) {
  const v = fpView;
  if (!v.root) return;
  const holding = currentItem();
  const type = player.using ? 'heal' : (holding ? (holding.kind === 'weapon' ? holding.type : holding.kind) : null);
  if (type !== v.type) fpSetType(type);
  // the ring and the post are built for the flat eye: in the hand they would
  // sit in the wrong plane (the headset's own iron ring, holo frame and scope
  // tube are on the gun instead — vrSightUpdate)
  v.sights.visible = false;
  // the gun rides on the hand with the sight line on the aim line: fpSetType
  // places the model for the flat eye, so it is lifted here until the optic is
  // exactly VR_SIGHT_UP above the controller and the muzzle is the model's own
  if (v.gun && v.gun.children.length) {
    v.gun.children[0].position.y = VR_SIGHT_UP - v.sight;
  }
  if (v.flash) v.flash.position.set(0, VR_SIGHT_UP - v.sight + 0.01, -v.tip * FP_SCALE);
  // the gun sits on the controller that holds it: the aim ray starts there, so
  // the barrel is the aim line, not a model held off to one side of it
  const kick = v.kick * v.kick * FP_RECOIL;
  const bloomK = v.bloomT > 0 ? v.bloomT / FP_BLOOM_TIME : 0;
  if (v.gun) {
    v.gun.rotation.set(kick * 0.45 + v.bloomY * bloomK, Math.PI - v.bloomX * bloomK, 0);
    v.gun.position.set(0, 0, kick * 0.03);
  }
  v.root.visible = vrOnFoot() && !!type && v.root.parent === webxr.right && webxr.scopeAmt < 0.35;

  // the same clocks the flat view model keeps (updateFirstPersonView)
  v.kick = Math.max(0, v.kick - dt * 7.5);
  v.bloomT = Math.max(0, v.bloomT - dt);
  if (v.flashT > 0) {
    v.flashT = Math.max(0, v.flashT - dt);
    v.flash.material.opacity = v.flashT > 0 ? (v.flashT / 0.055) * 0.95 : 0;
  }
}

/* ---------------- what the left X will do ---------------- */

/* The prompt the on-screen HUD writes, in the words it uses, with the key it
   actually is on the controller: X picks up the gun on the ground in front of
   you, and the name it gives is the one the on-screen prompt gives. */
function vrPrompt() {
  if (state.phase === 'menu' || state.phase === 'over') return null;
  if (!player.alive || player.out) return null;
  if (state.phase === 'staging') {
    return { text: 'BUS IN ' + Math.max(0, Math.ceil((state.stageEnd || 0) - state.time)) + 's', tag: '' };
  }
  if (player.inBus) {
    return { text: (bus && state.time < bus.lockEnd)
      ? 'HOLD ON · DOORS IN ' + Math.max(0, Math.ceil(bus.lockEnd - state.time)) + 's'
      : 'A JUMP', tag: '' };
  }
  if (player.dropping) {
    const alt = Math.max(0, Math.round(player.pos.y - terrainHeight(player.pos.x, player.pos.z)));
    return { text: (player.glider ? 'A CUT GLIDER' : 'A PULL GLIDER') + ' · ' + alt + ' M', tag: '' };
  }
  if (player.driving) {
    return { text: Math.round(Math.abs(player.driving.speed || 0) * 1.94) + ' KM/H · X GET OUT', tag: '' };
  }
  if (player.knocked) return { text: 'X CRAWL TO YOUR MATE', tag: '' };
  const it = interactTarget;
  if (!it) return null;
  if (it.type === 'loot') {
    const li = it.obj && it.obj.item;
    if (!li) return null;
    const nm = li.kind === 'weapon'
      ? RARITY[li.rarity].name + ' ' + WEAPONS[li.type].name
      : itemLabel(li);
    return {
      text: 'X PICK UP [' + nm.toUpperCase() + ']',
      tag: li.kind === 'weapon' ? RARITY[li.rarity].name : '',
      colour: itemColor(li),
    };
  }
  const labels = {
    chest: 'X OPEN CHEST', deep: 'HOLD X DEEP CHEST', vehicle: 'X BOARD',
    ride: 'X RIDE ALONG · HANDS FREE', gate: 'X STEP INTO THE RIFT',
    relicbank: 'X BANK THE RELIC', extract: 'X EXTRACT SPRITE', van: 'X REBOOT MATES',
    bench: 'WORK THE BENCH', levee: 'X RAISE LEVEE', vending: 'X BROWSE GUNS',
    dig: 'X DIG FOR A SPRITE',
  };
  if (it.type === 'finish') {
    return { text: 'X FINISH ' + String((it.obj && it.obj.name) || '').toUpperCase(), tag: 'DENY THE REVIVE' };
  }
  if (it.type === 'vault') {
    return { text: 'HOLD X OPEN ' + String((it.obj && it.obj.name) || 'VAULT').toUpperCase() + ' VAULT', tag: '' };
  }
  const text = labels[it.type];
  return text ? { text: text, tag: '' } : null;
}

/* ---------------- damage numbers, in the world ---------------- */

/* The on-screen damage number is DOM, so a headset never sees it: the same
   figure floats where the hit landed, on a plane that faces the eyes, stacking
   on the same target and fading after a second exactly as the DOM one does.
   The Damage Numbers switch turns both off together. */
const VR_DMG_POOL = 8;
const VR_DMG_CV_W = 256;
const VR_DMG_CV_H = 112;
const VR_DMG_W = 0.6;                  // metres across at its own distance

function vrDamageAdd(pos, amount, shield, head) {
  if (!webxr.dmgNums) {
    webxr.dmgNums = [];
    for (let i = 0; i < VR_DMG_POOL; i++) {
      const cv = document.createElement('canvas');
      cv.width = VR_DMG_CV_W;
      cv.height = VR_DMG_CV_H;
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.minFilter = THREE.LinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      const mat = new THREE.MeshBasicMaterial({
        map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
      });
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(VR_DMG_W, VR_DMG_W * (VR_DMG_CV_H / VR_DMG_CV_W)), mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 990;
      scene.add(mesh);
      webxr.dmgNums.push({ cv: cv, ctx: cv.getContext('2d'), tex: tex, mesh: mesh, pos: new THREE.Vector3(), amount: 0, shield: false, head: false, t: -99, used: false });
    }
  }
  let pick = null;
  for (let i = 0; i < webxr.dmgNums.length; i++) {
    const dn = webxr.dmgNums[i];
    if (dn.used && dn.pos.distanceToSquared(pos) < 0.01 && state.time - dn.t < 1.1) { pick = dn; break; }
    if (!dn.used && !pick) pick = dn;
  }
  if (!pick) return;   // the pool is full of fresh numbers: the next hit takes one
  const fresh = !pick.used || pick.pos.distanceToSquared(pos) >= 0.01 || state.time - pick.t >= 1.1;
  if (fresh) {
    pick.pos.copy(pos);
    pick.amount = 0;
    pick.shield = !!shield;
    pick.head = !!head;
  } else {
    if (!shield) pick.shield = false;
    if (head) pick.head = true;
  }
  pick.amount += Math.round(amount);
  pick.t = state.time;
  pick.used = true;
  const c = pick.ctx;
  c.clearRect(0, 0, VR_DMG_CV_W, VR_DMG_CV_H);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = pick.shield ? '#7fd0ff' : (pick.head ? '#ffd23f' : '#ffffff');
  c.font = '900 78px Archivo, Inter, system-ui, sans-serif';
  c.strokeStyle = 'rgba(4,8,14,0.85)';
  c.lineWidth = 10;
  c.strokeText(String(pick.amount), VR_DMG_CV_W / 2, VR_DMG_CV_H / 2);
  c.fillText(String(pick.amount), VR_DMG_CV_W / 2, VR_DMG_CV_H / 2);
  pick.tex.needsUpdate = true;
}

function vrDamageTick() {
  const list = webxr.dmgNums;
  if (!list) return;
  const on = vrOnFoot();
  for (let i = 0; i < list.length; i++) {
    const dn = list[i];
    if (!dn.used) continue;
    const age = state.time - dn.t;
    if (!on || age > 1.15) { dn.mesh.visible = false; dn.used = false; continue; }
    dn.mesh.visible = true;
    // above the point the hit landed, like the on-screen number
    dn.mesh.position.set(dn.pos.x, dn.pos.y + 0.3, dn.pos.z);
    // the number keeps its size on the eye like the on-screen one does, not
    // its size in the world: a far hit stays readable
    const d = camera.position.distanceTo(dn.pos);
    dn.mesh.scale.setScalar(clamp(d * 0.085, 0.6, 3.4));
    dn.mesh.quaternion.copy(camera.quaternion);
    const fade = age > 0.8 ? Math.max(0, 1 - (age - 0.8) / 0.35) : 1;
    dn.mesh.material.opacity = fade;
  }
}

/* ---------------- the sights on the gun, and the crosshair in the world ----------------
   A headset has neither the page's screen nor its fixed pixels, so the DOM
   crosshair and the DOM scope overlay cannot be used. Instead the optic is a
   real thing on the gun — Population: One's way of doing it — and aiming is
   done with the head and the hand:

   every gun carries its own sight on the barrel line VR_SIGHT_UP above the
   controller: a ring and a post on an iron-sighted gun, a holographic window
   with a red dot or a chevron in it, or a scope tube with an eyepiece behind
   and an objective in front (vrSightModel). Bringing the sight up to the eye
   and putting the eye behind it, looking along the barrel, is what sights it
   (vrSightAlign): the sight's eye-side point is anchored on the gun, and the
   eye — either eye, or between them — has to be within the sight's box of the
   barrel's line, within its eye relief, with the head looking along the gun.
   A wider set of windows holds a sight up once it is up, so a shaky hand does
   not drop the scope every other frame.

   With the sight up, the floating hip reticle — the billboard in the world on
   the point the round would land, through the same hitTest the shot runs
   (13-combat), red over an enemy, the same size on the eye at any range — is
   put away. A holo sight hangs its reticle along the barrel's own line from the
   eye (zero parallax: what it covers is what the round hits) for as long as the
   window is being looked through. A scope blacks out the world around its lens
   and magnifies it — the flat game's own scope, a head-locked canvas with the
   tube mask, duplex reticle, mil ticks, dot and zoom label, and the eyes' view
   zoomed by scaling each XR eye's own projection — for as long as the eye is
   actually at the eyepiece. The overlay is counter-scaled by the same amount so
   it stays put on the eye while the world inside the lens grows. The lens
   centre is the centre of the eye, so the round leaves down the middle of it
   (aimOrigin / aimDir). */
const VR_SIGHT_UP = 0.06;             // the sight line sits this far above the hand
/* The eye windows, in metres. anchor: how far in front of the controller the
   eye-side of the sight is; box: how far off the barrel's line the eye may be;
   relief: how far behind the sight the eye may be; look: cos of the angle
   between the head and the barrel. holdX: the wider windows a sight that is
   already up stays up inside. */
const VR_SIGHT_SPEC = {
  iron: {
    anchor: 0.05, relief: [0.02, 0.36], box: 0.026, look: 0.965,
    holdBox: 0.05, holdRelief: [0.0, 0.5], holdLook: 0.8,
  },
  holo: {
    anchor: 0.07, relief: [0.015, 0.42], box: 0.046, look: 0.94,
    holdBox: 0.08, holdRelief: [0.0, 0.55], holdLook: 0.72,
  },
  scope: {
    anchor: 0.05, relief: [0.012, 0.24], box: 0.028, look: 0.975,
    holdBox: 0.085, holdRelief: [0.0, 0.42], holdLook: 0.45,
  },
};
const VR_HOLO_VIEW = { anchor: 0.07, relief: [-0.02, 0.65], box: 0.115, look: 0.5 };
const VR_HOLO_L = 2.0;                // metres: the holo reticle's own distance
const VR_HOLO_SIZE = 0.10;            // the plane spans this share of its distance
const VR_SCOPE_CV = 1024;
const VR_SCOPE_Z = 0.55;              // metres in front of the eye
const VR_SCOPE_SIZE = 2.0;            // metres across at that depth: wider than
                                      // any headset's field of view, so the
                                      // black tube also covers the corners
const VR_SCOPE_R_SNIPER = 172;        // lens radius in canvas px, on that plane
const VR_SCOPE_R_MARKSMAN = 100;
const VR_RET_CV = 128;
const VR_RET_HIT_COL = 0xff5f4f;      // over an enemy
const VR_RET_WORLD_COL = 0xd8f2ff;    // on anything else
const VR_RET_NEAR = 0.02;
const VR_RET_FAR = 14;
const vrRetO = new THREE.Vector3();
const vrRetD = new THREE.Vector3();
const vrSight = {
  up: new THREE.Vector3(), f: new THREE.Vector3(), hf: new THREE.Vector3(),
  anchor: new THREE.Vector3(), eye: new THREE.Vector3(), right: new THREE.Vector3(),
  v: new THREE.Vector3(),
};

/* Which optic is on this gun: iron by default, a holo window for the red dot
   and the chevron, a scope for the sniper and the marksman. */
function vrSightKind(w) {
  if (!w || w.melee) return '';
  if (!w.scoped) return 'iron';
  if (w.scope === 'reddot' || w.scope === 'chevron') return 'holo';
  return 'scope';
}

/* The sight itself, in the gun's own frame: the controller's -Z is down the
   barrel. It sits on the gun root at (0, VR_SIGHT_UP, 0), so every point here
   is metres from the eye line. */
function vrSightModel(kind) {
  const g = new THREE.Group();
  const dark = mat(0x0e1319, true);
  const steel = mat(0x2a323c, true);
  const bar = (w, h, d, x, y, z, m) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m || dark);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  if (kind === 'scope') {
    // a tube: eyepiece behind, objective in front, glass between them
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.24, 12), dark);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0, -0.17);
    g.add(tube);
    const obj = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.03, 0.035, 12), steel);
    obj.rotation.x = Math.PI / 2;
    obj.position.set(0, 0, -0.29);
    g.add(obj);
    const eyeRing = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), steel);
    eyeRing.rotation.x = Math.PI / 2;
    eyeRing.position.set(0, 0, -0.055);
    g.add(eyeRing);
    bar(0.03, 0.05, 0.03, 0, -0.035, -0.11);
    bar(0.03, 0.05, 0.03, 0, -0.035, -0.23);
  } else if (kind === 'holo') {
    // an open window: a frame and a clear pane, the hologram floats in it
    const w = 0.046, h = 0.034, t = 0.005;
    bar(w + t, t, 0.012, 0, h / 2, -0.07);
    bar(w + t, t, 0.012, 0, -h / 2, -0.07);
    bar(t, h, 0.012, -w / 2, 0, -0.07);
    bar(t, h, 0.012, w / 2, 0, -0.07);
    bar(0.018, 0.016, 0.012, 0, -h / 2 - 0.008, -0.07);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.07, side: THREE.DoubleSide, depthWrite: false }));
    pane.position.set(0, 0, -0.07);
    g.add(pane);
  } else {
    // iron: the flat game's rear ring and front post, now on the gun itself
    const R = 0.02, T = 0.005;
    bar(R * 2, T, 0.008, 0, R - T / 2, -0.05);
    bar(R * 2, T, 0.008, 0, -R + T / 2, -0.05);
    bar(T, R * 2, 0.008, -R + T / 2, 0, -0.05);
    bar(T, R * 2, 0.008, R - T / 2, 0, -0.05);
    bar(0.016, 0.014, 0.01, 0, -R - 0.009, -0.05);
    bar(0.005, 0.026, 0.01, 0, -0.013, -0.34);
    bar(0.02, 0.008, 0.014, 0, -0.03, -0.34);
    const bead = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.008), new THREE.MeshBasicMaterial({ color: 0xffc844 }));
    bead.position.set(0, -0.003, -0.34);
    g.add(bead);
  }
  g.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  return g;
}

/* Put the right kind of sight on the gun (rebuilt only when the kind changes). */
function vrSightSet(kind) {
  if (webxr.sightKind === kind && (webxr.sight || !kind)) return;
  webxr.sightKind = kind;
  const root = fpView.root;
  if (!root) return;
  if (webxr.sight) {
    if (webxr.sight.parent) webxr.sight.parent.remove(webxr.sight);
    if (typeof disposeTree === 'function') disposeTree(webxr.sight);
    webxr.sight = null;
  }
  if (!kind) return;
  const g = vrSightModel(kind);
  g.position.set(0, VR_SIGHT_UP, 0);
  g.visible = false;
  root.add(g);
  webxr.sight = g;
}

/* Is the eye behind this sight and looking along the gun? Either eye counts —
   you close one and put the other behind a scope — and between them, for a holo
   window you look at with both open. `hold` is the wider window used to keep a
   sight that is already up. */
function vrSightAlign(spec, hold) {
  if (!webxr.rightActive) return false;
  const s = vrSight;
  const rp = webxr.rightPos, rq = webxr.rightQuat;
  const hp = webxr.headPos, hq = webxr.headQuat;
  s.f.set(0, 0, -1).applyQuaternion(rq);           // down the barrel
  s.up.set(0, 1, 0).applyQuaternion(rq);
  s.hf.set(0, 0, -1).applyQuaternion(hq);          // where the head is looking
  const lookMin = hold && spec.holdLook !== undefined ? spec.holdLook : spec.look;
  if (s.hf.dot(s.f) < lookMin) return false;
  s.anchor.copy(rp)
    .addScaledVector(s.up, VR_SIGHT_UP)
    .addScaledVector(s.f, spec.anchor);            // the eye-side of the sight
  s.right.set(1, 0, 0).applyQuaternion(hq);
  const box = hold && spec.holdBox !== undefined ? spec.holdBox : spec.box;
  const relief = hold && spec.holdRelief !== undefined ? spec.holdRelief : spec.relief;
  for (let i = -1; i <= 1; i++) {
    s.eye.copy(hp).addScaledVector(s.right, i * 0.032);
    s.v.copy(s.eye).sub(s.anchor);
    const ax = s.v.dot(s.f);
    const ahead = -ax;
    if (ahead <= relief[0] || ahead >= relief[1]) continue;
    s.v.addScaledVector(s.f, -ax);
    if (s.v.length() < box) return true;
  }
  return false;
}

/* The holographic reticle: a red dot in its ring for a red dot, a chevron for
   the chevron optic. It is drawn in the world, not on the gun, because a
   hologram sits at infinity: it is hung along the barrel's own line from the
   eye, so it stays on the target while the window moves around it. */
function vrBuildHolo() {
  if (webxr.holo) return webxr.holo;
  const cv = document.createElement('canvas');
  cv.width = 128;
  cv.height = 128;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 994;
  scene.add(mesh);
  webxr.holo = { cv: cv, ctx: cv.getContext('2d'), tex: tex, mesh: mesh, shape: '' };
  return webxr.holo;
}

function vrPaintHolo(shape) {
  const h = webxr.holo;
  if (h.shape === shape) return;
  h.shape = shape;
  const c = h.ctx;
  const m = 64;
  c.clearRect(0, 0, 128, 128);
  c.lineCap = 'round';
  c.lineJoin = 'miter';
  if (shape === 'chevron') {
    c.strokeStyle = '#7fe3ff';
    c.shadowColor = 'rgba(120,220,255,0.95)';
    c.shadowBlur = 12;
    c.lineWidth = 7;
    c.beginPath();
    c.moveTo(m - 26, m + 16);
    c.lineTo(m, m - 18);
    c.lineTo(m + 26, m + 16);
    c.stroke();
    c.lineWidth = 5;
    c.beginPath();
    c.moveTo(m - 11, m + 6);
    c.lineTo(m, m - 6);
    c.lineTo(m + 11, m + 6);
    c.stroke();
    h.tex.needsUpdate = true;
    return;
  }
  // a ring round the dot, the way a holo sight reads
  c.strokeStyle = 'rgba(255,96,96,0.8)';
  c.lineWidth = 4;
  c.beginPath();
  c.arc(m, m, 34, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(m, m - 48); c.lineTo(m, m - 30);
  c.moveTo(m, m + 30); c.lineTo(m, m + 48);
  c.moveTo(m - 48, m); c.lineTo(m - 30, m);
  c.moveTo(m + 30, m); c.lineTo(m + 48, m);
  c.stroke();
  c.shadowColor = 'rgba(255,60,60,0.95)';
  c.shadowBlur = 16;
  c.fillStyle = '#ff4040';
  c.beginPath();
  c.arc(m, m, 7, 0, Math.PI * 2);
  c.fill();
  c.shadowBlur = 0;
  h.tex.needsUpdate = true;
}

/* Once a frame on foot: which sight is on the gun, whether the eye is behind
   it, the reticle that hangs in the world for a holo sight, and the eased
   amount of sight-up everything else reads. */
function vrSightUpdate(dt) {
  const it = currentItem();
  const w = it && it.kind === 'weapon' ? gunStats(it) : null;
  const kind = vrOnFoot() && !player.using ? vrSightKind(w) : '';
  vrSightSet(kind);
  if (webxr.sight) webxr.sight.visible = !!kind && webxr.rightActive;
  let on = false;
  const h = kind === 'holo' ? vrBuildHolo() : webxr.holo;
  if (kind && webxr.rightActive && w) {
    const spec = VR_SIGHT_SPEC[kind];
    on = (webxr.sightOn && vrSightAlign(spec, true)) || vrSightAlign(spec, false);
    // the holo reticle is there while the window is being looked through, with
    // a wider cone than the aim itself so it does not blink out as you settle
    const viewing = kind === 'holo' && (on || vrSightAlign(VR_HOLO_VIEW, false));
    if (h) {
      h.mesh.visible = viewing;
      if (viewing) {
        vrPaintHolo(w.scope === 'chevron' ? 'chevron' : 'dot');
        vrSight.f.set(0, 0, -1).applyQuaternion(webxr.rightQuat);
        h.mesh.position.copy(webxr.headPos).addScaledVector(vrSight.f, VR_HOLO_L);
        h.mesh.quaternion.copy(camera.quaternion);
        h.mesh.scale.setScalar(VR_HOLO_L * VR_HOLO_SIZE);
      }
    }
  } else if (h) {
    h.mesh.visible = false;
  }
  webxr.sightOn = on;
  webxr.aimAmt = lerp(webxr.aimAmt, on ? 1 : 0, 1 - Math.exp(-18 * dt));
  if (!on && webxr.aimAmt < 0.01) webxr.aimAmt = 0;
}

function vrBuildReticle() {
  if (webxr.reticle) return webxr.reticle;
  const cv = document.createElement('canvas');
  cv.width = VR_RET_CV;
  cv.height = VR_RET_CV;
  const ctx = cv.getContext('2d');
  // the flat #crosshair's four arms and centre dot, drawn in white (the
  // material's colour is the tint) with a dark edge so it reads on snow and
  // on sky alike
  const h = VR_RET_CV / 2;
  const gap = 12, len = 30;
  const arms = [[h - gap, h, h - gap - len, h], [h + gap, h, h + gap + len, h],
    [h, h - gap, h, h - gap - len], [h, h + gap, h, h + gap + len]];
  const stroke = (w, col) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = w;
    for (let i = 0; i < arms.length; i++) {
      ctx.beginPath();
      ctx.moveTo(arms[i][0], arms[i][1]);
      ctx.lineTo(arms[i][2], arms[i][3]);
      ctx.stroke();
    }
  };
  stroke(9, 'rgba(4,8,14,0.6)');
  stroke(5, 'rgba(255,255,255,0.95)');
  ctx.fillStyle = 'rgba(4,8,14,0.6)';
  ctx.beginPath();
  ctx.arc(h, h, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(h, h, 3.5, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, color: VR_RET_WORLD_COL,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 992;
  scene.add(mesh);
  webxr.reticle = { cv: cv, ctx: ctx, tex: tex, mesh: mesh };
  return webxr.reticle;
}

function vrReticleUpdate() {
  const r = webxr.reticle || vrBuildReticle();
  const it = currentItem();
  const w = it && it.kind === 'weapon' ? gunStats(it) : null;
  if (!vrOnFoot() || webxr.scopeAmt > 0.35 || webxr.aimAmt > 0.35 || player.using || !w || w.melee) {
    r.mesh.visible = false;
    return;
  }
  aimOrigin(vrRetO);
  aimDir(vrRetD);
  const range = w.range || 200;
  const hit = hitTest(vrRetO, vrRetD, range, null, player.team);
  const dist = Math.max(0.2, hit.dist);
  r.mesh.material.color.setHex(hit.kind === 'bot' || hit.kind === 'host' ? VR_RET_HIT_COL : VR_RET_WORLD_COL);
  // a point near the end of the gun's reach is a hint, not a hit
  r.mesh.material.opacity = dist > range * 0.75 ? 0.5 : 0.92;
  r.mesh.position.copy(vrRetO).addScaledVector(vrRetD, dist);
  // the same size on the eye at any range, within the two ends that are safe
  // to draw in front of the eye
  r.mesh.scale.setScalar(clamp(dist * 0.045, VR_RET_NEAR, VR_RET_FAR));
  r.mesh.quaternion.copy(camera.quaternion);
  r.mesh.visible = true;
}

function vrBuildScope() {
  if (webxr.scope) return webxr.scope;
  const cv = document.createElement('canvas');
  cv.width = VR_SCOPE_CV;
  cv.height = VR_SCOPE_CV;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(VR_SCOPE_SIZE, VR_SCOPE_SIZE), mat);
  // a child of the camera, like the HUD: it covers the eyes wherever they look
  mesh.position.set(0, 0, -VR_SCOPE_Z);
  mesh.renderOrder = 997;
  mesh.frustumCulled = false;
  mesh.visible = false;
  camera.add(mesh);
  webxr.scope = { cv: cv, ctx: cv.getContext('2d'), tex: tex, mesh: mesh, key: '', k: 1 };
  return webxr.scope;
}

function vrPaintScope(style, label) {
  const s = webxr.scope;
  const ctx = s.ctx;
  const C = VR_SCOPE_CV;
  const c = C / 2;
  ctx.clearRect(0, 0, C, C);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const caption = (y, col, gap) => {
    ctx.fillStyle = col;
    ctx.font = '700 26px Inter, system-ui, sans-serif';
    if ('letterSpacing' in ctx) ctx.letterSpacing = gap;
    ctx.fillText(label, c, y);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  };
  const R = style === 'sniper' ? VR_SCOPE_R_SNIPER : VR_SCOPE_R_MARKSMAN;
  // the black tube: everything outside the lens is black, as the flat
  // .lensMask blacks the page out around its circle
  ctx.beginPath();
  ctx.rect(0, 0, C, C);
  ctx.moveTo(c + R, c);
  ctx.arc(c, c, R, 0, Math.PI * 2, true);
  ctx.fillStyle = '#000';
  ctx.fill('evenodd');
  // the glass shadow at the rim, and the rim itself
  const vg = ctx.createRadialGradient(c, c, R * 0.66, c, c, R);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, style === 'sniper' ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.42)');
  ctx.beginPath();
  ctx.arc(c, c, R, 0, Math.PI * 2);
  ctx.fillStyle = vg;
  ctx.fill();
  ctx.strokeStyle = style === 'sniper' ? 'rgba(170,205,235,0.2)' : 'rgba(150,200,240,0.26)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(c, c, R - 3, 0, Math.PI * 2);
  ctx.stroke();
  // the duplex crosshair, with the mil ticks down the vertical
  const ink = style === 'sniper' ? 'rgba(4,6,8,0.94)' : 'rgba(5,8,10,0.86)';
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(c - R + 6, c);
  ctx.lineTo(c + R - 6, c);
  ctx.moveTo(c, c - R + 6);
  ctx.lineTo(c, c + R - 6);
  ctx.stroke();
  const tick = style === 'sniper' ? 16 : 11;
  const mils = style === 'sniper' ? [0.24, 0.08] : [0.08];
  for (let i = 0; i < mils.length; i++) {
    for (let sg = -1; sg <= 1; sg += 2) {
      ctx.fillRect(c - tick, c + sg * R * mils[i] - 1, tick * 2, 2);
    }
  }
  // the dot at the middle: red through a sniper, ice blue through a marksman
  ctx.shadowColor = style === 'sniper' ? 'rgba(255,60,60,0.85)' : 'rgba(120,220,255,0.85)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = style === 'sniper' ? '#ff3b3b' : '#7fe3ff';
  ctx.beginPath();
  ctx.arc(c, c, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  // the zoom, under the tube where the flat overlay puts it
  caption(c + R + 54, 'rgba(200,230,255,0.6)', '7px');
  s.tex.needsUpdate = true;
}

/* Once a frame on foot, before the gun and the frame: how far the scope is up
   (the flat game's own 14-per-second ease), the tube painted for the gun in
   hand, and the scale that keeps the overlay and the HUD where they were while
   vrScopeZoom magnifies the world through them. The scope is up only while the
   eye is actually behind its eyepiece (vrSightUpdate's sightOn), not on a
   button: a tube on a gun you are not looking through is just a tube. */
function vrScopeUpdate(dt) {
  const s = webxr.scope || vrBuildScope();
  const it = currentItem();
  const w = it && it.kind === 'weapon' ? gunStats(it) : null;
  const want = !!(vrOnFoot() && w && vrSightKind(w) === 'scope' && webxr.sightOn &&
    !player.dropping && !player.using);
  webxr.scopeAmt = lerp(webxr.scopeAmt, want ? 1 : 0, 1 - Math.exp(-14 * dt));
  if (!want && webxr.scopeAmt < 0.01) webxr.scopeAmt = 0;
  if (want) {
    const style = w.scope === 'sniper' ? 'sniper' : 'marksman';
    const label = w.scope === 'marksman' ? (w.zoom || '4X') + ' MARKSMAN'
      : (w.zoom || '8X') + ' SCOPE';
    const key = style + '|' + label;
    if (key !== s.key) {
      s.key = key;
      vrPaintScope(style, label);
    }
    // the narrowing the flat camera takes for this gun's glass, kept to a
    // range the lens can hold
    const fov = w.scopedFov || 40;
    s.k = clamp(Math.tan((35 * Math.PI) / 180) / Math.tan((fov * Math.PI) / 360), 1, 4.5);
  }
  const k = 1 + (s.k - 1) * webxr.scopeAmt;
  s.mesh.visible = webxr.scopeAmt > 0.02;
  s.mesh.material.opacity = clamp(webxr.scopeAmt, 0, 1);
  s.mesh.scale.setScalar(1 / k);
  const h = webxr.hud;
  if (h && h.mesh) {
    h.mesh.scale.setScalar(1 / k);
    h.mesh.position.set(0, VR_HUD_Y / k, VR_HUD_Z);
  }
}

/* The zoom itself: the XR eyes' own projections, the way the flat camera's fov
   narrows through a scope. Three writes each eye's projection from the XR view
   at the top of the frame and does not touch it again before drawing it
   (vendor/three.module.js, WebXRManager), so scaling them here — after the
   match has stepped, just before the render — holds for this frame's two eyes
   and is replaced by the runtime's next one. */
function vrScopeZoom() {
  const amt = webxr.scopeAmt;
  if (amt <= 0.01) return;
  const s = webxr.scope;
  if (!s) return;
  const k = 1 + (s.k - 1) * amt;
  if (k <= 1.002) return;
  const xrCam = renderer.xr.getCamera ? renderer.xr.getCamera() : null;
  const cams = xrCam && xrCam.cameras;
  if (!cams) return;
  for (let i = 0; i < cams.length; i++) {
    const cam = cams[i];
    if (!cam || !cam.projectionMatrix) continue;
    cam.projectionMatrix.elements[0] *= k;
    cam.projectionMatrix.elements[5] *= k;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  }
}

/* Off the feet — the lobby, the bus, a car, death — there is no gun in the hand
   and nothing to aim: the reticle, the sight and the lens go, and the HUD goes
   back to the size and place it was built at. */
function vrAimUiHide() {
  webxr.scopeAmt = 0;
  webxr.sightOn = false;
  webxr.aimAmt = 0;
  if (webxr.scope) webxr.scope.mesh.visible = false;
  if (webxr.reticle) webxr.reticle.mesh.visible = false;
  if (webxr.holo) webxr.holo.mesh.visible = false;
  if (webxr.sight) webxr.sight.visible = false;
  const h = webxr.hud;
  if (h && h.mesh) {
    h.mesh.scale.setScalar(1);
    h.mesh.position.set(0, VR_HUD_Y, VR_HUD_Z);
  }
}

/* ---------------- the HUD in the headset ---------------- */

function vrBuildHud() {
  if (webxr.hud) return;
  const cv = document.createElement('canvas');
  cv.width = 768;
  cv.height = 196 + VR_PROMPT_BAND;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  });
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(VR_HUD_W, VR_HUD_W * ((196 + VR_PROMPT_BAND) / 768)), mat);
  // low in the view, where a HUD sits without covering the world
  mesh.position.set(0, VR_HUD_Y, VR_HUD_Z);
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
  const PH = H - VR_PROMPT_BAND;         // the panel under the prompt band
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = 'middle';

  // the prompt band: what the left X will do, in the on-screen prompt's words
  const pr = vrPrompt();
  if (pr) {
    ctx.fillStyle = 'rgba(8,14,22,0.9)';
    vrRoundRect(ctx, 0, 0, W, 52, 18);
    ctx.fill();
    ctx.strokeStyle = pr.colour || 'rgba(122,200,255,0.55)';
    ctx.lineWidth = 2;
    vrRoundRect(ctx, 1, 1, W - 2, 50, 17);
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = pr.colour || '#ffffff';
    ctx.font = '900 28px Archivo, Inter, system-ui, sans-serif';
    ctx.fillText(vrFitText(ctx, pr.text, W - 44), W / 2, pr.tag ? 21 : 27);
    if (pr.tag) {
      ctx.fillStyle = 'rgba(196,216,236,0.72)';
      ctx.font = '800 13px Inter, system-ui, sans-serif';
      ctx.fillText(vrFitText(ctx, pr.tag, W - 44), W / 2, 41);
    }
  }
  ctx.save();
  ctx.translate(0, VR_PROMPT_BAND);

  // the backing plate: a soft rounded panel, not a black slab
  ctx.fillStyle = 'rgba(5,10,17,0.66)';
  vrRoundRect(ctx, 0, 0, W, PH, 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(122,200,255,0.2)';
  ctx.lineWidth = 2;
  vrRoundRect(ctx, 1, 1, W - 2, H - 2, 25);
  ctx.stroke();

  /* ---- health and shield: the left end ---- */
  const hpPct = clamp(player.hp / Math.max(1, player.maxHp), 0, 1);
  const totalSh = (player.shield || 0) + (player.overshield || 0);
  const maxSh = Math.max(1, (player.maxShield || 100) + (player.maxOvershield || 0));
  const shPct = clamp(totalSh / maxSh, 0, 1);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(196,216,236,0.62)';
  ctx.font = '800 15px Inter, system-ui, sans-serif';
  ctx.fillText('HEALTH', 28, 36);
  ctx.fillText('SHIELD', 28, 82);
  ctx.fillStyle = hpPct <= 0.35 ? '#ff6a6a' : '#f2f8ff';
  ctx.font = '900 40px Archivo, Inter, system-ui, sans-serif';
  ctx.fillText(String(Math.ceil(player.hp)), 28, 62);
  ctx.fillStyle = '#f2f8ff';
  ctx.fillText(String(Math.ceil(totalSh)), 28, 108);
  vrBar(ctx, 118, 22, 176, 14, hpPct, hpPct <= 0.35 ? '#ff5d5d' : '#7be86a');
  vrBar(ctx, 118, 68, 176, 14, shPct, '#4fc3ff');
  // a wide bar for the number in the corner, and the total beside it
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(170,196,224,0.55)';
  ctx.font = '700 14px Inter, system-ui, sans-serif';
  ctx.fillText('/ ' + Math.ceil(player.maxHp), 118, 46);
  ctx.fillText('/ ' + Math.ceil(maxSh), 118, 92);

  // a thin divider
  ctx.fillStyle = 'rgba(122,200,255,0.16)';
  ctx.fillRect(306, 22, 1, 152);

  /* ---- the gun in hand: the middle ---- */
  const it = currentItem();
  let mag = '—', res = '', name = 'EMPTY HANDS', kind = 'NOTHING IN HAND';
  if (it && it.kind === 'weapon') {
    const w = gunStats(it) || WEAPONS[it.type];
    name = String((w && w.name) || it.type || 'GUN').toUpperCase();
    kind = String((w && w.kind) || '').toUpperCase();
    if (weaponUsesAmmo(it)) {
      mag = String(it.mag || 0);
      res = '/ ' + ((w && player.ammo[w.ammo]) || 0);
      kind = 'AMMO · ' + String((w && w.ammo) || '').toUpperCase();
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
    kind = 'POCKET ITEM';
  } else if (it && it.kind === 'grenade') {
    name = 'GRENADE';
    mag = 'x' + (it.count || 0);
    kind = 'POCKET ITEM';
  } else if (it) {
    name = String(itemLabel ? itemLabel(it) : it.kind || '').toUpperCase();
    kind = 'POCKET ITEM';
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23f';
  ctx.font = '900 62px Archivo, Inter, system-ui, sans-serif';
  ctx.fillText(mag, 436, 82);
  if (res) {
    ctx.fillStyle = 'rgba(210,226,240,0.78)';
    ctx.font = '800 20px Inter, system-ui, sans-serif';
    ctx.fillText(res, 436, 122);
  }
  ctx.fillStyle = 'rgba(196,216,236,0.82)';
  ctx.font = '800 17px Inter, system-ui, sans-serif';
  ctx.fillText(vrFitText(ctx, name, 260), 436, 50);
  ctx.fillStyle = 'rgba(150,182,212,0.5)';
  ctx.font = '700 12px Inter, system-ui, sans-serif';
  ctx.fillText(kind, 436, 150);

  // the slots along the bottom of the gun column: what is in the bag
  if (player.inv) {
    const slots = 5, sw = 38, gap = 8;
    const x0 = 436 - (slots * sw + (slots - 1) * gap) / 2;
    for (let s = 0; s < slots; s++) {
      const it2 = player.inv[s];
      const on = s === player.slot;
      ctx.fillStyle = on ? 'rgba(74,157,255,0.82)' : 'rgba(255,255,255,0.07)';
      vrRoundRect(ctx, x0 + s * (sw + gap), 160, sw, 12, 5);
      ctx.fill();
    }
  }

  ctx.fillStyle = 'rgba(122,200,255,0.16)';
  ctx.fillRect(566, 22, 1, 152);

  /* ---- who is left and the storm: the right end ---- */
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(196,216,236,0.62)';
  ctx.font = '800 15px Inter, system-ui, sans-serif';
  ctx.fillText('ALIVE', W - 28, 34);
  ctx.fillStyle = '#f2f8ff';
  ctx.font = '900 52px Archivo, Inter, system-ui, sans-serif';
  ctx.fillText(String(vrAliveCount()), W - 28, 68);
  ctx.font = '800 16px Inter, system-ui, sans-serif';
  if (!storm.active) {
    ctx.fillStyle = 'rgba(196,216,236,0.62)';
    ctx.fillText('STORM OPEN', W - 28, 108);
  } else if (storm.state === 'waiting') {
    ctx.fillStyle = 'rgba(196,216,236,0.72)';
    ctx.fillText('STORM IN', W - 28, 104);
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 30px Archivo, Inter, system-ui, sans-serif';
    ctx.fillText(Math.ceil(Math.max(0, storm.timer)) + 's', W - 28, 128);
  } else if (storm.state === 'closing') {
    ctx.fillStyle = '#ff8a3c';
    ctx.fillText('SHRINKING', W - 28, 104);
    ctx.fillStyle = '#f2f8ff';
    ctx.font = '900 30px Archivo, Inter, system-ui, sans-serif';
    ctx.fillText(fmtTime(storm.timer), W - 28, 128);
  } else {
    ctx.fillStyle = '#ff8a3c';
    ctx.fillText('FINAL CIRCLE', W - 28, 108);
  }
  // the Kill Leader, when there is one, under the storm
  if (typeof killLeader !== 'undefined' && killLeader && killLeader.name) {
    ctx.fillStyle = '#ffd23f';
    ctx.font = '800 13px Inter, system-ui, sans-serif';
    ctx.fillText('♛ ' + vrFitText(ctx, killLeader.name, 170), W - 28, 154);
  }

  // the run: the Infinite Level, on the left edge under the health
  if (typeof runPlaylist === 'function' && runPlaylist() && typeof infiniteLevelNow === 'function') {
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(150,182,212,0.55)';
    ctx.font = '800 12px Inter, system-ui, sans-serif';
    ctx.fillText('INFINITE LVL ' + infiniteLevelNow() + ' · BEST ' +
      (typeof infiniteBest === 'function' ? infiniteBest() : 0), 28, PH - 18);
  } else {
    // the frame the headset is actually getting: a slow session and a dead one
    // look the same from inside, and they are not the same problem
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(150,182,212,0.4)';
    ctx.font = '800 11px Inter, system-ui, sans-serif';
    ctx.fillText(vrPerfText(), 28, PH - 18);
  }
  ctx.restore();
}

/* The test panel: the numbers, in the headset, in words. */
function vrPaintTest() {
  const h = webxr.hud;
  if (!h) return;
  const ctx = h.ctx;
  const W = h.cv.width, H = h.cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(6,11,18,0.88)';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(122,200,255,0.34)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);
  const line = (text, x, y, size, col, align) => {
    ctx.textAlign = align || 'left';
    ctx.fillStyle = col;
    ctx.font = '800 ' + size + 'px Inter, system-ui, sans-serif';
    ctx.fillText(text, x, y);
  };
  line('VR TEST', 12, 24, 15, '#4fc3ff');
  line(webxr.test && webxr.frames ? 'DRAWING · THE RUNTIME IS FINE' : 'WAITING FOR A FRAME', 12, 44, 11,
    webxr.frames ? '#7be86a' : '#ffd23f');
  line(vrPerfText(), 12, 66, 13, '#f2f8ff');
  const hands = (webxr.leftSrc ? 'L' : '-') + (webxr.rightSrc ? 'R' : '-');
  line('SPACE ' + (webxr.floor ? 'FLOOR' : 'SEATED') + ' · HANDS ' + hands, 12, 88, 11,
    'rgba(210,226,240,0.8)');
  line(String(webxr.diag || '').slice(0, 60), 12, 108, 10, 'rgba(160,190,220,0.72)');
  const rec = vrLogRead();
  if (rec && rec.stage) {
    line('LAST: ' + String(rec.stage).toUpperCase() + (rec.extra ? ' ' + rec.extra : ''), 12, 122, 9,
      'rgba(160,190,220,0.55)');
  }
}

function vrHudUpdate(dt) {
  const h = webxr.hud;
  if (!h) return;
  h.mesh.visible = true;
  webxr.hudT += dt;
  if (webxr.hudT < 0.25) return;
  webxr.hudT = 0;
  if (webxr.test) vrPaintTest();
  else vrPaintHud();
  h.tex.needsUpdate = true;
}

/* ---------------- ?vrtest=1: is it the headset, or is it the island? ----------------
   The same session, the same loop, the same rig and hands — but a grid, six
   posts and a cube instead of the world. If this draws in the headset and the
   game does not, the runtime and the browser are fine and the cost of the
   island is what the headset cannot pay; this panel says the numbers so it can
   be read from inside. */
let vrTestScene = null;
let vrTestCube = null;
function vrBuildTestScene() {
  if (vrTestScene) return vrTestScene;
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x0a1622);
  const grid = new THREE.GridHelper(16, 32, 0x2f7fd0, 0x17455f);
  grid.position.y = 0.02;
  s.add(grid);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 16),
    new THREE.MeshBasicMaterial({ color: 0x0d2130 })
  );
  floor.rotation.x = -Math.PI / 2;
  s.add(floor);
  const cubeMat = new THREE.MeshBasicMaterial({ color: 0x4fc3ff });
  const cube = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), cubeMat);
  cube.position.set(0, 1.35, -2.2);
  s.add(cube);
  const postMat = new THREE.MeshBasicMaterial({ color: 0x2b6f9c });
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.5, 0.22), postMat);
    post.position.set(Math.sin(a) * 4, 0.75, -Math.cos(a) * 4);
    s.add(post);
  }
  vrTestScene = s;
  vrTestCube = cube;
  return s;
}

/* ---------------- the frame ---------------- */

/* At the top of animate(), before the match steps: the hands' pose, the aim
   and the controller buttons. On foot the head also turns the body — the
   left stick is always head-relative. */
function vrBeforeFrame(dt, frame) {
  webxr.footFrame = false;
  if (!vrPresenting()) return;
  webxr.frame = frame || null;
  vrPerfTick(dt);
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
    vrAimUiHide();
  }
  // the test panel is the only thing in ?vrtest=1, and the match's camera is
  // not the one that runs there
  if (webxr.test) {
    if (vrTestCube && webxr.frames) vrTestCube.rotation.y += dt * 0.7;
    vrHudUpdate(dt);
  } else {
    // the lobby's own panel: mode, size, DEPLOY, EXIT VR (vrMenuFrame)
    vrMenuFrame(dt);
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
  vrSightUpdate(dt);
  vrScopeUpdate(dt);
  vrReticleUpdate();
  fpSyncViewClass(true);
  vrGunUpdate(dt);
  vrDamageTick();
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
  const world = (webxr.test && vrTestScene) ? vrTestScene : scene;
  if (!rig) {
    renderer.render(world, camera);
    return;
  }
  const foot = webxr.footFrame;
  if (webxr.test) {
    // the test room stands at the headset's own origin, so the cube is in front
    // of the player whatever the lobby camera is doing
    rig.position.set(0, 0, 0);
    rig.quaternion.identity();
  } else if (foot) {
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
  if (webxr.hud && !foot && !webxr.test) webxr.hud.mesh.visible = false;
  vrScopeZoom();
  renderer.render(world, camera);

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
  webxr.frames = 0;
  webxr.frameMs = 0;
  webxr.probe = 0;
  webxr.logT = 0;
  webxr.heavy = false;
  webxr.lastFrameAt = performance.now();
  webxr.drawScale = VR_DRAW_MIN + 0.12;      // small first, widened as frames land
  webxr.lost = false;
  webxr.revived = false;
  webxr.layers = (webxr.session && webxr.session.renderState &&
    webxr.session.renderState.layers !== undefined) ? 'projection' : 'gl-layer';
  if (webxr.legacy) webxr.layers += ' (asked for)';
  scopeAmount = 0;

  vrEnsureRig();
  if (webxr.test) {
    vrBuildTestScene();
    vrTestScene.add(webxr.rig);
  } else {
    scene.add(webxr.rig);
  }
  // the headset's own draw distance is applied before the first frame it draws:
  // the flat view's cull list is not what the headset can afford
  rdAccum = 1;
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
  vrBuildReticle();
  vrBuildScope();
  webxr.scopeAmt = 0;
  webxr.sightOn = false;
  webxr.aimAmt = 0;
  if (webxr.scope) {
    webxr.scope.key = '';
    webxr.scope.k = 1;
    webxr.scope.mesh.visible = false;
  }
  if (webxr.holo) webxr.holo.mesh.visible = false;
  if (webxr.sight) webxr.sight.visible = false;

  if (document.pointerLockElement) {
    try { document.exitPointerLock(); } catch (e) { /* ignore */ }
  }
  clearCombatInput();
  document.body.classList.add('vr-mode');
  fpSyncViewClass(true);
  try {
    const n = webxr.session && webxr.session.inputSources ? webxr.session.inputSources.length : 0;
    console.log('[stormfall] VR session started · space=' + (webxr.floor ? 'local-floor' : 'local') +
      ' · sources=' + n + ' · test=' + !!webxr.test);
  } catch (e) { /* console only */ }
  // the session is up; if frames never arrive, the watchdog writes that down
  vrLog('sessionstart', (webxr.test ? 'VR TEST' : (webxr.floor ? 'local-floor' : 'local')) +
    ' · ' + webxr.layers + ' path');
  vrWatchStart();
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
  webxr.menuLatch = false;
  if (webxr.menu && webxr.menu.mesh) webxr.menu.mesh.visible = false;
  document.body.classList.remove('vr-mode');
  if (webxr.hud) webxr.hud.mesh.visible = false;
  // the floating numbers are the headset's: the on-screen ones take over again
  if (webxr.dmgNums) {
    for (let i = 0; i < webxr.dmgNums.length; i++) {
      webxr.dmgNums[i].mesh.visible = false;
      webxr.dmgNums[i].used = false;
    }
  }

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
    // the model goes back under the flat eye's sight line (vrGunUpdate lifts it
    // to the hand's own line while the headset is in)
    if (fpView.gun.children.length) {
      fpView.gun.children[0].position.y = -(fpView.sight + FP_GUN_DROP);
    }
  }
  if (fpView.flash) fpView.flash.position.set(0, -FP_GUN_DROP + 0.01, -fpView.tip * FP_SCALE);
  webxr.sightOn = false;
  webxr.aimAmt = 0;
  if (webxr.holo) webxr.holo.mesh.visible = false;
  if (webxr.sight) webxr.sight.visible = false;
  if (webxr.right && webxr.right.parent) webxr.right.parent.remove(webxr.right);
  if (webxr.rig && webxr.rig.parent) webxr.rig.parent.remove(webxr.rig);
  scene.add(webxr.rig);
  scene.add(camera);
  camera.position.copy(webxr.headPos);
  camera.quaternion.copy(webxr.headQuat);
  camera.updateMatrixWorld(true);

  vrWatchStop();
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
  vrAimUiHide();
  applyGraphics();
  if (VR_CARD_QUERY) webxr.cardOpen = true;
  console.log('[stormfall] VR session ended');
  vrLog('ended', vrPerfText());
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
  webxr.lost = false;
  webxr.layers = '';
  vrUncaughtMsg = '';
  webxr.frames = 0;
  webxr.frameMs = 0;
  webxr.lastFrameAt = performance.now();
  vrLog('request');
  vrRefreshUi();
  let session = null;
  try {
    renderer.xr.enabled = true;
    /* The framebuffer is the headset's own resolution times this, and it can
       only be set before the session exists. A standalone headset pays for
       every pixel itself — twice per eye — so it opens smaller than a PC
       driving a headset: the draw distance widens again as frames land. */
    try {
      renderer.xr.setFramebufferScaleFactor(VR_STANDALONE ? 0.5 : 0.8);
      renderer.xr.setFoveation(1);
    } catch (e) { /* older runtime: the default scale */ }
    try {
      // the floor at your feet, so the headset stands at its real height
      session = await navigator.xr.requestSession('immersive-vr', {
        requiredFeatures: ['local-floor'],
        optionalFeatures: ['bounded-floor'],
      });
      webxr.floor = true;
      renderer.xr.setReferenceSpaceType('local-floor');
    } catch (errFloor) {
      /* Only a runtime that does not offer the floor is retried seated. A
         refusal — the headset busy, the player saying no — is handed straight
         back as it is, so the browser is not asked to prompt twice. */
      if (!errFloor || errFloor.name !== 'NotSupportedError') throw errFloor;
      session = await navigator.xr.requestSession('immersive-vr', {
        optionalFeatures: ['local-floor', 'bounded-floor'],
      });
      webxr.floor = false;
      renderer.xr.setReferenceSpaceType('local');
    }
    // the previous session on the newer path went quiet: take the older one
    webxr.legacy = vrLegacyWanted() ? vrUseBaseLayer(session) : false;
    if (webxr.legacy) console.log('[stormfall] VR: the older XRWebGLLayer path was asked for');
    vrLog('granted', (webxr.floor ? 'local-floor' : 'local') + (vrLegacyWanted() ? ' · old xr path' : ''));
    vrArmSession(session);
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
    vrLog('failed', (err && err.name ? err.name : 'ERROR') + '');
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

/* ---------------- the lobby, in the headset ----------------
   On a PC the lobby is the page's own DOM, clicked on the monitor. A standalone
   headset has no monitor: the DOM is not drawn, and without this the player is
   left looking at the island's own camera with nothing to press, which is
   exactly what a first Quest run reported ("no UI, all I see is spinning
   island"). So VR gets a panel of its own — mode, lobby size, DEPLOY, EXIT VR —
   hung in front of the eye and clicked with the right hand's ray: the pointer
   is the same ray the gun aims along, so what the dot covers is what the
   trigger takes. */

const VR_MENU_CV_W = 900;
const VR_MENU_CV_H = 640;
const VR_MENU_W = 1.24;                 // metres across, in the headset
const VR_MENU_H = VR_MENU_W * (VR_MENU_CV_H / VR_MENU_CV_W);
const VR_PAGE_PLAY = 'play';
const VR_PAGE_MODE = 'mode';
const VR_PAGE_PARTY = 'party';
const VR_PAGE_JOIN = 'join';

/* The panel is up whenever the headset is in the lobby (or on an end card),
   and nowhere else: in a match the match HUD is the thing on the lenses. A
   win is the exception: the win's own animation has the lenses to itself, and
   the panel comes up only after it is done, when the run is asking for
   CONTINUE RUN — then pressing CONTINUE RUN puts the panel away before the
   fall to the next match starts, so the dive plays clean in the headset too. */
function vrMenuUp() {
  if (!vrPresenting() || webxr.test) return false;
  if (state.phase === 'menu') return true;
  if (state.phase !== 'over') return false;
  // the Infinite Royale transition's beats: banner, lift, results, portal, dive,
  // impact — the panel is only up while the results wait for CONTINUE RUN
  if (typeof irCine !== 'undefined' && irCine.active) {
    return typeof irOnResults === 'function' && irOnResults();
  }
  // the older ascent: but the climb and the slam, up again only when the run
  // card's own beat arrives
  if (typeof spaceWorld !== 'undefined' && spaceWorld.active) {
    const menu = document.getElementById('runMenu');
    return !!(menu && !menu.classList.contains('hide'));
  }
  // a win waits a beat before its sequence starts, and the next match starts
  // under the landing: the panel stays down for both
  if (player.alive && !player.out && !(typeof isOG === 'function' && isOG())) return false;
  return true;
}

function vrBuildMenu() {
  if (webxr.menu && webxr.menu.mesh) return webxr.menu;
  const cv = document.createElement('canvas');
  cv.width = VR_MENU_CV_W;
  cv.height = VR_MENU_CV_H;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  const mat = new THREE.MeshBasicMaterial({
    map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(VR_MENU_W, VR_MENU_H), mat);
  // in front of the eye, a shade below the horizon like a held sign
  mesh.position.set(0, -0.04, -1.12);
  mesh.renderOrder = 998;
  mesh.frustumCulled = false;
  mesh.visible = false;
  camera.add(mesh);
  webxr.menu = {
    cv: cv, ctx: cv.getContext('2d'), tex: tex, mesh: mesh,
    rows: [], hover: -1, t: 0, ray: new THREE.Raycaster(), p: new THREE.Vector2(),
    hit: new THREE.Vector3(), dirty: true, page: VR_PAGE_PLAY,
  };
  return webxr.menu;
}

/* A text run that fits its band: the canvas is a fixed width, and a weapon's
   name is the one thing on this panel that is not written by us, so a long name
   is trimmed by the pixel width it takes rather than by a character count. */
function vrFitText(ctx, text, maxW) {
  let s = String(text || '');
  if (ctx.measureText(s).width <= maxW) return s;
  while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
  return s + '…';
}

/* A pressable band: the painter records where it drew it and the text it drew
   there, and the ray test reads the same list, so the dot and the box cannot
   disagree and the panel says what pressing it does. */
function vrMenuRow(ctx, rows, id, label, value, x, y, w, h, tone, sub) {
  rows.push({ id: id, x: x, y: y, w: w, h: h });
  const hot = webxr.menu.hover === id;
  const primary = tone === 'primary';
  const key = tone === 'key';
  ctx.fillStyle = hot
    ? (primary ? 'rgba(96,177,255,0.98)' : 'rgba(74,157,255,0.55)')
    : (primary ? 'rgba(47,111,224,0.92)' : 'rgba(255,255,255,0.055)');
  vrRoundRect(ctx, x, y, w, h, primary ? 16 : 12);
  ctx.fill();
  ctx.strokeStyle = hot ? 'rgba(255,255,255,0.6)' : 'rgba(122,178,255,0.24)';
  ctx.lineWidth = 2;
  vrRoundRect(ctx, x + 1, y + 1, w - 2, h - 2, primary ? 15 : 11);
  ctx.stroke();

  const valueW = value ? 240 : 0;
  ctx.textBaseline = 'middle';
  ctx.textAlign = key ? 'center' : 'left';
  ctx.fillStyle = primary || hot ? '#ffffff' : 'rgba(214,230,246,0.92)';
  ctx.font = '800 ' + (primary ? 34 : (key ? 32 : 24)) + 'px Inter, system-ui, sans-serif';
  ctx.fillText(vrFitText(ctx, label, w - 36 - valueW), key ? x + w / 2 : x + 20, y + (sub ? h * 0.4 : h / 2) + 1);
  if (sub) {
    ctx.fillStyle = 'rgba(176,202,232,0.72)';
    ctx.font = '700 16px Inter, system-ui, sans-serif';
    ctx.fillText(vrFitText(ctx, sub, w - 36 - valueW), x + 20, y + h * 0.74);
  }
  if (value) {
    ctx.textAlign = 'right';
    ctx.fillStyle = hot ? '#ffffff' : '#ffd23f';
    ctx.font = '800 ' + (primary ? 22 : 20) + 'px Inter, system-ui, sans-serif';
    ctx.fillText(vrFitText(ctx, value, valueW), x + w - 20, y + h / 2 + 1);
  }
}

function vrRoundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/* One line of the mode list: the one queued is lit, and a mode whose pool is
   not available right now — or that a party cannot run — says so in a word
   instead of being hidden. */
function vrModeNote(mode) {
  if (seasonIsClosed && seasonIsClosed()) return 'SEASON CLOSED';
  if (typeof partyInParty === 'function' && partyInParty()) {
    if (!net.isHost) return 'HOST PICKS';
    if (typeof partyModeOk === 'function' && !partyModeOk(mode)) return 'SOLO ONLY';
  }
  if (mode === 'og' && typeof isOG === 'function' && isOG()) return 'OWN ISLAND';
  return '';
}

/* ---------------- the party pages ----------------
   The flat page's MULTIPLAYER panel is DOM, so a headset never sees it: the
   party gets pages of its own on the same panel, speaking to the same relay
   and carrying the same six-digit room code — a host in a headset and a guest
   on a monitor (or the other way round) end up in one match. */

function vrPartyLine() {
  if (typeof partyInParty === 'function' && partyInParty()) {
    return net.isHost
      ? 'HOSTING · FRIEND CONNECTED · PRESS READY, THEN START MATCH'
      : 'IN A PARTY · PRESS READY AND WAIT FOR THE HOST';
  }
  if (net.conn || net.code) {
    return net.isHost ? 'ROOM ' + (net.code || '—') + ' IS OPEN · WAITING FOR A FRIEND'
      : (net.status || 'CONNECTING TO THE ROOM…');
  }
  const s = String(net.status || '');
  if (s && !/^NOT CONNECTED$/i.test(s)) return s;
  return 'CREATE A ROOM OR JOIN ONE WITH A 6-DIGIT CODE';
}

function vrPaintParty(ctx, rows, x, w, y) {
  const inParty = typeof partyInParty === 'function' && partyInParty();
  const inRoom = !!(net.conn || net.code);
  const hosting = inRoom && !!net.isHost;
  if (hosting && net.code) {
    // the code the friend types in, big enough to read across the room
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23f';
    ctx.font = '900 64px Archivo, Inter, system-ui, sans-serif';
    ctx.fillText(String(net.code), x + w / 2, y + 40);
    ctx.fillStyle = 'rgba(176,202,232,0.72)';
    ctx.font = '700 16px Inter, system-ui, sans-serif';
    ctx.fillText('ROOM CODE · GIVE IT TO YOUR FRIEND', x + w / 2, y + 86);
    ctx.textAlign = 'left';
    y += 110;
  }
  if (inParty) {
    const iAmHost = !!net.isHost;
    const mine = iAmHost ? party.hostReady : party.guestReady;
    const theirs = iAmHost ? party.guestReady : party.hostReady;
    vrMenuRow(ctx, rows, 12, mine ? 'CANCEL READY' : 'READY UP', mine ? 'READY' : 'NOT READY',
      x, y, w, 78, mine ? 'primary' : '',
      iAmHost
        ? 'YOU ' + (mine ? 'READY' : 'NOT READY') + ' · FRIEND ' + (theirs ? 'READY' : 'NOT READY')
        : 'YOU ' + (mine ? 'READY' : 'NOT READY') + ' · WAITING FOR THE HOST');
    y += 78 + 10;
    if (iAmHost) {
      const both = party.hostReady && party.guestReady;
      vrMenuRow(ctx, rows, 15, 'START MATCH', both ? 'GO' : '', x, y, w, 78, both ? 'primary' : '',
        (both ? 'BOTH READY · ' : 'BOTH PLAYERS MUST PRESS READY · ') + partyModeName(state.mode));
      y += 78 + 10;
    } else {
      vrMenuRow(ctx, rows, 16, 'MODE', partyModeName(state.mode), x, y, w, 62, '', 'THE HOST PICKS IT');
      y += 62 + 10;
    }
    vrMenuRow(ctx, rows, 13, 'LEAVE PARTY', '', x, y, w, 62);
    y += 62 + 10;
    vrMenuRow(ctx, rows, 14, 'BACK', '', x, y, w, 62);
    return y;
  }
  if (inRoom) {
    // a room that is open with no friend in it yet, or one being joined
    vrMenuRow(ctx, rows, 13, hosting ? 'CLOSE ROOM' : 'CANCEL', '', x, y, w, 70);
    y += 70 + 10;
    vrMenuRow(ctx, rows, 14, 'BACK', '', x, y, w, 62);
    return y;
  }
  vrMenuRow(ctx, rows, 10, 'CREATE ROOM', 'HOST', x, y, w, 84, 'primary', 'OPENS A 6-DIGIT ROOM · SHARE THE CODE');
  y += 84 + 12;
  vrMenuRow(ctx, rows, 11, 'JOIN A ROOM', '', x, y, w, 84, '', "TYPE YOUR FRIEND'S 6-DIGIT CODE");
  y += 84 + 12;
  vrMenuRow(ctx, rows, 14, 'BACK', '', x, y, w, 70);
  return y + 70;
}

/* The join page: the six digits on a pad — there is no keyboard in a headset. */
function vrPaintJoin(ctx, rows, x, w, y) {
  const code = String(webxr.joinCode || '');
  ctx.textAlign = 'center';
  const slot = 74, sgap = 14;
  const sx = x + (w - (slot * 6 + sgap * 5)) / 2;
  for (let i = 0; i < 6; i++) {
    const cx = sx + i * (slot + sgap);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    vrRoundRect(ctx, cx, y, slot, 70, 12);
    ctx.fill();
    ctx.strokeStyle = i === code.length ? 'rgba(255,210,63,0.8)' : 'rgba(122,178,255,0.24)';
    ctx.lineWidth = 2;
    vrRoundRect(ctx, cx + 1, y + 1, slot - 2, 68, 11);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 40px Archivo, Inter, system-ui, sans-serif';
    ctx.fillText(i < code.length ? code.charAt(i) : '·', cx + slot / 2, y + 37);
  }
  ctx.textAlign = 'left';
  y += 70 + 14;
  // the pad: 1-9, then DEL, 0, JOIN
  const cols = 3, cw = (w - 24) / cols, ch = 60, g = 10;
  for (let d = 1; d <= 9; d++) {
    const i = d - 1;
    vrMenuRow(ctx, rows, 20 + d, String(d), '', x + (i % cols) * (cw + g), y + Math.floor(i / cols) * (ch + g), cw, ch, 'key');
  }
  y += 3 * (ch + g);
  vrMenuRow(ctx, rows, 30, 'DEL', '', x, y, cw, ch, 'key');
  vrMenuRow(ctx, rows, 20, '0', '', x + cw + g, y, cw, ch, 'key');
  vrMenuRow(ctx, rows, 31, 'JOIN', code.length === 6 ? 'GO' : '', x + 2 * (cw + g), y, cw, ch,
    code.length === 6 ? 'primary' : 'key');
  y += ch + 10;
  vrMenuRow(ctx, rows, 32, 'BACK', '', x, y, w, 60);
  return y + 60;
}


function vrPaintMenu() {
  const m = webxr.menu;
  if (!m) return;
  const ctx = m.ctx;
  const W = VR_MENU_CV_W, H = VR_MENU_CV_H;
  const rows = [];
  ctx.textBaseline = 'middle';

  // the backing plate
  ctx.fillStyle = 'rgba(5,9,15,0.95)';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(122,200,255,0.28)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);
  // a soft wash at the top, so the panel reads as a lit surface, not a void
  const wash = ctx.createLinearGradient(0, 0, 0, 190);
  wash.addColorStop(0, 'rgba(42,96,180,0.34)');
  wash.addColorStop(1, 'rgba(42,96,180,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, 190);

  // header
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5fd0ff';
  ctx.font = '900 18px Inter, system-ui, sans-serif';
  ctx.fillText('STORMFALL', 28, 34);
  ctx.fillStyle = 'rgba(160,190,220,0.55)';
  ctx.font = '700 16px Inter, system-ui, sans-serif';
  ctx.fillText('CHAPTER ' + (typeof CHAPTER === 'number' ? CHAPTER : 2), 28 + 132, 34);
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(160,190,220,0.6)';
  ctx.fillText('v' + versionString(), W - 28, 34);

  const ending = state.phase === 'over';
  const inParty = typeof partyInParty === 'function' && partyInParty();
  const pageTitle = m.page === VR_PAGE_MODE ? 'PICK A MODE'
    : m.page === VR_PAGE_PARTY ? 'PARTY'
    : m.page === VR_PAGE_JOIN ? 'JOIN A ROOM'
    : (ending ? 'MATCH OVER' : 'READY TO DROP');
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f5faff';
  ctx.font = '900 46px Archivo, Inter, system-ui, sans-serif';
  ctx.fillText(pageTitle, 28, 84);

  // the one status line: which page this is, what the party is and what the
  // run will do — or a moment's note from vrSay when a press was refused
  const runNow = typeof runPlaylist === 'function' && runPlaylist() && typeof onARun === 'function' && onARun();
  const noted = !!webxr.note && performance.now() < webxr.noteUntil;
  let line;
  if (noted) line = webxr.note;
  else if (m.page === VR_PAGE_MODE) line = 'PICK A MODE — THE ONE LIT IS WHAT DEPLOY DROPS YOU INTO';
  else if (m.page === VR_PAGE_PARTY) line = vrPartyLine();
  else if (m.page === VR_PAGE_JOIN) line = 'TYPE THE 6-DIGIT CODE YOUR FRIEND IS HOSTING';
  else if (inParty) {
    line = net.isHost
      ? 'IN A PARTY · CODE ' + (net.code || '—') + ' · DEPLOY STARTS WHEN BOTH ARE READY'
      : 'IN A PARTY · THE HOST STARTS THE MATCH';
  } else if (runNow) line = 'ON A RUN — DEPLOY INVADES A LIVE MATCH WITH THE LOADOUT YOU WON';
  else line = ending ? 'THE NEXT DEPLOY OPENS A FRESH LOBBY' : 'DEPLOY DROPS YOU INTO THE MATCH';
  ctx.fillStyle = noted ? '#ffd23f' : 'rgba(176,202,232,0.72)';
  ctx.font = '700 17px Inter, system-ui, sans-serif';
  ctx.fillText(vrFitText(ctx, line, W - 56), 28, 116);

  ctx.fillStyle = 'rgba(122,200,255,0.3)';
  ctx.fillRect(28, 140, W - 56, 1);

  const x = 28, w = W - 56;
  let y = 158;
  if (m.page === VR_PAGE_MODE) {
    // the mode list, two columns of four, from the game's own MODE_DEFS
    const keys = MODE_KEYS.filter((k) => k !== 'fortnite' || typeof isFortnite === 'function');
    const cols = 2, colW = (w - 14) / cols, rowH = 84, gap = 12;
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const def = typeof modeDef === 'function' && state.mode === key ? modeDef() : MODE_DEFS[key];
      const cx = x + (i % cols) * (colW + 14);
      const cy = y + Math.floor(i / cols) * (rowH + gap);
      const on = state.mode === key;
      vrMenuRow(ctx, rows, 100 + i, vrFitText(ctx, def.name, colW - 40),
        on ? 'LIT' : '', cx, cy, colW, rowH, on ? 'primary' : '',
        vrModeNote(key) || (def.queue ? def.queue(1) : (def.kicker || '')));
    }
    const rowsN = Math.ceil(keys.length / cols);
    y += rowsN * (rowH + gap) + 6;
    vrMenuRow(ctx, rows, 2, 'BACK', '', x, Math.max(y, H - 190), w, 70);
    vrMenuRow(ctx, rows, 3, 'DEPLOY', '', x, Math.max(y + 82, H - 92), w, 70, 'primary');
  } else if (m.page === VR_PAGE_PARTY) {
    y = vrPaintParty(ctx, rows, x, w, y);
  } else if (m.page === VR_PAGE_JOIN) {
    y = vrPaintJoin(ctx, rows, x, w, y);
  } else {
    if (ending) {
      vrMenuRow(ctx, rows, 0, 'PLAY AGAIN', '', x, y, w, 74, 'primary');
      y += 74 + 12;
    } else {
      vrMenuRow(ctx, rows, 0, 'DEPLOY', '', x, y, w, 74, 'primary');
      y += 74 + 12;
    }
    // the line the run is on: the run card's own words, or a fresh lobby
    const note = ending && typeof canContinueRun === 'function' && canContinueRun()
      ? 'CONTINUE RUN — ' + (typeof infiniteBest === 'function' ? 'BEST #' + infiniteBest() + ' · ' : '') +
        'DROPS YOU INTO A LIVE MATCH'
      : '';
    vrMenuRow(ctx, rows, 1, 'MODE', String(modeDef().short || state.mode).toUpperCase(), x, y, w, 58, '', note);
    y += 58 + 8;
    // the party: the room code while hosting, or where the connection is
    const pv = inParty ? (net.isHost ? 'CODE ' + (net.code || '—') : 'JOINED')
      : ((net.conn || net.code) ? (net.isHost ? 'ROOM OPEN' : 'CONNECTING') : 'SOLO');
    const psub = inParty ? (net.isHost ? 'FRIEND CONNECTED' : 'WITH THE HOST')
      : ((net.conn || net.code) ? (net.isHost ? 'WAITING FOR A FRIEND' : 'JOINING THE ROOM…')
        : 'PLAY WITH A FRIEND · VR OR FLAT SCREEN');
    vrMenuRow(ctx, rows, 5, 'PARTY', pv, x, y, w, 58, '', psub);
    y += 58 + 8;
    vrMenuRow(ctx, rows, 2, 'LOBBY SIZE', String(state.botsWanted) + ' BOTS', x, y, w, 58);
    y += 58 + 8;
    vrMenuRow(ctx, rows, 3, ending ? 'LOBBY' : 'EXIT VR', '', x, y, w, 58);
    y += 58 + 8;
    if (ending && typeof canContinueRun === 'function' && canContinueRun() &&
        !(typeof isOG === 'function' && isOG())) {
      // in a party both screens have to press it, so the row says which side is
      // ready — the same switch the flat results screen's button is
      let cRow = 'CONTINUE RUN', cSub = '';
      if (inParty) {
        const iAmHost = !!(net && net.isHost);
        const ready = typeof runReady !== 'undefined' ? runReady : null;
        const mine = !!(ready && (iAmHost ? ready.host : ready.guest));
        const theirs = !!(ready && (iAmHost ? ready.guest : ready.host));
        cRow = mine ? 'CANCEL READY' : 'CONTINUE RUN';
        cSub = mine ? (theirs ? 'BOTH READY' : (iAmHost ? 'READY · WAITING FOR FRIEND' : 'READY · THE HOST STARTS'))
          : 'BOTH PLAYERS PRESS IT';
      }
      vrMenuRow(ctx, rows, 4, cRow, '', x, y, w, 58, 'primary', cSub);
      y += 58 + 8;
    }
  }

  // footer: how the panel is driven, and what the headset is getting
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(150,182,212,0.55)';
  ctx.font = '800 15px Inter, system-ui, sans-serif';
  ctx.fillText('RIGHT HAND POINTS · TRIGGER PRESSES · RIGHT STICK TURNS · LEFT STICK MOVES', 28, H - 26);
  if (webxr.frameMs > 0) {
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(150,182,212,0.4)';
    ctx.fillText(vrPerfText(), W - 28, H - 26);
  }

  // the pointer: a dot where the right hand's ray meets the panel
  if (m.hover >= 0 || m.pointing) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(m.px, m.py, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(m.px, m.py, 15, 0, Math.PI * 2);
    ctx.stroke();
  }
  m.rows = rows;
}

/* Where the right hand is pointing, on the panel, in canvas pixels. */
function vrMenuPoint() {
  const m = webxr.menu;
  if (!m) return -1;
  m.pointing = false;
  if (!webxr.aim.active) { m.hover = -1; return -1; }
  m.mesh.updateMatrixWorld(true);
  const ray = m.ray.ray;
  // the pointer is the hand's own ray (the shot's sight line sits above it)
  if (webxr.rightActive) {
    ray.origin.copy(webxr.rightPos);
    ray.direction.set(0, 0, -1).applyQuaternion(webxr.rightQuat).normalize();
  } else {
    ray.origin.copy(webxr.aim.origin);
    ray.direction.copy(webxr.aim.dir).normalize();
  }
  const hits = m.ray.intersectObject(m.mesh, false);
  if (!hits.length || !hits[0].uv) { m.hover = -1; return -1; }
  const uv = hits[0].uv;
  m.pointing = true;
  m.px = uv.x * VR_MENU_CV_W;
  m.py = (1 - uv.y) * VR_MENU_CV_H;
  let found = -1;
  for (let i = 0; i < m.rows.length; i++) {
    const r = m.rows[i];
    if (m.px >= r.x && m.px <= r.x + r.w && m.py >= r.y && m.py <= r.y + r.h) { found = r.id; break; }
  }
  if (found !== m.hover) { m.hover = found; m.dirty = true; }
  return found;
}

/* DEPLOY on the panel: the flat page's own button, with the party's rules — a
   guest waits for the host, and the host drops the party in once both have
   pressed ready. A refused press says so on the panel (vrSay), because the
   flat page's toasts are DOM and a headset never sees them. */
function vrDeploy() {
  const m = webxr.menu;
  sfx('click');
  if (typeof partyInParty === 'function' && partyInParty()) {
    if (!net.isHost) { vrSay('THE HOST STARTS THE MATCH'); sfx('reload'); return; }
    if (!party.hostReady || !party.guestReady) { vrSay('BOTH PLAYERS MUST PRESS READY'); sfx('reload'); return; }
  }
  if (m) m.page = VR_PAGE_PLAY;
  if (state.phase === 'over') { if (typeof backToMenu === 'function') backToMenu(); return; }
  if (typeof seasonIsClosed === 'function' && seasonIsClosed()) {
    if (typeof showSeasonClosed === 'function') showSeasonClosed();
    return;
  }
  startMatch();
}

const VR_MODE_CYCLE = ['br', 'duos', 'fortnite', 'ranked', 'reload', 'rumble', 'og'];
function vrMenuPress(id) {
  const m = webxr.menu;
  if (!m) return;
  if (id === 0) {
    // the drop: the lobby's own DEPLOY, minus the first/third person card —
    // the headset is the eye, so there is nothing to ask
    vrDeploy();
    return;
  }
  if (id === 1) {
    // a party host leaves out the playlists a party cannot run
    if (typeof partyInParty === 'function' && partyInParty() && !net.isHost) {
      vrSay('THE HOST PICKS THE MODE');
      sfx('reload');
      return;
    }
    const cycle = VR_MODE_CYCLE.filter((k) => !(typeof partyInParty === 'function' && partyInParty()) ||
      (typeof partyModeOk === 'function' && partyModeOk(k)));
    const at = cycle.indexOf(state.mode);
    const next = cycle[(at + 1) % cycle.length];
    if (MODE_KEYS.indexOf(next) >= 0) setMode(next);
    sfx('switch');
    return;
  }
  if (id === 2) {
    if (m.page === VR_PAGE_MODE) { m.page = VR_PAGE_PLAY; m.dirty = true; sfx('switch'); return; }
    const steps = [10, 20, 30, 40];
    const at = steps.indexOf(state.botsWanted);
    setBotCount(steps[(at + 1) % steps.length]);
    sfx('switch');
    return;
  }
  if (id === 3) {
    if (m.page === VR_PAGE_MODE) {
      m.page = VR_PAGE_PLAY;
      // the page that was just picked is the one DEPLOY drops you into
      vrDeploy();
      return;
    }
    if (state.phase === 'over') { backToMenu(); sfx('click'); return; }
    sfx('switch');
    const s = webxr.session || (renderer.xr.getSession ? renderer.xr.getSession() : null);
    if (s) { try { s.end(); } catch (e) { /* already over */ } }
    return;
  }
  if (id === 4) {
    // the run: the same thing the run card's own CONTINUE RUN does
    if (typeof canContinueRun === 'function' && canContinueRun() &&
        !(typeof isOG === 'function' && isOG())) {
      sfx('click');
      if (typeof continueInfiniteRun === 'function') continueInfiniteRun();
    }
    return;
  }
  if (id === 5) {
    // the party page: host or join a room, the same relay the flat panel uses
    m.page = VR_PAGE_PARTY;
    m.dirty = true;
    sfx('switch');
    return;
  }
  if (id === 10) {
    // create a room: it opens and its code is shown on this page
    if (typeof mpCreateRoom === 'function') mpCreateRoom();
    sfx('click');
    m.dirty = true;
    return;
  }
  if (id === 11) {
    webxr.joinCode = '';
    m.page = VR_PAGE_JOIN;
    m.dirty = true;
    sfx('switch');
    return;
  }
  if (id === 12) {
    // ready up / cancel: the same switch the flat page's READY UP button is
    if (typeof partyToggleReady === 'function') partyToggleReady();
    m.dirty = true;
    return;
  }
  if (id === 13) {
    // leave the party, close the room, or stop joining one
    if (typeof mpDisconnect === 'function') mpDisconnect();
    sfx('reload');
    m.dirty = true;
    return;
  }
  if (id === 14) {
    m.page = VR_PAGE_PLAY;
    m.dirty = true;
    sfx('switch');
    return;
  }
  if (id === 15) { vrDeploy(); return; }
  if (id === 16) { vrSay('THE HOST PICKS THE MODE'); sfx('reload'); return; }
  if (id >= 20 && id <= 29) {
    // a digit on the join pad
    const d = id - 20;
    if (webxr.joinCode.length < 6) webxr.joinCode += String(d);
    m.dirty = true;
    sfx('click');
    return;
  }
  if (id === 30) {
    webxr.joinCode = webxr.joinCode.slice(0, -1);
    m.dirty = true;
    sfx('switch');
    return;
  }
  if (id === 31) {
    if (webxr.joinCode.length !== 6) { vrSay('TYPE ALL SIX DIGITS'); sfx('reload'); return; }
    if (typeof mpJoinRoom === 'function') mpJoinRoom(webxr.joinCode);
    m.page = VR_PAGE_PARTY;
    m.dirty = true;
    sfx('click');
    return;
  }
  if (id === 32) {
    m.page = VR_PAGE_PARTY;
    m.dirty = true;
    sfx('switch');
    return;
  }
  if (id >= 100) {
    // a mode in the list
    const keys = MODE_KEYS.filter((k) => k !== 'fortnite' || typeof isFortnite === 'function');
    const key = keys[id - 100];
    if (!key) return;
    if (typeof partyInParty === 'function' && partyInParty()) {
      if (!net.isHost) { vrSay('THE HOST PICKS THE MODE'); sfx('reload'); return; }
      if (typeof partyModeOk === 'function' && !partyModeOk(key)) {
        vrSay('SOLO ONLY · THAT MODE BREAKS CO-OP');
        sfx('reload');
        return;
      }
    }
    setMode(key);
    m.page = VR_PAGE_PLAY;
    m.dirty = true;
    sfx('switch');
  }
}

/* The mode list is opened by the right stick press on the play page, and any
   press leaves it: the list is a page of the same panel, so the dot that
   hovers it is the dot that leaves it. */
function vrMenuTogglePage() {
  const m = webxr.menu;
  if (!m) return;
  m.page = m.page === VR_PAGE_PLAY ? VR_PAGE_MODE : VR_PAGE_PLAY;
  m.hover = -1;
  m.dirty = true;
  sfx('switch');
}

/* Once a frame, while the panel is up: point, press, repaint when it changed. */
function vrMenuFrame(dt) {
  const m = vrBuildMenu();
  const up = vrMenuUp();
  m.mesh.visible = up;
  if (!up) return;
  vrMenuPoint();
  const rg = webxr.rightSrc && webxr.rightSrc.gamepad;
  const press = vrBtn(rg, 0);
  if (press && !webxr.menuLatch && m.hover >= 0) vrMenuPress(m.hover);
  webxr.menuLatch = press;
  // the right stick press flips the play page to the mode list, as the lobby's
  // own left/right press does in a match
  if (vrEdge('menuPage', vrBtn(rg, 3))) vrMenuTogglePage();
  m.t += dt;
  if (m.dirty || m.t > 0.5) {
    m.t = 0;
    m.dirty = false;
    vrPaintMenu();
    m.tex.needsUpdate = true;
  }
}

function vrRefreshUi() {
  const bridge = vrBridge();
  const setState = document.getElementById('vrSetState');
  const cardState = document.getElementById('vrCardState');
  const enterBtn = document.getElementById('vrEnterBtn');
  const goBtn = document.getElementById('vrGo');
  const card = document.getElementById('vrCard');
  const diagEl = document.getElementById('vrDiag');
  const testBtn = document.getElementById('vrTest');
  let msg = '';
  let label = 'ENTER VR';
  let off = false;
  if (vrPresenting()) {
    msg = webxr.test
      ? 'VR TEST RUNNING — ' + vrPerfText()
      : 'VR RUNNING — THE HEADSET IS IN THE MATCH · ' + vrPerfText();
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
  if (diagEl) {
    // what the last attempt did, on the screen, after the fact
    const parts = [];
    const line = vrLogText();
    if (line) parts.push(line);
    if (webxr.test) parts.push('TEST MODE — A GRID AND A CUBE, NOT THE ISLAND');
    if (!vrPresenting() && vrLegacyWanted()) parts.push('THE NEXT PRESS USES THE OLDER XR PATH');
    diagEl.textContent = parts.join(' · ');
    diagEl.style.display = parts.length ? '' : 'none';
  }
  if (testBtn) {
    testBtn.textContent = webxr.test ? 'BACK TO THE GAME' : 'VR TEST';
    testBtn.disabled = webxr.starting;
  }
  if (enterBtn) { enterBtn.textContent = label; enterBtn.disabled = off; }
  if (goBtn) {
    goBtn.textContent = bridge ? 'OPEN IN BROWSER' : 'ENTER VR';
    goBtn.disabled = off;
  }
  if (card) card.classList.toggle('hide', !webxr.cardOpen || vrPresenting());
}

/* VR TEST: the same session and the same hands, over a grid and a cube instead
   of the island (see vrBuildTestScene). The page is reloaded rather than
   swapped underneath a live match, because the world it would leave behind is
   exactly the thing being ruled out — and the flag goes into storage as well
   as the address, so a host that drops the query cannot lose it. */
function vrTestToggle() {
  const on = !webxr.test;
  try { localStorage.setItem(VR_TEST_KEY, on ? '1' : '0'); } catch (e) { /* no storage */ }
  const url = new URL(location.href);
  url.searchParams.set('vr', '1');
  if (on) url.searchParams.set('vrtest', '1');
  else url.searchParams.delete('vrtest');
  location.href = url.toString();
}

/* Two things can end a session's frames without ever reaching a catch of ours:
   an exception thrown inside three's own frame callback — three's loop
   re-registers itself only after the callback returns, so one throw stops it
   for good — and the GPU context going away. Neither is visible from inside a
   headset, so both are written down where the card can show them. */
let vrUncaughtAt = 0;
let vrUncaughtMsg = '';
function vrUncaught(what, detail) {
  if (!vrPresenting() && !webxr.starting) return;
  const msg = String(detail || what || 'ERROR').slice(0, 110);
  webxr.lastErr = msg;
  // a throw on every frame (a runtime call that keeps refusing) is written
  // down once a second, not once a frame
  const now = performance.now();
  if (msg !== vrUncaughtMsg || now - vrUncaughtAt > 1000) {
    vrUncaughtMsg = msg;
    vrUncaughtAt = now;
    vrLog('error', what + ': ' + msg);
    try { console.error('[stormfall] VR ' + what + ':', detail); } catch (e) { /* console only */ }
    vrRefreshUi();
  }
}

/* three's WebGLAnimation re-arms the session's frame request only after its
   callback returns, so one throw inside three's own XR bookkeeping — a runtime
   call refusing a frame, a sub-image that is not ready — stops the headset's
   loop for good. The session's requestAnimationFrame is wrapped here: a throw
   is written down and the next frame is asked for in its place, and the wrapper
   is kept so a session that has gone quiet can be asked for one more frame
   before it is given up. */
function vrArmSession(session) {
  if (!session || typeof session.requestAnimationFrame !== 'function') return;
  if (session.__sfArmed) return;
  try {
    const raw = session.requestAnimationFrame.bind(session);
    const step = function (cb) {
      return function (time, frame) {
        let ok = true;
        try {
          cb(time, frame);
        } catch (err) {
          ok = false;
          vrUncaught('xr frame', (err && err.message) || err);
        }
        if (!ok && session.__sfStep) {
          try { raw(session.__sfStep); } catch (e) { /* the session is over */ }
        }
      };
    };
    session.requestAnimationFrame = function (cb) {
      session.__sfStep = step(cb);
      return raw(session.__sfStep);
    };
    // one more frame, with three's own callback: a session whose loop stopped
    // is not necessarily a runtime that has gone away
    session.__sfArm = function () {
      if (!session.__sfStep) return false;
      raw(session.__sfStep);
      return true;
    };
    session.__sfArmed = true;
  } catch (e) { /* the runtime kept its method: the loop is three's to keep */ }
}

/* The newer XR path — a projection layer, one texture per eye — is what three
   takes when the runtime offers it, and a session on it is what has been dying
   in a headset: a handful of frames, then nothing. The older path (one
   XRWebGLLayer with both eyes in one framebuffer) is still in every runtime,
   and three takes it when renderState.layers is not offered. Shadowing it makes
   three take that path; a session that went quiet sets the flag, so the next
   press tries the older path rather than the same one again. */
function vrUseBaseLayer(session) {
  try {
    const rs = session && session.renderState;
    if (!rs || rs.layers === undefined) return false;
    Object.defineProperty(rs, 'layers', { value: undefined, configurable: true });
    return true;
  } catch (e) { return false; }
}

function vrContextLost(ev) {

  if (!vrPresenting() && !webxr.starting) return;
  webxr.lost = true;
  // without preventDefault the browser will not even try to give the context back
  if (ev && typeof ev.preventDefault === 'function') ev.preventDefault();
  vrLog('contextlost', 'THE GPU CONTEXT WAS LOST' + (ev && ev.statusMessage ? ' — ' + ev.statusMessage : ''));
  vrRefreshUi();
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
  if (canvas) canvas.addEventListener('webglcontextlost', vrContextLost, false);
  window.addEventListener('error', (ev) => {
    vrUncaught('frame error', (ev && ev.message) || 'SCRIPT ERROR');
  });
  window.addEventListener('unhandledrejection', (ev) => {
    const r = ev && ev.reason;
    vrUncaught('promise', (r && r.message) || r || 'REJECTED');
  });
  const go = document.getElementById('vrGo');
  if (go) go.addEventListener('click', vrGoClicked);
  const enter = document.getElementById('vrEnterBtn');
  if (enter) enter.addEventListener('click', vrGoClicked);
  const close = document.getElementById('vrClose');
  if (close) close.addEventListener('click', () => { webxr.cardOpen = false; vrRefreshUi(); });
  const test = document.getElementById('vrTest');
  if (test) test.addEventListener('click', vrTestToggle);
  /* A session stops delivering frames while the page is hidden — Chrome pauses
     an XR session's loop for a hidden tab, and a headset that has gone to sleep
     behind Quest Link looks the same from here. Written down so a stall can be
     read for what it is. */
  document.addEventListener('visibilitychange', () => {
    if (!vrPresenting()) return;
    vrLog('visibility', document.hidden
      ? 'THE PAGE WENT HIDDEN — A SESSION STOPS FRAMES WHILE IT IS'
      : 'THE PAGE CAME BACK');
  });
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
  /* A session presents on its own frames. A window frame arriving while it
     does — a second loop left running by a boot that finished under a live
     session — has no XR frame to hand three, and three's camera update on a
     frame-less call is what a frozen headset looks like. */
  if (vrPresenting() && !frame) return;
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
