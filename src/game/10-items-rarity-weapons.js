/* =========================================================================
   ITEMS / RARITY / WEAPONS
   ========================================================================= */
const RARITY = [
  { name: 'Common', color: '#a8b2bd', mult: 1.00 },
  { name: 'Uncommon', color: '#5ad63a', mult: 1.05 },
  { name: 'Rare', color: '#3fa9f5', mult: 1.10 },
  { name: 'Epic', color: '#b45cf0', mult: 1.17 },
  { name: 'Legendary', color: '#f2a72b', mult: 1.25 },
  { name: 'Ascendant', color: '#e879f9', mult: 1.30 },
  { name: 'Mythic', color: '#ffd23f', mult: 1.36 },
  { name: 'Exotic', color: '#3ff5ff', mult: 1.24 },
  /* The infinite run's own tier: nothing else in the game can roll it, so it
     only ever comes out of a run that has climbed far enough. */
  { name: 'Infinite', color: '#ff2d55', mult: 1.50 },
];
const R_LEGENDARY = 4;
const R_ASCENDANT = 5;
const R_MYTHIC = 6;
const R_EXOTIC = 7;
const R_INFINITE = 8;

/* Season 7 vaulted the old arsenal. This table is kept only as data history —
   every id in it is deleted at boot, and the live table is built below. */
