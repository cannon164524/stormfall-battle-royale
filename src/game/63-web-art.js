/* =========================================================================
   REAL ART — the browser build (Run's page)
   ========================================================================= */
/* The root web build, opened in a browser (the preview / Run's page), wears
   the real CC0 models and Poly Haven photographs the repo already ships for
   the Godot build: rigged animated characters for the player and the bots,
   real town buildings, trees, rocks and treasure chests, the Emberwing
   dragon, real normal and roughness ground maps and an HDRI sky. It also
   turns on the PBR / shadow / post renderer that lives in 36-windows-gfx.js
   so the browser gets the same upgraded pipeline as the Windows exe.

   Two builds keep today's look and never enter this file's work:
   - the single-file Chromebook page (PAGE_BUILD): NO_TEXTURES, flat colour;
   - the Windows Electron exe (html.desktop): its own windows-gfx look.
   Every entry point is defensive — a missing file, a failed fetch or a slow
   network leaves the game exactly as it was. */

function webArtWanted() {
  try {
    if (PAGE_BUILD) return false;
    return !document.documentElement.classList.contains('desktop');
  } catch (e) { return false; }
}

var WA = {
  loading: null, ready: false, failed: false,
  chars: {}, models: {}, tex: {}, hdr: null, envTex: null,
  rigs: [], tick: 0, lastT: 0, terrainMat: null, dragonDone: false,
  hiddenGeo: null,
};

var WA_BASE = 'godot/art/';
var WA_CHAR_ORDER = ['soldier', 'samurai', 'robot', 'gamer', 'android'];
var WA_CHAR_FILES = {
  soldier: 'models/characters/low-poly-soldier.glb',
  samurai: 'models/characters/samurai-warrior-character.glb',
  robot: 'models/characters/humanoid-robot.glb',
  gamer: 'models/characters/anime-gamer-girl.glb',
  android: 'models/characters/glossy-white-android-robot.glb',
};
var WA_BUILDINGS = [
  'models/map/medieval-fantasy-inn.glb',
  'models/map/medieval-blacksmith-shop.glb',
  'models/map/medieval-barracks.glb',
  'models/map/medieval-bell-tower.glb',
  'models/map/medieval-farmstead.glb',
  'models/map/medieval-castle-fortress.glb',
  'models/map/medieval-castle-gate.glb',
  'models/map/medieval-market-stand.glb',
  'models/map/medieval-wooden-gazebo.glb',
];
var WA_TREES = [
  'models/map/low-poly-game-oak-tree.glb',
  'models/map/low-poly-autumn-oak-tree.glb',
  'models/map/low-poly-game-pine-tree.glb',
  'models/map/low-poly-round-pine-tree.glb',
  'models/map/low-poly-tall-pine-tree.glb',
  'models/map/low-poly-conifer-cone-tree.glb',
];
var WA_PALMS = ['models/map/low-poly-tall-palm-tree.glb'];
var WA_ROCKS = [
  'models/rocks/rock_single_A.gltf',
  'models/rocks/rock_single_C.gltf',
  'models/rocks/rock_single_E.gltf',
];
var WA_GROUND_SETS = ['sand', 'grass', 'rock', 'snow'];
var WA_TINTS = [0xffb0b0, 0xa8c8ff, 0xffd98a, 0xb4f0c4, 0xdcb4ff, 0xffc4a8];
/* The Poly Haven sky is captured for a path tracer: its sun is hundreds of
   times brighter than the scene it lights, so drawn straight it clips the whole
   sky to white and blows out the bloom. Scaled once as it is loaded, the sky
   keeps its sunset colour and the light it gives the world is a real sky's. */
var WA_HDR_EXPOSURE = 0.22;

