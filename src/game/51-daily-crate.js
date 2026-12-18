/* =========================================================================
   THE DAILY CRATE
   A crate lands on the lobby once a local calendar day: the day it was last
   claimed is kept on the profile, so the crate turns over at the device's own
   midnight — never UTC and never a fixed hour.

   It opens for one of four: V-Bucks, gold, a battle pass tier, or a random
   rare gun. A streak of consecutive days climbs the payout: three days in a
   row adds the bonus (the V-Bucks and the gold are doubled, the battle pass
   takes two tiers, and the gun is rolled Epic), and seven in a row gives a
   mythic roll — a random mythic weapon out of the mode's own pool.

   V-Bucks go to the wallet at once and a battle pass tier climbs the pass at
   once; the gold goes to a bank on the profile (profile.gold) and rings the
   body's purse in the next match; the gun goes to profile.crateGun and is in
   the last free slot of the kit on the next drop, once. Opening it plays the
   unlock card with the crate's own chime (sfx('crate')).

   The lobby card is the crate while it waits and the time to the next one
   once it has been opened; the seven pips are the streak, the third a bonus
   and the seventh a mythic. Everything tunable is DAILY_CRATE_* in
   01-config.js.
   ========================================================================= */

const DAILY_CRATE_ICON = '<div class="crateRevealArt">' +
  '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">' +
  '<rect x="10" y="27" width="44" height="27" rx="3"/>' +
  '<rect x="7.4" y="19" width="49.2" height="9" rx="2.6"/>' +
  '<path d="M32 19v35"/>' +
  '<path d="M32 19c-3.2-8-15-10-15-3.2 0 5 7.6 3.2 15 3.2z"/>' +
  '<path d="M32 19c3.2-8 15-10 15-3.2 0 5-7.6 3.2-15 3.2z"/>' +
  '</svg></div>';

/* The local calendar day the crate counts its days in: the same stable day the
   item shop line counts its days with. */
function dailyCrateDay(now) { return shopDayIndex(now === undefined ? Date.now() : now); }

/* The next local midnight: when the crate lands again. */
function dailyCrateNextAt(now) {
  const d = new Date(now === undefined ? Date.now() : now);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
}

function normalizeDailyCrate(c) {
  if (!c || typeof c !== 'object') return null;
  const day = Math.floor(Number(c.day));
  if (!isFinite(day) || day <= 0) return null;
  let streak = Math.max(1, Math.min(999, Math.floor(Number(c.streak) || 1)));
  // a day was missed: the run is over, so the profile does not keep a streak
  // that the next crate cannot climb from
  if (day < dailyCrateDay(Date.now()) - 1) streak = 0;
  return { day: day, streak: streak };
}

function normalizeCrateGun(g) {
  if (!g || typeof g !== 'object') return null;
  const type = String(g.type || '');
  if (!WEAPONS[type]) return null;
  return { type: type, rarity: clamp(Math.floor(Number(g.rarity) || DAILY_CRATE_RARE), 0, R_MYTHIC) };
}

/* Today's crate is waiting: the day it was last claimed is not today. */
function dailyCrateReady(now) {
  const today = dailyCrateDay(now);
  const last = profile.dailyCrate;
  return !last || last.day !== today;
}

/* The day the streak would stand at if the crate were opened now: the next day
   of the run when the last one was claimed yesterday, and day one again when a
   day was missed. */
function dailyCrateStreakNow(now) {
  const today = dailyCrateDay(now);
  const last = profile.dailyCrate;
  if (last && last.streak > 0 && last.day === today - 1) return Math.min(999, last.streak + 1);
  return 1;
}

/* The XP that reaches the next tier, or the next two on the bonus: zero when
   every tier is already in. */
function dailyCrateBpXp(bonus) {
  const want = bonus ? 2 : 1;
  const from = profile.bpXp || 0;
  let reached = 0;
  let xp = 0;
  for (let i = 0; i < BP_TIERS.length && reached < want; i++) {
    const t = BP_TIERS[i];
    if (t.xp <= from) continue;
    reached++;
    xp = t.xp - from;
  }
  return reached ? xp : 0;
}

/* What the crate holds: the weighted roll, and the top of the streak — seven
   days rolls a mythic weapon out of the mode's own pool, when it has one. */
