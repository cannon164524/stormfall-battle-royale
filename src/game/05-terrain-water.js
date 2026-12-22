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

/* Chapter 2's palette: black sand at the waterline, ash on the flats, basalt on
   the ridges, and the scorched ochre of the rim standing in for snow. */
const VOLCANIC_COLOR = {
  sandWet: new THREE.Color(0x191817),
  sand: new THREE.Color(0x2c2825),
  grassA: new THREE.Color(0x3b3733),
  grassB: new THREE.Color(0x4d453b),
  grassC: new THREE.Color(0x24242a),
  rock: new THREE.Color(0x3a383c),
  snow: new THREE.Color(0x8a6641),
};

/* FORTNITE's island: green grass, pale sand and grey stone under a bright blue
   sky. It is the one map that is not one of the chapter's own. */
const MINI_COLOR = {
  sandWet: new THREE.Color(0xd8c9a0),
  sand: new THREE.Color(0xefe4bb),
  grassA: new THREE.Color(0x5aa846),
  grassB: new THREE.Color(0x7cc457),
  grassC: new THREE.Color(0x3f8a37),
  rock: new THREE.Color(0x8a877c),
  snow: new THREE.Color(0xf1f7f8),
};

/* Which island a mode gets: the caldera is the chapter's map, the Reload modes
   went back to the day-one island they were painted for, and FORTNITE plays on
   the Mini BR — its own small green island. */
function mapTheme() {
  if (isOG()) return 'og';
  if (isReload() || isReloadDuos()) return 'og';
  if (isFortnite()) return 'mini';
  return 'volcanic';
}

let siteThemeMode = 'future';
function isClassicSite() { return siteThemeMode === 'classic'; }
function isPirateSite() { return siteThemeMode === 'pirate'; }

/* One gun runs on heat instead of a magazine: the minigun. It never reloads —
   the trigger heats the cells until they lock, and R vents a whole bank in one
   second. Every other gun loads cartridges and draws on the reserve ammo.
   The Volcanic Minigun is its own kind: no magazine and no heat, it only spins
   up, so it is listed beside the heat guns and never draws a reserve. */
const HEAT_WEAPONS = new Set(['minigun']);
const SPIN_WEAPONS = new Set(['vulcanminigun']);

function weaponUsesAmmo(it) {
  if (!it || it.kind !== 'weapon') return false;
  if (HEAT_WEAPONS.has(it.type) || SPIN_WEAPONS.has(it.type)) return false;
  const w = WEAPONS[it.type];
  return !(w && w.melee);
}

/* Ammo is back in every mode. The energy guns run on heat, but a power-hour
   release can put a cartridge gun in the pools at any time, so the boxes always
   exist — just at a lower share in an all-heat lobby, where they would otherwise
   crowd out the guns you actually fire. */
function modeHasAmmoWeapons() {
  return true;
}

function ammoDropChance() {
  return 0.18;
}

let waterMesh = null;
let terrainMesh = null;
let seabedMesh = null;
let lavaMesh = null;
let lavaTex = null;

/* The lava standing in the vent at the summit: a pool set into the top of the
   mountain, not a crater. It scrolls and pulses, and burns whoever stands in
   it. */
const LAVA_Y = 67.98;
const LAVA_R = 30;
const LAVA_TICK = 6;          // damage per half second in the lava
/* 1 on the caldera, 0 on the OG island: the splat shader blends its weights
   with this, so one island material paints both maps. */
const splatMap = { value: 1 };

function buildLava() {
  if (lavaMesh) return;
  lavaMesh = new THREE.Mesh(
    new THREE.CircleGeometry(LAVA_R, 64),
    new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0.96 })
  );
  lavaMesh.rotation.x = -Math.PI / 2;
  lavaMesh.position.y = LAVA_Y;
  terrainGroup.add(lavaMesh);
}

/* The one island mesh. Heights and colours are filled per map, so switching
   between the caldera and the OG island rebuilds the same buffer instead of
   leaking a geometry every match. */
