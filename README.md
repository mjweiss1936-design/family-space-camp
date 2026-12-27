# Family Space Fun Zone

A co-op space game for 1 to 4 players. The TV (a computer plugged into it) shows the ship's bridge and the worlds; every phone is a player. Nothing to install: open the TV page, scan the code.

**TV:** open the site and press the full screen button (it also turns the sound on). `M` opens the menu, with a jump to any part of the game. `P` pauses, `F` is full screen, Enter or Space skips a scene.
**Phone:** hold it sideways. On foot, the left thumb walks and turns, the right thumb has Jump and Use.

## One stop of the voyage

Star map → flight and the Big One → trouble on board → landing → the planet → headcount and take off → filling a tube. Then the next stop, with a new captain and everyone in a new seat. If the hull runs out the ship goes up in a ball of fire, and the crew starts that stop again.

## Where things are

- `public/index.html`, `public/tv.css`, `public/js/tv/`: the TV. It runs the whole game.
  - `main.js` players, seats, saving, the menu · `stage.js` the picture · `scene.js` what every part has in common
  - `lobby.js` `intro.js` `starmap.js` `flight.js` (with `field.js` and `bigone.js`) `emergency.js` `descent.js` `planet.js` `between.js` the parts of the game, in order
  - `kit.js` the camera on a planet · `rig.js` cameras inside the ship · `audio.js` all music and sound, made live in the browser
- `public/play.html`, `public/play.css`, `public/js/phone/`: the phone. `eyes.js` is the view on foot, `seats.js` the controls on the bridge, `menus.js` everything else.
- `public/js/`: shared by both: people, creatures, the ship, the worlds, space, materials.
- `public/js/lines.js`: **every spoken line, in one list.** To add a voice, put `ID.mp3` in `public/voice/` and add the ID to `VOICED`.
- `server/worker.js`: the Cloudflare server that passes messages between the TV and the phones. `wrangler.jsonc` holds its settings. Every push to `main` goes live.

## Testing on one computer

`python tools/dev_server.py`, then open http://localhost:8770 for the TV and http://localhost:8770/play for a phone. `tools/test/` has pretend players, a robot that plays the phone page, and a silent sound check.
