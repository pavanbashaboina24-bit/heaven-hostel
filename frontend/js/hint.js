// ======================================================
// HINT  (v30)  -  a question box that knows the whole game
//
//   A HINT button sits at the top-left of the screen (computer: also the H key).
//   1. you press it: the game stands still and the hint box shows a HINT about the NEXT thing to do
//      (the next clue paper or the next puzzle). It is only a hint, never the whole answer.
//   2. "ANOTHER HINT" gives a little more each time (3 steps), then it repeats the last one.
//
//   (v54) the advertisement video was removed.
//   (v56) the search bar is gone: the game now tells you the next clue (paper or room clue) INDIRECTLY.
//         It says the floor / the side / the kind of place, never the room number or the answer.
// ======================================================
import { inventory } from "./inventory.js";
import { story, ALL } from "./story.js";
import { theCase, whereIs, hint as puzzleHint, roomName, spoilers } from "./gen.js";

let cb = null, box = null, btn = null, state = "closed";

// ======================================================
// THE INFORMATION  (everything below is read from the running game or written from the game's own rules)
// ======================================================
const MAIN_KEY_WHERE = {
    well: "the old well, at the back of the hostel near the compound wall",
    grave: "the grave mound in the graveyard behind the hostel",
    pot: "the clay pot on the front lawn, near the main door",
    mailbox: "the mailbox on the front lawn, near the main door",
    crate: "the wooden crate in the corner of the compound, in front of the hostel",
    bucket: "the rusty bucket in the front corner of the compound",
    kitchen: "the kitchen cupboard (the base cupboard on the west half of the south counter)"
};
const K101 = ["on the roof of the terrace room, in the east corner", "on the roof of the terrace room, west of the water tank", "on the roof of the terrace room, in the north-east corner"];
const K104 = ["on the old cot on the terrace", "on the floor beside the east terrace chair", "on the floor beside the west terrace chair"];

const flag = (f) => { try { return inventory.flag(f); } catch (e) { return false; } };
const has = (i) => { try { return inventory.has(i); } catch (e) { return false; } };
const kspot = () => ((theCase() || {}).kspot || {});

function spotText(spot) {
    if (!spot) return "somewhere in the hostel";
    if (spot === "stairs") return "at the left stairs";
    if (spot === "reception") return "at the reception desk";
    if (spot === "terrace") return "on the terrace";
    if (spot === "roof") return "on the roof of the terrace room";
    const m = /^f(\d)r(\d)_trunk$/.exec(spot);
    if (m) return "in the trunk of " + roomName("f" + m[1] + "r" + m[2]);
    return spot;
}
function mainKeyWhere() {
    const sp = Object.keys(MAIN_KEY_WHERE).find((s) => flag("mk_" + s));
    return sp ? MAIN_KEY_WHERE[sp] : "somewhere in the compound inside the gate";
}

const PUZ_NAME = { drawer: "the reception drawer", cipher: "the trunk in Room 204", book: "the bookcase on the ground floor (south side of the garden)", fuse: "the fuse box on the terrace",
    radio: "the radio on the reception desk", keys: "the key board behind the reception desk", rat: "the rat hole on the ground floor (north side of the garden)",
    lever: "the lever in the terrace room", cellar: "the tin box in the cellar", candles: "the seven registers in the owner's room" };
const PUZ_NO = { drawer: 1, cipher: 2, book: 3, fuse: 4, radio: 5, keys: 6, rat: 7, lever: 8, cellar: 9, candles: 10 };
const METHOD = {
    drawer: "Press E on the drawer of the reception desk and type the code: 204 followed by the number of CROSSED-OUT names on the list from Room 204's desk. The warden's note on the reception desk tells you the rule. (Example: 3 crossed out gives 2043.)",
    cipher: "Press E on the trunk at the foot of the bed in Room 204. The notebook shows a word with its letters jumbled; Amma's postcard says what the word is about. Put the letters in order, type the word, press Enter.",
    book: "The warden's note names a colour. On the ground floor, in the walkway round the garden, press E on the book of THAT colour on the bookcase (south side, on the wall between the doors of Room 107 and Room 108). A hidden door at the bottom opens.",
    fuse: "In the little room on the terrace, beside the door. Electrician's card 1 and card 2 list three switches that must be UP; all the others stay DOWN. Then press Enter to pull the lever.",
    radio: "At the radio on the reception desk: the station card gives Anna FM's number; Ramu's draft letter says Old Gold is Anna FM plus a number. Tune the dial to Anna + that number.",
    keys: "At the key board behind the reception desk: the warden's room lists tell you which room Gopal sleeps in, counted from the stairs. Third-floor rooms are 301, 302, 303, 304 from the stairs: the Nth room is 30N (the 2nd room is 302). Type that number.",
    rat: "Pick up the cheese (it lies in the room named by the hint). Stand at the rat hole on the north side of the garden walkway (the wall between the doors of Room 101 and Room 102), near the floor, and press E. The rat takes the cheese and a brick falls out.",
    lever: "Pick up the iron lever handle in Room 104 (it is locked: find the Room 104 key on the terrace). In the terrace room (the owner's room) press E at the lever on the back wall to fit the handle, press E again to pull it. A hidden cupboard opens.",
    cellar: "Open the trapdoor in Room 106 with the cellar key and go down. Go down the stone steps and along the tunnel to the junction room: the east door is the puzzle room (the chalk strokes on its four walls), the south door leads down a long corridor to the box room with the tin box. A secret note says to count the chalk strokes on the four cellar walls (a slashed bundle is 5) and type them North, East, South, West (each wall has its letter).",
    candles: "Go to the owner's room on the terrace; the seven registers are on the shelf on the back wall. You need the other nine puzzles solved first. Ramu's three diary pages list the names 1st to 7th (the third page is in Room 101). Press the register number whose name is 1st, then 2nd, and so on up to 7th."
};
const PAPER = {
    names: ["The list of names", "names", "the drawer code, count the crossed-out names"],
    cipher: ["The notebook with the jumbled word", "cipher", "the trunk in Room 204"],
    postcard: ["Amma's postcard", "postcard", "the trunk word, it says what the word is about"],
    bookNote: ["The warden's note about the book", "bookNote", "the bookcase colour"],
    card1: ["Electrician's card 1", "card1", "the fuse box"], card2: ["Electrician's card 2", "card2", "the fuse box"],
    stations: ["The station card", "stations", "the radio"], draft: ["Ramu's draft letter", "draft", "the radio"],
    k1: ["The warden's room list 1", "k1", "the key board"], k2: ["The warden's room list 2", "k2", "the key board"],
    d1: ["Ramu's diary page 1", "d1", "the seven registers"], d2: ["Ramu's diary page 2", "d2", "the seven registers"], d3: ["Ramu's diary page 3", "d3", "the seven registers"],
    cheese: ["The cheese", "cheese", "the rat hole"], handle: ["The iron lever handle", "handle", "the lever"],
    cellarNote: ["Ramu's note about his tin box", "cellarNote", "the cellar tin box"]
};

