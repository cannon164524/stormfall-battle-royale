/* =========================================================================
   WORLD PROPS
   ========================================================================= */
/* ---- Season 6 palette -------------------------------------------------
   The island was resurfaced over the off-season: brushed alloy instead of
   timber and plaster, and a standing charge in everything that used to be
   painted. These are the only three lights on the map besides the sun. */
const HOUSE_COLORS = [
  { wall: 0x22303a, roof: 0x2f4750 },
  { wall: 0x2b303c, roof: 0x3a4a5e },
  { wall: 0x1f3a3c, roof: 0x2c5450 },
  { wall: 0x33303e, roof: 0x4a3f5e },
  { wall: 0x2a3a44, roof: 0x354f5c },
];
const CONTAINER_COLORS = [0x2a6f7a, 0x3a5a8e, 0x2f7a5e, 0x7a5f2f, 0x5e4a8e];
const GLOW = {
  teal: new THREE.MeshBasicMaterial({ color: 0x4ff0d0 }),
  lime: new THREE.MeshBasicMaterial({ color: 0xc6ff4a }),
  pink: new THREE.MeshBasicMaterial({ color: 0xff5ea8 }),
  amber: new THREE.MeshBasicMaterial({ color: 0xffb04a }),
  ice: new THREE.MeshBasicMaterial({ color: 0x9fe8ff }),
};
const GLOW_LIST = [GLOW.teal, GLOW.ice, GLOW.pink, GLOW.lime];

/* A visual-only block hung off a building, rotated into its local frame.
   localBox also registers a collider; trim, seams and signage never need one. */
function localDeco(g, x, z, rot, lx, ly, lz, geo, material) {
  // The page build leaves decoration out. Trims, seams, neon strips and signage
  // are the most numerous meshes a town has — more than its walls — and not one
  // of them is something the game reads or a player aims at.
  if (PAGE_BUILD) return null;
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const wx = x + lx * cs + lz * sn;
  const wz = z - lx * sn + lz * cs;
  const m = new THREE.Mesh(geo, material);
  m.position.set(wx - x, ly, wz - z);
  m.rotation.y = rot;
  g.add(m);
  return m;
}

/* Rift spire: what replaced the pines. A dark crystal column with a charged
   core and shards floating around it, so the skyline glows at night. */
function makeTree(x, z, rng) {
  const y = terrainHeight(x, z);
  const s = 0.85 + rng() * 0.5;
  const g = new THREE.Group();
  const th = 5.4 * s;

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3 * s, 0.62 * s, th, 6), mat(0x1d2b34, true));
  trunk.position.y = th / 2;
  trunk.castShadow = true;
  g.add(trunk);

  const coreMat = rng() < 0.22 ? GLOW.pink : GLOW.teal;
  const shardMat = mat(rng() < 0.5 ? 0x24444c : 0x2b3a4c, true);
  const crownMat = rng() < 0.3 ? GLOW.lime : GLOW.ice;
  /* The rng runs to the end whichever build this is: the exe and the page must
     draw the same numbers or a mixed party would build two islands. The page
     build grows a bare spire — the trunk, one shard and the crown — where the
     exe grows the core and all three shards. */
  if (PAGE_BUILD) {
    const shard = new THREE.Mesh(new THREE.ConeGeometry((1.45 * s) * 0.5, 1.7 * s, 4), shardMat);
    shard.position.set(0.45 * s, th * 0.62, 0);
    shard.rotation.y = 0.7;
    g.add(shard);
  } else {
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.075 * s, 0.11 * s, th * 0.86, 5), coreMat);
    core.position.y = th * 0.56;
    g.add(core);

    for (let i = 0; i < 3; i++) {
      const rr = (1.45 - i * 0.32) * s;
      const shard = new THREE.Mesh(new THREE.ConeGeometry(rr * 0.5, 1.7 * s, 4), shardMat);
      shard.position.set(Math.cos(i * 2.3) * 0.45 * s, th * 0.62 + i * 1.3 * s, Math.sin(i * 2.3) * 0.45 * s);
      shard.rotation.y = i * 0.7;
      shard.rotation.z = 0.08 * (i - 1);
      shard.castShadow = true;
      g.add(shard);
    }
  }

  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.3 * s, 0), crownMat);
  crown.position.y = th + 1.2 * s;
  g.add(crown);

  g.position.set(x, y, z);
  g.rotation.y = rng() * TAU;
  g.userData.wa = 'tree';
  propsGroup.add(g);
  addBox(x, y + th * 0.5, z, 0.38 * s, th * 0.5, 0.38 * s, g, { hp: 130, kind: 'tree' });
}

/* Shard outcrop: the old boulders, grown through with the same charge. */
function makeRock(x, z, rng) {
  const y = terrainHeight(x, z);
  const s = 0.9 + rng() * 1.6;
  const geo = new THREE.IcosahedronGeometry(s, 0);
  const m = new THREE.Mesh(geo, mat(pick([0x2c3a44, 0x33424e, 0x24303a]), true));
  m.userData.wa = 'rock';
  m.position.set(x, y + s * 0.45, z);
  m.rotation.set(rng() * 3, rng() * 3, rng() * 3);
  m.scale.set(1, 0.75 + rng() * 0.3, 1);
  m.castShadow = true;
  m.receiveShadow = true;
  propsGroup.add(m);

  const veinCount = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < veinCount; i++) {
    const a = rng() * TAU;
    const vRad = 0.12 + rng() * 0.14;
    const vLen = s * (0.7 + rng() * 0.7);
    const vGlow = rng() < 0.3 ? GLOW.lime : GLOW.teal;
    const vY = s * (0.55 + rng() * 0.4);
    const vTilt = (rng() - 0.5) * 0.5;
    // the rng runs first either way so the page and the exe build the same
    // island; the page build just leaves the rock as its one mesh
    if (PAGE_BUILD) continue;
    const shard = new THREE.Mesh(new THREE.ConeGeometry(vRad, vLen, 4), vGlow);
    shard.position.set(
      x + Math.cos(a) * s * 0.45,
      y + vY,
      z + Math.sin(a) * s * 0.45
    );
    shard.rotation.z = vTilt;
    propsGroup.add(shard);
  }

  addBox(x, y + s * 0.4, z, s * 0.85, s * 0.4, s * 0.85, m, { hp: 220, kind: 'rock' });
}

function localBox(g, x, z, baseY, rot, lx, ly, lz, hx, hy, hz, material, opts) {
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const wx = x + lx * cs + lz * sn;
  const wz = z - lx * sn + lz * cs;
  const m = new THREE.Mesh(new THREE.BoxGeometry(hx * 2, hy * 2, hz * 2), material);
  // the group sits unrotated at (x, 0, z), so the offset has to be rotated here
  m.position.set(wx - x, ly, wz - z);
  m.rotation.y = rot;
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  const sw = Math.abs(sn) > 0.5;
  addBox(wx, baseY + ly, wz, sw ? hz : hx, hy, sw ? hx : hz, opts && opts.noMesh ? null : m, opts);
  return m;
}

function makeHouse(x, z, rot, rng, dims) {
  const w = (dims && dims.w) || (9 + Math.floor(rng() * 4) * 2);
  const d = (dims && dims.d) || (8 + Math.floor(rng() * 3) * 2);
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const hw = w / 2, hd = d / 2;

  // Sample the footprint so the building always sits in the ground.
  let lowY = Infinity, highY = -Infinity;
  const corners = [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0]];
  for (let i = 0; i < corners.length; i++) {
    const wx = x + corners[i][0] * cs + corners[i][1] * sn;
    const wz = z - corners[i][0] * sn + corners[i][1] * cs;
    const h = terrainHeight(wx, wz);
    if (h < lowY) lowY = h;
    if (h > highY) highY = h;
  }

  const wallH = 4.6;
  const bottom = lowY - 1.5;
  const top = highY + wallH;
  const hy = (top - bottom) / 2;
  const cy = (top + bottom) / 2;

  const pal = pick(HOUSE_COLORS);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.userData.wa = 'house';
  propsGroup.add(g);

  const wallMat = mat(pal.wall, true);
  const roofMat = mat(pal.roof, true);
  const t = 0.16;
  const opt = { hp: 340, kind: 'wall' };

  // walls (extend below ground so no gaps on slopes)
  localBox(g, x, z, 0, rot, -hw, cy, 0, t, hy, hd, wallMat, opt);
  localBox(g, x, z, 0, rot, hw, cy, 0, t, hy, hd, wallMat, opt);

  // front and back walls, each with a wide doorway so every house is enterable
  const segW = Math.max(0.8, (hw - 2.0) / 2);
  const segCx = 2.0 + segW;
  const doorTopY = highY + 3.0;
  const headerHy = Math.max(0, (top - doorTopY) / 2);
  const headerCy = (top + doorTopY) / 2;
  for (let s = 0; s < 2; s++) {
    const zz = s === 0 ? hd : -hd;
    localBox(g, x, z, 0, rot, -segCx, cy, zz, segW, hy, t, wallMat, opt);
    localBox(g, x, z, 0, rot, segCx, cy, zz, segW, hy, t, wallMat, opt);
    if (headerHy > 0.1) {
      localBox(g, x, z, 0, rot, 0, headerCy, zz, 2.0, headerHy, t, wallMat, opt);
    }
  }

  // roof slab (walkable)
  localBox(g, x, z, 0, rot, 0, top + 0.22, 0, hw + 0.4, 0.22, hd + 0.4, roofMat, { hp: 400, kind: 'wall' });

  // flat roof with a charged seam, a window band and a comms mast
  const trim = rng() < 0.35 ? GLOW.pink : GLOW.teal;
  localDeco(g, x, z, rot, 0, top + 0.5, hd + 0.06, new THREE.BoxGeometry(w + 0.2, 0.12, 0.07), trim);
  localDeco(g, x, z, rot, 0, top + 0.5, -hd - 0.06, new THREE.BoxGeometry(w + 0.2, 0.12, 0.07), trim);
  localDeco(g, x, z, rot, hw + 0.06, top + 0.5, 0, new THREE.BoxGeometry(0.07, 0.12, d + 0.2), trim);
  localDeco(g, x, z, rot, -hw - 0.06, top + 0.5, 0, new THREE.BoxGeometry(0.07, 0.12, d + 0.2), trim);

  for (let c = 0; c < 2; c++) {
    const cxs = c === 0 ? -hw : hw;
    localDeco(g, x, z, rot, cxs, highY + 1.7, hd + 0.09, new THREE.BoxGeometry(0.07, 2.8, 0.07), GLOW.ice);
    localDeco(g, x, z, rot, cxs, highY + 1.7, -hd - 0.09, new THREE.BoxGeometry(0.07, 2.8, 0.07), GLOW.ice);
  }
  for (let s2 = 0; s2 < 2; s2++) {
    const wxs = s2 === 0 ? -hw - 0.1 : hw + 0.1;
    localDeco(g, x, z, rot, wxs, highY + 2.2, 0, new THREE.BoxGeometry(0.06, 0.7, Math.max(2, d * 0.5)), GLOW.ice);
  }

  if (!PAGE_BUILD) {
    // the mast, beacon and ring are the last of a building's meshes, and the
    // page build does without them
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.12, 4.2, 6), mat(0x1a252c, true));
    mast.position.set(0, top + 0.44 + 2.1, 0);
    g.add(mast);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), GLOW.amber);
    beacon.position.set(0, top + 0.44 + 4.3, 0);
    g.add(beacon);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 6, 18), trim);
    ring.position.set(0, top + 0.44 + 3.4, 0);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }

  // interior loot
  for (let i = 0; i < (rng() < 0.55 ? 2 : 1); i++) {
    const lx = (rng() - 0.5) * (w - 5);
    const lz = (rng() - 0.5) * (d - 5);
    const wx = x + lx * cs + lz * sn;
    const wz = z - lx * sn + lz * cs;
    addChest(wx, wz, terrainHeight(wx, wz));
  }
}

/* ---- classic island props: pine, boulder, crate and timber house ---- */
function makeClassicTree(x, z, rng) {
  const y = terrainHeight(x, z);
  const s = 0.85 + rng() * 0.55;
  const th = 5.6 * s;
  const g = new THREE.Group();

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26 * s, 0.62 * s, th, 7), mat(0x6b4a2f, true));
  trunk.position.y = th / 2;
  trunk.castShadow = true;
  g.add(trunk);

  const leaf = mat(pick([0x2f633f, 0x3b7a4a, 0x2a5c38, 0x4a8a55]), true);
  for (let i = 0; i < 3; i++) {
    const r = (2.4 - i * 0.55) * s;
    const spin = rng() * TAU;
    if (PAGE_BUILD && i > 0) continue;    // one cone on the page build; rng still runs
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, 3.4 * s, 7), leaf);
    cone.position.y = th * (0.72 + i * 0.17);
    cone.rotation.y = spin;
    cone.castShadow = true;
    g.add(cone);
  }

  g.position.set(x, y, z);
  g.rotation.y = rng() * TAU;
  g.userData.wa = 'tree-classic';
  propsGroup.add(g);
  addBox(x, y + th * 0.5, z, 0.36 * s, th * 0.5, 0.36 * s, g, { hp: 140, kind: 'tree' });
}

function makeClassicRock(x, z, rng) {
  const y = terrainHeight(x, z);
  const s = 0.9 + rng() * 1.6;
  const stone = mat(pick([0x7a7a72, 0x6e6e66, 0x828278, 0x8d8b80]), true);
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), stone);
  m.userData.wa = 'rock';
  m.position.set(x, y + s * 0.45, z);
  m.rotation.set(rng() * 3, rng() * 3, rng() * 3);
  m.scale.set(1, 0.72 + rng() * 0.3, 1);
  m.castShadow = true;
  m.receiveShadow = true;
  propsGroup.add(m);
  addBox(x, y + s * 0.4, z, s * 0.85, s * 0.4, s * 0.85, m, { hp: 220, kind: 'rock' });

  for (let i = 0; i < 2; i++) {
    const r2 = s * (0.28 + rng() * 0.22);
    const a = rng() * TAU;
    const rx = rng() * 3, ry = rng() * 3, rz = rng() * 3;
    if (PAGE_BUILD) continue;             // the page build keeps the one boulder; rng still runs
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r2, 0), stone);
    b.position.set(x + Math.cos(a) * s * 0.9, y + r2 * 0.6, z + Math.sin(a) * s * 0.9);
    b.rotation.set(rx, ry, rz);
    b.castShadow = true;
    propsGroup.add(b);
  }
}

function makeClassicCrate(x, z, rng) {
  const y = terrainHeight(x, z);
  const w = 2.6, h = 2.2, d = 2.6;
  const rot = Math.floor(rng() * 4) * (Math.PI / 2);
  const sw = Math.abs(Math.sin(rot)) > 0.5;
  const g = new THREE.Group();
  const wood = mat(pick([0x8a613d, 0x976b45, 0x7b5636]), true);
  const dark = mat(0x5f4229, true);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  for (let i = 0; i < 3; i++) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.09, d + 0.04), dark);
    strip.position.y = h * (0.2 + i * 0.3);
    g.add(strip);
  }

  g.position.set(x, y, z);
  g.rotation.y = rot;
  propsGroup.add(g);
  addBox(x, y + h / 2, z, sw ? d / 2 : w / 2, h / 2, sw ? w / 2 : d / 2, body, { hp: 500, kind: 'wall' });

  if (rng() < 0.55) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood);
    c.position.y = h * 1.5 + 0.06;
    c.castShadow = true;
    g.add(c);
    addBox(x, y + h * 1.5, z, sw ? d / 2 : w / 2, h / 2, sw ? w / 2 : d / 2, c, { hp: 500, kind: 'wall' });
  }
}

