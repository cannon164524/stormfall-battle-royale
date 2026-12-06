/* =========================================================================
   RAY HELPERS
   ========================================================================= */
function rayBox(o, d, c) {
  let tmin = 0, tmax = 1e9;
  if (Math.abs(d.x) < 1e-7) {
    if (o.x < c.x0 || o.x > c.x1) return -1;
  } else {
    let t1 = (c.x0 - o.x) / d.x, t2 = (c.x1 - o.x) / d.x;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  if (Math.abs(d.y) < 1e-7) {
    if (o.y < c.y0 || o.y > c.y1) return -1;
  } else {
    let t1 = (c.y0 - o.y) / d.y, t2 = (c.y1 - o.y) / d.y;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  if (Math.abs(d.z) < 1e-7) {
    if (o.z < c.z0 || o.z > c.z1) return -1;
  } else {
    let t1 = (c.z0 - o.z) / d.z, t2 = (c.z1 - o.z) / d.z;
    if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return -1;
  }
  return tmin;
}

function raySphere(o, d, cx, cy, cz, r) {
  const ox = o.x - cx, oy = o.y - cy, oz = o.z - cz;
  const b = ox * d.x + oy * d.y + oz * d.z;
  const c2 = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - c2;
  if (disc < 0) return -1;
  const s = Math.sqrt(disc);
  let t = -b - s;
  if (t < 0) t = -b + s;
  return t < 0 ? -1 : t;
}

/* Capsule (stacked spheres) so a body hitbox covers the whole torso and legs. */
function rayCapsule(o, d, cx, y0, y1, cz, r) {
  let best = -1;
  for (let i = 0; i <= 3; i++) {
    const t = raySphere(o, d, cx, y0 + (y1 - y0) * i / 3, cz, r);
    if (t >= 0 && (best < 0 || t < best)) best = t;
  }
  return best;
}

function rayTerrain(o, d, maxT) {
  let t = 0.6;
  while (t < maxT) {
    const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
    if (y <= terrainHeight(x, z)) return t;
    t += 3.0;
  }
  return maxT;
}