function paperWhere(k) { const p = PAPER[k]; return p[0] + " (for " + p[2] + ") is in " + whereIs(p[1]) + "."; }
function solvedCount() { let n = 0; for (const id of ALL) if (story.solved(id)) n++; return n; }
function puzzleFull(id, wantAnswer) {
    let t = PUZ_NAME[id] + " (puzzle " + PUZ_NO[id] + " of 10).\nWhere: " + puzzleHint(id) + "\nHow to solve it: " + METHOD[id];
    if (wantAnswer) {
        try {
            const line = spoilers().split("\n").find((l) => l.startsWith(PUZ_NO[id] + " "));
            if (line) t += "\n\nThe answer for THIS game: " + line.replace(/^\d+\s+/, "");
        } catch (e) { /* no answer */ }
    }
    return t;
}
function stage() {
    const n = solvedCount();
    if (!flag("gate_broken")) {
        return "You are outside the gate and it is chained shut.\n1) A heavy grey stone lies on the ground beside the road, near the gate. Press E to pick it up.\n2) Stand at the gate and press E at the padlock: three blows break the lock.\n3) Open the gate (E) and walk in. As soon as you are inside, the gate slams shut behind you: you are locked in.";
    }
    if (!flag("main_unlocked")) {
        return "You are inside the gate and locked in. Now get into the hostel.\nRead the paper lying in front of the main door. The iron key of the main door is hidden in the compound: it is in " + mainKeyWhere() + ". Go there and press E to search it, take the key, then press E at the main door to unlock it. The door opens by itself and a voice speaks from the dark.";
    }
    const id = story.next();
    if (id) {
        const first = n === 0 ? "\n\nIf you do not know where to begin, search " + firstClue() : "";
        return "You have solved " + n + " of 10 puzzles. Next: " + puzzleFull(id) + first;
    }
    if (!flag("letter_found")) return "All ten puzzles are solved. Now find Ramu's letter: it is sewn inside the swing seat in the yard, under the dead tree. Cut it open with the rusty blade (it is in the cabinet drawer of the owner's room on the terrace, which pops open after the registers puzzle).";
    if (!flag("room_entered")) return "You have Ramu's letter. Go to the old graveyard behind the hostel (west side). The way down is an old cellar door lying flat in the ground; press E on it (it opens only when you hold the letter), then walk down the 30 stone steps to Ramu's secret room.";
    return "You are at Ramu's secret room. Stand near his bed holding the letter and press E to lay Ramu's letter on his bed. That is the ending.";
}
function firstClue() {
    let r = "Room 204";
    try { r = roomName(theCase().rooms.ramuNote); } catch (e) { /* default */ }
    return r + " (the boy's folded note). The warden's note is on the reception desk, and the list of names is in Room 204, on Ramu's desk.";
}
function cellarKey() {
    if (has("cellar_key")) return "You already have the cellar key. Use it on the trapdoor in Room 106 (ground floor, south side).";
    return "The cellar key is " + spotText(inventory.keySpot) + ". Walk up to it and press E to search. The cellar trapdoor it opens is in Room 106 (ground floor, south side).";
}
function mainKey() {
    if (flag("main_unlocked")) return "The main door is already unlocked.";
    if (has("main_key")) return "You already have the iron key. Press E at the main door to unlock it.";
    return "The iron key of the MAIN DOOR is in " + mainKeyWhere() + ". Press E at that spot to search it.";
}
function stairKey() {
    return "The iron key of the BACK STAIRS is lying on the floor of " + whereIs("gatekey") + ". With it, unlock the cage gate of the round iron stairs on the west side behind the hostel (past the graveyard fence); the stairs climb to the terrace.";
}
const key101 = () => "Room 101 is locked. Its key (old brass) is " + K101[kspot().k101 || 0] + ". Climb the steps on the east side of the terrace room to reach the roof.";
const key104 = () => "Room 104 is locked. Its key (rusty) is " + K104[kspot().k104 || 0] + ".";
function allKeys() {
    return ["All the keys in this game:",
        "- Main door (iron key): " + (flag("main_unlocked") ? "already used" : mainKeyWhere()),
        "- Back stairs (iron key): " + whereIs("gatekey"),
        "- Room 104 (rusty key): " + K104[kspot().k104 || 0],
        "- Room 101 (brass key): " + K101[kspot().k101 || 0],
        "- Cellar (cellar key): " + (has("cellar_key") ? "you have it" : spotText(inventory.keySpot))].join("\n");
}

// ======================================================
// THE QUESTION MATCHER
//   An entry matches when enough of its keyword groups appear in the question. The best entry wins.
//   g(weight, "a|b|c") : one group = any of these words / phrases.
// ======================================================
const g = (w, s) => [w, s.split("|")];
const SYN = { ekkada: "where", ekkad: "where", ela: "how", enti: "what", cheppu: "tell", cheppandi: "tell", chavi: "key", talam: "key",
    unlock: "open", unlocked: "open", enter: "open", opening: "open", opened: "open", entering: "open", reach: "get", climb: "go",
    cheyali: "do", cheyyali: "do", cheyyandi: "do", kavali: "need", undi: "is", ekkadundi: "where", ekkadunnadi: "where", colour: "color", chalk: "chalk", ghosts: "ghost", clues: "clue", papers: "paper", notes: "note", keys: "key", puzzles: "puzzle", rooms: "room" };
