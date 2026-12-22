/* =========================================================================
   HUD
   ========================================================================= */
const elHotbar = document.getElementById('hotbar');
const elShieldFill = document.getElementById('shieldFill');
const elOverFill = document.getElementById('overFill');
const elHpFill = document.getElementById('hpFill');
const elShieldNum = document.getElementById('shieldNum');
const elHpNum = document.getElementById('hpNum');
const hpBarEl = document.querySelector('.bar.health');
const shieldBarEl = document.querySelector('.bar.shield');
const pocketSlotEl = document.getElementById('pocketSlot');
const pocketFillEl = document.getElementById('pocketFill');
const pocketCdEl = document.getElementById('pocketCd');
const pocketIconEl = document.getElementById('pocketIcon');
const elMatWood = document.getElementById('matWood');
const matWoodBigEl = document.getElementById('matWoodBig');
const elMatGold = document.getElementById('matGold');
const elMatGoldBig = document.getElementById('matGoldBig');

function updateHudGold() {
  const g = player.gold || 0;
  if (elMatGold) elMatGold.textContent = g;
  if (elMatGoldBig) elMatGoldBig.textContent = g;
  if (vendOpen) {
    const vg = document.getElementById('vendGold');
    if (vg) vg.textContent = g + ' G';
  }
}
const questCountEl = document.getElementById('questCount');
const questTextEl = document.getElementById('questText');
const ammoBoxEl = document.getElementById('ammoBox');
const ammoMagEl = document.getElementById('ammoMag');
const ammoResEl = document.getElementById('ammoRes');
const weaponNameEl = document.getElementById('weaponName');
const ammoGaugeEl = document.getElementById('ammoGauge');
const ammoArcFillEl = document.getElementById('ammoArcFill');
const aliveEl = document.getElementById('aliveCount');
const elimEl = document.getElementById('elimCount');
const compassStripEl = document.getElementById('cStrip');
const mapNameEl = document.getElementById('mapName');
const stormLabelEl = document.getElementById('stormLabel');
const stormBarEl = document.getElementById('stormBarFill');
const stormTimeEl = document.getElementById('stormTime');
const promptEl = document.getElementById('prompt');
const useBarEl = document.getElementById('useBar');
const useBarFill = useBarEl.querySelector('i');
const buildHudEl = document.getElementById('buildHud');
const tourneyHudEl = document.getElementById('tourneyHud');
const thPtsEl = document.getElementById('thPts');
const thGameEl = document.getElementById('thGame');
const thLabelEl = document.getElementById('thLabel');
const thUnitEl = document.getElementById('thUnit');
const stormWarnEl = document.getElementById('stormWarn');
const stormDpsEl = document.getElementById('stormDps');
const stormTagEl = document.getElementById('stormTag');
const teamPanelEl = document.getElementById('teamPanel');
const spectateEl = document.getElementById('spectate');
const specNameEl = document.getElementById('specName');
const specHintEl = document.getElementById('specHint');
const mateTimerEl = document.getElementById('mateTimer');
const mateSecsEl = document.getElementById('mateSeconds');
const mateFillEl = document.getElementById('mateFill');
let teamPanelKey = '';

let lastHotbarSlot = -1;

function buildHotbarDOM() {  elHotbar.innerHTML = '';
  for (let i = 0; i < 5; i++) {
    const d = document.createElement('div');
    d.className = 'slot empty';
    d.innerHTML =
      '<span class="key">' + (i + 1) + '</span>' +
      '<span class="ic" style="display:flex"></span>' +
      '<span class="cnt"></span>' +
      '<span class="rar"></span>';
    elHotbar.appendChild(d);
  }
}
buildHotbarDOM();

function refreshHotbar() {
  for (let i = 0; i < 5; i++) {
    const el = elHotbar.children[i];
    if (!el) continue;
    const it = player.inv[i];
    const ic = el.querySelector('.ic');
    const cnt = el.querySelector('.cnt');
    const rar = el.querySelector('.rar');
    if (!it) {
      el.classList.add('empty');
      ic.innerHTML = '';
      cnt.textContent = '';
      rar.style.background = 'transparent';
      el.style.background = '';
    } else {
      el.classList.remove('empty');
      ic.innerHTML = itemIconHTML(it);
      const col = itemColor(it);
      ic.style.color = col;
      rar.style.background = col;
      // the in-match slot wears the item too: a gun its rarity, anything else
      // its own colour, fading to the dark plate at the bottom
      el.style.background = 'linear-gradient(180deg, ' + rgbaOf(col, 0.44) + ', ' +
        rgbaOf(col, 0.16) + ' 58%, rgba(6,11,18,.92))';
      if (it.kind === 'weapon') cnt.textContent = weaponUsesAmmo(it) ? String(it.mag || 0) : '∞';
      else if (it.kind === 'rod') cnt.textContent = String(it.uses || 0);
      else if (it.count !== undefined) cnt.textContent = 'x' + it.count;
      else cnt.textContent = '';
    }
    el.classList.toggle('active', i === player.slot);
    if (i === player.slot && lastHotbarSlot !== i) {
      lastHotbarSlot = i;
      el.classList.remove('pop');
      void el.offsetWidth;
      el.classList.add('pop');
      if (ammoBoxEl) {
        ammoBoxEl.classList.remove('bump');
        void ammoBoxEl.offsetWidth;
        ammoBoxEl.classList.add('bump');
      }
    }
  }

  const it = currentItem();
  if (it && it.kind === 'weapon') {
    const w = gunStats(it) || WEAPONS[it.type];
    if (weaponUsesAmmo(it)) {
      ammoMagEl.textContent = String(it.mag || 0);
      ammoResEl.textContent = player.reloading ? ' | RELOADING' : ' / ' + ((player.ammo[w.ammo] || 0));
    } else if (w.melee) {
      ammoMagEl.textContent = '∞';
      ammoResEl.textContent = ' | BLADE';
    } else if (w.spin) {
      ammoMagEl.textContent = '∞';
      ammoResEl.textContent = ' | ' + (spinIsLaser(w, it.spin || 0) ? 'LASER'
        : Math.round(spinRpm(w, it.spin || 0)) + ' RPM');
    } else {
      ammoMagEl.textContent = player.reloading ? '—' : '∞';
      ammoResEl.textContent = player.overheated ? ' | OVERHEATED' : ' | HEAT ' + Math.round(clamp(player.heat || 0, 0, 1) * 100) + '%';
    }
    weaponNameEl.textContent = RARITY[it.rarity].name + ' ' + WEAPONS[it.type].name;
    weaponNameEl.style.color = RARITY[it.rarity].color;
  } else if (it && (it.kind === 'heal' || it.kind === 'grenade')) {
    ammoMagEl.textContent = 'x' + it.count;
    ammoResEl.textContent = '';
    weaponNameEl.textContent = itemLabel(it);
    weaponNameEl.style.color = '';
  } else {
    ammoMagEl.textContent = '—';
    ammoResEl.textContent = '';
    weaponNameEl.textContent = 'EMPTY';
    weaponNameEl.style.color = '';
  }
  updateAmmoDial();
  renderAttachPouch();
}

/* ---- fittings: what the held gun wears, and what is in the pouch ----------
   The strip under the hotbar: the fitted chips are lit, the carried ones are
   clickable and go on the held gun. The line under them is the gun as it
   actually fires, with every fitting folded in. */
