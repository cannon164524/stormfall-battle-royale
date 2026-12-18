/* =========================================================================
   THE INFINITE ROYALE TRANSITION
   The victory sequence, after Fortnite: Infinite's Infinite Royale cut.

   It runs in the 3D world, the way the old ascent did: every piece of the
   sequence — the banner, the plate, the level badge, the ground wave, the
   lift streaks, the tunnel, the plasma ribbons, the pillar, the comet, the
   warp stream, the floating bodies, the infinity portal, the dive rings and
   the landing burst — is geometry in the scene, lit and moved by its own
   beat, and the lens is scripted through seven shots. The only DOM is the
   two buttons of the results screen (they have to be clickable) and their
   one line of status; every other word is drawn into a canvas texture.

     1  BANNER    a magenta wave rolls out flat from the body, the #1 slams in
                  on its ring beside the metallic plate, the level badge rolls
                  up and the storm's dark swings over to daylight
     2  BEAM      energy streaks climb past the lens, then a cut to the close-up
                  inside the blue light tunnel with plasma ribbons turning behind
     3  LAUNCH    a pillar of light blasts up through the clouds and the lens
                  tips over to watch a comet cross the nebula
     4  WARP      the results, floating in the warp stream between streak lights
     5  PORTAL    on CONTINUE the comet is driven into an infinity portal that
                  unfolds out of a star, ending in a white flash
     6  DIVE      the flash clears into a plunge through rushing rings, the
                  mode's infinity badge hanging over it
     7  IMPACT    the body slams down in shards and smoke while the next match
                  takes over underneath

   Everything tunable is IR_CINE: the branding, the palette, each beat's
   length, the counts of every field of geometry, and the camera's distances.
   ========================================================================= */

const IR_CINE = {
  /* ---- branding: everything the sequence says ------------------------ */
  brand: 'INFINITE ROYALE',        // the plate on the banner
  modeTitle: 'INFINITE SHOWDOWN',
  winMark: '#1',
  runContinued: 'RUN CONTINUED!',
  continueLabel: 'CONTINUE RUN',
  pauseLabel: 'PAUSE RUN',
  resultKicker: 'INFINITE ROYALE',

  /* ---- palette (hex numbers: these are scene colours) ---------------- */
  cyan: 0x37f6ff,
  blue: 0x2f6bff,
  magenta: 0xff2fd0,
  violet: 0xa45cff,
  white: 0xffffff,

  /* ---- the beat clock, in seconds ----------------------------------- */
  banner: 4.0,
  beam: 3.5,
  launch: 3.4,
  portal: 2.8,
  dive: 4.0,
  impact: 2.8,

  /* ---- beat 1: the banner -------------------------------------------- */
  badgeRoll: 1.15,     // seconds the level badge counts up
  shockScale: 38,      // metres the ground wave spreads
  shockLife: 1.5,      // seconds it takes to fade
  tintTime: 1.3,       // seconds the silhouette burns hot pink
  rimPower: 34,        // the pink light's brightest intensity
  daySun: 2.45,        // sun intensity at full daylight
  dayHemi: 1.5,
  daySky: [0x1b6fd0, 0x8fe0ff, 0x4aa7d8],   // top, horizon, low

  /* ---- counts of every field of geometry ----------------------------- */
  streaks: 26,         // vertical light streaks lifting the body
  ribbons: 5,          // plasma ribbons in the tunnel
  rings: 40,           // rings climbing the beam
  stars: 380,          // the starfield the launch climbs into
  clouds: 9,           // cloud masses the pillar breaks through
  speedLines: 30,      // lines streaking past the comet
  warpLines: 44,       // lines in the warp stream
  shards: 26,          // magenta shards thrown by the landing

  /* ---- the lens: where each shot stands ---------------------------------
     All distances are metres, all heights are metres above the body. */
  camBanner: { back: 9.5, up: 2.6, look: 1.4 },
  camBeam: { back: 3.1, up: 1.75, look: 1.55 },     // the close-up
  camLaunch: { back: 26, up: -6, look: 46 },        // low angle, looking up
  camResults: { back: 8.4, up: 1.1, look: 1.5 },
  camPortal: { back: 34, up: 6, look: 0 },
  fov: 62,

  /* ---- the climb: how far the body actually rises ---------------------
     The beam lifts the player off the island and into the sky, and the
     camera goes up after them; the launch carries the same climb on into
     space. These are metres, and they are the only thing that moves the
     body — everything else is geometry placed around it. */
  climbBeam: 150,      // metres the body rises through the beam beat
  climbLaunch: 260,    // ... and on through the launch
  climbSky: [0x04060f, 0x0a1730, 0x02030a],   // the sky up there: top, horizon, low
  climbFogNear: 260,   // the air thins as the body leaves the island
  climbFogFar: 2400,

  /* ---- the three pops over the live match ---------------------------- */
  popLevel: 'LEVEL',
  popLoot: 'NEW LOOT!',
  popMark: '∞',
  popIn: 300,
  popHold: 700,

  /* ---- the landing --------------------------------------------------- */
  popStart: 800,       // ms into the impact that the first pop lands
  dissolve: 1500,      // ms the burst takes to clear off the new match
};

/* ---- the DOM show: the buttons, the status line, and the timers ---- */
const irCine = {
  active: false,
  stage: 'idle',
  t: 0,                // the whole sequence's clock
  stageT: 0,           // the current beat's clock
  lift: 0,             // metres the body has risen off the island
  liftFrom: 0, liftTo: 0,
  from: 0, to: 1, level: 1, best: false,
  still: false,
  landX: 0, landZ: 0,
  timers: [], popTimers: [], roll: 0,
  parts: null,
};

/* ---- the 3D show: one group in the scene, a scripted lens ---- */
const irWorld = {
  group: null,
  camPos: new THREE.Vector3(),
  camLook: new THREE.Vector3(),
  fov: IR_CINE.fov,
  saved: null,         // the sun, the hemisphere and the sky, to put back
  target: null,
  light: null,         // the pink rim on the body
  whiteout: null,      // the flash plane, in front of the lens
  homes: [],           // what the sequence moves, and where they were
};

function irEl(id) { return document.getElementById(id); }

function irTimersClear() {
  for (let i = 0; i < irCine.timers.length; i++) clearTimeout(irCine.timers[i]);
  irCine.timers = [];
}
function irPopTimersClear() {
  for (let i = 0; i < irCine.popTimers.length; i++) clearTimeout(irCine.popTimers[i]);
  irCine.popTimers = [];
}

/* ---------------- textures drawn in a canvas ----------------
   Every word on screen is drawn into a canvas and hung on geometry, so the
   sequence needs no DOM to show a plate, a numeral or a badge. */
const irTexCache = Object.create(null);

