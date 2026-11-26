import * as THREE from
"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

import {
    M, U, newBuilder, bulb, plateTex, getPlayer, doll, canvasTexture, placeWeb
} from "./haunted.js";

import { addStation } from "./puzzles.js";

import { theCase } from "./gen.js";

import { inventory, addPickup } from "./inventory.js";

import { DIARY } from "./lore.js";

import { audio } from "./audio.js";

import { events } from "./events.js";

import { story } from "./story.js";


// ======================================================
// THE CELLAR  (secret underground room)
//
//   - a locked trapdoor in ONE dorm room (room 6, ground floor,
//     south side, second room from the left)
//   - the CELLAR KEY lies on the left staircase
//   - key opens the padlock, E opens the lid, E climbs down
//   - the trapdoor SLAMS SHUT behind you; a ladder climbs back up
//   - the lid closes again after you leave
//   - down there: an old abandoned storage room (shelves, crates, broken
//     furniture, tools, buckets, cobwebs) and an old diary
//   - THE 10th PUZZLE lives here: Ramu's little tin box (south-west corner).
//     Its 4-digit code = the chalk strokes on the 4 walls (north, east, south,
//     west). The note that explains it lies in a random room of the hostel.
//
// To change where things are, edit the numbers below.
// ======================================================

// the trapdoor (world position, inside the dorm room, ground floor)
const HATCH = { x: -3.5, z: 10.5 };

// the cellar sits right under that room
const FLOOR = -4;
const CX = -3.5;
const ZC = 11.0;
const HX = 2.7;            // half width  (x)
const HZ = 3.1;            // half length (z)

const X0 = CX - HX;
const X1 = CX + HX;
const Z0 = ZC - HZ;
const Z1 = ZC + HZ;

// where the key lies (left staircase, on a low step)
const KEY_POS = { x: -13.3, y: 0.66, z: 1.75 };

// is the trapdoor lid open right now? (never saved: it starts closed)
let lidOpen = false;


export function buildCellar(scene, collisionSystem, interaction) {

    buildHatch(scene, interaction);

    buildRoom(scene, collisionSystem, interaction);

    placeKey(scene, interaction);
}


