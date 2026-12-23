/* =========================================================================
   INFINITE SHOWDOWN · INFINITE INVASION
   The Run and the Invasion, after Fortnite: Infinite (Chapter 8, Season 1).

   A Run: win a Battle Royale (or Duos) match and you become an Infinite. The
   Infinite Royale card then offers CONTINUE RUN — which slams you into a match
   that is already at war, with the loadout you just won with — or TAKE A
   BREAK, which parks the Run in the lobby: the Play button becomes CONTINUE
   RUN and the line over it shows your Infinite Level and your personal best
   until you pick the Run back up. The Run is only lost by being eliminated
   (and an Infinite Anchor saves it from that), or by END RUN in the lobby's
   Infinite Royale panel.

   An Infinite Invasion: the match you drop into is already on its way. 30 to
   50 percent of the lobby is still standing, the storm is two or three rings
   in, and up to twelve of the players in it are Infinites (you among them).
   The World Level is the highest Infinite Level of anyone who invaded: it
   decides how good the loot is — the Infinite Vaults open without a key, the
   Infinite Chests roll Infinite Rarity — and every invasion the Run has made
   pays +5 Shield, carried as overshield.

   A normal full Battle Royale or Duos match is invaded too: around halfway
   through the storm's own clock a handful of the bots on the island become
   Infinites — better than every other bot, with Infinite Rarity guns, a full
   shield and overshield — and they slam in from the sky in a column of gold,
   with a gold ring and a shockwave when they land. You get the same gold
   ring where you stand as it lands. The arriving lives are rolled from the
   match seed, so a party's two screens see the same invasion.

   An Infinite Showdown: the rare invasion where every player in the match is
   an Infinite — no cap of twelve, and every survivor stands inside a gold
   circle on the map (in a normal match the bots alone are the Infinites, so
   your own circle is only drawn when you are one).

   The announcer: the arrival, a Showdown, an Infinite elimination and the
   win each have a line spoken in the device's voice and captioned under the
   match — "Infinite arrival, Level ___" (past level ten it is unknown),
   "Infinite Showdown", "Infinite eliminated" and "Infinite Royale!".

   The Infinite Royale track: eliminating an Infinite ends their Run and pays
   one point on the track, whichever playlist you are in and without a Run of
   your own. Every ten points unlocks a reward, up to a hundred: an Infinite
   Anchor at ten, thirty, fifty, seventy and ninety (the gizmo that saves a
   Run through an elimination), a loading screen at twenty, the Rebloomed
   Night Rose outfit at forty, the Broken Demon's Chains at sixty, the
   Infinite Bloom style at eighty and the Radiant Thorns at a hundred. Only
   Infinites count: an ordinary elimination pays nothing.
   ========================================================================= */

/* The constants (INF_*) and the match's own state (invMatch) live in
   01-config.js, with the rest of the config: the boot reads them before this
   file has loaded. What follows are the rules. */

function invMatchReset() {
  invMatch.active = false;
  invMatch.showdown = false;
  invMatch.invader = false;
  invMatch.world = 1;
  invMatch.bonus = 0;
  invMatch.share = 0;
  invMatch.bots = 0;
  invMatch.mid = false;
  invMatch.arrived = false;
  invMatch.arriveAt = 0;
  state.worldLevel = 1;
  state.runLost = 0;
  state.runAnchored = false;
  pendingRunLanding = null;
  infiniteAnnounceReset();
}

/* Battle Royale, Duos and FORTNITE are the Infinite Royale playlists: a Run
   lives there and nowhere else — the same Run, the same Infinite Royale
   transition and the same invasions. Ranked, Reload, the labs and a tournament
   keep their own queues. */
function runPlaylist(mode) {
  const m = mode || state.mode;
  return !state.tourneyId && (m === 'br' || m === 'duos' || m === 'fortnite');
}
function onARun() { return Math.floor(profile.infiniteLevel || 0) > 0; }
function infiniteLevelNow() { return Math.max(1, Math.floor(profile.infiniteLevel || 1)); }
function infiniteBest() { return Math.max(Math.floor(profile.infiniteBest || 0), Math.floor(profile.infiniteLevel || 0)); }
function infiniteKills() { return Math.max(0, Math.min(INF_TRACK_END, Math.floor(profile.infiniteKills || 0))); }
function infiniteAnchors() { return Math.max(0, Math.floor(profile.infiniteAnchors || 0)); }

/* How many Infinites are still standing in this match: you, when this match
   has you as one (a CONTINUE RUN), and every living Infinite bot. */
function infiniteLeft() {
  let n = invMatch.invader && player.alive && !player.out ? 1 : 0;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (b && b.infinite && b.alive && !b.out) n++;
  }
  return n;
}

/* A Showdown's chance at the next invasion: one win in twelve at level one,
   climbing a little with every level the Run holds. */
function infiniteShowdownChance(level) {
  const lvl = level === undefined ? infiniteLevelNow() : level;
  const p = clamp(0.08 + 0.03 * Math.max(0, lvl - 1), 0.08, 0.45);
  // the Mini BR is a quarter the island with the whole lobby on it: a Showdown,
  // which turns every survivor Infinite, is rarer there
  return isFortnite() ? p * 0.5 : p;
}

/* ---------------- the Infinite Royale track ---------------- */
function infiniteClaimedAt(at) {
  return (profile.infiniteClaimed || []).indexOf(at) >= 0;
}

function infiniteNextReward() {
  const kills = infiniteKills();
  for (let i = 0; i < INF_REWARDS.length; i++) {
    if (kills < INF_REWARDS[i].at) return INF_REWARDS[i];
  }
  return null;
}

function infiniteGrantReward(r) {
  if (!profile.infiniteClaimed) profile.infiniteClaimed = [];
  if (profile.infiniteClaimed.indexOf(r.at) < 0) profile.infiniteClaimed.push(r.at);
  if (r.kind === 'anchor') profile.infiniteAnchors = infiniteAnchors() + 1;
  // the outfit goes into the locker: only the track can hand it over
  if (r.kind === 'outfit' && r.skin && profile.owned.indexOf(r.skin) < 0) profile.owned.push(r.skin);
  saveProfile();
  toast('INFINITE ROYALE · ' + r.name + ' UNLOCKED', '');
  showEventBanner('INFINITE ROYALE · ' + r.at + ' ELIMINATIONS', r.name + ' · ' + r.note, GUN_ICONS.token);
  sfx('unlock');
  renderInfinitePanel();
  if (r.kind === 'outfit') renderLocker();
}

