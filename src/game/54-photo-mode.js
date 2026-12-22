/* =========================================================================
   PHOTO MODE
   A key (P) opens a photo mode in the middle of a match: the world stops where
   it stands, the HUD is put away, and a free camera orbits your body — the
   mouse turns it around and up, the wheel pushes in and out — so a shot can be
   framed from anywhere. A button (or Enter) saves the frame to the device as a
   PNG, exactly as the lens sees it and with no HUD in it.

   The match resumes on the frame it stopped at: nothing steps while the mode is
   open, so a frozen eruption, a mid-air body or a fireball in the air is still
   there when the card comes down.

   The free camera keeps out of geometry the same way the game lens does: the
   boom is shortened against a wall and the lens is lifted off the ground, so a
   shot can never end up inside a house or under the island.

   A party match does not offer it: the other screen would go on playing while
   this one sat frozen.
   ========================================================================= */

const PHOTO_KEY = 'KeyP';
const PHOTO_DIST_MIN = 1.6;
const PHOTO_DIST_MAX = 26;
const PHOTO_SNAP_NAME = 'stormfall';

const photo = {
  on: false,
  yaw: 0,
  pitch: -0.12,
  dist: 7.5,
  orbit: new THREE.Vector3(),   // the point the lens turns around
  cam: new THREE.Vector3(),
  ready: false,
  savedAt: 0,
};

function photoModeOn() { return photo.on; }

/* Offered in a match on your own feet, and never in a party: the friend's
   screen would keep playing while this one held still. */
function photoCanOpen() {
  // VR holds the headset pose: the free camera is a flat-screen mode
  if (typeof vrPresenting === 'function' && vrPresenting()) return false;
  if (state.phase !== 'play' && state.phase !== 'drop') return false;
  if (state.ended || state.deathCine) return false;
  if (!player.alive || player.out) return false;
  if (partyInParty()) return false;
  if (typeof gulag !== 'undefined' && gulag.active) return false;
  if (spaceWorld.active) return false;
  if (typeof irCine !== 'undefined' && irCine.active) return false;
  return true;
}

function photoEnter() {
  if (photo.on) return;
  if (!photoCanOpen()) {
    if (partyInParty()) toast('PHOTO MODE IS NOT OFFERED IN A PARTY MATCH', 'sub');
    return;
  }
  photo.on = true;
  // the mouse is a camera control now, so the captured pointer is let go and
  // the free orbit reads the raw cursor movement
  try {
    if (document.pointerLockElement) document.exitPointerLock();
  } catch (e) { /* ignore */ }
  // the lens starts where the game's own is, looking the same way, so the first
  // thing seen is the shot that was already on screen
  photo.orbit.set(player.pos.x, player.pos.y + 1.15, player.pos.z);
  photo.yaw = player.yaw;
  const off = camera.position.clone().sub(photo.orbit);
  photo.dist = clamp(off.length(), PHOTO_DIST_MIN, PHOTO_DIST_MAX);
  if (photo.dist > 2) {
    // ... and the view is left exactly as it was, distance and angle and all
    photo.yaw = Math.atan2(off.x, off.z);
    photo.pitch = clamp(Math.asin(clamp(off.y / Math.max(0.001, off.length()), -1, 1)), -1.2, 1.2);
  }
  photo.cam.copy(camera.position);
  photo.ready = true;
  document.body.classList.add('photo-mode');
  const card = document.getElementById('photoCard');
  if (card) card.classList.remove('hide');
  input.fire = false;
  input.fireJust = false;
  aimDown = false;
  buildState.active = false;
  sfx('switch');
  photoShowHint(true);
}

function photoExit() {
  if (!photo.on) return;
  photo.on = false;
  document.body.classList.remove('photo-mode');
  const card = document.getElementById('photoCard');
  if (card) card.classList.add('hide');
  photoShowHint(false);
  // the game's shoulder rig picks the body up again from where it stands
  camRig.ready = false;
  photo.ready = false;
  sfx('switch');
  if (!COARSE) lockPointer();
}

function photoToggle() {
  if (photo.on) photoExit();
  else photoEnter();
}

function photoShowHint(on) {
  const hint = document.getElementById('photoHint');
  if (!hint) return;
  hint.classList.toggle('hide', !on);
  if (!on) return;
  hint.textContent = 'MOUSE TURNS · WHEEL ZOOMS · ENTER SNAPS · ' + codeLabel(PHOTO_KEY) + ' OR ESC TO RESUME';
}

function photoNudge(dx, dy) {
  if (!photo.on) return;
  photo.yaw -= dx * 0.0032 * lookScale();
  photo.pitch = clamp(photo.pitch - dy * 0.0032 * lookScale(), -1.2, 1.2);
}

function photoZoom(step) {
  if (!photo.on) return;
  photo.dist = clamp(photo.dist * (1 + step * 0.12), PHOTO_DIST_MIN, PHOTO_DIST_MAX);
}

