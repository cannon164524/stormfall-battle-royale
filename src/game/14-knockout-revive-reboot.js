/* =========================================================================
   KNOCKOUT · REVIVE · REBOOT
   ========================================================================= */
const rebootVans = [];

function ammoKit(type) {
  // Magazines are bigger now, so the reserve that ships with a spawn is too:
  // about five magazines of your own calibre and enough of the rest to trade.
  const a = { light: 90, medium: 90, heavy: 90, shells: 90 };
  const t = (WEAPONS[type] || WEAPONS.flintlock).ammo;
  a[t] = 120;
  return a;
}

function teamSpawnPoint(team) {
  const z = team === 0 ? 118 : -118;
  return { x: rand(-85, 85), z: z + rand(-26, 26) };
}

function mateOf() {
  for (let i = 0; i < bots.length; i++) if (bots[i].mate) return bots[i];
  return null;
}
function mateAlive() {
  // in a party the mate is the host, the other side of the relay
  if (state.netGuest) return !!(net.connected && net.hostAlive);
  const m = mateOf();
  return !!(m && m.alive && !m.out && !m.knocked);
}
function mateGone() {
  if (state.netGuest) return !(net.connected && net.hostAlive);
  const m = mateOf();
  return !m || !m.alive || m.out;
}
function mateNeedsReboot() {
  if (!isKnockMode()) return false;
  // a party friend is out for good: their own screen owns their revival
  if (state.netGuest) return false;
  const m = mateOf();
  if (m && m.remote) return false;
  return !!(m && m.out);
}

/* A teammate is a body on your team, and never the hidden copy of the other
   player: on the friend's screen the first mate slot is their own body, and a
   free-for-all party has no teammates at all. */
function isTeammate(b) {
  if (!b || b === player || b.boss || b.hench) return false;
  if (b.remoteHide || b.noRevive) return false;
  return b.team === player.team;
}
function partyHasNoMates() {
  return !!(state.partyDuo && !state.partyTeam);
}

/* In a team party the host IS the friend's teammate, and the host is drawn as a
   rig rather than a bot: this stands in for them in the team panel and the
   nameplates, with the health the snapshot carries. */
function partyHostMate() {
  if (!state.netGuest || !state.partyDuo || !state.partyTeam || !net.connected) return null;
  return {
    name: net.friendName || 'HOST',
    pos: net.hostPos,
    hp: net.hostHp || 0,
    shield: net.hostShield || 0,
    overshield: 0,
    alive: !!net.hostAlive,
    out: !net.hostAlive,
    knocked: !!net.hostKnocked,
    bleed: 0,
    reviveT: 0,
    boss: false,
    remote: true,
    hostMate: true,
  };
}

function teamMatesOf(e) {
  const out = [];
  for (let i = 0; i < bots.length; i++) {
    const o = bots[i];
    if (o === e || !o.alive || o.knocked || o.dropping || o.out) continue;
    if (o.team === e.team) out.push(o);
  }
  if (e !== player && player.alive && !player.knocked && !player.out && player.team === e.team) out.push(player);
  return out;
}

function canKnockBot(b) {
  if (b.boss || b.hench) return false;   // a boss goes down when it goes down
  if (!isKnockMode() || !state.teamMode || b.knocked || b.out) return false;
  return teamMatesOf(b).length > 0;
}
function canKnockPlayer() {
  if (!isKnockMode() || !state.teamMode || player.knocked) return false;
  return teamMatesOf(player).length > 0;
}

function knockBot(b, attackerName) {
  if (!b.alive) return;
  b.knocked = true;
  b.bleed = KNOCK_BLEED;
  b.reviveT = 0;
  b.hp = 0;
  b.shield = 0;
  b.overshield = 0;
  b.target = null;
  b.goal = null;
  b.knock = null;
  b.hop = 0;
  b.lastAttacker = attackerName || 'Storm';
  if (b.rig) b.rig.group.rotation.x = 1.25;
  addFeed(attackerName || 'Storm', b.name, attackerName === 'You');
  if (attackerName === 'You') {
    player.kills++;
    // a knock goes on the Knock Tally's tally as well, so a downed enemy is a
    // kill the tally counts too (61-fortnite.js)
    if (typeof fnTallyCredit === 'function') {
      const held = typeof currentItem === 'function' ? currentItem() : null;
      fnTallyCredit(held && held.type);
    }
    hitmarker(true);
    showResultCard('knock', b.name.toUpperCase());
    killPulse();
    sfx('elim');
    awardBpXp(40);
  }
  sfxBodyfall(b.pos);}