function infiniteCheckRewards() {
  const kills = infiniteKills();
  for (let i = 0; i < INF_REWARDS.length; i++) {
    const r = INF_REWARDS[i];
    if (kills >= r.at && !infiniteClaimedAt(r.at)) infiniteGrantReward(r);
  }
}

/* An Infinite is down: their Run ends and the track takes a point. Only an
   Infinite counts — an ordinary elimination pays nothing. */
function infiniteCountElim(b) {
  if (!b || !b.infinite || b.infCounted) return;
  b.infCounted = true;
  b.runEnded = true;
  profile.infiniteKills = Math.min(INF_TRACK_END, infiniteKills() + 1);
  saveProfile();
  toast('INFINITE ELIMINATED · ' + infiniteKills() + '/' + INF_TRACK_END, 'sub');
  infiniteAnnounce('Infinite eliminated');
  infiniteCheckRewards();
  renderInfinitePanel();
}

/* ---------------- the winning loadout ---------------- */
function snapshotLoadout(inv) {
  const out = [];
  for (let i = 0; i < (inv || []).length; i++) {
    const it = inv[i];
    if (!it) { out.push(null); continue; }
    const rec = { kind: it.kind };
    if (it.type !== undefined) rec.type = it.type;
    if (it.rarity !== undefined) rec.rarity = it.rarity;
    if (it.mag !== undefined) rec.mag = it.mag;
    if (it.count !== undefined) rec.count = it.count;
    if (it.spriteId !== undefined) rec.spriteId = it.spriteId;
    if (it.town !== undefined) rec.town = it.town;
    if (it.attach && it.attach.length) rec.attach = it.attach.slice();
    // the Knock Tally's tally rides its gun into the next match of the Run
    if (it.tally) rec.tally = Math.max(0, Math.floor(it.tally));
    out.push(rec);
  }
  return out;
}

function itemFromSnapshot(rec) {
  if (!rec || !rec.kind) return null;
  if (rec.kind === 'weapon') {
    if (!WEAPONS[rec.type]) return null;
    const rar = rec.rarity === undefined ? 0 : rec.rarity;
    const w = WEAPONS[rec.type];
    // a FORTNITE gun arrives as itself, at the rarity it won with
    // (61-fortnite.js); every other gun is made the way it always was
    const it = (w.fnWeapon && typeof makeFnWeapon === 'function')
      ? makeFnWeapon(rec.type, rar)
      : makeWeapon(rec.type, rar);
    // the Knock Tally arrives with its tally, and the magazine it had won is
    // the magazine it arrives with
    if (rec.tally) {
      it.tally = Math.max(0, Math.floor(rec.tally));
      const s = typeof gunStats === 'function' ? gunStats(it) : null;
      if (s) it.mag = s.mag;
    }
    if (rec.attach) it.attach = rec.attach.slice();
    return it;
  }
  if (rec.kind === 'heal') return HEALS[rec.type] ? makeHeal(rec.type, rec.count || 1) : null;
  if (rec.kind === 'grenade') return GRENADES[rec.type] ? makeGrenade(rec.type, rec.count || 1) : null;
  if (rec.kind === 'grappler') return makeGrappler();
  if (rec.kind === 'attach') return ATTACHMENTS[rec.type] ? makeAttachment(rec.type) : null;
  if (rec.kind === 'boon') return BOONS[rec.type] ? makeBoon(rec.type) : null;
  if (rec.kind === 'sprite') return SPRITES[rec.spriteId] ? makeSpritePod(rec.spriteId) : null;
  if (rec.kind === 'vaultkey') return makeVaultKey(rec.town);
  if (rec.kind === 'token') return makeToken();
  if (rec.kind === 'gold') return makeGold(rec.amount);
  return null;
}

/* The loadout the last win was taken with, rebuilt for the invasion: the guns
   keep the rarity (and the fittings) they won with, a gun the magazine it
   carried, a heal its count. Null when the Run has no loadout on file. */
function runLoadoutForInvasion() {
  const snap = profile.infiniteLoadout;
  if (!snap || !snap.length) return null;
  const out = [null, null, null, null, null];
  let any = false;
  for (let i = 0; i < snap.length && i < out.length; i++) {
    out[i] = itemFromSnapshot(snap[i]);
    if (out[i]) any = true;
  }
  return any ? out : null;
}

/* ---------------- the Run ---------------- */
/* A win in a Battle Royale or Duos playlist: the Run climbs one Infinite
   Level, the record notes it, and the loadout the win was taken with is kept
   for the invasion. */
function infiniteWinRun() {
  profile.infiniteLevel = Math.max(0, Math.floor(profile.infiniteLevel || 0)) + 1;
  profile.infiniteBest = Math.max(infiniteBest(), profile.infiniteLevel);
  profile.infiniteLoadout = snapshotLoadout(player.inv || []);
  saveProfile();
  renderInfinitePanel();
  infiniteAnnounce('Infinite Royale!');
}

/* The Run is lost: an Infinite Anchor spends itself and saves it — the level,
   the record and the loadout all stay — and with no Anchor the Run ends with
   the body. Called where the body is truly out (after the Gulag, after every
   respawn the match has). */
function infiniteLoseRun() {
  if (!onARun() || !runPlaylist()) return false;
  // the match ends once: a card already written with the Run's ending stays
  if (state.runLost || state.runAnchored) return false;
  if (infiniteAnchors() > 0) {
    profile.infiniteAnchors = infiniteAnchors() - 1;
    saveProfile();
    const left = profile.infiniteAnchors;
    state.runAnchored = true;
    toast('INFINITE ANCHOR · YOUR RUN IS SAVED', '');
    setTimeout(() => toast('INFINITE LEVEL ' + profile.infiniteLevel +
      ' · ' + left + ' ANCHOR' + (left === 1 ? '' : 'S') + ' LEFT', 'sub'), 1400);
    showEventBanner('INFINITE ANCHOR', 'YOUR RUN IS SAVED · INFINITE LEVEL ' + profile.infiniteLevel, GUN_ICONS.token);
    sfx('unlock');
    renderInfinitePanel();
    return true;
  }
  const lost = Math.max(1, Math.floor(profile.infiniteLevel || 0));
  state.runLost = lost;
  profile.infiniteLevel = 0;
  profile.infiniteLoadout = null;
  saveProfile();
  toast('RUN ENDED · INFINITE LEVEL ' + lost, 'sub');
  renderInfinitePanel();
  return false;
}