/* A free drag of the pointer also turns the frame, for a pointer-locked page
   that has no relative movement to give: the snap card's own pointer moves and
   the lens follows it. */
let photoDrag = null;
canvas.addEventListener('mousedown', (e) => {
  if (!photo.on) return;
  photoDrag = { x: e.clientX, y: e.clientY };
});
window.addEventListener('mousemove', (e) => {
  if (!photo.on || !photoDrag) return;
  const dx = e.clientX - photoDrag.x, dy = e.clientY - photoDrag.y;
  photoDrag = { x: e.clientX, y: e.clientY };
  if (dx || dy) photoNudge(dx * 1.6, dy * 1.6);
});
window.addEventListener('mouseup', () => { photoDrag = null; });

/* Once a frame while the mode is open, and nothing else steps: the body stays
   where it was, the world holds still, and only the free camera moves. */
function updatePhotoMode(dt) {
  if (!photo.on) return;
  const pitch = clamp(photo.pitch, -1.2, 1.2);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const fwd = new THREE.Vector3(Math.sin(photo.yaw) * cp, sp, Math.cos(photo.yaw) * cp);

  // the boom stands behind the eye along the view, which is what an orbit is:
  // turning the mouse swings the lens around the body and the body never moves
  const head = photo.orbit.clone();
  const want = head.clone().addScaledVector(fwd, -photo.dist);

  // ... out of geometry, the same way the game lens does it
  const toCam = want.clone().sub(head);
  const wantLen = toCam.length();
  const dirCam = toCam.clone().normalize();
  let maxLen = wantLen;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.dead) continue;
    const t = rayBox(head, dirCam, c);
    if (t > 0.25 && t < maxLen) maxLen = t;
  }
  maxLen = Math.max(0.5, maxLen - 0.3);
  const target = head.clone().addScaledVector(dirCam, Math.min(wantLen, maxLen));
  const floorY = Math.max(terrainHeight(target.x, target.z), TERRAIN_FLOOR) + 0.55;
  if (target.y < floorY) target.y = floorY;

  if (!photo.ready) { photo.cam.copy(target); photo.ready = true; }
  else photo.cam.lerp(target, 1 - Math.exp(-18 * dt));

  camera.position.copy(photo.cam);
  camera.lookAt(head.x, head.y, head.z);
  // a wider lens than the match's own, so a whole island reads in one frame
  const fov = 58;
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
}

/* The frame as it stands, saved to the device as a PNG: the renderer draws one
   more frame in this same task, so the buffer is still there to be read. */
function photoSnap() {
  if (!photo.on) return;
  try {
    renderView();
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    const stamp = new Date();
    const p2 = (n) => (n < 10 ? '0' : '') + n;
    a.download = PHOTO_SNAP_NAME + '-' + stamp.getFullYear() + p2(stamp.getMonth() + 1) + p2(stamp.getDate()) +
      '-' + p2(stamp.getHours()) + p2(stamp.getMinutes()) + p2(stamp.getSeconds()) + '.png';
    a.href = url;
    document.body.appendChild(a);
    a.click();
    a.remove();
    photo.savedAt = state.time;
    flashPhoto();
    sfx('unlock');
  } catch (e) {
    toast('THE FRAME COULD NOT BE SAVED', 'sub');
  }
}

/* A quick white blink over the frozen frame, so a snap reads as a snap. */
function flashPhoto() {
  const el = document.getElementById('photoFlash');
  if (!el) return;
  el.classList.remove('go');
  void el.offsetWidth;
  el.classList.add('go');
}

/* ---- the keys and the pointer ---- */
window.addEventListener('keydown', (e) => {
  if (keyCapture) return;
  if (e.code === PHOTO_KEY && !e.repeat) {
    // typing in a field is not a keypress for the match
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    e.preventDefault();
    photoToggle();
    return;
  }
  if (!photo.on) return;
  if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); photoExit(); return; }
  if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); photoSnap(); return; }
  // nothing else in the match hears a key while the frame is being composed
  if (e.code !== 'ShiftLeft' && e.code !== 'ShiftRight') e.stopPropagation();
});

document.addEventListener('mousemove', (e) => {
  if (!photo.on) return;
  const dx = e.movementX || 0, dy = e.movementY || 0;
  if (!dx && !dy) return;
  photoNudge(dx, dy);
});

canvas.addEventListener('wheel', (e) => {
  if (!photo.on) return;
  e.preventDefault();
  photoZoom(e.deltaY > 0 ? 1 : -1);
}, { passive: false });

const photoSnapBtn = document.getElementById('photoSnap');
if (photoSnapBtn) photoSnapBtn.addEventListener('click', (e) => { e.preventDefault(); photoSnap(); });
const photoExitBtn = document.getElementById('photoExit');
if (photoExitBtn) photoExitBtn.addEventListener('click', (e) => { e.preventDefault(); photoExit(); });