function renderAttachPouch() {
  const el = document.getElementById('attachPouch');
  if (!el) return;
  const held = currentItem();
  const gun = (held && held.kind === 'weapon') ? held : null;
  const fitted = (gun && gun.attach) ? gun.attach : [];
  const carried = player.attach || [];
  if (!gun && !carried.length) {
    el.classList.add('hide');
    el.innerHTML = '';
    return;
  }
  el.classList.remove('hide');
  let html = '';
  for (let i = 0; i < fitted.length; i++) {
    const a = ATTACHMENTS[fitted[i]];
    if (!a) continue;
    html += '<span class="fit on" data-strip="1" title="Click to take it off" style="--c:' + a.colour + '">' + a.name.toUpperCase() + '</span>';
  }
  for (let i = 0; i < carried.length; i++) {
    const a = ATTACHMENTS[carried[i]];
    if (!a) continue;
    html += '<span class="fit" data-fit="' + carried[i] + '" title="Click to fit it to the held gun" style="--c:' + a.colour + '">' + a.name.toUpperCase() + '</span>';
  }
  // the gun as it actually fires, fitting by fitting, every time you hold one
  const w = gun ? WEAPONS[gun.type] : null;
  if (gun && w) {
    const s = gunStats(gun) || w;
    html += '<span class="fitStats">';
    if (w.melee) {
      html += 'DMG <b>' + Math.round(s.dmg * RARITY[gun.rarity].mult) + '</b> · BLADE · <b>NO FITTINGS</b>';
    } else {
      html += 'DMG <b>' + Math.round(s.dmg * RARITY[gun.rarity].mult) +
        '</b> · RPM <b>' + Math.round(s.rpm) +
        '</b> · SPREAD <b>' + (s.spread * 1000).toFixed(1) +
        '</b> · MAG <b>' + s.mag +
        '</b> · RLD <b>' + s.reload.toFixed(1) + 's</b>';
      if (w.noMods) html += ' · <b>NO FITTINGS</b>';
      else if (carried.length) html += ' · <b>V</b> OR CLICK ONE TO FIT';
    }
    html += '</span>';
  }
  el.innerHTML = html;
}

(function wireAttachPouch() {
  const el = document.getElementById('attachPouch');
  if (el) {
    el.addEventListener('click', (e) => {
      const on = e.target && e.target.closest ? e.target.closest('.fit[data-strip]') : null;
      if (on) { stripAttachments(currentItem()); return; }
      const chip = e.target && e.target.closest ? e.target.closest('.fit[data-fit]') : null;
      if (!chip) return;
      fitAttachment(chip.dataset.fit);
    });
  }
  // a key as well as a click, so a fitting is never stuck in the pouch
  window.addEventListener('keydown', (e) => {
    if (invOpen || fitPickerOpen) return;
    if (state.phase !== 'play' && state.phase !== 'drop') return;
    if (e.code !== 'KeyV' && e.key !== 'v' && e.key !== 'V') return;
    if (!player.attach || !player.attach.length) return;
    e.preventDefault();
    // more than one fitting carried: the card asks which, and the match holds
    if (player.attach.length > 1) { openFitPicker(); return; }
    fitAttachment(player.attach[0]);
  });
})();

/* Per-shot ammo refresh: only the numbers that change, because a 750 rpm
   weapon calls this twelve times a second and the full bar is DOM work. */
function updateAmmoReadout() {
  const it = currentItem();
  if (it && it.kind === 'weapon' && weaponUsesAmmo(it)) {
    if (ammoMagEl) ammoMagEl.textContent = String(it.mag || 0);
    if (ammoResEl) ammoResEl.textContent = player.reloading
      ? ' | RELOADING'
      : ' / ' + ((player.ammo[WEAPONS[it.type].ammo] || 0));
  } else if (it && it.kind === 'weapon') {
    const sw = gunStats(it) || WEAPONS[it.type];
    if (ammoMagEl) ammoMagEl.textContent = player.reloading ? '—' : '∞';
    if (ammoResEl) {
      if (sw && sw.melee) ammoResEl.textContent = ' | BLADE';
      else if (sw && sw.spin) {
        ammoResEl.textContent = ' | ' + (spinIsLaser(sw, it.spin || 0) ? 'LASER'
          : Math.round(spinRpm(sw, it.spin || 0)) + ' RPM');
      } else {
        ammoResEl.textContent = player.overheated ? ' | OVERHEATED' : ' | HEAT ' + Math.round(clamp(player.heat || 0, 0, 1) * 100) + '%';
      }
    }
  } else if (it && (it.kind === 'heal' || it.kind === 'grenade')) {
    if (ammoMagEl) ammoMagEl.textContent = 'x' + it.count;
    if (ammoResEl) ammoResEl.textContent = '';
  } else {
    if (ammoMagEl) ammoMagEl.textContent = '—';
    if (ammoResEl) ammoResEl.textContent = '';
  }
  const el = elHotbar ? elHotbar.children[player.slot] : null;
  if (el) {
    const cnt = el.querySelector('.cnt');
    if (cnt) cnt.textContent = (it && it.kind === 'weapon')
      ? (weaponUsesAmmo(it) ? String(it.mag || 0) : '∞')
      : '';
  }
}

/* Coolant dial around the crosshair: full when the emitter is cold, gold as it
   heats, coral when it is close to a lockout, dimmed while venting. */
function updateAmmoDial() {
  if (!ammoGaugeEl || !ammoArcFillEl) return;
  const it = currentItem();
  let show = false;
  let pct = 0;
  if (it && it.kind === 'weapon') {
    show = true;
    if (weaponUsesAmmo(it)) {
      const def = WEAPONS[it.type];
      pct = clamp((it.mag || 0) / Math.max(1, def.mag), 0, 1);
    } else {
      pct = clamp(1 - (player.heat || 0), 0, 1);
    }
  } else if (it && (it.kind === 'heal' || it.kind === 'grenade')) {
    show = true;
    pct = clamp((it.count || 0) / 5, 0, 1);
  }
  ammoGaugeEl.classList.toggle('on', show);
  ammoGaugeEl.classList.toggle('reloading', show && !!player.reloading);
  ammoGaugeEl.classList.toggle('crit', show && pct <= 0.12);
  ammoGaugeEl.classList.toggle('low', show && pct > 0.12 && pct <= 0.3);
  ammoArcFillEl.style.height = (pct * 100).toFixed(1) + '%';
}

/* Teammates: health, shield, knock state and revive progress. */
function renderTeamPanel() {
  if (!teamPanelEl) return;
  // a free-for-all party has nobody on your team, so there is no panel to show
  const on = state.teamMode && !partyHasNoMates() && state.phase !== 'menu';
  teamPanelEl.classList.toggle('hide', !on);
  if (!on) return;
  const mates = [];
  for (let i = 0; i < bots.length; i++) if (isTeammate(bots[i])) mates.push(bots[i]);
  // the host is the friend's teammate, and is not a bot on their screen
  const hostMate = partyHostMate();
  if (hostMate) mates.unshift(hostMate);
  const key = mates.map((m) => m.name).join('|');
  if (key !== teamPanelKey) {
    teamPanelKey = key;
    teamPanelEl.innerHTML = '<div class="tpHead">TEAM</div><div class="tpRows">' + mates.map((m) =>
      '<div class="tpRow"><div class="tpTop"><span class="tpName">' + m.name.toUpperCase() +
      '</span><span class="tpState"></span></div><div class="tpBars">' +
      '<div class="tpBar tpHealth"><i></i></div><div class="tpBar tpShield"><i></i></div></div></div>'
    ).join('') + '</div>';
  }
  const rows = teamPanelEl.querySelectorAll('.tpRow');
  for (let i = 0; i < mates.length; i++) {
    const m = mates[i];
    const row = rows[i];
    if (!row) continue;
    const down = !m.alive || m.out;
    row.className = 'tpRow' + (m.knocked ? ' knocked' : down ? ' out' : '');
    const hp = row.querySelector('.tpHealth > i');
    const sh = row.querySelector('.tpShield > i');
    if (hp) hp.style.width = clamp(down ? 0 : m.hp, 0, 100) + '%';
    if (sh) sh.style.width = clamp(((m.shield || 0) + (m.overshield || 0)) / 1.5, 0, 100) + '%';
    const st = row.querySelector('.tpState');
    if (!st) continue;
    if (m.knocked) {
      st.textContent = reviverFor(m)
        ? 'REVIVING ' + Math.round(clamp(m.reviveT / REVIVE_TIME, 0, 1) * 100) + '%'
        : (m.hostMate ? 'KNOCKED' : 'KNOCKED ' + Math.max(0, Math.ceil(m.bleed)) + 's');
    } else if (down) {
      st.textContent = m.hostMate ? 'OUT' : (isDuos() ? 'OUT · REBOOT' : 'ELIMINATED');
    } else {
      st.textContent = Math.ceil(m.hp) + ' HP';
    }
  }
}

/* Teammate nameplates: above their head when visible, pinned to the screen edge
   pointing the right way when they are off screen or behind you. */
const platesEl = document.getElementById('nameplates');
const plateEls = [];
let plateKey = '';