function dailyCrateRoll(streak) {
  const bonus = streak >= DAILY_CRATE_BONUS;
  if (streak >= DAILY_CRATE_MYTHIC) {
    const pool = (typeof mythicPoolForMode === 'function') ? mythicPoolForMode() : [];
    if (pool.length) return { kind: 'mythic', type: pick(pool), bonus: true };
  }
  const W = DAILY_CRATE_WEIGHTS;
  const total = W.vb + W.gold + W.bp + W.gun;
  let r = Math.random() * total;
  let kind = 'gun';
  if ((r -= W.vb) < 0) kind = 'vb';
  else if ((r -= W.gold) < 0) kind = 'gold';
  else if ((r -= W.bp) < 0) kind = 'bp';
  return { kind: kind, bonus: bonus };
}

/* What the crate holds is paid here, and the card that says so is returned:
   the V-Bucks go to the wallet at once, the gold to its bank and the gun to
   profile.crateGun, both carried into the next drop. */
function dailyCrateReveal(roll, streak) {
  const kicker = 'DAILY CRATE · DAY ' + streak;
  const mult = roll.bonus ? DAILY_CRATE_BONUS_MULT : 1;
  if (roll.kind === 'vb') {
    const amount = DAILY_CRATE_VB * mult;
    profile.vbucks = Math.min(VB_CAP, profile.vbucks + amount);
    return {
      kicker: kicker,
      title: roll.bonus ? 'BONUS V-BUCKS' : 'V-BUCKS',
      name: amount + ' V-BUCKS',
      sub: roll.bonus ? 'THREE DAYS IN A ROW · THE BONUS DOUBLED IT' : 'ADDED TO YOUR WALLET',
      art: DAILY_CRATE_ICON,
      sfx: 'crate',
    };
  }
  if (roll.kind === 'gold') {
    const amount = DAILY_CRATE_GOLD * mult;
    profile.gold = Math.max(0, Math.floor(profile.gold || 0)) + amount;
    return {
      kicker: kicker,
      title: roll.bonus ? 'BONUS GOLD' : 'GOLD',
      name: amount + ' GOLD',
      sub: roll.bonus ? 'THREE DAYS IN A ROW · THE BONUS DOUBLED IT' : 'IT DROPS WITH YOU NEXT MATCH',
      art: DAILY_CRATE_ICON,
      sfx: 'crate',
    };
  }
  if (roll.kind === 'bp') {
    const xp = dailyCrateBpXp(roll.bonus);
    if (xp > 0) {
      const from = bpTierCount();
      awardBpXp(xp);
      const to = bpTierCount();
      const took = to - from;
      return {
        kicker: kicker,
        title: 'BATTLE PASS',
        name: took > 1 ? took + ' TIERS · TIER ' + to : (took === 1 ? 'TIER ' + to : 'THE NEXT TIER'),
        sub: !profile.battlePass ? 'THE TIER IS EARNED · THE PASS PAYS ITS REWARD'
          : roll.bonus ? 'THREE DAYS IN A ROW · THE BONUS TOOK TWO TIERS' : 'A BATTLE PASS TIER',
        art: DAILY_CRATE_ICON,
        sfx: 'crate',
      };
    }
    // every tier is already in: the crate pays V-Bucks instead
    const amount = DAILY_CRATE_VB * mult;
    profile.vbucks = Math.min(VB_CAP, profile.vbucks + amount);
    return {
      kicker: kicker,
      title: 'V-BUCKS',
      name: amount + ' V-BUCKS',
      sub: 'EVERY PASS TIER IS ALREADY IN · THE CRATE PAYS V-BUCKS',
      art: DAILY_CRATE_ICON,
      sfx: 'crate',
    };
  }
  // a gun: it is in the kit on the next drop — rare, Epic on the bonus, and a
  // mythic on the seven-day roll
  const type = (roll.type && WEAPONS[roll.type]) ? roll.type : pick(lootPoolForMode());
  const rarity = roll.kind === 'mythic' ? R_MYTHIC : (roll.bonus ? DAILY_CRATE_EPIC : DAILY_CRATE_RARE);
  profile.crateGun = { type: type, rarity: rarity };
  return {
    kicker: kicker,
    title: roll.kind === 'mythic' ? 'MYTHIC ROLL' : (roll.bonus ? 'EPIC GUN' : 'RARE GUN'),
    name: RARITY[rarity].name.toUpperCase() + ' ' + WEAPONS[type].name.toUpperCase(),
    sub: roll.kind === 'mythic' ? 'SEVEN DAYS IN A ROW · A MYTHIC ROLL'
      : 'IN YOUR KIT ON YOUR NEXT DROP',
    art: '<div class="crateRevealArt">' + (GUN_ICONS[type] || '') + '</div>',
    sfx: 'crate',
  };
}

/* Open today's crate: the streak is read and the day is written, the reward
   is paid at once, and the card plays with the crate's own chime. */
