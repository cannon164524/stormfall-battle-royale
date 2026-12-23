/* =========================================================================
   MULTIPLAYER — PeerJS 6-digit rooms + direct (manual) WebRTC
   ========================================================================= */
const net = {
  mode: null,
  isHost: false,
  connected: false,
  conn: null,
  pc: null,
  peer: null,
  code: '',
  guest: null,
  host: null,
  remoteSkin: 'default',
  remoteRig: null,
  lastSnap: 0,
  lastInput: 0,
  stormTick: 0,
  friendName: '',
  hostAlive: false,
  hostKnocked: false,
  hostYaw: 0,
  hostHp: 0,
  hostShield: 0,
  hostPos: new THREE.Vector3(),
  botShots: [],       // shots fired by the host's bots, for the friend to draw
  lastSnapAt: 0,      // the host's clock on the last snapshot, for lag comp
  guestAt: 0,         // when the friend's own screen last sent its state
  snapArrivedAt: 0,    // when the last snapshot arrived here, on this clock
  status: '',          // the last thing the party link said, for the VR panel
};

function netSend(obj) {
  if (!net.conn) return;
  try {
    const s = JSON.stringify(obj);
    net.conn.send(s);
  } catch (e) { /* ignore */ }
}

function mpStatus(t) {
  net.status = String(t || '');
  const el = document.getElementById('mpStatus');
  if (el) el.textContent = t;
}

function netWireChannel(channel, mode) {
  net.mode = mode;
  net.conn = channel;
  // the relay calls these itself: onopen once a friend is in, onmessage for
  // each message, onclose when the room is gone
  channel.onopen = () => netOnOpen();
  channel.onmessage = (d) => netOnData(d);
  channel.onclose = () => netDisconnected();
  channel.onpeerleft = () => { if (net.isHost) hostPeerLeft(); else netDisconnected(); };
}

function applyNetQuality() {
  applyGraphics();
}

function netOnOpen() {
  if (net.connected) return;
  // a live room is not a match this screen has taken over
  state.tookOverMatch = false;
  net.connected = true;
  applyNetQuality(true);
  mpStatus(net.isHost ? 'HOST · FRIEND CONNECTED' : 'JOINED · CONNECTED');
  // the directory shows the room as full while a friend is in it
  if (net.isHost) mpRoomTouch(2);
  netSend({ t: 'hello', skin: profile.equipped, name: account.signedIn ? account.name : '' });
  toast(net.isHost ? 'FRIEND CONNECTED' : 'CONNECTED TO HOST', 'sub');
  sfx('unlock');
  // a fresh party starts unready, and the host cannot sit on a broken mode
  party.hostReady = false;
  party.guestReady = false;
  if (net.isHost) {
    if (!partyModeOk(state.mode)) setMode('br');
    partySendState();
  } else {
    netSend({ t: 'ready', ready: false });
  }
  renderParty();
}

/* ---------------- host migration ----------------
   The host's screen owns the bots, the storm and the clock. When it leaves while
   this one is still in the match, nothing would move again: every body would
   stand where the last snapshot left it, the ring would hang still and there
   would be no way to win. So this screen takes the match over — the same
   island, the same bodies, the same clock and circle the last snapshot handed
   over — and a card says that it happened. */
function takeOverMatch() {
  if (net.isHost || !state.netGuest) return false;
  if (state.phase !== 'play' && state.phase !== 'drop' && state.phase !== 'staging') return false;
  net.isHost = true;
  net.connected = false;
  net.guest = null;
  net.hostAlive = false;
  net.hostKnocked = false;
  state.netGuest = false;
  state.tookOverMatch = true;
  // the room is a dead end now: this screen runs the match, not the relay
  const dead = net.conn;
  net.conn = null;
  if (dead && dead.close) { try { dead.close(); } catch (e) { /* already gone */ } }
  // the party is gone with the host: this is one screen running one match
  state.partyDuo = false;
  state.partyTeam = false;
  // the bodies the host drove belong to this screen now: their own goals,
  // their own fights and their own shots, from where the snapshot left them
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    b.remote = false;
    b.remoteHide = false;
    b.netTarget = null;
    if (b.rig) b.rig.group.visible = !!(b.alive && !b.out);
    if (!b.alive || b.out) continue;
    b.target = null;
    b.goal = null;
    b.goalTime = 0;
    b.attackerPos = null;
    b.knock = null;
    b.hop = 0;
    b.stuckT = 0;
    b.swapUntil = 0;
    b.flinchUntil = 0;
    // a beat before the first shot, so the ring is not empty of sound at once
    b.nextFire = state.time + 0.8 + Math.random() * 1.2;
  }
  if (net.remoteRig) net.remoteRig.group.visible = false;
  net.friendName = '';
  applyNetQuality(false);
  const quit = document.getElementById('quitBtn');
  if (quit) quit.classList.remove('hide');
  mpStatus('HOST · THE MATCH IS YOURS');
  toast('YOU ARE THE HOST NOW', 'sub');
  announce({
    kind: 'good', kicker: 'THE HOST LEFT', title: 'YOU HAVE THE MATCH',
    sub: 'THE BOTS, THE STORM AND THE CLOCK ARE YOURS', icon: ANN_ICONS.up, dur: 4200,
  });
  sfx('unlock');
  renderParty();
  return true;
}

function netDisconnected() {
  // a room this screen has already taken the match over from is not news: the
  // close that follows the takeover must not tear the party state down again
  if (state.tookOverMatch) return;
  // a host whose socket is gone must not leave a dead room in the directory
  if (net.isHost) mpRoomClose();
  // the host left while this screen is still in the match: it carries on here,
  // and there is nothing left to tear down
  if (takeOverMatch()) return;
  // a friend who drops mid-match goes out of it rather than standing still
  if (state.partyDuo && (state.phase === 'play' || state.phase === 'drop')) {
    const m = bots[0];
    if (m && m.remote && m.alive) killBot(m, 'DISCONNECTED');
  }
  net.connected = false;
  net.conn = null;
  net.guest = null;
  // no friend, no party: a match started now is a solo one
  state.partyDuo = false;
  state.partyTeam = false;
  net.hostAlive = false;
  net.hostKnocked = false;
  applyNetQuality(false);
  mpStatus('DISCONNECTED');
  const btn = document.getElementById('playBtn');
  if (btn) btn.disabled = false;
  if (net.remoteRig) net.remoteRig.group.visible = false;
  partyReset();
}

