// ======================================================
// A NEW CASE FOR EVERY NEW GAME   (10 puzzles, all easy to follow)
//
// Everything the puzzles need is made up fresh when you start a new game
// (Continue keeps the same case, it is saved in localStorage):
//
//   CHAPTER 1 (4 puzzles)
//   drawer   reception drawer    code = 204 + how many names are CROSSED OUT (1-5)
//   cipher   trunk, Room 204     the nickname, every letter is moved ONE step forward
//   book     bookcase, mess hall pull out the book with the colour written in a note
//   fuse     terrace fuse box    the two cards say which switches must be UP
//
//   CHAPTER 2 (6 puzzles)
//   radio    reception radio     Old Gold FM = Anna FM + a number given in a note
//   keys     reception key board Gopal's room = "the 2nd room from the stairs" -> 302
//   rat      mess hall rat hole  find the cheese in a room, put it at the rat hole
//   lever    terrace back wall   find the missing lever handle in a room, fit it, pull
//   cellar   tin box in the CELLAR BOX ROOM  code = the chalk tally marks on the 4 cellar walls (N, E, S, W)
//   candles  owner's room shelf  pull out the 7 registers in the order of the 3 diary pages
//
// hint(id) tells where every note / item of a puzzle lies, so the search is
// easy and the thinking stays simple.
//
// SPOILERS:  type   hhSpoiler()   in the browser console (F12) while the game runs
// ======================================================

const KEY = "hh_case";

export const NAMES = ["Suresh", "Kiran", "Vamsi", "Naresh", "Chandu", "Bhanu", "Anil", "Mahesh", "Rajesh", "Praveen", "Teja", "Sandeep", "Harsha", "Manoj", "Ganesh", "Prasad", "Venky", "Ravi", "Karthik", "Satish", "Dinesh", "Lokesh"];

// the trunk word: letters come jumbled, you type the word.  [word, what it is about]
export const WORDS = [
    ["TAMARIND", "the big tree by the bus stop of Ramu's village"],
    ["VILLAGE", "the place Ramu came from"],
    ["SCHOLAR", "what his teachers said Ramu was"],
    ["LONELY", "how Ramu felt every single night"],
    ["MOTHER", "the person who stitched his shirt"],
    ["FRIEND", "the one thing Ramu never found here"],
    ["SORRY", "the word nobody ever said to Ramu"],
    ["LETTER", "what Ramu wrote and never posted"],
    ["TERRACE", "the only place where his phone had a signal"],
    ["HUNGRY", "how Ramu slept most nights after the mess hall closed"],
    ["WINDOW", "what he sat beside to look at the road home"],
    ["PROMISE", "what he made to his mother on every call"],
    ["NOTEBOOK", "where he wrote the things he could not say"],
    ["STUDENT", "what the whole village called him with pride"],
    ["SILENCE", "what filled Room 204 after the laughing stopped"],
    ["LANTERN", "the only light on the terrace at night"],
    ["BLANKET", "what his mother packed for the cold city nights"],
    ["CHAPTER", "what he wanted to finish before the exams"],
    ["MORNING", "the time he waited for on every sleepless night"],
    ["HOMEWORK", "what he was doing at the desk that night"],
    ["POSTCARD", "what his mother sent so he would not feel alone"],
    ["BICYCLE", "how he rode to his village school as a child"],
    ["JOURNEY", "the long bus ride that brought him to the city"]
];

export const BOOK_COLORS = ["RED", "GREEN", "BLUE", "YELLOW", "WHITE", "BLACK"];

const NUM = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];

const ORD = ["", "first", "second", "third", "fourth"];

// rooms that can hold a note (the two locked ground-floor rooms and Room 204 are not in it)
const ALL_ROOMS = [];
for (let f = 1; f <= 3; f++) for (let r = 1; r <= 8; r++) ALL_ROOMS.push("f" + f + "r" + r);
const SKIP = ["f1r1", "f1r4", "f2r4"];
export const ROOM_POOL = ALL_ROOMS.filter((t) => !SKIP.includes(t));

