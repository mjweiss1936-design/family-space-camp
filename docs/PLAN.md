# Family Space Fun Zone: the plan

This file is the source of truth. If code and plan disagree, the plan wins. Written after the first real playtest.

## What the playtest taught us

- The connection between phones and TV works very well. Keep it.
- It felt chaotic and without purpose. Every part now needs a reason to exist (see the table).
- One player (the gunner) did all the work. Everybody must have something to do, all the time.
- Not fun, and gone: flying through rings, the giant space potato, the shield button, random fires, a crab out of nowhere.
- The youngest players could not steer around the ship. (One-finger mode did not solve this either, see Rules.)
- The map of the ship on the TV was the biggest hit. Give it a job.

## The guiding idea: Space Quest, as a family

- **Creative and funny.** Ordinary people stumble through something far too big for them, and the game winks at them for it. When you fail, something funny happens.
- **Not much repetition.** No trip may feel like the last one. Each world has its own goal, its own trick and its own surprise. Each flight has one small new thing.
- **Hyperspeed is the other parent** (MicroProse, 1991): a galaxy to explore, with each part of it harder than the last, and alien peoples you can talk to, trade with or fight.
- When a rule in this file gets in the way of fun, say so and propose something better.

## The story

**Family Space Fun Zone** is a theme park with a "pretend" spaceship. It is obviously a vast, guarded military base and a real ship. Only the cheerful guide, **Robin**, seems not to notice. Robin is a person, stays on the ground when the ship launches by accident, and is only heard over the radio afterwards. There is no robot.

An **asteroid** hits the middle of the ocean. It is pure bad luck: nobody sent it. Everyone had been moved to safety, so nobody is hurt. But it dug itself in, and it is making Earth sick. **Commander Okafor**, a wise and serious older woman, explains it to the family over the radio: that ship was built for this, it is the only one that can reach other worlds, and Earth needs five things.

| What is going wrong | What Earth needs |
|---|---|
| Something black grows out of the asteroid and spoils the water | Fresh water |
| Dust hides the sun and plants die | Mana seeds, which grow in the dark |
| Power stations fail | Fusion crystals |
| The heart of the Earth cools down | Core reactor serum |
| The asteroid is still stuck down there | Dark matter, strong enough to pull it out |

**The mission: bring home all five.** Creepy is fine. Nobody dies: whoever gets caught wakes up back on the ship.

## One trip, and why each part exists

| # | Part | Why it exists | What you do together |
|---|---|---|---|
| 0 | Training at the camp | Learn the two thumbs | Walk, look, jump and blow bubbles on the way to the ship. Nothing can go wrong. Can be switched off in the lobby |
| 1 | Milky Way map | Choose where to go | A picture of the galaxy; zoom in on the world the captain picks |
| 2 | Gliding through space | Rest, and love the ship | Tour the ship, sleep in your own bunk, choose a breakfast from the menu, then one job for the ship (tighten the engine at stops 2 and 4, harvest the garden at 3 and 5), and the air tube blows you back to the bridge |
| 3 | Approach | See what you are getting into | One star among many becomes a sun with its own planets (different every time), then our world: with moons, or itself a moon of a giant planet. Everyone scans one thing about it. If aliens live here, their space station circles the planet |
| 3b | Meeting aliens (four times out of five) | Somebody lives out here | Their ship, their space station and up to five small fighters. The crew votes: talk, run or fight, and a talk is a list of things to say. In battle everybody has their own sight |
| 4 | Landing | Excitement, and a job each | Dive at the planet until the window is white, gray or yellow, then the horizon above a sea of clouds, down through them, and into the valley. The first landing is an easy one: a wide valley, gentle bends, and it cannot destroy the ship. Seen from the bridge. One player steers; flaps, landing lights, brakes and landing gear each belong to somebody else and come at their own moment, with a short look from outside when they are done. A missed job is done by Robin (only the landing gear makes for a bumpy landing). The jobs move along at every stop |
| 5 | On the planet | **The heart of the game** | Every world has its own mission (see below), then home: sometimes a run, sometimes a quiet walk |
| 6 | Take-off | Did we all make it, and did anything follow us? | Headcount, then the launch chain: fuel pumps, engines, clamps, launch. Every button belongs to somebody and only works after the one before it, while the creatures of that world climb all over the ship. Nobody presses? After a while one of the creatures does |
| 7 | Trouble on board | Pay for your mistakes | Only if something got in, and you saw it get in. Every world has its own stowaway, and every stowaway its own trouble (see below) |
| 8 | Filling the tube | The reward | Everybody pumps, one tube is full. No trip back to Earth in between: all five tubes come home together |

