/* =========================================================================
   THE ISLAND'S OWN LIFE — full map, storm on the map, landing spot, town
   vaults and henchmen, upgrade benches, supply crates and fishing
   ========================================================================= */
/* Everything in this file is the island rather than the HUD: the full map the
   player opens with M, the storm drawn on it and on the minimap, the landing
   spot picked from the bus, the guarded vaults in the towns, the benches that
   raise a gun a step, the balloon supply crates and the fishing rod. */

/* =========================================================================
   THE FULL MAP
   ========================================================================= */
const bigMap = {
  open: false, zoom: 1, cx: 0, cz: 0, w: 0, h: 0,
  pointers: new Map(), drag: null, pinch: null, drawnAt: 0,
};
let pingMark = null;    // { x, z, at } — a spot flagged on the map
let landMark = null;    // { x, z } — the landing spot picked from the bus

function bigMapCanOpen() {
  if (keyCapture) return false;
  if (invOpen || vendOpen || fitPickerOpen) return false;
  if (state.ended || gulag.active) return false;
  return state.phase === 'play' || state.phase === 'drop' ||
    state.phase === 'staging' || state.phase === 'bus';
}

function resizeBigMap() {
  const cv = document.getElementById('bigMapCv');
  if (!cv) return;
  const w = window.innerWidth, h = window.innerHeight;
  if (bigMap.w !== w || bigMap.h !== h) {
    bigMap.w = w; bigMap.h = h;
    cv.width = w; cv.height = h;
  }
}

/* The map is a square that fills the smaller side of the screen. */
function bmSize() { return Math.max(120, Math.min(bigMap.w || 400, bigMap.h || 400) * 0.94); }
/* The full map covers the island it is drawn for: the caldera's whole span, or
   the Mini BR's quarter of it. */
function bmWorld() { return typeof mapWorldSpan === 'function' ? mapWorldSpan() : MAP_WORLD; }
function bmSpan() { return bmWorld() / bigMap.zoom; }
function bmToXY(wx, wz) {
  const size = bmSize(), span = bmSpan();
  return [bigMap.w / 2 + ((wx - bigMap.cx) / span) * size,
    bigMap.h / 2 + ((wz - bigMap.cz) / span) * size];
}
function bmFromXY(px, py) {
  const size = bmSize(), span = bmSpan();
  return [bigMap.cx + ((px - bigMap.w / 2) / size) * span,
    bigMap.cz + ((py - bigMap.h / 2) / size) * span];
}
function bmClampPan() {
  const span = bmSpan();
  const lim = Math.max(0, bmWorld() / 2 - span / 2);
  bigMap.cx = clamp(bigMap.cx, -lim, lim);
  bigMap.cz = clamp(bigMap.cz, -lim, lim);
}

function openBigMap() {
  const el = document.getElementById('bigMap');
  if (!el || bigMap.open) return;
  bigMap.open = true;
  resizeBigMap();
  el.classList.remove('hide');
  // the cursor is needed to pan and pick: let the mouse go for the map
  if (document.pointerLockElement) document.exitPointerLock();
  bigMap.drawnAt = -1;
  sfx('switch');
}

function closeBigMap() {
  if (!bigMap.open) return;
  bigMap.open = false;
  const el = document.getElementById('bigMap');
  if (el) el.classList.add('hide');
  bigMap.pointers.clear();
  bigMap.drag = null;
  bigMap.pinch = null;
  sfx('switch');
  if (!COARSE && !state.ended && player.alive &&
      (state.phase === 'play' || state.phase === 'drop' || state.phase === 'bus')) lockPointer();
}

/* Put the map away without a sound or a pointer lock: leaving the match. */
function bigMapReset() {
  bigMap.open = false;
  bigMap.zoom = 1;
  bigMap.cx = 0;
  bigMap.cz = 0;
  bigMap.pointers.clear();
  bigMap.drag = null;
  bigMap.pinch = null;
  const el = document.getElementById('bigMap');
  if (el) el.classList.add('hide');
}

/* A click on the map: the landing spot while the bus doors are still shut, a
   ping at any other time. */
function bigMapClick(px, py) {
  const at = bmFromXY(px, py);
  const lim = bmWorld() / 2;
  const x = clamp(at[0], -lim, lim);
  const z = clamp(at[1], -lim, lim);
  if (player.inBus && bus && state.time < bus.lockEnd) {
    landMark = { x, z };
    sfx('switch');
    toast('LANDING SPOT SET · IT PULSES WHEN THE DOORS OPEN', 'sub');
    return;
  }
  pingMark = { x, z, at: state.time };
  sfx('pickup');
  toast('PINGED · ' + Math.round(Math.hypot(x - player.pos.x, z - player.pos.z)) + ' M', 'sub');
}

(function bigMapWires() {
  const cv = document.getElementById('bigMapCv');
  if (!cv) return;
  cv.addEventListener('wheel', (e) => {
    if (!bigMap.open) return;
    e.preventDefault();
    const before = bmFromXY(e.clientX, e.clientY);
    bigMap.zoom = clamp(bigMap.zoom * Math.exp(-e.deltaY * 0.0014), 1, 5);
    const after = bmFromXY(e.clientX, e.clientY);
    bigMap.cx += before[0] - after[0];
    bigMap.cz += before[1] - after[1];
    bmClampPan();
  }, { passive: false });
  cv.addEventListener('pointerdown', (e) => {
    if (!bigMap.open) return;
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    bigMap.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, moved: 0 });
    if (bigMap.pointers.size === 2) {
      const pts = Array.from(bigMap.pointers.values());
      bigMap.pinch = { d: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y), zoom: bigMap.zoom };
    }
    bigMap.drag = { id: e.pointerId };
    e.preventDefault();
  });
  cv.addEventListener('pointermove', (e) => {
    const p = bigMap.pointers.get(e.pointerId);
    if (!p || !bigMap.open) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.moved += Math.abs(dx) + Math.abs(dy);
    p.x = e.clientX; p.y = e.clientY;
    if (bigMap.pointers.size === 2 && bigMap.pinch) {
      const pts = Array.from(bigMap.pointers.values());
      const d = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (bigMap.pinch.d > 8) bigMap.zoom = clamp(bigMap.pinch.zoom * (d / bigMap.pinch.d), 1, 5);
      bmClampPan();
    } else if (bigMap.drag && bigMap.drag.id === e.pointerId && bigMap.zoom > 1.001) {
      const size = bmSize();
      const span = bmSpan();
      bigMap.cx -= (dx / size) * span;
      bigMap.cz -= (dy / size) * span;
      bmClampPan();
    }
  });
  const endPtr = (e) => {
    const p = bigMap.pointers.get(e.pointerId);
    if (!p) return;
    bigMap.pointers.delete(e.pointerId);
    if (bigMap.pointers.size < 2) bigMap.pinch = null;
    if (bigMap.drag && bigMap.drag.id === e.pointerId) {
      bigMap.drag = null;
      if (p.moved < 8 && bigMap.open) bigMapClick(e.clientX, e.clientY);
    }
  };
  cv.addEventListener('pointerup', endPtr);
  cv.addEventListener('pointercancel', endPtr);
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
})();

