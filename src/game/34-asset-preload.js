/* =========================================================================
   ASSET PRELOAD
   ========================================================================= */
const TEX = {};
const assets = { ready: false, total: 1, loaded: 0 };
let pendingStart = false;

/* A build with no pack beside it. The single-file HTML is one page, so nothing
   it would fetch is there: it is drawn in flat colour instead of wearing a
   texture, and no sheet is drawn in the page either. The Windows build ships
   assets/ and never sets this; tools/build-single-file.mjs sets it when it
   writes the page. */
const NO_TEXTURES = false;

function makeTextureDataURL(size, draw) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  draw(c.getContext('2d'), size);
  return c.toDataURL('image/png');
}

function textureSpecs() {
  return {
    glow: makeTextureDataURL(128, (ctx, s) => {
      const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.5)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, s, s);
    }),
    // The sea is a real file in assets/, drawn by tools/make-assets.mjs and
    // tiled over the water. Put your own water.png there and it is the sea.
    ripple: 'assets/textures/water.png',
    // A bright grain over every prop, and a broad one over the island: real
    // files, so the world is textured instead of flat colour.
    detail: 'assets/textures/detail.png',
    ground: 'assets/textures/ground.png',
    // What each prop is made of, picked by its colour: wood houses, steel
    // containers, leafy trees, stone, hulls and snow.
    'light-wood': 'assets/textures/light-wood.png',
    'light-metal': 'assets/textures/light-metal.png',
    'light-grass': 'assets/textures/light-grass.png',
    'light-rock': 'assets/textures/light-rock.png',
    'light-hull': 'assets/textures/light-hull.png',
    'light-snow': 'assets/textures/light-snow.png',
    // The whole map, from real CC0 photographs fetched by
    // tools/fetch-textures.mjs: the beach, the meadow, the cliff and the snow
    // the island is blended from, and the planks, steel and leaves the props
    // wear. A pack without them keeps the drawn sheets above.
    'real-sand': 'assets/textures/real/sand.jpg',
    'real-grass': 'assets/textures/real/grass.jpg',
    'real-rock': 'assets/textures/real/rock.jpg',
    'real-snow': 'assets/textures/real/snow.jpg',
    'real-wood': 'assets/textures/real/wood.jpg',
    'real-metal': 'assets/textures/real/metal.jpg',
    'real-leaves': 'assets/textures/real/leaves.jpg',
    // Chapter 2: the lava standing in the caldera. Drawn by the pack, or drawn
    // in the page by fallbackTexture() in the single-file build.
    lava: 'assets/textures/lava.png',
  };
}

/* Which real photograph a drawn sheet is replaced by. The ground four are the
   island's own blend; the props' three are what a house, a crate and a tree are
   made of, and the hull is painted steel. */
const REAL_SHEET = {
  'light-wood': 'real-wood',
  'light-metal': 'real-metal',
  'light-grass': 'real-leaves',
  'light-rock': 'real-rock',
  'light-hull': 'real-metal',
  'light-snow': 'real-snow',
};

/* Which sheet a prop colour wears: the material's own hue picks it, so every
   house, crate, tree and wall is textured by what it looks like. */
function sheetFor(hex) {
  const color = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl);
  if (hsl.l > 0.7) return 'light-snow';
  if (hsl.h >= 0.04 && hsl.h <= 0.13 && hsl.s > 0.12) return 'light-wood';
  if (hsl.h >= 0.2 && hsl.h <= 0.45 && hsl.s > 0.1) return 'light-grass';
  if (hsl.h >= 0.45 && hsl.h <= 0.72) return 'light-hull';
  if (hsl.s < 0.12) return hsl.l > 0.35 ? 'light-metal' : 'light-rock';
  return 'light-rock';
}

/* ---- drawn sheets, for a build without the pack -------------------------
   The single-file game is one HTML file: there is no assets/textures beside it
   to fetch, so every texture that fails to load is drawn here instead, under
   the same key. The island still blends four sheets, the props still wear a
   grain, and the sea still has a surface — the Windows build keeps the real
   files and the photographs and never falls back. */