function buildTerrain(map) {
  activeMap = mapOf(map);
  splatMap.value = activeMap === 'volcanic' ? 1 : 0;
  // the page build draws a lighter grid: a third less vertices in the one mesh
  // that is always on screen. The Mini BR is a quarter the size, so it takes a
  // smaller grid and its own span: the same vertices buy a finer island.
  const mini = activeMap === 'mini';
  const segs = mini ? (PAGE_BUILD ? 96 : 140) : (PAGE_BUILD ? 128 : (COARSE ? 140 : 200));
  if (!terrainMesh) {
    const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segs, segs);
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.receiveShadow = true;
    terrainMesh = mesh;
    terrainGroup.add(mesh);
  }
  const geo = terrainMesh.geometry;
  const pos = geo.attributes.position;
  // The Mini BR is a quarter-size island drawn on the same vertex grid: the
  // plane is scaled down for it and back up for the chapter's maps, so the same
  // buffer serves both at the resolution each is played at.
  if (activeMap === 'mini' && !geo.userData.miniScaled) {
    geo.userData.miniScaled = true;
    geo.scale(0.44, 1, 0.44);
  } else if (activeMap !== 'mini' && geo.userData.miniScaled) {
    geo.userData.miniScaled = false;
    geo.scale(1 / 0.44, 1, 1 / 0.44);
  }
  if (!geo.userData.terrainColors) {
    geo.userData.terrainColors = {
      volcanic: new Float32Array(pos.count * 3),
      classic: new Float32Array(pos.count * 3),
      pirate: new Float32Array(pos.count * 3),
      mini: new Float32Array(pos.count * 3),
      mix: new Float32Array(pos.count * 3),
    };
    geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3));
  }
  const colors = geo.userData.terrainColors;
  const c = new THREE.Color();
  const cc = new THREE.Color();
  const cp = new THREE.Color();
  const cm = new THREE.Color();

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

    samplePalette(VOLCANIC_COLOR, h, slope, n, c);
    samplePalette(CLASSIC_COLOR, h, slope, n, cc);
    samplePalette(PIRATE_COLOR, h, slope, n, cp);
    samplePalette(MINI_COLOR, h, slope, n, cm);

    colors.volcanic[i * 3] = c.r; colors.volcanic[i * 3 + 1] = c.g; colors.volcanic[i * 3 + 2] = c.b;
    colors.classic[i * 3] = cc.r; colors.classic[i * 3 + 1] = cc.g; colors.classic[i * 3 + 2] = cc.b;
    colors.pirate[i * 3] = cp.r; colors.pirate[i * 3 + 1] = cp.g; colors.pirate[i * 3 + 2] = cp.b;
    colors.mini[i * 3] = cm.r; colors.mini[i * 3 + 1] = cm.g; colors.mini[i * 3 + 2] = cm.b;

    // A patchwork blend: the west side keeps the old island's colours, the
    // east side runs tropical, with a wavy border between them.
    const futureSide = Math.sin(x * 0.021) + Math.cos(z * 0.017) > 0;
    const mc = futureSide ? cp : cc;
    colors.mix[i * 3] = mc.r; colors.mix[i * 3 + 1] = mc.g; colors.mix[i * 3 + 2] = mc.b;
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  /* The seabed is a plane bigger than the whole world sitting under the water:
     on the page build the sea is opaque, so nothing under it is ever seen and
     the plane is not built at all. */
  if (!seabedMesh && !PAGE_BUILD) {
    seabedMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(WORLD_SIZE * 3, WORLD_SIZE * 3),
      mat(0x0a242c)
    );
    seabedMesh.rotation.x = -Math.PI / 2;
    seabedMesh.position.y = -36;
    terrainGroup.add(seabedMesh);
  }

  if (!waterMesh) {
    // A ring, not a sheet: the caldera is dry inside its rim, so the sea has to
    // stop at the crater instead of covering the lava with a lake.
    /* The page build's sea is opaque and half the segments: no transparent
       blend across half the screen, and no seabed drawn underneath it. */
    const waterOpts = PAGE_BUILD
      ? { color: 0x11606e }
      : { color: 0x11606e, transparent: true, opacity: 0.88 };
    waterMesh = new THREE.Mesh(
      new THREE.RingGeometry(82, WORLD_SIZE * 1.6, PAGE_BUILD ? 48 : 96, 1),
      new THREE.MeshLambertMaterial(waterOpts)
    );
    waterMesh.rotation.x = -Math.PI / 2;
    waterMesh.position.y = WATER_Y;
    terrainGroup.add(waterMesh);
  }

  buildLava();
  if (lavaMesh) lavaMesh.visible = activeMap === 'volcanic';
  // the active map's colours go on now; paintTerrain() can swap them after
  const arr = colors[activeMap === 'og' ? 'classic' : activeMap];
  const attr = geo.getAttribute('color');
  if (attr && arr) {
    attr.array.set(arr);
    attr.needsUpdate = true;
  }
  return terrainMesh;
}
buildTerrain('volcanic');

/* The lava scrolls and pulses, and standing in it costs health every half
   second. The vent medallion makes you immune. */