function makeClassicHouse(x, z, rot, rng, dims) {
  const w = (dims && dims.w) || (9 + Math.floor(rng() * 4) * 2);
  const d = (dims && dims.d) || (8 + Math.floor(rng() * 3) * 2);
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const hw = w / 2, hd = d / 2;

  let lowY = Infinity, highY = -Infinity;
  const corners = [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0]];
  for (let i = 0; i < corners.length; i++) {
    const wx = x + corners[i][0] * cs + corners[i][1] * sn;
    const wz = z - corners[i][0] * sn + corners[i][1] * cs;
    const h = terrainHeight(wx, wz);
    if (h < lowY) lowY = h;
    if (h > highY) highY = h;
  }

  const wallH = 4.2;
  const bottom = lowY - 1.5;
  const top = highY + wallH;
  const hy = (top - bottom) / 2;
  const cy = (top + bottom) / 2;

  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.userData.wa = 'house';
  propsGroup.add(g);

  const wallMat = mat(pick([0x9c7b55, 0x8a6b4a, 0xa88760, 0x7d6042]), true);
  const roofMat = mat(pick([0x6b3f2a, 0x5a3a28, 0x7a4a30]), true);
  const beamMat = mat(0x4a3524, true);
  const t = 0.18;
  const opt = { hp: 320, kind: 'wall' };

  localBox(g, x, z, 0, rot, -hw, cy, 0, t, hy, hd, wallMat, opt);
  localBox(g, x, z, 0, rot, hw, cy, 0, t, hy, hd, wallMat, opt);

  const segW = Math.max(0.8, (hw - 2.0) / 2);
  const segCx = 2.0 + segW;
  const doorTopY = highY + 2.9;
  const headerHy = Math.max(0, (top - doorTopY) / 2);
  const headerCy = (top + doorTopY) / 2;
  for (let s = 0; s < 2; s++) {
    const zz = s === 0 ? hd : -hd;
    localBox(g, x, z, 0, rot, -segCx, cy, zz, segW, hy, t, wallMat, opt);
    localBox(g, x, z, 0, rot, segCx, cy, zz, segW, hy, t, wallMat, opt);
    if (headerHy > 0.1) localBox(g, x, z, 0, rot, 0, headerCy, zz, 2.0, headerHy, t, wallMat, opt);
  }

  // timber roof slab with a ridge beam and a chimney
  localBox(g, x, z, 0, rot, 0, top + 0.2, 0, hw + 0.5, 0.2, hd + 0.5, roofMat, { hp: 380, kind: 'wall' });
  localBox(g, x, z, 0, rot, 0, top + 0.62, 0, hw + 0.6, 0.16, 0.32, beamMat, {});
  localBox(g, x, z, 0, rot, hw - 0.9, top + 1.5, hd - 0.9, 0.32, 1.3, 0.32, mat(0x7a5a48, true), {});

  // window frames on the side walls
  for (let s2 = 0; s2 < 2; s2++) {
    const wxs = s2 === 0 ? -hw - 0.1 : hw + 0.1;
    localDeco(g, x, z, rot, wxs, highY + 1.9, 0, new THREE.BoxGeometry(0.08, 1.0, Math.max(1.8, d * 0.4)), mat(0x3d2e22, true));
  }

  for (let i = 0; i < (rng() < 0.55 ? 2 : 1); i++) {
    const lx = (rng() - 0.5) * (w - 5);
    const lz = (rng() - 0.5) * (d - 5);
    const wx = x + lx * cs + lz * sn;
    const wz = z - lx * sn + lz * cs;
    addChest(wx, wz, terrainHeight(wx, wz));
  }
}

/* -------------------------------------------------------------------------
   SEASON 7 — THE PIRATE COAST
   The basin gave way to salt water: palms, jungle stone, tarred timber and the
   hulls that put it there. Same primitives, warmer materials.
   ------------------------------------------------------------------------- */
/* A rotated, positioned child so local geometry (masts, yards, cannons) can be
   built in the building's own frame instead of world space. */
function localHolder(g, x, z, rot, lx, ly, lz) {
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const h = new THREE.Group();
  h.position.set(lx * cs + lz * sn, ly, -lx * sn + lz * cs);
  h.rotation.y = rot;
  g.add(h);
  return h;
}

function makePalm(x, z, rng) {
  const y = terrainHeight(x, z);
  const s = 0.85 + rng() * 0.55;
  const th = 7.4 * s;
  const lean = (rng() - 0.5) * 0.3;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rng() * TAU;

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.44 * s, th, 7), mat(pick([0x8a6b45, 0x9c7d55, 0x75583a]), true));
  trunk.position.y = th / 2;
  trunk.rotation.z = lean;
  trunk.castShadow = true;
  g.add(trunk);

  const cx = -Math.sin(lean) * th * 0.5;
  const cy = Math.cos(lean) * th;
  const frondMat = mat(pick([0x2f7a3a, 0x3c8f42, 0x276b34]), true);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + rng() * 0.34;
    const droop = 0.45 + rng() * 0.42;
    const holder = new THREE.Group();
    holder.position.set(cx, cy, 0);
    holder.rotation.y = Math.PI / 2 - a;
    const frond = new THREE.Mesh(new THREE.BoxGeometry(0.62 * s, 0.08, 3.1 * s), frondMat);
    frond.position.set(0, -Math.sin(droop) * 1.5 * s + 0.16, 1.5 * s * Math.cos(droop));
    frond.rotation.x = droop;
    frond.castShadow = true;
    holder.add(frond);
    g.add(holder);
  }
  for (let i = 0; i < 2; i++) {
    const nut = new THREE.Mesh(new THREE.SphereGeometry(0.22 * s, 6, 5), mat(0x5a4a2a, true));
    const a = rng() * TAU;
    nut.position.set(cx + Math.cos(a) * 0.42 * s, cy - 0.34 * s, Math.sin(a) * 0.42 * s);
    g.add(nut);
  }

  g.userData.wa = 'tree-palm';
  propsGroup.add(g);
  addBox(x, y + th * 0.5, z, 0.44 * s, th * 0.5, 0.44 * s, g, { hp: 130, kind: 'tree' });
}

function makeJungleRock(x, z, rng) {
  const y = terrainHeight(x, z);
  const s = 0.9 + rng() * 1.5;
  const stone = mat(pick([0x8d8a7c, 0x7d7a6c, 0x9a9788]), true);
  const moss = mat(pick([0x3f7a3a, 0x4b8a42]), true);
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(s, 0), stone);
  m.userData.wa = 'rock';
  m.position.set(x, y + s * 0.42, z);
  m.rotation.set(rng() * 3, rng() * 3, rng() * 3);
  m.scale.set(1, 0.68 + rng() * 0.3, 1);
  m.castShadow = true;
  m.receiveShadow = true;
  propsGroup.add(m);
  const cap = new THREE.Mesh(new THREE.IcosahedronGeometry(s * 0.72, 0), moss);
  cap.position.set(x, y + s * 0.74, z);
  cap.rotation.set(rng() * 3, rng() * 3, rng() * 3);
  cap.scale.set(1, 0.4, 1);
  propsGroup.add(cap);
  addBox(x, y + s * 0.4, z, s * 0.8, s * 0.4, s * 0.8, m, { hp: 220, kind: 'rock' });
}

function makePirateCrate(x, z, rng) {
  const y = terrainHeight(x, z);
  const w = 2.5, h = 2.1, d = 2.5;
  const rot = Math.floor(rng() * 4) * (Math.PI / 2);
  const sw = Math.abs(Math.sin(rot)) > 0.5;
  const g = new THREE.Group();
  const plank = mat(pick([0xa8794a, 0x9a6b3f, 0xb3855a]), true);
  const rope = mat(0x6d5433, true);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), plank);
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  for (let i = 0; i < 2; i++) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.13, d + 0.05), rope);
    band.position.y = h * (0.28 + i * 0.42);
    g.add(band);
  }
  for (let i = 0; i < 2; i++) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, h + 0.06, 0.16), rope);
    post.position.set((i ? 1 : -1) * (w / 2 - 0.05), h / 2, d / 2);
    g.add(post);
  }

  g.position.set(x, y, z);
  g.rotation.y = rot;
  propsGroup.add(g);
  addBox(x, y + h / 2, z, sw ? d / 2 : w / 2, h / 2, sw ? w / 2 : d / 2, body, { hp: 500, kind: 'wall' });

  if (rng() < 0.45) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, h * 0.7, d * 0.8), plank);
    c.position.set((rng() - 0.5) * 0.5, h + h * 0.35 + 0.04, (rng() - 0.5) * 0.5);
    c.rotation.y = (rng() - 0.5) * 0.5;
    c.castShadow = true;
    g.add(c);
    addBox(x, y + h * 1.35, z, sw ? d * 0.4 : w * 0.4, h * 0.35, sw ? w * 0.4 : d * 0.4, c, { hp: 400, kind: 'wall' });
  }
}

/* A planked shack with a thatched pyramid roof — the island's housing stock. */
function makePirateHut(x, z, rot, rng, dims) {
  const w = (dims && dims.w) || (9 + Math.floor(rng() * 4) * 2);
  const d = (dims && dims.d) || (8 + Math.floor(rng() * 3) * 2);
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const hw = w / 2, hd = d / 2;

  let lowY = Infinity, highY = -Infinity;
  const corners = [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0]];
  for (let i = 0; i < corners.length; i++) {
    const wx = x + corners[i][0] * cs + corners[i][1] * sn;
    const wz = z - corners[i][0] * sn + corners[i][1] * cs;
    const h = terrainHeight(wx, wz);
    if (h < lowY) lowY = h;
    if (h > highY) highY = h;
  }

  const wallH = 4.0;
  const bottom = lowY - 1.5;
  const top = highY + wallH;
  const hy = (top - bottom) / 2;
  const cy = (top + bottom) / 2;

  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.userData.wa = 'house';
  propsGroup.add(g);

  const plankMat = mat(pick([0x9a7048, 0x8a6038, 0xa87c52]), true);
  const trimMat = mat(0x5f3f24, true);
  const t = 0.2;
  const opt = { hp: 300, kind: 'wall' };

  localBox(g, x, z, 0, rot, -hw, cy, 0, t, hy, hd, plankMat, opt);
  localBox(g, x, z, 0, rot, hw, cy, 0, t, hy, hd, plankMat, opt);

  const segW = Math.max(0.8, (hw - 1.9) / 2);
  const segCx = 1.9 + segW;
  const doorTopY = highY + 2.8;
  const headerHy = Math.max(0, (top - doorTopY) / 2);
  const headerCy = (top + doorTopY) / 2;
  for (let s = 0; s < 2; s++) {
    const zz = s === 0 ? hd : -hd;
    localBox(g, x, z, 0, rot, -segCx, cy, zz, segW, hy, t, plankMat, opt);
    localBox(g, x, z, 0, rot, segCx, cy, zz, segW, hy, t, plankMat, opt);
    if (headerHy > 0.1) localBox(g, x, z, 0, rot, 0, headerCy, zz, 1.9, headerHy, t, plankMat, opt);
  }

  // corner posts, so it reads as built rather than extruded
  const cornersL = [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd]];
  for (let i = 0; i < cornersL.length; i++) {
    localDeco(g, x, z, rot, cornersL[i][0], cy, cornersL[i][1], new THREE.BoxGeometry(t * 1.5, hy * 2, t * 1.5), trimMat);
  }

  // thatch: a low four-sided pyramid, overhanging the walls
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(Math.hypot(hw, hd) + 1.1, 2.8, 4),
    mat(pick([0x8a6a3a, 0x97753f, 0x7d5f33]), true)
  );
  roof.position.set(0, top + 1.4, 0);
  roof.rotation.y = rot + Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.0, 5), trimMat);
  pole.position.set(0, top + 2.8 + 1.5, 0);
  g.add(pole);
  const flag = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 0.05), mat(pick([0x2b2b30, 0x8a2f2f, 0x2f4a6b]), true));
  flag.position.set(0.8, top + 2.8 + 2.6, 0);
  flag.rotation.y = rot;
  g.add(flag);

  for (let i = 0; i < (rng() < 0.6 ? 2 : 1); i++) {
    const lx = (rng() - 0.5) * (w - 5);
    const lz = (rng() - 0.5) * (d - 5);
    const wx = x + lx * cs + lz * sn;
    const wz = z - lx * sn + lz * cs;
    addChest(wx, wz, terrainHeight(wx, wz));
  }
}

/* A pier out into the shallows: planks on posts, and a chest at the end. */
function makeDock(x, z, rot, rng) {
  const y = Math.max(terrainHeight(x, z), WATER_Y);
  const len = 16 + rng() * 8;
  const deckY = y + 0.4;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  propsGroup.add(g);

  const plankMat = mat(pick([0x9a7048, 0x8a6038, 0xa87c52]), true);
  const postMat = mat(0x5f4229, true);
  const cs = Math.cos(rot), sn = Math.sin(rot);

  localBox(g, x, z, 0, rot, len / 2 - 2, deckY, 0, len / 2 + 1, 0.16, 1.6, plankMat, { hp: 400, kind: 'walk' });

  for (let i = 0; i < 4; i++) {
    const lx = -2 + (i / 3) * len;
    localDeco(g, x, z, rot, lx, (deckY - 3.2) / 2, 1.4, new THREE.BoxGeometry(0.22, deckY + 3.2, 0.22), postMat);
    localDeco(g, x, z, rot, lx, (deckY - 3.2) / 2, -1.4, new THREE.BoxGeometry(0.22, deckY + 3.2, 0.22), postMat);
  }

  const ex = x + (len - 1) * cs;
  const ez = z - (len - 1) * sn;
  addChest(ex, ez, deckY + 0.18);

  // a lantern on the last post
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.34), GLOW.amber);
  lamp.position.set(ex - x, deckY + 2.4, 0);
  g.add(lamp);
}

/* Coastal furniture: one galleon run aground, two wrecks and a few piers. */
function coastalSpot(rng, lo, hi) {
  const rMax = isBlitz() ? 268 : 322;
  for (let t = 0; t < 120; t++) {
    const ang = rng() * TAU;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    for (let r = rMax; r > 140; r -= 3) {
      const h = terrainHeight(ca * r, sa * r);
      if (h >= lo && h <= hi) return { x: ca * r, z: sa * r, ang };
    }
  }
  return null;
}

/* Pick the cardinal heading that puts the bow out to sea and the stern — and so
   the boarding stairs — on dry sand. A hull only turns in quarter circles, so
   the coast is sampled at both ends of each candidate axis. */
function seawardRot(x, z) {
  let best = 0, bestScore = -1e9;
  for (let i = 0; i < 4; i++) {
    const rot = i * Math.PI / 2;
    const dx = Math.cos(rot), dz = -Math.sin(rot);
    const bowH = terrainHeight(x + dx * 15, z + dz * 15);
    const sternH = terrainHeight(x - dx * 17, z - dz * 17);
    const score = (sternH > 0.4 ? 60 : 0) + (bowH < sternH ? 25 : 0) - Math.abs(sternH - 0.9) * 4 + Math.min(bowH, 0.2) * 20;
    if (score > bestScore) { bestScore = score; best = rot; }
  }
  return best;
}