function drawnSheetCanvas(key) {
  const size = 256;
  const cv = document.createElement('canvas');
  cv.width = size;
  cv.height = size;
  const c = cv.getContext('2d');
  if (!c) return cv;
  const rnd = mulberry32(2166136261 ^ 0x51ed270b);
  const dot = (x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const grain = (base, dark, light, n, r) => {
    c.fillStyle = base;
    c.fillRect(0, 0, size, size);
    for (let i = 0; i < n; i++) {
      dot(rnd() * size, rnd() * size, r * (0.4 + rnd()), rnd() < 0.5 ? dark : light);
    }
  };
  const seams = (col, count, w) => {
    c.strokeStyle = col;
    c.lineWidth = w;
    for (let i = 1; i < count; i++) {
      const y = (i / count) * size + (rnd() - 0.5) * 4;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(size, y);
      c.stroke();
    }
  };

  if (key === 'real-sand') {
    grain('#d5c096', 'rgba(120,98,64,.5)', 'rgba(255,246,220,.6)', 2600, 1.5);
  } else if (key === 'real-grass') {
    grain('#647f42', 'rgba(40,60,28,.55)', 'rgba(150,186,100,.55)', 1800, 1.3);
    c.strokeStyle = 'rgba(50,76,32,.5)';
    c.lineWidth = 1.1;
    for (let i = 0; i < 900; i++) {
      const x = rnd() * size, y = rnd() * size;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + (rnd() - 0.5) * 3, y - 3 - rnd() * 4);
      c.stroke();
    }
  } else if (key === 'real-rock') {
    grain('#6f6b62', 'rgba(30,28,26,.55)', 'rgba(190,186,176,.4)', 2200, 1.7);
    c.strokeStyle = 'rgba(34,32,30,.5)';
    c.lineWidth = 1.4;
    for (let i = 0; i < 60; i++) {
      let x = rnd() * size, y = rnd() * size;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        x += (rnd() - 0.5) * 26;
        y += (rnd() - 0.5) * 26;
        c.lineTo(x, y);
      }
      c.stroke();
    }
  } else if (key === 'real-snow') {
    grain('#eef3f5', 'rgba(200,215,226,.5)', 'rgba(255,255,255,.8)', 1600, 1.6);
  } else if (key === 'real-wood') {
    grain('#9a6b3d', 'rgba(96,60,28,.45)', 'rgba(206,166,112,.4)', 1400, 1.2);
    seams('rgba(70,44,20,.55)', 6, 2);
  } else if (key === 'real-metal') {
    grain('#93a0aa', 'rgba(70,80,90,.35)', 'rgba(224,236,244,.4)', 900, 1.1);
    c.strokeStyle = 'rgba(240,248,255,.16)';
    c.lineWidth = 1;
    for (let i = 0; i < 120; i++) {
      const y = rnd() * size;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(size, y + (rnd() - 0.5) * 2);
      c.stroke();
    }
  } else if (key === 'real-leaves') {
    grain('#3d6b34', 'rgba(24,48,22,.5)', 'rgba(120,164,88,.5)', 1200, 1.4);
    for (let i = 0; i < 220; i++) {
      const x = rnd() * size, y = rnd() * size, r = 3 + rnd() * 6;
      c.fillStyle = rnd() < 0.5 ? 'rgba(70,116,52,.75)' : 'rgba(46,84,36,.75)';
      c.beginPath();
      c.ellipse(x, y, r, r * 0.5, rnd() * TAU, 0, TAU);
      c.fill();
    }
  } else if (key === 'lava') {
    grain('#3a1206', 'rgba(120,30,6,.6)', 'rgba(255,150,40,.5)', 900, 2.2);
    // the crust breaks: hot seams running through the black
    c.strokeStyle = 'rgba(255,170,60,.85)';
    c.lineWidth = 2.2;
    for (let i = 0; i < 26; i++) {
      let x = rnd() * size, y = rnd() * size;
      c.beginPath();
      c.moveTo(x, y);
      for (let k = 0; k < 5; k++) {
        x += (rnd() - 0.5) * 46;
        y += (rnd() - 0.5) * 46;
        c.lineTo(x, y);
      }
      c.stroke();
    }
  } else if (key === 'ripple') {
    grain('#2e7d88', 'rgba(18,58,68,.4)', 'rgba(140,214,222,.35)', 700, 1.3);
    c.strokeStyle = 'rgba(190,240,246,.20)';
    c.lineWidth = 1.2;
    for (let i = 0; i < 70; i++) {
      const y = rnd() * size;
      c.beginPath();
      c.moveTo(0, y);
      for (let x = 0; x <= size; x += 16) c.lineTo(x, y + Math.sin(x * 0.08 + i) * 3);
      c.stroke();
    }
  } else if (key === 'ground' || key === 'detail') {
    grain(key === 'ground' ? '#8b8474' : '#e4e4e4', 'rgba(90,86,74,.4)', 'rgba(246,246,238,.5)', 2400, 1.4);
  } else {
    // every light-* sheet: a pale grain under the prop's own colour, so a
    // house is planks, a container is brushed steel and a tree is leaves
    grain('#e8e8e8', 'rgba(150,150,150,.35)', 'rgba(255,255,255,.65)', 1500, 1.2);
    if (key === 'light-wood') seams('rgba(150,140,126,.5)', 5, 2);
    else if (key === 'light-metal' || key === 'light-hull') {
      c.strokeStyle = 'rgba(255,255,255,.22)';
      c.lineWidth = 1;
      for (let i = 0; i < 90; i++) {
        const y = rnd() * size;
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(size, y);
        c.stroke();
      }
    } else if (key === 'light-rock') {
      c.strokeStyle = 'rgba(140,134,126,.5)';
      c.lineWidth = 1.3;
      for (let i = 0; i < 40; i++) {
        const x = rnd() * size, y = rnd() * size;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + (rnd() - 0.5) * 30, y + (rnd() - 0.5) * 30);
        c.stroke();
      }
    } else if (key === 'light-grass') {
      c.strokeStyle = 'rgba(160,180,140,.5)';
      c.lineWidth = 1;
      for (let i = 0; i < 320; i++) {
        const x = rnd() * size, y = rnd() * size;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x + (rnd() - 0.5) * 2, y - 2 - rnd() * 3);
        c.stroke();
      }
    }
  }
  return cv;
}

