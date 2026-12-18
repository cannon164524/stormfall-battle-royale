/* =========================================================================
   COMPETITIVE · TOURNAMENTS · CASH
   ========================================================================= */

const CASH_OFFERS = [
  { cash: 750, vb: 300 },
  { cash: 2000, vb: 900 },
  { cash: 5000, vb: 2500 },
];

function tourneyPlacePts(placement) {
  if (placement === 1) return 25;
  if (placement === 2) return 20;
  if (placement === 3) return 17;
  if (placement <= 5) return 12;
  if (placement <= 10) return 8;
  return 0;
}

function tourneyPointsFor(placement, kills) {
  return tourneyPlacePts(placement) + kills * 3;
}

/* ---------------- live points: tournament + ranked ---------------- */
const ptsFeedEl = document.getElementById('ptsFeed');

function showPointsCard(n, label, detail, kind) {
  if (!ptsFeedEl) return;
  const row = document.createElement('div');
  row.className = 'ptsRow' + (n >= 12 ? ' big' : '') + (kind ? ' ' + kind : '');
  row.innerHTML = '<span class="pAdd">+' + n + '</span><span class="pWhy"><b>' + label + '</b>' +
    (detail ? String(detail).toUpperCase() : '') + '</span>';
  ptsFeedEl.appendChild(row);
  while (ptsFeedEl.childElementCount > 4) ptsFeedEl.firstElementChild.remove();
  setTimeout(() => row.classList.add('out'), 2600);
  setTimeout(() => { if (row.parentNode) row.remove(); }, 3000);
}

function bumpPointsHud() {
  if (!tourneyHudEl) return;
  tourneyHudEl.classList.remove('bump');
  void tourneyHudEl.offsetWidth;
  tourneyHudEl.classList.add('bump');
}

function awardTourPoints(n, label, detail) {
  if (!state.tourneyId || !n) return;
  state.tourPoints += n;
  showPointsCard(n, label, detail, '');
  if (thPtsEl) thPtsEl.textContent = String(((profile.tourney && profile.tourney.pts) || 0) + state.tourPoints);
  bumpPointsHud();
  sfx('pickup');
}

function awardRankPoints(n, label, detail) {
  if (!isRanked() || !n) return;
  // a full lobby pays more per kill: half again at forty players, a fifth at
  // thirty, nothing extra at twenty
  const gain = Math.max(1, Math.round(n * (1 + 0.5 * lobbyRankBonus())));
  state.rpPoints += gain;
  showPointsCard(gain, label, detail, 'rp');
  if (thPtsEl) thPtsEl.textContent = String(rankedRp() + state.rpPoints);
  bumpPointsHud();
  sfx('pickup');
}

function updateTourPlacement() {
  if (!state.tourneyId || state.ended || !player.alive) return;
  const place = placementNow(false);
  const target = tourneyPlacePts(place);
  if (target <= state.tourPlaceAwarded) return;
  const add = target - state.tourPlaceAwarded;
  state.tourPlaceAwarded = target;
  awardTourPoints(add, place === 1 ? 'WINNER' : place <= 3 ? 'TOP ' + place : 'TOP ' + (place <= 5 ? 5 : 10), '#' + place + ' PLACE');
}

/* Reload places lower but ranks faster: 60 RP for the win, 20 for a top five. */
function rankPlaceTarget(place) {
  const bonus = 1 + 0.5 * lobbyRankBonus();
  if (isRankedReload()) return Math.round((place === 1 ? 60 : place <= 5 ? 20 : 0) * bonus);
  return Math.round((place === 1 ? 75 : place <= 5 ? 20 : 0) * bonus);
}

function updateRankPlacement() {
  if (!isRanked() || state.ended || !player.alive) return;
  const place = placementNow(false);
  const target = rankPlaceTarget(place);
  if (target <= state.rpPlaceAwarded) return;
  const add = target - state.rpPlaceAwarded;
  state.rpPlaceAwarded = target;
  awardRankPoints(add, place === 1 ? 'WINNER' : 'TOP 5', '#' + place + ' PLACE');
}

/* Ranked and tournament siphon lives with the heal helpers above. */
function syncTourPlacement(placement) {
  if (!state.tourneyId) return;
  const target = tourneyPlacePts(placement);
  if (target > state.tourPlaceAwarded) {
    state.tourPoints += target - state.tourPlaceAwarded;
    state.tourPlaceAwarded = target;
  }
}