function irTex(key, w, h, draw) {
  if (irTexCache[key]) return irTexCache[key];
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const g = cv.getContext('2d');
  g.clearRect(0, 0, w, h);
  draw(g, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.anisotropy = 4;
  t.minFilter = THREE.LinearFilter;
  irTexCache[key] = t;
  return t;
}

function irFont(px, weight) {
  return (weight || 900) + ' ' + px + 'px "Noto Sans", "Helvetica Neue", Arial, sans-serif';
}

/* The metallic plate: the slanted blue band with the title cut into it. */
function irPlateTex(text) {
  return irTex('plate:' + text, 1024, 256, (g, w, h) => {
    g.save();
    g.translate(w / 2, h / 2);
    g.transform(1, 0, -0.13, 1, 0, 0);          // the slant
    const bw = w * 0.92, bh = h * 0.62;
    const grad = g.createLinearGradient(-bw / 2, 0, bw / 2, 0);
    grad.addColorStop(0.00, '#061a56');
    grad.addColorStop(0.16, '#1b49c8');
    grad.addColorStop(0.36, '#4f8bff');
    grad.addColorStop(0.50, '#cfe4ff');
    grad.addColorStop(0.64, '#4f8bff');
    grad.addColorStop(0.84, '#1b49c8');
    grad.addColorStop(1.00, '#061a56');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(-bw / 2 + 46, -bh / 2);
    g.lineTo(bw / 2, -bh / 2);
    g.lineTo(bw / 2 - 46, bh / 2);
    g.lineTo(-bw / 2, bh / 2);
    g.closePath();
    g.fill();
    // the bevel
    g.strokeStyle = 'rgba(255,255,255,.75)';
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = '#ffffff';
    g.font = irFont(84);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = 'rgba(6,26,86,.9)';
    g.shadowBlur = 0;
    g.shadowOffsetY = 4;
    g.fillText(text, 12, 6);
    g.shadowColor = 'rgba(207,228,255,.9)';
    g.shadowBlur = 26;
    g.shadowOffsetY = 0;
    g.fillText(text, 12, 6);
    g.restore();
  });
}

/* The pulsing ring with a numeral in it: the #1, and the level badge. */
function irRingTex(key, text, ring, fill) {
  return irTex(key, 512, 512, (g, w, h) => {
    const cx = w / 2, cy = h / 2, r = w * 0.44;
    if (fill) {
      const rg = g.createRadialGradient(cx, cy * 0.86, 8, cx, cy, r);
      rg.addColorStop(0, fill[0]);
      rg.addColorStop(1, fill[1]);
      g.fillStyle = rg;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = ring;
    g.lineWidth = 16;
    g.shadowColor = ring;
    g.shadowBlur = 40;
    g.beginPath();
    g.arc(cx, cy, r - 10, 0, Math.PI * 2);
    g.stroke();
    g.shadowBlur = 0;
    g.fillStyle = '#ffffff';
    g.font = irFont(text.length > 2 ? 190 : 230);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.shadowColor = 'rgba(255,47,208,.95)';
    g.shadowBlur = 46;
    g.fillText(text, cx, cy + 8);
    g.shadowBlur = 0;
    g.fillText(text, cx, cy + 8);
  });
}

/* A line of small capitals: the badge's caption, the mode's title. */
function irLineTex(key, text, colour, px) {
  return irTex(key, 1024, 256, (g, w, h) => {
    g.font = irFont(px || 74, 800);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.letterSpacing = '10px';
    g.shadowColor = colour;
    g.shadowBlur = 34;
    g.fillStyle = colour;
    g.fillText(text, w / 2, h / 2);
    g.shadowBlur = 0;
    g.fillStyle = '#ffffff';
    g.fillText(text, w / 2, h / 2);
  });
}

/* ---------------- the geometry helpers ---------------- */
const IR_ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false };
function irAddMat(col, op) { return new THREE.MeshBasicMaterial(Object.assign({ color: col, opacity: op }, IR_ADD)); }
function irGlowMat(col, op) { return new THREE.SpriteMaterial({ map: irGlowTex(col), color: 0xffffff, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); }

const irGlowT = Object.create(null);
function irGlowTex(col) {
  const k = String(col);
  if (irGlowT[k]) return irGlowT[k];
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const c = new THREE.Color(col);
  const css = 'rgba(' + Math.round(c.r * 255) + ',' + Math.round(c.g * 255) + ',' + Math.round(c.b * 255);
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  rg.addColorStop(0, css + ',1)');
  rg.addColorStop(0.35, css + ',0.55)');
  rg.addColorStop(1, css + ',0)');
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  irGlowT[k] = t;
  return t;
}

/* A billboard that keeps a fixed place in the shot: it is a real object in the
   world, hung in front of the lens, so it has depth, glow and parallax like
   everything else — it simply stays where the camera can read it. */
function irBillboard(tex, w, h, dist, offX, offY, opacity) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: opacity === undefined ? 1 : opacity, depthWrite: false, fog: false, side: THREE.DoubleSide })
  );
  m.userData.billboard = { dist: dist || 12, offX: offX || 0, offY: offY || 0 };
  return m;
}

function irClearGroup() {
  if (!irWorld.group) return;
  if (irWorld.group.parent) irWorld.group.parent.remove(irWorld.group);
  irWorld.group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      if (o.material.map && o.material.map.isCanvasTexture && !o.material.map.__cached) o.material.map.dispose();
      o.material.dispose();
    }
  });
  irWorld.group = null;
  irCine.parts = null;
  irWorld.whiteout = null;
}

/* ---------------- the lens ---------------- */
/* The scripted camera: each beat names where the shot stands, relative to the
   body, and the lens eases there. `snap` cuts instead of easing — the cut
   between two beats is a cut, not a swoop.

   The shot is measured from the body's *lifted* height, not the ground it won
   on: that is what makes the beam read as a climb, because the lens rises with
   the player instead of watching them shrink. */
function irCamTo(back, up, lookUp, fov, snap) {
  const yaw = player.yaw;
  const baseY = player.pos.y + irCine.lift;
  const want = new THREE.Vector3(
    player.pos.x - Math.sin(yaw) * back,
    baseY + up,
    player.pos.z - Math.cos(yaw) * back
  );
  const look = new THREE.Vector3(player.pos.x, baseY + lookUp, player.pos.z);
  if (snap) {
    irWorld.camPos.copy(want);
    irWorld.camLook.copy(look);
    irWorld.fov = fov;
    return;
  }
  const k = 1 - Math.exp(-4.5 * Math.max(0.0001, irFrameDt));
  irWorld.camPos.lerp(want, k);
  irWorld.camLook.lerp(look, k);
  irWorld.fov += (fov - irWorld.fov) * k;
}

/* Put the lens exactly where the shot wants it and look through it. */
function irApplyCamera() {
  camera.position.copy(irWorld.camPos);
  camera.lookAt(irWorld.camLook.x, irWorld.camLook.y, irWorld.camLook.z);
  camRig.pos.copy(camera.position);
  camRig.ready = true;
  if (Math.abs(camera.fov - irWorld.fov) > 0.05) {
    camera.fov = irWorld.fov;
    camera.updateProjectionMatrix();
  }
}

/* Keep every billboard hung in front of the lens, so the words always read. */
function irPlaceBillboards() {
  if (!irWorld.group) return;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  const right = new THREE.Vector3().crossVectors(dir, camera.up).normalize();
  const up = new THREE.Vector3().crossVectors(right, dir).normalize();
  irWorld.group.children.forEach((o) => {
    const b = o.userData && o.userData.billboard;
    if (!b) return;
    o.position.copy(camera.position)
      .addScaledVector(dir, b.dist)
      .addScaledVector(right, b.offX)
      .addScaledVector(up, b.offY);
    o.quaternion.copy(camera.quaternion);
  });
}

/* ---------------- the beats ---------------- */
/* Every beat tears down the last one's geometry and builds its own, so the
   counts in IR_CINE are the whole of what is on screen. */
function irBeginStage(stage) {
  irClearGroup();
  irCine.stage = stage;
  irCine.stageT = 0;
  const g = new THREE.Group();
  scene.add(g);
  irWorld.group = g;
  irWorld.whiteout = null;
  irCine.parts = {};
  if (stage === 'banner') irBuildBanner(g);
  else if (stage === 'beam') irBuildBeam(g);
  else if (stage === 'launch') irBuildLaunch(g);
  else if (stage === 'results') irBuildResults(g);
  else if (stage === 'portal') irBuildPortal(g);
  else if (stage === 'dive') irBuildDive(g);
  else if (stage === 'impact') irBuildImpact(g);
  irPaintDom();
}

/* The body's own stand-in, held in a pose for the shot: the real rig, so the
   player's skin and the gun they won with are in every frame. */
function irShowRig(visible) {
  if (!player.rig) return;
  player.rig.group.visible = !!visible;
  if (!visible) return;
  player.rig.group.position.copy(player.pos);
  player.rig.group.rotation.set(0, player.yaw + Math.PI, 0);
}