const VAULTED_WEAPONS = {
  pistol: { name: 'Pistol', ammo: 'light', dmg: 25, rpm: 380, mag: 16, reload: 1.6, spread: 0.016, ads: 0.006, pellets: 1, hs: 1.9, range: 160, auto: true, sfx: 'pistol' },
  smg: { name: 'SMG', ammo: 'light', dmg: 19, rpm: 750, mag: 30, reload: 2.0, spread: 0.015, ads: 0.008, pellets: 1, hs: 1.5, range: 155, auto: true, sfx: 'smg' },
  drum: { name: 'Drum Gun', ammo: 'light', dmg: 19, rpm: 780, mag: 50, reload: 3.4, spread: 0.020, ads: 0.013, pellets: 1, hs: 1.4, range: 145, auto: true, sfx: 'smg' },
  tacsmg: { name: 'Tactical SMG', ammo: 'light', dmg: 17, rpm: 800, mag: 30, reload: 1.9, spread: 0.013, ads: 0.007, pellets: 1, hs: 1.6, range: 155, auto: true, sfx: 'smg' },
  silenced: { name: 'Suppressed Pistol', ammo: 'light', dmg: 24, rpm: 400, mag: 16, reload: 1.5, spread: 0.012, ads: 0.006, pellets: 1, hs: 2.1, range: 175, auto: true, sfx: 'pistol' },
  lmg: { name: 'Light Machine Gun', ammo: 'medium', dmg: 28, rpm: 470, mag: 60, reload: 3.4, spread: 0.024, ads: 0.013, pellets: 1, hs: 1.6, range: 210, auto: true, sfx: 'ar' },
  lever: { name: 'Lever Action Rifle', ammo: 'medium', dmg: 88, rpm: 60, mag: 6, reload: 3.0, spread: 0.015, ads: 0.0001, pellets: 1, hs: 2.2, range: 340, auto: false, sfx: 'sniper', scoped: true, zoom: '3X', scopedFov: 36, scope: 'marksman', bulletSpeed: 380 },
  tacshot: { name: 'Tactical Shotgun', ammo: 'shells', dmg: 14, rpm: 120, mag: 6, reload: 2.8, spread: 0.038, ads: 0.026, pellets: 8, hs: 1.75, range: 80, auto: false, sfx: 'shotgun' },
  minigun: { name: 'Minigun', ammo: 'light', dmg: 17, rpm: 1000, mag: 80, reload: 4.0, spread: 0.038, ads: 0.026, pellets: 1, hs: 1.4, range: 150, auto: true, sfx: 'smg' },
  shotgun: { name: 'Pump Shotgun', ammo: 'shells', dmg: 15, rpm: 80, mag: 5, reload: 3.1, spread: 0.044, ads: 0.030, pellets: 12, hs: 1.75, range: 90, auto: false, sfx: 'shotgun' },
  doublebarrel: { name: 'Double Barrel', ammo: 'shells', dmg: 15, rpm: 150, mag: 2, reload: 2.6, spread: 0.050, ads: 0.036, pellets: 10, hs: 1.7, range: 64, auto: false, sfx: 'shotgun' },
  combat: { name: 'Combat Shotgun', ammo: 'shells', dmg: 13, rpm: 170, mag: 8, reload: 2.9, spread: 0.050, ads: 0.032, pellets: 10, hs: 1.7, range: 80, auto: true, sfx: 'shotgun' },
  ar: { name: 'Assault Rifle', ammo: 'medium', dmg: 31, rpm: 360, mag: 30, reload: 2.4, spread: 0.042, ads: 0.015, pellets: 1, hs: 1.6, range: 240, auto: true, sfx: 'ar' },
  heavyar: { name: 'Heavy Assault Rifle', ammo: 'medium', dmg: 38, rpm: 260, mag: 25, reload: 2.9, spread: 0.050, ads: 0.018, pellets: 1, hs: 1.7, range: 270, auto: true, sfx: 'ar' },
  burst: { name: 'Burst Rifle', ammo: 'medium', dmg: 30, rpm: 200, mag: 27, reload: 2.6, spread: 0.026, ads: 0.012, pellets: 1, burst: 3, hs: 1.75, range: 250, auto: false, sfx: 'ar' },
  holo: { name: 'Holo Rifle', ammo: 'medium', dmg: 33, rpm: 320, mag: 24, reload: 2.5, spread: 0.034, ads: 0.0001, pellets: 1, hs: 1.75, range: 250, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 42, scope: 'reddot', bulletSpeed: 620 },
  hunting: { name: 'Hunting Rifle', ammo: 'medium', dmg: 78, rpm: 55, mag: 5, reload: 2.9, spread: 0.020, ads: 0.0001, pellets: 1, hs: 2.1, range: 340, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', bulletSpeed: 420 },
  sniper: { name: 'Bolt Sniper', ammo: 'heavy', dmg: 105, rpm: 40, mag: 1, reload: 2.8, spread: 0.052, ads: 0.0001, pellets: 1, hs: 2.5, range: 400, auto: false, sfx: 'sniper', scoped: true, zoom: '8X', scopedFov: 22, scope: 'sniper', bulletSpeed: 470 },
  thermal: { name: 'Thermal Sniper', ammo: 'heavy', dmg: 118, rpm: 34, mag: 1, reload: 3.2, spread: 0.045, ads: 0.0001, pellets: 1, hs: 2.6, range: 430, auto: false, sfx: 'sniper', scoped: true, zoom: '8X', scopedFov: 20, scope: 'sniper', bulletSpeed: 490 },
  // Mythic — stronger versions of guns already in the pool.
  mythic_ar: { name: 'Assault Rifle', ammo: 'medium', dmg: 46, rpm: 400, mag: 35, reload: 2.0, spread: 0.030, ads: 0.010, pellets: 1, hs: 1.8, range: 280, auto: true, sfx: 'ar' },
  mythic_shotgun: { name: 'Pump Shotgun', ammo: 'shells', dmg: 20, rpm: 95, mag: 6, reload: 2.5, spread: 0.040, ads: 0.028, pellets: 12, hs: 1.9, range: 100, auto: false, sfx: 'shotgun' },
  mythic_smg: { name: 'SMG', ammo: 'light', dmg: 24, rpm: 820, mag: 36, reload: 1.8, spread: 0.016, ads: 0.008, pellets: 1, hs: 1.6, range: 160, auto: true, sfx: 'smg' },
  mythic_tacsmg: { name: 'Tactical SMG', ammo: 'light', dmg: 21, rpm: 860, mag: 36, reload: 1.7, spread: 0.014, ads: 0.007, pellets: 1, hs: 1.7, range: 160, auto: true, sfx: 'smg' },
  mythic_sniper: { name: 'Bolt Sniper', ammo: 'heavy', dmg: 145, rpm: 46, mag: 1, reload: 2.4, spread: 0.040, ads: 0.0001, pellets: 1, hs: 2.8, range: 460, auto: false, sfx: 'sniper', scoped: true, zoom: '8X', scopedFov: 21, scope: 'sniper', bulletSpeed: 500 },
  mythic_pistol: { name: 'Pistol', ammo: 'light', dmg: 34, rpm: 420, mag: 20, reload: 1.3, spread: 0.012, ads: 0.005, pellets: 1, hs: 2.0, range: 180, auto: true, sfx: 'pistol' },
  mythic_doublebarrel: { name: 'Double Barrel', ammo: 'shells', dmg: 19, rpm: 170, mag: 3, reload: 2.2, spread: 0.046, ads: 0.034, pellets: 12, hs: 1.8, range: 70, auto: false, sfx: 'shotgun' },
  mythic_heavyar: { name: 'Heavy Assault Rifle', ammo: 'medium', dmg: 46, rpm: 280, mag: 30, reload: 2.6, spread: 0.042, ads: 0.014, pellets: 1, hs: 1.8, range: 300, auto: true, sfx: 'ar' },
  mythic_lmg: { name: 'Light Machine Gun', ammo: 'medium', dmg: 34, rpm: 500, mag: 70, reload: 3.0, spread: 0.021, ads: 0.011, pellets: 1, hs: 1.7, range: 230, auto: true, sfx: 'ar' },
  mythic_lever: { name: 'Lever Action Rifle', ammo: 'medium', dmg: 104, rpm: 66, mag: 7, reload: 2.7, spread: 0.012, ads: 0.0001, pellets: 1, hs: 2.3, range: 360, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 34, scope: 'marksman', bulletSpeed: 400 },
  mythic_hunting: { name: 'Hunting Rifle', ammo: 'medium', dmg: 96, rpm: 60, mag: 6, reload: 2.5, spread: 0.016, ads: 0.0001, pellets: 1, hs: 2.3, range: 370, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', bulletSpeed: 450 },
  // Exotic — ordinary guns with a twist.
  exotic_holo: { name: 'Leeching Holo Rifle', ammo: 'medium', dmg: 33, rpm: 330, mag: 26, reload: 2.2, spread: 0.032, ads: 0.0001, pellets: 1, hs: 1.75, range: 260, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 42, scope: 'reddot', onHit: 'siphon', siphon: 6, bulletSpeed: 620 },
  exotic_tacshot: { name: 'Shoving Tactical Shotgun', ammo: 'shells', dmg: 14, rpm: 130, mag: 7, reload: 2.7, spread: 0.036, ads: 0.026, pellets: 10, hs: 1.75, range: 80, auto: false, sfx: 'shotgun', onHit: 'knock', knockForce: 16 },
  exotic_hunting: { name: 'Explosive Hunting Rifle', ammo: 'medium', dmg: 70, rpm: 60, mag: 5, reload: 2.7, spread: 0.020, ads: 0.0001, pellets: 1, hs: 2.0, range: 340, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', onHit: 'explode', blastR: 3.4, blastDmg: 38, bulletSpeed: 420 },
  exotic_pistol: { name: 'Endless Pistol', ammo: 'light', dmg: 24, rpm: 320, mag: 18, reload: 1.2, spread: 0.014, ads: 0.006, pellets: 1, burst: 2, hs: 2.0, range: 170, auto: true, sfx: 'pistol', noAmmo: true },
  exotic_burst: { name: 'Ricochet Burst Rifle', ammo: 'medium', dmg: 28, rpm: 210, mag: 27, reload: 2.4, spread: 0.024, ads: 0.010, pellets: 1, burst: 3, hs: 1.8, range: 260, auto: false, sfx: 'ar', ricochet: true, ricochetR: 4.2, ricochetMul: 0.25 },
  exotic_minigun: { name: 'Shredding Minigun', ammo: 'light', dmg: 17, rpm: 1050, mag: 90, reload: 3.8, spread: 0.036, ads: 0.024, pellets: 1, hs: 1.5, range: 160, auto: true, sfx: 'smg', onHit: 'knock', knockForce: 4 },
  exotic_sniper: { name: 'Freezing Bolt Sniper', ammo: 'heavy', dmg: 100, rpm: 42, mag: 1, reload: 2.8, spread: 0.050, ads: 0.0001, pellets: 1, hs: 2.5, range: 400, auto: false, sfx: 'sniper', scoped: true, zoom: '8X', scopedFov: 22, scope: 'sniper', onHit: 'freeze', freezeTime: 2.6, bulletSpeed: 470 },
  exotic_chain: { name: 'Chaining Holo Rifle', ammo: 'medium', dmg: 30, rpm: 330, mag: 26, reload: 2.3, spread: 0.032, ads: 0.0001, pellets: 1, hs: 1.7, range: 250, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 42, scope: 'reddot', onHit: 'chain', chainR: 9, chainMul: 0.5, bulletSpeed: 620 },
  exotic_siphonhunt: { name: 'Siphoning Hunting Rifle', ammo: 'medium', dmg: 70, rpm: 55, mag: 5, reload: 2.7, spread: 0.020, ads: 0.0001, pellets: 1, hs: 2.2, range: 340, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', onHit: 'siphon', siphon: 12, bulletSpeed: 420 },
  exotic_lever: { name: 'Ricochet Lever Rifle', ammo: 'medium', dmg: 92, rpm: 66, mag: 6, reload: 2.8, spread: 0.011, ads: 0.0001, pellets: 1, hs: 2.3, range: 360, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 32, scope: 'marksman', ricochet: true, ricochetR: 4.6, ricochetMul: 0.25, bulletSpeed: 400 },
  // Futuristic — energy, coil and rail hardware.
  pulse: { name: 'Pulse Carbine', ammo: 'medium', dmg: 23, rpm: 620, mag: 30, reload: 2.1, spread: 0.026, ads: 0.012, pellets: 1, hs: 1.7, range: 230, auto: true, sfx: 'ar' },
  ion: { name: 'Ion Repeater', ammo: 'light', dmg: 15, rpm: 900, mag: 40, reload: 1.8, spread: 0.018, ads: 0.010, pellets: 1, hs: 1.6, range: 165, auto: true, sfx: 'smg' },
  tesla: { name: 'Tesla Arc', ammo: 'medium', dmg: 22, rpm: 300, mag: 24, reload: 2.3, spread: 0.030, ads: 0.014, pellets: 1, hs: 1.7, range: 190, auto: true, sfx: 'ar', onHit: 'chain', chainR: 8, chainMul: 0.45 },
  nova: { name: 'Nova Burster', ammo: 'medium', dmg: 26, rpm: 180, mag: 21, reload: 2.4, spread: 0.028, ads: 0.012, pellets: 1, burst: 3, hs: 1.8, range: 210, auto: false, sfx: 'ar' },
  cryo: { name: 'Cryo Projector', ammo: 'light', dmg: 20, rpm: 260, mag: 20, reload: 2.2, spread: 0.024, ads: 0.012, pellets: 1, hs: 1.6, range: 175, auto: true, sfx: 'smg', onHit: 'freeze', freezeTime: 2.2 },
  gauss: { name: 'Gauss Rifle', ammo: 'medium', dmg: 78, rpm: 70, mag: 8, reload: 2.7, spread: 0.014, ads: 0.0001, pellets: 1, hs: 2.2, range: 360, auto: false, sfx: 'sniper', scoped: true, zoom: '3X', scopedFov: 34, scope: 'marksman', pierce: true, bulletSpeed: 660 },
  rail: { name: 'Rail Lance', ammo: 'heavy', dmg: 95, rpm: 48, mag: 3, reload: 3.0, spread: 0.010, ads: 0.0001, pellets: 1, hs: 2.4, range: 420, auto: false, sfx: 'sniper', scoped: true, zoom: '6X', scopedFov: 28, scope: 'sniper', pierce: true, bulletSpeed: 460 },
  reaper: { name: 'Reaper Sniper', ammo: 'heavy', dmg: 150, rpm: 30, mag: 3, reload: 3.6, spread: 0.030, ads: 0.0001, pellets: 1, hs: 2.6, range: 480, auto: false, sfx: 'sniper', scoped: true, zoom: '8X', scopedFov: 20, scope: 'sniper', pierce: true, bulletSpeed: 430 },
  /* Season 6 — the vault is shut. Every role has an energy or coil answer,
     and the rounds tell you what range a gun is for: snipers lob slowly,
     marksman and scoped rifles get there fast, everything hip-fired is
     still instant. */
  pulsepistol: { name: 'Pulse Sidearm', ammo: 'light', dmg: 26, rpm: 420, mag: 18, reload: 1.4, spread: 0.012, ads: 0.005, pellets: 1, hs: 2.0, range: 175, auto: true, sfx: 'pistol' },
  scatter: { name: 'Shard Scattergun', ammo: 'shells', dmg: 15, rpm: 85, mag: 5, reload: 2.9, spread: 0.042, ads: 0.030, pellets: 11, hs: 1.75, range: 88, auto: false, sfx: 'shotgun' },
  prism: { name: 'Prism Shotgun', ammo: 'shells', dmg: 13, rpm: 165, mag: 8, reload: 2.7, spread: 0.048, ads: 0.032, pellets: 9, hs: 1.7, range: 82, auto: true, sfx: 'tacshot' },
  cycler: { name: 'Cycler LMG', ammo: 'medium', dmg: 26, rpm: 500, mag: 60, reload: 3.2, spread: 0.022, ads: 0.012, pellets: 1, hs: 1.55, range: 215, auto: true, sfx: 'lmg' },
  beam: { name: 'Helix Beam Rifle', ammo: 'medium', dmg: 30, rpm: 330, mag: 24, reload: 2.4, spread: 0.028, ads: 0.0001, pellets: 1, hs: 1.75, range: 280, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 42, scope: 'reddot', bulletSpeed: 700 },
  specter: { name: 'Specter Marksman', ammo: 'medium', dmg: 60, rpm: 100, mag: 8, reload: 2.6, spread: 0.026, ads: 0.0001, pellets: 1, hs: 2.1, range: 340, auto: false, sfx: 'hunting', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', bulletSpeed: 680 },
  mythic_pulse: { name: 'Pulse Carbine', ammo: 'medium', dmg: 32, rpm: 700, mag: 36, reload: 1.9, spread: 0.021, ads: 0.010, pellets: 1, hs: 1.8, range: 250, auto: true, sfx: 'ar' },
  mythic_rail: { name: 'Rail Lance', ammo: 'heavy', dmg: 130, rpm: 52, mag: 4, reload: 2.6, spread: 0.008, ads: 0.0001, pellets: 1, hs: 2.5, range: 460, auto: false, sfx: 'sniper', scoped: true, zoom: '6X', scopedFov: 27, scope: 'sniper', pierce: true, bulletSpeed: 480 },
  mythic_tesla: { name: 'Tesla Arc', ammo: 'medium', dmg: 30, rpm: 340, mag: 30, reload: 2.0, spread: 0.024, ads: 0.012, pellets: 1, hs: 1.8, range: 210, auto: true, sfx: 'ar', onHit: 'chain', chainR: 10, chainMul: 0.55 },
  mythic_pulsepistol: { name: 'Pulse Sidearm', ammo: 'light', dmg: 34, rpm: 460, mag: 22, reload: 1.2, spread: 0.010, ads: 0.004, pellets: 1, hs: 2.1, range: 190, auto: true, sfx: 'pistol' },
  mythic_scatter: { name: 'Shard Scattergun', ammo: 'shells', dmg: 19, rpm: 105, mag: 6, reload: 2.5, spread: 0.040, ads: 0.028, pellets: 13, hs: 1.9, range: 96, auto: false, sfx: 'shotgun' },
  mythic_cycler: { name: 'Cycler LMG', ammo: 'medium', dmg: 32, rpm: 540, mag: 70, reload: 2.9, spread: 0.019, ads: 0.010, pellets: 1, hs: 1.7, range: 230, auto: true, sfx: 'lmg' },
  mythic_beam: { name: 'Helix Beam Rifle', ammo: 'medium', dmg: 38, rpm: 360, mag: 28, reload: 2.1, spread: 0.024, ads: 0.0001, pellets: 1, hs: 1.8, range: 300, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 40, scope: 'reddot', bulletSpeed: 740 },
  mythic_gauss: { name: 'Gauss Rifle', ammo: 'medium', dmg: 96, rpm: 78, mag: 10, reload: 2.4, spread: 0.011, ads: 0.0001, pellets: 1, hs: 2.3, range: 390, auto: false, sfx: 'sniper', scoped: true, zoom: '3X', scopedFov: 32, scope: 'marksman', pierce: true, bulletSpeed: 700 },
  mythic_specter: { name: 'Specter Marksman', ammo: 'medium', dmg: 78, rpm: 108, mag: 10, reload: 2.3, spread: 0.022, ads: 0.0001, pellets: 1, hs: 2.2, range: 370, auto: false, sfx: 'hunting', scoped: true, zoom: '4X', scopedFov: 28, scope: 'marksman', bulletSpeed: 720 },
  exotic_nova: { name: 'Detonating Nova Burster', ammo: 'medium', dmg: 30, rpm: 190, mag: 24, reload: 2.2, spread: 0.026, ads: 0.012, pellets: 1, burst: 3, hs: 1.8, range: 220, auto: false, sfx: 'ar', onHit: 'explode', blastR: 2.6, blastDmg: 22 },
  exotic_cryo: { name: 'Deep Freeze Projector', ammo: 'light', dmg: 24, rpm: 280, mag: 24, reload: 2.0, spread: 0.020, ads: 0.010, pellets: 1, hs: 1.7, range: 185, auto: true, sfx: 'smg', onHit: 'freeze', freezeTime: 3.0 },
  exotic_ion: { name: 'Siphoning Ion Repeater', ammo: 'light', dmg: 18, rpm: 1000, mag: 50, reload: 1.6, spread: 0.016, ads: 0.009, pellets: 1, hs: 1.7, range: 175, auto: true, sfx: 'smg', onHit: 'siphon', siphon: 4 },
  exotic_scatter: { name: 'Shoving Shard Scattergun', ammo: 'shells', dmg: 15, rpm: 95, mag: 6, reload: 2.6, spread: 0.040, ads: 0.028, pellets: 11, hs: 1.8, range: 90, auto: false, sfx: 'shotgun', onHit: 'knock', knockForce: 11 },
  exotic_prism: { name: 'Detonating Prism Shotgun', ammo: 'shells', dmg: 13, rpm: 175, mag: 9, reload: 2.4, spread: 0.044, ads: 0.030, pellets: 9, hs: 1.75, range: 84, auto: true, sfx: 'tacshot', onHit: 'explode', blastR: 1.8, blastDmg: 11 },
  exotic_cycler: { name: 'Ricochet Cycler LMG', ammo: 'medium', dmg: 30, rpm: 520, mag: 64, reload: 3.0, spread: 0.020, ads: 0.011, pellets: 1, hs: 1.6, range: 225, auto: true, sfx: 'lmg', ricochet: true, ricochetR: 4.2, ricochetMul: 0.25 },
  exotic_beam: { name: 'Siphoning Helix Rifle', ammo: 'medium', dmg: 32, rpm: 340, mag: 26, reload: 2.2, spread: 0.026, ads: 0.0001, pellets: 1, hs: 1.8, range: 290, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 42, scope: 'reddot', onHit: 'siphon', siphon: 5, bulletSpeed: 720 },
  exotic_specter: { name: 'Explosive Specter Marksman', ammo: 'medium', dmg: 62, rpm: 100, mag: 8, reload: 2.6, spread: 0.024, ads: 0.0001, pellets: 1, hs: 2.1, range: 340, auto: false, sfx: 'hunting', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', onHit: 'explode', blastR: 2.4, blastDmg: 26, bulletSpeed: 700 },
  /* Held back for power hours: not in any pool, so it can only be switched on
     from weapons.json with "disabled": false. */
  exotic_zero: { name: 'Zero Hour', ammo: 'medium', dmg: 52, rpm: 400, mag: 40, reload: 1.2, spread: 0.008, ads: 0.003, pellets: 1, hs: 3.0, range: 460, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 44, scope: 'reddot', bulletSpeed: 950, onHit: 'annihilate', blastR: 8, blastDmg: 110, freezeTime: 2.6, knockForce: 26, siphon: 12, pierce: true, ricochet: true, ricochetR: 7, ricochetMul: 0.5 },
};

/* =========================================================================
   SEASON 9 ARSENAL — the drowned coast's own hardware. Everything here fires
   from water: pressure lances, salt charges, reef scatterguns and the long
   rifles that read a target across open sea. The black-powder set is vaulted.
   ========================================================================= */
const WEAPONS = {
  // sidearms
  tidepistol: { name: 'Tide Pistol', ammo: 'light', dmg: 34, rpm: 300, mag: 14, reload: 1.6, spread: 0.016, ads: 0.006, pellets: 1, hs: 2.0, range: 170, auto: false, sfx: 'pistol' },
  whirlpool: { name: 'Whirlpool Revolver', ammo: 'light', dmg: 62, rpm: 110, mag: 6, reload: 2.4, spread: 0.016, ads: 0.0001, pellets: 1, hs: 1.9, range: 220, auto: true, sfx: 'pistol', scoped: true, zoom: '2X', scopedFov: 40, scope: 'reddot' },
  // close range
  riptide: { name: 'Riptide SMG', ammo: 'light', dmg: 17, rpm: 720, mag: 30, reload: 1.9, spread: 0.058, ads: 0.030, pellets: 1, hs: 1.5, range: 120, auto: true, sfx: 'smg' },
  driftwood: { name: 'Driftwood Double', ammo: 'shells', dmg: 12, rpm: 150, mag: 2, reload: 2.4, spread: 0.070, ads: 0.055, pellets: 8, hs: 1.7, range: 48, auto: false, sfx: 'doublebarrel' },
  saltburst: { name: 'Saltburst Pump', ammo: 'shells', dmg: 13, rpm: 80, mag: 5, reload: 2.9, spread: 0.062, ads: 0.048, pellets: 10, hs: 1.75, range: 62, auto: false, sfx: 'shotgun' },
  coralgun: { name: 'Coral Scatter', ammo: 'shells', dmg: 18, rpm: 170, mag: 12, reload: 2.6, spread: 0.045, ads: 0.030, pellets: 9, hs: 1.7, range: 84, auto: true, sfx: 'tacshot' },
  // mid range
  saltwind: { name: 'Saltwind Flak', ammo: 'medium', dmg: 21, rpm: 150, mag: 10, reload: 2.8, spread: 0.064, ads: 0.044, pellets: 10, hs: 1.55, range: 108, auto: true, sfx: 'tacshot' },
  undertow: { name: 'Undertow Rifle', ammo: 'medium', dmg: 31, rpm: 360, mag: 30, reload: 2.3, spread: 0.046, ads: 0.016, pellets: 1, hs: 1.6, range: 240, auto: true, sfx: 'ar' },
  brine: { name: 'Brine Repeater', ammo: 'medium', dmg: 38, rpm: 450, mag: 60, reload: 3.3, spread: 0.028, ads: 0.014, pellets: 1, hs: 1.7, range: 225, auto: true, sfx: 'lmg' },
  tideshot: { name: 'Tideshot', ammo: 'medium', dmg: 58, rpm: 165, mag: 12, reload: 2.5, spread: 0.026, ads: 0.011, pellets: 1, hs: 1.8, range: 275, auto: false, sfx: 'lever', ricochet: true, ricochetR: 5, ricochetMul: 0.4 },
  /* Deliberately broken, and deliberately Common: eleven hundred rounds a
     minute with no magazine at all — the cells heat until they lock and R
     vents them, so the belt never runs dry. fixedRarity 0 means the roll can
     never turn it into anything but a Common Minigun. */
  minigun: { name: 'Minigun', ammo: 'light', dmg: 28, rpm: 1100, mag: 150, reload: 4.4, spread: 0.036, ads: 0.020, pellets: 1, hs: 1.9, range: 210, auto: true, sfx: 'lmg', fixedRarity: 0 },
  geyser: { name: 'Geyser Launcher', ammo: 'medium', dmg: 80, rpm: 55, mag: 4, reload: 3.0, spread: 0.030, ads: 0.014, pellets: 1, hs: 1.5, range: 255, auto: false, sfx: 'ar', onHit: 'explode', blastR: 4.2, blastDmg: 58, bulletSpeed: 260 },
  // long range
  floodlance: { name: 'Flood Lance', ammo: 'medium', dmg: 105, rpm: 62, mag: 5, reload: 2.6, spread: 0.016, ads: 0.0001, pellets: 1, hs: 2.0, range: 320, auto: false, sfx: 'hunting', pierce: true, bulletSpeed: 340 },
  squall: { name: 'Squall Marksman', ammo: 'medium', dmg: 46, rpm: 150, mag: 12, reload: 3.0, spread: 0.030, ads: 0.0001, pellets: 1, hs: 2.0, range: 380, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', bulletSpeed: 520 },
  deepwater: { name: 'Deepwater Rifle', ammo: 'heavy', dmg: 135, rpm: 48, mag: 3, reload: 2.6, spread: 0.030, ads: 0.0001, pellets: 1, hs: 2.6, range: 440, auto: false, sfx: 'sniper', scoped: true, zoom: '6X', scopedFov: 26, scope: 'sniper', bulletSpeed: 560 },
  /* Season 10 — the coast went under, and the flooded arsenal is its own set:
     silt and wreck guns dragged up out of the water. The ranger's shotgun is
     the season's odd one out: a buck that stays tight all the way out and holds
     its full damage at any range, so it is a full-damage gun on the horizon and
     only the pattern decides whether it gets there. */
  silt: { name: 'Silt SMG', ammo: 'light', dmg: 18, rpm: 760, mag: 32, reload: 1.9, spread: 0.052, ads: 0.026, pellets: 1, hs: 1.5, range: 132, auto: true, sfx: 'smg' },
  maelstrom: { name: 'Maelstrom SMG', ammo: 'light', dmg: 16, rpm: 880, mag: 36, reload: 2.1, spread: 0.048, ads: 0.024, pellets: 1, hs: 1.4, range: 112, auto: true, sfx: 'smg' },
  jetsam: { name: 'Jetsam Pistol', ammo: 'light', dmg: 33, rpm: 320, mag: 15, reload: 1.5, spread: 0.015, ads: 0.006, pellets: 1, hs: 2.0, range: 178, auto: false, sfx: 'pistol' },
  gutter: { name: 'Gutter Revolver', ammo: 'light', dmg: 57, rpm: 125, mag: 6, reload: 2.4, spread: 0.016, ads: 0.0001, pellets: 1, hs: 1.9, range: 215, auto: true, sfx: 'pistol', scoped: true, zoom: '2X', scopedFov: 40, scope: 'reddot' },
  sump: { name: 'Sump Shotgun', ammo: 'shells', dmg: 14, rpm: 85, mag: 5, reload: 3.0, spread: 0.056, ads: 0.040, pellets: 10, hs: 1.7, range: 72, auto: false, sfx: 'shotgun' },
  ranger: { name: 'Ranger Shotgun', ammo: 'shells', dmg: 9, rpm: 78, mag: 6, reload: 3.2, spread: 0.026, ads: 0.012, pellets: 10, hs: 1.7, range: 250, auto: false, sfx: 'shotgun', noFalloff: true },
  flotsam: { name: 'Flotsam Rifle', ammo: 'medium', dmg: 32, rpm: 370, mag: 30, reload: 2.4, spread: 0.042, ads: 0.014, pellets: 1, hs: 1.6, range: 252, auto: true, sfx: 'ar' },
  wreck: { name: 'Wreck Assault Rifle', ammo: 'medium', dmg: 35, rpm: 340, mag: 28, reload: 2.6, spread: 0.044, ads: 0.015, pellets: 1, hs: 1.65, range: 262, auto: true, sfx: 'ar' },
  seawall: { name: 'Seawall LMG', ammo: 'medium', dmg: 30, rpm: 470, mag: 60, reload: 3.2, spread: 0.026, ads: 0.014, pellets: 1, hs: 1.65, range: 224, auto: true, sfx: 'lmg' },
  spillway: { name: 'Spillway Shotgun', ammo: 'shells', dmg: 13, rpm: 165, mag: 10, reload: 2.7, spread: 0.046, ads: 0.030, pellets: 11, hs: 1.7, range: 88, auto: true, sfx: 'tacshot' },
  sluice: { name: 'Sluice Rifle', ammo: 'heavy', dmg: 96, rpm: 45, mag: 4, reload: 3.0, spread: 0.028, ads: 0.0001, pellets: 1, hs: 2.3, range: 365, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', bulletSpeed: 470 },
  beacon: { name: 'Beacon Marksman', ammo: 'medium', dmg: 45, rpm: 160, mag: 12, reload: 2.9, spread: 0.028, ads: 0.0001, pellets: 1, hs: 2.0, range: 352, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', bulletSpeed: 520 },
  /* Season 10 · forged by the flood, rolled by its own set. */
  mythic_ranger: { name: 'Floodgate Shotgun', ammo: 'shells', dmg: 12, rpm: 88, mag: 8, reload: 2.8, spread: 0.022, ads: 0.010, pellets: 12, hs: 1.8, range: 280, auto: false, sfx: 'shotgun', noFalloff: true },
  mythic_sluice: { name: 'Sluice Rifle', ammo: 'heavy', dmg: 140, rpm: 48, mag: 4, reload: 2.6, spread: 0.024, ads: 0.0001, pellets: 1, hs: 2.7, range: 420, auto: false, sfx: 'sniper', scoped: true, zoom: '6X', scopedFov: 24, scope: 'sniper', bulletSpeed: 520 },
  mythic_silt: { name: 'Siltstorm SMG', ammo: 'light', dmg: 24, rpm: 840, mag: 40, reload: 1.6, spread: 0.046, ads: 0.022, pellets: 1, hs: 1.6, range: 150, auto: true, sfx: 'smg' },
  exotic_maelstrom: { name: 'Maelstrom SMG', ammo: 'light', dmg: 21, rpm: 900, mag: 44, reload: 1.8, spread: 0.044, ads: 0.020, pellets: 1, hs: 1.6, range: 132, auto: true, sfx: 'smg', onHit: 'siphon', siphon: 7 },
  exotic_beacon: { name: 'Beacon Marksman', ammo: 'medium', dmg: 46, rpm: 165, mag: 14, reload: 2.7, spread: 0.026, ads: 0.0001, pellets: 1, hs: 2.1, range: 380, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 28, scope: 'marksman', onHit: 'freeze', freezeTime: 2.6, bulletSpeed: 520 },
  exotic_seawall: { name: 'Seawall LMG', ammo: 'medium', dmg: 34, rpm: 500, mag: 80, reload: 3.4, spread: 0.024, ads: 0.012, pellets: 1, hs: 1.7, range: 240, auto: true, sfx: 'lmg', onHit: 'chain', chainR: 9, chainMul: 0.45 },
  // Mythic — pressure-forged versions of the coast's own guns.
  mythic_tidepistol: { name: 'Tide Pistol', ammo: 'light', dmg: 46, rpm: 320, mag: 16, reload: 1.2, spread: 0.013, ads: 0.005, pellets: 1, hs: 2.2, range: 190, auto: false, sfx: 'pistol' },
  mythic_saltburst: { name: 'Saltburst Pump', ammo: 'shells', dmg: 16, rpm: 86, mag: 8, reload: 2.2, spread: 0.058, ads: 0.044, pellets: 12, hs: 1.8, range: 70, auto: false, sfx: 'shotgun' },
  mythic_brine: { name: 'Brine Repeater', ammo: 'medium', dmg: 46, rpm: 480, mag: 70, reload: 3.1, spread: 0.024, ads: 0.012, pellets: 1, hs: 1.75, range: 245, auto: true, sfx: 'lmg' },
  mythic_deepwater: { name: 'Deepwater Rifle', ammo: 'heavy', dmg: 180, rpm: 52, mag: 4, reload: 2.3, spread: 0.026, ads: 0.0001, pellets: 1, hs: 2.7, range: 470, auto: false, sfx: 'sniper', scoped: true, zoom: '6X', scopedFov: 24, scope: 'sniper', bulletSpeed: 580 },
  // Exotic — the current's own tricks, mostly.
  exotic_undertow: { name: 'Siphoning Undertow', ammo: 'medium', dmg: 33, rpm: 380, mag: 32, reload: 2.1, spread: 0.042, ads: 0.014, pellets: 1, hs: 1.7, range: 250, auto: true, sfx: 'ar', onHit: 'siphon', siphon: 9 },
  exotic_coralgun: { name: 'Chaining Coral', ammo: 'shells', dmg: 23, rpm: 165, mag: 12, reload: 2.6, spread: 0.060, ads: 0.041, pellets: 12, hs: 1.6, range: 116, auto: true, sfx: 'tacshot', onHit: 'chain', chainR: 8, chainMul: 0.5 },
  exotic_geyser: { name: 'Overflowing Geyser', ammo: 'medium', dmg: 86, rpm: 60, mag: 5, reload: 2.9, spread: 0.028, ads: 0.014, pellets: 1, hs: 1.6, range: 265, auto: false, sfx: 'ar', onHit: 'explode', blastR: 5.0, blastDmg: 72, bulletSpeed: 280 },
  exotic_squall: { name: 'Freezing Squall', ammo: 'medium', dmg: 48, rpm: 155, mag: 12, reload: 2.8, spread: 0.028, ads: 0.0001, pellets: 1, hs: 2.1, range: 390, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 28, scope: 'marksman', onHit: 'freeze', freezeTime: 2.8, bulletSpeed: 520 },
  /* The infinite run's own hardware: it belongs to no pool, so it only ever
     comes out of a run that has climbed to the Infinite tier. */
  infinite: { name: 'Infinite Lance', ammo: 'heavy', dmg: 170, rpm: 44, mag: 4, reload: 2.5, spread: 0.020, ads: 0.0001, pellets: 1, hs: 2.8, range: 470, auto: false, sfx: 'sniper', scoped: true, zoom: '8X', scopedFov: 22, scope: 'sniper', pierce: true, bulletSpeed: 600 },
  /* OG ARSENAL — the original thirteen, exactly as the first build shipped them.
     Only the OG mode loots them (unless a power hour releases one). */
  pistol: { name: 'Pistol', ammo: 'light', dmg: 25, rpm: 380, mag: 16, reload: 1.6, spread: 0.016, ads: 0.006, pellets: 1, hs: 1.9, range: 160, auto: true, sfx: 'pistol' },
  ar: { name: 'Assault Rifle', ammo: 'medium', dmg: 31, rpm: 360, mag: 30, reload: 2.4, spread: 0.046, ads: 0.016, pellets: 1, hs: 1.6, range: 240, auto: true, sfx: 'ar' },
  scopedar: { name: 'Scoped Assault Rifle', ammo: 'medium', dmg: 29, rpm: 300, mag: 20, reload: 2.6, spread: 0.030, ads: 0.0001, pellets: 1, hs: 1.7, range: 320, auto: true, sfx: 'ar', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman' },
  redeye: { name: 'Red-Eye Rifle', ammo: 'medium', dmg: 34, rpm: 420, mag: 25, reload: 2.5, spread: 0.040, ads: 0.0001, pellets: 1, hs: 1.7, range: 260, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 42, scope: 'reddot' },
  tactical: { name: 'Tactical Scoped Rifle', ammo: 'medium', dmg: 30, rpm: 220, mag: 20, reload: 2.8, spread: 0.026, ads: 0.0001, pellets: 1, hs: 1.8, range: 330, auto: false, sfx: 'ar', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman' },
  marksman: { name: 'Marksman Rifle', ammo: 'medium', dmg: 46, rpm: 150, mag: 12, reload: 3.0, spread: 0.030, ads: 0.0001, pellets: 1, hs: 2.0, range: 380, auto: false, sfx: 'sniper', scoped: true, zoom: '6X', scopedFov: 26, scope: 'marksman' },
  revolver: { name: 'Scoped Revolver', ammo: 'light', dmg: 62, rpm: 110, mag: 6, reload: 2.6, spread: 0.016, ads: 0.0001, pellets: 1, hs: 1.9, range: 220, auto: true, sfx: 'pistol', scoped: true, zoom: '2X', scopedFov: 40, scope: 'reddot' },
  smg: { name: 'SMG', ammo: 'light', dmg: 17, rpm: 750, mag: 30, reload: 2.0, spread: 0.058, ads: 0.030, pellets: 1, hs: 1.5, range: 120, auto: true, sfx: 'smg' },
  shotgun: { name: 'Pump Shotgun', ammo: 'shells', dmg: 13, rpm: 80, mag: 5, reload: 3.1, spread: 0.062, ads: 0.048, pellets: 10, hs: 1.75, range: 62, auto: false, sfx: 'shotgun' },
  sniper: { name: 'Bolt Sniper', ammo: 'heavy', dmg: 105, rpm: 40, mag: 1, reload: 2.8, spread: 0.052, ads: 0.0001, pellets: 1, hs: 2.5, range: 400, auto: false, sfx: 'sniper', scoped: true, zoom: '8X', scopedFov: 22, scope: 'sniper' },
  heavyar: { name: 'Heavy Assault Rifle', ammo: 'medium', dmg: 38, rpm: 260, mag: 25, reload: 2.9, spread: 0.050, ads: 0.018, pellets: 1, hs: 1.7, range: 270, auto: true, sfx: 'ar' },
  doublebarrel: { name: 'Double Barrel', ammo: 'shells', dmg: 12, rpm: 150, mag: 2, reload: 2.6, spread: 0.070, ads: 0.055, pellets: 8, hs: 1.7, range: 48, auto: false, sfx: 'shotgun' },
  railgun: { name: 'Railgun', ammo: 'heavy', dmg: 150, rpm: 22, mag: 1, reload: 3.6, spread: 0.030, ads: 0.0001, pellets: 1, hs: 1.5, range: 520, auto: false, sfx: 'rail', scoped: true, zoom: '8X', scopedFov: 20, scope: 'sniper' },
  /* Rift vault re-issues — the super broken hardware from earlier seasons.
     They belong to no pool, so the only way to hold one is to stabilise a
     rift vault... unless a power hour releases them through weapons.json. */
  mythic_reaper: { name: 'Reaper Sniper', ammo: 'heavy', dmg: 150, rpm: 30, mag: 3, reload: 3.6, spread: 0.030, ads: 0.0001, pellets: 1, hs: 2.6, range: 480, auto: false, sfx: 'sniper', scoped: true, zoom: '8X', scopedFov: 20, scope: 'sniper', pierce: true, bulletSpeed: 430 },
  mythic_heavyar: { name: 'Heavy Assault Rifle', ammo: 'medium', dmg: 46, rpm: 400, mag: 30, reload: 2.2, spread: 0.038, ads: 0.012, pellets: 1, hs: 1.8, range: 300, auto: true, sfx: 'ar' },
  exotic_zero: { name: 'Zero Hour', ammo: 'medium', dmg: 52, rpm: 400, mag: 40, reload: 1.2, spread: 0.008, ads: 0.003, pellets: 1, hs: 3.0, range: 460, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 44, scope: 'reddot', bulletSpeed: 950, onHit: 'annihilate', blastR: 8, blastDmg: 110, freezeTime: 2.6, knockForce: 26, siphon: 12, pierce: true, ricochet: true, ricochetR: 7, ricochetMul: 0.5 },
  /* =======================================================================
     CHAPTER 2 ARSENAL — forged on the ash flats. The caldera's own set: a
     fast rifle, a hard-hitting SMG, a slow rifle with a red-eye optic, a
     burst pistol, the Trench Breaker's one-shell-at-a-time pump, the Pulse
     Blaster's cells, the Sporecaster's lock and the Volcanic Minigun. The
     drowned arsenal stays in this table but in no pool, so old loadouts and
     saved profiles still resolve.
     ======================================================================= */
  scoria: { name: 'Scoria AR', ammo: 'medium', dmg: 23, rpm: 470, mag: 32, reload: 2.2, spread: 0.028, ads: 0.011, pellets: 1, hs: 1.6, range: 240, auto: true, sfx: 'ar' },
  cinder: { name: 'Cinder SMG', ammo: 'light', dmg: 27, rpm: 600, mag: 28, reload: 2.0, spread: 0.050, ads: 0.028, pellets: 1, hs: 1.5, range: 130, auto: true, sfx: 'smg' },
  magma: { name: 'Magma Rifle', ammo: 'medium', dmg: 45, rpm: 190, mag: 20, reload: 2.6, spread: 0.020, ads: 0.0001, pellets: 1, hs: 1.8, range: 300, auto: false, sfx: 'ar', scoped: true, zoom: '1.25X', scopedFov: 46, scope: 'reddot', bulletSpeed: 640 },
  emberburst: { name: 'Ember Burst', ammo: 'light', dmg: 24, rpm: 300, mag: 24, reload: 1.8, spread: 0.026, ads: 0.012, pellets: 1, burst: 3, hs: 1.8, range: 200, auto: true, sfx: 'pistol' },
  /* 92 at Common over five pellets: the number is the whole pattern, so the
     plan's damage is split across the buck. perPellet loads one shell at a
     time, which is the base mechanic the chapter is built on. */
  trenchbreaker: { name: 'Trench Breaker', ammo: 'shells', dmg: 18.4, rpm: 51, mag: 5, reload: 2.6, spread: 0.058, ads: 0.040, pellets: 5, perPellet: true, hs: 1.7, range: 72, auto: false, sfx: 'shotgun' },
  /* Cells, not cartridges: a thirty-shot bank that heats as it is held. The
     first six shots are tight, the cone opens to .060 by the twentieth, and a
     full bank locks the emitter out for 0.9 s. */
  pulseblaster: { name: 'Pulse Blaster', ammo: 'cells', dmg: 18, rpm: 540, mag: 30, reload: 2.1, spread: 0.006, ads: 0.004, pellets: 1, hs: 1.5, range: 220, auto: true, sfx: 'pulse', spreadRamp: { shots: 6, to: 20, max: 0.060 }, overheat: { shots: 30, lock: 0.9 } },
  mythic_pulseblaster: { name: 'Pulse Blaster', ammo: 'cells', dmg: 22, rpm: 560, mag: 34, reload: 1.9, spread: 0.006, ads: 0.004, pellets: 1, hs: 1.6, range: 235, auto: true, sfx: 'pulse', spreadRamp: { shots: 6, to: 20, max: 0.055 }, overheat: { shots: 34, lock: 0.8 } },
  exotic_pulseblaster: { name: 'Siphoning Pulse Blaster', ammo: 'cells', dmg: 24, rpm: 580, mag: 36, reload: 1.8, spread: 0.006, ads: 0.004, pellets: 1, hs: 1.6, range: 245, auto: true, sfx: 'pulse', onHit: 'siphon', siphon: 4, spreadRamp: { shots: 6, to: 20, max: 0.052 }, overheat: { shots: 36, lock: 0.8 } },
  /* The Sporecaster: keep one target in your sights for a second, anywhere
     within the gun's range, and the mushroom locks; the round then steers to
     them. Aim near them, not pinned on them. */
  sporecaster: { name: 'Sporecaster', ammo: 'medium', dmg: 34, rpm: 60, mag: 3, reload: 2.4, spread: 0.020, ads: 0.008, pellets: 1, hs: 1.4, range: 220, auto: false, sfx: 'geyser', bulletSpeed: 78, homing: true, lockTime: 1.0, noFalloff: true },
  /* Exotic: no magazine at all, and it spins up while the trigger is held. The
     spin has no top: every whole step doubles the fire rate again, so it climbs
     past its own 1400 and keeps climbing — at spinLaser the rounds run
     together into one beam and it is a laser (laserBeam in 13-combat.js). */
  vulcanminigun: { name: 'Volcanic Minigun', ammo: 'light', dmg: 15, rpm: 700, mag: 0, reload: 0, spread: 0.045, ads: 0.030, pellets: 1, hs: 1.4, range: 180, auto: true, sfx: 'minigun', spin: true, spinTop: 1400, spinStep: 0.05, spinLaser: 3, laserDps: 190, every: 20, blastR: 3, blastDmg: 30, lowGrav: true, fixedRarity: R_EXOTIC },
  /* Mythic melee: no mods, no ammo, and every elimination with it makes it hit
     harder — up to three times. */
  infiniteedge: { name: 'Infinite Edge', ammo: 'light', dmg: 60, rpm: 110, mag: 0, reload: 0, spread: 0, ads: 0, pellets: 1, hs: 1, range: 3.2, auto: false, sfx: 'throw', melee: true, noMods: true },
  /* THE RIFT AGE — the season's own family, and the hardware that tears open.
     The rounds are glass and hinge: the Tearline's broad rifle, the Riftripper's
     fast SMG, the Glassbreak's shatter buck, the Tearlance's long glass and the
     Hinge's folding pistol. The Riftline and the Voidgate are the family's head.
     ======================================================================= */
  hinge: { name: 'Hinge Pistol', ammo: 'light', dmg: 32, rpm: 340, mag: 16, reload: 1.5, spread: 0.014, ads: 0.005, pellets: 1, hs: 2.0, range: 176, auto: false, sfx: 'pistol' },
  tearline: { name: 'Tearline AR', ammo: 'medium', dmg: 31, rpm: 430, mag: 30, reload: 2.1, spread: 0.040, ads: 0.013, pellets: 1, hs: 1.6, range: 248, auto: true, sfx: 'ar' },
  riftripper: { name: 'Riftripper SMG', ammo: 'light', dmg: 21, rpm: 790, mag: 32, reload: 1.8, spread: 0.050, ads: 0.026, pellets: 1, hs: 1.5, range: 132, auto: true, sfx: 'smg' },
  glassbreak: { name: 'Glassbreak Shotgun', ammo: 'shells', dmg: 14, rpm: 120, mag: 6, reload: 2.7, spread: 0.050, ads: 0.035, pellets: 10, hs: 1.7, range: 78, auto: false, sfx: 'shotgun', perPellet: true },
  tearlance: { name: 'Tearlance Sniper', ammo: 'heavy', dmg: 122, rpm: 45, mag: 3, reload: 2.8, spread: 0.026, ads: 0.0001, pellets: 1, hs: 2.5, range: 420, auto: false, sfx: 'sniper', scoped: true, zoom: '6X', scopedFov: 24, scope: 'sniper', bulletSpeed: 540 },
  mythic_riftline: { name: 'Riftline AR', ammo: 'medium', dmg: 40, rpm: 460, mag: 34, reload: 1.9, spread: 0.028, ads: 0.011, pellets: 1, hs: 1.8, range: 280, auto: true, sfx: 'ar', onHit: 'rift', riftPull: 1.5, riftMark: 2.0, noMods: true },
  exotic_voidgate: { name: 'Voidgate Rifle', ammo: 'medium', dmg: 58, rpm: 150, mag: 12, reload: 2.6, spread: 0.024, ads: 0.0001, pellets: 1, hs: 2.0, range: 330, auto: false, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 42, scope: 'reddot', bulletSpeed: 520, onHit: 'rift', riftPull: 2.4, riftMark: 3.0, noMods: true, pierce: true },
  /* The Riftkeeper's own: a medium noMods rifle whose rounds pull the target
     toward the shooter and mark them for the follow-up. */
  riftkeeper_mythic: { name: "Riftkeeper's Verdict", ammo: 'medium', dmg: 42, rpm: 420, mag: 30, reload: 2.0, spread: 0.022, ads: 0.010, pellets: 1, hs: 1.8, range: 265, auto: true, sfx: 'ar', onHit: 'rift', riftPull: 1.5, riftMark: 2.0, noMods: true },
  /* The second melee mythic: three and a half metres of glass arc, up to three
     bodies at once, and every elimination makes it hit harder. */
  tearblade: { name: 'Tearblade', ammo: 'light', dmg: 68, rpm: 100, mag: 0, reload: 0, spread: 0, ads: 0, pellets: 1, hs: 1, range: 3.5, auto: false, sfx: 'throw', melee: true, noMods: true, cleave: 3, ramp: 0.18 },
  /* THE CINDER SET — the mid-season's new guns, every one of them new to the
     island, and the seasons 1-7 guns brought back out of the vault beside
     them: the Bellows buck, the Pumice SMG, the Furnace rifle, the Pyre
     pistol, the Tremor sniper, and the Crucible and the Hammerfall above
     them. The vault returns the Drum Gun, the Tactical SMG, the Suppressed
     Pistol, the Burst Rifle, the Holo Rifle, the Light Machine Gun, the
     Combat Shotgun and the Hunting Rifle. */
  bellows: { name: 'Bellows Shotgun', ammo: 'shells', dmg: 17, rpm: 86, mag: 6, reload: 2.6, spread: 0.050, ads: 0.034, pellets: 12, hs: 1.8, range: 86, auto: false, sfx: 'shotgun' },
  pumice: { name: 'Pumice SMG', ammo: 'light', dmg: 20, rpm: 780, mag: 32, reload: 1.8, spread: 0.046, ads: 0.024, pellets: 1, hs: 1.5, range: 134, auto: true, sfx: 'smg' },
  furnace: { name: 'Furnace Rifle', ammo: 'medium', dmg: 31, rpm: 430, mag: 30, reload: 2.1, spread: 0.036, ads: 0.013, pellets: 1, hs: 1.65, range: 250, auto: true, sfx: 'ar', bulletSpeed: 560 },
  pyre: { name: 'Pyre Pistol', ammo: 'light', dmg: 35, rpm: 320, mag: 14, reload: 1.4, spread: 0.013, ads: 0.005, pellets: 1, burst: 2, hs: 2.0, range: 176, auto: false, sfx: 'pistol' },
  tremor: { name: 'Tremor Sniper', ammo: 'heavy', dmg: 122, rpm: 44, mag: 3, reload: 2.7, spread: 0.024, ads: 0.0001, pellets: 1, hs: 2.5, range: 424, auto: false, sfx: 'sniper', scoped: true, zoom: '6X', scopedFov: 24, scope: 'sniper', bulletSpeed: 546 },
  mythic_crucible: { name: 'Crucible Rifle', ammo: 'medium', dmg: 42, rpm: 460, mag: 34, reload: 1.9, spread: 0.026, ads: 0.010, pellets: 1, hs: 1.8, range: 280, auto: true, sfx: 'ar', onHit: 'rift', riftPull: 1.6, riftMark: 2.0 },
  exotic_hammer: { name: 'Hammerfall Launcher', ammo: 'medium', dmg: 74, rpm: 60, mag: 5, reload: 2.8, spread: 0.028, ads: 0.014, pellets: 1, hs: 1.5, range: 250, auto: false, sfx: 'ar', onHit: 'explode', blastR: 4.6, blastDmg: 66, bulletSpeed: 250 },
  drum: { name: 'Drum Gun', ammo: 'light', dmg: 19, rpm: 780, mag: 50, reload: 3.4, spread: 0.020, ads: 0.013, pellets: 1, hs: 1.4, range: 145, auto: true, sfx: 'smg' },
  tacsmg: { name: 'Tactical SMG', ammo: 'light', dmg: 17, rpm: 800, mag: 30, reload: 1.9, spread: 0.013, ads: 0.007, pellets: 1, hs: 1.6, range: 155, auto: true, sfx: 'smg' },
  silenced: { name: 'Suppressed Pistol', ammo: 'light', dmg: 24, rpm: 400, mag: 16, reload: 1.5, spread: 0.012, ads: 0.006, pellets: 1, hs: 2.1, range: 175, auto: true, sfx: 'pistol' },
  burst: { name: 'Burst Rifle', ammo: 'medium', dmg: 30, rpm: 200, mag: 27, reload: 2.6, spread: 0.026, ads: 0.012, pellets: 1, burst: 3, hs: 1.75, range: 250, auto: false, sfx: 'ar' },
  holo: { name: 'Holo Rifle', ammo: 'medium', dmg: 33, rpm: 320, mag: 24, reload: 2.5, spread: 0.034, ads: 0.0001, pellets: 1, hs: 1.75, range: 250, auto: true, sfx: 'ar', scoped: true, zoom: '2X', scopedFov: 42, scope: 'reddot', bulletSpeed: 620 },
  lmg: { name: 'Light Machine Gun', ammo: 'medium', dmg: 28, rpm: 470, mag: 60, reload: 3.4, spread: 0.024, ads: 0.013, pellets: 1, hs: 1.6, range: 210, auto: true, sfx: 'ar' },
  combat: { name: 'Combat Shotgun', ammo: 'shells', dmg: 13, rpm: 170, mag: 8, reload: 2.9, spread: 0.050, ads: 0.032, pellets: 10, hs: 1.7, range: 80, auto: true, sfx: 'shotgun' },
  hunting: { name: 'Hunting Rifle', ammo: 'medium', dmg: 78, rpm: 55, mag: 5, reload: 2.9, spread: 0.020, ads: 0.0001, pellets: 1, hs: 2.1, range: 340, auto: false, sfx: 'sniper', scoped: true, zoom: '4X', scopedFov: 30, scope: 'marksman', bulletSpeed: 420 },
};

/* No emitters survived the vault: every gun uses cartridges again. */
/* Season 9's forged set: still defined, but out of every pool since the flood. */
const WATER_MYTHIC_WEAPONS = ['mythic_tidepistol', 'mythic_saltburst', 'mythic_brine', 'mythic_deepwater'];
const WATER_EXOTIC_WEAPONS = ['exotic_undertow', 'exotic_coralgun', 'exotic_geyser', 'exotic_squall'];
/* Season 10's flooded set: vaulted with the coast it came from. */
const FLOOD_MYTHIC_WEAPONS = ['mythic_ranger', 'mythic_sluice', 'mythic_silt'];
const FLOOD_EXOTIC_WEAPONS = ['exotic_maelstrom', 'exotic_beacon', 'exotic_seawall'];
/* CHAPTER 2: the caldera's forged guns, the Reaper back out of the vault, and
   the Infinite Edge — a melee mythic, so it is a rare roll too. Season 2 adds
   the Rift Age family's two heads and its second blade. */
const MYTHIC_WEAPONS = ['mythic_pulseblaster', 'mythic_reaper', 'infiniteedge',
  'mythic_riftline', 'tearblade', 'mythic_crucible'];
const EXOTIC_WEAPONS = ['exotic_pulseblaster', 'exotic_voidgate', 'exotic_hammer'];

/* Which blocky gun body each water weapon wears. */
const SPECIAL_BASE = {
  tidepistol: 'pistol',
  whirlpool: 'revolver',
  riptide: 'smg',
  driftwood: 'doublebarrel',
  saltburst: 'shotgun',
  coralgun: 'combat',
  saltwind: 'tacshot',
  undertow: 'ar',
  brine: 'lmg',
  tideshot: 'lever',
  geyser: 'nova',
  floodlance: 'rail',
  minigun: 'lmg',
  squall: 'hunting',
  deepwater: 'sniper',
  /* the vault relics ride the Season 6 bodies they came in on */
  mythic_reaper: 'reaper',
  mythic_heavyar: 'heavyar',
  exotic_zero: 'pulse',
  /* the OG scoped guns reuse the day-one bodies their scopes sat on */
  scopedar: 'ar',
  redeye: 'ar',
  tactical: 'ar',
  marksman: 'sniper',
  railgun: 'rail',
  mythic_tidepistol: 'pistol',
  mythic_saltburst: 'shotgun',
  mythic_brine: 'lmg',
  mythic_deepwater: 'sniper',
  exotic_undertow: 'ar',
  exotic_coralgun: 'combat',
  exotic_geyser: 'nova',
  exotic_squall: 'hunting',
  /* Season 10 flooded guns ride the bodies they came up in */
  silt: 'smg',
  maelstrom: 'smg',
  jetsam: 'pistol',
  gutter: 'revolver',
  sump: 'shotgun',
  ranger: 'shotgun',
  flotsam: 'ar',
  wreck: 'ar',
  seawall: 'lmg',
  spillway: 'tacshot',
  sluice: 'sniper',
  beacon: 'hunting',
  infinite: 'rail',
  mythic_ranger: 'shotgun',
  mythic_sluice: 'sniper',
  mythic_silt: 'smg',
  exotic_maelstrom: 'smg',
  exotic_beacon: 'hunting',
  exotic_seawall: 'lmg',
  /* Chapter 2 rides the bodies the chapter's guns were drawn on */
  scoria: 'ar',
  cinder: 'smg',
  magma: 'redeye',
  emberburst: 'pulsepistol',
  trenchbreaker: 'shotgun',
  pulseblaster: 'pulse',
  mythic_pulseblaster: 'pulse',
  exotic_pulseblaster: 'pulse',
  sporecaster: 'nova',
  vulcanminigun: 'minigun',
  infiniteedge: 'harpoon',
  /* The Rift Age's family: the same bodies, in the season's glass */
  hinge: 'pistol',
  tearline: 'ar',
  riftripper: 'smg',
  glassbreak: 'shotgun',
  tearlance: 'sniper',
  mythic_riftline: 'ar',
  exotic_voidgate: 'redeye',
  riftkeeper_mythic: 'ar',
  tearblade: 'harpoon',
  /* The Cinder set: the new guns and the seasons 1-7 returns */
  bellows: 'shotgun',
  pumice: 'smg',
  furnace: 'ar',
  pyre: 'pistol',
  tremor: 'sniper',
  mythic_crucible: 'ar',
  exotic_hammer: 'nova',
};

/* Anything still sitting in the vaulted table is gone for good. */
for (const id of Object.keys(VAULTED_WEAPONS)) delete VAULTED_WEAPONS[id];

/* Season 9 loot table: sidearms and salt charges up close, repeaters and flak
   through the middle, lances and long rifles for the horizon. */
const WATER_WEAPON_POOL = [
  // sidearms and close range
  'tidepistol', 'tidepistol',
  'whirlpool',
  'riptide', 'riptide', 'riptide',
  'coralgun', 'coralgun',
  'saltburst', 'saltburst', 'saltburst',
  'driftwood', 'driftwood',
  // mid range
  'saltwind', 'saltwind',
  'undertow', 'undertow', 'undertow',
  'brine', 'brine',
  'tideshot', 'tideshot',
  'minigun', 'minigun',
  'geyser',
  // long range
  'squall', 'squall',
  'floodlance',
  'deepwater', 'deepwater',
];

/* Season 10 loot table: it went under, so the flooded guns are the whole of
   it. Silt and the maelstrom up close, the pumps and the ranger's shotgun next,
   then the rifles, and the long guns dragged up for the horizon. */
const FLOOD_WEAPON_POOL = [
  // sidearms and close range
  'jetsam', 'jetsam',
  'silt', 'silt', 'silt',
  'maelstrom', 'maelstrom',
  'gutter',
  'sump', 'sump', 'sump',
  'spillway', 'spillway',
  'ranger', 'ranger',
  // mid range
  'flotsam', 'flotsam',
  'wreck', 'wreck',
  'seawall', 'seawall',
  // long range
  'beacon',
  'sluice', 'sluice',
];

/* CHAPTER 2 loot table: the Cinder set — the mid-season's new guns and the
   seasons 1-7 guns back out of the vault. Nothing from the drowned or flooded
   sets is in it — those guns are still in WEAPONS so an old loadout still
   resolves, but no floor, chest, bot or shop hands one out. */
const CHAPTER2_WEAPON_POOL = [
  // the new guns, up close
  'pyre', 'pyre',
  'pumice', 'pumice', 'pumice',
  'bellows', 'bellows',
  // ... and the seasons 1-7 back out of the vault
  'drum', 'drum',
  'tacsmg', 'tacsmg',
  'silenced',
  'combat', 'combat',
  // the new rifle, and the old rifle beside it
  'furnace', 'furnace', 'furnace',
  'burst', 'burst',
  'holo', 'holo',
  'lmg',
  // the new long gun and the old one
  'tremor', 'tremor',
  'hunting',
  // the Volcanic Minigun is not in the pool: it is a rare roll of its own
  // (rollLootItem and rollChestWeapon), so it stays a find and not a habit
];

const LOOT_WEAPON_POOL = CHAPTER2_WEAPON_POOL;

/* Reload runs on the OG island, so it loots the day-one set with the new
   chapter's guns mixed through it: everything released through weapons.json
   lands in both pools. */
const CLASSIC_WEAPON_POOL = ['pistol', 'ar', 'smg', 'shotgun', 'scopedar',
  'sniper', 'revolver', 'doublebarrel', 'heavyar', 'reaper', 'sporecaster', 'scoria'];

const BLITZ_WEAPON_POOL = LOOT_WEAPON_POOL.concat(CLASSIC_WEAPON_POOL);

const CLASSIC_MYTHIC_WEAPONS = ['mythic_reaper', 'mythic_pulseblaster'];
const CLASSIC_EXOTIC_WEAPONS = ['exotic_pulseblaster'];

/* OG mode: the original thirteen guns from day one. Hitscan, scoped rifles
   weighted up in the loot, and nothing above Legendary rarity. */
const OG_SCOPED = ['scopedar', 'redeye', 'tactical', 'marksman', 'revolver', 'sniper', 'railgun'];
const OG_FLAT = ['pistol', 'ar', 'smg', 'shotgun', 'heavyar', 'doublebarrel'];

/* Remote switches from weapons.json: disable any gun everywhere, add an
   unreleased one to the pools, or change the spawn loadout. */
const WEAPON_FLAGS = {
  disabled: new Set(),
  extra: [],
  starting: [],
};

function weaponAllowed(type) {
  return !!(type && WEAPONS[type] && !WEAPON_FLAGS.disabled.has(type));
}

/* Keep a pool usable: if every entry is switched off, fall back to whatever
   guns are still allowed so loot never becomes a crash. */
function allowedOnly(list) {
  const out = list.filter((t) => weaponAllowed(t));
  if (out.length) return out;
  const any = Object.keys(WEAPONS).filter((t) => weaponAllowed(t) && knownWeaponIds().has(t));
  return any.length ? any : list.slice();
}

function weaponExtras() {
  return WEAPON_FLAGS.extra.filter((t) => weaponAllowed(t));
}

/* Every weapon that belongs to a mode pool or a fixed list. A weapon with
   "disabled": false that is not in here is treated as a new release and is
   added to the loot pools, which is how a power-hour gun is switched on. */
let KNOWN_WEAPON_IDS = null;
function knownWeaponIds() {
  if (KNOWN_WEAPON_IDS) return KNOWN_WEAPON_IDS;
  const set = new Set();
  const add = (arr) => { for (const id of arr) set.add(id); };
  add(LOOT_WEAPON_POOL); add(CLASSIC_WEAPON_POOL);
  add(MYTHIC_WEAPONS); add(EXOTIC_WEAPONS);
  add(CLASSIC_MYTHIC_WEAPONS); add(CLASSIC_EXOTIC_WEAPONS);
  add(VEND_TYPES); add(VEND_TYPES_CLASSIC); add(GUN_ORDER);
  KNOWN_WEAPON_IDS = set;
  return set;
}

function lootPoolForMode() {
  // OG mode loots the original thirteen: scoped rifles weighted up.
  if (isOG()) return allowedOnly(OG_FLAT.concat(OG_SCOPED, OG_SCOPED));
  const t = mapTheme();
  // Reload runs on the OG island and loots the classic pool with the new set
  // mixed through it; the caldera loots the chapter's own pool.
  const base = t === 'og' ? BLITZ_WEAPON_POOL : LOOT_WEAPON_POOL;
  const pool = allowedOnly(base);
  for (const id of weaponExtras()) {
    if (id.indexOf('mythic_') === 0 || id.indexOf('exotic_') === 0) continue;
    if (pool.indexOf(id) < 0) pool.push(id);
  }
  return pool;
}
function mythicPoolForMode() {
  if (isOG()) return [];   // Season 1 had no mythics
  const t = mapTheme();
  const base = t === 'og' ? CLASSIC_MYTHIC_WEAPONS : MYTHIC_WEAPONS;
  const pool = allowedOnly(base);
  for (const id of weaponExtras()) if (id.indexOf('mythic_') === 0 && pool.indexOf(id) < 0) pool.push(id);
  return pool;
}
function exoticPoolForMode() {
  if (isOG()) return [];   // Season 1 had no exotics
  const t = mapTheme();
  const base = t === 'og' ? CLASSIC_EXOTIC_WEAPONS : EXOTIC_WEAPONS;
  const pool = allowedOnly(base);
  for (const id of weaponExtras()) if (id.indexOf('exotic_') === 0 && pool.indexOf(id) < 0) pool.push(id);
  return pool;
}

/* =========================================================================
   BOSS MYTHICS — the three caldera bosses carry one each. They are the only
   guns in the game marked noMods besides the Infinite Edge: no fitting, no
   scope, nothing bolted on. The Warden's is also the gun a player is handed
   when they wear its medallion and become the boss.
   ========================================================================= */
Object.assign(WEAPONS, {
  warden_mythic: { name: "Warden's Judgement", ammo: 'medium', dmg: 40, rpm: 420, mag: 32, reload: 1.9, spread: 0.020, ads: 0.009, pellets: 1, hs: 1.8, range: 280, auto: true, sfx: 'ar', onHit: 'chain', chainR: 10, chainMul: 0.5, noMods: true },
  ash_mythic: { name: 'Ashfall Cannon', ammo: 'medium', dmg: 70, rpm: 70, mag: 6, reload: 2.6, spread: 0.030, ads: 0.014, pellets: 1, hs: 1.5, range: 240, auto: false, sfx: 'geyser', onHit: 'explode', blastR: 4, blastDmg: 45, bulletSpeed: 220, noMods: true },
  slagmaw_mythic: { name: 'Slagmaw Ripper', ammo: 'shells', dmg: 22, rpm: 90, mag: 8, reload: 2.8, spread: 0.050, ads: 0.036, pellets: 8, hs: 1.8, range: 78, auto: false, sfx: 'shotgun', onHit: 'knock', knockForce: 10, noMods: true },
});
SPECIAL_BASE.warden_mythic = 'ar';
SPECIAL_BASE.ash_mythic = 'nova';
SPECIAL_BASE.slagmaw_mythic = 'shotgun';

/* =========================================================================
   ATTACHMENTS — twelve fittings, a three-slot pouch, and one stat fold.
   Everything that reads a gun's damage, rate, spread, magazine, reload or
   range reads it through gunStats(item): the base numbers when nothing is
   fitted, and the folded numbers when something is. Boss mythics and the
   Infinite Edge refuse all of it — noMods — and the panel says why.
   ========================================================================= */
const ATTACHMENTS = {
  reddot: { name: 'Red Dot', slot: 'optic', set: { scoped: true, scope: 'reddot', zoom: '1.5X', scopedFov: 44 }, colour: '#7fe3ff' },
  scope125x: { name: '1.25x Scope', slot: 'optic', set: { scoped: true, scope: 'chevron', zoom: '1.25X', scopedFov: 47 }, colour: '#7fe3ff' },
  scope2x: { name: '2x Scope', slot: 'optic', set: { scoped: true, scope: 'reddot', zoom: '2X', scopedFov: 40 }, colour: '#7fe3ff' },
  scope3x: { name: '3x Scope', slot: 'optic', set: { scoped: true, scope: 'marksman', zoom: '3X', scopedFov: 36 }, colour: '#7fe3ff' },
  scope4x: { name: '4x Scope', slot: 'optic', set: { scoped: true, scope: 'marksman', zoom: '4X', scopedFov: 30 }, colour: '#7fe3ff' },
  scope6x: { name: '6x Scope', slot: 'optic', set: { scoped: true, scope: 'sniper', zoom: '6X', scopedFov: 24 }, colour: '#7fe3ff' },
  scope8x: { name: '8x Scope', slot: 'optic', set: { scoped: true, scope: 'sniper', zoom: '8X', scopedFov: 20 }, colour: '#c58bff' },
  scope10x: { name: '10x Scope', slot: 'optic', set: { scoped: true, scope: 'sniper', zoom: '10X', scopedFov: 16 }, colour: '#c58bff' },
  suppressor: { name: 'Suppressor', slot: 'muzzle', mul: { spread: 0.88, range: 0.94, dmg: 0.97 }, colour: '#a8b2bd' },
  compensator: { name: 'Compensator', slot: 'muzzle', mul: { spread: 0.82, ads: 0.85 }, colour: '#a8b2bd' },
  longbarrel: { name: 'Long Barrel', slot: 'muzzle', mul: { range: 1.18, bulletSpeed: 1.12 }, colour: '#a8b2bd' },
  quickdraw: { name: 'Quickdraw', slot: 'grip', mul: { reload: 0.86 }, colour: '#5ad63a' },
  verticalgrip: { name: 'Vertical Grip', slot: 'grip', mul: { spread: 0.90, ads: 0.90 }, colour: '#5ad63a' },
  angledgrip: { name: 'Angled Grip', slot: 'grip', mul: { spread: 0.93, reload: 0.94 }, colour: '#5ad63a' },
  extmag: { name: 'Extended Mag', slot: 'mag', add: { mag: 8 }, colour: '#f2a72b' },
  stock: { name: 'Stock', slot: 'stock', mul: { spread: 0.95, ads: 0.88 }, colour: '#b45cf0' },
  laser: { name: 'Laser', slot: 'under', mul: { spread: 0.92 }, colour: '#ff7ae0' },
};
const ATTACH_IDS = Object.keys(ATTACHMENTS);
const ATTACH_MAX = 3;

/* A weighted bag. Optics are the rarest thing in it now — one ticket each, so
   a sight is a find and not the usual drop — and the rest are common. */
const ATTACH_BAG = (function () {
  const bag = [];
  for (const id of ATTACH_IDS) {
    const a = ATTACHMENTS[id];
    let w = 3;
    if (a.slot === 'optic') w = 1;
    else if (a.slot === 'mag') w = 2;
    for (let i = 0; i < w; i++) bag.push(id);
  }
  return bag;
})();
function pickAttachment() { return pick(ATTACH_BAG); }

function makeAttachment(id) {
  const key = ATTACHMENTS[id] ? id : 'reddot';
  return { kind: 'attach', type: key, name: ATTACHMENTS[key].name };
}

/* The numbers a gun actually fires with. The base table is returned untouched
   when nothing is fitted, so the hot path costs one property read.
   A FORTNITE gun never reads the base row: its numbers are the page's own for
   the rarity it was found at, so `fnStats` answers instead (61-fortnite.js). */
function gunStats(it) {
  const w = (it && it.kind === 'weapon' && WEAPONS[it.type]) || null;
  if (!w) return null;
  if (w.fnWeapon && typeof fnStats === 'function') {
    const fn = fnStats(it.type, it.rarity);
    if (fn) {
      // the Knock Tally's tally: every elimination it has taken has added two
      // shells to its magazine since the page's number (61-fortnite.js)
      if (fn.knockTally && it.tally && typeof fnTallyBonus === 'function') fn.mag += fnTallyBonus(it);
      return fn;
    }
  }
  if (!it.attach || !it.attach.length || w.noMods) return w;
  let out = null;
  for (let i = 0; i < it.attach.length; i++) {
    const a = ATTACHMENTS[it.attach[i]];
    if (!a) continue;
    if (!out) out = Object.assign({}, w);
    if (a.set) for (const k in a.set) out[k] = a.set[k];
    if (a.mul) for (const k in a.mul) out[k] = (out[k] === undefined ? w[k] : out[k]) * a.mul[k];
    if (a.add) for (const k in a.add) out[k] = (out[k] === undefined ? w[k] : out[k]) + a.add[k];
  }
  return out || w;
}
function gunStat(it, key) {
  const s = gunStats(it);
  return s ? s[key] : 0;
}

/* Does this gun take fittings, and what is already on it? */
function gunTakesMods(it) {
  const w = it && WEAPONS[it.type];
  return !!(w && !w.noMods && it.kind === 'weapon' && !w.melee);
}

/* Fit one carried attachment to the held gun: one per slot, three at most. */
function fitAttachment(id) {
  const a = ATTACHMENTS[id];
  const it = currentItem();
  if (!a) return false;
  if (!it || it.kind !== 'weapon') { toast('HOLD A GUN FIRST', 'sub'); sfx('reload'); return false; }
  if (!gunTakesMods(it)) {
    toast('BOSS WEAPONS AND THE EDGE TAKE NO FITTINGS', 'sub');
    sfx('reload');
    return false;
  }
  if (!it.attach) it.attach = [];
  for (let i = 0; i < it.attach.length; i++) {
    const other = ATTACHMENTS[it.attach[i]];
    if (other && other.slot === a.slot) {
      toast('THAT SLOT IS ALREADY FITTED · ' + other.name.toUpperCase(), 'sub');
      sfx('reload');
      return false;
    }
  }
  if (it.attach.length >= ATTACH_MAX) {
    toast('THAT GUN HOLDS THREE FITTINGS', 'sub');
    sfx('reload');
    return false;
  }
  const at = (player.attach || []).indexOf(id);
  if (at < 0) return false;
  const before = gunStats(it);
  player.attach.splice(at, 1);
  it.attach.push(id);
  const after = gunStats(it);
  // the numbers move in front of you, so a fitting is never a mystery
  const n = (v) => String(Math.round(v * 100) / 100);
  const bits = [];
  if (after.dmg !== before.dmg) bits.push('DMG ' + n(before.dmg) + '>' + n(after.dmg));
  if (after.rpm !== before.rpm) bits.push('RPM ' + n(before.rpm) + '>' + n(after.rpm));
  if (after.spread !== before.spread) bits.push('SPREAD ' + n(before.spread * 1000) + '>' + n(after.spread * 1000));
  if (after.mag !== before.mag) bits.push('MAG ' + before.mag + '>' + after.mag);
  if (after.reload !== before.reload) bits.push('RELOAD ' + n(before.reload) + 's>' + n(after.reload) + 's');
  if (after.range !== before.range) bits.push('RANGE ' + n(before.range) + '>' + n(after.range));
  if (after.scoped && !before.scoped) bits.push('SCOPE ' + String(after.zoom || ''));
  // the extended magazine is a count on the gun as well as a number on the table
  if (after.mag > before.mag) it.mag = Math.min(after.mag, (it.mag || 0) + (after.mag - before.mag));
  sfx('unlock');
  toast(a.name.toUpperCase() + ' FITTED' + (bits.length ? ' · ' + bits.join(' · ') : ''), 'sub');
  refreshHotbar();
  renderAttachPouch();
  if (invOpen) renderInventory();
  return true;
}

/* Take every fitting off the held gun and put them back in the pouch. */
function stripAttachments(it) {
  if (!it || !it.attach || !it.attach.length) return;
  const keep = it.attach.slice();
  it.attach.length = 0;
  for (let i = 0; i < keep.length; i++) {
    if ((player.attach || []).length < ATTACH_MAX) player.attach.push(keep[i]);
    else dropLoot([makeAttachment(keep[i])], player.pos.x, player.pos.y + 0.4, player.pos.z);
  }
  it.mag = Math.min(it.mag || 0, gunStat(it, 'mag'));
  sfx('switch');
  refreshHotbar();
  renderAttachPouch();
  if (invOpen) renderInventory();
}

/* =========================================================================
   THE FITTING PICKER
   More than one fitting in the pouch and V opens this card: the match holds
   still while it is up (animate() stops stepping the world) and the pick goes
   straight on the held gun. One fitting carried needs no card — V fits it.
   ========================================================================= */
let fitPickerOpen = false;

function pickerGunName() {
  const it = currentItem();
  const w = it && it.kind === 'weapon' ? WEAPONS[it.type] : null;
  return w ? RARITY[it.rarity].name.toUpperCase() + ' ' + w.name.toUpperCase() : 'NO GUN IN HAND';
}

function renderFitPicker() {
  const list = document.getElementById('fpList');
  if (!list) return;
  const gun = document.getElementById('fpGun');
  if (gun) gun.textContent = pickerGunName();
  const held = currentItem();
  const fitted = (held && held.attach) ? held.attach : [];
  const taken = fitted.map((id) => ATTACHMENTS[id] && ATTACHMENTS[id].slot);
  let html = '';
  for (let i = 0; i < (player.attach || []).length; i++) {
    const id = player.attach[i];
    const a = ATTACHMENTS[id];
    if (!a) continue;
    const blocked = taken.indexOf(a.slot) >= 0;
    html += '<button class="fpItem' + (blocked ? ' off' : '') + '" data-fit="' + id + '" type="button"' +
      (blocked ? ' disabled' : '') + ' style="--c:' + a.colour + '">' +
      '<b>' + a.name.toUpperCase() + '</b><span>' + a.slot.toUpperCase() +
      (blocked ? ' · SLOT FITTED' : '') + '</span></button>';
  }
  list.innerHTML = html || '<div class="fpEmpty">NOTHING IN THE POUCH</div>';
}

function openFitPicker() {
  const it = currentItem();
  if (!it || it.kind !== 'weapon') { toast('HOLD A GUN FIRST', 'sub'); sfx('reload'); return false; }
  if (!gunTakesMods(it)) { toast('BOSS WEAPONS AND THE EDGE TAKE NO FITTINGS', 'sub'); sfx('reload'); return false; }
  if (!player.attach || !player.attach.length) { toast('NO FITTINGS IN THE POUCH', 'sub'); sfx('reload'); return false; }
  const card = document.getElementById('fitPicker');
  if (!card) return false;
  fitPickerOpen = true;
  input.fire = false;
  input.fireJust = false;
  aimDown = false;
  renderFitPicker();
  card.classList.remove('hide');
  if (document.pointerLockElement) document.exitPointerLock();
  sfx('switch');
  return true;
}

function closeFitPicker() {
  if (!fitPickerOpen) return;
  fitPickerOpen = false;
  const card = document.getElementById('fitPicker');
  if (card) card.classList.add('hide');
  if (!COARSE && (state.phase === 'play' || state.phase === 'drop')) lockPointer();
}

function chooseFit(id) {
  // a refusal (slot taken, pouch full) leaves the card up so another can be picked
  if (!fitAttachment(id)) { renderFitPicker(); return; }
  closeFitPicker();
}

function wireFitPicker() {
  const card = document.getElementById('fitPicker');
  if (!card) return;
  card.addEventListener('click', (e) => {
    if (e.target === card) { closeFitPicker(); return; }
    const b = e.target && e.target.closest ? e.target.closest('[data-fit]') : null;
    if (b) chooseFit(b.dataset.fit);
  });
  window.addEventListener('keydown', (e) => {
    if (!fitPickerOpen) return;
    if (e.code === 'Escape' || e.key === 'Escape') { e.preventDefault(); closeFitPicker(); }
  }, true);
}
wireFitPicker();

function collectAttachment(item) {  if (!player.attach) player.attach = [];
  if (player.attach.length >= ATTACH_MAX) {
    toast('POUCH FULL · THREE FITTINGS', 'sub');
    sfx('reload');
    return false;
  }
  if (player.attach.indexOf(item.type) >= 0) return false;
  player.attach.push(item.type);
  renderAttachPouch();
  toast('FITTING · ' + item.name.toUpperCase(), 'sub');
  return true;
}

const GUN_ICONS = {
  ar: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="4" y="26" width="38" height="7" rx="1"/><rect x="40" y="23" width="20" height="4" rx="1"/><rect x="19" y="33" width="9" height="14" rx="1"/><rect x="7" y="19" width="13" height="7" rx="1"/><rect x="9" y="33" width="8" height="8" rx="1"/></svg>',
  smg: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="10" y="27" width="30" height="8" rx="1"/><rect x="38" y="25" width="14" height="4" rx="1"/><rect x="22" y="34" width="9" height="16" rx="1"/><rect x="8" y="22" width="10" height="6" rx="1"/></svg>',
  shotgun: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="6" y="27" width="46" height="7" rx="1"/><rect x="50" y="27" width="10" height="7" rx="1"/><rect x="20" y="33" width="12" height="6" rx="1"/><rect x="6" y="21" width="16" height="7" rx="1"/><rect x="26" y="36" width="10" height="10" rx="1"/></svg>',
  sniper: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="2" y="30" width="52" height="5" rx="1"/><rect x="52" y="30" width="10" height="5" rx="1"/><rect x="20" y="22" width="18" height="5" rx="1"/><rect x="24" y="26" width="4" height="4"/><rect x="34" y="26" width="4" height="4"/><rect x="25" y="35" width="7" height="10" rx="1"/></svg>',
  pistol: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="18" y="24" width="28" height="7" rx="1"/><rect x="14" y="30" width="12" height="18" rx="1"/><rect x="26" y="31" width="8" height="6" rx="1"/></svg>',
  scopedar: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="4" y="28" width="36" height="6" rx="1"/><rect x="38" y="25" width="22" height="4" rx="1"/><rect x="19" y="28" width="6" height="4"/><rect x="30" y="28" width="6" height="4"/><rect x="22" y="18" width="14" height="5" rx="2"/><rect x="19" y="34" width="9" height="13" rx="1"/><rect x="7" y="21" width="12" height="7" rx="1"/></svg>',
  redeye: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="4" y="28" width="38" height="6" rx="1"/><rect x="40" y="25" width="18" height="5" rx="1"/><rect x="2" y="34" width="12" height="8" rx="2" opacity=".75"/><rect x="17" y="19" width="18" height="7" rx="2"/><circle cx="26" cy="22.5" r="2" fill="#0b0f14"/><rect x="24" y="26" width="6" height="4"/><rect x="31" y="34" width="7" height="10" rx="1"/></svg>',
  tactical: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="6" y="28" width="44" height="6" rx="1"/><rect x="48" y="27" width="12" height="4" rx="1"/><rect x="17" y="19" width="20" height="7" rx="2"/><circle cx="27" cy="22.5" r="2.2" fill="#0b0f14"/><rect x="24" y="26" width="6" height="4"/><rect x="12" y="34" width="9" height="12" rx="1"/><rect x="34" y="34" width="10" height="5" rx="1"/></svg>',
  marksman: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="2" y="29" width="52" height="5" rx="1"/><rect x="50" y="29" width="12" height="4" rx="1"/><rect x="14" y="18" width="24" height="7" rx="2"/><circle cx="26" cy="21.5" r="2.4" fill="#0b0f14"/><rect x="22" y="25" width="8" height="4"/><rect x="18" y="34" width="8" height="12" rx="1"/><rect x="6" y="34" width="12" height="5" rx="1"/></svg>',
  revolver: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="20" y="26" width="28" height="6" rx="1"/><rect x="14" y="32" width="11" height="16" rx="2"/><circle cx="33" cy="36" r="6"/><rect x="22" y="18" width="14" height="6" rx="2"/><circle cx="29" cy="21" r="1.8" fill="#0b0f14"/></svg>',
  shield: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="26" y="8" width="12" height="7" rx="2"/><path d="M22 15h20l4 20-14 22-14-22z"/><rect x="24" y="30" width="16" height="4" opacity=".45"/></svg>',
  medkit: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="10" y="18" width="44" height="34" rx="3"/><rect x="28" y="24" width="8" height="22" fill="#0b1a2b"/><rect x="21" y="31" width="22" height="8" fill="#0b1a2b"/><rect x="24" y="12" width="16" height="7" rx="2"/></svg>',
  bandage: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="8" y="24" width="48" height="16" rx="8" transform="rotate(-24 32 32)"/><rect x="26" y="24" width="12" height="16" fill="#0b1a2b" transform="rotate(-24 32 32)"/></svg>',
  minishield: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="27" y="12" width="10" height="6" rx="2"/><path d="M24 18h16l3 14-11 20-11-20z"/><rect x="26" y="28" width="12" height="3" opacity=".5"/></svg>',
  chugjug: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="26" y="8" width="12" height="6" rx="2"/><rect x="22" y="14" width="20" height="8" rx="2"/><path d="M20 22h24l3 30H17z"/><rect x="24" y="34" width="16" height="4" fill="#0b1a2b"/><rect x="30" y="28" width="4" height="16" fill="#0b1a2b"/></svg>',
  impulse: '<svg viewBox="0 0 64 64" fill="currentColor"><circle cx="32" cy="38" r="14"/><rect x="27" y="14" width="10" height="8" rx="2"/><rect x="30" y="9" width="4" height="6" rx="2"/><path d="M32 20l-6-8h12z" transform="translate(0 4)"/><circle cx="26" cy="36" r="3" fill="#0b1a2b"/><circle cx="38" cy="36" r="3" fill="#0b1a2b"/></svg>',
  ammo: '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="14" y="20" width="12" height="26" rx="3"/><rect x="30" y="20" width="12" height="26" rx="3"/><rect x="46" y="20" width="6" height="26" rx="2"/></svg>',
  shockwave: '<svg viewBox="0 0 64 64" fill="currentColor"><circle cx="32" cy="39" r="15"/><rect x="27" y="14" width="10" height="8" rx="2"/><rect x="30" y="9" width="4" height="6" rx="2"/><path d="M16 24l5 4M48 24l-5 4" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" fill="none"/><circle cx="26" cy="36" r="3" fill="#0b1a2b"/><circle cx="38" cy="36" r="3" fill="#0b1a2b"/></svg>',
  bubble: '<svg viewBox="0 0 64 64" fill="currentColor"><path d="M32 8c13 0 22 10 22 22 0 14-10 26-22 26S10 44 10 30C10 18 19 8 32 8z" opacity=".85"/><path d="M22 26c2-6 7-9 13-9" stroke="#08121e" stroke-width="3" fill="none" stroke-linecap="round"/></svg>',
  mist: '<svg viewBox="0 0 64 64" fill="currentColor"><circle cx="24" cy="34" r="11" opacity=".8"/><circle cx="39" cy="30" r="13" opacity=".7"/><circle cx="45" cy="40" r="9" opacity=".6"/><rect x="28" y="10" width="8" height="10" rx="2"/><circle cx="42" cy="16" r="3" opacity=".7"/></svg>',
};
GUN_ICONS.pulse = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="6" y="26" width="34" height="8" rx="1"/><rect x="40" y="28" width="18" height="4" rx="1"/><rect x="18" y="18" width="16" height="5" rx="1"/><rect x="20" y="34" width="9" height="14" rx="1"/><path d="M48 22h6l4 4-4 4h-6z" opacity=".8"/></svg>';
GUN_ICONS.ion = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="10" y="27" width="26" height="8" rx="1"/><rect x="36" y="25" width="8" height="4" rx="1"/><rect x="36" y="33" width="8" height="4" rx="1"/><rect x="20" y="35" width="8" height="15" rx="1"/><rect x="12" y="20" width="10" height="6" rx="1"/><rect x="48" y="28" width="8" height="6" rx="2" opacity=".7"/></svg>';
GUN_ICONS.tesla = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="8" y="27" width="30" height="9" rx="1"/><circle cx="22" cy="31" r="5" fill="#0b0f14"/><circle cx="34" cy="31" r="5" fill="#0b0f14"/><path d="M44 22l10 6-10 6 10 6" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linejoin="round"/><rect x="16" y="36" width="8" height="14" rx="1"/></svg>';
GUN_ICONS.nova = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="6" y="26" width="32" height="11" rx="1"/><circle cx="44" cy="31" r="8"/><circle cx="44" cy="31" r="3" fill="#0b0f14"/><rect x="18" y="37" width="9" height="13" rx="1"/><path d="M28 20l6 5-6 5z" opacity=".8"/></svg>';
GUN_ICONS.cryo = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="8" y="26" width="30" height="9" rx="1"/><rect x="38" y="28" width="14" height="5" rx="2"/><rect x="18" y="35" width="8" height="15" rx="1"/><path d="M50 22l6 9h-9z" opacity=".8"/><rect x="12" y="20" width="8" height="5" rx="1" opacity=".7"/></svg>';
GUN_ICONS.gauss = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="2" y="29" width="46" height="6" rx="1"/><rect x="48" y="30" width="14" height="4" rx="1"/><rect x="14" y="22" width="20" height="6" rx="1"/><rect x="20" y="36" width="8" height="12" rx="1"/><rect x="34" y="27" width="3" height="10" opacity=".6"/><rect x="40" y="27" width="3" height="10" opacity=".6"/></svg>';
GUN_ICONS.rail = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="2" y="28" width="56" height="3" rx="1"/><rect x="2" y="35" width="56" height="3" rx="1"/><rect x="10" y="31" width="18" height="3"/><rect x="16" y="40" width="8" height="10" rx="1"/><rect x="30" y="22" width="16" height="5" rx="1"/></svg>';
GUN_ICONS.reaper = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="2" y="30" width="54" height="4" rx="1"/><rect x="50" y="28" width="12" height="8" rx="1"/><rect x="18" y="20" width="26" height="8" rx="2"/><circle cx="26" cy="24" r="2.6" fill="#0b0f14"/><circle cx="36" cy="24" r="2.6" fill="#0b0f14"/><rect x="22" y="34" width="8" height="14" rx="1"/><rect x="34" y="34" width="12" height="4" rx="1"/><rect x="6" y="34" width="12" height="6" rx="1" opacity=".7"/></svg>';
GUN_ICONS.pulsepistol = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="16" y="24" width="30" height="8" rx="1"/><rect x="14" y="31" width="12" height="18" rx="1"/><rect x="24" y="16" width="14" height="5" rx="1" opacity=".8"/><rect x="46" y="26" width="6" height="4" rx="1"/><rect x="20" y="34" width="6" height="3" rx="1" opacity=".5"/></svg>';
GUN_ICONS.scatter = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="4" y="26" width="44" height="9" rx="1"/><rect x="46" y="24" width="14" height="13" rx="2"/><rect x="18" y="35" width="12" height="7" rx="1"/><rect x="8" y="20" width="18" height="6" rx="1"/><path d="M52 20l4-6 2 7z" opacity=".7"/></svg>';
GUN_ICONS.prism = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="6" y="27" width="38" height="10" rx="1"/><rect x="42" y="24" width="8" height="16" rx="2"/><rect x="50" y="24" width="8" height="16" rx="2"/><rect x="4" y="22" width="12" height="5" rx="1" opacity=".7"/><rect x="18" y="37" width="10" height="12" rx="1"/></svg>';
GUN_ICONS.cycler = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="4" y="24" width="38" height="12" rx="1"/><rect x="42" y="27" width="18" height="5" rx="1"/><circle cx="21" cy="30" r="6" fill="#0b0f14"/><circle cx="21" cy="30" r="2.4"/><rect x="18" y="36" width="10" height="14" rx="1"/><rect x="8" y="18" width="14" height="6" rx="1"/><rect x="34" y="18" width="8" height="6" rx="1" opacity=".7"/></svg>';
GUN_ICONS.beam = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="4" y="28" width="38" height="7" rx="1"/><rect x="40" y="30" width="20" height="3" rx="1"/><rect x="13" y="18" width="22" height="7" rx="2"/><circle cx="24" cy="21.5" r="2.4" fill="#0b0f14"/><rect x="20" y="25" width="7" height="4"/><rect x="16" y="35" width="9" height="13" rx="1"/><rect x="8" y="20" width="4" height="8" rx="1" opacity=".6"/></svg>';
GUN_ICONS.specter = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="2" y="29" width="50" height="5" rx="1"/><rect x="50" y="28" width="12" height="7" rx="1"/><rect x="12" y="17" width="26" height="7" rx="2"/><rect x="18" y="24" width="4" height="5"/><rect x="30" y="24" width="4" height="5"/><rect x="20" y="34" width="8" height="13" rx="1"/><rect x="34" y="34" width="12" height="4" rx="1"/><path d="M52 20l6 0 0 6" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>';
GUN_ICONS.mythic_pulsepistol = GUN_ICONS.pulsepistol;
GUN_ICONS.mythic_scatter = GUN_ICONS.scatter;
GUN_ICONS.mythic_cycler = GUN_ICONS.cycler;
GUN_ICONS.mythic_beam = GUN_ICONS.beam;
GUN_ICONS.mythic_gauss = GUN_ICONS.gauss;
GUN_ICONS.mythic_specter = GUN_ICONS.specter;
GUN_ICONS.exotic_scatter = GUN_ICONS.scatter;
GUN_ICONS.exotic_prism = GUN_ICONS.prism;
GUN_ICONS.exotic_cycler = GUN_ICONS.cycler;
GUN_ICONS.exotic_beam = GUN_ICONS.beam;
GUN_ICONS.exotic_specter = GUN_ICONS.specter;
GUN_ICONS.mythic_pulse = GUN_ICONS.pulse;
GUN_ICONS.mythic_rail = GUN_ICONS.rail;
GUN_ICONS.mythic_tesla = GUN_ICONS.tesla;
GUN_ICONS.exotic_nova = GUN_ICONS.nova;
GUN_ICONS.exotic_cryo = GUN_ICONS.cryo;
GUN_ICONS.exotic_ion = GUN_ICONS.ion;
GUN_ICONS.token = '<svg viewBox="0 0 64 64" fill="currentColor"><circle cx="32" cy="32" r="25"/><circle cx="32" cy="32" r="18" fill="#0b1a2b"/><circle cx="32" cy="27" r="8.5"/><rect x="28.4" y="34" width="7.2" height="6" rx="2"/><circle cx="28.6" cy="26.4" r="2.4" fill="#0b1a2b"/><circle cx="35.4" cy="26.4" r="2.4" fill="#0b1a2b"/><rect x="30.6" y="45" width="2.8" height="4.4"/></svg>';

GUN_ICONS.heavyar = GUN_ICONS.ar;
GUN_ICONS.burst = GUN_ICONS.ar;
GUN_ICONS.lmg = GUN_ICONS.ar;
GUN_ICONS.minigun = GUN_ICONS.ar;
GUN_ICONS.drum = GUN_ICONS.smg;
GUN_ICONS.tacsmg = GUN_ICONS.smg;
GUN_ICONS.silenced = GUN_ICONS.pistol;
GUN_ICONS.doublebarrel = GUN_ICONS.shotgun;
GUN_ICONS.combat = GUN_ICONS.shotgun;
GUN_ICONS.tacshot = GUN_ICONS.shotgun;
GUN_ICONS.holo = GUN_ICONS.tactical;
GUN_ICONS.thermal = GUN_ICONS.sniper;
GUN_ICONS.hunting = GUN_ICONS.sniper;
GUN_ICONS.lever = GUN_ICONS.marksman;
GUN_ICONS.mythic_ar = GUN_ICONS.ar;
GUN_ICONS.mythic_shotgun = GUN_ICONS.shotgun;
GUN_ICONS.mythic_smg = GUN_ICONS.smg;
GUN_ICONS.mythic_tacsmg = GUN_ICONS.smg;
GUN_ICONS.mythic_sniper = GUN_ICONS.sniper;
GUN_ICONS.mythic_pistol = GUN_ICONS.pistol;
GUN_ICONS.mythic_doublebarrel = GUN_ICONS.shotgun;
GUN_ICONS.mythic_heavyar = GUN_ICONS.ar;
GUN_ICONS.mythic_lmg = GUN_ICONS.ar;
GUN_ICONS.mythic_lever = GUN_ICONS.marksman;
GUN_ICONS.mythic_hunting = GUN_ICONS.sniper;
GUN_ICONS.exotic_holo = GUN_ICONS.tactical;
GUN_ICONS.exotic_tacshot = GUN_ICONS.shotgun;
GUN_ICONS.exotic_hunting = GUN_ICONS.sniper;
/* Season 10 flooded guns reuse the day-one bodies they came up in */
GUN_ICONS.silt = GUN_ICONS.smg;
GUN_ICONS.maelstrom = GUN_ICONS.smg;
GUN_ICONS.jetsam = GUN_ICONS.pistol;
GUN_ICONS.gutter = GUN_ICONS.pistol;
GUN_ICONS.sump = GUN_ICONS.shotgun;
GUN_ICONS.ranger = GUN_ICONS.shotgun;
GUN_ICONS.spillway = GUN_ICONS.shotgun;
GUN_ICONS.flotsam = GUN_ICONS.ar;
GUN_ICONS.wreck = GUN_ICONS.ar;
GUN_ICONS.seawall = GUN_ICONS.ar;
GUN_ICONS.sluice = GUN_ICONS.sniper;
GUN_ICONS.beacon = GUN_ICONS.sniper;
GUN_ICONS.infinite = GUN_ICONS.sniper;
GUN_ICONS.mythic_ranger = GUN_ICONS.shotgun;
GUN_ICONS.mythic_sluice = GUN_ICONS.sniper;
GUN_ICONS.mythic_silt = GUN_ICONS.smg;
GUN_ICONS.exotic_maelstrom = GUN_ICONS.smg;
GUN_ICONS.exotic_beacon = GUN_ICONS.sniper;
GUN_ICONS.exotic_seawall = GUN_ICONS.ar;
GUN_ICONS.exotic_pistol = GUN_ICONS.pistol;
GUN_ICONS.exotic_burst = GUN_ICONS.ar;
GUN_ICONS.exotic_sniper = GUN_ICONS.sniper;
GUN_ICONS.exotic_chain = GUN_ICONS.tactical;
GUN_ICONS.exotic_siphonhunt = GUN_ICONS.sniper;
GUN_ICONS.exotic_minigun = GUN_ICONS.ar;
GUN_ICONS.exotic_lever = GUN_ICONS.marksman;
/* Chapter 2 rides the bodies it was drawn on */
GUN_ICONS.scoria = GUN_ICONS.ar;
GUN_ICONS.cinder = GUN_ICONS.smg;
GUN_ICONS.magma = GUN_ICONS.redeye;
GUN_ICONS.emberburst = GUN_ICONS.pulsepistol;
GUN_ICONS.trenchbreaker = GUN_ICONS.shotgun;
GUN_ICONS.pulseblaster = GUN_ICONS.pulse;
GUN_ICONS.mythic_pulseblaster = GUN_ICONS.pulse;
GUN_ICONS.exotic_pulseblaster = GUN_ICONS.pulse;
GUN_ICONS.sporecaster = GUN_ICONS.nova;
GUN_ICONS.vulcanminigun = GUN_ICONS.ar;
GUN_ICONS.infiniteedge = GUN_ICONS.harpoon;
GUN_ICONS.warden_mythic = GUN_ICONS.ar;
GUN_ICONS.ash_mythic = GUN_ICONS.nova;
GUN_ICONS.slagmaw_mythic = GUN_ICONS.shotgun;
/* The Rift Age's family wears the bodies it fires from, with one drawn gun of
   its own: the season's tear, a rifle speared through by a standing rent. */
GUN_ICONS.hinge = GUN_ICONS.pistol;
GUN_ICONS.tearline = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="6" y="27" width="34" height="7" rx="3"/><rect x="38" y="29" width="14" height="4" rx="2"/><rect x="50" y="27" width="7" height="8" rx="3"/><path d="M18 34h9l-3 12h-9z"/><path d="M12 22h18l3 4H9z" opacity=".75"/><path d="M34 16c3 5-2 8 1 12s-1 8 2 12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" opacity=".9"/></svg>';
GUN_ICONS.riftripper = GUN_ICONS.smg;
GUN_ICONS.glassbreak = GUN_ICONS.shotgun;
GUN_ICONS.tearlance = GUN_ICONS.sniper;
GUN_ICONS.mythic_riftline = GUN_ICONS.tearline;
GUN_ICONS.exotic_voidgate = GUN_ICONS.redeye;
GUN_ICONS.riftkeeper_mythic = GUN_ICONS.tearline;
GUN_ICONS.tearblade = GUN_ICONS.harpoon;
/* The Cinder set: the new guns wear the bodies they fire from */
GUN_ICONS.bellows = GUN_ICONS.shotgun;
GUN_ICONS.pumice = GUN_ICONS.smg;
GUN_ICONS.furnace = GUN_ICONS.ar;
GUN_ICONS.pyre = GUN_ICONS.pistol;
GUN_ICONS.tremor = GUN_ICONS.sniper;
GUN_ICONS.mythic_crucible = GUN_ICONS.tearline;
GUN_ICONS.exotic_hammer = GUN_ICONS.nova;
GUN_ICONS.attach = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="16" y="24" width="32" height="8" rx="3"/><rect x="22" y="18" width="8" height="6" rx="2"/><rect x="34" y="32" width="8" height="12" rx="2"/><circle cx="48" cy="28" r="5"/></svg>';

/* Season 7 pirate hardware — every gun gets a drawn silhouette instead of a
   stand-in: curved stock, hammer, muzzle flare, drum or tube, and the small
   details that make it read as the weapon it is. Mythic and Exotic versions
   share the base art further down. */
GUN_ICONS.flintlock = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="22" y="26.5" width="33" height="5" rx="2.5"/><rect x="52" y="24.5" width="8" height="8" rx="3.5"/><path d="M24 24.5h-4.5c-2.5 9-8 16.5-14 22-1.3 1.2-1.1 3 .5 3.9l2.8 1.5c1.4.8 3.1.4 4.1-.8C18.5 44.6 23 35.6 25.8 27.2c.6-1.9-.3-2.7-1.8-2.7z"/><circle cx="28" cy="21" r="3.2"/><rect x="32.5" y="18.5" width="6" height="6" rx="2"/><path d="M27.5 32.5c5 .6 7.5 3.6 7.5 8.2" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></g></svg>';
GUN_ICONS.blunderbuss = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="10" y="26.5" width="33" height="6" rx="3"/><path d="M42 22.5c6 1.2 12.5 3 17.5 5.5v8c-5 2.5-11.5 4.3-17.5 5.5z"/><path d="M15 25.5h-4c-1.8 7.5-6 13.8-10.5 18.3-.9 1-.7 2.4.5 3.1l2.6 1.4c1.2.7 2.6.4 3.5-.6C12 41.5 15.5 33.6 17 26.8c.3-1-.6-1.3-2-1.3z"/><circle cx="20" cy="21" r="3"/><path d="M19.5 33c4.6.6 7 3.4 7 7.8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="46" cy="32.5" r="2.2" fill="#0b1a2b"/></g></svg>';
GUN_ICONS.handcannon = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="17" y="23" width="37" height="9" rx="4"/><rect x="52" y="20.5" width="7" height="14" rx="3.5"/><path d="M19 23h-6.5c-2 9-6.5 15.8-11 20.5-.9 1-.7 2.5.5 3.2l2.8 1.5c1.3.7 2.9.3 3.8-.8C14 41.5 18 33 20 25c.4-1.4-.2-2-1-2z"/><circle cx="25" cy="18.5" r="3.2"/><path d="M21.5 32.5c5 .6 7.5 3.6 7.5 8.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="27.5" r="2.4" fill="#0b1a2b"/></g></svg>';
GUN_ICONS.repeater = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="7" y="26" width="41" height="6" rx="3"/><rect x="47" y="27" width="13" height="4" rx="2"/><rect x="11" y="31.5" width="31" height="3.5" rx="1.75"/><path d="M11 24.5H6c-.6 7-2.4 12-4.8 15.8-.8 1.2-.5 2.7.8 3.4l2.6 1.4c1.3.7 2.9.2 3.7-1C10.8 39.3 12.6 32.5 13 26.5c.1-1.2-.8-2-2-2z"/><path d="M31 34.5c6.5 1.2 9.5 5.6 9.5 12" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><rect x="17" y="33.5" width="7.5" height="13" rx="3.5"/></g></svg>';
GUN_ICONS.grapeshot = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="12" y="26" width="32" height="8" rx="4"/><path d="M44 24.5c4.7 1.3 9.3 3 13.5 5v5c-4.2 2-8.8 3.7-13.5 5z"/><rect x="19" y="17" width="15" height="7" rx="3"/><rect x="24" y="24" width="4.5" height="3" rx="1.5"/><path d="M17 34h15l-2 5.5H19z"/><rect x="22" y="39.5" width="7" height="12" rx="3"/><rect x="10" y="51.5" width="40" height="4.5" rx="2.25" opacity=".7"/></g></svg>';
GUN_ICONS.musketoon = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="9" y="26.5" width="43" height="5" rx="2.5"/><rect x="51" y="25" width="9" height="8" rx="3.5"/><rect x="21" y="23" width="4.5" height="12" rx="2"/><rect x="35" y="23" width="4.5" height="12" rx="2"/><path d="M14 25h-4.5c-1.5 7-4.8 12.8-8.5 17-.9 1-.7 2.4.5 3.1l2.7 1.5c1.2.7 2.8.4 3.7-.7C12 40.5 15.5 33 17 26.5c.3-1.2-.5-1.5-3-1.5z"/><rect x="16" y="31" width="21" height="5" rx="2.5"/><rect x="39" y="31" width="8" height="12" rx="3.5"/><path d="M46 33.5c4.2 1 6.3 3.8 6.3 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></g></svg>';
GUN_ICONS.swivelgun = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="10" y="24.5" width="42" height="7" rx="3.5"/><path d="M51 23.5c3 .8 5.8 1.8 8.5 3v7c-2.7 1.2-5.5 2.2-8.5 3z"/><circle cx="9" cy="28" r="4.5"/><circle cx="29" cy="28" r="2.2" fill="#0b1a2b"/><circle cx="41" cy="17" r="5.5"/><circle cx="41" cy="17" r="2.2" fill="#0b1a2b"/><path d="M21 31.5h20l-2.2 5.5H23.2z"/><rect x="27.5" y="37" width="7" height="13" rx="3"/><rect x="15" y="50" width="30" height="4.5" rx="2.25" opacity=".75"/></g></svg>';
GUN_ICONS.chainshot = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="9" y="22.5" width="35" height="5" rx="2.5"/><rect x="9" y="30.5" width="35" height="5" rx="2.5"/><circle cx="50" cy="25" r="4.5"/><circle cx="56.5" cy="34" r="4.5"/><path d="M48.5 29.5c1.8 1.3 3.6 2.3 5.8 3" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><path d="M14 35.5h-4.5c-1.5 7-4.8 12.8-8.5 17-.9 1-.7 2.4.5 3.1l2.7 1.5c1.2.7 2.8.4 3.7-.7C12 50.5 15 43 16.5 37c.3-1.2-.5-1.5-3-1.5z"/><rect x="26" y="35.5" width="8" height="3.5" rx="1.75"/><rect x="18" y="35.5" width="7.5" height="12.5" rx="3.5"/></g></svg>';
GUN_ICONS.mortar = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><g transform="rotate(-34 26 40)"><rect x="14" y="35" width="30" height="9" rx="4.5"/><rect x="6" y="33" width="10" height="13" rx="4"/><circle cx="49" cy="39.5" r="6"/><path d="M52.5 34l4.5-4.5" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></g><rect x="34" y="54" width="18" height="4.5" rx="2.25" opacity=".7"/></g></svg>';
GUN_ICONS.longrifle = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="3" y="27" width="49" height="4.5" rx="2.25"/><rect x="49" y="25.5" width="9" height="7.5" rx="3"/><rect x="12" y="22.5" width="4" height="4" rx="1.5"/><path d="M10 31H5.5c-.6 6.5-2.3 11-4.4 14.6-.7 1.2-.3 2.7 1 3.3l2.7 1.3c1.3.6 2.8.2 3.6-1C11 43.6 12.8 37 13.5 32.5c.2-1.2-.6-1.5-3.5-1.5z"/><rect x="13" y="31" width="23" height="5" rx="2.5"/><rect x="37" y="31" width="8" height="12" rx="3.5"/><path d="M44 33.5c4.2 1 6.3 3.8 6.3 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></g></svg>';
GUN_ICONS.harpoon = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="7" y="26.5" width="37" height="6" rx="3"/><path d="M44 25.5c4.5 1 9 2.3 13.5 4-1.8.8-3.6 1.5-5.5 2.2 1.9.7 3.7 1.4 5.5 2.2-4.5 1.7-9 3-13.5 4z"/><path d="M13 26.5H8.5c-1.5 7-4.8 12.8-8.5 17-.9 1-.7 2.4.5 3.1l2.7 1.5c1.2.7 2.8.4 3.7-.7C11.5 41.5 15 34 16.5 27.5c.3-1.2-.5-1-3.5-1z"/><rect x="17" y="32.5" width="8" height="12.5" rx="3.5"/><path d="M28 33c7.5 2.2 11.5 6.4 11.5 13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><circle cx="39.5" cy="47.5" r="3.5"/><circle cx="39.5" cy="47.5" r="1.4" fill="#0b1a2b"/></g></svg>';
GUN_ICONS.musket = '<svg viewBox="0 0 64 64" fill="currentColor"><g transform="translate(0 -4)"><rect x="2" y="28" width="55" height="4.5" rx="2.25"/><rect x="53" y="26.5" width="8" height="7.5" rx="3"/><rect x="14" y="19.5" width="21" height="5" rx="2.5"/><circle cx="18" cy="22" r="2" fill="#0b1a2b"/><rect x="20" y="24" width="4.5" height="4.5" rx="1.5"/><rect x="30" y="24" width="4.5" height="4.5" rx="1.5"/><path d="M10 32H5.5c-.6 6.5-2.3 11-4.4 14.6-.7 1.2-.3 2.7 1 3.3l2.7 1.3c1.3.6 2.8.2 3.6-1C11 44.6 12.8 38 13.5 33.5c.2-1.2-.6-1.5-3.5-1.5z"/><rect x="13" y="32" width="21" height="5" rx="2.5"/><rect x="36" y="32" width="8" height="12" rx="3.5"/></g></svg>';
GUN_ICONS.mythic_flintlock = GUN_ICONS.flintlock;
GUN_ICONS.mythic_blunderbuss = GUN_ICONS.blunderbuss;
GUN_ICONS.mythic_swivelgun = GUN_ICONS.swivelgun;
GUN_ICONS.mythic_longrifle = GUN_ICONS.longrifle;
GUN_ICONS.mythic_musket = GUN_ICONS.musket;
/* the vault relics keep their old art */
GUN_ICONS.mythic_reaper = GUN_ICONS.reaper;
GUN_ICONS.exotic_zero = GUN_ICONS.pulse;
GUN_ICONS.exotic_flintlock = GUN_ICONS.flintlock;
GUN_ICONS.exotic_blunderbuss = GUN_ICONS.blunderbuss;
GUN_ICONS.exotic_mortar = GUN_ICONS.mortar;
GUN_ICONS.exotic_musket = GUN_ICONS.musket;
GUN_ICONS.exotic_swivelgun = GUN_ICONS.swivelgun;
GUN_ICONS.exotic_longrifle = GUN_ICONS.longrifle;

/* =========================================================================
   WEAPON ICON IMAGES
   Every gun is drawn once, at boot, onto a canvas and handed to the UI as a
   PNG data URL — so the hotbar, inventory, vending and the rare-find card show
   a picture of the weapon rather than a flat vector silhouette. Each gun has
   its own illustration; Mythics are gilded and Exotics carry a cold tint.
   Drawing happens in a 64-unit square, scaled up to the bitmap.
   ========================================================================= */
const GUN_ICON_PX = 160;
const GUN_ICON_URL = Object.create(null);

/* Rounded-rect path in 64-unit space. */
function icPath(c, x, y, w, h, r) {
  const rr = Math.min(r === undefined ? 2 : r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + rr, y);
  c.lineTo(x + w - rr, y);
  c.quadraticCurveTo(x + w, y, x + w, y + rr);
  c.lineTo(x + w, y + h - rr);
  c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  c.lineTo(x + rr, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - rr);
  c.lineTo(x, y + rr);
  c.quadraticCurveTo(x, y, x + rr, y);
  c.closePath();
}

function icBox(c, x, y, w, h, r, fill) {
  icPath(c, x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}

function icWoodGrad(c, x0, y0, x1, y1) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#c08c4e');
  g.addColorStop(0.42, '#8d5c2c');
  g.addColorStop(1, '#4a2a12');
  return g;
}

function icSteelGrad(c, x0, y0, x1, y1) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#eaf1f8');
  g.addColorStop(0.3, '#a3aeba');
  g.addColorStop(0.58, '#5e6a76');
  g.addColorStop(1, '#272f37');
  return g;
}

function icBrassGrad(c, x0, y0, x1, y1) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, '#ffedb4');
  g.addColorStop(0.38, '#dcb355');
  g.addColorStop(0.72, '#a37c22');
  g.addColorStop(1, '#6b4d0f');
  return g;
}

/* A wooden shape from a path callback, filled with a warm grain gradient. */
function icWoodShape(c, build, x0, y0, x1, y1) {
  c.beginPath();
  build(c);
  c.fillStyle = icWoodGrad(c, x0, y0, x1, y1);
  c.fill();
  c.save();
  c.clip();
  c.strokeStyle = 'rgba(58,30,12,.32)';
  c.lineWidth = 0.5;
  for (let i = 1; i <= 4; i++) {
    const t = i / 5;
    c.beginPath();
    c.moveTo(x0 - 4, y0 + (y1 - y0) * t);
    c.quadraticCurveTo((x0 + x1) / 2, y0 + (y1 - y0) * t - 1.6, x1 + 4, y0 + (y1 - y0) * t + 0.8);
    c.stroke();
  }
  c.restore();
}

/* A barrel: steel body with a specular band and a dark underside. */
function icBarrel(c, x, y, w, h, r) {
  icBox(c, x, y, w, h, r, icSteelGrad(c, 0, y, 0, y + h));
  c.save();
  icPath(c, x, y, w, h, r);
  c.clip();
  c.fillStyle = 'rgba(255,255,255,.42)';
  c.fillRect(x, y + h * 0.16, w, Math.max(0.7, h * 0.13));
  c.fillStyle = 'rgba(0,0,0,.30)';
  c.fillRect(x, y + h * 0.78, w, h * 0.22);
  c.restore();
}

/* A brass band clamped round a barrel. */
function icBand(c, x, y, w, h) {
  icBox(c, x, y, w, h, Math.min(1.4, w / 2), icBrassGrad(c, 0, y, 0, y + h));
}

const GUN_ICON_DRAW = {
  /* ---------- flintlock pistol: short barrel, curved grip, flint lock ------ */
  flintlock: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(30, 27);
      p.lineTo(22, 30);
      p.quadraticCurveTo(19, 43, 12, 51);
      p.quadraticCurveTo(9, 55, 14, 55);
      p.quadraticCurveTo(24, 50, 29, 38);
      p.closePath();
    }, 10, 27, 30, 55);
    icBarrel(c, 28, 23.5, 30, 6, 3);
    icBand(c, 25, 22, 5, 9);
    icBox(c, 56, 22.5, 6, 8, 3, icBrassGrad(c, 0, 22.5, 0, 30.5));
    /* lock plate and hammer */
    icBox(c, 22, 29, 11, 5, 2, icBrassGrad(c, 0, 29, 0, 34));
    c.beginPath();
    c.moveTo(26, 23);
    c.lineTo(29, 16);
    c.lineTo(32, 18);
    c.lineTo(29, 24);
    c.closePath();
    c.fillStyle = icBrassGrad(c, 26, 16, 32, 24);
    c.fill();
    c.beginPath();
    c.arc(29.5, 16.4, 2.1, 0, TAU);
    c.fillStyle = '#3a2a12';
    c.fill();
    /* trigger guard */
    c.beginPath();
    c.arc(31, 36, 5.4, 0.25, Math.PI - 0.25);
    c.strokeStyle = icBrassGrad(c, 26, 34, 36, 41);
    c.lineWidth = 1.7;
    c.stroke();
  },

  /* ---------- hand cannon: fat ringed barrel, heavy grip ------------------ */
  handcannon: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(30, 30);
      p.lineTo(20, 33);
      p.quadraticCurveTo(16, 46, 10, 53);
      p.quadraticCurveTo(7, 57, 13, 57);
      p.quadraticCurveTo(24, 52, 29, 41);
      p.closePath();
    }, 8, 30, 30, 57);
    icBarrel(c, 26, 20, 32, 11, 5);
    icBand(c, 24, 18.5, 6, 14);
    icBand(c, 42, 18.5, 5, 14);
    icBox(c, 54, 17.5, 7, 16, 4, icBrassGrad(c, 0, 17.5, 0, 33.5));
    c.beginPath();
    c.ellipse(58, 25.5, 1.7, 4.4, 0, 0, TAU);
    c.fillStyle = '#161d24';
    c.fill();
    c.beginPath();
    c.arc(30, 34, 5.2, 0.3, Math.PI - 0.3);
    c.strokeStyle = icBrassGrad(c, 25, 32, 35, 39);
    c.lineWidth = 1.6;
    c.stroke();
  },

  /* ---------- blunderbuss: flared trumpet muzzle ------------------------- */
  blunderbuss: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(28, 28);
      p.lineTo(18, 31);
      p.quadraticCurveTo(13, 42, 6, 48);
      p.quadraticCurveTo(3, 51, 9, 51);
      p.quadraticCurveTo(20, 47, 27, 38);
      p.closePath();
    }, 4, 28, 28, 51);
    icBarrel(c, 24, 24, 22, 7.5, 3.5);
    icBand(c, 21, 22.5, 5, 10.5);
    /* the bell */
    c.beginPath();
    c.moveTo(43, 25);
    c.quadraticCurveTo(52, 22, 60, 13);
    c.quadraticCurveTo(62, 25, 60, 37);
    c.quadraticCurveTo(52, 33, 43, 30.5);
    c.closePath();
    c.fillStyle = icBrassGrad(c, 43, 13, 60, 37);
    c.fill();
    c.beginPath();
    c.ellipse(58.6, 25, 2.6, 8.4, 0.06, 0, TAU);
    c.fillStyle = '#1a222a';
    c.fill();
    c.beginPath();
    c.arc(29, 36, 5, 0.3, Math.PI - 0.3);
    c.strokeStyle = icBrassGrad(c, 24, 34, 34, 41);
    c.lineWidth = 1.5;
    c.stroke();
  },

  /* ---------- grapeshot swivel: hopper on a yoke ------------------------- */
  grapeshot: function (c) {
    icBarrel(c, 20, 22, 26, 10, 5);
    icBox(c, 46, 20.5, 8, 13, 4, icBrassGrad(c, 0, 20.5, 0, 33.5));
    /* hopper */
    c.beginPath();
    c.moveTo(26, 12);
    c.lineTo(42, 12);
    c.lineTo(38, 22);
    c.lineTo(30, 22);
    c.closePath();
    c.fillStyle = icBrassGrad(c, 26, 12, 42, 22);
    c.fill();
    c.strokeStyle = 'rgba(20,26,32,.7)';
    c.lineWidth = 0.7;
    c.stroke();
    /* pivot and yoke legs */
    c.beginPath();
    c.arc(32, 33, 4.4, 0, TAU);
    c.fillStyle = icSteelGrad(c, 28, 29, 36, 37);
    c.fill();
    c.beginPath();
    c.moveTo(29, 36);
    c.lineTo(22, 52);
    c.moveTo(35, 36);
    c.lineTo(42, 52);
    c.strokeStyle = icSteelGrad(c, 22, 36, 42, 52);
    c.lineWidth = 2.6;
    c.stroke();
    icBox(c, 16, 51, 32, 4.5, 2, icSteelGrad(c, 0, 51, 0, 55.5));
  },

  /* ---------- repeater carbine: lever loop and tube magazine ------------- */
  repeater: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(26, 24);
      p.lineTo(12, 27);
      p.quadraticCurveTo(4, 30, 2, 38);
      p.quadraticCurveTo(1, 44, 6, 42);
      p.lineTo(20, 33);
      p.lineTo(26, 33);
      p.closePath();
    }, 0, 24, 26, 44);
    icBarrel(c, 24, 25, 36, 5, 2.5);
    icBarrel(c, 26, 31, 26, 3.6, 1.8);
    icBox(c, 52, 23.5, 7, 8, 2.5, icSteelGrad(c, 0, 23.5, 0, 31.5));
    icBand(c, 20, 23.5, 5, 8.5);
    /* lever loop */
    c.beginPath();
    c.arc(33, 40, 6.4, 0.15, Math.PI - 0.2);
    c.strokeStyle = icSteelGrad(c, 27, 34, 39, 46);
    c.lineWidth = 2.2;
    c.stroke();
    c.beginPath();
    c.moveTo(30, 33);
    c.lineTo(30, 37);
    c.strokeStyle = '#39424c';
    c.lineWidth = 1.4;
    c.stroke();
  },

  /* ---------- musketoon: banded barrel, plain stock ---------------------- */
  musketoon: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(30, 27);
      p.lineTo(14, 30);
      p.quadraticCurveTo(4, 34, 2, 44);
      p.quadraticCurveTo(1, 49, 6, 47);
      p.lineTo(22, 37);
      p.lineTo(30, 36);
      p.closePath();
    }, 0, 27, 30, 49);
    icBarrel(c, 26, 24, 34, 5.5, 2.5);
    icBand(c, 30, 22.5, 4, 8.5);
    icBand(c, 44, 22.5, 4, 8.5);
    icBox(c, 56, 22.5, 6, 8, 2.5, icSteelGrad(c, 0, 22.5, 0, 30.5));
    c.beginPath();
    c.arc(33, 39, 5.2, 0.25, Math.PI - 0.25);
    c.strokeStyle = icBrassGrad(c, 28, 36, 38, 44);
    c.lineWidth = 1.6;
    c.stroke();
  },

  /* ---------- swivel gun: heavy barrel and drum feed --------------------- */
  swivelgun: function (c) {
    icBarrel(c, 14, 21, 38, 9, 4.5);
    icBand(c, 12, 19.5, 6, 12);
    icBox(c, 50, 18.5, 9, 14, 4, icBrassGrad(c, 0, 18.5, 0, 32.5));
    /* drum magazine */
    c.beginPath();
    c.arc(31, 38, 8.4, 0, TAU);
    c.fillStyle = icSteelGrad(c, 23, 30, 39, 46);
    c.fill();
    c.beginPath();
    c.arc(31, 38, 4.2, 0, TAU);
    c.fillStyle = icBrassGrad(c, 27, 34, 35, 42);
    c.fill();
    /* post and base */
    icBox(c, 28.5, 45, 5, 8, 2, icSteelGrad(c, 0, 45, 0, 53));
    icBox(c, 14, 51.5, 34, 4.5, 2, icSteelGrad(c, 0, 51.5, 0, 56));
  },

  /* ---------- chain shot: twin barrels, chained balls -------------------- */
  chainshot: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(26, 24);
      p.lineTo(12, 27);
      p.quadraticCurveTo(3, 31, 1, 40);
      p.quadraticCurveTo(0, 45, 5, 43);
      p.lineTo(20, 34);
      p.lineTo(26, 34);
      p.closePath();
    }, 0, 24, 26, 45);
    icBarrel(c, 22, 20.5, 30, 4.6, 2.3);
    icBarrel(c, 22, 27.5, 30, 4.6, 2.3);
    icBand(c, 19, 19, 5, 8);
    icBand(c, 19, 27, 5, 6);
    /* chain and shot */
    c.beginPath();
    c.moveTo(51, 22.5);
    c.quadraticCurveTo(58, 24, 56, 33);
    c.strokeStyle = '#7d8894';
    c.lineWidth = 1.5;
    c.stroke();
    c.fillStyle = '#8d98a4';
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(52 + i * 1.6, 26 + i * 2.2, 1.5, 0, TAU);
      c.fill();
    }
    c.beginPath();
    c.arc(52, 20, 4.6, 0, TAU);
    c.fillStyle = icSteelGrad(c, 47, 15, 57, 25);
    c.fill();
    c.beginPath();
    c.arc(56.5, 34, 4.6, 0, TAU);
    c.fillStyle = icSteelGrad(c, 52, 29, 61, 39);
    c.fill();
  },

  /* ---------- hand mortar: stubby angled tube and a bomb ------------------ */
  mortar: function (c) {
    c.save();
    c.translate(30, 38);
    c.rotate(-0.58);
    icBarrel(c, -22, -7.5, 34, 15, 6);
    icBox(c, 8, -10, 8, 20, 3, icBrassGrad(c, 0, -10, 0, 10));
    icBand(c, -4, -9, 5, 18);
    c.restore();
    icBox(c, 22, 48, 26, 5, 2.4, icSteelGrad(c, 0, 48, 0, 53));
    /* bomb with a lit fuse */
    c.beginPath();
    c.arc(50, 22, 7.4, 0, TAU);
    c.fillStyle = icSteelGrad(c, 43, 15, 57, 29);
    c.fill();
    c.beginPath();
    c.arc(47.4, 19.6, 2.3, 0, TAU);
    c.fillStyle = 'rgba(255,255,255,.5)';
    c.fill();
    c.beginPath();
    c.moveTo(55, 16);
    c.quadraticCurveTo(60, 11, 57, 7);
    c.strokeStyle = '#c9b48a';
    c.lineWidth = 1.3;
    c.stroke();
    c.beginPath();
    c.arc(56.6, 6.2, 1.9, 0, TAU);
    c.fillStyle = '#ffb84a';
    c.fill();
  },

  /* ---------- pepperbox: revolving cluster of short barrels --------------- */
  pepperbox: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(30, 27);
      p.lineTo(23, 30);
      p.quadraticCurveTo(19, 41, 13, 49);
      p.quadraticCurveTo(11, 53, 17, 53);
      p.quadraticCurveTo(26, 48, 30, 37);
      p.closePath();
    }, 10, 27, 30, 53);
    /* four barrels in a row, so it reads as a pepperbox */
    for (let i = 0; i < 4; i++) {
      icBarrel(c, 28, 20 + i * 3.2, 22, 2.6, 1.3);
    }
    icBand(c, 25, 18.5, 5, 14);
    icBox(c, 49, 18.5, 5.5, 14, 2, icBrassGrad(c, 0, 18.5, 0, 32.5));
    icBox(c, 23, 32, 10, 4.4, 2, icBrassGrad(c, 0, 32, 0, 36.4));
    c.beginPath();
    c.arc(30, 39, 4.6, 0.3, Math.PI - 0.3);
    c.strokeStyle = icBrassGrad(c, 26, 37, 35, 44);
    c.lineWidth = 1.5;
    c.stroke();
  },

  /* ---------- sawed-off: stubby twin barrels, cropped stock --------------- */
  sawedoff: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(28, 28);
      p.lineTo(20, 31);
      p.quadraticCurveTo(17, 40, 12, 46);
      p.quadraticCurveTo(10, 50, 16, 50);
      p.quadraticCurveTo(24, 46, 28, 38);
      p.closePath();
    }, 9, 28, 28, 50);
    /* two fat tubes, cut square at the muzzle */
    icBarrel(c, 26, 21, 30, 6.6, 3.2);
    icBarrel(c, 26, 27.4, 30, 6.6, 3.2);
    icBand(c, 23, 19.5, 6, 16);
    icBox(c, 54, 19.5, 4.5, 16, 1.8, icBrassGrad(c, 0, 19.5, 0, 35.5));
    c.beginPath();
    c.arc(55.6, 24.3, 2.1, 0, TAU);
    c.fillStyle = '#161d24';
    c.fill();
    c.beginPath();
    c.arc(55.6, 30.7, 2.1, 0, TAU);
    c.fillStyle = '#161d24';
    c.fill();
    c.beginPath();
    c.arc(31, 40, 4.8, 0.3, Math.PI - 0.3);
    c.strokeStyle = icBrassGrad(c, 27, 38, 36, 45);
    c.lineWidth = 1.5;
    c.stroke();
  },

  /* ---------- flak cannon: wide hopper-fed blaster ----------------------- */
  flakgun: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(28, 29);
      p.lineTo(16, 32);
      p.quadraticCurveTo(6, 36, 4, 45);
      p.quadraticCurveTo(3, 50, 8, 48);
      p.lineTo(22, 38);
      p.lineTo(28, 37);
      p.closePath();
    }, 2, 29, 28, 50);
    icBarrel(c, 22, 23, 32, 10, 5);
    icBand(c, 20, 21, 5.5, 14);
    icBox(c, 52, 21, 7, 14, 3.5, icBrassGrad(c, 0, 21, 0, 35));
    /* flared flak mouth */
    c.beginPath();
    c.moveTo(58, 22.5);
    c.lineTo(63, 17);
    c.lineTo(63, 39);
    c.lineTo(58, 33.5);
    c.closePath();
    c.fillStyle = icBrassGrad(c, 58, 17, 63, 39);
    c.fill();
    /* ammo drum on top */
    c.beginPath();
    c.arc(38, 20, 7.6, 0, TAU);
    c.fillStyle = icSteelGrad(c, 30, 12, 46, 28);
    c.fill();
    c.beginPath();
    c.arc(38, 20, 3.4, 0, TAU);
    c.fillStyle = icBrassGrad(c, 34, 16, 42, 24);
    c.fill();
    c.beginPath();
    c.arc(30, 40, 4.8, 0.3, Math.PI - 0.3);
    c.strokeStyle = icBrassGrad(c, 25, 37, 35, 45);
    c.lineWidth = 1.5;
    c.stroke();
  },

  /* ---------- long rifle: long barrel and a scope ------------------------ */
  longrifle: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(28, 28);
      p.lineTo(12, 31);
      p.quadraticCurveTo(3, 35, 1, 45);
      p.quadraticCurveTo(0, 50, 5, 48);
      p.lineTo(22, 38);
      p.lineTo(28, 37);
      p.closePath();
    }, 0, 28, 28, 50);
    icBarrel(c, 4, 27, 54, 4.6, 2.3);
    icBand(c, 26, 25.5, 4, 7.6);
    icBox(c, 56, 25.5, 6, 7.6, 2.4, icSteelGrad(c, 0, 25.5, 0, 33.1));
    /* scope */
    icBarrel(c, 18, 17, 20, 6.4, 3.2);
    icBox(c, 17, 15.8, 4, 9, 2, '#222a32');
    icBox(c, 35, 15.8, 4, 9, 2, '#222a32');
    icBox(c, 25, 23, 3, 4, 1.2, '#39424c');
    icBox(c, 37.4, 23, 3, 4, 1.2, '#39424c');
    c.beginPath();
    c.arc(19.4, 20.2, 2.1, 0, TAU);
    c.fillStyle = 'rgba(150,225,255,.85)';
    c.fill();
    c.beginPath();
    c.arc(33, 40, 5, 0.25, Math.PI - 0.25);
    c.strokeStyle = icBrassGrad(c, 28, 37, 38, 45);
    c.lineWidth = 1.5;
    c.stroke();
  },

  /* ---------- harpoon gun: barbed spear and line reel -------------------- */
  harpoon: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(28, 27);
      p.lineTo(14, 30);
      p.quadraticCurveTo(5, 34, 3, 43);
      p.quadraticCurveTo(2, 48, 7, 46);
      p.lineTo(22, 36);
      p.lineTo(28, 36);
      p.closePath();
    }, 0, 27, 28, 48);
    icBarrel(c, 10, 25, 32, 5.4, 2.6);
    icBand(c, 12, 23.5, 4.5, 8.4);
    /* spear head */
    c.beginPath();
    c.moveTo(42, 27.7);
    c.lineTo(58, 24);
    c.lineTo(54, 27.7);
    c.lineTo(60, 27.7);
    c.lineTo(54, 31.4);
    c.lineTo(58, 31.4);
    c.lineTo(42, 27.7);
    c.closePath();
    c.fillStyle = icSteelGrad(c, 42, 24, 60, 32);
    c.fill();
    /* line reel */
    c.beginPath();
    c.arc(26, 43, 7.4, 0, TAU);
    c.fillStyle = icBrassGrad(c, 19, 36, 33, 50);
    c.fill();
    c.beginPath();
    c.arc(26, 43, 3.4, 0, TAU);
    c.fillStyle = '#3b2a10';
    c.fill();
    c.beginPath();
    c.moveTo(33, 43);
    c.quadraticCurveTo(44, 40, 50, 30);
    c.strokeStyle = 'rgba(240,232,200,.8)';
    c.lineWidth = 0.9;
    c.stroke();
  },

  /* ---------- sea musket: full length, big scope ------------------------- */
  musket: function (c) {
    icWoodShape(c, function (p) {
      p.moveTo(26, 29);
      p.lineTo(10, 32);
      p.quadraticCurveTo(2, 36, 0, 46);
      p.quadraticCurveTo(-1, 51, 4, 49);
      p.lineTo(20, 39);
      p.lineTo(26, 38);
      p.closePath();
    }, 0, 29, 26, 51);
    icBarrel(c, 2, 28, 56, 4.4, 2.2);
    icBand(c, 24, 26.5, 4, 7.6);
    icBand(c, 44, 26.5, 4, 7.6);
    icBox(c, 56, 26.5, 6, 7.4, 2.2, icSteelGrad(c, 0, 26.5, 0, 33.9));
    /* large optic */
    icBarrel(c, 14, 16.5, 24, 7.2, 3.6);
    icBox(c, 13, 15, 4.4, 10, 2.2, '#20282f');
    icBox(c, 35, 15, 4.4, 10, 2.2, '#20282f');
    icBox(c, 22, 23.4, 3.2, 4.6, 1.2, '#39424c');
    icBox(c, 34, 23.4, 3.2, 4.6, 1.2, '#39424c');
    c.beginPath();
    c.arc(15.4, 20.1, 2.4, 0, TAU);
    c.fillStyle = 'rgba(150,225,255,.85)';
    c.fill();
    c.beginPath();
    c.arc(32, 42, 5.2, 0.25, Math.PI - 0.25);
    c.strokeStyle = icBrassGrad(c, 27, 39, 37, 47);
    c.lineWidth = 1.5;
    c.stroke();
  },
};

