/* =========================================================================
   ASSET PRELOAD
   ========================================================================= */
const TEX = {};
const assets = { ready: false, total: 1, loaded: 0 };
let pendingStart = false;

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
  };
}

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

function applyTextures() {
  if (TEX.ripple && waterMesh && waterMesh.material) {
    const t = TEX.ripple;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(34, 34);
    t.colorSpace = THREE.SRGBColorSpace;
    waterMesh.material.map = t;
    waterMesh.material.needsUpdate = true;
  }

  // The island: a broad grain over the sand, grass and rock, multiplied under
  // the palette the vertex colours paint, so the ground is a real texture file.
  if (TEX.ground && terrainMesh && terrainMesh.material) {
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
  const sheets = {};
  Object.keys(TEX).forEach((key) => {
    const sheet = TEX[key];
    if (!sheet || key.indexOf('light-') !== 0) return;
    sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping;
    sheet.repeat.set(2, 2);
    sheet.colorSpace = THREE.SRGBColorSpace;
    sheets[key] = sheet;
  });
  Object.keys(_matCache).forEach((key) => {
    const m = _matCache[key];
    if (!m || m.map) return;
    const hex = Number(key.split('|')[0]);
    if (!isFinite(hex)) return;
    const sheet = sheets[sheetFor(hex)] || sheets['light-rock'] || TEX.detail;
    if (!sheet) return;
    m.map = sheet;
    m.needsUpdate = true;
  });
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
      }, undefined, () => res());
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

  return Promise.all(tasks).then(() => new Promise((res) => {
    const wait = Math.max(0, 600 - (performance.now() - started));
    setTimeout(res, wait);
  }));
}

