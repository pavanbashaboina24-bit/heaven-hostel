# Heaven Hostel v22 - what changed (from v21)

Everything below was done on top of v21. Original models, sounds, textures, the three chapters, inventory and saves are kept.

## Story and places
- Story texts: removed code-like wording ("Clue 3 -", "(Chapter 2 - ...)", "THE DRAWER CODE HAS 4 NUMBERS"); clue titles are plain.
- New backstory: a trustees' inspector walked in through the front gate and never came out. He is buried in the back graveyard under a cross nobody tends. Found piece by piece: the warden's margin note, Ramu's terrace photograph, Gopal's confession, a new story page ("An Older Secret"), the boy's statement in Room 101 and the warden's log in Room 104.
- Graveyard: abandoned leaning cross with a rusty shovel, broken and fallen stones, cracked slabs, dead bushes, a jar of dead flowers, dry leaves (js/exterior.js `graveyardDetails`).
- Outer compound wall: two wing walls frame the gate (js/exterior.js).
- New abandoned kitchen hut (x 11-18, z 17.5-22.5): stove, gas cylinders, vessels, plates, shelves, table, water drums, supplies (`buildKitchen`).
- Outside the gate: simple and neglected - old hats, garbage, broken containers, dry leaves (`buildOutsideGate`); the wrecked van is removed.
- Cellar rebuilt as an abandoned storage room, objects aligned on a grid (js/cellar.js).
- Terrace room is now the hostel owner's room: bed, desk + lamp, chair, almirah, register cabinet, clock, photographs, boxes (js/terrace.js). The last puzzle is now "the seven registers" (same logic, same save id `candles`).
- ALL black magic removed: pentagrams, ritual circles, altar, ritual-sealed door (js/ritualdoor.js deleted, js/sealeddoor.js added), sacred threads, skulls.
- Blood is rare: general blood/hand/foot decals and drips are off; kept only in Ramu's room (204) and the hall drag marks.
- Purple fog gone: one grey-brown fog for every device; bulbs are warm only (no random tints).

## Gate, ghost and the main door
- New gate-closing sequence (js/exterior.js `gateCinematic`): closes within 1 s, accelerating leaves, slam, rebound, falling chain, swinging padlock, strong smooth camera kick; then 3 short "locked in" pages.
- Main door: after opening it there is a random pause, then breath, "You came inside... Now you are dead! Come inside... You will be dead!", a laugh and steps. The ghost model is not shown; he starts walking 9-26 s later from deep inside (js/ghostvoice.js).
- While you hide he sometimes stops at a place he checks and speaks to you by name (type your name in the menu).
- Ghost navigation: ladder + roof cells on the terrace room, height-aware targeting, Rooms 101/104 open to him once unlocked; back stairs and terrace already in his graph.
- Dragging no longer dims the screen; the killing blow has an impact sound and a strong, smooth camera shake (js/ghosts.js).
- Player anti-stuck: if your body is inside something while you try to walk you are slid out (js/player.js `antiStuck`).
- Graveyard fence colliders reduced (6 m invisible walls -> 2.2 m, thin); cage bars thinner.

## Terrace, keys, papers, rooms 101 and 104
- Back-stairs terrace door replaced by a small black wrought-iron gate between stone pillars, from the reference photo (js/spiral.js); wall around it is the same thickness as the terrace wall and stops at the opening. Blood and the red light on the back stairs removed.
- Keys: Room 104 key on the terrace cot; Room 101 key + Ramu's page on the terrace-room roof; the cellar key can now also be on the terrace chair or the roof.
- Room 101: 3rd diary page + the boy's statement. Room 104: lever handle + warden's log.
- Only story / puzzle papers and keys are collectible now; random letters, books, floor pages and trunk trinkets show no prompt.

## The hidden room (mystery room)
- Hidden until chapter 3 is finished; then the ground shakes and a stone tomb-house rises in the graveyard (js/mystery.js `addGraveEntrance`). E opens the iron gate; 30 real stone steps lead down (two flights + landing). No ladder, no trapdoor.
- The room is clean, warm and peaceful (sofa, bookshelf, plants, windows, lights); no ghost, no scares. Small noughts-and-crosses game on the table (js/puzzles.js `openRoomGame`). The bed / letter / ending are unchanged.

## Ramu
- New hair from the reference picture: short faded sides and nape, textured crown with a swirl, fringe ending above the eyebrows (js/ghostmodel.js `buildRamuHair`).
- Final outfit: red shirt with blue checks, blue denim jeans, black shoes.
- Chapter 2 completion cinematic (js/cinematic.js): fade to dark, a painted memory of Ramu flying a kite, music-box score, "CHAPTER 2 COMPLETE - The hostel remembers.", then the chapter 3 pages.

## Engine
- `player.shakeAmt` (smooth camera shake), `collisionSystem.holes` (holes in the ground floor), ground made of strips with a matching cover.

## Fix: the hidden room entrance now always appears
- The entrance used to depend on a story event that could be skipped (the game sets the "chapter 3 done" flag quietly on a screen refresh). Now it follows your PROGRESS: as soon as chapter 3 is done the ground behind the hostel opens and a stone tomb-house rises in the old graveyard (also for loaded saves).
- A lantern and a faint warm beam of light mark it, so it can be seen from across the graveyard.
- Test helpers in the browser console (F12): `hhReveal()` makes the entrance rise, `hhRoom()` reveals it and puts you in front of the gate.
