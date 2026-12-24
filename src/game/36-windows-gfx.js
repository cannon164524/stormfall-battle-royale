/* ---------------- the Windows build's rendering layer ----------------
   Everything the Electron (Windows) build draws beyond the flat page build:
   procedural noise, normal mapping, roughness maps, ambient occlusion, soft
   directional shadows, subsurface scattering, planar water reflection, water
   caustics, Fresnel rim light, the Emberwing's volumetric fog and emissive
   bloom. The page build (PAGE_BUILD) never touches any of it: winGfxWanted()
   is false there, and the game runs through the same plain renderer as before.
   It is written on core three r160 — no add-ons — with every pass falling back
   to plain rendering if WebGL2 or float targets are missing. */

const WG = {
  ready: false, on: false, failed: false, postOk: false, perf: false,
  w: 0, h: 0, time: 0, shadowSize: 2048, tagTick: 0,
  noiseTex: null, roughTex: null, envTex: null,
  mats: new WeakMap(), uni: {}, stdCache: new WeakMap(),
  sceneRT: null, reflRT: null, brightRT: null, bloomA: null, bloomB: null, bloomC: null, bloomD: null,
  aoRT: null, aoB: null, reflCam: null, clipPlane: null, reflMatrix: new THREE.Matrix4(),
  pass: {}, qScene: null, qCam: null, quad: null,
  embVol: null, embMat: null, sunOff: new THREE.Vector3(70, 130, 50),
  tmpV: new THREE.Vector3(), tmpV2: new THREE.Vector3(), tmpQ: new THREE.Quaternion(),
  size: new THREE.Vector2(),
};

function winGfxWanted() {
  if (window.__winGfxForce) return true;
  if (PAGE_BUILD) return false;
  return document.documentElement.classList.contains('desktop');
}

/* ---- the flat UI palette-free procedural noise (two small tiling sheets) ---- */
function wgHash(x, y) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function wgTileNoise(x, y, per, seed) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const px = (a) => ((a % per) + per) % per;
  const a = wgHash(px(xi) + seed * 31, px(yi) + seed * 57);
  const b = wgHash(px(xi + 1) + seed * 31, px(yi) + seed * 57);
  const c = wgHash(px(xi) + seed * 31, px(yi + 1) + seed * 57);
  const d = wgHash(px(xi + 1) + seed * 31, px(yi + 1) + seed * 57);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
function wgFbm(u, v, base, oct, seed) {
  let sum = 0, amp = 0.5, norm = 0, f = base;
  for (let i = 0; i < oct; i++) {
    sum += wgTileNoise(u * f, v * f, f, seed + i * 7) * amp;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}
function wgBuildNoise() {
  const S = 256;
  const data = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const f = wgFbm(u, v, 4, 4, 1);
      const rid = 1 - Math.abs(wgFbm(u, v, 4, 3, 9) * 2 - 1);
      const cell = Math.pow(wgFbm(u, v, 8, 2, 17), 2.2);
      const i = (y * S + x) * 4;
      data[i] = Math.floor(Math.max(0, Math.min(1, f)) * 255);
      data[i + 1] = Math.floor(Math.max(0, Math.min(1, rid)) * 255);
      data[i + 2] = Math.floor(Math.max(0, Math.min(1, cell)) * 255);
      data[i + 3] = Math.floor(wgHash(x * 3 + 11, y * 5 + 7) * 255);
    }
  }
  const t = new THREE.DataTexture(data, S, S, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  WG.noiseTex = t;

  // a roughness / ambient-occlusion variation tile, generated from the noise
  const d2 = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      const r = 0.5 + 0.5 * wgFbm(u, v, 3, 4, 23);
      const a = 0.55 + 0.45 * wgFbm(u, v, 6, 3, 31);
      const i = (y * S + x) * 4;
      d2[i] = Math.floor(r * 255);
      d2[i + 1] = Math.floor((1 - r) * 255);
      d2[i + 2] = Math.floor(a * 255);
      d2[i + 3] = 255;
    }
  }
  const t2 = new THREE.DataTexture(d2, S, S, THREE.RGBAFormat);
  t2.wrapS = t2.wrapT = THREE.RepeatWrapping;
  t2.minFilter = t2.magFilter = THREE.LinearFilter;
  t2.generateMipmaps = false;
  t2.needsUpdate = true;
  WG.roughTex = t2;
}
function wgBuildEnv() {
  // a small procedural sky/sun gradient used as the PBR environment
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 256;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#182f68');
  g.addColorStop(0.45, '#5c6fa4');
  g.addColorStop(0.52, '#ffb27a');
  g.addColorStop(0.62, '#583c6c');
  g.addColorStop(1, '#0b1420');
  c.fillStyle = g;
  c.fillRect(0, 0, 512, 256);
  const sg = c.createRadialGradient(330, 112, 1, 330, 112, 46);
  sg.addColorStop(0, 'rgba(255,246,214,1)');
  sg.addColorStop(0.3, 'rgba(255,190,110,0.8)');
  sg.addColorStop(1, 'rgba(255,160,80,0)');
  c.fillStyle = sg;
  c.fillRect(240, 20, 190, 180);
  const t = new THREE.CanvasTexture(cv);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  WG.envTex = t;
}