/* Render one gun to a PNG data URL. `variant` gilds a Mythic and chills an
   Exotic, so those read differently from the base gun they are built on. */
function gunIconImage(base, variant) {
  const draw = GUN_ICON_DRAW[base];
  if (!draw) return '';
  const cv = document.createElement('canvas');
  cv.width = GUN_ICON_PX;
  cv.height = GUN_ICON_PX;
  const c = cv.getContext('2d');
  if (!c) return '';
  c.scale(GUN_ICON_PX / 64, GUN_ICON_PX / 64);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  try {
    draw(c);
  } catch (e) {
    return '';
  }
  if (variant === 'mythic' || variant === 'exotic') {
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = variant === 'mythic' ? 'rgba(255,198,72,.30)' : 'rgba(90,210,255,.28)';
    c.fillRect(0, 0, 64, 64);
    c.globalCompositeOperation = 'source-over';
  }
  try {
    return cv.toDataURL('image/png');
  } catch (e) {
    return '';
  }
}

/* Point every weapon at its picture. Guns keep the SVG only as a fallback. */
(function buildGunIconImages() {
  for (const type in WEAPONS) {
    const base = String(type).replace(/^(mythic_|exotic_)/, '');
    const variant = /^mythic_/.test(type) ? 'mythic' : /^exotic_/.test(type) ? 'exotic' : 'base';
    if (!GUN_ICON_DRAW[base]) continue;
    const key = base + '|' + variant;
    let url = GUN_ICON_URL[key];
    if (url === undefined) {
      url = gunIconImage(base, variant);
      GUN_ICON_URL[key] = url;
    }
    if (url) GUN_ICONS[type] = '<img class="gunIc" alt="" draggable="false" src="' + url + '">';
  }
})();

