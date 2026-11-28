// ======================================================
// ALL THE WORDS OF THE STORY AND THE PUZZLES
//
//   (the notes in the rooms are in gen.js - they change every game)
//   CLUES    the 10 pages you earn by solving a puzzle
//   STORY / STORY3 / STORY4   what is shown when chapter 1 / 2 / 3 ends
//   LETTER   Ramu's letter (the ending)
//
// Edit the texts here; nothing else needs to change.
// ======================================================

// (the notes that lie in the rooms are made fresh for every game: see gen.js)

// the warden's torn page on the reception desk
export const RECEPTION_NOTE = {
    id: "pz_warden_note",
    title: "Warden's private note (torn)",
    text: "My drawer opens with four numbers.\n\nThe first three are the number of the room where Ramu died. The last one is the number of names crossed out on his desk, in that same room.\n\nI never had the heart to scrub the names off."
};

// ------------------------------------------------------
// WHAT YOU GET FOR SOLVING A PUZZLE   (10 clues)
// ------------------------------------------------------
export const CLUES = {

    drawer: {
        title: "Incident report",
        text: "HEAVEN HOSTEL - INCIDENT REPORT (from the warden's drawer)\n\n21 June. Resident RAMU K., age 19, of Kothapalli village.\nFound in the morning in ROOM 204, where it all began. He had taken his own life during the night.\nThe boys on his floor said nothing. The warden's name is on this report, and so is the shame.\n\nTwice he had asked to be moved to another hostel. Twice the request was refused. 'Boys will be boys.'\n\nFamily not yet informed. File closed.\n\nIn the margin, in the warden's own hand: 'Same as the other matter. Behind the building, by the old cross. Nobody is to dig there.'"
    },
    cipher: {
        title: "Ramu's diary",
        text: "RAMU'S DIARY (from the trunk in Room 204)\n\nWeek 1.  The city is loud. The food is good. Amma, I will make you proud.\n\nWeek 2.  They laugh at the way I speak, the way I look, the clothes my mother stitched. It follows me down every corridor. When the nights are loud I close my eyes and think of one word, the word I locked my trunk with: @WORD@.\n\nWeek 3.  It is worse. They hide my books. They knock on my door at night and run. When I came to the mess hall, the whole room went quiet and then laughed. I stopped eating there.\n\nThe only place that still feels like mine is the terrace. The phone catches a signal up there. I call Amma and say 'all is well'.\n\nTonight they locked the terrace door."
    },
    book: {
        title: "Ramu's report card",
        text: "The bookcase shudders. A hollow behind the books. Inside: a school report card, folded small.\n\nRAMU K.  -  Class rank: FIRST.\nTeacher's note: 'The first in his village to reach a city college. Do not let him down.'\n\nOn the back, in pencil:\n'I must not fail. Amma sold her bangles for my fees.'"
    },
    fuse: {
        title: "The terrace photograph",
        text: "The fuse box hums. For a moment the dim bulb burns bright and you see what is taped inside the terrace door: a photograph.\n\nA thin boy in a village-stitched shirt, alone on the roof at night, holding a phone up to the stars. On the back, in his handwriting:\n\n\"This is where I stand when I tell Amma I am fine.\"\n\nA second, smaller line: \"From here I can see the old graveyard behind the hostel. Last winter the warden and the caretaker carried something long out there at night. I never told anyone.\"\n\nBelow it, in other handwriting, someone has scrawled: \"LOCK HIM OUT.\"\n\nStuck to the photo is a tag: \"Back stairs to the roof - key left in @GATEKEY@.\""
    },
    radio: {
        title: "The voice on the radio",
        text: "At @FREQ@ the static clears. Under it, a boy's voice, very faint, speaking to someone who is not there:\n\n\"Amma... it's me. I am fine. The food is good here. Don't worry about the money.\n\nTell Nanna I will fix the roof when I come home for Dasara.\n\nKothapalli... the big tamarind tree by the bus stop... I can see it when I close my eyes.\"\n\nThen only static."
    },
    keys: {
        title: "Gopal's confession",
        text: "From Gopal's room, behind the key board (Room @ROOM@):\n\n\"I never laughed, but I never stopped them either. That is the same thing.\n\nThe night before, Ramu gave me a promise to keep: 'If something happens to me, send my letter to Amma.' I said yes. Then I was too frightened of the others to ask where he put it.\n\nThe next morning I packed and left. I have not slept since.\n\nHe said he hid it somewhere only a lonely boy would think of: a place where he used to sit by himself and watch the gate.\n\nOne more thing, since I am confessing. Everyone here knew not to walk behind the building after dark. The trustees' inspector came to hear Ramu's complaint. He walked in through the front gate, and nobody saw him walk out. That night there was a shovel leaning on the back wall.\n\n- Gopal\""
    },
    rat: {
        title: "The unposted envelope",
        text: "The rat snatches the cheese and drags it into the hole. A loose brick falls out of the wall. Behind it: a torn envelope.\n\nAddressed in a boy's hand: 'Amma and Nanna, Kothapalli village, by the big tamarind tree.'\nIt was never posted. The stamp is still stuck on.\n\nThe envelope is empty. Whatever he wrote, he did not send it.\nSo the letter is still somewhere in this place."
    },
    lever: {
        title: "The village shirt",
        text: "The handle fits. You pull. A panel in the wall slides open. Inside: a neatly folded shirt, hand-stitched, and a note pinned to it:\n\n\"Amma stitched this shirt. When I feel alone I wear it and think of home.\n\nIf I am gone, give it back to her, with my letter.\n\nI hid the letter in the place where I can watch the gate.\""
    },
    cellar: {
        title: "The tin box",
        text: "The wheels line up. The lid of the little tin box springs open.\n\nInside, wrapped in a page torn from a school notebook, lies ONE thin glass bangle. The page says, in a child's careful handwriting:\n\n\"Amma's bangle. I bought it back with my tea money. The first one.\nTwenty-nine more to go. Then she will wear them all again.\"\n\nUnder the bangle, a coin, folded in a tiny paper boat. He saved for months. He never told anyone.\n\nThere is still only the last candle left, up on the terrace."
    },
    candles: {
        title: "Ramu's last wish",
        text: "The seventh register slides out and a drawer pops open in the cabinet. Inside: an old rusty blade, and a folded page in Ramu's hand.\n\n\"If you are reading this, please forgive what I did. I only wish somebody had asked me how I was.\n\nI have one wish left.\nI wrote a letter to Amma and Nanna. I hid it where I used to sit alone and watch the gate - the swing under the dead tree. I stitched it inside the seat so that nobody would find it and laugh.\n\nPlease take it to Kothapalli. If they read it, I can rest.\n\n- Ramu\"\n\n(You take the blade. The swing is in the yard behind the hostel.)"
    }
};