/* ---- the shader chunks shared by the PBR and terrain materials ---- */
const WG_GLSL = `
uniform sampler2D uWgNoise;
uniform sampler2D uWgRough;
uniform float uWgTime;
uniform float uWgWaterY;
uniform vec3 uWgSunDir;
uniform vec3 uWgRimColor;
uniform vec3 uWgSssColor;
uniform float uWgRim;
uniform float uWgSss;
uniform float uWgCaustic;
uniform float uWgNormalAmt;
uniform float uWgAoAmt;
uniform float uWgWave;
uniform float uWgReflOn;
varying vec3 vWgPos;
varying vec3 vWgWN;
float wgN2(vec2 p) { return texture2D(uWgNoise, p).r; }
float wgC2(vec2 p) { return texture2D(uWgNoise, p).g; }
vec3 wgPerturbN(vec3 wp, vec3 wn) {
  vec2 p = wp.xz * 0.33 + wp.y * 0.05;
  float h = wgN2(p);
  float hx = wgN2(p + vec2(0.012, 0.0));
  float hz = wgN2(p + vec2(0.0, 0.012));
  vec3 t = normalize(cross(wn, vec3(0.0, 1.0, 0.0) + vec3(0.001, 0.0, 0.0)));
  vec3 b = cross(wn, t);
  return normalize(wn + (t * (h - hx) + b * (h - hz)) * 8.0);
}
float wgCaustic(vec2 p, float t) {
  float n1 = wgC2(p * 0.085 + vec2(t * 0.032, t * 0.021));
  float n2 = wgN2(p * 0.13 - vec2(t * 0.026, -t * 0.034));
  float c = pow(1.0 - abs(n1 * 2.0 - 1.0), 6.0);
  return c * (0.55 + 0.45 * n2);
}
`;
const WG_VERT_HEAD = `
varying vec3 vWgPos;
varying vec3 vWgWN;
`;
const WG_VERT_HEAD_WATER = `
varying vec3 vWgPos;
varying vec3 vWgWN;
varying vec4 vWgRefl;
uniform mat4 uWgReflM;
`;
const WG_FRAG_WATER = `
uniform sampler2D uWgRefl;
varying vec4 vWgRefl;
`;
const WG_NORMAL_CHUNK = `
vec3 wgWN = normalize(vWgWN);
if (uWgWave > 0.001) {
  vec2 wq = vWgPos.xz * 0.035;
  float w1 = wgN2(wq + vec2(uWgTime * 0.025, uWgTime * 0.017));
  float w2 = wgN2(wq * 1.9 - vec2(uWgTime * 0.02, -uWgTime * 0.015));
  wgWN = normalize(wgWN + vec3(w1 - 0.5, 0.0, w2 - 0.5) * uWgWave);
  normal = normalize((viewMatrix * vec4(wgWN, 0.0)).xyz);
} else if (uWgNormalAmt > 0.001) {
  wgWN = wgPerturbN(vWgPos, wgWN);
  normal = normalize((viewMatrix * vec4(wgWN, 0.0)).xyz);
}
`;
const WG_ROUGH_CHUNK = `
roughnessFactor = clamp(roughnessFactor * mix(0.72, 1.24, texture2D(uWgRough, vWgPos.xz * 0.055 + vWgPos.y * 0.018).r), 0.035, 1.0);
`;
function wgFinalChunk(water) {
  return `
{
  vec3 wgNw = normalize(vWgWN);
  vec3 wgV = normalize(cameraPosition - vWgPos);
  float wgNdV = clamp(dot(wgNw, wgV), 0.0, 1.0);
  float wgFres = pow(1.0 - wgNdV, 3.0);
  outgoingLight += uWgRimColor * (wgFres * uWgRim);
  float wgBack = pow(clamp(dot(-wgNw, uWgSunDir), 0.0, 1.0), 2.0);
  outgoingLight += uWgSssColor * (wgBack * uWgSss);
  float wgAO = mix(1.0, 0.55 + 0.45 * texture2D(uWgRough, vWgPos.xz * 0.022 + vWgPos.y * 0.035).b, uWgAoAmt);
  wgAO *= mix(0.72, 1.0, smoothstep(-0.3, 0.85, wgNw.y));
  outgoingLight *= wgAO;
  float wgSub = smoothstep(uWgWaterY + 0.7, uWgWaterY - 2.5, vWgPos.y);
  if (wgSub > 0.0) {
    float wgC = wgCaustic(vWgPos.xz, uWgTime);
    outgoingLight += vec3(0.34, 0.78, 0.9) * wgC * wgSub * uWgCaustic;
  }
  ${water ? `
  vec2 wgRu = vWgRefl.xy / max(0.0001, vWgRefl.w);
  wgRu += (vec2(wgN2(vWgPos.xz * 0.03 + vec2(uWgTime * 0.02, 0.0)),
                 wgN2(vWgPos.zx * 0.03 - vec2(0.0, uWgTime * 0.018))) - 0.5) * 0.03;
  vec3 wgRc = texture2D(uWgRefl, clamp(wgRu, 0.002, 0.998)).rgb;
  float wgMix = clamp(0.14 + pow(1.0 - wgNdV, 4.0) * 0.9, 0.0, 0.92) * uWgReflOn;
  outgoingLight = mix(outgoingLight, wgRc, wgMix);
  ` : ''}
}
`;
}

