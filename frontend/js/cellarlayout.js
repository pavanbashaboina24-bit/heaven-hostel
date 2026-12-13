// ======================================================
// THE CELLAR LAYOUT  (v52)  -  numbers shared by cellar.js (the building) and ghosts.js (his walk)
//
//   Room 106 (ground floor): a small wooden stair cabinet with ONE door (padlocked; you can open and close it again and again)
//        |  (v55) 24 easy stone STEPS (0.17 high, 0.3 deep, 1.3 m wide) go down to the east: 7 m long, 4 m deep
//   foot of the steps
//        |  a straight TUNNEL going east
//   JUNCTION room (about 25 m from the steps) with TWO DOORS:
//        east door  -> an 8 m TUNNEL (v55) -> the PUZZLE ROOM  (old storage room: the chalk strokes on its 4 walls + the diary)
//        south door -> an 8 m CORRIDOR -> the BOX ROOM  (Ramu's tin box = the 10th puzzle)
//
// (all numbers are world metres; the cellar floor is at y = -4)
// ======================================================
import { DZ } from "./layout.js";

// (v54) the south wing moved DZ metres south, so the whole cellar moved with it (every z below has + DZ)
export const FLOOR = -4;
export const STEP = { x0: -5.5, z: 10.5 + DZ, rise: 4 / 24, run: 0.3, n: 24 };       // the top of the steps (they run east): gentle, 0.17 high and 0.3 deep
export const STEPS_X1 = STEP.x0 + STEP.run * (STEP.n - 1);                     // 1.4: the foot of the steps (the last "step" is the floor)
export const HOLE = { x0: -5.5, x1: -1.8, z0: STEP.z - 0.65, z1: STEP.z + 0.65 }; // the stairwell in the ground floor (inside the wooden cabinet; the head clears the floor edge at its east end)
export const HATCH = { x: (HOLE.x0 + HOLE.x1) / 2, z: STEP.z };
export const TUNNEL = { x0: STEPS_X1, x1: 26.7, z: 10.5 + DZ, hw: 0.9, h: 2.6 };    // (about 27 m of straight tunnel)
export const JUNC = { x0: 26.7, x1: 30.7, z0: 8.0 + DZ, z1: 13.0 + DZ, h: 3.3 };         // the junction room (two doors)
export const DOOR_A = { x: 30.85, z: 10.5 + DZ };                                   // east door of the junction -> the puzzle room
export const DOOR_B = { x: 28.7, z: 13.15 + DZ };                                   // south door of the junction -> a long corridor -> the box room
// (v55) between the junction room and the puzzle room there is a real TUNNEL (8 m): rooms are joined by tunnels
export const LINK = { x0: 31.0, x1: 39.0, z: 10.5 + DZ, hw: 0.9, h: 2.6 };
export const ROOM_A = { cx: 42.0, cz: 8.6 + DZ, hx: 2.7, hz: 3.1 };                 // the puzzle room (the old cellar)
export const CORR = { x: 28.7, z0: 13.3 + DZ, z1: 21.6 + DZ, hw: 0.9, h: 2.6 };          // the corridor behind the second door (8 m)
export const ROOM_B = { x0: 26.9, x1: 30.5, z0: 21.6 + DZ, z1: 25.3 + DZ };              // the box room
// everything underground (a player with y < -1 inside this box is "in the cellar")
export const BOUNDS = { x0: -6.0, x1: 46.0, z0: 5.2 + DZ, z1: 25.8 + DZ };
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