function netOnData(raw) {
  let msg = raw;
  if (typeof raw === 'string') {
    try { msg = JSON.parse(raw); } catch (e) { return; }
  }
  if (!msg || !msg.t) return;
  // Anything from the other side is a beat: the lag is silence from them, not a
  // particular kind of message, so every kind stamps the clock.
  if (net.isHost) net.guestAt = Date.now();
  else net.snapArrivedAt = Date.now();
  switch (msg.t) {
    case 'hello':
      net.remoteSkin = msg.skin || 'default';
      net.friendName = String(msg.name || '').slice(0, 16);
      mpStatus(net.isHost ? 'HOST · FRIEND READY' : 'JOINED');
      break;
    case 'ready':
      // the friend's own ready switch
      party.guestReady = !!msg.ready;
      renderParty();
      break;
    case 'party':
      // the host's mode and its ready switch
      if (!net.isHost) {
        party.hostReady = !!msg.hostReady;
        if (typeof msg.mode === 'string' && partyModeOk(msg.mode) && msg.mode !== state.mode) {
          party.applying = true;
          setMode(msg.mode);
          party.applying = false;
        }
        renderParty();
      }
      break;
    case 'start': startGuestMatch(msg); break;
    case 'runready':
      // the run card: each side only changes its own ready switch, and the card
      // reads the other's; the host starts the next run once both are on
      if (net.isHost) {
        if (typeof msg.guest === 'boolean') runReady.guest = msg.guest;
      } else if (typeof msg.host === 'boolean') {
        runReady.host = msg.host;
      }
      renderRunMenu();
      if (net.isHost && runReady.host && runReady.guest) startNextRun();
      break;
    case 'runjoin':
      // the continued run's drop point: the friend drops into the same island,
      // at the same war, instead of into a fresh match
      if (!net.isHost) {
        const menu = document.getElementById('runMenu');
        if (menu) menu.classList.add('hide');
        // the friend is still on the Infinite Royale transition's results: the
        // overlay clears itself onto the match this message already started
        if (typeof irLandNow === 'function') irLandNow(Number(msg.x) || 0, Number(msg.z) || 0);
        runDropJoin(Number(msg.x) || 0, Number(msg.z) || 0);
      }
      break;
    case 'in': net.guest = msg; net.guestAt = Date.now(); break;
    case 'mhurt': {
      // the host's bots hit you: their numbers, your own armour and boons, and
      // the direction the shot came from for the hit indicator
      const from = Array.isArray(msg.p) ? new THREE.Vector3(msg.p[0], msg.p[1], msg.p[2]) : null;
      hurtPlayer(Math.max(1, Math.round(msg.dmg || 1)), String(msg.by || 'Friend'), false, from);
      break;
    }
    case 'mdead': {
      // the friend is out: the mate slot on this screen goes with them
      const m = bots[0];
      if (state.partyDuo && net.isHost && m && m.remote && m.alive) killBot(m, String(msg.by || 'Storm'));
      break;
    }
    case 'hostOut':
      // the host is out of a free-for-all party: their body leaves this
      // screen, and this one plays on for its own placement
      net.hostAlive = false;
      net.hostKnocked = false;
      if (net.remoteRig) net.remoteRig.group.visible = false;
      checkMatchEnd();
      break;
    case 'phurt': {
      // the friend's round landed on this body: their screen aims at what it
      // shows, so the hit is theirs to call and the health is billed here,
      // where the body and its boons are
      if (!state.partyTeam && player.alive && !player.inBus) {
        const at = Array.isArray(msg.pt) ? new THREE.Vector3(msg.pt[0], msg.pt[1], msg.pt[2]) : null;
        hurtPlayer(Math.max(1, msg.dmg || 20), 'Friend', false, at);
      }
      break;
    }
    case 'emote': {
      // the friend's emote: their body on this screen holds the same pose, and
      // the sound is heard from where they stand rather than from the camera
      const id = EMOTE_IDS.indexOf(msg.id) >= 0 ? msg.id : '';
      if (net.isHost) {
        const mate = (state.partyDuo && bots[0] && bots[0].remote) ? bots[0] : null;
        const rig = mate ? mate.rig : net.remoteRig;
        if (rig) rig.emote = id ? { id: id, t0: state.time } : null;
        const pos = mate ? mate.pos : (net.guest ? new THREE.Vector3(net.guest.x, net.guest.y, net.guest.z) : null);
        if (id && pos) sfxEmote(id, pos);
      } else {
        if (net.remoteRig) net.remoteRig.emote = id ? { id: id, t0: state.time } : null;
        if (id) sfxEmote(id, net.hostPos);
      }
      break;
    }
    case 'hostleft':
      // the host walked out of the match: this screen takes it over rather
      // than losing the match with them
      if (!net.isHost) takeOverMatch();
      break;
    case 'snap': netApplySnapshot(msg); break;
    case 'shot': hostResolveShot(msg); break;
    case 'shotres': guestShotResult(msg); break;
    case 'wall':
      // a wall the friend put down: the same piece in the same place
      if (msg.spec && msg.spec.kind === 'wall') placeWall(msg.spec, 0xb98a53, false, msg.syncId);
      else if (msg.spec && msg.spec.kind === 'floor') placeFloor(msg.spec, 0xb98a53, msg.syncId);
      else if (msg.spec && msg.spec.kind === 'ramp') placeRamp(msg.spec);
      break;
    case 'wallbreak': {
      // a wall the friend broke here: without this their body walks through a
      // wall that is still standing on this screen
      for (let i = 0; i < colliders.length; i++) {
        if (colliders[i].syncId === msg.syncId) {
          removeCollider(colliders[i], true);
          break;
        }
      }
      break;
    }
    case 'feed': addFeed(msg.k, msg.v, false, msg.w || ''); break;
    case 'end': endMatch(!!msg.win, msg.killer || 'Friend'); break;
    default: break;
  }
}

/* ---------------- the other player's character ---------------- */
function netEnsureRemoteRig() {
  if (net.remoteRig) return net.remoteRig;
  const sk = skinById(net.remoteSkin || 'default');
  const rig = makeRig(sk.shirt, sk.pants, sk.skin, sk.accent, sk.id);
  rig.group.visible = false;
  dynGroup.add(rig.group);
  setRigWeapon(rig, 'tidepistol');
  net.remoteRig = rig;
  return rig;
}

/* The other player's character. `pose` is the headset's own hands when that
   player is in VR (vrNetPose: world position and rotation of each hand), and
   `weapon` the gun they hold: the flat screen then sees that body move its
   arms with the controllers instead of only walking it (vrPoseRig, 62-webxr). */
function netUpdateRemoteRig(pos, yaw, pose, weapon) {
  const rig = netEnsureRemoteRig();
  rig.group.visible = true;
  rig.group.position.copy(pos);
  rig.group.rotation.y = yaw;
  if (pose && typeof vrPoseRig === 'function' && vrPoseRig(rig, pose, weapon, 1, state.time)) return;
  if (typeof weapon === 'string' && typeof setRigWeapon === 'function') setRigWeapon(rig, weapon || null);
  animateRig(rig, 1, state.time);
}

/* ---------------- host: resolve guest shots ---------------- */
/* Where each body was at the moment the friend's screen showed it. Their shot is
   resolved against that, not against where the body has moved since: at ten
   snapshots a second the difference was a body's width, so a shot that was on the
   body went through empty air and the body then appeared to jump to where it
   really was. */
function withTrackAt(at, run) {
  const saved = [];
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    saved.push(b.pos.clone());
    const h = b.track;
    if (!h || !h.length) continue;
    let pick = h[0];
    for (let j = 1; j < h.length; j++) {
      if (h[j][0] <= at) pick = h[j];
      else break;
    }
    if (pick) b.pos.set(pick[1], pick[2], pick[3]);
  }
  const out = run();
  for (let i = 0; i < bots.length; i++) bots[i].pos.copy(saved[i]);
  return out;
}