function updateLava(dt) {
  if (!lavaMesh || !lavaMesh.visible) return;
  if (lavaTex) {
    lavaTex.offset.x = (lavaTex.offset.x + dt * 0.018) % 1;
    lavaTex.offset.y = (lavaTex.offset.y + dt * 0.011) % 1;
  }
  lavaMesh.material.opacity = 0.9 + Math.sin(state.time * 1.7) * 0.06;
  if (state.phase !== 'play' && state.phase !== 'drop') return;
  if (!player.alive || player.dropping || player.inBus || player.knocked) return;
  const p = player.pos;
  if (Math.hypot(p.x, p.z) > LAVA_R) return;      // not over the vent
  if (terrainHeight(p.x, p.z) > LAVA_Y - 0.35) return;  // on the lip, not in it
  if (p.y > LAVA_Y + 0.9) return;                 // jumped over it
  if (hasBoon('med_vent')) return;
  // the season's flask is the same immunity, on a clock (60-rift-gear.js)
  if (state.time < (player.thermalUntil || 0)) return;
  player.lavaAcc = (player.lavaAcc || 0) + dt;
  if (player.lavaAcc < 0.5) return;
  player.lavaAcc = 0;
  hurtPlayer(LAVA_TICK, 'The Caldera', false, p.clone());
  toast('BURNING · GET OUT OF THE LAVA', 'sub');
}

/* Swap the island's palette without rebuilding the geometry. */
function paintTerrain(theme) {
  if (!terrainMesh) return;
  const palettes = terrainMesh.geometry.userData.terrainColors;
  if (!palettes) return;
  const key = theme === 'og' ? 'classic' : (palettes[theme] ? theme : 'volcanic');
  const arr = palettes[key] || palettes.volcanic;
  const attr = terrainMesh.geometry.getAttribute('color');
  attr.array.set(arr);
  attr.needsUpdate = true;

  if (key === 'mini') {
    // Fortnite's sky: a bright blue bowl over green grass and pale sand
    scene.fog.color.setHex(0xbfe3f5);
    if (waterMesh) waterMesh.material.color.setHex(0x2f93c8);
    if (hemi) { hemi.color.setHex(0xffffff); hemi.groundColor.setHex(0x4f8a3c); }
    if (sun) sun.color.setHex(0xfff6e0);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x3f8fe0);
      skyMat.uniforms.uHor.value.setHex(0xbfe3f5);
      skyMat.uniforms.uLow.value.setHex(0x8fc2dd);
    }
  } else if (key === 'classic') {
    scene.fog.color.setHex(0xcfe3f2);
    if (waterMesh) waterMesh.material.color.setHex(0x2f7fa3);
    if (hemi) { hemi.color.setHex(0xffffff); hemi.groundColor.setHex(0x5b7a45); }
    if (sun) sun.color.setHex(0xfff4d8);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x5d9bd6);
      skyMat.uniforms.uHor.value.setHex(0xcfe3f2);
      skyMat.uniforms.uLow.value.setHex(0x9fb9c8);
    }
  } else if (key === 'mix') {
    scene.fog.color.setHex(0x8fc9c9);
    if (waterMesh) waterMesh.material.color.setHex(0x1c6f80);
    if (hemi) { hemi.color.setHex(0xd9f5f0); hemi.groundColor.setHex(0x3d6156); }
    if (sun) sun.color.setHex(0xeaf7ff);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x2b6b8f);
      skyMat.uniforms.uHor.value.setHex(0x8fc9c9);
      skyMat.uniforms.uLow.value.setHex(0x4f7f84);
    }
  } else if (key === 'pirate') {
    scene.fog.color.setHex(0xd2e8ef);
    if (waterMesh) waterMesh.material.color.setHex(0x2ba7b8);
    if (hemi) { hemi.color.setHex(0xffffff); hemi.groundColor.setHex(0x4c7a3a); }
    if (sun) sun.color.setHex(0xfff3d6);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x2f8ad0);
      skyMat.uniforms.uHor.value.setHex(0xd2e8ef);
      skyMat.uniforms.uLow.value.setHex(0x9dc6cf);
    }
  } else if (key === 'volcanic') {
    // the caldera: an ash-grey sky, an iron sea, a low sun through the smoke
    scene.fog.color.setHex(0x6b5a52);
    if (waterMesh) waterMesh.material.color.setHex(0x1d3b40);
    if (hemi) { hemi.color.setHex(0xffd9bb); hemi.groundColor.setHex(0x2a2320); }
    if (sun) sun.color.setHex(0xffd2a1);
    if (skyMat) {
      skyMat.uniforms.uTop.value.setHex(0x2a1c1c);
      skyMat.uniforms.uHor.value.setHex(0x8c6552);
      skyMat.uniforms.uLow.value.setHex(0x392a28);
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

