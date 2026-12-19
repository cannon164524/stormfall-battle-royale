/* =========================================================================
   THE KILL LEADER'S CROWN
   The deadliest fighter in a match wears the crown: a gold band and five
   points standing over their head, the same mark drawn on the minimap and on
   the full map, and the HUD naming them and their eliminations.

   The crown is counted here rather than read off player.kills, because a bot
   never counted its own: every elimination credits the fighter who took it
   (the player or a bot), and the most eliminations among the living wears it.
   When the wearer falls the crown passes to the next fighter with the most,
   with a card and a sound; the fighter who puts the leader down is paid a
   bounty of shield and gold on the spot.

   A boss and a henchman never wear it — they are the island's own, not the
   lobby's deadliest — and the storm pays nothing for a crown it takes: only an
   elimination pays a bounty, and only to the player.

   The constants and the match's own state (killLeader) live in 01-config.js,
   beside the storm's, so the boot can reset them before this module has loaded.
   ========================================================================= */

/* A crown of five points on a band, built once and moved to whoever wears it.
   The match's own groups are cleared between matches, which disposes the mesh
   with them: a crown whose parent is gone is built again. */
function killLeaderCrownMesh() {
  if (killLeader.crown && !killLeader.crown.parent) killLeader.crown = null;
  if (killLeader.crown) return killLeader.crown;
  const g = new THREE.Group();
  const gold = new THREE.MeshBasicMaterial({ color: 0xffd23f });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.2, 0.09, 10, 1, true), gold);
  band.position.y = 0;
  g.add(band);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const point = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.17, 4), gold);
    point.position.set(Math.cos(a) * 0.17, 0.12, Math.sin(a) * 0.17);
    g.add(point);
  }
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0),
    new THREE.MeshBasicMaterial({ color: 0xff4d5e }));
  gem.position.y = 0.045;
  g.add(gem);
  g.visible = false;
  dynGroup.add(g);
  killLeader.crown = g;
  return g;
}

function killLeaderReset() {
  killLeader.tally = {};
  killLeader.name = '';
  killLeader.kills = 0;
  killLeader.phase = 0;
  killLeader.shown = false;
  // the mesh is the world's, and the world is cleared under it
  killLeader.crown = null;
}

/* Every elimination credits the fighter who took it. Called from killBot, so
   the count is the same whether the player or a bot pulled the trigger. */
function killLeaderCount(name) {
  if (!name || name === 'Storm' || name === 'The Storm') return;
  killLeader.tally[name] = (killLeader.tally[name] || 0) + 1;
}

function killLeaderKillsOf(name) {
  if (!name) return 0;
  return killLeader.tally[name] || 0;
}

/* Who still holds a claim on the crown: the player's own body, and every living
   fighter that is neither the island's boss nor one of its henchmen. */
function killLeaderClaimants() {
  const list = [];
  if (player.alive && !player.out) list.push({ name: 'You', kills: killLeaderKillsOf('You') });
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.alive || b.out || b.boss || b.hench || b.remote) continue;
    const k = killLeaderKillsOf(b.name);
    if (k > 0) list.push({ name: b.name, kills: k, bot: b });
  }
  return list;
}

/* The crown is the highest count among the claimants; a tie keeps the one who
   already has it, so it never flips back and forth on a draw. */
function killLeaderPick() {
  const list = killLeaderClaimants();
  let best = null;
  for (let i = 0; i < list.length; i++) {
    const c = list[i];
    if (c.kills < KILL_LEADER_MIN) continue;
    if (!best || c.kills > best.kills) best = c;
    else if (c.kills === best.kills && c.name === killLeader.name) best = c;
  }
  return best;
}

/* Move the crown, and say so when it changes hands. `pay` is the name of the
   fighter who just took the leader down, if there was one. */