/* Put the body where the beat has lifted it to. `y` is metres above the spot it
   won on, and the rig is the match's own — so the shadow, the pose and the gun
   all come with it. Called every frame while the climb is running. */
function irLiftRig(y) {
  if (!player.rig) return;
  irCine.lift = y;
  player.rig.group.position.set(player.pos.x, player.pos.y + y, player.pos.z);
  player.rig.group.visible = true;
}

/* The sky as the body leaves the island: the blue goes to space, and the fog
   stretches so the island is still a shape far below rather than a wall. */
function irClimbAir(k) {
  const want = IR_CINE.climbSky;
  const cur = skyMat ? [
    skyMat.uniforms.uTop.value.getHex(),
    skyMat.uniforms.uHor.value.getHex(),
    skyMat.uniforms.uLow.value.getHex(),
  ] : null;
  if (!irCine.airFrom && cur) irCine.airFrom = cur;
  if (cur && irCine.airFrom) {
    for (let i = 0; i < 3; i++) {
      const a = new THREE.Color(irCine.airFrom[i]);
      const b = new THREE.Color(want[i]);
      a.lerp(b, clamp(k, 0, 1));
      const key = ['uTop', 'uHor', 'uLow'][i];
      skyMat.uniforms[key].value.copy(a);
    }
  }
  scene.fog.near = lerp(120, IR_CINE.climbFogNear, clamp(k, 0, 1));
  scene.fog.far = lerp(900, IR_CINE.climbFogFar, clamp(k, 0, 1));
}

function irPoseRig(kind, t) {
  const rig = player.rig;
  if (!rig) return;
  if (kind === 'float') {
    // leaning slightly forward, shoulders tense, legs trailing
    rig.body.rotation.x = -0.16;
    rig.armGun.rotation.x = -0.55;
    rig.elbowGun.rotation.x = -0.25;
    rig.armOff.rotation.x = -0.42;
    rig.elbowOff.rotation.x = -0.2;
    rig.legL.rotation.x = 0.3 + Math.sin(t * 1.4) * 0.06;
    rig.legR.rotation.x = -0.18 + Math.sin(t * 1.4 + 1) * 0.06;
  } else if (kind === 'dive') {
    rig.body.rotation.x = -0.62;
    rig.armGun.rotation.x = -1.5;
    rig.elbowGun.rotation.x = -0.3;
    rig.armOff.rotation.x = -1.4;
    rig.elbowOff.rotation.x = -0.3;
    rig.legL.rotation.x = 0.5;
    rig.legR.rotation.x = 0.34;
  }
}

/* 1 · BANNER ------------------------------------------------------------ */
function irBuildBanner(g) {
  const p = player.pos;
  const ground = Math.max(terrainHeight(p.x, p.z), TERRAIN_FLOOR);

  // the wave: two magenta rings flat on the ground, rolling out from the body
  const waves = [];
  for (let i = 0; i < 2; i++) {
    const m = new THREE.Mesh(new THREE.RingGeometry(1.0 + i * 0.5, 1.9 + i * 0.7, 72), irAddMat(IR_CINE.magenta, 0.85 - i * 0.3));
    m.rotation.x = -Math.PI / 2;
    m.position.set(p.x, ground + 0.08 + i * 0.03, p.z);
    g.add(m);
    waves.push(m);
  }

  // the #1, the plate and the badge, hung in the shot
  const num = irBillboard(irRingTex('irnum', IR_CINE.winMark, '#ff2fd0', ['rgba(255,47,208,.55)', 'rgba(20,6,40,.9)']), 2.4, 2.4, 9.5, -3.5, 2.35);
  num.userData.anim = 'slam';
  g.add(num);
  const plate = irBillboard(irPlateTex(IR_CINE.brand), 7.4, 1.85, 9.6, 1.15, 2.5);
  plate.userData.anim = 'slamIn';
  g.add(plate);
  const badge = irBillboard(irRingTex('irbadge', String(irCine.to), '#37f6ff', null), 1.7, 1.7, 9.0, 5.6, 2.2);
  badge.userData.anim = 'pop';
  g.add(badge);
  const cap = irBillboard(irLineTex('ircap', IR_CINE.runContinued, '#37f6ff', 62), 3.6, 0.9, 9.0, 5.6, 1.2);
  g.add(cap);

  // the body, on its own ground, burnt pink by the rim light
  irShowRig(true);
  irPoseRig('float', 0);
  if (irWorld.light && irWorld.light.parent) irWorld.light.parent.remove(irWorld.light);
  const light = new THREE.PointLight(IR_CINE.magenta, 0, 40);
  light.position.set(p.x, p.y + 1.6, p.z);
  scene.add(light);
  irWorld.light = light;

  irWorld.saved = {
    sun: sun.intensity, hemi: hemi.intensity,
    sky: skyMat ? [skyMat.uniforms.uTop.value.getHex(), skyMat.uniforms.uHor.value.getHex(), skyMat.uniforms.uLow.value.getHex()] : null,
  };
  irWorld.target = { sun: Math.max(IR_CINE.daySun, sun.intensity), hemi: Math.max(IR_CINE.dayHemi, hemi.intensity) };

  irCine.parts = { waves: waves, num: num, plate: plate, badge: badge, cap: cap };
  irWorld.camPos.set(p.x - Math.sin(player.yaw) * IR_CINE.camBanner.back, p.y + IR_CINE.camBanner.up, p.z - Math.cos(player.yaw) * IR_CINE.camBanner.back);
  irWorld.camLook.set(p.x, p.y + IR_CINE.camBanner.look, p.z);
  irWorld.fov = IR_CINE.fov;
}

/* 2 · BEAM -------------------------------------------------------------- */
function irBuildBeam(g) {
  const p = player.pos;
  const parts = { streaks: [], rings: [], ribbons: [] };
  irCine.liftFrom = 0;
  irCine.liftTo = IR_CINE.climbBeam;

  // the tunnel: a tall open cylinder of blue light the body climbs through
  const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7.4, 90, 28, 1, true), irAddMat(IR_CINE.blue, 0.16));
  tunnel.position.set(p.x, p.y + 44, p.z);
  g.add(tunnel);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 90, 22, 1, true), irAddMat(IR_CINE.cyan, 0.12));
  core.position.set(p.x, p.y + 44, p.z);
  g.add(core);

  // the lift streaks, climbing past the lens
  for (let i = 0; i < IR_CINE.streaks; i++) {
    const col = [IR_CINE.cyan, IR_CINE.magenta, IR_CINE.violet][i % 3];
    const h = 3 + Math.random() * 9;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, h, 0.06), irAddMat(col, 0.9));
    const a = Math.random() * TAU;
    const r = 1.6 + Math.random() * 5.4;
    m.position.set(p.x + Math.cos(a) * r, p.y - 2 + Math.random() * 26, p.z + Math.sin(a) * r);
    m.userData.speed = 10 + Math.random() * 16;
    g.add(m);
    parts.streaks.push(m);
  }

  // the rings climbing the beam, all the way up the column the body rises through
  for (let i = 0; i < IR_CINE.rings; i++) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.05, 6, 30), irAddMat([IR_CINE.cyan, IR_CINE.violet, IR_CINE.magenta, 0xffe066][i % 4], 0.55));
    m.rotation.x = Math.PI / 2;
    m.position.set(p.x, p.y + 1 + i * 1.6, p.z);
    g.add(m);
    parts.rings.push(m);
  }

  // the plasma ribbons, turning behind the body
  for (let i = 0; i < IR_CINE.ribbons; i++) {
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(3.2 + i * 0.5, 0.09, 8, 48, Math.PI * 1.35),
      irAddMat(i % 2 ? IR_CINE.cyan : IR_CINE.magenta, 0.6)
    );
    m.position.set(p.x, p.y + 1.5, p.z);
    m.rotation.set(Math.random() * 0.6 - 0.3, Math.random() * TAU, Math.random() * 0.8 - 0.4);
    m.userData.spin = (0.6 + Math.random() * 0.8) * (i % 2 ? 1 : -1);
    g.add(m);
    parts.ribbons.push(m);
  }

  irShowRig(true);
  irPoseRig('float', 0);
  irLiftRig(0);
  irCine.parts = parts;
  irWorld.fov = 58;
  // the lens starts where the banner left it and rises after the body
  irCamTo(IR_CINE.camBeam.back, IR_CINE.camBeam.up, IR_CINE.camBeam.look, 58, true);
}

