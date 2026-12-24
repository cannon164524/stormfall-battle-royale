/* =========================================================================
   GROUPS
   ========================================================================= */
const terrainGroup = new THREE.Group();  // static terrain + water (built once)
const propsGroup = new THREE.Group();    // static-ish world props (rebuilt per match)
const buildGroup = new THREE.Group();    // player / bot structures
const dynGroup = new THREE.Group();      // loot, bots
const fxGroup = new THREE.Group();       // tracers, effects
const renderNodes = [];                  // props used for distance culling
scene.add(terrainGroup, propsGroup, buildGroup, dynGroup, fxGroup);

const _matCache = {};
function mat(color, flat) {
  const k = color + '|' + (flat ? 1 : 0);
  if (!_matCache[k]) _matCache[k] = new THREE.MeshLambertMaterial({ color, flatShading: !!flat, side: THREE.DoubleSide });
  return (typeof winGfxMat === 'function') ? winGfxMat(_matCache[k]) : _matCache[k];
}

