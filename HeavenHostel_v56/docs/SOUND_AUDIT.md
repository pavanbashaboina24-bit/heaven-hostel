# Sound audit (v36)

Folder audited: `frontend/assets/sounds/` (the project's own copy of your modified files). **107 files, 0 subfolders.** Nothing was renamed, deleted, replaced or downloaded; all fixes are in the code.

How each file was inspected: decoded with ffprobe/ffmpeg (container, codec, sample rate, channels, duration), byte-hashed for duplicates, and analysed as a signal (peak, RMS, number of distinct hits). I cannot literally *listen* to audio, so the "purpose" column comes from the file name plus how the game's code actually uses it, and the signal analysis was used to sanity-check it (e.g. `chain.mp3` is 19.5 s of broadband metallic transients, about 20 distinct clanks).

## 1. Result

| | before | after |
|---|---|---|
| sound keys in the code | 117 | 107 |
| keys pointing at a file that does not exist | **38** | **0** |
| files on disk that no key reached | 28 | 0 |
| files that fail to decode | 0 | 0 |
| extension / container mismatches | 0 | 0 |
| case-sensitivity problems | 0 | 0 |

Verified in the real game page (headless Chromium, `audio.init()` from a real pointer event): **107 requests to `assets/sounds/`, all HTTP 200, 107 buffers decoded, 0 console warnings, 0 page errors.**

## 2. Incorrect / outdated references found (all in `frontend/js/audio.js`)

**A. Wrong extension - the file exists under the same name with the other extension (fixed: 20 keys)**

| keys | code said | the file is |
|---|---|---|
| `step_dirt_1..6`, `run_dirt_1..4` | `.wav` | `.mp3` |
| `step_grass_1..3`, `run_grass_1..2` | `.wav` | `.mp3` |
| `door_open_gate_2` | `.mp3` | `.wav` |
| `door_locked_new`, `key_unlock`, `lock_break`, `drawer` | `.wav` | `.mp3` |

**B. Renamed files - the code used `_` before the number, your files do not (fixed: 8 keys)**

(A: 20 + B: 8 = 28 repaired, C: 10 removed = the 38 broken keys.)

| key (unchanged, so `audio.door()` still works) | code said | the file is |
|---|---|---|
| `door_open_room_1/2` | `door_open_room_1/2.mp3` | `door_open_room1.mp3` / `door_open_room2.mp3` |
| `door_close_room_1/2` | `door_close_room_1/2.mp3` | `door_close_room1.mp3` / `door_close_room2.mp3` |
| `door_open_main_1/2` | `door_open_main_1/2.mp3` | `door_open_main1.mp3` / `door_open_main2.mp3` |
| `door_close_main_1/2` | `door_close_main_1/2.mp3` | `door_close_main1.mp3` / `door_close_main2.mp3` |

**C. References to files that are not in the folder at all (removed from the load list: 10 keys)**

| key | file the code asked for | what stops being requested / who asks for it |
|---|---|---|
| `scream` | `scream.wav` | `ghosts.js` (3 places: scare event, 25% of chase shrieks, summon) |
| `creak_1/2/3` | `creak_1/2/3.wav` | `exterior.js`, `ghosts.js`, `mystery.js`, `spiral.js` |
| `whisper_loop` | `whisper_loop.wav` | `ambience.js` (Ramu's secret room) |
| `doorVoice` | `door_voice.mp3` | `audio.doorVoice()` (voice behind the front door) |
| `roam1/2/3` | `roam_1/2/3.mp3` | `audio.roamSound()`, `ghostvoice.js` |
| `ghostHide` | `ghost_hide.mp3` | `audio.ghostRoam()` (prowling while you hide) |

These were already silent (a missing sample makes `play()` return nothing), and each made the browser issue a failing request at start-up. The call sites were left in place, so they work again as soon as you put a file with that name in the folder and add one line for it in `audio.js` (the exact list is in a comment above `SAMPLE_FILES`). I did **not** substitute other sounds for them, because choosing which of your files should stand in for a scream or a creak is your decision.

**D. Old rope sound** - `ropeScrape: "chain.mp3"` played the whole 19.5 s file once whenever a ghost was about to spawn, and a *synthesised* chain loop (`makeChainBuffer`) ignored your recording. Both replaced by the real `chain.mp3`, in 3D (section 5).

## 3. Files changed

| file | change |
|---|---|
| `frontend/js/audio.js` | sample tables corrected (A, B, C); `ropeScrape` -> `chain`; synthesised chain removed; new 3D chain audio; header comments |
| `frontend/js/ghosts.js` | chain sound wiring (`chainUpdate` every frame, `chainHit` on strides and before a spawn); `onStep` |
| `frontend/js/ambience.js` | comment only (whisper_loop is not in the folder) |
| `frontend/js/lore.js` | one word: the scratched note now says "if you hear the **chain** - hide" |
| `README.md` | credits line (sounds) |
| `docs/SOUND_AUDIT.md`, `CHANGES_v36.md` | this report / changelog |

No other file in the project references a sound file name (checked: all `.js`, `.html`, `.json`, `.webmanifest`, `.py`, `.yaml`, `.md`; `sw.js` holds no list and only clears old caches).

## 4. Every sound file

`keys` = the name(s) the code uses for the file. Status is **OK** for every row: the file exists, decodes, and its reference resolves.

| file | fmt | codec | Hz | ch | sec | peak | RMS dB | keys | purpose | used by | status |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `bell.wav` | wav | pcm_s16le | 32000 | 1 | 6.00 | 0.92 | -21 | bell | Bell | bell.js, mystery.js | OK |
| `cabinet_close.mp3` | mp3 | mp3 | 24000 | 2 | 1.78 | 0.40 | -32 | cabinetClose | Getting into / out of a cupboard (hiding) | audio.setHidden() <- haunted.js | OK |
| `cabinet_open.mp3` | mp3 | mp3 | 24000 | 2 | 1.32 | 0.55 | -23 | cabinetOpen | Getting into / out of a cupboard (hiding) | audio.setHidden() <- haunted.js | OK |
| `chain.mp3` | mp3 | mp3 | 44100 | 1 | 19.46 | 0.66 | -34 | chain | Iron chain the ghost drags (looping bed + clank accents), 3D positional | ghosts.js -> audio.chainUpdate / chainHit (audio.js) | OK |
| `door_close.mp3` | mp3 | mp3 | 24000 | 2 | 1.78 | 0.40 | -32 | doorClose | Door close (legacy generic) | LOADED, NOT TRIGGERED by any current code (superseded by door_close_*) | OK |
| `door_close_gate_1.mp3` | mp3 | mp3 | 24000 | 2 | 6.26 | 0.84 | -23 | door_close_gate_1 | Yard gate opening / closing | audio.door("gate") <- cellar.js, ghosts.js, haunted.js | OK |
| `door_close_gate_2.mp3` | mp3 | mp3 | 24000 | 2 | 6.26 | 0.84 | -23 | door_close_gate_2 | Yard gate opening / closing | audio.door("gate") <- cellar.js, ghosts.js, haunted.js | OK |
| `door_close_main1.mp3` | mp3 | mp3 | 24000 | 2 | 1.78 | 0.40 | -32 | door_close_main_1 | Door closing (room / main door) | audio.door() <- cellar.js, ghosts.js, haunted.js | OK |
| `door_close_main2.mp3` | mp3 | mp3 | 24000 | 2 | 1.78 | 0.40 | -32 | door_close_main_2 | Door closing (room / main door) | audio.door() <- cellar.js, ghosts.js, haunted.js | OK |
| `door_close_room1.mp3` | mp3 | mp3 | 24000 | 2 | 1.78 | 0.40 | -32 | door_close_room_1 | Door closing (room / main door) | audio.door() <- cellar.js, ghosts.js, haunted.js | OK |
| `door_close_room2.mp3` | mp3 | mp3 | 24000 | 2 | 1.78 | 0.40 | -32 | door_close_room_2 | Door closing (room / main door) | audio.door() <- cellar.js, ghosts.js, haunted.js | OK |
| `door_locked.mp3` | mp3 | mp3 | 48000 | 2 | 1.03 | 1.00 | -25 | doorLocked | Locked-door rattle (legacy key doorLocked) | audio.doorLocked() (audio.js) | OK |
| `door_locked_new.mp3` | mp3 | mp3 | 48000 | 2 | 1.03 | 1.00 | -25 | door_locked_new | Locked-door rattle | audio.doorLocked() <- cellar, exterior, puzzles, secrets, spiral, world, yard | OK |
| `door_open.mp3` | mp3 | mp3 | 24000 | 2 | 1.32 | 0.55 | -23 | doorOpen | Door open (legacy generic) | LOADED, NOT TRIGGERED by any current code (superseded by door_open_*) | OK |
| `door_open_gate_1.mp3` | mp3 | mp3 | 24000 | 2 | 9.86 | 1.00 | -11 | door_open_gate_1 | Yard gate opening / closing | audio.door("gate") <- cellar.js, ghosts.js, haunted.js | OK |
| `door_open_gate_2.wav` | wav | pcm_s16le | 44100 | 1 | 4.22 | 0.55 | -25 | door_open_gate_2 | Yard gate opening / closing | audio.door("gate") <- cellar.js, ghosts.js, haunted.js | OK |
| `door_open_main1.mp3` | mp3 | mp3 | 24000 | 2 | 1.32 | 0.55 | -23 | door_open_main_1 | Door opening (room / main door) | audio.door() <- cellar.js, ghosts.js, haunted.js | OK |
| `door_open_main2.mp3` | mp3 | mp3 | 24000 | 2 | 1.32 | 0.55 | -23 | door_open_main_2 | Door opening (room / main door) | audio.door() <- cellar.js, ghosts.js, haunted.js | OK |
| `door_open_room1.mp3` | mp3 | mp3 | 24000 | 2 | 1.32 | 0.55 | -23 | door_open_room_1 | Door opening (room / main door) | audio.door() <- cellar.js, ghosts.js, haunted.js | OK |
| `door_open_room2.mp3` | mp3 | mp3 | 24000 | 2 | 1.32 | 0.55 | -23 | door_open_room_2 | Door opening (room / main door) | audio.door() <- cellar.js, ghosts.js, haunted.js | OK |
| `door_slam.mp3` | mp3 | mp3 | 44100 | 2 | 3.24 | 0.60 | -23 | slam | Door slammed shut behind you | cinematic.js, exterior.js, ghosts.js, mystery.js (key "slam") | OK |
| `drawer.mp3` | mp3 | mp3 | 24000 | 2 | 0.77 | 0.10 | -35 | drawer | Drawer opening | audio.puzzle("drawer") <- mystery, puzzles, secrets, story | OK |
| `flicker.mp3` | mp3 | mp3 | 44100 | 2 | 1.04 | 0.32 | -27 | flicker | Flashlight click / flicker | audio.flashlightClick() <- clues, ghosts, haunted, story | OK |
| `footstep_1.mp3` | mp3 | mp3 | 44100 | 2 | 2.85 | 0.60 | -24 | footstep1 | Walking loop (legacy) | LOADED, NOT TRIGGERED by any current code (superseded by step_*) | OK |
| `ghost_breath.mp3` | mp3 | mp3 | 44100 | 2 | 5.25 | 0.59 | -25 | breath | The ghost's breathing | ghosts.js, ghostvoice.js (key "breath") | OK |
| `ghost_growl.mp3` | mp3 | mp3 | 44100 | 2 | 3.63 | 0.60 | -14 | growl | The ghost growls / has seen you | ghosts.js (key "growl") | OK |
| `ghost_kill.mp3` | mp3 | mp3 | 44100 | 2 | 2.35 | 0.16 | -25 | ghostKill | The ghost kills you | audio.ghostKill() <- ghosts.js | OK |
| `ghost_near.mp3` | mp3 | mp3 | 44100 | 2 | 5.15 | 0.17 | -28 | ghostNear | Warning: the ghost is near ("hide now") | audio.ghostWarn() <- ghosts.js | OK |
| `glass_break.mp3` | mp3 | mp3 | 44100 | 2 | 1.83 | 0.49 | -27 | glass | Distant glass breaking, now and then indoors | audio.glassBreak() (audio.js update timer) | OK |
| `heartbeat.mp3` | mp3 | mp3 | 44100 | 2 | 1.04 | 0.60 | -20 | heartbeat | Heartbeat while you hide | audio.heartLoop() (audio.js, driven by hiding state) | OK |
| `key_unlock.mp3` | mp3 | mp3 | 24000 | 2 | 1.15 | 0.14 | -44 | key_unlock | Key turning in a lock | audio.doorLocked() <- (same callers) | OK |
| `ladder.mp3` | mp3 | mp3 | 44100 | 2 | 2.43 | 0.55 | -26 | ladder | Climbing the ladder (cellar) | audio.ladder() <- cellar.js | OK |
| `lock_break.mp3` | mp3 | mp3 | 24000 | 2 | 11.64 | 0.36 | -32 | lock_break | Padlock breaking | audio.lockHit() <- exterior.js | OK |
| `lock_hit_1.wav` | wav | pcm_s16le | 44100 | 1 | 1.74 | 0.62 | -26 | lock_hit_1 | Hitting a padlock | audio.lockHit() <- exterior.js | OK |
| `lock_hit_2.wav` | wav | pcm_s16le | 44100 | 1 | 1.74 | 0.66 | -24 | lock_hit_2 | Hitting a padlock | audio.lockHit() <- exterior.js | OK |
| `menu_click.mp3` | mp3 | mp3 | 44100 | 2 | 0.50 | 0.68 | -27 | menuClick | Every menu button | audio.menuSound() (audio.js UI) | OK |
| `menu_loop.mp3` | mp3 | mp3 | 44100 | 2 | 4.55 | 0.36 | -27 | menuLoop | Low drone under every menu | audio.updateMenu() <- main.js | OK |
| `paper_1.wav` | wav | pcm_s16le | 44100 | 1 | 0.55 | 0.46 | -25 | paper_1 | Paper / note picked up or read | audio.paper() <- exterior, mystery, outro, story, yard | OK |
| `paper_2.wav` | wav | pcm_s16le | 44100 | 1 | 0.55 | 0.52 | -24 | paper_2 | Paper / note picked up or read | audio.paper() <- exterior, mystery, outro, story, yard | OK |
| `paper_3.wav` | wav | pcm_s16le | 44100 | 1 | 0.55 | 0.49 | -26 | paper_3 | Paper / note picked up or read | audio.paper() <- exterior, mystery, outro, story, yard | OK |
| `puz_thunk.wav` | wav | pcm_s16le | 44100 | 1 | 1.38 | 0.42 | -30 | puz_thunk | Puzzle feedback (tick / correct thunk / wrong) | audio.puzzle() <- mystery, puzzles, secrets, story | OK |
| `puz_tick.wav` | wav | pcm_s16le | 44100 | 1 | 0.08 | 0.24 | -34 | puz_tick | Puzzle feedback (tick / correct thunk / wrong) | audio.puzzle() <- mystery, puzzles, secrets, story | OK |
| `puz_wrong.wav` | wav | pcm_s16le | 44100 | 1 | 1.12 | 0.70 | -21 | puz_wrong | Puzzle feedback (tick / correct thunk / wrong) | audio.puzzle() <- mystery, puzzles, secrets, story | OK |
| `run.mp3` | mp3 | mp3 | 44100 | 2 | 1.83 | 0.60 | -19 | run | Running loop (legacy) | LOADED, NOT TRIGGERED by any current code (superseded by run_*) | OK |
| `run_concrete_1.wav` | wav | pcm_s16le | 44100 | 1 | 0.91 | 0.75 | -26 | run_concrete_1 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_concrete_2.wav` | wav | pcm_s16le | 44100 | 1 | 0.91 | 0.72 | -27 | run_concrete_2 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_concrete_3.wav` | wav | pcm_s16le | 44100 | 1 | 0.91 | 0.75 | -24 | run_concrete_3 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_concrete_4.wav` | wav | pcm_s16le | 44100 | 1 | 0.91 | 0.75 | -26 | run_concrete_4 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_dirt_1.mp3` | mp3 | mp3 | 44100 | 2 | 2.12 | 0.08 | -45 | run_dirt_1 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_dirt_2.mp3` | mp3 | mp3 | 44100 | 2 | 2.12 | 0.08 | -45 | run_dirt_2 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_dirt_3.mp3` | mp3 | mp3 | 44100 | 2 | 2.12 | 0.08 | -45 | run_dirt_3 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_dirt_4.mp3` | mp3 | mp3 | 44100 | 2 | 2.12 | 0.08 | -45 | run_dirt_4 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_grass_1.mp3` | mp3 | mp3 | 44100 | 2 | 1.10 | 0.28 | -42 | run_grass_1 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_grass_2.mp3` | mp3 | mp3 | 44100 | 2 | 1.10 | 0.28 | -42 | run_grass_2 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_hostel_1.wav` | wav | pcm_s16le | 44100 | 1 | 0.23 | 0.84 | -28 | run_hostel_1 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_hostel_2.wav` | wav | pcm_s16le | 44100 | 1 | 0.22 | 0.85 | -28 | run_hostel_2 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_metal_1.wav` | wav | pcm_s16le | 44100 | 1 | 1.06 | 0.75 | -24 | run_metal_1 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_metal_2.wav` | wav | pcm_s16le | 44100 | 1 | 1.06 | 0.68 | -28 | run_metal_2 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_metal_3.wav` | wav | pcm_s16le | 44100 | 1 | 1.06 | 0.73 | -26 | run_metal_3 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_metal_4.wav` | wav | pcm_s16le | 44100 | 1 | 1.06 | 0.75 | -28 | run_metal_4 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_stairs_1.wav` | wav | pcm_s16le | 44100 | 1 | 1.24 | 0.74 | -23 | run_stairs_1 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_stairs_2.wav` | wav | pcm_s16le | 44100 | 1 | 1.24 | 0.75 | -23 | run_stairs_2 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_stairs_3.wav` | wav | pcm_s16le | 44100 | 1 | 1.24 | 0.75 | -22 | run_stairs_3 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_stairs_4.wav` | wav | pcm_s16le | 44100 | 1 | 1.24 | 0.75 | -22 | run_stairs_4 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_tile_1.wav` | wav | pcm_s16le | 44100 | 1 | 1.21 | 0.75 | -28 | run_tile_1 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_tile_2.wav` | wav | pcm_s16le | 44100 | 1 | 1.21 | 0.75 | -25 | run_tile_2 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_tile_3.wav` | wav | pcm_s16le | 44100 | 1 | 1.21 | 0.72 | -27 | run_tile_3 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `run_tile_4.wav` | wav | pcm_s16le | 44100 | 1 | 1.21 | 0.69 | -25 | run_tile_4 | Player footstep (running) on that surface | main.js -> audio.footstep(); tile/concrete also the ghost's running steps (audio.ghostWalk) | OK |
| `stairs.mp3` | mp3 | mp3 | 44100 | 2 | 3.03 | 0.59 | -21 | stairs | Climbing stairs | audio.footstep("stairs") / stairsStep (audio.js) | OK |
| `step_concrete_1.wav` | wav | pcm_s16le | 44100 | 1 | 0.91 | 0.60 | -28 | step_concrete_1 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_concrete_2.wav` | wav | pcm_s16le | 44100 | 1 | 0.91 | 0.62 | -26 | step_concrete_2 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_concrete_3.wav` | wav | pcm_s16le | 44100 | 1 | 0.91 | 0.62 | -27 | step_concrete_3 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_concrete_4.wav` | wav | pcm_s16le | 44100 | 1 | 0.91 | 0.62 | -27 | step_concrete_4 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_concrete_5.wav` | wav | pcm_s16le | 44100 | 1 | 0.91 | 0.62 | -26 | step_concrete_5 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_concrete_6.wav` | wav | pcm_s16le | 44100 | 1 | 0.91 | 0.62 | -26 | step_concrete_6 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_dirt_1.mp3` | mp3 | mp3 | 44100 | 2 | 2.12 | 0.08 | -45 | step_dirt_1 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_dirt_2.mp3` | mp3 | mp3 | 44100 | 2 | 2.12 | 0.08 | -45 | step_dirt_2 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_dirt_3.mp3` | mp3 | mp3 | 44100 | 2 | 2.12 | 0.08 | -45 | step_dirt_3 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_dirt_4.mp3` | mp3 | mp3 | 44100 | 2 | 2.12 | 0.08 | -45 | step_dirt_4 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_dirt_5.mp3` | mp3 | mp3 | 44100 | 2 | 2.12 | 0.08 | -45 | step_dirt_5 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_dirt_6.mp3` | mp3 | mp3 | 44100 | 2 | 2.12 | 0.08 | -45 | step_dirt_6 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_grass_1.mp3` | mp3 | mp3 | 44100 | 2 | 1.10 | 0.28 | -42 | step_grass_1 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_grass_2.mp3` | mp3 | mp3 | 44100 | 2 | 1.10 | 0.28 | -42 | step_grass_2 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_grass_3.mp3` | mp3 | mp3 | 44100 | 2 | 1.10 | 0.28 | -42 | step_grass_3 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_hostel_1.wav` | wav | pcm_s16le | 44100 | 1 | 0.33 | 0.85 | -28 | step_hostel_1 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_hostel_2.wav` | wav | pcm_s16le | 44100 | 1 | 0.31 | 0.79 | -28 | step_hostel_2 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_hostel_3.wav` | wav | pcm_s16le | 44100 | 1 | 0.30 | 0.82 | -28 | step_hostel_3 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_metal_1.wav` | wav | pcm_s16le | 44100 | 1 | 1.06 | 0.62 | -29 | step_metal_1 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_metal_2.wav` | wav | pcm_s16le | 44100 | 1 | 1.06 | 0.62 | -29 | step_metal_2 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_metal_3.wav` | wav | pcm_s16le | 44100 | 1 | 1.06 | 0.61 | -25 | step_metal_3 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_metal_4.wav` | wav | pcm_s16le | 44100 | 1 | 1.06 | 0.62 | -29 | step_metal_4 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_metal_5.wav` | wav | pcm_s16le | 44100 | 1 | 1.06 | 0.62 | -29 | step_metal_5 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_metal_6.wav` | wav | pcm_s16le | 44100 | 1 | 1.06 | 0.61 | -29 | step_metal_6 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_stairs_1.wav` | wav | pcm_s16le | 44100 | 1 | 1.24 | 0.62 | -21 | step_stairs_1 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_stairs_2.wav` | wav | pcm_s16le | 44100 | 1 | 1.24 | 0.61 | -26 | step_stairs_2 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_stairs_3.wav` | wav | pcm_s16le | 44100 | 1 | 1.24 | 0.62 | -23 | step_stairs_3 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_stairs_4.wav` | wav | pcm_s16le | 44100 | 1 | 1.24 | 0.62 | -24 | step_stairs_4 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_stairs_5.wav` | wav | pcm_s16le | 44100 | 1 | 1.24 | 0.62 | -22 | step_stairs_5 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_stairs_6.wav` | wav | pcm_s16le | 44100 | 1 | 1.24 | 0.62 | -25 | step_stairs_6 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_tile_1.wav` | wav | pcm_s16le | 44100 | 1 | 1.21 | 0.62 | -29 | step_tile_1 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_tile_2.wav` | wav | pcm_s16le | 44100 | 1 | 1.21 | 0.60 | -26 | step_tile_2 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_tile_3.wav` | wav | pcm_s16le | 44100 | 1 | 1.21 | 0.62 | -26 | step_tile_3 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_tile_4.wav` | wav | pcm_s16le | 44100 | 1 | 1.21 | 0.62 | -29 | step_tile_4 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_tile_5.wav` | wav | pcm_s16le | 44100 | 1 | 1.21 | 0.62 | -28 | step_tile_5 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `step_tile_6.wav` | wav | pcm_s16le | 44100 | 1 | 1.21 | 0.62 | -26 | step_tile_6 | Player footstep (walking) on that surface | main.js -> audio.footstep() (audio.js); tile/concrete also the ghost's steps via audio.ghostWalk (ghosts.js) | OK |
| `thud.wav` | wav | pcm_s16le | 32000 | 1 | 1.40 | 0.92 | -19 | thud | Heavy impact / a fall hitting the ground | cinematic, exterior, ghosts, haunted, inventory, mystery, spiral | OK |
| `wind.wav` | wav | pcm_s16le | 32000 | 1 | 14.00 | 0.92 | -17 | wind | Roof wind on the terrace / back stairs (loop) | ambience.js | OK |

## 5. Iron chain in 3D (`chain.mp3`)

Graph: `[looping bed] + [clank accents cut from the same file]` -> low-pass -> soft limiter -> distance gain -> `PannerNode` at the ghost's world position -> sfx bus (so the sfx / master volume and the pause muffle still apply). The listener is the player's camera. No second copy of the sound exists: the seamless loop and the clank slices are made in memory from the one file.

| thing | value |
|---|---|
| distance curve | `(2 m / d) ^ 1.35`, full inside 2 m, smooth fade to exactly 0 at 26 m |
| smoothing | level follows in ~0.1 s; movement level rises in 0.18 s and falls in 0.35 s |
| distance muffling | low-pass 16 kHz at your side -> 500 Hz at the edge of hearing; extra muffling through a floor/ceiling |
| movement | standing: 6 % of the bed; walking 45-100 %; running/chasing x1.2 |
| loop | trimmed, 0.6 s equal-power cross-fade (seam jump 0.0015 vs typical sample step 0.046) |
| accents | a slice of 0.25-0.7 s from one of ~27 detected clanks, on ~60 % of walking strides, ~90 % running, never twice within 0.14 s |
| clipping | tanh soft limiter + make-up gain 3.4 (the file is recorded at about -34 dB RMS) |
| mobile | equal-power panning instead of HRTF |

Measured with the real engine and real file in Chromium (listener faces -z, ghost straight ahead, walking):

| ghost | result |
|---|---|
| 28 m (far) | silent; loop not even started |
| 25 -> 3 m over 9 s (approach) | output rises smoothly -104 -> -36 dB; largest gain change 0.0077 per 16 ms frame; **1** audio source created for the whole approach |
| 1.5 m (very close) | about -28 dB RMS, peak 0.44-0.52 (limit 1.0) |
| 3 -> 25 m over 9 s (moving away) | falls smoothly -38 -> -97 dB |
| left / right / behind (6 m) | the near ear is 20 dB louder / both equal |
| standing vs walking at 4 m | -58 dB vs -44 dB |
| ghost stops reporting | the loop fades and is switched off after 2 s |

## 6. Things you should know (not changed, because they are your recordings)

1. **The dirt and grass "footsteps" are multi-step recordings.** `step_dirt_*` / `run_dirt_*` are 2.12 s long and contain about 7 separate impacts; `step_grass_*` / `run_grass_*` are 1.10 s with 3. `audio.footstep()` plays a whole file for every step, so several overlap. Also `run_dirt_N` is byte-identical to `step_dirt_N`, and the dirt files are very quiet (peak 0.08, about 19 dB below the other surfaces). If you want, cut them to single steps (or tell me which hit to keep and I will slice them in code).

2. **Byte-identical files** (the game still works; variety then comes only from random pitch/volume): `cabinet_close.mp3`, `door_close.mp3`, `door_close_main1.mp3`, `door_close_main2.mp3`, `door_close_room1.mp3`, `door_close_room2.mp3`; `cabinet_open.mp3`, `door_open.mp3`, `door_open_main1.mp3`, `door_open_main2.mp3`, `door_open_room1.mp3`, `door_open_room2.mp3`; `door_close_gate_1.mp3`, `door_close_gate_2.mp3`; `door_locked.mp3`, `door_locked_new.mp3`; `run_dirt_1.mp3`, `run_dirt_2.mp3`, `run_dirt_3.mp3`, `run_dirt_4.mp3`, `step_dirt_1.mp3`, `step_dirt_2.mp3`, `step_dirt_3.mp3`, `step_dirt_4.mp3`, `step_dirt_5.mp3`, `step_dirt_6.mp3`; `run_grass_1.mp3`, `run_grass_2.mp3`, `step_grass_1.mp3`, `step_grass_2.mp3`, `step_grass_3.mp3`.

3. **Loaded but never triggered** by any current code: `footstep_1.mp3`, `run.mp3`, `door_open.mp3`, `door_close.mp3` (old generic loops/doors, superseded by the per-surface and per-door files). Left in place and still loaded.

4. **Not in the folder**, so those moments are silent: see section 2C.

5. The GLB model also contains a separate rope mesh, `NooseRope`, around the ghost's neck (part of the character model, not the hand rope). It was left untouched.