/* END RUN in the lobby: the Run is put down on purpose, the record stays. */
function infiniteAbandonRun() {
  if (!onARun()) return;
  const lost = Math.floor(profile.infiniteLevel || 0);
  profile.infiniteLevel = 0;
  profile.infiniteLoadout = null;
  saveProfile();
  toast('RUN ENDED · INFINITE LEVEL ' + lost + ' · BEST ' + infiniteBest(), 'sub');
  sfx('switch');
  renderParty();
  renderInfinitePanel();
}

/* ---------------- the Infinite Invasion ---------------- */
/* One bot in the match is an Infinite: they bring the gun that only an
   Infinite Vault holds, and the Shield their own Run has carried — +5 for
   every invasion they made. */
function infiniteMakeBot(b, rnd, rpick) {
  if (!b) return;
  const r = rnd || Math.random;
  b.infinite = true;
  b.runEnded = false;
  b.infCounted = false;
  b.infArriving = false;
  // their own Infinite Level sits at or under the World Level: the World Level
  // is the highest of everyone who invaded this match
  const lvl = Math.max(1, Math.min(invMatch.world, 1 + Math.floor(r() * invMatch.world)));
  b.infLevel = lvl;
  b.shield = 100;
  b.overshield = Math.min(300, 50 + INF_SHIELD_STEP * Math.max(0, lvl));
  // an Infinite is the best fighter on the island: no other bot aims sharper
  // (and on the Mini BR a little less sharp than on the chapter's island)
  b.skill = isFortnite() ? 0.86 : 0.99;
  // an Infinite Rarity gun: the top tier of the season, out of the live pool —
  // FORTNITE's own Infinites carry its own guns at its own Infinite rung
  if (!isOG() && !isGunGame()) {
    let w = null;
    if (isFortnite()) {
      // Fortnite's guns alone, off the same bag every FORTNITE bot draws from
      const fnPool = typeof fnBotPool === 'function'
        ? fnBotPool()
        : FN_CHEST_BAG.filter((e) => !WEAPONS[e[0]].melee).map((e) => e[0]);
      if (fnPool.length) {
        const type = rpick ? rpick(fnPool) : fnPool[Math.floor(r() * fnPool.length)];
        w = makeFnWeapon(type, R_INFINITE);
      }
    } else {
      const pool = lootPoolForMode().filter((t) => !WEAPONS[t].melee && WEAPONS[t].fixedRarity === undefined);
      if (pool.length) {
        const type = rpick ? rpick(pool) : pool[Math.floor(r() * pool.length)];
        w = makeWeapon(type, R_INFINITE);
      }
    }
    if (w) {
      b.weapon = w;
      b.mag = w.mag;
      b.loadout = [w];
      b.activeSlot = 0;
      if (b.rig && !state.remoteJoin) setRigWeapon(b.rig, w.type);
    }
  }
}

/* The Infinite Invasion itself: the match you slam into when a Run continues.
   Every draw comes from the match seed, so a party's two screens see the same
   match — the same survivors, the same Infinites, the same World Level. */