/* ---- material configs and the PBR upgrade ---- */
function wgConf(kind, src) {
  const c = {
    kind: kind, rim: 0.26, rimColor: new THREE.Color(0.5, 0.72, 1.0),
    sss: 0.03, sssColor: new THREE.Color(0.75, 0.82, 0.4),
    caustic: 0.32, normal: 0.42, ao: 0.45, wave: 0.0, water: false,
  };
  if (kind === 'foliage') {
    c.sss = 0.42; c.sssColor = new THREE.Color(0.5, 0.86, 0.28);
    c.rim = 0.2; c.normal = 0.6;
  } else if (kind === 'ember') {
    c.sss = 0.25; c.sssColor = new THREE.Color(1.0, 0.42, 0.16);
    c.rim = 0.34; c.rimColor = new THREE.Color(1.0, 0.55, 0.25);
    c.normal = 0.5;
  } else if (kind === 'terrain') {
    c.rim = 0.14; c.rimColor = new THREE.Color(0.45, 0.65, 0.95);
    c.caustic = 1.1; c.normal = 0.85; c.ao = 0.75; c.sss = 0.03;
  } else if (kind === 'water') {
    c.water = true; c.rim = 0.12; c.rimColor = new THREE.Color(0.55, 0.8, 0.95);
    c.caustic = 0.55; c.normal = 0.12; c.ao = 0.12; c.wave = 0.5; c.sss = 0.03;
  }
  return c;
}
function wgKindFor(src) {
  if (!src || !src.color) return 'world';
  const c = src.color;
  if (c.r > 0.72 && c.g < 0.56 && c.b < 0.38) return 'ember';
  if (c.g > c.r * 1.12 && c.g > c.b * 1.03) return 'foliage';
  return 'world';
}
function wgCompile(shader, conf) {
  const u = shader.uniforms;
  u.uWgNoise = WG.uni.uWgNoise;
  u.uWgRough = WG.uni.uWgRough;
  u.uWgTime = WG.uni.uWgTime;
  u.uWgWaterY = WG.uni.uWgWaterY;
  u.uWgSunDir = WG.uni.uWgSunDir;
  u.uWgRim = { value: conf.rim };
  u.uWgRimColor = { value: conf.rimColor };
  u.uWgSss = { value: conf.sss };
  u.uWgSssColor = { value: conf.sssColor };
  u.uWgCaustic = { value: conf.caustic };
  u.uWgNormalAmt = { value: conf.normal };
  u.uWgAoAmt = { value: conf.ao };
  u.uWgWave = { value: conf.wave };
  u.uWgReflOn = WG.uni.uWgReflOn;
  if (conf.water) {
    u.uWgRefl = WG.uni.uWgRefl;
    u.uWgReflM = WG.uni.uWgReflM;
  }
  let vs = shader.vertexShader;
  vs = vs.replace('#include <common>', '#include <common>\n' + (conf.water ? WG_VERT_HEAD_WATER : WG_VERT_HEAD));
  vs = vs.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  vWgWN = normalize(mat3(modelMatrix) * objectNormal);');
  vs = vs.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWgPos = (modelMatrix * vec4(transformed, 1.0)).xyz;' +
    (conf.water ? '\n  vWgRefl = uWgReflM * vec4(vWgPos, 1.0);' : ''));
  shader.vertexShader = vs;
  let fs = shader.fragmentShader;
  fs = fs.replace('#include <common>', '#include <common>\n' + WG_GLSL + (conf.water ? WG_FRAG_WATER : ''));
  if (fs.indexOf('#include <normal_fragment_begin>') >= 0) {
    fs = fs.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n' + WG_NORMAL_CHUNK);
  }
  if (fs.indexOf('#include <roughnessmap_fragment>') >= 0) {
    fs = fs.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + WG_ROUGH_CHUNK);
  }
  if (fs.indexOf('#include <opaque_fragment>') >= 0) {
    fs = fs.replace('#include <opaque_fragment>', wgFinalChunk(conf.water) + '\n#include <opaque_fragment>');
  }
  shader.fragmentShader = fs;
}
function wgPatchMaterial(m, kind, conf) {
  if (m._wgPatched) return m;
  m._wgPatched = true;
  m._wgKind = kind;
  m._wgConf = conf;
  m.onBeforeCompile = function (shader) { wgCompile(shader, conf); };
  m.customProgramCacheKey = function () { return 'wg_' + kind; };
  return m;
}
function wgStd(src, kind) {
  const conf = wgConf(kind, src);
  const s = new THREE.MeshStandardMaterial({
    color: src.color ? src.color.clone() : new THREE.Color(0xffffff),
    vertexColors: !!src.vertexColors,
    map: src.map || null,
    transparent: !!src.transparent,
    opacity: src.opacity === undefined ? 1 : src.opacity,
    side: src.side === undefined ? THREE.FrontSide : src.side,
    depthWrite: src.depthWrite !== false,
    depthTest: src.depthTest !== false,
    alphaTest: src.alphaTest || 0,
    blending: src.blending === undefined ? THREE.NormalBlending : src.blending,
    flatShading: !!src.flatShading,
    polygonOffset: !!src.polygonOffset,
    polygonOffsetFactor: src.polygonOffsetFactor || 0,
    polygonOffsetUnits: src.polygonOffsetUnits || 0,
  });
  s.name = src.name || '';
  s.roughness = kind === 'water' ? 0.12 : 0.84;
  s.metalness = kind === 'water' ? 0.0 : 0.035;
  s.envMapIntensity = kind === 'water' ? 1.15 : 0.55;
  s.emissive = kind === 'ember'
    ? (src.color ? src.color.clone() : new THREE.Color(1, 0.4, 0.1)).multiplyScalar(0.65)
    : (src.emissive ? src.emissive.clone() : new THREE.Color(0x000000));
  s.emissiveIntensity = kind === 'ember' ? 1.15 : 1;
  wgPatchMaterial(s, kind, conf);
  return s;
}
function wgMat(orig) {
  if (!WG.ready || !orig || !orig.isMeshLambertMaterial) return orig;
  if (orig === (terrainMesh && terrainMesh.material)) return orig;
  if (orig === (waterMesh && waterMesh.material)) return orig;
  let s = WG.mats.get(orig);
  if (!s) {
    s = wgStd(orig, wgKindFor(orig));
    WG.mats.set(orig, s);
  }
  return s;
}
function wgPatchTerrain() {
  if (!terrainMesh || !terrainMesh.material) return;
  const m = terrainMesh.material;
  if (m._wgPatched) return;
  const conf = wgConf('terrain');
  const orig = m.onBeforeCompile;
  m.onBeforeCompile = function (shader) {
    if (orig) orig.call(m, shader);
    wgCompile(shader, conf);
  };
  m.customProgramCacheKey = function () { return 'wg_terrain'; };
  m._wgPatched = true;
  m._wgKind = 'terrain';
  m.needsUpdate = true;
}
function wgUpgradeWater() {
  if (!waterMesh) return;
  if (waterMesh._wgWater && waterMesh.material && waterMesh.material._wgPatched) return;
  const old = waterMesh.material;
  const s = wgStd(old, 'water');
  if (old && old.map) s.map = old.map;
  s.transparent = true;
  s.opacity = old && old.opacity !== undefined ? old.opacity : 0.88;
  s.depthWrite = false;
  s.side = THREE.DoubleSide;
  s.needsUpdate = true;
  waterMesh.material = s;
  waterMesh._wgWater = true;
  waterMesh.castShadow = false;
  waterMesh.receiveShadow = false;
  WG.waterMat = s;
}

