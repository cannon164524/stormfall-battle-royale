/* ============================================================================
   STORMFALL · PARTY SERVER
   ----------------------------------------------------------------------------
   An always-on relay for playing with a friend. It holds one room per
   six-digit code, passes messages between the host and one friend, and sends a
   beat so a client notices when the server has gone.

   It does NOT run the match: the host's browser still simulates bots, loot and
   the storm. This server only replaces the Supabase channel as the wire, so the
   game keeps working when you would rather host it yourself.

   Run:      node party-server.js
   Port:     PORT (default 8787)
   Endpoint: ws://<host>:8787/party
   Health:   GET /health  ->  ok

   No npm install and no packages: the WebSocket protocol is spoken here, in
   Node's own http and crypto modules, so one command starts it.

   From an HTTPS page the browser refuses ws://, so put this behind TLS:
   Cloudflare Tunnel (free) or Caddy. See README.md.
   ========================================================================== */

const http = require('http');
const crypto = require('crypto');

const PORT = Number(process.env.PORT || 8787);
const IDLE_CHECK_MS = 15000;      // ping every client on this beat
const ROOM_IDLE_MS = 10 * 60 * 1000; // delete a room nobody has touched for this long
const WS_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';

/** code -> { host, guest, hostName, seen } */
const rooms = new Map();
/** every open socket, so the beat reaches all of them */
const sockets = new Set();

function unmask(buf, mask, len) {
  const out = Buffer.allocUnsafe(len);
  for (let i = 0; i < len; i++) out[i] = buf[i] ^ mask[i & 3];
  return out;
}

/* One frame out: text, unmasked from the server, length in one of three forms. */
function send(ws, obj) {
  if (!ws || !ws.open) return;
  const body = Buffer.from(JSON.stringify(obj), 'utf8');
  const len = body.length;
  let head;
  if (len < 126) {
    head = Buffer.allocUnsafe(2);
    head[1] = len;
  } else if (len < 65536) {
    head = Buffer.allocUnsafe(4);
    head[1] = 126;
    head.writeUInt16BE(len, 2);
  } else {
    head = Buffer.allocUnsafe(10);
    head[1] = 127;
    head.writeUInt32BE(Math.floor(len / 4294967296), 2);
    head.writeUInt32BE(len % 4294967296, 6);
  }
  head[0] = 0x81;   // FIN + text
  try { ws.socket.write(Buffer.concat([head, body])); } catch (e) { /* the close follows */ }
}

/* A control frame (ping or close), never masked, empty payload. */
function control(ws, opcode) {
  if (!ws || !ws.open) return;
  try { ws.socket.write(Buffer.from([0x80 | opcode, 0])); } catch (e) { /* ignore */ }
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
    if (room.host && room.host.open) { send(ws, { t: 'full' }); return; }
    room.host = ws;
    room.hostName = String(msg.name || '').slice(0, 16);
    ws.code = code;
    ws.seat = 'host';
    send(ws, { t: 'wait' });
    if (room.guest && room.guest.open) {
      send(ws, { t: 'peer', state: 'in' });
      send(room.guest, { t: 'peer', state: 'in' });
    }
    console.log(`[room ${code}] host opened`);
    return;
  }

  if (!room.host || !room.host.open) {
    rooms.delete(code);
    send(ws, { t: 'noroom' });
    return;
  }
  if (room.guest && room.guest.open) { send(ws, { t: 'full' }); return; }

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

/* The game's own message, once a frame is whole. */
function onMessage(ws, text) {
  let msg = null;
  try { msg = JSON.parse(text); } catch (e) { return; }
  if (!msg || !msg.t) return;
  if (msg.t === 'join') joinRoom(ws, msg);
  else if (msg.t === 'msg') forward(ws, msg);
}

/* A whole frame arrives: first two bytes, then the extended length, the mask
   key and the payload. Fragments are joined before the game sees a message. */
function onFrame(ws, buf) {
  let off = 0;
  while (off + 2 <= buf.length) {
    const b0 = buf[off];
    const b1 = buf[off + 1];
    const fin = (b0 & 0x80) !== 0;
    const opcode = b0 & 0x0f;
    const masked = (b1 & 0x80) !== 0;
    let len = b1 & 0x7f;
    let at = off + 2;

    if (len === 126) {
      if (at + 2 > buf.length) return;
      len = buf.readUInt16BE(at);
      at += 2;
    } else if (len === 127) {
      if (at + 8 > buf.length) return;
      len = buf.readUInt32BE(at) * 4294967296 + buf.readUInt32BE(at + 4);
      at += 8;
    }
    let mask = null;
    if (masked) {
      if (at + 4 > buf.length) return;
      mask = buf.subarray(at, at + 4);
      at += 4;
    }
    if (at + len > buf.length) return;   // not all here yet

    const raw = buf.subarray(at, at + len);
    const body = masked ? unmask(raw, mask, len) : Buffer.from(raw);
    off = at + len;

    if (opcode === 0x8) { ws.socket.destroy(); return; }             // close
    if (opcode === 0x9) { control(ws, 0xA); continue; }               // ping -> pong
    if (opcode === 0xA) { ws.isAlive = true; continue; }              // pong
    if (opcode !== 0x0 && opcode !== 0x1 && opcode !== 0x2) continue;  // nothing else

    ws.frag = ws.frag ? Buffer.concat([ws.frag, body]) : body;
    if (!fin) continue;                                               // more to come
    const text = ws.frag.toString('utf8');
    ws.frag = null;
    onMessage(ws, text);
  }
}

function accept(req, socket) {
  const key = req.headers['sec-websocket-key'];
  if (!key) { socket.destroy(); return; }
  const digest = crypto.createHash('sha1').update(key + WS_GUID).digest('base64');
  socket.write(
    'HTTP/1.1 101 Switching Protocols\r\n' +
    'Upgrade: websocket\r\n' +
    'Connection: Upgrade\r\n' +
    'Sec-WebSocket-Accept: ' + digest + '\r\n' +
    '\r\n'
  );

  const ws = { socket, open: true, alive: true, code: null, seat: null, frag: null };
  sockets.add(ws);

  socket.on('data', (buf) => {
    if (ws.open) onFrame(ws, buf);
  });
  socket.on('close', () => {
    ws.open = false;
    sockets.delete(ws);
    leave(ws);
  });
  socket.on('error', () => {
    ws.open = false;
    sockets.delete(ws);
    leave(ws);
  });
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

server.on('upgrade', (req, socket) => {
  if (!req.url || req.url.split('?')[0] !== '/party') { socket.destroy(); return; }
  accept(req, socket);
});

/* Ping the sockets so dead ones are cut, and tell clients the server is alive. */
const beat = setInterval(() => {
  const now = Date.now();
  sockets.forEach((ws) => {
    if (!ws.open || ws.socket.destroyed) {
      ws.open = false;
      sockets.delete(ws);
      leave(ws);
      return;
    }
    control(ws, 0x9);          // a ping frame: the browser answers by itself
    send(ws, { t: 'beat' });
    ws.isAlive = true;
  });
  rooms.forEach((room, code) => {
    if (!room.host) rooms.delete(code);
    else if (now - room.seen > ROOM_IDLE_MS && !room.guest) rooms.delete(code);
  });
}, IDLE_CHECK_MS);

server.on('close', () => clearInterval(beat));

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