// ======================================================
// THE TRAPDOOR (top side)
// ======================================================
function buildHatch(scene, interaction) {

    const g = new THREE.Group();

    g.position.set(HATCH.x, 0, HATCH.z);

    scene.add(g);

    const wood = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 1 });

    const iron = new THREE.MeshStandardMaterial({
        color: 0x25272a, roughness: 0.7, metalness: 0.4
    });

    const black = new THREE.MeshBasicMaterial({ color: 0x000000 });

    const frame = new THREE.Mesh(U.box, iron);

    frame.scale.set(1.12, 0.03, 1.12);

    frame.position.y = 0.016;

    g.add(frame);

    // the hole (shown when the lid is open)
    const pit = new THREE.Mesh(U.pln, black);

    pit.scale.set(0.98, 0.98, 1);

    pit.rotation.x = -Math.PI / 2;

    pit.position.y = 0.034;

    g.add(pit);

    // lid hinged on the north edge
    const pivot = new THREE.Group();

    pivot.position.set(0, 0.05, -0.49);

    g.add(pivot);

    const lid = new THREE.Mesh(U.box, wood);

    lid.scale.set(0.98, 0.06, 0.98);

    lid.position.z = 0.49;

    pivot.add(lid);

    for (const dx of [-0.25, 0.25]) {

        const band = new THREE.Mesh(U.box, iron);

        band.scale.set(0.07, 0.075, 0.99);

        band.position.set(dx, 0, 0.49);

        pivot.add(band);
    }

    const ring = new THREE.Mesh(U.box, iron);

    ring.scale.set(0.18, 0.05, 0.04);

    ring.position.set(0, 0.05, 0.12);

    pivot.add(ring);

    // rusty padlock on the south edge
    const lock = new THREE.Mesh(U.box, iron);

    lock.scale.set(0.12, 0.1, 0.07);

    lock.position.set(0, 0.1, 0.9);

    g.add(lock);

    // invisible E trigger
    const trig = new THREE.Mesh(
        U.box, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
    );

    trig.scale.set(1.15, 0.5, 1.15);

    trig.position.y = 0.25;

    trig.visible = false;

    g.add(trig);

    interaction.add(trig);

    const unlocked = () => inventory.flag("cellar_unlocked");

    const refresh = () => {

        pivot.rotation.x = lidOpen ? -1.75 : 0;

        pit.visible = lidOpen;

        lock.visible = !unlocked();
    };

    const setLid = (open, withSound) => {

        if (lidOpen === open) return;

        lidOpen = open;

        if (withSound) audio.door("room", HATCH.x, 0, HATCH.z, open);

        refresh();
    };

    refresh();

    inventory.resetHooks.push(() => { lidOpen = false; refresh(); });

    // the lid is closed by the cellar code after you pass through
    hatchApi.setLid = setLid;

    trig.userData.getPrompt = () => {

        if (lidOpen) return "Press E - Climb down";

        if (!unlocked()) {

            return inventory.has("cellar_key")
                ? "Press E - Unlock the trapdoor"
                : "Press E - Try the trapdoor";
        }

        return "Press E - Open the trapdoor";
    };

    trig.userData.interact = () => {

        if (lidOpen) {

            const p = getPlayer();

            if (!p) return;

            audio.ladder();

            events.emit("cellar");

            p.startPath([
                { x: HATCH.x, y: 0.7, z: HATCH.z, t: 0.5 },
                { x: HATCH.x, y: FLOOR + 1.7, z: HATCH.z, t: 2.2 }
            ], 0);

            // ...and the lid slams shut behind you
            setTimeout(() => {

                setLid(false, true);

                inventory.say("The trapdoor slams shut above you.", 3.5);
            }, 3300);

            return;
        }

        if (!unlocked()) {

            if (inventory.has("cellar_key")) {

                inventory.remove("cellar_key");

                inventory.setFlag("cellar_unlocked");

                inventory.say("The key turns. The old padlock falls open.");
            }
            else {

                inventory.say(
                    "Locked. The padlock is old and rusted - " +
                    "there must be a key somewhere."
                );
            }

            audio.doorLocked();

            refresh();

            return;
        }

        setLid(true, true);
    };
}

const hatchApi = { setLid: () => {} };