window.addEventListener('keydown', (e) => {
  if (keyCapture || e.repeat) return;
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
  if (e.code === 'KeyM') {
    if (bigMap.open) { e.preventDefault(); closeBigMap(); return; }
    if (!bigMapCanOpen()) return;
    e.preventDefault();
    openBigMap();
  } else if (e.code === 'Escape' && bigMap.open) {
    e.preventDefault();
    e.stopPropagation();
    closeBigMap();
  }
}, true);

/* =========================================================================
   THE STORM, ON ANY MAP
   ========================================================================= */
/* The same drawing for the minimap and the full map, measured in the caller's
   own pixels: the hurt circle, the arc of a close filling in, the next circle
   faintly, and the way its eye is drifting. */
function drawStormOnMap(ctx, toXY, pxPerM, k) {
  if (!storm.active) return;
  const [scx, scy] = toXY(storm.center.x, storm.center.z);
  const sr = Math.max(0.5, storm.radius * pxPerM);
  // everything outside the storm is shaded
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.arc(scx, scy, sr, 0, TAU, true);
  ctx.fillStyle = 'rgba(146,74,255,0.42)';
  ctx.fill();
  ctx.restore();
  // the circle that hurts — the edge is exactly where the storm does
  ctx.beginPath();
  ctx.arc(scx, scy, sr, 0, TAU);
  ctx.strokeStyle = 'rgba(226,188,255,0.95)';
  ctx.lineWidth = 2 * k;
  ctx.stroke();
  if (storm.state !== 'closing') return;
  // a closing circle fills its edge in as the shrink runs
  const total = Math.max(0.01, storm.shrinkTotal || 1);
  const frac = clamp(1 - storm.timer / total, 0, 1);
  ctx.beginPath();
  ctx.arc(scx, scy, sr, -Math.PI / 2, -Math.PI / 2 + frac * TAU);
  ctx.strokeStyle = '#ffe9a8';
  ctx.lineWidth = 4 * k;
  ctx.stroke();
  // the next circle, faint and dashed
  const [nx, ny] = toXY(storm.targetCenter.x, storm.targetCenter.z);
  const nr = Math.max(0.5, storm.targetRadius * pxPerM);
  ctx.beginPath();
  ctx.arc(nx, ny, nr, 0, TAU);
  ctx.strokeStyle = 'rgba(255,255,255,0.82)';
  ctx.lineWidth = 1.4 * k;
  ctx.setLineDash([5 * k, 5 * k]);
  ctx.stroke();
  ctx.setLineDash([]);
  // the way the next eye is drifting
  const dx = nx - scx, dy = ny - scy;
  const dl = Math.hypot(dx, dy);
  if (dl > 6) {
    const ux = dx / dl, uy = dy / dl;
    const ax = scx + ux * Math.min(dl * 0.5, 36 * k);
    const ay = scy + uy * Math.min(dl * 0.5, 36 * k);
    ctx.beginPath();
    ctx.moveTo(scx, scy);
    ctx.lineTo(ax, ay);
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.lineWidth = 1.3 * k;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax - ux * 6 * k - uy * 3.5 * k, ay - uy * 6 * k + ux * 3.5 * k);
    ctx.lineTo(ax - ux * 6 * k + uy * 3.5 * k, ay - uy * 6 * k - ux * 3.5 * k);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fill();
  }
}

/* The countdown printed on a map is the HUD's own number: fmtTime(storm.timer),
   the same call updateHUD makes for #stormTime. */
function drawStormCountOn(ctx, x, y, k) {
  if (!storm.active) return;
  const head = storm.state === 'closing' ? 'STORM CLOSES '
    : storm.state === 'waiting' ? 'NEXT CIRCLE ' : 'FINAL CIRCLE ';
  const txt = head + fmtTime(storm.timer);
  ctx.save();
  ctx.font = '800 ' + (k > 1.2 ? 14 : 10) + 'px Archivo, Inter, system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = k > 1.2 ? 4 : 3;
  ctx.strokeStyle = 'rgba(3,9,12,.9)';
  ctx.strokeText(txt, x, y);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(txt, x, y);
  ctx.restore();
}

/* =========================================================================
   MAP MARKS — crates, vaults, the landing spot and pings
   ========================================================================= */
function drawCrateMark(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = '#5fd0ff';
  ctx.strokeStyle = 'rgba(0,0,0,.8)';
  ctx.lineWidth = 1.2;
  ctx.fillRect(-r, -r * 0.8, r * 2, r * 1.6);
  ctx.strokeRect(-r, -r * 0.8, r * 2, r * 1.6);
  ctx.beginPath();
  ctx.moveTo(-r, 0); ctx.lineTo(r, 0);
  ctx.moveTo(0, -r * 0.8); ctx.lineTo(0, r * 0.8);
  ctx.stroke();
  // the balloon string above it
  ctx.beginPath();
  ctx.arc(0, -r * 1.8, r * 0.62, 0, TAU);
  ctx.fillStyle = '#ffe9a8';
  ctx.fill();
  ctx.restore();
}

function drawVaultMark(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = '#ffc844';
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.8)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -r * 0.2, r * 0.32, 0, TAU);
  ctx.strokeStyle = '#2a1c02';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, r * 0.1); ctx.lineTo(0, r * 0.55);
  ctx.stroke();
  ctx.restore();
}