function hostResolveShot(msg) {
  /* The friend's screen already hit a body — by the index both screens share.
     Their bullet landed where they saw it, so the damage lands here too even
     when this screen has that body somewhere else: the shot is theirs to call,
     and the ray below only answers a shot that hit nothing there. */
  const claimed = (typeof msg.bi === 'number' && msg.bi >= 0) ? bots[msg.bi] : null;
  if (claimed && claimed.alive && !claimed.out && !claimed.dropping &&
      !claimed.remoteHide && !(state.partyTeam && claimed.team === 0)) {
    const dmg = msg.dmg || 20;
    const point = claimed.pos.clone().setY(claimed.pos.y + 1.0);
    const res = { t: 'shotres', hit: true, dmg: dmg, head: !!msg.hd, claim: 1 };
    damageBot(claimed, dmg, 'Friend', !!msg.hd, point);
    if (!claimed.alive || claimed.knocked) {
      res.kill = 1;
      res.name = claimed.name;
      res.knock = (claimed.alive && claimed.knocked) ? 1 : 0;
    }
    netSend(res);
    return;
  }
  const o = new THREE.Vector3(msg.o[0], msg.o[1], msg.o[2]);
  const d = new THREE.Vector3(msg.d[0], msg.d[1], msg.d[2]).normalize();
  // the friend shoots as the other player in the match: their own body is
  // skipped, and in a team mode so is yours
  const self = state.partyDuo ? bots[0] : null;
  const shoot = () => hitTest(o, d, msg.range || 220, self || { remote: true }, state.partyTeam ? 0 : null);
  const hit = msg.at ? withTrackAt(msg.at, shoot) : shoot();
  const res = { t: 'shotres', hit: false };
  if (hit.kind === 'bot' && hit.bot) {
    const dmg = msg.dmg || 20;
    res.hit = true;
    res.dmg = dmg;
    res.head = !!hit.head;
    res.pt = [hit.point.x, hit.point.y, hit.point.z];
    damageBot(hit.bot, dmg, 'Friend', hit.head, hit.point);
    // a knock counts as an elimination here too: the friend's screen was only
    // credited when the body went all the way out, so in Duos, Reload Duos and
    // Rumble — where every body is knocked before it falls — it never was
    if (!hit.bot.alive || hit.bot.knocked) {
      res.kill = 1;
      res.name = hit.bot.name;
      // which card the friend's screen shows: a knock is not an elimination
      res.knock = (hit.bot.alive && hit.bot.knocked) ? 1 : 0;
    }
  }
  netSend(res);
}

function guestShotResult(m) {
  if (!m.hit) return;
  if (m.pt) {
    damageNumber(new THREE.Vector3(m.pt[0], m.pt[1], m.pt[2]), m.dmg, { head: m.head, shield: true, dx: -0.2 });
  }
  if (m.kill) {
    // the host confirms the elimination: it counts here, and the feed says it
    player.kills++;
    addFeed('You', String(m.name || 'THEM').toUpperCase(), true);
    hitmarker(true);
    sfx('elim');
    // the same elimination card the host's own screen shows on a kill, or the
    // same knock card on a knock — the host's screen had them, this one had
    // only the feed line
    const dead = String(m.name || '').toUpperCase();
    if (m.knock) {
      showResultCard('knock', dead || 'THEM');
    } else {
      // the last body goes straight to the victory screen: no card over it.
      // This condition was inverted, so the card only ever drew on the winning
      // kill — which it is then told to skip — and never on any other.
      const othersLeft = bots.some((x) => x && !x.remoteHide && !x.boss && !x.hench && x.alive &&
        String(x.name || '').toUpperCase() !== dead);
      if (othersLeft && !state.ended) showResultCard('kill', dead || 'THEM');
    }
    return;
  }
  // a claimed hit already drew its number where the friend's bullet landed
  if (m.claim) return;
  hitmarker(false, true);
  sfx('shieldHit');
}

/* ---------------- guest: apply host snapshot ---------------- */
function netApplySnapshot(msg) {
  if (!state.netGuest) return;
  // two clocks: the host's stamp is for lag compensation, the arrival is this
  // screen's own and is what the lag badge measures
  net.lastSnapAt = msg.at || net.lastSnapAt;
  net.snapArrivedAt = Date.now();
  const list = msg.bots || [];
  for (let i = 0; i < list.length; i++) {
    const b = bots[i];
    if (!b) continue;
    if (b.remoteHide) continue;   // the hidden mate slot is your own body
    const e = list[i];
    b.netTarget = {
      x: e[0], y: e[1], z: e[2], yaw: e[3], alive: !!e[4], hp: e[5],
      vx: e[6] || 0, vz: e[7] || 0, at: net.lastSnapAt,
    };
    // The body's own state, not only where it stands: a body still falling
    // here, or one that had already landed on the host, was skipped by this
    // screen's shot test — which is why some opponents could be seen and not
    // hit. The host owns both flags, so they come with the position.
    b.dropping = e[8] === 1;
    b.knocked = e[9] === 1;
    // Out for good, so this screen's own end of the match can be read from its
    // own bodies: without the flag every foe stayed "in the match", the count
    // sat at one, and the only thing that could still end it was a later death
    // here — a boss or the player's own — which is why it looked like the
    // bosses had to fall first.
    b.out = e[10] === 1;
  }
  // the host's bots' shots, drawn and heard here: without them the friend only
  // ever saw bodies move with no muzzle flash and no sound
  const shots = msg.shots || [];
  for (let i = 0; i < shots.length; i++) {
    const s = shots[i];
    const from = new THREE.Vector3(s[0], s[1], s[2]);
    const to = new THREE.Vector3(s[3], s[4], s[5]);
    tracerFX(from, to, 0xffb060);
    sfxPanned(s[6] || 'ar', from);
  }
  if (msg.storm && msg.storm.length) {
    const s = msg.storm;
    storm.center.x = s[0];
    storm.center.z = s[1];
    storm.radius = s[2];
    // the host's clock, read here rather than counted again
    if (typeof s[3] === 'number') storm.timer = s[3];
    if (typeof s[4] === 'string') storm.state = s[4];
    if (typeof s[5] === 'number') storm.phase = s[5];
    if (typeof s[6] === 'number') storm.dps = s[6];
    if (typeof s[7] === 'number') storm.shrinkTotal = s[7];
    if (typeof s[8] === 'number') storm.active = !!s[8];
  }
  if (msg.host) {
    net.hostPos.set(msg.host[0], msg.host[1], msg.host[2]);
    net.hostYaw = msg.host[3] || 0;
    netUpdateRemoteRig(net.hostPos, msg.host[3], msg.vr || null, msg.w);
  }
  // the host's own state, so the friend knows who can pick them up and when
  // the party is over
  net.hostAlive = !!msg.hostAlive;
  net.hostKnocked = !!msg.hostKnocked;
  // a host who is out is a body on the floor, not a rival still standing
  if (net.remoteRig) net.remoteRig.group.visible = net.hostAlive;
  net.hostHp = Math.max(0, msg.hostHp || 0);
  net.hostShield = Math.max(0, msg.hostShield || 0);
  // A death is decided on the host, so nothing on this screen ever called the
  // end check after one: the friend only ended when the host's message said so,
  // and a foe that fell to the storm or the roll left the count stuck.
  if (state.phase === 'play' || state.phase === 'drop') checkMatchEnd();
}

/* The friend's body on the host's screen: placed from what their own screen
   sends, with the health they report back. Their screen owns their health, so a
   hit is forwarded to them and copied back, never decided here. */
function netDriveMate(msg) {
  if (!state.partyDuo || !net.isHost) return;
  const m = bots[0];
  if (!m || !m.remote) return;
  m.pos.x = msg.x;
  m.pos.y = msg.y;
  m.pos.z = msg.z;
  m.yaw = msg.yaw || 0;
  m.alive = !!msg.alive;
  m.out = !!msg.out;
  m.knocked = !!msg.knocked;
  m.hp = Math.max(0, Math.round(msg.hp || 0));
  m.shield = Math.max(0, Math.round(msg.shield || 0));
  m.overshield = 0;
  m.dropping = false;
  m.name = net.friendName || 'FRIEND';
  if (m.rig) {
    m.rig.group.visible = m.alive && !m.out;
    m.rig.group.position.copy(m.pos);
    m.rig.group.rotation.y = m.yaw;
    m.rig.group.rotation.x = m.knocked ? 1.25 : 0;
    if (m.alive && !m.knocked) {
      // a friend in a headset: the body's arms follow the controllers it holds
      const posed = msg.vr && typeof vrPoseRig === 'function' &&
        vrPoseRig(m.rig, msg.vr, msg.w, 2, state.time);
      if (!posed) {
        if (typeof msg.w === 'string' && typeof setRigWeapon === 'function') setRigWeapon(m.rig, msg.w || null);
        animateRig(m.rig, 2, state.time);
      }
    }
  }
}

