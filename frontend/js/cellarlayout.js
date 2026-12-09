// ======================================================
// THE CELLAR LAYOUT  (v52)  -  numbers shared by cellar.js (the building) and ghosts.js (his walk)
//
//   Room 106 (ground floor): a stairwell with a two-leaf trapdoor in the floor (padlocked)
//        |  20 real stone STEPS go down to the east (you WALK down them): 5.6 m long, 4 m deep
//   foot of the steps
//        |  a straight TUNNEL going east
//   JUNCTION room (about 27 m from the steps) with TWO DOORS:
//        east door  -> the PUZZLE ROOM  (old storage room: the chalk strokes on its 4 walls + the diary)
//        south door -> an 8 m CORRIDOR -> the BOX ROOM  (Ramu's tin box = the 10th puzzle)
//
// (all numbers are world metres; the cellar floor is at y = -4)
// ======================================================
import { DZ } from "./layout.js";

// (v54) the south wing moved DZ metres south, so the whole cellar moved with it (every z below has + DZ)
export const FLOOR = -4;
export const STEP = { x0: -5.5, z: 10.5 + DZ, rise: 0.2, run: 0.28, n: 20 };       // the top of the steps (they run east)
export const STEPS_X1 = STEP.x0 + STEP.run * (STEP.n - 1);                     // -0.13: the foot of the steps (the last "step" is the floor)
export const HOLE = { x0: -5.5, x1: -2.55, z0: STEP.z - 0.6, z1: STEP.z + 0.6 }; // the opening in the ground floor (the head clears it at its east end)
export const HATCH = { x: (HOLE.x0 + HOLE.x1) / 2, z: STEP.z };
export const TUNNEL = { x0: STEPS_X1, x1: 26.7, z: 10.5 + DZ, hw: 0.9, h: 2.6 };    // (about 27 m of straight tunnel)
export const JUNC = { x0: 26.7, x1: 30.7, z0: 8.0 + DZ, z1: 13.0 + DZ, h: 3.3 };         // the junction room (two doors)
export const DOOR_A = { x: 30.85, z: 10.5 + DZ };                                   // east door of the junction -> the puzzle room
export const DOOR_B = { x: 28.7, z: 13.15 + DZ };                                   // south door of the junction -> a long corridor -> the box room
export const ROOM_A = { cx: 33.7, cz: 8.6 + DZ, hx: 2.7, hz: 3.1 };                 // the puzzle room (the old cellar)
export const CORR = { x: 28.7, z0: 13.3 + DZ, z1: 21.6 + DZ, hw: 0.9, h: 2.6 };          // the corridor behind the second door (8 m)
export const ROOM_B = { x0: 26.9, x1: 30.5, z0: 21.6 + DZ, z1: 25.3 + DZ };              // the box room
// everything underground (a player with y < -1 inside this box is "in the cellar")
export const BOUNDS = { x0: -6.0, x1: 37.6, z0: 5.2 + DZ, z1: 25.8 + DZ };
// the way the ghost walks down to you: down the steps, along the tunnel, into the junction
export const SPINE = [
    { x: STEP.x0, z: 10.5 + DZ, y: 0 },
    { x: STEPS_X1, z: 10.5 + DZ, y: FLOOR },
    { x: 28.7, z: 10.5 + DZ, y: FLOOR }
];
// (the ghost, on the way to the box room, also walks to the end of the corridor)
export const CORR_END = { x: 28.7, z: 21.0 + DZ };
// height of the steps under a given x (0 at the top, -4 at the foot)
export function stepsY(x) {
    if (x <= STEP.x0) return 0;
    if (x >= STEPS_X1 + STEP.run) return FLOOR;
    return Math.max(FLOOR, -(STEP.rise / STEP.run) * (x - STEP.x0));
}