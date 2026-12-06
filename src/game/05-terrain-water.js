/* =========================================================================
   TERRAIN + WATER
   ========================================================================= */
const COLOR = {
  sandWet: new THREE.Color(0x2c4a4c),
  sand: new THREE.Color(0x52706b),
  grassA: new THREE.Color(0x1f4b45),
  grassB: new THREE.Color(0x2d6b57),
  grassC: new THREE.Color(0x17393a),
  rock: new THREE.Color(0x39454f),
  snow: new THREE.Color(0xa8dcd6),
};

/* The old island's palette: sand, living grass and grey stone. */
const CLASSIC_COLOR = {
  sandWet: new THREE.Color(0x9aa887),
  sand: new THREE.Color(0xe0d2a6),
  grassA: new THREE.Color(0x5b9e43),
  grassB: new THREE.Color(0x7cc457),
  grassC: new THREE.Color(0x3d7833),
  rock: new THREE.Color(0x8a877c),
  snow: new THREE.Color(0xf1f7f8),
};

/* Season 7's island: bleached sand over turquoise shallows, jungle greens and
   warm grey stone. It replaces the charged basin outright. */
const PIRATE_COLOR = {
  sandWet: new THREE.Color(0xc6b98d),
  sand: new THREE.Color(0xefe4bb),
  grassA: new THREE.Color(0x4f9243),
  grassB: new THREE.Color(0x76bc58),
  grassC: new THREE.Color(0x2e6b35),
  rock: new THREE.Color(0x8f8a76),
  snow: new THREE.Color(0xf2ecd8),
};

/* Which island a mode gets: the season ships the pirate coast, Reload keeps the
   old overgrown island, and Blitz drops into a mix of both. */
function mapTheme() {
  if (isBlitz()) return 'mix';
  if (isOG()) return 'classic';
  if (isReload() || isReloadDuos() || isRankedReload()) return 'classic';
  return 'pirate';
}

let siteThemeMode = 'future';
function isClassicSite() { return siteThemeMode === 'classic'; }
function isPirateSite() { return siteThemeMode === 'pirate'; }

/* One gun runs on heat instead of a magazine: the minigun. It never reloads —
   the trigger heats the cells until they lock, and R vents a whole bank in one
   second. Every other gun loads cartridges and draws on the reserve ammo. */
const HEAT_WEAPONS = new Set(['minigun']);

function weaponUsesAmmo(it) {
  return !!(it && it.kind === 'weapon' && !HEAT_WEAPONS.has(it.type));
}

/* Ammo is back in every mode. The energy guns run on heat, but a power-hour
   release can put a cartridge gun in the pools at any time, so the boxes always
   exist — just at a lower share in an all-heat lobby, where they would otherwise
   crowd out the guns you actually fire. */
function modeHasAmmoWeapons() {
  return true;
}

function ammoDropChance() {
  if (mapTheme() !== 'future') return 0.18;
  const ammoGunInPlay = WEAPON_FLAGS.extra.some((t) => !HEAT_WEAPONS.has(t)) ||
    WEAPON_FLAGS.starting.some((t) => !HEAT_WEAPONS.has(t));
  return ammoGunInPlay ? 0.18 : 0.08;
}

let waterMesh = null;
let terrainMesh = null;

