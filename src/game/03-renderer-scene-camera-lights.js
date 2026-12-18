/* =========================================================================
   RENDERER / SCENE / CAMERA / LIGHTS
   ========================================================================= */
const canvas = document.getElementById('game');
const COARSE = window.matchMedia('(pointer: coarse)').matches;

/* The world is always drawn at the performance profile: no shadow map and a
   0.8x render target. Performance mode only takes the interface further.

   PAGE_BUILD is set by tools/build-single-file.mjs in the one-page build only,
   and the page is the build for PCs and Chromebooks: it starts on a lighter
   profile than the exe, because an integrated GPU driving a browser tab at
   1366x768 has far less room than a desktop with a real card. Nothing about
   this reaches the Windows build, which keeps its own numbers. */
const PAGE_BUILD = false;
/* THE SCHOOL LAPTOP: the page pasted into Codecademy's editor runs inside a
   small preview frame under codecademy.com, where the school's filter lets
   little else through and the frame is slow. The frame says so: its own host
   name, the page that refers it, or the frame it sits in (Chrome lists its
   ancestors). `?school` says so anywhere (for trying it on a laptop at home).
   There the island is drawn at 0.62x with a 72 m draw distance, the fewest
   props, the slowest HUD and bots thinking four at a time, so the game still
   reads as the game inside the frame. It only ever applies to a page build,
   never the exe. */
function schoolFrame() {
  try {
    if (/(^|\.)codecademy\.com$/i.test(location.hostname || '')) return true;
    if (/codecademy\.com/i.test(document.referrer || '')) return true;
    const anc = location.ancestorOrigins;
    if (anc && anc.length) {
      for (let i = 0; i < anc.length; i++) if (/codecademy\.com/i.test(anc[i])) return true;
    }
  } catch (e) { /* ignore */ }
  return false;
}
const SCHOOL_BUILD = PAGE_BUILD && (schoolFrame() || /[?&]school\b/.test(location.search || ''));
/* The page starts near its real resolution and the adaptive ladder below only
   trims it a little (0.8 down to 0.62): the rest of the page's speed comes from
   the lighter scene it draws (fewer props, an opaque sea, fewer terrain
   triangles, bots thinking in thirds, the HUD repainting slower), so the image
   never has to go blocky to hold a frame rate. The exe keeps 0.75/0.6; the
   school frame starts lower and may drop further (0.62/0.45). */
const PERF_PIXEL_RATIO = SCHOOL_BUILD ? 0.62 : PAGE_BUILD ? 0.8 : 0.75;
const MIN_PIXEL_SCALE = SCHOOL_BUILD ? 0.45 : PAGE_BUILD ? 0.62 : 0.6;
/* Adaptive resolution: this multiplies the base ratio when frames get long. */
let pixelScale = 1;
let qualityAcc = 0;
let qualityFrames = 0;
let qualityDrops = 0;

const renderer = new THREE.WebGLRenderer({ canvas, antialias: !COARSE && !PAGE_BUILD, powerPreference: 'high-performance' });
renderer.setPixelRatio(PERF_PIXEL_RATIO);
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.shadowMap.enabled = false;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x1b3c42, 260, 800);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.15, 3000);
camera.position.set(0, 70, 190);

const hemi = new THREE.HemisphereLight(0x9ff2ff, 0x14312e, 1.05);
scene.add(hemi);

const SUN_OFFSET = new THREE.Vector3(70, 130, 50);
const sun = new THREE.DirectionalLight(0xd6f7ff, 1.7);
sun.position.copy(SUN_OFFSET);
sun.castShadow = false;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -85;
sun.shadow.camera.right = 85;
sun.shadow.camera.top = 85;
sun.shadow.camera.bottom = -85;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 420;
sun.shadow.bias = -0.0018;
scene.add(sun);
scene.add(sun.target);

let skyMesh = null;
let skyMat = null;
function buildSky() {
  const geo = new THREE.SphereGeometry(1700, 32, 16);
  skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x050e1f) },
      uHor: { value: new THREE.Color(0x175c61) },
      uLow: { value: new THREE.Color(0x0d262f) },
    },
    vertexShader: `
      varying vec3 vp;
      void main() { vp = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      varying vec3 vp;
      uniform vec3 uTop;
      uniform vec3 uHor;
      uniform vec3 uLow;
      void main() {
        float h = normalize(vp).y;
        vec3 col = mix(uHor, uTop, smoothstep(-0.02, 0.55, h));
        col = mix(uLow, col, smoothstep(-0.45, 0.02, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  skyMesh = new THREE.Mesh(geo, skyMat);
  skyMesh.frustumCulled = false;
  scene.add(skyMesh);
}
buildSky();