/* The galleon itself. Walkable: hull walls, a standable deck, a stern castle,
   masts and sails, cannon along both sides, and boarding stairs off the stern
   that step down to the sand. With `wreck` set it is a broken hulk instead. */
function makeGalleon(x, z, rot, rng, wreck) {
  const base = Math.max(terrainHeight(x, z), WATER_Y) - (wreck ? 1.4 : 0.5);
  const hw = 11, hb = 4;
  const deckY = base + (wreck ? 3.4 : 4.0);
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  propsGroup.add(g);

  const hullMat = mat(wreck ? 0x5d5246 : 0x6b4a2e, true);
  const hullDark = mat(wreck ? 0x453c33 : 0x4e3520, true);
  const deckMat = mat(wreck ? 0x6e6558 : 0x9a7048, true);
  const sailMat = new THREE.MeshLambertMaterial({ color: wreck ? 0xa8a094 : 0xe8e2cf, side: THREE.DoubleSide });
  const opt = { hp: 600, kind: 'wall' };

  // ---- hull
  const hullBottom = base - 1.8;
  const hy = (deckY - 0.5 - hullBottom) / 2;
  const cy = (deckY - 0.5 + hullBottom) / 2;
  localBox(g, x, z, 0, rot, -hw, cy, 0, 0.5, hy, hb, hullMat, opt);
  localBox(g, x, z, 0, rot, 0, cy, hb, hw, hy, 0.45, hullMat, opt);
  localBox(g, x, z, 0, rot, 0, cy, -hb, hw, hy, 0.45, hullMat, opt);
  localBox(g, x, z, 0, rot, hw + 0.7, cy + 0.5, 0, 1.3, hy * 0.8, hb * 0.55, hullMat, opt);

  // tarred bands along the waterline
  for (let i = 0; i < 2; i++) {
    localDeco(g, x, z, rot, 0, base + 0.4 + i * 0.9, hb + 0.06, new THREE.BoxGeometry(22, 0.14, 0.06), hullDark);
    localDeco(g, x, z, rot, 0, base + 0.4 + i * 0.9, -hb - 0.06, new THREE.BoxGeometry(22, 0.14, 0.06), hullDark);
  }

  // ---- deck (the floor you fight on) and rails
  localBox(g, x, z, 0, rot, 0, deckY - 0.3, 0, hw - 0.4, 0.3, hb - 0.4, deckMat, { hp: 500, kind: 'walk' });
  for (let s = 0; s < 2; s++) {
    const zz = (s ? 1 : -1) * (hb - 0.3);
    localBox(g, x, z, 0, rot, 0, deckY + 0.55, zz, hw - 0.6, 0.55, 0.14, hullDark, { hp: 200, kind: 'wall', noStand: true });
  }
  // stern rail, split for the boarding stairs (the gap in the middle is the way off)
  for (let s = 0; s < 2; s++) {
    const xx = -(hw - 0.5);
    const zz = (s ? 1 : -1) * 2.0;
    localBox(g, x, z, 0, rot, xx, deckY + 0.55, zz, 0.14, 0.55, 1.4, hullDark, { hp: 200, kind: 'wall', noStand: true });
  }

  // ---- stern castle
  const castleTop = deckY + 2.6;
  localBox(g, x, z, 0, rot, -(hw - 3.2), castleTop - 0.22, 0, 3.0, 0.22, hb - 0.35, deckMat, { hp: 420, kind: 'walk' });
  // steps up to it, five rises of 0.52 from the main deck
  for (let i = 0; i < 5; i++) {
    const topY = castleTop - 0.52 * i;
    const lx = -(hw - 3.2) + 3.0 + 0.4 + i * 0.8;
    const baseY = deckY - 0.2;
    localBox(g, x, z, 0, rot, lx, (topY + baseY) / 2, 0, 0.4, (topY - baseY) / 2, 1.7, deckMat, { hp: 320, kind: 'walk' });
  }

  // the wheel
  const wheelHolder = localHolder(g, x, z, rot, -(hw - 4.4), castleTop + 1.0, 0);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.65, 0.09, 6, 16), hullDark);
  wheel.rotation.y = Math.PI / 2;
  wheelHolder.add(wheel);
  for (let i = 0; i < 4; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.3, 0.07), hullDark);
    spoke.rotation.x = (i / 4) * Math.PI;
    wheelHolder.add(spoke);
  }
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 1.0, 6), hullDark);
  stand.position.y = -0.6;
  wheelHolder.add(stand);

  // ---- masts, yards and sails
  const masts = wreck ? 1 : 3;
  for (let i = 0; i < masts; i++) {
    const mx = wreck ? 1.5 : hw * (0.55 - i * 0.55);
    const mh = wreck ? 6.5 : 15 - i * 2.5;
    localBox(g, x, z, 0, rot, mx, deckY + mh / 2, 0, 0.28, mh / 2, 0.28, hullDark, { hp: 260, kind: 'wall' });
    const holder = localHolder(g, x, z, rot, mx, deckY, 0);
    if (!wreck) {
      for (let s = 0; s < 2; s++) {
        const yardLen = 8.4 - i * 1.4 - s * 1.2;
        const yAt = mh * (s ? 0.46 : 0.8);
        const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, yardLen, 6), hullDark);
        yard.rotation.x = Math.PI / 2;
        yard.position.y = yAt;
        holder.add(yard);
        const sailH = mh * (s ? 0.3 : 0.34);
        const sail = new THREE.Mesh(new THREE.BoxGeometry(0.14, sailH, yardLen * 0.92), sailMat);
        sail.position.set(0, yAt - sailH / 2 - 0.1, 0);
        sail.castShadow = true;
        holder.add(sail);
      }
      const pennant = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 1.6), mat(0x2b2b30, true));
      pennant.position.set(0, mh + 0.2, 0.8);
      holder.add(pennant);
    } else {
      // a snapped stump
      const stump = new THREE.Mesh(new THREE.ConeGeometry(0.34, 2.4, 5), hullDark);
      stump.position.set(0, mh + 0.9, 0);
      stump.rotation.z = 0.4;
      holder.add(stump);
    }
  }

  // ---- cannon along both sides
  for (let i = 0; i < 4; i++) {
    for (let s = 0; s < 2; s++) {
      const lx = -hw * 0.55 + i * (hw * 0.36);
      const holder = localHolder(g, x, z, rot, lx, deckY + 0.3, (s ? 1 : -1) * (hb - 0.2));
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 1.7, 8), hullDark);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.z = (s ? 1 : -1) * 0.45;
      holder.add(barrel);
      const breech = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 6), hullDark);
      breech.position.z = (s ? -1 : 1) * 0.35;
      holder.add(breech);
    }
  }

  // ---- boarding stairs off the stern, stepping down to the sand
  const steps = 9;
  for (let i = 0; i < steps; i++) {
    const lx = -(hw - 0.5 + i * 0.95);
    const topY = deckY - 0.05 - i * 0.5;
    const lo = topY - 1.8;
    localBox(g, x, z, 0, rot, lx, (topY + lo) / 2, 0, 0.48, (topY - lo) / 2, 1.9, deckMat, { hp: 320, kind: 'walk' });
  }

  // ---- chests on the deck
  const chestsOnDeck = wreck ? 1 : 3;
  for (let i = 0; i < chestsOnDeck; i++) {
    const lx = (rng() - 0.5) * (hw * 1.5);
    const lz = (rng() - 0.5) * (hb - 1.6);
    const wx = x + lx * cs + lz * sn;
    const wz = z - lx * sn + lz * cs;
    addChest(wx, wz, deckY + 0.02);
  }

  // a cargo crate at the bow, and gold trim at the prow
  const bowWx = x + (hw - 1.4) * cs;
  const bowWz = z - (hw - 1.4) * sn;
  addBox(bowWx, deckY + 0.7, bowWz, 0.9, 0.7, 0.9, null, { hp: 400, kind: 'wall' });
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 1.8), deckMat);
  crate.position.set(bowWx - x, deckY + 0.7, bowWz - z);
  crate.rotation.y = rot;
  crate.castShadow = true;
  g.add(crate);
  if (!wreck) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), GLOW.amber);
    trim.position.set(bowWx - x, deckY + 1.6, bowWz - z);
    g.add(trim);
  }
}

function placeCoastalProps(rng, theme) {
  // the OG island stays as it was; the fleet only ever beached on the coast
  if (theme === 'og' || theme === 'classic') return;

  // one galleon, run aground on a beach
  for (let t = 0; t < 40; t++) {
    const spot = coastalSpot(rng, 0.5, 2.2);
    if (!spot) break;
    if (!siteFreeAt(spot.x, spot.z, 16)) continue;
    const rot = seawardRot(spot.x, spot.z);
    makeGalleon(spot.x, spot.z, rot, rng, false);
    claimSite(spot.x, spot.z, 16);
    break;
  }

  // two wrecks elsewhere on the coast
  for (let i = 0; i < 2; i++) {
    for (let t = 0; t < 30; t++) {
      const spot = coastalSpot(rng, 0.2, 2.4);
      if (!spot) break;
      if (!siteFreeAt(spot.x, spot.z, 12)) continue;
      const rot = seawardRot(spot.x, spot.z);
      makeGalleon(spot.x, spot.z, rot, rng, true);
      claimSite(spot.x, spot.z, 12);
      break;
    }
  }

  // piers
  for (let i = 0; i < 3; i++) {
    for (let t = 0; t < 30; t++) {
      const spot = coastalSpot(rng, 0.4, 1.8);
      if (!spot) break;
      if (!siteFreeAt(spot.x, spot.z, 8)) continue;
      const rot = seawardRot(spot.x, spot.z);
      makeDock(spot.x, spot.z, rot, rng);
      claimSite(spot.x, spot.z, 8);
      break;
    }
  }
}

/* Two- to four-storey tower with an interior stair well in one corner. */
function makeApartment(x, z, rot, rng, floors) {
  floors = clamp(floors || 3, 2, 4);
  const w = 13, d = 12, floorH = 3.4, t = 0.16;
  const cs = Math.cos(rot), sn = Math.sin(rot);
  const hw = w / 2, hd = d / 2;

  let lowY = Infinity, highY = -Infinity;
  const corners = [[-hw, -hd], [hw, -hd], [-hw, hd], [hw, hd], [0, 0]];
  for (let i = 0; i < corners.length; i++) {
    const wx = x + corners[i][0] * cs + corners[i][1] * sn;
    const wz = z - corners[i][0] * sn + corners[i][1] * cs;
    const h = terrainHeight(wx, wz);
    if (h < lowY) lowY = h;
    if (h > highY) highY = h;
  }

  const bottom = lowY - 1.5;
  const base = highY + 0.12;
  const shellTop = base + floorH * floors;

  const pal = pick(HOUSE_COLORS);
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.userData.wa = 'house';
  propsGroup.add(g);

  const wallMat = mat(pal.wall, true);
  const slabMat = mat(0x5d564a, true);
  const roofMat = mat(pal.roof, true);
  const opt = { hp: 380, kind: 'wall' };

  const hy = (shellTop - bottom) / 2;
  const cy = (shellTop + bottom) / 2;

  // outer walls (extend below ground so there are no gaps on slopes)
  localBox(g, x, z, 0, rot, -hw, cy, 0, t, hy, hd, wallMat, opt);
  localBox(g, x, z, 0, rot, hw, cy, 0, t, hy, hd, wallMat, opt);

  const segW = Math.max(0.8, (hw - 2.0) / 2);
  const segCx = 2.0 + segW;
  const headerBot = base + 2.9;
  const headerHy = Math.max(0.1, (shellTop - headerBot) / 2);
  const headerCy = (shellTop + headerBot) / 2;
  for (let s = 0; s < 2; s++) {
    const zz = s === 0 ? hd : -hd;
    localBox(g, x, z, 0, rot, -segCx, cy, zz, segW, hy, t, wallMat, opt);
    localBox(g, x, z, 0, rot, segCx, cy, zz, segW, hy, t, wallMat, opt);
    localBox(g, x, z, 0, rot, 0, headerCy, zz, 2.0, headerHy, t, wallMat, opt);
  }

  // interior floors with a stair-well corner cut out
  const hole = 6.0;
  const mainLx = hole / 2;
  const mainHx = hw - hole / 2;
  const stripLx = -hw + hole / 2;
  const stripHx = hole / 2;
  const stripLz = hole / 2;
  const stripHz = hd - hole / 2;
  for (let f = 1; f < floors; f++) {
    const y = base + floorH * f;
    localBox(g, x, z, 0, rot, mainLx, y, 0, mainHx, 0.12, hd, slabMat, opt);
    localBox(g, x, z, 0, rot, stripLx, y, stripLz, stripHx, 0.12, stripHz, slabMat, opt);
  }

  // stairs: a sloped slab per floor, registered as a walkable ramp
  const dirX = Math.cos(rot), dirZ = -Math.sin(rot);
  const alongX = Math.abs(dirX) > 0.5;
  const stSx = alongX ? Math.sign(dirX) : 0;
  const stSz = alongX ? 0 : Math.sign(dirZ);
  const stLx = -hw + hole / 2, stLz = -hd + hole / 2;
  const stWx = x + stLx * cs + stLz * sn;
  const stWz = z - stLx * sn + stLz * cs;
  const run = 4;
  const slope = Math.atan2(floorH, run);
  const slopeLen = Math.hypot(run, floorH);
  for (let f = 0; f < floors - 1; f++) {
    const yLow = base + floorH * f;
    const holder = new THREE.Group();
    holder.position.set(stWx, yLow + floorH / 2, stWz);
    holder.rotation.y = rot;
    propsGroup.add(holder);
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.22, 4), slabMat);
    mesh.rotation.z = slope;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    holder.add(mesh);
    ramps.push({ cx: stWx, cz: stWz, axis: alongX ? 'x' : 'z', sx: stSx, sz: stSz, yLow, yHigh: yLow + floorH, mesh, dead: false });
  }

  // roof slab and a low parapet
  localBox(g, x, z, 0, rot, 0, shellTop + 0.22, 0, hw + 0.4, 0.22, hd + 0.4, roofMat, { hp: 420, kind: 'wall' });
  localBox(g, x, z, 0, rot, 0, shellTop + 0.8, hd + 0.28, hw + 0.4, 0.44, 0.12, wallMat, { hp: 200, kind: 'wall', noStand: true });
  localBox(g, x, z, 0, rot, 0, shellTop + 0.8, -hd - 0.28, hw + 0.4, 0.44, 0.12, wallMat, { hp: 200, kind: 'wall', noStand: true });

  // comms array on the roof — the tallest thing on the skyline
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.16, 6.4, 6), mat(0x18242c, true));
  mast.position.set(0, shellTop + 0.44 + 3.2, 0);
  g.add(mast);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), GLOW.amber);
  beacon.position.set(0, shellTop + 0.44 + 6.5, 0);
  g.add(beacon);
  for (let r = 0; r < 2; r++) {
    const halo = new THREE.Mesh(new THREE.TorusGeometry(1.05 - r * 0.35, 0.05, 6, 20), r ? GLOW.pink : GLOW.ice);
    halo.position.set(0, shellTop + 0.44 + 4.4 + r * 1.1, 0);
    halo.rotation.x = Math.PI / 2;
    g.add(halo);
  }

  // charged bands around every storey and a light column on each corner
  for (let f = 0; f < floors; f++) {
    const by = base + floorH * f + 0.22;
    const bandMat = f % 2 ? GLOW.ice : GLOW.teal;
    localDeco(g, x, z, rot, 0, by, hd + 0.08, new THREE.BoxGeometry(w + 0.16, 0.1, 0.06), bandMat);
    localDeco(g, x, z, rot, 0, by, -hd - 0.08, new THREE.BoxGeometry(w + 0.16, 0.1, 0.06), bandMat);
    localDeco(g, x, z, rot, hw + 0.08, by, 0, new THREE.BoxGeometry(0.06, 0.1, d + 0.16), bandMat);
    localDeco(g, x, z, rot, -hw - 0.08, by, 0, new THREE.BoxGeometry(0.06, 0.1, d + 0.16), bandMat);
  }
  localDeco(g, x, z, rot, -hw - 0.1, base + floorH * floors * 0.5, -hd - 0.1, new THREE.BoxGeometry(0.08, floorH * floors * 0.9, 0.08), GLOW.pink);
  localDeco(g, x, z, rot, hw + 0.1, base + floorH * floors * 0.5, hd + 0.1, new THREE.BoxGeometry(0.08, floorH * floors * 0.9, 0.08), GLOW.pink);

  // one chest per floor, kept out of the stair well
  for (let f = 0; f < floors; f++) {
    let lx = 0, lz = 0;
    for (let t2 = 0; t2 < 8; t2++) {
      lx = (rng() - 0.5) * (w - 5);
      lz = (rng() - 0.5) * (d - 5);
      if (lx > -hw + hole + 0.6 || lz > -hd + hole + 0.6) break;
    }
    const wx = x + lx * cs + lz * sn;
    const wz = z - lx * sn + lz * cs;
    addChest(wx, wz, f === 0 ? terrainHeight(wx, wz) : base + floorH * f + 0.12);
  }
}