function knockPlayer(killer) {
  if (player.knocked) return;
  player.knocked = true;
  if (player.driving) {
    player.driving.driver = null;
    player.driving.speed = 0;
    player.driving = null;
    if (player.rig) player.rig.group.visible = true;
  }
  player.bleed = KNOCK_BLEED;
  player.reviveT = 0;
  player.hp = 0;
  player.shield = 0;
  player.overshield = 0;
  player.reloading = false;
  player.using = null;
  player.channel = null;
  aimDown = false;
  input.fire = false;
  if (player.rig) player.rig.group.rotation.x = 1.25;
  showDownOverlay();
  shake(0.32);
  addFeed(killer, 'You', false);
  sfx('death');
  toast('KNOCKED DOWN', 'sub');
}

function reviverFor(e) {
  for (let i = 0; i < bots.length; i++) {
    const o = bots[i];
    if (o === e || !o.alive || o.knocked || o.dropping || o.out) continue;
    if (o.remoteHide || o.noRevive) continue;
    // Only a mate slot picks someone up. Two bots reviving each other in turn
    // never finished: the last pair got up again every 3.4 seconds, so a match
    // with them left in it could not be won.
    if (!o.mate) continue;
    if (state.teamMode && o.team !== e.team) continue;
    if (o.pos.distanceTo(e.pos) < REVIVE_RANGE) return o;
  }
  if (e !== player && player.alive && !player.knocked && !player.out &&
      (!state.teamMode || player.team === e.team) &&
      player.pos.distanceTo(e.pos) < REVIVE_RANGE) return player;
  // In a party the host is the other body on your team: walking up to each
  // other picks the knocked one up, exactly as the bot mate does.
  if (e === player && state.netGuest) {
    if (net.hostAlive && !net.hostKnocked &&
        net.hostPos.distanceTo(player.pos) < REVIVE_RANGE) return { remote: true };
  }
  return null;
}

function reviveBotKnock(b) {
  b.knocked = false;
  b.bleed = 0;
  b.reviveT = 0;
  b.hp = 35;
  b.shield = 0;
  b.overshield = 25;
  b.think = 0;
  if (b.rig) b.rig.group.rotation.x = 0;
  sfxPanned('respawn', b.pos);
}

function revivePlayerKnock() {
  player.knocked = false;
  player.bleed = 0;
  player.reviveT = 0;
  player.hp = 35;
  player.shield = 0;
  player.overshield = Math.min(25, player.maxOvershield);
  if (player.rig) player.rig.group.rotation.x = 0;
  hideDownOverlay();
  toast('REVIVED', 'sub');
  announce({
    kind: 'good', kicker: 'REVIVED', title: 'BACK ON YOUR FEET',
    sub: '35 HP · GET TO COVER', icon: ANN_ICONS.up, dur: 1800,
  });
  sfx('respawn');
}

function nearestVan(pos, range) {
  let best = null, bd = range || 999;
  for (let i = 0; i < rebootVans.length; i++) {
    const v = rebootVans[i];
    const d = Math.hypot(v.x - pos.x, v.z - pos.z);
    if (d < bd && Math.abs(v.y - pos.y) < 6) { bd = d; best = v; }
  }
  return best;
}

function rebootMate() {
  const m = mateOf();
  if (!m) return;
  const van = nearestVan(player.pos, 6) || { x: player.pos.x, y: player.pos.y, z: player.pos.z };
  m.out = false;
  m.knocked = false;
  m.bleed = 0;
  m.reviveT = 0;
  m.alive = true;
  m.dropping = false;
  m.hp = mod('glass') ? 55 : 100;
  m.shield = 0;
  m.overshield = 50;
  m.weapon = makeWeapon(startWeaponType(), 0);
  m.mag = m.weapon.mag;
  m.nextFire = 0;
  m.target = null;
  m.goal = null;
  m.rebootT = 0;
  m.respawnAt = 0;
  m.pos.set(van.x + rand(-2, 2), Math.max(terrainHeight(van.x, van.z), TERRAIN_FLOOR) + 0.1, van.z + rand(-2, 2));
  if (m.rig) {
    m.rig.group.rotation.x = 0;
    m.rig.group.visible = true;
    dynGroup.add(m.rig.group);
    m.rig.group.position.copy(m.pos);
    if (!state.remoteJoin) setRigWeapon(m.rig, 'tidepistol');
  }
  toast('MATE REBOOTED', 'sub');
  sfx('respawn');
}