function norm(s) { return " " + String(s).toLowerCase().replace(/[^a-z0-9\u0c00-\u0c7f\s]/g, " ").replace(/\s+/g, " ").trim() + " "; }
function toks(q) { return q.trim().split(" ").map((w) => SYN[w] || w); }
function stem(w) { return w.length > 4 ? w.replace(/(ing|ed|es|s)$/, "") : w.replace(/s$/, ""); }

const KB = [];
function E(name, groups, fn, all) { KB.push({ name, groups, fn, all: !!all }); }

E("hello", [g(5, "hi|hello|hey|hai|namaste|good morning|good evening")], () => "Hello! Ask me anything about the game: how to open the gate or the main door, where a key or a clue is, how to solve a puzzle, what to do next, the ghost, or the story.");

// ---- the way in ----
E("next", [g(3, "next|stuck|help me|what now|now what|what should i do|what to do|what do i do|what can i do|where do i go|how to play|how do i play|how to win|how to finish|walkthrough|guide|objective|progress|task|todo|what is left|continue"), g(1, "what|do|now|clue|puzzle")], () => stage());
E("gate", [g(4, "gate|padlock|chain|compound"), g(2, "open|break|smash|get|through|inside|how|in|enter|lock|stone|chained|locked")], (f) => {
    if (f.where && !f.how) return "The gate is the big iron gate at the front of the compound where you start. " + (flag("gate_broken") ? "You have already broken its lock." : "It is chained shut. The heavy grey stone to break the lock lies on the ground beside the road, close to the gate.");
    return stage_gate();
});
function stage_gate() {
    return "How to open the gate:\n1) A heavy grey stone lies on the ground beside the road near the gate. Press E to pick it up (it goes into your bag).\n2) Stand at the gate and press E at the padlock with the stone: three blows (CLANG, CLANG, the lock breaks).\n3) Open the gate with E and walk in.\nWarning: as soon as you are inside, both iron leaves slam shut and a chain winds round the bars. You are locked in for the rest of the game." + (flag("gate_broken") ? "\n(You have already broken the lock.)" : "");
}
E("stone", [g(4, "stone|rock|heavy"), g(1, "where|find|get|use|what")], () => "The heavy grey stone lies on the ground beside the road, close to the gate, outside it. Press E to pick it up, then press E at the gate padlock: three blows break the lock.");
E("locked_in", [g(4, "leave|exit|get out|go out|go home|run away|trapped|locked in|stuck inside|escape from the|escape the hostel|escape the game|escape from here"), g(1, "gate|hostel|game|can|how")], () => "After you enter, the main gate slams shut and stays locked: you cannot leave until the end. The way out is the ending: solve the puzzles, find Ramu's letter, and lay it on Ramu's bed in the secret room.");
E("main_door", [g(4, "main door|front door|hostel door|door of the hostel|big door|entrance|get into the hostel|go into the hostel|inside the hostel|enter the hostel|enter hostel|get in|go in|into the hostel|come in|get inside|enter the building|enter the house|go inside|come inside"), g(1, "open|key|how|unlock|get|in|where")], (f) => {
    if (f.key) return mainKey();
    return "The main door is the big door of the hostel. It is locked with a thick iron lock. " + mainKey() + "\nPress E at the door with the key: it unlocks and swings open by itself, and a voice speaks from the dark. The ghost does not appear yet; he starts walking a little later from deep inside.";
});
E("door_paper", [g(4, "paper in front|warning paper|paper at the door|paper near the door|door paper|dont open the door|do not open the door"), g(1, "what|where|why")], () => "A paper lies on the ground in front of the main door. It warns you not to open the door and names the room where the search begins. Pick it up and read it; it stays in your bag until the first puzzle is solved.");
E("door_charms", [g(4, "thread|lemon|chilli|bells|charm|decoration|red cloth|rice sack"), g(1, "door|why|what")], () => "The threads, lemons, chillies, bells and red cloth on the main door were tied by a Hindu priest the owner called, to stop the ghost from coming out of the hostel.");

// ---- keys ----
E("key_cellar", [g(5, "cellar|trapdoor|basement|trap door"), g(3, "key")], () => cellarKey(), true);
E("key_101", [g(5, "101|roof key|brass key|key on the roof"), g(2, "key|open|locked|door|room")], () => key101());
E("key_104", [g(5, "104|rusty key|cot key|key on the terrace"), g(2, "key|open|locked|door|room")], () => key104());
E("key_back", [g(3, "back stairs|spiral|cage|iron stairs|round stairs|back stair"), g(3, "key")], () => stairKey(), true);
E("key_main", [g(3, "main|front|hostel|iron|door|gate"), g(4, "key")], () => mainKey(), true);
E("keys_all", [g(4, "key"), g(1, "all|every|each|where|any|places|list|how many")], () => allKeys());

// ---- puzzles ----
const PUZ = [
    ["drawer", "drawer|reception drawer|desk drawer|warden note|warden's note|4 digit|four digit|digit code|lock code|crossed|crossed out|struck"],
    ["cipher", "trunk|cipher|jumbled|scrambled|word puzzle|letter wheels|letters jumbled|notebook word"],
    ["book", "bookcase|book case|bookshelf|colour book|color book|hidden door at the bottom|mess hall book"],
    ["fuse", "fuse|switch|switches|electric|lever box|breaker|fuse box"],
    ["radio", "radio|frequency|tune|anna fm|old gold|station|dial|mhz"],
    ["keys", "key board|keyboard|room board|key rack|gopal|room number from the stairs|third floor|3rd floor"],
    ["rat", "rat|rat hole|brick"],
    ["lever", "lever|hidden cupboard|terrace back wall"],
    ["cellar", "tin box|chalk|strokes|tally|cellar puzzle|cellar code|cellar note|north east south west"],
    ["candles", "register|registers|candle|candles|seven|owner room|owner's room|diary pages|shelf|last wish"]
];
for (const [id, words] of PUZ) {
    E("puz_" + id, [g(4, words), g(1, "where|how|solve|open|what|answer|code|do|find|puzzle|clue|steps|number|word|colour|color|order")], (f) => puzzleFull(id, f.ans));
}
E("puzzle_any", [g(4, "puzzle|puzzles|riddle"), g(1, "how many|list|all|what|which|where")], () => {
    const lines = ALL.map((id, i) => (story.solved(id) ? "[done] " : "[ ] ") + (i + 1) + ". " + PUZ_NAME[id]);
    return "There are 10 puzzles. Chapter 1: drawer, trunk, bookcase. Chapter 2: fuse box, radio, key board. Chapter 3: rat hole, lever, cellar. Final: the seven registers.\n" + lines.join("\n") + "\nAsk about any one of them (for example: how do I solve the radio?). Ask 'what is next' for the one to do now.";
});