Four kinds of mission (`tv/quests.js`; which world has which is in `worlds.js`):

1. **Collect** what glows (Sporewell, Tidekettle).
2. **Search:** one treasure, hidden under one of many piles, with silly things under the others (Brrr-9, Glassmere, Umbra Shoal).
3. **Riddles:** the Wise One, a very old turtle, asks three ridiculously easy questions. Stand on the right answer (Fluffenheim, Chimeflat, Nightwell).
4. **Lost babies:** they follow you; bring them to their enormous mother (Whooshington, Glowdeep, Brinepot).

About half of the worlds end with the ground breaking up; on the others you just walk home. Every world has its own thief that tries to sneak aboard.

**No kind of alien lives on two worlds** (owner's rule). `native` in `worlds.js` says who lives there, `thief` who sneaks aboard. The trouble a stowaway makes is in `tv/trouble.js`; after 100 seconds Robin starts to help, so nobody gets stuck:

| World | Lives there | Stowaway | What it does to the ship | What the crew does |
|---|---|---|---|---|
| Brrr-9 | Seals | Snow pile | Freezes it, slippery floors | Smash the ice |
| Whooshington | Jelly-bells, pufferfish | Pufferfish | Blows the steam pipes | Turn the valves |
| Fluffenheim | Sea bunnies | Sea bunny | Becomes a whole family | Bring them to their mother |
| Glowdeep | Rainbow slugs | Seed pod | Takes root | Zap the vines |
| Sporewell | Pink newts | Toadstool | Sneezes spores | Catch them with nets |
| Chimeflat | Mantis shrimp | Crystal crab | Hugs the core, lights out | Find the blue pieces |
| Glassmere | Glass sea horses | Octopus in a bowl | Presses all the buttons | Press them in order, taking turns |
| Tidekettle | Urchins | Kettle crab | Fire (the only one) | Extinguishers |
| Brinepot | Crabs | Starfish | Turns off the gravity | Stand on the plates together |
| Umbra Shoal | Lantern eels | Sock worm | Teaches the socks to walk | Grab them |
| Nightwell | Sea angels | Ghost squid | Makes copies out of ink | Find the real one |

**Buildings.** The six peoples in space each have a style, borrowed loosely from old Earth, never from living religions: Blub sailing ships and forts, Inka a market on octopus arms, Pinch an arena, Wobble Sisters a Greek theater, Gloom a longship hall, Snips a pyramid. Their stations and fighters look like it (`tv/station.js`), and every world has one of their ruins on the horizon (`relics.js`), which hints at who you will meet there. A small golden stone near the ship tells a bit more.

Aliens in space (`folk.js`, `tv/encounter.js`): six peoples, never the same one twice until all six had a turn. Four out of five flights meet one. Modeled on Hyperspeed (1991):

- **Talk:** you see them at home (`tv/lands.js`) and pick from a list: who are you, trade, be friends, leave, fight. "Who are you" gives away what they would like as a gift. A good trade repairs the whole ship, friendship a part of it.
- **Run:** a chase, seen through the rear window. Get away and you land without a present; get caught and you fight.
- **Battle:** a cockpit (`tv/cockpit.js`) with a turning model of the enemy and a round radar. Small fighters fly out of the space station and shoot too; two hits and the pilot floats off in a bubble (`tv/station.js`). Four jobs that move along every stop, and anybody can swap before the start: pilot (dodge), gunner (shoot), engineer (pump power, send it to engine, guns or repair), scanner (slow blobs, find the weak spot). Three players: the pilot scans. Two: also no engineer. One: steer and fire, the aiming is automatic.
- Every people fights in its own way: triple shots, ink on the window, sudden dashes, wobbling shots, switching off the lights, shots from two sides.

Still open: heists, and aliens who live on a planet.

Space intercepts: now and then something latches on to the ship in flight. **Parasites** are first. You see them grab the hull, you see where they get in, then you hunt them. *Not built.*

## Missions can fail (decided by the owner)

A failed mission is a funny scene, never a punishment: the resource is lost, everybody is safe, and the crew goes straight back to try again, without repeating bed and breakfast. The tubes already filled stay full.

1. **Too late on the planet.** When the ground breaks up, a clock runs. If anybody is still outside at zero, a geyser throws them home, but it knocks over the tank.
2. **The ship is lost.** Fire and a broken core eat the hull, and so does every rock you hit on the way down. At zero: escape pods, and then **we see the ship from outside**: burning, going dark, blowing up and breaking apart, with the pods in front of it.

A slow family should lose about a tenth of the hull; a crew that does nothing loses the ship in one to three minutes.

## Rules

- **Aliens follow a clear order.** Nothing is ever on the ship unless the players saw how it got there. No bosses for now.
- **One trouble at a time,** each announced on the TV and the phones.
- **The five tubes are not on the bridge.** They stand in the core hall; you walk to them.
- **Realistic look,** inside and out: a real ship, metal and glass, working lights. Realistic people with faces on board, suits with visors on planets. Not blocky, not candy colored.
- A tap must always do something. Small children tap, they don't hold.
- **Two thumbs, like other first-person games** (the owner's decision after the playtest; one-finger mode was still too hard and is gone): left walks, right looks. The training course teaches it.
- 1 to 4 players. Oldest phone: iPhone 14 Plus in Safari, sideways, about 280 points tall. TV: a MacBook Air in a browser.
- Everything spoken is in `public/js/lines.js`. Short sentences a six-year-old understands.

## Not decided yet (ask, don't guess)

- Is there a limit of days for the whole game?
- What a heist is, and whether aliens also live on planets.
- How many worlds make a full game.

## Status: tick a box only when it works in the real game

Do these in order, and keep this list up to date.

- [x] New name everywhere: Family Space Fun Zone
- [x] No robot; Robin the guide at the start, on the ground at launch, on the radio later
- [x] New opening: the tour, the red button, launch, the asteroid, Commander Okafor's longer explanation
- [x] Rings, potato, shield, crab and octopus out of the game
- [x] The five tubes moved from the bridge to the core hall
- [x] Gliding through space: tour, bunks, breakfast in the galley, walk to the bridge (`tv/voyage.js`)
- [x] Approach: everyone scans one thing about the planet (`tv/approach.js`)
- [x] Trouble on board only when something got in, step by step (`tv/emergency.js`)
- [x] Two-thumb controls and a training course at the camp (`tv/training.js`)
- [x] Landing through mountains that can go wrong (`tv/pass.js`)
- [x] Breakfast menu with eight foods (`food.js`)
- [x] Something to see on every flight (`tv/cruise.js`)
- [x] Milky Way picture when choosing a world, zooming in on the planet
- [x] First step to a realistic ship: metal and glass instead of toy colors
- [x] Missions can fail: too late on the planet, or the ship is lost
- [x] The ship's end, seen from outside (`Boom` in `tv/between.js`)
- [x] Turn 1: spacecraft design and gameplay tune-ups (finished and tested by the builder, see `docs/reviews/2026-12-27-builder.md`)
- [x] Turn 2: world details and bugs, with a report
- [x] Read the reports, play every world from start to finish, and fix what blocked it
- [ ] Longer planet visits: test players finish in about one minute, the goal is 3 to 4
- [x] The left thumb has a fixed circle in the lower left corner, always visible; it glows and says "Left thumb here" when the thumb wanders off or rests
- [x] Every mission (except plain collecting) ends with a shower: what the crew found rains down around the ship and everybody grabs (`shower()` in `tv/planet.js`)
- [x] The opening has something to do during the Commander's talk (find each of the five things on the phone), and the asteroid is seen from close by
- [x] The surprises and jokes on the planets really happen (`js/wonders.js`: something long under the ice, a second crew made of glass, a beach that blinks, a lake that rings)
- [x] Whoever breaks through the ice (or mud, glass, goo, ink) falls in, bobs in the hole and gets pulled out by a friend
- [x] The two worlds to choose from always look different, on the map and on the ground
- [ ] One small new thing on every flight, so bed and breakfast never feel the same twice
- [x] Four kinds of mission instead of only picking up what glows
- [x] Players type in their own name
- [x] One pilot; flaps, lights, brakes and landing gear for the others (`tv/descent.js`)
- [x] The TV always shows the bridge while people walk around: a big map screen hangs in it (`tv/bigmap.js`: faces, names, where to go next, counters), the crew walks past outside the window, and big moments get a 2-3 second close-up (`cutaway` in `tv/walkabout.js`). The map never turns or zooms. It is retractable: down only while people walk around, up in the ceiling for everything else, the landing included
- [x] The flight in: star, solar system, planet and moons, air, clouds (`tv/approach.js`, `tv/skyway.js`), and an easy first landing
- [x] The locals welcome the crew on the first world: seals on Brrr-9, pufferfish on Whooshington, bunnies on Fluffenheim
- [x] Alien space stations and fighters (`tv/station.js`)
- [x] Eleven stowaways with eleven different kinds of trouble; fire is only one of them
- [x] Launch chain at take-off, with creatures climbing up the ship
- [x] Six building styles for stations, fighters and ruins
- [x] Aliens in front of the planet: talk or fight
- [ ] Parasites that latch on to the ship
- [ ] The TV map's job: trouble shows on the TV only, so someone calls it out
- [x] Realistic people with faces: sculpted heads, hair in strands, elbows and knees that bend (`public/js/human.js`)
- [x] Gray spacesuits for the whole crew; you tell players apart by their name tags (chest, back and floating)
- [x] The worlds designed in `docs/worlds/`, one at a time
- [ ] Inhabited planets and heists (needs the owner's decisions first)
- [x] The ending (`win`): come home with all five tubes, everyone sends theirs down, Earth heals, landing by day, medals, family photo, play again
- [x] All aliens and creatures sculpted anew (`js/clay.js`, `js/critters.js`): soft bodies in one skin, real eyes that blink, fins, suckers, spines and shells; each kind is shaped once and shared. Look at them with `tools/test/zoo.js`
- [x] Someone new can join in the middle of a game: scan the code in the TV menu, pick a character, jump in (4 at most)

## Who may touch what

One at a time, in this order. The next turn starts only when the report of the turn before it is on `main`. Everybody works on `main`, starts by pulling it, and pushes small, tested steps: `main` goes live by itself about a minute later.

1. **Spacecraft and tune-ups.** How the ship looks, inside and out, and how the existing parts of a trip play: pace, difficulty, clear goals, nobody idle. No new parts, no new worlds, no story changes.
2. **World details and bugs.** Makes the worlds richer and different from each other, adds new ones, and fixes the bugs it finds and the ones the first report left open. Does not redesign the ship.
3. **The builder** reads both reports, checks the work, and goes on with the list above.

Every turn ends with a report in `docs/reviews/` (what it must contain is in the README there). Not in any turn: whatever is under "Not decided yet".

Removed on purpose, still in git at commit `1d9b80c` if a battle ever needs it: `tv/flight.js`, `tv/field.js`, `tv/bigone.js`.

## How to test

- `python tools/dev_server.py`, then `/` is the TV and `/play` is a phone.
- `tools/test/trip.js` plays a part of the game with slow players who only tap: `await import('/test/crew.js'); await setup(4); await import('/test/trip.js'); part('ship', 4)`.
- `tools/test/bot.js` keeps a hidden tab running and can play a phone page.
- `tools/test/visit.js` walks a whole planet with two clumsy thumbs, `tools/test/camp.js` takes the training course.
