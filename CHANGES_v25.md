# HEAVEN HOSTEL v25 - NO MORE FREEZING

The game could suddenly stop and nothing worked. v25 makes that impossible in four ways:
- Every step of every frame (player, ghost, lights, rooms, interaction, menu, drawing) now runs guarded. If one of them fails, the failure is logged in the browser console (F12) and the game carries on and still draws the screen. Before, one failure stopped the whole picture.
- If the ghost system keeps failing, it is restarted by itself.
- A ghost kill/drag scene that never ends is cleared after 40 seconds, so you always get control back.
- A bad number in the player position (NaN) puts you back at your last good spot; a bad angle can no longer lock the game in a never-ending loop.
- The ghost's voice starts a moment later and never piles up (some phones and PCs stall for a moment when the speech engine starts).

Everything from v24 is included (CHANGES_v24.md).
