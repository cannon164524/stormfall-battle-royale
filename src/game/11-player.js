/* =========================================================================
   PLAYER
   ========================================================================= */
const player = {
  pos: new THREE.Vector3(0, 40, 0),
  vel: new THREE.Vector3(),
  yaw: 0,
  pitch: -0.1,
  hp: 100, maxHp: 100,
  shield: 0, maxShield: 100,
  overshield: 50, maxOvershield: 50,
  lastDamage: -99,
  pocketCd: 0,
  alive: true,
  onGround: false,
  dropping: false,
  team: 0,
  knocked: false,
  bleed: 0,
  reviveT: 0,
  out: false,
  channel: null,
  gunLevel: 0,
  driving: null,
  inBus: false,
  swimming: false,
  breath: 18, drowning: false, drownAcc: 0,
  inv: [null, null, null, null, null],
  boons: [],
  attach: [],
  marked: false,
  lock: null,
  slot: 0,
  ammo: { light: 0, medium: 0, heavy: 0, shells: 0 },
  wood: 400,
  gold: 0,
  kills: 0, damage: 0,
  nextFire: 0,
  heat: 0, ventEnd: 0, overheated: false, overheatWarnAt: -99,
  reloading: false, reloadEnd: 0,
  using: null, useEnd: 0, useStart: 0,
  lastHitBy: '',
  rig: null,
};

let aimDown = false;
let rigYaw = 0;
const LOOK_SENS = 0.0026;

const input = {
  fwd: 0, right: 0,
  jump: false, fire: false, fireJust: false,
  sprint: false, lookDX: 0, lookDY: 0,
  dashJust: false, slideHeld: false,
};

/* ---------------------------------------------------------------------------
   CHARACTER RIG
   Arms are two-segment chains (shoulder, elbow, hand) so they bend instead of
   swinging like planks, and the weapon hangs off the gun hand so it is held
   rather than floating in front of the chest. The camera sits over the rig's
   right shoulder, so local -x is the side facing the player: that hand carries
   the gun and the animation is actually in view.
   --------------------------------------------------------------------------- */
const ARM_UPPER = 0.34;
const ARM_LOWER = 0.30;
const GUN_LEVEL = 1.58;   // mount pitch that cancels the rest arm bend
const GUN_LIFT = 0.16;    // bore line above the palm
const GUN_FWD = 0.16;     // keeps the wrist clear of the stock

/* Rest and aim poses. Both keep the same net arm bend, so the weapon stays
   level while the shoulder opens out. */
const POSE = {
  gunRest: { sh: -0.62, el: -0.96 },
  gunAim: { sh: -1.34, el: -0.24 },
  offRest: { sh: -0.50, el: -1.30 },
  offAim: { sh: -1.30, el: -0.36 },
};

function buildArm(sleeve, skin, accent, side) {
  const root = new THREE.Group();
  root.position.set(side * 0.42, 1.40, 0.0);

  const upper = new THREE.Mesh(new THREE.BoxGeometry(0.17, ARM_UPPER, 0.19), mat(sleeve, true));
  upper.position.y = -ARM_UPPER * 0.5;
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.1, 0.21), mat(accent, true));
  pad.position.y = -ARM_UPPER + 0.03;
  root.add(upper, pad);

  const elbow = new THREE.Group();
  elbow.position.y = -ARM_UPPER;
  const lower = new THREE.Mesh(new THREE.BoxGeometry(0.15, ARM_LOWER, 0.17), mat(sleeve, true));
  lower.position.y = -ARM_LOWER * 0.5;
  const hand = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.15, 0.18), mat(skin, true));
  hand.position.y = -ARM_LOWER - 0.06;
  elbow.add(lower, hand);
  root.add(elbow);

  return { root, elbow, hand };
}

/* Season 10 · every outfit is drawn as a person, and no two read the same
   from the neck up: the skin's id seeds its own build, hair, headwear, face,
   coat and kit. Two screens hash the same id the same way, so a friend is
   drawn as who they are, not as a recolour of the same block. */