function updateNameplates() {
  if (!platesEl) return;
  // a free-for-all party has nobody on your team, so there are no plates
  const on = state.teamMode && !partyHasNoMates() &&
    state.phase !== 'menu' && state.phase !== 'staging' && !state.ended;
  platesEl.classList.toggle('hide', !on);
  const mates = on ? bots.filter(isTeammate) : [];
  // the host is the friend's teammate, and is not a bot on their screen
  const hostMate = on ? partyHostMate() : null;
  if (hostMate) mates.unshift(hostMate);
  const key = mates.map((m) => m.name).join('|');
  if (key !== plateKey) {
    plateKey = key;
    for (let i = 0; i < plateEls.length; i++) plateEls[i].el.remove();
    plateEls.length = 0;
    for (let i = 0; i < mates.length; i++) {
      const el = document.createElement('div');
      el.className = 'np';
      el.innerHTML = '<span class="npName"></span><span class="npDist"></span>';
      platesEl.appendChild(el);
      plateEls.push({ m: mates[i], el, name: el.querySelector('.npName'), dist: el.querySelector('.npDist') });
    }
  }
  if (!on) return;

  const W = window.innerWidth, H = window.innerHeight;
  const cx = W / 2, cy = H / 2;
  const hx = cx - 56, hy = cy - 44;

  for (let i = 0; i < plateEls.length; i++) {
    const p = plateEls[i], m = p.m;
    const head = new THREE.Vector3(m.pos.x, m.pos.y + 2.12, m.pos.z);
    const v = head.clone().project(camera);
    const vs = head.clone().applyMatrix4(camera.matrixWorldInverse);
    const dist = Math.round(player.pos.distanceTo(m.pos));
    let off = false, px, py;

    if (vs.z < -0.4 && Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.9) {
      px = (v.x * 0.5 + 0.5) * W;
      py = (-v.y * 0.5 + 0.5) * H;
    } else {
      off = true;
      let dx = vs.x, dy = -vs.y;
      if (vs.z >= -0.4) { dx = -dx; dy = -dy; }
      const len = Math.hypot(dx, dy);
      if (len < 1e-4) { dx = 0; dy = 1; } else { dx /= len; dy /= len; }
      const sx = Math.abs(dx) > 1e-3 ? hx / Math.abs(dx) : 1e6;
      const sy = Math.abs(dy) > 1e-3 ? hy / Math.abs(dy) : 1e6;
      const s = Math.min(sx, sy);
      px = cx + dx * s;
      py = cy + dy * s;
    }

    p.el.style.left = px.toFixed(1) + 'px';
    p.el.style.top = py.toFixed(1) + 'px';
    p.el.className = 'np' + (off ? ' off' : '') +
      (m.knocked ? ' knocked' : (!m.alive || m.out) ? ' out' : '');
    p.name.textContent = m.name.toUpperCase() + (m.knocked ? ' · DOWN' : '');
    p.dist.textContent = (off ? '▸ ' : '') + Math.min(999, dist) + 'm';
  }
}

const lastFoeEl = document.getElementById('lastFoe');
const lastFoeEls = [];
let lastFoeKey = '';

/* Which modes end with one foe left, and who that is. Rumble, Gun Game,
   Sandbox, the OG build and the aim test never come down to a duel. In Duos
   the count is of enemy teams, so the last pair is marked mate by mate. */
function lastFoeTargets() {
  if (!player.alive || player.inBus || state.ended) return null;
  if (state.phase !== 'play' && state.phase !== 'drop') return null;
  if (isRumble() || isSandbox() || isGunGame() || isOG() || isAimTest()) return null;
  const foes = bots.filter((b) => !b.boss && !b.hench && b.team !== player.team);
  if (isDuos()) {
    const teams = new Set();
    for (const b of foes) if (!b.out) teams.add(b.team);
    if (teams.size !== 1) return null;
    const team = teams.values().next().value;
    return foes.filter((b) => b.team === team && !b.out);
  }
  // Reload counts who is alive now: a foe waiting to respawn does not hold
  // the arrow on screen, and it comes back with them.
  const live = foes.filter((b) => b.alive);
  return live.length === 1 ? live : null;
}

/* The last foe is never lost: off screen the chevron clamps to the edge and
   turns to point at them; in view it hangs over them with the distance. */
function updateLastFoe() {
  if (!lastFoeEl) return;
  const foes = lastFoeTargets();
  if (!foes || !foes.length) {
    // the markers are torn down with the duel: a new match reuses the same
    // rival names, and a stale bot would leave the arrow on a body that is gone
    if (lastFoeEls.length) {
      for (let i = 0; i < lastFoeEls.length; i++) lastFoeEls[i].el.remove();
      lastFoeEls.length = 0;
    }
    lastFoeKey = '';
    if (!lastFoeEl.classList.contains('hide')) lastFoeEl.classList.add('hide');
    return;
  }
  lastFoeEl.classList.remove('hide');
  const key = foes.map((f) => f.name).join('|');
  if (key !== lastFoeKey) {
    lastFoeKey = key;
    for (let i = 0; i < lastFoeEls.length; i++) lastFoeEls[i].el.remove();
    lastFoeEls.length = 0;
    for (let i = 0; i < foes.length; i++) {
      const el = document.createElement('div');
      el.className = 'lf';
      el.innerHTML = '<i class="lfArrow"></i><span class="lfText">' +
        '<span class="lfName"></span><span class="lfDist"></span></span>';
      lastFoeEl.appendChild(el);
      lastFoeEls.push({
        m: foes[i], el, arrow: el.querySelector('.lfArrow'),
        name: el.querySelector('.lfName'), dist: el.querySelector('.lfDist'),
      });
    }
  }
  // rebind every frame: the name can outlive the bot it belonged to
  for (let i = 0; i < lastFoeEls.length; i++) {
    if (lastFoeEls[i].m !== foes[i]) lastFoeEls[i].m = foes[i];
  }

  const W = window.innerWidth, H = window.innerHeight;
  const cx = W / 2, cy = H / 2;
  // the pointer rides the edge of the screen, not a box around the crosshair:
  // that box sat on the reticle and covered what it was pointing at
  const hx = Math.max(40, cx - Math.max(56, W * 0.14));
  const hy = Math.max(40, cy - Math.max(56, H * 0.18));

  for (let i = 0; i < lastFoeEls.length; i++) {
    const t = lastFoeEls[i], m = t.m;
    if (!m) continue;
    const head = new THREE.Vector3(m.pos.x, m.pos.y + 2.12, m.pos.z);
    const v = head.clone().project(camera);
    const vs = head.clone().applyMatrix4(camera.matrixWorldInverse);
    const dist = Math.round(player.pos.distanceTo(m.pos));
    let off = false, px, py, ang = 0;

    if (vs.z < -0.4 && Math.abs(v.x) < 0.92 && Math.abs(v.y) < 0.9) {
      px = (v.x * 0.5 + 0.5) * W;
      py = (-v.y * 0.5 + 0.5) * H;
    } else {
      off = true;
      let dx = vs.x, dy = -vs.y;
      if (vs.z >= -0.4) { dx = -dx; dy = -dy; }
      const len = Math.hypot(dx, dy);
      if (len < 1e-4) { dx = 0; dy = 1; } else { dx /= len; dy /= len; }
      const sx = Math.abs(dx) > 1e-3 ? hx / Math.abs(dx) : 1e6;
      const sy = Math.abs(dy) > 1e-3 ? hy / Math.abs(dy) : 1e6;
      const s = Math.min(sx, sy);
      px = cx + dx * s;
      py = cy + dy * s;
      ang = Math.atan2(dy, dx) * 180 / Math.PI;
    }

    t.el.style.left = px.toFixed(1) + 'px';
    t.el.style.top = py.toFixed(1) + 'px';
    t.el.className = 'lf' + (off ? ' off' : ' in') + (off && px > cx ? ' left' : '');
    // the turn belongs to the edge marker only: left on an in-view marker it
    // tilted the downward chevron at whatever angle it last pointed
    t.arrow.style.transform = off ? 'rotate(' + ang.toFixed(1) + 'deg)' : '';
    t.name.textContent = (m.knocked ? m.name + ' · DOWN' : m.name).toUpperCase();
    t.dist.textContent = Math.min(999, dist) + 'M';
  }
}

function fmtTime(sec) {
  sec = Math.max(0, Math.ceil(sec));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m + ':' + (s < 10 ? '0' : '') + s;
}

let interactTarget = null;

/* ---- compass strip + map location ---------------------------------------
   The strip is built once from -180 to 540 degrees, so the copy that belongs
   on screen is always inside it, and per frame it is only translated. */