function drawMapMarks(ctx, toXY, pxPerM, k) {
  // supply crates still waiting to be claimed
  for (let i = 0; i < supplyDrops.length; i++) {
    const sd = supplyDrops[i];
    if (sd.claimed) continue;
    const [x, y] = toXY(sd.x, sd.z);
    drawCrateMark(ctx, x, y, 5.5 * k);
  }
  // vaults whose key you carry, until they are opened — and in an invasion
  // every vault is an Infinite Vault: it opens without a key, so all of them
  // are marked
  if (invMatch.active) {
    for (let i = 0; i < townVaults.length; i++) {
      const v = townVaults[i];
      if (v.opened) continue;
      const [x, y] = toXY(v.x, v.z);
      drawVaultMark(ctx, x, y, 6 * k);
    }
  } else if (player.vaultKeys && player.vaultKeys.length) {
    for (let i = 0; i < townVaults.length; i++) {
      const v = townVaults[i];
      if (v.opened || player.vaultKeys.indexOf(v.town) < 0) continue;
      const [x, y] = toXY(v.x, v.z);
      drawVaultMark(ctx, x, y, 6 * k);
    }
  }
  // the Infinites in an invasion: a gold circle round each one, so the map
  // says where to hunt and where to keep clear
  drawInfiniteMarks(ctx, toXY, pxPerM, k);
  // the landing spot: it pulses once the bus doors are open
  if (landMark && (player.inBus || player.dropping)) {
    const [x, y] = toXY(landMark.x, landMark.z);
    const open = !bus || state.time >= bus.lockEnd;
    const pulse = open ? Math.sin(state.time * 6) * 2.4 * k : 0;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, 5 * k + pulse, 0, TAU);
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = 2 * k;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 2.2 * k, 0, TAU);
    ctx.fillStyle = '#ffe9a8';
    ctx.fill();
    ctx.restore();
  }
  // a ping
  if (pingMark) {
    const [x, y] = toXY(pingMark.x, pingMark.z);
    const r = 6 * k;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#5eead4';
    ctx.strokeStyle = 'rgba(0,0,0,.8)';
    ctx.lineWidth = 1.4;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.strokeRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
}

/* =========================================================================
   THE FULL MAP, DRAWN
   ========================================================================= */