function rebootPlayerAtVan(van) {
  player.out = false;
  player.rebooting = false;
  player.knocked = false;
  player.bleed = 0;
  player.reviveT = 0;
  player.alive = true;
  player.dropping = false;
  player.onGround = true;
  player.hp = player.maxHp;
  player.shield = 0;
  player.overshield = player.maxOvershield;
  player.lastDamage = -99;
  player.inv = makeStartingInventory();
  player.ammo = ammoKit(startWeaponType());
  player.slot = 0;
  player.wood = Math.max(120, player.wood);
  player.reloading = false;
  player.using = null;
  player.channel = null;
  player.respawnAt = 0;
  const gy = Math.max(terrainHeight(van.x, van.z), TERRAIN_FLOOR) + 0.1;
  player.pos.set(van.x + rand(-2, 2), gy, van.z + rand(-2, 2));
  player.vel.set(0, 0, 0);
  if (player.rig) {
    player.rig.group.rotation.x = 0;
    player.rig.group.visible = true;
    dynGroup.add(player.rig.group);
    player.rig.group.position.copy(player.pos);
  }
  camRig.ready = false;
  state.phase = 'play';
  state.ended = false;
  document.getElementById('end').classList.add('hide');
  document.getElementById('respawn').classList.add('hide');
  refreshHotbar();
  toast('REBOOTED BY YOUR MATE', 'sub');
  sfx('respawn');
}

const downLayerEl = document.getElementById('downLayer');
const downCountEl = document.getElementById('downCount');
const downHintEl = document.getElementById('downHint');

function showDownOverlay() {
  if (!downLayerEl) return;
  downLayerEl.classList.remove('hide');
  const t = document.getElementById('downTitle');
  if (t) t.textContent = 'KNOCKED DOWN';
  const s = document.getElementById('downSub');
  if (s) s.textContent = isDuos() ? 'YOUR MATE CAN PICK YOU UP' : 'CRAWL TO A TEAMMATE';
}

function updateDownOverlay() {
  if (!downLayerEl || !player.knocked) return;
  if (downCountEl) downCountEl.textContent = String(Math.max(0, Math.ceil(player.bleed)));
  if (!downHintEl) return;
  if (reviverFor(player)) {
    const pct = Math.round(clamp(player.reviveT / REVIVE_TIME, 0, 1) * 100);
    downHintEl.textContent = 'REVIVING · ' + pct + '%';
  } else {
    downHintEl.textContent = isDuos() ? 'CRAWL TO YOUR MATE' : 'CRAWL TO A TEAMMATE';
  }
}

function hideDownOverlay() {
  if (downLayerEl) downLayerEl.classList.add('hide');
}

/* Knocked in Duos and can't be saved? Bleed out on your own terms. */
function giveUpKnocked() {
  if (!player.knocked || !player.alive) return;
  player.knocked = false;
  player.bleed = 0;
  hideDownOverlay();
  playerDie(player.lastHitBy || 'The Storm');
}

const downGiveUpEl = document.getElementById('downGiveUp');
if (downGiveUpEl) downGiveUpEl.addEventListener('click', (e) => { e.preventDefault(); giveUpKnocked(); });