function infiniteInvasionJoin(ax, az, rr) {
  const rnd = rr || mulberry32((state.matchSeed >>> 0) ^ 0x51f1a7);
  const rpick = (arr) => (arr.length ? arr[Math.floor(rnd() * arr.length)] : null);
  const level = infiniteLevelNow();
  // the mate (and a party friend) is not one of the lobby's fighters: they
  // land beside you, on your team, and are never counted as an Infinite
  const live = bots.filter((b) => b && !b.boss && !b.hench && !b.mate && !b.remote);
  // 30 to 50 percent of the lobby is still standing when the invasion lands
  const share = INF_SHARE_MIN + rnd() * (INF_SHARE_MAX - INF_SHARE_MIN);
  const keep = Math.max(3, Math.min(live.length, Math.round(live.length * share)));
  // the storm has already moved: two rings in when half are still in it,
  // three as it gets down toward thirty
  const phase = share > 0.42 ? 2 : 3;
  // the circle starts where this island's storm starts: the Mini BR's first
  // ring is its own size
  let sr = mapTheme() === 'mini' ? MINI_R + 60 : 300;
  for (let i = 0; i < phase; i++) sr *= STORM_PHASES[i].radius;

  invMatch.active = true;
  invMatch.showdown = rnd() < infiniteShowdownChance(level);
  invMatch.invader = true;
  invMatch.world = clamp(level, 1, INF_WORLD_MAX);
  invMatch.share = share;
  invMatch.bonus = INF_SHIELD_STEP * Math.max(0, Math.min(INF_SHIELD_CAP, level));
  invMatch.mid = false;
  invMatch.arrived = true;
  invMatch.arriveAt = 0;
  state.worldLevel = invMatch.world;

  if (!noStorm()) {
    storm.active = true;
    storm.phase = phase;
    storm.state = 'waiting';
    storm.radius = sr;
    storm.startRadius = sr;
    storm.targetRadius = sr;
    storm.center = { x: ax, z: az };
    storm.startCenter = { x: ax, z: az };
    storm.targetCenter = { x: ax, z: az };
    storm.timer = 10 * stormScale();
    storm.shrinkTotal = (STORM_PHASES[phase] ? STORM_PHASES[phase].shrink : 18) * stormScale();
    storm.dps = STORM_PHASES[phase] ? STORM_PHASES[phase].dps : 3;
    storm.pulled = false;
  }

  // who is still standing: a seeded shuffle, so both screens pick the same
  const order = [];
  for (let i = 0; i < live.length; i++) order.push(i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = order[i]; order[i] = order[j]; order[j] = t;
  }
  const survivor = {};
  for (let i = 0; i < keep; i++) survivor[order[i]] = true;
  // the Infinites: a Showdown has no cap — every survivor is one; an invasion
  // brings at most twelve into the match, the invader among them — and on the
  // Mini BR only a few, so the island is not wall to wall with them
  let infCount = 0;
  if (invMatch.showdown) infCount = keep;
  else {
    const cap = isFortnite() ? FN_BOT_INFINITES : INF_MAX_INVADERS - 1;
    infCount = Math.min(cap, keep, Math.max(1, Math.round(keep * (0.2 + rnd() * 0.35))));
  }
  const isInf = {};
  for (let i = 0; i < infCount; i++) isInf[order[i]] = true;
  invMatch.bots = infCount;

  for (let i = 0; i < live.length; i++) {
    const b = live[i];
    b.infinite = false;
    b.infCounted = false;
    if (survivor[i]) {
      b.dropping = false;
      b.out = false;
      b.alive = true;
      b.knocked = false;
      b.hp = 60 + rnd() * 40;
      b.shield = rnd() < 0.5 ? 50 : 0;
      b.overshield = 25;
      // dug in around the landing point, inside the storm circle
      const ba = rnd() * TAU;
      const br = Math.sqrt(rnd()) * Math.max(8, storm.active ? storm.radius * 0.8 : 90);
      const bx = ax + Math.cos(ba) * br;
      const bz = az + Math.sin(ba) * br;
      b.pos.set(bx, Math.max(terrainHeight(bx, bz), TERRAIN_FLOOR) + 0.12, bz);
      b.vel.set(0, 0, 0);
      b.goal = null;
      b.target = null;
      if (b.rig) {
        b.rig.group.visible = true;
        b.rig.group.position.copy(b.pos);
      }
      if (isInf[i]) infiniteMakeBot(b, rnd, rpick);
    } else {
      b.alive = false;
      b.out = true;
      b.dropping = false;
      b.knocked = false;
      if (b.rig) b.rig.group.visible = false;
    }
  }
  state.alive = bots.filter((b) => !b.boss && !b.hench && b.alive && !b.out).length + 1;

  // the mate in Duos (a bot mate, or a party friend's body) lands beside you
  for (let i = 0; i < bots.length; i++) {
    const m = bots[i];
    if (!m || !(m.mate || m.remote)) continue;
    m.dropping = false;
    m.out = false;
    m.alive = true;
    m.knocked = false;
    m.infinite = false;
    if (!m.remote) m.hp = Math.max(m.hp || 80, 80);
    const mx = ax + rand(-6, 6);
    const mz = az + rand(-6, 6);
    m.pos.set(mx, Math.max(terrainHeight(mx, mz), TERRAIN_FLOOR) + 0.12, mz);
    m.vel.set(0, 0, 0);
    if (m.rig && !m.remote) {
      m.rig.group.visible = true;
      m.rig.group.position.copy(m.pos);
    }
  }

  // the loadout the last win was taken with arrives loaded for the invasion
  const kit = runLoadoutForInvasion();
  if (kit) {
    player.inv = kit;
    let slot = 0;
    for (let i = 0; i < kit.length; i++) if (kit[i] && kit[i].kind === 'weapon') { slot = i; break; }
    player.slot = slot;
    const held = kit[slot] && kit[slot].kind === 'weapon' ? kit[slot].type : defaultStartWeapon();
    player.ammo = ammoKit(held);
    for (let i = 0; i < kit.length; i++) {
      const it = kit[i];
      if (!it || it.kind !== 'weapon') continue;
      const am = WEAPONS[it.type].ammo;
      player.ammo[am] = Math.max(player.ammo[am] || 0, 150);
    }
    if (player.rig) setRigWeapon(player.rig, held);
  } else if (isFortnite()) {
    // FORTNITE's own kit for a Run carried in without a loadout on file:
    // Fortnite's guns and its own heals (61-fortnite.js)
    const fnKit = typeof fnRunKit === 'function' ? fnRunKit() : null;
    if (fnKit && fnKit[0]) {
      player.inv = fnKit;
      player.slot = 0;
      const held = fnKit[0].type;
      player.ammo = ammoKit(held);
      for (let i = 0; i < fnKit.length; i++) {
        const it = fnKit[i];
        if (!it || it.kind !== 'weapon') continue;
        const am = WEAPONS[it.type].ammo;
        player.ammo[am] = Math.max(player.ammo[am] || 0, 150);
      }
      if (player.rig) setRigWeapon(player.rig, held);
    }
  } else {
    // a Run carried in from an older build has no loadout on file: a workable
    // kit, the same two guns and heals every run dropped with
    const pool = lootPoolForMode();
    const g1 = rpick(pool) || 'pistol';
    const rest = pool.filter((t) => t !== g1);
    const g2 = rest.length ? rpick(rest) : g1;
    player.inv = [
      makeWeapon(g1, 2), makeWeapon(g2, 1),
      makeHeal('shield', 2), makeHeal('mini', 3), makeHeal('bandage', 2),
    ];
    player.slot = 0;
    player.ammo = ammoKit(g1);
    player.ammo[WEAPONS[g1].ammo] = 150;
    player.ammo[WEAPONS[g2].ammo] = Math.max(player.ammo[WEAPONS[g2].ammo] || 0, 120);
    if (player.rig) setRigWeapon(player.rig, g1);
  }
  refreshHotbar();

  // every invasion the Run has made pays +5 Shield, carried as overshield —
  // over whatever the body already wears, never under it
  player.shield = 100;
  player.maxOvershield = Math.max(player.maxOvershield || 50, 50 + invMatch.bonus);
  player.overshield = player.maxOvershield;
  player.hp = player.maxHp;
  player.pocketCd = 0;

  // the arrival: the gold column, the ring and the sparks, on you and the spot
  infiniteArrivalFX(player.pos, { scale: 1.2, player: true });

  if (invMatch.showdown) {
    toast('INFINITE SHOWDOWN · WORLD LEVEL ' + invMatch.world, '');
    setTimeout(() => toast('EVERY PLAYER IN THIS MATCH IS AN INFINITE · ' + infiniteLeft() + ' LEFT', 'sub'), 1200);
    showEventBanner('INFINITE SHOWDOWN', 'EVERY PLAYER IN THIS MATCH IS AN INFINITE', GUN_ICONS.token);
  } else {
    toast('INFINITE INVASION · WORLD LEVEL ' + invMatch.world, '');
    setTimeout(() => toast('INFINITE LEVEL ' + level + ' · ' + infiniteLeft() +
      ' INFINITES LEFT · +' + invMatch.bonus + ' SHIELD', 'sub'), 1200);
  }
  // the announcer: the arrival (your own Infinite Level past ten is unknown)
  // and, when it is one, the Showdown
  infiniteAnnounce(invMatch.showdown
    ? [infiniteArrivalLine(Math.max(level, invMatch.world)), 'Infinite Showdown']
    : infiniteArrivalLine(Math.max(level, invMatch.world)));
  renderInfinitePanel();
}

