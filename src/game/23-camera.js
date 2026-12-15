/* =========================================================================
   CAMERA
   ========================================================================= */
/* Downed crawl + reboot channel */
function updateCrawl(dt) {
  const fx2 = Math.sin(player.yaw), fz2 = Math.cos(player.yaw);
  const rx = -Math.cos(player.yaw), rz = Math.sin(player.yaw);
  let mx = fx2 * input.fwd + rx * input.right;
  let mz = fz2 * input.fwd + rz * input.right;
  const len = Math.hypot(mx, mz);
  if (len > 1) { mx /= len; mz /= len; }
  const k = 1 - Math.exp(-10 * dt);
  player.vel.x += (mx * 1.7 - player.vel.x) * k;
  player.vel.z += (mz * 1.7 - player.vel.z) * k;
  player.pos.x += player.vel.x * dt;
  player.pos.z += player.vel.z * dt;
  resolveCollisions(player.pos, player.pos.y, PLAYER_R, 1.7);
  player.vel.y -= gravityNow() * dt;
  player.pos.y += player.vel.y * dt;
  const g = groundHeightAt(player.pos.x, player.pos.z, player.pos.y);
  if (player.pos.y <= g) { player.pos.y = g; player.vel.y = 0; }
  if (player.rig) {
    player.rig.group.position.copy(player.pos);
    player.rig.group.rotation.y = player.yaw;
    player.rig.group.rotation.x = 1.25;
  }
}

function finishChannel() {
  const c = player.channel;
  player.channel = null;
  if (!c) return;
  if (c.type === 'reboot') rebootMate();
  if (c.type === 'extract') extractSprite();
  if (c.type === 'deep') openDeepChest(c.van);
  if (c.type === 'relic') bankRelic();
  if (c.type === 'vault') openTownVault(c.van);
  if (c.type === 'bench') finishBenchUpgrade(c.van);
}

const DEEP_CHANNEL_TIME = 4.5;

function startChannel(type, van) {
  if (player.channel) return;
  const dur = type === 'extract' ? EXTRACT_TIME
    : type === 'deep' ? DEEP_CHANNEL_TIME
    : type === 'relic' ? RELIC_BANK_TIME
    : type === 'vault' ? VAULT_CHANNEL_TIME
    : type === 'bench' ? BENCH_CHANNEL_TIME : REBOOT_TIME;
  player.channel = { type, van: van || null, start: state.time, end: state.time + dur };
  sfx('reload');
  toast(type === 'extract' ? 'EXTRACTING SPRITE…'
    : type === 'deep' ? 'OPENING A DEEP CHEST…'
    : type === 'relic' ? 'BANKING THE RELIC…'
    : type === 'vault' ? 'OPENING THE VAULT…'
    : type === 'bench' ? 'WORKING THE BENCH…' : 'REBOOTING MATE…', 'sub');
}

/* The sea pays more than the shore: the ordinary table, two vault guns and a
   medallion, all out of the same chest. The medallion makes it a rare chest,
   so the lid grinds open before anything lands. */
function openDeepChest(c) {
  if (!c || c.opened) return;
  const extra = [];
  for (let i = 0; i < 2; i++) extra.push(makeWeapon(lootWeaponType(), R_ASCENDANT));
  extra.push(makeBoon(pick(MEDALLIONS)));
  openChest(c, extra);
}

/* Banking a Sprite is what makes it permanent. Winning with one counts too. */
function extractSprite() {
  if (!player.spriteId) return;
  player.spriteExtracted = true;
  const id = player.spriteId;
  const isNew = !ownsSprite(id);
  profile.sprites = profile.sprites || {};
  if (isNew) profile.sprites[id] = { xp: 0 };
  spriteGainXP(id, isNew ? 120 : 80);
  saveProfile();
  renderBoonList();
  sfx('unlock');
  toast('SPRITE EXTRACTED · ' + SPRITES[id].name.toUpperCase(), 'sub');
}

function interactWithSite(site) {
  if (!site || !player.spriteId || player.spriteExtracted) return;
  startChannel('extract', site);
}