function makeContainer(x, z, rng) {
  const y = terrainHeight(x, z);
  const w = 6.2, h = 2.6, d = 2.7;
  const rot = rng() < 0.5 ? 0 : Math.PI / 2;
  const sw = Math.abs(Math.sin(rot)) > 0.5;
  const g = new THREE.Group();
  const col = pick(CONTAINER_COLORS);

  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(col, true));
  body.position.y = h / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.18, d + 0.12), mat(0x18232a, true));
  trim.position.y = h;
  g.add(trim);

  const edge = rng() < 0.5 ? GLOW.teal : GLOW.ice;
  for (let i = 0; i < 2; i++) {
    const zs = i === 0 ? d / 2 + 0.04 : -d / 2 - 0.04;
    const strip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.86, 0.09, 0.05), edge);
    strip.position.set(0, h * 0.7, zs);
    g.add(strip);
  }
  const hatch = new THREE.Mesh(new THREE.BoxGeometry(0.07, h * 0.5, 0.07), edge);
  hatch.position.set(w / 2 - 0.5, h * 0.5, d / 2 + 0.05);
  g.add(hatch);

  g.position.set(x, y, z);
  g.rotation.y = rot;
  propsGroup.add(g);
  addBox(x, y + h / 2, z, sw ? d / 2 : w / 2, h / 2, sw ? w / 2 : d / 2, body, { hp: 500, kind: 'wall' });

  if (rng() < 0.6) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(pick(CONTAINER_COLORS), true));
    c.position.y = h * 1.5 + 0.06;
    c.castShadow = true;
    g.add(c);
    addBox(x, y + h * 1.5, z, sw ? d / 2 : w / 2, h / 2, sw ? w / 2 : d / 2, c, { hp: 500, kind: 'wall' });
  }
}

/* Relay beacon: the new landmarks. A charged mast with three halo rings and a
   column of light, tall enough to orient by from across the island. */
function makeBeacon(x, z, rng) {
  const y = terrainHeight(x, z);
  const h = 16 + rng() * 10;
  const g = new THREE.Group();
  g.position.set(x, y, z);
  claimSite(x, z, 3.4);

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 3.6, 0.6, 8), mat(0x1b2730, true));
  plinth.position.y = 0.3;
  plinth.receiveShadow = true;
  g.add(plinth);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.75, h, 6), mat(0x24323c, true));
  mast.position.y = h / 2;
  mast.castShadow = true;
  g.add(mast);

  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.18, h * 0.92, 5), GLOW.teal);
  core.position.y = h * 0.5;
  g.add(core);

  for (let i = 0; i < 3; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.1 - i * 0.5, 0.07, 6, 22), i === 1 ? GLOW.pink : GLOW.ice);
    ring.position.y = h * (0.42 + i * 0.2);
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }

  const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 0), GLOW.lime);
  orb.position.y = h + 0.6;
  g.add(orb);

  const column = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 1.4, h * 2.4, 10, 1, true),
    new THREE.MeshBasicMaterial({ color: 0x6dffd8, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide })
  );
  column.position.y = h * 1.2;
  g.add(column);

  propsGroup.add(g);
  addBox(x, y + h * 0.5, z, 0.7, h * 0.5, 0.7, mast, { hp: 500, kind: 'wall' });
}

/* ---- Vending machines: the only place gold buys a gun. Twelve of them, each
   stocked with one weapon at a fixed price, all marked on the minimap. ---- */
const VEND_PRICE = 250;
const vendingMachines = [];
const VEND_TYPES = ['emberburst', 'cinder', 'scoria', 'magma', 'trenchbreaker', 'sporecaster', 'pulseblaster', 'ar', 'shotgun', 'smg', 'revolver', 'sniper'];
const VEND_TYPES_CLASSIC = ['pistol', 'ar', 'smg', 'shotgun', 'scopedar', 'revolver', 'sniper', 'doublebarrel', 'heavyar'];

function vendTypesForMode() {
  const t = mapTheme();
  const base = t === 'og' ? VEND_TYPES_CLASSIC : VEND_TYPES;
  const pool = allowedOnly(base);
  for (const id of weaponExtras()) {
    if (id.indexOf('mythic_') === 0 || id.indexOf('exotic_') === 0) continue;
    if (pool.indexOf(id) < 0) pool.push(id);
  }
  return pool;
}

function makeVendingMachine(x, z, rng) {
  const y = terrainHeight(x, z);
  claimSite(x, z, 2.4);
  // three different guns per machine, each with its own rarity and price slot
  const pool = vendTypesForMode().slice();
  const stock = [];
  for (let i = 0; i < 3; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    stock.push({ type: pool.splice(idx, 1)[0], rarity: pick([3, 3, 4, 4, 5]), bought: false });
  }
  const rot = Math.floor(rng() * 4) * (Math.PI / 2);
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rot;

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.3, 0.9), mat(0x1d2a33, true));
  body.position.y = 1.15;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const goldMat = new THREE.MeshBasicMaterial({ color: 0xffc844 });
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x2a1f06 });
  const screen = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.02, 0.06), screenMat);
  screen.position.set(0, 1.62, 0.47);
  g.add(screen);

  const disp = new THREE.Group();
  disp.position.set(0, 1.55, 0.56);
  g.add(disp);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 1.0), goldMat);
  trim.position.y = 2.32;
  g.add(trim);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.3, 0.06), goldMat);
  sign.position.set(0, 2.55, 0.3);
  g.add(sign);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.12, 1.0), goldMat);
  foot.position.y = 0.06;
  g.add(foot);

  propsGroup.add(g);
  addBox(x, y + 1.15, z, 0.85, 1.15, 0.55, body, { hp: 600, kind: 'wall' });
  const vm = { x, y, z, stock, bought: false, mesh: g, screen, disp };
  vendingMachines.push(vm);
  refreshVendingDisplay(vm);
}

/* Show the first gun still on the shelf; once they are all gone, dark it out. */
function refreshVendingDisplay(vm) {
  if (!vm || !vm.disp) return;
  while (vm.disp.children.length) {
    const c = vm.disp.children.pop();
    disposeTree(c);
  }
  const next = vm.stock.find((s) => !s.bought);
  vm.bought = !next;
  if (!next) {
    if (vm.screen) vm.screen.material.color.set(0x0d0f10);
    return;
  }
  const built = buildWeaponModel(next.type);
  built.group.scale.setScalar(1.05);
  built.group.rotation.y = -Math.PI / 2;
  vm.disp.add(built.group);
}

function buildVendingMachines(rng) {
  vendingMachines.length = 0;
  if (isGunGame() || isOG()) return;
  const spread = isBlitz() ? 0.62 : 1;
  let tries = 0;
  while (vendingMachines.length < 12 && tries < 500) {
    tries++;
    const ang = rng() * TAU;
    const rad = (45 + Math.sqrt(rng()) * 245) * spread;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    if (terrainHeight(x, z) < 2.4) continue;
    if (!siteFreeAt(x, z, 3.0)) continue;
    makeVendingMachine(x, z, rng);
  }
}

function nearestVending(pos, range) {
  let best = null, bd = range;
  for (let i = 0; i < vendingMachines.length; i++) {
    const vm = vendingMachines[i];
    const d = Math.hypot(vm.x - pos.x, vm.z - pos.z);
    if (d < bd && Math.abs(vm.y - pos.y) < 3) { bd = d; best = vm; }
  }
  return best;
}

let vendOpen = null;

function openVending(vm) {
  if (!vm) return;
  vendOpen = vm;
  input.fire = false;
  input.fireJust = false;
  aimDown = false;
  if (document.pointerLockElement) document.exitPointerLock();
  renderVending();
  const el = document.getElementById('vend');
  if (el) el.classList.remove('hide');
}

function hideVending() {
  vendOpen = null;
  const el = document.getElementById('vend');
  if (el) el.classList.add('hide');
}

function closeVending() {
  if (!vendOpen) return;
  hideVending();
  if (!COARSE && (state.phase === 'play' || state.phase === 'drop')) lockPointer();
}

function renderVending() {
  const el = document.getElementById('vend');
  if (!el) return;
  const list = document.getElementById('vendList');
  const goldEl = document.getElementById('vendGold');
  if (goldEl) goldEl.textContent = (player.gold || 0) + ' G';
  if (!vendOpen || !list) return;
  list.innerHTML = '';
  vendOpen.stock.forEach((slot, i) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'vendRow' + (slot.bought ? ' sold' : '');
    row.dataset.i = String(i);
    row.disabled = !!slot.bought;
    const w = WEAPONS[slot.type];
    row.innerHTML =
      '<span class="vIc">' + (GUN_ICONS[slot.type] || GUN_ICONS.pulse) + '</span>' +
      '<span class="vendName">' +
        '<span class="vendRarity" style="color:' + RARITY[slot.rarity].color + '">' + RARITY[slot.rarity].name.toUpperCase() + '</span>' +
        '<span class="vendWeapon">' + w.name + '</span>' +
      '</span>' +
      '<span class="vendPrice">' + (slot.bought ? 'SOLD' : VEND_PRICE + ' G') + '</span>';
    list.appendChild(row);
  });
}

function buyVending(vm, index) {
  if (!vm || !vm.stock) return;
  const slot = vm.stock[index];
  if (!slot || slot.bought) return;
  if ((player.gold || 0) < VEND_PRICE) {
    toast('NEED ' + VEND_PRICE + ' GOLD', 'sub');
    sfx('reload');
    return;
  }
  player.gold -= VEND_PRICE;
  slot.bought = true;
  giveItem(makeWeapon(slot.type, slot.rarity));
  refreshHotbar();
  updateHudGold();
  refreshVendingDisplay(vm);
  renderVending();
  sfx('purchase');
  toast('BOUGHT ' + (RARITY[slot.rarity].name + ' ' + WEAPONS[slot.type].name).toUpperCase(), 'sub');
}

/* A chest on the shore, or a deep one on the sea floor: coral-framed, a size
   up, and opened on a held channel rather than at a touch. */
function addChest(x, z, y, deep) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.7, 0.95), mat(deep ? 0x3a2417 : 0x17242b, true));
  body.position.y = 0.35;
  body.castShadow = true;
  g.add(body);

  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.28, 1.0), mat(deep ? 0x71401f : 0x24444c, true));
  lid.position.set(0, 0.76, 0);
  lid.castShadow = true;
  g.add(lid);

  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.04, 0.8),
    new THREE.MeshBasicMaterial({ color: deep ? 0xffa45c : 0x6dffd8, transparent: true, opacity: 0.9 })
  );
  glow.position.y = 0.74;
  g.add(glow);

  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.55, 6, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: deep ? 0xff8a4d : 0x4ff0d0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })
  );
  beam.position.y = 3.2;
  g.add(beam);

  if (deep) g.scale.setScalar(1.4);
  g.position.set(x, y, z);
  propsGroup.add(g);
  chests.push({ x, z, y, deep: !!deep, opened: false, mesh: g, lid, glow, beam });
}

/* ---- world placement: buildings claim their real footprint so nothing
   can spawn inside anything else (overlapping colliders read as invisible
   walls once you're inside someone else's room). ---- */
const worldSites = [];
const SITE_GAP = 2.5;

/* The three towns. Each one is a tight group of buildings with a name that is
   printed across the minimap, Fortnite-style, so a drop has a destination. */
const worldPOIs = [];
/* The biggest building of each town: the henchmen's house and its vault. */
const townSeats = [];
const POI_NAMES = {
  volcanic: ['CALDERA RIM', 'SLAG WORKS', 'ASH FLATS', 'BASALT SPINE', 'EMBER DOCKS',
    'SMOKE HOLLOW', 'THE KILN', 'OBSIDIAN ROW', 'ANVIL POINT'],
  og: ['OLD TOWN', 'HARBOR ROW', 'BLUE BARN', 'LOW TIDE', 'KELP HOLLOW',
    'MAPLE RIDGE', 'STONE CROSSING', 'WILLOW FARM'],
  // FORTNITE's Mini BR: three places, and no more
  mini: ['TILTED TOWERS', 'EL CALABOZO', 'SALTY SPRINGS'],
};

function poiNamesForTheme(theme) {
  return POI_NAMES[theme] || POI_NAMES.volcanic;
}

/* Season 10 · THE DROWNED QUARTER
   The one place on the coast built at the waterline. At the start of a match
   the tide is out and its three chests open; as the sea climbs over the floor
   they refuse until it drops again. It is named on the minimap like the towns,
   so a drop has a place to read from the air. */
const DROWNED_QUARTER_NAMES = {
  volcanic: 'THE LOW QUARTER',
  og: 'LOW TOWN',
};
const drownedQuarter = { x: 0, z: 0, y: 0, built: false };

/* Is the sea over this chest's floor? Everything measures from the live
   surface, so the quarter opens at low tide and closes as the tide climbs. */
function quarterFlooded(c) {
  return !!(c && c.tidal && waterSurfaceAt(c.x, c.z) > c.y + 0.45);
}

