/* =========================================================================
   FIRST PERSON
   ========================================================================= */
/* Battle Royale and Duos can be played from the eye instead of over the
   shoulder. The choice is made on DEPLOY — a card asks which, in those two
   modes and nowhere else — and it is remembered.

   The gun in first person is the same model the rig holds (buildWeaponModel),
   turned to face away from the lens and held out at arm's length. The sight
   picture is not the model's: the gun models carry a solid block where a rear
   sight goes, and you cannot look through a block. The aperture and the front
   post are built here in view space instead, with the post's tip and the notch's
   edge exactly on the aim axis — the same line a shot leaves along — so the post
   marks where the round goes and you can see the target through the notch while
   you do it. A gun modelled with a scope still hands over to the lens overlay.

   Nothing here touches ranked or reload: fpAllowedFor() is the only gate, and
   it says so in one line. The battle bus is a third person view: you are a
   passenger in it, not a pair of eyes on a rail. */

const FP_SCALE = 0.95;             // a real gun at arm's length, not a toy at the lens
/* First person takes a little less of the kick, camera and view model alike: the
   sight picture is the reticle, so a full jump hides where the next shot goes. */
const FP_RECOIL = 0.6;
/* How long the barrel keeps the bloom of the shot it fired: it jumps to the side
   and up or down with the round, and settles back in a little over a tenth of a
   second. A shotless bounce would be a lie about where the bullet went. */
const FP_BLOOM_TIME = 0.16;
/* Where the sight lives, in view space. The notch is close to the eye and wide
   enough to see a whole body through; the post is out at the end of the rail. */
const FP_REAR_Z = -0.26;
const FP_FRONT_Z = -0.64;
const FP_GUN_DROP = 0.062;         // the gun rides under the sight line, never across it

/* The card on DEPLOY is the one place the mode is asked about. */
function fpAllowedFor(mode) {
  return mode === 'br' || mode === 'duos';
}

/* First person is on when it was picked, the mode still offers it, and the lens
   is actually in the match on your own feet: the lobby, the end card, the death
   card, the room and the crawl are each their own camera. */
function firstPersonActive() {
  // VR: the headset is the eye, in every mode, whenever the body is on foot
  if (typeof vrOnFoot === 'function' && vrOnFoot()) return true;
  if (!profile.firstPerson) return false;
  if (!fpAllowedFor(state.mode)) return false;
  if (state.phase !== 'play' && state.phase !== 'drop') return false;
  if (!player.alive || player.out || player.knocked) return false;
  if (gulag.active || state.ended || state.killCam || spaceWorld.active) return false;
  if (player.driving && !player.rider) return false;   // the wheel is a third person view
  if (player.inBus || state.phase === 'staging') return false;  // the bus is its own camera
  return true;
}

/* How far the top of this gun's own sight sits above its bore. Every model in
   FLOOD_GUN_3D is built around the bore line at y = 0, and the sight on top of
   it is a known height; a gun from the pack's model files uses the same shape. */
function fpSightHeight(type) {
  const key = String(type || '').replace(/^(mythic_|exotic_)/, '');
  const st = FLOOD_GUN_3D[key];
  const rh = st ? st.rh : 0.13;
  const sight = st ? st.sight : 'iron';
  if (sight === 'scope' || sight === 'scopeBig') return rh * 0.5 + 0.075;
  if (sight === 'reddot') return rh * 0.5 + 0.062;
  if (sight === 'carry') return rh * 0.5 + 0.052;
  return rh * 0.5 + 0.046;
}

const fpView = {
  root: null, gun: null, sights: null, flash: null, type: null,
  aim: 0, kick: 0, flashT: 0, bob: 0, tip: 0.5, sight: 0,
  // the barrel's own last bloom, in the lens's plane: x to the right and y up,
  // in radians, and how much of its clock is left
  bloomX: 0, bloomY: 0, bloomT: 0,
};

/* The sight picture. A rear ring you look the whole world through, and a front
   post whose tip sits exactly on the aim axis — the same line a round leaves
   along — so the post marks where the shot goes and the target stays visible
   around it. Everything is measured from y = 0, the lens's own axis. */