// ---- clue papers ----
const PAPERS = [   // the numbered ones come first so "second diary page" never matches "diary page 1"
    ["names", "list of names|names list|name list|names"], ["cipher", "notebook|note book"], ["postcard", "postcard|post card|amma"],
    ["bookNote", "book note|note about the book|warden book|colour note|color note"],
    ["card2", "card 2|second card|card two|electrician card 2"], ["card1", "card 1|first card|card one|electrician card|electrician's card|electrician cards"],
    ["stations", "station card|stations|radio card"], ["draft", "draft|draft letter"],
    ["k2", "second room list|room list 2|room list two"], ["k1", "room list|room lists|warden list|warden's list|first room list|room list 1"],
    ["d3", "third diary|diary page 3|diary 3|third page"], ["d2", "second diary|diary page 2|diary 2|second page"], ["d1", "first diary|diary page 1|diary 1|first page"],
    ["cheese", "cheese"], ["handle", "handle|iron handle|lever handle"], ["cellarNote", "cellar note|secret note|tin box note|chalk note"]
];
for (const [k, words] of PAPERS) {
    E("paper_" + k, [g(4, words), g(1, "where|find|found|which room|paper|note|clue|get|location|place|room")], () => paperWhere(k));
}
E("diary_all", [g(4, "diary|diaries|diary pages"), g(1, "where|find|pages|all|ramu")], () => paperWhere("d1") + "\n" + paperWhere("d2") + "\n" + paperWhere("d3"));
E("clue_any", [g(3, "clue|clues|paper|note|letter|page"), g(1, "where|find|all|every|any|places|list|which room|location")], () => {
    return "Every puzzle has its own clue papers, and they lie in a different room in every new game:\n" + ALL.map((id) => "- " + PUZ_NAME[id] + ": " + puzzleHint(id)).join("\n") + "\nPapers you pick up stay in your bag (B) until their puzzle is solved.";
});
E("first_clue", [g(4, "first clue|first puzzle|start|begin|beginning|where do i start|where to start|first room|first thing"), g(1, "where|what|clue|puzzle|game")], () => "Start by searching " + firstClue());

// ---- places ----
E("room204", [g(4, "204|ramu room|ramu's room|ramus room"), g(1, "where|what|room|desk|trunk|bed")], () => "Room 204 is Ramu's room (second floor of rooms, the 4th room). It holds the list of names on his desk and the trunk at the foot of his bed (the trunk word puzzle). The warden's note about the drawer code is on the reception desk.");
E("room106", [g(4, "106"), g(1, "where|what|room|cellar|trapdoor")], () => "Room 106 is on the ground floor, south side. The trapdoor to the cellar is in it. You need the cellar key. " + cellarKey());
E("reception", [g(4, "reception|front desk|warden desk|warden's desk"), g(1, "where|what|has|there|desk")], () => "The reception desk is in the ground-floor hall near the main door. On it: the drawer (code puzzle) and the old radio (radio puzzle). The key board hangs behind it (key puzzle). The warden's note about the drawer is on the desk. One place the cellar key can be is here.");
E("messhall", [g(4, "mess|mess hall|dining|bookcase hall"), g(1, "where|what|has|there")], () => "The old mess hall is the garden in the middle of the ground floor now. The bookcase (book puzzle) is on the south side of the walkway round the garden (between Room 107 and 108) and the rat hole (rat puzzle) is on the north side (between Room 101 and 102), near the floor. You can hide in the cabinets along the walkway.");
E("terrace", [g(4, "terrace|roof|top floor|top of the hostel|owner room|owner's room"), g(1, "where|what|how|get|reach|go|climb|has|there")], () => "The terrace is the open top of the hostel. Reach it by the main stairs inside, or by the back stairs (round iron stairs on the west side, behind the hostel; they need the iron key). On the terrace is the small terrace room (the owner's room): the fuse box beside its door, the lever on its back wall and the seven registers on the shelf. Steps on its east side lead up to its roof. The Room 104 key lies on the terrace and the Room 101 key on that roof.");
E("roof_steps", [g(4, "roof steps|steps|stairs to the roof|roof stairs|top of the terrace room|roof of the terrace room"), g(1, "how|where|get|go|up|reach|climb")], () => "Walk up the small stairs on the east side of the terrace room, one step at a time, to its roof. The Room 101 key lies on that roof.");
E("backstairs", [g(4, "back stairs|backstairs|spiral|round stairs|cage gate|iron stairs"), g(1, "where|how|what|open|use|go|get|reach|climb|dark")], () => "The back stairs are a round iron staircase inside a cage on the west side of the yard, behind the hostel and past the graveyard fence. The cage gate is locked: the old iron key is on the floor of " + whereIs("gatekey") + ". Unlock the gate (E); it stays open. Hold W to climb (S goes back). At the top a small black iron gate leads onto the terrace. Walk onto the stairs from the terrace and hold W to go down. The stairs are dark and scary, and once the compound is open the ghost can walk them too.");
E("kitchen", [g(4, "kitchen|fridge|stove|cupboard"), g(1, "where|what|has|there|open|hide|key|how")], () => "The abandoned kitchen stands inside the compound (south-east part of the yard). It has a real door, a fridge you can open, a big table and a tall cupboard (you can hide under the table or inside the cupboard with E). The iron key of the main door can be in the kitchen cupboard. Matches, a knife and a cup can be picked up but they never go in your bag.");
E("graveyard", [g(4, "graveyard|grave|cemetery|cross|graves"), g(1, "where|what|why|how|has|there|made|buried")], () => "The graveyard is behind the hostel, on the west side. The students who went missing were found buried at the back of the hostel, so the owner made it, and an old cross stands there. After chapter 3 an old cellar door appears lying in its ground: the way to Ramu's secret room.");
E("swing", [g(4, "swing|seat"), g(1, "where|what|letter|cut|how|has")], () => "The swing hangs under the dead tree in the yard. Ramu's letter is sewn inside its seat: cut it open with the rusty blade (E at the seat). While you swing you see no body, only the ropes and the view.");
E("blade", [g(4, "blade|knife|sharp|cut|scissors"), g(1, "where|how|get|find|what")], () => "The rusty blade is in the cabinet drawer of the owner's room on the terrace; the drawer pops open after the seventh register (the registers puzzle). Use it to cut open the swing seat.");
E("letter", [g(4, "letter|ramu's letter|last letter"), g(1, "where|how|find|get|what|ramu")], () => flag("letter_found") ? "You have Ramu's letter. Take it to the secret room under the graveyard and lay it on his bed." : "Ramu's letter is sewn inside the swing seat in the yard, under the dead tree. You need the rusty blade (owner's room on the terrace, after the registers puzzle).");
E("secret_room", [g(4, "secret room|mystery room|hidden room|ramu's secret|underground|stairs under|cellar door in the ground|graveyard door|30 steps"), g(1, "where|how|open|enter|find|what|get|go")], () => "Ramu's secret room is under the graveyard. It does not exist until chapter 3 is finished; then the ground behind the hostel shakes and an old cellar door appears lying flat in the ground of the graveyard (west side, behind the hostel). Press E on it: it opens only when you hold Ramu's letter. Walk down the 30 stone steps (two flights and a landing). The room is warm, clean and peaceful: no ghost can follow you in. There is a noughts-and-crosses game on the table (you are X, the bangles are O). Lay the letter on Ramu's bed to finish the game.");
E("tictac", [g(4, "noughts|crosses|tic tac|tictac|xo|game on the table|board game"), g(1, "how|play|where|what")], () => "In Ramu's secret room there is a noughts-and-crosses board on the wooden table. Press E, then tap a square or press 1-9. You are X, the bangles are O. It is only a break; R starts a new game, Q leaves.");
E("ending", [g(4, "ending|end of the game|finish the game|finish game|win|last step|final|bed"), g(1, "how|what|where|do|game")], () => "The ending: solve all ten puzzles, get the rusty blade, cut the swing seat to get Ramu's letter, go down to Ramu's secret room under the graveyard, and lay the letter on his bed (stand near the bed and press E).");
E("cellar", [g(4, "cellar"), g(1, "where|what|how|go|open|down|get|has|there")], () => "The cellar is under Room 106 (ground floor, south side). Open the trapdoor with the cellar key (" + spotText(inventory.keySpot) + "). The tin box is in the box room: down the steps, along the tunnel, the junction room, south door. The chalk strokes on the four walls of the east-door room give its code. " + (flag("pz_cellar") ? "(Already solved.)" : ""));