/* ---- shadow tagging: every opaque world mesh casts and takes the sun ---- */
function wgTagShadows() {
  if (typeof scene === 'undefined') return;
  scene.traverse(function (o) {
    if (!o.isMesh) return;
    if (o === WG.embVol || o === WG.quad) return;
    if (typeof waterMesh !== 'undefined' && o === waterMesh) {
      o.castShadow = false;
      o.receiveShadow = false;
      return;
    }
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m) return;
    if (m.isShaderMaterial || m.isSpriteMaterial || m.isPointsMaterial) {
      o.castShadow = false; o.receiveShadow = false;
      return;
    }
    if (m.blending === THREE.AdditiveBlending || (m.transparent && m.opacity < 0.96)) {
      o.castShadow = false; o.receiveShadow = false;
      return;
    }
    o.castShadow = true;
    o.receiveShadow = true;
  });
}
function wgUpgradeScene() {
  WG.tagTick = 0;
  if (typeof scene === 'undefined') return;
  const visit = function (o) {
    if (!o.isMesh) return;
    if (Array.isArray(o.material)) {
      o.material = o.material.map(function (m) {
        if (typeof waterMesh !== 'undefined' && o === waterMesh) return m;
        if (typeof terrainMesh !== 'undefined' && o === terrainMesh) return m;
        return m && m.isMeshLambertMaterial ? wgMat(m) : m;
      });
    } else if (o.material) {
      if (typeof terrainMesh !== 'undefined' && o === terrainMesh) wgPatchTerrain();
      else if (typeof waterMesh !== 'undefined' && o === waterMesh) wgUpgradeWater();
      else if (o.material.isMeshLambertMaterial) o.material = wgMat(o.material);
      else if (o.material.isMeshStandardMaterial && !o.material._wgPatched) {
        const kind = wgKindFor(o.material);
        wgPatchMaterial(o.material, kind, wgConf(kind, o.material));
        o.material.needsUpdate = true;
      }
    }
  };
  scene.traverse(visit);
  wgTagShadows();
}