function fpBuildSights() {
  const g = new THREE.Group();
  const dark = mat(0x0e1319, true);
  const beadMat = new THREE.MeshBasicMaterial({ color: 0xffc844 });
  const bar = (w, h, d, x, y, z, m) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m || dark);
    mesh.position.set(x, y, z);
    g.add(mesh);
    return mesh;
  };
  const R = 0.038, T = 0.009;              // the ring: 76 mm across, 9 mm bars
  bar(R * 2, T, 0.012, 0, R - T / 2, FP_REAR_Z);
  bar(R * 2, T, 0.012, 0, -R + T / 2, FP_REAR_Z);
  bar(T, R * 2, 0.012, -R + T / 2, 0, FP_REAR_Z);
  bar(T, R * 2, 0.012, R - T / 2, 0, FP_REAR_Z);
  // the mount: the ring stands on the rail, it does not float over it
  bar(0.030, 0.024, 0.016, 0, -R - 0.011, FP_REAR_Z);
  // the post, out at the end of the rail, its tip on the aim line
  bar(0.007, 0.034, 0.012, 0, -0.017, FP_FRONT_Z);
  bar(0.028, 0.010, 0.020, 0, -0.039, FP_FRONT_Z);
  // the bead, so the eye finds the tip before the target does
  bar(0.009, 0.009, 0.010, 0, -0.0045, FP_FRONT_Z, beadMat);
  return g;
}

function fpInit() {
  if (fpView.root) return;
  const root = new THREE.Group();
  root.visible = false;
  // the camera is not in the scene by default: a lens outside the graph has no
  // children drawn, so the lens is put in it and the gun hangs off the lens
  scene.add(camera);
  camera.add(root);
  fpView.root = root;
  fpView.gun = new THREE.Group();
  fpView.gun.rotation.y = Math.PI;   // models are built along +z; the lens looks down -z
  root.add(fpView.gun);
  fpView.sights = fpBuildSights();
  root.add(fpView.sights);

  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xffe6a3, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  root.add(flash);
  fpView.flash = flash;
}

/* One model per held thing, rebuilt only when the held type changes. The gun is
   dropped below the sight line so its own (solid) rear block can never sit in
   the notch, and the muzzle flash is hung off the barrel's real end. */
function fpSetType(type) {
  fpInit();
  if (fpView.type === type) return;
  fpView.type = type;
  const gun = fpView.gun;
  for (let i = gun.children.length - 1; i >= 0; i--) {
    const c = gun.children[i];
    gun.remove(c);
    if (typeof disposeTree === 'function') disposeTree(c);
  }
  if (!type) return;
  let built = null;
  try { built = buildWeaponModel(type); } catch (e) { built = null; }
  const mesh = built && built.group ? built.group : new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.5), mat(0x2b3038, true));
  mesh.scale.setScalar(FP_SCALE);
  fpView.tip = (built && built.tip) || 0.55;
  fpView.sight = fpSightHeight(type) * FP_SCALE;
  // the model's own (solid) sight rides under the ring, on the rail line
  mesh.position.set(0, -(fpView.sight + FP_GUN_DROP), 0);
  gun.add(mesh);
  fpView.flash.position.set(0, -FP_GUN_DROP + 0.01, -fpView.tip * FP_SCALE);
  fpView.flash.scale.setScalar(0.7);
  // a scoped gun has no iron sights to look through: the lens overlay is its sight
  const key = String(type).replace(/^(mythic_|exotic_)/, '');
  const st = FLOOD_GUN_3D[key];
  const scopedGun = !!st && (st.sight === 'scope' || st.sight === 'scopeBig');
  fpView.sights.visible = !scopedGun;
}

/* Where the barrel is, in world space, so a tracer leaves the gun in your hands
   and not the middle of your chest. */
function fpMuzzleWorld(target) {
  if (!fpView.flash) return false;
  fpView.flash.getWorldPosition(target);
  return true;
}

/* The body class the stylesheet reads, written only when it changes. Coming out
   of first person (into a boat, a bus, a death card) also puts the gun away. */
let fpBodyOn = false;
function fpSyncViewClass(on) {
  const now = !!on;
  document.body.classList.toggle('fp-view', now);
  if (fpBodyOn === now) return;
  fpBodyOn = now;
  if (!now && fpView.root) fpView.root.visible = false;
}

/* The view model, every frame: the aim blend, the sway, the kick, the reload.
   Called from the first person camera, which is the only place it belongs. */