function buildDrownedQuarter(theme, rng) {
  // a beach: low enough for the tide to take it, high enough to stand on
  let best = null;
  for (let t = 0; t < 320; t++) {
    const ang = rng() * TAU;
    const dist = 60 + rng() * 190;
    const x = Math.cos(ang) * dist, z = Math.sin(ang) * dist;
    const y = terrainHeight(x, z);
    if (y < 0.6 || y > 2.8) continue;
    if (!siteFreeAt(x, z, 15)) continue;
    // the flattest patch wins: one quarter, not a cliff
    let low = Infinity, high = -Infinity;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const h = terrainHeight(x + Math.cos(a) * 9, z + Math.sin(a) * 9);
      if (h < low) low = h;
      if (h > high) high = h;
    }
    const flat = high - low;
    if (!best || flat < best.flat) best = { x, z, y: y, flat: flat };
  }
  if (!best) return;
  drownedQuarter.x = best.x;
  drownedQuarter.z = best.z;
  drownedQuarter.y = best.y;
  drownedQuarter.built = true;

  // three huts, standing in the sea at high tide
  for (let j = 0; j < 3; j++) {
    const a = (j / 3) * TAU + rng() * 0.5;
    const dist = 6 + rng() * 4;
    const ox = best.x + Math.cos(a) * dist;
    const oz = best.z + Math.sin(a) * dist;
    if (terrainHeight(ox, oz) < 0.5) continue;
    const dims = rollHouseDims(rng);
    const rad2 = houseRadius(dims);
    if (!siteFreeAt(ox, oz, rad2)) continue;
    const rot = Math.floor(rng() * 4) * (Math.PI / 2);
    const swap = Math.abs(Math.sin(rot)) > 0.5;
    siteThemeMode = theme === 'og' ? 'classic' : 'future';
    if (theme === 'og') makeClassicHouse(ox, oz, rot, rng, dims);
    else makeHouse(ox, oz, rot, rng, dims);
    claimSite(ox, oz, rad2, swap ? dims.d / 2 : dims.w / 2, swap ? dims.w / 2 : dims.d / 2);
  }
  // three chests on the floor of the quarter, all of them under the tide line
  for (let j = 0; j < 3; j++) {
    const a = (j / 3) * TAU + rng() * 0.8;
    const dist = 2.4 + rng() * 3.2;
    const ox = best.x + Math.cos(a) * dist;
    const oz = best.z + Math.sin(a) * dist;
    addChest(ox, oz, terrainHeight(ox, oz));
    const c = chests[chests.length - 1];
    if (c) c.tidal = true;
  }
  // a mast over the quarter, so it reads from the air and marks the tide
  const mast = new THREE.Mesh(new THREE.BoxGeometry(0.3, 7.6, 0.3), mat(0x6b4a2a, true));
  mast.position.set(best.x, best.y + 3.8, best.z);
  mast.castShadow = true;
  propsGroup.add(mast);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.62), GLOW.amber);
  lamp.position.set(best.x, best.y + 7.8, best.z);
  propsGroup.add(lamp);
  claimSite(best.x, best.z, 3.4);
  worldPOIs.push({ x: best.x, z: best.z, name: DROWNED_QUARTER_NAMES[theme] || 'THE DROWNED QUARTER', r: 34 });
}

function siteFreeAt(x, z, r) {
  for (let i = 0; i < worldSites.length; i++) {
    const s = worldSites[i];
    if (Math.hypot(x - s.x, z - s.z) < r + s.r + SITE_GAP) return false;
  }
  return true;
}
function claimSite(x, z, r, hx, hz) { worldSites.push({ x, z, r, hx: hx || r, hz: hz || r }); }

function rollHouseDims(rng) {
  // a town is a town: the buildings are big enough to fight through, not sheds
  return { w: 11 + Math.floor(rng() * 4) * 2, d: 10 + Math.floor(rng() * 3) * 2 };
}
function houseRadius(dims) { return Math.hypot(dims.w / 2, dims.d / 2) + 0.6; }
const APARTMENT_R = Math.hypot(13 / 2, 12 / 2) + 0.7;
const CONTAINER_R = Math.hypot(6.2 / 2, 2.7 / 2) + 0.4;

/* Chapter 2's places. The caldera's ring the summit on the flank and the ash
   flats, nine of them, each a proper town: a ring of buildings round a square
   with crates and cargo through it. The OG island's eight do the same. */
const CALDERA_POIS = [
  { x: 0, z: 96, ring: 9, spread: 42, crates: 8 },        // CALDERA RIM
  { x: 168, z: 52, ring: 8, spread: 40, crates: 7 },      // SLAG WORKS
  { x: -128, z: -128, ring: 7, spread: 38, crates: 6 },   // ASH FLATS
  { x: -176, z: 44, ring: 7, spread: 32, crates: 6 },     // BASALT SPINE
  { x: 46, z: 206, ring: 6, spread: 32, crates: 5 },      // EMBER DOCKS
  { x: 198, z: -96, ring: 6, spread: 32, crates: 5 },     // SMOKE HOLLOW
  { x: -60, z: -214, ring: 6, spread: 30, crates: 5 },    // THE KILN
  { x: 120, z: 170, ring: 7, spread: 36, crates: 6 },     // OBSIDIAN ROW
  { x: -212, z: -40, ring: 5, spread: 28, crates: 4 },    // ANVIL POINT
];
const OG_POIS = [
  { x: 0, z: 0, ring: 9, spread: 42, crates: 8 },
  { x: 150, z: 110, ring: 8, spread: 40, crates: 7 },
  { x: -140, z: 120, ring: 7, spread: 38, crates: 6 },
  { x: 90, z: -170, ring: 7, spread: 34, crates: 6 },
  { x: -150, z: -120, ring: 6, spread: 32, crates: 5 },
  { x: 0, z: -252, ring: 6, spread: 32, crates: 5 },
  { x: 252, z: 0, ring: 6, spread: 30, crates: 5 },
  { x: -250, z: 60, ring: 5, spread: 28, crates: 4 },
];
/* FORTNITE's Mini BR: three places on the three pads the height field levels.
   TILTED TOWERS is the tall one, EL CALABOZO the crowded one, SALTY SPRINGS the
   spread-out one. */
const MINI_POIS = [
  { x: 0, z: -46, ring: 8, spread: 24, crates: 7 },       // TILTED TOWERS
  { x: -62, z: 44, ring: 7, spread: 21, crates: 6 },      // EL CALABOZO
  { x: 66, z: 48, ring: 6, spread: 19, crates: 5 },       // SALTY SPRINGS
];

function populateWorld() {
  const theme = mapTheme();
  const mini = theme === 'mini';
  const shrink = isBlitz() ? 0.62 : (mini ? 0.4 : 1);
  const rng = mulberry32(theme === 'og' ? 20220914 : (mini ? 20261114 : 20260211));
  worldSites.length = 0;
  worldPOIs.length = 0;
  townSeats.length = 0;
  drownedQuarter.built = false;

  // ---- five named places, one per part of the island, each laid out
  // differently so a drop reads the moment the skyline comes up.
  const townNames = poiNamesForTheme(theme);
  const POIS = theme === 'og' ? OG_POIS : (mini ? MINI_POIS : CALDERA_POIS);
  for (let p = 0; p < POIS.length; p++) {
    const poi = POIS[p];
    const px = poi.x, pz = poi.z;
    if (terrainHeight(px, pz) < 4) continue;   // that island sank; leave the water to it
    const n = poi.ring + Math.floor(rng() * 2);
    let bigHouse = null, bigArea = 0;
    for (let j = 0; j < n; j++) {
      let ox = px, oz = pz, rad2 = 0, placed = false, dims = null;
      for (let t = 0; t < 50; t++) {
        const a = (j / n) * TAU + rng() * 0.6;
        const dist = poi.spread * (0.45 + rng() * 0.55);
        ox = px + Math.cos(a) * dist;
        oz = pz + Math.sin(a) * dist;
        dims = rollHouseDims(rng);
        rad2 = houseRadius(dims);
        if (terrainHeight(ox, oz) > 2.0 && siteFreeAt(ox, oz, rad2)) { placed = true; break; }
      }
      if (!placed) continue;
      const rot = Math.floor(rng() * 4) * (Math.PI / 2);
      const swap = Math.abs(Math.sin(rot)) > 0.5;
      siteThemeMode = theme === 'og' ? 'classic' : 'future';
      if (theme === 'og') makeClassicHouse(ox, oz, rot, rng, dims);
      else makeHouse(ox, oz, rot, rng, dims);
      // the big building is the one the town's henchmen hold
      if (dims.w * dims.d > bigArea) {
        bigArea = dims.w * dims.d;
        bigHouse = { x: ox, z: oz, rot: rot, w: dims.w, d: dims.d };
      }
      claimSite(ox, oz, rad2, swap ? dims.d / 2 : dims.w / 2, swap ? dims.w / 2 : dims.d / 2);
    }
    // crates, cargo and cover scattered through the square
    for (let j = 0; j < poi.crates; j++) {
      let ox = px, oz = pz, placed = false;
      for (let t = 0; t < 30; t++) {
        const a = rng() * TAU;
        const dist = rng() * poi.spread * 1.2;
        ox = px + Math.cos(a) * dist;
        oz = pz + Math.sin(a) * dist;
        if (terrainHeight(ox, oz) > 2.0 && siteFreeAt(ox, oz, CONTAINER_R)) { placed = true; break; }
      }
      if (!placed) continue;
      siteThemeMode = theme === 'og' ? 'classic' : 'future';
      if (theme === 'og') makeClassicCrate(ox, oz, rng);
      else makeContainer(ox, oz, rng);
      claimSite(ox, oz, CONTAINER_R);
    }
    worldPOIs.push({ x: px, z: pz, name: townNames[p] || ('ISLE ' + (p + 1)), r: mini ? 26 : 40 });
    townSeats.push({ x: px, z: pz, town: p, name: townNames[p] || ('ISLE ' + (p + 1)), house: bigHouse });
  }

  // ---- a few lone huts out on the smaller cays and sandbars
  const scatterR = mapRadius(theme);
  for (let i = 0; i < (mini ? 2 : 4); i++) {
    let x = 0, z = 0, rad2 = 0, ok = false, dims = null;
    for (let t = 0; t < 90; t++) {
      const ang = rng() * TAU;
      const dist = 40 + rng() * (scatterR - 52);
      dims = rollHouseDims(rng);
      rad2 = houseRadius(dims);
      x = Math.cos(ang) * dist; z = Math.sin(ang) * dist;
      if (terrainHeight(x, z) > 2.4 && siteFreeAt(x, z, rad2)) { ok = true; break; }
    }
    if (!ok) continue;
    const rot = Math.floor(rng() * 4) * (Math.PI / 2);
    const swap = Math.abs(Math.sin(rot)) > 0.5;
    siteThemeMode = mini ? 'classic' : (theme === 'og' ? 'classic' : 'future');
    if (theme === 'og' || mini) makeClassicHouse(x, z, rot, rng, dims);
    else makeHouse(x, z, rot, rng, dims);
    claimSite(x, z, rad2, swap ? dims.d / 2 : dims.w / 2, swap ? dims.w / 2 : dims.d / 2);
  }

  // ---- the drowned quarter: the one place the tide takes, every match
  if (!mini) buildDrownedQuarter(theme, rng);

  // trees (kept out of buildings) — fewer on the page build: every tree is four
  // draw calls, and the forest is scenery rather than anything you can use.
  // The Mini BR is a green island: a pine or a boulder every few metres, and
  // they are the wood and the brick the pickaxe takes.
  const treeTries = mini ? 130 : (PAGE_BUILD ? 110 : 200);
  for (let i = 0; i < treeTries; i++) {
    const ang = rng() * TAU;
    const rad = Math.sqrt(rng()) * (mini ? scatterR * 0.92 : 255 * shrink);
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    if (terrainHeight(x, z) < 1.6) continue;
    if (!siteFreeAt(x, z, 2.4)) continue;
    siteThemeMode = (theme === 'og' || mini) ? 'classic' : 'future';
    if (isClassicSite()) makeClassicTree(x, z, rng);
    else makeTree(x, z, rng);
  }

  // rocks
  const rockTries = mini ? 46 : (PAGE_BUILD ? 42 : 80);
  for (let i = 0; i < rockTries; i++) {
    const ang = rng() * TAU;
    const rad = Math.sqrt(rng()) * (mini ? scatterR * 0.95 : 265 * shrink);
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    if (terrainHeight(x, z) < 1.0) continue;
    if (!siteFreeAt(x, z, 1.6)) continue;
    siteThemeMode = (theme === 'og' || mini) ? 'classic' : 'future';
    if (isClassicSite()) makeClassicRock(x, z, rng);
    else makeRock(x, z, rng);
  }

  // relay beacons — charged landmarks, only on the caldera
  if (theme === 'volcanic') {
    for (let i = 0; i < 11; i++) {
      const ang = rng() * TAU;
      const rad = 45 + Math.sqrt(rng()) * 225 * shrink;
      const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
      if (terrainHeight(x, z) < 2.2) continue;
      if (!siteFreeAt(x, z, 5.4)) continue;
      siteThemeMode = 'future';
      makeBeacon(x, z, rng);
    }
  }

  if (!mini) placeCoastalProps(rng, theme);

  buildVendingMachines(rng);

  // a few open-field chests. The Mini BR is loot-dense, like Fortnite's: a
  // chest in every place and a scatter of them between.
  const fieldChests = mini ? 26 : 10;
  for (let i = 0; i < fieldChests; i++) {
    const ang = rng() * TAU;
    const rad = 30 + rng() * (mini ? scatterR * 0.6 : 190 * shrink);
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    const y = terrainHeight(x, z);
    if (y < 2) continue;
    if (!siteFreeAt(x, z, 1.6)) continue;
    addChest(x, z, y);
    claimSite(x, z, 1.2);
  }

  // Five deep chests on the sea floor, where the water is over three metres:
  // the sea took them with the coast, and they pay for the swim.
  if (!isOG() && !mini) {
    for (let i = 0, placed = 0; i < 120 && placed < 5; i++) {
      const ang = rng() * TAU;
      const rad = 45 + rng() * 215;
      const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
      const y = terrainHeight(x, z);
      if (WATER_Y - y < 3) continue;
      if (Math.hypot(x, z) > 300) continue;
      addChest(x, z, y, true);
      placed++;
    }
  }

  // FORTNITE has reboot vans too, and the Mini BR is the map it plays on
  if (isKnockMode() || isFortnite()) buildRebootVans();
  // the Sprite extraction sites are the chapter's own: not on the Mini BR
  if (!mini) buildExtractSites();

  if (typeof webArtDressWorld === 'function') webArtDressWorld();
  rebuildGrid();
  buildRenderNodes();
}

/* Collect every static prop once so the renderer only draws nearby ones. */
function buildRenderNodes() {
  renderNodes.length = 0;
  const box = new THREE.Box3();
  for (let i = 0; i < propsGroup.children.length; i++) {
    const child = propsGroup.children[i];
    box.setFromObject(child);
    const cx = (box.min.x + box.max.x) * 0.5;
    const cz = (box.min.z + box.max.z) * 0.5;
    const cy = (box.min.y + box.max.y) * 0.5;
    const r = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 0.5 + 2;
    // how much taller the box is than the sphere the view culler already has
    const ry = Math.max(0, (box.max.y - box.min.y) * 0.5 + 2 - r);
    renderNodes.push({ obj: child, cx, cz, cy, r, ry });
  }
}

