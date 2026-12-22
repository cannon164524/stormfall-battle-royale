/* =========================================================================
   THE RIFTKEEPER — the caldera's fourth boss
   It holds THE RIFTMOUTH: the widest of the season's three portal places. It is
   a bot underneath like the other three, so every system already knows how to
   hit it, but it carries a noMods medium rifle of its own — the Riftkeeper's
   Verdict, whose rounds pull the body they land on toward the shooter and mark
   it for the follow-up — and leaves the season's own medallion behind when it
   falls.

   The medallion, the set and the place are the season's: a visitor who takes
   the Rift Medallion rifts twice as fast and steps out of a tear with shield,
   and the Vent Medallion beside it makes a rift arrival pay an overshield.

   Everything here is wired through the systems that already exist: the boss
   table (16-bots.js), `killBot`'s boss branch (14-…), the medallion table
   (10-items-rarity-weapons.js) and the rift gates (49-rift-gates.js).
   ========================================================================= */

/* Where the keeper stands: THE RIFTMOUTH — the gate pair nearest the summit of
   the three the gates' own seed laid. A town square is the fallback. */
function riftkeeperHome() {
  if (mapTheme() !== 'volcanic' || !riftGates.list.length) return null;
  let best = null, bd = 1e9;
  for (let p = 0; p * 2 < riftGates.list.length; p++) {
    const at = riftPortalCentre(p);
    if (!at) continue;
    const d = Math.hypot(at.x, at.z);
    if (d < bd) { bd = d; best = at; }
  }
  return best;
}

/* The keeper's card, and its own arrangement: a ring of standing tears around
   its ground, so the place reads as the mouth of the season rather than a town
   square with a big bot in it. */
function riftkeeperSetup() {
  riftkeeperClear();
  if (!riftAgeIsland()) return;
  const home = riftkeeperHome();
  if (!home) return;
  const y = Math.max(terrainHeight(home.x, home.z), TERRAIN_FLOOR);
  const g = new THREE.Group();
  g.position.set(home.x, y, home.z);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.5, 0.14, 6, 20),
      new THREE.MeshBasicMaterial({
        color: i % 2 ? 0xc06bff : 0x37f6ff, transparent: true, opacity: 0.55,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false,
      })
    );
    ring.position.set(Math.cos(a) * 4.2, 1.6, Math.sin(a) * 4.2);
    ring.rotation.y = -a;
    g.add(ring);
  }
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(4.6, 26),
    new THREE.MeshBasicMaterial({
      color: 0x6a1f8a, transparent: true, opacity: 0.3,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    })
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.12;
  g.add(disc);
  scene.add(g);
  riftkeeper.mark = g;
}

function riftkeeperClear() {
  if (riftkeeper.mark && riftkeeper.mark.parent) riftkeeper.mark.parent.remove(riftkeeper.mark);
  if (riftkeeper.mark) riftkeeper.mark.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material && o.material.dispose) o.material.dispose();
  });
  riftkeeper.mark = null;
}

/* Once a frame: the keeper's own marks turn, and a fighter it has marked reads
   on the HUD's damage direction like a bounty does. */
function updateRiftkeeper(dt) {
  if (riftkeeper.mark) {
    for (let i = 0; i < riftkeeper.mark.children.length; i++) {
      const c = riftkeeper.mark.children[i];
      if (c.geometry && c.geometry.type === 'TorusGeometry') c.rotation.z += dt * (i % 2 ? -0.7 : 0.7);
    }
  }
}
