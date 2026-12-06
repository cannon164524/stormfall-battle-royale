/* =========================================================================
   COLLISION WORLD
   ========================================================================= */
const colliders = [];
const ramps = [];
const chests = [];
const builds = [];
// One id per piece on every screen, carried with the piece: a wall put down or
// broken here is the same wall on the other screen, and a break names it.
let nextSyncId = 1;
const GRID = 10;
const grid = new Map();

function addBox(cx, cy, cz, hx, hy, hz, mesh, opts) {
  opts = opts || {};
  const syncId = opts.syncId || nextSyncId++;
  if (syncId >= nextSyncId) nextSyncId = syncId + 1;
  const c = {
    x0: cx - hx, x1: cx + hx,
    y0: cy - hy, y1: cy + hy,
    z0: cz - hz, z1: cz + hz,
    mesh: mesh || null,
    syncId: syncId,
    hp: opts.hp || 0,
    kind: opts.kind || 'static',
    stand: opts.noStand ? false : true,
    dead: false,
    ramp: null,
  };
  colliders.push(c);
  if (mesh) mesh.userData.col = c;
  return c;
}

function gridInsert(c) {
  const x0 = Math.floor(c.x0 / GRID), x1 = Math.floor(c.x1 / GRID);
  const z0 = Math.floor(c.z0 / GRID), z1 = Math.floor(c.z1 / GRID);
  for (let i = x0; i <= x1; i++) {
    for (let j = z0; j <= z1; j++) {
      const k = i + ',' + j;
      let a = grid.get(k);
      if (!a) { a = []; grid.set(k, a); }
      a.push(c);
    }
  }
}

function rebuildGrid() {
  grid.clear();
  for (let i = 0; i < colliders.length; i++) gridInsert(colliders[i]);
}

function removeCollider(c, remote) {
  if (!c || c.dead) return;
  c.dead = true;
  // A wall broken here is broken on the other screen too: otherwise the friend
  // watches your body walk through a wall that is still standing on their screen.
  // A bot's own wall is its own business — there are far too many to send.
  if (!remote && net.connected && c.owner === 'player' && c.syncId) {
    netSend({ t: 'wallbreak', syncId: c.syncId });
  }
  const i = colliders.indexOf(c);
  if (i >= 0) colliders.splice(i, 1);
  if (c.ramp) {
    const ri = ramps.indexOf(c.ramp);
    if (ri >= 0) ramps.splice(ri, 1);
    if (c.ramp.mesh && c.ramp.mesh.parent) c.ramp.mesh.parent.remove(c.ramp.mesh);
  }
  if (c.mesh && c.mesh.parent) c.mesh.parent.remove(c.mesh);
  const bi = builds.indexOf(c);
  if (bi >= 0) builds.splice(bi, 1);
}

function damageCollider(c, dmg) {
  if (!c || !c.hp) return;
  c.hp -= dmg;
  if (c.hp <= 0) removeCollider(c);
}

const _qb1 = [];
const _qb2 = [];
const _qb3 = [];

/* Is there room for a body at (x,z) at feet height y? Used for bot side-stepping. */
function sideClear(x, z, y) {
  const list = queryNear(x, z, 2.0, _qb3);
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c.dead) continue;
    if (c.y1 < y + 0.25 || c.y0 > y + 1.6) continue;
    if (x > c.x0 - 0.45 && x < c.x1 + 0.45 && z > c.z0 - 0.45 && z < c.z1 + 0.45) return false;
  }
  return true;
}
function queryNear(x, z, r, out) {
  out = out || [];
  out.length = 0;
  const x0 = Math.floor((x - r) / GRID), x1 = Math.floor((x + r) / GRID);
  const z0 = Math.floor((z - r) / GRID), z1 = Math.floor((z + r) / GRID);
  for (let i = x0; i <= x1; i++) {
    for (let j = z0; j <= z1; j++) {
      const a = grid.get(i + ',' + j);
      if (!a) continue;
      for (let k = 0; k < a.length; k++) {
        const c = a[k];
        if (c.dead) continue;
        if (out.indexOf(c) < 0) out.push(c);
      }
    }
  }
  return out;
}

/* Highest walkable surface under (x,z), no higher than feetY + tolerance. */
function groundHeightAt(x, z, feetY, tol) {
  const T = tol === undefined ? STEP_UP : tol;
  let best = Math.max(terrainHeight(x, z), TERRAIN_FLOOR);
  const list = queryNear(x, z, 2.6, _qb1);
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (!c.stand) continue;
    if (c.y1 > feetY + T) continue;
    if (c.y1 <= best) continue;
    if (x > c.x0 - 0.12 && x < c.x1 + 0.12 && z > c.z0 - 0.12 && z < c.z1 + 0.12) best = c.y1;
  }
  for (let i = 0; i < ramps.length; i++) {
    const r = ramps[i];
    if (r.dead) continue;
    let t;
    if (r.axis === 'x') {
      if (Math.abs(z - r.cz) > 2.05) continue;
      t = ((x - (r.cx - r.sx * 2)) * r.sx) / 4;
    } else {
      if (Math.abs(x - r.cx) > 2.05) continue;
      t = ((z - (r.cz - r.sz * 2)) * r.sz) / 4;
    }
    if (t < -0.02 || t > 1.02) continue;
    const h = r.yLow + (r.yHigh - r.yLow) * clamp(t, 0, 1);
    if (h > feetY + T) continue;
    if (h > best) best = h;
  }
  return best;
}

/* Push a capsule out of solid boxes. */
function resolveCollisions(pos, feetY, radius, height) {
  for (let pass = 0; pass < 2; pass++) {
    const list = queryNear(pos.x, pos.z, radius + 1.4, _qb2);
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      if (c.y1 <= feetY + 0.18 || c.y0 >= feetY + height - 0.05) continue;
      const cx = clamp(pos.x, c.x0, c.x1);
      const cz = clamp(pos.z, c.z0, c.z1);
      const dx = pos.x - cx, dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 >= radius * radius) continue;
      if (d2 > 1e-7) {
        const d = Math.sqrt(d2);
        const push = radius - d;
        pos.x += (dx / d) * push;
        pos.z += (dz / d) * push;
      } else {
        const dl = pos.x - c.x0, dr = c.x1 - pos.x;
        const db = pos.z - c.z0, df = c.z1 - pos.z;
        const m = Math.min(dl, dr, db, df);
        if (m === dl) pos.x = c.x0 - radius;
        else if (m === dr) pos.x = c.x1 + radius;
        else if (m === db) pos.z = c.z0 - radius;
        else pos.z = c.z1 + radius;
      }
    }
  }
}