function buildTerrain() {
  const segs = COARSE ? 140 : 200;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colorsFuture = new Float32Array(pos.count * 3);
  const colorsClassic = new Float32Array(pos.count * 3);
  const colorsPirate = new Float32Array(pos.count * 3);
  const colorsMix = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const cc = new THREE.Color();
  const cp = new THREE.Color();

  const samplePalette = (pal, h, slope, n, out) => {
    if (h < 0.6) out.copy(pal.sandWet).lerp(pal.sand, clamp(h / 0.6 + 0.35, 0, 1));
    else if (h < 2.2) out.copy(pal.sand).lerp(pal.grassA, clamp((h - 0.6) / 1.6, 0, 1));
    else if (h > 34) out.copy(pal.rock).lerp(pal.snow, clamp((h - 34) / 14, 0, 1));
    else out.copy(pal.grassA).lerp(pal.grassB, n).lerp(pal.grassC, clamp((slope - 0.5) * 0.8, 0, 0.5));
    if (slope > 0.9 && h > 1.4) out.lerp(pal.rock, clamp((slope - 0.9) * 0.9, 0, 0.8));
  };

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const h = terrainHeight(x, z);
    pos.setY(i, h);

    const slope = Math.hypot(terrainHeight(x + 2.4, z) - h, terrainHeight(x, z + 2.4) - h) / 2.4;
    const n = fbm(x * 0.02 + 5, z * 0.02 - 2, 2);

    samplePalette(COLOR, h, slope, n, c);
    samplePalette(CLASSIC_COLOR, h, slope, n, cc);
    samplePalette(PIRATE_COLOR, h, slope, n, cp);

    colorsFuture[i * 3] = c.r; colorsFuture[i * 3 + 1] = c.g; colorsFuture[i * 3 + 2] = c.b;
    colorsClassic[i * 3] = cc.r; colorsClassic[i * 3 + 1] = cc.g; colorsClassic[i * 3 + 2] = cc.b;
    colorsPirate[i * 3] = cp.r; colorsPirate[i * 3 + 1] = cp.g; colorsPirate[i * 3 + 2] = cp.b;

    // A patchwork blend: the west side keeps the old island's colours, the
    // east side runs tropical, with a wavy border between them.
    const futureSide = Math.sin(x * 0.021) + Math.cos(z * 0.017) > 0;
    const mc = futureSide ? cp : cc;
    colorsMix[i * 3] = mc.r; colorsMix[i * 3 + 1] = mc.g; colorsMix[i * 3 + 2] = mc.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colorsFuture, 3));
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.receiveShadow = true;
  mesh.userData.terrainColors = { future: colorsFuture, classic: colorsClassic, pirate: colorsPirate, mix: colorsMix };
  terrainMesh = mesh;
  terrainGroup.add(mesh);

  const seabed = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_SIZE * 3, WORLD_SIZE * 3),
    mat(0x0a242c)
  );
  seabed.rotation.x = -Math.PI / 2;
  seabed.position.y = -36;
  terrainGroup.add(seabed);

  waterMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(WORLD_SIZE * 3, WORLD_SIZE * 3, 1, 1),
    new THREE.MeshLambertMaterial({ color: 0x11606e, transparent: true, opacity: 0.88 })
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = WATER_Y;
  terrainGroup.add(waterMesh);
}
buildTerrain();

/* Swap the island's palette without rebuilding the geometry. */
function paintTerrain(theme) {
  if (!terrainMesh) return;
  const palettes = terrainMesh.geometry.userData.terrainColors;
  if (!palettes) return;
  const arr = palettes[theme] || palettes.future;
  const attr = terrainMesh.geometry.getAttribute('color');
  attr.array.set(arr);
  attr.needsUpdate = true;

  if (theme === 'classic') {
    scene.fog.color.setHex(0xcfe3f2);
    if (waterMesh) waterMesh.material.color.setHex(0x2f7fa3);
    if (hemi) { hemi.color.setHex(0xffffff); hemi.groundColor.setHex(0x5b7a45); }
    if (sun) sun.color.setHex(0xfff4d8);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x5d9bd6);
      skyMat.uniforms.uHor.value.setHex(0xcfe3f2);
      skyMat.uniforms.uLow.value.setHex(0x9fb9c8);
    }
  } else if (theme === 'mix') {
    scene.fog.color.setHex(0x8fc9c9);
    if (waterMesh) waterMesh.material.color.setHex(0x1c6f80);
    if (hemi) { hemi.color.setHex(0xd9f5f0); hemi.groundColor.setHex(0x3d6156); }
    if (sun) sun.color.setHex(0xeaf7ff);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x2b6b8f);
      skyMat.uniforms.uHor.value.setHex(0x8fc9c9);
      skyMat.uniforms.uLow.value.setHex(0x4f7f84);
    }
  } else if (theme === 'pirate') {
    scene.fog.color.setHex(0xd2e8ef);
    if (waterMesh) waterMesh.material.color.setHex(0x2ba7b8);
    if (hemi) { hemi.color.setHex(0xffffff); hemi.groundColor.setHex(0x4c7a3a); }
    if (sun) sun.color.setHex(0xfff3d6);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x2f8ad0);
      skyMat.uniforms.uHor.value.setHex(0xd2e8ef);
      skyMat.uniforms.uLow.value.setHex(0x9dc6cf);
    }
  } else {
    scene.fog.color.setHex(0x1b3c42);
    if (waterMesh) waterMesh.material.color.setHex(0x11606e);
    if (hemi) { hemi.color.setHex(0x9ff2ff); hemi.groundColor.setHex(0x14312e); }
    if (sun) sun.color.setHex(0xd6f7ff);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x050e1f);
      skyMat.uniforms.uHor.value.setHex(0x175c61);
      skyMat.uniforms.uLow.value.setHex(0x0d263f);
    }
  }
}