function syncRankPlacement(placement) {
  if (!isRanked()) return;
  const target = rankPlaceTarget(placement);
  if (target > state.rpPlaceAwarded) {
    state.rpPoints += target - state.rpPlaceAwarded;
    state.rpPlaceAwarded = target;
  }
}

function tourneyPosition() {
  const t = profile.tourney;
  if (!t) return 0;
  let pos = 1;
  for (let i = 0; i < t.rivals.length; i++) if (t.rivals[i].pts > t.pts) pos++;
  return pos;
}

function normalizeTourney(t) {
  if (!t || typeof t !== 'object' || !tourneyDef(t.id)) return null;
  const rivals = Array.isArray(t.rivals)
    ? t.rivals.filter((r) => r && typeof r.name === 'string')
      .map((r) => ({ name: String(r.name).slice(0, 14), pts: Math.max(0, Math.floor(r.pts || 0)) }))
    : [];
  if (!rivals.length) return null;
  return {
    id: t.id,
    mode: tourneyDef(t.id).modes.indexOf(t.mode) >= 0 ? t.mode : tourneyDef(t.id).modes[0],
    prize: Math.max(0, Math.floor(t.prize || 0)),
    games: clamp(Math.floor(t.games || 0), 0, TOURNEY_GAMES),
    pts: Math.max(0, Math.floor(t.pts || 0)),
    rivals,
    done: !!t.done,
    won: !!t.won,
    paid: Math.max(0, Math.floor(t.paid || 0)),
    position: Math.max(0, Math.floor(t.position || 0)),
  };
}

function refreshCash() {
  const el = document.getElementById('cashAmount');
  if (el) el.textContent = String(profile.cash || 0);
}

function startTournament(id) {
  const def = tourneyDef(id);
  if (!def || profile.tourney) return;
  if (banLeft() > 0) {
    toast('SUSPENDED FOR ' + Math.ceil(banLeft() / 1000) + 's', 'sub');
    sfx('reload');
    return;
  }
  if (rankInfo(profile.rankRp || 0).tier < def.tier) {
    toast('REQUIRES ' + RANKS[def.tier].name, 'sub');
    sfx('reload');
    return;
  }
  const names = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
  const rivals = [];
  for (let i = 0; i < def.field - 1; i++) {
    rivals.push({ name: names[i % names.length] || 'Rival', pts: 0 });
  }
  profile.tourney = {
    id: def.id, mode: tourneyModeFor(def), prize: tourneyPrizeFor(def, tourneyModeFor(def)),
    games: 0, pts: 0, rivals, done: false, won: false, paid: 0, position: 0,
  };
  saveProfile();
  renderCompetitive();
  sfx('unlock');
  toast('ENTERED ' + def.name, 'sub');
}

function playTournamentGame() {
  const t = profile.tourney;
  if (!t || t.done) return;
  if (banLeft() > 0) {
    toast('SUSPENDED FOR ' + Math.ceil(banLeft() / 1000) + 's', 'sub');
    sfx('reload');
    return;
  }
  const def = tourneyDef(t.id);
  if (!def) return;
  state.tourneyId = def.id;
  setMode(t.mode || def.mode || def.modes[0]);
  audioInit();
  showMatchfinder(() => {
    if (!assets.ready) { pendingStart = true; showLoading(); return; }
    startMatch();
  });
}

function recordTourneyGame(win, placement, livePoints) {
  const t = profile.tourney;
  if (!t || t.done) return null;
  const def = tourneyDef(t.id);
  if (!def) return null;

  const pts = livePoints !== undefined
    ? Math.max(0, Math.round(livePoints))
    : tourneyPointsFor(placement, player.kills);
  t.pts += pts;
  t.games++;

  const base = 7 + def.tier * 2;
  for (let i = 0; i < t.rivals.length; i++) {
    t.rivals[i].pts += randInt(Math.max(3, base - 3), base + 9);
  }

  if (t.games >= TOURNEY_GAMES) {
    const finalPos = tourneyPosition();
    t.position = finalPos;
    t.done = true;
    if (finalPos <= def.qualify) {
      const prize = t.prize || tourneyPrizeFor(def, t.mode || def.modes[0]);
      t.won = true;
      t.paid = prize;
      profile.cash += prize;
      playReveal({
        kicker: 'TOURNAMENT PAYOUT',
        title: 'CASH PRIZE',
        name: '$' + prize,
        sub: def.name + ' · FINISHED #' + finalPos,
        art: '<div class="mini"><i class="mHead" style="background:#ffe08a"></i>' +
          '<i class="mBody" style="background:#37d96a"></i><i class="mLegs" style="background:#0b3d22"></i></div>',
      });
    }
  }
  saveProfile();
  refreshCash();
  return {
    pts, games: t.games, total: TOURNEY_GAMES,
    done: t.done, won: t.won, position: t.position,
    prize: t.prize || tourneyPrizeFor(def, t.mode || def.modes[0]), qualify: def.qualify,
  };
}