function updateFirstPersonView(dt) {
  const v = fpView;
  if (!v.root) return;
  const holding = currentItem();
  const type = player.using ? 'heal' : (holding ? (holding.kind === 'weapon' ? holding.type : holding.kind) : null);
  if (type !== v.type) fpSetType(type);

  /* the flash is put out before anything can return early, or a shot taken just
     as the gun goes away leaves it lit for the next time the gun comes back */
  if (v.flashT > 0) {
    v.flashT = Math.max(0, v.flashT - dt);
    v.flash.material.opacity = v.flashT > 0 ? (v.flashT / 0.055) * 0.95 : 0;
  }

  const scoped = scopeAmount > 0.35;
  v.root.visible = firstPersonActive() && !!type && !scoped;
  if (!v.root.visible) return;

  const wantAim = (aimDown && !player.using) ? 1 : 0;
  v.aim += (wantAim - v.aim) * Math.min(1, dt * 13);
  const a = v.aim;
  const t = state.time;

  // a slow sway while the gun is down, almost nothing on the sights
  const calm = 1 - a * 0.78;
  const swayX = (Math.sin(t * 1.7) * 0.005 + Math.sin(t * 0.83) * 0.003) * calm;
  const swayY = Math.sin(t * 2.1) * 0.0035 * calm;

  // walking bob, the same beat the third person rig uses
  const speed = Math.hypot(player.vel.x, player.vel.z);
  const s = clamp(speed / 8.8, 0, 1);
  v.bob += dt * (6.2 + speed * 1.1);
  const bobX = Math.sin(v.bob) * 0.012 * s * calm;
  const bobY = (Math.sin(v.bob * 2) * 0.008 + Math.sin(v.bob) * 0.003) * s * calm;

  // the sprint carry: across the chest and muzzle down
  const sprint = clamp((speed - 6.4) / 2.2, 0, 1) * (1 - a);

  v.kick = Math.max(0, v.kick - dt * 7.5);
  // the barrel's bloom settles from the side it jumped to: the gun was thrown
  // there by its own round, and the round went where the barrel now points
  v.bloomT = Math.max(0, v.bloomT - dt);
  const bloomK = v.bloomT > 0 ? v.bloomT / FP_BLOOM_TIME : 0;
  // the view model's own kick is cut with the camera's: the post has to settle
  // back onto the target fast enough to read the next shot
  const kick = v.kick * v.kick * FP_RECOIL;

  /* The sights are built on the aim axis, so aiming is the pose with no offset
     at all: at aim = 1 the root sits on the lens's own axis and the notch, the
     post and the middle of the screen are one line. At rest the whole gun is
     down and to the right, turned, with the sights out of the picture. */
  const hipX = 0.115, hipY = -0.115, hipZ = -0.40;
  let px = lerp(hipX, 0, a) + swayX + bobX;
  let py = lerp(hipY, 0, a) + swayY + bobY - sprint * 0.09;
  let pz = lerp(hipZ, -0.40, a) + kick * 0.035;
  // the bloom the last round left: the barrel turns to the side it went and up
  // or down with it, so what the gun does is what the bullet does
  let rx = lerp(-0.03, 0, a) - sprint * 0.4 + v.bloomY * bloomK;
  let ry = lerp(-0.22, 0, a) - sprint * 0.55 - v.bloomX * bloomK;
  let rz = lerp(0.06, 0, a) + sprint * 0.55;

  // reloading: the gun cants and dips so the mag well shows, as it does in view
  if (player.reloading) {
    const total = Math.max(0.15, player.reloadEnd - (player.reloadStart || 0));
    const tt = clamp(1 - (player.reloadEnd - state.time) / total, 0, 1);
    const arc = Math.sin(clamp(tt / 0.72, 0, 1) * Math.PI);
    py -= arc * 0.07;
    pz += arc * 0.03;
    rz += arc * 0.7;
    rx += arc * 0.22;
  }

  v.root.position.set(px, py, pz);
  v.root.rotation.set(rx, ry, rz);
}

/* The first person camera: the eye, the aim, the bob, and the fov the sights
   ask for. It replaces the over-the-shoulder boom entirely — there is no boom. */