function hashId(id) {
  let h = 2166136261;
  const s = String(id || 'default');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
const LOOK_HAIR = ['short', 'bun', 'long', 'spike', 'braid', 'crop', 'bald'];
const LOOK_HAT = ['none', 'helmet', 'cap', 'hood', 'bandana', 'crown', 'beanie'];
const LOOK_FACE = ['open', 'visor', 'mask', 'goggles', 'paint'];
const LOOK_COAT = ['sleeved', 'vest', 'poncho', 'jacket', 'plate', 'coat'];
const LOOK_KIT = ['none', 'pack', 'cape', 'shoulders', 'pack-cape'];
const LOOK_BUILD = ['slim', 'broad', 'tall', 'small'];

/* A handful of outfits carry a mark of their own, on top of the look the id
   seeds: the forged set and the coast's named ones. Add an id here for one
   more. */
const LOOK_SPECIAL = {
  mythic_tidepistol: 'halo',
  mythic_saltburst: 'horns',
  mythic_brine: 'bandolier',
  mythic_deepwater: 'eyepatch',
  mythic_ranger: 'horns',
  mythic_sluice: 'halo',
  mythic_silt: 'crest',
  exotic_undertow: 'scarf',
  exotic_coralgun: 'eyepatch',
  exotic_geyser: 'horns',
  exotic_squall: 'scarf',
  exotic_maelstrom: 'bandolier',
  exotic_beacon: 'halo',
  exotic_seawall: 'crest',
  s10_01: 'horns',
  s10_09: 'eyepatch',
  s10_17: 'scarf',
  s10_25: 'bandolier',
  s10_33: 'crest',
  s10_40: 'halo',
};

function lookFor(id) {
  const h = hashId(id);
  const at = (n, shift) => (h >>> shift) % n;
  return {
    hair: LOOK_HAIR[at(LOOK_HAIR.length, 0)],
    hat: LOOK_HAT[at(LOOK_HAT.length, 4)],
    face: LOOK_FACE[at(LOOK_FACE.length, 7)],
    coat: LOOK_COAT[at(LOOK_COAT.length, 10)],
    kit: LOOK_KIT[at(LOOK_KIT.length, 13)],
    build: LOOK_BUILD[at(LOOK_BUILD.length, 16)],
    special: LOOK_SPECIAL[id] || '',
  };
}

function makeRig(shirt, pants, skin, accent, id) {
  if (accent === undefined) accent = 0x1b2430;
  const look = lookFor(id);
  const g = new THREE.Group();
  const body = new THREE.Group();   // torso, head and arms bob as one
  g.add(body);

  const wide = look.build === 'broad' ? 1.12 : look.build === 'tall' ? 0.92 : look.build === 'small' ? 0.9 : 1;
  const tall = look.build === 'tall' ? 1.08 : look.build === 'small' ? 0.9 : 1;
  const sleeve = look.coat === 'vest' ? skin : shirt;

  // ---- the body: a wide chest over a narrower waist, not one column of box
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.5 * wide, 0.46 * tall, 0.36), mat(sleeve, true));
  torso.position.y = 0.98 * tall;
  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.62 * wide, 0.5 * tall, 0.42), mat(sleeve, true));
  chest.position.y = 1.38 * tall;
  const hip = new THREE.Mesh(new THREE.BoxGeometry(0.54 * wide, 0.2, 0.38), mat(look.coat === 'plate' ? accent : pants, true));
  hip.position.y = 0.74 * tall;
  body.add(torso, chest, hip);

  // ---- the coat: a skirt, a collar, a poncho or a plate strapped on the chest
  if (look.coat === 'coat') {
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.56 * wide, 0.42, 0.42), mat(shirt, true));
    skirt.position.y = 0.66 * tall;
    body.add(skirt);
  } else if (look.coat === 'poncho') {
    const poncho = new THREE.Mesh(new THREE.BoxGeometry(0.86 * wide, 0.3, 0.56), mat(shirt, true));
    poncho.position.y = 1.5 * tall;
    body.add(poncho);
  } else if (look.coat === 'jacket') {
    const collar = new THREE.Mesh(new THREE.BoxGeometry(0.5 * wide, 0.12, 0.4), mat(accent, true));
    collar.position.y = 1.62 * tall;
    body.add(collar);
  } else if (look.coat === 'plate') {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.6 * wide, 0.4, 0.1), mat(accent, true));
    plate.position.set(0, 1.4 * tall, 0.24);
    body.add(plate);
  }

  // ---- neck and head, so the head sits on the body rather than on the collar
  const neck = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.16, 0.2), mat(skin, true));
  neck.position.y = 1.56 * tall;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.42), mat(skin, true));
  head.position.y = 1.84 * tall;
  body.add(neck, head);

  /* The face: eyes and a brow, a visor, a mask, goggles, or warpaint. A helmet
     over a blank box used to be the whole head for every outfit.

     Everything hung on the head is measured from the head's own centre, never
     from the ground: a part parented to the head sat at its absolute height
     again, so every hat, eye and halo rode a whole head too high. */
  const dark = mat(0x14181f, true);
  const eye = (x) => {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.06, 0.03), dark);
    e.position.set(x * 0.1 * wide, 0.04 * tall, 0.2);
    head.add(e);
  };
  if (look.face === 'open' || look.face === 'paint') {
    eye(-1); eye(1);
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.28 * wide, 0.035, 0.03), mat(skin, true));
    brow.position.set(0, 0.14 * tall, 0.2);
    const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.03), dark);
    mouth.position.set(0, -0.1 * tall, 0.205);
    head.add(brow, mouth);
    if (look.face === 'paint') {
      const paint = new THREE.Mesh(new THREE.BoxGeometry(0.34 * wide, 0.1, 0.02), mat(accent, true));
      paint.position.set(0, 0.02 * tall, 0.212);
      head.add(paint);
    }
  } else if (look.face === 'visor') {
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.1, 0.04), mat(0x0a0f16, true));
    visor.position.set(0, 0.04 * tall, 0.21);
    head.add(visor);
  } else if (look.face === 'mask') {
    const mask = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.24, 0.06), mat(accent, true));
    mask.position.set(0, -0.02 * tall, 0.2);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.03, 0.02), dark);
    slit.position.set(0, 0.06 * tall, 0.24);
    head.add(mask, slit);
  } else if (look.face === 'goggles') {
    for (const x of [-1, 1]) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.05), mat(0x9fe8ff, true));
      lens.position.set(x * 0.1 * wide, 0.06 * tall, 0.21);
      head.add(lens);
    }
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.46 * wide, 0.06, 0.44), mat(accent, true));
    strap.position.y = 0.06 * tall;
    head.add(strap);
  }

  // ---- hair, sitting on the head: its cap hugs the crown rather than floating
  if (look.hair !== 'bald') {
    const hairMat = mat(accent, true);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 0.44), hairMat);
    cap.position.y = 0.16 * tall;
    head.add(cap);
    if (look.hair === 'long' || look.hair === 'braid') {
      const back = new THREE.Mesh(
        new THREE.BoxGeometry(look.hair === 'braid' ? 0.12 : 0.4, look.hair === 'braid' ? 0.7 : 0.5, 0.12),
        hairMat
      );
      back.position.set(0, -0.06 * tall, -0.24);
      head.add(back);
    } else if (look.hair === 'bun') {
      const bun = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), hairMat);
      bun.position.set(0, 0.1 * tall, -0.24);
      head.add(bun);
    } else if (look.hair === 'spike') {
      for (const x of [-1, 0, 1]) {
        const spike = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.1), hairMat);
        spike.position.set(x * 0.13 * wide, 0.26 * tall, -0.02);
        head.add(spike);
      }
    } else if (look.hair === 'crop') {
      const fringe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.08), hairMat);
      fringe.position.set(0, 0.18 * tall, 0.2);
      head.add(fringe);
    }
  }

  /* ---- headwear, worn on the head rather than floating over it: every hat is
     measured from the crown, so its box sits on the skull. A hat no longer needs
     hair under it — a bald head wears one too. */
  if (look.hat !== 'none') {
    const hatMat = mat(accent, true);
    if (look.hat === 'helmet') {
      const helmet = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.48), hatMat);
      helmet.position.y = 0.24 * tall;
      head.add(helmet);
    } else if (look.hat === 'cap') {
      const brim = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.56), hatMat);
      brim.position.set(0, 0.2 * tall, 0.1);
      head.add(brim);
    } else if (look.hat === 'hood') {
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.26, 0.5), hatMat);
      hood.position.set(0, 0.17 * tall, -0.05);
      head.add(hood);
    } else if (look.hat === 'bandana') {
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.08, 0.46), hatMat);
      band.position.y = 0.18 * tall;
      head.add(band);
    } else if (look.hat === 'beanie') {
      const beanie = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.46), hatMat);
      beanie.position.set(0, 0.22 * tall, -0.02);
      head.add(beanie);
    } else if (look.hat === 'crown') {
      const ring = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.44), hatMat);
      ring.position.y = 0.23 * tall;
      head.add(ring);
    }
  }

  // ---- kit: a backpack, a cape, both, or shoulder plates
  if (look.kit === 'pack' || look.kit === 'pack-cape') {
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.58, 0.24), mat(0x3a434f, true));
    pack.position.set(0, 1.3 * tall, -0.3);
    body.add(pack);
  }
  if (look.kit === 'cape' || look.kit === 'pack-cape') {
    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.6 * wide, 0.92, 0.06), mat(accent, true));
    cape.position.set(0, 1.1 * tall, -0.33);
    body.add(cape);
  }
  if (look.kit === 'shoulders' || look.kit === 'pack-cape') {
    const shL = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.36), mat(accent, true));
    shL.position.set(-0.5 * wide, 1.56 * tall, 0.02);
    const shR = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.18, 0.36), mat(accent, true));
    shR.position.set(0.5 * wide, 1.56 * tall, 0.02);
    body.add(shL, shR);
  }

  /* ---- a mark of their own on a handful of outfits, on top of the look:
     the forged set and the coast's named ones (LOOK_SPECIAL) */
  if (look.special === 'halo') {
    const halo = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.5), mat(accent, true));
    halo.position.y = 0.34 * tall;
    halo.rotation.x = 0.18;
    head.add(halo);
  } else if (look.special === 'horns') {
    for (const x of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.22, 0.07), mat(0xd8cbb0, true));
      horn.position.set(x * 0.17 * wide, 0.26 * tall, -0.04);
      horn.rotation.z = -x * 0.34;
      head.add(horn);
    }
  } else if (look.special === 'eyepatch') {
    const patch = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.12, 0.03), mat(0x14181f, true));
    patch.position.set(0.1 * wide, 0.04 * tall, 0.215);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.46 * wide, 0.05, 0.45), mat(0x14181f, true));
    strap.position.set(0, 0.1 * tall, 0.02);
    strap.rotation.z = 0.26;
    head.add(patch, strap);
  } else if (look.special === 'bandolier') {
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.08), mat(0x8b6a3a, true));
    belt.position.set(0, 1.36 * tall, 0.22);
    belt.rotation.z = 0.5;
    body.add(belt);
    for (let i = 0; i < 3; i++) {
      const shell = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, 0.07), mat(0xd8b060, true));
      shell.position.set(-0.16 + i * 0.16, 1.26 * tall + i * 0.16, 0.24);
      body.add(shell);
    }
  } else if (look.special === 'crest') {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.34), mat(accent, true));
    fin.position.set(0, 0.26 * tall, -0.02);
    head.add(fin);
  } else if (look.special === 'scarf') {
    const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.34), mat(accent, true));
    scarf.position.y = 1.64 * tall;
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.08), mat(accent, true));
    tail.position.set(0.12 * wide, 1.4 * tall, -0.24);
    body.add(scarf, tail);
  }

  const gunArm = buildArm(sleeve, skin, accent, -1);
  const offArm = buildArm(sleeve, skin, accent, 1);
  gunArm.root.rotation.x = POSE.gunRest.sh;
  gunArm.root.rotation.z = 0.14;       // held a little across the chest
  gunArm.elbow.rotation.x = POSE.gunRest.el;
  offArm.root.rotation.x = POSE.offRest.sh;
  offArm.root.rotation.z = -0.18;      // support hand reaches for the gun
  offArm.elbow.rotation.x = POSE.offRest.el;
  body.add(gunArm.root, offArm.root);

  const legW = 0.26 * wide;
  const legL = new THREE.Mesh(new THREE.BoxGeometry(legW, 0.74, 0.28), mat(pants, true));
  legL.position.set(-0.18 * wide, 0.4, 0);
  const bootL = new THREE.Mesh(new THREE.BoxGeometry(0.28 * wide, 0.16, 0.4), mat(accent, true));
  bootL.position.set(0, -0.36, 0.04);
  legL.add(bootL);

  const legR = new THREE.Mesh(new THREE.BoxGeometry(legW, 0.74, 0.28), mat(pants, true));
  legR.position.set(0.18 * wide, 0.4, 0);
  const bootR = new THREE.Mesh(new THREE.BoxGeometry(0.28 * wide, 0.16, 0.4), mat(accent, true));
  bootR.position.set(0, -0.36, 0.04);
  legR.add(bootR);

  // The mount is parented to the gun hand, so the weapon travels with the arm.
  const mount = new THREE.Group();
  mount.rotation.x = GUN_LEVEL;
  gunArm.hand.add(mount);

  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 6, 4),
    new THREE.MeshBasicMaterial({ color: 0xffd97a, map: TEX.glow || null, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  mount.add(flash);

  g.add(body, legL, legR);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  flash.castShadow = false;

  return {
    group: g, body, legL, legR,
    armGun: gunArm.root, elbowGun: gunArm.elbow, handGun: gunArm.hand,
    armOff: offArm.root, elbowOff: offArm.elbow,
    mount, flash, weaponType: null, muzzleZ: 0.6,
    flashT: 0, kickT: 0, aimBlend: 0, switchT: 0, look: look,
    emote: null,
  };
}

/* --- one blocky 3D model per gun, built from primitives. Everything is
   modelled around the bore line (y = 0, z = 0 sits in the grip) and the
   returned tip is the muzzle, which is where the flash and tracer start. --- */
/* The flooded Season 10 arsenal gets its own bodies instead of borrowing the
   old ones. Each entry drives the same primitive builder below with its own
   receiver, barrel, stock, magazine, sight and hardware, so a Silt and a
   Maelstrom are not the same gun in two colours. */
const FLOOD_GUN_3D = {
  silt:       { rw:.085, rh:.13, rl:.32, bl:.24, br:.021, stock:'fold', mag:'box', mh:.2, sight:'reddot', tint:0x3a4652, extra:'vents', tip:.52 },
  maelstrom:  { rw:.105, rh:.17, rl:.36, bl:.18, br:.026, stock:'none', mag:'drumSide', mh:.2, sight:'iron', tint:0x40303c, extra:'vents', tip:.5 },
  jetsam:     { rw:.075, rh:.11, rl:.28, bl:.12, br:.02, stock:'none', mag:'box', mh:.18, sight:'iron', tint:0x4a3d32, extra:'hook', tip:.42 },
  gutter:     { rw:.08, rh:.12, rl:.24, bl:.34, br:.018, stock:'none', mag:'cylinder', mh:.16, sight:'iron', tint:0x3b3b44, extra:'hook', tip:.6 },
  sump:       { rw:.1, rh:.14, rl:.4, bl:.34, br:.028, stock:'solid', mag:'tube', mh:.17, sight:'iron', tint:0x4b3a2c, extra:'pump', tip:.74 },
  ranger:     { rw:.09, rh:.13, rl:.46, bl:.44, br:.024, stock:'solid', mag:'tube', mh:.16, sight:'scope', tint:0x4f3d2b, extra:'pump', tip:.92 },
  flotsam:    { rw:.09, rh:.13, rl:.5, bl:.3, br:.022, stock:'solid', mag:'box', mh:.24, sight:'reddot', tint:0x35414b, extra:'rail', tip:.78 },
  wreck:      { rw:.11, rh:.16, rl:.48, bl:.28, br:.025, stock:'skeleton', mag:'box', mh:.25, sight:'carry', tint:0x413642, extra:'grip', tip:.76 },
  seawall:    { rw:.12, rh:.18, rl:.54, bl:.34, br:.027, stock:'solid', mag:'boxBig', mh:.26, sight:'carry', tint:0x33404a, extra:'bipod', tip:.88 },
  spillway:   { rw:.11, rh:.15, rl:.44, bl:.3, br:.032, stock:'solid', mag:'drumSide', mh:.2, sight:'reddot', tint:0x46383a, extra:'vents', tip:.78 },
  sluice:     { rw:.08, rh:.12, rl:.6, bl:.52, br:.018, stock:'solid', mag:'box', mh:.12, sight:'scopeBig', tint:0x35434a, extra:'bipod', tip:1.1 },
  beacon:     { rw:.08, rh:.12, rl:.54, bl:.46, br:.019, stock:'solid', mag:'box', mh:.16, sight:'scope', tint:0x3d4550, extra:'antenna', tip:.98 },
  /* Chapter 2 — the caldera's arsenal, with bodies of its own: a fast rifle,
     a hard SMG, the long red-eye rifle, the burst pistol, the pump, the cells
     bank, the spore launcher, the minigun and the three boss mythics. */
  scoria:        { rw:.088, rh:.13, rl:.5, bl:.3, br:.021, stock:'solid', mag:'box', mh:.22, sight:'reddot', tint:0x3e3430, extra:'rail', tip:.78 },
  cinder:        { rw:.1, rh:.16, rl:.4, bl:.2, br:.025, stock:'fold', mag:'box', mh:.24, sight:'reddot', tint:0x452f2a, extra:'vents', tip:.56 },
  magma:         { rw:.08, rh:.12, rl:.62, bl:.5, br:.018, stock:'solid', mag:'box', mh:.16, sight:'scope', tint:0x4a352c, extra:'bipod', tip:1.08 },
  emberburst:    { rw:.075, rh:.11, rl:.26, bl:.12, br:.02, stock:'none', mag:'box', mh:.16, sight:'iron', tint:0x4b332c, extra:'hook', tip:.4 },
  trenchbreaker: { rw:.1, rh:.15, rl:.42, bl:.36, br:.03, stock:'solid', mag:'tube', mh:.17, sight:'iron', tint:0x46352a, extra:'pump', tip:.76 },
  pulseblaster:  { rw:.09, rh:.13, rl:.44, bl:.28, br:.022, stock:'skeleton', mag:'box', mh:.2, sight:'reddot', tint:0x2f4a4e, extra:'rail', tip:.7 },
  sporecaster:   { rw:.12, rh:.17, rl:.36, bl:.16, br:.04, stock:'solid', mag:'drumSide', mh:.22, sight:'iron', tint:0x3d4a32, extra:'vents', tip:.56 },
  vulcanminigun: { rw:.14, rh:.2, rl:.5, bl:.36, br:.036, stock:'solid', mag:'drumSide', mh:.28, sight:'carry', tint:0x4a2f2a, extra:'bipod', tip:.9 },
  warden_mythic: { rw:.1, rh:.15, rl:.56, bl:.34, br:.024, stock:'skeleton', mag:'boxBig', mh:.26, sight:'scope', tint:0x3a2f34, extra:'rail', tip:.86 },
  ash_mythic:    { rw:.13, rh:.18, rl:.34, bl:.14, br:.05, stock:'solid', mag:'drumSide', mh:.24, sight:'iron', tint:0x4a2a20, extra:'vents', tip:.54 },
  slagmaw_mythic: { rw:.12, rh:.17, rl:.4, bl:.34, br:.038, stock:'solid', mag:'tube', mh:.19, sight:'reddot', tint:0x502b22, extra:'pump', tip:.76 },
};

function buildWeaponModel(type) {
  const raw = type;
  if (SPECIAL_BASE[type]) type = SPECIAL_BASE[type];
  const gold = raw.indexOf('mythic') === 0;
  const neon = raw.indexOf('exotic') === 0;
  const floodKey = raw.replace(/^(mythic_|exotic_)/, '');
  const floodStyle = FLOOD_GUN_3D[floodKey];

  // A real model file from assets/models, when the pack has this gun: it is the
  // gun carried in hand, not a stack of primitives. A mythic or exotic copy
  // wears the same mesh in its own tint.
  const real = floodStyle ? GUN_MODELS[floodKey] : null;
  if (real) {
    const group = real.clone(true);
    group.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = true;
      if (gold || neon) {
        o.material = o.material.clone();
        o.material.color.setHex(gold ? 0xf2c14e : 0x3ff5ff);
      }
    });
    return { group, tip: GUN_MODEL_TIP[floodKey] || floodStyle.tip };
  }

  const g = new THREE.Group();
  const metal = mat(0x2b3038, true);
  const dark = mat(0x161c22, true);
  const poly = mat(0x3d4450, true);
  const steel = mat(0x4d5665, true);
  const wood = mat(0x8b5a2f, true);
  const accent = gold ? mat(0xf2c14e, true) : neon ? mat(0x3ff5ff, true) : mat(0x6d7787, true);
  const glass = new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.85 });
  const glowRed = new THREE.MeshBasicMaterial({ color: 0xff4d5e });
  const glowTeal = new THREE.MeshBasicMaterial({ color: 0x5eead4 });

  function box(w, h, d, m, x, y, z, rx, ry, rz) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx || 0, ry || 0, rz || 0);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  }
  function cyl(r1, r2, h, m, x, y, z, axis) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 8), m);
    c.position.set(x, y, z);
    if (axis === 'z') c.rotation.x = Math.PI / 2;
    else if (axis === 'x') c.rotation.z = Math.PI / 2;
    c.castShadow = true;
    g.add(c);
    return c;
  }
  // a few rail notches, so rifles read as rifles even from behind
  function rail(x, z, len) {
    for (let i = 0; i < 4; i++) box(0.05, 0.022, len * 0.16, dark, x, 0.1, z - len / 2 + (i + 0.5) * (len / 4));
  }

  let tip = 0.6;

  if (floodStyle) {
    /* One parameterised body for the flooded arsenal: same primitives as the
       old guns, arranged per gun so each one reads at a glance. */
    const st = floodStyle;
    const tint = mat(st.tint, true);
    const gripMat = st.stock === 'solid' ? wood : poly;
    const front = st.rl / 2;
    const rear = -st.rl / 2;

    box(st.rw, st.rh, st.rl, tint, 0, 0, 0);                    // receiver
    box(st.rw * 0.82, st.rh * 0.5, st.rl * 0.46, metal, 0, st.rh * 0.34, st.rl * 0.06);
    box(st.rw * 0.55, st.rh * 0.4, st.rl * 0.58, st.stock === 'solid' ? wood : poly,
      0, -st.rh * 0.42, st.rl * 0.1);                           // fore-end
    cyl(st.br, st.br, st.bl, dark, 0, st.rh * 0.08, front + st.bl / 2, 'z');
    cyl(st.br * 1.45, st.br * 1.45, st.bl * 0.13, accent, 0, st.rh * 0.08, front + st.bl * 0.94, 'z');
    if (st.extra === 'vents') {
      for (let i = 0; i < 3; i++) {
        box(st.rw * 1.02, st.rh * 0.1, st.rl * 0.05, dark, 0, st.rh * (0.18 - i * 0.12), st.rl * (0.02 + i * 0.07));
      }
    }
    if (st.extra === 'rail') rail(0, st.rl * 0.18, st.rl * 0.5);

    // stock
    if (st.stock === 'solid') {
      box(st.rw * 0.72, st.rh * 0.78, st.rl * 0.5, gripMat, 0, -st.rh * 0.08, rear - st.rl * 0.22, 0.04);
      box(st.rw * 0.76, st.rh * 0.9, st.rl * 0.06, dark, 0, -st.rh * 0.1, rear - st.rl * 0.46);
    } else if (st.stock === 'skeleton') {
      box(st.rw * 0.5, st.rh * 0.18, st.rl * 0.46, dark, 0, st.rh * 0.12, rear - st.rl * 0.2);
      box(st.rw * 0.5, st.rh * 0.18, st.rl * 0.46, dark, 0, -st.rh * 0.24, rear - st.rl * 0.2);
      box(st.rw * 0.6, st.rh * 0.7, st.rl * 0.05, dark, 0, -st.rh * 0.06, rear - st.rl * 0.42);
    } else if (st.stock === 'fold') {
      box(st.rw * 0.42, st.rh * 0.9, st.rl * 0.06, dark, 0, -st.rh * 0.02, rear - st.rl * 0.04);
      box(st.rw * 0.34, st.rh * 0.16, st.rl * 0.28, dark, 0, st.rh * 0.04, rear - st.rl * 0.16);
    }

    // magazine
    if (st.mag === 'box' || st.mag === 'boxBig') {
      const mw = st.mag === 'boxBig' ? st.rw * 0.9 : st.rw * 0.66;
      box(mw, st.mh, st.rl * 0.2, poly, 0, -st.rh * 0.5 - st.mh / 2, st.rl * 0.12, 0.16);
    } else if (st.mag === 'drumSide') {
      cyl(st.mh * 0.55, st.mh * 0.55, 0.09, dark, st.rw * 0.62, -st.rh * 0.5, st.rl * 0.08, 'x');
      cyl(st.mh * 0.18, st.mh * 0.18, 0.11, accent, st.rw * 0.62, -st.rh * 0.5, st.rl * 0.08, 'x');
    } else if (st.mag === 'tube') {
      cyl(st.br * 1.5, st.br * 1.5, st.bl * 0.86, dark, 0, -st.rh * 0.34, front + st.bl * 0.4, 'z');
    } else if (st.mag === 'cylinder') {
      cyl(st.rh * 0.62, st.rh * 0.62, st.rl * 0.34, dark, 0, -st.rh * 0.1, st.rl * 0.12, 'z');
      cyl(st.rh * 0.2, st.rh * 0.2, st.rl * 0.36, accent, 0, -st.rh * 0.1, st.rl * 0.12, 'z');
    }
    box(st.rw * 0.52, st.rh * 1.35, st.rl * 0.16, gripMat, 0, -st.rh * 0.95, -st.rl * 0.1, 0.2);

    // sight
    if (st.sight === 'scope' || st.sight === 'scopeBig') {
      const big = st.sight === 'scopeBig';
      const sl = big ? 0.3 : 0.22;
      const r = big ? 0.055 : 0.043;
      cyl(r, r, sl, dark, 0, st.rh * 0.5 + 0.075, 0.02, 'z');
      cyl(r * 1.25, r * 1.25, 0.02, glass, 0, st.rh * 0.5 + 0.075, 0.02 + sl / 2, 'z');
      box(0.04, 0.06, 0.05, dark, 0, st.rh * 0.5 + 0.035, 0.02 - sl * 0.28);
      box(0.04, 0.06, 0.05, dark, 0, st.rh * 0.5 + 0.035, 0.02 + sl * 0.28);
      box(0.02, 0.03, 0.02, accent, 0, st.rh * 0.5 + 0.12, 0.02 - sl * 0.3);
    } else if (st.sight === 'reddot') {
      box(st.rw * 0.6, 0.1, 0.13, dark, 0, st.rh * 0.5 + 0.05, st.rl * 0.1);
      box(st.rw * 0.46, 0.055, 0.015, glass, 0, st.rh * 0.5 + 0.06, st.rl * 0.1 + 0.07);
      box(0.02, 0.03, 0.03, accent, 0, st.rh * 0.5 + 0.105, st.rl * 0.1);
    } else if (st.sight === 'carry') {
      box(st.rw * 0.2, 0.06, st.rl * 0.5, dark, 0, st.rh * 0.5 + 0.07, st.rl * 0.06);
      box(0.04, 0.09, 0.04, dark, 0, st.rh * 0.5 + 0.04, st.rl * 0.28);
      box(0.04, 0.09, 0.04, dark, 0, st.rh * 0.5 + 0.04, -st.rl * 0.16);
    } else {
      box(0.02, 0.055, 0.02, accent, 0, st.rh * 0.5 + 0.025, front - 0.04);
      box(0.05, 0.045, 0.02, accent, 0, st.rh * 0.5 + 0.02, rear + 0.02);
    }

    // hardware that gives a gun its silhouette
    if (st.extra === 'pump') {
      box(st.rw * 0.95, st.rh * 0.7, st.rl * 0.34, wood, 0, -st.rh * 0.32, front + st.bl * 0.34);
      box(st.rw * 1.02, 0.025, st.rl * 0.08, dark, 0, st.rh * 0.02, front + st.bl * 0.34);
    } else if (st.extra === 'bipod') {
      box(0.025, 0.28, 0.025, dark, -0.055, -0.18, front + 0.08, 0, 0, -0.42);
      box(0.025, 0.28, 0.025, dark, 0.055, -0.18, front + 0.08, 0, 0, 0.42);
      box(0.1, 0.03, 0.05, dark, 0, -0.02, front + 0.08);
    } else if (st.extra === 'hook') {
      cyl(0.03, 0.03, 0.12, dark, 0, -0.2, -0.02, 'x');
      box(0.02, 0.08, 0.02, accent, 0, -0.26, -0.02);
    } else if (st.extra === 'antenna') {
      cyl(0.008, 0.008, 0.3, accent, -st.rw * 0.4, st.rh * 0.8 + 0.14, rear + 0.06);
      box(0.03, 0.02, 0.03, dark, -st.rw * 0.4, st.rh * 0.8 + 0.29, rear + 0.06);
    } else if (st.extra === 'grip') {
      box(0.045, 0.15, 0.05, dark, 0, -st.rh * 0.62, front - 0.1, -0.35);
    }

    tip = st.tip;
  } else if (type === 'pistol') {
    box(0.075, 0.1, 0.32, metal, 0, 0.01, 0.02);          // slide
    box(0.07, 0.06, 0.22, dark, 0, -0.07, 0.0);           // frame
    cyl(0.026, 0.026, 0.08, steel, 0, 0.02, 0.22, 'z');   // barrel crown
    box(0.08, 0.26, 0.11, poly, 0, -0.2, -0.08, 0.2);     // grip
    box(0.03, 0.05, 0.1, dark, 0, -0.09, 0.1);            // trigger guard
    box(0.02, 0.03, 0.025, accent, 0, 0.075, 0.16);       // front sight
    box(0.04, 0.03, 0.025, accent, 0, 0.075, -0.1);       // rear sight
    tip = 0.26;
  } else if (type === 'silenced') {
    box(0.075, 0.1, 0.28, metal, 0, 0.01, 0.0);
    box(0.07, 0.06, 0.22, dark, 0, -0.07, -0.02);
    box(0.08, 0.26, 0.11, poly, 0, -0.2, -0.1, 0.2);
    box(0.02, 0.04, 0.09, dark, 0, -0.09, 0.08);
    cyl(0.05, 0.05, 0.34, dark, 0, 0.02, 0.3, 'z');       // suppressor body
    cyl(0.054, 0.054, 0.03, accent, 0, 0.02, 0.46, 'z');  // end cap
    box(0.045, 0.03, 0.025, accent, 0, 0.075, -0.08);     // tall rear sight
    tip = 0.48;
  } else if (type === 'smg') {
    box(0.1, 0.16, 0.4, metal, 0, 0.0, 0.0);              // receiver
    box(0.09, 0.09, 0.2, poly, 0, -0.02, 0.26);           // handguard
    cyl(0.025, 0.025, 0.16, dark, 0, 0.02, 0.44, 'z');    // barrel
    box(0.05, 0.05, 0.05, accent, 0, 0.02, 0.5);          // muzzle
    box(0.08, 0.24, 0.1, poly, 0, -0.2, 0.0, 0.12);       // magazine
    box(0.06, 0.17, 0.08, dark, 0, -0.15, -0.08, 0.1);    // grip
    box(0.03, 0.03, 0.18, accent, 0, 0.095, 0.06);        // top rail
    box(0.09, 0.07, 0.12, dark, 0, 0.0, -0.26);           // stock hinge
    box(0.05, 0.13, 0.05, dark, 0, -0.03, -0.34);         // folded stock
    tip = 0.52;
  } else if (type === 'tacsmg') {
    box(0.1, 0.16, 0.38, metal, 0, 0.0, 0.0);
    box(0.09, 0.09, 0.22, poly, 0, -0.02, 0.28);
    cyl(0.023, 0.023, 0.24, dark, 0, 0.02, 0.46, 'z');
    box(0.07, 0.06, 0.08, accent, 0, 0.02, 0.58);         // muzzle brake
    box(0.08, 0.28, 0.1, poly, 0, -0.21, 0.02, 0.1);      // long magazine
    box(0.05, 0.12, 0.05, dark, 0, -0.14, 0.16, -0.4);    // angled foregrip
    box(0.06, 0.16, 0.08, dark, 0, -0.14, -0.12);
    box(0.06, 0.07, 0.1, dark, 0, 0.13, 0.02);            // reflex housing
    box(0.05, 0.05, 0.015, glass, 0, 0.14, 0.07);         // lens
    box(0.05, 0.2, 0.06, dark, 0, -0.02, -0.28);
    tip = 0.64;
  } else if (type === 'drum') {
    box(0.11, 0.15, 0.44, metal, 0, 0.0, 0.0);            // receiver
    box(0.1, 0.1, 0.3, wood, 0, -0.01, -0.32);            // buttstock
    box(0.09, 0.12, 0.28, wood, 0, -0.02, 0.24);          // foregrip
    cyl(0.028, 0.028, 0.36, dark, 0, 0.03, 0.52, 'z');    // barrel
    cyl(0.034, 0.034, 0.08, steel, 0, 0.03, 0.68, 'z');   // compensator
    cyl(0.17, 0.17, 0.1, dark, 0, -0.18, -0.02, 'x');     // drum magazine
    cyl(0.06, 0.06, 0.12, accent, 0, -0.18, -0.02, 'x');  // drum hub
    box(0.06, 0.15, 0.08, wood, 0, -0.14, -0.16, 0.1);    // grip
    box(0.05, 0.06, 0.08, accent, 0, 0.1, -0.1);          // rear sight
    tip = 0.74;
  } else if (type === 'ar') {
    box(0.09, 0.13, 0.5, metal, 0, 0.01, 0.0);            // upper receiver
    box(0.08, 0.1, 0.26, poly, 0, -0.01, -0.16);          // lower
    box(0.075, 0.07, 0.28, poly, 0, 0.0, 0.34);           // handguard
    rail(0, 0.34, 0.26);
    cyl(0.022, 0.022, 0.3, dark, 0, 0.02, 0.54, 'z');     // barrel
    box(0.03, 0.09, 0.03, dark, 0, 0.1, 0.42);            // front post
    box(0.05, 0.05, 0.05, dark, 0, 0.095, -0.1);          // rear sight
    box(0.07, 0.22, 0.095, dark, 0, -0.17, 0.04, 0.22);   // magazine
    box(0.065, 0.14, 0.085, dark, 0, -0.26, 0.0, 0.42);
    box(0.06, 0.17, 0.08, poly, 0, -0.13, -0.14, 0.14);   // grip
    cyl(0.032, 0.035, 0.14, dark, 0, 0.01, -0.32, 'z');   // buffer tube
    box(0.07, 0.13, 0.18, poly, 0, -0.01, -0.44);         // stock
    tip = 0.7;
  } else if (type === 'heavyar') {
    box(0.11, 0.16, 0.54, metal, 0, 0.01, 0.0);
    box(0.1, 0.12, 0.28, poly, 0, -0.01, -0.2);
    box(0.12, 0.1, 0.3, poly, 0, 0.0, 0.34);              // bulky handguard
    rail(0, 0.34, 0.28);
    cyl(0.032, 0.03, 0.36, dark, 0, 0.02, 0.56, 'z');
    box(0.1, 0.09, 0.1, accent, 0, 0.02, 0.76);           // muzzle brake
    box(0.09, 0.3, 0.12, dark, 0, -0.2, 0.06, 0.16);      // heavy magazine
    box(0.07, 0.18, 0.09, poly, 0, -0.14, -0.16, 0.14);
    box(0.09, 0.15, 0.24, poly, 0, -0.01, -0.46);
    box(0.03, 0.1, 0.03, accent, 0, 0.105, 0.44);
    tip = 0.82;
  } else if (type === 'burst') {
    box(0.09, 0.14, 0.5, metal, 0, 0.01, 0.0);
    cyl(0.022, 0.022, 0.4, dark, 0, 0.02, 0.5, 'z');
    box(0.06, 0.06, 0.06, accent, 0, 0.02, 0.72);         // flash hider
    box(0.05, 0.05, 0.3, dark, 0, 0.14, 0.08);            // carry handle
    box(0.04, 0.08, 0.04, dark, 0, 0.09, -0.06);
    box(0.04, 0.08, 0.04, dark, 0, 0.09, 0.22);
    box(0.07, 0.22, 0.09, dark, 0, -0.17, 0.04, 0.1);
    box(0.06, 0.16, 0.08, poly, 0, -0.13, -0.16, 0.12);
    box(0.08, 0.12, 0.22, poly, 0, 0.0, -0.4);
    box(0.075, 0.09, 0.24, poly, 0, -0.02, 0.3);
    tip = 0.76;
  } else if (type === 'lmg') {
    box(0.13, 0.17, 0.5, metal, 0, 0.01, 0.0);
    box(0.13, 0.16, 0.22, poly, 0, 0.0, -0.3);            // rear housing
    cyl(0.03, 0.03, 0.46, dark, 0, 0.02, 0.48, 'z');
    cyl(0.042, 0.042, 0.1, accent, 0, 0.02, 0.7, 'z');    // muzzle
    box(0.1, 0.26, 0.22, dark, 0.13, -0.1, 0.02);         // side ammo box
    box(0.07, 0.18, 0.08, poly, 0, -0.15, -0.14, 0.12);
    box(0.03, 0.26, 0.03, dark, -0.07, -0.16, 0.42, 0, 0, 0.34);  // bipod
    box(0.03, 0.26, 0.03, dark, 0.07, -0.16, 0.42, 0, 0, -0.34);
    rail(0, 0.12, 0.3);
    box(0.04, 0.1, 0.06, dark, 0, 0.11, -0.18);
    tip = 0.78;
  } else if (type === 'holo') {
    box(0.09, 0.14, 0.54, metal, 0, 0.01, 0.0);
    box(0.09, 0.1, 0.36, poly, 0, 0.0, 0.34);             // long handguard
    rail(0, 0.34, 0.32);
    cyl(0.023, 0.023, 0.26, dark, 0, 0.02, 0.56, 'z');
    box(0.08, 0.1, 0.12, dark, 0, 0.14, 0.04);            // holo housing
    box(0.06, 0.06, 0.015, glass, 0, 0.15, 0.1);          // reticle glass
    box(0.07, 0.24, 0.1, dark, 0, -0.18, 0.06, 0.18);
    box(0.06, 0.17, 0.08, poly, 0, -0.15, -0.16, 0.12);
    box(0.08, 0.13, 0.22, poly, 0, 0.0, -0.42);
    tip = 0.72;
  } else if (type === 'hunting') {
    box(0.09, 0.12, 0.34, metal, 0, 0.0, -0.06);          // receiver
    cyl(0.024, 0.024, 0.72, dark, 0, 0.02, 0.32, 'z');    // barrel
    box(0.1, 0.16, 0.34, wood, 0, -0.02, -0.34);          // buttstock
    box(0.09, 0.1, 0.32, wood, 0, -0.02, 0.2);            // forend
    box(0.06, 0.1, 0.08, wood, 0, -0.12, -0.16, 0.12);    // wrist
    cyl(0.028, 0.028, 0.16, dark, 0, 0.1, -0.04, 'z');    // scope body
    cyl(0.036, 0.036, 0.03, steel, 0, 0.1, 0.04, 'z');
    cyl(0.036, 0.036, 0.03, steel, 0, 0.1, -0.12, 'z');
    box(0.04, 0.05, 0.02, glass, 0, 0.1, 0.055);
    cyl(0.012, 0.012, 0.12, accent, 0.075, 0.0, -0.1, 'x'); // bolt handle
    box(0.02, 0.03, 0.03, dark, 0.13, 0.0, -0.12);
    tip = 0.7;
  } else if (type === 'sniper') {
    box(0.09, 0.13, 0.36, metal, 0, 0.0, -0.02);
    cyl(0.024, 0.022, 0.94, dark, 0, 0.02, 0.42, 'z');    // long barrel
    cyl(0.032, 0.032, 0.08, accent, 0, 0.02, 0.86, 'z');  // muzzle
    box(0.11, 0.16, 0.34, poly, 0, -0.02, -0.4);          // skeleton stock
    box(0.06, 0.12, 0.08, dark, 0, -0.12, -0.16, 0.1);
    cyl(0.055, 0.05, 0.4, dark, 0, 0.14, 0.04, 'z');      // big scope
    cyl(0.062, 0.062, 0.04, steel, 0, 0.14, 0.24, 'z');   // objective
    box(0.045, 0.045, 0.02, glass, 0, 0.14, 0.26);
    cyl(0.03, 0.03, 0.06, accent, 0, 0.1, -0.1, 'y');     // elevation turret
    cyl(0.02, 0.02, 0.06, dark, 0.065, 0.14, -0.04, 'x'); // windage turret
    box(0.02, 0.03, 0.12, accent, 0.07, 0.02, -0.06);     // bolt handle
    box(0.03, 0.3, 0.03, dark, -0.06, -0.18, 0.56, 0, 0, 0.3);   // bipod
    box(0.03, 0.3, 0.03, dark, 0.06, -0.18, 0.56, 0, 0, -0.3);
    tip = 0.9;
  } else if (type === 'thermal') {
    box(0.1, 0.15, 0.42, metal, 0, 0.0, -0.02);
    cyl(0.026, 0.024, 0.88, dark, 0, 0.02, 0.4, 'z');
    cyl(0.036, 0.036, 0.1, steel, 0, 0.02, 0.8, 'z');
    box(0.11, 0.17, 0.34, poly, 0, -0.02, -0.42);
    box(0.06, 0.12, 0.08, dark, 0, -0.12, -0.18, 0.1);
    box(0.115, 0.14, 0.32, dark, 0, 0.15, 0.04);          // thermal block
    box(0.095, 0.095, 0.02, glowTeal, 0, 0.15, 0.21);     // lens
    box(0.055, 0.05, 0.03, glowRed, 0, 0.15, -0.13);      // status lamp
    box(0.03, 0.05, 0.1, accent, 0.075, 0.15, 0.0);       // side dial
    box(0.045, 0.07, 0.1, accent, 0, 0.06, -0.16);
    box(0.03, 0.14, 0.03, dark, -0.06, -0.14, 0.5, 0, 0, 0.26);
    box(0.03, 0.14, 0.03, dark, 0.06, -0.14, 0.5, 0, 0, -0.26);
    tip = 0.86;
  } else if (type === 'lever') {
    box(0.09, 0.13, 0.3, metal, 0, 0.0, -0.08);
    cyl(0.022, 0.022, 0.76, dark, 0, 0.03, 0.3, 'z');     // barrel
    cyl(0.02, 0.02, 0.5, accent, 0, -0.05, 0.2, 'z');     // tube magazine
    box(0.1, 0.15, 0.4, wood, 0, -0.01, -0.36);           // stock
    box(0.09, 0.09, 0.34, wood, 0, -0.02, 0.26);          // forend
    box(0.05, 0.16, 0.07, wood, 0, -0.13, -0.14, 0.2);    // wrist
    box(0.03, 0.06, 0.03, accent, 0, 0.1, -0.18);         // hammer
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 6, 12, Math.PI * 1.2), steel);
    loop.position.set(0, -0.12, -0.04);
    loop.rotation.y = Math.PI / 2;
    loop.castShadow = true;
    g.add(loop);
    tip = 0.68;
  } else if (type === 'shotgun') {
    cyl(0.034, 0.034, 0.74, dark, 0, 0.04, 0.34, 'z');    // barrel
    cyl(0.026, 0.026, 0.54, accent, 0, -0.07, 0.22, 'z'); // magazine tube
    box(0.1, 0.15, 0.3, metal, 0, 0.0, -0.06);            // receiver
    box(0.1, 0.1, 0.24, poly, 0, -0.04, 0.22);            // pump slide
    box(0.11, 0.11, 0.12, poly, 0, -0.04, 0.2);           // pump grip
    box(0.1, 0.2, 0.4, wood, 0, -0.03, -0.38);            // stock
    box(0.06, 0.14, 0.09, wood, 0, -0.13, -0.14, 0.16);   // wrist
    box(0.02, 0.03, 0.02, accent, 0, 0.11, 0.68);         // bead sight
    tip = 0.72;
  } else if (type === 'tacshot') {
    cyl(0.032, 0.032, 0.6, dark, 0, 0.04, 0.32, 'z');
    box(0.11, 0.16, 0.4, metal, 0, 0.0, -0.06);
    box(0.1, 0.1, 0.22, poly, 0, -0.01, 0.22);            // handguard
    box(0.09, 0.24, 0.11, dark, 0, -0.2, 0.04, 0.14);     // box magazine
    box(0.06, 0.16, 0.09, poly, 0, -0.14, -0.18, 0.12);
    box(0.06, 0.08, 0.1, dark, 0, 0.13, 0.0);             // red dot housing
    box(0.04, 0.04, 0.015, glowRed, 0, 0.14, 0.06);
    box(0.09, 0.14, 0.26, poly, 0, -0.01, -0.38);         // tactical stock
    box(0.07, 0.06, 0.1, accent, 0, 0.04, 0.56);          // muzzle
    tip = 0.62;
  } else if (type === 'combat') {
    cyl(0.03, 0.03, 0.5, dark, 0, 0.04, 0.32, 'z');
    cyl(0.044, 0.044, 0.08, accent, 0, 0.04, 0.54, 'z');  // choke
    box(0.11, 0.15, 0.36, metal, 0, 0.0, -0.04);
    box(0.09, 0.23, 0.1, dark, 0, -0.19, 0.06, 0.12);     // box magazine
    box(0.06, 0.16, 0.09, poly, 0, -0.14, -0.16, 0.12);
    box(0.09, 0.13, 0.24, poly, 0, -0.01, -0.34);
    box(0.05, 0.05, 0.06, dark, 0, 0.1, 0.26);            // front sight
    box(0.03, 0.05, 0.03, accent, 0, 0.09, 0.42);
    tip = 0.58;
  } else if (type === 'doublebarrel') {
    cyl(0.032, 0.032, 0.72, dark, -0.045, 0.035, 0.32, 'z');
    cyl(0.032, 0.032, 0.72, dark, 0.045, 0.035, 0.32, 'z');
    box(0.11, 0.12, 0.28, metal, 0, 0.0, -0.08);          // action
    box(0.11, 0.07, 0.18, wood, 0, -0.06, 0.16);          // forend
    box(0.1, 0.17, 0.42, wood, 0, -0.02, -0.4);           // stock
    box(0.06, 0.14, 0.09, wood, 0, -0.13, -0.14, 0.16);   // wrist
    cyl(0.016, 0.016, 0.13, accent, 0.05, -0.05, -0.02, 'z'); // break hinge
    box(0.02, 0.03, 0.02, accent, 0, 0.09, 0.64);         // bead
    tip = 0.68;
  } else if (type === 'minigun') {
    box(0.16, 0.18, 0.36, metal, 0, 0.0, -0.1);           // motor housing
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      cyl(0.02, 0.02, 0.72, dark, Math.cos(a) * 0.05, Math.sin(a) * 0.05, 0.5, 'z');
    }
    cyl(0.085, 0.085, 0.1, accent, 0, 0.0, 0.2, 'z');     // barrel clamp
    cyl(0.075, 0.075, 0.08, steel, 0, 0.0, 0.84, 'z');    // muzzle plate
    box(0.15, 0.16, 0.2, dark, 0.02, -0.17, -0.26);       // ammo box
    box(0.06, 0.16, 0.09, poly, 0, -0.14, -0.02, 0.12);   // grip
    box(0.05, 0.16, 0.09, poly, 0.16, -0.14, -0.02, 0.12);
    box(0.04, 0.06, 0.28, accent, 0, 0.12, -0.08);
    tip = 0.86;
  } else if (type === 'heal') {
    cyl(0.062, 0.062, 0.22, mat(0x3fa9f5, true), 0, -0.03, 0, 'y');  // bottle
    cyl(0.03, 0.03, 0.07, mat(0x3fa9f5, true), 0, 0.11, 0, 'y');      // neck
    cyl(0.035, 0.035, 0.04, mat(0xd8e6f2, true), 0, 0.16, 0, 'y');    // cap
    box(0.13, 0.07, 0.13, mat(0xeaf3ff, true), 0, -0.03, 0);          // label
    box(0.14, 0.02, 0.14, glass, 0, 0.05, 0);
    tip = 0.2;
  } else if (type === 'grenade') {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.092, 8, 6), mat(0x3f4d3a, true));
    s.castShadow = true;
    g.add(s);
    box(0.13, 0.02, 0.02, dark, 0, 0.02, 0.075);
    box(0.02, 0.02, 0.13, dark, 0.075, 0.02, 0);
    cyl(0.032, 0.032, 0.06, steel, 0, 0.11, 0, 'y');      // fuse cap
    box(0.02, 0.07, 0.02, accent, 0.045, 0.09, 0);
    box(0.06, 0.025, 0.02, accent, 0.05, 0.13, 0);
    tip = 0.02;
  } else if (type === 'grappler') {
    box(0.14, 0.1, 0.34, metal, 0, 0, 0.05);
    box(0.06, 0.16, 0.1, dark, 0, -0.12, -0.02, 0.15, 0, 0);
    cyl(0.05, 0.05, 0.2, accent, 0, 0.02, 0.3, 'z');
    box(0.03, 0.03, 0.16, new THREE.MeshBasicMaterial({ color: 0x7dffb0 }), 0, 0.02, 0.34);
    tip = 0.4;
  } else if (type === 'revolver') {
    box(0.08, 0.12, 0.34, metal, 0, 0.01, 0.04);          // frame
    cyl(0.06, 0.06, 0.13, accent, 0, -0.01, 0.0, 'x');    // cylinder
    cyl(0.028, 0.026, 0.26, dark, 0, 0.02, 0.28, 'z');    // barrel
    box(0.02, 0.03, 0.22, steel, 0, 0.09, 0.06);          // top strap
    box(0.06, 0.2, 0.09, dark, 0, -0.15, -0.1, 0.22);     // grip
    box(0.03, 0.05, 0.03, accent, 0, 0.1, -0.08);         // hammer
    box(0.02, 0.03, 0.02, accent, 0, 0.075, 0.2);         // front sight
    tip = 0.42;
  } else if (type === 'reaper') {
    box(0.1, 0.14, 0.56, metal, 0, 0.0, -0.02);
    cyl(0.03, 0.026, 1.0, dark, 0, 0.03, 0.5, 'z');
    cyl(0.05, 0.05, 0.06, accent, 0, 0.03, 0.94, 'z');
    box(0.14, 0.16, 0.34, poly, 0, -0.01, -0.44);
    box(0.08, 0.13, 0.1, dark, 0, -0.14, -0.12, 0.12);
    box(0.1, 0.22, 0.11, dark, 0, -0.17, 0.06, 0.14);
    cyl(0.06, 0.055, 0.42, dark, 0, 0.16, 0.06, 'z');
    cyl(0.068, 0.068, 0.04, steel, 0, 0.16, 0.27, 'z');
    box(0.05, 0.05, 0.02, glass, 0, 0.16, 0.29);
    box(0.03, 0.03, 0.14, accent, 0.08, 0.03, -0.06);
    box(0.02, 0.06, 0.02, glowRed, 0, 0.1, -0.2);
    box(0.03, 0.32, 0.03, dark, -0.07, -0.2, 0.6, 0, 0, 0.34);
    box(0.03, 0.32, 0.03, dark, 0.07, -0.2, 0.6, 0, 0, -0.34);
    tip = 1.0;
  } else if (type === 'pulse') {
    box(0.1, 0.13, 0.46, metal, 0, 0.0, 0.0);
    cyl(0.022, 0.022, 0.44, dark, 0, 0.02, 0.46, 'z');
    box(0.06, 0.03, 0.3, glowTeal, 0, 0.09, 0.24);        // energy cell
    box(0.07, 0.18, 0.09, dark, 0, -0.16, 0.02, 0.14);     // magazine
    box(0.06, 0.15, 0.08, poly, 0, -0.13, -0.16, 0.12);
    box(0.08, 0.12, 0.2, poly, 0, 0.0, -0.4);
    box(0.03, 0.06, 0.12, accent, 0, 0.1, -0.02);
    cyl(0.032, 0.032, 0.06, glowTeal, 0, 0.02, 0.68, 'z');
    tip = 0.72;
  } else if (type === 'ion') {
    box(0.09, 0.12, 0.34, metal, 0, 0.0, 0.0);
    cyl(0.018, 0.018, 0.2, dark, -0.025, 0.02, 0.3, 'z');
    cyl(0.018, 0.018, 0.2, dark, 0.025, 0.02, 0.3, 'z');
    box(0.03, 0.03, 0.2, glowTeal, 0, 0.08, 0.16);
    box(0.07, 0.24, 0.09, dark, 0, -0.19, 0.02, 0.1);
    box(0.06, 0.15, 0.08, poly, 0, -0.13, -0.14, 0.1);
    box(0.07, 0.1, 0.14, poly, 0, 0.0, -0.28);
    cyl(0.03, 0.03, 0.05, accent, 0, 0.02, 0.42, 'z');
    tip = 0.46;
  } else if (type === 'tesla') {
    box(0.1, 0.14, 0.4, metal, 0, 0.0, 0.0);
    cyl(0.075, 0.075, 0.025, accent, 0, 0.02, 0.2, 'z');
    cyl(0.075, 0.075, 0.025, accent, 0, 0.02, 0.3, 'z');
    cyl(0.075, 0.075, 0.025, accent, 0, 0.02, 0.4, 'z');
    cyl(0.03, 0.03, 0.42, glowTeal, 0, 0.02, 0.3, 'z');
    box(0.02, 0.12, 0.02, dark, -0.05, 0.02, 0.5);
    box(0.02, 0.12, 0.02, dark, 0.05, 0.02, 0.5);
    box(0.07, 0.18, 0.09, dark, 0, -0.16, 0.02, 0.12);
    box(0.06, 0.15, 0.08, poly, 0, -0.13, -0.16, 0.12);
    tip = 0.56;
  } else if (type === 'nova') {
    box(0.11, 0.16, 0.4, metal, 0, 0.0, 0.0);
    cyl(0.02, 0.02, 0.26, dark, -0.05, 0.02, 0.38, 'z');
    cyl(0.02, 0.02, 0.26, dark, 0, 0.02, 0.38, 'z');
    cyl(0.02, 0.02, 0.26, dark, 0.05, 0.02, 0.38, 'z');
    box(0.11, 0.02, 0.02, glowTeal, 0, 0.07, 0.5);
    box(0.08, 0.2, 0.1, dark, 0, -0.17, 0.02, 0.12);
    box(0.06, 0.15, 0.08, poly, 0, -0.13, -0.16, 0.12);
    box(0.08, 0.12, 0.18, poly, 0, 0.0, -0.34);
    tip = 0.52;
  } else if (type === 'cryo') {
    box(0.1, 0.12, 0.34, metal, 0, 0.0, 0.0);
    cyl(0.062, 0.062, 0.3, glowTeal, 0, -0.01, -0.06, 'z');
    cyl(0.04, 0.024, 0.22, dark, 0, 0.02, 0.32, 'z');
    cyl(0.045, 0.045, 0.03, accent, 0, 0.02, 0.22, 'z');
    box(0.075, 0.18, 0.09, dark, 0, -0.15, -0.04, 0.12);
    box(0.06, 0.15, 0.08, poly, 0, -0.13, -0.18, 0.12);
    box(0.07, 0.1, 0.16, poly, 0, 0.0, -0.3);
    tip = 0.44;
  } else if (type === 'gauss') {
    box(0.09, 0.13, 0.5, metal, 0, 0.0, 0.0);
    cyl(0.026, 0.026, 0.74, dark, 0, 0.02, 0.44, 'z');
    cyl(0.052, 0.052, 0.03, accent, 0, 0.02, 0.24, 'z');
    cyl(0.052, 0.052, 0.03, accent, 0, 0.02, 0.38, 'z');
    cyl(0.052, 0.052, 0.03, accent, 0, 0.02, 0.52, 'z');
    box(0.06, 0.05, 0.16, glowTeal, 0, 0.09, 0.18);
    cyl(0.04, 0.04, 0.22, dark, 0, 0.14, 0.02, 'z');
    box(0.08, 0.16, 0.24, poly, 0, -0.02, -0.4);
    box(0.06, 0.14, 0.08, poly, 0, -0.12, -0.18, 0.1);
    box(0.07, 0.2, 0.1, dark, 0, -0.16, 0.02, 0.1);
    tip = 0.82;
  } else if (type === 'rail') {
    box(0.08, 0.1, 0.62, metal, 0, 0.0, 0.0);
    box(0.022, 0.03, 0.64, dark, -0.05, 0.02, 0.14);
    box(0.022, 0.03, 0.64, dark, 0.05, 0.02, 0.14);
    box(0.012, 0.012, 0.52, glowTeal, 0, 0.02, 0.3);
    box(0.1, 0.12, 0.14, poly, 0, 0.0, -0.22);
    box(0.1, 0.14, 0.26, poly, 0, 0.0, -0.42);
    box(0.05, 0.05, 0.18, accent, 0, 0.08, 0.02);
    box(0.06, 0.14, 0.08, poly, 0, -0.12, -0.1, 0.1);
    cyl(0.02, 0.02, 0.16, dark, 0, -0.03, 0.44, 'z');
    tip = 0.52;
  } else if (type === 'pulsepistol') {
    box(0.08, 0.09, 0.26, metal, 0, 0.01, 0.02);          // slide
    box(0.07, 0.05, 0.18, dark, 0, -0.06, 0.0);           // frame
    cyl(0.024, 0.024, 0.1, glowTeal, 0, 0.02, 0.22, 'z'); // emitter
    box(0.08, 0.26, 0.11, poly, 0, -0.2, -0.08, 0.2);     // grip
    box(0.05, 0.035, 0.14, glowTeal, 0, 0.075, 0.0);      // energy rail
    box(0.03, 0.05, 0.1, dark, 0, -0.09, 0.1);            // trigger guard
    box(0.02, 0.03, 0.025, accent, 0, 0.062, 0.16);       // front sight
    box(0.04, 0.03, 0.025, accent, 0, 0.062, -0.1);       // rear sight
    tip = 0.26;
  } else if (type === 'scatter') {
    box(0.15, 0.16, 0.44, metal, 0, 0.0, -0.02);          // shard housing
    cyl(0.05, 0.038, 0.62, dark, -0.055, 0.03, 0.36, 'z');
    cyl(0.05, 0.038, 0.62, dark, 0.055, 0.03, 0.36, 'z');
    cyl(0.062, 0.062, 0.05, glowTeal, -0.055, 0.03, 0.68, 'z');
    cyl(0.062, 0.062, 0.05, glowTeal, 0.055, 0.03, 0.68, 'z');
    box(0.16, 0.07, 0.2, poly, 0, -0.08, 0.2);            // rack
    box(0.06, 0.06, 0.16, glowTeal, 0, 0.1, 0.1);         // cell
    box(0.13, 0.2, 0.34, poly, 0, -0.05, -0.4);           // stock
    box(0.07, 0.15, 0.09, poly, 0, -0.14, -0.14, 0.16);   // wrist
    box(0.02, 0.03, 0.02, accent, 0, 0.12, 0.62);         // bead
    tip = 0.72;
  } else if (type === 'prism') {
    box(0.13, 0.15, 0.4, metal, 0, 0.0, -0.04);           // receiver
    cyl(0.042, 0.042, 0.46, dark, -0.045, 0.03, 0.32, 'z');
    cyl(0.042, 0.042, 0.46, dark, 0.045, 0.03, 0.32, 'z');
    cyl(0.055, 0.055, 0.04, glowTeal, -0.045, 0.03, 0.55, 'z');
    cyl(0.055, 0.055, 0.04, glowTeal, 0.045, 0.03, 0.55, 'z');
    box(0.05, 0.03, 0.34, glowTeal, 0, 0.1, 0.18);        // top prism rail
    box(0.16, 0.12, 0.14, accent, 0, 0.02, 0.06);         // prism block
    box(0.09, 0.22, 0.1, dark, 0, -0.18, 0.04, 0.12);     // magazine
    box(0.06, 0.16, 0.09, poly, 0, -0.14, -0.18, 0.12);
    box(0.1, 0.13, 0.28, poly, 0, -0.01, -0.36);
    tip = 0.58;
  } else if (type === 'cycler') {
    box(0.15, 0.18, 0.52, metal, 0, 0.01, 0.0);           // body
    cyl(0.032, 0.032, 0.5, dark, 0, 0.02, 0.5, 'z');
    for (let i = 0; i < 4; i++) cyl(0.07, 0.07, 0.03, accent, 0, 0.02, 0.3 + i * 0.09, 'z');
    cyl(0.042, 0.042, 0.08, glowTeal, 0, 0.02, 0.76, 'z');
    cyl(0.16, 0.16, 0.1, dark, 0.14, -0.02, 0.02, 'x');   // coil drum
    cyl(0.06, 0.06, 0.12, glowTeal, 0.14, -0.02, 0.02, 'x');
    box(0.07, 0.18, 0.09, poly, 0, -0.16, -0.16, 0.12);
    box(0.11, 0.15, 0.24, poly, 0, -0.01, -0.42);
    box(0.03, 0.26, 0.03, dark, -0.07, -0.18, 0.42, 0, 0, 0.34);
    box(0.03, 0.26, 0.03, dark, 0.07, -0.18, 0.42, 0, 0, -0.34);
    tip = 0.8;
  } else if (type === 'beam') {
    box(0.09, 0.13, 0.5, metal, 0, 0.01, 0.0);            // receiver
    box(0.09, 0.09, 0.34, poly, 0, 0.0, 0.36);            // shroud
    cyl(0.022, 0.022, 0.36, dark, 0, 0.02, 0.6, 'z');
    box(0.035, 0.035, 0.3, glowTeal, 0, -0.055, 0.42);    // beam channel
    box(0.095, 0.12, 0.2, dark, 0, 0.14, 0.02);           // optic housing
    box(0.07, 0.07, 0.02, glass, 0, 0.15, 0.13);          // lens
    cyl(0.03, 0.03, 0.06, accent, 0.06, 0.14, -0.04, 'x');
    box(0.07, 0.24, 0.1, dark, 0, -0.18, 0.06, 0.18);     // magazine
    box(0.06, 0.17, 0.08, poly, 0, -0.15, -0.16, 0.12);
    box(0.08, 0.13, 0.22, poly, 0, 0.0, -0.42);
    tip = 0.78;
  } else if (type === 'specter') {
    box(0.1, 0.13, 0.4, metal, 0, 0.0, -0.06);            // receiver
    cyl(0.026, 0.024, 0.86, dark, 0, 0.02, 0.38, 'z');    // long barrel
    cyl(0.036, 0.036, 0.07, glowTeal, 0, 0.02, 0.82, 'z');// emitter
    box(0.05, 0.04, 0.42, glowTeal, 0, -0.055, 0.34);     // rail light
    box(0.11, 0.15, 0.34, poly, 0, -0.02, -0.38);         // stock
    box(0.06, 0.12, 0.08, dark, 0, -0.13, -0.16, 0.12);
    cyl(0.056, 0.05, 0.44, dark, 0, 0.15, 0.06, 'z');     // long scope
    cyl(0.064, 0.064, 0.04, steel, 0, 0.15, 0.28, 'z');
    box(0.045, 0.045, 0.02, glass, 0, 0.15, 0.3);
    cyl(0.03, 0.03, 0.06, accent, 0, 0.11, -0.1, 'y');
    box(0.08, 0.2, 0.1, dark, 0, -0.17, 0.06, 0.14);      // magazine
    box(0.03, 0.26, 0.03, dark, -0.06, -0.17, 0.54, 0, 0, 0.3);
    box(0.03, 0.26, 0.03, dark, 0.06, -0.17, 0.54, 0, 0, -0.3);
    tip = 0.86;
  } else if (type === 'flintlock') {
    // long wooden barrel, brass lock, hooked grip
    box(0.075, 0.09, 0.5, wood, 0, -0.01, 0.12);
    cyl(0.028, 0.026, 0.5, dark, 0, 0.02, 0.34, 'z');
    box(0.06, 0.2, 0.1, wood, 0, -0.18, -0.12, 0.25);
    box(0.03, 0.06, 0.08, metal, 0, -0.05, 0.02);
    box(0.02, 0.05, 0.03, accent, 0, 0.07, -0.16);
    box(0.02, 0.03, 0.02, accent, 0, 0.06, 0.42);
    tip = 0.6;
  } else if (type === 'blunderbuss') {
    box(0.09, 0.11, 0.42, wood, 0, -0.01, -0.02);
    cyl(0.045, 0.045, 0.5, dark, 0, 0.02, 0.3, 'z');
    cyl(0.085, 0.045, 0.22, dark, 0, 0.02, 0.6, 'z');
    cyl(0.09, 0.09, 0.05, accent, 0, 0.02, 0.7, 'z');
    box(0.07, 0.16, 0.24, wood, 0, -0.06, -0.36);
    box(0.03, 0.05, 0.06, metal, 0, -0.05, 0.06);
    box(0.02, 0.05, 0.03, accent, 0, 0.08, -0.06);
    tip = 0.78;
  } else {
    box(0.08, 0.11, 0.34, metal, 0, 0, 0.02);
    box(0.07, 0.22, 0.09, dark, 0, -0.15, -0.08, 0.16, 0, 0);
    box(0.05, 0.05, 0.12, accent, 0, 0.07, 0.12);
    tip = 0.3;
  }
  return { group: g, tip };
}