const rnd = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rnd(a.length)];
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const roomName = (tag) => "Room " + (Number(tag[1]) * 100 + Number(tag[3]));

// the letters of a word in a different order (never the word itself)
function jumble(w) {

    let out = w;

    for (let i = 0; i < 50 && out === w; i++) out = shuffle(w.split("")).join("");

    return out;
}

const SW = ["A", "B", "C", "D", "E", "F"];

const listOf = (arr) => arr.length === 1 ? arr[0] : arr.slice(0, -1).join(", ") + " and " + arr[arr.length - 1];

// ------------------------------------------------------ the whole case
export function makeCase() {

    const names = shuffle(NAMES);

    const laughers = names.slice(0, 7);

    const K = 1 + rnd(5);

    const struck = names.slice(7, 7 + K);

    const list = shuffle([...laughers.map((n) => ({ n, s: false })), ...struck.map((n) => ({ n, s: true }))]);

    const [word, about] = pick(WORDS);

    const scramble = jumble(word).split("").join(" ");

    // fuse box: 3 switches must be UP, the first two are on card 1, the third on card 2
    const up = shuffle([0, 1, 2, 3, 4, 5]).slice(0, 3);

    const upSorted = up.map((i) => SW[i]);

    const sol = SW.map((_, i) => up.includes(i));

    // radio: Old Gold = Anna FM + 2, 3 or 4 MHz
    const anna = 88 + rnd(9) * 0.5;

    const plus = 2 + rnd(3);

    const answer = anna + plus;

    const p = 1 + rnd(4);

    const bookColor = pick(BOOK_COLORS);

    // rooms of the notes and items (Room 204 is always the first: its desk, its trunk)
    const rooms = shuffle(ROOM_POOL);

    const slots = ["ramuNote", "cipher", "postcard", "bookNote", "card1", "card2", "stations", "draft", "k1", "k2", "d1", "d2", "d3", "cheese", "handle", "gatekey", "cellarNote"];

    // the cellar: four walls, a tally of 1-9 chalk strokes on each (north, east, south, west)
    const tally = [1 + rnd(9), 1 + rnd(9), 1 + rnd(9), 1 + rnd(9)];

    const at = { names: "f2r4" };

    slots.forEach((s, i) => { at[s] = rooms[i]; });

    // the two locked ground-floor rooms are part of the story now:
    //   Room 101 (a boarder's room): the third diary page + his secret statement
    //   Room 104 (the warden's store room): the lever handle + the warden's log book
    // Their keys lie on the terrace (the old cot) and on top of the terrace room (the roof).
    at.d3 = "f1r1";
    at.handle = "f1r4";

    return {
        v: 6, kspot: { k104: rnd(3), k101: rnd(3) }, laughers, struck, list, code: "204" + K,
        word, about, scramble,
        fuse: { sol, first: upSorted.slice(0, 2).sort(), second: upSorted.slice(2) },
        radio: { anna, plus, roots: answer + 3, night: 104 + rnd(4), answer },
        keys: { pos: p, room: String(300 + p) },
        book: { color: bookColor, shelf: shuffle(BOOK_COLORS) },
        candles: { order: laughers.slice(), shown: shuffle(laughers) },
        cellar: { tally, code: tally.join("") },
        rooms: at
    };
}

let current = null;

function load() {

    try {

        const j = JSON.parse(localStorage.getItem(KEY));

        if (j && j.v === 6) return j;
    }
    catch (e) { /* none */ }

    return null;
}

export function theCase() {

    if (!current) current = load();

    if (!current) newCase();

    return current;
}

export function newCase() {

    current = makeCase();

    try { localStorage.setItem(KEY, JSON.stringify(current)); } catch (e) { /* ignore */ }

    return current;
}

