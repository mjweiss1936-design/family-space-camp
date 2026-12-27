# Family Space Fun Zone: the plan

This file is the source of truth. If code and plan disagree, the plan wins. Written after the first real playtest.

## What the playtest taught us

- The connection between phones and TV works very well. Keep it.
- It felt chaotic and without purpose. Every part now needs a reason to exist (see the table).
- One player (the gunner) did all the work. Everybody must have something to do, all the time.
- Not fun, and gone: flying through rings, the giant space potato, the shield button, random fires, a crab out of nowhere.
- The youngest players could not steer around the ship. There must be a one-finger way to play.
- The map of the ship on the TV was the biggest hit. Give it a job.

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
| 1 | Milky Way map | Choose where to go | A picture of the galaxy; zoom in on the world the captain picks |
| 2 | Gliding through space | Rest, and love the ship | Tour the ship, sleep in your own bunk, fetch breakfast in the galley, walk to the bridge |
| 3 | Approach | See what you are getting into | The planet grows in the window; everyone scans one thing about it |
| 4 | Landing | Excitement | Steer down together, pull the landing legs |
| 5 | On the planet | **The heart of the game** | Find the resource, carry it back, get out in time |
| 6 | Take-off | Did we all make it, and did anything follow us? | Headcount |
| 7 | Trouble on board | Pay for your mistakes | Only if something got in, and you saw it get in |
| 8 | Filling the tube | The reward | Walk to the tube hall, pump, watch Earth get better |

Two kinds of world:

1. **Uninhabited:** get the resource and get out.
2. **Inhabited:** someone lives here. Their mother ship is in orbit. Talk to them (trade, a favour) or take it (a battle, a heist). *Not built, not designed yet.*

Space intercepts: now and then something latches on to the ship in flight. **Parasites** are first. You see them grab the hull, you see where they get in, then you hunt them. *Not built.*

## Rules

- **Aliens follow a clear order.** Nothing is ever on the ship unless the players saw how it got there. No bosses for now.
- **One trouble at a time,** each announced on the TV and the phones.
- **The five tubes are not on the bridge.** They stand in the core hall; you walk to them.
- **Realistic look,** inside and out: a real ship, metal and glass, working lights. Realistic people with faces on board, suits with visors on planets. Not blocky, not candy colored.
- A tap must always do something. Small children tap, they don't hold.
- **One finger** must be enough: drag to walk, and the right thing happens by itself.
- 1 to 4 players. Oldest phone: iPhone 14 Plus in Safari, sideways, about 280 points tall. TV: a MacBook Air in a browser.
- Everything spoken is in `public/js/lines.js`. Short sentences a six-year-old understands.

## Not decided yet (ask, don't guess)

- What happens if you take too long: is there a limit of days, and can Earth's mission fail?
- How talking to aliens works, and what a battle or a heist is.
- How many worlds make a full game.
- The ending.

## Status: tick a box only when it works in the real game

Do these in order. Whoever builds takes the first open box, and keeps this list up to date.

- [ ] New name everywhere: Family Space Fun Zone
- [ ] No robot; Robin the guide at the start, on the ground at launch, on the radio later
- [ ] New opening: the tour, the red button, launch, the asteroid, Commander Okafor's longer explanation
- [ ] Rings, potato, shield, crab and octopus out of the game
- [ ] The five tubes moved from the bridge to the core hall
- [ ] Gliding through space: tour, bunks, breakfast in the galley, walk to the bridge (`tv/voyage.js`)
- [ ] Approach: everyone scans one thing about the planet (`tv/approach.js`)
- [ ] Trouble on board only when something got in, step by step (`tv/emergency.js`)
- [ ] One-finger mode on the phone
- [ ] Milky Way picture when choosing a world, zooming in on the planet
- [ ] First step to a realistic ship: metal and glass instead of toy colors
- [ ] Parasites that latch on to the ship
- [ ] The TV map's job: trouble shows on the TV only, so someone calls it out
- [ ] Realistic people with faces
- [ ] The worlds designed in `docs/worlds/`, one at a time
- [ ] Inhabited worlds (needs the owner's decisions first)
- [ ] The ending

## Who may touch what

- **The builder** changes the game itself: everything in `public/`, `server/` and `tools/`.
- **The designer** only adds new files in `docs/worlds/`, and never changes existing files.
- One builder at a time. Work on your own branch. `main` goes live by itself: only the owner decides when.

Removed on purpose, still in git at commit `1d9b80c` if a battle ever needs it: `tv/flight.js`, `tv/field.js`, `tv/bigone.js`.