/* 3 · LAUNCH ------------------------------------------------------------ */
function irBuildLaunch(g) {
  const p = player.pos;
  const baseY = Math.max(terrainHeight(p.x, p.z), TERRAIN_FLOOR);
  const parts = { speed: [], clouds: [], stars: null };
  // the climb carries on from where the beam left the body
  irCine.liftFrom = irCine.lift || IR_CINE.climbBeam;
  irCine.liftTo = irCine.liftFrom + IR_CINE.climbLaunch;
  irShowRig(true);

  // the pillar: a bright core inside a softer column, straight up through the sky
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 1.4, 320, 24, 1, true), irAddMat(IR_CINE.cyan, 0.42));
  pillar.position.set(p.x, baseY + 160, p.z);
  g.add(pillar);
  const hot = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.5, 320, 18, 1, true), irAddMat(IR_CINE.white, 0.85));
  hot.position.set(p.x, baseY + 160, p.z);
  g.add(hot);
  const wash = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 3.4, 320, 20, 1, true), irAddMat(IR_CINE.magenta, 0.16));
  wash.position.set(p.x, baseY + 160, p.z);
  g.add(wash);

  // the cloud masses the pillar breaks through
  for (let i = 0; i < IR_CINE.clouds; i++) {
    const r = 7 + Math.random() * 12;
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshBasicMaterial({
      color: [IR_CINE.violet, IR_CINE.blue, IR_CINE.magenta][i % 3],
      transparent: true, opacity: 0.16, depthWrite: false, fog: false,
    }));
    const a = Math.random() * TAU;
    const d = 26 + Math.random() * 46;
    m.position.set(p.x + Math.cos(a) * d, baseY + 26 + i * 7 + Math.random() * 14, p.z + Math.sin(a) * d);
    m.scale.y = 0.42;
    g.add(m);
    parts.clouds.push(m);
  }

  // the stars it climbs into
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(IR_CINE.stars * 3);
  for (let i = 0; i < IR_CINE.stars; i++) {
    const a = Math.random() * TAU;
    const r = 90 + Math.random() * 420;
    pos[i * 3] = p.x + Math.cos(a) * r;
    pos[i * 3 + 1] = baseY + 90 + Math.random() * 520;
    pos[i * 3 + 2] = p.z + Math.sin(a) * r;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const stars = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xeaf6ff, size: 2.4, sizeAttenuation: true, transparent: true, opacity: 0.92, depthWrite: false, fog: false }));
  g.add(stars);
  parts.stars = stars;

  // the comet: a hot head with a long tail, crossing behind the pillar
  const comet = new THREE.Group();
  const head = new THREE.Mesh(new THREE.SphereGeometry(1.5, 14, 12), irAddMat(IR_CINE.white, 0.95));
  comet.add(head);
  const halo = new THREE.Sprite(irGlowMat(IR_CINE.cyan, 0.85));
  halo.scale.setScalar(11);
  comet.add(halo);
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 1.6, 26, 12, 1, true), irAddMat(IR_CINE.cyan, 0.55));
  tail.rotation.z = Math.PI / 2;
  tail.position.x = -13;
  comet.add(tail);
  comet.position.set(p.x - 30, baseY + 62, p.z - 26);
  g.add(comet);
  parts.comet = comet;

  // speed lines past the lens
  for (let i = 0; i < IR_CINE.speedLines; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 14 + Math.random() * 22), irAddMat([IR_CINE.white, IR_CINE.cyan, IR_CINE.magenta][i % 3], 0.7));
    const a = Math.random() * TAU;
    const d = 9 + Math.random() * 26;
    m.position.set(p.x + Math.cos(a) * d, baseY + 10 + Math.random() * 60, p.z + Math.sin(a) * d);
    m.rotation.y = a;
    g.add(m);
    parts.speed.push(m);
  }

  irCine.parts = parts;
  irLiftRig(irCine.liftFrom);
  irWorld.fov = 78;
  // the shot starts low under the pillar; the frame carries it up after the body
  irCamTo(IR_CINE.camLaunch.back, IR_CINE.camLaunch.up, IR_CINE.camLaunch.look, 78, true);
}

/* 4 · RESULTS ----------------------------------------------------------- */
function irBuildResults(g) {
  const p = player.pos;
  const parts = { warp: [], figs: [] };
  /* The warp is its own place, so the climb ends here: the body comes back down
     to its own height for the results shot rather than floating where the launch
     left it, and the geometry is built around it. */
  irCine.lift = 0;

  // the warp stream: long streaks diving past the lens on a diagonal
  for (let i = 0; i < IR_CINE.warpLines; i++) {
    const col = [IR_CINE.white, IR_CINE.magenta, IR_CINE.blue, IR_CINE.cyan][i % 4];
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 12 + Math.random() * 26), irAddMat(col, 0.85));
    m.position.set(p.x + (Math.random() - 0.5) * 70, p.y + (Math.random() - 0.5) * 46, p.z - 20 - Math.random() * 70);
    m.rotation.set(0, 0.5 + Math.random() * 0.5, 0);
    m.userData.v = 26 + Math.random() * 34;
    g.add(m);
    parts.warp.push(m);
  }

  // the winner floating in it, and the mate when the playlist has one
  irShowRig(true);
  irPoseRig('float', 0);
  irLiftRig(1.4);
  player.rig.group.rotation.set(-0.12, player.yaw + Math.PI, 0.06);
  parts.figs.push(player.rig.group);

  const mate = (typeof isDuos === 'function' && isDuos() && !isRumble()) ? (typeof mateOf === 'function' ? mateOf() : null) : null;
  if (mate && mate.rig) {
    mate.rig.group.visible = true;
    mate.rig.group.position.set(p.x - 1.55, p.y + 0.7, p.z - 0.5);
    mate.rig.group.rotation.set(-0.1, player.yaw + Math.PI - 0.25, -0.05);
    parts.figs.push(mate.rig.group);
    parts.mate = mate.rig.group;
  }

  // the furniture, in the shot
  const win = irBillboard(irRingTex('irwin', IR_CINE.winMark, '#ff2fd0', ['rgba(255,47,208,.5)', 'rgba(20,6,40,.9)']), 1.5, 1.5, 9.2, -6.6, 2.5);
  win.userData.anim = 'pop';
  g.add(win);
  const kicker = irBillboard(irLineTex('irkick', IR_CINE.resultKicker, '#37f6ff', 56), 4.4, 1.1, 9.2, -3.0, 2.6);
  g.add(kicker);
  const badge = irBillboard(irRingTex('irbtop', String(irCine.level), '#37f6ff', null), 1.35, 1.35, 9.0, 6.4, 2.35);
  badge.userData.anim = 'pop';
  g.add(badge);
  const badgeCap = irBillboard(irLineTex('irbcap', 'INFINITE LEVEL', '#8fe0ff', 40), 2.6, 0.65, 9.0, 6.4, 1.55);
  g.add(badgeCap);

  irCine.parts = parts;
  irWorld.fov = IR_CINE.fov;
  irCamTo(IR_CINE.camResults.back, IR_CINE.camResults.up, IR_CINE.camResults.look, IR_CINE.fov, true);
}

