/* =========================================================================
   BUILDING
   ========================================================================= */
const buildState = { active: false, piece: 'wall' };
const ghostMat = new THREE.MeshBasicMaterial({ color: 0x66d8ff, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide });
const ghostBad = new THREE.MeshBasicMaterial({ color: 0xff5a5a, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });

const RAMP_GEO_X = new THREE.BoxGeometry(5.66, 0.24, 4);
const RAMP_GEO_Z = new THREE.BoxGeometry(4, 0.24, 5.66);

const ghosts = {
  wall: new THREE.Mesh(new THREE.BoxGeometry(0.26, 4, 4), ghostMat),
  floor: new THREE.Mesh(new THREE.BoxGeometry(4, 0.3, 4), ghostMat),
  ramp: new THREE.Mesh(RAMP_GEO_X, ghostMat),
};
for (const k in ghosts) { ghosts[k].visible = false; ghosts[k].renderOrder = 3; scene.add(ghosts[k]); }

function wallSpecAt(px, pz, cardX, cardZ, feetY) {
  const tx = px + cardX * 2.0, tz = pz + cardZ * 2.0;
  const baseY = Math.round(feetY * 2) / 2;
  if (cardX !== 0) {
    return {
      kind: 'wall',
      x: Math.round(tx / TILE) * TILE,
      z: (Math.floor(tz / TILE) + 0.5) * TILE,
      y: baseY + 2,
      hx: 0.13, hy: 2, hz: TILE / 2,
      rotY: 0,
    };
  }
  return {
    kind: 'wall',
    x: (Math.floor(tx / TILE) + 0.5) * TILE,
    z: Math.round(tz / TILE) * TILE,
    y: baseY + 2,
    hx: TILE / 2, hy: 2, hz: 0.13,
    rotY: Math.PI / 2,
  };
}

function floorSpecAt(px, pz, cardX, cardZ, feetY) {
  const tx = px + cardX * 2.0, tz = pz + cardZ * 2.0;
  return {
    kind: 'floor',
    x: (Math.floor(tx / TILE) + 0.5) * TILE,
    z: (Math.floor(tz / TILE) + 0.5) * TILE,
    y: feetY - 0.15,
    hx: 2, hy: 0.15, hz: 2,
    rotY: 0,
  };
}

function rampSpecAt(px, pz, cardX, cardZ, feetY) {
  const tx = px + cardX * 2.0, tz = pz + cardZ * 2.0;
  return {
    kind: 'ramp',
    x: (Math.floor(tx / TILE) + 0.5) * TILE,
    z: (Math.floor(tz / TILE) + 0.5) * TILE,
    y: feetY + 2,
    cardX, cardZ,
    rotX: cardZ !== 0 ? (cardZ > 0 ? -Math.PI / 4 : Math.PI / 4) : 0,
    rotZ: cardX !== 0 ? (cardX > 0 ? Math.PI / 4 : -Math.PI / 4) : 0,
    yLow: feetY, yHigh: feetY + 4,
  };
}

function currentBuildSpec() {
  const card = Math.round(player.yaw / (Math.PI / 2)) * (Math.PI / 2);
  const fx2 = Math.sin(card), fz2 = Math.cos(card);
  const cardX = Math.abs(fx2) > Math.abs(fz2) ? Math.sign(fx2) : 0;
  const cardZ = cardX === 0 ? Math.sign(fz2) : 0;
  if (buildState.piece === 'floor') return floorSpecAt(player.pos.x, player.pos.z, cardX, cardZ, player.pos.y);
  if (buildState.piece === 'ramp') return rampSpecAt(player.pos.x, player.pos.z, cardX, cardZ, player.pos.y);
  return wallSpecAt(player.pos.x, player.pos.z, cardX, cardZ, player.pos.y);
}

function registerPiece(c) {
  builds.push(c);
  gridInsert(c);
  if (builds.length > 140) {
    const old = builds[0];
    if (old) removeCollider(old);
  }
}