/* ---- the guns' own art ---------------------------------------------------
   Every gun in WEAPONS wears an illustration of its own in the inventory, the
   hotbar, the vending row and the find card: a side-on painting made here in
   canvas at 64 units and saved as a PNG. One painter per family — a rifle, an
   SMG, a shotgun, a pistol, a revolver, a marksman rifle, a bolt sniper, an
   LMG, a minigun, a launcher, an energy gun, a railgun, a blade and a hammer
   — and the gun's own numbers pick the barrel, the stock, the magazine, the
   sight, the suppressor and the paint, so a gun added to WEAPONS draws
   itself. Mythics are gilded and Exotics carry the cold light. The 3D model
   snapshots in 11-player.js stay as the fallback for anything this cannot
   draw. */
const GUN_ART_URL = Object.create(null);

/* The five paints: the classic steel and wood, the flooded set's wet steel,
   the caldera's embers, the Rift Age's glass, and FORTNITE's own bright
   paint. Each metal is a light, a mid and a shadow. */
const GUN_ART_PAINT = {
  classic: { steel: ['#f7fafc', '#a9b4c0', '#3c4652'], dark: ['#7e8a97', '#3b444f', '#161c23'], wood: ['#e2b26c', '#9a6a34', '#4e3217'], accent: '#e9b949', glow: '#8fe8ff', grip: ['#6d7884', '#222a33'] },
  flood: { steel: ['#e9f6f3', '#8ea6a8', '#2f4347'], dark: ['#6e8a8c', '#314a4d', '#132024'], wood: ['#e6c98e', '#8d6f45', '#453723'], accent: '#5fe0c8', glow: '#7ff2e2', grip: ['#5f8285', '#1e3134'] },
  ember: { steel: ['#ffe9d3', '#b98a6e', '#432c22'], dark: ['#8a6553', '#3c2a23', '#160f0d'], wood: ['#ffb066', '#a3512a', '#4a1f14'], accent: '#ff8a3c', glow: '#ffd08a', grip: ['#7a5a4a', '#231714'] },
  rift: { steel: ['#f4edff', '#a9a0c6', '#3c3556'], dark: ['#8c86a8', '#3b3658', '#161329'], wood: ['#d8c6ff', '#6d5f9c', '#2a2346'], accent: '#c07bff', glow: '#7fe6ff', grip: ['#7c76a0', '#211d38'] },
  fn: { steel: ['#fbfdff', '#9db7d6', '#24446b'], dark: ['#7fa6cc', '#2f5680', '#10274a'], wood: ['#ffe08a', '#e0a52a', '#7d5410'], accent: '#ffd23f', glow: '#7fe3ff', grip: ['#3f6c9c', '#142b4a'] },
};

