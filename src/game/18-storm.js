/* =========================================================================
   STORM
   ========================================================================= */
const STORM_PHASES = [
  { wait: 34, shrink: 32, radius: 0.62, dps: 1 },
  { wait: 26, shrink: 28, radius: 0.58, dps: 2 },
  { wait: 22, shrink: 24, radius: 0.55, dps: 3 },
  { wait: 20, shrink: 21, radius: 0.5, dps: 5 },
  { wait: 18, shrink: 18, radius: 0.45, dps: 8 },
  { wait: 14, shrink: 15, radius: 0.42, dps: 10 },
  { wait: 12, shrink: 14, radius: 0.0, dps: 15 },
];

const storm = {
  center: { x: 0, z: 0 },
  targetCenter: { x: 0, z: 0 },
  startCenter: { x: 0, z: 0 },
  radius: 300,
  startRadius: 300,
  targetRadius: 300,
  phase: 0,
  state: 'waiting',
  timer: 34,
  shrinkTotal: 32,
  dps: 0,
  tick: 0,
  active: false,
  visual: null,
  ring: null,
};

function buildStormVisual() {
  if (storm.visual) return;
  const geo = new THREE.CylinderGeometry(1, 1, 1, PAGE_BUILD ? 40 : 80, 1, true);
  const stormMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: { uTime: { value: 0 }, uColor: { value: new THREE.Color(0x9a4bff) } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float b1 = sin(vUv.x * 96.0 + uTime * 1.6 + vUv.y * 12.0) * 0.5 + 0.5;
        float b2 = sin(vUv.x * 24.0 - uTime * 0.9 - vUv.y * 5.0) * 0.5 + 0.5;
        float a = 0.30 + 0.34 * b1 * b2;
        a *= smoothstep(0.0, 0.22, vUv.y);
        vec3 col = mix(uColor * 0.8, uColor * 1.9, b1 * b2);
        gl_FragColor = vec4(col, a);
      }
    `,
  });
  const cyl = new THREE.Mesh(geo, stormMat);
  cyl.frustumCulled = false;
  scene.add(cyl);
  storm.visual = cyl;

  const ringGeo = new THREE.RingGeometry(0.96, 1.0, 96);
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xd08bff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);
  storm.ring = ring;
}
buildStormVisual();

function resetStorm() {
  storm.center.x = 0; storm.center.z = 0;
  storm.startCenter = { x: 0, z: 0 };
  storm.targetCenter = { x: 0, z: 0 };
  // the ring starts over the island it is closing on: the Mini BR is a quarter
  // the span, so its first circle is too
  const startR = mapTheme() === 'mini' ? MINI_R + 60 : 300;
  storm.radius = startR;
  storm.startRadius = startR;
  storm.targetRadius = startR;
  storm.phase = 0;
  storm.state = 'waiting';
  storm.timer = STORM_PHASES[0].wait * stormScale();
  storm.shrinkTotal = STORM_PHASES[0].shrink * stormScale();
  storm.dps = 0;
  storm.tick = 0;
  storm.pulled = false;
  storm.active = false;
  if (storm.visual) storm.visual.visible = false;
  if (storm.ring) storm.ring.visible = false;
  // the volcano resets with the storm: its own cycle waits for the first
  // circle to close (47-caldera.js)
  calderaReset();
  // the rift gates close with the storm: they are laid again when the match
  // starts (49-rift-gates.js)
  riftGatesReset();
  // ... and the wildlife goes with the world it was standing in (53-wildlife.js)
  if (typeof wildlifeClear === 'function') wildlifeClear();
  // the Rift Age's own storm and tears go with the sky they tore
  // (56-rift-age.js)
  if (typeof riftStormReset === 'function') riftStormReset();
  // ... and Rift Rush's route goes with the island it climbed (57-rift-rush.js)
  if (typeof riftRushClear === 'function') riftRushClear();
  // the Riftkeeper's ground goes with the portals it stood among
  // (59-riftkeeper.js)
  if (typeof riftkeeperClear === 'function') riftkeeperClear();
  // ... and the season's gear with the ground it sat on (60-rift-gear.js)
  if (typeof minecartClear === 'function') minecartClear();
  if (typeof riftGearClear === 'function') riftGearClear();
}

function nextStormPhase() {
  const p = STORM_PHASES[storm.phase];
  if (!p) { storm.state = 'done'; return; }
  const nr = storm.radius * p.radius;
  // A truly random circle: uniform over the whole area of the old one, not the
  // line to its middle, and clipped by nothing. The next eye can sit anywhere
  // inside the ring — over open water, off a coast, far from the island's heart
  // — as long as the circle itself stays inside the one it is closing from.
  const room = Math.max(0, storm.radius - nr);
  const ang = Math.random() * TAU;
  const mv = room * Math.sqrt(Math.random());
  storm.startRadius = storm.radius;
  storm.startCenter = { x: storm.center.x, z: storm.center.z };
  storm.targetRadius = nr;
  storm.targetCenter = {
    x: storm.center.x + Math.cos(ang) * mv,
    z: storm.center.z + Math.sin(ang) * mv,
  };
  storm.state = 'closing';
  storm.shrinkTotal = p.shrink * stormScale();
  storm.timer = p.shrink * stormScale();
  storm.dps = p.dps;
  storm.phase++;
  blitzAddXp(2);
  toast('STORM CLOSING', 'sub');
  sfx('storm');
  // A rift anomaly now runs non-stop: one opens the moment a phase does, an
  // event lasts through its own close AND the next countdown — two phases
  // technically — and the next one opens the instant the last fades. Nothing
  // waits for a cooldown and nothing rolls a die.
  if (anomaly.type) {
    if (anomaly.age >= 1) endAnomaly();
    else anomaly.age++;
  }
  if (!anomaly.type && anomalyAllowed()) startAnomaly();
}

function outsideStorm(x, z) {
  return Math.hypot(x - storm.center.x, z - storm.center.z) > storm.radius;
}

function updateStorm(dt) {
  if (storm.visual) {
    storm.visual.visible = storm.active || !!state.netGuest;
    storm.ring.visible = storm.active || !!state.netGuest;
    storm.visual.material.uniforms.uTime.value = state.time;
    const R = Math.max(0.6, storm.radius);
    storm.visual.scale.set(R, 420, R);
    storm.visual.position.set(storm.center.x, 140, storm.center.z);
    storm.ring.position.set(storm.center.x, 0.35, storm.center.z);
    storm.ring.scale.set(R, R, R);
  }
  if (!storm.active) return;

  /* The friend's clock is the host's clock. Their screen is handed the phase,
     the countdown and the circle with every snapshot: running a second clock
     here would count a different number down, roll its own circles on every
     phase, and put the ring somewhere the host's ring is not. */
  const guestStorm = !!state.netGuest;

  // The last fight is a duel in the ring, not a death in the weather: when one
  // opponent is left and they are out in the storm, they are pulled into the
  // circle so the final kill is a shot and not the storm.
  if (!guestStorm && !storm.pulled && player.alive && !isGunGame()) {
    let foes = 0, lastFoe = null;
    for (let i = 0; i < bots.length; i++) {
      const b = bots[i];
      if (!b.alive || b.out || b.boss || b.hench) continue;
      foes++;
      lastFoe = b;
    }
    if (foes <= 1 && lastFoe && outsideStorm(lastFoe.pos.x, lastFoe.pos.z)) {
      storm.pulled = true;
      const a = Math.random() * TAU;
      const r = Math.max(2.5, storm.radius * 0.5);
      const px = storm.center.x + Math.cos(a) * r;
      const pz = storm.center.z + Math.sin(a) * r;
      lastFoe.pos.set(px, Math.max(terrainHeight(px, pz), TERRAIN_FLOOR) + 0.12, pz);
      lastFoe.vel.set(0, 0, 0);
      lastFoe.dropping = false;
      lastFoe.goal = null;
      if (lastFoe.rig) {
        lastFoe.rig.group.visible = true;
        lastFoe.rig.group.position.copy(lastFoe.pos);
      }
      shockwaveFX(lastFoe.pos.clone(), 3.4);
      toast('THE LAST ONE IS PULLED INTO THE CIRCLE', 'sub');
      sfx('unlock');
    }
  }

  if (!guestStorm) {
    if (storm.state === 'waiting') {
      storm.timer -= dt;
      if (storm.timer <= 0) nextStormPhase();
    } else if (storm.state === 'closing') {
      storm.timer -= dt;
      const total = storm.shrinkTotal || 1;
      const t = clamp(1 - storm.timer / total, 0, 1);
      storm.radius = lerp(storm.startRadius, storm.targetRadius, t);
      storm.center.x = lerp(storm.startCenter.x, storm.targetCenter.x, t);
      storm.center.z = lerp(storm.startCenter.z, storm.targetCenter.z, t);
      if (storm.timer <= 0) {
        storm.radius = storm.targetRadius;
        storm.center.x = storm.targetCenter.x;
        storm.center.z = storm.targetCenter.z;
        const nxt = STORM_PHASES[storm.phase];
        if (nxt) { storm.state = 'waiting'; storm.timer = nxt.wait * stormScale(); }
        else { storm.state = 'done'; }
        // anomalies keep running through the close; they fade at the next open
      }
    }
  }

  storm.tick += dt;
  if (storm.tick >= 1 && storm.dps > 0) {
    storm.tick -= 1;
    // the storm bills this screen's own body, and the host bills every body it
    // holds: billing the lobby's bots here as well would take their health twice
    if (player.alive && !player.out && !player.dropping && outsideStorm(player.pos.x, player.pos.z)) {
      hurtPlayer(storm.dps, 'Storm', true);
      flashHurt(false);
    }
    if (!guestStorm) {
      for (const b of bots) {
        if (b.alive && !b.dropping && outsideStorm(b.pos.x, b.pos.z)) damageBot(b, storm.dps, 'Storm', false, null);
      }
    }
  }
}

/* =========================================================================
   GUN GAME · THE ROLL
   Half a minute into the arms race the match rolls a die and takes one fighter
   out of it, and the whole match reads the face and the name. Time is the only
   defence: every roll is another chance to be the one, so the sooner you reach
   the top of the gun order the fewer rolls you are still sitting in. You are a
   name in the die like anyone else, so the roll can take you out mid-race.
   ========================================================================= */
const ROLL_EVERY = 30;      // seconds between rolls
const ROLL_SPIN = 2.4;      // seconds the die rattles before it settles
const ROLL_HOLD = 3;        // seconds the result stays on the card
const DIE_PIPS = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
const DIE_ICON = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"><rect x="9" y="9" width="30" height="30" rx="3"/><circle cx="17" cy="17" r="2.4" fill="currentColor"/><circle cx="24" cy="24" r="2.4" fill="currentColor"/><circle cx="31" cy="31" r="2.4" fill="currentColor"/></svg>';
const roll = { next: ROLL_EVERY, phase: 'idle', t: 0, face: 1, step: -1, shown: -1 };

/* The die face is nine cells; a face lights the pips it carries. */
function renderRollDie(face) {
  const die = document.getElementById('rollDie');
  if (!die) return;
  const pips = DIE_PIPS[clamp(face, 1, 6) - 1] || DIE_PIPS[0];
  let html = '';
  for (let i = 0; i < 9; i++) html += '<i' + (pips.indexOf(i) >= 0 ? ' class="on"' : '') + '></i>';
  die.innerHTML = html;
}

/* Everything the die can take: you and every fighter still in the match. */
function rollFighters() {
  const list = [];
  if (player.alive && !player.out) list.push({ name: 'YOU', me: true });
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (b.boss || b.out || !b.alive) continue;
    list.push({ name: b.name, bot: b });
  }
  return list;
}

function resetRoll() {
  roll.next = ROLL_EVERY;
  roll.phase = 'idle';
  roll.t = 0;
  roll.face = 1;
  roll.step = -1;
  roll.shown = -1;
  renderRollDie(1);
  const card = document.getElementById('rollCard');
  if (card) card.classList.remove('on');
  const nextEl = document.getElementById('rollNext');
  if (nextEl) nextEl.classList.add('hide');
}

function beginRoll() {
  const fighters = rollFighters();
  // one name inside the die is a race that is already decided
  if (fighters.length < 2) { roll.next = ROLL_EVERY; return; }
  roll.phase = 'spin';
  roll.t = 0;
  roll.step = -1;
  roll.shown = -1;
  const card = document.getElementById('rollCard');
  if (card) card.classList.add('on');
  const kick = document.getElementById('rollKicker');
  if (kick) kick.textContent = 'THE ROLL · ' + fighters.length + ' NAMES IN';
  const name = document.getElementById('rollName');
  if (name) name.textContent = 'ROLLING';
  const sub = document.getElementById('rollSub');
  // your name is in the die with everyone else's, and it says so
  if (sub) sub.textContent = 'ONE OF ' + fighters.length + ' LEAVES · YOURS IS IN THE DIE';
  sfx('unlock');
}

function resolveRoll() {
  const fighters = rollFighters();
  roll.face = randInt(1, 6);
  roll.t = 0;
  roll.shown = -1;
  renderRollDie(roll.face);
  if (!fighters.length) { roll.phase = 'idle'; roll.next = ROLL_EVERY; return; }
  roll.phase = 'show';
  const chosen = fighters[randInt(0, fighters.length - 1)];
  const card = document.getElementById('rollCard');
  if (card) card.classList.add('on');
  const name = document.getElementById('rollName');
  if (name) name.textContent = chosen.me ? 'YOU ARE OUT' : chosen.name + ' IS OUT';
  const sub = document.getElementById('rollSub');
  if (sub) sub.textContent = 'ROLLED A ' + roll.face + ' · OUT OF THE MATCH';
  addFeed('THE ROLL', chosen.me ? 'you' : chosen.name);
  showEventBanner('THE ROLL · ' + roll.face, chosen.me
    ? 'YOU ARE TAKEN OUT OF THE MATCH'
    : chosen.name + ' IS TAKEN OUT OF THE MATCH', DIE_ICON);
  sfx('storm');

  if (chosen.me) {
    // taken out by the die, not by a gun: the card first, then the end
    player.out = true;
    setTimeout(() => { if (!state.ended) endMatch(false, 'The Roll'); }, 1400);
    return;
  }
  const b = chosen.bot;
  b.alive = false;
  b.out = true;
  b.respawnAt = 0;
  b.knocked = false;
  b.channel = null;
  impactFX(new THREE.Vector3(b.pos.x, b.pos.y + 1.1, b.pos.z));
  shockwaveFX(b.pos.clone(), 3.2);
  sfxBodyfall(b.pos);  if (b.rig) b.rig.group.visible = false;
  const left = rollFighters();
  // the die has emptied the field: the arms race is yours
  if (left.length <= 1 && left[0] && left[0].me) {
    toast('EVERY OTHER NAME IS OUT', 'sub');
    setTimeout(() => { if (!state.ended) endMatch(true); }, 900);
  }
}

function updateGunRoll(dt) {
  const nextEl = document.getElementById('rollNext');
  const card = document.getElementById('rollCard');
  // the roll stops with the match, and with you: picked by the die, the card
  // that took you out is the last one drawn
  if (!isGunGame() || state.ended || player.out) {
    if (nextEl) nextEl.classList.add('hide');
    if (card) card.classList.remove('on');
    roll.phase = 'idle';
    roll.next = ROLL_EVERY;
    roll.shown = -1;
    return;
  }
  // the clock only runs once the drop is over and the race has started
  if (state.phase !== 'play') {
    if (nextEl) nextEl.classList.add('hide');
    return;
  }
  if (roll.phase === 'idle') {
    if (nextEl) nextEl.classList.remove('hide');
    roll.next = Math.max(0, roll.next - dt);
    const secs = Math.ceil(roll.next);
    if (secs !== roll.shown) {
      roll.shown = secs;
      if (nextEl) nextEl.innerHTML = 'ROLL IN <b>' + fmtTime(secs) + '</b> · <b>' + rollFighters().length + '</b> IN';
    }
    if (roll.next <= 0) beginRoll();
    return;
  }
  roll.t += dt;
  if (roll.phase === 'spin') {
    // the die rattles: a new face every tenth of a second and no tell in it
    const step = Math.floor(roll.t / 0.1);
    if (step !== roll.step) { roll.step = step; renderRollDie(randInt(1, 6)); }
    if (roll.t >= ROLL_SPIN) resolveRoll();
    return;
  }
  if (roll.t >= ROLL_HOLD) {
    if (card) card.classList.remove('on');
    roll.phase = 'idle';
    roll.next = ROLL_EVERY;
    roll.shown = -1;
    renderRollDie(1);
  }
}