function placeWall(spec, color, isBot, syncId) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(Math.max(0.24, spec.hx * 2), spec.hy * 2, Math.max(0.24, spec.hz * 2)),
    mat(color, true)
  );
  mesh.position.set(spec.x, spec.y, spec.z);
  buildGroup.add(mesh);
  const c = addBox(spec.x, spec.y, spec.z, spec.hx, spec.hy, spec.hz, mesh, { hp: 200, kind: 'build', syncId: syncId });
  c.owner = isBot ? 'bot' : 'player';
  registerPiece(c);
  return c;
}

function placeFloor(spec, color, syncId) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(4, 0.3, 4), mat(color, true));
  mesh.position.set(spec.x, spec.y, spec.z);
  buildGroup.add(mesh);
  const c = addBox(spec.x, spec.y, spec.z, spec.hx, spec.hy, spec.hz, mesh, { hp: 200, kind: 'build', syncId: syncId });
  c.owner = 'player';
  registerPiece(c);
  return c;
}

function placeRamp(spec) {
  const mesh = new THREE.Mesh((spec.cardX !== 0 ? RAMP_GEO_X : RAMP_GEO_Z).clone(), mat(0xb98a53, true));
  mesh.position.set(spec.x, spec.y, spec.z);
  mesh.rotation.set(spec.rotX, 0, spec.rotZ);
  buildGroup.add(mesh);
  ramps.push({
    cx: spec.x, cz: spec.z,
    axis: spec.cardX !== 0 ? 'x' : 'z',
    sx: spec.cardX || 0,
    sz: spec.cardZ || 0,
    yLow: spec.yLow, yHigh: spec.yHigh,
    mesh, dead: false,
  });
  if (ramps.length > 60) {
    const old = ramps.shift();
    if (old && old.mesh && old.mesh.parent) old.mesh.parent.remove(old.mesh);
  }
}

function placeBuild() {
  if (!player.alive || player.knocked) return;
  if (mod('nobuild')) return;
  // FORTNITE builds in wood, brick or metal: the piece is the selected
  // material's own, costs 10 of it and carries that material's strength
  // (61-fortnite.js). Every other mode keeps the chapter's wood.
  const fn = isFortnite();
  const freeBuild = isSandbox() || adminOn('infMats');
  const cost = freeBuild ? 0 : (fn ? FN_BUILD_COST : 10);
  const have = fn ? fnMatCount() : player.wood;
  if (have < cost) { toast('NOT ENOUGH ' + (fn ? fnMatForBuild().name : 'WOOD'), 'sub'); sfx('reload'); return; }
  const spec = currentBuildSpec();
  if (!freeBuild) { if (fn) fnMatSpend(cost); else player.wood -= cost; }
  const matDef = fn ? fnMatForBuild() : null;
  let piece = null;
  if (spec.kind === 'wall') piece = placeWall(spec, matDef ? matDef.color : 0xb98a53, false);
  else if (spec.kind === 'floor') piece = placeFloor(spec, matDef ? matDef.color : 0xb98a53);
  else placeRamp(spec);
  // the piece carries its material's own hit points: wood 150, brick 300,
  // metal 450 — Fortnite's three
  if (piece && matDef) piece.hp = matDef.hp;
  // every wall put down here goes up on the other screen too, or the friend
  // watches your body walk through a wall that is only there on your side
  if (piece && net.connected) netSend({ t: 'wall', spec: spec, syncId: piece.syncId });
  sfx('build');
  refreshHotbar();
}

function updateBuildGhost() {
  for (const k in ghosts) ghosts[k].visible = false;
  if (!buildState.active || !player.alive) return;
  const spec = currentBuildSpec();
  const g = ghosts[buildState.piece];
  if (!g) return;
  g.visible = true;
  g.position.set(spec.x, spec.y, spec.z);
  if (spec.kind === 'ramp') {
    g.geometry = spec.cardX !== 0 ? RAMP_GEO_X : RAMP_GEO_Z;
    g.rotation.set(spec.rotX, 0, spec.rotZ);
    g.material = ghostMat;
  } else {
    g.rotation.set(0, spec.rotY || 0, 0);
    const enough = isFortnite() ? fnMatCount() >= FN_BUILD_COST : player.wood >= 10;
    g.material = enough ? ghostMat : ghostBad;
  }
}