function drawBigMap() {
  const cv = document.getElementById('bigMapCv');
  if (!cv || !bigMap.open) return;
  resizeBigMap();
  const ctx = cv.getContext('2d');
  const W = bigMap.w, H = bigMap.h;
  if (!W || !H) return;
  const size = bmSize();
  const span = bmSpan();
  const pxPerM = size / span;

  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#071a22';
  ctx.fillRect(0, 0, W, H);

  // the same relief the minimap crops, over the same height field the world is
  if (mapBaseCanvas) {
    const bw = mapBaseCanvas.width;
    const world = bmWorld();
    const crop = clamp((span / world) * bw, 1, bw);
    const sx = clamp((bigMap.cx / world + 0.5) * bw - crop / 2, 0, bw - crop);
    const sy = clamp((bigMap.cz / world + 0.5) * bw - crop / 2, 0, bw - crop);
    ctx.drawImage(mapBaseCanvas, sx, sy, crop, crop, W / 2 - size / 2, H / 2 - size / 2, size, size);
  }

  // grid
  ctx.save();
  ctx.strokeStyle = 'rgba(150,235,255,.10)';
  ctx.lineWidth = 1;
  const gStep = 40;
  const halfSpan = span / 2;
  for (let gx = Math.floor((bigMap.cx - halfSpan) / gStep) * gStep; gx <= bigMap.cx + halfSpan; gx += gStep) {
    const mx = bmToXY(gx, 0)[0];
    ctx.beginPath(); ctx.moveTo(mx, 0); ctx.lineTo(mx, H); ctx.stroke();
  }
  for (let gz = Math.floor((bigMap.cz - halfSpan) / gStep) * gStep; gz <= bigMap.cz + halfSpan; gz += gStep) {
    const my = bmToXY(0, gz)[1];
    ctx.beginPath(); ctx.moveTo(0, my); ctx.lineTo(W, my); ctx.stroke();
  }
  ctx.restore();

  // towns: a footprint, and the name in big type
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < worldPOIs.length; i++) {
    const poi = worldPOIs[i];
    const [tx, ty] = bmToXY(poi.x, poi.z);
    const rr = Math.max(4, (poi.r || 34) * pxPerM);
    ctx.beginPath();
    ctx.arc(tx, ty, rr, 0, TAU);
    ctx.fillStyle = 'rgba(255,236,190,.10)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,236,190,.28)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.font = '800 ' + Math.max(11, Math.min(20, 10 + bigMap.zoom * 3)) + 'px Archivo, Inter, system-ui, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(3,9,12,.9)';
    ctx.strokeText(poi.name, tx, ty - rr - 9);
    ctx.fillStyle = 'rgba(255,255,255,.97)';
    ctx.fillText(poi.name, tx, ty - rr - 9);
  }
  ctx.restore();

  // the caldera: the summit and the vent at the middle of it
  if (mapTheme() !== 'og') {
    const [cx0, cy0] = bmToXY(0, 0);
    const vr = Math.max(6, (typeof LAVA_R === 'number' ? LAVA_R : 14) * pxPerM);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx0, cy0, vr, 0, TAU);
    ctx.fillStyle = 'rgba(255,110,50,.35)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,140,70,.9)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '800 ' + Math.max(11, Math.min(18, 9 + bigMap.zoom * 2)) + 'px Archivo, Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(3,9,12,.9)';
    ctx.strokeText('THE CALDERA', cx0, cy0 + vr + 14);
    ctx.fillStyle = 'rgba(255,214,170,.95)';
    ctx.fillText('THE CALDERA', cx0, cy0 + vr + 14);
    ctx.restore();
  }

  drawStormOnMap(ctx, bmToXY, pxPerM, 1.6);
  // the ash storm's front sweeps under the marks
  drawAshOnMap(ctx, bmToXY, pxPerM, 1.6);
  drawMapMarks(ctx, bmToXY, pxPerM, 1.6);
  // the steam vents on the ash flats and along the shore: the warm-up is the tell
  drawGeysersOnMap(ctx, bmToXY, pxPerM, 1.6);
  // the rift gates and the way each one leads, on the full map only
  drawRiftGatesOnMap(ctx, bmToXY, pxPerM, 1.6, 1);
  // the Rift Age's portal names and, while it runs, the tears
  drawRiftPortalsOnMap(ctx, bmToXY, pxPerM, 1.6, bigMap.zoom);
  drawRiftStormOnMap(ctx, bmToXY, pxPerM, 1.6);
  // Rift Rush's route and its beacon
  drawRiftRushOnMap(ctx, bmToXY, pxPerM, 1.6);
  // the kill leader's crown, at the full map's own scale
  drawKillLeaderOnMap(ctx, bmToXY, pxPerM, 1.6);
  // the town squares' launch pads
  drawLaunchPadsOnMap(ctx, bmToXY, pxPerM, 1.6);

  // the bus route while you are on it, and the towns it will pass
  if (bus && player.inBus) {
    const ex = bus.start.x + bus.dir.x * bus.len;
    const ez = bus.start.z + bus.dir.z * bus.len;
    const [ax, ay] = bmToXY(bus.start.x, bus.start.z);
    const [bx2, by2] = bmToXY(ex, ez);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,214,90,.85)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([10, 8]);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx2, by2); ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < worldPOIs.length; i++) {
      const poi = worldPOIs[i];
      const rx = poi.x - bus.start.x, rz = poi.z - bus.start.z;
      const along = rx * bus.dir.x + rz * bus.dir.z;
      const perp = Math.abs(rx * bus.dir.z - rz * bus.dir.x);
      if (along < -30 || along > bus.len + 30 || perp > 56) continue;
      const [tx, ty] = bmToXY(poi.x, poi.z);
      ctx.beginPath();
      ctx.arc(tx, ty, 26 + Math.sin(state.time * 4) * 3, 0, TAU);
      ctx.strokeStyle = 'rgba(255,214,90,.9)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    // the bus itself
    const [px2, py2] = bmToXY(bus.group.position.x, bus.group.position.z);
    ctx.beginPath();
    ctx.arc(px2, py2, 7, 0, TAU);
    ctx.fillStyle = '#ffd65a';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,.8)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  // your own marker: an arrow with the nose on your yaw
  const [px, py] = bmToXY(player.pos.x, player.pos.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(-player.yaw + Math.PI);
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(8.5, 9);
  ctx.lineTo(0, 4.5);
  ctx.lineTo(-8.5, 9);
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(0,0,0,.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fill();
  ctx.restore();

  // the countdown sits beside the circle it belongs to, on the map's own clock
  if (storm.active) {
    const [cx1, cy1] = bmToXY(storm.center.x, storm.center.z);
    const rr1 = storm.radius * pxPerM;
    const tx1 = clamp(cx1 + rr1 * 0.72, 26, W - 190);
    const ty1 = clamp(cy1 - rr1 * 0.72, 40, H - 30);
    drawStormCountOn(ctx, tx1, ty1, 1.6);
    // the eruption's own clock under it: the same number the HUD shows
    if (caldera.active) drawEruptCountOn(ctx, tx1, ty1 + 26, 1.6);
  }
  // and how many Infinites are left beside it, on the same map
  if (invMatch.active) drawInfiniteCountOn(ctx, 16, 22, 1.6);
}

/* =========================================================================
   THE OPENING HOOK — once a match, after the bots are in place
   ========================================================================= */
function setupIslandLife() {
  player.vaultKeys = [];
  landMark = null;
  pingMark = null;
  player.diveMark = null;
  bigMapReset();
  fishReset();
  townVaults.length = 0;
  upgradeBenches.length = 0;
  supplyDrops.length = 0;
  planSupplyDrops();
  // FORTNITE is its own game on its own island: none of the chapter's set
  // pieces belong on the Mini BR (61-fortnite.js). It keeps the chests, the
  // loot, the build, the bus and the storm, and nothing else.
  if (!isFortnite()) {
    // the rift gates: three pairs laid from the match seed (49-rift-gates.js)
    setupRiftGates();
    // the Rift Age rises on them: named portals, zones and the storm
    // (56-rift-age.js)
    riftAgeSetup();
    // ... and the Riftkeeper's own ground at THE RIFTMOUTH (59-riftkeeper.js)
    riftkeeperSetup();
    // the Rift Age's kit: the steam, the mines and the minecart at THE KILN
    // (60-rift-gear.js)
    minecartSetup();
  }
  // the kill leader's crown starts empty: nobody has an elimination yet
  // (52-kill-leader.js)
  killLeaderReset();
  // the ash flats' animals, seeded from the match seed (53-wildlife.js)
  wildlifeReset();
  // a spring pad in every town square, aimed at the next town (55-launch-pads.js)
  setupLaunchPads();
  if (isSandbox() || isAimTest()) return;   // the labs stay quiet
  // the town henchmen and their vaults are the chapter's: FORTNITE has none
  if (!isFortnite()) setupTownGuards();
}

function updateIslandLife(dt) {
  if (bigMap.open) {
    if (!bigMapCanOpen()) closeBigMap();
    else {
      resizeBigMap();
      if (state.time - bigMap.drawnAt > 0.05) { bigMap.drawnAt = state.time; drawBigMap(); }
    }
  }
  if (pingMark && state.time - pingMark.at > 60) pingMark = null;
  if (landMark && !player.inBus && !player.dropping) landMark = null;
  if (player.inBus && state.time < (bus ? bus.lockEnd : 0)) { /* the door is still shut */ }
  if (!state.netGuest) updateTownGuards(dt);
  updateSupplyDrops(dt);
  updateFishing(dt);
}

/* =========================================================================
   TOWN GUARDS — henchmen in the big building, a keeper with the key
   ========================================================================= */
const townVaults = [];
const HENCH_PER_TOWN = 2;

function vaultForTown(town) {
  for (let i = 0; i < townVaults.length; i++) if (townVaults[i].town === town) return townVaults[i];
  return null;
}

function hasVaultKey(town) {
  return !!(player.vaultKeys && player.vaultKeys.indexOf(town) >= 0);
}

function buildVaultMesh(x, z, y) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.25, 1.05), mat(0x2a2f38, true));
  body.position.y = 0.62;
  body.castShadow = true;
  g.add(body);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.34, 1.1), mat(0x3b4450, true));
  lid.position.set(0, 1.32, 0);
  lid.castShadow = true;
  g.add(lid);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.16, 1.12), mat(0xffc844, true));
  trim.position.set(0, 0.8, 0);
  g.add(trim);
  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.05, 0.86),
    new THREE.MeshBasicMaterial({ color: 0xffc844, transparent: true, opacity: 0.85 })
  );
  glow.position.y = 1.18;
  g.add(glow);
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.4, 0.62, 7, 8, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xffc844, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide })
  );
  beam.position.y = 3.5;
  g.add(beam);
  g.position.set(x, y, z);
  propsGroup.add(g);
  return { g, lid, glow, beam };
}

function spawnHenchman(townRec, home, name, gun) {
  const i = bots.length;
  spawnBot(i);
  const b = bots[i];
  if (!b) return null;
  b.pos.set(home.x, Math.max(terrainHeight(home.x, home.z), TERRAIN_FLOOR) + 0.12, home.z);
  b.vel.set(0, 0, 0);
  b.dropping = false;
  b.hench = true;
  b.town = townRec.town;
  b.home = home;
  b.role = '';
  b.name = name;
  b.skill = 0.5;
  b.hp = 85;
  b.maxHp = 85;
  b.shield = 50;
  b.overshield = 0;
  b.team = 20 + townRec.town;
  b.mate = false;
  b.boss = false;
  b.weapon = makeWeapon(gun, rarityRoll(0.22));
  b.mag = WEAPONS[gun].mag;
  b.loadout = [b.weapon];
  b.activeSlot = 0;
  b.think = Math.random() * 0.4;
  b.releaseAt = undefined;
  if (b.rig) {
    b.rig.group.position.copy(b.pos);
    if (!state.remoteJoin) setRigWeapon(b.rig, gun);
  }
  return b;
}