/* ---- inventory pictures, drawn from the 3D model itself ----------------
   Every gun's card art is a side-on snapshot of the exact mesh carried in
   hand: the model's primitives are projected onto the z/y plane and filled in
   their own material colours, far parts first. A gun added to WEAPONS gets a
   correct picture with no second art pass, and the picture cannot drift from
   the model. */
const MODEL_ICON_URL = Object.create(null);

function shadeHex(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) + amt, 0, 255);
  const g = clamp(((n >> 8) & 255) + amt, 0, 255);
  const b = clamp((n & 255) + amt, 0, 255);
  return 'rgb(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ')';
}

function hull2(points) {
  const p = points.slice().sort((a, b) => a.x - b.x || a.y - b.y);
  const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
  const lower = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper = [];
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  lower.pop(); upper.pop();
  return lower.concat(upper);
}

function modelIconImage(type) {
  if (MODEL_ICON_URL[type] !== undefined) return MODEL_ICON_URL[type];
  let built = null;
  try {
    built = buildWeaponModel(type);
    const g = built.group;
    g.updateMatrixWorld(true);
    const parts = [];
    const corners = [];
    g.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.material || !o.material.color) return;
      o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox;
      if (!bb) return;
      corners.length = 0;
      let depth = 0;
      for (let i = 0; i < 8; i++) {
        const v = new THREE.Vector3(
          i & 1 ? bb.max.x : bb.min.x,
          i & 2 ? bb.max.y : bb.min.y,
          i & 4 ? bb.max.z : bb.min.z
        ).applyMatrix4(o.matrixWorld);
        corners.push({ x: v.z, y: -v.y, d: v.x });
        depth += v.x;
      }
      const hull = hull2(corners).map((q) => ({ x: q.x, y: q.y }));
      if (hull.length < 3) return;
      parts.push({ hull, depth: depth / 8, color: '#' + o.material.color.getHexString() });
    });
    if (!parts.length) { MODEL_ICON_URL[type] = ''; return ''; }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minD = Infinity, maxD = -Infinity;
    for (const p of parts) {
      minD = Math.min(minD, p.depth); maxD = Math.max(maxD, p.depth);
      for (const q of p.hull) {
        minX = Math.min(minX, q.x); maxX = Math.max(maxX, q.x);
        minY = Math.min(minY, q.y); maxY = Math.max(maxY, q.y);
      }
    }
    const span = Math.max(maxX - minX, maxY - minY) || 1;
    const scale = (GUN_ICON_PX - 16) / span;
    const ox = (GUN_ICON_PX - (maxX - minX) * scale) / 2 - minX * scale;
    const oy = (GUN_ICON_PX - (maxY - minY) * scale) / 2 - minY * scale;
    const cv = document.createElement('canvas');
    cv.width = GUN_ICON_PX;
    cv.height = GUN_ICON_PX;
    const c = cv.getContext('2d');
    if (!c) { MODEL_ICON_URL[type] = ''; return ''; }
    parts.sort((a, b) => a.depth - b.depth);
    const dSpan = Math.max(1, maxD - minD);
    for (const p of parts) {
      const depthT = (p.depth - minD) / dSpan;
      c.beginPath();
      for (let i = 0; i < p.hull.length; i++) {
        const x = p.hull[i].x * scale + ox;
        const y = p.hull[i].y * scale + oy;
        if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath();
      // nearer parts sit a touch brighter; every part gets a dark edge so the
      // silhouette still reads at slot size
      c.fillStyle = shadeHex(p.color, Math.round(depthT * 26) - 4);
      c.fill();
      c.strokeStyle = 'rgba(7,12,18,.62)';
      c.lineWidth = 1.1;
      c.stroke();
    }
    MODEL_ICON_URL[type] = cv.toDataURL('image/png');
  } catch (e) {
    MODEL_ICON_URL[type] = '';
  } finally {
    if (built) {
      // geometry is created per build; materials come from the shared mat()
      // cache, so they must never be disposed here
      built.group.traverse((o) => {
        if (o.geometry) o.geometry.dispose();
      });
    }
  }
  return MODEL_ICON_URL[type];
}

