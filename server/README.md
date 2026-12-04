# Stormfall party server

An always-on relay for playing with one friend on your Windows PC. It holds a
room per six-digit code, passes the game's messages between the host and the
friend, and sends a beat so a client notices when the server has gone.

It does **not** run bots or decide hits. The host's browser still simulates the
match; this replaces Supabase Realtime as the wire. Moving match simulation to
this PC would need another larger server program, not a configuration switch.

## 1. Install and start

Install [Node.js 18 or newer](https://nodejs.org/en/download) only. There is
**no `npm install`**: the server speaks the WebSocket protocol itself, so no
packages are needed. Then, from the folder containing this project:

```bat
cd server
node party-server.js
```

The server prints `ws://localhost:8787/party` and listens on `0.0.0.0`.
Check it at `http://localhost:8787/health`; the answer should be `ok`.
Leave this window running while you play.

Set another port with `set PORT=9000` before `node party-server.js`, if needed.
`npm start` does the same thing if npm happens to be installed.

If `node` is not recognised, that is Node not being on the PATH: install it,
then **close and reopen** the terminal, since an old window does not see it.
`node -v` should print a version.

## 2. Get a secure address (recommended)

Install [cloudflared](https://github.com/cloudflare/cloudflared/releases/latest).
In a second terminal, run:

```bat
cloudflared tunnel --url http://localhost:8787
```

Its log shows a temporary **https** address. The game address is the same host
with **wss** and `/party`:

```text
wss://something-random.trycloudflare.com/party
```

Quick tunnels use a different random address on each restart. For a stable
address, use a free [named tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/)
with your own hostname. A shutdown or restart needs the command run again.

**Use wss://, not ws://**, from the published game. Browsers block a plain
WebSocket connection from an HTTPS page.

Both players must have this exact same address saved before one creates the
room. The other device must have internet access to the tunnel.

## 3. In the game

1. Open **MULTIPLAYER**.
2. In **PARTY SERVER**, paste the `wss://…/party` address — a tunnel link or
   a bare host works, `/party` is added for you.
3. Tap **SAVE** on every device that will play, then **TEST**: it joins and
   leaves a throwaway room and says **YOUR SERVER · OK** when the relay answers.
4. The host taps **CREATE ROOM** and reads out the code; the friend enters it
   and taps **JOIN**.

Tap **USE SUPABASE** on either device to return to the default relay. If both
are not on the same relay and address, they cannot meet.

## PC and router settings

- A quick Cloudflare Tunnel needs **no port forwarding** and no firewall port
  opened to the internet. Windows may ask to allow Node on private networks;
  Node only listens locally for the tunnel in that setup.
- Keep the PC awake while playing; closing the Node terminal stops the rooms.
- The tunnel enforces HTTPS outside, and Cloudflared exits to the local
  unencrypted server. There is no account authentication on the WebSocket;
  a six-digit room code is its only access key.
- To restart the server, press Ctrl+C and run `node party-server.js` again.

## Same Wi-Fi only (optional)

A secure `wss://` address is the simplest option, including at home. Plain
`ws://<PC-LAN-IP>:8787/party` works only when the page is served over HTTP, not
this project's HTTPS preview. Find the IPv4 address with `ipconfig`, allow the
port on your private network in Windows Defender Firewall, then use that LAN
address on both devices. Do not expose a raw LAN address over the internet.

## Updates on the PC

`git` is only how the files get there, never part of the server: Node runs
`party-server.js` on its own. Clone once and `git pull` for each new build.
Without git, use the repository page's **Code → Download ZIP**, extract it, and
run `node party-server.js` from its `server` folder — a ZIP extract cannot be
pulled, so it needs a fresh download for each build.

## Protocol

Client to server:

```json
{ "t": "join", "code": "123456", "host": true, "name": "HOST" }
{ "t": "msg", "data": "<game JSON as text>" }
```

Server to client:

```json
{ "t": "wait" }
{ "t": "peer", "state": "in" }
{ "t": "peer", "state": "out" }
{ "t": "msg", "data": "<game JSON as text>" }
{ "t": "full" }
{ "t": "noroom" }
{ "t": "bad" }
{ "t": "beat" }
```

A room has one host and one friend. The host can create it without an account.
The host stays connected after the friend leaves; the room goes away when both
leave. Directory listing remains a Supabase feature, so with a personal relay
use codes on every device instead of the Open Rooms list.