// ------------------------------------------------------
// the text of every note (built from the case)
// ------------------------------------------------------
export function pieceText(key) {

    const c = theCase();

    switch (key) {

        case "names": {
            const lines = c.list.map((e) => "    " + e.n + (e.s ? "      [CROSSED OUT]" : "")).join("\n");
            return { title: "Names scratched into the desk", text: "ROOM 204\n\nSomeone has scratched a list into the wood. Some names have a line through them.\n\n" + lines + "\n\nUnder the list, in pencil:\n\"Crossed out = the boys who said sorry. The rest still laugh.\"" };
        }

        case "ramuNote":
            return { title: "A boy's note, folded small", text: "To whoever finds this -\n\nMy name is Ramu. I came here from Kothapalli to study.\nIf the warden asks where he can find me, tell him the truth:\nRoom 204.\n\nI am tired of being the joke on every floor.\n\n- Ramu" };

        case "cipher":
            return { title: "Notebook - the last page", text: "The last page of a school notebook. Ramu wrote one word with its letters in the WRONG order, so that nobody could read it:\n\n        " + c.scramble + "\n\nIn the margin: \"Amma's game. Put the letters right. Her postcard says what the word is about.\"\nBelow it, a tiny drawing of a trunk with a lock." };

        case "postcard":
            return { title: "A postcard from home", text: "Ramu, my son,\n\nRemember our old game? I write a word with its letters mixed up, and you put them back in order.\n(Example: TAC is CAT.)\n\nThis time the word is " + c.about + ".\n\nLock your trunk with it, so nobody can read your things.\nEat well. We are proud of you.\n\n- Amma" };

        case "bookNote":
            return { title: "The warden's note about Ramu", text: "Ramu loved books. He read all day, because nobody talked to him.\n\nThe book he loved most had a " + c.book.color + " cover.\nHe kept it in the old bookcase on the ground floor, in the walkway on the south side of the garden.\n\nI never looked behind it. I should have." };

        case "card1":
            return { title: "Electrician's card (1 of 2)", text: "TERRACE ROOM - FUSE BOX\nSix switches: A B C D E F.\n\nThese switches must be UP:\n\n    " + listOf(c.fuse.first) + "\n\n(the card is torn here - the other half is in another room)" };

        case "card2":
            return { title: "Electrician's card (2 of 2)", text: "...continued\n\nAlso UP:\n\n    " + listOf(c.fuse.second) + "\n\nEVERY OTHER switch stays DOWN.\n\nThen pull the heavy lever.\nThe box is on the terrace, inside the room, beside the door." };

        case "stations":
            return { title: "Radio station card", text: "HOSTEL RADIO - STATIONS WE CAN GET\n\n    ANNA FM ........... " + c.radio.anna.toFixed(1) + "\n    ROOTS FM .......... " + c.radio.roots.toFixed(1) + "\n    NIGHT TALK ........ " + c.radio.night.toFixed(1) + "\n    OLD GOLD .......... (the number has burned off)\n\nOne of the boys wrote underneath: \"Old Gold plays what Ramu's mother used to sing.\"" };

        case "draft":
            return { title: "A draft letter, never sent (to Gopal)", text: "Gopal,\n\nYou are the only one who never laughed, so I will tell you my secret place on the radio.\n\nOld Gold FM is exactly " + NUM[c.radio.plus].toUpperCase() + " (" + c.radio.plus + ") MHz ABOVE Anna FM.\nSo take the number of Anna FM and add " + c.radio.plus + ".\n\nWhen the static clears there, it sounds like home.\n\n- Ramu" };

        case "k1":
            return { title: "Warden's room list (1 of 2)", text: "THIRD FLOOR - NORTH ROW\n\nFour rooms in a row:\n301, 302, 303, 304.\n\n301 is the FIRST room, next to the stairs.\n304 is the LAST room, at the far end.\n\n(Key board, reception: every hook is a room number.)" };

        case "k2":
            return { title: "Warden's room list (2 of 2)", text: "THIRD FLOOR - who sleeps where\n\nGopal sleeps in the " + ORD[c.keys.pos].toUpperCase() + " room from the stairs.\n\n(Gopal is the quiet boy who never laughed.)" };

        case "cellarNote":
            return { title: "Ramu's secret (folded very small)", text: "I have a secret place now.\n\nNobody goes down to the CELLAR, under the dorm room on the ground floor. I keep my savings box there, the little tin one. (The trapdoor key is hidden somewhere in the hostel.)\n\nThe lock has four numbers. I made it easy, so I will never forget:\n\n   count the chalk strokes I drew on the four walls\n   (a bundle with a slash across is 5)\n   and read them in the way the sun goes round:\n\n   NORTH  ->  EAST  ->  SOUTH  ->  WEST\n\nEach wall has a little letter in the corner, so you will not get lost.\n\n- Ramu" };

        case "d1": case "d2": case "d3": {
            const o = c.candles.order;
            const i = Number(key[1]);
            if (i === 1) return { title: "Ramu's diary - who laughed first", text: "Week 2.\n\nI wrote the names in the order they joined in, so that I would not forget:\n\n   1st:  " + o[0] + "\n   2nd:  " + o[1] + "\n   3rd:  " + o[2] + "\n\n(the page goes on in another room)" };
            if (i === 2) return { title: "Ramu's diary - it spreads", text: "Week 2, later.\n\nThe next two to join in:\n\n   4th:  " + o[3] + "\n   5th:  " + o[4] + "\n\n(the page goes on in another room)" };
            return { title: "Ramu's diary - the last to join", text: "Week 3.\n\nThe last two to join in:\n\n   6th:  " + o[5] + "\n   7th:  " + o[6] + "\n\nSeven names. Seven registers.\nThe boys who said sorry are not among them." };
        }
    }

    return null;
}