function disposeTree(obj) {
  obj.traverse((o) => {
    if (o.isMesh && o.geometry) o.geometry.dispose();
  });
}

/* Extraction sites: carry a Sprite onto one and channel to bank it for good. */
const extractSites = [];
const EXTRACT_RANGE = 3.6;
const EXTRACT_TIME = 4.5;

function buildExtractSites() {
  const spots = [[126, 34], [-138, 96], [52, -132], [-72, -78], [148, 150], [-170, -150]];
  const platformMat = mat(0x28384d, true);
  const ringMat = mat(0x7fe3ff, true);
  for (let i = 0; i < spots.length; i++) {
    const x = spots[i][0], z = spots[i][1];
    const y = terrainHeight(x, z);
    if (y < 2) continue;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.2, 0.35, 16), platformMat);
    pad.position.y = 0.18;
    g.add(pad);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.09, 6, 28), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.4;
    g.add(ring);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 1.5, 9, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x7fe3ff, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide })
    );
    beam.position.y = 4.6;
    g.add(beam);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), mat(0xd6f4ff, true));
    core.position.y = 1.5;
    g.add(core);
    propsGroup.add(g);
    extractSites.push({ x, z, y, mesh: g, ring, beam, core });
  }
}

function updateExtractSites(dt) {
  for (let i = 0; i < extractSites.length; i++) {
    const s = extractSites[i];
    if (s.ring) s.ring.rotation.z += dt * 0.7;
    if (s.core) {
      s.core.rotation.y += dt * 1.2;
      s.core.position.y = 1.5 + Math.sin(state.time * 2 + i) * 0.18;
    }
    if (s.beam) s.beam.material.opacity = 0.1 + Math.sin(state.time * 2 + i) * 0.04;
  }
}

function nearestExtractSite(pos, range) {
  let best = null, bd = range || 999;
  for (let i = 0; i < extractSites.length; i++) {
    const s = extractSites[i];
    const d = Math.hypot(s.x - pos.x, s.z - pos.z);
    if (d < bd && Math.abs(s.y - pos.y) < 6) { bd = d; best = s; }
  }
  return best;
}

/* Reboot vans — the knock modes, and FORTNITE on the Mini BR. */
function buildRebootVans() {
  const miniVans = isFortnite();
  const spots = miniVans
    ? [[-4, -6], [40, 10], [-40, -8]]
    : [[80, 118], [-150, -30], [60, -160], [-96, 26], [158, -60], [-30, 190]];
  const bodyMat = mat(0x2f6f9e, true);
  const cabMat = mat(0xd8dde4, true);
  const darkMat = mat(0x1b2430, true);
  for (let s = 0; s < spots.length; s++) {
    let x = spots[s][0], z = spots[s][1];
    if (terrainHeight(x, z) < 3) { x *= 0.72; z *= 0.72; }
    // nudge vans out of any building they would clip into
    if (!siteFreeAt(x, z, 3.6)) {
      let moved = false;
      for (let k = 0; k < 14; k++) {
        const a = Math.random() * TAU;
        const dist = 6 + Math.random() * 20;
        const nx = x + Math.cos(a) * dist;
        const nz = z + Math.sin(a) * dist;
        if (terrainHeight(nx, nz) > 3 && siteFreeAt(nx, nz, 3.6)) { x = nx; z = nz; moved = true; break; }
      }
      if (!moved) continue;
    }
    claimSite(x, z, 2.8);
    const y = terrainHeight(x, z);

    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(3.6, 2.2, 2.2), bodyMat);
    body.position.y = 1.1;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.5, 2.1), cabMat);
    cab.position.set(-1.35, 1.85, 0);
    cab.castShadow = true;
    g.add(cab);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.22, 2.4), darkMat);
    roof.position.y = 2.3;
    g.add(roof);

    for (let w = 0; w < 4; w++) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 10), darkMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(w < 2 ? -1.2 : 1.2, 0.42, w % 2 === 0 ? 1.1 : -1.1);
      g.add(wheel);
    }

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.9, 1.6, 26, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x7fe3ff, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide })
    );
    beam.position.y = 14;
    g.add(beam);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.4, 32),
      new THREE.MeshBasicMaterial({ color: 0x7fe3ff, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.09;
    g.add(ring);

    g.position.set(x, y, z);
    propsGroup.add(g);
    addBox(x, y + 1.2, z, 1.9, 1.1, 1.2, body, { hp: 240, kind: 'wall' });
    rebootVans.push({ x, y, z, mesh: g });
  }
}

/* =========================================================================
   BOATS — flat, blocky hulls moored out on the water. E to get in, W/S for
   throttle, A/D to steer, sprint for the top end, E to get out. Anyone the
   bow catches takes damage read straight off how fast it was going.
   ========================================================================= */
const vehicles = [];
const VEHICLE_TOP = 25;        // m/s, about 90 km/h before the boost
const VEHICLE_BOOST = 31;
const VEHICLE_REVERSE = 9;
const VEHICLE_RAM_MIN = 6.5;   // under this the nose only bumps
const VEHICLE_HP = 900;        // the sloop's hull: the skiff and the barge carry their own
const VEHICLE_SEATS = 6;       // how many are parked for a match
/* =========================================================================
   SEASON 10 · THREE HULLS
   A light skiff, the sloop everything used to be, and a barge: the faster a
   hull goes the less it takes, so which one you find where you land matters.
   ========================================================================= */
const HULL_TIERS = {
  skiff: { name: 'SKIFF', hp: 520, top: 30, boost: 36, scale: 0.88 },
  sloop: { name: 'SLOOP', hp: 900, top: 25, boost: 31, scale: 1 },
  barge: { name: 'BARGE', hp: 1350, top: 19, boost: 24, scale: 1.16 },
};
const HULL_ROLL = ['skiff', 'skiff', 'sloop', 'sloop', 'sloop', 'barge'];

function buildVehicle() {
  const g = new THREE.Group();
  const body = mat(0x33403a, true);
  const dark = mat(0x141a18, true);
  const accent = mat(0xc2ff3d, true);
  const glass = new THREE.MeshBasicMaterial({ color: 0x8fe8ff, transparent: true, opacity: 0.7 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xe8ffd0 });

  const add = (geo, material, x, y, z, rx, ry, rz) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.set(rx || 0, ry || 0, rz || 0);
    g.add(m);
    return m;
  };

  // hull, bow and a flat deck
  add(new THREE.BoxGeometry(2.3, 0.9, 5.4), body, 0, 0.0, 0);
  add(new THREE.BoxGeometry(1.7, 0.75, 1.3), body, 0, 0.08, 2.9);
  add(new THREE.BoxGeometry(2.0, 0.12, 4.6), dark, 0, 0.42, -0.2);
  // gunwales down each side, and a stripe at the waterline
  add(new THREE.BoxGeometry(0.16, 0.42, 5.2), body, -1.12, 0.42, 0);
  add(new THREE.BoxGeometry(0.16, 0.42, 5.2), body, 1.12, 0.42, 0);
  add(new THREE.BoxGeometry(2.36, 0.12, 5.2), accent, 0, 0.24, 0);

  // console with a screen, a bench behind it
  add(new THREE.BoxGeometry(1.2, 0.5, 0.9), dark, 0, 0.72, 0.5);
  add(new THREE.BoxGeometry(1.1, 0.42, 0.1), glass, 0, 1.08, 0.9, -0.2, 0, 0);
  add(new THREE.BoxGeometry(1.7, 0.28, 0.6), body, 0, 0.58, -1.5);
  // bow lamp
  add(new THREE.BoxGeometry(0.34, 0.18, 0.1), lamp, 0, 0.5, 3.5);

  // outboard motor on the stern, with the propeller under it
  add(new THREE.BoxGeometry(0.52, 0.72, 0.5), dark, 0, 0.5, -2.95);
  const prop = new THREE.Group();
  prop.position.set(0, 0.02, -3.2);
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.58, 0.06), dark);
    blade.rotation.z = (i / 3) * Math.PI * 2;
    prop.add(blade);
  }
  g.add(prop);

  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  g.userData.wheels = [];
  g.userData.fronts = [];
  g.userData.props = [prop];
  return g;
}

function addVehicle(x, y, z, yaw, hull) {
  const tierKey = HULL_TIERS[hull] ? hull : 'sloop';
  const tier = HULL_TIERS[tierKey];
  const g = buildVehicle();
  g.scale.setScalar(tier.scale);
  dynGroup.add(g);
  g.position.set(x, y, z);
  g.rotation.set(0, yaw, 0, 'YXZ');

  // the hull bar: the same billboarded plate the gunship carried, so a car's
  // health reads from any angle and through the fight
  const bar = new THREE.Group();
  const barBack = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 0.42),
    new THREE.MeshBasicMaterial({ color: 0x0b1214, transparent: true, opacity: 0.7, depthWrite: false })
  );
  const barFill = new THREE.Mesh(
    new THREE.PlaneGeometry(3.1, 0.24),
    new THREE.MeshBasicMaterial({ color: 0xc2ff3d, transparent: true, opacity: 0.95, depthWrite: false })
  );
  barFill.position.z = 0.02;
  bar.add(barBack, barFill);
  bar.visible = false;
  bar.renderOrder = 12;
  dynGroup.add(bar);

  // the name plate above the wheel: a hull with a bot in it never reads empty
  const plateCv = document.createElement('canvas');
  plateCv.width = 256;
  plateCv.height = 72;
  const plateTex = new THREE.CanvasTexture(plateCv);
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.24),
    new THREE.MeshBasicMaterial({ map: plateTex, transparent: true, opacity: 0.96, depthWrite: false })
  );
  plate.visible = false;
  plate.renderOrder = 13;
  dynGroup.add(plate);

  const v = {
    group: g,
    hull: tierKey,
    tier,
    yaw,
    speed: 0,
    dir: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)),
    hp: tier.hp,
    maxHp: tier.hp,
    top: tier.top,
    boost: tier.boost,
    driver: null,
    rider: null,
    wheels: g.userData.wheels,
    fronts: g.userData.fronts,
    props: g.userData.props,
    bar,
    fill: barFill,
    plate,
    plateCv,
    plateTex,
    plateFor: '',
  };
  vehicles.push(v);
  return v;
}

/* The plate above a hull names the bot at the wheel, so a boat that has been
   taken reads as taken from the shore. Redrawn only when the wheel changes. */
function drawVehiclePlate(v, name) {
  const cv = v.plateCv;
  if (!cv) return;
  const c = cv.getContext('2d');
  if (!c) return;
  const w = cv.width, h = cv.height;
  c.clearRect(0, 0, w, h);
  c.fillStyle = 'rgba(6,16,26,.86)';
  c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(126,226,255,.5)';
  c.fillRect(0, 0, w, 3);
  c.textAlign = 'center';
  c.fillStyle = '#eaf3ff';
  c.font = '700 27px "Barlow Condensed", "Barlow Semi Condensed", Arial, sans-serif';
  c.fillText(String(name || '').toUpperCase().slice(0, 20), w / 2, 42);
  c.fillStyle = 'rgba(194,255,61,.92)';
  c.font = '700 16px "Barlow Condensed", "Barlow Semi Condensed", Arial, sans-serif';
  c.fillText('AT THE WHEEL', w / 2, 63);
  if (v.plateTex) v.plateTex.needsUpdate = true;
  v.plateFor = name || '';
}

/* The bar sits above the hull while the boat is occupied or hurt, and reads the
   health: lime while it holds, amber, then coral just before it goes up. */
function updateVehicleBar(v) {
  const bar = v.bar;
  if (!bar) return;
  const wheel = v.driver && v.driver !== 'player' ? v.driver : null;
  if (v.plate) {
    v.plate.visible = !!wheel;
    if (wheel) {
      const p = v.group.position;
      v.plate.position.set(p.x, p.y + 4.1, p.z);
      v.plate.quaternion.copy(camera.quaternion);
      const name = wheel.name || 'A DRIVER';
      if (v.plateFor !== name) drawVehiclePlate(v, name);
    }
  }
  bar.visible = !!v.driver || v.hp < v.maxHp;
  if (!bar.visible) return;
  const p = v.group.position;
  bar.position.set(p.x, p.y + 2.9, p.z);
  bar.quaternion.copy(camera.quaternion);
  const frac = clamp(v.hp / v.maxHp, 0, 1);
  v.fill.scale.x = Math.max(0.001, frac);
  v.fill.position.x = -(1 - frac) * 3.1 / 2;
  v.fill.material.color.setHex(frac > 0.55 ? 0xc2ff3d : frac > 0.25 ? 0xffc844 : 0xff6a4d);
}

/* Rounds stop at the body, so the hull takes them instead of whoever is behind
   it — and instead of the driver, until the boat is wrecked. */
function damageVehicle(v, amount, source, point) {
  if (!v || v.hp <= 0) return;
  v.hp -= amount;
  if (point) impactFX(point);
  else impactFX(new THREE.Vector3(v.group.position.x, v.group.position.y + 1.1, v.group.position.z));
  if (v.driver === 'player') shake(0.05);
  if (source === 'You') {
    player.damage += amount;
    if (point) damageNumber(point.clone(), Math.round(amount), { shield: true, dx: -0.2 });
    hitmarker(false, true);
    sfx('shieldHit');
  }
  if (v.hp <= 0) destroyVehicle(v, source);
}

/* Open water, well clear of the shore, and not on top of another boat. */
function vehicleSpotFree(x, z) {
  if (waterDepthAt(x, z) < 2.4) return false;
  if (terrainHeight(x, z) > -0.6) return false;
  for (let i = 0; i < vehicles.length; i++) {
    const o = vehicles[i].group.position;
    if (Math.hypot(o.x - x, o.z - z) < 26) return false;
  }
  return true;
}

function spawnVehicles(rng) {
  rng = rng || Math.random;
  vehicles.length = 0;
  // the day-one build has no boats, and a gun ladder has no room for them
  if (isOG() || isGunGame()) return;
  for (let i = 0; i < 400 && vehicles.length < VEHICLE_SEATS; i++) {
    // both islands are one landmass, so the hulls are moored in the ring of
    // open water past the shore, not between islands
    const ang = rng() * TAU;
    const rad = 285 + rng() * 58;
    const x = Math.cos(ang) * rad;
    const z = Math.sin(ang) * rad;
    if (Math.hypot(x, z) > WORLD_EDGE - 12) continue;
    if (!vehicleSpotFree(x, z)) continue;
    addVehicle(x, WATER_Y - 0.12, z, rng() * TAU, pick(HULL_ROLL));
  }
}

function nearestVehicle(pos, range) {
  let best = null, bd = range || 4.5;
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (v.driver) continue;
    const p = v.group.position;
    const d = Math.hypot(pos.x - p.x, pos.z - p.z);
    if (d < bd && Math.abs(pos.y - p.y) < 3.2) { bd = d; best = v; }
  }
  return best;
}

function boardVehicle(v) {
  if (!v || v.driver) return;
  v.driver = 'player';
  player.driving = v;
  player.dropping = false;
  player.knocked = false;
  player.onGround = false;
  player.vel.set(0, 0, 0);
  player.reloading = false;
  player.using = null;
  player.channel = null;
  player.yaw = v.yaw;
  player.pitch = clamp(player.pitch * 0.4, -0.45, 0.45);
  aimDown = false;
  buildState.active = false;
  if (player.rig) player.rig.group.visible = false;
  camRig.ready = false;
  toast('BOAT · W/S THROTTLE · A/D TO TURN · E TO GET OUT', 'sub');
}