/* The big building in every town: two henchmen hold it, one of them the keeper
   who carries the vault key, and a vault sits inside with a mythic in it. */
function setupTownGuards() {
  if (isDuel()) return;
  const gunPool = lootPoolForMode();
  for (let p = 0; p < townSeats.length; p++) {
    const seat = townSeats[p];
    if (!seat || !seat.house) continue;
    const h = seat.house;
    const hx = h.x, hz = h.z;
    const rot = h.rot || 0;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const local = (lx, lz) => ({ x: hx + lx * cs + lz * sn, z: hz - lx * sn + lz * cs });

    // the vault, inside on the floor of the big building
    const vp = local(0, -0.6);
    const vy = terrainHeight(vp.x, vp.z);
    const vm = buildVaultMesh(vp.x, vp.z, vy);
    const v = {
      town: p, name: seat.name, x: vp.x, z: vp.z, y: vy, opened: false,
      hx: hx, hz: hz, hw: h.w, hd: h.d, mesh: vm.g, lid: vm.lid, glow: vm.glow, beam: vm.beam,
    };
    townVaults.push(v);

    // a bench for the gun, out on the town square
    const bp = { x: seat.x + 7, z: seat.z + 5 };
    const by = terrainHeight(bp.x, bp.z);
    buildBenchMesh(bp.x, bp.z, by);
    upgradeBenches.push({ x: bp.x, z: bp.z, y: by, town: p });

    // the henchmen: the keeper inside by the vault, one more on the door step
    const door = local(0, (h.d || 10) / 2 + 2.4);
    const inside = local(1.7, 1.4);
    const g1 = pick(gunPool.length ? gunPool : ['emberburst']);
    const g2 = pick(gunPool.length ? gunPool : ['cinder']);
    const guard = spawnHenchman(v, door, seat.name + ' GUARD', g1);
    const keeper = spawnHenchman(v, inside, seat.name + ' KEEPER', g2);
    if (keeper) { keeper.holdsKey = p; keeper.hp = 95; keeper.maxHp = 95; }
    if (guard) guard.think = Math.random() * 0.4;
    v.calledAt = 0;
  }
}

/* Where a henchman runs when it is hit: the far side of its building, so the
   house is between it and whoever is shooting. */
function henchCover(b, target) {
  if (!b.town && b.town !== 0) return null;
  const v = vaultForTown(b.town);
  if (!v) return null;
  const tx = target.pos.x, tz = target.pos.z;
  let dx = v.hx - tx, dz = v.hz - tz;
  const dl = Math.hypot(dx, dz) || 1;
  dx /= dl; dz /= dl;
  const back = Math.max(v.hw || 10, v.hd || 10) * 0.5 + 2.6;
  return { x: v.hx + dx * back, z: v.hz + dz * back };
}

function updateTownGuards(dt) {
  for (let i = 0; i < bots.length; i++) {
    const b = bots[i];
    if (!b.hench) continue;
    // the keeper's key goes on the floor where they fall
    if (b.holdsKey !== undefined && !b.alive && !b.keyDropped) {
      b.keyDropped = true;
      spawnLoot(b.pos.x + rand(-0.5, 0.5), b.pos.y + 0.4, b.pos.z + rand(-0.5, 0.5), makeVaultKey(b.holdsKey));
      showEventBanner('VAULT KEY DOWN', (vaultForTown(b.holdsKey) || { name: 'TOWN' }).name + ' · TAKE THE KEY TO OPEN ITS VAULT', GUN_ICONS.vaultkey);
    }
    if (!b.alive || b.out || b.dropping) continue;

    // a hit taken: take cover behind the building, and call the others
    const hitAt = b.lastHit || -99;
    if (state.time - hitAt < 2.2 && state.time > (b.coverUntil || 0)) {
      const cov = henchCover(b, player);
      if (cov) { b.coverPos = cov; b.coverUntil = state.time + 3.4; }
    }
    if (b.seenHit !== hitAt) {
      b.seenHit = hitAt;
      const v = vaultForTown(b.town);
      if (v && state.time - hitAt < 0.6 && state.time > (v.calledAt || 0) &&
          b.retaliate === player && state.time - (b.retaliateAt || -99) < 1.2) {
        v.calledAt = state.time + 5;
        for (let j = 0; j < bots.length; j++) {
          const o = bots[j];
          if (o === b || !o.hench || o.town !== b.town || !o.alive || o.out) continue;
          o.retaliate = player;
          o.retaliateAt = state.time;
          if (o.target && o.target !== player) o.target = player;
        }
        toast('THE HENCHMEN CALL IT OUT · ' + String(v.name).toUpperCase(), 'sub');
        sfxPanned('switch', b.pos);
      }
    }

    // out of contact, a henchman walks back to its post and stays there
    if (!b.target && b.home) {
      const hd = Math.hypot(b.pos.x - b.home.x, b.pos.z - b.home.z);
      if (hd > 3) {
        if (!b.goal) b.goal = new THREE.Vector3(b.home.x, b.pos.y, b.home.z);
        else b.goal.set(b.home.x, b.pos.y, b.home.z);
        b.goalTime = state.time + 8;
      }
    }
  }
}

/* ---------------- the vault ---------------- */
const VAULT_CHANNEL_TIME = 3.0;

function makeVaultKey(town) {
  const v = vaultForTown(town);
  return { kind: 'vaultkey', town: town, name: 'Vault Key' + (v ? ' · ' + v.name : '') };
}

function nearestVault(pos, range) {
  let best = null, bd = range;
  for (let i = 0; i < townVaults.length; i++) {
    const v = townVaults[i];
    if (v.opened) continue;
    const d = Math.hypot(v.x - pos.x, v.z - pos.z);
    if (d < bd && Math.abs(v.y - pos.y) < 4.5) { bd = d; best = v; }
  }
  return best;
}