function waHash(str) {
  var h = 2166136261;
  var s = String(str || '');
  for (var i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function waLoadModel(rel) {
  return new Promise(function (res) {
    var done = false;
    var finish = function (v) { if (!done) { done = true; res(v); } };
    try {
      if (!WA.GLTFLoader) { finish(null); return; }
      var loader = new WA.GLTFLoader();
      loader.load(WA_BASE + rel, function (g) {
        try {
          if (g && g.scene) {
            g.scene.traverse(function (o) {
              if (!o.isMesh) return;
              o.castShadow = true;
              o.receiveShadow = true;
              var mats = Array.isArray(o.material) ? o.material : [o.material];
              for (var i = 0; i < mats.length; i++) {
                if (mats[i]) {
                  mats[i]._wgPatched = true;
                  mats[i].envMapIntensity = 0.85;
                }
              }
            });
          }
          finish(g);
        } catch (e) { finish(null); }
      }, undefined, function () { finish(null); });
    } catch (e) { finish(null); }
    setTimeout(function () { finish(null); }, 15000);
  });
}

function waLoadTexture(rel, srgb) {
  return new Promise(function (res) {
    var done = false;
    var finish = function (v) { if (!done) { done = true; res(v); } };
    try {
      new THREE.TextureLoader().load(WA_BASE + rel, function (t) {
        try {
          t.wrapS = t.wrapT = THREE.RepeatWrapping;
          t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          t.anisotropy = 4;
          finish(t);
        } catch (e) { finish(null); }
      }, undefined, function () { finish(null); });
    } catch (e) { finish(null); }
    setTimeout(function () { finish(null); }, 12000);
  });
}

function webArtBoot() {
  try {
    if (!webArtWanted()) { WA.loading = Promise.resolve(); return; }
    // turn on the PBR / shadow / post renderer the Windows exe uses (36-windows-gfx)
    window.__winGfxForce = true;
    WA.loading = (function () {
      var base = new URL('vendor/', document.baseURI).href;
      return import(base + 'loaders/GLTFLoader.js').then(function (gl) {
        WA.GLTFLoader = gl.GLTFLoader;
        return import(base + 'loaders/RGBELoader.js');
      }).then(function (rl) {
        WA.RGBELoader = rl.RGBELoader;
        var jobs = [];
        // characters
        Object.keys(WA_CHAR_FILES).forEach(function (key) {
          jobs.push(waLoadModel(WA_CHAR_FILES[key]).then(function (g) {
            if (g) WA.chars[key] = g;
          }));
        });
        // buildings
        WA_BUILDINGS.forEach(function (rel) {
          jobs.push(waLoadModel(rel).then(function (g) { if (g) WA.models[rel] = g; }));
        });
        // trees + palms
        WA_TREES.concat(WA_PALMS).forEach(function (rel) {
          jobs.push(waLoadModel(rel).then(function (g) { if (g) WA.models[rel] = g; }));
        });
        // rocks
        WA_ROCKS.forEach(function (rel) {
          jobs.push(waLoadModel(rel).then(function (g) { if (g) WA.models[rel] = g; }));
        });
        // chest and dragon
        jobs.push(waLoadModel('models/map/fantasy-treasure-chest.glb').then(function (g) { if (g) WA.models.chest = g; }));
        jobs.push(waLoadModel('models/map/low-poly-orange-dragon.glb').then(function (g) { if (g) WA.models.dragon = g; }));
        // ground normal and roughness maps
        WA_GROUND_SETS.forEach(function (name) {
          jobs.push(waLoadTexture('textures/ground/' + name + '_normal.jpg', false).then(function (t) { if (t) WA.tex[name + '_normal'] = t; }));
          jobs.push(waLoadTexture('textures/ground/' + name + '_rough.jpg', false).then(function (t) { if (t) WA.tex[name + '_rough'] = t; }));
        });
        // HDRI sky
        jobs.push(new Promise(function (res) {
          var done = false;
          var finish = function (v) { if (!done) { done = true; res(v); } };
          try {
            if (!WA.RGBELoader) { finish(null); return; }
            var rl = new WA.RGBELoader();
            try { rl.setDataType(THREE.FloatType); } catch (e) {}
            rl.load(WA_BASE + 'textures/sky/belfast_sunset_puresky_2k.hdr', function (t) {
              try {
                var px = t && t.image && t.image.data;
                if (px && px.length && WA_HDR_EXPOSURE !== 1) {
                  for (var pi = 0; pi + 2 < px.length; pi += 4) {
                    px[pi] *= WA_HDR_EXPOSURE;
                    px[pi + 1] *= WA_HDR_EXPOSURE;
                    px[pi + 2] *= WA_HDR_EXPOSURE;
                  }
                }
                t.mapping = THREE.EquirectangularReflectionMapping;
                finish(t);
              } catch (e) { finish(null); }
            }, undefined, function () { finish(null); });
          } catch (e) { finish(null); }
          setTimeout(function () { finish(null); }, 15000);
        }).then(function (t) { if (t) WA.hdr = t; }));
        return Promise.all(jobs);
      }).then(function () {
        WA.ready = true;
        try { webArtApplySky(); } catch (e) {}
        // the lobby's world was built before the models arrived: dress it now
        try { webArtDressWorld(); } catch (e) {}
        try {
          if (typeof caldera !== 'undefined' && caldera && caldera.vis) webArtDressDragon(caldera.vis);
        } catch (e) {}
        try {
          if (typeof player !== 'undefined' && player && player.rig) {
            webArtDressRig(player.rig, typeof equippedSkin === 'function' ? equippedSkin().id : 'default', false);
          }
        } catch (e) {}
        try {
          if (typeof bots !== 'undefined' && bots) {
            for (var bi = 0; bi < bots.length; bi++) {
              if (bots[bi] && bots[bi].rig) webArtDressRig(bots[bi].rig, 'bot' + bi, true);
            }
          }
        } catch (e) {}
        if (!WA.tick) {
          WA.tick = 1;
          requestAnimationFrame(waTick);
        }
      });
    })().catch(function (err) {
      WA.failed = true;
      try { console.warn('web art off:', err); } catch (e) {}
    });
  } catch (e) {
    WA.failed = true;
    WA.loading = Promise.resolve();
  }
}

function webArtWait() {
  try {
    if (WA && WA.loading) return WA.loading;
  } catch (e) {}
  return Promise.resolve();
}

function webArtApplySky() {
  if (!WA.hdr) return;
  try {
    if (!WA.envTex) {
      var pm = new THREE.PMREMGenerator(renderer);
      try { pm.compileEquirectangularShader(); } catch (e) {}
      var rt = pm.fromEquirectangular(WA.hdr);
      WA.envTex = rt.texture;
    }
    scene.environment = WA.envTex;
    scene.background = WA.hdr;
    if (typeof skyMesh !== 'undefined' && skyMesh) skyMesh.visible = false;
    if (typeof sun !== 'undefined' && sun) {
      sun.color.setHex(0xffd8b0);
      sun.intensity = 1.9;
    }
    if (typeof hemi !== 'undefined' && hemi) hemi.intensity = 0.55;
  } catch (e) {}
}

/* ---- cloning skinned GLB models (rebinds the skeleton to the clone) ---- */
function waCloneSkinned(source) {
  var clone = source.clone(true);
  var srcList = [];
  var dstList = [];
  source.traverse(function (o) { srcList.push(o); });
  clone.traverse(function (o) { dstList.push(o); });
  var map = new Map();
  for (var i = 0; i < srcList.length && i < dstList.length; i++) map.set(srcList[i], dstList[i]);
  for (var j = 0; j < dstList.length; j++) {
    var d = dstList[j];
    if (!d.isSkinnedMesh) continue;
    var s = srcList[j];
    if (!s || !s.skeleton) continue;
    var bones = [];
    for (var k = 0; k < s.skeleton.bones.length; k++) {
      bones.push(map.get(s.skeleton.bones[k]) || s.skeleton.bones[k]);
    }
    var skel = new THREE.Skeleton(bones, s.skeleton.boneInverses);
    d.bind(skel, s.bindMatrix ? s.bindMatrix.clone() : new THREE.Matrix4());
  }
  return clone;
}

/* Scale a model to `targetH` metres (or its own size when targetH <= 0),
   feet on y = 0 and optionally centred on its footprint. */
function waNormalize(root, targetH, centreXZ) {
  try {
    root.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(root);
    var size = box.getSize(new THREE.Vector3());
    if (!isFinite(size.x) || !isFinite(size.y) || size.length() < 0.0001) return size;
    var s = (targetH > 0 && size.y > 0.001) ? targetH / size.y : 1;
    if (s !== 1) root.scale.multiplyScalar(s);
    root.updateMatrixWorld(true);
    box.setFromObject(root);
    root.position.y -= box.min.y;
    if (centreXZ) {
      var c = box.getCenter(new THREE.Vector3());
      root.position.x -= c.x;
      root.position.z -= c.z;
    }
  } catch (e) {}
  return new THREE.Vector3(1, 1, 1);
}

function waTint(root, hex) {
  try {
    var tint = new THREE.Color(hex);
    root.traverse(function (o) {
      if (!o.isMesh || !o.material) return;
      var mats = Array.isArray(o.material) ? o.material : [o.material];
      var out = [];
      for (var i = 0; i < mats.length; i++) {
        var m = mats[i];
        if (!m) { out.push(m); continue; }
        var c = m.clone();
        if (c.color) c.color.multiply(tint);
        c._wgPatched = true;
        out.push(c);
      }
      o.material = Array.isArray(o.material) ? out : out[0];
    });
  } catch (e) {}
}

/* ---- characters ---------------------------------------------------------- */
function waCharForSkin(id) {
  var s = String(id || 'default').toLowerCase();
  if (s === 'default' || s === 'recruit') return 'soldier';
  if (s.indexOf('warden') >= 0 || s.indexOf('samurai') >= 0) return 'samurai';
  if (s.indexOf('cinder') >= 0 || s.indexOf('striker') >= 0 || s.indexOf('magma') >= 0 || s.indexOf('ember') >= 0) return 'robot';
  if (s.indexOf('ash') >= 0 || s.indexOf('runner') >= 0) return 'gamer';
  if (s.indexOf('void') >= 0 || s.indexOf('monarch') >= 0 || s.indexOf('rift') >= 0 || s.indexOf('seer') >= 0) return 'android';
  return WA_CHAR_ORDER[waHash(s) % WA_CHAR_ORDER.length];
}

function webArtDressRig(rig, skinId, isBot) {
  try {
    if (!webArtWanted() || typeof WA === 'undefined' || !WA || !WA.ready || !rig || !rig.group || rig.wa) return;
    var key = isBot ? WA_CHAR_ORDER[waHash(String(skinId || 'bot')) % WA_CHAR_ORDER.length] : waCharForSkin(skinId);
    var entry = WA.chars[key] || WA.chars.soldier;
    if (!entry || !entry.scene) return;
    // hide the box body meshes but keep the gun mount and its flash
    var keep = {};
    if (rig.mount) rig.mount.traverse(function (o) { keep[o.uuid] = true; });
    if (rig.flash) keep[rig.flash.uuid] = true;
    rig.group.traverse(function (o) {
      if (o.isMesh && !keep[o.uuid]) o.visible = false;
    });
    var root = waCloneSkinned(entry.scene);
    root.traverse(function (o) {
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    });
    waNormalize(root, 1.82, true);
    if (isBot) {
      waTint(root, WA_TINTS[waHash(String(skinId || 'bot')) % WA_TINTS.length]);
    }
    rig.group.add(root);
    var mixer = new THREE.AnimationMixer(root);
    var actions = {};
    var anims = entry.animations || [];
    for (var i = 0; i < anims.length; i++) {
      var clip = anims[i];
      var nm = String(clip.name || '').toLowerCase();
      var act = mixer.clipAction(clip);
      if (nm.indexOf('idle') === 0 && !actions.idle) actions.idle = act;
      else if ((nm.indexOf('jog') === 0 || nm.indexOf('run') === 0) && !actions.jog) actions.jog = act;
      else if (nm.indexOf('walk') === 0 && !actions.walk) actions.walk = act;
    }
    if (!actions.idle && anims.length) actions.idle = mixer.clipAction(anims[0]);
    if (actions.idle) { actions.idle.play(); }
    rig.wa = {
      root: root, mixer: mixer, actions: actions, current: 'idle',
      last: new THREE.Vector3(), hasLast: false, speed: 0,
    };
    WA.rigs.push(rig);
  } catch (e) {}
}

function waSetRigAnim(w, name) {
  if (w.current === name) return;
  var next = w.actions[name] || w.actions.idle;
  var prev = w.actions[w.current] || w.actions.idle;
  w.current = name;
  if (!next || next === prev) return;
  try {
    if (prev) prev.fadeOut(0.2);
    next.reset();
    next.fadeIn(0.2);
    next.play();
  } catch (e) {}
}

function waUpdateRigs(dt) {
  if (!WA.rigs.length) return;
  for (var i = WA.rigs.length - 1; i >= 0; i--) {
    var rig = WA.rigs[i];
    if (!rig || !rig.group || !rig.group.parent) { WA.rigs.splice(i, 1); continue; }
    var w = rig.wa;
    if (!w) continue;
    if (!rig.group.visible) continue;
    var pos = rig.group.position;
    if (w.hasLast && dt > 0) {
      var dx = pos.x - w.last.x, dz = pos.z - w.last.z;
      var inst = Math.sqrt(dx * dx + dz * dz) / dt;
      w.speed += (inst - w.speed) * 0.25;
    }
    w.last.copy(pos);
    w.hasLast = true;
    try { w.mixer.update(dt * (w.current === 'jog' ? 1.25 : 1)); } catch (e) {}
    if (w.speed > 5.0 && w.actions.jog) waSetRigAnim(w, 'jog');
    else if (w.speed > 0.5 && w.actions.walk) waSetRigAnim(w, 'walk');
    else waSetRigAnim(w, 'idle');
  }
}

/* ---- the Emberwing ------------------------------------------------------- */
function webArtDressDragon(vis) {
  try {
    if (!webArtWanted() || typeof WA === 'undefined' || !WA || !WA.ready || !vis || !vis.wingGroup || vis.wingGroup.userData.waDragon) return;
    var entry = WA.models.dragon;
    if (!entry || !entry.scene) return;
    vis.wingGroup.userData.waDragon = true;
    for (var i = 0; i < vis.wingGroup.children.length; i++) vis.wingGroup.children[i].visible = false;
    var root = entry.scene.clone(true);
    root.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    waNormalize(root, 5.5, true);
    vis.wingGroup.add(root);
  } catch (e) {}
}

/* ---- map dressing: houses, trees, rocks and chests ----------------------- */
function waBoxOf(obj) {
  try {
    obj.updateMatrixWorld(true);
    return new THREE.Box3().setFromObject(obj);
  } catch (e) { return null; }
}

function waModelFor(list, seed) {
  for (var i = 0; i < list.length; i++) {
    var entry = WA.models[list[(seed + i) % list.length]];
    if (entry && entry.scene) return entry;
  }
  return null;
}

function waHideGroupMeshes(g) {
  g.traverse(function (o) { if (o.isMesh) o.visible = false; });
}

function waLocalPoint(group, world) {
  var v = new THREE.Vector3(world.x - group.position.x, 0, world.z - group.position.z);
  if (group.rotation && group.rotation.y) v.applyAxisAngle(new THREE.Vector3(0, 1, 0), -group.rotation.y);
  return v;
}

function waDressHouse(g, isFlat) {
  if (g.userData && g.userData.waDone) return;
  var box = waBoxOf(g);
  if (!box || !isFinite(box.min.x) || !isFinite(box.max.x)) return;
  var size = box.getSize(new THREE.Vector3());
  if (size.x < 3.5 && size.z < 3.5) return;
  var c = box.getCenter(new THREE.Vector3());
  var h = 0;
  try { h = terrainHeight(c.x, c.z); } catch (e) { h = box.min.y; }
  var top = box.max.y;
  var targetH = Math.max(4.2, Math.min(15, (top - h) * 0.96));
  var seed = waHash(Math.round(c.x * 3.1) + ':' + Math.round(c.z * 2.7));
  var entry = waModelFor(WA_BUILDINGS, seed);
  if (!entry) return;
  waHideGroupMeshes(g);
  var root = entry.scene.clone(true);
  root.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  waNormalize(root, targetH, true);
  var lp = waLocalPoint(g, c);
  root.position.set(lp.x, (isFlat ? box.min.y : h - 0.25) - g.position.y, lp.z);
  root.rotation.y = (seed % 4) * (Math.PI / 2);
  g.add(root);
  if (g.userData) g.userData.waDone = true;
}

function waDressTree(g, isPalm) {
  if (g.userData && g.userData.waDone) return;
  var box = waBoxOf(g);
  if (!box || !isFinite(box.min.x)) return;
  var size = box.getSize(new THREE.Vector3());
  var c = box.getCenter(new THREE.Vector3());
  var seed = waHash(Math.round(c.x * 5.3) + ':' + Math.round(c.z * 4.1));
  var list = isPalm ? WA_PALMS : WA_TREES;
  var entry = waModelFor(list, seed);
  if (!entry) return;
  var targetH = Math.max(3.5, size.y * 0.98);
  waHideGroupMeshes(g);
  var root = entry.scene.clone(true);
  root.traverse(function (o) { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  waNormalize(root, targetH, true);
  var lp = waLocalPoint(g, c);
  root.position.set(lp.x, box.min.y - g.position.y - 0.15, lp.z);
  g.add(root);
  if (g.userData) g.userData.waDone = true;
}

function waDressRock(o) {
  if (o.userData && o.userData.waDone) return;
  var box = waBoxOf(o);
  if (!box || !isFinite(box.min.x)) return;
  var size = box.getSize(new THREE.Vector3());
  var c = box.getCenter(new THREE.Vector3());
  var seed = waHash(Math.round(c.x * 7.1) + ':' + Math.round(c.z * 6.3));
  var entry = waModelFor(WA_ROCKS, seed);
  if (!entry) return;
  var targetH = Math.max(0.8, size.y * 1.55);
  try {
    if (!WA.hiddenGeo) {
      WA.hiddenGeo = new THREE.BufferGeometry();
      WA.hiddenGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
      WA.hiddenGeo.computeBoundingBox();
      WA.hiddenGeo.computeBoundingSphere();
    }
    o.geometry = WA.hiddenGeo;
    o.visible = true;
  } catch (e) {}
  var root = entry.scene.clone(true);
  root.traverse(function (m) { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  waNormalize(root, targetH, true);
  root.position.set(c.x, box.min.y, c.z);
  root.rotation.y = o.rotation ? o.rotation.y : 0;
  propsGroup.add(root);
  if (o.userData) o.userData.waDone = true;
}

function webArtDressWorld() {
  try {
    if (!webArtWanted() || typeof WA === 'undefined' || !WA || !WA.ready) return;
    // chests
    if (typeof chests !== 'undefined' && chests) {
      var cEntry = WA.models.chest;
      if (cEntry && cEntry.scene) {
        for (var ci = 0; ci < chests.length; ci++) {
          var ch = chests[ci];
          if (!ch || !ch.mesh || ch.mesh.userData.waChest) continue;
          ch.mesh.userData.waChest = true;
          var kids = ch.mesh.children;
          if (kids[0]) kids[0].visible = false;
          if (kids[1]) kids[1].visible = false;
          var croot = cEntry.scene.clone(true);
          croot.traverse(function (m) { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
          waNormalize(croot, ch.deep ? 1.15 : 0.92, true);
          ch.mesh.add(croot);
        }
      }
    }
    if (typeof propsGroup === 'undefined' || !propsGroup) return;
    var list = propsGroup.children.slice();
    for (var i = 0; i < list.length; i++) {
      var o = list[i];
      var kind = o && o.userData ? o.userData.wa : '';
      if (!kind) continue;
      if (kind === 'house') waDressHouse(o, false);
      else if (kind === 'house-flat') waDressHouse(o, true);
      else if (kind === 'tree') waDressTree(o, false);
      else if (kind === 'tree-classic') waDressTree(o, false);
      else if (kind === 'tree-palm') waDressTree(o, true);
      else if (kind === 'rock') waDressRock(o);
    }
  } catch (e) {}
}

/* ---- the terrain's real normal and roughness maps ------------------------ */
function waTerrainReady() {
  if (WA.terrainMat) return true;
  if (!WA.ready) return false;
  for (var i = 0; i < WA_GROUND_SETS.length; i++) {
    var n = WA_GROUND_SETS[i];
    if (!WA.tex[n + '_normal'] || !WA.tex[n + '_rough']) return false;
    if (typeof TEX === 'undefined' || !TEX['real-' + n]) return false;
  }
  return true;
}

function waBuildTerrainMaterial() {
  var m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1.0, metalness: 0.02 });
  m.envMapIntensity = 0.55;
  m.onBeforeCompile = function (shader) {
    shader.uniforms.sandMap = { value: TEX['real-sand'] };
    shader.uniforms.grassMap = { value: TEX['real-grass'] };
    shader.uniforms.rockMap = { value: TEX['real-rock'] };
    shader.uniforms.snowMap = { value: TEX['real-snow'] };
    shader.uniforms.sandN = { value: WA.tex.sand_normal };
    shader.uniforms.grassN = { value: WA.tex.grass_normal };
    shader.uniforms.rockN = { value: WA.tex.rock_normal };
    shader.uniforms.snowN = { value: WA.tex.snow_normal };
    shader.uniforms.sandR = { value: WA.tex.sand_rough };
    shader.uniforms.grassR = { value: WA.tex.grass_rough };
    shader.uniforms.rockR = { value: WA.tex.rock_rough };
    shader.uniforms.snowR = { value: WA.tex.snow_rough };
    shader.uniforms.uMap = splatMap;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;\nvarying vec3 vGroundN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position;\nvGroundN = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', [
        '#include <common>',
        'uniform sampler2D sandMap; uniform sampler2D grassMap; uniform sampler2D rockMap; uniform sampler2D snowMap;',
        'uniform sampler2D sandN; uniform sampler2D grassN; uniform sampler2D rockN; uniform sampler2D snowN;',
        'uniform sampler2D sandR; uniform sampler2D grassR; uniform sampler2D rockR; uniform sampler2D snowR;',
        'uniform float uMap;',
        'varying vec3 vGround; varying vec3 vGroundN;',
        'vec2 waUv;',
        'float waWSand; float waWGrass; float waWRock; float waWSnow; float waWSum;',
        'vec3 waGroundN; float waGroundRough;',
      ].join('\n'))
      .replace('#include <map_fragment>', [
        'waUv = vGround.xz;',
        'float waH = vGround.y;',
        'float waSlope = 1.0 - clamp(normalize(vGroundN).y, 0.0, 1.0);',
        'float wSandO = max(0.0, 1.0 - smoothstep(0.3, 2.2, waH));',
        'float wGrassO = max(0.0, smoothstep(0.7, 2.6, waH) * (1.0 - smoothstep(21.0, 34.0, waH)));',
        'float wRockO = max(0.0, smoothstep(18.0, 33.0, waH) + smoothstep(0.5, 0.9, waSlope));',
        'float wSnowO = max(0.0, smoothstep(33.0, 46.0, waH) * (1.0 - smoothstep(0.55, 0.95, waSlope)));',
        'float wSandV = max(0.0, 1.0 - smoothstep(0.2, 3.0, waH));',
        'float wAshV = max(0.0, smoothstep(0.8, 4.5, waH) * (1.0 - smoothstep(18.0, 34.0, waH)));',
        'float wRockV = max(0.0, smoothstep(10.0, 26.0, waH) + smoothstep(0.40, 0.80, waSlope));',
        'float wCrustV = max(0.0, smoothstep(34.0, 44.0, waH) * (1.0 - smoothstep(0.5, 0.9, waSlope)));',
        'waWSand = mix(wSandO, wSandV, uMap);',
        'waWGrass = mix(wGrassO, wAshV, uMap);',
        'waWRock = mix(wRockO, wRockV, uMap);',
        'waWSnow = mix(wSnowO, wCrustV, uMap);',
        'waWSum = waWSand + waWGrass + waWRock + waWSnow;',
        'if (waWSum < 0.001) { waWGrass = 1.0; waWSum = 1.0; }',
        'vec3 waGround = (',
        '  texture2D(sandMap, waUv * 0.16).rgb * waWSand +',
        '  texture2D(grassMap, waUv * 0.10).rgb * waWGrass +',
        '  texture2D(rockMap, waUv * 0.06).rgb * waWRock +',
        '  texture2D(snowMap, waUv * 0.09).rgb * waWSnow) / waWSum;',
        'vec3 waNrm = (',
        '  texture2D(sandN, waUv * 0.16).rgb * waWSand +',
        '  texture2D(grassN, waUv * 0.10).rgb * waWGrass +',
        '  texture2D(rockN, waUv * 0.06).rgb * waWRock +',
        '  texture2D(snowN, waUv * 0.09).rgb * waWSnow) / waWSum;',
        'waGroundN = normalize(waNrm * 2.0 - 1.0);',
        'waGroundRough = (',
        '  texture2D(sandR, waUv * 0.16).r * waWSand +',
        '  texture2D(grassR, waUv * 0.10).r * waWGrass +',
        '  texture2D(rockR, waUv * 0.06).r * waWRock +',
        '  texture2D(snowR, waUv * 0.09).r * waWSnow) / waWSum;',
        'float waWet = 1.0 - smoothstep(0.0, 1.1, waH);',
        'waGround *= mix(1.0, 0.55, waWet);',
        'float waDark = mix(1.0, 0.62, uMap);',
        'vec3 waTint = vColor / max(max(vColor.r, max(vColor.g, vColor.b)), 0.001);',
        'diffuseColor.rgb *= mix(vec3(1.0), waTint, 0.55) * waGround * waDark;',
      ].join('\n'))
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(waGroundRough, 0.12, 1.0);')
      .replace('#include <normal_fragment_begin>', [
        '#include <normal_fragment_begin>',
        'vec3 waWorldN = vec3(waGroundN.x, waGroundN.z, waGroundN.y);',
        'normal = normalize(normal + (viewMatrix * vec4(waWorldN, 0.0)).xyz * 0.9);',
      ].join('\n'));
  };
  m.customProgramCacheKey = function () { return 'webart-terrain'; };
  m._wgPatched = true;
  m._wgKind = 'terrain';
  return m;
}

function waTick(now) {
  requestAnimationFrame(waTick);
  try {
    if (!webArtWanted()) return;
    var t = (typeof now === 'number' ? now : performance.now()) * 0.001;
    var dt = WA.lastT ? Math.min(0.05, Math.max(0, t - WA.lastT)) : 0.016;
    WA.lastT = t;
    if (!WA.ready) return;
    // keep the HDRI environment on, even after the windows-gfx layer boots
    if (WA.envTex && scene.environment !== WA.envTex) {
      scene.environment = WA.envTex;
      scene.background = WA.hdr || scene.background;
      if (typeof skyMesh !== 'undefined' && skyMesh) skyMesh.visible = false;
    }
    // swap the terrain for the real normal/roughness material once ready
    if (!WA.terrainMat && waTerrainReady()) {
      WA.terrainMat = waBuildTerrainMaterial();
    }
    if (WA.terrainMat && typeof terrainMesh !== 'undefined' && terrainMesh && terrainMesh.material !== WA.terrainMat) {
      terrainMesh.material = WA.terrainMat;
      terrainMesh.receiveShadow = true;
      terrainMesh.castShadow = false;
    }
    waUpdateRigs(dt);
  } catch (e) {}
}

webArtBoot();