function openDailyCrate() {
  if (!dailyCrateReady()) return false;
  const now = Date.now();
  const today = dailyCrateDay(now);
  const streak = dailyCrateStreakNow(now);
  profile.dailyCrate = { day: today, streak: streak };
  const roll = dailyCrateRoll(streak);
  const entry = dailyCrateReveal(roll, streak);
  saveProfile();
  refreshWallet();
  if (typeof renderPass === 'function') renderPass();
  renderDailyCrate();
  playReveal(entry);
  return true;
}

/* The gun a daily crate opened is in the hands on the next drop: it takes the
   last free slot of the starting kit, once, so it cannot outlive that drop. */
function dailyCrateGunInto(inv) {
  const cg = profile && profile.crateGun;
  if (!cg || typeof cg.type !== 'string' || !WEAPONS[cg.type] || !inv) return false;
  for (let i = inv.length - 1; i >= 0; i--) {
    if (!inv[i]) {
      inv[i] = makeWeapon(cg.type, clamp(Math.floor(cg.rarity || 0), 0, R_MYTHIC));
      profile.crateGun = null;
      if (typeof saveProfile === 'function') saveProfile();
      return true;
    }
  }
  profile.crateGun = null;
  return false;
}

/* ---------------- the lobby card ---------------- */
function dailyCrateClock(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n) => (n < 10 ? '0' + n : String(n));
  return (h > 0 ? h + 'H ' : '') + pad(m) + 'M ' + pad(s) + 'S';
}

function dailyCrateText(id, txt) {
  const el = document.getElementById(id);
  if (el && el.textContent !== txt) el.textContent = txt;
}

/* The card: the crate while it waits and the time to the next one once it has
   been opened, and the seven pips of the streak — the third a bonus, the
   seventh a mythic. */
function renderDailyCrate() {
  const el = document.getElementById('dailyCrate');
  if (!el) return;
  const now = Date.now();
  const ready = dailyCrateReady(now);
  el.classList.toggle('ready', ready);
  const btn = document.getElementById('dailyCrateBtn');
  if (btn) btn.disabled = !ready;
  const streak = ready ? dailyCrateStreakNow(now)
    : (profile.dailyCrate ? Math.min(7, profile.dailyCrate.streak || 0) : 0);
  let kicker = 'DAILY CRATE';
  if (ready) {
    if (streak >= DAILY_CRATE_MYTHIC) kicker = 'DAILY CRATE · MYTHIC ROLL';
    else if (streak >= DAILY_CRATE_BONUS) kicker = 'DAILY CRATE · BONUS';
  } else {
    kicker = 'DAILY CRATE · OPENED';
  }
  dailyCrateText('dailyCrateKicker', kicker);
  dailyCrateText('dailyCrateTitle',
    ready ? 'OPEN THE CRATE' : 'NEXT CRATE IN ' + dailyCrateClock(dailyCrateNextAt(now) - now));
  let sub;
  if (ready) {
    if (streak >= DAILY_CRATE_MYTHIC) sub = 'DAY ' + streak + ' STREAK · A MYTHIC ROLL INSIDE';
    else if (streak >= DAILY_CRATE_BONUS) sub = 'DAY ' + streak + ' STREAK · BONUS ACTIVE';
    else sub = 'DAY ' + streak + ' STREAK · ' + (DAILY_CRATE_BONUS - streak) + ' MORE FOR THE BONUS';
  } else {
    sub = 'STREAK ' + streak + ' · CLAIM TOMORROW TO CLIMB IT';
    if (streak >= DAILY_CRATE_MYTHIC) sub = 'STREAK ' + streak + ' · TOMORROW IS A MYTHIC ROLL';
    else if (streak === DAILY_CRATE_MYTHIC - 1) sub = 'STREAK ' + streak + ' · TOMORROW ROLLS A MYTHIC';
    else if (streak === DAILY_CRATE_BONUS - 1) sub = 'STREAK ' + streak + ' · TOMORROW ADDS THE BONUS';
  }
  dailyCrateText('dailyCrateSub', sub);
  const pips = el.querySelectorAll('.cratePips i');
  for (let i = 0; i < pips.length; i++) pips[i].classList.toggle('on', i < streak);
}

const dailyCrateBtnEl = document.getElementById('dailyCrateBtn');
if (dailyCrateBtnEl) dailyCrateBtnEl.addEventListener('click', () => {
  audioInit();
  if (!openDailyCrate()) sfx('reload');
});

/* The clock runs on the lobby while it is up, so the time to the next crate is
   never a frozen number. */
setInterval(renderDailyCrate, 500);
renderDailyCrate();
