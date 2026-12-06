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
  };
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
  // material per colour, so one bright grain over all of them textures the
  // whole island without touching a single colour.
  if (TEX.detail) {
    const d = TEX.detail;
    d.wrapS = d.wrapT = THREE.RepeatWrapping;
    d.repeat.set(2, 2);
    d.colorSpace = THREE.SRGBColorSpace;
    Object.keys(_matCache).forEach((key) => {
      const m = _matCache[key];
      if (m && !m.map) {
        m.map = d;
        m.needsUpdate = true;
      }
    });
  }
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