// which note (if any) lies in this room
export function pieceAt(tag) {

    const c = theCase();

    for (const k of Object.keys(c.rooms)) {

        if (c.rooms[k] === tag) return pieceText(k);
    }

    return null;
}

// the papers of every puzzle: they vanish once the puzzle is solved
export const PAPER_PUZZLE = {
    names: "drawer", cipher: "cipher", postcard: "cipher", bookNote: "book",
    card1: "fuse", card2: "fuse", stations: "radio", draft: "radio",
    k1: "keys", k2: "keys", d1: "candles", d2: "candles", d3: "candles",
    cellarNote: "cellar"
};

// the puzzle whose paper lies in this room (or null)
export function paperPuzzle(tag) {

    const c = theCase();

    for (const k of Object.keys(PAPER_PUZZLE)) {

        if (c.rooms[k] === tag) return PAPER_PUZZLE[k];
    }

    return null;
}

// the rooms that hold the papers of a puzzle
export function papersOf(id) {

    const c = theCase();

    return Object.keys(PAPER_PUZZLE).filter((k) => PAPER_PUZZLE[k] === id).map((k) => c.rooms[k]);
}

export function whereIs(key) {

    const tag = theCase().rooms[key];

    let s = roomName(tag);

    if (tag === "f1r1") s += " (locked - its key is on the roof of the terrace room)";

    else if (tag === "f1r4") s += " (locked - its key is somewhere on the terrace)";

    return s;
}

// ------------------------------------------------------
// the hint that leads to each puzzle
// ------------------------------------------------------
export function hint(id) {

    switch (id) {

        case "drawer": return "The warden's note is on the reception desk. The list of names is in Room 204, on Ramu's desk.";

        case "cipher": return "The locked trunk is at the foot of the bed in Room 204. Notebook: " + whereIs("cipher") + ". Amma's postcard: " + whereIs("postcard") + ".";

        case "book": return "The bookcase is on the ground floor, in the walkway on the south side of the garden (between Room 107 and Room 108). The warden's note about the book: " + whereIs("bookNote") + ".";

        case "fuse": return "The fuse box is in the little room on the terrace, beside the door. Electrician's cards: " + whereIs("card1") + " and " + whereIs("card2") + ".";

        case "radio": return "The old radio is on the reception desk. Station card: " + whereIs("stations") + ". Ramu's draft letter: " + whereIs("draft") + ".";

        case "keys": return "The key board hangs behind the reception desk. The warden's room lists: " + whereIs("k1") + " and " + whereIs("k2") + ".";

        case "rat": return "The rat hole is on the ground floor, in the walkway on the north side of the garden (between Room 101 and Room 102), near the floor. Something the rat likes is lying in " + whereIs("cheese") + ".";

        case "lever": return "The broken lever is on the back wall of the terrace room, right of the hidden wall cupboard. The missing handle is lying in " + whereIs("handle") + ".";

        case "cellar": return "The trapdoor to the CELLAR is in Room 106 (ground floor, south side). The cellar key is hidden in the hostel: the left stairs, the reception desk, or a dorm trunk. Ramu's note about his tin box: " + whereIs("cellarNote") + ".";

        case "candles": return "The seven registers are on the shelf in the owner's room on the terrace. Ramu's diary pages: " + whereIs("d1") + ", " + whereIs("d2") + " and " + whereIs("d3") + ".";
    }

    return "";
}