// ------------------------------------------------------
// CHAPTER 1 ENDS: THE STORY
// ------------------------------------------------------
export const STORY = [
    { img: "story_village.jpg", title: "RAMU", text: "RAMU.\n\nA boy from Kothapalli, a small village.\nThe first in his family to study in the city.\nHis mother stitched his shirts. His father sold a cow for his fees." },

    { img: "story_arrive.jpg", title: "JUNE", text: "He came to Heaven Hostel in June.\n\nThe first week was quiet. Then the others noticed how he spoke, how he looked, what he wore. In the second week, one boy laughed. The next day, another." },

    { img: "story_laugh.jpg", title: "THE LAUGHTER", text: "By the third week the whole hostel had joined in.\n\nThey gave him a name. They hid his books. They locked him out of the only place where he could call home.\n\nHe asked the warden twice to be moved. Twice he was told: 'Boys will be boys.'" },

    { img: "story_night.jpg", title: "ROOM 204", text: "On the night of the 21st of June, Ramu could bear it no more. He died in Room 204 - the room where it all started.\n\nNobody told his family the reason. Nobody went to the village." },

    { img: "story_ghost_walk.jpg", title: "THE CRYING", text: "After that, the crying began.\n\nA week later, boys started to go missing. One saw a thin figure in the corridor. Within a month the hostel was empty.\n\nHe is not here to hurt anyone.\nHe is here because something he promised his mother was never finished." },

    { img: "story_chapter2.jpg", title: "CHAPTER 2", text: "You have learned who he was.\n\nNow find out what the hostel still remembers.",
      fx: ["flicker", "eyes", "fog"] }

];