function buyVbucksWithCash(i) {
  const o = CASH_OFFERS[i];
  if (!o) return;
  if ((profile.cash || 0) < o.cash) { toast('NOT ENOUGH CASH', 'sub'); sfx('reload'); return; }
  profile.cash -= o.cash;
  profile.vbucks = Math.min(VB_CAP, profile.vbucks + o.vb);
  saveProfile();
  refreshWallet();
  renderCompetitive();
  sfx('purchase');
  toast('+' + o.vb + ' V-BUCKS', 'sub');
}

function renderCompetitive() {
  refreshCash();
  const meta = document.getElementById('compMeta');
  if (meta) meta.textContent = 'BALANCE $' + (profile.cash || 0);

  const ex = document.getElementById('compExchange');
  if (ex) {
    ex.innerHTML = CASH_OFFERS.map((o, i) =>
      '<button class="exBtn" data-offer="' + i + '"' + ((profile.cash || 0) < o.cash ? ' disabled' : '') + '>' +
      '<b>$' + o.cash.toLocaleString() + '</b><span>' + o.vb + ' V-BUCKS</span></button>'
    ).join('');
    ex.querySelectorAll('.exBtn').forEach((b) => {
      b.addEventListener('click', () => buyVbucksWithCash(parseInt(b.dataset.offer, 10)));
    });
  }

  const grid = document.getElementById('compGrid');
  const active = profile.tourney;
  const tier = rankInfo(profile.rankRp || 0).tier;

  if (grid) {
    grid.innerHTML = '';
    for (let i = 0; i < TOURNAMENTS.length; i++) {
      const def = TOURNAMENTS[i];
      const unlocked = tier >= def.tier;
      const mine = !!active && active.id === def.id;
      const card = document.createElement('div');
      card.className = 'card compCard' + (!unlocked ? ' locked' : '') + (mine ? ' equipped' : '');

      let btn = 'ENTER · FREE';
      let dis = !unlocked;
      if (mine) {
        if (active.done) { btn = active.won ? 'PAID · $' + active.paid : 'FINISH · NO PRIZE'; dis = false; }
        else { btn = 'PLAY GAME ' + Math.min(TOURNEY_GAMES, active.games + 1) + '/' + TOURNEY_GAMES; dis = false; }
      } else if (active) {
        btn = 'IN PROGRESS'; dis = true;
      } else if (!unlocked) {
        btn = 'REQUIRES ' + RANKS[def.tier].name; dis = true;
      }

      const mode = mine ? (active.mode || tourneyModeFor(def)) : tourneyModeFor(def);
      const prize = mine ? (active.prize || tourneyPrizeFor(def, mode)) : tourneyPrizeFor(def, mode);
      const modeName = MODE_DEFS[mode] ? MODE_DEFS[mode].name : mode;
      const chips = (!mine && unlocked && !active)
        ? '<div class="tmRow">' + def.modes.map((m) =>
          '<button class="tmChip' + (m === mode ? ' on' : '') + '" data-mode="' + m + '">' +
          (MODE_DEFS[m] ? MODE_DEFS[m].short : m) + '</button>').join('') + '</div>'
        : '';
      card.innerHTML =
        '<div class="rarBar" style="background:' + (mine ? '#4fc3ff' : unlocked ? '#5fd0ff' : '#5a6a7a') + '"></div>' +
        '<div class="cType">' + modeName + '</div>' +
        '<div class="cName">' + def.name + '</div>' +
        '<div class="cPrize">$' + prize.toLocaleString() + '<small>PRIZE</small></div>' +
        '<div class="cReq ' + (unlocked ? 'ok' : 'bad') + '">' + RANKS[def.tier].name + '+ REQUIRED</div>' +
        chips +
        '<div class="cType">' + TOURNEY_GAMES + ' GAMES · TOP ' + def.qualify + ' PAID</div>' +
        (mine ? '<div class="cProg">' + (active.done
          ? (active.won ? 'PAID #' + active.position : 'FINISHED #' + active.position)
          : 'GAME ' + Math.min(TOURNEY_GAMES, active.games + 1) + '/' + TOURNEY_GAMES + ' · ' + active.pts + ' PTS') + '</div>' : '') +
        '<div class="cFoot"><button class="cardBtn' + (mine && !active.done ? ' buy' : '') + '"' + (dis ? ' disabled' : '') + '>' + btn + '</button>' +
        (mine && !active.done ? '<button class="cardBtn ghost" data-left>WITHDRAW</button>' : '') + '</div>';

      card.querySelectorAll('.tmChip').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          profile.tourneyModes = profile.tourneyModes || {};
          profile.tourneyModes[def.id] = btn.dataset.mode;
          saveProfile();
          renderCompetitive();
          sfx('switch');
        });
      });

      const leaveBtn = card.querySelector('.cardBtn.ghost');
      if (leaveBtn) {
        leaveBtn.addEventListener('click', () => {
          profile.tourney = null;
          saveProfile();
          renderCompetitive();
          sfx('switch');
          toast('LEFT THE TOURNAMENT', 'sub');
        });
      }

      const b = card.querySelector('button.cardBtn');      if (!dis && b) {
        b.addEventListener('click', () => {
          audioInit();
          if (mine) {
            if (active.done) {
              profile.tourney = null;
              saveProfile();
              renderCompetitive();
              sfx('switch');
            } else {
              playTournamentGame();
            }
          } else {
            startTournament(def.id);
          }
        });
      }
      grid.appendChild(card);
    }
  }

  const wrap = document.getElementById('compBoardWrap');
  const board = document.getElementById('compBoard');
  if (wrap) wrap.classList.toggle('hide', !active);
  if (board && active) {
    const def = tourneyDef(active.id) || { qualify: 0, prize: 0 };
    const rows = active.rivals.map((r) => ({ name: r.name, pts: r.pts, me: false }));
    rows.push({ name: 'YOU', pts: active.pts, me: true });
    rows.sort((a, b) => (b.pts - a.pts) || (a.me ? -1 : 1));
    board.innerHTML = rows.map((r, i) =>
      '<div class="compRow' + (r.me ? ' me' : '') + (i + 1 > def.qualify ? ' cut' : '') + '">' +
      '<span class="pos">#' + (i + 1) + '</span>' +
      '<span class="nm">' + String(r.name).toUpperCase() + '</span>' +
      '<span class="pts">' + r.pts + '</span></div>'
    ).join('');
    const note = document.getElementById('compPayout');
    if (note) {
      const left = Math.max(0, TOURNEY_GAMES - active.games);
      note.textContent = active.done
        ? (active.won ? 'PAID · $' + active.paid + ' CASH ADDED' : 'FINISHED #' + active.position + ' · NO PAYOUT')
        : 'TOP ' + def.qualify + ' PAID · ' + left + ' GAME' + (left === 1 ? '' : 'S') + ' LEFT';
    }
  }
}