function gaGrad(c, x0, y0, x1, y1, cols) {
  // a single colour is a flat fill, not a gradient
  if (typeof cols === 'string') cols = [cols];
  const g = c.createLinearGradient(x0, y0, x1, y1);
  for (let i = 0; i < cols.length; i++) g.addColorStop(cols.length < 2 ? 0 : i / (cols.length - 1), cols[i]);
  return g;
}
function gaVert(c, y0, y1, cols) { return gaGrad(c, 0, y0, 0, y1, cols); }
function gaBox(c, x, y, w, h, r, fill) {
  icPath(c, x, y, w, h, r === undefined ? 1.4 : r);
  c.fillStyle = fill;
  c.fill();
}
function gaMark(c, x, y, w, h, r) {
  icPath(c, x, y, w, h, r === undefined ? 1.4 : r);
  c.strokeStyle = 'rgba(6,10,14,.55)';
  c.lineWidth = 0.8;
  c.stroke();
}
function gaLine(c, x0, y0, x1, y1, lw, style) {
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.strokeStyle = style;
  c.lineWidth = lw;
  c.lineCap = 'round';
  c.stroke();
}
function gaPoly(c, pts, fill) {
  c.beginPath();
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) c.moveTo(pts[i][0], pts[i][1]);
    else c.lineTo(pts[i][0], pts[i][1]);
  }
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}
function gaDisc(c, x, y, r, fill) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}
function gaRing(c, x, y, r, lw, style) {
  c.beginPath();
  c.arc(x, y, r, 0, TAU);
  c.strokeStyle = style;
  c.lineWidth = lw;
  c.stroke();
}

