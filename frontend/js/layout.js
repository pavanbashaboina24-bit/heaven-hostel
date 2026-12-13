// ======================================================
// THE PLAN OF THE HOSTEL  (v55)  -  numbers shared by world.js, courtyard.js, haunted.js, ghosts.js ...
//
//   The building is SYMMETRIC about z = 0 (and about x = 0):
//
//        north wing (rooms 101-104)       z -20.5 .. -9.5
//        north walkway  (3 m)             z  -9.25 .. -6.25
//        the GARDEN  (sunken, open sky)   z  -6.25 ..  6.25     <- where the old hall was
//        south walkway  (3 m)             z   6.25 ..  9.25
//        south wing (rooms 105-108)       z   9.5  .. 20.5
//
//   x -15 .. 15.  The stair blocks (x +-11.4 .. 15, z +-4) and the entrance room stay where they were,
//   so the main door in the middle of the east wall, the stairs at both ends and the walk from the lobby
//   straight through the garden to the west end are all on the centre line.
// ======================================================
export const DZ = 5.5;                      // how far each wing moved away from the middle

export const DOOR_Z = 4 + DZ;               // 9.5: the room doors (north: -9.5, south: +9.5)
export const SOUTH_DOOR_Z = DOOR_Z;
export const NORTH_DOOR_Z = -DOOR_Z;
export const BUILDING_Z0 = -(15 + DZ);      // -20.5: north outer wall
export const BUILDING_Z1 = 15 + DZ;         //  20.5: south outer wall
export const BUILDING_X = 15;               // west / east outer walls (+-)

// the open garden (a hole in every floor above it, the sky above it)
export const VOID = { x0: -9.4, x1: 9.4, z0: -6.25, z1: 6.25 };
export const WALK = 3.0;                    // width of the walkway north and south of the garden
export const PIT = 0.6;                     // the garden lies this much below the ground floor (2 feet)

// is (x, z) inside the building footprint?
export function inBuilding(x, z, margin) {
    const m = margin || 0;
    return x > -BUILDING_X - m && x < BUILDING_X + m && z > BUILDING_Z0 - m && z < BUILDING_Z1 + m;
}
// is (x, z) over the open garden?
export function inVoid(x, z, margin) {
    const m = margin || 0;
    return x > VOID.x0 - m && x < VOID.x1 + m && z > VOID.z0 - m && z < VOID.z1 + m;
}