const COMPASS_PX = 3;                 // pixels per degree
const COMPASS_LABELS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const SECTOR_NAMES = [
  'NEON STRIP', 'CATHODE ROW', 'RELAY NINE', 'VOID GARDEN', 'SPIRE YARD', 'GLASS STEP',
  'HELIX DOCK', 'ION FLATS', 'HALO YARD', 'NULL BASIN', 'PHASE REEF', 'CIRCUIT WALK',
  'TESLA FIELD', 'SHARD BANKS', 'PULSE GATE', 'LUMEN CUT', 'ARC HOLLOW', 'DRIFT STEPS',
  'BEACON RIDGE', 'PRISM CREEK', 'QUARTZ BRAKE', 'SIGNAL DECK', 'ECHO VAULT', 'CORE LINE',
  'ORBIT ROW', 'COIL YARD', 'FAR MAST', 'INK SHORE', 'LAST SIGNAL', 'SOUTH ARRAY',
  'SEVER BAY', 'CARBON RUN', 'FREE PORT', 'TETHER POINT', 'ZERO LINE', 'AFTERMATH',
];

const CLASSIC_SECTOR_NAMES = [
  'PLEASANT PARK', 'SHADY ACRES', 'MAPLE RIDGE', 'OLD TOWN', 'BLUE BARN', 'STONE CROSSING',
  'WILLOW FARM', 'SUNSET HOLLOW', 'CLOVER FIELD', 'GRANITE PASS', 'HARBOR ROW', 'LAKESIDE',
  'CREEK BEND', 'ASPEN WOODS', 'BRICK YARD', 'MILL ROAD', 'FOX HILL', 'SANDY COVE',
  'WINDMILL', "TRADER'S CORNER", 'RED ROOF', 'GREEN BELT', 'COPPER GULCH', 'LONG SHORE',
  'HICKORY DRIVE', 'ORCHARD STEPS', 'BLACKWATER', 'CLIFFSIDE', 'FAIRVIEW', 'BACKYARD',
  'STATION ROAD', 'TANNERY', 'FROST KNOLL', 'HAY BARN', 'NORTH GATE', 'OLD QUARRY',
];

const PIRATE_SECTOR_NAMES = [
  'SALT WAKE', 'GULL POINT', 'BLACK TIDE', 'CANNON BAY', 'RUM ROW', 'ANCHOR DROP',
  'KRAKEN REACH', 'DEAD MAN COVE', 'BONE HARBOR', 'RED SAIL', 'TREASURE PIKE', 'LAGOON FLATS',
  'SUNKEN JEWEL', 'WRECK WARD', 'MAROON RIDGE', 'CUTLASS CUT', 'PALM GROVE', 'TIDE MILL',
  'HALF MOON', 'CORSAIR NECK', 'SMUGGLER RUN', 'BRINE FIELDS', 'GOLD SANDS', 'SPYGLASS HILL',
  'PORT SORROW', 'ROPE WALK', 'BARREL BAR', 'PLANK END', 'DOUBLOON BAY', 'IRON CAPE',
  'LUCKLESS SHORE', 'JUNGLE VEIL', 'STORM ANCHOR', 'TALLOW CREEK', 'DRY DOCK', 'LAST LIGHT',
];

/* Chapter 2's grid: the caldera's own place names, so a bearing reads even
   between the five towns. */
const CALDERA_SECTOR_NAMES = [
  'CALDERA RIM', 'BASALT SPINE', 'ASH FLATS', 'SLAG WORKS', 'EMBER DOCKS', 'OBSIDIAN ROW',
  'BLACK SANDS', 'SCORIA SHELF', 'MAGMA CUT', 'CINDER PEAK', 'THE VENT', 'SMOKE HOLLOW',
  'LAVA SHORE', 'IRON FLANK', 'SOOT RIDGE', 'FUMAROLE', 'TEPHRA WALK', 'THE CRUST',
  'QUARRY NINE', 'BOILER DECK', 'RED HILL', 'GLASS FIELD', 'PUMICE RUN', 'THE KILN',
  'ANVIL POINT', 'SLAG HEAP', 'BLACK RIDGE', 'THE FORGE', 'DUST BOWL', 'ASHEN GATE',
  'MOLTEN STEP', 'THE CALDERA', 'SMOULDER BAY', 'IRONCAPE', 'LAST EMBER', 'SOUTH VENT',
];

let MIXED_SECTOR_NAMES = null;

function sectorNamesForMode() {
  const t = mapTheme();
  if (t === 'og') return CLASSIC_SECTOR_NAMES;
  return CALDERA_SECTOR_NAMES;
}

function buildCompass() {
  const strip = compassStripEl;
  if (!strip || strip.dataset.built) return;
  strip.dataset.built = '1';
  let html = '';
  for (let d = -180; d <= 540; d += 15) {
    const x = (d + 180) * COMPASS_PX;
    const norm = ((d % 360) + 360) % 360;
    const major = norm % 45 === 0;
    html += '<i class="cTick' + (major ? ' major' : '') + '" style="left:' + x + 'px"></i>';
    if (major) {
      html += '<span class="cLbl' + (norm % 90 === 0 ? ' card' : '') + '" style="left:' + x + 'px">' +
        COMPASS_LABELS[norm / 45] + '</span>';
    }
  }
  strip.innerHTML = html;
}

function updateCompass() {
  if (!compassStripEl) return;
  buildCompass();
  const hdg = ((player.yaw * 180 / Math.PI) % 360 + 360) % 360;
  const win = compassStripEl.parentNode;
  const half = ((win && win.clientWidth) || 272) / 2;
  compassStripEl.style.transform = 'translateX(' + (half - (hdg + 180) * COMPASS_PX) + 'px)';
}

function updateMapName() {
  if (!mapNameEl) return;
  // Inside a town, say so: the name matters more than the sector grid.
  let nm = '';
  for (let i = 0; i < worldPOIs.length; i++) {
    const poi = worldPOIs[i];
    if (Math.hypot(player.pos.x - poi.x, player.pos.z - poi.z) < poi.r) { nm = poi.name; break; }
  }
  if (!nm) {
    const cx = clamp(Math.floor((player.pos.x / WORLD_EDGE + 1) / 2 * 6), 0, 5);
    const cz = clamp(Math.floor((player.pos.z / WORLD_EDGE + 1) / 2 * 6), 0, 5);
    nm = sectorNamesForMode()[cz * 6 + cx] || 'THE COAST';
  }
  if (mapNameEl.dataset.sec !== nm) {
    mapNameEl.dataset.sec = nm;
    mapNameEl.textContent = nm;
  }
}