/* ---------------- the invasion halfway through a normal match ---------------- */
/* Every normal full Battle Royale, Duos or FORTNITE match is invaded halfway
   through the storm's own clock: the clock is the whole of STORM_PHASES at
   this match's scale, so the invasion lands at half of it whichever modifier
   is on. */
function infinitePlanMidInvasion() {
  if (invMatch.active) return;
  if (!runPlaylist() || noStorm()) return;
  if (state.mode !== 'br' && state.mode !== 'duos' && state.mode !== 'fortnite') return;
  let total = 0;
  for (let i = 0; i < STORM_PHASES.length; i++) total += STORM_PHASES[i].wait + STORM_PHASES[i].shrink;
  total *= stormScale();
  invMatch.mid = true;
  invMatch.arrived = false;
  invMatch.arriveAt = total * 0.5;
}

/* Every frame: the moment the halfway mark is reached, the invasion lands. */
function updateInfiniteInvasion() {
  if (!invMatch.mid || invMatch.arrived || invMatch.active) return;
  if (state.ended || !player.alive || player.out) return;
  if (state.phase !== 'play' && state.phase !== 'drop') return;
  if (state.time < invMatch.arriveAt) return;
  infiniteMidInvasion();
}

/* The announcement line: "Infinite arrival, Level ___", with the level
   unknown past ten (the run's own top tier). */
function infiniteArrivalLine(level) {
  const n = Math.floor(Number(level));
  return 'Infinite arrival, Level ' + (isFinite(n) && n <= 10 ? String(Math.max(0, n)) : 'unknown');
}

/* A gold column and shockwave where an Infinite comes in. The beam stands
   before the body lands, the ring rolls out flat on the ground, the sparks
   climb — and a body close enough feels the shake. */
function infiniteArrivalFX(pos, opts) {
  opts = opts || {};
  const scale = opts.scale === undefined ? 1 : opts.scale;
  if (!pos || !fxGroup) return;
  const p = pos.clone();
  p.y = Math.max(terrainHeight(p.x, p.z), TERRAIN_FLOOR) + 0.08;

  // the column: a tall gold shaft, a white-hot core inside it
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9 * scale, 0.7 * scale, 76, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xffc844, transparent: true, opacity: 0.9, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  beam.position.set(p.x, p.y + 38, p.z);
  fxGroup.add(beam);
  fx.push({ mesh: beam, life: 1.05, max: 1.05 });
  const core = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5 * scale, 0.22 * scale, 76, 10, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfff3c4, transparent: true, opacity: 0.9, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, depthWrite: false,
    })
  );
  core.position.set(p.x, p.y + 38, p.z);
  fxGroup.add(core);
  fx.push({ mesh: core, life: 0.8, max: 0.8 });

  // the ring on the ground, rolling outward
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.85 * scale, 1.35 * scale, 44),
    new THREE.MeshBasicMaterial({
      color: 0xffc844, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.copy(p).setY(p.y + 0.06);
  fxGroup.add(ring);
  fx.push({ mesh: ring, life: 0.9, max: 0.9, grow: 30 * scale, flat: true });
  // a second ring a beat later, lighter and wider
  setTimeout(() => {
    if (!fxGroup) return;
    const r2 = new THREE.Mesh(
      new THREE.RingGeometry(0.7 * scale, 1.0 * scale, 40),
      new THREE.MeshBasicMaterial({
        color: 0xffe08a, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false,
      })
    );
    r2.rotation.x = -Math.PI / 2;
    r2.position.copy(p).setY(p.y + 0.1);
    fxGroup.add(r2);
    fx.push({ mesh: r2, life: 1.0, max: 1.0, grow: 44 * scale, flat: true });
  }, 140);

  // the flash at the heart of it
  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(1.1 * scale, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0xfff7d6, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending,
    })
  );
  flash.position.set(p.x, p.y + 1.0, p.z);
  fxGroup.add(flash);
  fx.push({ mesh: flash, life: 0.35, max: 0.35, grow: 5.5 });

  // the sparks climbing around the column
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * TAU;
    const rr = (0.6 + Math.random() * 2.4) * scale;
    const spark = new THREE.Mesh(
      new THREE.SphereGeometry(0.09 + Math.random() * 0.09, 5, 4),
      new THREE.MeshBasicMaterial({ color: 0xffd05a, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    spark.position.set(p.x + Math.cos(a) * rr, p.y + 0.5 + Math.random() * 5.5, p.z + Math.sin(a) * rr);
    fxGroup.add(spark);
    fx.push({ mesh: spark, life: 0.75 + Math.random() * 0.6, max: 1.35, rise: 5.5 + Math.random() * 6 });
  }

  // the body inside the ring feels it, and so does the player watching
  const dist = player && player.pos ? player.pos.distanceTo(p) : 999;
  if (opts.player) shake(0.42);
  else if (dist < 48) shake(Math.max(0.12, 0.3 * (48 - dist) / 48));
  if (opts.player) sfx('infarrive');
  else sfxPanned('infarrive', p);
}

/* A bot that is one of the arriving Infinites: it comes down from the sky over
   the spot it left, and a thin column of gold falls with it. The landing is
   the loud part, in updateBot(). */
function infiniteBotArrive(b) {
  if (!b) return;
  const ground = Math.max(terrainHeight(b.pos.x, b.pos.z), TERRAIN_FLOOR);
  b.pos.y = ground + 64 + Math.random() * 16;
  b.vel.set(0, -10, 0);
  b.dropping = true;
  b.knocked = false;
  b.out = false;
  b.alive = true;
  b.infArriving = true;
  b.goal = null;
  b.target = null;
  if (b.rig) {
    b.rig.group.visible = true;
    b.rig.group.position.copy(b.pos);
  }
  // the sky column marks where the body is coming down
  if (fxGroup) {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.8, 0.3, 50, 10, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xffc844, transparent: true, opacity: 0.75, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, depthWrite: false,
      })
    );
    beam.position.set(b.pos.x, ground + 25, b.pos.z);
    fxGroup.add(beam);
    fx.push({ mesh: beam, life: 1.6, max: 1.6 });
  }
}