// ---- the ghost ----
E("ghost_hide", [g(4, "hide|hiding|cabinet|wardrobe|under the table|safe place|hiding place|hiding places"), g(1, "where|how|can|ghost|from|places|spot")], () => "Press E in front of a cabinet or wardrobe, or at a table, to hide. Hiding places: the cabinets in the halls and rooms, under the tables in the mess hall, and in the kitchen (under the big table and inside the tall cupboard). Hiding is safe unless the ghost SAW you slip in; then he comes straight to that spot. Press E again to come out.");
E("ghost", [g(4, "ghost|ghosts|monster|enemy|he kills|killed|die|death|dying|kills"), g(1, "what|how|why|where|escape|run|avoid|stop|survive|dead|die|do|kill")], () => "The ghost walks the whole hostel slowly, floor by floor, room by room. He kills only when he SEES you: slow when far, fast when close. Escape by hiding (E at a hiding place) before he sees you, or by running away. After the main door has been opened once, he also walks the compound, the lawn and the back stairs and can kill you there. While he kills you he says: Pray... you should go to hell! If you die you come back inside the gate and your clues and items stay.");
E("ghost_voice", [g(4, "voice|scary voice|ghost voice|ghost laugh|laugh sound|laughing sound|you will die|speaks|talks"), g(1, "who|what|why|when")], () => "When the main door unlocks and opens, a voice speaks from the dark hostel (you came inside, you will die) and a laugh follows. The ghost model stays hidden and starts walking a little later from deep inside.");
E("fall", [g(4, "fall|falling|jump off|height|edge|parapet"), g(1, "die|kill|safe|what|how")], () => "A fall of more than 6 m kills you. One floor (4 m) is safe. Do not jump off the roof of the terrace room over the parapet.");

// ---- controls and the game itself ----
E("controls", [g(3, "control|controls|keys to press|how to move|move|walk|run|jump|sprint|buttons|keyboard|mouse|move around|phone controls|touch"), g(1, "how|what|which|can")], () => "Computer: W A S D move, mouse looks, Shift runs, Space jumps, E opens or takes, C sits, B opens the bag, F is the flashlight, Q closes a panel, H is this hint, Esc pauses. Phone: the stick moves, drag to look, ACT opens or takes, JUMP, RUN, SIT, LIGHT, BAG, the II button pauses. Puzzles use an on-screen keypad.");
E("bag", [g(4, "bag|inventory|backpack|carry|items|pick up|pick|take"), g(1, "how|where|what|open|read|again|use")], () => "Press B (BAG on a phone) to open the bag. Papers you pick up go into it automatically and stay there until their puzzle is solved, so you can read them again. The things you carry (keys, the stone) show as tiles; select one to look at it. Things you no longer need vanish from the bag.");
E("read", [g(4, "read|reading|paper again|forgot|forgotten|cant remember"), g(1, "paper|note|clue|again|how")], () => "Open the bag with B and choose the paper. Papers stay in the bag until their puzzle is solved, so you can read them as often as you like. The clue page you get when a puzzle is solved holds the hint for the next puzzle and stays until that one is solved.");
E("sit", [g(4, "sit|sitting|chair|sleep"), g(1, "how|can|where")], () => "Press C to sit (SIT on a phone). Press it again to stand.");
E("light", [g(4, "flashlight|torch|light|lamp|dark|lantern"), g(1, "how|where|turn|on|off|use|can")], () => "Press F for the flashlight (LIGHT on a phone). The hostel is dark, so use it in the corridors; the lit bulbs in some rooms and on the terrace help too.");
E("save", [g(4, "save|saving|continue|load|resume|progress saved|menu|quit|pause|restart|new game"), g(1, "how|where|can|game")], () => "The game saves by itself after every puzzle. Press Esc (the II button on a phone) to pause; 'Save & Main Menu' saves and leaves. On the main menu press Continue to carry on. A new game makes new rooms and new answers. You can type your name on the main menu: the ghost may call you by it.");
E("hint", [g(4, "hint|hints|advert|ad|video"), g(1, "what|how|why|button|use|work")], () => "The HINT button (or H) pauses the game and shows a hint about the next thing to do. It never gives the whole answer. ANOTHER HINT tells a little more, up to three steps.");

