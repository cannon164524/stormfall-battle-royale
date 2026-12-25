// The real art the Godot Windows build loads. Every model, texture and sky is a
// real file under godot/art (or assets/textures/real for the Poly Haven ground
// photographs the web build fetches too); tools/sync-godot-assets.mjs copies
// them into godot/assets, tools/fetch-godot-art.mjs can fetch any missing one
// again, and both are listed in CREDITS.md. Everything here is CC0.

const MINT_ANIMATED = 'https://raw.githubusercontent.com/mintdotgg/free-animated-3d-characters/main/characters/';
const MINT_MODELS = 'https://raw.githubusercontent.com/mintdotgg/free-low-poly-models/main/glb/';
const KAYKIT_ROCKS = 'https://raw.githubusercontent.com/KayKit-Game-Assets/KayKit-Medieval-Hexagon-Pack-1.0/main/addons/kaykit_medieval_hexagon_pack/Assets/gltf/decoration/nature/';
const POLYHAVEN_TEX = 'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/';

const MINT_ANIM_BY = 'Mint (mint.gg), motions from Mesh2Motion';
const MINT_MODELS_BY = 'Quaternius and Kenney, packed by Mint (mint.gg)';
const KAYKIT_BY = 'Kay Lousberg (kaylousberg.com)';
const POLYHAVEN_BY = 'Poly Haven (polyhaven.com)';

const ART = [];
const add = (entry) => { ART.push(Object.assign({ licence: 'CC0', min: 1024 }, entry)); };

// ---- rigged, animated characters (each GLB carries its own PBR texture) ----
for (const [file, what] of [
  ['low-poly-soldier.glb', 'Default Rookie skin and bots (rigged, 20 motions, real PBR texture)'],
  ['samurai-warrior-character.glb', 'Rift Warden and Void Monarch skins'],
  ['humanoid-robot.glb', 'Cinder Striker skin'],
  ['anime-gamer-girl.glb', 'Ash Runner skin'],
  ['glossy-white-android-robot.glb', 'Ember Seer skin'],
]) {
  add({
    from: `godot/art/models/characters/${file}`,
    to: `assets/models/characters/${file}`,
    url: MINT_ANIMATED + file,
    author: MINT_ANIM_BY,
    pack: 'Free animated 3D characters',
    what,
    min: 500000,
  });
}

// ---- map models: buildings for the five POIs, trees, chests, the dragon ----
const MAP = [
  ['medieval-blacksmith-shop.glb', 'Building for THE KILN'],
  ['cooling-tower.glb', 'Building for THE KILN'],
  ['industrial-storage-tank.glb', 'Building for THE KILN'],
  ['factory-smokestack.glb', 'Building for THE KILN'],
  ['medieval-castle-fortress.glb', 'Building for RIFT WATCH'],
  ['medieval-bell-tower.glb', 'Building for RIFT WATCH'],
  ['fantasy-town-center.glb', 'Monument for RIFT WATCH'],
  ['medieval-harbor-port.glb', 'Building for CINDER BAY'],
  ['shipwreck.glb', 'Prop for CINDER BAY'],
  ['pirate-rowboat.glb', 'Prop for CINDER BAY'],
  ['survival-camping-tent.glb', 'Building for ASH CAMP'],
  ['medieval-barracks.glb', 'Building for ASH CAMP'],
  ['medieval-farmstead.glb', 'Building for ASH CAMP'],
  ['medieval-castle-gate.glb', 'Building for THE LANDING'],
  ['medieval-fantasy-inn.glb', 'Building for THE LANDING'],
  ['medieval-wooden-gazebo.glb', 'Building for THE LANDING'],
  ['medieval-market-stand.glb', 'Building for THE LANDING'],
  ['low-poly-game-oak-tree.glb', 'Oak tree'],
  ['low-poly-autumn-oak-tree.glb', 'Autumn oak tree'],
  ['low-poly-game-pine-tree.glb', 'Pine tree'],
  ['low-poly-round-pine-tree.glb', 'Round pine tree'],
  ['low-poly-tall-pine-tree.glb', 'Tall pine tree'],
  ['low-poly-conifer-cone-tree.glb', 'Conifer tree'],
  ['twisted-tree.glb', 'Twisted tree'],
  ['low-poly-tall-palm-tree.glb', 'Palm tree for the shore'],
  ['fantasy-treasure-chest.glb', 'Loot cache'],
  ['pirate-gold-chest.glb', 'Loot cache variant'],
  ['quaternius-first-aid-kit.glb', 'Loot pickup (ammo and shield)'],
  ['low-poly-orange-dragon.glb', 'The Emberwing'],
];
for (const [file, what] of MAP) {
  add({
    from: `godot/art/models/map/${file}`,
    to: `assets/models/map/${file}`,
    url: MINT_MODELS + file,
    author: MINT_MODELS_BY,
    pack: 'Free low-poly 3D models (Quaternius, Kenney)',
    what,
    min: 4000,
  });
}

