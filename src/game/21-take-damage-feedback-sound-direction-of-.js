/* =========================================================================
   TAKE-DAMAGE FEEDBACK — sound + direction of the shot
   ========================================================================= */
const dmgDirsEl = document.getElementById('dmgDirs');
const hurtVigEl = document.getElementById('hurtVig');
let lastHurtSfx = -99;
let hurtVigT = 0;

/* Point a marker at wherever the shot came from, relative to the camera. */
function damageDirection(src, shielded, role) {
  if (!dmgDirsEl || !src) return;
  const dx = src.x - player.pos.x;
  const dz = src.z - player.pos.z;
  if (dx * dx + dz * dz < 0.04) return;

  // direction from the player to the shot, expressed in camera orientation
  // (not camera position) so it maps cleanly onto the screen
  const d = new THREE.Vector3(dx, src.y - (player.pos.y + 1.5), dz);
  d.applyQuaternion(camera.quaternion.clone().invert());
  const behind = d.z > 0;
  let x = behind ? -d.x : d.x;
  let y = behind ? -d.y : d.y;
  if (Math.abs(x) < 1e-4 && Math.abs(y) < 1e-4) y = 1;
  const ang = Math.atan2(x, y) * 180 / Math.PI + (behind ? 180 : 0);

  const el = document.createElement('div');
  el.className = 'dmgDir' + (shielded ? ' shield' : '');
  el.style.setProperty('--ang', ang.toFixed(1) + 'deg');
  el.innerHTML = '<svg viewBox="0 0 300 300"><path d="M 90 46.1 A 120 120 0 0 1 210 46.1"/></svg>' +
    (role ? '<span class="dmgDirRole">' + role + '</span>' : '');
  dmgDirsEl.appendChild(el);
  while (dmgDirsEl.childElementCount > 4) dmgDirsEl.firstElementChild.remove();
  setTimeout(() => { if (el.parentNode) el.remove(); }, 1000);
}

function flashHurt(shieldOnly, alpha, ms) {
  if (!hurtVigEl) return;
  hurtVigEl.classList.toggle('shield', !!shieldOnly);
  hurtVigEl.classList.add('on');
  // the wash is as strong as the hit was, and as low as the health is
  hurtVigEl.style.opacity = String(clamp(alpha === undefined ? 1 : alpha, 0, 1));
  clearTimeout(hurtVigT);
  hurtVigT = setTimeout(() => {
    hurtVigEl.classList.remove('on');
    hurtVigEl.style.opacity = '';
  }, ms || 130);
}

function hurtFeedback(shieldPart, healthPart, fromPos, attackerRole) {
  const tookHealth = healthPart > 0.5;
  const tookShield = shieldPart > 0.5;

  if (state.time - lastHurtSfx > 0.045) {
    lastHurtSfx = state.time;
    if (tookShield) sfx('shieldHit');
    else if (tookHealth) sfx('hurt');
    else sfx('hit');
  }

  /* Red wash and shake scale with both numbers: how much of the bar this shot
     took, and how little health is left after it. Low health dominates — a hit
     at 20 hp goes almost fully red — while even a graze at full health stays
     clearly visible. */
  const max = Math.max(1, player.maxHp || 100);
  const dmgFrac = clamp((shieldPart + healthPart) / max, 0, 1);
  const low = clamp(1 - player.hp / max, 0, 1);
  const severity = clamp(dmgFrac * 0.75 + low * 0.9, 0, 1.25);
  // every hit turns the screen red, shield or health: the wash is the hurt
  flashHurt(false, clamp(0.45 + severity * 0.65, 0.45, 1), 200 + severity * 450);
  shake(clamp(0.03 + dmgFrac * 0.38 + low * 0.28, 0.03, 0.7));
  if (fromPos) damageDirection(fromPos, !tookHealth && tookShield, attackerRole);
}

const feedEl = document.getElementById('feed');

/* The feed says how it happened, not just that it did: every gun has a line of
   its own, and the storm, a fall, a dropped connection and The Roll read as
   themselves instead of as a shot.

   Both names in a row are a player, so both are bold: the killer is written
   around the line, and %V stands in for the victim inside it. */
const FEED_SPECIAL = {
  storm: 'swallowed %V',
  'the storm': 'swallowed %V',
  'the fall': 'dropped %V',
  disconnected: 'cut %V from the match',
  'the roll': 'rolled %V out',
};

/* Who was holding what: your own slot, or the gun the bot carries. A killer
   whose gun is not known here simply reads as a plain elimination. */
function feedWeaponType(killerName) {
  const name = String(killerName || '');
  if (/^you$/i.test(name)) {
    const w = player.inv && player.inv[player.slot];
    return w && w.type && WEAPONS[w.type] ? w.type : '';
  }
  const b = bots.find((o) => o.name === name);
  return b && b.weapon && b.weapon.type ? b.weapon.type : '';
}

/* The line itself, with %V left where the victim's name goes. */
function feedPhrase(type, victim) {
  const w = type ? WEAPONS[type] : null;
  if (!w) return 'eliminated %V';
  const you = /^you$/i.test(String(victim));
  // the victim is your own body: "blew your head off", never "You's"
  if (w.onHit === 'explode') return 'blew %V up';
  if ((w.pellets || 1) > 1) return 'blew ' + (you ? 'your' : "%V's") + ' head off';
  if (w.sfx === 'rail') return 'vaporised %V';
  if (w.sfx === 'smg') return 'gunned down %V';
  if (w.sfx === 'lmg') return 'mowed down %V';
  if (w.sfx === 'ar') return 'lasered %V';
  if (w.sfx === 'sniper' || w.sfx === 'hunting' || w.sfx === 'lever') {
    return (w.scope === 'sniper' ? 'sniped ' : 'picked off ') + '%V';
  }
  if (w.sfx === 'pistol') return 'glocked down %V';
  return 'eliminated %V';
}