/* The invasion itself: a handful of the bots still standing become Infinites
   — or all of them in a Showdown — and slam down from the sky. The draw is
   the match's own seeded stream, so a party's two screens agree on how many
   arrive and on which ones they are. */
function infiniteMidInvasion() {
  if (!invMatch.mid || invMatch.arrived) return;
  invMatch.arrived = true;
  invMatch.mid = false;

  const rnd = mulberry32((state.matchSeed >>> 0) ^ 0x51f1a7);
  const level = clamp(infiniteLevelNow(), 1, INF_WORLD_MAX);
  const live = [];
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b || b.boss || b.hench || b.mate || b.remote) continue;
    if (!b.alive || b.out || b.dropping || b.boat || b.knocked) continue;
    live.push(i);
  }
  if (!live.length) return;

  const showdown = rnd() < infiniteShowdownChance(level);
  const order = live.slice();
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const t = order[i]; order[i] = order[j]; order[j] = t;
  }
  // a Showdown turns every survivor Infinite; an invasion at most twelve, and
  // on the Mini BR only a few (FN_BOT_INFINITES) so the island stays playable
  const cap = showdown ? order.length : (isFortnite() ? FN_BOT_INFINITES : INF_MAX_INVADERS);
  const count = showdown ? order.length
    : Math.max(1, Math.min(order.length, cap,
      Math.round(order.length * (0.25 + rnd() * 0.2))));

  invMatch.active = true;
  invMatch.showdown = showdown;
  invMatch.invader = false;
  invMatch.world = level;
  invMatch.bonus = 0;
  invMatch.share = count / Math.max(1, bots.length);
  invMatch.bots = count;
  state.worldLevel = invMatch.world;

  let topLevel = 1;
  for (let k = 0; k < count; k++) {
    const b = bots[order[k]];
    if (!b) continue;
    infiniteMakeBot(b, rnd, null);
    // an arriving Infinite is the sharpest of the lot and at the World Level
    b.infLevel = invMatch.world;
    b.shield = 100;
    b.overshield = Math.min(300, 50 + INF_SHIELD_STEP * invMatch.world);
    b.hp = Math.max(b.hp || 100, 100);
    infiniteBotArrive(b);
    if (b.infLevel > topLevel) topLevel = b.infLevel;
  }

  // the user's own arrival: a gold ring where you stand as the invasion lands
  if (player && player.alive && !player.out) {
    infiniteArrivalFX(player.pos, { scale: 0.85, player: true });
  }

  const announceLevel = Math.max(topLevel, infiniteLevelNow());
  if (invMatch.showdown) {
    toast('INFINITE SHOWDOWN · WORLD LEVEL ' + invMatch.world, '');
    setTimeout(() => toast('EVERY INFINITE ON THE ISLAND IS ONE OF THEM · ' + infiniteLeft() + ' LEFT', 'sub'), 1200);
    showEventBanner('INFINITE SHOWDOWN', 'EVERY INFINITE ON THE ISLAND IS ONE OF THEM', GUN_ICONS.token);
  } else {
    toast('INFINITE INVASION · WORLD LEVEL ' + invMatch.world, '');
    setTimeout(() => toast(infiniteLeft() + ' INFINITES LEFT · BETTER THAN EVERY OTHER BOT', 'sub'), 1200);
    showEventBanner('INFINITE INVASION', 'INFINITE ARRIVAL · LEVEL ' + (announceLevel > 10 ? 'UNKNOWN' : String(announceLevel)), GUN_ICONS.token);
  }
  infiniteAnnounce(showdown
    ? [infiniteArrivalLine(announceLevel), 'Infinite Showdown']
    : infiniteArrivalLine(announceLevel));
  const badge = document.getElementById('modeBadge');
  if (badge) badge.innerHTML = badgeText();
  renderInfinitePanel();
}

/* Where a lobby CONTINUE RUN lands: on the chapter's island 70 to 180 m out,
   and on the Mini BR 10 to 65 m out, so the slam is always on the island. */
function runLandingRadius(rr) {
  const s = Math.sqrt(rr());
  return isFortnite() ? 10 + s * 55 : 70 + s * 110;
}

/* The lobby's CONTINUE RUN: the same slam the Infinite Royale card makes,
   only without the climb into space. Where it lands comes from the match seed,
   so a party's two screens land on the same spot. */
function startLobbyRun() {
  if (!runPlaylist() || !onARun()) { startMatch(); return; }
  const seed = state.netSetup && state.netSetup.seed
    ? (state.netSetup.seed >>> 0)
    : ((Math.random() * 0x7fffffff) | 0);
  const rr = mulberry32(seed ^ 0x6d2b79f5);
  const a = rr() * TAU;
  const r = runLandingRadius(rr);
  startInfiniteRunMatch(Math.cos(a) * r, Math.sin(a) * r);
}

function deployLobbyRun() {
  showMatchfinder(() => {
    if (!assets.ready) {
      pendingStart = true;
      const seed = (Math.random() * 0x7fffffff) | 0;
      const rr = mulberry32(seed ^ 0x6d2b79f5);
      const a = rr() * TAU;
      const r = runLandingRadius(rr);
      pendingRunLanding = { x: Math.cos(a) * r, z: Math.sin(a) * r };
      showLoading();
      return;
    }
    startLobbyRun();
  });
}

/* Called by the boot when the assets land after a pending start: a pending
   CONTINUE RUN drops into its invasion rather than into a fresh lobby. */