// ---- story ----
E("story_hostel", [g(4, "christian|hindu|religion|other hostel|college|why ramu|ramu stay"), g(1, "why|what|ramu|hostel")], () => "Heaven Hostel was a Christian hostel. Ramu was a Hindu, but there was no other hostel near his college, so it was the only roof he had.");
E("story_laugh", [g(4, "laugh|laughed|mock|mocked|bully|bullied|locked out|cruel|boys"), g(1, "why|who|what|ramu|did")], () => "The boys laughed at Ramu every night (his accent, his village) and locked him out of the terrace, the only place his phone had a signal. The hostel remembers.");
E("story_priest", [g(4, "priest|pandit|rite|ritual|puja|holy"), g(1, "why|who|what|called|tied")], () => "The owner called a Hindu priest, because Ramu was a Hindu. He tied sacred threads, lemons and chillies on the door, with every rite he knew, to stop the ghost from coming out of the hostel.");
E("story_missing", [g(4, "missing|disappeared|vanished|buried|students|inspector|trustee"), g(1, "why|what|who|where|how")], () => "Students went missing at the hostel. They were found buried in the ground at the back of the hostel, so the owner made a graveyard there. Years before Ramu, a man from the trustees walked in through the front gate and never walked out; he lies there too, under a cross nobody tends.");
E("story_empty", [g(4, "everyone|nobody|no people|no houses|houses|village|outside|migrat|empty|abandoned|deserted|why nothing"), g(1, "why|what|where|outside|gate")], () => "From the day the students went missing, everyone moved away. Outside the hostel and outside the gate there are no people and no houses: only the empty road.");
E("story_trunks", [g(4, "trunks|trunk colour|neat|coloured|painted|posters|stickers"), g(1, "why|what|trunk|neat|colour")], () => "The trunks in the rooms are painted tin trunks, coloured and neat even now, because the boys loved them very much (they carry hero and film posters).");
E("story_ramu", [g(4, "ramu|who is ramu|the boy|what happened|story|village|mother|amma|bangles"), g(1, "who|what|why|tell|about|happened")], () => "Ramu was the first boy from his village to reach a city college. His mother sold her bangles for his fees and stitched him a shirt. At Heaven Hostel the boys laughed at him and locked him out of the terrace. He died alone one night in Room 204, and nobody said sorry. The hostel is locked in time. You arrive to find out why; the ten puzzles are the pieces of his story, and the ending is about being asked how you are.");
E("after_ch3", [g(5, "after chapter 3|chapter 3 is done|chapter 3 done|finish chapter 3|finished chapter 3|complete chapter 3|completed chapter 3|chapter three|after the cellar|after the third chapter")], () => "When chapter 3 (rat hole, lever, cellar) is finished, the ground behind the hostel shakes and an old cellar door appears lying in the graveyard (west side). Then the final chapter begins: the seven registers in the owner's room, then the rusty blade, Ramu's letter in the swing seat, and the secret room under the graveyard.");
E("story_chapters", [g(4, "chapter|chapters|chapter 1|chapter 2|chapter 3"), g(1, "what|how many|which")], () => "Chapter 1 (What happened to Ramu?): drawer, trunk, bookcase. Chapter 2 (The hostel remembers): fuse box, radio, key board. Chapter 3 (His promise): rat hole, lever, cellar. Final chapter (His last wish): the seven registers. Then Ramu's letter and the secret room.");

function qflags(q, t) {
    const set = new Set(t);
    return {
        where: /\bwhere\b|\blocation\b|\bfind\b|\bfound\b/.test(q),
        how: /\bhow\b|\bsolve\b|\bsteps?\b|\bmethod\b/.test(q),
        ans: /\banswer\b|\bcode\b|\bpassword\b|\bsolution\b|\bcombination\b|\bfrequency\b|\bmhz\b|\bwhat is the (word|number|colou?r|order)\b|\bwhich (book|colou?r|switch|switches|room|register)\b|\bwhat (word|number|colou?r|order)\b|\btell me the\b|\bsolve it for me\b/.test(q),
        key: set.has("key")
    };
}
export function answer(raw) {
    const q = norm(raw);
    if (q.trim().length < 2) return "Type a question first.";
    const t = toks(q);
    const T = new Set(t.map(stem));
    const f = qflags(q, t);
    let best = null, bestScore = 0;
    for (const e of KB) {
        let score = 0, strong = 0, hitsStrong = 0, totalStrong = 0;
        for (const [w, alts] of e.groups) {
            let hit = false;
            for (const a of alts) {
                if (a.indexOf(" ") >= 0 || /^\d+$/.test(a)) { if (q.indexOf(" " + a + " ") >= 0 || (a.indexOf(" ") >= 0 && q.indexOf(a) >= 0)) { hit = true; break; } }
                else if (T.has(stem(SYN[a] || a))) { hit = true; break; }
            }
            if (w >= 3) totalStrong++;
            if (hit) { score += w; if (w >= 3) { strong++; hitsStrong++; } }
        }
        if (e.all && hitsStrong < totalStrong) continue;
        if (strong && score > bestScore) { best = e; bestScore = score; }
    }
    if (!best) return "That is not in my information. Ask me about: how to open the gate or the main door, where any key is (cellar, main door, back stairs, Room 101, Room 104), how to solve any of the 10 puzzles, where a clue paper is, what to do next, the ghost and hiding, the controls, or the story of Ramu and the hostel.";
    try { return best.fn(f); } catch (e) { return "That is not in my information."; }
}

