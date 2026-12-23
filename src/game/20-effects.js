/* =========================================================================
   EFFECTS
   ========================================================================= */
const fx = [];
/* Tracers are pooled: building a geometry and a material per shot is what made
   automatic weapons hitch. */
/* Laser beams are pooled: each shot grabs a free additive cylinder pair and
   stretches it between the muzzle and the impact point. */
const tracerPool = [];
function tracerFX(from, to, color) {
  const tint = color || 0x9dffd8;
  let seg = null;
  for (let i = 0; i < tracerPool.length; i++) {
    if (!tracerPool[i].active) { seg = tracerPool[i]; break; }
  }
  if (!seg) {
    // the page build keeps a smaller pool: fewer cylinders standing in the
    // scene means less to draw on an integrated GPU, and 24 is still more
    // tracers than a fight ever has in the air at once
    if (tracerPool.length >= (PAGE_BUILD ? 24 : 40)) return;
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 1, 5),
      new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 1, 6),
      new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    group.add(core, glow);
    group.frustumCulled = false;
    group.visible = false;
    group.active = false;
    group.life = 0;
    group.core = core;
    group.glow = glow;
    fxGroup.add(group);
    tracerPool.push(group);
    seg = group;
  }
  const dir = to.clone().sub(from);
  const len = dir.length();
  if (len < 0.001) return;
  dir.normalize();
  seg.position.copy(from).addScaledVector(dir, len * 0.5);
  seg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  seg.scale.set(1, len, 1);
  seg.core.material.color.set(tint);
  seg.glow.material.color.set(tint);
  seg.core.material.opacity = 0.95;
  seg.glow.material.opacity = 0.32;
  seg.visible = true;
  seg.active = true;
  seg.life = 0.085;
}

/* Long guns fire a round that travels. The round is laid along the ray you
   fired, and the hit is only worked out when it arrives: whatever is on that
   line at that moment is what gets hit. If the target walked out of the line
   while the round was in the air, it is a miss — so a travelling shot has to
   be led, not just delayed. `resolve` re-traces the ray at impact time. */
const bullets = [];
function spawnTravelBullet(from, to, speed, onLand, color, resolve, homing) {
  const dist = from.distanceTo(to);
  const settle = () => {
    if (onLand) onLand(resolve ? resolve() : null);
  };
  if (bullets.length > (PAGE_BUILD ? 16 : 24) || dist < 1) { settle(); return; }
  const dir = to.clone().sub(from);
  if (dir.lengthSq() < 1e-6) { settle(); return; }
  dir.normalize();
  const bolt = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 3.2, 6),
    new THREE.MeshBasicMaterial({ color: color || 0x9dffd8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  bolt.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  bolt.position.copy(from);
  fxGroup.add(bolt);
  bullets.push({
    mesh: bolt, dir, half: 1.6, from: from.clone(), to: to.clone(), t: 0,
    travel: Math.max(0.02, dist / Math.max(1, speed)), onLand: settle,
    speed: speed, homing: homing || null, travelled: 0,
  });
}

/* A landing burst for the infinite run: light, dust and a ring, no damage. */
function groundBurst(pos, scale) {
  const p = pos.clone();
  p.y = Math.max(terrainHeight(p.x, p.z), TERRAIN_FLOOR) + 0.18;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 1.2, 40),
    new THREE.MeshBasicMaterial({ color: 0xbff6ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.copy(p);
  fxGroup.add(ring);
  fx.push({ mesh: ring, life: 0.7, max: 0.7, grow: 14 * (scale || 1), flat: true });
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.6 * (scale || 1), 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xeafcff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  core.position.copy(p).setY(p.y + 0.35);
  fxGroup.add(core);
  fx.push({ mesh: core, life: 0.3, max: 0.3, grow: 3.2 });
  for (let i = 0; i < 14; i++) {
    const dust = new THREE.Mesh(
      new THREE.SphereGeometry(0.18 + Math.random() * 0.22, 6, 4),
      new THREE.MeshBasicMaterial({ color: 0xdcefff, transparent: true, opacity: 0.65, depthWrite: false })
    );
    const a = Math.random() * TAU;
    const rr = 1.2 + Math.random() * 5.2 * (scale || 1);
    dust.position.set(p.x + Math.cos(a) * rr, p.y + 0.2 + Math.random() * 1.2, p.z + Math.sin(a) * rr);
    dust.scale.setScalar(Math.max(0.9, 2.6 * (scale || 1)));
    fxGroup.add(dust);
    fx.push({ mesh: dust, life: 0.55 + Math.random() * 0.4, max: 0.95, rise: 1.4 });
  }
  shake(0.18 * (scale || 1));
  sfx('crash');
}

function impactFX(p) {
  if (fx.length > 90) return;
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xbfffe0, transparent: true, opacity: 0.9, depthWrite: false })
  );
  m.position.copy(p);
  fxGroup.add(m);
  fx.push({ mesh: m, life: 0.12, max: 0.12 });
}