function updateHUD() {
  updateBlitzWheel();
  updateCompass();
  updateShopTimer();
  updateMapName();
  updateAmmoDial();
  const hpPct = clamp(player.hp / player.maxHp, 0, 1) * 100;
  const totalShield = player.shield + (player.overshield || 0);
  const maxBoth = player.maxShield + player.maxOvershield;
  const shPct = clamp(player.shield / maxBoth, 0, 1) * 100;
  const overPct = clamp((player.overshield || 0) / maxBoth, 0, 1) * 100;
  elHpFill.style.width = hpPct + '%';
  elShieldFill.style.width = shPct + '%';
  if (elOverFill) {
    elOverFill.style.left = shPct + '%';
    elOverFill.style.width = overPct + '%';
    elOverFill.style.display = overPct > 0.2 ? 'block' : 'none';
  }
  elHpNum.textContent = Math.ceil(player.hp);
  elShieldNum.textContent = Math.ceil(totalShield);
  if (shieldBarEl) shieldBarEl.classList.toggle('over', (player.overshield || 0) > 0.5);

  // the mode badge carries live numbers (tide, relic, blitz level, players
  // left), so it is repainted here instead of only when the match starts
  const badgeEl = document.getElementById('modeBadge');
  if (badgeEl) {
    const txt = badgeText();
    if (badgeEl.dataset.t !== txt) {
      badgeEl.dataset.t = txt;
      badgeEl.innerHTML = txt;
    }
  }

  // the breath meter shows while you are in the sea or getting it back, read
  // from the water itself so it cannot blink with player.swimming
  const breathBarEl = document.getElementById('breathBar');
  if (breathBarEl) {
    const breath = player.breath === undefined ? BREATH_MAX : player.breath;
    const frac = clamp(breath / BREATH_MAX, 0, 1);
    breathBarEl.classList.toggle('hide', !playerInSea() && frac >= 0.999);
    const bFill = document.getElementById('breathFill');
    if (bFill) bFill.style.width = (frac * 100).toFixed(1) + '%';
    const bNum = document.getElementById('breathNum');
    if (bNum) bNum.textContent = String(Math.ceil(breath));
    breathBarEl.classList.toggle('low', frac < 0.34);
  }

  if (pocketSlotEl) {
    const cd = Math.max(0, player.pocketCd || 0);
    const pk = POCKETS[player.pocketType || 'shock'] || POCKETS.shock;
    pocketFillEl.style.height = clamp(cd / pk.cd, 0, 1) * 100 + '%';
    pocketCdEl.textContent = cd > 0.05 ? String(Math.ceil(cd)) : '';
    pocketSlotEl.classList.toggle('ready', cd <= 0.05);
    if (pocketIconEl && pocketIconEl.dataset.t !== (player.pocketType || 'shock')) {
      pocketIconEl.dataset.t = player.pocketType || 'shock';
      pocketIconEl.innerHTML = GUN_ICONS[pk.icon] || '';
    }
    const pl = pocketSlotEl.querySelector('.plabel');
    if (pl) pl.textContent = pk.short;
  }
  const livesRowEl = document.getElementById('livesRow');
  if (livesRowEl) {
    const reload = isReload() || isReloadDuos();
    livesRowEl.classList.toggle('hide', !reload);
    if (reload) {
      const lives = (player.alive || player.respawnAt > 0) ? 1 + Math.max(0, player.respawnsLeft) : 0;
      for (let i = 0; i < 3; i++) livesRowEl.children[i].classList.toggle('off', i >= lives);
    }
  }
  hpBarEl.classList.toggle('low', player.hp <= 35);
  // FORTNITE keeps three piles: the wood counter is the selected material's,
  // and the brick and metal chips sit beside it (61-fortnite.js)
  const fnMode = typeof isFortnite === 'function' && isFortnite();
  document.body.classList.toggle('fn-mode', fnMode);
  elMatWood.textContent = fnMode ? (player.wood || 0) : player.wood;
  if (matWoodBigEl) matWoodBigEl.textContent = fnMode ? (player.wood || 0) : player.wood;
  const brickEl = document.getElementById('matBrick');
  const metalEl = document.getElementById('matMetal');
  if (brickEl) brickEl.textContent = String(player.brick || 0);
  if (metalEl) metalEl.textContent = String(player.metal || 0);
  // the selected pile reads bright, the other two dim
  const sel = player.buildMat || 'wood';
  ['wood', 'brick', 'metal'].forEach((m) => {
    const id = 'mat' + m.charAt(0).toUpperCase() + m.slice(1) + 'Big';
    const el = document.getElementById(id);
    if (el) el.classList.toggle('sel', sel === m);
  });
  updateHudGold();
  if (questTextEl) {
    const q = !player.spriteId ? 'Find a Sprite Pod'
      : !player.spriteExtracted ? 'Extract your Sprite'
      : 'Sprite banked';
    if (questTextEl.dataset.q !== q) {
      questTextEl.dataset.q = q;
      questTextEl.textContent = q;
      if (questCountEl) questCountEl.textContent = player.spriteExtracted ? '1/1' : '0/1';
    }
  }

  let alive = 0;
  for (const b of bots) if (b.alive && !b.boss && !b.hench) alive++;
  // The other player is a body in this match too — a teammate in a team party
  // and a rival in every other mode — and their body is not in bots here: left
  // out, the count read "1 ALIVE" with the two of you still standing.
  if (state.netGuest && net.connected && net.hostAlive) alive++;
  if (player.alive) alive++;
  aliveEl.textContent = alive;
  elimEl.textContent = player.kills;
  // who wears the crown, and how many eliminations they hold (52-kill-leader.js)
  renderKillLeaderHud();

  if (!storm.active) {
    stormLabelEl.textContent = 'STORM';
    stormBarEl.style.width = '100%';
  } else if (storm.state === 'waiting') {
    stormLabelEl.textContent = 'STORM CLOSING IN';
    const ph = STORM_PHASES[storm.phase];
    const total = ((ph && ph.wait) || Math.max(1, storm.timer)) * stormScale();
    stormBarEl.style.width = clamp(storm.timer / total, 0, 1) * 100 + '%';
  } else if (storm.state === 'closing') {
    stormLabelEl.textContent = 'STORM SHRINKING';
    stormBarEl.style.width = clamp(storm.timer / (storm.shrinkTotal || 1), 0, 1) * 100 + '%';
  } else {
    stormLabelEl.textContent = 'FINAL CIRCLE';
    stormBarEl.style.width = '0%';
  }
  if (stormTagEl) {
    if (!storm.active) {
      stormTagEl.classList.add('hide');
    } else {
      stormTagEl.classList.remove('hide');
      stormTagEl.innerHTML = storm.state === 'closing'
        ? 'SHRINKING · <b>' + storm.dps + '</b> DPS'
        : storm.state === 'waiting'
          ? 'NEXT CIRCLE IN <b>' + Math.ceil(Math.max(0, storm.timer)) + '</b>s'
          : 'FINAL CIRCLE · <b>' + storm.dps + '</b> DPS';
    }
  }
  stormTimeEl.textContent = fmtTime(storm.timer);

  // interaction prompt
  interactTarget = null;
  let promptText = '';
  const carNear = (!player.driving && player.alive && !player.dropping && !player.knocked)
    ? nearestVehicle(player.pos, 4.2) : null;
  // a hull a bot is driving: ask for a ride rather than take the wheel
  const rideNear = (!player.driving && !carNear && player.alive && !player.dropping && !player.knocked)
    ? nearestRideBoat(player.pos, 4.6) : null;
  if (state.phase === 'staging') {
    promptText = '<b>BUS IN ' + Math.max(0, Math.ceil((state.stageEnd || 0) - state.time)) + 's</b>';
  } else if (player.inBus) {
    promptText = (bus && state.time < bus.lockEnd)
      ? '<b>HOLD ON</b> · DOORS IN ' + Math.max(0, Math.ceil(bus.lockEnd - state.time)) + 's'
      : '<b>SPACE</b> JUMP';
  } else if (player.dropping) {
    const alt = Math.max(0, Math.round(player.pos.y - terrainHeight(player.pos.x, player.pos.z)));
    promptText = player.glider
      ? '<b>SPACE</b> CUT GLIDER · <b>' + alt + '</b> M'
      : '<b>SPACE</b> PULL GLIDER · <b>' + alt + '</b> M';
  } else if (player.driving) {
    // a car has no ammo counter, so the prompt line carries the speed instead
    promptText = '<b>' + Math.round(Math.abs(player.driving.speed) * 1.94) + '</b> KN · <b>E</b> TO GET OUT';
  } else if (carNear) {
    interactTarget = { type: 'vehicle', obj: carNear };
    promptText = '<b>E</b> BOARD';
  } else if (rideNear) {
    interactTarget = { type: 'ride', obj: rideNear };
    promptText = '<b>E</b> RIDE ALONG · HANDS FREE';
  } else if (player.alive && !player.dropping && !player.knocked) {
    // a rift gate takes you across the island: its ring is the door
    const gateNear = (typeof nearestRiftGate === 'function') ? nearestRiftGate(player.pos, RIFT_GATE_R + 1.6) : null;
    // execute-or-revive: the knocked enemy closest to you, if any, offers a finish
    const downedEnemy = nearestKnockedEnemy(3.6);
    const relicSite = (player.relic && state.mode === 'relic') ? nearestExtractSite(player.pos, EXTRACT_RANGE) : null;
    const site = relicSite ? null : ((player.spriteId && !player.spriteExtracted) ? nearestExtractSite(player.pos, EXTRACT_RANGE) : null);
    const van = (relicSite || site) ? null : (mateNeedsReboot() ? nearestVan(player.pos, 3.6) : null);
    if (gateNear) {
      if (gateNear.open && gateNear.twin && gateNear.twin.open) {
        interactTarget = { type: 'gate', obj: gateNear };
        const d = Math.round(Math.hypot(gateNear.x - gateNear.twin.x, gateNear.z - gateNear.twin.z));
        promptText = '<b>E</b> STEP INTO THE RIFT · <b>' + d + '</b> M';
      } else if (gateNear.open) {
        promptText = 'THE RIFT\'S TWIN IS CLOSED · THE STORM IS OVER IT';
      } else {
        promptText = 'RIFT GATE CLOSED · THE STORM IS OVER IT';
      }
    } else if (downedEnemy) {
      interactTarget = { type: 'finish', obj: downedEnemy };
      promptText = '<b>E</b> FINISH ' + String(downedEnemy.name || '').toUpperCase() + ' · <span style="opacity:.7">DENY THE REVIVE</span>';
    } else if (relicSite) {
      interactTarget = { type: 'relicbank', obj: relicSite };
      const pctR = (player.channel && player.channel.type === 'relic')
        ? Math.round(clamp((player.channel.end - state.time) / RELIC_BANK_TIME, 0, 1) * 100) + '%'
        : '';
      promptText = pctR ? '<b>BANKING THE RELIC…</b> ' + pctR : '<b>E</b> BANK THE RELIC';
    } else if (site) {
      interactTarget = { type: 'extract', obj: site };
      const pct = (player.channel && player.channel.type === 'extract')
        ? Math.round(clamp((player.channel.end - state.time) / EXTRACT_TIME, 0, 1) * 100) + '%'
        : '';
      promptText = pct ? '<b>EXTRACTING SPRITE…</b> ' + pct : '<b>E</b> EXTRACT SPRITE';
    } else if (van) {
      interactTarget = { type: 'van', obj: van };
      promptText = player.channel ? '<b>REBOOTING MATE…</b>' : '<b>E</b> REBOOT MATES';
    } else {
      const vaultNear = nearestVault(player.pos, 3.8);
      const benchNear = vaultNear ? null : nearestBench(player.pos, 3.4);
      const chest = (vaultNear || benchNear) ? null : nearestChest(3.2);
      const shore = (vaultNear || benchNear || chest) ? null : nearestLeveeSpot();
      if (vaultNear) {
        // an Infinite Invasion opens every vault: an Infinite Vault has no key
        const infVault = invMatch.active && !isOG();
        if (hasVaultKey(vaultNear.town) || infVault) {
          interactTarget = { type: 'vault', obj: vaultNear };
          const pctV = (player.channel && player.channel.type === 'vault')
            ? Math.round(clamp((player.channel.end - state.time) / VAULT_CHANNEL_TIME, 0, 1) * 100) + '%'
            : '';
          promptText = pctV ? '<b>OPENING THE VAULT…</b> ' + pctV
            : infVault
              ? '<b>HOLD E</b> OPEN ' + String(vaultNear.name).toUpperCase() + ' INFINITE VAULT · NO KEY NEEDED'
              : '<b>HOLD E</b> OPEN ' + String(vaultNear.name).toUpperCase() + ' VAULT · MYTHIC INSIDE';
        } else {
          promptText = 'VAULT SEALED · THE KEEPER HOLDS ITS KEY';
        }
      } else if (benchNear) {
        const chk = benchCheck(currentItem());
        if (chk.ok) interactTarget = { type: 'bench', obj: benchNear };
        const pctB = (player.channel && player.channel.type === 'bench')
          ? Math.round(clamp((player.channel.end - state.time) / BENCH_CHANNEL_TIME, 0, 1) * 100) + '%'
          : '';
        promptText = pctB ? '<b>WORKING THE BENCH…</b> ' + pctB : benchPrompt();
      } else if (chest) {
        interactTarget = { type: chest.deep ? 'deep' : 'chest', obj: chest };
        if (chest.deep) {
          const pct = (player.channel && player.channel.type === 'deep')
            ? Math.round(clamp((player.channel.end - state.time) / DEEP_CHANNEL_TIME, 0, 1) * 100) + '%'
            : '';
          promptText = pct ? '<b>OPENING DEEP CHEST…</b> ' + pct : '<b>HOLD E</b> DEEP CHEST';
        } else {
          promptText = quarterFlooded(chest)
            ? 'UNDER THE TIDE · WAIT FOR IT TO DROP'
            : '<b>E</b> OPEN CHEST';
        }
      } else if (shore) {
        interactTarget = { type: 'levee', obj: shore };
        promptText = player.wood >= LEVEE_COST
          ? '<b>E</b> RAISE LEVEE · <b>' + LEVEE_COST + '</b> WOOD'
          : 'NEED <b>' + LEVEE_COST + '</b> WOOD FOR A LEVEE';
      } else {
        const vm = nearestVending(player.pos, 3.4);
        if (vm) {
          interactTarget = { type: 'vending', obj: vm };
          const left = vm.stock.filter((s) => !s.bought).length;
          promptText = left
            ? '<b>E</b> BROWSE ' + left + ' GUNS · ' + VEND_PRICE + ' G EACH'
            : 'SOLD OUT';
        } else {
          const dig = nearestDig(3.4);
          if (dig) {
            interactTarget = { type: 'dig', obj: dig };
            promptText = '<b>E</b> DIG FOR A SPRITE';
          } else {
            const l = nearestLoot(3.2);
            if (l) {
              interactTarget = { type: 'loot', obj: l };
              const nm = l.item.kind === 'weapon' ? RARITY[l.item.rarity].name + ' ' + WEAPONS[l.item.type].name
                : itemLabel(l.item);
              promptText = '<b>E</b> PICK UP ' + nm.toUpperCase();
            }
          }
        }
      }
    }
  }
  // the rod has its own prompt: casting, waiting, the bite, or the reel
  const fishLine = fishingPromptLine();
  if (fishLine && (!promptText || fishState.active)) promptText = fishLine;
  if (promptText) { promptEl.innerHTML = promptText; promptEl.classList.add('on'); }
  else promptEl.classList.remove('on');

  if (player.using) {
    const total = HEALS[player.using].time;
    const p = clamp((state.time - player.useStart) / total, 0, 1);
    useBarFill.style.width = p * 100 + '%';
    useBarEl.classList.add('on');
  } else if (player.channel) {
    const total = Math.max(0.01, player.channel.end - player.channel.start);
    const p = clamp((state.time - player.channel.start) / total, 0, 1);
    useBarFill.style.width = p * 100 + '%';
    useBarEl.classList.add('on');
  } else {
    useBarEl.classList.remove('on');
  }

  buildHudEl.classList.toggle('on', buildState.active);
  if (buildState.active) {
    for (const el of buildHudEl.children) {
      el.classList.toggle('sel', el.dataset.piece === buildState.piece);
    }
  }

  renderTeamPanel();

  if (mateTimerEl) {
    const mateBot = mateOf();
    const waiting = isReloadDuos() && player.alive && !player.out &&
      !!mateBot && !mateBot.alive && !mateBot.out && mateBot.respawnAt > 0;
    mateTimerEl.classList.toggle('hide', !waiting);
    if (waiting) {
      const left = Math.max(0, mateBot.respawnAt - state.time);
      if (mateSecsEl) mateSecsEl.textContent = Math.ceil(left) + 's';
      if (mateFillEl) mateFillEl.style.width = (100 - clamp(left / SURVIVE_TIME, 0, 1) * 100).toFixed(1) + '%';
      mateTimerEl.classList.toggle('urgent', left <= 6);
    }
  }

  if (spectateEl) {
    const spec = (!player.alive && player.out && isDuos() && state.phase !== 'menu');
    spectateEl.classList.toggle('hide', !spec);
    if (spec) {
      const m = mateOf();
      if (specNameEl) specNameEl.textContent = m ? m.name.toUpperCase() : 'MATE';
      if (specHintEl) {
        specHintEl.textContent = isReloadDuos()
          ? (player.respawnAt > 0
            ? 'SURVIVE ' + Math.max(0, Math.ceil(player.respawnAt - state.time)) + 's TO BRING YOU BACK'
            : 'NO RESPAWNS LEFT')
          : (m && m.knocked) ? 'YOUR MATE IS KNOCKED'
            : (m && m.rebootT > 0.05) ? 'REBOOTING YOU · ' + Math.round(clamp(m.rebootT / REBOOT_TIME, 0, 1) * 100) + '%'
            : (m && nearestVan(m.pos, 6)) ? 'YOUR MATE IS AT A REBOOT VAN'
            : 'YOUR MATE IS HEADING TO A REBOOT VAN';
      }
    }
  }

  if (stormWarnEl) {
    const out = storm.active && storm.dps > 0 && player.alive && !player.dropping &&
      outsideStorm(player.pos.x, player.pos.z);
    stormWarnEl.classList.toggle('hide', !out);
    if (out && stormDpsEl) stormDpsEl.textContent = String(storm.dps);
  }

  if (tourneyHudEl) {
    const t = profile.tourney;    const tour = !!(state.tourneyId && t && !t.done);
    const ranked = isRanked() && (state.phase === 'play' || state.phase === 'drop');
    const on = tour || ranked;
    tourneyHudEl.classList.toggle('hide', !on);
    if (on && thPtsEl && thGameEl && thLabelEl && thUnitEl) {
      if (ranked) {
        const rp = rankedRp() + state.rpPoints;
        thLabelEl.textContent = isRankedReload() ? 'RELOAD' : 'RANKED';
        thUnitEl.textContent = 'RP';
        thPtsEl.textContent = String(rp);
        thGameEl.textContent = rankInfo(rp).name;
      } else {
        thLabelEl.textContent = 'TOURNAMENT';
        thUnitEl.textContent = 'PTS';
        thPtsEl.textContent = String(((t.pts || 0) + state.tourPoints) || 0);
        thGameEl.textContent = 'GAME ' + Math.min(TOURNEY_GAMES, t.games + 1) + '/' + TOURNEY_GAMES;
      }
    }
  }
}