/* ---- environment, shadows and the full-screen post pipeline ---- */
function wgMakeRT(w, h, depth) {
  const rt = new THREE.WebGLRenderTarget(Math.max(2, Math.floor(w)), Math.max(2, Math.floor(h)), {
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    format: THREE.RGBAFormat,
    type: WG.rtType,
    depthBuffer: true,
    stencilBuffer: false,
  });
  rt.texture.colorSpace = THREE.NoColorSpace;
  if (depth) {
    rt.depthTexture = new THREE.DepthTexture(rt.width, rt.height);
    rt.depthTexture.format = THREE.DepthFormat;
    rt.depthTexture.type = THREE.UnsignedIntType;
    rt.depthTexture.minFilter = THREE.NearestFilter;
    rt.depthTexture.magFilter = THREE.NearestFilter;
  }
  return rt;
}
function wgQuadPass(mat, target) {
  WG.quad.material = mat;
  renderer.setRenderTarget(target || null);
  renderer.render(WG.qScene, WG.qCam);
}
function wgBlur(src, tmp, dst, w, h, iters) {
  const m = WG.pass.blur;
  for (let i = 0; i < iters; i++) {
    m.uniforms.tMap.value = src.texture;
    m.uniforms.uDir.value.set(1 / w, 0);
    wgQuadPass(m, tmp);
    m.uniforms.tMap.value = tmp.texture;
    m.uniforms.uDir.value.set(0, 1 / h);
    wgQuadPass(m, dst);
    src = dst;
  }
  return dst;
}
function wgResize() {
  renderer.getDrawingBufferSize(WG.size);
  const w = Math.max(2, Math.floor(WG.size.x));
  const h = Math.max(2, Math.floor(WG.size.y));
  if (WG.w === w && WG.h === h) return;
  WG.w = w; WG.h = h;
  ['sceneRT', 'reflRT', 'brightRT', 'bloomA', 'bloomB', 'bloomC', 'bloomD', 'aoRT', 'aoB'].forEach(function (k) {
    if (WG[k]) WG[k].dispose();
    WG[k] = null;
  });
  const q = WG.perf ? 0.72 : 1;
  const sw = Math.max(2, Math.floor(w * q)), sh = Math.max(2, Math.floor(h * q));
  WG.sceneRT = wgMakeRT(sw, sh, true);
  WG.reflRT = wgMakeRT(Math.max(2, Math.floor(sw * 0.5)), Math.max(2, Math.floor(sh * 0.5)), false);
  WG.brightRT = wgMakeRT(Math.max(2, sw >> 1), Math.max(2, sh >> 1), false);
  WG.bloomA = wgMakeRT(Math.max(2, sw >> 2), Math.max(2, sh >> 2), false);
  WG.bloomB = wgMakeRT(Math.max(2, sw >> 2), Math.max(2, sh >> 2), false);
  WG.bloomC = wgMakeRT(Math.max(2, sw >> 3), Math.max(2, sh >> 3), false);
  WG.bloomD = wgMakeRT(Math.max(2, sw >> 3), Math.max(2, sh >> 3), false);
  WG.aoRT = wgMakeRT(Math.max(2, sw >> 1), Math.max(2, sh >> 1), false);
  WG.aoB = wgMakeRT(Math.max(2, sw >> 1), Math.max(2, sh >> 1), false);
  WG.uni.uWgRefl.value = WG.reflRT.texture;
  if (WG.pass.bright) WG.pass.bright.uniforms.tScene.value = WG.sceneRT.texture;
  if (WG.pass.ao) WG.pass.ao.uniforms.tDepth.value = WG.sceneRT.depthTexture;
  if (WG.pass.final) {
    WG.pass.final.uniforms.tScene.value = WG.sceneRT.texture;
    WG.pass.final.uniforms.tBloomA.value = WG.bloomB.texture;
    WG.pass.final.uniforms.tBloomB.value = WG.bloomC.texture;
    WG.pass.final.uniforms.tAO.value = WG.aoRT.texture;
  }
}
function wgInitPost() {
  WG.rtType = (renderer.capabilities.isWebGL2 &&
    (renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float')))
    ? THREE.HalfFloatType : THREE.UnsignedByteType;
  WG.qScene = new THREE.Scene();
  WG.qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  WG.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  WG.quad.frustumCulled = false;
  WG.qScene.add(WG.quad);
  const vs = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
  const base = { vertexShader: vs, depthTest: false, depthWrite: false, toneMapped: false };
  WG.pass.bright = new THREE.ShaderMaterial(Object.assign({}, base, {
    uniforms: { tScene: { value: null }, uThreshold: { value: 0.62 }, uKnee: { value: 0.16 } },
    fragmentShader: `
      uniform sampler2D tScene; uniform float uThreshold; uniform float uKnee;
      varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tScene, vUv).rgb;
        float br = max(c.r, max(c.g, c.b));
        float soft = clamp(br - uThreshold + uKnee, 0.0, 2.0 * uKnee);
        soft = soft * soft / (4.0 * uKnee + 0.0001);
        float w = max(soft, br - uThreshold) / max(br, 0.0001);
        gl_FragColor = vec4(c * w, 1.0);
      }`,
  }));
  WG.pass.blur = new THREE.ShaderMaterial(Object.assign({}, base, {
    uniforms: { tMap: { value: null }, uDir: { value: new THREE.Vector2() } },
    fragmentShader: `
      uniform sampler2D tMap; uniform vec2 uDir; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tMap, vUv).rgb * 0.2270270270;
        c += texture2D(tMap, vUv + uDir * 1.3846153846).rgb * 0.3162162162;
        c += texture2D(tMap, vUv - uDir * 1.3846153846).rgb * 0.3162162162;
        c += texture2D(tMap, vUv + uDir * 3.2307692308).rgb * 0.0702702703;
        c += texture2D(tMap, vUv - uDir * 3.2307692308).rgb * 0.0702702703;
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  WG.pass.ao = new THREE.ShaderMaterial(Object.assign({}, base, {
    uniforms: {
      tDepth: { value: null }, tNoise: WG.uni.uWgNoise,
      uProjInv: { value: new THREE.Matrix4() }, uTexel: { value: new THREE.Vector2(1, 1) },
    },
    fragmentShader: `
      uniform sampler2D tDepth; uniform sampler2D tNoise; uniform mat4 uProjInv; uniform vec2 uTexel;
      varying vec2 vUv;
      float wgLinZ(vec2 uv) {
        float d = texture2D(tDepth, uv).x;
        vec4 v = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
        return -(v.z / v.w);
      }
      void main() {
        float d = texture2D(tDepth, vUv).x;
        if (d >= 0.9999) { gl_FragColor = vec4(1.0); return; }
        float z0 = wgLinZ(vUv);
        float ang = texture2D(tNoise, vUv * 9.0).a * 6.2831853;
        mat2 rot = mat2(cos(ang), -sin(ang), sin(ang), cos(ang));
        float occ = 0.0;
        for (int i = 0; i < 6; i++) {
          float fi = float(i);
          float a = fi * 2.3999632;
          vec2 off = rot * vec2(cos(a), sin(a)) * uTexel * (2.0 + fi * 4.0);
          float z1 = wgLinZ(vUv + off);
          float dz = z0 - z1;
          occ += smoothstep(0.02, 0.75, dz) * (1.0 / (1.0 + fi * 0.6));
        }
        float ao = clamp(occ / 3.2, 0.0, 1.0);
        gl_FragColor = vec4(vec3(1.0 - ao * 0.55), 1.0);
      }`,
  }));
  WG.pass.final = new THREE.ShaderMaterial(Object.assign({}, base, {
    uniforms: {
      tScene: { value: null }, tBloomA: { value: null }, tBloomB: { value: null }, tAO: { value: null },
      uBloom: { value: 0.85 }, uAO: { value: 0.72 },
    },
    fragmentShader: `
      uniform sampler2D tScene; uniform sampler2D tBloomA; uniform sampler2D tBloomB;
      uniform sampler2D tAO; uniform float uBloom; uniform float uAO;
      varying vec2 vUv;
      vec3 wgSrgb(vec3 c) {
        c = clamp(c, 0.0, 1.0);
        return mix(12.92 * c, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
      }
      void main() {
        vec3 base = texture2D(tScene, vUv).rgb;
        vec3 bloom = texture2D(tBloomA, vUv).rgb * 0.62 + texture2D(tBloomB, vUv).rgb * 0.95;
        float ao = texture2D(tAO, vUv).r;
        vec3 col = base * mix(1.0, ao, uAO) + bloom * uBloom;
        gl_FragColor = vec4(wgSrgb(col), 1.0);
      }`,
  }));
}

/* ---- the Emberwing's volumetric fog (a raymarched ember/smoke volume) ---- */
function wgInitEmberVolume() {
  const geo = new THREE.SphereGeometry(1, 20, 14);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    uniforms: {
      uCenter: { value: new THREE.Vector3() }, uRadius: { value: 15 },
      uTime: WG.uni.uWgTime, uWgNoise: WG.uni.uWgNoise,
      uColor: { value: new THREE.Color(1.0, 0.42, 0.12) },
      uColor2: { value: new THREE.Color(0.2, 0.12, 0.1) },
    },
    vertexShader: `
      varying vec3 vWWorld;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vWWorld = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform vec3 uCenter; uniform float uRadius; uniform float uTime;
      uniform sampler2D uWgNoise; uniform vec3 uColor; uniform vec3 uColor2;
      varying vec3 vWWorld;
      float wgN3(vec3 p) {
        vec2 a = p.xy * 0.055 + vec2(uTime * 0.03, -uTime * 0.016);
        vec2 b = p.zy * 0.055 + vec2(uTime * 0.02, uTime * 0.028);
        vec2 c = p.xz * 0.055 + vec2(-uTime * 0.024, uTime * 0.018);
        return (texture2D(uWgNoise, a).r + texture2D(uWgNoise, b).g + texture2D(uWgNoise, c).r) / 3.0;
      }
      void main() {
        vec3 ro = cameraPosition;
        vec3 rd = normalize(vWWorld - ro);
        vec3 oc = ro - uCenter;
        float b = dot(oc, rd);
        float c = dot(oc, oc) - uRadius * uRadius;
        float h = b * b - c;
        if (h < 0.0) discard;
        h = sqrt(h);
        float t0 = max(0.0, -b - h);
        float t1 = -b + h;
        if (t1 <= t0) discard;
        const int STEPS = 14;
        float dt = (t1 - t0) / float(STEPS);
        vec3 col = vec3(0.0);
        for (int i = 0; i < STEPS; i++) {
          float t = t0 + dt * (float(i) + 0.5);
          vec3 p = ro + rd * t;
          vec3 d = (p - uCenter) / uRadius;
          float fall = max(0.0, 1.0 - dot(d, d));
          float n = wgN3(p);
          float dens = smoothstep(0.3, 0.78, n) * fall * fall;
          float heat = smoothstep(uRadius * 0.7, 0.0, length(p - uCenter - vec3(0.0, uRadius * 0.12, 0.0)));
          col += mix(uColor2, uColor, clamp(heat * 1.6, 0.0, 1.0)) * dens * dt * 0.14;
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  WG.embMat = mat;
  WG.embVol = new THREE.Mesh(geo, mat);
  WG.embVol.visible = false;
  WG.embVol.frustumCulled = false;
  WG.embVol.renderOrder = 8;
  WG.embVol.userData.wgNoShadow = true;
  scene.add(WG.embVol);
}

/* ---- the reflection camera and the water plane ---- */
function wgRenderReflection() {
  if (typeof waterMesh === 'undefined' || !waterMesh || !waterMesh.visible) return false;
  if (WG.pass.final && typeof vrPresenting === 'function' && vrPresenting()) return false;
  const planeY = waterMesh.position.y;
  const cam = camera;
  cam.getWorldDirection(WG.tmpV);
  const fwd = WG.tmpV;
  const pos = WG.reflCam.position;
  pos.set(cam.position.x, 2 * planeY - cam.position.y, cam.position.z);
  cam.getWorldQuaternion(WG.tmpQ);
  WG.tmpV2.set(0, 1, 0).applyQuaternion(WG.tmpQ);
  WG.reflCam.up.set(WG.tmpV2.x, -WG.tmpV2.y, WG.tmpV2.z);
  WG.reflCam.lookAt(pos.x + fwd.x, pos.y - fwd.y, pos.z + fwd.z);
  WG.reflCam.projectionMatrix.copy(cam.projectionMatrix);
  WG.reflCam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
  WG.reflCam.near = cam.near;
  WG.reflCam.far = cam.far;
  WG.reflCam.updateMatrixWorld(true);
  WG.reflCam.matrixWorldInverse.copy(WG.reflCam.matrixWorld).invert();
  WG.reflMatrix.set(
    0.5, 0, 0, 0.5,
    0, 0.5, 0, 0.5,
    0, 0, 0.5, 0.5,
    0, 0, 0, 1
  );
  WG.reflMatrix.multiply(WG.reflCam.projectionMatrix);
  WG.reflMatrix.multiply(WG.reflCam.matrixWorldInverse);
  WG.uni.uWgReflM.value.copy(WG.reflMatrix);
  WG.uni.uWgRefl.value = WG.reflRT.texture;

  const wVis = waterMesh.visible;
  waterMesh.visible = false;
  const cVis = cam.visible;
  cam.visible = false;
  WG.clipPlane.normal.set(0, 1, 0);
  WG.clipPlane.constant = -planeY + 0.05;
  const oldClip = renderer.clippingPlanes;
  renderer.clippingPlanes = [WG.clipPlane];
  renderer.setRenderTarget(WG.reflRT);
  renderer.render(scene, WG.reflCam);
  renderer.setRenderTarget(null);
  renderer.clippingPlanes = oldClip;
  cam.visible = cVis;
  waterMesh.visible = wVis;
  return true;
}

/* ---- lifecycle ---- */
function winGfxEnsure() {
  if (WG.ready) return; // already up
  if (WG.failed) return;
  if (!winGfxWanted()) return;
  WG.tried = true;
  try {
    if (typeof renderer === 'undefined' || typeof scene === 'undefined' || typeof camera === 'undefined') return;
    WG.postOk = !!renderer.capabilities.isWebGL2;
    WG.perf = typeof settingOn === 'function' && settingOn('perf');
    WG.uni = {
      uWgNoise: { value: null }, uWgRough: { value: null }, uWgRefl: { value: null },
      uWgReflM: { value: new THREE.Matrix4() }, uWgTime: { value: 0 },
      uWgWaterY: { value: 0 }, uWgSunDir: { value: new THREE.Vector3(0.45, 0.8, 0.35).normalize() },
      uWgReflOn: { value: 0 },
    };
    wgBuildNoise();
    wgBuildEnv();
    WG.uni.uWgNoise.value = WG.noiseTex;
    WG.uni.uWgRough.value = WG.roughTex;
    WG.uni.uWgRefl.value = WG.noiseTex;
    scene.environment = WG.envTex;
    if (typeof sun !== 'undefined' && sun) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.shadowMap.autoUpdate = false;
      if (typeof SUN_OFFSET !== 'undefined') WG.sunOff.copy(SUN_OFFSET);
      else WG.sunOff.copy(sun.position).sub(sun.target.position);
      sun.castShadow = true;
      const sz = WG.perf ? 1024 : 2048;
      WG.shadowSize = sz;
      sun.shadow.mapSize.set(sz, sz);
      sun.shadow.camera.left = -88;
      sun.shadow.camera.right = 88;
      sun.shadow.camera.top = 88;
      sun.shadow.camera.bottom = -88;
      sun.shadow.camera.near = 1;
      sun.shadow.camera.far = 380;
      sun.shadow.bias = -0.00035;
      sun.shadow.normalBias = 1.1;
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      sun.shadow.camera.updateProjectionMatrix();
      scene.add(sun.target);
    }
    WG.clipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    WG.reflCam = new THREE.PerspectiveCamera();
    // upgrade after the textures are in (the page's own boot may call refresh)
    wgUpgradeScene();
    if (WG.postOk) {
      wgInitPost();
      wgResize();
    }
    wgInitEmberVolume();
    WG.ready = true;
    WG.on = true;
    window.__winGfx = WG;
  } catch (err) {
    WG.failed = true;
    WG.ready = false;
    try { console.warn('win gfx off:', err); } catch (e) {}
  }
}

function winGfxRefresh() {
  if (!WG.ready) return;
  if (typeof _matCache !== 'undefined') {
    for (const k in _matCache) {
      const o = _matCache[k];
      const s = WG.mats.get(o);
      if (s && o.map && s.map !== o.map) {
        s.map = o.map;
        s.needsUpdate = true;
      }
    }
  }
  if (typeof waterMesh !== 'undefined' && waterMesh && (!waterMesh._wgWater || !waterMesh.material || !waterMesh.material._wgPatched)) {
    wgUpgradeWater();
  }
  if (typeof terrainMesh !== 'undefined' && terrainMesh) wgPatchTerrain();
  wgTagShadows();
}

function winGfxBeforeRender() {
  if (!WG.ready) return;
  const t = (typeof performance !== 'undefined' ? performance.now() * 0.001 : 0);
  WG.uni.uWgTime.value = t;
  // perf switch changes the shadow resolution and internal resolution
  const perf = typeof settingOn === 'function' && settingOn('perf');
  if (perf !== WG.perf) {
    WG.perf = perf;
    const sz = perf ? 1024 : 2048;
    if (typeof sun !== 'undefined' && sun && sun.shadow) {
      sun.shadow.mapSize.set(sz, sz);
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      WG.shadowSize = sz;
    }
    if (WG.postOk) { WG.w = 0; WG.h = 0; wgResize(); }
  }
  if (typeof sun !== 'undefined' && sun) {
    // keep the sun's direction and hang its shadow box around the camera
    camera.getWorldPosition(WG.tmpV);
    const fx = WG.tmpV.x, fz = WG.tmpV.z;
    const texel = 176 / Math.max(1, WG.shadowSize);
    const sx = Math.round(fx / texel) * texel;
    const sz2 = Math.round(fz / texel) * texel;
    if (!sun.target.parent) scene.add(sun.target);
    sun.target.position.set(sx, 0, sz2);
    sun.position.set(sx + WG.sunOff.x, WG.sunOff.y, sz2 + WG.sunOff.z);
    sun.target.updateMatrixWorld();
    sun.updateMatrixWorld();
    WG.uni.uWgSunDir.value.set(WG.sunOff.x, WG.sunOff.y, WG.sunOff.z).normalize();
    renderer.shadowMap.needsUpdate = true;
  }
  WG.uni.uWgWaterY.value = (typeof waterMesh !== 'undefined' && waterMesh) ? waterMesh.position.y : 0;
  WG.uni.uWgReflOn.value = (WG.postOk && WG.reflRT && !(typeof vrPresenting === 'function' && vrPresenting())) ? 1 : 0;
  // the Emberwing volume follows the beast and only shows while it is out
  if (WG.embVol && typeof caldera !== 'undefined' && caldera && caldera.vis && caldera.vis.wingGroup) {
    const wg = caldera.vis.wingGroup;
    const alive = wg.visible;
    WG.embVol.visible = alive;
    if (alive) {
      WG.embVol.position.copy(wg.position);
      const r = 15;
      WG.embVol.scale.setScalar(r);
      WG.embMat.uniforms.uCenter.value.copy(wg.position);
      WG.embMat.uniforms.uRadius.value = r;
    }
  }
  // occasionally catch meshes that arrived after the first sweep (loot, bots)
  WG.tagTick++;
  if (WG.tagTick > 180) {
    WG.tagTick = 0;
    wgUpgradeScene();
  }
}

function winGfxRenderFlat() {
  if (!WG.ready || !WG.postOk) return false;
  if (typeof vrPresenting === 'function' && vrPresenting()) return false;
  wgResize();
  // reflection uses the frame's shadow map first; shadows are view-independent
  wgRenderReflection();
  renderer.setRenderTarget(WG.sceneRT);
  renderer.render(scene, camera);
  // SSAO from the scene depth
  WG.pass.ao.uniforms.uProjInv.value.copy(camera.projectionMatrixInverse);
  WG.pass.ao.uniforms.uTexel.value.set(2 / WG.aoRT.width, 2 / WG.aoRT.height);
  wgQuadPass(WG.pass.ao, WG.aoRT);
  wgBlur(WG.aoRT, WG.aoB, WG.aoRT, WG.aoRT.width, WG.aoRT.height, 1);
  // bloom from the bright pixels
  WG.pass.bright.uniforms.tScene.value = WG.sceneRT.texture;
  wgQuadPass(WG.pass.bright, WG.brightRT);
  wgBlur(WG.brightRT, WG.bloomA, WG.bloomB, WG.bloomB.width, WG.bloomB.height, 2);
  WG.pass.blur.uniforms.tMap.value = WG.bloomB.texture;
  WG.pass.blur.uniforms.uDir.value.set(0, 0);
  wgQuadPass(WG.pass.blur, WG.bloomC);
  wgBlur(WG.bloomC, WG.bloomD, WG.bloomC, WG.bloomC.width, WG.bloomC.height, 2);
  // composite to the screen
  WG.pass.final.uniforms.tScene.value = WG.sceneRT.texture;
  WG.pass.final.uniforms.tBloomA.value = WG.bloomB.texture;
  WG.pass.final.uniforms.tBloomB.value = WG.bloomC.texture;
  WG.pass.final.uniforms.tAO.value = WG.aoRT.texture;
  wgQuadPass(WG.pass.final, null);
  return true;
}