/* The link badge: under lag the friend's bodies stop moving (their screen's
   packets are late), so the symbol says the link is behind instead of leaving
   you to guess at a frozen body. */
const lagBadgeEl = document.getElementById('lagBadge');
const lagTextEl = document.getElementById('lagText');
let lagShown = false;

function updateNetLink() {
  if (!lagBadgeEl) return;
  const now = Date.now();
  let stale = 0;
  let label = 'LINK LAG';
  // the drop and the bus count too: a friend can lag before the first shot
  if (net.connected && state.phase !== 'menu') {
    if (state.netGuest) {
      // both on this screen's own clock: the host's stamp is its clock, not this
      stale = net.snapArrivedAt ? now - net.snapArrivedAt : 0;
      label = 'HOST LAG';
    } else if (net.isHost) {
      stale = net.guestAt ? now - net.guestAt : 0;
      label = 'FRIEND LAG';
    }
  }
  const on = stale > 400;
  if (on && lagTextEl) {
    lagTextEl.textContent = label + ' · ' + Math.min(999, Math.round(stale)) + ' MS';
  }
  if (on !== lagShown) {
    lagShown = on;
    lagBadgeEl.classList.toggle('on', on);
  }
}

function updateGuestBots(dt) {
  const k = 1 - Math.exp(-16 * dt);
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b) continue;
    // the first mate slot is a picture of you on the host's screen: that slot
    // is hidden here, not a copy of yourself standing where you stand
    if (b.remoteHide) {
      if (b.rig) b.rig.group.visible = false;
      continue;
    }
    const t = b.netTarget;
    if (!t) continue;
    // lead the last snapshot by its velocity: the friend is shown where the body
    // is now, so a shot aimed at what they see lands on the body
    const since = clamp((Date.now() - (t.at || 0)) / 1000, 0, 0.14);
    const tx = t.x + (t.vx || 0) * since;
    const tz = t.z + (t.vz || 0) * since;
    b.pos.x += (tx - b.pos.x) * k;
    b.pos.y += (t.y - b.pos.y) * k;
    b.pos.z += (tz - b.pos.z) * k;
    b.yaw = t.yaw;
    if (b.alive !== t.alive) {
      b.alive = t.alive;
      if (b.rig) {
        b.rig.group.visible = b.alive;
        if (b.alive) dynGroup.add(b.rig.group);
      }
    }
    b.hp = t.hp;
    if (b.rig && b.alive) {
      b.rig.group.position.copy(b.pos);
      b.rig.group.rotation.y = b.yaw;
      animateRig(b.rig, 2, state.time + i);
    }
  }
}

/* ---------------- net loop ---------------- */
function updateNet(dt) {
  if (!net.connected) return;
  if (net.isHost) {
    net.lastSnap += dt;
    // Twenty a second: at ten, the friend's screen ran a tenth of a second
    // behind and a shot aimed at what they saw went through empty air.
    if (net.lastSnap >= 0.05) {
      net.lastSnap = 0;
      const now = Date.now();
      const arr = [];
      for (let i = 0; i < bots.length; i++) {
        const b = bots[i];
        arr.push([
          +b.pos.x.toFixed(1), +b.pos.y.toFixed(1), +b.pos.z.toFixed(1),
          +b.yaw.toFixed(2), b.alive ? 1 : 0, Math.round(b.hp),
          +b.vel.x.toFixed(1), +b.vel.z.toFixed(1),
          // whether the body is still in the air or on the floor: a friend's
          // shot tests this, so a body that had landed on this screen and not
          // on the other read as a hitbox that was somewhere else
          b.dropping ? 1 : 0, b.knocked ? 1 : 0,
          // eliminated for good: the friend's screen ends the match on this,
          // and without it every body read as still in the match forever
          b.out ? 1 : 0,
        ]);
        // a short trail of where this body has been, so the friend's shot can be
        // resolved against what their screen showed them, not where it is now
        if (!b.track) b.track = [];
        b.track.push([now, +b.pos.x.toFixed(1), +b.pos.y.toFixed(1), +b.pos.z.toFixed(1)]);
        while (b.track.length > 24) b.track.shift();
      }
      const snap = {
        t: 'snap',
        at: now,
        bots: arr,
        shots: net.botShots.splice(0, 24),
        storm: [
          +storm.center.x.toFixed(1), +storm.center.z.toFixed(1), +storm.radius.toFixed(1),
          // the clock is decided here and only read there: without it the friend
          // counted down their own storm and rolled their own circles
          +Math.max(0, storm.timer).toFixed(1), storm.state, storm.phase,
          storm.dps, +Math.max(0, storm.shrinkTotal).toFixed(1), storm.active ? 1 : 0,
        ],
        host: [+player.pos.x.toFixed(1), +player.pos.y.toFixed(1), +player.pos.z.toFixed(1), +player.yaw.toFixed(2)],
        hostAlive: player.alive ? 1 : 0,
        hostKnocked: player.knocked ? 1 : 0,
        hostHp: Math.max(0, Math.round(player.hp)),
        hostShield: Math.max(0, Math.round(player.shield + player.overshield)),
      };
      // a host in a headset: the friend's screen moves this body's arms with
      // the controllers (vrNetPose, 62-webxr)
      const vrPose = typeof vrNetPose === 'function' ? vrNetPose() : null;
      if (vrPose) {
        snap.vr = vrPose;
        snap.w = typeof vrNetWeapon === 'function' ? vrNetWeapon() : '';
      }
      netSend(snap);
    }
    if (net.guest && state.partyDuo) {
      // the friend is a real body on the team: their own input drives the
      // mate slot, so no floating copy of them is drawn as well
      netDriveMate(net.guest);
    } else if (net.guest) {
      netUpdateRemoteRig(
        new THREE.Vector3(net.guest.x, net.guest.y, net.guest.z),
        net.guest.yaw || 0, net.guest.vr || null, net.guest.w);
    }
  } else {
    net.lastInput += dt;
    if (net.lastInput >= 0.1) {
      const li = net.lastIn;
      const hp = Math.max(0, Math.round(player.hp));
      const shield = Math.max(0, Math.round(player.shield));
      // a guest in a headset sends every beat too: the arms are moving even
      // when the body is standing still
      const vrPose = typeof vrNetPose === 'function' ? vrNetPose() : null;
      const changed = !!vrPose || !li
        || Math.abs(li.x - player.pos.x) > 0.04
        || Math.abs(li.y - player.pos.y) > 0.04
        || Math.abs(li.z - player.pos.z) > 0.04
        || Math.abs(li.yaw - player.yaw) > 0.02
        || Math.abs((li.hp || 0) - hp) > 0.5
        || Math.abs((li.shield || 0) - shield) > 0.5
        || li.knocked !== !!player.knocked
        || li.out !== !!player.out
        || li.alive !== player.alive
        || net.lastInput >= 0.3;
      if (changed) {
        net.lastInput = 0;
        net.lastIn = {
          x: player.pos.x, y: player.pos.y, z: player.pos.z, yaw: player.yaw,
          alive: player.alive, hp: hp, shield: shield,
          knocked: !!player.knocked, out: !!player.out,
        };
        const inMsg = {
          t: 'in',
          x: +player.pos.x.toFixed(1),
          y: +player.pos.y.toFixed(1),
          z: +player.pos.z.toFixed(1),
          yaw: +player.yaw.toFixed(2),
          alive: player.alive,
          hp: hp,
          shield: shield,
          knocked: !!player.knocked,
          out: !!player.out,
        };
        // a guest in a headset: the host's screen moves this body's arms with
        // the controllers (vrNetPose, 62-webxr)
        if (vrPose) {
          inMsg.vr = vrPose;
          inMsg.w = typeof vrNetWeapon === 'function' ? vrNetWeapon() : '';
        }
        netSend(inMsg);
      }
    }
    storm.active = false;
    if (storm.visual) storm.visual.visible = true;
    if (storm.ring) storm.ring.visible = true;
    net.stormTick += dt;
    if (net.stormTick >= 1) {
      net.stormTick -= 1;
      // a party friend's storm comes from the host, which bills the mate slot:
      // billing it here as well would take it twice
      if (!state.partyDuo && player.alive && !player.dropping && outsideStorm(player.pos.x, player.pos.z)) {
        hurtPlayer(2, 'Storm', true);
      }
    }
  }
}