function updateFirstPersonCamera(dt) {
  const fp = firstPersonActive();
  if (fpView.root) fpView.root.visible = fp && scopeAmount < 0.35;

  const yaw = player.yaw;
  const pitch = clamp(player.pitch + camRig.recoil, -1.3, 1.1);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const fwd = new THREE.Vector3(Math.sin(yaw) * cp, sp, Math.cos(yaw) * cp);
  const right = new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw));
  const up = new THREE.Vector3().crossVectors(right, fwd);

  const item = currentItem();
  const ads = (aimDown && !player.using) ? 1 : 0;
  const dropping = player.dropping;

  // ---- fov: the sights narrow it, a scope narrows it to its own glass ----
  let adsFov = 62;
  if (ads && item && item.kind === 'weapon') {
    const wd = gunStats(item);
    if (wd && wd.scopedFov) adsFov = wd.scopedFov;
  }
  let fov = lerp(70, adsFov, ads);
  if (dropping) fov = 78;
  const speed2d = Math.hypot(player.vel.x, player.vel.z);
  fov += clamp((speed2d - 6.5) / 2.5, 0, 1) * 2;

  // ---- scope overlay, exactly as the third person view drives it ----------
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

  // ---- the eye -------------------------------------------------------------
  const eye = new THREE.Vector3(player.pos.x, player.pos.y + EYE, player.pos.z);
  // a hand's width forward, so the body standing behind the lens is never in it
  eye.addScaledVector(fwd, 0.07);

  camRig.bobT += dt * (6.5 + speed2d * 1.2);
  const bobAmt = (player.onGround && !dropping) ? clamp(speed2d / 8.8, 0, 1) : 0;
  const bobY = (Math.sin(camRig.bobT * 2) * 0.022 + Math.sin(camRig.bobT) * 0.006) * bobAmt * (1 - ads * 0.6);
  const bobX = Math.sin(camRig.bobT) * 0.03 * bobAmt * (1 - ads * 0.6);
  const breathe = Math.sin(state.time * 1.6) * 0.005 * (1 - ads * 0.5);
  camRig.landDip = Math.max(0, camRig.landDip - dt * 2.4);
  const slideDip = player.slidingUntil > state.time ? 0.12 : 0;
  const dip = Math.max(camRig.landDip * camRig.landDip * 1.1, slideDip);
  if (player.dashingUntil > state.time) camFov = 82;
  else if (camFov === 82) camFov = 70;

  camRig.pos.copy(eye);
  camera.position.copy(eye)
    .addScaledVector(up, bobY + breathe - dip)
    .addScaledVector(right, bobX);
  if (camRig.shake > 0.001) {
    camera.position.x += rand(-1, 1) * camRig.shake * 0.6;
    camera.position.y += rand(-1, 1) * camRig.shake * 0.6;
    camera.position.z += rand(-1, 1) * camRig.shake * 0.6;
    camRig.shake *= Math.exp(-7 * dt);
  }

  // ---- orientation: the aim, level, no roll -------------------------------
  const basis = new THREE.Matrix4().makeBasis(right, up, fwd.clone().negate());
  camera.quaternion.setFromRotationMatrix(basis);

  camFov = lerp(camFov, fov, 1 - Math.exp(-9 * dt));
  if (Math.abs(camera.fov - camFov) > 0.01) {
    camera.fov = camFov;
    camera.updateProjectionMatrix();
  }

  camRig.recoil *= Math.exp(-8 * dt);
  if (Math.abs(camRig.recoil) < 0.0003) camRig.recoil = 0;

  updateFirstPersonView(dt);
}

/* ---------------- the card on DEPLOY ---------------- */
let fpPickAfter = null;

function fpOfferedNow() {
  return fpAllowedFor(state.mode) && !seasonIsClosed();
}

function fpRenderPick() {
  const modeEl = document.getElementById('fpkMode');
  const def = MODE_DEFS[state.mode];
  if (modeEl) modeEl.textContent = def ? def.name : 'BATTLE ROYALE';
  document.querySelectorAll('#fpPick .fpkOpt').forEach((b) => {
    b.classList.toggle('on', (b.dataset.fp === '1') === !!profile.firstPerson);
  });
}

function openFpPick(after) {
  const el = document.getElementById('fpPick');
  if (!el) { if (after) after(); return; }
  fpPickAfter = after || null;
  fpRenderPick();
  el.classList.remove('hide');
  sfx('switch');
}

function closeFpPick() {
  const el = document.getElementById('fpPick');
  if (el) el.classList.add('hide');
}

function fpChoose(first) {
  profile.firstPerson = !!first;
  saveProfile();
  const go = fpPickAfter;
  fpPickAfter = null;
  closeFpPick();
  sfx('switch');
  if (go) go();
}

function fpCancel() {
  fpPickAfter = null;
  closeFpPick();
  sfx('reload');
}

/* The card's own wires. It is built here rather than in the lobby's markup so
   that a build without the card (an old page) simply has no card. */
(function fpBindPick() {
  const el = document.getElementById('fpPick');
  if (!el) return;
  el.querySelectorAll('.fpkOpt').forEach((b) => {
    b.addEventListener('click', () => fpChoose(b.dataset.fp === '1'));
  });
  const cancel = document.getElementById('fpkCancel');
  if (cancel) cancel.addEventListener('click', fpCancel);
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || el.classList.contains('hide')) return;
    e.preventDefault();
    e.stopPropagation();
    fpCancel();
  }, true);
})();

fpInit();

/* The page build is the one for PCs and Chromebooks: it says so on the document
   so the stylesheet can take the soft shadows and the heavy blur out. The exe
   never sets this. */
if (PAGE_BUILD) document.body.classList.add('page-build');