function updateFX(dt) {
  for (let i = 0; i < tracerPool.length; i++) {
    const t = tracerPool[i];
    if (!t.active) continue;
    t.life -= dt;
    if (t.life <= 0) {
      t.active = false;
      t.visible = false;
    } else {
      const k = clamp(t.life / 0.085, 0, 1);
      if (t.core) t.core.material.opacity = k * 0.95;
      if (t.glow) t.glow.material.opacity = k * 0.32;
    }
  }
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.t += dt;
    if (b.homing) {
      /* A locked round steers: it flies itself along its own heading and bends
         toward the target each frame, so a dodge has to be a real one. */
      const ref = b.homing.ref;
      const target = (ref && ref.alive && !ref.out && !ref.dropping) ? ref.pos : null;
      let close = false;
      if (target) {
        const want = new THREE.Vector3(target.x, target.y + 1.0, target.z);
        const to = want.clone().sub(b.mesh.position);
        const dist = to.length();
        if (dist > 0.001) {
          const turn = 1 - Math.exp(-2.8 * dt);
          b.dir.lerp(to.normalize(), turn).normalize();
        }
        close = dist < 1.6;
      }
      const step = (b.homing.speed || b.speed || 78) * dt;
      b.mesh.position.addScaledVector(b.dir, step);
      b.travelled += step;
      b.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.dir);
      if (close || b.travelled >= (b.homing.range || 220) || b.t > 8) {
        if (b.mesh.parent) b.mesh.parent.remove(b.mesh);
        if (b.mesh.geometry) b.mesh.geometry.dispose();
        if (b.mesh.material) b.mesh.material.dispose();
        bullets.splice(i, 1);
        if (b.onLand) b.onLand(null);
      }
      continue;
    }
    const k = clamp(b.t / b.travel, 0, 1);
    b.mesh.position.lerpVectors(b.from, b.to, k).addScaledVector(b.dir, -b.half);
    if (k >= 1) {
      if (b.mesh.parent) b.mesh.parent.remove(b.mesh);
      if (b.mesh.geometry) b.mesh.geometry.dispose();
      if (b.mesh.material) b.mesh.material.dispose();
      bullets.splice(i, 1);
      if (b.onLand) b.onLand();
    }
  }
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    f.life -= dt;
    if (f.life <= 0) {
      if (f.mesh.parent) f.mesh.parent.remove(f.mesh);
      if (f.mesh.geometry) f.mesh.geometry.dispose();
      if (f.mesh.material) f.mesh.material.dispose();
      fx.splice(i, 1);
    } else {
      f.mesh.material.opacity = clamp(f.life / f.max, 0, 1) * 0.9;
      if (f.grow) {
        const t = 1 - f.life / f.max;
        const s = 1 + (f.grow - 1) * t;
        f.mesh.scale.set(s, f.flat ? 1 : s, s);
      }
      if (f.rise) f.mesh.position.y += f.rise * dt;
    }
  }
}

const dmgLayer = document.getElementById('dmgLayer');
const hitmarkEl = document.getElementById('hitmarker');
let hitmarkT = 0;

const dmgAnchors = [];

/* One number per target that stacks up. It is pinned where the hit landed in
   world space, so looking around keeps it on the enemy but the enemy walking
   away leaves it behind. */
