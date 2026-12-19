/* =========================================================================
   RANKED RECAP — RP swing, progress animation, rank up / down
   ========================================================================= */
let rrToken = 0;

const RR_ARC_LEN = 251.33;

function rrSetFill(pct, animated) {
  const arc = document.getElementById('rrArc');
  if (!arc) return;
  const off = RR_ARC_LEN * (1 - clamp(pct, 0, 100) / 100);
  if (!animated) {
    arc.style.transition = 'none';
    arc.style.strokeDashoffset = off;
    void arc.getBoundingClientRect();
    arc.style.transition = '';
  } else {
    arc.style.strokeDashoffset = off;
  }
}

function rrSparks() {
  const box = document.getElementById('rrSparks');
  if (!box) return;
  box.innerHTML = '';
  for (let i = 0; i < 26; i++) {
    const s = document.createElement('i');
    const a = Math.random() * Math.PI * 2;
    const d = 60 + Math.random() * 110;
    s.style.setProperty('--dx', (Math.cos(a) * d).toFixed(0) + 'px');
    s.style.setProperty('--dy', (Math.sin(a) * d).toFixed(0) + 'px');
    s.style.animationDelay = (Math.random() * 0.25).toFixed(2) + 's';
    box.appendChild(s);
  }
}

function rrCount(fromPct, toPct, ms, token) {
  const el = document.getElementById('rrPct');
  if (!el) return;
  if (fromPct === toPct) { el.textContent = Math.round(toPct) + '%'; return; }
  const t0 = performance.now();
  const step = (now) => {
    if (token !== rrToken) return;
    const t = clamp((now - t0) / Math.max(1, ms), 0, 1);
    const e = 1 - Math.pow(1 - t, 3);
    el.textContent = Math.round(fromPct + (toPct - fromPct) * e) + '%';
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/* RP the player still needs for the next tier, and what that tier is called. */
function rrMeta(info) {
  const withinEl = document.getElementById('rrWithin');
  const targetEl = document.getElementById('rrTarget');
  if (withinEl) withinEl.textContent = info.within + ' / ' + info.need + ' RP';
  if (targetEl) {
    targetEl.textContent = info.tier >= RANKS.length - 1
      ? 'TOP OF THE LADDER'
      : 'NEXT: ' + RANKS[Math.min(RANKS.length - 1, info.tier + 1)].name + ' I';
  }
}

/* The big RP number counts up instead of appearing fully formed. */
function rrCountDelta(gain) {
  const el = document.getElementById('rrDelta');
  if (!el) return;
  const token = rrToken;
  const t0 = performance.now();
  const step = (now) => {
    if (token !== rrToken) return;
    const t = clamp((now - t0) / 720, 0, 1);
    const e = 1 - Math.pow(1 - t, 3);
    const v = Math.round(gain * e);
    el.textContent = (v >= 0 ? '+' : '') + v + ' RP';
    if (t < 1) requestAnimationFrame(step);
  };
  el.textContent = (gain >= 0 ? '+' : '') + '0 RP';
  requestAnimationFrame(step);
}

function showRankedRecap(d) {
  const el = document.getElementById('rankRecap');
  if (!el) return;
  if (state.phase === 'play' || state.phase === 'drop' || state.phase === 'staging' || state.phase === 'bus') return;
  rrToken++;
  const token = rrToken;

  const before = rankInfo(d.beforeRp);
  const after = rankInfo(d.afterRp);
  const up = after.tier > before.tier;
  const down = after.tier < before.tier;

  const deltaEl = document.getElementById('rrDelta');
  deltaEl.className = 'rrDelta' + (d.gain < 0 ? ' down' : '') + ' pop';
  rrCountDelta(d.gain);

  const ladderEl = document.getElementById('rrLadder');
  if (ladderEl) ladderEl.textContent = d.ladder === 'RELOAD' ? 'RELOAD LADDER' : 'BATTLE ROYALE LADDER';
  rrMeta(before);

  const crest = document.getElementById('rrCrest');
  const nameText = document.getElementById('rrNameText');
  const rankSub = document.getElementById('rrRankSub');
  paintCrest(crest, before);
  crest.classList.remove('pop');
  nameText.textContent = before.name;
  rankSub.textContent = d.ladder === 'RELOAD' ? 'RELOAD RANK' : 'YOUR RANK';

  const arcEl = document.getElementById('rrArc');
  if (arcEl) arcEl.style.stroke = d.gain < 0 ? '#ff8a9a' : '#4f9dff';
  const wheelEl = document.getElementById('rrWheel');
  if (wheelEl) wheelEl.classList.remove('rankup', 'rankdown');
  const sparksEl = document.getElementById('rrSparks');
  if (sparksEl) sparksEl.innerHTML = '';

  document.getElementById('rrBreak').innerHTML =
    '<div class="rrRow"><span>ELIMINATIONS</span><em>' + d.kills + ' × ' + (d.perKill || 12) + '</em><b>' +
    (d.killRp < 0 ? '' : '+') + d.killRp + '</b></div>' +
    '<div class="rrRow"><span>PLACEMENT</span><em>#' + d.placement + '</em><b class="' +
    (d.placeRp < 0 ? 'neg' : '') + '">' + (d.placeRp >= 0 ? '+' : '') + d.placeRp + '</b></div>';

  const note = document.getElementById('rrNote');
  note.textContent = d.gain !== d.rawGain ? 'RANK PROTECTED · NO RP LOST'
    : (!up && !down) ? 'NO RANK CHANGE' : '';

  const pctDelta = document.getElementById('rrPctDelta');
  pctDelta.className = 'rrPctDelta';
  pctDelta.textContent = '';

  const banner = document.getElementById('rrBanner');
  banner.className = 'rrBanner';

  el.classList.remove('hide');

  const startPct = Math.round(before.progress * 100);
  const endPct = Math.round(after.progress * 100);
  rrSetFill(startPct, false);
  rrCount(startPct, startPct, 1, token);

  const finish = () => {
    if (token !== rrToken) return;
    rrMeta(after);
    if (before.name !== after.name) {
      paintCrest(crest, after);
      crest.classList.add('pop');
      nameText.textContent = after.name;
      rankSub.textContent = 'FROM ' + before.name;
    }
    if (up) pctDelta.textContent = 'RANK UP';
    else if (down) pctDelta.textContent = 'RANK DOWN';
    else pctDelta.textContent = (endPct - startPct >= 0 ? '+' : '') + (endPct - startPct) + '%';
    pctDelta.classList.toggle('neg', endPct < startPct && !up);
    pctDelta.classList.add('on');
  };

  if (!up && !down) {
    setTimeout(() => {
      if (token !== rrToken) return;
      rrSetFill(endPct, true);
      rrCount(startPct, endPct, 950, token);
      setTimeout(finish, 980);
    }, 220);
    return;
  }

  // crossed a rank: run to the edge, swap the badge, then fill the new rank
  const edge = up ? 100 : 0;
  setTimeout(() => {
    if (token !== rrToken) return;
    rrSetFill(edge, true);
    rrCount(startPct, edge, 520, token);
  }, 240);

  setTimeout(() => {
    if (token !== rrToken) return;
    paintCrest(crest, after);
    crest.classList.add('pop');
    nameText.textContent = after.name;
    rankSub.textContent = 'FROM ' + before.name;
    banner.textContent = up ? 'RANK UP' : 'RANK DOWN';
    banner.className = 'rrBanner ' + (up ? 'up' : 'down') + ' on';
    if (wheelEl) {
      wheelEl.classList.add(up ? 'rankup' : 'rankdown');
      rrSparks();
    }
    const opposite = up ? 0 : 100;
    rrSetFill(opposite, false);
    rrCount(opposite, opposite, 1, token);
    setTimeout(() => {
      if (token !== rrToken) return;
      rrSetFill(endPct, true);
      rrCount(opposite, endPct, 650, token);
      setTimeout(finish, 680);
    }, 130);
  }, 880);
}

function closeRankedRecap() {
  rrToken++;
  const el = document.getElementById('rankRecap');
  if (el) el.classList.add('hide');
  setTimeout(processRevealQueue, 300);
}

function hideRankedRecap() {
  rrToken++;
  const el = document.getElementById('rankRecap');
  if (el) el.classList.add('hide');
}

/* ---------------- rendering ---------------- */
/* The card is drawn from the same seeded look the 3D rig is built from: the
   id decides the hair, the headwear, the face, the kit and the mark, so a card
   in the locker, the shop, the podium or the crash screen is the outfit you
   will actually be seen wearing — not three colours. */
function miniHTML(sk) {
  const look = lookFor(sk && sk.id);
  const hex = (n) => '#' + (n >>> 0).toString(16).padStart(6, '0');
  const skinCss = hex(sk && sk.skin != null ? sk.skin : 0xe8b98a);
  const shirtCss = hex(sk && sk.shirt != null ? sk.shirt : 0x2f7fd8);
  const pantsCss = hex(sk && sk.pants != null ? sk.pants : 0x2a3342);
  const accentCss = hex(sk && sk.accent != null ? sk.accent : 0x1b2a40);

  // ---- kit: the pack and the cape hang behind the body, the plates on the shoulders
  let kit = '';
  if (look.kit === 'pack' || look.kit === 'pack-cape') kit += '<i class="mPack"></i>';
  if (look.kit === 'cape' || look.kit === 'pack-cape') {
    kit += '<i class="mCape" style="background:' + accentCss + '"></i>';
  }
  if (look.kit === 'shoulders' || look.kit === 'pack-cape') {
    kit += '<i class="mPad l" style="background:' + accentCss + '"></i>' +
      '<i class="mPad r" style="background:' + accentCss + '"></i>';
  }

  // ---- hair: a cap over the crown, and what falls past it at the back
  let back = '';
  let hair = '';
  if (look.hair !== 'bald') {
    if (look.hair === 'long' || look.hair === 'braid' || look.hair === 'bun') {
      back = '<i class="mBack"></i>';
    }
    hair = '<i class="mHair" style="background:' + accentCss + '"></i>';
  }
  const hat = look.hat === 'none'
    ? ''
    : '<i class="mHat" style="background:' + accentCss + '"></i>';

  // ---- the face, worn the way the rig wears it
  let face;
  if (look.face === 'paint') {
    face = '<i class="mFace" style="background:#14181f"></i>' +
      '<i class="mPaint" style="background:' + accentCss + '"></i>';
  } else if (look.face === 'visor') {
    face = '<i class="mFace" style="background:#0a0f16"></i>';
  } else if (look.face === 'mask') {
    face = '<i class="mFace" style="background:' + accentCss + '"></i>';
  } else if (look.face === 'goggles') {
    face = '<i class="mFace" style="background:#9fe8ff"></i>';
  } else {
    face = '<i class="mFace" style="background:#14181f"></i>';
  }

  // ---- the mark a handful of outfits carry
  let mark = '';
  if (look.special === 'halo') mark = '<i class="mHalo" style="background:' + accentCss + '"></i>';
  else if (look.special === 'horns') mark = '<i class="mHorns" style="background:#d8cbb0"></i>';
  else if (look.special === 'eyepatch') mark = '<i class="mPatch"></i>';
  else if (look.special === 'crest') mark = '<i class="mCrest" style="background:' + accentCss + '"></i>';
  else if (look.special === 'scarf') mark = '<i class="mScarf" style="background:' + accentCss + '"></i>';
  else if (look.special === 'bandolier') mark = '<i class="mBelt"></i>';

  return '<div class="mini b-' + look.build + '">' + kit +
    '<i class="mLegs" style="background:' + pantsCss + '"></i>' +
    '<i class="mBody" style="background:' + shirtCss + '"></i>' +
    back +
    '<i class="mHead" style="background:' + skinCss + '"></i>' +
    face + hair + hat + mark +
    '<i class="mGun"></i></div>';
}

function renderSprites() {
  const grid = document.getElementById('spriteGrid');
  if (!grid) return;
  grid.innerHTML = '';
  let owned = 0;
  SPRITE_IDS.forEach((id) => {
    const s = SPRITES[id];
    const has = ownsSprite(id);
    const lv = has ? spriteLevel(id) : 0;
    if (has) owned++;
    const equipped = profile.sprite === id;
    const d = document.createElement('div');
    d.className = 'spriteCard' + (has ? '' : ' locked') + (equipped ? ' equipped' : '');
    d.innerHTML =
      '<div class="spArt" style="color:' + s.color + '">' + spriteArt(id, !has) + '</div>' +
      '<div class="spName">' + (has ? s.name : '???') + '</div>' +
      '<div class="spRar" style="color:' + RARITY[s.rarity].color + '">' + RARITY[s.rarity].name + (lv >= 5 ? ' · MASTERED' : '') + '</div>' +
      '<div class="spDesc">' + (has ? s.desc : 'NOT COLLECTED') + '</div>' +
      '<div class="spPips">' +
        [1, 2, 3, 4, 5].map((n) => '<i class="' + (n <= lv ? 'on' : '') + '"></i>').join('') +
      '</div>' +
      (has
        ? '<button class="spBtn' + (equipped ? ' on' : '') + '" data-equip="' + id + '">' + (equipped ? 'EQUIPPED' : 'EQUIP') + '</button>'
        : '<button class="spBtn" disabled>LOCKED</button>');
    grid.appendChild(d);
  });
  grid.querySelectorAll('[data-equip]').forEach((b) => {
    b.addEventListener('click', () => {
      profile.sprite = b.dataset.equip;
      saveProfile();
      renderSprites();
      renderBoonList();
      sfx('switch');
    });
  });
  const meta = document.getElementById('spriteMeta');
  if (meta) {
    meta.textContent = owned + ' / ' + SPRITE_IDS.length + ' COLLECTED' +
      (profile.sprite ? ' · ' + SPRITES[profile.sprite].name.toUpperCase() : '');
  }
}

let pickSpriteChoice = '';

function openSpritePick(onDone) {
  const el = document.getElementById('spritePick');
  if (!el) { if (onDone) onDone(); return; }
  el.classList.remove('hide');
  pickSpriteChoice = '';
  const grid = document.getElementById('spkGrid');
  const btn = document.getElementById('spkConfirm');
  if (!grid || !btn) return;
  grid.innerHTML = '';
  SPRITE_STARTERS.forEach((id) => {
    const s = SPRITES[id];
    const d = document.createElement('div');
    d.className = 'spkItem';
    d.innerHTML =
      '<div class="spArt" style="color:' + s.color + '">' + spriteArt(id, false) + '</div>' +
      '<div class="spName">' + s.name + '</div>' +
      '<div class="spRar" style="color:' + RARITY[s.rarity].color + '">' + RARITY[s.rarity].name + '</div>' +
      '<div class="spDesc">' + s.desc + '</div>';
    d.addEventListener('click', () => {
      pickSpriteChoice = id;
      grid.querySelectorAll('.spkItem').forEach((n) => n.classList.toggle('sel', n === d));
      btn.disabled = false;
      btn.textContent = 'TAKE ' + s.name.toUpperCase();
      sfx('switch');
    });
    grid.appendChild(d);
  });
  btn.disabled = true;
  btn.textContent = 'TAKE IT';
  btn.onclick = () => {
    if (!pickSpriteChoice) return;
    profile.sprites = profile.sprites || {};
    profile.sprites[pickSpriteChoice] = { xp: 0 };
    profile.sprite = pickSpriteChoice;
    profile.spritePicked = true;
    saveProfile();
    el.classList.add('hide');
    renderSprites();
    renderBoonList();
    sfx('unlock');
    toast('SPRITE BONDED · ' + SPRITES[pickSpriteChoice].name.toUpperCase(), 'sub');
    if (onDone) setTimeout(onDone, 500);
  };
}

/* The clock under the shop head, and the swap when the line runs out. */
let shopCycleShown = null;

function updateShopTimer() {
  const now = Date.now();
  const left = Math.max(0, shopRefreshAt(now) - now);
  const el = document.getElementById('shopTimer');
  if (el) {
    const total = Math.floor(left / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (n) => (n < 10 ? '0' + n : String(n));
    const txt = (h > 0 ? h + 'H ' : '') + pad(m) + 'M ' + pad(s) + 'S';
    if (el.textContent !== txt) el.textContent = txt;
  }
  const c = shopCycle(now);
  if (shopCycleShown === null) { shopCycleShown = c; return; }
  if (shopCycleShown === c) return;
  // 12:55 has passed: the next five are on sale, and the pearl's free line
  // died with the old one — what was not taken then costs its price again
  shopCycleShown = c;
  const hadFree = !!profile.freeShop;
  if (hadFree) {
    profile.freeShop = null;
    saveProfile();
  }
  renderShop();
  sfx('reload');
  toast(hadFree ? 'ITEM SHOP · A NEW LINE IS IN · THE FREE ONE HAS ENDED' : 'ITEM SHOP · A NEW LINE IS IN', 'sub');
}

/* The shop clock runs on the lobby as well as in a match, so the line turns
   over while the menus are open and the countdown is never a frozen dash. */
setInterval(updateShopTimer, 500);

function renderShop() {
  const grid = document.getElementById('shopGrid');
  renderTokenOffer();
  if (!grid) return;
  grid.innerHTML = '';
  const pool = shopLine(Date.now());
  for (let i = 0; i < pool.length; i++) {
    const sk = pool[i];
    const owned = ownsSkin(sk.id);
    const free = skinIsFree(sk.id);
    const d = document.createElement('div');
    d.className = 'card' + (owned ? ' equipped' : '');
    // the tile wears the outfit's own colour, as a Chapter 8 shop tile does
    d.style.setProperty('--fnTint', RARITY[sk.rarity].color + '80');
    d.innerHTML =
      '<div class="rarBar" style="background:' + RARITY[sk.rarity].color + '"></div>' +
      miniHTML(sk) +
      '<div class="cName">' + sk.name + '</div>' +
      '<div class="cType">' + (sk.newDrop ? '<span class="cNew">NEW</span>' : '') + RARITY[sk.rarity].name + ' OUTFIT</div>' +
      '<div class="cFoot"><button class="cardBtn ' + (owned ? '' : 'buy') + '"' +
      (owned ? ' disabled' : '') + '>' +
      (owned ? 'OWNED' : free ? 'REDEEM · FREE' : 'BUY · ' + sk.price) + '</button></div>';
    if (!owned) d.querySelector('button').addEventListener('click', () => buySkin(sk.id));
    grid.appendChild(d);
  }
}

function renderLocker() {
  const grid = document.getElementById('lockerGrid');
  if (!grid) return;
  grid.innerHTML = '';
  let ownedCount = 0;
  for (let i = 0; i < SKINS.length; i++) {
    const sk = SKINS[i];
    const owned = ownsSkin(sk.id);
    const equipped = profile.equipped === sk.id;
    if (owned) ownedCount++;
    const d = document.createElement('div');
    d.className = 'card' + (equipped ? ' equipped' : '') + (!owned ? ' locked' : '');
    d.style.setProperty('--fnTint', RARITY[sk.rarity].color + '80');
    d.innerHTML =
      '<div class="rarBar" style="background:' + RARITY[sk.rarity].color + '"></div>' +
      miniHTML(sk) +
      '<div class="cName">' + sk.name + '</div>' +
      '<div class="cType">' + RARITY[sk.rarity].name + '</div>' +
      '<div class="cFoot"><button class="cardBtn' + (equipped ? '' : ' buy') + '"' +
      (!owned || equipped ? ' disabled' : '') + '>' +
      (equipped ? 'EQUIPPED' : owned ? 'EQUIP' : 'LOCKED') + '</button></div>';
    if (owned && !equipped) d.querySelector('button').addEventListener('click', () => equipSkin(sk.id));
    grid.appendChild(d);
  }
  const meta = document.getElementById('lockerMeta');
  if (meta) meta.textContent = ownedCount + ' / ' + SKINS.length + ' OUTFITS';
}

function renderPass() {
  const track = document.getElementById('passTrack');
  if (!track) return;
  const tier = bpTierCount();
  const stateEl = document.getElementById('passState');
  if (stateEl) stateEl.textContent = profile.battlePass ? 'OWNED · TIER ' + tier : 'NOT OWNED';
  const fill = document.getElementById('passFill');
  const maxXp = BP_TIERS[BP_TIERS.length - 1].xp;
  if (fill) fill.style.width = clamp(profile.bpXp / maxXp, 0, 1) * 100 + '%';
  const tierEl = document.getElementById('passTier');
  if (tierEl) tierEl.textContent = 'TIER ' + tier + ' / ' + BP_TIERS.length;
  const xpEl = document.getElementById('passXp');
  if (xpEl) xpEl.textContent = profile.bpXp + ' XP';

  track.innerHTML = '';
  for (let i = 0; i < BP_TIERS.length; i++) {
    const t = BP_TIERS[i];
    const reached = profile.bpXp >= t.xp;
    const claimed = profile.claimed.indexOf(i) >= 0;
    const ready = reached && profile.battlePass && !claimed;
    const d = document.createElement('div');
    d.className = 'tier' + (claimed ? ' done' : '') + (ready ? ' ready' : '');
    d.innerHTML = '<div class="tNum">TIER ' + (i + 1) + '</div>' +
      '<div class="tName">' + t.name + '</div>' +
      '<div class="tState">' + (claimed ? 'CLAIMED' : ready ? 'READY' : reached ? 'LOCKED' : t.xp + ' XP') + '</div>';
    track.appendChild(d);
  }
  refreshWallet();
}

function buySkin(id) {
  const sk = skinById(id);
  if (!sk.price || ownsSkin(id)) return;
  // The pearl's gift: no V-Bucks, but each one is redeemed in a click of its
  // own, and the right to it dies at the next 12:55. Once taken it is yours.
  if (skinIsFree(id)) {
    profile.owned.push(id);
    const f = freeShopRight();
    if (f) {
      f.ids = f.ids.filter((t) => t !== id);
      if (!f.ids.length) profile.freeShop = null;
    }
    saveProfile();
    refreshWallet();
    renderShop();
    renderLocker();
    sfx('purchase');
    playReveal({
      kicker: 'DEEP PEARL · TODAY',
      title: 'REDEEMED',
      name: sk.name,
      sub: RARITY[sk.rarity].name + ' OUTFIT · FREE, AND YOURS FOR GOOD',
      art: miniHTML(sk),
    });
    return;
  }
  if (!account.signedIn) { toast('SIGN IN TO BUY', 'sub'); sfx('reload'); openAccountGate('in'); return; }
  if (profile.vbucks < sk.price) { toast('NOT ENOUGH V-BUCKS', 'sub'); sfx('reload'); return; }
  profile.vbucks -= sk.price;
  profile.owned.push(id);
  saveProfile();
  refreshWallet();
  renderShop();
  renderLocker();
  sfx('purchase');
  playReveal({
    kicker: 'ITEM SHOP',
    title: 'PURCHASED',
    name: sk.name,
    sub: RARITY[sk.rarity].name + ' OUTFIT',
    art: miniHTML(sk),
  });
}

function equipSkin(id) {
  if (!ownsSkin(id)) return;
  profile.equipped = id;
  saveProfile();
  renderLocker();
  refreshWallet();
  sfx('switch');
}

function buyBattlePass() {
  if (profile.battlePass) return;
  if (!account.signedIn) { toast('SIGN IN TO BUY THE PASS', 'sub'); sfx('reload'); openAccountGate('in'); return; }
  if (profile.vbucks < BP_COST) { toast('NEED 1000 V-BUCKS', 'sub'); sfx('reload'); return; }
  profile.vbucks -= BP_COST;
  profile.battlePass = true;
  saveProfile();
  refreshWallet();
  renderPass();
  renderLocker();
  sfx('bpBuy');
  playReveal({
    kicker: 'SEASON ' + VERSION.season,
    title: 'BATTLE PASS',
    name: 'UNLOCKED',
    sub: 'ALL REWARDS ARE NOW YOURS TO EARN',
    art: '<div class="mini"><i class="mHead" style="background:#ffc844"></i>' +
      '<i class="mBody" style="background:#8b5cf6"></i><i class="mLegs" style="background:#2a1e4a"></i></div>',
  });
  setTimeout(() => claimBpTiers(), 900);
}

function claimBpTiers() {
  if (!profile.battlePass) { renderPass(); return; }
  let changed = false;
  for (let i = 0; i < BP_TIERS.length; i++) {
    const t = BP_TIERS[i];
    if (profile.bpXp < t.xp) break;
    if (profile.claimed.indexOf(i) >= 0) continue;
    profile.claimed.push(i);
    changed = true;
    if (t.type === 'vb') {
      profile.vbucks = Math.min(VB_CAP, profile.vbucks + t.amount);
    } else if (t.type === 'skin' && !ownsSkin(t.id)) {
      profile.owned.push(t.id);
    }
    const sk = t.type === 'skin' ? skinById(t.id) : null;
    playReveal({
      kicker: 'BATTLE PASS · TIER ' + (i + 1),
      title: 'UNLOCKED',
      name: t.name,
      sub: sk ? RARITY[sk.rarity].name + ' OUTFIT' : 'V-BUCKS',
      art: sk ? miniHTML(sk)
        : '<div class="mini"><i class="mHead" style="background:#9fe9ff"></i>' +
          '<i class="mBody" style="background:#2f8fd0"></i><i class="mLegs" style="background:#04263a"></i></div>',
    });
  }
  if (changed) {
    saveProfile();
    refreshWallet();
    renderLocker();
  }
  renderPass();
}

/* ---------------- deep pearl ----------------
   The chest find: one chest in a hundred. Picked up it sits in your boon slots
   and only pays out on a win, so it has to be earned. A win makes the five on
   sale that day free to redeem — each one still has to be taken from the shop
   in a click of its own, and each one taken is yours for good. The offer dies
   with the line at 12:55: what was not taken by then costs its price again.
   Kept in the profile with the pearl flag, so the find is remembered. */
function freeShopRight() {
  const f = profile.freeShop;
  if (!f || !Array.isArray(f.ids) || !f.ids.length) return null;
  if (Date.now() >= (f.until || 0)) return null;
  return f;
}

/* Is this outfit on today's line, and free to take before the next 12:55? */
function skinIsFree(id) {
  const f = freeShopRight();
  return !!(f && f.ids.indexOf(id) >= 0 && !ownsSkin(id));
}

/* What a pearl would make free right now: today's line, and only today's. */
function freeShopNow() {
  const ids = [];
  const line = shopLine(Date.now());
  for (let i = 0; i < line.length; i++) {
    const sk = line[i];
    if (!sk.price || ownsSkin(sk.id)) continue;
    if (ids.indexOf(sk.id) < 0) ids.push(sk.id);
  }
  return ids;
}

/* The pearl is held on the account, not spent where it is found: picking it up
   keeps it, and the store asks what to do with it. "Later" parks the offer in
   the corner of the menu until it is spent, so a find is never lost to a panel
   that was closed. Both flags live in the profile, so the offer follows the
   account onto any machine. */
function tokenHeld() {
  return !!profile.tokenPending;
}

function renderTokenOffer() {
  const card = document.getElementById('tokenOffer');
  const chip = document.getElementById('tokenChip');
  if (!card || !chip) return;
  const held = tokenHeld();
  const parked = held && !!profile.tokenOfferMin;
  card.classList.toggle('hide', !held || parked);
  chip.classList.toggle('hide', !held || !parked);
  if (parked) {
    const icon = document.getElementById('tcIcon');
    if (icon && !icon.innerHTML) icon.innerHTML = GUN_ICONS.token;
  }
}

/* Picked out of a chest: the pearl is yours, and the store will ask. */
function claimDeepPearl() {
  profile.deepPearl = true;
  profile.tokenPending = true;
  profile.tokenOfferMin = false;
  // stamp the shop cycle this pearl belongs to, so the next chest in this cycle
  // cannot hide a second one
  profile.pearlCycle = shopCycle(Date.now());
  saveProfile();
  refreshWallet();
  renderShop();
  renderTokenOffer();
  sfx('bpBuy');
  shake(0.3);
  playReveal({
    kicker: 'DEEP PEARL · FOUND',
    title: 'IT IS YOURS TO SPEND',
    name: 'HOLD ON TO IT',
    sub: 'ACTIVATE IT IN THE STORE · OR LATER, FROM THE CORNER',
    art: GUN_ICONS.token,
  });
  toast('DEEP PEARL · ACTIVATE IT IN THE STORE', 'sub');
}

/* Spend it: today's line goes free to redeem, until the next 12:55. */
function activateDeepPearl() {
  if (!account.signedIn) { toast('SIGN IN TO ACTIVATE THE PEARL', 'sub'); return; }
  const ids = freeShopNow();
  if (!ids.length) {
    // nothing on today's line is left to take: the pearl keeps for the next one
    toast('TODAY\'S LINE IS ALREADY YOURS · KEEP IT', 'sub');
    return;
  }
  profile.deepPearl = true;
  profile.tokenPending = false;
  profile.tokenOfferMin = false;
  profile.freeShop = { until: shopRefreshAt(Date.now()), ids: ids };
  saveProfile();
  refreshWallet();
  renderShop();
  renderLocker();
  renderTokenOffer();
  sfx('bpBuy');
  shake(0.3);
  playReveal({
    kicker: 'DEEP PEARL · ACTIVATED',
    title: 'TODAY IS FREE',
    name: ids.length + (ids.length === 1 ? ' OUTFIT' : ' OUTFITS'),
    sub: 'REDEEM THEM BEFORE 12:55 · WHAT YOU TAKE IS YOURS',
    art: GUN_ICONS.token,
  });
  toast('DEEP PEARL · TODAY\'S SHOP IS FREE TO REDEEM', 'sub');
}

/* Park it: the card folds away and the offer waits in the corner. */
function parkDeepPearl() {
  if (!tokenHeld() || profile.tokenOfferMin) return;
  profile.tokenOfferMin = true;
  saveProfile();
  renderTokenOffer();
  sfx('switch');
  toast('DEEP PEARL · KEPT FOR LATER, IN THE CORNER', 'sub');
}

/* The offer comes back out of the corner when it is tapped. */
function unparkDeepPearl() {
  if (!tokenHeld() || !profile.tokenOfferMin) return;
  profile.tokenOfferMin = false;
  saveProfile();
  renderTokenOffer();
  sfx('switch');
}

/* Kept in place of the old instant redeem, so an older call site still works. */
function redeemDeepPearl() {
  claimDeepPearl();
}
document.getElementById('toNow').addEventListener('click', activateDeepPearl);
document.getElementById('toLater').addEventListener('click', parkDeepPearl);
document.getElementById('toMin').addEventListener('click', parkDeepPearl);
document.getElementById('tokenChip').addEventListener('click', unparkDeepPearl);

/* A saved gift: only ids that exist, and only while the line still holds. */
function normalizeFreeShop(f) {
  if (!f || typeof f !== 'object') return null;
  const until = Math.max(0, Math.floor(f.until || 0));
  if (until <= Date.now()) return null;
  const ids = [];
  const list = Array.isArray(f.ids) ? f.ids : [];
  for (let i = 0; i < list.length; i++) {
    const id = list[i];
    if (typeof id !== 'string') continue;
    const sk = skinById(id);
    if (!sk || sk.id !== id) continue;
    if (ids.indexOf(id) < 0) ids.push(id);
  }
  if (!ids.length) return null;
  return { until: until, ids: ids };
}

function selectPocket(type) {
  if (!POCKETS[type]) return;
  profile.pocket = type;
  saveProfile();
  document.querySelectorAll('.pocketOpt').forEach((b) => {
    b.classList.toggle('sel', b.dataset.pocket === type);
  });
  sfx('switch');
}
document.querySelectorAll('.pocketOpt').forEach((b) => {
  b.addEventListener('click', () => selectPocket(b.dataset.pocket));
});

/* ---------------- menu tabs ---------------- */
function switchTab(tab) {
  state.menuTab = tab;
  const menuEl = document.getElementById('menu');
  if (menuEl) {
    menuEl.classList.remove('modesOpen', 'settingsOpen');
    // the Play room is the key art, not a page on a dark field: the art is
    // painted only while it is the room that is open
    menuEl.classList.toggle('onPlay', tab === 'play');
  }
  document.querySelectorAll('.tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.tab === tab);
  });
  const play = tab === 'play';
  const lobbyEl = document.getElementById('lobbyEl');
  const playRowEl = document.getElementById('playRowEl');
  if (lobbyEl) lobbyEl.classList.toggle('hide', !play);
  if (playRowEl) playRowEl.classList.toggle('hide', !play);
  const panels = { locker: 'panelLocker', sprites: 'panelSprites', shop: 'panelShop', pass: 'panelPass', comp: 'panelComp', mp: 'panelMp', settings: 'panelSettings', admin: 'panelAdmin' };
  Object.keys(panels).forEach((k) => {
    const el = document.getElementById(panels[k]);
    if (el) el.classList.toggle('hide', k !== tab);
  });
  // the header over the pane names the section that is open: the tab's own
  // words, or the panel's title for a section with no tab of its own
  const tabEl = document.querySelector('.tab[data-tab="' + tab + '"]');
  const tabTxt = tabEl ? (tabEl.querySelector('.tTxt') || tabEl).textContent : '';
  const panelEl = panels[tab] ? document.getElementById(panels[tab]) : null;
  const panelTitle = panelEl ? panelEl.querySelector('.mpTitle') : null;
  const paneTitleEl = document.getElementById('paneTitle');
  if (paneTitleEl) {
    paneTitleEl.textContent = (tabTxt || (panelTitle ? panelTitle.textContent : '') || 'STORMFALL').trim();
  }
  if (tab === 'shop') renderShop();
  if (tab === 'locker') renderLocker();
  if (tab === 'sprites') renderSprites();
  if (tab === 'pass') renderPass();
  if (tab === 'comp') renderCompetitive();
  if (tab === 'settings') { renderOpts(); renderKeybinds(); renderControlHints(); }
  if (tab === 'mp') mpRoomsRefresh();
  if (tab === 'admin') renderAdmin();
  refreshWallet();
  if (tab !== 'play') sfx('switch');
}

document.querySelectorAll('.tab').forEach((t) => {
  t.addEventListener('click', () => switchTab(t.dataset.tab));
});
document.querySelectorAll('[data-back]').forEach((b) => {
  b.addEventListener('click', () => {
    // the launcher's Store page is this page in an iframe: BACK goes back to
    // the launcher instead of the lobby
    if (document.body.classList.contains('launcherShell')) { backToLauncher(); return; }
    switchTab('play');
  });
});

/* The launcher's Store page: this page in an iframe, trimmed to the panel —
   the class is set before boot() runs, and the panel it opens is picked in
   boot, after the lobby's switchTab('play'). */
if (/launcher=1/.test(location.search)) document.body.classList.add('launcherShell');

function backToLauncher() {
  try {
    if (window.parent && window.parent !== window) window.parent.postMessage('stormfall:launcher-back', '*');
  } catch (err) { /* not in a frame */ }
}

const buyPassEl = document.getElementById('buyPassBtn');
if (buyPassEl) buyPassEl.addEventListener('click', buyBattlePass);
const revCloseEl = document.getElementById('revClose');
if (revCloseEl) revCloseEl.addEventListener('click', closeReveal);
const rrCloseEl = document.getElementById('rrClose');
if (rrCloseEl) rrCloseEl.addEventListener('click', closeRankedRecap);

document.querySelectorAll('.modeBtn').forEach((btn) => {
  btn.addEventListener('click', () => { setMode(btn.dataset.mode); audioInit(); sfx('reload'); });
});

const modeBarEl = document.getElementById('modeBar');
if (modeBarEl) {
  modeBarEl.addEventListener('click', () => {
    const m = document.getElementById('menu');
    if (m) m.classList.toggle('modesOpen');
    audioInit();
    sfx('reload');
  });
}
const modesCloseEl = document.getElementById('modesClose');
if (modesCloseEl) {
  modesCloseEl.addEventListener('click', (e) => {
    e.stopPropagation();
    const m = document.getElementById('menu');
    if (m) m.classList.remove('modesOpen');
    sfx('switch');
  });
}

/* ---------------- inventory ---------------- */
let invOpen = false;
let invHeld = null;

function renderInventory() {
  const grid = document.getElementById('invGrid');
  if (!grid) return;
  grid.innerHTML = '';
  for (let i = 0; i < 5; i++) {
    const it = player.inv[i];
    const d = document.createElement('div');
    d.className = 'invSlot' + (!it ? ' empty' : '') + (i === player.slot ? ' active' : '') + (invHeld === i ? ' held' : '');
    const col = it ? itemColor(it) : 'transparent';
    d.style.setProperty('--rar', col);
    if (it) {
      // the plate is the item's own colour: a gun wears its rarity, a heal or
      // a grenade its tint, so the grid reads before a single label does
      d.style.setProperty('--rarBg',
        'linear-gradient(180deg, ' + rgbaOf(col, 0.42) + ', ' + rgbaOf(col, 0.16) +
        ' 58%, rgba(6,11,18,.94))');
    }
    if (it) {
      d.innerHTML = '<div class="invIcon" style="color:' + itemColor(it) + '">' + itemIconHTML(it) + '</div>' +
        '<div class="invName">' + itemLabel(it) + '</div>' +
        '<div class="invMeta">' + itemMeta(it) + '</div>';
    } else {
      d.innerHTML = '<div class="invMeta">EMPTY</div>';
    }
    d.addEventListener('click', () => onInvSlotClick(i));
    grid.appendChild(d);
  }
  renderBoonList();
}

function onInvSlotClick(i) {
  if (invHeld === null) {
    if (!player.inv[i]) return;
    invHeld = i;
  } else if (invHeld === i) {
    invHeld = null;
  } else {
    const a = player.inv[invHeld];
    const b = player.inv[i];
    player.inv[invHeld] = b;
    player.inv[i] = a;
    if (player.slot === invHeld) player.slot = i;
    else if (player.slot === i) player.slot = invHeld;
    invHeld = null;
    sfx('reload');
    refreshHotbar();
  }
  renderInventory();
}

function dropHeldItem() {
  if (invHeld === null) return;
  const it = player.inv[invHeld];
  if (it) dropItem(it);
  player.inv[invHeld] = null;
  invHeld = null;
  refreshHotbar();
  renderInventory();
  sfx('pickup');
}

function toggleInventory(force) {
  const wasOpen = invOpen;
  const open = force === undefined ? !invOpen : !!force;
  invOpen = open;
  document.getElementById('inv').classList.toggle('hide', !open);
  if (open) {
    invHeld = null;
    renderInventory();
    aimDown = false;
    input.fire = false;
    input.fireJust = false;
    if (document.pointerLockElement) document.exitPointerLock();
  } else {
    invHeld = null;
    if (wasOpen && !COARSE && (state.phase === 'play' || state.phase === 'drop')) lockPointer();
  }
}

function dropCurrentItem() {
  if (!player.alive) return;
  const it = currentItem();
  if (!it) return;
  dropItem(it);
  player.inv[player.slot] = null;
  refreshHotbar();
  sfx('throw');
}

document.getElementById('invDrop').addEventListener('click', dropHeldItem);
document.getElementById('inv').addEventListener('click', (e) => {
  if (e.target && e.target.id === 'inv') toggleInventory(false);
});

/* vending panel */
const vendCloseEl = document.getElementById('vendClose');
if (vendCloseEl) vendCloseEl.addEventListener('click', closeVending);
const vendEl = document.getElementById('vend');
if (vendEl) {
  vendEl.addEventListener('click', (e) => {
    if (e.target === vendEl) closeVending();
  });
}
const vendListEl = document.getElementById('vendList');
if (vendListEl) {
  vendListEl.addEventListener('click', (e) => {
    const row = e.target && e.target.closest ? e.target.closest('.vendRow') : null;
    if (!row || !vendOpen) return;
    buyVending(vendOpen, parseInt(row.dataset.i, 10));
  });
}

/* ---------------- safety notice ----------------
   Every cold start opens on this before the gate or the lobby. The button is
   dead for five full seconds, so the notice cannot be skipped unseen. */
function showSafetyNotice(done) {
  const el = document.getElementById('safetyNotice');
  const btn = document.getElementById('snContinue');
  if (!el || !btn) { if (done) done(); return; }
  el.classList.remove('hide');
  el.scrollTop = 0;
  btn.disabled = true;
  let t = 5;
  btn.textContent = 'CONTINUE IN ' + t;
  const note = el.querySelector('.snCount');
  if (note) note.textContent = 'THE BUTTON OPENS IN 5 SECONDS';
  const iv = setInterval(() => {
    t--;
    if (t <= 0) {
      clearInterval(iv);
      btn.disabled = false;
      btn.textContent = 'CONTINUE — I UNDERSTAND';
      // the count is over: the line under the button says what is true now
      if (note) note.textContent = 'THIS NOTICE CANNOT BE SKIPPED';
    } else {
      btn.textContent = 'CONTINUE IN ' + t;
      if (note) note.textContent = 'THE BUTTON OPENS IN ' + t + ' SECOND' + (t === 1 ? '' : 'S');
    }
  }, 1000);
  btn.onclick = () => {
    if (btn.disabled) return;
    clearInterval(iv);
    el.classList.add('hide');
    if (done) done();
  };
}

/* ---------------- What's new ---------------- */
function showWhatsNew() {
  const el = document.getElementById('whatsNew');
  if (!el) return;
  setVersionUI();
  const btn = document.getElementById('wnClose');
  el.classList.remove('hide');
  let t = 5;
  btn.disabled = true;
  btn.textContent = 'CLOSE IN ' + t;
  const iv = setInterval(() => {
    t--;
    if (t <= 0) {
      clearInterval(iv);
      btn.disabled = false;
      btn.textContent = 'CLOSE';
    } else {
      btn.textContent = 'CLOSE IN ' + t;
    }
  }, 1000);
  btn.addEventListener('click', () => {
    if (btn.disabled) return;
    el.classList.add('hide');
    audioInit();
    sfx('pickup');
  });
}

/* A short matchmaking beat before the world builds: searching for a couple of
   seconds, then a found flourish, then the match itself. */
let mfToken = 0;

function showMatchfinder(done) {
  if (seasonIsClosed()) { showSeasonClosed(); return; }
  const el = document.getElementById('matchfinder');
  if (!el) { done(); return; }
  mfToken++;
  const token = mfToken;
  el.classList.remove('hide');
  el.dataset.state = 'searching';

  const kicker = document.getElementById('mfKicker');
  const title = document.getElementById('mfTitle');
  const bar = document.getElementById('mfBarFill');
  const modeEl = document.getElementById('mfMode');
  const playersEl = document.getElementById('mfPlayers');
  const burst = document.getElementById('mfBurst');
  const def = modeDef();
  const want = Math.max(2, (state.botsWanted || 23) + 1);

  if (kicker) kicker.textContent = 'SEARCHING FOR MATCH';
  if (title) title.textContent = 'FINDING PLAYERS';
  if (bar) bar.style.width = '6%';
  if (modeEl) modeEl.textContent = (def && def.name ? def.name : 'BATTLE ROYALE').toUpperCase();
  if (playersEl) playersEl.textContent = '0 / ' + want + ' PLAYERS';
  if (burst) burst.innerHTML = '';

  let count = 0;
  const step = setInterval(() => {
    if (token !== mfToken) return;
    count = Math.min(want, count + Math.max(1, Math.round(want / 6)));
    if (playersEl) playersEl.textContent = count + ' / ' + want + ' PLAYERS';
    if (bar) bar.style.width = Math.min(92, 6 + (count / want) * 84) + '%';
  }, 220);

  const findTimer = setTimeout(() => {
    if (token !== mfToken) return;
    clearInterval(step);
    el.dataset.state = 'found';
    if (kicker) kicker.textContent = 'MATCH FOUND';
    if (title) title.textContent = 'GET READY';
    if (bar) bar.style.width = '100%';
    if (playersEl) playersEl.textContent = want + ' / ' + want + ' PLAYERS';
    if (burst) {
      let h = '';
      for (let i = 0; i < 28; i++) {
        const a = Math.random() * Math.PI * 2;
        const d = 60 + Math.random() * 260;
        h += '<i style="--dx:' + (Math.cos(a) * d).toFixed(0) + 'px;--dy:' +
          (Math.sin(a) * d).toFixed(0) + 'px;animation-delay:' +
          (Math.random() * 0.25).toFixed(2) + 's"></i>';
      }
      burst.innerHTML = h;
    }
    sfx('unlock');
    setTimeout(() => {
      if (token !== mfToken) return;
      el.classList.add('hide');
      done();
    }, 1250);
  }, 1800 + Math.random() * 1400);

  const cancel = document.getElementById('mfCancel');
  if (cancel) {
    cancel.onclick = () => {
      mfToken++;
      clearInterval(step);
      clearTimeout(findTimer);
      el.classList.add('hide');
      sfx('reload');
    };
  }
}

/* The drop itself: the matchmaking beat, then the match. */
function deployNow() {
  showMatchfinder(() => {
    if (!assets.ready) {
      pendingStart = true;
      showLoading();
      return;
    }
    startMatch();
  });
}

document.getElementById('playBtn').addEventListener('click', () => {
  audioInit();
  if (banLeft() > 0) {
    toast('SUSPENDED · ' + Math.ceil(banLeft() / 1000) + 's', 'sub');
    sfx('reload');
    return;
  }
  // in a party only the host starts, and only once both players are ready
  if (partyInParty()) {
    if (!net.isHost) {
      toast('THE HOST STARTS THE MATCH', 'sub');
      sfx('reload');
      return;
    }
    if (!party.hostReady || !party.guestReady) {
      toast('BOTH PLAYERS MUST BE READY', 'sub');
      sfx('reload');
      return;
    }
  }
  /* On a Run the button is CONTINUE RUN: it slams straight into an invasion
     of a live match — no fresh lobby, and no first-person card, which the Run
     already answered on the way in. */
  if (runPlaylist() && onARun()) { deployLobbyRun(); return; }
  /* Battle Royale and Duos ask how you want to see the island before they drop
     you on it. Ranked and Reload never ask: first person is not there yet. */
  if (fpOfferedNow()) { openFpPick(deployNow); return; }
  deployNow();
});
const partyReadyEl = document.getElementById('partyReadyBtn');
if (partyReadyEl) partyReadyEl.addEventListener('click', partyToggleReady);

document.getElementById('againBtn').addEventListener('click', () => backToMenu());
/* ---- the hold ----
   Escape releases the mouse and offers the way out. A match cannot pause (a
   friend is in the same world), so the island keeps running behind the card
   and comes back the moment it is dismissed. */
function holdInMatch() {
  return state.phase === 'play' || state.phase === 'drop' ||
    state.phase === 'staging' || state.phase === 'bus';
}

function openHold() {
  const card = document.getElementById('holdCard');
  if (!card || !holdInMatch()) return;
  document.getElementById('holdAsk').classList.add('hide');
  document.getElementById('holdMain').classList.remove('hide');
  card.classList.remove('hide');
  input.fire = false;
  aimDown = false;
  input.fwd = 0;
  input.right = 0;
  if (document.pointerLockElement) document.exitPointerLock();
}

function closeHold() {
  const card = document.getElementById('holdCard');
  if (card) card.classList.add('hide');
}

document.getElementById('quitBtn').addEventListener('click', () => {
  openHold();
});

document.getElementById('holdResume').addEventListener('click', () => {
  closeHold();
  audioInit();
  lockPointer();
});

document.getElementById('holdLeave').addEventListener('click', () => {
  const ask = document.getElementById('holdAsk');
  const main = document.getElementById('holdMain');
  if (ask) ask.classList.remove('hide');
  if (main) main.classList.add('hide');
});

document.getElementById('holdStay').addEventListener('click', () => {
  const ask = document.getElementById('holdAsk');
  const main = document.getElementById('holdMain');
  if (ask) ask.classList.add('hide');
  if (main) main.classList.remove('hide');
});

document.getElementById('holdGo').addEventListener('click', () => {
  closeHold();
  backToMenu();
});

/* Escape: whatever overlay is up takes the key, and the bare match opens the
   hold instead. */
window.addEventListener('keydown', (e) => {
  if (e.code !== 'Escape') return;
  const showing = (id) => {
    const el = document.getElementById(id);
    return !!el && !el.classList.contains('hide');
  };
  if (showing('holdCard')) {
    const ask = document.getElementById('holdAsk');
    if (ask && !ask.classList.contains('hide')) {
      ask.classList.add('hide');
      document.getElementById('holdMain').classList.remove('hide');
      return;
    }
    closeHold();
    return;
  }
  // photo mode and the Director own the key while they are up: the frame is
  // closed or the panel is shut, and the hold card does not open behind them
  if (typeof photoModeOn === 'function' && photoModeOn()) return;
  if (typeof director !== 'undefined' && director && director.open) return;
  if (!holdInMatch() || state.deathCine || state.ended) return;
  if (showing('inv') || showing('vend') || showing('report') || showing('rankRecap') ||
      showing('accountGate') || showing('adminGate') || showing('whatsNew') ||
      showing('seasonClosed') || showing('safetyNotice') || showing('rareFind')) return;
  openHold();
});