/* 5 · PORTAL ------------------------------------------------------------ */
function irBuildPortal(g) {
  const p = player.pos;
  const parts = {};
  const cx = p.x, cy = p.y + 3, cz = p.z - 26;

  // the star it unfolds out of
  const star = new THREE.Sprite(irGlowMat(IR_CINE.cyan, 0.9));
  star.scale.setScalar(2.2);
  star.position.set(cx, cy, cz);
  g.add(star);
  parts.star = star;

  // the infinity: a lemniscate swept into a tube, drawn out of the star
  const pts = [];
  for (let i = 0; i <= 96; i++) {
    const t = (i / 96) * TAU;
    const s = 1 + Math.sin(t) * Math.sin(t);
    pts.push(new THREE.Vector3(14 * Math.cos(t) / s, 8.4 * Math.sin(t) * Math.cos(t) / s, 0));
  }
  const curve = new THREE.CatmullRomCurve3(pts, true);
  const portal = new THREE.Mesh(new THREE.TubeGeometry(curve, 190, 0.95, 10, true), irAddMat(IR_CINE.blue, 0.9));
  portal.position.set(cx, cy, cz);
  g.add(portal);
  parts.portal = portal;
  const inner = new THREE.Mesh(new THREE.TubeGeometry(curve, 190, 0.34, 8, true), irAddMat(IR_CINE.white, 0.85));
  inner.position.copy(portal.position);
  g.add(inner);
  parts.inner = inner;
  const halo = new THREE.Sprite(irGlowMat(IR_CINE.magenta, 0.6));
  halo.scale.setScalar(44);
  halo.position.copy(portal.position);
  g.add(halo);

  // the drive: a streak thrown at the portal's middle
  const drive = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1.5, 26, 10, 1, true), irAddMat(IR_CINE.cyan, 0.85));
  drive.rotation.x = Math.PI / 2;
  drive.position.set(cx, cy, cz + 30);
  g.add(drive);
  parts.drive = drive;

  // the whiteout: a plane that fills the lens when the comet goes in
  const white = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false })
  );
  white.renderOrder = 999;
  white.userData.screen = true;
  g.add(white);
  irWorld.whiteout = white;

  irShowRig(false);
  irCine.lift = 0;
  irCine.parts = parts;
  irWorld.fov = 74;
  // the portal is its own shot: the lens stands off the body's own height
  irWorld.camPos.set(p.x, p.y + IR_CINE.camPortal.up, p.z + 12);
  irWorld.camLook.set(cx, cy, cz);
}

/* 6 · DIVE -------------------------------------------------------------- */
function irBuildDive(g) {
  const p = player.pos;
  const baseY = Math.max(terrainHeight(p.x, p.z), TERRAIN_FLOOR);
  const parts = { rings: [] };
  irShowRig(false);

  // rings rushing up past the lens: the plunge has motion in the world
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(new THREE.TorusGeometry(9 + i * 2.4, 0.09, 6, 40), irAddMat(i % 2 ? IR_CINE.violet : IR_CINE.blue, 0.5));
    m.rotation.x = Math.PI / 2;
    m.position.set(p.x, baseY + 4 + i * 7, p.z);
    m.userData.y0 = m.position.y;
    m.userData.speed = 16 + i * 1.6;
    g.add(m);
    parts.rings.push(m);
  }

  // the comet trail climbing out of the bottom of the frame
  const trail = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 5.5, 90, 16, 1, true), irAddMat(IR_CINE.violet, 0.4));
  trail.position.set(p.x, baseY - 26, p.z);
  g.add(trail);
  parts.trail = trail;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 1.4, 90, 12, 1, true), irAddMat(0x7b8cff, 0.75));
  core.position.set(p.x, baseY - 26, p.z);
  g.add(core);

  // the mode's infinity badge, hung in the shot
  const inf = irBillboard(irLineTex('irinf', IR_CINE.popMark, '#8fe0ff', 190), 2.6, 0.9, 9.0, 0, 3.1);
  g.add(inf);
  const cap = irBillboard(irLineTex('irmode', IR_CINE.modeTitle, '#c9b6ff', 46), 5.2, 0.62, 9.0, 0, 2.5);
  g.add(cap);

  irCine.parts = parts;
  irCine.lift = 0;
  irWorld.fov = 82;
  // the dive looks straight down at the island from 44 m up
  irWorld.camPos.set(p.x, baseY + 44, p.z + 2);
  irWorld.camLook.set(p.x, baseY, p.z);
}

/* 7 · IMPACT ------------------------------------------------------------ */
function irBuildImpact(g) {
  const p = player.pos;
  const baseY = Math.max(terrainHeight(p.x, p.z), TERRAIN_FLOOR);
  const parts = { shards: [], smoke: [] };
  irShowRig(true);
  irPoseRig('float', 0);

  // the flash of the landing
  const flash = new THREE.Sprite(irGlowMat(IR_CINE.magenta, 0.95));
  flash.scale.setScalar(34);
  flash.position.set(p.x, baseY + 1.2, p.z);
  g.add(flash);
  parts.flash = flash;

  // the shards thrown out of the ground
  for (let i = 0; i < IR_CINE.shards; i++) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.12), irAddMat(IR_CINE.magenta, 0.95));
    const a = (i / IR_CINE.shards) * TAU + Math.random() * 0.4;
    m.position.set(p.x, baseY + 0.6, p.z);
    m.userData.v = new THREE.Vector3(Math.cos(a) * (7 + Math.random() * 11), 8 + Math.random() * 12, Math.sin(a) * (7 + Math.random() * 11));
    m.userData.spin = new THREE.Vector3(Math.random() * 8, Math.random() * 8, Math.random() * 8);
    g.add(m);
    parts.shards.push(m);
  }

  // the shockwave ring and the smoke
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 2.4, 64), irAddMat(IR_CINE.magenta, 0.85));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(p.x, baseY + 0.1, p.z);
  g.add(ring);
  parts.ring = ring;
  for (let i = 0; i < 5; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1.6 + i * 0.7, 10, 8), new THREE.MeshBasicMaterial({
      color: i % 2 ? IR_CINE.violet : 0xffffff, transparent: true, opacity: 0.34, depthWrite: false, fog: false,
    }));
    m.position.set(p.x + (Math.random() - 0.5) * 5, baseY + 0.7 + i * 0.3, p.z + (Math.random() - 0.5) * 5);
    m.scale.y = 0.5;
    g.add(m);
    parts.smoke.push(m);
  }

  irCine.parts = parts;
  irCine.lift = 0;
  irWorld.fov = IR_CINE.fov;
  // the landing is a hard cut to the third-person shot behind the body
  irCamTo(IR_CINE.camResults.back, IR_CINE.camResults.up, IR_CINE.camResults.look, IR_CINE.fov, true);
}

/* ---------------- the run of the beats ---------------- */
let irFrameDt = 0.016;

function irSetStage(stage) {
  irBeginStage(stage);
  // the buttons only belong to the results
  const box = document.querySelector('#irCine .irButtons');
  if (box) box.classList.toggle('hide', stage !== 'results');
  if (stage === 'results') irRefreshResults();
}