function addFeed(killer, victim, mine, weaponType) {
  const row = document.createElement('div');
  row.className = 'feedRow' + (mine ? ' you' : '');
  const name = String(killer || 'Storm');
  const victimName = String(victim);
  const phrase = FEED_SPECIAL[name.toLowerCase()] ||
    feedPhrase(weaponType || feedWeaponType(name), victimName);
  // every name in the feed is a player: both ends of the line are bold
  row.innerHTML = '<b>' + name + '</b> ' +
    phrase.replace('%V', '<b>' + victimName + '</b>');
  feedEl.appendChild(row);
  while (feedEl.childElementCount > 5) feedEl.firstElementChild.remove();
  setTimeout(() => { if (row.parentNode) row.remove(); }, 7000);
}

const toastsEl = document.getElementById('toasts');
function toast(text, cls) {
  // nothing but the card belongs on screen while the death or win card is up
  if (state.deathCine) return;
  const el = document.createElement('div');
  el.className = 'toast' + (cls ? ' ' + cls : '');
  el.textContent = text;
  toastsEl.appendChild(el);
  while (toastsEl.childElementCount > 3) toastsEl.firstElementChild.remove();
  setTimeout(() => { if (el.parentNode) el.remove(); }, 1900);
}

/* Big event cards: elimination, knock, team wipe, storm, respawn. */
const ANN_ICONS = {
  skull: SKULL_SVG,
  knock: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"><path d="M24 8v13M13 15l6 8M35 15l-6 8"/><circle cx="24" cy="34" r="8"/></svg>',
  storm: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M8 18c6-6 12 6 18 0s10-4 14 0"/><path d="M8 30c6-6 12 6 18 0s10-4 14 0"/></svg>',
  up: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M24 38V12M14 22l10-10 10 10"/></svg>',
  hit: '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><circle cx="24" cy="24" r="9"/><path d="M24 6v7M24 35v7M6 24h7M35 24h7"/></svg>',
};

function announce(opts) {
  if (!toastsEl) return;
  if (state.deathCine) return;   // the card is the only thing on screen then
  const impact = opts.kind === 'kill' || opts.kind === 'knock';
  const el = document.createElement('div');
  el.className = 'ann ' + (opts.kind || '') + (impact ? ' impact' : '');
  el.innerHTML =
    (opts.icon ? '<div class="annIcon">' + opts.icon + '</div>' : '') +
    '<div class="annBody">' +
    '<div class="annKicker">' + (opts.kicker || '') + '</div>' +
    '<div class="annTitle">' + (opts.title || '') + '</div>' +
    (opts.sub ? '<div class="annSub">' + opts.sub + '</div>' : '') +
    '</div><div class="annBar"></div>';
  if (impact) {
    const burst = document.createElement('div');
    burst.className = 'annBurst';
    el.appendChild(burst);
  }
  toastsEl.appendChild(el);
  while (toastsEl.childElementCount > 2) toastsEl.firstElementChild.remove();
  const dur = opts.dur || 2600;
  const bar = el.querySelector('.annBar');
  if (bar) bar.style.animationDuration = dur + 'ms';
  setTimeout(() => el.classList.add('out'), dur);
  setTimeout(() => { if (el.parentNode) el.remove(); }, dur + 430);
}

/* The knock / elimination banner: one card, gold for a knock, red with a
   skull for a kill. It punches in, sweeps a highlight across, shakes once and
   lifts away. */
const resultCardEl = document.getElementById('resultCard');
const rcTitleEl = document.getElementById('rcTitle');
const rcNameEl = document.getElementById('rcName');
const rcIconEl = document.getElementById('rcIcon');
let rcInTimer = 0;
let rcOutTimer = 0;

function showResultCard(kind, name) {
  if (!resultCardEl) return;
  const kill = kind === 'kill';
  clearTimeout(rcInTimer);
  clearTimeout(rcOutTimer);
  resultCardEl.classList.remove('on', 'out', 'hide', 'kill', 'knock');
  void resultCardEl.offsetWidth;
  resultCardEl.classList.add(kill ? 'kill' : 'knock');
  if (rcTitleEl) rcTitleEl.textContent = kill ? 'ELIMINATED!' : 'KNOCKED!';
  if (rcNameEl) rcNameEl.textContent = name || '';
  if (rcIconEl) rcIconEl.innerHTML = kill ? SKULL_SVG : ANN_ICONS.knock;
  resultCardEl.classList.add('on');
  rcInTimer = setTimeout(() => {
    resultCardEl.classList.remove('on');
    resultCardEl.classList.add('out');
    rcOutTimer = setTimeout(() => {
      resultCardEl.classList.remove('out');
      resultCardEl.classList.add('hide');
    }, 380);
  }, 2100);
}

/* hard-hit feedback for a kill or knock */
function killPulse() {
  shake(0.2);
  const f = document.getElementById('killFlash');
  if (!f) return;
  f.classList.remove('on');
  void f.offsetWidth;
  f.classList.add('on');
}