function openTownVault(v) {
  if (!v || v.opened) return;
  // an Infinite drops into the match: every vault is an Infinite Vault, and it
  // opens without a key. It holds Infinite Rarity gear, a Sprite and gold.
  const infVault = invMatch.active && !isOG();
  if (!hasVaultKey(v.town) && !infVault) {
    toast('THE VAULT IS SEALED · THE KEEPER HOLDS ITS KEY', 'sub');
    sfx('reload');
    return;
  }
  v.opened = true;
  if (v.lid) { v.lid.rotation.x = -1.15; v.lid.position.y = 1.5; }
  if (v.glow) v.glow.material.opacity = 0.18;
  if (v.beam) v.beam.material.opacity = 0.04;
  if (infVault) {
    // an Infinite Vault: an Infinite Rarity gun, a Sprite pod and gold —
    // the World Level's own shelf
    spawnLoot(v.x + 1.25, v.y + 0.6, v.z + 0.3, infiniteRarityWeapon());
    spawnLoot(v.x - 1.25, v.y + 0.5, v.z - 0.3, makeSpritePod(pick(SPRITE_IDS)));
    spawnLoot(v.x, v.y + 0.5, v.z + 1.1, makeGold(200));
  } else {
    const pool = mythicPoolForMode();
    const gunType = pick(pool.length ? pool : [lootWeaponType()]);
    spawnLoot(v.x + 1.25, v.y + 0.6, v.z + 0.3, makeWeapon(gunType, R_MYTHIC));
    spawnLoot(v.x - 1.25, v.y + 0.5, v.z - 0.3, makeGold(150));
  }
  const ki = (player.vaultKeys || []).indexOf(v.town);
  if (ki >= 0) player.vaultKeys.splice(ki, 1);
  shockwaveFX(new THREE.Vector3(v.x, v.y + 0.6, v.z), 3.2);
  sfx('unlock');
  if (infVault) {
    toast(String(v.name).toUpperCase() + ' INFINITE VAULT OPEN · INFINITE RARITY INSIDE', 'sub');
  } else {
    toast(String(v.name).toUpperCase() + ' VAULT OPEN · A MYTHIC IS INSIDE', 'sub');
  }
}

/* =========================================================================
   THE UPGRADE BENCH
   ========================================================================= */
const upgradeBenches = [];
const BENCH_CHANNEL_TIME = 1.15;

function buildBenchMesh(x, z, y) {
  const g = new THREE.Group();
  const wood = mat(0x6b4a2c, true);
  const steel = mat(0x39414d, true);
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.16, 0.9), wood);
  top.position.y = 0.95;
  top.castShadow = true;
  g.add(top);
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.95, 0.78), steel);
    leg.position.set(sx * 1.05, 0.48, 0);
    g.add(leg);
  }
  const vice = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.3), steel);
  vice.position.set(0.7, 1.13, 0.1);
  g.add(vice);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), GLOW.amber);
  lamp.position.set(-1.0, 1.3, -0.1);
  g.add(lamp);
  g.position.set(x, y, z);
  propsGroup.add(g);
}

function nearestBench(pos, range) {
  let best = null, bd = range;
  for (let i = 0; i < upgradeBenches.length; i++) {
    const bn = upgradeBenches[i];
    const d = Math.hypot(bn.x - pos.x, bn.z - pos.z);
    if (d < bd && Math.abs(bn.y - pos.y) < 4) { bd = d; best = bn; }
  }
  return best;
}

function benchCost(r) {
  return { wood: 60 + (r || 0) * 40, gold: 30 + (r || 0) * 25 };
}

/* What the bench says about the gun in your hands. A mythic, a boss weapon or
   the Edge never climb: the bench stops at Ascendant. */
function benchCheck(it) {
  if (!it || it.kind !== 'weapon') return { ok: false, why: 'HOLD A GUN TO UPGRADE' };
  const w = WEAPONS[it.type];
  if (!w) return { ok: false, why: 'THE BENCH DOES NOT KNOW IT' };
  if (it.rarity >= R_MYTHIC || (w.noMods) || it.type === 'infiniteedge') {
    return { ok: false, why: 'THE BENCH REFUSES IT' };
  }
  if (it.rarity >= R_ASCENDANT) return { ok: false, why: 'ASCENDANT IS THE BENCH\'S TOP RUNG' };
  const cost = benchCost(it.rarity);
  return { ok: true, cost: cost, next: RARITY[it.rarity + 1].name };
}

function benchPrompt() {
  const it = currentItem();
  const chk = benchCheck(it);
  if (!chk.ok) return chk.why;
  const c = chk.cost;
  const short = player.wood < c.wood || (player.gold || 0) < c.gold;
  return '<b>HOLD E</b> UPGRADE TO ' + chk.next.toUpperCase() + ' · <b>' + c.wood + '</b> WOOD + <b>' + c.gold + '</b> GOLD' +
    (short ? ' · NOT ENOUGH MATERIALS' : '');
}

function finishBenchUpgrade(bench) {
  const it = currentItem();
  const chk = benchCheck(it);
  if (!chk.ok) { toast(chk.why, 'sub'); sfx('reload'); return; }
  const c = chk.cost;
  if (player.wood < c.wood || (player.gold || 0) < c.gold) {
    toast('NOT ENOUGH MATERIALS FOR THE BENCH', 'sub');
    sfx('reload');
    return;
  }
  player.wood -= c.wood;
  player.gold -= c.gold;
  it.rarity += 1;
  it.name = RARITY[it.rarity].name + ' ' + WEAPONS[it.type].name;
  refreshHotbar();
  updateHudGold();
  const hotbar = document.getElementById('hotbar');
  const slotEl = hotbar ? hotbar.children[player.slot] : null;
  if (slotEl) {
    slotEl.classList.remove('upgraded');
    void slotEl.offsetWidth;
    slotEl.classList.add('upgraded');
  }
  sfx('unlock');
  toast('UPGRADED · ' + it.name.toUpperCase(), 'sub');
}

/* =========================================================================
   SUPPLY CRATES — a balloon crate falls inside the storm with a vault gun
   ========================================================================= */
const supplyDrops = [];
let supplyPlan = [];
const SUPPLY_FALL = 13;

function planSupplyDrops() {
  supplyPlan = [];
  if (isSandbox() || isAimTest()) return;
  const rng = mulberry32(((state.matchSeed >>> 0) ^ 0x51a7c0de) >>> 0);
  let at = 46 + rng() * 26;
  for (let i = 0; i < 3; i++) {
    supplyPlan.push({ at: at, seed: Math.floor(rng() * 1e9) });
    at += 70 + rng() * 45;
  }
}