/* ---------------- minimap ---------------- */
const mapCanvas = document.getElementById('minimap');
const mapCtx = mapCanvas.getContext('2d');
const MAP_SIZE = 256;
const MAP_WORLD = WORLD_SIZE * 0.82;
/* How much closer the map reads on the ground than the whole island: the arrow
   sits in the middle of it and the island turns under it, so the picture is of
   the ground around you — the whole island only on the bus and in the lobby.
   The Mini BR is a quarter the size, so its map covers its own span instead. */
const MAP_ZOOM = 3;
function mapWorldSpan() {
  return mapTheme() === 'mini' ? (MINI_R + 32) * 2 : MAP_WORLD;
}
const mapView = { cx: 0, cz: 0, world: MAP_WORLD };

/* Tap the map to pull back to the whole island and back in again: your own
   ground while you fight, the island when you are picking a drop. */
mapCanvas.addEventListener('click', () => {
  profile.mapWide = !profile.mapWide;
  saveProfile();
  sfx('switch');
  toast(profile.mapWide ? 'MAP · THE WHOLE ISLAND' : 'MAP · THE GROUND AROUND YOU', 'sub');
});

function w2m(x, z) {
  const span = mapView.world || MAP_WORLD;
  return [((x - mapView.cx) / span + 0.5) * MAP_SIZE,
    ((z - mapView.cz) / span + 0.5) * MAP_SIZE];
}