// ======================================================
// THE INDIRECT HINT  (v56)
// ======================================================
const FLOOR_OF = { 1: "ground floor", 2: "first floor", 3: "second floor" };
const PAPERS_OF = {
    drawer: ["names"], cipher: ["cipher", "postcard"], book: ["bookNote"], fuse: ["card1", "card2"],
    radio: ["stations", "draft"], keys: ["k1", "k2"], rat: ["cheese"], lever: ["handle"],
    cellar: ["cellarNote"], candles: ["d1", "d2", "d3"]
};
const PLACE_HINT = {
    drawer: ["Visitors were received on the ground floor, near the front. A desk there keeps a drawer shut with a code.", "The code is built from a room number and a count of crossed-out names.", "Look for a list of names scratched or written somewhere in the bedrooms."],
    cipher: ["A locked trunk stands at the foot of a bed in a bedroom on the first floor.", "Its lock does not want numbers: it wants a word.", "A notebook page and a postcard together tell you the word."],
    book: ["On the ground floor, in the covered walk round the garden, an old bookcase stands between two doors.", "One book among the others is the one that matters. Its colour is what counts.", "A warden's note tells you the colour."],
    fuse: ["High up in the open air, in a small room on the terrace, an old panel waits beside the door.", "Some of its switches must point up, all the others down.", "Two electrician's cards show which."],
    radio: ["An old radio sits on the desk where visitors were received (ground floor, front).", "It must be tuned to one exact number on its dial.", "A card with radio stations and a boy's draft letter give the number."],
    keys: ["Behind the desk where visitors were received, a board of keys hangs on the wall.", "You must take the key of one particular room.", "Two warden's lists tell you whose room it is and how the rooms are counted."],
    rat: ["Low on a wall in the covered walk round the garden (ground floor, north side), something small lives in a hole.", "It is hungry. Something it likes lies in one of the rooms.", "Put the food where the rat can come out."],
    lever: ["In the owner's room on the terrace a lever on the back wall is broken.", "Its handle is missing: it lies in a room that is locked.", "The key of that room is up on the terrace, in the open air."],
    cellar: ["Under a room on the ground floor (south side) there is a cabinet with a padlocked door.", "Behind it steps go down into the dark, to a tunnel and rooms far below.", "At the end, a tin box keeps its secret."],
    candles: ["All the other puzzles must be done first. The last one is in the owner's room on the terrace.", "Seven registers stand on a shelf there. Their order matters.", "A boy's diary pages (three of them) tell the order."]
};
const KEY_AREA = {
    stairs: ["The cellar key lies where people climb: near the stairs.", "Near the foot of the steps on the left side of the hostel (west)."],
    reception: ["The cellar key lies where visitors were received, near the front.", "On or around the reception desk."],
    terrace: ["The cellar key lies high up, in the open air.", "On the terrace of the hostel."],
    roof: ["The cellar key lies high up, on top of something on the terrace.", "On the roof of the little room on the terrace."]
};
const gotPaper = (k) => { try { for (const id of inventory.items) if (id === k || String(id).endsWith("_" + k) || String(id).endsWith(k)) return true; } catch (e) { /* no bag */ } return false; };
function areaOf(key) {
    try {
        const m = /^f(\d)r(\d)$/.exec(theCase().rooms[key]);
        if (!m) return null;
        return { floor: FLOOR_OF[+m[1]] || "another floor", side: +m[2] <= 4 ? "north" : "south" };
    } catch (e) { return null; }
}
// -> [stage key, [step 1, step 2, step 3]]
function hintStage() {
    if (!flag("gate_broken")) return ["gate", [
        "You are outside the gate and it is chained. Look around outside: something heavy lies near the road.",
        "A big grey stone. Bare hands will not open a chain.",
        "Pick it up (E), walk to the gate and use it there."]];
    if (!flag("main_unlocked")) {
        if (!has("main_key")) return ["mainkey", [
            "You are locked in. The key of the front door is not inside the hostel: it is hidden somewhere in the yard inside the gate. A paper in front of the main door is worth reading.",
            "It hides inside or under things that people leave outside: something old at the back, something for water, something for letters, something that holds things in the corner.",
            "Press E on the likely things in the yard to search them: a pot, a mailbox, a crate, a bucket, the well, a grave mound, the kitchen cupboard."]];
        return ["maindoor", ["You hold the iron key. Go back to the front door of the hostel.", "Press E at the door.", "Press E at the door."]];
    }
    const id = story.next();
    if (id) {
        const n = solvedCount();
        if (n === 0 && !flag("clue_start")) {
            const a = areaOf("ramuNote");
            return ["start", [
                "Everything begins with a boy's folded note. It lies in a bedroom" + (a ? " on the " + a.floor : "") + ".",
                a ? "Rooms on the " + a.side + " side of the garden, " + a.floor + ". The note tells you where to begin." : "Search the bedrooms.",
                "Check the furniture of those rooms one by one (desks, beds, shelves). A paper lies on one of them."]];
        }
        if (id === "cellar" && !has("cellar_key") && !flag("cellar_unlocked")) {
            const sp = KEY_AREA[inventory.keySpot] || ["The cellar key is hidden somewhere in the hostel.", "Search the places where people work, wait or climb."];
            return ["cellarkey", [sp[0], sp[1], "Search the furniture there (press E on desks, shelves and chests)."]];
        }
        // the first clue paper of this puzzle that is not in the bag yet
        const miss = (PAPERS_OF[id] || []).find((k) => !gotPaper(k));
        if (miss) {
            const a = areaOf(miss);
            if (a) return ["paper_" + id + "_" + miss, [
                "The next puzzle needs a clue paper that you have not found yet. It lies in a bedroom on the " + a.floor + ".",
                "Rooms on the " + a.side + " side of the garden, on the " + a.floor + ".",
                "It lies on a piece of furniture or in it: a desk, a bed, a trunk, a shelf. Search the rooms on that side one by one."]];
        }
        const ph = PLACE_HINT[id] || ["Think about what you have read in the papers.", "Which place did they mention?", "Go there."];
        return ["puz_" + id, ph];
    }
    if (!flag("letter_found")) return ["letter", [
        "All ten puzzles are done. Ramu's last letter is hidden outside, in the yard.",
        "It is sewn inside something that swings, under a dead tree.",
        "You need something sharp from the owner's room on the terrace."]];
    if (!flag("room_entered")) return ["grave", [
        "You hold the letter. The way to Ramu's room starts in the old graveyard behind the hostel, on the west side.",
        "Something flat lies in the ground there, like a door.",
        "Press E on it and go down the steps."]];
    return ["end", ["Ramu's bed is waiting. You have the letter.", "Stand near the bed and press E.", "Press E near the bed."]];
}
let hintKey = "", hintLevel = 0;
export function hintLines() { return currentHint(); }       // (for the tests)
function currentHint() {
    let st;
    try { st = hintStage(); } catch (e) { st = ["none", ["Look around. Read every paper again (B opens the bag).", "Try the places you have not searched yet.", "Walk through every floor once."]]; }
    if (st[0] !== hintKey) { hintKey = st[0]; hintLevel = 0; }
    return st[1];
}