/* A hull with a bot at the wheel, close enough to ask for a ride. */
function nearestRideBoat(pos, range) {
  let best = null, bd = range || 4.6;
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    if (!v.driver || v.driver === 'player' || v.hp <= 0) continue;
    const p = v.group.position;
    const d = Math.hypot(pos.x - p.x, pos.z - p.z);
    if (d < bd && Math.abs(pos.y - p.y) < 3.2) { bd = d; best = v; }
  }
  return best;
}

/* Ride along: the skipper keeps the wheel and you stand in the stern, hands
   free. E gets you out, and stepping off leaves the wheel where it was. */
function boardAsPassenger(v) {
  if (!v || !v.driver || v.driver === 'player') return;
  player.driving = v;
  player.rider = true;
  v.rider = 'player';
  player.dropping = false;
  player.knocked = false;
  player.onGround = false;
  player.vel.set(0, 0, 0);
  player.reloading = false;
  player.using = null;
  player.channel = null;
  player.yaw = v.yaw;
  aimDown = false;
  buildState.active = false;
  if (player.rig) player.rig.group.visible = true;
  camRig.ready = false;
  toast('RIDING ALONG · HANDS FREE · E TO GET OUT', 'sub');
}

/* A passenger stands at the stern, so the skipper's hull carries you. */
function positionRider(v) {
  const bp = v.group.position;
  player.pos.set(bp.x - Math.sin(v.yaw) * 1.7, bp.y + 0.75, bp.z - Math.cos(v.yaw) * 1.7);
  player.vel.set(0, 0, 0);
  player.yaw = v.yaw;
  player.onGround = true;
  if (player.rig) {
    player.rig.group.visible = true;
    player.rig.group.position.copy(player.pos);
    player.rig.group.rotation.y = v.yaw;
  }
}

/* Riptide: the nearest hull is put under you at spawn, because the sea is
   the map in this one. */
function riptideStart() {
  let best = null, bd = 1e9;
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    const d = Math.hypot(v.group.position.x - player.pos.x, v.group.position.z - player.pos.z);
    if (d < bd) { bd = d; best = v; }
  }
  if (!best) return;
  player.pos.set(best.group.position.x, best.group.position.y + 0.6, best.group.position.z);
  player.vel.set(0, 0, 0);
  boardVehicle(best);
}

function exitVehicle() {
  const v = player.driving;
  player.driving = null;
  player.rider = false;
  if (!v) return;
  // stepping off as a passenger leaves the skipper at the wheel
  if (v.rider === 'player') v.rider = null;
  else v.driver = null;
  v.speed *= 0.25;
  // step out on the right-hand side, and let the world push you clear
  const rx = -Math.cos(v.yaw), rz = Math.sin(v.yaw);
  player.pos.set(
    v.group.position.x + rx * 2.4,
    v.group.position.y + 0.3,
    v.group.position.z + rz * 2.4
  );
  resolveCollisions(player.pos, player.pos.y, PLAYER_R, 1.7);
  if (waterDepthAt(player.pos.x, player.pos.z) > 1.15) {
    // stepping off a boat leaves you swimming, not standing on the sea floor
    player.pos.y = waterSurfaceAt(player.pos.x, player.pos.z) - 0.35;
    player.swimming = true;
    player.onGround = false;
  } else {
    player.pos.y = groundHeightAt(player.pos.x, player.pos.z, player.pos.y + 0.5);
    player.swimming = false;
    player.onGround = true;
  }
  player.vel.set(0, 0, 0);
  player.dropping = false;
  if (player.rig) player.rig.group.visible = true;
  camRig.ready = false;
  sfx('switch');
  toast('BOAT LEFT', 'sub');
}

/* Hull physics, shared by the player at the wheel and any bot driving one. */
function stepBoat(v, dt, throttle, steer, top) {
  const pos = v.group.position;

  if (throttle > 0) v.speed += 17 * dt;
  else if (throttle < 0) v.speed -= (v.speed > 0 ? 24 : 13) * dt;
  else v.speed = lerp(v.speed, 0, 1 - Math.exp(-1.5 * dt));
  v.speed -= v.speed * 0.32 * dt;
  v.speed = clamp(v.speed, -VEHICLE_REVERSE, top);

  // the rudder only bites once the boat is moving
  const grip = clamp(Math.abs(v.speed) / 7, 0, 1);
  v.yaw += steer * 1.8 * grip * (v.speed < 0 ? -1 : 1) * dt;
  v.dir.set(Math.sin(v.yaw), 0, Math.cos(v.yaw));

  const prevX = pos.x, prevY = pos.y, prevZ = pos.z;
  const step = v.speed * dt;
  pos.x = prevX + v.dir.x * step;
  pos.z = prevZ + v.dir.z * step;

  const r = Math.hypot(pos.x, pos.z);
  if (r > WORLD_EDGE - 6) {
    const k = (WORLD_EDGE - 6) / r;
    pos.x *= k;
    pos.z *= k;
    v.speed *= 0.4;
  }
  // a boat stays off the land: the shallows are a wall
  if (terrainHeight(pos.x, pos.z) > -0.7) {
    pos.x = prevX;
    pos.z = prevZ;
    v.speed *= 0.5;
  }

  resolveCollisions(pos, prevY + 0.2, 1.5, 1.6);
  const struck = Math.hypot(pos.x - (prevX + v.dir.x * step), pos.z - (prevZ + v.dir.z * step)) > 0.06;

  const impact = Math.abs(v.speed);
  if (struck && impact > 6 && state.time >= (v.crashAt || 0)) {
    // one bill per crash: held against a wall the throttle would otherwise
    // grind the hull down frame by frame
    v.crashAt = state.time + 0.45;
    v.hp -= impact * 1.7;
    v.speed = -v.speed * 0.16;
    shake(clamp(impact / 90, 0.05, 0.3));
    sfx('crash');
    impactFX(new THREE.Vector3(pos.x + v.dir.x * 1.6, prevY + 0.8, pos.z + v.dir.z * 1.6));
  } else if (struck) {
    v.speed *= 0.2;
  }
  // it floats: the hull rides the water line, with a slow swell under it
  pos.y = waterSurfaceAt(pos.x, pos.z) - 0.12 + Math.sin(state.time * 1.4 + v.yaw * 2) * 0.07;
  v.group.rotation.set(0, v.yaw, 0, 'YXZ');

  for (let i = 0; i < v.props.length; i++) v.props[i].rotation.z += v.speed * dt * 5;

  vehicleRam(v);
  updateVehicleBar(v);
  if (v.hp <= 0) destroyVehicle(v);
}

function driveVehicle(v, dt) {
  // input.fwd / input.right carry the keyboard and the touch stick alike
  const throttle = clamp(input.fwd, -1, 1);
  const steer = -clamp(input.right, -1, 1);
  const top = (input.sprint || keyHeld('sprint')) ? (v.boost || VEHICLE_BOOST) : (v.top || VEHICLE_TOP);
  stepBoat(v, dt, throttle, steer, top);
  if (!player.driving) return;              // wrecked under us this frame
  const pos = v.group.position;
  player.yaw = v.yaw;
  player.pos.set(pos.x, pos.y + 0.9, pos.z);
  player.vel.set(0, 0, 0);
  player.onGround = true;
  player.pitch = clamp(player.pitch, -0.55, 0.45);
}

/* A bot at the wheel: point the nose at its goal and hold the throttle. */
function driveBotBoat(v, dt) {
  const b = v.driver;
  if (!b || b === 'player' || !b.alive || b.out) {
    if (b && b !== 'player') b.boat = null;
    v.driver = null;
    return;
  }
  const goal = b.goal || b.attackerPos || null;
  const dx = (goal ? goal.x : 0) - v.group.position.x;
  const dz = (goal ? goal.z : 0) - v.group.position.z;
  const want = Math.atan2(dx, dz);
  const diff = ((want - v.yaw + Math.PI) % TAU + TAU) % TAU - Math.PI;
  const steer = clamp(diff * 1.6, -1, 1);
  const throttle = Math.abs(diff) < 0.9 ? 1 : 0.3;
  stepBoat(v, dt, throttle, steer, (v.top || VEHICLE_TOP) * 0.85);
  if (!v.group.parent) { b.boat = null; return; }
  const bp = v.group.position;
  // the driver stands on the deck, not in the water the hull sits in
  b.pos.set(bp.x, bp.y + 0.9, bp.z);
  b.vel.set(0, 0, 0);
  b.yaw = v.yaw;
  if (b.rig) {
    b.rig.group.visible = true;
    b.rig.group.position.copy(b.pos);
    b.rig.group.rotation.y = v.yaw;
  }
  if (goal && Math.hypot(dx, dz) < 12) botLeaveBoat(b);
}

/* Bots swim to a free hull and take it: a rival skipper will contest one from
   further out than before, and it says so when it takes one near you. */
function botTryBoat(b) {
  if (!b || b.boss || b.boat || !b.alive || b.dropping || b.knocked) return;
  if (waterDepthAt(b.pos.x, b.pos.z) < 1.15) return;
  const v = nearestVehicle(b.pos, 15);
  if (!v || v.driver) return;
  v.driver = b;
  b.boat = v;
  b.pos.set(v.group.position.x, v.group.position.y + 0.9, v.group.position.z);
  b.vel.set(0, 0, 0);
  if (b.rig) {
    b.rig.group.visible = true;
    b.rig.group.position.copy(b.pos);
    b.rig.group.rotation.y = v.yaw;
  }
  const near = Math.hypot(v.group.position.x - player.pos.x, v.group.position.z - player.pos.z);
  if (near < 45) toast('A SKIPPER TOOK A ' + v.tier.name, 'sub');
}

function botLeaveBoat(b) {
  const v = b.boat;
  b.boat = null;
  if (!v) return;
  if (v.driver === b) v.driver = null;
  v.speed *= 0.4;
  b.pos.set(v.group.position.x, v.group.position.y + 0.4, v.group.position.z);
  b.vel.set(0, 0, 0);
  if (b.rig) {
    b.rig.group.visible = true;
    b.rig.group.position.copy(b.pos);
  }
}

/* The speed is the weapon: a click over walking pace is a shove, a full run
   down the beach is most of a health bar. One hit per target per 0.7 s, so a
   long contact does not tick a bot to death frame by frame. */
function vehicleRam(v) {
  const speed = Math.abs(v.speed);
  if (speed < VEHICLE_RAM_MIN) return;
  const pos = v.group.position;
  const who = v.driver === 'player' ? 'You' : (v.driver && v.driver.name ? v.driver.name : 'BOAT');
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.out || b.dropping) continue;
    const dx = b.pos.x - pos.x, dz = b.pos.z - pos.z;
    const d = Math.hypot(dx, dz);
    if (d > 2.6) continue;
    if (Math.abs(b.pos.y - pos.y) > 2.8) continue;
    if (state.time < (b.ramAt || 0)) continue;
    b.ramAt = state.time + 0.7;
    const dmg = clamp((speed - 4) * 3.6, 8, 96) * anomalyDamageMul();
    damageBot(b, dmg, who, false, b.pos.clone().setY(b.pos.y + 1.0), null);
    const len = Math.max(0.7, d);
    if (!b.knock) b.knock = new THREE.Vector3();
    b.knock.x += (dx / len) * speed * 0.5;
    b.knock.z += (dz / len) * speed * 0.5;
    b.hop = Math.max(b.hop || 0, 2.4);
    impactFX(b.pos.clone().setY(b.pos.y + 0.9));
    shake(clamp(speed / 120, 0.06, 0.22));
    sfx('hit');
    v.hp -= dmg * 0.3;   // the hull eats a share of every hit
  }
}

function destroyVehicle(v, source) {
  const idx = vehicles.indexOf(v);
  if (idx < 0) return;
  vehicles.splice(idx, 1);
  const pos = v.group.position.clone();
  const mine = v.driver === 'player' || v.rider === 'player';
  if (v.driver && v.driver !== 'player') {
    v.driver.boat = null;
    if (v.driver.rig) v.driver.rig.group.visible = true;
  }
  if (mine) player.driving = null;
  if (v.rider === 'player') { v.rider = null; player.rider = false; }
  if (v.group.parent) v.group.parent.remove(v.group);
  disposeTree(v.group);
  if (v.bar) {
    if (v.bar.parent) v.bar.parent.remove(v.bar);
    disposeTree(v.bar);
  }
  if (v.plate) {
    if (v.plate.parent) v.plate.parent.remove(v.plate);
    disposeTree(v.plate);
  }
  if (v.plateTex) v.plateTex.dispose();
  shockwaveFX(pos, 9);
  impactFX(pos);
  // a hull blowing up across the island is not your kill: only your own blast
  // shakes the frame and plays the death sting at full voice
  if (mine) {
    shake(0.45);
    sfx('death');
  } else {
    sfxBodyfall(pos);
  }
  const who = source || (mine ? 'You' : 'Vehicle');
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.out || b.dropping) continue;
    const d = Math.hypot(b.pos.x - pos.x, b.pos.z - pos.z);
    if (d > 6.5) continue;
    damageBot(b, 55 * (1 - d / 6.5) * anomalyDamageMul(), who, false, b.pos.clone(), null);
  }
  if (!mine) return;
  player.pos.set(pos.x, pos.y + 0.4, pos.z);
  player.vel.set(0, 0, 0);
  player.onGround = false;
  if (player.rig) player.rig.group.visible = true;
  camRig.ready = false;
  toast('BOAT WRECKED', 'sub');
  hurtPlayer(34, 'Explosion', false, pos);
}

function updateVehicles(dt) {
  for (let i = vehicles.length - 1; i >= 0; i--) {
    const v = vehicles[i];
    if (!v) continue;
    if (v.driver === 'player') {
      driveVehicle(v, dt);   // may wreck the boat and drop it from the list
      continue;
    }
    if (v.driver) {          // a bot at the wheel
      driveBotBoat(v, dt);
      if (v.rider === 'player' && player.rider && player.driving === v) positionRider(v);
      continue;
    }
    v.speed = lerp(v.speed, 0, 1 - Math.exp(-2.4 * dt));
    applyBoatCurrent(v, dt);
    for (let w = 0; w < v.props.length; w++) v.props[w].rotation.z += v.speed * dt * 5;
    vehicleRam(v);
    updateVehicleBar(v);
  }
}

/* Chase camera: straight behind the tailgate, so the nose points where you aim
   and the lens widens with the throttle. */
function updateVehicleCamera(dt) {
  const v = player.driving;
  if (!v) return;
  const pitch = clamp(player.pitch * 0.6, -0.5, 0.4);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const fwd = new THREE.Vector3(Math.sin(v.yaw) * cp, sp, Math.cos(v.yaw) * cp);
  const base = v.group.position.clone();
  base.y += 2.0;
  const want = base.clone().addScaledVector(fwd, -9.5);
  const floorY = Math.max(terrainHeight(want.x, want.z), TERRAIN_FLOOR) + 2.2;
  if (want.y < floorY) want.y = floorY;
  if (!camRig.ready) { camRig.pos.copy(want); camRig.ready = true; }
  else camRig.pos.lerp(want, 1 - Math.exp(-9 * dt));
  camera.position.copy(camRig.pos);
  camera.lookAt(base.addScaledVector(fwd, 24));
  camFov = lerp(camFov, 74 + clamp(Math.abs(v.speed) / VEHICLE_BOOST, 0, 1) * 8, 1 - Math.exp(-5 * dt));
  if (Math.abs(camera.fov - camFov) > 0.01) {
    camera.fov = camFov;
    camera.updateProjectionMatrix();
  }
  scopeAmount = 0;
}