function irStart(opts) {
  const el = irEl('irCine');
  if (!el) return false;
  const o = opts || {};
  irCleanup();
  irCine.active = true;
  irCine.from = Math.max(0, Math.floor(o.from || 0));
  irCine.to = Math.max(0, Math.floor(o.to === undefined ? profile.infiniteLevel : o.to));
  irCine.best = !!o.best;
  irCine.level = irCine.to;
  irCine.still = !(typeof UX_MOTION === 'function' && UX_MOTION());
  irCine.t = 0;
  // every sequence starts from the ground: the climb is built beat by beat
  irCine.lift = 0;
  irCine.liftFrom = 0;
  irCine.liftTo = 0;
  irCine.airFrom = null;

  el.classList.remove('hide', 'clear');
  document.body.classList.add('ir-cine');

  // the beats play in their own air: a short fog, so the island behind the
  // banner reads as a place and the warp reads as depth. irCleanup puts the
  // match's own numbers back.
  scene.fog.near = 120;
  scene.fog.far = 900;
  irSetStage('banner');
  sfx('infarrive');
  if (typeof UX_MOTION === 'function' && UX_MOTION()) shake(0.5);

  const b = IR_CINE.banner * 1000;
  const be = IR_CINE.beam * 1000;
  const la = IR_CINE.launch * 1000;
  irCine.timers.push(setTimeout(() => { if (irCine.active) { irSetStage('beam'); sfx('unlock'); } }, b));
  irCine.timers.push(setTimeout(() => { if (irCine.active) { irSetStage('launch'); sfx('dash'); } }, b + be));
  irCine.timers.push(setTimeout(irShowResults, b + be + la));
  return true;
}

function irShowResults() {
  if (!irCine.active) return;
  // the daylight the banner brought is not the warp's: put the storm's own back
  irRestoreLight();
  irSetStage('results');
  sfx('inflevel');
}

function irOnResults() { return irCine.active && irCine.stage === 'results'; }

/* ---------------- the results' own lines and buttons ---------------- */
function irRefreshResults() {
  if (!irEl('irCine')) return;
  const note = irEl('irNote');
  const inParty = typeof partyInParty === 'function' && partyInParty();
  const iAmHost = typeof net !== 'undefined' && net && net.isHost;
  const mine = inParty ? (iAmHost ? runReady.host : runReady.guest) : false;
  const theirs = inParty ? (iAmHost ? runReady.guest : runReady.host) : false;
  if (note) {
    let line = 'INFINITE LEVEL ' + irCine.level + ' · BEST ' + infiniteBest();
    if (irCine.best) line += ' · NEW PERSONAL BEST';
    if (inParty) line += ' · ' + (mine ? 'YOU READY' : 'YOU NOT READY') + ' · ' + (theirs ? 'FRIEND READY' : 'FRIEND NOT READY');
    note.textContent = line;
  }
  const cont = irEl('irContinue');
  if (cont) {
    cont.disabled = !(typeof canContinueRun === 'function' && canContinueRun());
    cont.textContent = inParty && mine ? 'READY · WAIT' : IR_CINE.continueLabel;
  }
  irPaintDom();
}

function irPaintDom() {
  const box = document.querySelector('#irCine .irButtons');
  if (box) box.classList.toggle('hide', irCine.stage !== 'results');
}

/* ---------------- 5 → 7: the way back down ---------------- */
function irContinue(landX, landZ) {
  if (!irCine.active) return false;
  if (irCine.stage === 'portal' || irCine.stage === 'dive' || irCine.stage === 'impact') return true;
  irTimersClear();
  if (typeof landX === 'number' && typeof landZ === 'number') {
    irCine.landX = landX;
    irCine.landZ = landZ;
  } else {
    const a = Math.random() * TAU;
    irCine.landX = Math.cos(a) * 52;
    irCine.landZ = Math.sin(a) * 52;
  }
  irSetStage('portal');
  sfx('shock');
  irCine.timers.push(setTimeout(() => { if (irCine.active) { irSetStage('dive'); sfx('dash'); } }, IR_CINE.portal * 1000));
  irCine.timers.push(setTimeout(irImpact, (IR_CINE.portal + IR_CINE.dive) * 1000));
  return true;
}

function irImpact() {
  if (!irCine.active) return;
  irImpactVisual();
  // the world changes under the burst: the island, its camera, the invasion
  // and the body are all replaced here
  startInfiniteRunMatch(irCine.landX, irCine.landZ);
}

/* The landing's own show, without starting a match: the friend's screen has
   already been started by the host's message, so it only needs the picture. */
function irImpactVisual() {
  if (!irCine.active) return false;
  irSetStage('impact');
  document.body.classList.remove('ir-cine');
  sfx('land');
  if (typeof UX_MOTION === 'function' && UX_MOTION()) shake(0.7);
  // the aurora waits a beat: the next match is built in the same breath as this
  // call, and clearWorld() empties the effects group
  irCine.timers.push(setTimeout(() => { if (irCine.active) irAuroraStart(); }, 220));
  irCine.timers.push(setTimeout(() => {
    const el = irEl('irCine');
    if (el) el.classList.add('clear');
  }, 140));
  irCine.timers.push(setTimeout(irPops, IR_CINE.popStart));
  irCine.timers.push(setTimeout(irCleanup, IR_CINE.impact * 1000 + IR_CINE.dissolve));
  return true;
}

function irLandNow(x, z) {
  if (!irCine.active) return false;
  if (typeof x === 'number' && typeof z === 'number') { irCine.landX = x; irCine.landZ = z; }
  if (irCine.stage !== 'results') return false;
  irTimersClear();
  irSetStage('portal');
  sfx('shock');
  irCine.timers.push(setTimeout(() => { if (irCine.active) { irSetStage('dive'); sfx('dash'); } }, IR_CINE.portal * 1000));
  irCine.timers.push(setTimeout(irImpactVisual, (IR_CINE.portal + IR_CINE.dive) * 1000));
  return true;
}

/* ---------------- the three pops over the live match ---------------- */
function irPops() {
  if (!irCine.active) return;
  irPopTimersClear();
  const host = irEl('irPops');
  if (!host) return;
  host.innerHTML = '';
  const lines = [
    { text: IR_CINE.popLevel + ' ' + irCine.level, cls: '' },
    { text: IR_CINE.popLoot, cls: 'loot' },
    { text: IR_CINE.popMark, cls: 'mark', sub: IR_CINE.modeTitle },
  ];
  const every = IR_CINE.popIn + IR_CINE.popHold;
  for (let i = 0; i < lines.length; i++) {
    irCine.popTimers.push(setTimeout(() => {
      if (!irCine.active) return;
      host.innerHTML = '';
      const d = document.createElement('div');
      d.className = 'irPop' + (lines[i].cls ? ' ' + lines[i].cls : '');
      d.textContent = lines[i].text;
      if (lines[i].sub) {
        const b = document.createElement('b');
        b.textContent = lines[i].sub;
        d.appendChild(b);
      }
      host.appendChild(d);
      sfx(i === 2 ? 'unlock' : 'pickup');
    }, i * every));
  }
}

function irPause() {
  irCleanup();
  endInfiniteRun();
}

/* ---------------- the light the banner borrows ---------------- */
function irRestoreLight() {
  if (irWorld.light) {
    if (irWorld.light.parent) irWorld.light.parent.remove(irWorld.light);
    if (irWorld.light.dispose) irWorld.light.dispose();
    irWorld.light = null;
  }
  if (!irWorld.saved) return;
  sun.intensity = irWorld.saved.sun;
  hemi.intensity = irWorld.saved.hemi;
  const s = irWorld.saved.sky;
  if (s && skyMat) {
    skyMat.uniforms.uTop.value.setHex(s[0]);
    skyMat.uniforms.uHor.value.setHex(s[1]);
    skyMat.uniforms.uLow.value.setHex(s[2]);
  }
  irWorld.saved = null;
  irWorld.target = null;
}

/* ---------------- everything down ---------------- */
function irCleanup() {
  irTimersClear();
  irPopTimersClear();
  cancelAnimationFrame(irCine.roll);
  irCine.roll = 0;
  irRestoreLight();
  irClearGroup();
  // the body goes back to the match's own hands, on the ground it won on
  irCine.lift = 0;
  if (player.rig) {
    player.rig.group.rotation.set(0, player.yaw, 0);
    player.rig.group.position.copy(player.pos);
  }
  scene.fog.near = 260;
  scene.fog.far = 800;
  const el = irEl('irCine');
  if (el) {
    el.classList.add('hide');
    el.classList.remove('clear');
  }
  const pops = irEl('irPops');
  if (pops) pops.innerHTML = '';
  document.body.classList.remove('ir-cine');
  irCine.active = false;
  irCine.stage = 'idle';
}

