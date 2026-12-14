/* =========================================================================
   HOW TO PLAY
   ========================================================================= */
/* A first launch is shown the game once, and only once: six cards over the
   lobby, the keys read from the player's own binds so a rebound key is right on
   the card, and a flag in the profile that closes the door behind it. There is
   no button to open it again — that is the request.

   It is drawn after the safety notice and before the notes card, so a new
   player reads the controls before anything else asks them for anything. */

let tuStep = 0;
let tuAfter = null;

/* The label of a bind, as the keybinds page prints it. */
function tuKey(action) {
  try {
    const code = bindOf(action);
    return code ? codeLabel(code) : '';
  } catch (e) { return ''; }
}

function tuChip(action, what) {
  const k = tuKey(action);
  return { k: k || '—', what: what || '' };
}

function tutorialSteps() {
  return [
    {
      kick: 'WELCOME TO STORMFALL',
      title: 'DROP IN. BE THE LAST ONE STANDING.',
      body: 'Twenty players, one island, a storm that closes in. Land wherever you like, loot what you find, and outlast everyone else. This card shows you the controls once — after this, the lobby is yours.',
      keys: [],
    },
    {
      kick: 'MOVE',
      title: 'THE GROUND IS YOURS',
      body: 'You have two legs and a slide. Sprint to cross open ground, jump to clear a rock, and slide under a shot. A hill is cover as good as a wall.',
      keys: [
        tuChip('forward', 'MOVE'), tuChip('sprint', 'SPRINT'),
        tuChip('jump', 'JUMP'), tuChip('slide', 'SLIDE'),
      ],
    },
    {
      kick: 'LOOT',
      title: 'EVERYTHING ON THE FLOOR IS YOURS',
      body: 'Guns, heals, fittings, boons and sprites lie where they fell. Walk over a crate and it opens; press the interact key at a chest or a vending machine. The bag on your back takes five items, and the quick heal is a single key.',
      keys: [tuChip('interact', 'LOOT · OPEN'), tuChip('heal', 'QUICK HEAL'), tuChip('inventory', 'INVENTORY')],
    },
    {
      kick: 'FIGHT',
      title: 'AIM, FIRE, VENT',
      body: 'Hold the trigger on an automatic, tap it on a single shot. Aiming tightens the cone and brings the sights up. Guns in this build run on heat rather than magazines — when the gauge fills, vent it and get back in.',
      keys: [
        tuChip('fire', 'FIRE'), tuChip('aim', 'AIM'),
        tuChip('reload', 'VENT HEAT'), tuChip('pocket', 'POCKET ITEM'),
      ],
    },
    {
      kick: 'BUILD & THE STORM',
      title: 'THE WALL IS THE POINT',
      body: 'Build a wall, a floor or a ramp with what you have harvested, and put it between you and whoever is shooting. The storm does damage the whole way in: the circle on the minimap is the part that is still safe.',
      keys: [tuChip('build', 'BUILD'), tuChip('pocket', 'SHOCKWAVE')],
    },
    {
      kick: 'DEPLOY',
      title: "THAT'S EVERYTHING. GO AND PLAY.",
      body: 'Pick a mode on the left, then press DEPLOY. Battle Royale and Duos ask whether you want to play in first or third person; Ranked and Reload stay over the shoulder. A party is a six-digit code — one friend, one code, both ready.',
      keys: [tuChip('interact', 'INTERACT'), tuChip('inventory', 'BAG')],
    },
  ];
}

function tuRender() {
  const steps = tutorialSteps();
  const step = steps[clamp(tuStep, 0, steps.length - 1)];
  const el = document.getElementById('tutorial');
  if (!el) return;
  const kick = document.getElementById('tuKick');
  const title = document.getElementById('tuTitle');
  const body = document.getElementById('tuBody');
  const keys = document.getElementById('tuKeys');
  const count = document.getElementById('tuCount');
  const next = document.getElementById('tuNext');
  const dots = document.getElementById('tuDots');
  if (kick) kick.textContent = step.kick;
  if (title) title.textContent = step.title;
  if (body) body.textContent = step.body;
  if (count) count.textContent = (tuStep + 1) + ' / ' + steps.length;
  if (keys) {
    keys.innerHTML = '';
    step.keys.forEach((c) => {
      const row = document.createElement('div');
      row.className = 'tuKey';
      const k = document.createElement('kbd');
      k.textContent = c.k;
      const w = document.createElement('span');
      w.textContent = c.what;
      row.appendChild(k);
      row.appendChild(w);
      keys.appendChild(row);
    });
    keys.classList.toggle('hide', !step.keys.length);
  }
  if (dots) {
    dots.innerHTML = '';
    for (let i = 0; i < steps.length; i++) {
      const d = document.createElement('i');
      if (i === tuStep) d.className = 'on';
      dots.appendChild(d);
    }
  }
  if (next) next.textContent = tuStep >= steps.length - 1 ? "LET'S PLAY" : 'NEXT';
}

function tuFinish() {
  const el = document.getElementById('tutorial');
  if (el) el.classList.add('hide');
  profile.tutorialDone = true;
  saveProfile();
  const go = tuAfter;
  tuAfter = null;
  sfx('unlock');
  if (go) go();
}

function tuOpen(after) {
  tuAfter = after || null;
  tuStep = 0;
  const el = document.getElementById('tutorial');
  if (!el) { tuFinish(); return; }
  el.classList.remove('hide');
  tuRender();
  sfx('switch');
}

/* The gate boot goes through: a first launch is shown how to play, and every
   launch after it goes straight on. A test load, a match already pending and
   the launcher's own store page all skip it. */
function tutorialGate(done) {
  let first = false;
  try { first = !profile.tutorialDone; } catch (e) { first = false; }
  if (!first || TEST_QUICK_START || pendingStart ||
      document.body.classList.contains('launcherShell')) {
    done();
    return;
  }
  tuOpen(done);
}

(function tuBind() {
  const el = document.getElementById('tutorial');
  if (!el) return;
  const next = document.getElementById('tuNext');
  if (next) next.addEventListener('click', () => {
    const steps = tutorialSteps();
    if (tuStep >= steps.length - 1) { tuFinish(); return; }
    tuStep++;
    tuRender();
    sfx('switch');
  });
  const prev = document.getElementById('tuPrev');
  if (prev) prev.addEventListener('click', () => {
    if (tuStep <= 0) return;
    tuStep--;
    tuRender();
    sfx('click');
  });
  const skip = document.getElementById('tuSkip');
  if (skip) skip.addEventListener('click', () => tuFinish());
  document.addEventListener('keydown', (e) => {
    if (el.classList.contains('hide')) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tuFinish(); return; }
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
      e.preventDefault();
      e.stopPropagation();
      const steps = tutorialSteps();
      if (tuStep >= steps.length - 1) { tuFinish(); return; }
      tuStep++;
      tuRender();
      sfx('switch');
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      if (tuStep > 0) { tuStep--; tuRender(); }
    }
  }, true);
})();