function killLeaderRefresh(pay) {
  const was = killLeader.name;
  const best = killLeaderPick();
  const next = best ? best.name : '';
  const nextKills = best ? best.kills : 0;
  if (next === was && nextKills === killLeader.kills) return;
  killLeader.name = next;
  killLeader.kills = nextKills;
  if (!next) return;
  const mine = next === 'You';
  if (!killLeader.shown || was) {
    killLeader.shown = true;
    showEventBanner(
      mine ? 'YOU ARE THE KILL LEADER' : next.toUpperCase() + ' IS THE KILL LEADER',
      nextKills + (nextKills === 1 ? ' ELIMINATION' : ' ELIMINATIONS') + ' · A CROWN, AND A BOUNTY ON IT',
      KILL_LEADER_ICON
    );
    sfx('crown');
  }
  // the fighter who put the old leader down is paid for it
  if (pay === 'You' && was && was !== next) {
    player.shield = Math.min(player.maxShield, player.shield + KILL_LEADER_SHIELD);
    player.gold = (player.gold || 0) + KILL_LEADER_GOLD;
    toast('KILL LEADER CASHED · +' + KILL_LEADER_SHIELD + ' SHIELD · +' + KILL_LEADER_GOLD + ' GOLD', 'sub');
  }
}

/* Where a fighter's body is, so the crown can stand over it. */
function killLeaderBodyFor(name) {
  if (!name) return null;
  if (name === 'You') return (player.rig && player.alive) ? player.rig.group.position : null;
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (b.name === name && b.alive && !b.out) return b.pos;
  }
  return null;
}

/* Once a frame: the crown follows its wearer, turns over, and is put away when
   they are gone. It is held a little over the head so it reads at a distance. */
function updateKillLeader(dt) {
  const crown = killLeaderCrownMesh();
  const at = killLeaderBodyFor(killLeader.name);
  if (!at) {
    if (crown.visible) crown.visible = false;
    return;
  }
  if (!crown.visible) crown.visible = true;
  killLeader.phase += dt;
  crown.position.set(at.x, at.y + 2.12, at.z);
  crown.rotation.y = killLeader.shown ? killLeader.phase * 1.6 : 0;
  crown.rotation.z = Math.sin(killLeader.phase * 2.2) * 0.05;
}

/* The crown on both maps: a gold mark, ringed, with the leader's own arrow when
   it is the player. Drawn beside the other marks, so the maps agree. */
function drawKillLeaderOnMap(ctx, toXY, pxPerM, k) {
  if (!killLeader.name) return;
  const at = killLeaderBodyFor(killLeader.name);
  if (!at) return;
  const [x, y] = toXY(at.x, at.z);
  const r = Math.max(5, 3.2 * pxPerM) * k;
  ctx.save();
  ctx.globalAlpha = 0.95;
  // the points: five spikes over a small band, readable at any zoom
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * TAU;
    const a2 = a + TAU / 10;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r - r * 0.2);
    ctx.lineTo(x + Math.cos(a2) * r * 0.52, y + Math.sin(a2) * r * 0.52);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,210,63,.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,14,4,.85)';
  ctx.lineWidth = Math.max(1, 1.1 * k);
  ctx.stroke();
  ctx.restore();
}

const KILL_LEADER_ICON = '<svg viewBox="0 0 64 64" fill="currentColor">' +
  '<path d="M8 22l10 10 14-20 14 20 10-10-4 28H12z"/><rect x="12" y="50" width="40" height="6" rx="2"/></svg>';

/* The HUD names the leader and their count while a crown is worn. */
function renderKillLeaderHud() {
  const el = document.getElementById('killLead');
  if (!el) return;
  const on = !!killLeader.name && state.phase !== 'menu';
  el.classList.toggle('hide', !on);
  if (!on) return;
  const mine = killLeader.name === 'You';
  const name = document.getElementById('klName');
  const count = document.getElementById('klKills');
  el.classList.toggle('mine', mine);
  if (name) name.textContent = mine ? 'YOU' : String(killLeader.name).toUpperCase();
  if (count) count.textContent = String(killLeader.kills);
}