function awardBpXp(n) {
  if (!n) return;
  profile.bpXp += n;
  saveProfile();
  refreshWallet();
  claimBpTiers();
}

/* ---------------- unlock reveal ---------------- */
const revealQueue = [];
let revealActive = false;
let revealTimer = 0;

function playReveal(entry) {
  revealQueue.push(entry);
  processRevealQueue();
}

function processRevealQueue() {
  if (revealActive || !revealQueue.length) return;
  if (state.phase === 'play' || state.phase === 'drop' || state.phase === 'staging' || state.phase === 'bus') return;
  const entry = revealQueue.shift();
  const el = document.getElementById('reveal');
  if (!el) return;
  revealActive = true;
  document.getElementById('revKicker').textContent = entry.kicker || '';
  document.getElementById('revTitle').textContent = entry.title || 'UNLOCKED';
  document.getElementById('revName').textContent = entry.name || '';
  document.getElementById('revSub').textContent = entry.sub || '';
  document.getElementById('revArt').innerHTML = entry.art || '';
  el.classList.remove('hide');
  el.querySelectorAll('.revSpark').forEach((s) => s.remove());
  for (let i = 0; i < 14; i++) {
    const sp = document.createElement('div');
    sp.className = 'revSpark';
    const a = Math.random() * Math.PI * 2;
    const d = 60 + Math.random() * 160;
    sp.style.left = '50%';
    sp.style.top = '50%';
    sp.style.setProperty('--dx', Math.cos(a) * d + 'px');
    sp.style.setProperty('--dy', Math.sin(a) * d + 'px');
    sp.style.animationDelay = (Math.random() * 0.15).toFixed(2) + 's';
    el.appendChild(sp);
  }
  sfx(entry.sfx || 'unlock');
  clearTimeout(revealTimer);
  revealTimer = setTimeout(closeReveal, 4200);
}