const DRAWN_SHEETS = Object.create(null);
function fallbackTexture(key) {
  if (DRAWN_SHEETS[key]) return DRAWN_SHEETS[key];
  const t = new THREE.CanvasTexture(drawnSheetCanvas(key));
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  DRAWN_SHEETS[key] = t;
  return t;
}

function setLoadProgress(p, status) {
  const pct = clamp(Math.round(p * 100), 0, 100);
  const fill = document.getElementById('loadFill');
  const num = document.getElementById('loadPct');
  const st = document.getElementById('loadStatus');
  if (fill) fill.style.width = pct + '%';
  if (num) num.textContent = pct + '%';
  if (st && status) st.textContent = status;
}

function showLoading() {
  const el = document.getElementById('loading');
  if (el) el.classList.remove('hide');
  setLoadProgress(0, 'LOADING ASSETS');
}

function hideLoading() {
  const el = document.getElementById('loading');
  if (el) el.classList.add('hide');
}

/* ---- the real gun models, from assets/models ----------------------------
   One .glb per flooded gun, drawn by tools/make-models.mjs: a real mesh, not
   the primitives the game falls back to. The file is a plain binary glTF, so
   it opens in Blender and a better model can be dropped over it. */
function parseGLB(buffer) {
  const view = new DataView(buffer);
  if (view.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67) return null;
  const total = view.getUint32(8, true);
  let at = 12;
  let json = null;
  let bin = null;
  while (at + 8 <= total) {
    const len = view.getUint32(at, true);
    const kind = view.getUint32(at + 4, true);
    const from = at + 8;
    if (kind === 0x4e4f534a) {
      json = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, from, len)));
    } else if (kind === 0x004e4942) {
      bin = { buffer, offset: from };
    }
    at = from + len;
  }
  if (!json || !bin) return null;
  const primitive = json.meshes && json.meshes[0] && json.meshes[0].primitives && json.meshes[0].primitives[0];
  if (!primitive) return null;

  const read = (index) => {
    if (index == null) return null;
    const accessor = json.accessors[index];
    const bufferView = json.bufferViews[accessor.bufferView];
    const start = bin.offset + (bufferView.byteOffset || 0) + (accessor.byteOffset || 0);
    const size = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[accessor.type] || 1;
    try {
      if (accessor.componentType === 5126) return new Float32Array(bin.buffer, start, accessor.count * size);
      if (accessor.componentType === 5125) return new Uint32Array(bin.buffer, start, accessor.count);
      if (accessor.componentType === 5123) return new Uint16Array(bin.buffer, start, accessor.count);
    } catch (e) { return null; }
    return null;
  };

  const attributes = primitive.attributes || {};
  const position = read(attributes.POSITION);
  if (!position) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  const normal = read(attributes.NORMAL);
  if (normal) geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  else geometry.computeVertexNormals();
  const color = read(attributes.COLOR_0);
  if (color) geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
  const index = read(primitive.indices);
  if (index) geometry.setIndex(new THREE.BufferAttribute(index, 1));

  // Two-sided, like every material mat() makes: a prism's faces are drawn from
  // both sides, so a piece of the gun is never seen through from behind.
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({
    vertexColors: !!color,
    side: THREE.DoubleSide,
  }));
  mesh.castShadow = true;
  mesh.name = (json.nodes && json.nodes[0] && json.nodes[0].name) || 'gun';
  const group = new THREE.Group();
  group.add(mesh);
  return group;
}

