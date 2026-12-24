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
   and are clicked there, and the screen mirrors the headset. In the headset the
   lobby is a panel of its own in the flat game's UI 14 look — the same top row
   of tabs (play, locker, sprites, item shop, battle pass, competitive,
   multiplayer, settings), with the party and join pages under MULTIPLAYER: a
   host creates a room (a 6-digit code a flat friend types in on the MULTIPLAYER
   panel), a guest joins on the code pad, and both ready up and start — the same
   relay and the same party rules as the flat page. A headset player in a match
   sends both hands and their gun to the other screen every beat (vrNetPose),
   which poses that body's arms on the flat rig (vrPoseRig): the flat player
   sees the controllers move.

   The match HUD is the flat HUD's widgets in the headset, each a small
   transparent head-locked canvas at the edge of the view: vitals bottom-left,
   the weapon and slot cluster bottom-right, alive/storm/kill-leader status
   top-right, a compass strip along the top and the prompt bottom-centre.

   The optics are real things on the gun, the way Population: One does them, not
   a button: each gun carries its own sight on the barrel line above the hand —
   an iron ring and post, a holographic window with a red dot or a chevron in
   it, or a scope tube. Aiming is physical. Bring the sight up to your eye, put
   your eye behind it and look along the barrel: the floating hip reticle — the
   same point in the world the shot would land on, through hitTest — goes away,
   the holo reticle hangs along the barrel's own line from your eye (zero
   parallax: what it covers is what the round hits), and a sniper's or
   marksman's scope magnifies only the rear glass. Move off axis and a shadow
   creeps across the lens. The shot always follows the controller.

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
  if (vrPresenting() && webxr.aim.active) return out.copy(webxr.aim.origin);
  return out.copy(camera.position);
}