function updateKnock(dt) {
  if (!state.teamMode) {
    if (downLayerEl && !downLayerEl.classList.contains('hide')) downLayerEl.classList.add('hide');
    return;
  }

  if (player.alive && player.knocked) {
    player.bleed -= dt;
    if (reviverFor(player)) {
      player.reviveT += dt;
      if (player.reviveT >= REVIVE_TIME) revivePlayerKnock();
    } else {
      player.reviveT = Math.max(0, player.reviveT - dt * 0.55);
    }
    updateDownOverlay();
    if (player.knocked && player.bleed <= 0) {
      player.knocked = false;
      playerDie(player.lastHitBy || 'Storm');
    }
  } else if (!player.alive) {
    hideDownOverlay();
  }

  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || !b.knocked) continue;
    // a party friend's knock belongs to their own screen, not to this one
    if (b.remote) continue;
    b.bleed -= dt;
    if (reviverFor(b)) {
      b.reviveT += dt;
      if (b.reviveT >= REVIVE_TIME) reviveBotKnock(b);
    } else {
      b.reviveT = Math.max(0, b.reviveT - dt * 0.55);
    }
    if (b.knocked && b.bleed <= 0) {
      b.knocked = false;
      killBot(b, b.lastAttacker || 'Storm');
    }
    if (b.rig) {
      b.rig.group.position.copy(b.pos);
      b.rig.group.rotation.y = b.yaw;
      b.rig.group.rotation.x = b.knocked ? 1.25 : 0;
    }
  }

  // a bot mate reboots an eliminated player at a van
  if (isDuos() && !state.netGuest && !player.alive && player.out) {
    const m = mateOf();
    if (m && m.alive && !m.knocked) {
      const van = nearestVan(m.pos, 4.5);
      if (van) {
        if ((m.boxCd || 0) <= state.time) {
          buildBox(m, m.attackerPos || null);
          m.boxCd = state.time + 14;
        }
        m.rebootT = (m.rebootT || 0) + dt;
        if (m.rebootT >= REBOOT_TIME) { m.rebootT = 0; rebootPlayerAtVan(van); }
      } else {
        m.rebootT = 0;
      }
    }
  }
}

function wipeBanner(name) {
  announce({
    kind: 'wipe', kicker: 'TEAM WIPED', title: String(name).toUpperCase() + ' IS OUT',
    sub: 'THAT PAIR IS FINISHED', icon: ANN_ICONS.skull, dur: 3000,
  });
  sfx('wipe');
}

const SKULL_SVG = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">' +
  '<path d="M12 29a12 12 0 1 1 24 0c0 4-2 5-2 9H14c0-4-2-5-2-9z"/>' +
  '<circle cx="19" cy="27" r="2.6" fill="currentColor" stroke="none"/>' +
  '<circle cx="29" cy="27" r="2.6" fill="currentColor" stroke="none"/>' +
  '<path d="M20 40v4M24 40v5M28 40v4"/></svg>';

/* The gun the shot came from: the attacker's own, when the hit carried it, and
   the killer's carried gun when it did not. */
function killWeaponTypeFor(attackerName, attacker) {
  if (attacker && attacker.weapon && attacker.weapon.type) return attacker.weapon.type;
  return feedWeaponType(attackerName);
}