/* The stock: a swept solid block, a skeleton frame, a folded stub or none. */
function gaStock(c, P, kind, x, yT, yB, wood) {
  if (!kind || kind === 'none') return;
  const steel = gaVert(c, yT - 1, yB + 7, P.dark);
  const grain = wood ? gaVert(c, yT - 1, yB + 7, P.wood) : steel;
  if (kind === 'fold') {
    gaBox(c, x - 5, yT + 0.6, 5, 3.2, 1.2, gaVert(c, yT, yT + 4, P.steel));
    gaBox(c, x - 1.6, yT + 0.2, 1.8, 4.6, 0.6, steel);
    return;
  }
  if (kind === 'skeleton') {
    gaLine(c, x, yT + 1.6, x - 14, yT + 1.6, 2.2, gaVert(c, yT, yT + 3, P.steel));
    gaLine(c, x, yB - 1.2, x - 14, yB + 4, 2.2, gaVert(c, yB - 2, yB + 4, P.steel));
    gaBox(c, x - 17.4, yT - 0.4, 3.6, yB - yT + 6.8, 1.5, steel);
    gaBox(c, x - 13, yT - 1.8, 9.4, 2.8, 1.3, gaVert(c, yT - 2, yT + 1.4, P.grip));
    return;
  }
  c.beginPath();
  c.moveTo(x + 0.6, yT);
  c.lineTo(x - 12, yT + 1.2);
  c.quadraticCurveTo(x - 15.4, yT + 1.6, x - 15.8, yT + 4.2);
  c.lineTo(x - 16.2, yB + 4.2);
  c.quadraticCurveTo(x - 16, yB + 7.4, x - 12.4, yB + 6.6);
  c.lineTo(x - 5.6, yB + 3);
  c.quadraticCurveTo(x + 0.6, yB + 2, x + 0.6, yB);
  c.closePath();
  c.fillStyle = grain;
  c.fill();
  gaBox(c, x - 17.6, yT + 2.6, 1.8, yB - yT + 4.2, 0.7, '#0b1015');
  gaLine(c, x - 2.4, yT + 2.4, x - 14.2, yT + 3.8, 0.7, wood ? 'rgba(70,40,14,.5)' : 'rgba(255,255,255,.16)');
}

/* The barrel, with its muzzle device, its suppressor and its bore. */
function gaBarrel(c, P, x0, x1, y, r, opt) {
  const o = opt || {};
  if (o.double) {
    gaBarrel(c, P, x0, x1, y - r * 0.95, r * 0.8, {});
    gaBarrel(c, P, x0, x1, y + r * 0.95, r * 0.8, {});
    if (o.brake) gaBox(c, x1 - 1.2, y - r * 1.95, 3, r * 3.9, 0.9, gaVert(c, y - r * 2, y + r * 2, P.dark));
    return x1 + (o.brake ? 1.8 : 0);
  }
  gaBox(c, x0, y - r, x1 - x0, r * 2, Math.min(r, 1.6), gaVert(c, y - r, y + r, P.steel));
  gaLine(c, x0 + 0.8, y - r * 0.42, x1 - 0.8, y - r * 0.42, Math.max(0.5, r * 0.3), 'rgba(255,255,255,.45)');
  let tip = x1;
  if (o.supp) {
    const sr = r + 1.5;
    gaBox(c, x1 - 1, y - sr, 11.5, sr * 2, sr * 0.9, gaVert(c, y - sr, y + sr, P.dark));
    gaBox(c, x1 - 1, y - sr, 2, sr * 2, 1, gaVert(c, y - sr, y + sr, P.steel));
    gaLine(c, x1 + 1.2, y - sr * 0.45, x1 + 9.4, y - sr * 0.45, 0.8, 'rgba(255,255,255,.25)');
    gaLine(c, x1 + 4, y - sr + 0.4, x1 + 4, y + sr - 0.4, 0.6, 'rgba(8,12,16,.5)');
    tip = x1 + 11.5;
    gaDisc(c, tip - 0.3, y, Math.max(0.9, r * 0.62), '#070b0f');
    return tip;
  }
  if (o.brake) {
    gaBox(c, x1 - 1.2, y - r - 0.9, 3.4, r * 2 + 1.8, 0.8, gaVert(c, y - r - 1, y + r + 1, P.dark));
    gaLine(c, x1 + 0.1, y - r * 0.5, x1 + 0.1, y + r * 0.5, 0.7, '#090d11');
    gaLine(c, x1 + 1.4, y - r * 0.5, x1 + 1.4, y + r * 0.5, 0.7, '#090d11');
    tip += 2.2;
  }
  gaDisc(c, tip - 0.2, y, Math.max(0.7, Math.min(r, 2) * 0.62), '#070b0f');
  return tip;
}

function gaIronRear(c, P, x, yT) {
  gaBox(c, x - 1.3, yT - 1.7, 2.6, 2.1, 0.5, P.dark);
  gaLine(c, x, yT - 1.5, x, yT - 0.9, 0.7, P.accent);
}
function gaIronFront(c, P, x, yBarTop) {
  gaBox(c, x - 0.8, yBarTop - 2.8, 1.6, 3.2, 0.5, P.dark);
  gaLine(c, x, yBarTop - 2.5, x, yBarTop - 1.2, 0.7, P.accent);
}

/* The sight: a reflex box, a scope, a carry handle or the open notch. */
function gaOptic(c, P, kind, x, yT) {
  if (kind === 'reddot' || kind === 'holo') {
    const w = kind === 'holo' ? 8.4 : 6.2;
    gaBox(c, x - w / 2, yT - 2.2, w, 3, 1.1, gaVert(c, yT - 2.6, yT + 0.8, P.dark));
    gaBox(c, x - w / 2 + 0.9, yT - 5, w - 1.8, 3.2, 1.2, gaVert(c, yT - 5.4, yT - 1.6, P.dark));
    gaBox(c, x - w / 2 + 1.6, yT - 4.5, w - 3.2, 2.2, 0.8, gaVert(c, yT - 4.6, yT - 2.2, ['rgba(255,255,255,.16)', P.glow]));
    gaDisc(c, x, yT - 3.4, 0.75, P.accent);
    return;
  }
  if (kind === 'scope' || kind === 'scopeBig') {
    const big = kind === 'scopeBig';
    const len = big ? 17 : 13;
    const rad = big ? 3.3 : 2.7;
    const cy = yT - (big ? 5.6 : 4.8);
    gaBox(c, x - len * 0.3 - 1, yT - 2.4, 2.2, 2.6, 0.6, P.dark);
    gaBox(c, x + len * 0.3 - 1, yT - 2.4, 2.2, 2.6, 0.6, P.dark);
    gaBox(c, x - len / 2, cy - rad, len, rad * 2, rad, gaVert(c, cy - rad, cy + rad, P.dark));
    gaBox(c, x + len / 2 - 2, cy - rad - 1.4, 3.4, rad * 2 + 2.8, 2.2, gaVert(c, cy - rad - 1.4, cy + rad + 1.4, P.steel));
    gaBox(c, x - len / 2 - 1.4, cy - rad - 0.4, 2.8, rad * 2 + 0.8, 1.6, gaVert(c, cy - rad - 0.4, cy + rad + 0.4, P.steel));
    gaDisc(c, x + len / 2 + 1, cy, rad * 0.66, gaVert(c, cy - rad, cy + rad, [P.glow, '#1d4660']));
    gaDisc(c, x - len / 2 - 0.6, cy, rad * 0.42, '#0c1218');
    gaBox(c, x - 1.2, cy - rad - 1.8, 2.4, 2, 0.6, P.steel);
    gaBox(c, x + 2.2, cy - rad - 1.6, 2.2, 1.8, 0.6, P.accent);
    gaBox(c, x - 4.4, cy - rad - 1.6, 2, 1.6, 0.6, P.steel);
    return;
  }
  if (kind === 'carry') {
    gaBox(c, x - 7, yT - 2.4, 14, 2.4, 1.1, gaVert(c, yT - 2.8, yT - 0.2, P.dark));
    gaBox(c, x - 8.2, yT - 0.6, 2.2, 2.6, 0.8, P.steel);
    gaBox(c, x + 6, yT - 0.6, 2.2, 2.6, 0.8, P.steel);
  }
}

function gaGrip(c, P, x, y, len, wood) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x + 4.4, y);
  c.lineTo(x + 2.6, y + len);
  c.quadraticCurveTo(x + 2, y + len + 2, x - 1.4, y + len + 1.6);
  c.lineTo(x - 1.8, y + 3.6);
  c.closePath();
  c.fillStyle = wood ? gaVert(c, y, y + len + 2, P.wood) : gaVert(c, y, y + len + 2, P.grip);
  c.fill();
  gaLine(c, x - 0.4, y + 3.4, x + 0.8, y + len - 1, 0.6, wood ? 'rgba(70,40,14,.45)' : 'rgba(255,255,255,.14)');
}
function gaTrigger(c, P, x, y) {
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x + 0.8, y + 3.8, x + 3.6, y + 3.2);
  c.strokeStyle = gaVert(c, y, y + 4, P.steel);
  c.lineWidth = 1.2;
  c.stroke();
  gaLine(c, x + 2.6, y + 0.6, x + 1.8, y + 2.4, 0.7, P.accent);
}
function gaMag(c, P, kind, x, y) {
  if (!kind || kind === 'none' || kind === 'tube') return;
  if (kind === 'drum') {
    gaDisc(c, x + 3.4, y + 4.8, 5.4, gaVert(c, y - 0.6, y + 10.2, P.dark));
    gaDisc(c, x + 3.4, y + 4.8, 3.2, gaVert(c, y + 1.6, y + 8, P.steel));
    gaDisc(c, x + 3.4, y + 4.8, 1.1, P.accent);
    return;
  }
  const big = kind === 'boxBig' || kind === 'belt';
  const w = big ? 5.4 : 4.4;
  const h = big ? 13 : 11;
  c.save();
  c.translate(x, y);
  c.beginPath();
  if (kind === 'box') {
    c.moveTo(0, 0);
    c.lineTo(w, 0);
    c.quadraticCurveTo(w + 1.8, h * 0.5, w - 0.6, h);
    c.quadraticCurveTo(w - 1.8, h + 2, w - 4.2, h + 1);
    c.lineTo(0.4, h * 0.72);
    c.closePath();
  } else {
    c.moveTo(0, 0);
    c.lineTo(w, 0);
    c.quadraticCurveTo(w + 0.6, h * 0.6, w + 0.2, h);
    c.lineTo(0.4, h);
    c.quadraticCurveTo(0, h * 0.6, 0, 0);
    c.closePath();
  }
  c.fillStyle = gaVert(c, 0, h + 2, P.dark);
  c.fill();
  gaLine(c, w - 1.4, 2.4, w - 1.8, h - 3, 0.7, 'rgba(255,255,255,.2)');
  if (kind === 'belt') for (let i = 0; i < 3; i++) gaDisc(c, 2.4 + i * 0.8, h * 0.28 + i * 2.6, 0.9, P.accent);
  else gaLine(c, 1.4, h * 0.72, w - 1.8, h * 0.78, 0.7, P.accent);
  c.restore();
}

/* The long gun every rifle, SMG, shotgun, marksman rifle, sniper and LMG is
   built from: the gun's own options pick each part. */
function gaLongGun(c, P, o) {
  const y = 27;
  const r = o.r || 2.3;
  const bh = o.bh || 9;
  const yT = y - bh / 2 + 1.2;
  const yB = yT + bh;
  const xr0 = o.xr0 === undefined ? 20 : o.xr0;
  const xr1 = xr0 + (o.rl || 15);
  const room = 60 - xr1 - (o.supp ? 11.5 : 0) - (o.brake && !o.supp ? 2 : 0);
  const len = Math.max(4, Math.min(o.len, room));
  gaStock(c, P, o.stock, xr0, yT, yB, o.wood);
  gaGrip(c, P, xr0 + (o.grip || 5.4), yB - 1, o.gripLen || 11, !!o.wood);
  gaTrigger(c, P, xr0 + (o.grip || 5.4) + 4.4, yB - 1.6);
  const tip = gaBarrel(c, P, xr1 - 2, xr1 + len, y, r, { supp: o.supp, brake: o.brake, double: o.double });
  if (o.sight === 'iron') gaIronFront(c, P, Math.min(tip - 1.4, xr1 + len - 1.2), y - r);
  if (o.fore) {
    const fw = Math.min(13, len - 2);
    const foreMat = o.fore === 'wood' ? gaVert(c, y - r - 1.2, y + r + 2.4, P.wood) : gaVert(c, y - r - 1.2, y + r + 2.4, P.dark);
    gaBox(c, xr1 - 1.6, y - r - 1.4, fw, r * 2 + 3.6, 2.2, foreMat);
    if (o.fore === 'wood') gaLine(c, xr1 + 1, y - r + 0.4, xr1 + fw - 2.4, y - r + 0.4, 0.7, 'rgba(70,40,14,.45)');
    for (let i = 0; i < 3; i++) gaLine(c, xr1 + 2 + i * 2.6, y + r - 0.4, xr1 + 2 + i * 2.6, y + r + 1.4, 0.8, '#090d12');
  }
  if (o.tube) gaBox(c, xr1 - 1, y + r + 0.8, Math.min(22, len - 2), 2.6, 1.3, gaVert(c, y + r, y + r + 3.4, P.dark));
  if (o.pump) {
    const px = xr1 + 2.6;
    gaBox(c, px, y - r - 0.6, 8.4, r * 2 + 3.4, 2.4, o.fore === 'wood' ? gaVert(c, y - r, y + r + 2, P.wood) : gaVert(c, y - r, y + r + 2, P.grip));
    for (let i = 0; i < 4; i++) gaLine(c, px + 1.4 + i * 1.9, y - r + 0.6, px + 1.4 + i * 1.9, y + r + 1, 0.7, 'rgba(0,0,0,.35)');
  }
  gaBox(c, xr0, yT, xr1 - xr0, bh, 2.2, gaVert(c, yT, yB, P.dark));
  gaBox(c, xr0, yT, xr1 - xr0, 2.2, 1.3, gaVert(c, yT, yT + 2.4, P.steel));
  gaMark(c, xr0, yT, xr1 - xr0, bh, 2.2);
  gaBox(c, xr1 - 6.4, yT + 2.6, 4.6, 2.2, 0.8, '#080c11');
  if (o.rail) for (let i = 0; i < 4; i++) gaBox(c, xr0 + 3 + i * 2.6, yT - 0.4, 1.7, 1.3, 0.4, gaVert(c, yT - 0.6, yT + 0.8, P.steel));
  if (o.vents) for (let i = 0; i < 3; i++) gaLine(c, xr0 + 2.6 + i * 1.8, yT + 4.4, xr0 + 3.6 + i * 1.8, yT + 6.6, 0.8, '#090d12');
  gaMag(c, P, o.mag, xr1 - 8.6, yB - 0.6);
  if (o.sight === 'iron') gaIronRear(c, P, xr0 + (xr1 - xr0) * 0.42, yT);
  else gaOptic(c, P, o.sight, xr0 + (xr1 - xr0) * 0.5, yT);
  if (o.bipod) {
    gaLine(c, xr1 + 2.4, y + r + 0.6, xr1 + 0.6, y + r + 7.4, 1.3, gaVert(c, y + r, y + r + 8, P.dark));
    gaLine(c, xr1 + 3.6, y + r + 0.6, xr1 + 5.6, y + r + 7.4, 1.3, gaVert(c, y + r, y + r + 8, P.dark));
  }
  if (o.lever) {
    c.beginPath();
    c.moveTo(xr0 + 8.4, yB - 1.6);
    c.quadraticCurveTo(xr0 + 11.4, yB + 4.6, xr0 + 7.6, yB + 6.2);
    c.quadraticCurveTo(xr0 + 4.8, yB + 6.4, xr0 + 5.4, yB + 2.2);
    c.strokeStyle = gaVert(c, yB, yB + 7, P.steel);
    c.lineWidth = 1.5;
    c.stroke();
  }
  gaLine(c, xr0 + 2.4, yB - 2.6, xr0 + 6.4, yB - 2.6, 1.2, P.accent);
  if (o.coil) for (let i = 0; i < 3; i++) gaLine(c, xr1 + 3 + i * 3.4, y - r - 1.2, xr1 + 3 + i * 3.4, y + r + 1.2, 1.4, P.glow);
}

function gaArtLen(w, lo, hi) {
  return lo + clamp(((w.range || 180) - 80) / 380, 0, 1) * (hi - lo);
}
function gaMagKind(w) {
  const m = w.mag || 0;
  if (m <= 2) return 'none';
  if (m >= 55) return 'drum';
  if (m >= 30) return 'boxBig';
  return 'box';
}

/* ---- the families ------------------------------------------------------- */
function gaRifle(c, P, s) {
  const w = s.w;
  const mk = gaMagKind(w);
  gaLongGun(c, P, {
    stock: s.seed < 0.2 ? 'skeleton' : 'fixed',
    rl: 14 + Math.round(s.seed * 2.4),
    bh: 8.6,
    r: 2.2,
    len: 11 + gaArtLen(w, 0, 11) + s.seed * 1.4,
    xr0: 20,
    grip: 5.6,
    gripLen: 11,
    fore: 'dark',
    mag: mk === 'drum' ? 'boxBig' : mk,
    sight: s.sight,
    supp: s.supp,
    brake: !s.supp,
    rail: true,
    vents: s.seed > 0.55,
  });
}

function gaSmg(c, P, s) {
  const w = s.w;
  gaLongGun(c, P, {
    stock: s.seed < 0.34 ? 'none' : (s.seed < 0.68 ? 'fold' : 'skeleton'),
    rl: 11.6,
    bh: 8.2,
    r: 1.9,
    len: 7 + gaArtLen(w, 0, 6),
    xr0: 22,
    grip: 5.6,
    gripLen: 10,
    fore: 'dark',
    mag: (w.mag || 0) >= 45 ? 'drum' : 'box',
    sight: s.sight,
    supp: s.supp,
    brake: false,
    rail: true,
    vents: s.seed > 0.6,
  });
}

function gaDmr(c, P, s) {
  const w = s.w;
  const wood = !!s.lever || /hunting|lever/.test(s.base + ' ' + s.name.toLowerCase());
  gaLongGun(c, P, {
    stock: wood ? 'wood' : (s.seed < 0.4 ? 'skeleton' : 'fixed'),
    wood: wood,
    rl: 13.4,
    bh: 8.4,
    r: 2.0,
    len: 17 + gaArtLen(w, 0, 9),
    xr0: 19,
    grip: 5,
    gripLen: 11,
    fore: wood ? 'wood' : 'dark',
    mag: (w.mag || 0) <= 1 ? 'none' : 'box',
    sight: s.sight,
    supp: s.supp,
    brake: !s.supp && !wood,
    rail: !wood,
    lever: !!s.lever,
  });
}

function gaSniper(c, P, s) {
  const w = s.w;
  const wood = /hunting|lever/.test(s.base + ' ' + s.name.toLowerCase());
  gaLongGun(c, P, {
    stock: wood ? 'wood' : 'skeleton',
    wood: wood,
    rl: 13.4,
    bh: 8.8,
    r: 2.0,
    len: 20 + gaArtLen(w, 0, 8),
    xr0: 20,
    grip: 5.2,
    gripLen: 11.4,
    fore: wood ? 'wood' : 'dark',
    mag: (w.mag || 0) <= 1 ? 'none' : 'box',
    sight: s.sight === 'scope' ? 'scopeBig' : s.sight,
    supp: s.supp,
    brake: !s.supp && (w.zoom || '').indexOf('8') !== 0,
    rail: true,
    bipod: !wood,
  });
  // the bolt handle on the right of the receiver
  gaLine(c, 29, 29.4, 31.4, 32.8, 1.4, gaVert(c, 28, 33, P.steel));
  gaDisc(c, 31.8, 33.4, 1.5, gaVert(c, 31, 35, P.steel));
}

function gaLmg(c, P, s) {
  const w = s.w;
  gaLongGun(c, P, {
    stock: s.seed < 0.5 ? 'fixed' : 'skeleton',
    rl: 15.4,
    bh: 10.4,
    r: 2.5,
    len: 15 + gaArtLen(w, 0, 8),
    xr0: 19,
    grip: 5.6,
    gripLen: 11,
    fore: 'dark',
    mag: 'belt',
    sight: s.sight === 'iron' ? 'carry' : s.sight,
    supp: s.supp,
    brake: !s.supp,
    rail: true,
    vents: true,
    bipod: true,
  });
  // the carrying handle over the barrel
  gaBox(c, 37, 17.6, 11, 2.4, 1.1, gaVert(c, 17, 20, P.dark));
  gaBox(c, 36, 19.4, 2.2, 3, 0.8, P.steel);
  gaBox(c, 46.8, 19.4, 2.2, 3, 0.8, P.steel);
}

function gaShotgun(c, P, s) {
  const w = s.w;
  const pat = s.pat || 'pump';
  if (pat === 'double') {
    gaLongGun(c, P, {
      stock: (w.mag || 0) <= 2 ? 'none' : 'fixed',
      wood: true,
      rl: 14.6,
      bh: 8.8,
      r: 2.7,
      len: 20 + s.seed * 4,
      xr0: 21,
      grip: 5.4,
      gripLen: 11,
      fore: 'wood',
      double: true,
      mag: 'none',
      sight: 'iron',
      brake: true,
      rail: false,
    });
    return;
  }
  if (pat === 'slug') {
    gaLongGun(c, P, {
      stock: s.seed < 0.5 ? 'fixed' : 'skeleton',
      rl: 14.6,
      bh: 9.2,
      r: 2.9,
      len: 20 + gaArtLen(w, 0, 8),
      xr0: 20,
      grip: 5.4,
      gripLen: 11,
      fore: 'dark',
      mag: 'box',
      sight: s.sight === 'iron' ? 'reddot' : s.sight,
      supp: s.supp,
      brake: true,
      rail: true,
    });
    return;
  }
  if (pat === 'auto') {
    gaLongGun(c, P, {
      stock: s.seed < 0.4 ? 'skeleton' : 'fixed',
      rl: 14.2,
      bh: 9,
      r: 2.6,
      len: 12 + gaArtLen(w, 0, 8),
      xr0: 21,
      grip: 5.4,
      gripLen: 11,
      fore: 'dark',
      mag: (w.mag || 0) >= 10 ? 'drum' : 'box',
      sight: s.sight === 'iron' ? 'reddot' : s.sight,
      supp: s.supp,
      brake: !s.supp,
      rail: true,
    });
    return;
  }
  // a pump: the tube under the barrel and the slide on it
  gaLongGun(c, P, {
    stock: 'fixed',
    wood: s.seed > 0.5,
    rl: 14.6,
    bh: 8.8,
    r: 2.6,
    len: 18 + gaArtLen(w, 0, 7),
    xr0: 21,
    grip: 5.4,
    gripLen: 11,
    fore: 'wood',
    tube: true,
    pump: true,
    mag: 'none',
    sight: 'iron',
    supp: s.supp,
    brake: false,
    rail: false,
  });
}