function aimDir(out) {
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
  aimDown = vrBtn(rg, 1) || (webxr.rightActive && webxr.sightOn);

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
  v.root.visible = vrOnFoot() && !!type && v.root.parent === webxr.right;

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
   window is being looked through. The scope samples a separate barrel camera
   through a per-eye aperture, leaving peripheral vision at normal scale. */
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
    anchor: 0.07, relief: [0.04, 0.6], box: 0.019, look: 0.91,
    holdBox: 0.023, holdRelief: [0.035, 0.65], holdLook: 0.86,
  },
  scope: {
    anchor: 0.039, relief: [0.045, 0.32], box: 0.022, look: 0.95,
    holdBox: 0.029, holdRelief: [0.035, 0.36], holdLook: 0.91,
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
  // Keep the reusable glass out of the disposable sight housing.
  if (webxr.scope) webxr.scope.mesh.removeFromParent();
  if (webxr.holo) webxr.holo.mesh.removeFromParent();
  webxr.sightOn = false;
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
  for (let i = -1; i <= 1; i += 2) {
    const cameras = renderer.xr.getCamera().cameras;
    const eyeCam = cameras[i < 0 ? 0 : 1];
    if (eyeCam) s.eye.setFromMatrixPosition(eyeCam.matrix).applyMatrix4(webxr.rig.matrixWorld);
    else s.eye.copy(hp).addScaledVector(s.right, i * 0.032);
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
  const mesh = vrGlass(tex, null);
  mesh.position.z = -0.069;
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 994;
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
        if (h.mesh.parent !== webxr.sight) webxr.sight.add(h.mesh);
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

// The XR subcamera supplies a different modelViewMatrix to each eye. Project
// the parallel sight line onto the glass, never outside its physical aperture.
function vrGlass(mark, target) {
  const geometry = target ? new THREE.CircleGeometry(0.026, 48) : new THREE.PlaneGeometry(0.041, 0.029);
  const material = new THREE.ShaderMaterial({
    transparent: !target, depthWrite: !!target,
    uniforms: { mark: { value: mark }, image: { value: target ? target.texture : null },
      lightIn: { value: 0 }, radius: { value: 0.168 } },
    vertexShader: `varying vec3 eye;
      varying vec2 point;
      void main(){
        eye = -modelViewMatrix[3].xyz * mat3(modelViewMatrix);
        point = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
    fragmentShader: `varying vec3 eye;
      varying vec2 point;
      uniform sampler2D mark, image;
      uniform float lightIn, radius;
      void main(){
        ${target ? `vec2 p = point / .026;
          float pupil = 1. - smoothstep(.74,1.06,length(p + eye.xy / .014));
          float relief = smoothstep(.035,.08,eye.z)*(1.-smoothstep(.26,.36,eye.z));
          vec4 ink = texture2D(mark, .5 + p*radius);
          vec3 viewColor = texture2D(image, .5 + p*.5).rgb;
          gl_FragColor = vec4(mix(vec3(.003,.009,.015), mix(viewColor,ink.rgb,ink.a),lightIn*pupil*relief),1.);`
        : `vec2 p = (point-eye.xy)/max(.002,eye.z*.068);
          if(eye.z < .03 || max(abs(p.x),abs(p.y)) > .5) discard;
          gl_FragColor = texture2D(mark,.5+p);`}
        #include <colorspace_fragment>
      }`,
  });
  return new THREE.Mesh(geometry, material);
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
  const size = VR_STANDALONE ? 320 : 512;
  const target = new THREE.WebGLRenderTarget(size, size);
  const lens = new THREE.PerspectiveCamera(3, 1, 0.03, camera.far);
  const mesh = vrGlass(tex, target);
  mesh.position.z = -0.039;
  mesh.frustumCulled = false;
  mesh.visible = false;
  webxr.scope = { cv, ctx: cv.getContext('2d'), tex, mesh, lens, target, key: '' };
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

/* A second, narrow camera feeds only the glass. Never change XR projections. */
function vrScopeUpdate(dt) {
  const active = webxr.sightKind === 'scope' && webxr.sight && webxr.rightActive;
  const want = active && webxr.sightOn && !player.dropping;
  webxr.scopeAmt = want ? lerp(webxr.scopeAmt, 1, 1 - Math.exp(-24 * dt)) : 0;
  if (!active) return;
  const s = vrBuildScope();
  if (s.mesh.parent !== webxr.sight) webxr.sight.add(s.mesh);
  s.mesh.visible = true;
  const u = s.mesh.material.uniforms;
  u.lightIn.value = webxr.scopeAmt;
  if (!want) return;
  const w = gunStats(currentItem());
  const sniper = w.scope === 'sniper';
  const zoom = clamp(parseFloat(w.zoom) || (sniper ? 8 : 4), 1, 12);
  if (s.key !== w.scope + zoom) {
    s.key = w.scope + zoom;
    vrPaintScope(sniper ? 'sniper' : 'marksman', zoom + 'X');
    u.radius.value = (sniper ? VR_SCOPE_R_SNIPER : VR_SCOPE_R_MARKSMAN) / VR_SCOPE_CV;
    s.lens.fov = 2 * Math.atan(.026 / (.18 * zoom)) * 180 / Math.PI;
    s.lens.updateProjectionMatrix();
  }
}

function vrScopeZoom() {
  const s = webxr.scope;
  if (!s || !webxr.scopeAmt || !webxr.footFrame || webxr.test) return;
  s.lens.position.copy(webxr.aim.origin);
  s.lens.quaternion.copy(webxr.rightQuat);
  const previous = renderer.getRenderTarget();
  const xr = renderer.xr.enabled, shadows = renderer.shadowMap.autoUpdate;
  const visible = webxr.rig.visible;
  try {
    webxr.rig.visible = false;
    renderer.xr.enabled = false;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(s.target);
    renderer.render(scene, s.lens);
  } finally {
    renderer.setRenderTarget(previous);
    renderer.shadowMap.autoUpdate = shadows;
    renderer.xr.enabled = xr;
    webxr.rig.visible = visible;
  }
}

/* The flat game's UI 14 ("Infinite") palette and type, for the canvases the
   headset draws (css/game.css body.ui14). */
const VR_UI = {
  plum1: '#460b4b', plum2: '#571348', rim: '#601250',
  rose: '#a94b8a', rose2: '#ad528d', yellow: '#f8fd25', onYellow: '#0d0200',
  pill: '#e6ace4', onPill: '#200828',
  blue: '#2e7bf0', blue2: '#6e6bf5',
  neon: '#3fe8ff', violet: '#b44bff',
  shield1: '#09a7db', shield2: '#17c8f5', health1: '#38c952', health2: '#a7dd3d',
  track: 'rgba(0,0,0,.6)',
  font: "'Barlow Condensed','Barlow Semi Condensed',Arial,sans-serif",
  display: "'Anton','Barlow Condensed',Impact,sans-serif",
};
function vrUiColor(c) {
  if (typeof c !== 'number') return c || '#ffffff';
  return '#' + ('000000' + (c >>> 0).toString(16)).slice(-6);
}
function vrUiFont(size, weight, display) {
  return (weight || 700) + ' ' + size + 'px ' + (display ? VR_UI.display : VR_UI.font);
}
function vrUiText(ctx, text, x, y, size, color, align, weight, display, shadow) {
  ctx.font = vrUiFont(size, weight, display);
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.shadowColor = shadow ? 'rgba(0,0,0,.9)' : 'transparent';
  ctx.shadowBlur = shadow ? Math.min(10, size * 0.22) : 0;
  ctx.fillText(String(text), x, y);
  ctx.shadowBlur = 0;
}
function vrUiFit(ctx, text, maxW, x, y, size, color, align, weight, display, shadow) {
  ctx.font = vrUiFont(size, weight, display);
  vrUiText(ctx, vrFitText(ctx, text, maxW), x, y, size, color, align, weight, display, shadow);
}
function vrUiCard(ctx, x, y, w, h, r, alpha) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(87,19,72,' + (alpha === undefined ? 0.94 : alpha) + ')');
  g.addColorStop(1, 'rgba(70,11,75,' + (alpha === undefined ? 0.94 : alpha) + ')');
  ctx.fillStyle = g;
  vrRoundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(96,18,80,.9)';
  ctx.lineWidth = 1.5;
  vrRoundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, Math.max(0, r - 0.75));
  ctx.stroke();
}
function vrUiMeter(ctx, x, y, w, h, pct, c1, c2) {
  ctx.fillStyle = VR_UI.track;
  ctx.fillRect(x, y, w, h);
  const p = clamp(pct || 0, 0, 1);
  if (p <= 0) return;
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2 || c1);
  ctx.fillStyle = g;
  ctx.fillRect(x, y, Math.max(1, w * p), h);
}
function vrUiChip(ctx, text, x, y, h, bg, fg, size) {
  ctx.font = vrUiFont(size || 15, 700);
  const tw = ctx.measureText(text).width;
  const w = tw + (size || 15) * 1.2;
  ctx.fillStyle = bg;
  vrRoundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 1);
  return w;
}
function vrMini(ctx, cx, baseY, h, sk) {
  // the flat game's .mini outfit figure, from the outfit's own colours
  const shirt = vrUiColor(sk.shirt), pants = vrUiColor(sk.pants),
    skin = vrUiColor(sk.skin), accent = vrUiColor(sk.accent);
  const u = h / 100;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 4 * u, 26 * u, 6 * u, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pants;
  ctx.fillRect(cx - 18 * u, baseY - 42 * u, 14 * u, 40 * u);
  ctx.fillRect(cx + 4 * u, baseY - 42 * u, 14 * u, 40 * u);
  ctx.fillStyle = '#1a1d24';
  ctx.fillRect(cx - 20 * u, baseY - 6 * u, 18 * u, 8 * u);
  ctx.fillRect(cx + 2 * u, baseY - 6 * u, 18 * u, 8 * u);
  ctx.fillStyle = shirt;
  ctx.fillRect(cx - 22 * u, baseY - 76 * u, 44 * u, 38 * u);
  ctx.fillStyle = accent;
  ctx.fillRect(cx - 22 * u, baseY - 76 * u, 44 * u, 7 * u);
  ctx.fillStyle = shirt;
  ctx.fillRect(cx - 32 * u, baseY - 74 * u, 10 * u, 34 * u);
  ctx.fillRect(cx + 22 * u, baseY - 74 * u, 10 * u, 34 * u);
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(cx, baseY - 89 * u, 15 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = accent;
  ctx.fillRect(cx - 16 * u, baseY - 98 * u, 32 * u, 8 * u);
  ctx.restore();
}
function vrItemColor(it) {
  if (typeof itemColor === 'function') return itemColor(it);
  if (it && it.kind === 'weapon' && typeof RARITY !== 'undefined') return RARITY[it.rarity || 0].color;
  return '#ffffff';
}

/* Off the feet — the lobby, the bus, a car, death — there is no gun in the hand
   and nothing to aim: the reticle, the sight and the lens go, and every HUD
   widget goes with them. */
function vrAimUiHide() {
  webxr.scopeAmt = 0;
  webxr.sightOn = false;
  webxr.aimAmt = 0;
  if (webxr.scope) webxr.scope.mesh.visible = false;
  if (webxr.reticle) webxr.reticle.mesh.visible = false;
  if (webxr.holo) webxr.holo.mesh.visible = false;
  if (webxr.sight) webxr.sight.visible = false;
  vrHudAllVisible(false, false);
}

/* ---------------- the HUD in the headset ---------------- */

/* The match HUD is a set of small, transparent, head-locked canvases placed
   where the flat HUD puts its widgets: vitals bottom-left, weapon cluster
   bottom-right, status top-right, prompt bottom-centre and a compass strip
   along the top. Every widget is built once and painted into its own texture. */
function vrBuildHud() {
  if (webxr.hud) return webxr.hud;
  // key, canvas w/h, world width, x, y, z
  const defs = [
    ['vitals', 420, 148, 0.42, -0.45, -0.33, -0.95],
    ['weapons', 720, 250, 0.62, 0.37, -0.34, -0.95],
    ['status', 380, 296, 0.30, 0.57, 0.31, -1.0],
    ['prompt', 600, 100, 0.52, 0.0, -0.455, -0.95],
    ['compass', 640, 46, 0.54, 0.0, 0.45, -1.0],
    ['test', 560, 280, 0.48, 0.0, 0.10, -1.0],
  ];
  const w = {};
  for (let i = 0; i < defs.length; i++) {
    const d = defs[i];
    const cv = document.createElement('canvas');
    cv.width = d[1];
    cv.height = d[2];
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    const mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(d[3], d[3] * (d[2] / d[1])), mat);
    mesh.position.set(d[4], d[5], d[6]);
    mesh.renderOrder = 999;
    mesh.frustumCulled = false;
    mesh.visible = false;
    camera.add(mesh);
    w[d[0]] = { cv: cv, ctx: cv.getContext('2d'), tex: tex, mesh: mesh };
  }
  webxr.hud = { w: w };
  return webxr.hud;
}

function vrHudAllVisible(on, testOnly) {
  const h = webxr.hud;
  if (!h) return;
  for (const k in h.w) {
    h.w[k].mesh.visible = !!on && (testOnly ? k === 'test' : k !== 'test');
  }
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

/* ---- in-match widgets, in the flat UI 14 HUD's own language ---- */

function vrHudStormInfo() {
  if (!storm.active) return { label: 'STORM', pct: 1, time: fmtTime(storm.timer || 0), tag: '' };
  if (storm.state === 'waiting') {
    const ph = typeof STORM_PHASES !== 'undefined' ? STORM_PHASES[storm.phase] : null;
    const total = ((ph && ph.wait) || Math.max(1, storm.timer)) *
      (typeof stormScale === 'function' ? stormScale() : 1);
    return {
      label: 'STORM CLOSING IN', pct: clamp(storm.timer / Math.max(0.01, total), 0, 1), time: fmtTime(storm.timer),
      tag: 'NEXT CIRCLE IN ' + Math.ceil(Math.max(0, storm.timer)) + 's',
    };
  }
  if (storm.state === 'closing') {
    return {
      label: 'STORM SHRINKING', pct: clamp(storm.timer / Math.max(0.01, storm.shrinkTotal || 1), 0, 1),
      time: fmtTime(storm.timer), tag: 'SHRINKING · ' + (storm.dps || 0) + ' DPS',
    };
  }
  return { label: 'FINAL CIRCLE', pct: 0, time: fmtTime(storm.timer || 0), tag: 'FINAL CIRCLE · ' + (storm.dps || 0) + ' DPS' };
}

function vrPaintVitals() {
  const w = webxr.hud.w.vitals;
  const ctx = w.ctx, W = w.cv.width, H = w.cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = 'middle';
  if (!player || !player.alive) return;
  const maxBoth = Math.max(1, (player.maxShield || 0) + (player.maxOvershield || 0));
  const totalSh = (player.shield || 0) + (player.overshield || 0);
  const shPct = clamp((player.shield || 0) / maxBoth, 0, 1);
  const overPct = clamp((player.overshield || 0) / maxBoth, 0, 1);
  const hpPct = clamp(player.hp / Math.max(1, player.maxHp), 0, 1);
  const bx = 6, bw = 286;

  // reload lives above the bars, as the flat HUD draws them
  if ((typeof isReload === 'function' && isReload()) || (typeof isReloadDuos === 'function' && isReloadDuos())) {
    const lives = (player.alive || player.respawnAt > 0) ? 1 + Math.max(0, player.respawnsLeft || 0) : 0;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < lives ? VR_UI.neon : 'rgba(255,255,255,0.18)';
      ctx.fillRect(6 + i * 11, 14, 7, 12);
    }
  }

  // shield track, then the lighter overshield riding on top of it
  ctx.fillStyle = VR_UI.track;
  ctx.fillRect(bx, 44, bw, 16);
  if (shPct > 0) {
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, VR_UI.shield1);
    g.addColorStop(1, VR_UI.shield2);
    ctx.fillStyle = g;
    ctx.fillRect(bx, 44, Math.max(1, bw * shPct), 16);
  }
  if (overPct > 0) {
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, '#7fe8ff');
    g.addColorStop(1, '#b8f4ff');
    ctx.fillStyle = g;
    ctx.fillRect(bx + bw * shPct, 44, Math.max(1, bw * overPct), 16);
  }
  // health track: green when healthy, red when low
  ctx.fillStyle = VR_UI.track;
  ctx.fillRect(bx, 66, bw, 22);
  if (hpPct > 0) {
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    if (hpPct <= 0.35) { g.addColorStop(0, '#d33a2a'); g.addColorStop(1, '#ff7a4a'); }
    else { g.addColorStop(0, VR_UI.health1); g.addColorStop(1, VR_UI.health2); }
    ctx.fillStyle = g;
    ctx.fillRect(bx, 66, Math.max(1, bw * hpPct), 22);
  }
  vrUiText(ctx, String(Math.ceil(totalSh)), bx + bw + 13, 52, 21, '#ffffff', 'left', 700, false, true);
  vrUiText(ctx, String(Math.ceil(player.hp)), bx + bw + 13, 78, 22, hpPct <= 0.35 ? '#ffb1a6' : '#ffffff', 'left', 700, false, true);

  // breath, only while it matters
  if (typeof playerInSea === 'function' && typeof BREATH_MAX !== 'undefined') {
    const breath = player.breath === undefined ? BREATH_MAX : player.breath;
    const frac = clamp(breath / BREATH_MAX, 0, 1);
    if (frac < 0.999 || playerInSea()) {
      ctx.fillStyle = VR_UI.track;
      ctx.fillRect(bx, 94, bw, 8);
      if (frac > 0) {
        const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        g.addColorStop(0, frac < 0.34 ? '#d33a2a' : '#2e9fe0');
        g.addColorStop(1, frac < 0.34 ? '#ff7a4a' : '#7fe3ff');
        ctx.fillStyle = g;
        ctx.fillRect(bx, 94, Math.max(1, bw * frac), 8);
      }
    }
  }

  const nm = (typeof account !== 'undefined' && account && account.signedIn && account.name)
    ? account.name.toUpperCase() : 'YOU';
  vrUiText(ctx, nm, 6, 122, 12, 'rgba(255,255,255,0.72)', 'left', 700, false, true);
}

function vrItemGlyph(ctx, it, cx, cy, size, col) {
  ctx.save();
  ctx.fillStyle = col;
  ctx.strokeStyle = col;
  if (it.kind === 'weapon') {
    ctx.fillRect(cx - size * 0.42, cy - size * 0.12, size * 0.64, size * 0.2);
    ctx.fillRect(cx + size * 0.2, cy - size * 0.09, size * 0.26, size * 0.11);
    ctx.fillRect(cx - size * 0.24, cy + size * 0.08, size * 0.14, size * 0.2);
    ctx.fillRect(cx - size * 0.42, cy - size * 0.02, size * 0.18, size * 0.28);
  } else if (it.kind === 'heal') {
    ctx.fillRect(cx - size * 0.09, cy - size * 0.3, size * 0.18, size * 0.6);
    ctx.fillRect(cx - size * 0.3, cy - size * 0.09, size * 0.6, size * 0.18);
  } else if (it.kind === 'grenade') {
    ctx.beginPath();
    ctx.arc(cx, cy + size * 0.06, size * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - size * 0.09, cy - size * 0.34, size * 0.18, size * 0.13);
  } else {
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function vrPaintWeapons() {
  const w = webxr.hud.w.weapons;
  const ctx = w.ctx, W = w.cv.width, H = w.cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = 'middle';
  if (!player || !player.alive) return;

  // the build pieces, above the cluster, as flat's buildHud
  const pieces = ['wall', 'floor', 'ramp'];
  for (let i = 0; i < 3; i++) {
    const px = 12 + i * 72;
    const sel = typeof buildState !== 'undefined' && buildState.active && buildState.piece === pieces[i];
    ctx.fillStyle = sel ? '#ffffff' : 'rgba(0,0,0,0.5)';
    vrRoundRect(ctx, px, 10, 68, 28, 4);
    ctx.fill();
    vrUiText(ctx, pieces[i].toUpperCase(), px + 34, 25, 13, sel ? '#11151a' : 'rgba(255,255,255,0.62)', 'center', 700);
  }
  // materials, right-aligned along the same row
  const fnMode = typeof isFortnite === 'function' && isFortnite();
  const mats = [];
  mats.push({ v: player.wood || 0, c: '#f0f0f0' });
  if (fnMode) {
    mats.push({ v: player.brick || 0, c: '#d88a4a' });
    mats.push({ v: player.metal || 0, c: '#c9d3de' });
  } else if ((player.gold || 0) > 0) {
    mats.push({ v: player.gold || 0, c: '#ffc844' });
  }
  let mx = W - 12;
  for (let i = mats.length - 1; i >= 0; i--) {
    const txt = String(mats[i].v);
    ctx.font = vrUiFont(22, 700);
    const tw = ctx.measureText(txt).width;
    vrUiText(ctx, txt, mx, 25, 22, '#ffffff', 'right', 700, false, true);
    ctx.fillStyle = mats[i].c;
    ctx.fillRect(mx - tw - 17, 18, 11, 11);
    mx -= tw + 30;
  }

  // the gun in hand: magazine, reserve and name at the left of the cluster
  const it = currentItem();
  let mag = '—', res = '', name = 'EMPTY', col = 'rgba(255,255,255,0.75)';
  if (it && it.kind === 'weapon') {
    const sw = gunStats(it) || WEAPONS[it.type];
    name = ((RARITY[it.rarity] ? RARITY[it.rarity].name + ' ' : '') + ((sw && sw.name) || it.type)).toUpperCase();
    col = (RARITY[it.rarity] && RARITY[it.rarity].color) || '#ffffff';
    if (weaponUsesAmmo(it)) {
      mag = String(it.mag || 0);
      res = player.reloading ? 'RELOADING' : '/ ' + ((sw && player.ammo[sw.ammo]) || 0);
    } else if (sw && sw.melee) {
      mag = '∞'; res = 'BLADE';
    } else if (sw && sw.spin) {
      mag = '∞';
      res = (typeof spinIsLaser === 'function' && spinIsLaser(sw, it.spin || 0)) ? 'LASER'
        : Math.round((typeof spinRpm === 'function' ? spinRpm(sw, it.spin || 0) : 0)) + ' RPM';
    } else {
      mag = player.reloading ? '—' : '∞';
      res = player.overheated ? 'OVERHEATED' : 'HEAT ' + Math.round(clamp(player.heat || 0, 0, 1) * 100) + '%';
    }
  } else if (it && (it.kind === 'heal' || it.kind === 'grenade')) {
    mag = 'x' + (it.count || 0);
    name = String(typeof itemLabel === 'function' ? itemLabel(it) : it.kind).toUpperCase();
    col = 'rgba(255,255,255,0.85)';
  }
  ctx.font = vrUiFont(15, 700);
  vrUiText(ctx, vrFitText(ctx, name, 192), 210, 132, 15, col, 'right', 700, false, true);
  vrUiText(ctx, mag, 210, 176, 52, '#ffffff', 'right', 700, false, true);
  if (res) vrUiText(ctx, res, 210, 210, 21, 'rgba(255,255,255,0.68)', 'right', 600, false, true);
  // the cyan rule between the magazine and the slot row
  ctx.fillStyle = VR_UI.neon;
  ctx.fillRect(224, 122, 2, 120);

  // pocket item
  const pk = (typeof POCKETS !== 'undefined' && POCKETS[player.pocketType || 'shock']) || POCKETS.shock;
  const cd = Math.max(0, player.pocketCd || 0);
  const pReady = cd <= 0.05;
  const pxs = 234, pys = 168, pws = 64, phs = 64;
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  vrRoundRect(ctx, pxs, pys, pws, phs, 6);
  ctx.fill();
  if (cd > 0.05) {
    const hgt = clamp(cd / Math.max(1, pk.cd || 15), 0, 1) * (phs - 4);
    ctx.fillStyle = (pk.color || VR_UI.neon) + '55';
    ctx.fillRect(pxs + 2, pys + phs - 2 - hgt, pws - 4, hgt);
  }
  ctx.strokeStyle = pReady ? 'rgba(255,255,255,0.4)' : 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5;
  vrRoundRect(ctx, pxs + 0.75, pys + 0.75, pws - 1.5, phs - 1.5, 5.5);
  ctx.stroke();
  vrUiText(ctx, pReady ? 'F' : String(Math.ceil(cd)), pxs + pws / 2, pys + 24, pReady ? 15 : 24,
    pReady ? 'rgba(255,255,255,0.75)' : '#ffffff', 'center', 700, false, true);
  vrUiText(ctx, String(pk.short || 'POCKET').toUpperCase(), pxs + pws / 2, pys + phs - 12, 11,
    'rgba(255,255,255,0.75)', 'center', 700, false, true);

  // the five slots, selected raised with a white inset ring and white foot band
  const x0 = 306;
  for (let i = 0; i < 5; i++) {
    const slot = player.inv ? player.inv[i] : null;
    const sel = i === player.slot;
    const sw = 74, sh = 64, sx = x0 + i * 80, sy = sel ? 158 : 168;
    const col2 = slot ? vrItemColor(slot) : null;
    if (slot) {
      const g = ctx.createLinearGradient(0, sy, 0, sy + sh);
      g.addColorStop(0, 'rgba(0,0,0,0.35)');
      g.addColorStop(1, 'rgba(0,0,0,0.62)');
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
    }
    vrRoundRect(ctx, sx, sy, sw, sh, 5);
    ctx.fill();
    ctx.lineWidth = sel ? 2 : 1;
    ctx.strokeStyle = sel ? '#ffffff' : 'rgba(255,255,255,0.16)';
    vrRoundRect(ctx, sx + (sel ? 1 : 0.5), sy + (sel ? 1 : 0.5), sw - (sel ? 2 : 1), sh - (sel ? 2 : 1), 4.5);
    ctx.stroke();
    if (slot) {
      vrItemGlyph(ctx, slot, sx + sw / 2, sy + sh / 2 - 6, 28, col2);
      if (sel) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(sx + 2, sy + sh - 17, sw - 4, 15);
      } else {
        ctx.fillStyle = col2;
        ctx.fillRect(sx + 4, sy + sh - 4, sw - 8, 3);
      }
      let cnt = '';
      if (slot.kind === 'weapon') cnt = weaponUsesAmmo(slot) ? String(slot.mag || 0) : '∞';
      else if (slot.kind === 'rod') cnt = String(slot.uses || 0);
      else if (slot.count !== undefined) cnt = 'x' + slot.count;
      if (cnt !== '') {
        vrUiText(ctx, cnt, sx + sw - 5, sy + sh - 8, 15, sel ? '#11151a' : '#ffffff', 'right', 700, false, !sel);
      }
    }
  }
}

function vrPaintStatus() {
  const w = webxr.hud.w.status;
  const ctx = w.ctx, W = w.cv.width, H = w.cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = 'middle';
  if (state.phase === 'menu') return;

  // alive and eliminations, right-aligned like the map's meta cells
  vrUiText(ctx, 'ALIVE', 10, 22, 12, 'rgba(255,255,255,0.78)', 'left', 700, false, true);
  vrUiText(ctx, String(vrAliveCount()), W - 10, 24, 42, '#ffffff', 'right', 700, false, true);
  vrUiText(ctx, 'ELIMS', 10, 58, 12, 'rgba(255,255,255,0.78)', 'left', 700, false, true);
  vrUiText(ctx, String(player.kills || 0), W - 10, 58, 26, '#ffffff', 'right', 700, false, true);

  // the storm plate
  const si = vrHudStormInfo();
  const sx = 8, sy = 80, sw = W - 16, sh = 88;
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  vrRoundRect(ctx, sx, sy, sw, sh, 4);
  ctx.fill();
  vrUiText(ctx, si.label, sx + 12, sy + 16, 11, 'rgba(255,255,255,0.8)', 'left', 700);
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(sx + 12, sy + 28, sw - 24, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(sx + 12, sy + 28, (sw - 24) * clamp(si.pct, 0, 1), 2);
  vrUiText(ctx, si.time, sx + 12, sy + 51, 28, '#ffffff', 'left', 700);
  if (si.tag) vrUiText(ctx, si.tag, sx + 12, sy + 74, 10, 'rgba(255,255,255,0.75)', 'left', 700);

  // the Kill Leader, when there is one
  let ky = 178;
  if (typeof killLeader !== 'undefined' && killLeader && killLeader.name) {
    ctx.save();
    ctx.fillStyle = '#ffc844';
    ctx.beginPath();
    ctx.moveTo(10, ky + 4);
    ctx.lineTo(16, ky + 12);
    ctx.lineTo(24, ky + 2);
    ctx.lineTo(32, ky + 12);
    ctx.lineTo(38, ky + 4);
    ctx.lineTo(36, ky + 22);
    ctx.lineTo(12, ky + 22);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    vrUiText(ctx, vrFitText(ctx, String(killLeader.name).toUpperCase(), 260), 46, ky + 8, 16,
      '#ffffff', 'left', 700, false, true);
    vrUiText(ctx, 'KILL LEADER · ' + (killLeader.kills || 0), 46, ky + 26, 11, 'rgba(255,255,255,0.75)', 'left', 700);
    ky += 50;
  }

  // the run's level, or the headset's own frame report
  if (typeof runPlaylist === 'function' && runPlaylist() && typeof infiniteLevelNow === 'function') {
    vrUiText(ctx, 'INFINITE LVL ' + infiniteLevelNow() + ' · BEST #' +
      (typeof infiniteBest === 'function' ? infiniteBest() : 0), 10, H - 28, 13,
      'rgba(255,255,255,0.72)', 'left', 700, false, true);
  }
  if (webxr.frameMs > 0) {
    vrUiText(ctx, vrPerfText(), 10, H - 10, 10, 'rgba(255,255,255,0.45)', 'left', 700);
  }
}

function vrPaintPrompt() {
  const w = webxr.hud.w.prompt;
  const ctx = w.ctx, W = w.cv.width, H = w.cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = 'middle';
  const pr = vrPrompt();
  if (pr && pr.text) {
    const words = String(pr.text).toUpperCase().split(' ');
    ctx.font = vrUiFont(23, 700);
    const gaps = [];
    let total = 0;
    for (let i = 0; i < words.length; i++) {
      gaps.push(ctx.measureText(words[i]).width);
      total += gaps[i] + (i ? 8 : 0);
    }
    let x = W / 2 - total / 2;
    let inBracket = false;
    ctx.shadowColor = 'rgba(0,0,0,0.95)';
    ctx.shadowBlur = 6;
    ctx.textAlign = 'left';
    for (let i = 0; i < words.length; i++) {
      const tok = words[i];
      const opens = tok.indexOf('[') >= 0;
      const closes = tok.indexOf(']') >= 0;
      ctx.fillStyle = tok === 'X' ? VR_UI.yellow : (inBracket || opens ? (pr.colour || '#ffffff') : '#ffffff');
      ctx.fillText(tok, x, H / 2 - (pr.tag ? 10 : 0) + 1);
      x += gaps[i] + 8;
      if (opens) inBracket = true;
      if (closes) inBracket = false;
    }
    ctx.shadowBlur = 0;
    if (pr.tag) {
      vrUiText(ctx, pr.tag, W / 2, H / 2 + 22, 14, 'rgba(255,255,255,0.72)', 'center', 700, false, true);
    }
  }
  // the hold / use bar, as flat's useBar
  let pct = -1;
  if (player.using && typeof HEALS !== 'undefined' && HEALS[player.using]) {
    pct = clamp((state.time - player.useStart) / Math.max(0.01, HEALS[player.using].time), 0, 1);
  } else if (player.channel) {
    pct = clamp((state.time - player.channel.start) /
      Math.max(0.01, player.channel.end - player.channel.start), 0, 1);
  }
  if (pct >= 0) {
    const bw = 280, bx = W / 2 - bw / 2, by = H - 18;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    vrRoundRect(ctx, bx, by, bw, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = '#e040c8';
    vrRoundRect(ctx, bx, by, Math.max(2, bw * clamp(pct, 0, 1)), 5, 2.5);
    ctx.fill();
  }
}

function vrPaintCompass() {
  const w = webxr.hud.w.compass;
  const ctx = w.ctx, W = w.cv.width, H = w.cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = 'middle';
  const yaw = typeof player.yaw === 'number' ? player.yaw : 0;
  // north is -Z, so a heading of 0 faces north and 90 faces east
  const heading = ((180 - yaw * 180 / Math.PI) % 360 + 360) % 360;
  const labels = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const cy = 20;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  vrRoundRect(ctx, 0, 4, W, 36, 8);
  ctx.fill();
  for (let deg = 0; deg < 360; deg += 15) {
    let d = deg - heading;
    if (d > 180) d -= 360;
    if (d < -180) d += 360;
    if (Math.abs(d) > 95) continue;
    const x = W / 2 + (d / 95) * (W / 2 - 10);
    const major = deg % 45 === 0;
    ctx.fillStyle = major ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.35)';
    ctx.fillRect(x - 0.5, major ? 9 : 12, 1, major ? 8 : 5);
    if (major) {
      const lbl = labels[(deg / 45) % 8];
      const card = lbl.length === 1;
      vrUiText(ctx, lbl, x, cy + 8, card ? 15 : 11, card ? '#ffffff' : 'rgba(255,255,255,0.75)', 'center', 700, false, true);
    }
  }
  // the storm direction marker
  if (storm && storm.active && storm.center) {
    const dx = storm.center.x - player.pos.x, dz = storm.center.z - player.pos.z;
    const bearing = Math.atan2(dx, -dz) * 180 / Math.PI;
    let d = ((bearing - heading) % 360 + 540) % 360 - 180;
    if (Math.abs(d) <= 95) {
      const x = W / 2 + (d / 95) * (W / 2 - 10);
      ctx.fillStyle = '#ff8a3c';
      ctx.beginPath();
      ctx.arc(x, 36, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // centre marker
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(W / 2, 2);
  ctx.lineTo(W / 2 - 5, 10);
  ctx.lineTo(W / 2 + 5, 10);
  ctx.closePath();
  ctx.fill();
}

/* The test panel: the numbers, in the headset, in words, in the UI 14 look. */
function vrPaintTest() {
  const w = webxr.hud.w.test;
  const ctx = w.ctx, W = w.cv.width, H = w.cv.height;
  ctx.clearRect(0, 0, W, H);
  ctx.textBaseline = 'middle';
  vrUiCard(ctx, 4, 4, W - 8, H - 8, 18);
  vrUiText(ctx, 'VR TEST', 24, 32, 26, VR_UI.yellow, 'left', 400, true, false);
  const ok = webxr.test && webxr.frames;
  vrUiText(ctx, ok ? 'DRAWING · THE RUNTIME IS FINE' : 'WAITING FOR A FRAME', 24, 66, 16,
    ok ? VR_UI.health2 : VR_UI.yellow, 'left', 700);
  vrUiText(ctx, vrPerfText(), 24, 94, 17, '#ffffff', 'left', 700);
  const hands = (webxr.leftSrc ? 'L' : '-') + (webxr.rightSrc ? 'R' : '-');
  vrUiText(ctx, 'SPACE ' + (webxr.floor ? 'FLOOR' : 'SEATED') + ' · HANDS ' + hands, 24, 124, 14,
    'rgba(255,255,255,0.82)', 'left', 700);
  vrUiText(ctx, String(webxr.diag || '').slice(0, 70), 24, 150, 13, 'rgba(255,255,255,0.68)', 'left', 600);
  const rec = vrLogRead();
  if (rec && rec.stage) {
    vrUiText(ctx, 'LAST: ' + String(rec.stage).toUpperCase() + (rec.extra ? ' ' + rec.extra : ''), 24, 176, 12,
      'rgba(255,255,255,0.55)', 'left', 600);
  }
}

function vrHudUpdate(dt) {
  const h = webxr.hud || vrBuildHud();
  if (!h) return;
  vrHudAllVisible(true, webxr.test);
  webxr.hudT += dt;
  if (webxr.hudT < 0.25) return;
  webxr.hudT = 0;
  if (webxr.test) {
    vrPaintTest();
    h.w.test.tex.needsUpdate = true;
    return;
  }
  vrPaintVitals();
  vrPaintWeapons();
  vrPaintStatus();
  vrPaintPrompt();
  vrPaintCompass();
  h.w.vitals.tex.needsUpdate = true;
  h.w.weapons.tex.needsUpdate = true;
  h.w.status.tex.needsUpdate = true;
  h.w.prompt.tex.needsUpdate = true;
  h.w.compass.tex.needsUpdate = true;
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
  if (!foot && !webxr.test) vrHudAllVisible(false, false);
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
  webxr.flatNear = camera.near;
  camera.near = 0.03;
  camera.updateProjectionMatrix();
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
  vrHudAllVisible(false, false);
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
  camera.near = webxr.flatNear || 0.15;
  camera.updateProjectionMatrix();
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
  if (webxr.hud) vrHudAllVisible(false, false);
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
   island"). So VR gets a panel of its own, rebuilt in the flat game's UI 14
   look: the top row of tabs, the lobby's own sections (play, locker, sprites,
   item shop, battle pass, competitive, multiplayer, settings) and the daily
   crate and Infinite Level cards on the play page. It is hung in front of the
   eye and clicked with the right hand's ray: the pointer is the same ray the
   gun aims along, so what the dot covers is what the trigger takes. */

const VR_MENU_CV_W = 1280;
const VR_MENU_CV_H = 900;
const VR_MENU_W = 1.24;                 // metres across, in the headset
const VR_MENU_H = VR_MENU_W * (VR_MENU_CV_H / VR_MENU_CV_W);
const VR_PAGE_PLAY = 'play';
const VR_PAGE_MODE = 'mode';
const VR_PAGE_PARTY = 'party';
const VR_PAGE_JOIN = 'join';
const VR_PAGE_LOCKER = 'locker';
const VR_PAGE_SPRITES = 'sprites';
const VR_PAGE_SHOP = 'shop';
const VR_PAGE_PASS = 'pass';
const VR_PAGE_COMP = 'comp';
const VR_PAGE_SETTINGS = 'settings';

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
    lockerPage: 0, lockerFilter: 'all',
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

/* A pressable band in the flat UI 14 look: a plum tile, a rose pill for the
   small chips, a neon-yellow primary button and a plum keycap for the pad. The
   painter records where it drew each one and the ray test reads the same list. */
function vrMenuRow(ctx, rows, id, label, value, x, y, w, h, tone, sub) {
  rows.push({ id: id, x: x, y: y, w: w, h: h });
  const hot = webxr.menu && webxr.menu.hover === id;
  const primary = tone === 'primary';
  const key = tone === 'key';
  const chip = tone === 'chip';
  const r = chip ? h / 2 : key ? 12 : primary ? 16 : 14;
  ctx.textBaseline = 'middle';
  if (primary) {
    ctx.fillStyle = hot ? '#ffffff' : VR_UI.yellow;
    vrRoundRect(ctx, x, y, w, h, r);
    ctx.fill();
  } else if (key) {
    const kg = ctx.createLinearGradient(0, y, 0, y + h);
    kg.addColorStop(0, hot ? 'rgba(190,88,160,0.96)' : 'rgba(105,24,92,0.96)');
    kg.addColorStop(1, hot ? 'rgba(140,52,120,0.96)' : 'rgba(70,11,75,0.96)');
    ctx.fillStyle = kg;
    vrRoundRect(ctx, x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = hot ? 'rgba(255,255,255,0.7)' : 'rgba(230,172,228,0.32)';
    ctx.lineWidth = 1.5;
    vrRoundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75);
    ctx.stroke();
  } else if (chip) {
    ctx.fillStyle = hot ? 'rgba(169,75,138,0.75)' : 'rgba(169,75,138,0.32)';
    vrRoundRect(ctx, x, y, w, h, r);
    ctx.fill();
    if (hot) {
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 1.5;
      vrRoundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r - 0.75);
      ctx.stroke();
    }
  } else {
    vrUiCard(ctx, x, y, w, h, r, hot ? 0.98 : 0.9);
    if (hot) {
      ctx.fillStyle = 'rgba(169,75,138,0.28)';
      vrRoundRect(ctx, x, y, w, h, r);
      ctx.fill();
    }
  }

  let valueW = 0;
  if (value) {
    ctx.font = vrUiFont(primary ? 16 : 18, 700);
    valueW = Math.min(w * 0.46, ctx.measureText(value).width + 14);
  }
  if (primary) {
    const maxLbl = w - 40 - valueW;
    let ls = Math.min(32, h * 0.5);
    ctx.font = vrUiFont(ls, 400, true);
    while (ls > 14 && ctx.measureText(label).width > maxLbl) {
      ls -= 1;
      ctx.font = vrUiFont(ls, 400, true);
    }
    vrUiFit(ctx, label, maxLbl, x + 20, y + (sub ? h * 0.38 : h / 2) + 2,
      ls, VR_UI.onYellow, 'left', 400, true);
    if (sub) vrUiFit(ctx, sub, w - 40, x + 20, y + h * 0.74, 14, 'rgba(13,2,0,0.72)', 'left', 700);
    if (value) vrUiFit(ctx, value, valueW, x + w - 20, y + h / 2 + 2, 16, VR_UI.onYellow, 'right', 700);
    return;
  }
  if (key) {
    vrUiFit(ctx, label, w - 16, x + w / 2, y + h / 2 + 2, Math.min(32, h * 0.5), '#ffffff', 'center', 400, true);
    return;
  }
  if (chip) {
    const cvw = value ? w * 0.46 : 0;
    vrUiFit(ctx, label, w - 28 - cvw, x + 14, y + h / 2 + 1, 14, 'rgba(255,255,255,0.75)', 'left', 700);
    if (value) vrUiFit(ctx, value, w * 0.48, x + w - 14, y + h / 2 + 1, 15, '#ffffff', 'right', 700);
    return;
  }
  const labelSize = sub ? 21 : 23;
  vrUiFit(ctx, label, w - 32 - valueW, x + 18, y + (sub ? h * 0.37 : h / 2) + 1,
    labelSize, '#ffffff', 'left', 700);
  if (sub) vrUiFit(ctx, sub, w - 32 - valueW, x + 18, y + h * 0.72, 13, 'rgba(255,255,255,0.66)', 'left', 600);
  if (value) vrUiFit(ctx, value, valueW, x + w - 18, y + h / 2 + 1, 18,
    hot ? '#ffffff' : VR_UI.pill, 'right', 700);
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
    vrUiCard(ctx, x, y, w, 156, 18, 0.9);
    vrUiText(ctx, 'ROOM CODE', x + 28, y + 30, 15, 'rgba(255,255,255,0.7)', 'left', 700);
    vrUiText(ctx, String(net.code), x + 28, y + 92, 88, VR_UI.yellow, 'left', 400, true);
    vrUiText(ctx, 'GIVE IT TO YOUR FRIEND · THEY TYPE IT ON MULTIPLAYER', x + 28, y + 136, 14,
      'rgba(255,255,255,0.66)', 'left', 600);
    y += 176;
  }
  if (inParty) {
    const iAmHost = !!net.isHost;
    const mine = iAmHost ? party.hostReady : party.guestReady;
    const theirs = iAmHost ? party.guestReady : party.hostReady;
    vrMenuRow(ctx, rows, 12, mine ? 'CANCEL READY' : 'READY UP', mine ? 'READY' : 'NOT READY',
      x, y, w, 70, mine ? 'primary' : '',
      iAmHost
        ? 'YOU ' + (mine ? 'READY' : 'NOT READY') + ' · FRIEND ' + (theirs ? 'READY' : 'NOT READY')
        : 'YOU ' + (mine ? 'READY' : 'NOT READY') + ' · WAITING FOR THE HOST');
    y += 70 + 10;
    if (iAmHost) {
      const both = party.hostReady && party.guestReady;
      vrMenuRow(ctx, rows, 15, 'START MATCH', both ? 'GO' : '', x, y, w, 70, both ? 'primary' : '',
        (both ? 'BOTH READY · ' : 'BOTH PLAYERS MUST PRESS READY · ') + partyModeName(state.mode));
      y += 70 + 10;
    } else {
      vrMenuRow(ctx, rows, 16, 'MODE', partyModeName(state.mode), x, y, w, 56, '', 'THE HOST PICKS IT');
      y += 56 + 10;
    }
    vrMenuRow(ctx, rows, 13, 'LEAVE PARTY', '', x, y, w, 56);
    y += 56 + 10;
    vrMenuRow(ctx, rows, 14, 'BACK', '', x, y, w, 56);
    return y;
  }
  if (inRoom) {
    vrMenuRow(ctx, rows, 13, hosting ? 'CLOSE ROOM' : 'CANCEL', '', x, y, w, 64);
    y += 64 + 10;
    vrMenuRow(ctx, rows, 14, 'BACK', '', x, y, w, 56);
    return y;
  }
  vrMenuRow(ctx, rows, 10, 'CREATE ROOM', 'HOST', x, y, w, 76, 'primary', 'OPENS A 6-DIGIT ROOM · SHARE THE CODE');
  y += 76 + 12;
  vrMenuRow(ctx, rows, 11, 'JOIN A ROOM', '', x, y, w, 76, '', "TYPE YOUR FRIEND'S 6-DIGIT CODE");
  y += 76 + 12;
  vrMenuRow(ctx, rows, 14, 'BACK', '', x, y, w, 56);
  return y + 56;
}

/* The join page: the six digits on a pad — there is no keyboard in a headset. */
function vrPaintJoin(ctx, rows, x, w, y) {
  const code = String(webxr.joinCode || '');
  ctx.textAlign = 'center';
  const slot = 82, sgap = 14;
  const sx = x + (w - (slot * 6 + sgap * 5)) / 2;
  for (let i = 0; i < 6; i++) {
    const cx = sx + i * (slot + sgap);
    ctx.fillStyle = 'rgba(70,11,75,0.82)';
    vrRoundRect(ctx, cx, y, slot, 78, 12);
    ctx.fill();
    ctx.strokeStyle = i === code.length ? VR_UI.pill : 'rgba(230,172,228,0.22)';
    ctx.lineWidth = i === code.length ? 2.5 : 1.5;
    vrRoundRect(ctx, cx + 1, y + 1, slot - 2, 76, 11);
    ctx.stroke();
    vrUiText(ctx, i < code.length ? code.charAt(i) : '·', cx + slot / 2, y + 40, 42,
      i < code.length ? '#ffffff' : 'rgba(230,172,228,0.5)', 'center', 400, true);
  }
  ctx.textAlign = 'left';
  y += 78 + 18;
  const cols = 3, kpad = 760, kx = x + (w - kpad) / 2, cw = (kpad - 24) / cols, ch = 62, g = 12;
  for (let d = 1; d <= 9; d++) {
    const i = d - 1;
    vrMenuRow(ctx, rows, 20 + d, String(d), '', kx + (i % cols) * (cw + g), y + Math.floor(i / cols) * (ch + g), cw, ch, 'key');
  }
  y += 3 * (ch + g);
  vrMenuRow(ctx, rows, 30, 'DEL', '', kx, y, cw, ch, 'key');
  vrMenuRow(ctx, rows, 20, '0', '', kx + cw + g, y, cw, ch, 'key');
  vrMenuRow(ctx, rows, 31, 'JOIN', code.length === 6 ? 'GO' : '', kx + 2 * (cw + g), y, cw, ch,
    code.length === 6 ? 'primary' : 'key');
  y += ch + 14;
  vrMenuRow(ctx, rows, 32, 'BACK', '', kx, y, kpad, 56);
  return y + 56;
}


function vrPaintMenu() {
  const m = webxr.menu;
  if (!m) return;
  const ctx = m.ctx;
  const W = VR_MENU_CV_W, H = VR_MENU_CV_H;
  const rows = [];
  ctx.textBaseline = 'middle';
  ctx.globalAlpha = 1;
  vrPaintMenuBg(ctx, W, H);
  vrPaintTopBar(ctx, rows, W);
  const x = 44, w = W - 88;
  if (m.page === VR_PAGE_MODE) vrPageMode(ctx, rows, x, w);
  else if (m.page === VR_PAGE_PARTY) vrPageParty(ctx, rows, x, w);
  else if (m.page === VR_PAGE_JOIN) vrPageJoin(ctx, rows, x, w);
  else if (m.page === VR_PAGE_LOCKER) vrPageLocker(ctx, rows, x, w);
  else if (m.page === VR_PAGE_SPRITES) vrPageSprites(ctx, rows, x, w);
  else if (m.page === VR_PAGE_SHOP) vrPageShop(ctx, rows, x, w);
  else if (m.page === VR_PAGE_PASS) vrPagePass(ctx, rows, x, w);
  else if (m.page === VR_PAGE_COMP) vrPageComp(ctx, rows, x, w);
  else if (m.page === VR_PAGE_SETTINGS) vrPageSettings(ctx, rows, x, w);
  else vrPagePlay(ctx, rows, x, w);

  // footer: how the panel is driven, and what the headset is getting
  vrUiText(ctx, 'RIGHT HAND POINTS · TRIGGER PRESSES · RIGHT STICK TURNS · LEFT STICK MOVES', 44, H - 20, 13,
    'rgba(255,255,255,0.42)', 'left', 600);
  if (webxr.frameMs > 0) {
    vrUiText(ctx, vrPerfText(), W - 44, H - 20, 13, 'rgba(255,255,255,0.35)', 'right', 600);
  }

  // the pointer: a dot where the right hand's ray meets the panel
  if ((m.hover >= 0 || m.pointing) && typeof m.px === 'number' && typeof m.py === 'number') {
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

/* ---------------- the UI 14 lobby pages ---------------- */

const VR_TABS = [
  { id: 200, page: VR_PAGE_PLAY, label: 'PLAY' },
  { id: 201, page: VR_PAGE_LOCKER, label: 'LOCKER' },
  { id: 202, page: VR_PAGE_SPRITES, label: 'SPRITES' },
  { id: 203, page: VR_PAGE_SHOP, label: 'ITEM SHOP' },
  { id: 204, page: VR_PAGE_PASS, label: 'BATTLE PASS' },
  { id: 205, page: VR_PAGE_COMP, label: 'COMPETITIVE' },
  { id: 206, page: VR_PAGE_PARTY, label: 'MULTIPLAYER' },
  { id: 207, page: VR_PAGE_SETTINGS, label: 'SETTINGS' },
];

function vrPaintMenuBg(ctx, W, H) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#41035a');
  g.addColorStop(0.46, '#57166a');
  g.addColorStop(1, '#1e0326');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  let rg = ctx.createRadialGradient(W * 0.8, 40, 0, W * 0.8, 40, W * 0.62);
  rg.addColorStop(0, 'rgba(185,62,91,0.82)');
  rg.addColorStop(1, 'rgba(185,62,91,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);
  rg = ctx.createRadialGradient(W * 0.14, 0, 0, W * 0.14, 0, W * 0.62);
  rg.addColorStop(0, 'rgba(88,36,110,0.92)');
  rg.addColorStop(1, 'rgba(88,36,110,0)');
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 70; i++) {
    const sx = (i * 197 + 61) % W;
    const sy = (i * 113 + 29) % 540;
    const rr = 0.6 + ((i * 7) % 5) * 0.25;
    ctx.globalAlpha = 0.18 + ((i * 13) % 7) * 0.07;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx, sy, rr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const fg = ctx.createLinearGradient(0, H - 190, 0, H);
  fg.addColorStop(0, 'rgba(30,3,38,0)');
  fg.addColorStop(1, 'rgba(12,2,17,0.9)');
  ctx.fillStyle = fg;
  ctx.fillRect(0, H - 190, W, 190);
}

function vrPaintTopBar(ctx, rows, W) {
  const hg = ctx.createLinearGradient(0, 0, 0, 84);
  hg.addColorStop(0, 'rgba(24,3,34,0.72)');
  hg.addColorStop(1, 'rgba(24,3,34,0)');
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, W, 84);
  // brand mark and wordmark
  ctx.save();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(36, 26);
  ctx.lineTo(52, 20);
  ctx.lineTo(68, 26);
  ctx.lineTo(68, 38);
  ctx.quadraticCurveTo(66, 50, 52, 55);
  ctx.quadraticCurveTo(38, 50, 36, 38);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(44, 32);
  ctx.lineTo(60, 32);
  ctx.moveTo(44, 40);
  ctx.lineTo(56, 40);
  ctx.stroke();
  ctx.restore();
  ctx.font = vrUiFont(25, 400, true);
  const brandW = ctx.measureText('STORMFALL').width;
  vrUiText(ctx, 'STORMFALL', 78, 39, 25, '#ffffff', 'left', 400, true, true);
  const chapTxt = 'CHAPTER ' + (typeof CHAPTER === 'number' ? CHAPTER : 2);
  ctx.font = vrUiFont(11, 700);
  const chapW = ctx.measureText(chapTxt).width;
  const chapX = 78 + brandW + 10;
  vrUiText(ctx, chapTxt, chapX, 41, 11, 'rgba(255,214,244,0.78)', 'left', 700);
  // wallet and version on the right
  const verTxt = 'v' + (typeof versionString === 'function' ? versionString() : '12.26.0');
  ctx.font = vrUiFont(13, 700);
  const verW = ctx.measureText(verTxt).width;
  vrUiText(ctx, verTxt, W - 28, 39, 13, 'rgba(255,255,255,0.55)', 'right', 700);
  const drawWallet = (label, value, kind, right) => {
    ctx.font = vrUiFont(17, 700);
    const tw = ctx.measureText(value).width;
    const cw = 46 + tw + 16;
    const cx = right - cw;
    ctx.fillStyle = 'rgba(74,16,70,0.62)';
    vrRoundRect(ctx, cx, 19, cw, 38, 19);
    ctx.fill();
    const cg = ctx.createLinearGradient(0, 26, 0, 50);
    if (kind === 'cash') { cg.addColorStop(0, '#4cd964'); cg.addColorStop(1, '#1f8f3d'); }
    else { cg.addColorStop(0, '#d9c4f0'); cg.addColorStop(1, '#b79ce0'); }
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx + 23, 38, 13, 0, Math.PI * 2);
    ctx.fill();
    vrUiText(ctx, label, cx + 23, 39, 12, kind === 'cash' ? '#04230f' : '#2a1140', 'center', 700);
    vrUiText(ctx, value, cx + 44, 39, 17, '#ffffff', 'left', 700);
    return cx;
  };
  const vbTxt = String(profile && profile.vbucks !== undefined ? profile.vbucks : 0);
  const cashTxt = String(profile && profile.cash !== undefined ? profile.cash : 0);
  const vbLeft = drawWallet('V', vbTxt, 'vb', W - 28 - verW - 18);
  const cashLeft = drawWallet('$', cashTxt, 'cash', vbLeft - 8);

  // the tab row: shrink the type and padding until all eight tabs fit
  ctx.textBaseline = 'middle';
  const tx0 = Math.max(246, chapX + chapW + 12);
  const maxX = cashLeft - 14;
  let tabSize = 10, tabPad = 4;
  let fitted = false;
  for (let size = 14; size >= 9.5 && !fitted; size -= 0.5) {
    ctx.font = vrUiFont(size, 700);
    let total = 0;
    for (let i = 0; i < VR_TABS.length; i++) total += ctx.measureText(VR_TABS[i].label).width + 4;
    if (tx0 + total + VR_TABS.length * 12 <= maxX) {
      tabSize = size;
      tabPad = Math.max(4, Math.min(10, Math.floor((maxX - tx0 - total) / (VR_TABS.length * 2))));
      fitted = true;
    }
  }
  if (!fitted) {
    ctx.font = vrUiFont(10, 700);
    let total = 0;
    for (let i = 0; i < VR_TABS.length; i++) total += ctx.measureText(VR_TABS[i].label).width + 2;
    tabSize = 10;
    tabPad = Math.max(2, Math.min(6, Math.floor((maxX - tx0 - total) / (VR_TABS.length * 2))));
  }
  let tx = tx0;
  for (let i = 0; i < VR_TABS.length; i++) {
    const t = VR_TABS[i];
    ctx.font = vrUiFont(tabSize, 700);
    const tw = ctx.measureText(t.label).width;
    const w = tw + tabPad * 2;
    const active = webxr.menu.page === t.page ||
      (t.page === VR_PAGE_PLAY && webxr.menu.page === VR_PAGE_MODE) ||
      (t.page === VR_PAGE_PARTY && webxr.menu.page === VR_PAGE_JOIN);
    const hot = webxr.menu.hover === t.id;
    if (active) {
      ctx.fillStyle = VR_UI.pill;
      vrRoundRect(ctx, tx, 21, w, 34, 12);
      ctx.fill();
    } else if (hot) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      vrRoundRect(ctx, tx, 21, w, 34, 12);
      ctx.fill();
    }
    ctx.fillStyle = active ? VR_UI.onPill : '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(t.label, tx + w / 2, 39);
    rows.push({ id: t.id, x: tx, y: 18, w: w, h: 40 });
    tx += w + 2;
  }
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(0, 76, W, 1);
}

function vrWrapLines(ctx, text, maxW, maxLines) {
  const words = String(text || '').replace(/<[^>]*>/g, '').split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (let i = 0; i < words.length; i++) {
    const trial = cur ? cur + ' ' + words[i] : words[i];
    if (ctx.measureText(trial).width <= maxW || !cur) cur = trial;
    else {
      lines.push(cur);
      cur = words[i];
      if (lines.length >= maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines) {
    const last = lines[maxLines - 1];
    if (ctx.measureText(last).width > maxW) lines[maxLines - 1] = vrFitText(ctx, last, maxW);
  }
  return lines;
}

function vrPageHead(ctx, title, sub, rightText) {
  vrUiText(ctx, title, 44, 112, 42, '#ffffff', 'left', 400, true, true);
  if (rightText) vrUiText(ctx, rightText, VR_MENU_CV_W - 44, 118, 16, VR_UI.pill, 'right', 700);
  if (sub) vrUiText(ctx, sub, 44, 146, 14, 'rgba(255,255,255,0.68)', 'left', 600);
}

function vrPagePlay(ctx, rows, x, w) {
  const def = modeDef();
  const ending = state.phase === 'over';
  const inParty = typeof partyInParty === 'function' && partyInParty();
  const runNow = typeof runPlaylist === 'function' && runPlaylist() && typeof onARun === 'function' && onARun();
  const canCont = ending && typeof canContinueRun === 'function' && canContinueRun() &&
    !(typeof isOG === 'function' && isOG());
  const noted = !!webxr.note && performance.now() < webxr.noteUntil;

  // the mode card, bottom-left as the flat lobby's
  vrUiCard(ctx, 44, 104, 600, 360, 22, 0.92);
  const chipY = 404;
  vrUiText(ctx, 'SELECTED MODE · ' + String(def.kicker || state.mode).toUpperCase(), 72, 136, 14,
    VR_UI.pill, 'left', 700);
  const words = String(def.name || 'BATTLE ROYALE').toUpperCase().split(' ');
  const lines = words.length > 1 ? [words[0], words.slice(1).join(' ')] : [words[0]];
  let bigSize = 74;
  ctx.font = vrUiFont(bigSize, 400, true);
  for (let i = 0; i < lines.length; i++) {
    if (ctx.measureText(lines[i]).width > 540) bigSize = 54;
  }
  ctx.font = vrUiFont(bigSize, 400, true);
  for (let i = 0; i < lines.length; i++) {
    vrUiText(ctx, lines[i], 72, 194 + i * (bigSize + 2), bigSize, '#ffffff', 'left', 400, true, true);
  }
  let ty = 194 + (lines.length - 1) * (bigSize + 2) + bigSize * 0.72 + 12;
  if (runNow) {
    vrUiText(ctx, 'ON A RUN · BEST #' + (typeof infiniteBest === 'function' ? infiniteBest() : 0), 72, ty, 20,
      VR_UI.yellow, 'left', 700, false, true);
    ty += 28;
  }
  ctx.font = vrUiFont(15, 600);
  const descLines = vrWrapLines(ctx, def.desc || '', 540, runNow ? 1 : 2);
  for (let i = 0; i < descLines.length; i++) {
    vrUiText(ctx, descLines[i], 72, ty + i * 20, 15, 'rgba(255,255,255,0.72)', 'left', 600);
  }
  // rose chips: mode, lobby size, party
  const pv = inParty ? (net.isHost ? 'CODE ' + (net.code || '—') : 'JOINED')
    : ((net.conn || net.code) ? (net.isHost ? 'OPEN' : 'JOINING') : 'SOLO');
  vrMenuRow(ctx, rows, 1, 'MODE', String(def.short || state.mode).toUpperCase(), 72, chipY, 174, 46, 'chip');
  vrMenuRow(ctx, rows, 2, 'LOBBY', String(state.botsWanted) + ' BOTS', 254, chipY, 180, 46, 'chip');
  vrMenuRow(ctx, rows, 5, 'PARTY', pv, 442, chipY, 174, 46, 'chip');

  // the deploy / continue button
  let py = 484;
  if (canCont) {
    let cRow = 'CONTINUE RUN', cSub = 'DROPS YOU INTO A LIVE MATCH';
    if (inParty) {
      const iAmHost = !!(net && net.isHost);
      const ready = typeof runReady !== 'undefined' ? runReady : null;
      const mine = !!(ready && (iAmHost ? ready.host : ready.guest));
      const theirs = !!(ready && (iAmHost ? ready.guest : ready.host));
      cRow = mine ? 'CANCEL READY' : 'CONTINUE RUN';
      cSub = mine ? (theirs ? 'BOTH READY' : (iAmHost ? 'READY · WAITING FOR FRIEND' : 'READY · THE HOST STARTS'))
        : 'BOTH PLAYERS PRESS IT';
    }
    vrMenuRow(ctx, rows, 4, cRow, '', 44, py, 600, 78, 'primary', cSub);
    py += 86;
    vrMenuRow(ctx, rows, 0, 'PLAY AGAIN', '', 44, py, 600, 50);
    py += 58;
  } else {
    const sub = ending ? 'THE NEXT DEPLOY OPENS A FRESH LOBBY'
      : (runNow ? 'ON A RUN — INVADES A LIVE MATCH WITH THE LOADOUT YOU WON'
        : 'DROP INTO ' + def.name + (inParty ? ' WITH YOUR PARTY' : ''));
    vrMenuRow(ctx, rows, 0, ending ? 'PLAY AGAIN' : 'DEPLOY', '', 44, py, 600, 78, 'primary', sub);
    py += 94;
  }
  const noted2 = !!webxr.note && performance.now() < webxr.noteUntil;
  let line;
  if (noted2) line = webxr.note;
  else if (inParty) {
    line = net.isHost
      ? 'IN A PARTY · CODE ' + (net.code || '—') + ' · DEPLOY STARTS WHEN BOTH ARE READY'
      : 'IN A PARTY · THE HOST STARTS THE MATCH';
  } else if (runNow) line = 'ON A RUN — DEPLOY INVADES A LIVE MATCH WITH THE LOADOUT YOU WON';
  else line = ending ? 'THE NEXT DEPLOY OPENS A FRESH LOBBY' : 'DEPLOY DROPS YOU INTO THE MATCH';
  ctx.font = vrUiFont(14, 600);
  vrUiFit(ctx, line, 600, 44, py - 4, 14, noted2 ? VR_UI.yellow : 'rgba(255,255,255,0.62)', 'left', 600);
  vrMenuRow(ctx, rows, 3, ending ? 'LOBBY' : 'EXIT VR', '', 44, py + 18, 600, 48);

  // right column: the Infinite Level orb and the daily crate
  const ix = 668, iw = 568;
  const ig = ctx.createLinearGradient(ix, 104, ix + iw, 394);
  ig.addColorStop(0, VR_UI.blue);
  ig.addColorStop(1, VR_UI.blue2);
  ctx.fillStyle = ig;
  vrRoundRect(ctx, ix, 104, iw, 290, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  vrRoundRect(ctx, ix + 0.75, 104.75, iw - 1.5, 288.5, 21.5);
  ctx.stroke();
  vrUiText(ctx, 'INFINITE ROYALE', ix + 28, 138, 24, '#ffffff', 'left', 400, true, true);
  const orbX = ix + 142, orbY = 244, orbR = 82;
  const og = ctx.createRadialGradient(orbX - 24, orbY - 30, 6, orbX, orbY, orbR);
  og.addColorStop(0, '#c8b6ff');
  og.addColorStop(0.45, VR_UI.violet);
  og.addColorStop(1, '#2424b8');
  ctx.fillStyle = og;
  ctx.beginPath();
  ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
  ctx.stroke();
  vrUiText(ctx, String(runNow ? (typeof infiniteLevelNow === 'function' ? infiniteLevelNow() : 1) : 0),
    orbX, orbY + 4, 92, '#ffffff', 'center', 400, true, true);
  vrUiText(ctx, 'INFINITE LEVEL', orbX, 352, 14, 'rgba(255,255,255,0.82)', 'center', 700);
  const rx = ix + 262;
  vrUiText(ctx, 'PERSONAL BEST', rx, 190, 14, 'rgba(255,255,255,0.78)', 'left', 700);
  vrUiText(ctx, '›  #' + (typeof infiniteBest === 'function' ? infiniteBest() : 0), rx, 236, 46,
    '#ffffff', 'left', 400, true, true);
  ctx.fillStyle = runNow ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.28)';
  vrRoundRect(ctx, rx, 280, 220, 36, 18);
  ctx.fill();
  vrUiText(ctx, runNow ? 'RUN IN PROGRESS' : 'NO RUN YET', rx + 110, 299, 14, '#ffffff', 'center', 700);
  vrUiText(ctx, 'INFINITE ELIMS · ' + ((profile && profile.infiniteKills) || 0) + ' / 100', rx, 346, 13,
    'rgba(255,255,255,0.75)', 'left', 600);

  // daily crate card
  const cy = 410, ch = 330;
  vrUiCard(ctx, ix, cy, iw, ch, 22, 0.92);
  const now = Date.now();
  const ready = typeof dailyCrateReady === 'function' ? dailyCrateReady(now) : false;
  const streak = ready ? (typeof dailyCrateStreakNow === 'function' ? dailyCrateStreakNow(now) : 0)
    : (profile && profile.dailyCrate ? Math.min(7, profile.dailyCrate.streak || 0) : 0);
  let kicker = 'DAILY CRATE';
  if (ready) {
    if (typeof DAILY_CRATE_MYTHIC !== 'undefined' && streak >= DAILY_CRATE_MYTHIC) kicker = 'DAILY CRATE · MYTHIC ROLL';
    else if (typeof DAILY_CRATE_BONUS !== 'undefined' && streak >= DAILY_CRATE_BONUS) kicker = 'DAILY CRATE · BONUS';
  } else kicker = 'DAILY CRATE · OPENED';
  const title = ready ? 'OPEN THE CRATE'
    : 'NEXT CRATE IN ' + (typeof dailyCrateClock === 'function' && typeof dailyCrateNextAt === 'function'
      ? dailyCrateClock(dailyCrateNextAt(now) - now) : '—');
  let sub;
  if (ready) {
    if (typeof DAILY_CRATE_MYTHIC !== 'undefined' && streak >= DAILY_CRATE_MYTHIC) sub = 'DAY ' + streak + ' STREAK · A MYTHIC ROLL INSIDE';
    else if (typeof DAILY_CRATE_BONUS !== 'undefined' && streak >= DAILY_CRATE_BONUS) sub = 'DAY ' + streak + ' STREAK · BONUS ACTIVE';
    else sub = 'DAY ' + streak + ' STREAK · ' + Math.max(0, (typeof DAILY_CRATE_BONUS !== 'undefined' ? DAILY_CRATE_BONUS : 3) - streak) + ' MORE FOR THE BONUS';
  } else {
    sub = 'STREAK ' + streak + ' · CLAIM TOMORROW TO CLIMB IT';
  }
  vrUiText(ctx, kicker, ix + 28, cy + 34, 14, VR_UI.pill, 'left', 700);
  vrUiFit(ctx, title, 356, ix + 28, cy + 82, 30, '#ffffff', 'left', 400, true, true);
  ctx.font = vrUiFont(15, 600);
  const subLines = vrWrapLines(ctx, sub, 340, 2);
  for (let i = 0; i < subLines.length; i++) {
    vrUiText(ctx, subLines[i], ix + 28, cy + 126 + i * 20, 15, 'rgba(255,255,255,0.7)', 'left', 600);
  }
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i < streak ? VR_UI.yellow : 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.arc(ix + 40 + i * 26, cy + 190, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  // a gift box in the rose and yellow
  const bx = ix + iw - 150, by = cy + 66;
  ctx.fillStyle = '#5b174a';
  vrRoundRect(ctx, bx, by + 26, 108, 76, 10);
  ctx.fill();
  ctx.fillStyle = VR_UI.rose;
  vrRoundRect(ctx, bx - 6, by, 120, 34, 8);
  ctx.fill();
  ctx.fillStyle = VR_UI.yellow;
  ctx.fillRect(bx + 46, by, 16, 102);
  ctx.fillRect(bx, by + 52, 108, 14);
  ctx.strokeStyle = VR_UI.yellow;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(bx + 38, by - 4, 14, 0.2, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(bx + 70, by - 4, 14, Math.PI * 1.5, Math.PI * 1.8 + Math.PI);
  ctx.stroke();
  vrMenuRow(ctx, rows, 6, ready ? 'OPEN THE CRATE' : 'CRATE OPENED', ready ? '' : 'DAY ' + streak,
    ix + 28, cy + 246, 340, 54, ready ? 'primary' : '');
  vrUiText(ctx, '7-DAY STREAK · DAY 3 BONUS · DAY 7 MYTHIC', ix + 28, cy + 314, 11,
    'rgba(255,255,255,0.48)', 'left', 600);
}

function vrPageMode(ctx, rows, x, w) {
  vrPageHead(ctx, 'PICK A MODE', 'PICK A MODE — THE ONE LIT IS WHAT DEPLOY DROPS YOU INTO',
    'SELECTED · ' + String(modeDef().name || '').toUpperCase());
  const keys = MODE_KEYS.filter((k) => k !== 'fortnite' || typeof isFortnite === 'function');
  const cols = 4, gap = 10, rowH = 74;
  const cw = (w - gap * (cols - 1)) / cols;
  const y0 = 170;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const def = (typeof modeDef === 'function' && state.mode === key) ? modeDef() : MODE_DEFS[key];
    const cx = x + (i % cols) * (cw + gap);
    const cy = y0 + Math.floor(i / cols) * (rowH + gap);
    const on = state.mode === key;
    const note = typeof vrModeNote === 'function' ? vrModeNote(key) : '';
    vrMenuRow(ctx, rows, 100 + i, def.name, on ? 'LIT' : '', cx, cy, cw, rowH,
      on ? 'primary' : '', note || (def.queue ? def.queue(1) : (def.kicker || '')));
  }
  const rowsN = Math.ceil(keys.length / cols);
  const by = Math.max(y0 + rowsN * (rowH + gap) + 8, 640);
  vrMenuRow(ctx, rows, 2, 'BACK', '', x, by, 590, 60);
  vrMenuRow(ctx, rows, 3, 'DEPLOY', '', x + w - 590, by, 590, 60, 'primary');
  const def = modeDef();
  ctx.font = vrUiFont(15, 600);
  const descLines = vrWrapLines(ctx, def.desc || '', w, 2);
  for (let i = 0; i < descLines.length; i++) {
    vrUiText(ctx, descLines[i], x, by + 92 + i * 21, 15, 'rgba(255,255,255,0.66)', 'left', 600);
  }
  const noted = !!webxr.note && performance.now() < webxr.noteUntil;
  if (noted) vrUiText(ctx, vrFitText(ctx, webxr.note, w), x, by + 92, 15, VR_UI.yellow, 'left', 700);
}

function vrPageParty(ctx, rows, x, w) {
  vrPageHead(ctx, 'MULTIPLAYER', vrPartyLine(), '');
  vrPaintParty(ctx, rows, x + 170, w - 340, 180);
}

function vrPageJoin(ctx, rows, x, w) {
  vrPageHead(ctx, 'JOIN A ROOM', 'TYPE THE 6-DIGIT CODE YOUR FRIEND IS HOSTING', '');
  vrPaintJoin(ctx, rows, x + 170, w - 340, 176);
}

function vrPageLocker(ctx, rows, x, w) {
  const m = webxr.menu;
  const ownedCount = SKINS.filter((s) => ownsSkin(s.id)).length;
  vrPageHead(ctx, 'LOCKER', ownedCount + ' / ' + SKINS.length + ' OUTFITS OWNED', '');
  // filter and count on the right of the title row
  const filterLabel = m.lockerFilter === 'owned' ? 'OWNED ONLY' : 'ALL OUTFITS';
  vrMenuRow(ctx, rows, 322, filterLabel, '', 1076, 92, 160, 42, 'chip');
  const list = SKINS.filter((s) => m.lockerFilter !== 'owned' || ownsSkin(s.id));
  const cols = 6, rowsN = 2, per = cols * rowsN, gap = 12;
  const pages = Math.max(1, Math.ceil(list.length / per));
  if (m.lockerPage >= pages) m.lockerPage = pages - 1;
  if (m.lockerPage < 0) m.lockerPage = 0;
  const start = m.lockerPage * per;
  const tileW = (w - gap * (cols - 1)) / cols;
  const gridY = 174;
  const tileH = (590 - gap) / rowsN;
  for (let i = 0; i < per; i++) {
    const sk = list[start + i];
    if (!sk) break;
    const cx = x + (i % cols) * (tileW + gap);
    const cy = gridY + Math.floor(i / cols) * (tileH + gap);
    const owned = ownsSkin(sk.id);
    const equipped = profile.equipped === sk.id;
    const hot = m.hover === 300 + i;
    const col = RARITY[sk.rarity].color;
    rows.push({ id: 300 + i, x: cx, y: cy, w: tileW, h: tileH });
    ctx.fillStyle = owned ? 'rgba(70,11,75,0.88)' : 'rgba(38,10,48,0.78)';
    vrRoundRect(ctx, cx, cy, tileW, tileH, 14);
    ctx.fill();
    const tg = ctx.createLinearGradient(0, cy, 0, cy + tileH);
    tg.addColorStop(0, col + (equipped ? '55' : '28'));
    tg.addColorStop(1, 'rgba(46,10,56,0)');
    ctx.fillStyle = tg;
    vrRoundRect(ctx, cx, cy, tileW, tileH, 14);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.fillRect(cx + 10, cy + 10, tileW - 20, 4);
    ctx.strokeStyle = equipped ? VR_UI.pill : (hot ? 'rgba(255,255,255,0.7)' : 'rgba(230,172,228,0.25)');
    ctx.lineWidth = equipped ? 2.5 : 1.5;
    vrRoundRect(ctx, cx + 1, cy + 1, tileW - 2, tileH - 2, 13);
    ctx.stroke();
    if (hot) {
      ctx.fillStyle = 'rgba(169,75,138,0.2)';
      vrRoundRect(ctx, cx, cy, tileW, tileH, 14);
      ctx.fill();
    }
    ctx.save();
    if (!owned) ctx.globalAlpha = 0.5;
    vrMini(ctx, cx + tileW / 2, cy + 130, 116, sk);
    ctx.restore();
    vrUiFit(ctx, sk.name, tileW - 24, cx + tileW / 2, cy + 166, 19,
      owned ? '#ffffff' : 'rgba(255,255,255,0.55)', 'center', 700);
    vrUiText(ctx, RARITY[sk.rarity].name.toUpperCase(), cx + tileW / 2, cy + 190, 12, col, 'center', 700);
    const bw = tileW - 28, bh = 34, bx = cx + 14, by = cy + tileH - 46;
    ctx.fillStyle = equipped ? VR_UI.yellow : (owned ? 'rgba(230,172,228,0.9)' : 'rgba(0,0,0,0.4)');
    vrRoundRect(ctx, bx, by, bw, bh, 8);
    ctx.fill();
    vrUiText(ctx, equipped ? 'EQUIPPED' : owned ? 'EQUIP' : 'LOCKED', bx + bw / 2, by + 18, 14,
      equipped ? VR_UI.onYellow : (owned ? VR_UI.onPill : 'rgba(255,255,255,0.55)'), 'center', 700);
  }
  const py = 786;
  vrMenuRow(ctx, rows, 320, 'PREV', '', x, py, 180, 46);
  vrUiText(ctx, 'PAGE ' + (m.lockerPage + 1) + ' / ' + pages, x + w / 2, py + 24, 16,
    'rgba(255,255,255,0.7)', 'center', 700);
  vrMenuRow(ctx, rows, 321, 'NEXT', '', x + w - 180, py, 180, 46);
}

function vrPageSprites(ctx, rows, x, w) {
  const owned = SPRITE_IDS.filter((id) => ownsSprite(id)).length;
  const cur = profile.sprite && SPRITES[profile.sprite] ? ' · ' + SPRITES[profile.sprite].name.toUpperCase() : '';
  vrPageHead(ctx, 'SPRITES', owned + ' / ' + SPRITE_IDS.length + ' COLLECTED' + cur, '');
  const cols = 4, gap = 14;
  const tileW = (w - gap * (cols - 1)) / cols;
  const y0 = 176;
  const tileH = (590 - gap) / 2;
  for (let i = 0; i < SPRITE_IDS.length; i++) {
    const id = SPRITE_IDS[i];
    const s = SPRITES[id];
    const has = ownsSprite(id);
    const lv = has ? spriteLevel(id) : 0;
    const equipped = profile.sprite === id;
    const cx = x + (i % cols) * (tileW + gap);
    const cy = y0 + Math.floor(i / cols) * (tileH + gap);
    const hot = webxr.menu.hover === 330 + i;
    rows.push({ id: 330 + i, x: cx, y: cy, w: tileW, h: tileH });
    ctx.fillStyle = has ? 'rgba(70,11,75,0.88)' : 'rgba(38,10,48,0.78)';
    vrRoundRect(ctx, cx, cy, tileW, tileH, 16);
    ctx.fill();
    ctx.strokeStyle = equipped ? VR_UI.yellow : (hot ? 'rgba(255,255,255,0.7)' : 'rgba(230,172,228,0.22)');
    ctx.lineWidth = equipped ? 2.5 : 1.5;
    vrRoundRect(ctx, cx + 1, cy + 1, tileW - 2, tileH - 2, 15);
    ctx.stroke();
    const col = RARITY[s.rarity] ? RARITY[s.rarity].color : '#ffffff';
    // the sprite, drawn as a small coloured face with its horns
    const ax = cx + tileW / 2, ay = cy + 86;
    ctx.save();
    ctx.globalAlpha = has ? 1 : 0.35;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.moveTo(ax - 44, ay - 26);
    ctx.lineTo(ax - 34, ay - 52);
    ctx.lineTo(ax - 17, ay - 34);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(ax + 44, ay - 26);
    ctx.lineTo(ax + 34, ay - 52);
    ctx.lineTo(ax + 17, ay - 34);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(ax, ay, 44, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b1a2b';
    ctx.beginPath();
    ctx.ellipse(ax - 15, ay - 4, 5, 6, 0, 0, Math.PI * 2);
    ctx.ellipse(ax + 15, ay - 4, 5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0b1a2b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(ax, ay + 12, 10, 0.2, Math.PI - 0.2);
    ctx.stroke();
    ctx.restore();
    vrUiText(ctx, has ? s.name.toUpperCase() : '???', cx + tileW / 2, cy + 152, 24,
      has ? '#ffffff' : 'rgba(255,255,255,0.5)', 'center', 700);
    vrUiText(ctx, RARITY[s.rarity].name.toUpperCase() + (lv >= 5 ? ' · MASTERED' : ''), cx + tileW / 2,
      cy + 178, 13, col, 'center', 700);
    vrUiFit(ctx, has ? s.desc : 'NOT COLLECTED', tileW - 30, cx + tileW / 2, cy + 204, 13,
      'rgba(255,255,255,0.7)', 'center', 600);
    for (let p = 0; p < 5; p++) {
      ctx.fillStyle = p < lv ? col : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(cx + tileW / 2 - 32 + p * 16, cy + 228, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    const bw = tileW - 40, bh = 36, bx = cx + 20, by = cy + tileH - 48;
    ctx.fillStyle = equipped ? VR_UI.yellow : (has ? VR_UI.pill : 'rgba(0,0,0,0.4)');
    vrRoundRect(ctx, bx, by, bw, bh, 9);
    ctx.fill();
    vrUiText(ctx, equipped ? 'EQUIPPED' : has ? 'EQUIP' : 'LOCKED', bx + bw / 2, by + 19, 15,
      equipped ? VR_UI.onYellow : (has ? VR_UI.onPill : 'rgba(255,255,255,0.55)'), 'center', 700);
  }
}

function vrPageShop(ctx, rows, x, w) {
  const now = Date.now();
  const left = Math.max(0, shopRefreshAt(now) - now);
  const total = Math.floor(left / 1000);
  const hh = Math.floor(total / 3600), mm = Math.floor((total % 3600) / 60), ss = total % 60;
  const pad = (n) => (n < 10 ? '0' + n : String(n));
  const clock = (hh > 0 ? hh + 'H ' : '') + pad(mm) + 'M ' + pad(ss) + 'S';
  vrPageHead(ctx, 'ITEM SHOP', 'ONLY FIVE OUTFITS ARE ON SALE AT A TIME', 'NEW LINE IN ' + clock);
  const pool = shopLine(now);
  const cols = 5, gap = 14;
  const tileW = (w - gap * (cols - 1)) / cols;
  const y0 = 178, tileH = 590;
  for (let i = 0; i < pool.length; i++) {
    const sk = pool[i];
    const owned = ownsSkin(sk.id);
    const free = typeof skinIsFree === 'function' && skinIsFree(sk.id);
    const cx = x + i * (tileW + gap);
    const cy = y0;
    const hot = webxr.menu.hover === 340 + i;
    const col = RARITY[sk.rarity].color;
    rows.push({ id: 340 + i, x: cx, y: cy, w: tileW, h: tileH });
    ctx.fillStyle = 'rgba(70,11,75,0.88)';
    vrRoundRect(ctx, cx, cy, tileW, tileH, 16);
    ctx.fill();
    const tg = ctx.createLinearGradient(0, cy, 0, cy + tileH);
    tg.addColorStop(0, col + '55');
    tg.addColorStop(1, 'rgba(46,10,56,0)');
    ctx.fillStyle = tg;
    vrRoundRect(ctx, cx, cy, tileW, tileH, 16);
    ctx.fill();
    ctx.fillStyle = col;
    ctx.fillRect(cx + 10, cy + 10, tileW - 20, 4);
    ctx.strokeStyle = hot ? 'rgba(255,255,255,0.75)' : 'rgba(230,172,228,0.25)';
    ctx.lineWidth = 1.5;
    vrRoundRect(ctx, cx + 1, cy + 1, tileW - 2, tileH - 2, 15);
    ctx.stroke();
    vrMini(ctx, cx + tileW / 2, cy + 196, 150, sk);
    if (sk.newDrop) {
      ctx.fillStyle = VR_UI.yellow;
      vrRoundRect(ctx, cx + tileW - 74, cy + 24, 52, 24, 12);
      ctx.fill();
      vrUiText(ctx, 'NEW', cx + tileW - 48, cy + 37, 12, VR_UI.onYellow, 'center', 700);
    }
    vrUiFit(ctx, sk.name, tileW - 24, cx + tileW / 2, cy + 248, 22, '#ffffff', 'center', 700);
    vrUiText(ctx, RARITY[sk.rarity].name.toUpperCase() + ' OUTFIT', cx + tileW / 2, cy + 278, 13, col, 'center', 700);
    if (!owned) {
      const priceTxt = free ? 'FREE' : 'V ' + sk.price;
      vrUiText(ctx, priceTxt, cx + tileW / 2, cy + 340, 26, free ? VR_UI.yellow : '#ffffff', 'center', 400, true);
    } else {
      vrUiText(ctx, 'OWNED', cx + tileW / 2, cy + 340, 22, 'rgba(255,255,255,0.66)', 'center', 700);
    }
    const bw = tileW - 30, bh = 54, bx = cx + 15, by = cy + tileH - 80;
    ctx.fillStyle = owned ? 'rgba(0,0,0,0.35)' : (free ? VR_UI.yellow : VR_UI.pill);
    vrRoundRect(ctx, bx, by, bw, bh, 10);
    ctx.fill();
    vrUiText(ctx, owned ? 'OWNED' : free ? 'REDEEM · FREE' : 'BUY · ' + sk.price, bx + bw / 2, by + 28, 18,
      owned ? 'rgba(255,255,255,0.65)' : (free ? VR_UI.onYellow : VR_UI.onPill), 'center', 700);
    vrUiText(ctx, 'V-BUCKS · ' + (profile.vbucks || 0), bx + bw / 2, by - 16, 12, 'rgba(255,255,255,0.55)', 'center', 600);
  }
  const noted = !!webxr.note && performance.now() < webxr.noteUntil;
  if (noted) vrUiText(ctx, vrFitText(ctx, webxr.note, w), x, 792, 15, VR_UI.yellow, 'left', 700);
}

function vrPagePass(ctx, rows, x, w) {
  const tier = bpTierCount();
  const maxXp = BP_TIERS[BP_TIERS.length - 1].xp;
  const xp = profile.bpXp || 0;
  vrPageHead(ctx, 'BATTLE PASS',
    (profile.battlePass ? 'OWNED · TIER ' + tier : 'NOT OWNED') + ' / ' + BP_TIERS.length + ' · ' + xp + ' XP', '');
  // the pass bar
  const barX = x + 44, barY = 174, barW = w - 250;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  vrRoundRect(ctx, barX, barY, barW, 16, 8);
  ctx.fill();
  ctx.fillStyle = VR_UI.yellow;
  vrRoundRect(ctx, barX, barY, Math.max(4, barW * clamp(xp / Math.max(1, maxXp), 0, 1)), 16, 8);
  ctx.fill();
  vrUiText(ctx, 'TIER ' + tier + ' / ' + BP_TIERS.length, x + w - 24, barY + 9, 20, '#ffffff', 'right', 700);
  // ten tier cards, two rows of five
  const cols = 5, gap = 12;
  const tw = (w - gap * (cols - 1)) / cols, th = 176;
  const y0 = 212;
  for (let i = 0; i < BP_TIERS.length; i++) {
    const t = BP_TIERS[i];
    const reached = xp >= t.xp;
    const claimed = profile.claimed.indexOf(i) >= 0;
    const ready = reached && profile.battlePass && !claimed;
    const cx = x + (i % cols) * (tw + gap);
    const cy = y0 + Math.floor(i / cols) * (th + gap);
    ctx.fillStyle = claimed ? 'rgba(46,10,56,0.7)' : ready ? 'rgba(87,19,72,0.95)' : 'rgba(70,11,75,0.82)';
    vrRoundRect(ctx, cx, cy, tw, th, 14);
    ctx.fill();
    ctx.strokeStyle = ready ? VR_UI.yellow : claimed ? 'rgba(255,255,255,0.12)' : 'rgba(230,172,228,0.24)';
    ctx.lineWidth = ready ? 2.5 : 1.5;
    vrRoundRect(ctx, cx + 1, cy + 1, tw - 2, th - 2, 13);
    ctx.stroke();
    ctx.fillStyle = t.type === 'vb' ? VR_UI.blue : VR_UI.rose;
    ctx.fillRect(cx + 12, cy + 12, tw - 24, 4);
    vrUiText(ctx, 'TIER ' + (i + 1), cx + 16, cy + 40, 15, 'rgba(255,255,255,0.7)', 'left', 700);
    ctx.font = vrUiFont(22, 700);
    const nameLines = vrWrapLines(ctx, t.name, tw - 32, 2);
    for (let j = 0; j < nameLines.length; j++) {
      vrUiText(ctx, nameLines[j], cx + 16, cy + 78 + j * 24, 22, '#ffffff', 'left', 700);
    }
    vrUiText(ctx, claimed ? 'CLAIMED' : ready ? 'READY' : reached ? 'LOCKED' : t.xp + ' XP',
      cx + 16, cy + th - 24, 15, claimed ? 'rgba(255,255,255,0.5)' : ready ? VR_UI.yellow : 'rgba(255,255,255,0.66)', 'left', 700);
  }
  const readyAny = profile.battlePass && BP_TIERS.some((t, i) => xp >= t.xp && profile.claimed.indexOf(i) < 0);
  const by = 626;
  vrMenuRow(ctx, rows, 350, profile.battlePass ? 'PASS OWNED' : 'BUY PASS · 1000 V-BUCKS', '',
    x, by, 590, 62, !profile.battlePass ? 'primary' : '', profile.battlePass ? 'ALL REWARDS ARE YOURS TO EARN' : 'SEASON ' + VERSION.season + ' · TEN TIERS');
  vrMenuRow(ctx, rows, 351, 'CLAIM REWARDS', '', x + w - 590, by, 590, 62, readyAny ? 'primary' : '');
  const noted = !!webxr.note && performance.now() < webxr.noteUntil;
  if (noted) vrUiText(ctx, vrFitText(ctx, webxr.note, w), x, by + 96, 15, VR_UI.yellow, 'left', 700);
}

function vrPageComp(ctx, rows, x, w) {
  const active = profile.tourney;
  const info = rankInfo(profile.rankRp || 0);
  vrPageHead(ctx, 'COMPETITIVE', 'BALANCE $' + (profile.cash || 0), '');
  const lx = x, lw = 340;
  // rank card
  vrUiCard(ctx, lx, 176, lw, 188, 16, 0.92);
  ctx.fillStyle = info.color;
  ctx.fillRect(lx + 16, 192, lw - 32, 4);
  vrUiText(ctx, 'RANK', lx + 20, 216, 13, 'rgba(255,255,255,0.7)', 'left', 700);
  vrUiText(ctx, info.name, lx + 20, 254, 34, info.color, 'left', 400, true, true);
  vrUiText(ctx, (profile.rankRp || 0) + ' RP', lx + lw - 20, 254, 22, '#ffffff', 'right', 700);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  vrRoundRect(ctx, lx + 20, 288, lw - 40, 10, 5);
  ctx.fill();
  ctx.fillStyle = info.color;
  vrRoundRect(ctx, lx + 20, 288, Math.max(2, (lw - 40) * info.progress), 10, 5);
  ctx.fill();
  vrUiText(ctx, info.within + ' / ' + info.need + ' TO NEXT DIVISION', lx + 20, 322, 13,
    'rgba(255,255,255,0.66)', 'left', 600);
  // cash to V-Bucks offers
  vrUiText(ctx, 'CASH · ' + ((typeof account !== 'undefined' && account && account.signedIn) ? 'SIGNED IN' : 'GUEST'),
    lx, 392, 13, 'rgba(255,255,255,0.55)', 'left', 700);
  for (let i = 0; i < CASH_OFFERS.length; i++) {
    const o = CASH_OFFERS[i];
    vrMenuRow(ctx, rows, 380 + i, '$' + o.cash.toLocaleString(), o.vb + ' V-BUCKS', lx, 404 + i * 60, lw, 50);
  }
  if (active && !active.done) {
    vrMenuRow(ctx, rows, 390, 'WITHDRAW', '', lx, 596, lw, 50);
  }
  // tournaments grid, three columns
  const gx = x + lw + 18, gw = w - lw - 18;
  const cols = 3, gap = 10;
  const cw = (gw - gap * (cols - 1)) / cols;
  const th = 138;
  const tier = info.tier;
  for (let i = 0; i < TOURNAMENTS.length; i++) {
    const def = TOURNAMENTS[i];
    const unlocked = tier >= def.tier;
    const mine = !!active && active.id === def.id;
    const cx = gx + (i % cols) * (cw + gap);
    const cy = 178 + Math.floor(i / cols) * (th + gap);
    const hot = webxr.menu.hover === 360 + i;
    const mode = mine ? (active.mode || tourneyModeFor(def)) : tourneyModeFor(def);
    const prize = mine ? (active.prize || tourneyPrizeFor(def, mode)) : tourneyPrizeFor(def, mode);
    rows.push({ id: 360 + i, x: cx, y: cy, w: cw, h: th });
    ctx.fillStyle = mine ? 'rgba(87,19,72,0.96)' : unlocked ? 'rgba(70,11,75,0.86)' : 'rgba(38,10,48,0.72)';
    vrRoundRect(ctx, cx, cy, cw, th, 12);
    ctx.fill();
    ctx.fillStyle = mine ? VR_UI.neon : unlocked ? '#5fd0ff' : '#5a6a7a';
    ctx.fillRect(cx + 10, cy + 10, cw - 20, 4);
    ctx.strokeStyle = mine ? VR_UI.neon : (hot ? 'rgba(255,255,255,0.7)' : 'rgba(230,172,228,0.2)');
    ctx.lineWidth = mine ? 2 : 1.5;
    vrRoundRect(ctx, cx + 1, cy + 1, cw - 2, th - 2, 11);
    ctx.stroke();
    vrUiText(ctx, vrFitText(ctx, def.name, cw - 24), cx + 12, cy + 30, 18,
      unlocked ? '#ffffff' : 'rgba(255,255,255,0.55)', 'left', 700);
    vrUiText(ctx, (MODE_DEFS[mode] ? MODE_DEFS[mode].name : mode).toUpperCase(), cx + 12, cy + 52, 11,
      'rgba(255,255,255,0.62)', 'left', 600);
    vrUiText(ctx, '$' + prize.toLocaleString(), cx + 12, cy + 84, 26,
      unlocked ? VR_UI.yellow : 'rgba(255,255,255,0.5)', 'left', 400, true);
    vrUiText(ctx, (unlocked ? 'TOP ' + def.qualify + ' PAID' : RANKS[def.tier].name + '+ REQUIRED'), cx + 12,
      cy + 108, 11, unlocked ? 'rgba(255,255,255,0.66)' : 'rgba(255,255,255,0.45)', 'left', 600);
    let btn = 'ENTER';
    if (mine) btn = active.done ? 'PAID · $' + active.paid : 'PLAY ' + Math.min(TOURNEY_GAMES, active.games + 1) + '/' + TOURNEY_GAMES;
    else if (active) btn = 'IN PROGRESS';
    else if (!unlocked) btn = 'LOCKED';
    ctx.fillStyle = mine && !active.done ? VR_UI.yellow : (unlocked ? VR_UI.pill : 'rgba(0,0,0,0.4)');
    vrRoundRect(ctx, cx + cw - 104, cy + th - 36, 92, 24, 7);
    ctx.fill();
    vrUiText(ctx, btn, cx + cw - 58, cy + th - 23, 11,
      mine && !active.done ? VR_UI.onYellow : (unlocked ? VR_UI.onPill : 'rgba(255,255,255,0.5)'), 'center', 700);
    if (mine && !active.done) {
      vrUiText(ctx, 'GAME ' + Math.min(TOURNEY_GAMES, active.games + 1) + '/' + TOURNEY_GAMES + ' · ' + active.pts + ' PTS',
        cx + 12, cy + th - 22, 11, 'rgba(255,255,255,0.7)', 'left', 600);
    }
  }
  const noted = !!webxr.note && performance.now() < webxr.noteUntil;
  if (noted) vrUiText(ctx, vrFitText(ctx, webxr.note, w), x, 812, 15, VR_UI.yellow, 'left', 700);
}

function vrPageSettings(ctx, rows, x, w) {
  vrPageHead(ctx, 'SETTINGS', 'SWITCHES APPLY TO THE FLAT GAME AND THE HEADSET WHERE THEY APPLY', '');
  const items = [
    [400, 'PERFORMANCE MODE', 'LIGHTER GRAPHICS FOR A SLOW GPU', settingOn('perf')],
    [401, 'AUTO SPRINT', 'SPRINT WHENEVER YOU PUSH FORWARD', settingOn('autoSprint')],
    [402, 'FRAME-RATE READOUT', 'SHOW THE FPS COUNTER', settingOn('fps')],
    [403, 'DAMAGE NUMBERS', 'FLOATING HIT NUMBERS', settingOn('dmg')],
    [404, 'REDUCE MOTION', 'LESS SHAKE AND SWAY', settingOn('motion')],
    [405, 'FIRST PERSON', 'USE THE FIRST-PERSON VIEW WHEN A MODE ALLOWS IT', !!profile.firstPerson],
  ];
  const rowH = 62, gap = 10;
  const y0 = 178;
  const hw = 900, hx = x + (w - hw) / 2;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const ry = y0 + i * (rowH + gap);
    const hot = webxr.menu.hover === it[0];
    rows.push({ id: it[0], x: hx, y: ry, w: hw, h: rowH });
    vrUiCard(ctx, hx, ry, hw, rowH, 10, hot ? 0.98 : 0.86);
    vrUiText(ctx, it[1], hx + 24, ry + 22, 20, '#ffffff', 'left', 700);
    vrUiText(ctx, it[2], hx + 24, ry + 44, 12, 'rgba(255,255,255,0.6)', 'left', 600);
    // the pill switch
    const sw = 56, sh = 28, sx = hx + hw - 24 - sw, sy = ry + (rowH - sh) / 2;
    ctx.fillStyle = it[3] ? VR_UI.yellow : 'rgba(0,0,0,0.55)';
    vrRoundRect(ctx, sx, sy, sw, sh, sh / 2);
    ctx.fill();
    ctx.fillStyle = it[3] ? VR_UI.onYellow : 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.arc(it[3] ? sx + sw - sh / 2 : sx + sh / 2, sy + sh / 2, sh / 2 - 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // look sensitivity stepper
  const sy = y0 + items.length * (rowH + gap) + 4;
  const hot = webxr.menu.hover === 406 || webxr.menu.hover === 407;
  vrUiCard(ctx, hx, sy, hw, 74, 10, hot ? 0.98 : 0.86);
  vrUiText(ctx, 'LOOK SENSITIVITY', hx + 24, sy + 26, 20, '#ffffff', 'left', 700);
  vrUiText(ctx, 'THE MOUSE AND THE STICK BOTH READ THIS MULTIPLIER', hx + 24, sy + 50, 12,
    'rgba(255,255,255,0.6)', 'left', 600);
  vrMenuRow(ctx, rows, 406, '−', '', hx + hw - 268, sy + 14, 56, 46, 'key');
  vrUiText(ctx, lookScale().toFixed(2) + '×', hx + hw - 144, sy + 39, 26, VR_UI.pill, 'center', 700);
  vrMenuRow(ctx, rows, 407, '+', '', hx + hw - 76, sy + 14, 56, 46, 'key');
  vrUiText(ctx, 'VERSION ' + (typeof versionString === 'function' ? 'v' + versionString() : ''), hx, sy + 104, 13,
    'rgba(255,255,255,0.42)', 'left', 600);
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
    // the mode chip opens the mode list page
    if (typeof partyInParty === 'function' && partyInParty() && !net.isHost) {
      vrSay('THE HOST PICKS THE MODE');
      sfx('reload');
      return;
    }
    m.page = VR_PAGE_MODE;
    m.dirty = true;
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
  if (id === 6) {
    // the daily crate: same payout and reveal as the flat card
    if (typeof openDailyCrate === 'function') {
      if (openDailyCrate()) {
        m.dirty = true;
      } else {
        const left = typeof dailyCrateClock === 'function' && typeof dailyCrateNextAt === 'function'
          ? dailyCrateClock(dailyCrateNextAt(Date.now()) - Date.now()) : '';
        vrSay('CRATE ALREADY OPENED' + (left ? ' · NEXT IN ' + left : ''));
        sfx('reload');
      }
    }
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
  if (id >= 100 && id < 200) {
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
    return;
  }
  if (id >= 200 && id < 208) {
    // the tab row along the top
    const t = VR_TABS[id - 200];
    if (!t) return;
    m.page = t.page;
    m.hover = -1;
    m.dirty = true;
    sfx('switch');
    return;
  }
  if (id >= 300 && id < 312) {
    // a locker tile
    const list = SKINS.filter((s) => m.lockerFilter !== 'owned' || ownsSkin(s.id));
    const sk = list[m.lockerPage * 12 + (id - 300)];
    if (!sk) return;
    if (ownsSkin(sk.id)) {
      if (profile.equipped !== sk.id) {
        equipSkin(sk.id);
        m.dirty = true;
      }
    } else {
      vrSay('LOCKED · FIND ' + sk.name.toUpperCase() + ' IN THE ITEM SHOP OR BATTLE PASS');
      sfx('reload');
    }
    return;
  }
  if (id === 320 || id === 321) {
    const list = SKINS.filter((s) => m.lockerFilter !== 'owned' || ownsSkin(s.id));
    const pages = Math.max(1, Math.ceil(list.length / 12));
    m.lockerPage = clamp(m.lockerPage + (id === 321 ? 1 : -1), 0, pages - 1);
    m.dirty = true;
    sfx('switch');
    return;
  }
  if (id === 322) {
    m.lockerFilter = m.lockerFilter === 'owned' ? 'all' : 'owned';
    m.lockerPage = 0;
    m.dirty = true;
    sfx('switch');
    return;
  }
  if (id >= 330 && id < 338) {
    // a sprite card: equip it if it is collected
    const sid = SPRITE_IDS[id - 330];
    if (!sid) return;
    if (!ownsSprite(sid)) {
      vrSay('NOT COLLECTED YET · FIND ITS POD IN A MATCH');
      sfx('reload');
      return;
    }
    profile.sprite = sid;
    saveProfile();
    if (typeof renderSprites === 'function') renderSprites();
    if (typeof renderBoonList === 'function') renderBoonList();
    m.dirty = true;
    sfx('switch');
    return;
  }
  if (id >= 340 && id < 345) {
    // a tile on today's shop line
    const pool = shopLine(Date.now());
    const sk = pool[id - 340];
    if (!sk) return;
    if (ownsSkin(sk.id)) {
      vrSay('ALREADY OWNED');
      sfx('switch');
      return;
    }
    if (typeof skinIsFree === 'function' && skinIsFree(sk.id)) {
      buySkin(sk.id);
      m.dirty = true;
      return;
    }
    if (!(typeof account !== 'undefined' && account && account.signedIn)) {
      vrSay('SIGN IN ON THE MONITOR TO BUY');
      sfx('reload');
      return;
    }
    if ((profile.vbucks || 0) < (sk.price || 0)) {
      vrSay('NOT ENOUGH V-BUCKS · NEED ' + sk.price);
      sfx('reload');
      return;
    }
    buySkin(sk.id);
    m.dirty = true;
    return;
  }
  if (id === 350) {
    if (profile.battlePass) {
      vrSay('THE BATTLE PASS IS ALREADY OWNED');
      sfx('switch');
      return;
    }
    if (!(typeof account !== 'undefined' && account && account.signedIn)) {
      vrSay('SIGN IN ON THE MONITOR TO BUY THE PASS');
      sfx('reload');
      return;
    }
    if ((profile.vbucks || 0) < BP_COST) {
      vrSay('NEED ' + BP_COST + ' V-BUCKS FOR THE PASS');
      sfx('reload');
      return;
    }
    buyBattlePass();
    m.dirty = true;
    return;
  }
  if (id === 351) {
    if (!profile.battlePass) {
      vrSay('BUY THE BATTLE PASS TO CLAIM ITS REWARDS');
      sfx('reload');
      return;
    }
    const xp = profile.bpXp || 0;
    const anyReady = BP_TIERS.some((t, i) => xp >= t.xp && profile.claimed.indexOf(i) < 0);
    if (!anyReady) {
      vrSay('NO REWARDS READY YET');
      sfx('reload');
      return;
    }
    claimBpTiers();
    m.dirty = true;
    return;
  }
  if (id >= 360 && id < 372) {
    // a tournament card
    const def = TOURNAMENTS[id - 360];
    if (!def) return;
    const active = profile.tourney;
    const tier = rankInfo(profile.rankRp || 0).tier;
    if (active && active.id === def.id) {
      if (active.done) {
        profile.tourney = null;
        saveProfile();
        m.dirty = true;
        sfx('switch');
      } else {
        playTournamentGame();
        m.dirty = true;
      }
      return;
    }
    if (active) {
      vrSay('FINISH OR WITHDRAW FROM ' + tourneyDef(active.id).name);
      sfx('reload');
      return;
    }
    if (tier < def.tier) {
      vrSay('REQUIRES ' + RANKS[def.tier].name + ' RANK');
      sfx('reload');
      return;
    }
    if (typeof banLeft === 'function' && banLeft() > 0) {
      vrSay('BANNED · ' + Math.ceil(banLeft()) + 'S LEFT');
      sfx('reload');
      return;
    }
    startTournament(def.id);
    m.dirty = true;
    return;
  }
  if (id >= 380 && id < 383) {
    const o = CASH_OFFERS[id - 380];
    if (!o) return;
    if ((profile.cash || 0) < o.cash) {
      vrSay('NOT ENOUGH CASH · NEED $' + o.cash);
      sfx('reload');
      return;
    }
    buyVbucksWithCash(id - 380);
    m.dirty = true;
    return;
  }
  if (id === 390) {
    if (profile.tourney && !profile.tourney.done) {
      profile.tourney = null;
      saveProfile();
      m.dirty = true;
      sfx('switch');
      vrSay('LEFT THE TOURNAMENT');
    }
    return;
  }
  if (id === 400) { setSetting('perf', !settingOn('perf')); m.dirty = true; return; }
  if (id === 401) { setSetting('autoSprint', !settingOn('autoSprint')); m.dirty = true; return; }
  if (id === 402) { setSetting('fps', !settingOn('fps')); m.dirty = true; return; }
  if (id === 403) { setSetting('dmg', !settingOn('dmg')); m.dirty = true; return; }
  if (id === 404) { setSetting('motion', !settingOn('motion')); m.dirty = true; return; }
  if (id === 405) {
    profile.firstPerson = !profile.firstPerson;
    saveProfile();
    if (typeof fpRenderPick === 'function') fpRenderPick();
    sfx('switch');
    m.dirty = true;
    return;
  }
  if (id === 406 || id === 407) {
    profile.settings = profile.settings || {};
    const cur = lookScale();
    const next = clamp(Math.round((cur + (id === 407 ? 0.05 : -0.05)) * 100) / 100, 0.5, 2);
    profile.settings.sens = next;
    saveProfile();
    if (typeof renderOpts === 'function') renderOpts();
    sfx('switch');
    m.dirty = true;
    return;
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