/* The pack's manifest lists the guns and the muzzle each one has; a gun whose
   file fails to load keeps its primitive model, so nothing goes missing. */
function loadGunModels() {
  if (!window.fetch) return Promise.resolve();
  return fetch('assets/models/manifest.json')
    .then((res) => (res.ok ? res.json() : Promise.reject(new Error('no manifest'))))
    .then((manifest) => Promise.all(Object.keys(manifest.guns || {}).map((key) => {
      if (GUN_MODELS[key]) return null;
      const gun = manifest.guns[key];
      return fetch('assets/models/' + gun.file)
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('missing'))))
        .then((bytes) => {
          const model = parseGLB(bytes);
          if (!model) return;
          GUN_MODELS[key] = model;
          GUN_MODEL_TIP[key] = gun.tip || 0.6;
        })
        .catch(() => { /* the primitive model stays */ });
    })))
    .catch(() => { /* no pack: every gun keeps its primitive model */ });
}

/* ---- the island's own material ------------------------------------------
   The whole map, from four real photographs: sand at the waterline, meadow
   inland, cliff on the slopes and snow on the peaks, each tiled in metres of
   world space and blended by what the ground is at that point, with the
   season's palette mixed in as a tint. It is the lambert the island already
   had, so the sun, the storm and the fog land on it exactly as before. */
function splatTerrainMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.sandMap = { value: TEX['real-sand'] };
    shader.uniforms.grassMap = { value: TEX['real-grass'] };
    shader.uniforms.rockMap = { value: TEX['real-rock'] };
    shader.uniforms.snowMap = { value: TEX['real-snow'] };
    shader.uniforms.uMap = splatMap;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;\nvarying vec3 vGroundN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position;\nvGroundN = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', [
        '#include <common>',
        'uniform sampler2D sandMap;',
        'uniform sampler2D grassMap;',
        'uniform sampler2D rockMap;',
        'uniform sampler2D snowMap;',
        'uniform float uMap;',
        'varying vec3 vGround;',
        'varying vec3 vGroundN;',
      ].join('\n'))
      .replace('#include <map_fragment>', [
        'vec2 gUv = vGround.xz;',
        'float gH = vGround.y;',
        'float gSlope = 1.0 - clamp(normalize(vGroundN).y, 0.0, 1.0);',
        // the OG island: a beach at the waterline, a meadow inland, rock where
        // it climbs or breaks into a slope, snow on the peaks
        'float wSandO = max(0.0, 1.0 - smoothstep(0.3, 2.2, gH));',
        'float wGrassO = max(0.0, smoothstep(0.7, 2.6, gH) * (1.0 - smoothstep(21.0, 34.0, gH)));',
        'float wRockO = max(0.0, smoothstep(18.0, 33.0, gH) + smoothstep(0.5, 0.9, gSlope));',
        'float wSnowO = max(0.0, smoothstep(33.0, 46.0, gH) * (1.0 - smoothstep(0.55, 0.95, gSlope)));',
        // the caldera: black sand at the waterline, ash across the flats,
        // basalt where it is steep, and the scorched ochre of the rim
        'float wSandV = max(0.0, 1.0 - smoothstep(0.2, 3.0, gH));',
        'float wAshV = max(0.0, smoothstep(0.8, 4.5, gH) * (1.0 - smoothstep(18.0, 34.0, gH)));',
        'float wRockV = max(0.0, smoothstep(10.0, 26.0, gH) + smoothstep(0.40, 0.80, gSlope));',
        'float wCrustV = max(0.0, smoothstep(34.0, 44.0, gH) * (1.0 - smoothstep(0.5, 0.9, gSlope)));',
        'float wSand = mix(wSandO, wSandV, uMap);',
        'float wGrass = mix(wGrassO, wAshV, uMap);',
        'float wRock = mix(wRockO, wRockV, uMap);',
        'float wSnow = mix(wSnowO, wCrustV, uMap);',
        'float wSum = wSand + wGrass + wRock + wSnow;',
        'if (wSum < 0.001) { wGrass = 1.0; wSum = 1.0; }',
        // each photograph is repeated at its own size in the world, so the map
        // is measured in metres and not stretched over the whole island
        'vec3 ground = (',
        '  texture2D(sandMap, gUv * 0.16).rgb * wSand +',
        '  texture2D(grassMap, gUv * 0.10).rgb * wGrass +',
        '  texture2D(rockMap, gUv * 0.06).rgb * wRock +',
        '  texture2D(snowMap, gUv * 0.09).rgb * wSnow) / wSum;',
        // the shallows are wet sand, and the palette is a tint over all of it;
        // the caldera is drawn dark, so black sand reads black
        'float wet = 1.0 - smoothstep(0.0, 1.1, gH);',
        'ground *= mix(1.0, 0.55, wet);',
        'float dark = mix(1.0, 0.62, uMap);',
        'vec3 tint = vColor / max(max(vColor.r, max(vColor.g, vColor.b)), 0.001);',
        'diffuseColor.rgb *= mix(vec3(1.0), tint, 0.55) * ground * dark;',
      ].join('\n'))
      // the palette is mixed in above instead of multiplied under it, so a
      // bright photograph is not crushed to a flat colour
      .replace('#include <color_fragment>', '');
  };
  // its own program, or three hands it a lambert it built for another material
  m.customProgramCacheKey = () => 'terrain-splat';
  return m;
}