// ------------------------------------------------------
// CHAPTER 2 ENDS: THE LAUGHTER
// ------------------------------------------------------
export const STORY3 = [
    // (v26) the secrets of the hostel, in the order you told them
    { img: "story_door.jpg", title: "A CHRISTIAN HOSTEL", fx: ["flicker", "fog", "dust"],
      text: "Heaven Hostel was a Christian hostel.\n\nRamu was a Hindu. But there was no other hostel near his college, so this was the only roof he had." },

    { img: "story_room.jpg", title: "RAMU'S SECRET ROOM", fx: ["flicker", "dust"],
      text: "After the hostel had emptied, Ramu built a secret room to keep his things.\n\nIt could be anywhere inside the gate." },

    { img: "story_night.jpg", title: "THE PRIEST", fx: ["flicker", "dust"],
      text: "Because Ramu was a Hindu, the owner of Heaven Hostel called a Hindu priest.\n\nThe priest tied powerful sacred threads, lemons and chillies on the door, with every rite he knew, to stop the ghost from coming out of the hostel." },

    { img: "story_room.jpg", title: "THE TRUNKS", fx: ["flicker", "dust"],
      text: "The old trunks in the rooms are coloured and neat, even now.\n\nThe boys loved them very much, and they kept them that way." },

    { img: "story_ghost_walk.jpg", title: "THE MISSING", fx: ["eyes", "fog"],
      text: "The students who went missing were found buried in the ground at the back of the hostel.\n\nSo the owner made a graveyard there, and set up the old cross." },

    { img: "story_village.jpg", title: "EMPTY", fx: ["fog", "dust"],
      text: "From the day the students went missing, everyone left. The people, the shops, the houses - they all moved away.\n\nOutside the hostel and outside the gate, there is nothing now." },

    { img: "story_laugh.jpg", title: "THE HOSTEL REMEMBERS", fx: ["flicker", "fog", "dust"],
      card: { kind: "news", head: "Hostel warden: 'Just boys being boys'", sub: "Parents ask why a complaint was never filed.", red: "Two requests to change hostels. Both refused.", side: "r" },
      text: "The radio still plays what the walls remember.\n\nEvery night, at the same hour, the laughter."},

    { img: "story_door.jpg", fx: ["flash", "blood", "fog"],
      text: "They locked him out of the only warm place he had.\n\nThey took his keys. They took his books. They took his name, and gave him a worse one." },

    { img: "story_night.jpg", fx: ["eyes", "flicker", "dust"],
      text: "He never shouted. He never fought back.\n\nHe sat on the terrace at night, because it was the only place with signal, and said to his mother:\n\n'Amma, I am fine.'" },

    { img: "story_gate.jpg", title: "AN OLDER SECRET", fx: ["fog", "dust", "flicker"],
      text: "Heaven Hostel kept a secret older than Ramu.\n\nYears before him, a man came through the front gate to ask about the complaints. He was never seen leaving.\n\nThey say the warden buried him behind the building, in the old graveyard, under a cross nobody tends." },

    { img: "story_chapter2.jpg", title: "CHAPTER 3", fx: ["flicker", "eyes", "flash"],
      text: "You know who laughed.\nYou know who did not stop them.\n\nNow learn what he promised." }
];

// ------------------------------------------------------
// CHAPTER 3 ENDS: THE PROMISE
// ------------------------------------------------------
export const STORY4 = [
    { img: "story_village.jpg", title: "HIS PROMISE", fx: ["dust", "zoom", "fog"],
      card: { kind: "polaroid", img: "story_boy.jpg", caption: "Ramu, with his mother", side: "l" },
      text: "Behind the walls: a tin box. A rat who only wanted to eat. A lever that never moved.\n\nAnd a single glass bangle." },

    { img: "story_room.jpg", fx: ["flicker", "dust", "shake"],
      text: "His mother had sold her bangles for his fees.\n\nHe saved his tea money for months. One bangle. Then twenty-nine more to go.\n\nHe never finished." },

    { img: "story_door.jpg", title: "BEHIND THE HOSTEL", fx: ["dust", "fog", "flicker"],
      text: "As the last clue falls into place, the ground behind the hostel trembles.\n\nSomething that was buried for years under the old graveyard has opened.\n\nThe air that rises from it smells of dry earth, and of something kind." },

    { img: "story_wish.jpg", title: "THE FINAL CHAPTER", fx: ["flicker", "eyes", "flash", "dust"],
      text: "Only one thing is left.\n\nSeven registers on the owner's shelf, for the seven boys who laughed.\nPull them out in the order the diary says." }
];

export const LETTER = {
    title: "Ramu's letter",
    text: "Amma, Nanna,\n\nI am writing this by the light of the terrace bulb. Forgive me for not coming home for Dasara.\n\nI told you the food was good. It was not, but you needed to hear it. I told you I had friends. I wanted it to be true.\n\nPlease do not blame yourselves. You did everything right. You gave me a name I was proud of, and a shirt your hands made.\n\nIf you ever see a boy who is alone and quiet, sit beside him. That is all I wanted.\n\nTell the tamarind tree I miss it.\n\nYour son,\nRamu"
};

export const ENDING = [
    { img: "story_room.jpg", text: "You lay the letter on the narrow bed, on top of the shirt his mother stitched.\n\nThe bulb stops flickering. For the first time, the little room is quiet." },
    { img: "story_boy.jpg", text: "A thin boy sits up on the edge of the bed. He is not angry. He is not frightening.\nHe reads the first line, and his shoulders, tight for so many years, finally relax.\n\n'Thank you,' he says. 'Someone asked.'" },
    { img: "story_freed.jpg", text: "The walls of the room fade like breath on glass.\nYou are standing in the mess hall. The front door stands open, and for the first time since you came in, the hostel lets you go.\n\nBehind you, in a window on the second floor, a thin figure lifts a hand. Then the window is only a window." },
    { img: "story_village.jpg", title: "THE END", text: "Some days later, a bus stops at Kothapalli.\nUnder the tamarind tree, a woman opens a letter.\n\nTHE END\n\nThank you for playing Heaven Hostel." }
];