// ======================================================
// THE ROOM UNDERGROUND
// ======================================================
function buildRoom(scene, collisionSystem, interaction) {

    const ctx = {
        scene, cs: collisionSystem, floorNumber: 1,
        floorHeight: FLOOR, interaction
    };

    // local coordinates: (0, 0) is the middle of the cellar
    const R = newBuilder(ctx, CX, FLOOR, ZC);

    const m = M();

    const stone = new THREE.MeshStandardMaterial({ color: 0x33362f, roughness: 1 });

    const floorM = new THREE.MeshStandardMaterial({ color: 0x1d1b19, roughness: 1 });

    const wood = new THREE.MeshStandardMaterial({ color: 0x3e2a1a, roughness: 1 });

    const iron = new THREE.MeshStandardMaterial({
        color: 0x2a2c2f, roughness: 0.7, metalness: 0.4
    });

    const glass = new THREE.MeshStandardMaterial({
        color: 0x4a6a4a, roughness: 0.3, transparent: true, opacity: 0.7
    });

    const wax = new THREE.MeshStandardMaterial({ color: 0xcfc6a8, roughness: 1 });

    const flame = new THREE.MeshBasicMaterial({ color: 0xff8a2a });

    const bone = new THREE.MeshStandardMaterial({ color: 0xcfc8b0, roughness: 0.9 });

    const cloth = new THREE.MeshStandardMaterial({ color: 0x3a1c1c, roughness: 1 });

    const W = HX * 2 + 0.6;

    const D = HZ * 2 + 0.6;

    // ---- walls, ceiling, floor ----
    const wall = (w, d, x, z) => {

        R.box(stone, w, 3.7, d, x, 0, z);

        R.collider(w, 3.7, d, x, 0, z);
    };

    wall(W, 0.3, 0, -HZ - 0.15);

    wall(W, 0.3, 0, HZ + 0.15);

    wall(0.3, D, -HX - 0.15, 0);

    wall(0.3, D, HX + 0.15, 0);

    R.box(stone, W, 0.3, D, 0, 3.65, 0);

    R.box(floorM, HX * 2, 0.1, HZ * 2, 0, -0.1, 0);

    // you can stand on the cellar floor
    collisionSystem.platforms.push({
        x0: X0, x1: X1, z0: Z0, z1: Z1, y: FLOOR
    });

    // ======================================================
    // AN OLD ABANDONED STORAGE ROOM
    //   Everything stands on a tidy grid along the walls, so the middle of the room
    //   (around the ladder) stays free for the player and the ghost to walk.
    //   local x: -2.7 .. 2.7   local z: -3.1 .. 3.1   ladder at (0, -0.5)
    // ======================================================
    const rust = new THREE.MeshStandardMaterial({ color: 0x5b3a2a, roughness: 0.85, metalness: 0.5 });
    const galv = new THREE.MeshStandardMaterial({ color: 0x6b6e6b, roughness: 0.6, metalness: 0.6 });
    const card = new THREE.MeshStandardMaterial({ color: 0x7a6548, roughness: 1 });
    const darkWood = new THREE.MeshStandardMaterial({ color: 0x2e2015, roughness: 1 });
    const sack = new THREE.MeshStandardMaterial({ color: 0x8a7a58, roughness: 1 });
    const paintCan = new THREE.MeshStandardMaterial({ color: 0x6a3a30, roughness: 0.7, metalness: 0.4 });

    // ---- rusty metal shelves with jars, cans and old tools (west wall) ----
    for (const sz of [-2.0, -0.1]) {

        const sx = -HX + 0.32;

        for (const py of [0.4, 1.0, 1.6]) {

            R.box(rust, 0.5, 0.04, 1.7, sx, py, sz);
        }

        for (const dz of [-0.83, 0.83]) {

            for (const dx of [-0.23, 0.23]) {

                R.box(rust, 0.05, 1.9, 0.05, sx + dx, 0, sz + dz);
            }
        }

        R.collider(0.55, 1.9, 1.75, sx, 0, sz);
    }

    // first shelf: jars on top, paint cans in the middle, a bucket at the bottom
    for (let i = 0; i < 4; i++) {

        R.cyl(glass, 0.15, 0.22, -HX + 0.32, 1.04, -2.7 + i * 0.4);

        R.cyl(paintCan, 0.17, 0.2, -HX + 0.32, 1.64, -2.7 + i * 0.4);
    }

    R.cyl(galv, 0.34, 0.3, -HX + 0.32, 0.04, -1.6);

    // second shelf: a hammer, a saw and a coil of rope, dusty containers
    R.box(darkWood, 0.04, 0.04, 0.32, -HX + 0.32, 0.44, -0.6);

    R.box(rust, 0.14, 0.06, 0.06, -HX + 0.32, 0.5, -0.45);

    R.box(galv, 0.02, 0.1, 0.55, -HX + 0.3, 1.04, 0.2, { rz: 0.1 });

    R.cyl(sack, 0.3, 0.12, -HX + 0.32, 1.64, 0.1);

    for (let i = 0; i < 3; i++) {

        R.box(card, 0.22, 0.2, 0.22, -HX + 0.32, 1.04, -0.65 + i * 0.3, { ry: i * 0.2 });
    }

    // ---- wooden crates stacked in the north-east corner ----
    R.box(wood, 0.9, 0.8, 0.9, HX - 0.6, 0, -HZ + 0.6);

    R.box(wood, 0.8, 0.7, 0.8, HX - 1.6, 0, -HZ + 0.55, { ry: 0.3 });

    R.box(wood, 0.7, 0.6, 0.7, HX - 0.65, 0.8, -HZ + 0.6, { ry: -0.2 });

    R.collider(0.95, 1.5, 0.95, HX - 0.6, 0, -HZ + 0.6);

    R.collider(0.85, 0.7, 0.85, HX - 1.6, 0, -HZ + 0.55);

    // ---- a broken cupboard against the north wall (one door hangs off) ----
    const kx = -0.9, kz = -HZ + 0.32;

    R.box(darkWood, 0.05, 1.8, 0.5, kx - 0.5, 0, kz);

    R.box(darkWood, 0.05, 1.8, 0.5, kx + 0.5, 0, kz);

    R.box(darkWood, 1.05, 0.05, 0.5, kx, 1.8, kz);

    R.box(darkWood, 1.05, 0.04, 0.46, kx, 0.9, kz);

    R.box(darkWood, 1.0, 1.8, 0.03, kx, 0, kz - 0.23);

    R.box(wood, 0.48, 1.7, 0.03, kx + 0.26, 0.05, kz + 0.25);                   // door still in place

    R.box(wood, 0.48, 1.6, 0.03, kx - 0.55, 0.05, kz + 0.45, { ry: 1.1 });       // door hanging open

    R.collider(1.1, 1.8, 0.55, kx, 0, kz);

    // ---- a wrecked wardrobe against the east wall ----
    const wx = HX - 0.34, wz = 1.1;

    R.box(darkWood, 0.6, 0.06, 1.2, wx, 0, wz);

    R.box(darkWood, 0.6, 1.9, 0.05, wx, 0, wz - 0.58);

    R.box(darkWood, 0.6, 1.9, 0.05, wx, 0, wz + 0.58);

    R.box(darkWood, 0.04, 1.9, 1.2, wx + 0.28, 0, wz);

    R.box(darkWood, 0.6, 0.05, 1.2, wx, 1.9, wz);

    R.box(wood, 0.03, 1.5, 0.55, wx - 0.3, 0.2, wz + 0.8, { ry: 0.5 });           // door fallen forward

    R.collider(0.65, 1.9, 1.25, wx, 0, wz);

    // ---- damaged chairs (east wall, between the crates and the wardrobe) ----
    const brokenChair = (x, z, ry) => {

        R.box(wood, 0.42, 0.04, 0.42, x, 0.42, z, { ry, rz: 0.12 });

        R.box(wood, 0.42, 0.5, 0.04, x, 0.46, z - 0.2, { ry, rz: 0.3 });

        for (const [dx, dz] of [[-0.18, -0.18], [0.18, -0.18], [0.18, 0.18]]) {

            R.box(wood, 0.04, 0.42, 0.04, x + dx, 0, z + dz, { ry });
        }
    };

    brokenChair(HX - 0.45, -0.85, 1.4);

    R.collider(0.5, 0.9, 0.5, HX - 0.45, 0, -0.85);

    R.box(wood, 0.42, 0.04, 0.42, HX - 0.5, 0.2, -1.5, { ry: 0.3, rz: 1.45 });     // one on its side

    R.box(wood, 0.04, 0.45, 0.42, HX - 0.4, 0.05, -1.5, { ry: 0.3 });

    R.collider(0.5, 0.45, 0.5, HX - 0.5, 0, -1.5);

    // ---- table with the old diary (south-east) ----
    const tx = 1.1;

    const tz = 2.3;

    R.box(wood, 1.5, 0.06, 0.8, tx, 0.75, tz);

    for (const dx of [-0.65, 0.65]) {

        for (const dz of [-0.3, 0.3]) {

            R.box(wood, 0.06, 0.75, 0.06, tx + dx, 0, tz + dz);
        }
    }

    R.collider(1.5, 0.85, 0.8, tx, 0, tz);

    // an unlit old lantern and a jar on the table
    R.cyl(galv, 0.12, 0.2, tx + 0.5, 0.81, tz - 0.15);

    R.cyl(glass, 0.12, 0.16, tx + 0.15, 0.81, tz - 0.2);

    const diary = R._m(
        U.box,
        new THREE.MeshStandardMaterial({ color: 0x5a2a1e, roughness: 1 }),
        0.24, 0.04, 0.32, tx - 0.1, 0.84, tz + 0.15,
        { ry: 0.4, keep: true }
    );

    addReadablePickup(interaction, R.group, diary, tx - 0.1, 0.9, tz + 0.15);

    // ---- buckets in the south-east corner ----
    R.cyl(galv, 0.34, 0.3, HX - 0.3, 0, HZ - 0.3);

    R.cyl(galv, 0.34, 0.3, HX - 0.3, 0, HZ - 0.72);

    R.cyl(galv, 0.3, 0.26, HX - 0.3, 0.3, HZ - 0.3);

    R.collider(0.4, 0.55, 1.0, HX - 0.3, 0, HZ - 0.5);

    // ---- cardboard boxes and sacks along the south wall ----
    R.box(card, 0.6, 0.45, 0.5, -0.9, 0, HZ - 0.4, { ry: 0.08 });

    R.box(card, 0.5, 0.4, 0.45, -0.9, 0.45, HZ - 0.4, { ry: -0.15 });

    R.collider(0.65, 0.9, 0.55, -0.9, 0, HZ - 0.4);

    R.box(sack, 0.5, 0.35, 0.35, -0.2, 0, HZ - 0.3, { ry: 0.2 });

    R.collider(0.55, 0.35, 0.4, -0.2, 0, HZ - 0.3);

    // a pegboard with old tools (south wall)
    R.box(wood, 1.0, 0.7, 0.03, -1.0, 1.1, HZ - 0.03);

    R.box(galv, 0.5, 0.04, 0.02, -1.2, 1.55, HZ - 0.07, { rz: 0.1 });     // saw

    R.box(darkWood, 0.04, 0.3, 0.02, -0.8, 1.25, HZ - 0.07);             // hammer handle

    R.box(rust, 0.14, 0.06, 0.03, -0.8, 1.55, HZ - 0.07);                 // hammer head

    R.box(rust, 0.04, 0.35, 0.02, -1.0, 1.15, HZ - 0.07);                 // wrench

    // a broom and a mop leaning in the north-west corner
    R.box(darkWood, 0.03, 1.5, 0.03, -HX + 0.12, 0, -HZ + 0.12, { rz: 0.12 });

    R.box(darkWood, 0.03, 1.5, 0.03, -HX + 0.22, 0, -HZ + 0.1, { rz: 0.08 });

    R.box(sack, 0.14, 0.2, 0.08, -HX + 0.25, 0, -HZ + 0.1);

    // old planks and a rolled tarp lying on the floor (no collision, you step over them)
    R.box(wood, 1.1, 0.04, 0.12, 0.9, 0.0, -2.0, { ry: 0.2 });

    R.box(wood, 0.9, 0.04, 0.12, 0.7, 0.04, -1.9, { ry: -0.1 });

    R.box(sack, 0.12, 0.12, 0.9, -1.8, 0.0, -1.0, { ry: 0.6 });

    // cobwebs in the corners and over the shelves
    placeWeb(R, -HX + 0.02, 3.2, -HZ + 0.9, 1.6, Math.PI / 2);

    placeWeb(R, HX - 0.02, 3.2, -HZ + 1.0, 1.5, -Math.PI / 2);

    placeWeb(R, 0.2, 3.3, -HZ + 0.02, 1.7, 0);

    placeWeb(R, 1.5, 3.3, HZ - 0.02, 1.5, Math.PI);

    placeWeb(R, -HX + 0.02, 3.2, 1.9, 1.4, Math.PI / 2);

    placeWeb(R, HX - 0.02, 2.4, 2.3, 1.2, -Math.PI / 2);

    // ---- the ladder hanging from the trapdoor ----
    const lx = HATCH.x - CX;

    const lz = HATCH.z - ZC;

    for (const dx of [-0.25, 0.25]) {

        R.box(iron, 0.05, 3.7, 0.05, lx + dx, 0, lz);
    }

    for (let i = 0; i < 12; i++) {

        R.box(iron, 0.5, 0.035, 0.035, lx, 0.3 + i * 0.3, lz);
    }

    // ---- THE 10th PUZZLE: chalk strokes on the four walls + Ramu's tin box ----
    const paintTally = (g, w, h, n, letter) => {

        g.clearRect(0, 0, w, h);

        g.fillStyle = "rgba(20,18,16,0.55)"; g.fillRect(0, 0, w, h);

        g.strokeStyle = "rgba(235,230,215,0.92)"; g.lineWidth = 6; g.lineCap = "round";

        const bundles = Math.ceil(n / 5);

        for (let b = 0; b < bundles; b++) {

            const left = Math.min(5, n - b * 5), x0 = 34 + (b % 2) * 100, y0 = 52 + Math.floor(b / 2) * 80;

            for (let k = 0; k < Math.min(4, left); k++) { g.beginPath(); g.moveTo(x0 + k * 16, y0); g.lineTo(x0 + k * 16 + (Math.random() * 3 - 1.5), y0 + 54); g.stroke(); }

            if (left === 5) { g.beginPath(); g.moveTo(x0 - 10, y0 + 46); g.lineTo(x0 + 64, y0 + 6); g.stroke(); }
        }

        g.fillStyle = "rgba(255,200,120,0.9)"; g.font = "bold 30px Georgia"; g.fillText(letter, w - 40, 36);
    };

    const walls = [["N", 0, -HZ + 0.035, 0, -1.0], ["E", HX - 0.035, 0, -Math.PI / 2, 1.8], ["S", 0, HZ - 0.035, Math.PI, 1.6], ["W", -HX + 0.035, 0, Math.PI / 2, -1.2]];

    const tallies = [];

    walls.forEach(([letter, wx, wz, ry, along], i) => {

        const tex = canvasTexture(256, 192, (g, w, h) => paintTally(g, w, h, theCase().cellar.tally[i], letter));

        tallies.push({ tex, letter, i });

        const x = letter === "N" || letter === "S" ? along : wx;

        const z = letter === "E" || letter === "W" ? along : wz;

        R.pln(new THREE.MeshBasicMaterial({ map: tex, color: 0xb8b0a0 }), 1.15, 0.86, x, 2.75, z, { ry });
    });

    // a new game = new numbers: paint the walls again
    inventory.resetHooks.push(() => {

        for (const t of tallies) {

            const cv = t.tex.image;

            paintTally(cv.getContext("2d"), cv.width, cv.height, theCase().cellar.tally[t.i], t.letter);

            t.tex.needsUpdate = true;
        }
    });

    // the tin box (south-west corner): a lid that springs open when it is solved
    const tinMat = new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.55, metalness: 0.6 });

    const tinX = -HX + 0.65, tinZ = HZ - 0.65;

    R.box(tinMat, 0.6, 0.26, 0.4, tinX, 0.0, tinZ);

    R.collider(0.65, 0.3, 0.45, tinX, 0, tinZ);

    R.box(iron, 0.08, 0.06, 0.02, tinX, 0.2, tinZ - 0.21);

    const lidPivot = new THREE.Group();

    lidPivot.position.set(tinX, 0.26, tinZ + 0.2);

    const lid = new THREE.Mesh(U.box, tinMat);

    lid.scale.set(0.62, 0.04, 0.42);

    lid.position.set(0, 0.02, -0.2);

    lidPivot.add(lid);

    R.group.add(lidPivot);

    const syncLid = () => { lidPivot.rotation.x = story.solved("cellar") ? 1.9 : 0; };

    syncLid();

    inventory.resetHooks.push(syncLid);

    events.on("puzzle-solved", (id) => { if (id === "cellar") syncLid(); });

    addStation(interaction, R.group, { id: "cellar", label: "Open Ramu's tin box", x: tinX, y: 0.3, z: tinZ, sx: 1.1, sy: 0.9, sz: 1.0 });

    // ---- one weak bulb that flickers ----
    bulb(R, 0, 0.2, true, "U", { y: 3.0, top: 3.65 });

    R.finish();

    // ---- climb back up ----
    const up = new THREE.Mesh(
        U.box, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
    );

    up.scale.set(1.2, 3.6, 1.2);

    up.position.set(lx, 1.8, lz);

    up.visible = false;

    R.group.add(up);

    interaction.add(up);

    up.userData.getPrompt = () => "Press E - Climb up";

    up.userData.interact = () => {

        const p = getPlayer();

        if (!p) return;

        // the lid lifts for you, then falls shut again behind you
        hatchApi.setLid(true, true);

        audio.ladder();

        p.startPath([
            { x: HATCH.x, y: 0.9, z: HATCH.z, t: 2.2 },
            { x: HATCH.x, y: 1.7, z: HATCH.z + 1.2, t: 0.8 }
        ], 0);

        setTimeout(() => hatchApi.setLid(false, true), 5200);
    };
}