/* ---------------- connection UI ---------------- */
/* ---------------- online rooms: a WebSocket relay ----------------
   Two players meet in a room named for the six-digit code. Supabase Realtime
   is the default transport; a personal relay on your PC can be selected in
   MULTIPLAYER. Either forwards messages only: the host still runs the match
   and the guest still sends its position. The host's browser decides hits;
   Supabase and the personal relay do not simulate bots. */
const RELAY_PING_MS = 1000;
const RELAY_BEAT_MS = 25000;
// a room is idle for a minute before it counts as gone: a quiet lobby is not a
// friend leaving, and a slow beat or a backgrounded tab cannot kick them out
const RELAY_SILENCE_MS = 60000;
const RELAY_JOIN_MS = 8000;
// neither screen says anything in a quiet lobby, so both send a keepalive: the
// other side only has to hear one of these to know the room is still live
const RELAY_KEEP_MS = 15000;

/* Your own always-on relay, optional. Empty means Supabase Realtime. It lives
   on the device, never in a shared profile, so every player that wants to use
   it pastes the same address on their own phone. */
const PARTY_SERVER_KEY = 'stormfall.party.server.v1';
function partyServerUrl() {
  try {
    const url = String(localStorage.getItem(PARTY_SERVER_KEY) || '').trim();
    return /^wss?:\/\/[^\s]+$/i.test(url) ? url : '';
  } catch (e) { return ''; }
}
function usePartyServer() { return !!partyServerUrl(); }

/* A pasted address can be a tunnel's https link, a bare host, or a full
   wss://host/party: all three land on the same WebSocket path. */