function damageBot(b, amount, attackerName, head, point, attacker) {
  if (b.gulag) { gulagHit(b, amount, attackerName, head, point); return; }
  if (!b.alive) return;
  // A party friend's own screen owns their health: the hit goes over the relay
  // and their hp, shield and knock state come back in their next input. The
  // mate slot here is a body to hit, never a second copy of their state.
  if (b.remote) {
    if (!state.partyDuo || !net.isHost) return;
    netSend({
      t: 'mhurt',
      dmg: Math.max(1, Math.round(amount)),
      by: String(attackerName || 'Storm'),
      head: !!head,
      // where the shot came from, so the friend's screen shows which way it hit
      p: attacker && attacker.pos
        ? [+attacker.pos.x.toFixed(1), +attacker.pos.y.toFixed(1), +attacker.pos.z.toFixed(1)]
        : null,
    });
    if (attackerName === 'You' && point) {
      damageNumber(point, amount, { head: !!head, shield: b.shield > 0, ref: b });
      hitmarker(false, b.shield > 0);
      sfx(b.shield > 0 ? 'shieldHit' : 'hit');
    }
    return;
  }
  let d = amount;
  let shieldHit = 0;
  let overHit = 0;
  if (b.overshield > 0) {
    overHit = Math.min(b.overshield, d);
    b.overshield -= overHit;
    d -= overHit;
  }
  if (d > 0 && b.shield > 0) {
    shieldHit = Math.min(b.shield, d);
    b.shield -= shieldHit;
    d -= shieldHit;
  }
  const totalShieldHit = shieldHit + overHit;
  const healthHit = d;
  b.hp -= d;
  b.lastHit = state.time;
  // Slice 2 · headshot flinch: a headshot staggers the bot — it breaks its aim
  // for a beat, snaps its view up and loses its firing window, so precision
  // buys you a real opening instead of just a bigger number. Bosses resist it.
  if (head && !b.boss) {
    b.flinchUntil = state.time + (0.32 + Math.random() * 0.18) * (1 - (b.skill || 0) * 0.4);
    b.nextFire = Math.max(b.nextFire || 0, b.flinchUntil);
    b.flinchYaw = (Math.random() - 0.5) * 1.6;
  }


  // Remember the shooter: a bot turns on whoever hit it before it picks a
  // fresh target, so fights between bots keep going instead of fizzling out.
  if (attackerName === 'You') {
    b.retaliate = player;
    b.retaliateAt = state.time;
  } else if (attackerName && attackerName !== 'Storm') {
    b.retaliateAt = state.time;
    if (attacker && attacker !== b) {
      b.retaliate = attacker;
    } else {
      b.retaliate = null;
      for (let i = 0; i < bots.length; i++) {
        if (bots[i] !== b && bots[i].name === attackerName) { b.retaliate = bots[i]; break; }
      }
    }
  }

  if (attackerName === 'You') {
    player.damage += amount;
    if (point) {
      if (totalShieldHit > 0) damageNumber(point, totalShieldHit, { shield: true, head, ref: b });
      if (healthHit > 0) damageNumber(point, healthHit, { head, ref: b });
    }
    hitmarker(false, totalShieldHit > 0 && healthHit <= 0);
    if (totalShieldHit > 0) {
      sfx('shieldHit');
      if (overHit > 0 && b.overshield <= 0 && b.shield <= 0) sfx('shieldBreak');
    } else {
      sfx('hit');
    }
  } else if (attackerName && attackerName !== 'Storm') {
    b.attackerName = attackerName;
  }

  if (b.hp <= 0) {
    // the pre-game lobby is a practice yard: hits land and read, but nobody
    // goes down before the bus does
    if (state.phase === 'staging') b.hp = 1;
    else if (canKnockBot(b)) knockBot(b, attackerName || 'Storm');
    else {
      // the last round is read for its medal before the body goes down: a
      // round through the head is a headshot (50-medals.js)
      b.killedHead = !!head;
      killBot(b, attackerName || 'Storm', killWeaponTypeFor(attackerName, attacker));
    }
  } else if (state.phase !== 'staging' && b.skill > 0.45 && !mod('nobuild') && Math.random() < 0.4) botBuild(b);
}

function dropBotLoot(b, mine) {
  const w = b.weapon;
  // A dropped gun arrives loaded: whatever the bot burned through is refilled
  // to the magazine the weapon ships with, so a pickup never lands half empty
  // and forces a reload the moment you take it.
  if (w && w.kind === 'weapon' && weaponUsesAmmo(w)) {
    w.mag = typeof fnGunMag === 'function' ? fnGunMag(w) : WEAPONS[w.type].mag;
  }
  const items = [w, makeGold(Math.round(50 * anomalyGoldMul()))];
  // the second gun in the loadout drops too, unless the boss (which carries a
  // single mythic by design) — you loot the loadout the bot actually fought with
  if (!b.boss && b.loadout && b.loadout.length > 1) {
    for (let i = 0; i < b.loadout.length; i++) {
      const alt = b.loadout[i];
      if (alt !== w && alt && alt.kind === 'weapon') {
        if (weaponUsesAmmo(alt)) {
          alt.mag = typeof fnGunMag === 'function' ? fnGunMag(alt) : WEAPONS[alt.type].mag;
        }
        items.push(alt);
      }
    }
  }
  if (b.boss) {
    // a boss leaves exactly what it carried: one mythic, and its own medallion
    const med = makeBoon(BOSS_MEDALS[b.bossIndex || 0] || pick(MEDALLIONS));
    spawnLoot(b.pos.x + rand(-0.7, 0.7), b.pos.y + 0.6, b.pos.z + rand(-0.7, 0.7), med);
    if (mine) showRareFind(med, 'MEDALLION', 'BOSS DROP · ' + BOONS[med.type].name.toUpperCase());
    items.push(makeGold(250));
    toast('BOSS DOWN · ' + b.name, 'sub');
  } else if (Math.random() < 0.6) {
    items.push(makeHeal(pick(['bandage', 'mini', 'shield', 'slurp']), 1));
  }
  // a bot carries a fitting now and then, so the floor is not the only place
  // they come from
  if (!b.boss && !isOG() && Math.random() < 0.22) {
    items.push(makeAttachment(pickAttachment()));
  }
  // a body holding something rare lifts it out over a beat instead of popping it
  dropLoot(items, b.pos.x, b.pos.y, b.pos.z, !!mine);
}