function gaPistol(c, P, s) {
  const w = s.w;
  const rev = s.family === 'revolver';
  const y = 26.6;
  // the grip, swept back under the frame
  c.beginPath();
  c.moveTo(26.6, y + 4.6);
  c.lineTo(35, y + 4.6);
  c.lineTo(32.6, y + 17);
  c.quadraticCurveTo(31.8, y + 19.4, 27.6, y + 19);
  c.lineTo(24.6, y + 17.4);
  c.lineTo(22.6, y + 9.6);
  c.closePath();
  c.fillStyle = rev && s.seed > 0.4 ? gaVert(c, y + 4, y + 19, P.wood) : gaVert(c, y + 4, y + 19, P.grip);
  c.fill();
  gaLine(c, 26, y + 8, 27.6, y + 16.4, 0.7, 'rgba(255,255,255,.14)');
  // the trigger guard
  c.beginPath();
  c.moveTo(35, y + 4.4);
  c.quadraticCurveTo(38.6, y + 4.8, 39, y + 7.6);
  c.quadraticCurveTo(38.4, y + 10, 35.4, y + 9.6);
  c.strokeStyle = gaVert(c, y + 4, y + 10, P.steel);
  c.lineWidth = 1.2;
  c.stroke();
  gaLine(c, 36.4, y + 5.2, 36, y + 8, 0.7, P.accent);
  if (rev) {
    gaDisc(c, 38.4, y - 0.6, 6.2, gaVert(c, y - 7, y + 6, P.dark));
    gaRing(c, 38.4, y - 0.6, 4.4, 0.9, gaVert(c, y - 5, y + 4, P.steel));
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + 0.3;
      gaDisc(c, 38.4 + Math.cos(a) * 3, y - 0.6 + Math.sin(a) * 3, 0.95, '#090d12');
    }
    gaDisc(c, 38.4, y - 0.6, 1.2, P.accent);
    const tip = gaBarrel(c, P, 43, 43 + (10 + gaArtLen(w, 0, 6)), y - 1.6, 2.0, { supp: s.supp, brake: !s.supp });
    gaBox(c, 26.4, y - 5.2, 12, 6.4, 2.2, gaVert(c, y - 5.6, y + 1.4, P.dark));
    gaBox(c, 27, y - 5.2, 10, 1.8, 0.9, gaVert(c, y - 5.4, y - 3.4, P.steel));
    gaMark(c, 26.4, y - 5.2, 12, 6.4, 2.2);
    if (s.sight === 'iron') gaIronFront(c, P, tip - 1.2, y - 3.6);
    else gaOptic(c, P, s.sight, 42, y - 4.4);
    return;
  }
  const tip = gaBarrel(c, P, 46.4, 46.4 + (4 + gaArtLen(w, 0, 4)), y - 2.2, 1.9, { supp: s.supp });
  // the slide and the frame
  gaBox(c, 25.6, y - 5.4, 22, 6.6, 2.2, gaVert(c, y - 5.8, y + 1.4, P.dark));
  gaBox(c, 26.2, y - 5.4, 19, 1.8, 0.9, gaVert(c, y - 5.6, y - 3.4, P.steel));
  gaMark(c, 25.6, y - 5.4, 22, 6.6, 2.2);
  gaBox(c, 33.4, y - 3.8, 5, 2, 0.7, '#080c11');
  for (let i = 0; i < 3; i++) gaLine(c, 27.6 + i * 1.4, y - 4.4, 28.4 + i * 1.4, y - 0.6, 0.8, 'rgba(0,0,0,.3)');
  if (w.burst && w.burst > 1) for (let i = 0; i < 3; i++) gaLine(c, 30.6 + i * 2, y - 1.4, 31.4 + i * 2, y - 1.4, 1, P.accent);
  if (s.sight === 'iron') { gaIronRear(c, P, 40.4, y - 5.4); gaIronFront(c, P, tip - 1.2, y - 4); }
  else gaOptic(c, P, s.sight, 40, y - 5.4);
}

function gaEnergy(c, P, s) {
  const w = s.w;
  const y = 27;
  gaStock(c, P, 'skeleton', 20, y - 3.6, y + 5, false);
  gaGrip(c, P, 25.4, y + 4.6, 11, false);
  gaTrigger(c, P, 29.8, y + 3.6);
  // the ribbed body around a live cell
  gaBox(c, 20, y - 4.4, 26, 8.8, 2.6, gaVert(c, y - 4.8, y + 5, P.dark));
  gaBox(c, 20, y - 4.4, 26, 2, 1.2, gaVert(c, y - 4.6, y - 2.4, P.steel));
  for (let i = 0; i < 5; i++) gaLine(c, 23.4 + i * 4.6, y - 3.4, 23.4 + i * 4.6, y + 3.4, 1.1, 'rgba(6,10,14,.55)');
  gaBox(c, 26.4, y - 1.4, 15, 2.8, 1.4, gaVert(c, y - 1.4, y + 1.4, [P.glow, P.accent]));
  gaBox(c, 46, y - 3.4, 10, 6.8, 2.4, gaVert(c, y - 3.8, y + 3.8, P.steel));
  // the coil rings down the barrel
  const len = 10 + gaArtLen(w, 0, 6);
  gaBarrel(c, P, 44, 44 + len, y, 1.8, {});
  for (let i = 0; i < 4; i++) gaRing(c, 47.4 + i * 2.6, y, 3.2, 1.3, P.glow);
  if (s.sight !== 'iron') gaOptic(c, P, s.sight, 34, y - 5.2);
  else gaIronRear(c, P, 38, y - 4.6);
  // the cell bank under the body
  gaBox(c, 30.4, y + 4, 11, 4.6, 1.6, gaVert(c, y + 4, y + 9, P.dark));
  gaLine(c, 32.4, y + 6.2, 39.6, y + 6.2, 1.1, P.glow);
}

function gaRail(c, P, s) {
  const w = s.w;
  const y = 27;
  gaStock(c, P, 'skeleton', 18.4, y - 3.4, y + 5, false);
  gaGrip(c, P, 23.6, y + 4.4, 11, false);
  gaTrigger(c, P, 28, y + 3.4);
  gaBox(c, 18.4, y - 4.2, 20, 8.4, 2.4, gaVert(c, y - 4.6, y + 4.6, P.dark));
  gaBox(c, 18.4, y - 4.2, 20, 2, 1.1, gaVert(c, y - 4.4, y - 2.4, P.steel));
  // the twin rails and the bolt between them
  const len = 16 + gaArtLen(w, 0, 8);
  gaBox(c, 36.4, y - 3.6, len, 1.7, 0.8, gaVert(c, y - 3.8, y - 1.6, P.steel));
  gaBox(c, 36.4, y + 1.9, len, 1.7, 0.8, gaVert(c, y + 1.8, y + 3.8, P.steel));
  gaLine(c, 38, y, 38 + len - 2, y, 1.4, P.glow);
  gaBox(c, 34 + len, y - 4.2, 3, 8.4, 1.4, gaVert(c, y - 4.4, y + 4.4, P.dark));
  gaOptic(c, P, 'scopeBig', 27, y - 5);
  gaBox(c, 26, y + 4.4, 11, 4.4, 1.6, gaVert(c, y + 4.4, y + 9, P.dark));
  gaLine(c, 28, y + 6.6, 34.4, y + 6.6, 1.1, P.accent);
}

function gaMinigun(c, P, s) {
  const y = 27;
  // the shroud and the barrels out of it
  gaBox(c, 20, y - 7.2, 24, 14.4, 4.2, gaVert(c, y - 7.6, y + 7.6, P.dark));
  gaBox(c, 20, y - 7.2, 24, 2.6, 1.3, gaVert(c, y - 7.4, y - 4.6, P.steel));
  for (let i = 0; i < 4; i++) gaLine(c, 24.4 + i * 4.8, y - 6.2, 24.4 + i * 4.8, y + 6.2, 1.2, 'rgba(6,10,14,.5)');
  for (let i = 0; i < 3; i++) gaBox(c, 41, y - 4.6 + i * 4, 19, 2.6, 1.3, gaVert(c, y - 5.2 + i * 4, y - 1.8 + i * 4, P.steel));
  gaBox(c, 59, y - 6, 2.6, 12, 1.4, gaVert(c, y - 6.4, y + 6.4, P.dark));
  // the ammo drum under the body
  gaDisc(c, 33, y + 10.4, 7.4, gaVert(c, y + 3, y + 17.8, P.dark));
  gaDisc(c, 33, y + 10.4, 4.6, gaVert(c, y + 5.8, y + 15, P.steel));
  gaDisc(c, 33, y + 10.4, 1.6, P.accent);
  // the grips and the handle over it
  gaGrip(c, P, 20.4, y + 4.4, 10.4, false);
  gaBox(c, 22, y - 10.6, 6, 3, 1.4, gaVert(c, y - 11, y - 7.4, P.dark));
  gaBox(c, 19.4, y - 9.6, 2.4, 8, 1, P.steel);
  gaBox(c, 13.4, y - 7.2, 4.4, 4, 1.4, gaVert(c, y - 7.4, y - 3.2, P.grip));
  gaBox(c, 13.4, y + 2.4, 4.4, 4, 1.4, gaVert(c, y + 2.2, y + 6.4, P.grip));
  gaLine(c, 15.4, y - 3.2, 15.4, y + 2.4, 1.2, gaVert(c, y - 4, y + 3, P.steel));
  gaLine(c, 40, y - 0.4, 46, y - 0.4, 1.4, P.glow);
}

function gaLauncher(c, P, s) {
  const y = 27;
  // the tube: one fat barrel with a flared muzzle
  gaBox(c, 20, y - 5.6, 34, 11.2, 4.6, gaVert(c, y - 6, y + 6, P.dark));
  gaBox(c, 20, y - 5.6, 34, 2.4, 1.2, gaVert(c, y - 5.8, y - 3.2, P.steel));
  gaBox(c, 52, y - 6.8, 6.4, 13.6, 3, gaVert(c, y - 7.2, y + 7.2, P.steel));
  gaDisc(c, 58, y, 4.2, gaVert(c, y - 4, y + 4, ['#0a0e12', '#1c232a']));
  gaBox(c, 26, y - 6, 2.6, 12, 1, gaVert(c, y - 6.2, y + 6.2, P.steel));
  gaBox(c, 42, y - 6, 2.6, 12, 1, gaVert(c, y - 6.2, y + 6.2, P.steel));
  // the rest, the grip and the trigger
  gaBox(c, 12.4, y - 1.4, 9.6, 6.4, 2, gaVert(c, y - 1.6, y + 5, P.dark));
  gaBox(c, 10.4, y - 2.2, 3, 8.4, 1.2, gaVert(c, y - 2.4, y + 6.4, P.grip));
  gaGrip(c, P, 24, y + 4.4, 10.4, false);
  gaTrigger(c, P, 28.4, y + 3.4);
  // the ladder sight on top
  gaBox(c, 30, y - 11.4, 2.6, 6, 0.9, P.dark);
  gaBox(c, 38, y - 11.4, 2.6, 6, 0.9, P.dark);
  gaLine(c, 31.3, y - 10, 39.3, y - 10, 1.3, P.dark);
  for (let i = 0; i < 3; i++) gaLine(c, 33 + i * 2.2, y - 11.4, 33 + i * 2.2, y - 9, 0.8, P.accent);
  gaLine(c, 24, y + 0.6, 50, y + 0.6, 1.4, P.accent);
}

function gaBlade(c, P, s) {
  // the blade: a swept edge from the guard up to the tip
  gaPoly(c, [[26, 47], [60, 12], [63, 17], [34, 52]], gaVert(c, 12, 52, P.steel));
  gaPoly(c, [[27.4, 46], [60, 12], [57.4, 11.4], [26.4, 42]], gaVert(c, 12, 47, ['rgba(255,255,255,.85)', 'rgba(255,255,255,.2)', P.steel[1]]));
  gaLine(c, 31, 41.4, 55.4, 16.8, 1.2, P.glow);
  // the guard and the wrapped grip
  gaBox(c, 23.4, 43.4, 4.4, 12, 1.6, gaVert(c, 43, 56, P.accent));
  gaLine(c, 15, 52.4, 26, 48.4, 5.4, gaVert(c, 44, 54, P.grip));
  for (let i = 0; i < 4; i++) gaLine(c, 17.6 + i * 2.2, 49.4 - i * 0.6, 18.6 + i * 2.2, 53.6 - i * 0.6, 0.9, 'rgba(0,0,0,.35)');
  gaDisc(c, 14.4, 53.4, 2.4, gaVert(c, 51, 56, P.accent));
}

function gaHammer(c, P, s) {
  const axe = /stormbreaker|treelight/.test(s.base + s.name.toLowerCase());
  // the haft
  gaLine(c, 17, 53, 33, 17, 4.4, gaVert(c, 16, 54, P.grip));
  gaLine(c, 18.6, 49, 30.6, 20.6, 1.1, 'rgba(255,255,255,.16)');
  gaDisc(c, 16.4, 54.2, 2.4, gaVert(c, 51, 57, P.accent));
  if (axe) {
    // a broad fan on the haft
    gaPoly(c, [[30, 12], [46, 8], [52, 18], [50, 30], [34, 26], [29, 20]], gaVert(c, 8, 30, P.steel));
    gaPoly(c, [[49, 9], [53, 19], [51, 30], [47.6, 29], [49.6, 19], [45.8, 9.6]], gaVert(c, 9, 30, ['rgba(255,255,255,.8)', P.steel[1], P.steel[2]]));
    gaLine(c, 34, 16, 46, 15, 1.2, P.glow);
  } else {
    // a heavy head with the runes on it
    gaBox(c, 28.4, 8.6, 26, 15, 3.4, gaVert(c, 8, 24, P.steel));
    gaBox(c, 30, 6.6, 22.8, 4, 1.8, gaVert(c, 6, 11, P.dark));
    gaMark(c, 28.4, 8.6, 26, 15, 3.4);
    gaLine(c, 34, 13, 48, 13, 1.4, P.glow);
    gaLine(c, 41, 10.4, 41, 21.6, 1.4, P.glow);
    gaDisc(c, 41, 16, 2.4, P.accent);
  }
}

/* What a gun's art is made of: its family from its own numbers and name, its
   paint from the set it belongs to, and a repeatable seed from its id so two
   guns of a family are never drawn the same way. */
const GUN_ART_RIFT = ['hinge', 'tearline', 'riftripper', 'glassbreak', 'tearlance', 'riftline', 'voidgate', 'riftkeeper_mythic', 'tearblade'];
const GUN_ART_EMBER = ['scoria', 'cinder', 'magma', 'emberburst', 'trenchbreaker', 'pulseblaster', 'sporecaster', 'vulcanminigun',
  'warden_mythic', 'ash_mythic', 'slagmaw_mythic', 'bellows', 'pumice', 'furnace', 'pyre', 'tremor', 'crucible', 'hammer', 'pulsepistol'];
const GUN_ART_FLOOD = ['silt', 'maelstrom', 'jetsam', 'gutter', 'sump', 'ranger', 'flotsam', 'wreck', 'seawall', 'spillway', 'sluice', 'beacon'];

function gunArtSpec(type) {
  const w = WEAPONS[type];
  if (!w) return null;
  const t = String(type);
  const base = t.replace(/^(mythic_|exotic_)/, '');
  const n = String(w.name || t).toLowerCase();
  const variant = (t.indexOf('mythic_') === 0 || MYTHIC_WEAPONS.indexOf(t) >= 0) ? 'mythic'
    : (t.indexOf('exotic_') === 0 || EXOTIC_WEAPONS.indexOf(t) >= 0) ? 'exotic' : 'base';
  let paint = 'classic';
  if (t.indexOf('fn_') === 0) paint = 'fn';
  else if (GUN_ART_RIFT.indexOf(base) >= 0) paint = 'rift';
  else if (GUN_ART_EMBER.indexOf(base) >= 0) paint = 'ember';
  else if (GUN_ART_FLOOD.indexOf(base) >= 0) paint = 'flood';
  const s = { type: t, base, name: String(w.name || t), variant, paint, w, sight: 'iron', supp: false };
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  s.seed = ((h >>> 0) % 997) / 997;
  s.supp = !!w.suppressed || base === 'silenced' || n.indexOf('suppress') >= 0;
  if (w.scoped) s.sight = w.scope === 'reddot' ? 'reddot' : (w.scope === 'sniper' ? 'scopeBig' : 'scope');
  else if ((w.range || 0) >= 235 && (w.sfx === 'ar' || w.sfx === 'smg')) s.sight = 'reddot';
  if (w.melee) {
    s.family = /mjolnir|stormbreaker|treelight/.test(t) ? 'hammer' : 'blade';
    return s;
  }
  if (t.indexOf('minigun') >= 0) { s.family = 'minigun'; return s; }
  if (w.sfx === 'rail' || base === 'railgun') { s.family = 'rail'; return s; }
  if (w.onHit === 'explode' && !w.scoped && (w.pellets || 1) === 1 && (w.burst || 1) === 1 && w.rpm <= 80) { s.family = 'launcher'; return s; }
  if (base === 'pulseblaster' || base === 'sporecaster') { s.family = 'energy'; return s; }
  if (n.indexOf('revolver') >= 0) { s.family = 'revolver'; return s; }
  if (w.sfx === 'pistol') { s.family = 'pistol'; return s; }
  if (w.sfx === 'smg') { s.family = 'smg'; return s; }
  if (/machine gun|brine|seawall|cycler/.test(n) || base === 'lmg') { s.family = 'lmg'; return s; }
  if (w.sfx === 'shotgun' || w.sfx === 'doublebarrel' || w.sfx === 'tacshot' || /shotgun|scatter|breaker|flak|bellows|sump/.test(n)) {
    s.family = 'shotgun';
    s.pat = (w.twoRounds || (w.mag || 99) <= 2) ? 'double'
      : (w.slug || w.bulletSpeed) ? 'slug'
      : (w.perPellet || (w.rpm < 110 && !w.auto)) ? 'pump' : 'auto';
    return s;
  }
  if (w.scope === 'sniper') { s.family = 'sniper'; return s; }
  if ((w.scope === 'marksman' && w.sfx !== 'ar') || w.sfx === 'sniper' || w.sfx === 'hunting' || w.sfx === 'lever') {
    s.family = 'dmr';
    s.lever = w.sfx === 'lever';
    return s;
  }
  s.family = 'ar';
  return s;
}

/* Paint one gun's art and point its icon at it. */
function paintGunArt(type) {
  if (GUN_ART_URL[type] !== undefined) return GUN_ART_URL[type];
  const s = gunArtSpec(type);
  if (!s) return '';
  const cv = document.createElement('canvas');
  cv.width = GUN_ICON_PX;
  cv.height = GUN_ICON_PX;
  const c = cv.getContext('2d');
  if (!c) { GUN_ART_URL[type] = ''; return ''; }
  c.scale(GUN_ICON_PX / 64, GUN_ICON_PX / 64);
  c.lineJoin = 'round';
  c.lineCap = 'round';
  const P = GUN_ART_PAINT[s.paint] || GUN_ART_PAINT.classic;
  try {
    if (s.family === 'blade') gaBlade(c, P, s);
    else if (s.family === 'hammer') gaHammer(c, P, s);
    else if (s.family === 'pistol' || s.family === 'revolver') { c.save(); c.translate(-5, 1.4); gaPistol(c, P, s); c.restore(); }
    else if (s.family === 'minigun') gaMinigun(c, P, s);
    else if (s.family === 'launcher') gaLauncher(c, P, s);
    else if (s.family === 'energy') gaEnergy(c, P, s);
    else if (s.family === 'rail') gaRail(c, P, s);
    else if (s.family === 'shotgun') gaShotgun(c, P, s);
    else if (s.family === 'smg') gaSmg(c, P, s);
    else if (s.family === 'lmg') gaLmg(c, P, s);
    else if (s.family === 'sniper') gaSniper(c, P, s);
    else if (s.family === 'dmr') gaDmr(c, P, s);
    else gaRifle(c, P, s);
  } catch (e) {
    GUN_ART_URL[type] = '';
    return '';
  }
  if (s.variant === 'mythic' || s.variant === 'exotic') {
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = s.variant === 'mythic' ? 'rgba(255,198,72,.26)' : 'rgba(90,210,255,.24)';
    c.fillRect(0, 0, 64, 64);
    c.globalCompositeOperation = 'source-over';
  }
  let url = '';
  try { url = cv.toDataURL('image/png'); } catch (e) { url = ''; }
  GUN_ART_URL[type] = url;
  if (url) GUN_ICONS[type] = '<img class="gunIc" alt="" draggable="false" src="' + url + '">';
  return url;
}

/* Every gun in the table wears its own art; the water arsenal swaps its 15
   bespoke drawings in after this, and the 3D snapshots fill any gap. */
(function buildGunArtIcons() {
  for (const type in WEAPONS) paintGunArt(type);
})();

/* The water arsenal wears the drawn art of the body it is built on, so every
   new gun has a picture without a second art pass. */
const WATER_ICON = {
  tidepistol: 'flintlock', whirlpool: 'pepperbox', riptide: 'repeater',
  driftwood: 'sawedoff', saltburst: 'blunderbuss', coralgun: 'grapeshot',
  saltwind: 'flakgun', undertow: 'musketoon', brine: 'swivelgun', minigun: 'swivelgun',
  tideshot: 'chainshot', geyser: 'mortar', floodlance: 'harpoon',
  squall: 'longrifle', deepwater: 'musket',
};
(function buildWaterIcons() {
  const put = (id, base, variant) => {
    const url = gunIconImage(base, variant || 'base');
    if (url) GUN_ICONS[id] = '<img class="gunIc" alt="" draggable="false" src="' + url + '">';
  };
  for (const id in WATER_ICON) put(id, WATER_ICON[id], 'base');
  for (const id of MYTHIC_WEAPONS) {
    const base = String(id).replace(/^mythic_/, '');
    if (WATER_ICON[base]) put(id, WATER_ICON[base], 'mythic');
  }
  for (const id of EXOTIC_WEAPONS) {
    const base = String(id).replace(/^exotic_/, '');
    if (WATER_ICON[base]) put(id, WATER_ICON[base], 'exotic');
  }
})();
GUN_ICONS.radar = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor"><circle cx="32" cy="34" r="21" stroke-width="4"/><circle cx="32" cy="34" r="11" stroke-width="2.5" opacity=".55"/><path d="M32 34L47 21" stroke-width="3.5" stroke-linecap="round"/><circle cx="32" cy="34" r="4" fill="currentColor" stroke="none"/><circle cx="45" cy="27" r="2.4" fill="currentColor" stroke="none"/></svg>';
/* Medallions: a ring and a ribbon, one glyph each so a boon slot reads at a
   glance. Drawn flat, no gradients. */
const MEDAL_ART = {
  med_tide: '<path d="M20 38c4-6 8-6 12 0s8 6 12 0" stroke-width="4" fill="none" stroke-linecap="round"/>',
  med_storm: '<path d="M34 12L20 36h9l-3 16 14-24h-9z" stroke-width="3" fill="currentColor" stroke="none"/>',
  med_hunt: '<circle cx="32" cy="34" r="9" stroke-width="3.5" fill="none"/><path d="M32 18v7M32 43v7M16 34h7M41 34h7" stroke-width="3.5" stroke-linecap="round"/>',
  med_shell: '<path d="M32 18l12 5v9c0 8-6 13-12 16-6-3-12-8-12-16v-9z" stroke-width="3.5" fill="none"/>',
  // the Rift Age's own: a standing tear through the medallion
  med_rift: '<path d="M28 16c4 6-3 9 1 14s-1 10 2 14" stroke-width="3.5" stroke-linecap="round"/><path d="M37 16c-4 6 3 9-1 14s1 10-2 14" stroke-width="3.5" stroke-linecap="round"/>',
};
for (const key in MEDAL_ART) {
  GUN_ICONS[key] = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-linejoin="round">' +
    '<circle cx="32" cy="34" r="24" stroke-width="4"/>' +
    '<circle cx="32" cy="34" r="19" stroke-width="1.5" opacity=".45"/>' +
    '<path d="M22 6h20l-10 12z" fill="currentColor" stroke="none"/>' +
    MEDAL_ART[key] + '</svg>';
}
/* A boon names its icon medal_*; the drawn art is keyed med_*. One alias each,
   so a medallion is never a blank chip in the boon row. */
for (const key in MEDAL_ART) GUN_ICONS['medal_' + key.slice(4)] = GUN_ICONS[key];
GUN_ICONS.regen = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="16" y="16" width="32" height="40" rx="7"/><rect x="25" y="9" width="14" height="8" rx="3"/><rect x="29" y="26" width="6" height="22" fill="#0b1a2b"/><rect x="21" y="34" width="22" height="6" fill="#0b1a2b"/><rect x="20" y="22" width="24" height="3" opacity=".35"/></svg>';
GUN_ICONS.boots = '<svg viewBox="0 0 64 64" fill="currentColor"><path d="M22 8h14v24h9c8 0 13 6 13 14v10H22z"/><rect x="16" y="50" width="40" height="6" rx="3" opacity=".6"/><rect x="26" y="14" width="6" height="3" rx="1.5" fill="#0b1a2b" opacity=".5"/></svg>';
GUN_ICONS.plate = '<svg viewBox="0 0 64 64" fill="currentColor"><path d="M32 6l21 9v17c0 12-9 21-21 26-12-5-21-14-21-26V15z"/><rect x="28" y="21" width="8" height="24" fill="#0b1a2b"/><rect x="20" y="29" width="24" height="8" fill="#0b1a2b"/></svg>';
GUN_ICONS.scav = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="8" y="16" width="48" height="38" rx="4"/><rect x="8" y="27" width="48" height="6" fill="#0b1a2b"/><rect x="28" y="16" width="8" height="38" fill="#0b1a2b"/><rect x="24" y="11" width="16" height="5" rx="2" opacity=".7"/></svg>';
GUN_ICONS.synth = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="8" y="24" width="10" height="20" rx="3"/><rect x="22" y="24" width="10" height="20" rx="3"/><rect x="36" y="24" width="10" height="20" rx="3"/><path d="M52 14l8 16h-9l7 16" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
GUN_ICONS.frag = '<svg viewBox="0 0 64 64" fill="currentColor"><circle cx="32" cy="38" r="13"/><rect x="27" y="16" width="10" height="8" rx="2"/><rect x="30" y="10" width="4" height="7" rx="2"/><rect x="26" y="26" width="12" height="3" opacity=".35"/><circle cx="26" cy="36" r="2.4" fill="#0b1a2b"/><circle cx="38" cy="36" r="2.4" fill="#0b1a2b"/></svg>';
GUN_ICONS.grappler = '<svg viewBox="0 0 64 64" fill="currentColor"><rect x="8" y="26" width="26" height="10" rx="2"/><rect x="30" y="29" width="12" height="4" rx="1"/><path d="M42 31h8l4-8h6l-6 10 6 10h-6l-4-8h-8z" opacity=".9"/><rect x="14" y="36" width="10" height="14" rx="2"/><rect x="10" y="20" width="14" height="6" rx="2"/></svg>';
GUN_ICONS.shard = '<svg viewBox="0 0 64 64" fill="currentColor"><path d="M32 8l16 12-6 20-10 10-10-10-6-20z"/><path d="M26 40l6 8 6-8" fill="none" stroke="#0b1a2b" stroke-width="3"/></svg>';
GUN_ICONS.lantern = '<svg viewBox="0 0 64 64" fill="currentColor"><path d="M20 16h24v8H20z"/><rect x="24" y="24" width="16" height="22" rx="3"/><path d="M26 46h12" stroke="#0b1a2b" stroke-width="3"/><path d="M32 14v-6" stroke="#0b1a2b" stroke-width="4"/></svg>';