function buildSupplyMesh() {
  const g = new THREE.Group();
  const crate = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.05, 1.6), mat(0x2b4a78, true));
  body.position.y = 0.52;
  body.castShadow = true;
  crate.add(body);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.14, 1.66), mat(0xffc844, true));
  trim.position.y = 0.72;
  crate.add(trim);
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.16, 1.66), mat(0x39619c, true));
  lid.position.set(0, 1.12, 0);
  lid.castShadow = true;
  crate.add(lid);
  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.05, 1.3),
    new THREE.MeshBasicMaterial({ color: 0x5fd0ff, transparent: true, opacity: 0.85 })
  );
  glow.position.y = 1.02;
  crate.add(glow);
  g.add(crate);

  const balloon = new THREE.Group();
  const bag = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 9), mat(0xff8a3d, true));
  bag.position.y = 3.9;
  bag.scale.set(1, 1.15, 1);
  balloon.add(bag);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 5), mat(0x222222, true));
  cord.position.y = 2.35;
  balloon.add(cord);
  g.add(balloon);
  return { g, crate, lid, glow, balloon };
}

function spawnSupplyDrop(plan) {
  const rng = mulberry32((plan.seed >>> 0) >>> 0);
  const lim = Math.max(26, Math.min(storm.active ? storm.radius : 130, 210) * 0.78);
  let x = storm.center.x, z = storm.center.z, ok = false;
  for (let t = 0; t < 50; t++) {
    const a = rng() * TAU;
    const rr = Math.sqrt(rng()) * lim;
    x = storm.center.x + Math.cos(a) * rr;
    z = storm.center.z + Math.sin(a) * rr;
    if (terrainHeight(x, z) > 2.0 && siteFreeAt(x, z, 3)) { ok = true; break; }
  }
  if (!ok) return;
  const ground = terrainHeight(x, z);
  const m = buildSupplyMesh();
  m.g.position.set(x, ground + 110, z);
  dynGroup.add(m.g);
  supplyDrops.push({
    x: x, z: z, ground: ground, y: ground + 110, t: 0,
    group: m.g, crate: m.crate, lid: m.lid, glow: m.glow, balloon: m.balloon,
    loot: null, claimed: false, landed: false, sway: rng() * TAU,
  });
  announce({
    kind: 'good', kicker: 'SUPPLY DROP', title: 'A SUPPLY CRATE IS FALLING',
    sub: 'MARKED ON YOUR MAP · A VAULT-GRADE GUN INSIDE', icon: GUN_ICONS.token, dur: 3600,
  });
  sfx('unlock');
}

function updateSupplyDrops(dt) {
  for (let i = supplyPlan.length - 1; i >= 0; i--) {
    if (state.time >= supplyPlan[i].at) {
      const p = supplyPlan.splice(i, 1)[0];
      spawnSupplyDrop(p);
    }
  }
  for (let i = 0; i < supplyDrops.length; i++) {
    const sd = supplyDrops[i];
    if (sd.loot && (sd.loot.dead || loot.indexOf(sd.loot) < 0)) sd.claimed = true;
    if (sd.landed) {
      // the popped balloon is gone; the open crate glows while it still holds its gun
      if (sd.glow) sd.glow.material.opacity = sd.claimed ? 0.1 : 0.55 + Math.sin(state.time * 4) * 0.3;
      continue;
    }
    sd.t += dt;
    const k = clamp(sd.t / SUPPLY_FALL, 0, 1);
    const ease = k * k * (3 - 2 * k);
    sd.y = lerp(sd.ground + 110, sd.ground + 0.55, ease);
    sd.group.position.set(
      sd.x + Math.sin(state.time * 0.9 + sd.sway) * (1 - ease) * 3.2,
      sd.y,
      sd.z + Math.cos(state.time * 0.7 + sd.sway) * (1 - ease) * 3.2
    );
    sd.group.rotation.y = state.time * 0.25;
    if (sd.balloon) sd.balloon.rotation.z = Math.sin(state.time * 1.3 + sd.sway) * 0.14;
    if (k >= 1) {
      sd.landed = true;
      sd.group.position.set(sd.x, sd.ground, sd.z);
      sd.group.rotation.y = 0;
      // the balloon pops and the crate stands open
      if (sd.balloon) {
        if (sd.balloon.parent) sd.balloon.parent.remove(sd.balloon);
        try { disposeTree(sd.balloon); } catch (e) { /* ignore */ }
        sd.balloon = null;
      }
      if (sd.lid) { sd.lid.rotation.x = -1.15; sd.lid.position.y = 1.42; sd.lid.position.z = -0.66; }
      impactFX(new THREE.Vector3(sd.x, sd.ground + 0.4, sd.z));
      shockwaveFX(new THREE.Vector3(sd.x, sd.ground + 0.4, sd.z), 3.6);
      sfx('crash');
      const pool = mythicPoolForMode();
      const gun = (!isOG() && pool.length && Math.random() < 0.65)
        ? makeWeapon(pick(pool), R_MYTHIC)
        : makeWeapon(lootWeaponType(), R_ASCENDANT);
      spawnLoot(sd.x + 0.5, sd.ground + 0.8, sd.z, gun);
      spawnLoot(sd.x - 0.7, sd.ground + 0.6, sd.z + 0.4, makeAmmo(ammoTypeForPlayer(), randInt(60, 90)));
      sd.loot = loot[loot.length - 2] || loot[loot.length - 1] || null;
      showEventBanner('SUPPLY CRATE LANDED', 'THE CRATE IS OPEN · GRAB ITS GUN', GUN_ICONS.token);
    }
  }
}

/* =========================================================================
   FISHING — a rod in the loot, the shore and the shallows, and what bites
   ========================================================================= */
const FISH_CAST_DIST = 15;
const FISH_REEL_MIN = 0.9;
const FISH_REEL_MAX = 1.8;
const fishState = {
  active: false, phase: '', t0: 0, biteAt: 0, reelEnd: 0,
  x: 0, z: 0, y: 0, sx: 0, sy: 0, sz: 0, depth: 0,
  bobber: null, ring: null, ringT: 0,
};

function fishReset() {
  if (fishState.bobber && fishState.bobber.parent) fishState.bobber.parent.remove(fishState.bobber);
  if (fishState.ring && fishState.ring.parent) fishState.ring.parent.remove(fishState.ring);
  fishState.active = false;
  fishState.phase = '';
  fishState.bobber = null;
  fishState.ring = null;
  fishState.t0 = 0;
}

function fishingRodHeld() {
  const it = currentItem();
  return !!(it && it.kind === 'rod');
}

