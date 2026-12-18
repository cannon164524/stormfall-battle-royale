/* =========================================================================
   ELIMINATION MEDALS
   A medal is a mark for how an elimination was taken: a double, triple, quad
   or rampage in one breath, a headshot, a long shot, a point blank, a clutch
   at the edge of dying, or a boss put down. It rides the kill feed, under
   the line it was taken for, in its own colour and heavier than a feed row,
   with its own chime (sfx('medal')) and the career count kept on the
   profile (profile.medals).

   Everything tunable is MEDAL_* in 01-config.js: the window a run of
   eliminations counts as one breath, how far a long shot has to be, how
   close a point blank has to be, and how low a clutch is taken.
   ========================================================================= */

const MEDALS = {
  rampage:    { name: 'RAMPAGE',     col: '#ffd23f', big: true },
  quad:       { name: 'QUAD KILL',   col: '#ffd23f', big: true },
  triple:     { name: 'TRIPLE KILL', col: '#ffd23f', big: false },
  double:     { name: 'DOUBLE KILL', col: '#7fe3ff', big: false },
  headshot:   { name: 'HEADSHOT',    col: '#ffd23f', big: false },
  longshot:   { name: 'LONGSHOT',    col: '#7fe3ff', big: false },
  pointblank: { name: 'POINT BLANK', col: '#7fe3ff', big: false },
  clutch:     { name: 'CLUTCH',      col: '#ff7fd0', big: true },
  boss:       { name: 'BOSS SLAYER', col: '#ffd23f', big: true },
};

/* One elimination, read for every medal it earns. `head` is whether the last
   round went through the head; the number of eliminations taken in the last
   MEDAL_WINDOW seconds marks the doubles and up. */
function medalsKill(b, weaponType, head) {
  if (!b || state.phase === 'staging' || state.ended) return;
  const now = state.time;
  // a new match starts the clock again: the eliminations of the last one are gone
  if (now < medals.lastTime) medals.times.length = 0;
  medals.lastTime = now;
  const times = medals.times;
  for (let i = times.length - 1; i >= 0; i--) {
    if (now - times[i] > MEDAL_WINDOW) times.splice(i, 1);
  }
  times.push(now);
  const list = [];
  const dist = Math.hypot(b.pos.x - player.pos.x, b.pos.z - player.pos.z);
  const run = times.length;
  if (run >= 5) list.push('rampage');
  else if (run === 4) list.push('quad');
  else if (run === 3) list.push('triple');
  else if (run === 2) list.push('double');
  if (b.boss) list.push('boss');
  if (head) list.push('headshot');
  if (dist >= MEDAL_LONGSHOT) list.push('longshot');
  // a point blank is a shotgun (a gun that loads shells) at arm's length
  const wt = weaponType && WEAPONS[weaponType];
  if (dist <= MEDAL_POINTBLANK && wt && wt.ammo === 'shells') list.push('pointblank');
  if (player.hp <= MEDAL_CLUTCH_HP) list.push('clutch');
  if (!list.length) return;
  for (let i = 0; i < list.length; i++) medalShow(list[i], i);
  sfx('medal');
}

/* One medal rides the kill feed: a row under the elimination it was taken
   for, in the medal's own colour, and the career count is kept on the
   profile — so the count and the row say the same number. */
function medalShow(id, i) {
  const m = MEDALS[id];
  if (!m) return;
  profile.medals = profile.medals || {};
  profile.medals[id] = (profile.medals[id] || 0) + 1;
  const count = profile.medals[id];
  if (typeof saveProfile === 'function') saveProfile();
  const feed = document.getElementById('feed');
  if (!feed) return;
  setTimeout(() => {
    const row = document.createElement('div');
    row.className = 'feedRow medal' + (m.big ? ' big' : '');
    row.style.borderLeftColor = m.col;
    row.style.color = m.col;
    const star = document.createElement('span');
    star.className = 'mStar';
    star.textContent = '★ ';
    row.appendChild(star);
    row.appendChild(document.createTextNode(m.name + (count > 1 ? ' · ' + count : '')));
    feed.appendChild(row);
    while (feed.childElementCount > 6) feed.firstElementChild.remove();
    setTimeout(() => { if (row.parentNode) row.remove(); }, 7000);
  }, 90 + i * 280);
}
