/* =========================================================================
   VIEW CULLING — page build only
   ========================================================================= */
/* Three.js already leaves out a mesh that is outside the camera's frustum,
   but it still walks the whole scene graph to find that out, testing every
   child of every group, and a bot is a rig of thirty-odd meshes and a gun.
   On the Chromebook build the game takes that walk itself, a whole entity at a
   time and against the same six planes: a body behind you, a loot pile off to
   the side or a house you have turned away from is set hidden, so the renderer
   never enters its subtree at all, and the rig animator skips it as well.

   The sphere each entity is tested with is taken a little wide (VIEW_CULL_MARGIN)
   so nothing pops in at the very edge of the screen. The exe never runs any of
   this: it draws what the distance pass keeps, exactly as before. */
const viewCull = {
  frustum: new THREE.Frustum(),
  mat: new THREE.Matrix4(),
  sphere: new THREE.Sphere(),
};
const VIEW_CULL_MARGIN = 1.18;

/* Is the sphere at (x, y, z) with radius r anywhere in the camera's view? */
function viewSees(x, y, z, r) {
  viewCull.sphere.center.set(x, y, z);
  viewCull.sphere.radius = r * VIEW_CULL_MARGIN;
  return viewCull.frustum.intersectsSphere(viewCull.sphere);
}

/* Once per frame, right before the renderer runs, and only in the page build.
   Every entity here is owned by this pass: it sets visible from scratch each
   frame (distance, alive, and in view), so no state from another pass is lost. */
function updateViewCull() {
  if (!PAGE_BUILD) return;
  camera.updateMatrixWorld();
  viewCull.mat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  viewCull.frustum.setFromProjectionMatrix(viewCull.mat);

  const menu = state.phase === 'menu';
  const cx = menu ? camera.position.x : player.pos.x;
  const cz = menu ? camera.position.z : player.pos.z;
  const R = menu ? 520 : RENDER_DIST;

  // bots — the whole rig with its gun, or nothing of it
  const botR = menu ? R : R * 0.62;
  const botR2 = botR * botR;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.rig) continue;
    const g = b.rig.group;
    if (!b.alive || b.out || b.remoteHide) { g.visible = false; continue; }
    const dx = b.pos.x - cx, dz = b.pos.z - cz;
    g.visible = dx * dx + dz * dz <= botR2 &&
      viewSees(b.pos.x, b.pos.y + 1.15, b.pos.z, b.boss ? 2.6 : 1.6);
  }

  // supply crates — the crate and its balloon
  for (let i = 0; i < supplyDrops.length; i++) {
    const sd = supplyDrops[i];
    const p = sd.group.position;
    sd.group.visible = viewSees(p.x, p.y + 2.2, p.z, 4.2);
  }

  // loot — a beam of light on the rare drops stands taller than the item
  const lootR = menu ? R : R * 0.6;
  const lootR2 = lootR * lootR;
  for (let i = 0; i < loot.length; i++) {
    const l = loot[i];
    if (l.dead) { l.mesh.visible = false; continue; }
    const dx = l.x - cx, dz = l.z - cz;
    const tall = !!l.special;
    l.mesh.visible = dx * dx + dz * dz <= lootR2 &&
      viewSees(l.x, l.y + (tall ? 1.8 : 0.7), l.z, tall ? 3.8 : 1.8);
  }

  // chests — floor and deep, and the glow over them
  for (let i = 0; i < chests.length; i++) {
    const c = chests[i];
    c.mesh.visible = viewSees(c.x, c.y + 1.4, c.z, 3.2);
  }

  // corpses
  for (let i = 0; i < corpses.length; i++) {
    const c = corpses[i];
    const p = c.g.position;
    const dx = p.x - cx, dz = p.z - cz;
    c.g.visible = dx * dx + dz * dz <= R * R && viewSees(p.x, p.y + 0.8, p.z, 1.8);
  }

  // vehicles — cars and boats
  for (let i = 0; i < vehicles.length; i++) {
    const v = vehicles[i];
    const p = v.group.position;
    v.group.visible = viewSees(p.x, p.y + 1.0, p.z, 4.5);
  }

  // static props — every house, tree, rock and container is one render node
  for (let i = 0; i < renderNodes.length; i++) {
    const n = renderNodes[i];
    const dx = n.cx - cx, dz = n.cz - cz;
    const lim = R + n.r;
    n.obj.visible = dx * dx + dz * dz <= lim * lim &&
      viewSees(n.cx, n.cy === undefined ? 4 : n.cy, n.cz, n.r + (n.ry || 0));
  }
}

/* Every frame is drawn through here: the page build culls the view first, the
   exe goes straight to the renderer. */
function renderView() {
  if (typeof winGfxEnsure === 'function') winGfxEnsure();
  if (typeof winGfxBeforeRender === 'function') winGfxBeforeRender();
  if (PAGE_BUILD) updateViewCull();
  if (typeof vrPresenting === 'function' && vrPresenting() &&
      typeof vrRender === 'function') {
    vrRender();
    return;
  }
  if (typeof winGfxRenderFlat === 'function' && winGfxRenderFlat()) return;
  renderer.render(scene, camera);
}