function normalisePartyServer(raw) {
  let v = String(raw || '').trim();
  if (!v) return '';
  if (/^https:\/\//i.test(v)) v = 'wss://' + v.slice(8);
  else if (/^http:\/\//i.test(v)) v = 'ws://' + v.slice(7);
  else if (!/^wss?:\/\//i.test(v)) v = 'wss://' + v;
  const m = /^(wss?:\/\/[^\/\s]+)(\/\S*)?$/i.exec(v);
  if (!m) return '';
  const path = (m[2] || '').replace(/\/+$/, '') || '/party';
  return m[1] + path;
}

/* One ping of the relay: join a throwaway room, wait for the server's wait
   frame, then leave. Nothing is published and no seat is kept. */
function testPartyServer() {
  const url = partyServerUrl();
  if (!url) { mpStatus('SAVE A SERVER ADDRESS FIRST'); sfx('reload'); return; }
  const state = document.getElementById('mpServerState');
  if (state) state.textContent = 'TESTING…';
  mpStatus('TESTING YOUR SERVER…');
  let done = false;
  let ws = null;
  let timer = 0;
  const finish = (text, ok) => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    try { if (ws) ws.close(); } catch (e) { /* ignore */ }
    if (state) state.textContent = ok ? 'YOUR SERVER · OK' : 'NO ANSWER';
    mpStatus(text);
    sfx(ok ? 'switch' : 'reload');
  };
  try { ws = new WebSocket(url); } catch (e) { finish('THAT ADDRESS CANNOT OPEN', false); return; }
  timer = setTimeout(() => finish('NO ANSWER · IS THE SERVER RUNNING?', false), 5000);
  ws.onopen = () => {
    try { ws.send(JSON.stringify({ t: 'join', code: '000000', host: true, name: 'TEST' })); } catch (e) { /* ignore */ }
  };
  ws.onmessage = (e) => {
    let f = null;
    try { f = JSON.parse(e.data); } catch (err) { return; }
    if (f && f.t === 'wait') finish('YOUR SERVER ANSWERED · OK', true);
  };
  ws.onerror = () => finish('NO ANSWER · IS THE SERVER RUNNING?', false);
  ws.onclose = () => { if (!done) finish('THE SERVER CLOSED THE TEST', false); };
}

function refreshPartyServerUI() {
  const url = partyServerUrl();
  const input = document.getElementById('mpServerInput');
  if (input && document.activeElement !== input) input.value = url;
  const state = document.getElementById('mpServerState');
  if (state) state.textContent = url ? 'YOUR SERVER' : 'SUPABASE';
  refreshMpDirectoryUI();
}

function refreshMpDirectoryUI() {
  const custom = usePartyServer();
  const list = document.getElementById('mpRooms');
  const refresh = document.getElementById('mpRoomsRefresh');
  if (list) list.classList.toggle('hide', custom);
  if (refresh) refresh.classList.toggle('hide', custom);
  if (custom) mpRoomsState('CODES ONLY · YOUR SERVER');
}

function setPartyServer(url) {
  const raw = String(url || '').trim();
  const value = raw ? normalisePartyServer(raw) : '';
  if (raw && !value) {
    mpStatus('THAT IS NOT A SERVER ADDRESS');
    sfx('reload');
    return false;
  }
  if (net.conn || net.connected) mpDisconnect();
  try {
    if (value) localStorage.setItem(PARTY_SERVER_KEY, value);
    else localStorage.removeItem(PARTY_SERVER_KEY);
  } catch (e) { /* ignore */ }
  refreshPartyServerUI();
  mpRoomClose();
  mpStatus(value ? 'YOUR SERVER · READY' : 'SUPABASE · READY');
  toast(value ? 'PARTY SERVER SAVED' : 'SUPABASE RELAY SELECTED', 'sub');
  sfx('switch');
  return true;
}

function createRelay(code, isHost) {
  const relay = {
    code: code,
    isHost: isHost,
    local: usePartyServer(),
    myId: Math.random().toString(36).slice(2, 10),
    peerId: '',
    topic: 'realtime:sf-room-' + code,
    ws: null,
    ref: 0,
    joined: false,
    opened: false,
    closed: false,
    lastSeen: 0,
    joinTimer: 0,
    pingTimer: 0,
    beatTimer: 0,
    watchTimer: 0,
    keepTimer: 0,
    lastServerSeen: 0,
    onjoin: null,
    onfail: null,
    onopen: null,
    onmessage: null,
    onclose: null,
    onpeerleft: null,
  };

  const nextRef = () => String(++relay.ref);

  const teardown = () => {
    relay.closed = true;
    clearTimeout(relay.joinTimer);
    clearInterval(relay.pingTimer);
    clearInterval(relay.beatTimer);
    clearInterval(relay.watchTimer);
    clearInterval(relay.keepTimer);
    if (relay.ws) {
      const ws = relay.ws;
      relay.ws = null;
      ws.onopen = null;
      ws.onmessage = null;
      ws.onclose = null;
      ws.onerror = null;
      try { ws.close(); } catch (e) { /* ignore */ }
    }
  };

  const sendFrame = (event, payload) => {
    if (!relay.ws || relay.ws.readyState !== 1) return;
    try {
      relay.ws.send(JSON.stringify({ topic: relay.topic, event: event, payload: payload, ref: nextRef() }));
    } catch (e) { /* ignore */ }
  };

  /* The party server and Supabase accept different envelopes. Everything above
     this point is transport-neutral: the game always uses send/onmessage. */
  relay.write = (obj) => {
    if (!relay.ws || relay.ws.readyState !== 1) return;
    try { relay.ws.send(JSON.stringify(obj)); } catch (e) { /* ignore */ }
  };

  /* Every message is tagged with who sent it, so a stranger on the code is dropped. */
  relay.send = (text) => {
    if (!relay.joined || relay.closed) return;
    if (relay.local) {
      relay.write({ t: 'msg', data: text });
    } else {
      sendFrame('broadcast', { type: 'broadcast', event: 'sf', payload: { from: relay.myId, msg: text } });
    }
  };

  /* Hello goes out once a second until the other player answers. */
  const startPing = () => {
    clearInterval(relay.pingTimer);
    relay.pingTimer = setInterval(() => {
      if (relay.peerId || relay.closed) { clearInterval(relay.pingTimer); return; }
      relay.send(JSON.stringify({ t: 'hello', skin: profile.equipped }));
    }, RELAY_PING_MS);
  };

  /* Once both sides are in, a quiet lobby still beats both ways, so silence
     only ever means a friend who has really gone. */
  const startKeep = () => {
    clearInterval(relay.keepTimer);
    relay.keepTimer = setInterval(() => {
      if (relay.closed || !relay.peerId) return;
      relay.send(JSON.stringify({ t: 'keep' }));
    }, RELAY_KEEP_MS);
  };

  const fail = () => {
    if (relay.closed) return;
    teardown();
    if (relay.onfail) relay.onfail();
  };

  const drop = () => {
    if (relay.closed) return;
    if (!relay.joined) { fail(); return; }
    teardown();
    if (relay.onclose) relay.onclose();
  };

  /* The other player has gone, by a bye or by silence. A host keeps the room
     open for the next friend; a guest has nothing left to join. */
  const peerGone = () => {
    if (relay.closed || !relay.peerId) return;
    relay.peerId = '';
    relay.opened = false;
    relay.lastSeen = 0;
    clearInterval(relay.keepTimer);
    if (relay.isHost) {
      startPing();
      if (relay.onpeerleft) relay.onpeerleft();
    } else {
      teardown();
      if (relay.onclose) relay.onclose();
    }
  };

  const beat = () => {
    if (!relay.ws || relay.ws.readyState !== 1) return;
    try {
      relay.ws.send(JSON.stringify({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: nextRef() }));
    } catch (e) { /* ignore */ }
  };

  const watch = () => {
    if (relay.peerId && Date.now() - relay.lastSeen > RELAY_SILENCE_MS) peerGone();
    // The server itself must beat too; with a live socket but a hard-crashed
    // process a browser close cannot arrive. This is not the friend's idle.
    if (relay.local && relay.joined && !relay.closed &&
        Date.now() - relay.lastServerSeen > RELAY_SILENCE_MS + 10000) {
      drop();
    }
  };

  /* An accept is the other player's id under both transports. The local server
     doesn't use ids, so a fixed string is enough there. */
  const acceptPeer = (from) => {
    relay.peerId = from;
    relay.opened = true;
    relay.lastSeen = Date.now();
    clearInterval(relay.pingTimer);
    clearTimeout(relay.joinTimer);
    startKeep();
    if (relay.onopen) relay.onopen();
  };

  /* The local relay has seats, which removes the Supabase full-room problem:
     a second guest is rejected by the server instead of silently ignored. */
  const localFrame = (frame) => {
    if (!frame || typeof frame.t !== 'string') return;

    if (frame.t === 'wait') {
      if (relay.joined || relay.closed) return;
      relay.joined = true;
      relay.lastServerSeen = Date.now();
      clearTimeout(relay.joinTimer);
      relay.watchTimer = setInterval(watch, 1000);
      startPing();
      if (relay.onjoin) relay.onjoin();
      return;
    }
    if (frame.t === 'full' || frame.t === 'noroom' || frame.t === 'bad') {
      net.serverError = frame.t;
      if (relay.onfail) {
        teardown();
        relay.onfail();
      }
      return;
    }
    if (frame.t === 'beat') {
      relay.lastServerSeen = Date.now();
      return;
    }
    if (!relay.joined) return;
    relay.lastServerSeen = Date.now();

    if (frame.t === 'peer') {
      if (frame.state === 'in') {
        if (relay.peerId) return;
        // the server's hello is below, but the peer is here now: a host with no
        // hello yet still sends its own hello in reply to the friend's first.
        relay.send(JSON.stringify({ t: 'hello', skin: profile.equipped }));
      } else if (frame.state === 'out') {
        // a host that closed before the first hello never was our peer: there
        // is no peerId to clear, but the room has still ended
        if (!relay.peerId && !relay.isHost) drop();
        else peerGone();
      }
      return;
    }
    if (frame.t !== 'msg' || typeof frame.data !== 'string') return;
    let msg = null;
    try { msg = JSON.parse(frame.data); } catch (e) { return; }
    if (!msg) return;

    if (!relay.peerId) {
      if (msg.t !== 'hello') return;
      acceptPeer('local-peer');
      if (relay.onmessage) relay.onmessage(frame.data);
      return;
    }
    relay.lastSeen = Date.now();
    if (msg.t === 'bye') { peerGone(); return; }
    if (relay.onmessage) relay.onmessage(frame.data);
  };

  const onFrame = (raw) => {
    let frame = null;
    try { frame = JSON.parse(raw); } catch (e) { return; }
    if (relay.local) { localFrame(frame); return; }
    if (!frame || frame.topic !== relay.topic) return;   // heartbeats answer on 'phoenix'

    if (frame.event === 'phx_reply') {
      if (relay.joined) return;
      clearTimeout(relay.joinTimer);
      if (!frame.payload || frame.payload.status !== 'ok') { fail(); return; }
      relay.joined = true;
      relay.lastSeen = Date.now();
      relay.beatTimer = setInterval(beat, RELAY_BEAT_MS);
      relay.watchTimer = setInterval(watch, 1000);
      startPing();
      relay.send(JSON.stringify({ t: 'hello', skin: profile.equipped }));
      if (!relay.isHost) {
        // a guest waits for the host's hello: a full or closed room never answers
        relay.joinTimer = setTimeout(() => {
          if (relay.peerId || relay.closed) return;
          teardown();
          if (relay.onfail) relay.onfail();
        }, RELAY_JOIN_MS);
      }
      if (relay.onjoin) relay.onjoin();
      return;
    }
    if (frame.event === 'phx_error' || frame.event === 'phx_close') { drop(); return; }
    if (frame.event !== 'broadcast' || !frame.payload || frame.payload.event !== 'sf') return;

    const data = frame.payload.payload || {};
    if (!data.from || data.from === relay.myId || typeof data.msg !== 'string') return;
    let msg = null;
    try { msg = JSON.parse(data.msg); } catch (e) { return; }
    if (!msg) return;

    if (!relay.peerId) {
      // the first hello locks the room to that player
      if (msg.t !== 'hello') return;
      relay.peerId = data.from;
      relay.opened = true;
      relay.lastSeen = Date.now();
      clearInterval(relay.pingTimer);
      clearTimeout(relay.joinTimer);
      startKeep();
      if (relay.onopen) relay.onopen();
      if (relay.onmessage) relay.onmessage(data.msg);
      return;
    }
    if (data.from !== relay.peerId) return;
    relay.lastSeen = Date.now();
    if (msg.t === 'bye') { peerGone(); return; }
    if (relay.onmessage) relay.onmessage(data.msg);
  };

  relay.connect = async () => {
    const url = partyServerUrl();
    let token = SUPABASE_KEY;
    if (!relay.local && account.signedIn) {
      try { token = await accountToken(); } catch (e) { token = SUPABASE_KEY; }
    }
    let ws = null;
    try {
      const addr = relay.local ? url
        : 'wss://' + SUPABASE_URL.replace(/^https:\/\//, '') +
          '/realtime/v1/websocket?apikey=' + encodeURIComponent(SUPABASE_KEY) + '&vsn=1.0.0';
      ws = new WebSocket(addr);
    } catch (e) { fail(); return; }
    relay.ws = ws;
    relay.lastServerSeen = Date.now();
    relay.joinTimer = setTimeout(() => { if (!relay.joined) fail(); }, RELAY_JOIN_MS);
    ws.onopen = () => {
      if (relay.local) {
        relay.write({ t: 'join', code: code, host: isHost, name: account.name || (isHost ? 'HOST' : 'FRIEND') });
      } else {
        sendFrame('phx_join', {
          config: { broadcast: { self: false, ack: false }, presence: { key: '' }, private: false },
          access_token: token,
        });
      }
    };
    ws.onmessage = (e) => onFrame(e.data);
    ws.onclose = () => drop();
    ws.onerror = () => { /* a close follows */ };
  };

  relay.close = () => {
    if (relay.closed) return;
    if (relay.peerId) relay.send(JSON.stringify({ t: 'bye' }));
    teardown();
  };

  return relay;
}

/* Puts the room back to idle when a relay could not be reached. */
function relayFailed(text) {
  if (usePartyServer()) {
    // the relay's own message names the failure more precisely
    const s = net.serverError;
    if (s === 'full') text = 'ROOM IS FULL · YOUR SERVER';
    else if (s === 'noroom') text = 'NO ROOM ON YOUR SERVER · IS THE ADDRESS THE SAME?';
    else if (s === 'bad') text = 'THE SERVER REJECTED THE ROOM';
    net.serverError = '';
  }
  const box = document.getElementById('mpCodeBox');
  if (box) box.classList.add('hide');
  net.conn = null;
  net.mode = null;
  net.isHost = false;
  net.code = '';
  state.partyDuo = false;
  state.partyTeam = false;
  net.hostAlive = false;
  net.hostKnocked = false;
  mpStatus(text);
  partyReset();
}

/* The host's room stays open for one friend at a time: when that friend leaves
   the room is back to waiting, and it is still in the directory. */
function hostPeerLeft() {
  // a friend who drops mid-match goes out of it rather than standing still
  if (state.partyDuo && (state.phase === 'play' || state.phase === 'drop')) {
    const m = bots[0];
    if (m && m.remote && m.alive) killBot(m, 'DISCONNECTED');
  }
  net.connected = false;
  net.guest = null;
  state.partyDuo = false;
  state.partyTeam = false;
  net.hostAlive = false;
  net.hostKnocked = false;
  applyNetQuality(false);
  if (net.remoteRig) net.remoteRig.group.visible = false;
  mpStatus('HOST · WAITING FOR FRIEND');
  toast('FRIEND LEFT · ROOM IS STILL OPEN', 'sub');
  mpRoomTouch(1);
  partyReset();
}

async function mpCreateRoom() {
  if (net.conn || net.connected) { mpStatus('ALREADY CONNECTED · DISCONNECT FIRST'); return; }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  net.isHost = true;
  net.code = code;
  mpStatus('OPENING ROOM…');
  const relay = createRelay(code, true);
  netWireChannel(relay, 'relay');
  relay.onjoin = () => {
    const box = document.getElementById('mpCodeBox');
    const val = document.getElementById('mpCodeVal');
    if (val) val.textContent = code;
    if (box) box.classList.remove('hide');
    mpStatus('HOST · WAITING FOR FRIEND');
    // put the room in the directory once the code is live
    mpRoomPublish();
  };
  relay.onpeerleft = () => { if (net.isHost) hostPeerLeft(); else netDisconnected(); };
  relay.onfail = () => relayFailed('ROOM DID NOT OPEN · TRY AGAIN');
  relay.connect();
}

async function mpJoinRoom(codeArg) {
  // the code comes from the flat page's input, a room-list tap, or — from a
  // headset — the code pad on the VR panel (mpJoinRoom('123456'))
  let code = '';
  if (typeof codeArg === 'string' && codeArg) {
    code = codeArg;
  } else {
    const input = document.getElementById('mpCodeInput');
    code = input ? input.value : '';
  }
  code = code.replace(/\D/g, '').slice(0, 6);
  if (code.length !== 6) { mpStatus('ENTER A 6-DIGIT CODE'); return; }
  if (net.conn || net.connected) { mpStatus('ALREADY CONNECTED · DISCONNECT FIRST'); return; }
  net.isHost = false;
  mpStatus('CONNECTING…');
  const relay = createRelay(code, false);
  netWireChannel(relay, 'relay');
  relay.onjoin = () => mpStatus('JOINED · WAITING FOR THE HOST');
  relay.onfail = () => relayFailed('ROOM NOT FOUND, FULL OR CLOSED');
  relay.connect();
}

/* ---------------- all match traffic goes through the relay ----------------
   There is no browser-to-browser connection: the six-digit room joins a
   realtime channel. By default that channel is Supabase; setting YOUR SERVER
   in the multiplayer panel sends the exact same messages through your own
   always-on WebSocket relay instead. */
/* The person who created the room still runs the bots and the storm on their
   own device. The relay carries their positions; it does not simulate them. */


function mpDisconnect() {
  // take the room out of the directory before the code is forgotten
  mpRoomClose();
  try { if (net.conn && net.conn.close) net.conn.close(); } catch (e) { /* ignore */ }
  net.conn = null;
  net.connected = false;
  net.isHost = false;
  net.guest = null;
  net.code = '';
  state.partyDuo = false;
  state.partyTeam = false;
  net.hostAlive = false;
  net.hostKnocked = false;
  applyNetQuality(false);
  if (net.remoteRig) net.remoteRig.group.visible = false;
  mpStatus('DISCONNECTED');
  refreshMpDirectoryUI();
  mpRoomsRefresh();
  partyReset();
  const btn = document.getElementById('playBtn');
  if (btn) btn.disabled = false;
}

/* ---------------- the room directory (Supabase) ----------------
   PeerJS still carries the match; this only tells signed-in players which rooms
   are open, so a friend joins with a tap instead of reading six digits out. A
   room is a heartbeat: a row is written when the room opens, refreshed while it
   lives, marked full on connect, and deleted on leave. Rows that stop beating
   are hidden by the server after two minutes, so a closed tab cleans itself up.
   Without an account the room still works by code — it is just not listed. */
const MP_ROOM_HEARTBEAT = 25000;
let mpRoomTimer = 0;
let mpRoomsBusy = false;

function mpRoomsState(t) {
  const el = document.getElementById('mpRoomsState');
  if (el) el.textContent = t;
}

function mpRoomLabel(mode) {
  const def = MODE_DEFS[mode];
  return def ? def.short : String(mode || 'BR').toUpperCase();
}

/* One call to the room table, authorised by the player's own session. */
async function mpRoomCall(path, method, body, wantJson) {
  const token = await accountToken();
  const headers = accountRestHeaders(token);
  if (body) {
    headers['Content-Type'] = 'application/json';
    headers.Prefer = 'return=minimal';
  }
  const res = await fetch(SUPABASE_URL + path, {
    method: method || 'GET',
    headers: headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) { const err = new Error('HTTP ' + res.status); err.status = res.status; throw err; }
  if (!wantJson) return null;
  try { return await res.json(); } catch (e) { return null; }
}

/* Lists the caller's room, or replaces it if one is already open. The room
   directory lives at Supabase regardless of the match's transport, so do not
   publish an unjoinable code when the personal relay is selected. */
async function mpRoomPublish() {
  if (!account.signedIn || !net.code || usePartyServer()) return;
  try {
    await mpRoomCall('/rest/v1/rpc/sf_room_publish', 'POST', {
      p_code: net.code,
      p_mode: state.mode,
      p_bots: state.botsWanted || 20,
    });
    mpRoomsState('LISTED');
    mpRoomStartHeartbeat();
    mpRoomsRefresh();
  } catch (e) {
    mpRoomsState('NOT LISTED · THE CODE STILL WORKS');
  }
}

function mpRoomStartHeartbeat() {
  clearInterval(mpRoomTimer);
  mpRoomTimer = setInterval(() => { mpRoomTouch(net.connected ? 2 : 1); }, MP_ROOM_HEARTBEAT);
}

/* Heartbeat and seat count in one write. The server stamps seen_at itself. */
async function mpRoomTouch(taken) {
  if (!account.signedIn || !net.code || usePartyServer()) return;
  try {
    await mpRoomCall('/rest/v1/sf_rooms?code=eq.' + encodeURIComponent(net.code), 'PATCH', {
      taken: taken >= 2 ? 2 : 1,
    });
  } catch (e) { /* a room that stops beating hides itself */ }
}

async function mpRoomClose() {
  clearInterval(mpRoomTimer);
  mpRoomTimer = 0;
  if (!account.signedIn || !net.code || usePartyServer()) return;
  try { await mpRoomCall('/rest/v1/sf_rooms?code=eq.' + encodeURIComponent(net.code), 'DELETE'); } catch (e) { /* ignore */ }
}

async function mpRoomsRefresh() {
  refreshMpDirectoryUI();
  // Your relay has no shared directory: every device can join by code, even
  // with no account. An Open Rooms tap would send a Supabase room to a server
  // that has never heard of it, so the list is hidden while it is selected.
  if (usePartyServer()) {
    mpRoomsState('CODES ONLY · YOUR SERVER');
    mpRoomsRender([]);
    return;
  }
  if (!account.signedIn) {
    mpRoomsState('SIGN IN REQUIRED');
    mpRoomsRender([]);
    return;
  }
  if (mpRoomsBusy) return;
  mpRoomsBusy = true;
  try {
    const rows = await mpRoomCall('/rest/v1/rpc/sf_room_list', 'POST', {}, true);
    const list = Array.isArray(rows) ? rows : [];
    mpRoomsRender(list);
    mpRoomsState(list.length ? list.length + ' OPEN' : 'NO ROOMS YET');
  } catch (e) {
    mpRoomsState('ROOM LIST UNAVAILABLE');
  } finally {
    mpRoomsBusy = false;
  }
}

function mpRoomsRender(rows) {
  const box = document.getElementById('mpRooms');
  if (!box) return;
  box.innerHTML = '';
  if (!rows.length) {
    const d = document.createElement('div');
    d.className = 'roomEmpty';
    d.textContent = account.signedIn ? 'NO OPEN ROOMS · CREATE ONE OR TYPE A CODE' : 'SIGN IN TO SEE OPEN ROOMS';
    box.appendChild(d);
    return;
  }
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    const full = Number(r.taken) >= Number(r.seats);
    const row = document.createElement('div');
    row.className = 'roomRow' + (full ? ' full' : '');
    const name = document.createElement('div');
    name.className = 'roomName';
    name.textContent = r.host_name + ' · ' + mpRoomLabel(r.mode);
    const meta = document.createElement('div');
    meta.className = 'roomMeta';
    meta.textContent = r.code + ' · ' + r.taken + '/' + r.seats + ' · ' + r.bots + ' BOTS';
    const join = document.createElement('button');
    join.type = 'button';
    join.className = 'roomJoin';
    join.textContent = full ? 'FULL' : 'JOIN';
    join.addEventListener('click', () => {
      const input = document.getElementById('mpCodeInput');
      if (input) input.value = String(r.code);
      mpJoinRoom();
    });
    row.appendChild(name);
    row.appendChild(meta);
    row.appendChild(join);
    box.appendChild(row);
  }
}

const mpRoomsRefreshEl = document.getElementById('mpRoomsRefresh');
if (mpRoomsRefreshEl) mpRoomsRefreshEl.addEventListener('click', () => { sfx('switch'); mpRoomsRefresh(); });
// the list keeps up while the panel is open, and only then
setInterval(() => { if (state.menuTab === 'mp') mpRoomsRefresh(); }, 6000);

function startGuestMatch(msg) {
  if (state.netGuest) return;
  net.snapArrivedAt = Date.now();
  const mode = MODE_KEYS.indexOf(msg.mode) >= 0 ? msg.mode : 'br';
  // before the match is built: the party is one team or two rivals here too,
  // so the host's mode decides the shape of the world, not a stale flag
  state.partyDuo = !!msg.party;
  state.partyTeam = !!(state.partyDuo && MODE_DEFS[mode] && MODE_DEFS[mode].toggle);
  // the host's mode arrives as a message, so it goes through setMode: the
  // reskin, the mode cards, the queue line and the bus lines all follow it
  party.applying = true;
  setMode(mode);
  party.applying = false;
  // the host's own setup: the same seed, the same modifiers, the same lobby
  // size, so the world is the same match and not a lookalike
  state.netSetup = {
    seed: (msg.seed >>> 0) || 0,
    mods: (msg.mods && typeof msg.mods === 'object') ? msg.mods : null,
    bots: msg.bots || 0,
  };
  state.remoteJoin = true;
  // The ascent is over before the new island is built: its lens holds the body
  // up in space, and a friend who started this match from the run card —
  // or from the lobby after winning the last one — never came back down.
  // A friend who is on the Infinite Royale transition's results keeps it: the
  // runjoin that follows lands it with its own burst (48-…).
  if (typeof irOnResults === 'function' && irOnResults()) endSpaceWorld();
  else hideSpaceCine();
  startMatch();
  state.remoteJoin = false;
  state.netSetup = null;
  state.netGuest = true;
  // the host has started the next run: the run card on this screen goes with it
  const runMenu = document.getElementById('runMenu');
  if (runMenu) runMenu.classList.add('hide');
  runReadyReset();
  // the host has just started the match: it is alive until a snapshot says not
  if (state.partyDuo) net.hostAlive = true;
  if (state.partyDuo) {
    // The first mate slot is a picture of you on the host's screen: on this
    // screen the host is the other body, so that slot stays hidden instead of
    // standing as a copy of yourself where you stand.
    const m = bots[0];
    if (m) {
      m.remoteHide = true;
      m.remote = true;
      m.alive = false;
      m.out = true;
      if (m.rig) m.rig.group.visible = false;
    }
  }
  for (let i = 0; i < bots.length; i++) {
    bots[i].remote = true;
    bots[i].dropping = false;
  }
  storm.active = false;
  toast('IN A FRIEND\'S MATCH', 'sub');
}

const mpHostEl = document.getElementById('mpHostCode');
if (mpHostEl) mpHostEl.addEventListener('click', mpCreateRoom);
const mpJoinEl = document.getElementById('mpJoinCode');
if (mpJoinEl) mpJoinEl.addEventListener('click', mpJoinRoom);
const mpLeaveEl = document.getElementById('mpLeave');
if (mpLeaveEl) mpLeaveEl.addEventListener('click', mpDisconnect);
const mpServerSaveEl = document.getElementById('mpServerSave');
if (mpServerSaveEl) mpServerSaveEl.addEventListener('click', () => {
  const input = document.getElementById('mpServerInput');
  setPartyServer(input ? input.value : '');
});
const mpServerUseEl = document.getElementById('mpServerUse');
if (mpServerUseEl) mpServerUseEl.addEventListener('click', () => setPartyServer(''));
const mpServerTestEl = document.getElementById('mpServerTest');
if (mpServerTestEl) mpServerTestEl.addEventListener('click', testPartyServer);
refreshPartyServerUI();