const HEALS = {
  bandage: { name: 'Bandage', icon: 'bandage', time: 0.9, hp: 15, color: '#e8e0d0' },
  mini: { name: 'Shield Mini', icon: 'minishield', time: 1.4, shield: 25, color: '#7fd8ff' },
  shield: { name: 'Shield Potion', icon: 'shield', time: 2.6, shield: 50, color: '#3fa9f5' },
  slurp: { name: 'Slurp Juice', icon: 'chugjug', time: 2.0, hp: 25, shield: 25, color: '#b06bff' },
  chug: { name: 'Chug Jug', icon: 'chugjug', time: 4.2, hp: 100, shield: 100, color: '#7d5bff' },
  /* Chapter 2's heal: sixty health over four seconds, interrupted by damage
     like every other channel, and it takes a slot of its own. */
  medkit: { name: 'Med Kit', icon: 'medkit', time: 4.0, hp: 60, color: '#e8e0d0' },
  /* Fishing's catches: a fish heals when eaten, and the golden one is the rare one. */
  fish: { name: 'Fresh Fish', icon: 'bandage', time: 0.9, hp: 20, color: '#8fd3ff' },
  goldenfish: { name: 'Golden Emberfish', icon: 'chugjug', time: 1.2, hp: 40, shield: 40, color: '#ffd451', catch: true },
  /* The ash flats' own catch (53-wildlife.js): a crab cooks into a small heal,
     a hen's feather into a little shield. Neither is a channel, so neither can
     be interrupted mid-fight like a med kit. */
  roast: { name: 'Roasted Catch', icon: 'bandage', time: 1.0, hp: 25, color: '#e8a05a' },
  feather: { name: 'Ash Feather', icon: 'minishield', time: 1.0, shield: 20, color: '#d8cbb0' },
  /* The Rift Age's thermal flask: eight seconds in which the caldera cannot
     burn you (60-rift-gear.js reads player.thermalUntil). */
  thermal: { name: 'Thermal Flask', icon: 'chugjug', time: 1.2, hp: 0, thermal: 8, color: '#ffb04a' },
};

const GRENADES = {
  shockwave: { name: 'Shockwave Grenade', icon: 'shockwave', color: '#7fd6ff', radius: 12, force: 54, noFall: true },
  impulse: { name: 'Impulse Grenade', icon: 'impulse', color: '#5eead4', radius: 9, force: 68, selfOnly: true },
  frag: { name: 'Frag Grenade', icon: 'frag', color: '#ff8c42', radius: 7.5, force: 26, dmg: 72 },
  /* The Rift Age's own: the steam grenade a cloud that hides and throws, the
     ember mine placed at the feet and burst like a lava bomb. */
  steam: { name: 'Steam Grenade', icon: 'mist', color: '#e8f4ff', radius: 6, force: 0, steam: true },
  embermine: { name: 'Ember Mine', icon: 'frag', color: '#ff7a2a', radius: 7.5, force: 0, mine: true },
};

/* Pocket abilities — pick one before each match. */
const POCKETS = {
  shock: { name: 'Pocket Shockwave', short: 'SHOCK', icon: 'shockwave', cd: 15, color: '#7fd6ff', desc: 'Launches you and everyone near it.' },
  bubble: { name: 'Shield Bubble Jr', short: 'BUBBLE', icon: 'bubble', cd: 22, color: '#6bd0ff', desc: 'A dome you can walk through, but bullets cannot.' },
  mist: { name: 'Med Mist', short: 'MIST', icon: 'mist', cd: 24, color: '#7dffb0', desc: 'Healing smoke — restores health and shield.' },
};

const bubbles = [];
const mists = [];

function rarityRoll(bonus) {
  const r = Math.random() + (bonus || 0);
  if (r > 0.97) return 4;
  if (r > 0.85) return 3;
  if (r > 0.62) return 2;
  if (r > 0.34) return 1;
  return 0;
}

function makeWeapon(type, rarity) {
  const w = WEAPONS[type];
  // A gun can pin its own rarity: the Minigun is always Common, whatever the
  // floor, a chest or a bot upgrade rolled for it.
  const r = w.fixedRarity === undefined ? rarity : w.fixedRarity;
  return { kind: 'weapon', type, rarity: r, mag: w.mag, name: RARITY[r].name + ' ' + w.name };
}function makeHeal(type, count) {
  return { kind: 'heal', type, count: count || 1, name: HEALS[type].name };
}
function makeAmmo(ammoType, count) {
  return { kind: 'ammo', ammoType, count };
}
function makeGold(n) {
  return { kind: 'gold', amount: n || 50, name: 'Gold Bars' };
}
function makeGrenade(type, count) {
  return { kind: 'grenade', type, count: count || 1, name: GRENADES[type].name };
}
const GRAPPLER_USES = 15;
const GRAPPLER_RANGE = 70;
function makeGrappler() {
  return { kind: 'grappler', type: 'grappler', count: GRAPPLER_USES, name: 'Grappler' };
}

/* The fishing rod in the loot. Good for a handful of casts, then it is spent. */
const ROD_USES = 5;
function makeRod() {
  return { kind: 'rod', type: 'rod', uses: ROD_USES, name: 'Fishing Rod' };
}
/* The Rift Age's own kit (60-rift-gear.js): a lantern that plants a tear you
   can come back to, and the season material. */
function makeLantern() {
  return { kind: 'lantern', type: 'lantern', uses: RIFT_LANTERN_USES, name: 'Rift Lantern', anchor: null, anchorUntil: 0 };
}
function makeRiftShard(count) {
  return { kind: 'shard', amount: count || 1, name: 'Rift Shard' };
}
GUN_ICONS.rod = '<svg viewBox="0 0 64 64" fill="currentColor"><path d="M9 55L45 12l5 4L18 59z"/><path d="M45 12q10-5 13 7" fill="none" stroke="currentColor" stroke-width="3"/><path d="M54 30l-4 6 4 6 4-6z"/></svg>';
GUN_ICONS.vaultkey = '<svg viewBox="0 0 64 64" fill="currentColor"><circle cx="21" cy="32" r="12" fill="none" stroke="currentColor" stroke-width="6"/><rect x="33" y="29" width="24" height="6"/><rect x="45" y="35" width="5" height="9"/><rect x="53" y="35" width="5" height="7"/></svg>';

/* A chest in a hundred holds the deep pearl. Picking it up claims it there and
   then: no win needed, so the reward is never lost to a bad game. */
const DEEP_PEARL_CHANCE = 0.01;
/* One pearl per shop refresh. The cycle is the shop's own local-12:55 day, the
   same key the line uses, so a pearl found this cycle blocks another until the
   next rollover. The last cycle it was found in rides in the profile, so it
   holds across matches and machines. */
function pearlFoundThisCycle() {
  return !!profile && profile.pearlCycle === shopCycle(Date.now());
}
function makeToken() {
  return { kind: 'token', name: 'Deep Pearl' };
}

/* -------------------------------------------------------------------------
   BOONS
   Passives that live outside your five slots. Nothing to fire, nothing to
   use up: pick one up and it is yours for the match, drop nothing, lose
   nothing. Each one shows as an icon beside the hotbar, and the inventory
   screen spells out what it does.
   ------------------------------------------------------------------------- */
/* -------------------------------------------------------------------------
   SPRITES
   Collectible companions. One is equipped in the menu and gives a passive
   Sprite Power for the whole match; the rest are found as pods in a match and
   can be equipped from the Sprites tab. They level from 1 to 5 (Mastered).
   ------------------------------------------------------------------------- */
const SPRITES = {
  ember: { name: 'Ember', rarity: 2, color: '#ff8a3d', power: 'dmg', desc: '+12% WEAPON DAMAGE' },
  brisk: { name: 'Brisk', rarity: 2, color: '#7fe3ff', desc: 'RELOAD 20% FASTER', power: 'reload' },
  glimmer: { name: 'Glimmer', rarity: 3, color: '#ff9ad5', desc: 'START EVERY MATCH WITH 25 SHIELD', power: 'shield' },
  nix: { name: 'Nix', rarity: 3, color: '#b18cff', desc: 'ELIMINATIONS RESTORE 30 SHIELD', power: 'siphon' },
  pulse: { name: 'Pulse', rarity: 4, color: '#ffd451', desc: '+15% FIRE RATE', power: 'rpm' },
  tide: { name: 'Tide', rarity: 4, color: '#5fd0ff', desc: '+25 MAX HEALTH', power: 'hp' },
  grim: { name: 'Grim', rarity: 5, color: '#c8a2ff', desc: 'ELIMINATIONS GRANT 50 SHIELD', power: 'grim' },
  lumen: { name: 'Lumen', rarity: 6, color: '#fff1a8', desc: 'FIRST SHOT AFTER A RELOAD HITS DOUBLE', power: 'lumen' },
};
const SPRITE_IDS = Object.keys(SPRITES);
const SPRITE_XP_STEPS = [0, 100, 250, 500, 1000];
const SPRITE_STARTERS = ['ember', 'brisk', 'nix'];

function spriteXP(id) {
  const rec = profile && profile.sprites ? profile.sprites[id] : null;
  return rec && rec.xp ? rec.xp : 0;
}

function spriteLevel(id) {
  const xp = spriteXP(id);
  let lv = 1;
  for (let i = 1; i < SPRITE_XP_STEPS.length; i++) if (xp >= SPRITE_XP_STEPS[i]) lv = i + 1;
  return lv;
}

function ownsSprite(id) {
  return !!(profile && profile.sprites && profile.sprites[id]);
}

function spriteGainXP(id, amount) {
  if (!id || !amount) return;
  profile.sprites = profile.sprites || {};
  const rec = profile.sprites[id] || (profile.sprites[id] = { xp: 0 });
  const before = spriteLevel(id);
  // An evolved sprite learns faster: every gain from here is a quarter again.
  const gain = rec.evolved ? Math.round(amount * 1.25) : amount;
  rec.xp = Math.max(0, (rec.xp || 0) + gain);
  const after = spriteLevel(id);
  if (after >= 5 && !rec.evolved) {
    rec.evolved = true;
    toast(SPRITES[id].name.toUpperCase() + ' EVOLVED · XP GAIN +25%', 'sub');
  } else if (after > before && after === 5) {
    toast(SPRITES[id].name.toUpperCase() + ' MASTERED', 'sub');
  }
  saveProfile();
}

/* Keeps max health honest when a Sprite with the health power comes or goes. */
function refreshSpriteHealth() {
  const baseHp = mod('glass') ? 55 : 100;
  const max = baseHp + (hasSpritePower('hp') ? 25 : 0);
  if (max !== player.maxHp) {
    player.maxHp = max;
    player.hp = Math.min(player.hp, max);
  }
}

function dropBackSprite() {
  if (!player.spriteId) return;
  const old = player.spriteId;
  player.spriteId = '';
  player.spriteExtracted = false;
  refreshSpriteHealth();
  spawnLoot(player.pos.x + rand(-1, 1), player.pos.y + 0.4, player.pos.z + rand(-1, 1), makeSpritePod(old));
  renderBoonList();
}

function equipBackSprite() {
  const it = currentItem();
  if (!it || it.kind !== 'sprite') return;
  const id = it.spriteId;
  if (!SPRITES[id]) return;
  if (player.spriteId) dropBackSprite();
  player.inv[player.slot] = null;
  player.spriteId = id;
  player.spriteExtracted = false;
  refreshSpriteHealth();
  if (hasSpritePower('shield')) player.shield = Math.min(player.maxShield, player.shield + 25);
  player.lumenReady = hasSpritePower('lumen');
  refreshHotbar();
  renderBoonList();
  sfx('unlock');
  toast('SPRITE ON YOUR BACK · ' + SPRITES[id].name.toUpperCase(), 'sub');
}

const ACTIVE_SPRITE_POWER = {};
function activeSpritePower() {
  const id = player.spriteId;
  if (!id || !SPRITES[id]) return '';
  return SPRITES[id].power;
}
function hasSpritePower(power) { return activeSpritePower() === power; }

/* One small blob of a creature, drawn two ways: filled when owned, outline
   only when it is still missing from the collection. */
function spriteArt(id, outline) {
  const s = SPRITES[id] || SPRITES.ember;
  const body = outline ? 'none' : s.color;
  const stroke = outline ? 'rgba(255,255,255,.3)' : s.color;
  const eye = outline ? 'rgba(255,255,255,.22)' : '#0b1a2b';
  return '<svg viewBox="0 0 64 64" fill="none">' +
    '<ellipse cx="32" cy="39" rx="18" ry="16" fill="' + body + '" stroke="' + stroke + '" stroke-width="2"/>' +
    '<path d="M18 27l-2-11 12 6z" fill="' + body + '" stroke="' + stroke + '" stroke-width="2" stroke-linejoin="round"/>' +
    '<path d="M46 27l2-11-12 6z" fill="' + body + '" stroke="' + stroke + '" stroke-width="2" stroke-linejoin="round"/>' +
    '<ellipse cx="25" cy="37" rx="3.4" ry="4" fill="' + eye + '"/>' +
    '<ellipse cx="39" cy="37" rx="3.4" ry="4" fill="' + eye + '"/>' +
    '<path d="M27 46q5 4 10 0" stroke="' + eye + '" stroke-width="2" stroke-linecap="round"/>' +
    '</svg>';
}

const BOONS = {
  radar: { name: 'Rift Radar', color: '#7dffb0', icon: 'radar', desc: 'EVERY ENEMY ON THE MINIMAP' },
  regen: { name: 'Regen Cell', color: '#9be7ff', icon: 'regen', desc: 'SHIELD REGENERATES OUT OF COMBAT' },
  boots: { name: 'Swift Boots', color: '#ffd451', icon: 'boots', desc: '+12% MOVE SPEED' },
  plate: { name: 'Guardian Plate', color: '#c8a2ff', icon: 'plate', desc: '-15% DAMAGE TAKEN' },
  scav: { name: 'Scavenger', color: '#d8a86a', icon: 'scav', desc: '+50% WOOD FROM CHESTS' },
  synth: { name: 'Ammo Synth', color: '#8fd6ff', icon: 'synth', desc: 'RESERVE AMMO REFILLS' },
  token: { name: 'Deep Pearl', color: '#ffd451', icon: 'token', desc: 'PICK IT UP TO MAKE TODAY\'S SHOP FREE' },
  // ---- medallions: boss loot, one ability each, worn in a boon slot ----
  med_tide: { name: 'Tideheart Medallion', color: '#5ce1ff', icon: 'medal_tide', medal: true, desc: 'HEALS 2 HP A SECOND WHILE YOU SWIM' },
  med_storm: { name: 'Storm Eye Medallion', color: '#b48cff', icon: 'medal_storm', medal: true, desc: 'HALVES STORM DAMAGE' },
  med_hunt: { name: 'Hunter Medallion', color: '#ffd27a', icon: 'medal_hunt', medal: true, desc: 'EVERY ENEMY ON THE MINIMAP' },
  med_shell: { name: 'Ironshell Medallion', color: '#ff9f6a', icon: 'medal_shell', medal: true, desc: '-25% DAMAGE TAKEN, ON TOP OF A PLATE' },
  // ---- Chapter 2: the caldera's four, one per boss and one for the lava ----
  med_warden: { name: 'Warden Medallion', color: '#ff4d5e', icon: 'medal_shell', medal: true, desc: 'BECOME THE BOSS · HIS GUN, A BIGGER SHIELD, MARKED UNTIL YOU FALL' },
  med_ember: { name: 'Ember Medallion', color: '#ff8c42', icon: 'medal_storm', medal: true, desc: '+12% WEAPON DAMAGE' },
  med_crust: { name: 'Crust Medallion', color: '#9a8f84', icon: 'medal_shell', medal: true, desc: '-20% DAMAGE TAKEN' },
  med_vent: { name: 'Vent Medallion', color: '#ffb04a', icon: 'medal_tide', medal: true, desc: 'THE LAVA DOES NOT BURN YOU' },
  // ---- The Rift Age: the Riftkeeper's, and the season's own ----
  med_rift: { name: 'Rift Medallion', color: '#c06bff', icon: 'medal_rift', medal: true, desc: 'RIFTS RECHARGE TWICE AS FAST · STEPPING OUT OF ONE PAYS 5 SHIELD' },
};
/* The token never rolls as a random boon — it only comes out of a chest. */
const BOON_TYPES = ['radar', 'regen', 'boots', 'plate', 'scav', 'synth'];
/* Medallions never roll: a boss leaves one behind when it falls. The drowned
   four are kept as data so an old save still resolves, but they are in no
   list, so nothing hands one out any more. */
const MEDALLIONS = ['med_warden', 'med_ember', 'med_crust', 'med_vent', 'med_rift'];

/* Two medallions that only pay when you wear both of them. */
const MEDAL_SETS = {
  tide: { name: 'TIDE SET', needs: ['med_tide', 'med_storm'], desc: 'SWIM FASTER · NO UNDERTOW DAMAGE' },
  hunt: { name: 'HUNT SET', needs: ['med_hunt', 'med_shell'], desc: '-10% DAMAGE TAKEN' },
  warden: { name: 'WARDEN SET', needs: ['med_warden', 'med_ember'], desc: 'THE MARKED ONE HITS HARDER' },
  vent: { name: 'VENT SET', needs: ['med_crust', 'med_vent'], desc: 'THE CALDERA CANNOT TOUCH YOU' },
  // the Rift Age's set: the Riftkeeper's medallion with the Vent one, so the
  // set is a caldera find and a rift find at once
  rift: { name: 'RIFT SET', needs: ['med_rift', 'med_vent'], desc: 'A RIFT ARRIVAL GRANTS 30 OVERSHIELD FOR 4 s' },
};

function hasSet(id) {
  const s = MEDAL_SETS[id];
  if (!s) return false;
  for (let i = 0; i < s.needs.length; i++) if (!hasBoon(s.needs[i])) return false;
  return true;
}

function makeBoon(type) {
  const key = BOONS[type] ? type : 'radar';
  return { kind: 'boon', type: key, name: BOONS[key].name };
}

function makeSpritePod(id) {
  const key = SPRITES[id] ? id : 'ember';
  return { kind: 'sprite', spriteId: key, name: SPRITES[key].name + ' Sprite' };
}

/* Once picked up a boon cannot be dropped or taken away. */
function addBoon(type) {
  const key = BOONS[type] ? type : 'radar';
  if (!player.boons) player.boons = [];
  if (player.boons.indexOf(key) >= 0) return false;
  player.boons.push(key);
  // the Warden's medallion does more than sit in the row: you become him
  if (key === 'med_warden') becomeBoss();
  renderBoons();
  renderBoonList();
  return true;
}

/* =========================================================================
   BECOME THE BOSS — the Warden's medallion
   Wearing it hands you his gun, a bigger shield, and a mark: every other
   fighter can see where you are until you fall, and the medallion drops with
   your loot when you do.
   ========================================================================= */
function becomeBoss() {
  if (player.marked) return;
  player.marked = true;
  player.maxOvershield = Math.max(player.maxOvershield || 50, 100);
  player.overshield = Math.min(player.maxOvershield, (player.overshield || 0) + 50);
  let slot = -1;
  for (let i = 0; i < player.inv.length; i++) if (!player.inv[i]) { slot = i; break; }
  if (slot < 0) slot = player.slot;
  if (player.inv[slot]) dropItem(player.inv[slot]);
  player.inv[slot] = makeWeapon('warden_mythic', R_MYTHIC);
  player.slot = slot;
  document.body.classList.add('bossMarked');
  refreshHotbar();
  toast('YOU ARE THE BOSS · MARKED ON THE MINIMAP', '');
  announce({
    kind: 'good', kicker: 'THE MEDALLION', title: 'YOU ARE THE BOSS',
    sub: 'HIS GUN, HIS SHIELD, AND EVERY EYE ON YOU', icon: GUN_ICONS.warden_mythic, dur: 3200,
  });
  sfx('unlock');
}

function dropBossMark() {
  if (!player.marked) return;
  player.marked = false;
  document.body.classList.remove('bossMarked');
}

function hasBoon(type) {
  return !!(player.boons && player.boons.indexOf(type) >= 0);
}

/* The icons that sit beside the hotbar. */
function renderBoons() {
  const el = document.getElementById('boons');
  if (!el) return;
  el.innerHTML = '';
  const list = player.boons || [];
  for (let i = 0; i < list.length; i++) {
    const b = BOONS[list[i]];
    if (!b) continue;
    const d = document.createElement('div');
    d.className = 'boon';
    d.style.color = b.color;
    d.title = b.name;
    d.innerHTML = GUN_ICONS[b.icon] || '';
    el.appendChild(d);
  }
}

/* The list inside the inventory panel, where each one explains itself. */
function renderBoonList() {
  const el = document.getElementById('boonList');
  if (!el) return;
  el.innerHTML = '';
  let any = false;
  if (player.spriteId && SPRITES[player.spriteId]) {
    const sp = SPRITES[player.spriteId];
    const lv = spriteLevel(player.spriteId);
    const d = document.createElement('div');
    d.className = 'boonRow';
    d.innerHTML = '<div class="bi" style="color:' + sp.color + '">' + spriteArt(player.spriteId, false) + '</div>' +
      '<div class="bt"><div class="bn">' + sp.name + ' · SPRITE · ' + (lv >= 5 ? 'MASTERED' : 'LV ' + lv) + '</div>' +
      '<div class="bd">' + sp.desc + '</div></div>';
    el.appendChild(d);
    any = true;
  }
  const list = player.boons || [];
  for (let i = 0; i < list.length; i++) {
    const b = BOONS[list[i]];
    if (!b) continue;
    const d = document.createElement('div');
    d.className = 'boonRow';
    d.innerHTML = '<div class="bi" style="color:' + b.color + '">' + (GUN_ICONS[b.icon] || '') + '</div>' +
      '<div class="bt"><div class="bn">' + b.name + '</div><div class="bd">' + b.desc + '</div></div>';
    el.appendChild(d);
    any = true;
  }
  if (!any) {
    el.innerHTML = '<div class="boonEmpty">No boons yet — they drop on the floor and in chests.</div>';
  }
}

function itemIconHTML(item) {
  if (!item) return GUN_ICONS.pistol;
  if (item.kind === 'weapon') return GUN_ICONS[item.type] || GUN_ICONS.pistol;
  if (item.kind === 'heal') return GUN_ICONS[HEALS[item.type].icon];
  if (item.kind === 'grenade') return GUN_ICONS[GRENADES[item.type].icon];
  if (item.kind === 'grappler') return GUN_ICONS.grappler;
  if (item.kind === 'boon') return GUN_ICONS[BOONS[item.type].icon] || GUN_ICONS.ammo;
  if (item.kind === 'attach') return GUN_ICONS.attach;
  if (item.kind === 'sprite') return spriteArt(item.spriteId, false);
  if (item.kind === 'token') return GUN_ICONS.token;
  if (item.kind === 'rod') return GUN_ICONS.rod;
  if (item.kind === 'vaultkey') return GUN_ICONS.vaultkey;
  if (item.kind === 'shard') return GUN_ICONS.shard || GUN_ICONS.ammo;
  if (item.kind === 'lantern') return GUN_ICONS.lantern || GUN_ICONS.ammo;
  return GUN_ICONS.ammo;
}
/* '#rrggbb' to rgba(). Item colours are always hex, but accept the short form
   too so a hand-written colour cannot silently fail. */
function rgbaOf(hex, alpha) {
  const h = String(hex || '').replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  if (!isFinite(n)) return 'rgba(10,16,26,' + alpha + ')';
  return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
}

function itemColor(item) {
  if (!item) return '#8a97a5';
  if (item.kind === 'weapon') return RARITY[item.rarity].color;
  if (item.kind === 'heal') return HEALS[item.type].color;
  if (item.kind === 'grenade') return GRENADES[item.type].color;
  if (item.kind === 'grappler') return '#7dffb0';
  if (item.kind === 'gold') return '#ffc844';
  if (item.kind === 'boon') return BOONS[item.type].color;
  if (item.kind === 'attach') return (ATTACHMENTS[item.type] || {}).colour || '#a8b2bd';
  if (item.kind === 'sprite') return SPRITES[item.spriteId].color;
  if (item.kind === 'token') return '#ffd451';
  if (item.kind === 'relic') return '#ffe066';
  if (item.kind === 'rod') return '#9be84f';
  if (item.kind === 'vaultkey') return '#ffc844';
  if (item.kind === 'ember') return '#ff7a2a';
  if (item.kind === 'shard') return '#c06bff';
  if (item.kind === 'lantern') return '#c06bff';
  return '#c9c9c9';
}
function itemLabel(item) {
  if (!item) return '';
  if (item.kind === 'weapon') return item.name;
  if (item.kind === 'heal') return HEALS[item.type].name;
  if (item.kind === 'grenade') return GRENADES[item.type].name;
  if (item.kind === 'grappler') return 'Grappler';
  if (item.kind === 'ammo') return item.ammoType ? String(item.ammoType).toUpperCase() + ' Ammo' : 'Ammo';
  if (item.kind === 'gold') return 'Gold Bars';
  if (item.kind === 'boon') return BOONS[item.type].name;
  if (item.kind === 'attach') return (ATTACHMENTS[item.type] || {}).name || 'Fitting';
  if (item.kind === 'sprite') return SPRITES[item.spriteId].name + ' Sprite';
  if (item.kind === 'token') return 'Deep Pearl';
  if (item.kind === 'relic') return 'The Relic';
  if (item.kind === 'rod') return 'Fishing Rod';
  if (item.kind === 'vaultkey') return item.name || 'Vault Key';
  if (item.kind === 'ember') return 'Ember Ore';
  if (item.kind === 'shard') return 'Rift Shard';
  if (item.kind === 'lantern') return 'Rift Lantern';
  return 'Item';
}
function itemMeta(item) {
  if (!item) return '';
  if (item.kind === 'weapon') return WEAPONS[item.type].name + (weaponUsesAmmo(item) ? ' · ' + (item.mag || 0) + ' rds' : ' · ∞ cells');
  if (item.kind === 'gold') return item.amount + ' gold bars';
  if (item.kind === 'heal' || item.kind === 'grenade' || item.kind === 'grappler') return 'x' + item.count;
  if (item.kind === 'boon') return 'BOON · ' + BOONS[item.type].desc;
  if (item.kind === 'attach') return 'FITTING · ' + String((ATTACHMENTS[item.type] || {}).slot || '').toUpperCase();
  if (item.kind === 'sprite') return 'SPRITE · ' + SPRITES[item.spriteId].desc;
  if (item.kind === 'token') return 'PICK IT UP TO MAKE TODAY\'S SHOP FREE';
  if (item.kind === 'relic') return 'BANK IT AT AN EXTRACTION SITE';
  if (item.kind === 'rod') return 'FISHING ROD · ' + (item.uses || 0) + ' CASTS';
  if (item.kind === 'vaultkey') return 'UNLOCKS ITS TOWN\'S VAULT';
  if (item.kind === 'ember') return 'EMBER ORE · +' + (item.count || 30) + ' WOOD';
  if (item.kind === 'shard') return 'RIFT SHARD · SPEND AT THE BENCH';
  if (item.kind === 'lantern') return 'RIFT LANTERN · PLANT A TEAR · RETURN TO IT';
  return '';
}
function itemColorHex(item) {
  return parseInt(itemColor(item).slice(1), 16);
}