function startPendingMatch() {
  if (pendingRunLanding) {
    const p = pendingRunLanding;
    pendingRunLanding = null;
    startInfiniteRunMatch(p.x, p.z);
    return;
  }
  startMatch();
}

/* ---------------- the loot of an invasion ---------------- */
/* An Infinite Rarity gun: the top tier of the season, which no ordinary roll
   and no ordinary chest can hand over. */
function infiniteRarityWeapon() {
  // FORTNITE's Infinite is its own rung: a Fortnite gun off its chest bag at
  // the top of Fortnite's ladder, never the chapter's guns and never the Edge
  if (isFortnite()) {
    const fnPool = typeof fnBotPool === 'function'
      ? fnBotPool()
      : FN_CHEST_BAG.filter((e) => !WEAPONS[e[0]].melee).map((e) => e[0]);
    if (fnPool.length) return makeFnWeapon(pick(fnPool), R_INFINITE);
    return makeFnWeapon('fn_striker', R_INFINITE);
  }
  // a gun that pins its own rarity (the Minigun) can never come out Infinite,
  // so the roll skips those, and a melee gun is never an Infinite weapon
  const pool = lootPoolForMode().filter((t) => !WEAPONS[t].melee && WEAPONS[t].fixedRarity === undefined);
  if (runGunOpen()) return makeWeapon('infinite', R_INFINITE);
  if (pool.length) return makeWeapon(pick(pool), R_INFINITE);
  return makeWeapon('infinite', R_INFINITE);
}

function runGunOpen() {
  return !isOG() && !isGunGame() && WEAPONS.infinite && infiniteLevelNow() > INFINITE_LEVEL;
}

/* The chance a chest in an invasion is an Infinite Chest: the World Level
   decides how often one turns up. */
function infiniteChestChance() {
  if (!invMatch.active || isOG()) return 0;
  return clamp(0.04 + invMatch.world * 0.02, 0.04, 0.25);
}

/* ---------------- the maps ---------------- */
/* The count that sits on the map beside the storm's: how many Infinites are
   left, and the World Level they brought in. */
function drawInfiniteCountOn(ctx, x, y, k) {
  if (!invMatch.active) return;
  const left = infiniteLeft();
  const txt = left + ' INFINITE' + (left === 1 ? '' : 'S') + ' LEFT' +
    (invMatch.showdown ? ' · SHOWDOWN' : ' · WL ' + invMatch.world);
  ctx.save();
  ctx.font = '800 ' + (k > 1.2 ? 14 : 10) + 'px Archivo, Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = k > 1.2 ? 4 : 3;
  ctx.strokeStyle = 'rgba(3,9,12,.9)';
  ctx.strokeText(txt, x, y);
  ctx.fillStyle = INF_GOLD;
  ctx.fillText(txt, x, y);
  ctx.restore();
}

/* Each Infinite in an invasion has their radius marked on the map: a gold
   circle around where they stand, so the map says where to hunt or where to
   stay clear of. The circle is an area, not a pin: the exact spot is not
   shown, and your own circle is drawn with them. */
function drawInfiniteMarks(ctx, toXY, pxPerM, k) {
  if (!invMatch.active) return;
  ctx.save();
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b || !b.infinite || !b.alive || b.out) continue;
    const [ix, iy] = toXY(b.pos.x, b.pos.z);
    ctx.beginPath();
    ctx.arc(ix, iy, 15 * k, 0, TAU);
    ctx.fillStyle = 'rgba(255,200,68,.16)';
    ctx.fill();
    ctx.strokeStyle = INF_GOLD;
    ctx.lineWidth = 1.8 * k;
    ctx.stroke();
  }
  if (invMatch.invader && player.alive && !player.out) {
    const [px, py] = toXY(player.pos.x, player.pos.z);
    ctx.beginPath();
    ctx.arc(px, py, 15 * k, 0, TAU);
    ctx.strokeStyle = INF_GOLD;
    ctx.lineWidth = 1.8 * k;
    ctx.stroke();
  }
  ctx.restore();
}

/* ---------------- the lobby's Infinite Royale panel ---------------- */
function renderInfinitePanel() {
  const lvl = Math.max(0, Math.floor(profile.infiniteLevel || 0));
  const best = infiniteBest();
  const kills = infiniteKills();
  const anchors = infiniteAnchors();
  // the hero's tag names the Run
  const inf = document.getElementById('infLevelTag');
  if (inf) {
    inf.textContent = 'INFINITE LEVEL ' + lvl + ' · BEST ' + best;
    inf.classList.toggle('hide', lvl <= 0);
  }
  const set = (id, txt) => {
    const el = document.getElementById(id);
    if (el && el.textContent !== txt) el.textContent = txt;
  };
  set('infLvl', lvl > 0 ? String(lvl) : '—');
  set('infBest', String(best));
  set('infKills', kills + ' / ' + INF_TRACK_END);
  set('infAnchors', String(anchors));
  // the lobby's own readout, top right: the orb of Infinite Level and the
  // bevelled personal-best chip under it
  set('fnOrbLvl', String(lvl));
  set('fnBestLvl', String(best));
  const fill = document.getElementById('infFill');
  if (fill) fill.style.width = clamp(kills / INF_TRACK_END, 0, 1) * 100 + '%';
  const next = infiniteNextReward();
  set('infNext', next
    ? 'NEXT · ' + next.name + ' AT ' + next.at + ' (' + Math.max(0, next.at - kills) + ' TO GO)'
    : 'ALL TEN REWARDS UNLOCKED');
  const endBtn = document.getElementById('infEndBtn');
  if (endBtn) endBtn.classList.toggle('hide', lvl <= 0);
  // the dock: CONTINUE RUN on a Run, and the line over it names the Run
  const btn = document.getElementById('playBtn');
  if (btn && !partyInParty() && (btn.textContent === 'DEPLOY' || btn.textContent === 'CONTINUE RUN')) {
    btn.textContent = lvl > 0 && runPlaylist() ? 'CONTINUE RUN' : 'DEPLOY';
  }
  const sub = document.getElementById('queueSub');
  if (sub && runPlaylist()) {
    if (lvl > 0) {
      sub.textContent = 'INFINITE LEVEL ' + lvl + ' · PERSONAL BEST ' + best + ' · INVADE A LIVE MATCH';
      sub.dataset.inf = '1';
    } else if (sub.dataset.inf === '1') {
      sub.textContent = modeDef().desc;
      delete sub.dataset.inf;
    }
  }
}