function closeReveal() {
  clearTimeout(revealTimer);
  const el = document.getElementById('reveal');
  if (el) el.classList.add('hide');
  revealActive = false;
  if (revealQueue.length) setTimeout(processRevealQueue, 260);
}

/* ---------------- rare chest find — big in-match celebration ---------------- */
let rareFindTimer = 0;

function showRareFind(item, kicker, subLine) {
  const el = document.getElementById('rareFind');
  if (!el) return;
  const token = item.kind === 'token';
  const medal = item.kind === 'boon';
  // a fishing catch is shown on the same card as a rare find
  const caught = item.kind === 'heal';
  const mythic = !token && !medal && !caught && item.rarity >= R_MYTHIC;
  const ascendant = !mythic && !token && !medal && !caught && item.rarity >= R_ASCENDANT;
  el.dataset.tier = token || medal || caught || mythic ? 'mythic' : ascendant ? 'ascendant' : 'exotic';
  el.classList.toggle('noDim', isBlitz());

  const kick = document.getElementById('rfKicker');
  const title = document.getElementById('rfTitle');
  const name = document.getElementById('rfName');
  const sub = document.getElementById('rfSub');
  const art = document.getElementById('rfArt');
  if (kick) kick.textContent = kicker || 'RARE CHEST FIND';
  if (title) title.textContent = token ? 'RARE CHEST FIND' : medal ? 'BOSS DROP'
    : caught ? 'RARE CATCH' : RARITY[item.rarity].name.toUpperCase() + ' FOUND';
  if (name) name.textContent = token ? 'DEEP PEARL'
    : medal ? BOONS[item.type].name.toUpperCase()
    : caught ? HEALS[item.type].name.toUpperCase()
    : (RARITY[item.rarity].name + ' ' + WEAPONS[item.type].name).toUpperCase();
  if (sub) sub.textContent = subLine || (medal ? 'A MEDALLION · GRAB IT BEFORE IT VANISHES'
    : caught ? 'EATEN FROM YOUR BAG · IT HEALS YOU'
    : RARITY[item.rarity].name.toUpperCase() + ' · GRAB IT BEFORE IT VANISHES');
  if (art) art.innerHTML = token ? GUN_ICONS.token
    : medal ? (GUN_ICONS[BOONS[item.type].icon] || '')
    : caught ? (GUN_ICONS[HEALS[item.type].icon] || '')
    : (GUN_ICONS[item.type] || '');

  el.classList.remove('hide');
  el.classList.remove('on');
  void el.offsetWidth;
  el.classList.add('on');

  const sparks = document.getElementById('rfSparks');
  if (sparks) {
    sparks.innerHTML = '';
    for (let i = 0; i < 22; i++) {
      const s = document.createElement('div');
      s.className = 'rfSpark';
      const a = Math.random() * Math.PI * 2;
      const d = 120 + Math.random() * 320;
      s.style.setProperty('--dx', Math.cos(a) * d + 'px');
      s.style.setProperty('--dy', Math.sin(a) * d + 'px');
      s.style.animationDelay = (Math.random() * 0.4).toFixed(2) + 's';
      sparks.appendChild(s);
    }
  }

  sfx('unlock');
  shake(0.25);
  clearTimeout(rareFindTimer);
  rareFindTimer = setTimeout(hideRareFind, 4200);
}

function hideRareFind() {
  clearTimeout(rareFindTimer);
  const el = document.getElementById('rareFind');
  if (el) {
    el.classList.add('hide');
    el.classList.remove('on');
  }
}

