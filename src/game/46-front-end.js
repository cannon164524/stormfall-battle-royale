/* =========================================================================
   THE FRONT END AS FORTNITE INFINITE DRAWS IT

   The lobby's card holds the mode in two lines, a rose settings chip, the
   seasonal chip and the yellow button; the top right holds the Infinite Level
   orb and the personal best. Everything on it is read from the game rather than
   written by hand, so this file is the one place that fills it.

   The two chips open what they name: the settings chip opens the match brief
   along the right of the room, the sprite chip goes to the collection. Both
   close again when a tab is picked, which is what switchTab does.

   Nothing here adds a feature. Every value it prints already exists — the mode
   from setMode(), the level and the best from the Infinite Royale in
   renderInfinitePanel(), the outfit from refreshWallet().
   ========================================================================= */

/* The line on the settings chip, in the shape Fortnite writes it: the squad size
   first, then what the lobby is made of ("Solo · 20 Bots", "Duo · Reload Duos").
   A mode whose own name already says the squad size does not repeat it. */
function fnModeChipText(def) {
  const d = def || modeDef();
  if (!d) return 'Solo · 20 Bots';
  const squad = d.toggle ? 'Duo' : 'Solo';
  if (d.adjustable) return squad + ' · ' + plannedBotCount() + ' Bots';
  const name = String(d.name || d.short);
  if (name.toLowerCase().indexOf(squad.toLowerCase()) === 0) return squad;
  return squad + ' · ' + name;
}

/* The mode's name, split the way the card wants it: Fortnite stacks "BATTLE"
   over "ROYALE", and a three-word name breaks in the middle rather than onto
   three lines. A name that is one word stays on one line. */
function fnModeLines(def) {
  const d = def || modeDef();
  const words = String(d ? d.name : 'BATTLE ROYALE').trim().split(/\s+/);
  if (words.length < 2) return [words[0] || 'BATTLE ROYALE'];
  const half = Math.ceil(words.length / 2);
  return [words.slice(0, half).join(' '), words.slice(half).join(' ')];
}

function renderFrontEnd() {
  const d = modeDef();
  const title = document.getElementById('fnModeTitle');
  if (title) {
    const lines = fnModeLines(d).join('\n');
    if (title.dataset.lines !== lines) {
      title.dataset.lines = lines;
      title.innerHTML = fnModeLines(d).map((s) => '<span>' + s + '</span>').join('');
    }
  }
  const chip = document.getElementById('fnChipMode');
  if (chip) {
    const want = fnModeChipText(d);
    if (chip.textContent !== want) chip.textContent = want;
  }
  // the plate over the figure: the player's own name, read from the account
  // button, which the account code already keeps in step; and the badge beside
  // it carries the level — the battle pass tier is the one number that counts
  const nameEl = document.getElementById('lobbyHeroName');
  if (nameEl) {
    const entry = document.getElementById('accEntry');
    const signed = entry && entry.textContent && entry.textContent.trim() !== 'SIGN IN';
    const who = signed ? entry.textContent.trim() : 'YOU';
    if (nameEl.textContent !== who) nameEl.textContent = who;
  }
  const meta = document.querySelector('#lobbyHero .heroMeta');
  if (meta) {
    const lvl = Math.max(1, Math.floor(bpTierCount()));
    if (meta.dataset.lvl !== String(lvl)) meta.dataset.lvl = String(lvl);
  }
}

/* The chips and the burger. The settings chip shows the sheet that holds the
   lobby size, the pocket item, the modifiers, the rank, the contracts and the
   Run; the sprite chip is the collection; the burger is settings proper. */
const fnSettingsChipEl = document.getElementById('fnSettingsChip');
if (fnSettingsChipEl) {
  fnSettingsChipEl.addEventListener('click', () => {
    const m = document.getElementById('menu');
    if (!m) return;
    const open = !m.classList.contains('settingsOpen');
    m.classList.remove('modesOpen');
    m.classList.toggle('settingsOpen', open);
    sfx(open ? 'switch' : 'reload');
  });
}

/* The gear in the card's corner opens the mode shelf: every mode the game has,
   in one sheet, and picking one closes it. The mode's own name opens it too,
   because on the card that name is what the picker is for. */
function fnToggleModeShelf() {
  const m = document.getElementById('menu');
  if (!m) return;
  const open = !m.classList.contains('modesOpen');
  m.classList.remove('settingsOpen');
  m.classList.toggle('modesOpen', open);
  audioInit();
  sfx(open ? 'reload' : 'switch');
}

const fnBriefBtnEl = document.getElementById('fnBriefBtn');
if (fnBriefBtnEl) fnBriefBtnEl.addEventListener('click', fnToggleModeShelf);

const fnModeTitleEl = document.getElementById('fnModeTitle');
if (fnModeTitleEl) {
  fnModeTitleEl.style.cursor = 'pointer';
  fnModeTitleEl.addEventListener('click', fnToggleModeShelf);
}

const fnSpriteChipEl = document.getElementById('fnSpriteChip');
if (fnSpriteChipEl) {
  fnSpriteChipEl.addEventListener('click', () => { audioInit(); switchTab('sprites'); });
}

const fnMenuBtnEl = document.getElementById('fnMenuBtn');
if (fnMenuBtnEl) {
  fnMenuBtnEl.addEventListener('click', () => { audioInit(); switchTab('settings'); });
}

/* The hero's plate is a name and a level: clicking the name opens the locker,
   where the outfit it is showing is picked. */
const fnHeroNameEl = document.getElementById('lobbyHeroName');
if (fnHeroNameEl) {
  fnHeroNameEl.style.cursor = 'pointer';
  fnHeroNameEl.addEventListener('click', () => { audioInit(); switchTab('locker'); });
}

renderFrontEnd();