function damageNumber(worldPos, amount, opts) {
  opts = opts || {};
  if (!dmgLayer) return;
  if (!settingOn('dmg')) return;    // the combat readout can be turned off
  const now = state.time;
  let a = null;
  for (let i = 0; i < dmgAnchors.length; i++) {
    const x = dmgAnchors[i];
    if (x.ref === opts.ref && now - x.t < 1.1) { a = x; break; }
  }
  if (!a) {
    const p = worldPos.clone();
    const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
    p.x -= fz * 0.8;
    p.z += fx * 0.8;
    p.y += 0.3;
    const el = document.createElement('div');
    el.className = 'dmg';
    el.appendChild(document.createTextNode('0'));   // the amount, updated in place
    const v0 = p.clone().project(camera);
    if (v0.z <= 1) {
      el.style.left = ((v0.x * 0.5 + 0.5) * window.innerWidth).toFixed(1) + 'px';
      el.style.top = ((-v0.y * 0.5 + 0.5) * window.innerHeight).toFixed(1) + 'px';
    } else {
      el.style.opacity = '0';
    }
    dmgLayer.appendChild(el);
    a = { ref: opts.ref || null, pos: p, amount: 0, t: now, shield: !!opts.shield, head: !!opts.head, el };
    dmgAnchors.push(a);
    while (dmgAnchors.length > 8) removeDmgAnchor(dmgAnchors.shift());
  }
  a.amount += amount;
  a.t = now;
  if (!opts.shield) a.shield = false;
  if (opts.head) a.head = true;
  // the opponent's archetype rides under the number, so a hit teaches you what
  // you are fighting; it is a child node, never clobbered by the amount text
  if (!a.tag && opts.ref && opts.ref.role && roleBehaves(opts.ref)) {
    const tag = document.createElement('span');
    tag.className = 'dmgRole';
    tag.textContent = roleName(opts.ref);
    a.el.appendChild(tag);
    a.tag = tag;
  }
  a.el.className = 'dmg' + (a.shield ? ' shield' : '') + (a.head && !a.shield ? ' head' : '');
  a.el.firstChild.nodeValue = Math.round(a.amount);
  /* VR: the DOM number is not drawn in a headset, so the same number floats
     in the world on a plane that faces the eyes instead (62-webxr.js). The
     Damage Numbers switch above turns both off together. */
  if (typeof vrDamageAdd === 'function' && typeof vrPresenting === 'function' && vrPresenting()) {
    vrDamageAdd(a.pos, a.amount, a.shield, a.head);
  }
  a.el.classList.remove('pop');
  void a.el.offsetWidth;
  a.el.classList.add('pop');
}

function removeDmgAnchor(a) {
  if (a && a.el && a.el.parentNode) a.el.parentNode.removeChild(a.el);
}

function clearDamageNumbers() {
  for (let i = 0; i < dmgAnchors.length; i++) removeDmgAnchor(dmgAnchors[i]);
  dmgAnchors.length = 0;
}

function updateDamageNumbers() {
  if (!dmgAnchors.length) return;
  const W = window.innerWidth, H = window.innerHeight;
  for (let i = dmgAnchors.length - 1; i >= 0; i--) {
    const a = dmgAnchors[i];
    const age = state.time - a.t;
    if (age > 1.15) {
      removeDmgAnchor(a);
      dmgAnchors.splice(i, 1);
      continue;
    }
    const v = a.pos.clone().project(camera);
    if (v.z > 1) { a.el.style.opacity = '0'; continue; }
    a.el.style.left = ((v.x * 0.5 + 0.5) * W).toFixed(1) + 'px';
    a.el.style.top = ((-v.y * 0.5 + 0.5) * H).toFixed(1) + 'px';
    const fade = age > 0.8 ? Math.max(0, 1 - (age - 0.8) / 0.35) : 1;
    a.el.style.opacity = fade.toFixed(2);
  }
}

function hitmarker(kill, shield) {
  hitmarkEl.classList.add('show');
  hitmarkEl.classList.toggle('shield', !!shield);
  hitmarkEl.classList.toggle('kill', !!kill && !shield);
  clearTimeout(hitmarkT);
  hitmarkT = setTimeout(() => {
    hitmarkEl.classList.remove('show');
    hitmarkerReset();
  }, 140);
}
function hitmarkerReset() {
  hitmarkEl.classList.remove('shield');
  hitmarkEl.classList.remove('kill');
}