const infEndEl = document.getElementById('infEndBtn');
if (infEndEl) infEndEl.addEventListener('click', () => { audioInit(); infiniteAbandonRun(); });

/* ---------------- the Run's card at the end of a match ----------------
   The Run has a card of its own over everything the moment a match ends, so
   the counter is never something to go looking for:

   - WIN in a Battle Royale or Duos playlist: the Infinite Level rolls up one.
     The orb fills gold, the number counts from the level it was to the level
     it is now on an ease-out, and it lands with a pop. A new record says so.
   - LOSE on a Run with no Infinite Anchor to spend: the Run shatters. The
     number cracks in two, the two halves fall away, the shards scatter, the
     card shakes and the flash goes red, and it says what the level was.
   - An Infinite Anchor that saves the Run shows the same card in gold: the
     level stands still and the card counts the Anchors left.

   The card is self-timing — it leaves on its own — so nothing has to close
   it, and a match that ends any other way (a tournament, Reload, Ranked, the
   OG island) never sees it. */
let infEndTimers = [];

function infEndHide() {
  for (let i = 0; i < infEndTimers.length; i++) clearTimeout(infEndTimers[i]);
  infEndTimers = [];
  const el = document.getElementById('infEnd');
  if (!el) return;
  el.classList.add('hide');
  el.classList.remove('win', 'lose', 'saved', 'leaving');
}

/* The shards of the break: a ring of glass triangles under the orb, each one
   thrown its own way by the two properties the keyframes read. */
function infEndShards() {
  const host = document.getElementById('ieShards');
  if (!host) return;
  host.innerHTML = '';
  if (!(typeof UX_MOTION === 'function' && UX_MOTION())) return;
  for (let i = 0; i < 22; i++) {
    const s = document.createElement('i');
    s.className = 'ieShard';
    const a = (i / 22) * TAU + Math.random() * 0.5;
    const d = 90 + Math.random() * 210;
    s.style.setProperty('--dx', (Math.cos(a) * d).toFixed(0) + 'px');
    s.style.setProperty('--dy', (Math.sin(a) * d + 70).toFixed(0) + 'px');
    s.style.setProperty('--rot', ((Math.random() - 0.5) * 900).toFixed(0) + 'deg');
    s.style.animationDelay = (0.16 + Math.random() * 0.18).toFixed(2) + 's';
    s.style.width = (9 + Math.random() * 13).toFixed(0) + 'px';
    s.style.height = (11 + Math.random() * 16).toFixed(0) + 'px';
    host.appendChild(s);
  }
}

/* kind is 'win', 'lose' or 'saved'. from and to are the Infinite Level
   before and after the match (a loss sends only the level that was lost). */
function showInfiniteEnd(kind, from, to, opts) {
  const el = document.getElementById('infEnd');
  if (!el) return;
  infEndHide();
  const o = opts || {};
  const best = infiniteBest();
  const was = Math.max(0, Math.floor(from || 0));
  const now = Math.max(0, Math.floor(to || 0));
  const lost = Math.max(1, was);

  const kicker = document.getElementById('ieKicker');
  const title = document.getElementById('ieTitle');
  const sub = document.getElementById('ieSub');
  const lvl = document.getElementById('ieLvl');
  const halfL = document.getElementById('ieHalfL');
  const halfR = document.getElementById('ieHalfR');
  const shown = kind === 'lose' ? String(lost) : String(now);
  if (lvl) { lvl.textContent = shown; if (lvl.classList) lvl.classList.remove('pop'); }
  if (halfL) halfL.textContent = shown;
  if (halfR) halfR.textContent = shown;
  infEndShards();

  if (kind === 'lose') {
    if (kicker) kicker.textContent = 'INFINITE RUN ENDED';
    if (title) title.textContent = 'RUN SHATTERED';
    if (sub) sub.textContent = 'WAS INFINITE LEVEL ' + lost + ' · BEST ' + best + ' · THE RUN IS OVER';
    sfx('shatter');
  } else if (kind === 'saved') {
    const left = infiniteAnchors();
    if (kicker) kicker.textContent = 'INFINITE ANCHOR';
    if (title) title.textContent = 'RUN SAVED';
    if (sub) sub.textContent = 'INFINITE LEVEL ' + Math.max(1, now) + ' HELD · ' +
      left + ' ANCHOR' + (left === 1 ? '' : 'S') + ' LEFT';
    sfx('unlock');
  } else {
    if (kicker) kicker.textContent = 'INFINITE LEVEL';
    if (title) title.textContent = o.best ? 'NEW PERSONAL BEST' : 'INFINITE ROYALE';
    if (sub) sub.textContent = 'LEVEL ' + was + ' → ' + now + ' · BEST ' + best;
    sfx('inflevel');
    // the counter rolls from the level it was to the level it is now on an
    // ease-out, and the last step lands with its own pop
    const still = !(typeof UX_MOTION === 'function' && UX_MOTION());
    if (lvl && now > was && !still) {
      const start = performance.now();
      const span = 1150;
      const tick = (t) => {
        const k = Math.min(1, (t - start) / span);
        const e = 1 - Math.pow(1 - k, 3);
        const v = Math.round(was + (now - was) * e);
        if (lvl.textContent !== String(v)) lvl.textContent = String(v);
        if (k < 1) requestAnimationFrame(tick);
        else if (lvl.classList) {
          lvl.classList.add('pop');
          infEndTimers.push(setTimeout(() => lvl.classList.remove('pop'), 420));
        }
      };
      lvl.textContent = String(was);
      requestAnimationFrame(tick);
    }
  }

  el.classList.add(kind);
  el.classList.remove('hide', 'leaving');
  const hold = kind === 'lose' ? 3600 : (kind === 'saved' ? 2500 : 2900);
  infEndTimers.push(setTimeout(() => {
    el.classList.add('leaving');
    infEndTimers.push(setTimeout(infEndHide, 420));
  }, hold));
}
