/* ============================================================================
   STORMFALL · PARTY SERVER
   ----------------------------------------------------------------------------
   An always-on relay for playing with a friend. It holds one room per
   six-digit code, passes messages between the host and one friend, and sends a
   beat so a client notices when the server has gone.

   It does NOT run the match: the host's browser still simulates bots, loot and
   the storm. This server only replaces the Supabase channel as the wire, so
   the game keeps working when you would rather host it yourself.

   Run:      npm install && npm start
   Port:     PORT (default 8787)
   Endpoint: ws://<host>:8787/party
   Health:   GET /health  ->  ok

   From an HTTPS page the browser refuses ws://, so put this behind TLS:
   Cloudflare Tunnel (free) or Caddy. See README.md.
   ========================================================================== */

const http = require('http');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT || 8787);
const IDLE_CHECK_MS = 15000;      // ping every client on this beat
const ROOM_IDLE_MS = 10 * 60 * 1000; // delete a room nobody has touched for this long

/** code -> { host, guest, hostName, seen } */
const rooms = new Map();

function send(ws, obj) {
  if (!ws || ws.readyState !== 1) return;
  try { ws.send(JSON.stringify(obj)); } catch (e) { /* ignore */ }
}

function roomOf(ws) {
  if (!ws || !ws.code) return null;
  return rooms.get(ws.code) || null;
}

function otherOf(ws) {
  const room = roomOf(ws);
  if (!room) return null;
  return ws.seat === 'host' ? room.guest : room.host;
}

function leave(ws) {
  const code = ws.code;
  const room = code ? rooms.get(code) : null;
  const seat = ws.seat;
  ws.code = null;
  ws.seat = null;
  if (!room) return;

  if (seat && room[seat] === ws) room[seat] = null;
  room.seen = Date.now();

  const other = seat === 'host' ? room.guest : room.host;
  if (other) send(other, { t: 'peer', state: 'out' });

  // A host going down ends the room outright. A guest's departure gives the
  // next friend a free seat without forcing the host to make a new code.
  if (seat === 'host' || !room.host) rooms.delete(code);
}

function joinRoom(ws, msg) {
  if (ws.code) leave(ws);   // one room per socket

  const code = String(msg.code || '').replace(/\D/g, '').slice(0, 6);
  if (code.length !== 6) { send(ws, { t: 'bad' }); return; }

  let room = rooms.get(code);
  if (!room) {
    room = { host: null, guest: null, hostName: '', seen: Date.now() };
    rooms.set(code, room);
  }
  room.seen = Date.now();

  if (msg.host) {
    if (room.host && room.host.readyState === 1) { send(ws, { t: 'full' }); return; }
    room.host = ws;
    room.hostName = String(msg.name || '').slice(0, 16);
    ws.code = code;
    ws.seat = 'host';
    send(ws, { t: 'wait' });
    if (room.guest && room.guest.readyState === 1) {
      send(ws, { t: 'peer', state: 'in' });
      send(room.guest, { t: 'peer', state: 'in' });
    }
    console.log(`[room ${code}] host opened`);
    return;
  }

  if (!room.host || room.host.readyState !== 1) {
    rooms.delete(code);
    send(ws, { t: 'noroom' });
    return;
  }
  if (room.guest && room.guest.readyState === 1) { send(ws, { t: 'full' }); return; }

  room.guest = ws;
  ws.code = code;
  ws.seat = 'guest';
  send(ws, { t: 'wait' });
  send(ws, { t: 'peer', state: 'in' });
  send(room.host, { t: 'peer', state: 'in' });
  console.log(`[room ${code}] friend joined`);
}

function forward(ws, msg) {
  const other = otherOf(ws);
  if (!other) return;
  if (typeof msg.data !== 'string' || msg.data.length > 65536) return;
  send(other, { t: 'msg', data: msg.data });
}

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    res.end('ok');
    return;
  }
  res.writeHead(426, { 'Content-Type': 'text/plain' });
  res.end('This endpoint speaks WebSocket at /party.');
});

const wss = new WebSocketServer({ server, path: '/party' });

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.code = null;
  ws.seat = null;

  ws.on('pong', () => { ws.isAlive = true; });

  ws.on('message', (raw) => {
    let msg = null;
    try { msg = JSON.parse(raw.toString()); } catch (e) { return; }
    if (!msg || !msg.t) return;
    if (msg.t === 'join') joinRoom(ws, msg);
    else if (msg.t === 'msg') forward(ws, msg);
  });

  ws.on('close', () => leave(ws));
  ws.on('error', () => leave(ws));
});

/* Ping the sockets so dead ones are cut, and tell clients the server is alive. */
const beat = setInterval(() => {
  const now = Date.now();
  wss.clients.forEach((ws) => {
    if (ws.isAlive === false) { ws.terminate(); return; }
    ws.isAlive = false;
    try { ws.ping(); } catch (e) { /* ignore */ }
    send(ws, { t: 'beat' });
  });
  rooms.forEach((room, code) => {
    if (!room.host) rooms.delete(code);
    else if (now - room.seen > ROOM_IDLE_MS && !room.guest) rooms.delete(code);
  });
}, IDLE_CHECK_MS);

wss.on('close', () => clearInterval(beat));

server.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  STORMFALL PARTY SERVER');
  console.log('  ----------------------');
  console.log(`  ws://localhost:${PORT}/party`);
  console.log(`  health: http://localhost:${PORT}/health`);
  console.log('');
  console.log('  Same Wi-Fi: ws://<your-lan-ip>:' + PORT + '/party');
  console.log('  Anywhere:   run a Cloudflare Tunnel and use wss://<tunnel>/party');
  console.log('  In the game: MULTIPLAYER → PARTY SERVER → paste that address, SAVE.');
  console.log('');
});