// the old diary: read it, then keep it or put it back
import { addReadable } from "./inventory.js";

function addReadablePickup(interaction, parent, mesh, x, y, z) {

    addReadable(interaction, parent, {
        id: "old_diary", title: DIARY.title, text: DIARY.text, kind: "book",
        mesh, x, y, z, size: 0.6
    });
}


// ======================================================
// THE CELLAR KEY
//
// It is hidden somewhere different in every new game:
//   - on a step of the left staircase,
//   - on the reception desk,
//   - or inside the trunk of one of the 24 dorm rooms (the trunk code
//     lives in inventory.js: addContainer).
// The place is picked in inventory.js (KEY_SPOTS).
// ======================================================
function makeKeyMesh() {

    const g = new THREE.Group();

    const brass = new THREE.MeshStandardMaterial({
        color: 0xb08d3a, roughness: 0.4, metalness: 0.6,
        emissive: 0x3a2a08
    });

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.011, 8, 16), brass);

    ring.rotation.x = Math.PI / 2;

    ring.position.x = -0.1;

    g.add(ring);

    const shaft = new THREE.Mesh(U.box, brass);

    shaft.scale.set(0.16, 0.016, 0.016);

    shaft.position.set(0.02, 0, 0);

    g.add(shaft);

    for (const dx of [0.07, 0.1]) {

        const tooth = new THREE.Mesh(U.box, brass);

        tooth.scale.set(0.014, 0.016, 0.04);

        tooth.position.set(dx, 0, 0.02);

        g.add(tooth);
    }

    g.scale.setScalar(1.7);        // a bit bigger so it can be spotted

    return g;
}

function placeKey(scene, interaction) {

    const spots = [
        { spot: "stairs", pos: KEY_POS, ry: 0.6 },
        { spot: "reception", pos: { x: 13.6, y: 1.035, z: -2.2 }, ry: 0.3 },
        // on the seat of the upright chair on the terrace
        { spot: "terrace", pos: { x: 4.0, y: 12.5, z: 8.0 }, ry: 0.4 },
        // on top of the terrace room, by the low wall
        { spot: "roof", pos: { x: -3.3, y: 15.5, z: -8.3 }, ry: 1.0 }
    ];

    for (const s of spots) {

        const g = makeKeyMesh();

        g.position.set(s.pos.x, s.pos.y, s.pos.z);

        g.rotation.y = s.ry;

        scene.add(g);

        addPickup(interaction, scene, {
            id: "cellar_key", mesh: g,
            x: s.pos.x, y: s.pos.y + 0.1, z: s.pos.z, size: 0.7,
            active: () => inventory.keyAt(s.spot)
        });
    }
}