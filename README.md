# Family Space Camp

A co-op space game for 2 to 4 players: the bridge is on the TV, and each phone is a player.

**Now:** the connection test. Phones join by scanning the code on the TV, and each one moves a dot. The number beside each player is the one-way delay from phone to TV.

- `public/index.html`: the TV page, which runs the game
- `public/play.html`: the phone page
- `public/net.js`: the connection both pages share
- `public/qr.js`: draws the join code
- `server/worker.js`: the Cloudflare server that passes messages between them
- `wrangler.jsonc`: Cloudflare settings. Every push to `main` goes live once the repo is connected there.
- `tools/dev_server.py`: a stand-in server for testing on one computer (`python tools/dev_server.py`, then open http://localhost:8770)