// ------------------------------------------------------
// SPOILERS for the current game (also: hhSpoiler() in the console)
// ------------------------------------------------------
export function spoilers() {

    const c = theCase();

    const sw = c.fuse.sol.map((v, i) => v ? SW[i] : null).filter(Boolean);

    return [
        "SPOILERS - THIS GAME'S ANSWERS",
        "",
        "1 drawer  (reception)  code " + c.code + "   [204 + " + c.struck.length + " crossed-out names]",
        "2 trunk   (Room 204)  word " + c.word + "   [the notebook shows the letters jumbled: " + c.scramble + "]",
        "3 book    (bookcase, south walkway)  pull the " + c.book.color + " book",
        "4 fuse    (terrace box)  UP: " + sw.join(", ") + "  (all others DOWN), then Enter",
        "5 radio   (reception)  tune to " + c.radio.answer.toFixed(1) + " MHz   [Anna " + c.radio.anna.toFixed(1) + " + " + c.radio.plus + "]",
        "6 keys    (reception key board)  type " + c.keys.room + "   [" + ORD[c.keys.pos] + " room from the stairs]",
        "7 rat     (rat hole, north walkway)  cheese is in " + whereIs("cheese") + "; stand at the hole and press E",
        "8 lever   (terrace back wall)  handle is in " + whereIs("handle") + "; press E at the lever twice (fit, then pull)",
        "9 cellar  (tin box in the cellar: steps down, tunnel, junction room, SOUTH door + long corridor = box room; chalk strokes are in the EAST door room)  type " + c.cellar.code + "   [chalk strokes N, E, S, W = " + c.cellar.tally.join(", ") + "; note in " + whereIs("cellarNote") + "]",
        "10 registers (owner's room, terrace)  order: " + c.candles.order.join(" > "),
        "+ Room 104 key: " + ["on the old terrace cot", "on the floor by the terrace chair (east)", "on the floor by the terrace chair (west)"][(c.kspot || {}).k104 || 0] + "   |   Room 101 key: " + ["on the roof, east corner", "on the roof, west of the tank", "on the roof, north-east corner"][(c.kspot || {}).k101 || 0],
        "+ cellar key (in a trunk): " + ((typeof window !== "undefined" && window.hhKeySpot) ? window.hhKeySpot() : "see the trunks at the stairs / reception / terrace / roof"),
        "+ back stairs: the iron key is in " + whereIs("gatekey") + "; unlock the cage gate (west side, behind the hostel), climb the spiral to the terrace",
        "+ chapter 3 done: a stone door rises in the graveyard behind the hostel; open the iron gate, walk down the stairs, and (once you have the letter) put it on Ramu's bed",
        "",
        "Notes: names " + whereIs("names") + ", notebook " + whereIs("cipher") + ", postcard " + whereIs("postcard") + ", book note " + whereIs("bookNote") + ",",
        "cards " + whereIs("card1") + " + " + whereIs("card2") + ", stations " + whereIs("stations") + ", draft " + whereIs("draft") + ",",
        "room lists " + whereIs("k1") + " + " + whereIs("k2") + ", diary " + whereIs("d1") + " + " + whereIs("d2") + " + " + whereIs("d3") + "."
    ].join("\n");
}

if (typeof window !== "undefined") {

    window.hhSpoiler = () => { const t = spoilers(); console.log(t); return t; };
}