// ---- rocks: KayKit hexagon pack rocks with their real atlas texture ----
for (const name of ['rock_single_A', 'rock_single_B', 'rock_single_C', 'rock_single_D', 'rock_single_E']) {
  add({
    from: `godot/art/models/rocks/${name}.gltf`,
    to: `assets/models/rocks/${name}.gltf`,
    url: KAYKIT_ROCKS + `${name}.gltf`,
    author: KAYKIT_BY,
    pack: 'Medieval Hexagon Pack',
    what: 'Rock model',
    min: 500,
  });
  add({
    from: `godot/art/models/rocks/${name}.bin`,
    to: `assets/models/rocks/${name}.bin`,
    url: KAYKIT_ROCKS + `${name}.bin`,
    author: KAYKIT_BY,
    pack: 'Medieval Hexagon Pack',
    what: `Geometry buffer for ${name}`,
    min: 200,
  });
}
add({
  from: 'godot/art/models/rocks/hexagons_medieval.png',
  to: 'assets/models/rocks/hexagons_medieval.png',
  url: KAYKIT_ROCKS + 'hexagons_medieval.png',
  author: KAYKIT_BY,
  pack: 'Medieval Hexagon Pack',
  what: 'Texture atlas for the rock models',
  min: 4000,
});

// ---- Poly Haven photographs: albedo (shared with the web build), normal, roughness ----
const GROUND = [
  ['sand', 'sand_03', 'Beach sand'],
  ['grass', 'leafy_grass', 'Grass meadow'],
  ['rock', 'rock_face_03', 'Cliff rock and basalt'],
  ['snow', 'snow_02', 'Summit snow'],
  ['leaves', 'forest_ground_04', 'Ash flats and forest floor'],
  ['wood', 'plank_flooring_03', 'Wooden planks'],
  ['metal', 'metal_plate', 'Steel plate'],
];
for (const [name, asset, what] of GROUND) {
  add({
    from: `assets/textures/real/${name}.jpg`,
    to: `assets/textures/real/${name}.jpg`,
    url: `${POLYHAVEN_TEX}${asset}/${asset}_diff_1k.jpg`,
    author: POLYHAVEN_BY,
    pack: asset,
    what: `${what} (albedo)`,
    min: 100000,
  });
  add({
    from: `godot/art/textures/ground/${name}_normal.jpg`,
    to: `assets/textures/real/${name}_normal.jpg`,
    url: `${POLYHAVEN_TEX}${asset}/${asset}_nor_gl_1k.jpg`,
    author: POLYHAVEN_BY,
    pack: asset,
    what: `${what} (normal map)`,
    min: 50000,
  });
  add({
    from: `godot/art/textures/ground/${name}_rough.jpg`,
    to: `assets/textures/real/${name}_rough.jpg`,
    url: `${POLYHAVEN_TEX}${asset}/${asset}_rough_1k.jpg`,
    author: POLYHAVEN_BY,
    pack: asset,
    what: `${what} (roughness map)`,
    min: 50000,
  });
}

// ---- real HDRI sky ----
add({
  from: 'godot/art/textures/sky/belfast_sunset_puresky_2k.hdr',
  to: 'assets/textures/sky/belfast_sunset_puresky_2k.hdr',
  url: 'https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/belfast_sunset_puresky_2k.hdr',
  author: POLYHAVEN_BY,
  pack: 'belfast_sunset_puresky',
  what: 'Sky panorama (HDRI)',
  min: 500000,
});

export default ART;
export { MINT_ANIMATED, MINT_MODELS, KAYKIT_ROCKS, POLYHAVEN_TEX };
