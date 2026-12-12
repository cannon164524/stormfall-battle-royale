/* =========================================================================
   FIRST PERSON
   ========================================================================= */
/* Battle Royale and Duos can be played from the eye instead of over the
   shoulder. The choice is made on DEPLOY — a card asks which, in those two
   modes and nowhere else — and it is remembered.

   The gun in first person is the same model the rig holds (buildWeaponModel),
   turned to face away from the lens and stood so that its OWN sights sit on the
   aim axis: the front post and the rear notch line up with the middle of the
   screen when you aim, which is what makes it a sight rather than a decoration.
   A gun modelled with a scope still hands over to the lens overlay the third
   person view uses.

   Nothing here touches ranked or reload: fpAllowedFor() is the only gate, and
   it says so in one line. */

const FP_SCALE = 0.62;              // the view model is close to the lens, so it is small
const FP_NOTE = 'IRON SIGHTS · THE GUN IN YOUR HANDS';

/* The card on DEPLOY is the one place the mode is asked about. */
function fpAllowedFor(mode) {
  return mode === 'br' || mode === 'duos';
}

/* First person is on when it was picked and the mode still offers it. */
function firstPersonActive() {
  if (!profile.firstPerson) return false;
  if (!fpAllowedFor(state.mode)) return false;
  if (player.driving && !player.rider) return false;   // the wheel is a third person view
  if (spaceWorld.active || state.killCam) return false;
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
  root: null, gun: null, flash: null, type: null,
  aim: 0, kick: 0, flashT: 0, bob: 0,
};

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

  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.05, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xffe6a3, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  root.add(flash);
  fpView.flash = flash;
}

/* One model per held thing, rebuilt only when the held type changes. */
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
  gun.add(mesh);
  fpView.tip = (built && built.tip) || 0.55;
  fpView.sight = fpSightHeight(type) * FP_SCALE;
  const tipZ = -fpView.tip * FP_SCALE;
  fpView.flash.position.set(0, -fpView.sight + 0.012, tipZ);
  fpView.flash.scale.setScalar(0.8);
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
  const kick = v.kick * v.kick;

  const hipX = 0.115, hipY = -0.145, hipZ = -0.29;
  const adsY = -v.sight + 0.004;
  let px = lerp(hipX, 0, a) + swayX + bobX;
  let py = lerp(hipY, adsY, a) + swayY + bobY - sprint * 0.06;
  let pz = lerp(hipZ, -0.30, a) + kick * 0.035;
  let rx = lerp(-0.02, 0, a) - kick * 0.26 - sprint * 0.35;
  let ry = lerp(-0.2, 0, a) - sprint * 0.5;
  let rz = lerp(0.05, 0, a) + sprint * 0.5;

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

  if (v.flashT > 0) {
    v.flashT = Math.max(0, v.flashT - dt);
    v.flash.material.opacity = v.flashT > 0 ? (v.flashT / 0.055) * 0.95 : 0;
  }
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