/* A flat red skull, for the boss markers on the minimap. */
function drawBossSkull(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  // cranium
  ctx.beginPath();
  ctx.arc(0, -r * 0.18, r * 0.74, 0, TAU);
  ctx.fillStyle = '#ff3b4a';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.75)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // jaw
  ctx.beginPath();
  ctx.moveTo(-r * 0.44, r * 0.34);
  ctx.lineTo(r * 0.44, r * 0.34);
  ctx.lineTo(r * 0.3, r * 0.98);
  ctx.lineTo(-r * 0.3, r * 0.98);
  ctx.closePath();
  ctx.fillStyle = '#ff3b4a';
  ctx.fill();
  ctx.stroke();
  // eye sockets and nose, cut out dark
  ctx.fillStyle = 'rgba(8,4,6,.92)';
  ctx.beginPath();
  ctx.arc(-r * 0.31, -r * 0.24, r * 0.2, 0, TAU);
  ctx.arc(r * 0.31, -r * 0.24, r * 0.2, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0, r * 0.02);
  ctx.lineTo(r * 0.13, r * 0.3);
  ctx.lineTo(-r * 0.13, r * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

let fpsClock = 0;
let fpsFrames = 0;

let mapFrame = 0;
function drawMinimap() {
  mapFrame++;
  // the frame counter still halves the exe's redraws; the page build's caller
  // already throttles it, so it draws on every call
  if (!PAGE_BUILD && (mapFrame % 2)) return;
  const ctx = mapCtx;

  /* The arrow (or your mate's, while spectating) is what the map is built
     around: it sits in the middle and the island turns under it. On the bus and
     in the pre-game lobby the whole island is shown instead, so the drop has a
     destination and the arrow travels. */
  const mapMate = (!player.alive && player.out && isDuos()) ? mateOf() : null;
  const arrowX = mapMate ? mapMate.pos.x : player.pos.x;
  const arrowZ = mapMate ? mapMate.pos.z : player.pos.z;
  const arrowYaw = mapMate ? mapMate.yaw : player.yaw;
  const wide = !!profile.mapWide || state.phase === 'staging' || player.inBus;
  // the map's own span: the caldera's whole island, or the Mini BR's quarter
  const world = mapWorldSpan();
  const span = wide ? world : world / MAP_ZOOM;
  mapView.world = span;
  mapView.cx = wide ? 0 : arrowX;
  mapView.cz = wide ? 0 : arrowZ;

  ctx.clearRect(0, 0, MAP_SIZE, MAP_SIZE);
  // the deep water out past the edge of the island, so a zoomed map is not blank
  ctx.fillStyle = '#0b2630';
  ctx.fillRect(0, 0, MAP_SIZE, MAP_SIZE);
  if (mapBaseCanvas) {
    // crop the relief to what this view covers, and stretch it over the map
    const bw = mapBaseCanvas.width;
    const crop = (span / world) * bw;
    const sx = (mapView.cx / world + 0.5) * bw - crop / 2;
    const sy = (mapView.cz / world + 0.5) * bw - crop / 2;
    ctx.drawImage(mapBaseCanvas, sx, sy, crop, crop, 0, 0, MAP_SIZE, MAP_SIZE);
  }

  // a grid, so a closer map reads distance instead of a blur
  ctx.save();
  ctx.strokeStyle = 'rgba(150,235,255,.10)';
  ctx.lineWidth = 1;
  const gStep = 40;
  const gx0 = Math.floor((mapView.cx - span / 2) / gStep) * gStep;
  for (let gx = gx0; gx <= mapView.cx + span / 2; gx += gStep) {
    const mx = w2m(gx, 0)[0];
    ctx.beginPath(); ctx.moveTo(mx, 0); ctx.lineTo(mx, MAP_SIZE); ctx.stroke();
  }
  const gz0 = Math.floor((mapView.cz - span / 2) / gStep) * gStep;
  for (let gz = gz0; gz <= mapView.cz + span / 2; gz += gStep) {
    const my = w2m(0, gz)[1];
    ctx.beginPath(); ctx.moveTo(0, my); ctx.lineTo(MAP_SIZE, my); ctx.stroke();
  }
  ctx.restore();

  // the towns: a soft footprint ringed on the ground, so a drop has a target
  if (worldPOIs.length) {
    ctx.save();
    for (let i = 0; i < worldPOIs.length; i++) {
      const poi = worldPOIs[i];
      const [ox, oy] = w2m(poi.x, poi.z);
      const orr = Math.max(5, (poi.r || 34) * (MAP_SIZE / span));
      if (ox < -orr || ox > MAP_SIZE + orr || oy < -orr || oy > MAP_SIZE + orr) continue;
      ctx.beginPath();
      ctx.arc(ox, oy, orr, 0, TAU);
      ctx.fillStyle = 'rgba(255,236,190,.10)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,236,190,.22)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  // the storm, the same drawing the full map uses: the hurt circle, the arc of
  // the close filling in, the next circle faintly and the drift of its eye
  drawStormOnMap(ctx, w2m, MAP_SIZE / span, 1);
  // the ash storm's front, sweeping across the island under the marks
  drawAshOnMap(ctx, w2m, MAP_SIZE / span, 1);
  if (storm.active) drawStormCountOn(ctx, 7, 13, 1);
  // the eruption's own clock under the storm's, the number the HUD shows
  if (caldera.active) drawEruptCountOn(ctx, 7, 24, 1);
  // the invasion's own count, under the storm's: how many Infinites are left
  if (invMatch.active) drawInfiniteCountOn(ctx, 7, 36, 1);

  // ---- town names, printed across the map in big type. Drawn after the storm
  // shade so they stay white against the purple.
  if (worldPOIs.length && !isOG()) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < worldPOIs.length; i++) {
      const poi = worldPOIs[i];
      const [tx, ty] = w2m(poi.x, poi.z);
      ctx.font = '800 10px Archivo, Inter, system-ui, sans-serif';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(3,9,12,.88)';
      ctx.strokeText(poi.name, tx, ty);
      ctx.fillStyle = 'rgba(255,255,255,.97)';
      ctx.fillText(poi.name, tx, ty);
    }
    ctx.restore();
  }

  // crates, vaults, the landing spot and pings
  drawMapMarks(ctx, w2m, MAP_SIZE / span, 1);
  // the steam vents on the ash flats and along the shore: the warm-up is the tell
  drawGeysersOnMap(ctx, w2m, MAP_SIZE / span, 1);
  // the rift gates: a ring and the diamond of the end it comes out of
  drawRiftGatesOnMap(ctx, w2m, MAP_SIZE / span, 1, 0);
  // the Rift Age's portal names and, while it runs, the tears
  drawRiftPortalsOnMap(ctx, w2m, MAP_SIZE / span, 1, 0);
  drawRiftStormOnMap(ctx, w2m, MAP_SIZE / span, 1);
  // Rift Rush's own route, the next gate in gold (57-rift-rush.js)
  drawRiftRushOnMap(ctx, w2m, MAP_SIZE / span, 1);
  // the kill leader's crown, wherever they are (52-kill-leader.js)
  drawKillLeaderOnMap(ctx, w2m, MAP_SIZE / span, 1);
  // the town squares' launch pads (55-launch-pads.js)
  drawLaunchPadsOnMap(ctx, w2m, MAP_SIZE / span, 1);

  // rift anomaly markers — what the active event has spawned
  if (anomaly.type === 'spritehunt' && anomaly.data) {
    ctx.save();
    ctx.strokeStyle = '#ffc844';
    ctx.lineWidth = 2;
    for (const m of anomaly.data) {
      if (m.opened) continue;
      const [mx, my] = w2m(m.x, m.z);
      ctx.beginPath();
      ctx.moveTo(mx - 3, my - 3);
      ctx.lineTo(mx + 3, my + 3);
      ctx.moveTo(mx + 3, my - 3);
      ctx.lineTo(mx - 3, my + 3);
      ctx.stroke();
    }
    ctx.restore();
  } else if (anomaly.type === 'stabilize' && anomaly.data && !anomaly.data.opened) {
    const [sx, sy] = w2m(anomaly.data.x, anomaly.data.z);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#d08bff';
    ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
    ctx.restore();
  } else if (anomaly.type === 'goldrush' && anomaly.data) {
    ctx.fillStyle = '#ffc844';
    for (const m of anomaly.data) {
      const [gx, gy] = w2m(m.x, m.z);
      ctx.beginPath();
      ctx.arc(gx, gy, 2.8, 0, TAU);
      ctx.fill();
    }
  } else if (anomaly.type === 'bounty' && bountyBot && bountyBot.alive && !bountyBot.dropping) {
    const [bx, by] = w2m(bountyBot.pos.x, bountyBot.pos.z);
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffc844';
    ctx.fillRect(-3.4, -3.4, 6.8, 6.8);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-3.4, -3.4, 6.8, 6.8);
    ctx.restore();
  }

  // bots — a Rift Radar in your bag puts every one of them on the map
  const radar = hasBoon('radar') || hasBoon('med_hunt');
  for (const b of bots) {
    if (!b.alive || b.dropping) continue;
    const d = Math.hypot(b.pos.x - player.pos.x, b.pos.z - player.pos.z);
    if (!radar && d > 95) continue;
    const [bx, by] = w2m(b.pos.x, b.pos.z);
    const mate = state.teamMode && b.team === player.team;
    ctx.beginPath();
    ctx.arc(bx, by, radar ? 3.6 : 3.2, 0, TAU);
    ctx.fillStyle = mate ? '#5fd0ff' : '#ff4d5e';
    ctx.fill();
    if (radar) {
      ctx.beginPath();
      ctx.arc(bx, by, 6.4, 0, TAU);
      ctx.strokeStyle = mate ? 'rgba(95,208,255,.45)' : 'rgba(255,77,94,.45)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // bosses — a big red skull, shown wherever they are on the map
  for (const b of bots) {
    if (!b.boss || !b.alive || b.out || b.dropping) continue;
    const [bx, by] = w2m(b.pos.x, b.pos.z);
    drawBossSkull(ctx, bx, by, 9);
  }

  // reboot vans
  if (isDuos()) {
    for (let i = 0; i < rebootVans.length; i++) {
      const v = rebootVans[i];
      const [vx, vy] = w2m(v.x, v.z);
      ctx.fillStyle = '#ffc844';
      ctx.fillRect(vx - 3, vy - 3, 6, 6);
      ctx.strokeStyle = 'rgba(0,0,0,.65)';
      ctx.strokeRect(vx - 3, vy - 3, 6, 6);
    }
  }

  // vending machines — gold diamonds on the map
  for (let i = 0; i < vendingMachines.length; i++) {
    const vm = vendingMachines[i];
    const [mx, my] = w2m(vm.x, vm.z);
    ctx.beginPath();
    ctx.moveTo(mx, my - 4.4);
    ctx.lineTo(mx + 4.4, my);
    ctx.lineTo(mx, my + 4.4);
    ctx.lineTo(mx - 4.4, my);
    ctx.closePath();
    ctx.fillStyle = vm.bought ? 'rgba(255,200,68,.35)' : '#ffc844';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.75)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // vehicles — a small square, lime while it is free, ink while you are in it
  for (let i = 0; i < vehicles.length; i++) {
    const vg = vehicles[i].group.position;
    const [vx, vy] = w2m(vg.x, vg.z);
    ctx.fillStyle = vehicles[i].driver === 'player' ? '#eaf3ff' : '#c2ff3d';
    ctx.fillRect(vx - 2.4, vy - 2.4, 4.8, 4.8);
    ctx.strokeStyle = 'rgba(0,0,0,.75)';
    ctx.lineWidth = 1;
    ctx.strokeRect(vx - 2.4, vy - 2.4, 4.8, 4.8);
  }

  /* Relic Run: the relic is on the map for everyone, wherever it is and
     whoever is holding it — a gold stone on the ground, and the same stone on
     the carrier once it has been picked up. Off this zoomed view it is pinned
     to the rim with a ring, so the map still says which way it is. */
  if (state.mode === 'relic') {
    let rx = 0, rz = 0, have = false;
    if (player.relic) {
      rx = player.pos.x; rz = player.pos.z; have = true;
    } else {
      for (let i = 0; i < loot.length; i++) {
        const l = loot[i];
        if (l.dead || !l.item || l.item.kind !== 'relic') continue;
        rx = l.x; rz = l.z; have = true;
        break;
      }
    }
    if (have) {
      const at = w2m(rx, rz);
      const pad = 9;
      const mx = clamp(at[0], pad, MAP_SIZE - pad);
      const my = clamp(at[1], pad, MAP_SIZE - pad);
      const pinned = mx !== at[0] || my !== at[1];
      ctx.save();
      ctx.translate(mx, my);
      if (pinned) {
        ctx.beginPath();
        ctx.arc(0, 0, 8.6, 0, TAU);
        ctx.strokeStyle = 'rgba(255,212,81,.85)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, -6.4);
      ctx.lineTo(5.4, 0);
      ctx.lineTo(0, 6.4);
      ctx.lineTo(-5.4, 0);
      ctx.closePath();
      ctx.fillStyle = '#ffd451';
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,12,3,.85)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      // the heart of the stone is pale on the ground, dark in a carrier's fist
      ctx.beginPath();
      ctx.moveTo(0, -2.7);
      ctx.lineTo(2.3, 0);
      ctx.lineTo(0, 2.7);
      ctx.lineTo(-2.3, 0);
      ctx.closePath();
      ctx.fillStyle = player.relic ? '#10243a' : '#fff6c4';
      ctx.fill();
      ctx.restore();
    }
  }

  // the arrow, in the middle of its own map: white, with the nose on your yaw
  const [px, py] = w2m(arrowX, arrowZ);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-arrowYaw + Math.PI);
  ctx.beginPath();
  ctx.moveTo(0, -9);
  ctx.lineTo(6.5, 7);
  ctx.lineTo(0, 3.5);
  ctx.lineTo(-6.5, 7);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fill();
  ctx.restore();

  // the boss mark: a ring round your own arrow while the Warden's medallion is on
  if (player.marked) {
    ctx.beginPath();
    ctx.arc(px, py, 14, 0, TAU);
    ctx.strokeStyle = 'rgba(255,77,94,.92)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