function applyTextures() {
  if (TEX.ripple && waterMesh && waterMesh.material) {
    const t = TEX.ripple;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(34, 34);
    t.colorSpace = THREE.SRGBColorSpace;
    waterMesh.material.map = t;
    waterMesh.material.needsUpdate = true;
  }

  // the caldera's lava: the same sheet the pack draws, scrolling in updateLava
  if (TEX.lava && lavaMesh && lavaMesh.material) {
    const lv = TEX.lava;
    lv.wrapS = lv.wrapT = THREE.RepeatWrapping;
    lv.repeat.set(3, 3);
    lv.colorSpace = THREE.SRGBColorSpace;
    lv.needsUpdate = true;
    lavaMesh.material.map = lv;
    lavaMesh.material.color.setHex(0xffffff);
    lavaMesh.material.needsUpdate = true;
    lavaTex = lv;
  }

  /* The island wears the four real photographs when the pack has them — the
     whole map is textured, not just tinted — and keeps the drawn grain under
     its palette when it has not. */
  const groundFour = ['real-sand', 'real-grass', 'real-rock', 'real-snow'];
  const realGround = groundFour.every((key) => !!TEX[key]);
  if (realGround && terrainMesh) {
    groundFour.forEach((key) => {
      const t = TEX[key];
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
    });
    if (terrainMesh.material) terrainMesh.material.dispose();
    terrainMesh.material = splatTerrainMaterial();
  } else if (TEX.ground && terrainMesh && terrainMesh.material) {
    const g = TEX.ground;
    g.wrapS = g.wrapT = THREE.RepeatWrapping;
    g.repeat.set(72, 72);
    g.colorSpace = THREE.SRGBColorSpace;
    terrainMesh.material.map = g;
    terrainMesh.material.needsUpdate = true;
  }

  // Every house, container, crate, tree and wall is drawn from mat(), one
  // material per colour: the material's own hue picks the sheet it wears, so a
  // brown house is planks, a grey container is steel, a green tree is leaves.
  // Each sheet is a real photograph when the pack has it.
  const sheets = {};
  Object.keys(TEX).forEach((key) => {
    const sheet = TEX[key];
    if (!sheet) return;
    const real = key.indexOf('real-') === 0;
    if (!real && key.indexOf('light-') !== 0) return;
    sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping;
    sheet.repeat.set(real ? 3 : 2, real ? 3 : 2);
    sheet.colorSpace = THREE.SRGBColorSpace;
    sheets[key] = sheet;
  });
  Object.keys(_matCache).forEach((key) => {
    const m = _matCache[key];
    if (!m || m.map) return;
    const hex = Number(key.split('|')[0]);
    if (!isFinite(hex)) return;
    const drawn = sheetFor(hex);
    const sheet = sheets[REAL_SHEET[drawn]] || sheets[drawn] || sheets['real-rock'] ||
      sheets['light-rock'] || TEX.detail;
    if (!sheet) return;
    m.map = sheet;
    m.needsUpdate = true;
  });
  // the Windows build's renderer upgrades materials once the sheets arrive
  (function () {
    if (typeof winGfxRefresh === 'function') winGfxRefresh();
  })();
}

/* A texture that never calls back (a decoder that stalls, a data URL the web
   view refuses) must not hold the loading screen up for good, so every asset
   task is raced against a timer. */
function withAssetTimeout(promise, ms) {
  return new Promise((res) => {
    let done = false;
    const finish = () => { if (!done) { done = true; res(); } };
    promise.then(finish, finish);
    setTimeout(finish, ms);
  });
}

function loadAssets() {
  const started = performance.now();
  // The page has no pack to read: no sheet, gun model or font is fetched and
  // none is drawn, so every surface it makes is flat colour. The loading screen
  // still gets its moment, or the lobby would be a flash between two screens.
  if (NO_TEXTURES) {
    return new Promise((res) => {
      setTimeout(res, Math.max(0, 600 - (performance.now() - started)));
    });
  }
  const specs = textureSpecs();
  const keys = Object.keys(specs);
  const tasks = [];

  tasks.push(withAssetTimeout(new Promise((res) => {
    if (!document.fonts || !document.fonts.load) { res(); return; }
    Promise.all([
      document.fonts.load('800 16px Archivo'),
      document.fonts.load('600 16px Inter'),
    ]).then(() => res()).catch(() => res());
  }), 2500));

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    tasks.push(withAssetTimeout(new Promise((res) => {
      new THREE.TextureLoader().load(specs[key], (t) => {
        TEX[key] = t;
        res();
      }, undefined, () => {
        // no pack beside this build (the single-file game): draw the sheet
        TEX[key] = fallbackTexture(key);
        res();
      });
    }), 4000));
  }

  // The guns come from their own files, so a pack that is slow or missing
  // cannot hold the loading screen up: the primitives are already there.
  tasks.push(withAssetTimeout(loadGunModels(), 6000));

  assets.total = tasks.length;
  assets.loaded = 0;
  tasks.forEach((p) => p.then(() => {
    assets.loaded++;
    setLoadProgress(assets.loaded / assets.total, 'LOADING ASSETS');
  }));

  return Promise.all(tasks).then(() => {
    // A load that timed out never called back at all, so anything still empty
    // is filled with its drawn sheet here: no build is ever left untextured.
    for (let i = 0; i < keys.length; i++) {
      if (!TEX[keys[i]]) TEX[keys[i]] = fallbackTexture(keys[i]);
    }
    return new Promise((res) => {
      const wait = Math.max(0, 600 - (performance.now() - started));
      setTimeout(res, wait);
    });
  });
}