function fishingFire() {
  if (!player.alive || player.knocked || player.dropping || player.inBus || player.driving) return;
  const it = currentItem();
  if (!it || it.kind !== 'rod') return;
  if (fishState.active) {
    if (fishState.phase === 'waiting') {
      toast('REELED IN · NOTHING ON THE LINE', 'sub');
      sfx('reload');
      fishReset();
      return;
    }
    if (fishState.phase === 'bite') {
      fishState.phase = 'reel';
      fishState.reelEnd = state.time + rand(FISH_REEL_MIN, FISH_REEL_MAX) + fishState.depth * 0.22;
      sfx('reload');
      toast('SOMETHING IS ON THE LINE', 'sub');
    }
    return;
  }
  if ((it.uses || 0) <= 0) {
    toast('THE ROD IS SPENT', 'sub');
    sfx('reload');
    return;
  }
  // cast where the eye looks: the first water out in front, no further than the rod's reach
  const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
  let tx = 0, tz = 0, depth = 0, found = false;
  for (let d = 4; d <= FISH_CAST_DIST; d += 1.2) {
    const px = player.pos.x + fx * d, pz = player.pos.z + fz * d;
    if (terrainHeight(px, pz) < WATER_Y - 0.12) {
      tx = px; tz = pz;
      depth = Math.max(0, waterSurfaceAt(px, pz) - terrainHeight(px, pz));
      found = true;
      break;
    }
  }
  if (!found) {
    toast('FACE THE WATER TO CAST', 'sub');
    sfx('reload');
    return;
  }
  it.uses = Math.max(0, (it.uses || 0) - 1);
  refreshHotbar();
  if (!fishState.bobber) {
    const bob = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), mat(0xff4d5e, true));
    dynGroup.add(bob);
    fishState.bobber = bob;
  }
  fishState.bobber.visible = true;
  fishState.active = true;
  fishState.phase = 'cast';
  fishState.t0 = state.time;
  fishState.biteAt = 0;
  fishState.sx = player.pos.x + fx * 1.2;
  fishState.sy = player.pos.y + 1.3;
  fishState.sz = player.pos.z + fz * 1.2;
  fishState.x = tx; fishState.z = tz;
  fishState.y = waterSurfaceAt(tx, tz);
  fishState.depth = depth;
  fishState.ringT = 0;
  if (fishState.ring) fishState.ring.visible = false;
  sfx('throw');
  toast(depth > 2.4 ? 'CAST INTO THE DEEP' : 'CAST INTO THE SHALLOWS', 'sub');
}

function fishCatch() {
  const deep = fishState.depth;
  const roll = Math.random() + Math.min(0.28, deep * 0.07);
  let item = null;
  let rare = false;
  if (roll > 1.12) { item = makeHeal('goldenfish', 1); rare = true; }
  else if (roll > 0.88) item = makeWeapon(lootWeaponType(), rarityRoll(0.15 + Math.min(0.22, deep * 0.05)));
  else if (roll > 0.66) item = makeAmmo(ammoTypeForPlayer(), randInt(30, 60));
  else if (roll > 0.42) item = makeHeal(pick(['bandage', 'mini', 'shield', 'medkit']), 1);
  else item = makeHeal('fish', 1);
  giveItem(item);
  refreshHotbar();
  sfx('unlock');
  if (rare) showRareFind(item, 'RARE CATCH', 'A FISH OUT OF THE DEEP');
  else toast('CAUGHT · ' + itemLabel(item).toUpperCase(), 'sub');
  fishReset();
  const rod = currentItem();
  if (rod && rod.kind === 'rod' && (rod.uses || 0) <= 0) toast('THE ROD IS SPENT', 'sub');
}

function updateFishing(dt) {
  if (!fishState.active) return;
  if (!player.alive || player.knocked || player.dropping || player.inBus || player.driving) { fishReset(); return; }
  if (!fishingRodHeld()) { fishReset(); return; }
  if (input.fwd || input.right) { fishReset(); return; }
  const st = fishState;
  const t = state.time;
  if (st.phase === 'cast') {
    const k = clamp((t - st.t0) / 0.55, 0, 1);
    if (st.bobber) {
      st.bobber.position.set(
        lerp(st.sx, st.x, k),
        lerp(st.sy, st.y, k) + Math.sin(k * Math.PI) * 2.4,
        lerp(st.sz, st.z, k)
      );
    }
    if (k >= 1) {
      st.phase = 'waiting';
      st.biteAt = t + rand(1.5, 3.3);
      makeFishRipple(st.x, st.y, st.z);
      sfx('land');
    }
    return;
  }
  if (st.bobber) {
    // the float rides the water, dipping when something is on it
    const dip = st.phase === 'bite' ? Math.sin(t * 22) * 0.07 : Math.sin(t * 2.4) * 0.025;
    st.bobber.position.set(st.x, st.y + 0.08 + dip, st.z);
  }
  st.ringT += dt;
  if (st.ring) {
    const k = clamp((st.ringT % 1.6) / 1.6, 0, 1);
    st.ring.visible = true;
    st.ring.position.set(st.x, st.y + 0.03, st.z);
    st.ring.scale.setScalar(0.5 + k * 2.6);
    st.ring.material.opacity = (1 - k) * 0.55;
  }
  if (st.phase === 'waiting' && t >= st.biteAt) {
    st.phase = 'bite';
    st.biteAt = t + 4.0;
    sfx('pickup');
    toast('A BITE · PRESS FIRE TO REEL', 'sub');
  } else if (st.phase === 'bite' && t >= st.biteAt) {
    toast('IT GOT AWAY', 'sub');
    sfx('reload');
    fishReset();
  } else if (st.phase === 'reel' && t >= st.reelEnd) {
    fishCatch();
  }
}

function makeFishRipple(x, y, z) {
  if (!fishState.ring) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.3, 0.5, 20),
      new THREE.MeshBasicMaterial({ color: 0xbff2ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    dynGroup.add(ring);
    fishState.ring = ring;
  }
  fishState.ringT = 0;
}

/* What the prompt line says about the rod: casting, waiting, the bite, or the
   reel pulling against the fish. */
function fishingPromptLine() {
  if (fishState.active) {
    const total = Math.max(0.2, FISH_REEL_MAX + fishState.depth * 0.22);
    if (fishState.phase === 'cast') return 'CASTING…';
    if (fishState.phase === 'waiting') return 'WAITING FOR A BITE · <b>FIRE</b> TO REEL IN';
    if (fishState.phase === 'bite') return '<b>FIRE</b> REEL IT IN';
    if (fishState.phase === 'reel') {
      const pct = Math.round(clamp(1 - (fishState.reelEnd - state.time) / total, 0, 1) * 100);
      return '<b>REELING…</b> ' + pct + '%';
    }
  }
  if (fishingRodHeld() && player.alive && !player.dropping && !player.knocked) {
    return '<b>FIRE</b> CAST THE ROD';
  }
  return '';
}