/* Point every gun at a picture of its own model, after the earlier fallbacks
   have had their say. */
(function buildModelGunIcons() {
  for (const type in WEAPONS) {
    // the drawn art in 10-items-rarity-weapons.js already wears this gun:
    // the snapshot only fills a gun no painter reached
    if (typeof GUN_ICONS[type] === 'string' && GUN_ICONS[type].indexOf('<img') === 0) continue;
    const url = modelIconImage(type);
    if (url) GUN_ICONS[type] = '<img class="gunIc" alt="" draggable="false" src="' + url + '">';
  }
})();

function setRigWeapon(rig, type) {
  if (!rig || rig.weaponType === type) return;
  const firstEquip = !rig.weaponType;
  rig.weaponType = type;
  for (let i = rig.mount.children.length - 1; i >= 0; i--) {
    const c = rig.mount.children[i];
    if (c === rig.flash) continue;
    rig.mount.remove(c);
    disposeTree(c);
  }
  if (!firstEquip && type !== null) rig.switchT = 0.45;
  if (!type) return;
  const built = buildWeaponModel(type);
  built.group.position.set(0, GUN_LIFT, GUN_FWD);
  rig.mount.add(built.group);
  rig.muzzleZ = built.tip;
  rig.flash.position.set(0, GUN_LIFT + 0.02, GUN_FWD + built.tip);
}