function irCineClear() {
  if (!irCine.active) return;
  if (irCine.stage === 'portal' || irCine.stage === 'dive' || irCine.stage === 'impact') return;
  irCleanup();
}

function irHoldsBody() {
  return irCine.active && irCine.stage !== 'impact';
}

/* ---------------- the frame ---------------- */
/* Every frame the sequence has the screen: the beat's own animation, then the
   lens, then the billboards hung off it. */
function updateIRCine(dt) {
  irFrameDt = dt;
  if (!irCine.active) return;
  irCine.t += dt;
  irCine.stageT += dt;
  const t = irCine.stageT;
  const P = irCine.parts || {};
  const p = player.pos;

  if (irCine.stage === 'banner') {
    // the wave rolls out and fades
    const k = clamp(t / IR_CINE.shockLife, 0, 1);
    for (let i = 0; i < P.waves.length; i++) {
      const s = 1 + k * IR_CINE.shockScale * (1 + i * 0.4);
      P.waves[i].scale.setScalar(s);
      P.waves[i].material.opacity = (0.85 - i * 0.3) * (1 - k);
    }
    // the #1 slams in from above the frame
    const s = clamp(t / 0.62, 0, 1);
    const e = irCine.still ? 1 : 1 - Math.pow(1 - s, 3);
    P.num.userData.slide = (1 - e) * 7;
    P.plate.userData.slide = (1 - e) * -9;
    P.badge.userData.scale = irCine.still ? 1 : Math.min(1, s * 1.6);
    // the badge counts up
    const from = irCine.from, to = irCine.to;
    if (to > from) {
      const kk = irCine.still ? 1 : clamp(t / IR_CINE.badgeRoll, 0, 1);
      const v = Math.round(from + (to - from) * (1 - Math.pow(1 - kk, 3)));
      if (P.badge.userData.shown !== v) {
        P.badge.userData.shown = v;
        P.badge.material.map = irRingTex('irbadge' + v, String(v), '#37f6ff', null);
        P.badge.material.needsUpdate = true;
      }
    }
    // the rim light swells and dies, and the storm opens up to daylight
    if (irWorld.light) {
      const up = IR_CINE.tintTime * 0.35;
      const a = irCine.still ? 0 : clamp(t / up, 0, 1);
      const fall = clamp(1 - (t - up) / (IR_CINE.tintTime * 0.9), 0, 1);
      irWorld.light.intensity = IR_CINE.rimPower * a * fall;
    }
    if (irWorld.target) {
      const kk = clamp(t / 1.1, 0, 1);
      const ee = kk * kk * (3 - 2 * kk);
      sun.intensity = lerp(irWorld.saved.sun, irWorld.target.sun, ee);
      hemi.intensity = lerp(irWorld.saved.hemi, irWorld.target.hemi, ee);
      if (skyMat) {
        const step = Math.min(0.1, dt * 3 * ee);
        skyMat.uniforms.uTop.value.lerp(new THREE.Color(IR_CINE.daySky[0]), step);
        skyMat.uniforms.uHor.value.lerp(new THREE.Color(IR_CINE.daySky[1]), step);
        skyMat.uniforms.uLow.value.lerp(new THREE.Color(IR_CINE.daySky[2]), step);
      }
    }
    irPoseRig('float', t);
    irCamTo(IR_CINE.camBanner.back, IR_CINE.camBanner.up, IR_CINE.camBanner.look, IR_CINE.fov, false);
  } else if (irCine.stage === 'beam') {
    /* THE CLIMB. The body leaves the island here: it rises on a smoothstep, so
       it lifts off at a standstill rather than snapping upward, and it is still
       moving as the beat ends — the launch takes the same climb on into space.
       The streak field rises with it, so the slips past the lens read as speed
       rather than as decoration drifting past a stationary body. */
    const k = clamp(t / (IR_CINE.beam * 0.92), 0, 1);
    const rise = irCine.still ? 1 : k * k * (3 - 2 * k);
    const y = irCine.liftFrom + (irCine.liftTo - irCine.liftFrom) * rise;
    irLiftRig(y);
    irPoseRig('float', t);
    irClimbAir(rise);

    // the streaks keep climbing past the body wherever it is
    for (let i = 0; i < P.streaks.length; i++) {
      const m = P.streaks[i];
      m.position.y += m.userData.speed * dt;
      if (m.position.y > p.y + y + 24) m.position.y = p.y + y - 4;
    }
    for (let i = 0; i < P.ribbons.length; i++) P.ribbons[i].rotation.y += P.ribbons[i].userData.spin * dt;
    // the rings climb with the body too, closing past it as it rises
    for (let i = 0; i < P.rings.length; i++) {
      const m = P.rings[i];
      m.position.y += dt * 9;
      if (m.position.y > p.y + y + 40) m.position.y = p.y + Math.max(0, y - 30);
      m.material.opacity = 0.55 * clamp(1 - Math.abs(m.position.y - (p.y + y)) / 40, 0, 1);
    }
    // the lens goes up after the body: closer to it than the banner's shot, so
    // the climb is felt rather than watched from a distance
    const c = IR_CINE.camBeam;
    irCamTo(c.back, c.up, c.look, 58, t < 0.08);
  } else if (irCine.stage === 'launch') {
    /* The climb goes on: the body keeps rising out of the beam and on into the
       sky, so there is no cut back to the ground between the beats — the same
       lift carries through, and the pillar is built from where it started.
       The lens tips over to watch the comet as the body clears the clouds. */
    const k = clamp(t / (IR_CINE.launch * 0.92), 0, 1);
    const rise = irCine.still ? 1 : k * k * (3 - 2 * k);
    const y = irCine.liftFrom + (irCine.liftTo - irCine.liftFrom) * rise;
    irLiftRig(y);
    irPoseRig('float', t);
    irClimbAir(0.55 + rise * 0.45);

    // the comet runs across the sky and the lens tips over to follow it
    if (P.comet) {
      const kc = clamp(t / (IR_CINE.launch * 0.9), 0, 1);
      P.comet.position.x = p.x - 30 + kc * 78;
      P.comet.position.y = p.y + y + 30 + kc * 26;
      P.comet.position.z = p.z - 26 - kc * 34;
      P.comet.rotation.y = -0.5;
    }
    for (let i = 0; i < P.speed.length; i++) {
      const m = P.speed[i];
      m.position.y += 26 * dt;
      if (m.position.y > p.y + 90) m.position.y = p.y + 8;
    }
    for (let i = 0; i < P.clouds.length; i++) {
      P.clouds[i].rotation.y += dt * 0.1;
      P.clouds[i].material.opacity = 0.16 + Math.sin(t * 1.4 + i) * 0.05;
    }
    // the shot starts low under the pillar and tips up after the body as it
    // climbs — the low-angle sky shot, with the lens rising with the player
    const c = IR_CINE.camLaunch;
    irCamTo(c.back * (1 - rise * 0.35), c.up + rise * 26, c.look + rise * 30, 78, t < 0.06);
  } else if (irCine.stage === 'results') {
    // the warp stream dives past the lens, and the body floats in it
    for (let i = 0; i < P.warp.length; i++) {
      const m = P.warp[i];
      m.position.z += m.userData.v * dt;
      if (m.position.z > p.z + 8) {
        m.position.z = p.z - 80;
        m.position.x = p.x + (Math.random() - 0.5) * 70;
        m.position.y = p.y + (Math.random() - 0.5) * 46;
      }
    }
    if (player.rig) {
      player.rig.group.position.set(p.x, p.y + 1.4 + Math.sin(t * 1.1) * 0.09, p.z);
      player.rig.group.rotation.z = 0.06 + Math.sin(t * 0.9) * 0.03;
    }
    irPoseRig('float', t);
    irCamTo(IR_CINE.camResults.back, IR_CINE.camResults.up, IR_CINE.camResults.look, IR_CINE.fov, t > 0.3);
  } else if (irCine.stage === 'portal') {
    // the portal unfolds, the comet drives in, and the lens whites out
    const k = clamp(t / 1.1, 0, 1);
    const e = 1 - Math.pow(1 - k, 3);
    if (P.portal) {
      P.portal.scale.setScalar(irCine.still ? 1 : 0.05 + e * 0.95);
      P.portal.rotation.z = (1 - e) * 1.2 + Math.sin(t * 0.8) * 0.05;
      P.inner.scale.copy(P.portal.scale);
      P.inner.rotation.copy(P.portal.rotation);
    }
    if (P.star) {
      P.star.scale.setScalar(2.2 + e * 16);
      P.star.material.opacity = 0.9 * (1 - e * 0.6);
    }
    if (P.drive) {
      const d = clamp((t - 0.2) / 1.5, 0, 1);
      P.drive.position.z -= d * 34 * dt * 3;
      P.drive.material.opacity = 0.85;
    }
    if (irWorld.whiteout) {
      const w = clamp((t - 1.9) / 0.8, 0, 1);
      irWorld.whiteout.material.opacity = irCine.still ? 1 : w;
      // the flash is a plane pinned to the lens
      irWorld.whiteout.position.copy(camera.position);
      irWorld.whiteout.quaternion.copy(camera.quaternion);
      irWorld.whiteout.translateZ(-0.3);
      irWorld.whiteout.scale.set(camera.aspect * 2, 2, 1);
    }
    irCamTo(IR_CINE.camPortal.back, IR_CINE.camPortal.up, IR_CINE.camPortal.up, 74, t > 0.2);
  } else if (irCine.stage === 'dive') {
    // the plunge: rings rush up past the lens
    const baseY = P.rings.length ? P.rings[0].userData.y0 : p.y;
    for (let i = 0; i < P.rings.length; i++) {
      const m = P.rings[i];
      m.position.y += m.userData.speed * dt;
      if (m.position.y > baseY + 96) m.position.y = baseY + 2;
      m.material.opacity = 0.5 * clamp(1 - (m.position.y - baseY) / 100, 0, 1);
    }
    if (P.trail) P.trail.rotation.y += dt * 0.6;
    irCamTo(0.01, 44 - clamp(t / 4, 0, 1) * 30, 0, 82, t > 0.2);
  } else if (irCine.stage === 'impact') {
    // the shards fly, the smoke lifts, the ring rolls out, the flash burns off
    const k = clamp(t / 0.95, 0, 1);
    for (let i = 0; i < P.shards.length; i++) {
      const m = P.shards[i];
      m.userData.v.y -= 26 * dt;
      m.position.addScaledVector(m.userData.v, dt);
      m.rotation.x += m.userData.spin.x * dt;
      m.rotation.y += m.userData.spin.y * dt;
      m.material.opacity = 1 - k;
    }
    if (P.ring) {
      P.ring.scale.setScalar(1 + k * 22);
      P.ring.material.opacity = 0.85 * (1 - k);
    }
    for (let i = 0; i < P.smoke.length; i++) {
      const m = P.smoke[i];
      m.scale.setScalar(1 + k * 1.6);
      m.material.opacity = 0.34 * (1 - k);
    }
    if (P.flash) P.flash.material.opacity = 0.95 * (1 - k);
    // the landing: the body is on the ground, and the lens takes it from behind
    irCine.lift = 0;
    irPoseRig('dive', t);
    irCamTo(IR_CINE.camResults.back, IR_CINE.camResults.up, IR_CINE.camResults.look, IR_CINE.fov, false);
  }

  irApplyCamera();
  irSlideBillboards();
  irPlaceBillboards();
  if (irWorld.whiteout) {
    irWorld.whiteout.position.copy(camera.position);
    irWorld.whiteout.quaternion.copy(camera.quaternion);
    irWorld.whiteout.translateZ(-0.4);
    irWorld.whiteout.scale.set((camera.aspect || 1.7) * 2.2, 2.2, 1);
  }
}