/* =========================================================================
   BATTLE BUS — every drop match opens in a pre-game lobby while the rest of
   the board loads, then a bus floats in from one edge of the island and
   crosses to the other. The doors stay shut for the first few seconds, then
   Space gets you out wherever you like; the end of the line throws everyone
   off. The bus is scenery you ride: it is not a target and has no health, so
   nothing can bring it down.
   ========================================================================= */
const STAGE_TIME = 12;      // seconds in the pre-game lobby
const BUS_LOCK = 3;         // doors stay shut this long after the ride starts
const BUS_SPEED = 32;       // m/s along the line
const BUS_ALT = 118;
let bus = null;

/* Three authored lines, picked in the lobby: the bus crosses the island on
   the line you asked for instead of one drawn at random. An empty choice
   keeps the old random crossing. */
const BUS_ROUTES = [
  { id: 'north', name: 'NORTHERN LINE', ang: 0.35, off: 62 },
  { id: 'east', name: 'EASTERN LINE', ang: 1.95, off: -74 },
  { id: 'south', name: 'SOUTHERN LINE', ang: 3.72, off: 26 },
];
let busRoute = null;

function setBusRoute(id) {
  busRoute = null;
  for (let i = 0; i < BUS_ROUTES.length; i++) {
    if (BUS_ROUTES[i].id === id) busRoute = BUS_ROUTES[i];
  }
  const chips = document.querySelectorAll('#routeRow .routeChip');
  for (let i = 0; i < chips.length; i++) {
    const on = (chips[i].dataset.route || '') === (busRoute ? busRoute.id : '');
    chips[i].classList.toggle('on', on);
  }
  const row = document.getElementById('routeRow');
  if (row) row.classList.toggle('hide', !usesBus());
}

/* One listener for the whole strip: the chips are drawn in the markup, so a
   single delegated handler covers every one of them. */
const routeRowEl = document.getElementById('routeRow');
if (routeRowEl) {
  routeRowEl.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('.routeChip') : null;
    if (!btn) return;
    setBusRoute(btn.dataset.route || '');
    sfx('switch');
    toast(busRoute ? 'BUS LINE · ' + busRoute.name : 'BUS LINE · ANY LINE', 'sub');
  });
}

function buildBus() {
  const g = new THREE.Group();
  const body = mat(0x2a6f9e, true);
  const dark = mat(0x14202c, true);
  const accent = mat(0xc2ff3d, true);
  const glass = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.72 });
  const lamp = new THREE.MeshBasicMaterial({ color: 0xe8ffd0 });

  const add = (geo, material, x, y, z, rx, ry, rz) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.set(rx || 0, ry || 0, rz || 0);
    g.add(m);
    return m;
  };

  // the bus: chassis, roof, a window band down each side, glass at the front
  add(new THREE.BoxGeometry(3.2, 2.0, 8.6), body, 0, 0.4, 0);
  add(new THREE.BoxGeometry(3.0, 0.34, 8.2), body, 0, 1.55, 0);
  add(new THREE.BoxGeometry(3.06, 0.62, 7.0), glass, 0, 0.85, -0.2);
  add(new THREE.BoxGeometry(2.8, 0.9, 0.14), glass, 0, 0.95, 4.28);
  add(new THREE.BoxGeometry(3.4, 0.3, 0.4), accent, 0, 0.06, 4.4);
  add(new THREE.BoxGeometry(0.4, 0.24, 0.1), lamp, -1.0, 0.34, 4.32);
  add(new THREE.BoxGeometry(0.4, 0.24, 0.1), lamp, 1.0, 0.34, 4.32);

  // wheels, tucked under the chassis
  for (const sx of [-1, 1]) {
    for (const sz of [1.9, -2.6]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.42, 12), dark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx * 1.55, -0.5, sz);
      g.add(wheel);
    }
  }

  // the balloon it hangs from, and the ropes that hold it
  const balloon = new THREE.Mesh(new THREE.SphereGeometry(4.4, 14, 10), accent);
  balloon.position.set(0, 11.5, 0);
  balloon.scale.set(1, 0.82, 1);
  g.add(balloon);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.0, 1.4), dark);
  cap.position.set(0, 7.2, 0);
  g.add(cap);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      add(new THREE.BoxGeometry(0.1, 5.8, 0.1), dark, sx * 1.3, 4.4, sz * 3.4);
    }
  }

  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return g;
}

/* The lobby: everybody stands on the island and waits for the board to fill.
   Bots hover out of sight until the bus opens. */
function beginStaging() {
  state.phase = 'staging';
  state.stageEnd = state.time + STAGE_TIME;
  // the lobby stands on the island's flank, not down in the crater
  const ang = Math.random() * TAU;
  const rad = 108 + Math.random() * 34;
  player.pos.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
  player.pos.y = Math.max(terrainHeight(player.pos.x, player.pos.z), TERRAIN_FLOOR) + 0.12;
  player.dropping = false;
  player.onGround = true;
  player.knocked = false;
  player.vel.set(0, 0, 0);
  player.yaw = Math.random() * TAU;
  player.pitch = -0.05;
  if (player.rig) {
    player.rig.group.position.copy(player.pos);
    player.rig.group.visible = true;
  }
  // The lobby is a yard, not a queue: everyone stands about on the ground in
  // front of you, alive and shootable, with the bots' brains switched off until
  // the bus opens.
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (b.boss || b.hench) continue;        // a boss holds its own ground; henchmen their town
    const a = (i / Math.max(1, bots.length)) * TAU + rand(-0.25, 0.25);
    const d = rand(7, 24);
    b.pos.set(player.pos.x + Math.cos(a) * d, 0, player.pos.z + Math.sin(a) * d);
    b.pos.y = Math.max(terrainHeight(b.pos.x, b.pos.z), TERRAIN_FLOOR) + 0.12;
    b.vel.set(0, 0, 0);
    b.dropping = false;
    b.alive = true;
    b.out = false;
    b.knocked = false;
    b.bleed = 0;
    b.reviveT = 0;
    b.lobbyHp = b.hp;                       // put back when the bus opens
    b.yaw = Math.atan2(player.pos.x - b.pos.x, player.pos.z - b.pos.z);
    if (b.rig) {
      b.rig.group.position.copy(b.pos);
      b.rig.group.rotation.y = b.yaw;
      b.rig.group.visible = true;
    }
  }
  camRig.ready = false;
  toast('PRE-GAME LOBBY', 'WAITING FOR THE LOBBY TO FILL');
  sfx('unlock');
}

/* The bus picks a line at random: it enters from one edge of the island, is
   offset a little either way so the crossing differs every match, and leaves
   out of the far side. Bots ride it too and peel off at their own point. */
function startBus() {
  // a line picked in the lobby, or the old crossing drawn at random
  const ang = busRoute ? busRoute.ang + rand(-0.1, 0.1) : Math.random() * TAU;
  const miniBus = isFortnite();
  const off = busRoute ? busRoute.off + rand(-16, 16) : rand(-110, 110) * (miniBus ? 0.45 : 1);
  const nx = -Math.sin(ang), nz = Math.cos(ang);
  // the bus crosses the island it is flying over: the Mini BR is a quarter the
  // span, so its line is too
  const R = miniBus ? 164 : 360;
  const sx = -Math.cos(ang) * R + nx * off;
  const sz = -Math.sin(ang) * R + nz * off;
  const ex = Math.cos(ang) * R + nx * off;
  const ez = Math.sin(ang) * R + nz * off;

  const g = buildBus();
  dynGroup.add(g);
  g.position.set(sx, BUS_ALT, sz);
  const dir = new THREE.Vector3(Math.cos(ang), 0, Math.sin(ang));
  g.rotation.set(0, Math.atan2(dir.x, dir.z), 0, 'YXZ');

  bus = {
    group: g,
    dir,
    start: new THREE.Vector3(sx, BUS_ALT, sz),
    speed: BUS_SPEED,
    len: Math.hypot(ex - sx, ez - sz),
    travelled: 0,
    lockEnd: state.time + BUS_LOCK,
    t: 0,
  };

  state.phase = 'bus';
  player.inBus = true;
  player.dropping = false;
  player.onGround = false;
  player.knocked = false;
  player.vel.set(0, 0, 0);
  player.pos.copy(g.position);
  player.pitch = clamp(player.pitch, -0.7, 0.45);
  aimDown = false;
  buildState.active = false;
  if (player.rig) player.rig.group.visible = false;
  camRig.ready = false;

  // practice in the lobby does not cost you the match's ammo
  const held = currentItem();
  if (held && held.kind === 'weapon') {
    held.mag = WEAPONS[held.type].mag;
    const ammoType = WEAPONS[held.type].ammo;
    player.ammo[ammoType] = Math.max(player.ammo[ammoType] || 0, 90);
    refreshHotbar();
  }

  const ride = bus.len / bus.speed;
  const n = Math.max(1, bots.length);
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (b.boss || b.hench) continue;        // bosses and henchmen stay out on the islands
    // One at a time, laddered down the run: nobody rides next to anybody else,
    // and nobody is seen in the bus — they drop out of the back when it is
    // their turn.
    const slot = (i + 0.5) / n;
    b.releaseAt = state.time + BUS_LOCK + (0.16 + slot * 0.8) * ride + rand(-0.3, 0.3);
    // a lobby's worth of practice shots does not follow them into the match
    if (b.lobbyHp) b.hp = b.lobbyHp;
    b.lobbyHp = 0;
    b.shield = 0;
    b.dropping = true;
    b.vel.set(0, 0, 0);
    b.pos.copy(g.position);
    if (b.rig) b.rig.group.visible = false;
  }

  toast('BATTLE BUS', 'SPACE TO JUMP · EVERYONE OFF AT THE END OF THE LINE');
}

function leaveBus(auto) {
  if (!bus || !player.inBus) return;
  const p = bus.group.position;
  player.inBus = false;
  player.pos.set(p.x, p.y - 0.6, p.z);
  player.dropping = true;
  player.glider = false;
  player.onGround = false;
  player.vel.set(bus.dir.x * 8, -4, bus.dir.z * 8);
  if (player.rig) {
    player.rig.group.visible = true;
    player.rig.group.position.copy(player.pos);
  }
  camRig.ready = false;
  aimDown = false;
  input.jump = false;
  state.phase = 'drop';
  /* A landing spot picked from the bus map: the dive is steered at it and the
     camera already looks that way the moment you jump. No marker, old drop. */
  if (!auto && landMark) {
    const lx = landMark.x - p.x, lz = landMark.z - p.z;
    if (Math.hypot(lx, lz) > 5) {
      player.yaw = Math.atan2(lx, lz);
      player.diveMark = { x: landMark.x, z: landMark.z };
    }
  }
  toast(auto ? 'END OF THE LINE · EVERYONE OFF' : 'JUMPED', 'sub');
  sfx('land');
}

/* A bot's turn comes: it drops out of the back of the bus already falling.
   Riders are not drawn while they wait, so the bus never shows a crowd. */
function dropBotFromBus(b) {
  if (!bus) {
    b.releaseAt = undefined;
    b.dropping = true;
    if (b.rig) b.rig.group.visible = true;
    return;
  }
  const p = bus.group.position;
  const d = bus.dir;
  b.pos.set(p.x - d.x * 5.6, p.y - 1.4, p.z - d.z * 5.6);
  b.vel.set(d.x * 6, -2, d.z * 6);
  b.dropping = true;
  b.releaseAt = undefined;
  if (b.rig) {
    b.rig.group.visible = true;
    b.rig.group.position.copy(b.pos);
  }
}

function endBus() {
  if (!bus) return;
  // anyone whose stop never came falls out where the bus ended up
  for (let i = 0; i < bots.length; i++) {
    if (bots[i].releaseAt !== undefined) dropBotFromBus(bots[i]);
  }
  if (bus.group.parent) bus.group.parent.remove(bus.group);
  disposeTree(bus.group);
  bus = null;
  for (let i = 0; i < bots.length; i++) bots[i].releaseAt = undefined;
}

function updateBus(dt) {
  if (!bus) return;
  bus.t += dt;
  bus.travelled = Math.min(bus.len, bus.travelled + bus.speed * dt);
  const p = bus.group.position;
  p.copy(bus.start).addScaledVector(bus.dir, bus.travelled);
  p.y = bus.start.y + Math.sin(bus.t * 0.8) * 1.2;
  bus.group.rotation.z = Math.sin(bus.t * 0.5) * 0.02;

  if (player.inBus) {
    player.pos.set(p.x, p.y - 0.4, p.z);
    player.vel.set(0, 0, 0);
  }
  // the riders are not drawn: each one is dropped out of the back when their
  // turn comes, one at a time down the length of the run
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (b.releaseAt === undefined) continue;
    if (state.time < b.releaseAt) {
      if (b.rig) b.rig.group.visible = false;
      continue;
    }
    dropBotFromBus(b);
  }

  if (player.inBus) {
    if (state.time >= bus.lockEnd && input.jump) leaveBus(false);
    else if (bus.travelled >= bus.len) leaveBus(true);
  }
  if (bus && bus.travelled >= bus.len && !player.inBus) endBus();
}

function updateBusCamera(dt) {
  if (!bus) return;
  const yaw = player.yaw;
  const pitch = clamp(player.pitch, -0.9, 0.45);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const look = new THREE.Vector3(Math.sin(yaw) * cp, sp, Math.cos(yaw) * cp);
  const p = bus.group.position;
  const want = new THREE.Vector3(p.x, p.y + 3.2, p.z).addScaledVector(look, -16);
  if (!camRig.ready) { camRig.pos.copy(want); camRig.ready = true; }
  else camRig.pos.lerp(want, 1 - Math.exp(-10 * dt));
  camera.position.copy(camRig.pos);
  camera.lookAt(p.x + look.x * 40, p.y + 3.2 + look.y * 40, p.z + look.z * 40);
  camFov = lerp(camFov, 80, 1 - Math.exp(-5 * dt));
  if (Math.abs(camera.fov - camFov) > 0.01) {
    camera.fov = camFov;
    camera.updateProjectionMatrix();
  }
  scopeAmount = 0;
}

function clearGroup(g) {
  while (g.children.length) {
    const c = g.children.pop();
    disposeTree(c);
  }
}

function clearWorld() {
  clearGroup(propsGroup);
  clearGroup(buildGroup);
  clearGroup(dynGroup);
  clearGroup(fxGroup);
  colliders.length = 0;
  ramps.length = 0;
  chests.length = 0;
  builds.length = 0;
  grid.clear();
  fx.length = 0;
  corpses.length = 0;
  renderNodes.length = 0;
  bubbles.length = 0;
  mists.length = 0;
  rebootVans.length = 0;
  extractSites.length = 0;
  vehicles.length = 0;
  player.driving = null;
  player.inBus = false;
  endBus();
  state.stageEnd = 0;
  endAnomaly();
  clearLoot();
  clearDamageNumbers();
}