function flashMuzzle(rig) {
  /* First person: the flash belongs to the gun in your hands — and only to your
     own shot. This function is called for every bot that fires as well, and a
     lobby of twenty of them was lighting the view model's flash and kicking it
     on every shot: the gun looked like it was firing the whole match. */
  if (fpView.flash && rig === player.rig) {
    fpView.flash.material.opacity = 0.92;
    fpView.flash.scale.setScalar(0.55 + Math.random() * 0.5);
    fpView.flashT = 0.055;
    fpView.kick = 1;
  }
  if (!rig || !rig.flash) return;
  rig.flash.material.opacity = 0.95;
  rig.flash.scale.setScalar(0.7 + Math.random() * 0.9);
  rig.flashT = 0.055;
  rig.kickT = 0.12;
}

function createPlayerRig() {
  const sk = equippedSkin();
  player.rig = makeRig(sk.shirt, sk.pants, sk.skin, sk.accent, sk.id);
  if (typeof webArtDressRig === 'function') webArtDressRig(player.rig, sk.id, false);
  player.rig.group.position.copy(player.pos);
  dynGroup.add(player.rig.group);
  setRigWeapon(player.rig, 'emberburst');
}

function animateRig(rig, speed, t) {
  if (!rig) return;
  const s = clamp(speed / 8, 0, 1);
  const sw = Math.sin(t * 11) * 0.7 * s;
  rig.legL.rotation.x = sw;
  rig.legR.rotation.x = -sw;

  // ---- stance: hip fire keeps the elbows bent, aiming opens them out -----
  const mine = rig === player.rig;
  const wantAim = (mine && aimDown && !player.using) ? 1 : 0;
  rig.aimBlend += (wantAim - rig.aimBlend) * 0.22;
  const a = rig.aimBlend;

  let shGun = lerp(POSE.gunRest.sh, POSE.gunAim.sh, a);
  let elGun = lerp(POSE.gunRest.el, POSE.gunAim.el, a);
  let shOff = lerp(POSE.offRest.sh, POSE.offAim.sh, a);
  let elOff = lerp(POSE.offRest.el, POSE.offAim.el, a);

  // muzzle pitch and roll, layered on top of the level mount
  let mx = Math.sin(t * 1.6) * 0.02;
  let mz = 0;

  // ---- body: bob, sway and a little roll out of the walk -----------------
  rig.body.position.y = Math.sin(t * 11) * 0.03 * s;
  rig.body.position.x = Math.sin(t * 5.5) * 0.02 * s;
  rig.body.rotation.z = sw * 0.03;
  rig.body.rotation.y = sw * 0.06;

  // ---- sprint: the gun is carried across the chest, muzzle down ----------
  const sprint = clamp((speed - 6.4) / 2.2, 0, 1);
  if (sprint > 0) {
    shGun += sprint * 0.34;
    shOff += sprint * 0.22;
    mx += sprint * 0.62;
    mz -= sprint * 0.34;
  }

  // ---- draw on a slot change: drop away, roll, come back up -------------
  if (rig.switchT > 0) {
    rig.switchT = Math.max(0, rig.switchT - 0.016);
    const p = clamp(rig.switchT / 0.45, 0, 1);
    const dip = Math.sin(p * Math.PI);
    shGun += dip * 0.9;
    elGun += dip * 0.4;
    mz += dip * 0.75;
    shOff += dip * 0.45;
  }

  // ---- recoil ------------------------------------------------------------
  if (rig.kickT > 0) {
    rig.kickT = Math.max(0, rig.kickT - 0.016);
    const k = rig.kickT / 0.12;
    shGun -= k * 0.14;
    mx -= k * 0.26;
    rig.body.position.y -= k * 0.015;
  }

  // ---- reload and heal, local player only ------------------------------
  if (mine && player.reloading) {
    const total = Math.max(0.15, player.reloadEnd - (player.reloadStart || 0));
    const tt = clamp(1 - (player.reloadEnd - state.time) / total, 0, 1);
    const arc = Math.sin(clamp(tt / 0.72, 0, 1) * Math.PI);
    shGun += arc * 0.1;
    mx += arc * 0.2;
    mz += arc * 0.8;                       // gun cants, so the mag well shows
    shOff -= arc * 0.34;
    elOff += arc * 0.55 + Math.sin(tt * Math.PI * 2.2) * 0.22;
  }

  if (mine && player.using) {
    const bob = Math.sin(t * 7) * 0.03;
    shGun -= 0.5 + bob;
    elGun += 0.42;
    mx -= 1.05;                            // bottle tips up to the face
    mz += 0.22;
  }

  rig.armGun.rotation.x = shGun;
  rig.elbowGun.rotation.x = elGun;
  rig.armOff.rotation.x = shOff;
  rig.elbowOff.rotation.x = elOff;
  rig.mount.rotation.x = GUN_LEVEL + mx;
  rig.mount.rotation.z = mz;

  /* ---- planted stance + emote ------------------------------------------
     The arm splay and the leg anchors are the rig's own rest values; the
     stance writes them back every frame, and an emote (src/game/41) laid on
     top owns every limb until it is cleared again. */
  rig.armGun.rotation.z = 0.14;
  rig.armOff.rotation.z = -0.18;
  rig.body.position.z = 0;
  rig.body.rotation.x = 0;
  rig.legL.position.y = 0.4;
  rig.legR.position.y = 0.4;
  rig.legL.position.z = 0;
  rig.legR.position.z = 0;
  if (rig.emote && rig.emote.id) applyEmotePose(rig, t);

  if (rig.flashT > 0) {
    rig.flashT -= 0.016;
    rig.flash.material.opacity = Math.max(0, rig.flashT / 0.055) * 0.95;
    if (rig.flashT <= 0) rig.flash.material.opacity = 0;
  }
}