// ======================================================
// THE SCREEN
// ======================================================
const CSS =
    "#hh-hintbtn{position:fixed;left:max(12px,env(safe-area-inset-left));top:max(12px,env(safe-area-inset-top));z-index:900;display:none;align-items:center;gap:6px;" +
    "padding:8px 14px;border-radius:20px;border:1px solid rgba(232,195,106,.7);background:rgba(10,8,6,.72);color:#f0d68a;" +
    "font:700 14px/1 var(--text-font,Georgia,serif);letter-spacing:.12em;cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none}" +
    "#hh-hintbtn small{font-weight:400;opacity:.65;font-size:11px;letter-spacing:.05em}" +
    "body.playing #hh-hintbtn.ok{display:flex}body.touch #hh-hintbtn small{display:none}" +
    "#hh-hint{position:fixed;inset:0;z-index:2500;background:rgba(0,0,0,.94);display:none;flex-direction:column;align-items:center;justify-content:center;color:#e6dcc0;" +
    "font-family:var(--text-font,Georgia,serif);padding:max(10px,env(safe-area-inset-top)) 10px max(10px,env(safe-area-inset-bottom))}" +
    "#hh-hint.on{display:flex}" +
    "#hh-hint .x{position:absolute;right:max(12px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));border:1px solid #6a5a3a;background:rgba(20,16,10,.9);color:#d9c88a;padding:7px 13px;border-radius:6px;cursor:pointer;font:600 13px var(--text-font,Georgia,serif);z-index:3}" +
    "#hh-hint .ask{display:none;width:min(680px,94vw);flex-direction:column;align-items:stretch}" +
    "#hh-hint .ask .row{display:flex;gap:8px}" +
    "#hh-hint input{flex:1;min-width:0;padding:14px 16px;font:17px var(--text-font,Georgia,serif);background:#120e09;color:#f0e6c8;border:1px solid #8a7440;border-radius:8px;outline:none}" +
    "#hh-hint input:focus{border-color:#e8c36a;box-shadow:0 0 0 2px rgba(232,195,106,.18)}" +
    "#hh-hint .go{padding:14px 20px;border:1px solid #c9a24a;background:#3a2c12;color:#f0d68a;border-radius:8px;font:700 14px var(--text-font,Georgia,serif);letter-spacing:.1em;cursor:pointer;user-select:none}" +
    "#hh-hint .out{display:none;margin-top:14px;max-height:56vh;overflow-y:auto;background:rgba(18,14,9,.92);border:1px solid #4a3f2a;border-radius:8px;padding:12px 14px;font-size:15px;line-height:1.55;white-space:pre-wrap;color:#e6dcc0}" +
    "#hh-hint .out .q{color:#e8c36a;margin-bottom:6px}" +
    "#hh-hint .ttl{font-size:20px;letter-spacing:.3em;color:#e8c36a;text-align:center;margin-bottom:14px}" +
    "#hh-hint .ask .row{justify-content:center;margin-top:16px}" +
    "#hh-hint .step{text-align:center;margin-top:10px;font-size:12px;letter-spacing:.12em;color:#9a8a68}";

function build() {
    const st = document.createElement("style");
    st.textContent = CSS;
    document.head.appendChild(st);
    btn = document.createElement("div");
    btn.id = "hh-hintbtn";
    btn.innerHTML = "&#128161; HINT <small>[H]</small>";
    btn.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); open(); });
    btn.addEventListener("touchend", (e) => { e.preventDefault(); e.stopPropagation(); open(); }, { passive: false });
    document.body.appendChild(btn);
    box = document.createElement("div");
    box.id = "hh-hint";
    box.innerHTML =
        '<div class="x">&#10005; Close</div>' +
        '<div class="ask"><div class="ttl">&#128161; HINT</div><div class="out"></div>' +
        '<div class="row"><div class="go">ANOTHER HINT</div></div><div class="step"></div></div>';
    document.body.appendChild(box);
    box.querySelector(".x").addEventListener("click", close);
    box.querySelector(".go").addEventListener("click", () => { hintLevel++; showHint(); });
    document.addEventListener("keydown", (e) => {
        if (state === "ask" && e.key === "Escape") { e.preventDefault(); close(); }
    });
}
function esc(s) { return String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c])); }

function showHint() {
    const lines = currentHint();
    if (hintLevel > lines.length - 1) hintLevel = lines.length - 1;
    box.querySelector(".out").innerHTML = esc(lines[hintLevel]);
    box.querySelector(".step").textContent = "Hint " + (hintLevel + 1) + " of " + lines.length;
    box.querySelector(".go").style.opacity = hintLevel >= lines.length - 1 ? "0.4" : "1";
}

function showAsk() {
    state = "ask";
    const out = box.querySelector(".out");
    out.style.display = "block";
    showHint();
}

export function open() {
    if (state !== "closed" || !cb || !cb.canOpen()) return;
    if (!box) build();
    if (!cb.onOpen()) return;
    box.classList.add("on");
    showAsk();
}
export function close() {
    if (state === "closed") return;
    state = "closed";
    box.classList.remove("on");
    cb.onClose();
}

// cb = { canOpen(), onOpen() -> true, onClose() }
export function initHint(callbacks) {
    cb = callbacks;
    if (!btn) build();
    setInterval(() => { if (btn) btn.classList.toggle("ok", state === "closed" && cb.canOpen()); }, 400);
    document.addEventListener("keydown", (e) => {
        if (e.code === "KeyH" && !e.repeat && state === "closed" && !(e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName))) open();
    });
}