/* A billboard's entrance: the beat sets `userData.slide` (how far it is still
   from its place, in screen units) and `userData.scale`, and this applies both
   on top of the place the billboard holds in the shot. Zero is settled. */
function irSlideBillboards() {
  if (!irWorld.group) return;
  irWorld.group.children.forEach((o) => {
    const b = o.userData && o.userData.billboard;
    if (!b) return;
    if (o.userData.baseX === undefined) {
      o.userData.baseX = b.offX;
      o.userData.baseY = b.offY;
    }
    const slide = o.userData.slide || 0;
    b.offX = o.userData.baseX + slide * 0.9;
    b.offY = o.userData.baseY + Math.abs(slide) * 0.55;
    const sc = o.userData.scale === undefined ? 1 : o.userData.scale;
    o.scale.setScalar(sc);
  });
}

/* ---------------- the rift aurora the landing leaves ----------------
   Three long, low arcs of pink and cyan light over the horizon behind the
   player, glowing up as the burst clears and settling away on their own
   clock — after the overlay is gone and the match is live. */
const irAurora = { list: [], meshes: null };

function irAuroraStart() {
  irAuroraClear();
  if (!fxGroup || !player || !player.pos) return;
  const p = player.pos;
  const g = new THREE.Group();
  const cols = [IR_CINE.magenta, IR_CINE.cyan, IR_CINE.violet];
  for (let i = 0; i < 3; i++) {
    const r = 300 + i * 46;
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(r, 5.5 + i * 2.4, 6, 40, Math.PI * 0.72),
      new THREE.MeshBasicMaterial({ color: cols[i], transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
    );
    arc.rotation.z = Math.PI * 0.14;
    arc.rotation.y = -0.5 + i * 0.3;
    arc.position.set(p.x, Math.max(terrainHeight(p.x, p.z), TERRAIN_FLOOR) + 40 + i * 16, p.z);
    g.add(arc);
    irAurora.list.push({ mesh: arc, t: 0, up: 1.1 + i * 0.22, hold: 2.2, down: 3.4, peak: 0.5 - i * 0.06 });
  }
  fxGroup.add(g);
  irAurora.meshes = g;
}

function irAuroraClear() {
  irAurora.list = [];
  if (irAurora.meshes) {
    if (irAurora.meshes.parent) irAurora.meshes.parent.remove(irAurora.meshes);
    irAurora.meshes.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    irAurora.meshes = null;
  }
}

function updateIRAurora(dt) {
  if (!irAurora.list.length) return;
  for (let i = 0; i < irAurora.list.length; i++) {
    const a = irAurora.list[i];
    a.t += dt;
    let k;
    if (a.t < a.up) k = a.t / a.up;
    else if (a.t < a.up + a.hold) k = 1;
    else k = Math.max(0, 1 - (a.t - a.up - a.hold) / a.down);
    const e = k * k * (3 - 2 * k);
    a.mesh.material.opacity = a.peak * e;
    a.mesh.rotation.y += dt * 0.04;
  }
  if (irAurora.list.length && irAurora.list[0].t > irAurora.list[0].up + irAurora.list[0].hold + irAurora.list[0].down + 0.2) {
    irAuroraClear();
  }
}

/* ---------------- the wires ---------------- */
const irContinueBtn = irEl('irContinue');
if (irContinueBtn) irContinueBtn.addEventListener('click', () => { audioInit(); continueInfiniteRun(); });
const irPauseBtn = irEl('irPause');
if (irPauseBtn) irPauseBtn.addEventListener('click', () => { audioInit(); irPause(); });
