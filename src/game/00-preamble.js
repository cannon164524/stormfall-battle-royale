/* Stormfall — Season 10. The game: three.js world, movement, combat, bots,
   modes, meta progression and multiplayer. It was one inline module in a
   single index.html; it is still one module, now a file of its own. */
import * as THREE from 'three';

/* The guns carried in hand, when assets/models has a real .glb for them:
   tools/make-models.mjs draws the pack, 34-asset-preload parses it, and
   buildWeaponModel in 11-player wears it instead of its primitives. */
const GUN_MODELS = Object.create(null);
const GUN_MODEL_TIP = Object.create(null);
