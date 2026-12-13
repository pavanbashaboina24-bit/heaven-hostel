# The plan of the hostel (v56)

The building is **symmetric**: the old hall is now a sunken garden in the middle, the room wings are equal on both sides.

```
   z -20.5 .. -9.5    north wing      rooms 101-104 / 201-204 / 301-304
   z  -9.25 .. -6.25  north walkway   3 m, roofed (floors 1 and 2), railing on the floors above
   z  -6.25 ..  6.25  THE GARDEN      one lawn, 2 feet (0.6 m) below the ground floor, open sky   (x -9.4 .. 9.4)
   z   6.25 ..  9.25  south walkway
   z   9.5  .. 20.5   south wing      rooms 105-108 / 205-208 / 305-308
```

* All numbers live in `frontend/js/layout.js` (`DZ`, `VOID`, `PIT`, ...).
* **The garden** (`courtyard.js`): one green lawn, ONE flagstone path from the east end to the west end, flower pots all
  round the edge. Nothing else (no trees, plants, beds, fences, fountain, lamps). Four flights of 3 low steps lead down
  (east end, west end, middle of north and south side); you may also step off the edge (a 0.6 m drop).
  The ground floor has a hole there (`collisionSystem.holes`) + platforms (the lawn and the steps); the exterior ground
  plane is cut out too. Only four stone columns (the corners of the opening) carry the floors.
* **The cellar** (cellar.js / cellarlayout.js): the stairwell stands in a small wooden cabinet with ONE door in Room 106
  (open / close it again and again). 24 easy steps (0.17 high, 0.3 deep, 1.3 wide). The tunnel runs to the junction room;
  from there a doorway leads (a) along an 8 m tunnel to the puzzle room and (b) south along a corridor to the box room.
  Nothing stands in the doorways or in the middle of the junction. There are hiding places: cabinet (junction), wardrobe +
  table (puzzle room), big crate (box room).
* The stair blocks (x +-11.4 .. 15), the entrance room and the main door stay on the centre line.
* The kitchen hut stands on the SOUTH side of the hostel (x -12 .. -5, z 24.5 .. 29.5), its door opens onto the path along
  the back of the hostel. Nothing stands in front of the main door.
* **Hint button:** no search bar any more. It shows an indirect hint about the next clue paper / next puzzle (floor and side,
  never the room number or the answer); "ANOTHER HINT" tells a little more (3 steps).
* **Kills outside the hostel:** if the ghost catches you outside the building but inside the compound / gate
  (`inYard()` in ghosts.js), he kills you on the spot, no dragging.
