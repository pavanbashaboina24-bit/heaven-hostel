import * as THREE from
"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

import {
M, U, newBuilder, bulb, plateTex, getPlayer, doll, canvasTexture, placeWeb, blob, crack, applyBoxUV, getDoorMaterial, registerDoor, hideSpot
} from "./haunted.js";

import { addStation } from "./puzzles.js";

import { theCase } from "./gen.js";

import { inventory, addPickup } from "./inventory.js";

import { DIARY } from "./lore.js";

import { audio } from "./audio.js";

import { events } from "./events.js";

import { story } from "./story.js";
import { HATCH, HOLE, FLOOR, STEP, STEPS_X1, TUNNEL, JUNC, DOOR_A, DOOR_B, ROOM_A, ROOM_B, CORR, LINK, stepsY } from "./cellarlayout.js";
import { DZ } from "./layout.js";


// ======================================================
// THE CELLAR  (secret underground room)
//
//   - a locked trapdoor in ONE dorm room (room 6, ground floor,
//     south side, second room from the left)
//   - the CELLAR KEY lies on the left staircase
//   - key opens the padlock, E opens the lid, E walks you down (v51: 20 stone steps, then a straight tunnel)
//   - the tunnel ends in a JUNCTION room with TWO DOORS: east = the puzzle room (chalk strokes, diary),
//     south = the box room (Ramu's tin box).  All the numbers are in cellarlayout.js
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
// (HATCH, FLOOR and the rooms are in cellarlayout.js)

// the cellar sits right under that room

const CX = ROOM_A.cx;
const ZC = ROOM_A.cz;
const HX = ROOM_A.hx;      // half width  (x)
const HZ = ROOM_A.hz;      // half length (z)

const X0 = CX - HX;
const X1 = CX + HX;
const Z0 = ZC - HZ;
const Z1 = ZC + HZ;

// where the key lies (left staircase, on a low step)
const KEY_POS = { x: -13.3, y: 0.66, z: 1.75 };

// is the trapdoor lid open right now? (never saved: it starts closed)
let lidOpen = false;


export function buildCellar(scene, collisionSystem, interaction) {

    buildHatch(scene, collisionSystem, interaction);

    buildRoom(scene, collisionSystem, interaction);

    placeKey(scene, interaction);
}


// ======================================================
// THE TRAPDOOR (top side)
// ======================================================
function buildHatch(scene, collisionSystem, interaction) {
    const cs = collisionSystem;
    const wood = new THREE.MeshStandardMaterial({ color: 0x4a3524, roughness: 1 });
    const wood2 = new THREE.MeshStandardMaterial({ color: 0x3a2a1d, roughness: 1 });
    const iron = new THREE.MeshStandardMaterial({
        color: 0x25272a, roughness: 0.7, metalness: 0.4
    });
    const zc = (HOLE.z0 + HOLE.z1) / 2, W = HOLE.z1 - HOLE.z0, xm = (HOLE.x0 + HOLE.x1) / 2;
    const lenL = xm - HOLE.x0, lenR = HOLE.x1 - xm;

    let floorCutDone = false;
    // ---- (v52) cut the stairwell out of the ground floor (the big floor slab becomes four pieces) ----
    const cutFloor = () => {
        // (v55) the ground floor is several slabs now (round the garden): cut the one that holds the stairwell
        let floor = null;
        scene.traverse((o) => {
            if (floor || !o.userData || !o.userData.isFloor || o.userData.floorHeight !== 0 || !o.geometry || !o.geometry.parameters) return;
            const q = o.geometry.parameters;
            if (HOLE.x0 > o.position.x - q.width / 2 && HOLE.x1 < o.position.x + q.width / 2 &&
                HOLE.z0 > o.position.z - q.depth / 2 && HOLE.z1 < o.position.z + q.depth / 2) floor = o;
        });
        if (!floor) return false;
        const gp = floor.geometry.parameters, th = gp.height;
        const mx0 = floor.position.x - gp.width / 2, mx1 = floor.position.x + gp.width / 2;
        const mz0 = floor.position.z - gp.depth / 2, mz1 = floor.position.z + gp.depth / 2;
        const piece = (x0, x1, z0, z1) => {
            if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return;
            const geo = new THREE.BoxGeometry(x1 - x0, th, z1 - z0);
            applyBoxUV(geo, x1 - x0, th, z1 - z0, 3);
            const m = new THREE.Mesh(geo, floor.material);
            m.position.set((x0 + x1) / 2, floor.position.y, (z0 + z1) / 2);
            m.userData.isFloor = true;
            m.userData.floorHeight = 0;
            scene.add(m);
        };
        piece(mx0, HOLE.x0, mz0, mz1);
        piece(HOLE.x1, mx1, mz0, mz1);
        piece(HOLE.x0, HOLE.x1, mz0, HOLE.z0);
        piece(HOLE.x0, HOLE.x1, HOLE.z1, mz1);
        scene.remove(floor);
        floorCutDone = true;
        return true;
    };
    // ---- (v53) every other layer that lies at floor level under the room (the lawn ground, merged floor decals ...)
    //      must have the same opening, or you look down at grass: those surfaces simply do not draw inside the opening ----
    const carve = () => {
        const bb = new THREE.Box3();
        let n = 0;
        scene.updateMatrixWorld(true);
        scene.traverse((o) => {
            if (!o.isMesh || !o.material || o.userData._holeCut || o.userData.isStair) return;
            for (let a = o; a; a = a.parent) if (a === g) return;        // the lid, the lock and the trigger are ours
            bb.setFromObject(o);
            if (bb.max.x < HOLE.x0 || bb.min.x > HOLE.x1 || bb.max.z < HOLE.z0 || bb.min.z > HOLE.z1) return;
            if (bb.min.y > 0.45 || bb.max.y < -0.6 || bb.min.y < -1.5) return;      // (underground structures are left alone)
            if (bb.max.x - bb.min.x < 1.0 || bb.max.z - bb.min.z < 1.0) return;
            o.userData._holeCut = true;
            for (const mt of (Array.isArray(o.material) ? o.material : [o.material])) {
                if (!mt || mt.userData._holeCut || mt.isShaderMaterial) continue;
                mt.userData._holeCut = true;
                const prev = mt.onBeforeCompile;
                mt.onBeforeCompile = (sh, rd) => {
                    if (prev) prev(sh, rd);
                    if (!sh.vertexShader.includes("#include <begin_vertex>")) return;
                    sh.vertexShader = "varying vec3 vHoleWP;\n" + sh.vertexShader.replace(
                        "#include <begin_vertex>",
                        "#include <begin_vertex>\n vHoleWP = (modelMatrix * vec4(transformed, 1.0)).xyz;"
                    );
                    sh.fragmentShader = "varying vec3 vHoleWP;\n" + sh.fragmentShader.replace(
                        "void main() {",
                        "void main() {\n if (vHoleWP.x > " + HOLE.x0.toFixed(3) + " && vHoleWP.x < " + HOLE.x1.toFixed(3) +
                        " && vHoleWP.z > " + HOLE.z0.toFixed(3) + " && vHoleWP.z < " + HOLE.z1.toFixed(3) +
                        " && vHoleWP.y < 0.45 && vHoleWP.y > -0.6) discard;"
                    );
                };
                const key = mt.customProgramCacheKey ? mt.customProgramCacheKey.bind(mt) : () => "";
                mt.customProgramCacheKey = () => key() + "|hole";
                mt.needsUpdate = true;
                n++;
            }
        });
        return n;
    };
    // (cutFloor() and carve() run at the end of this function, once the lid exists)

    // ---- (v57) THE FLOOR HATCH: no box above the floor any more. The stairwell is an opening IN the floor of the room,
    //      closed by a flat double trapdoor (two leaves, level with the floor, padlocked). Open it and the stone steps lead down. ----
    const g = new THREE.Group();
    scene.add(g);
    const L = HOLE.x1 - HOLE.x0, hw = W / 2;                  // length and half-width of the opening
    const flat = (w, h, d, x, y, z, parent, mat) => {
        const m = new THREE.Mesh(U.box, mat || wood2);
        m.scale.set(w, h, d);
        m.position.set(x, y, z);
        (parent || g).add(m);
        return m;
    };
    // a low stone-and-iron rim round the opening, flush with the floor (no step up, nothing to bump into)
    flat(L + 0.3, 0.03, 0.15, xm, 0.015, zc - hw - 0.075, g, iron);
    flat(L + 0.3, 0.03, 0.15, xm, 0.015, zc + hw + 0.075, g, iron);
    flat(0.15, 0.03, W, HOLE.x0 - 0.075, 0.015, zc, g, iron);
    flat(0.15, 0.03, W, HOLE.x1 + 0.075, 0.015, zc, g, iron);
    // the two leaves: hinged on the long (north / south) edges, they swing UP and stand on edge
    const mkLeaf = (sgn) => {
        const pivot = new THREE.Group();
        pivot.position.set(xm, 0.0, zc + sgn * hw);              // the hinge line (runs along x)
        g.add(pivot);
        const leaf = flat(L, 0.07, hw - 0.01, 0, 0.0, -sgn * hw / 2, pivot, wood);
        leaf.position.y = -0.035;                                // the top of the leaf is level with the floor
        for (let i = 1; i < 5; i++) flat(0.012, 0.075, hw - 0.02, -L / 2 + i * L / 5, -0.035, -sgn * hw / 2, pivot, wood2);   // plank lines
        for (const dx of [-L * 0.35, L * 0.35]) flat(0.09, 0.08, hw - 0.02, dx, -0.035, -sgn * hw / 2, pivot, iron);         // two iron straps
        flat(0.1, 0.03, 0.05, 0, 0.0, -sgn * (hw - 0.12), pivot, iron);                                                         // a ring handle plate
        return { pivot, leaf };
    };
    const north = mkLeaf(-1), south = mkLeaf(1);
    const leaves = [north, south];
    const OPEN_ANG = Math.PI / 2 + 0.12;
    // north hinge: the leaf extends +z, so it lifts with a negative x-rotation; south: positive
    const angleFor = (k, open) => (open ? OPEN_ANG : 0) * (k === north ? -1 : 1);
    let ang = 0, target = 0, anim = null;
    const handle = {
        isOpen: false, silent: false,
        setOpen(v) {
            if (v === this.isOpen) return;
            this.isOpen = v;
            target = v ? OPEN_ANG : 0;
            if (!this.silent) { try { audio.door("room", xm, 0.4, zc, v); } catch (e) { /* no sound is not an error */ } }
            if (!anim) {
                let last = performance.now();
                anim = setInterval(() => {
                    const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
                    const d = target - ang, st = 2.4 * dt;
                    ang = Math.abs(d) <= st ? target : ang + Math.sign(d) * st;
                    for (const k of leaves) k.pivot.rotation.x = (k === north ? -1 : 1) * ang;
                    if (ang === target) { clearInterval(anim); anim = null; }
                }, 16);
            }
        },
        toggle() { this.setOpen(!this.isOpen); }
    };
    // the rusty padlock (until the key has been used), in the middle of the two leaves
    const lock = flat(0.1, 0.07, 0.12, xm - L * 0.4, 0.04, zc, g, iron);
    // ---- the stairwell: there is NO floor in the opening while the hatch is open; closed, the leaves are the floor ----
    const hole = { x0: HOLE.x0, x1: HOLE.x1, z0: HOLE.z0, z1: HOLE.z1, on: false };
    cs.holes.push(hole);
    const unlocked = () => inventory.flag("cellar_unlocked");
    const refresh = () => { lock.visible = !unlocked() && !handle.isOpen; };
    const setLid = (open, withSound) => {
        if (lidOpen === open) return;
        lidOpen = open;
        const was = handle.silent; handle.silent = !withSound; handle.setOpen(open); handle.silent = was;
        hole.on = open;
        refresh();
    };
    // you cannot shut the hatch while you are standing on the steps below it
    const someoneBelow = () => {
        const pl = getPlayer();
        if (!pl || !pl.pos) return false;
        return pl.pos.x > HOLE.x0 - 0.3 && pl.pos.x < STEPS_X1 + 1 && Math.abs(pl.pos.z - zc) < hw + 0.4 && (pl.pos.y - (pl.playerHeight || 1.7)) < -0.35;
    };
    refresh();
    inventory.resetHooks.push(() => { setLid(false, false); refresh(); });
    hatchApi.setLid = setLid;
    const prompt = () => {
        if (!unlocked()) return inventory.has("cellar_key") ? "Press E - Unlock the cellar hatch" : "Press E - Try the cellar hatch";
        return "Press E - " + (handle.isOpen ? "Close" : "Open") + " the cellar hatch";
    };
    const interact = () => {
        if (!unlocked()) {
            if (inventory.has("cellar_key")) {
                inventory.remove("cellar_key");
                inventory.setFlag("cellar_unlocked");
                inventory.say("The key turns. The old padlock falls open.");
            }
            else {
                inventory.say("Locked. The padlock is old and rusted - there must be a key somewhere.");
            }
            audio.doorLocked();
            refresh();
            return;
        }
        if (handle.isOpen && someoneBelow()) { inventory.say("You cannot close the hatch from the steps.", 2); return; }
        setLid(!handle.isOpen, true);
        if (handle.isOpen) inventory.say("Stone steps lead down into the dark. You can close the hatch again.", 3);
    };
    for (const k of leaves) {
        k.leaf.userData.pivot = k.pivot;
        k.leaf.userData.isOpen = false;
        k.leaf.userData.getPrompt = prompt;
        k.leaf.userData.interact = () => { interact(); for (const o of leaves) o.leaf.userData.isOpen = handle.isOpen; };
        interaction.add(k.leaf);
    }
    cutFloor();
    carve();
    {
        // the world is built in several steps: try a few more times
        // (v57) the scan walks every mesh of the scene, so it runs only a few times, and stops as soon as it finds nothing new
        let tries = 0, quiet = 0;
        const iv = setInterval(() => {
            if (!floorCutDone) cutFloor();
            const n = carve();
            quiet = (floorCutDone && !n) ? quiet + 1 : 0;
            if (++tries > 24 || quiet >= 3) clearInterval(iv);
        }, 1500);
    }
}
const hatchApi = { setLid: () => {} };

// ======================================================
// THE ROOM UNDERGROUND
// ======================================================

// (v33) cellar stone + floor pictures (made once; stretched over a small room, so the blocks are big and soft)
let _cellarStone = null;

function cellarStone() {

    if (_cellarStone) return _cellarStone;

    const mk = (w, h, draw) => canvasTexture(w, h, draw, false);

    const stone = mk(256, 256, (g, w, h) => {

        g.fillStyle = "#2b302e";
        g.fillRect(0, 0, w, h);

        // big rough blocks with dark mortar
        for (let y = 0; y < h; y += 40) {

            let x = -((y / 40) % 2) * 36;

            while (x < w) {

                const bw = 60 + Math.random() * 50, v = 0.8 + Math.random() * 0.45;

                g.fillStyle = "rgb(" + Math.round(48 * v) + "," + Math.round(56 * v) + "," + Math.round(53 * v) + ")";
                g.fillRect(x + 2, y + 2, bw - 4, 36);

                x += bw;
            }
        }

        for (let i = 0; i < 1800; i++) {

            const c = 20 + Math.random() * 40;

            g.fillStyle = "rgba(" + c + "," + (c + 4) + "," + (c + 2) + ",0.35)";
            g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2);
        }

        // damp: dark wet patches and streaks
        for (let i = 0; i < 10; i++) blob(g, Math.random() * w, Math.random() * h, 12 + Math.random() * 30, "rgba(4,8,8,0.35)");

        for (let i = 0; i < 6; i++) {

            const x = Math.random() * w, len = 60 + Math.random() * 120;

            const gr = g.createLinearGradient(0, 0, 0, len);

            gr.addColorStop(0, "rgba(6,10,10,0.45)");
            gr.addColorStop(1, "rgba(6,10,10,0)");

            g.fillStyle = gr;
            g.fillRect(x, 0, 3 + Math.random() * 6, len);
        }

        // subtle olive moss, thickest low down
        for (let i = 0; i < 14; i++) blob(g, Math.random() * w, h * (0.4 + Math.random() * 0.6), 8 + Math.random() * 22, "rgba(104,112,90,0.26)");

        for (let i = 0; i < 5; i++) crack(g, Math.random() * w, Math.random() * h, 6 + Math.random() * 8, "rgba(4,6,6,0.8)", 1.4);
    });

    const floor = mk(128, 128, (g, w, h) => {

        g.fillStyle = "#121413";
        g.fillRect(0, 0, w, h);

        for (let i = 0; i < 900; i++) {

            const c = 12 + Math.random() * 22;

            g.fillStyle = "rgba(" + c + "," + (c + 2) + "," + (c + 1) + ",0.5)";
            g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 3, 1 + Math.random() * 3);
        }

        // wet, dark pools and a little moss
        for (let i = 0; i < 8; i++) blob(g, Math.random() * w, Math.random() * h, 8 + Math.random() * 20, "rgba(2,4,4,0.5)");

        for (let i = 0; i < 6; i++) blob(g, Math.random() * w, Math.random() * h, 5 + Math.random() * 12, "rgba(80,90,66,0.18)");
    });

    _cellarStone = { stone, floor };

    return _cellarStone;
}

function buildRoom(scene, collisionSystem, interaction) {

    const ctx = {
        scene, cs: collisionSystem, floorNumber: 1,
        floorHeight: FLOOR, interaction
    };

    // local coordinates: (0, 0) is the middle of the cellar
    const R = newBuilder(ctx, CX, FLOOR, ZC);

    const m = M();

    // (v33) THE CELLAR IS THE DARKEST PLACE: dark charcoal stone with olive moss, near-black damp floor,
    // aged brown wood, rusted iron.  (haunted.js also lowers the light down here.)
    const cs = cellarStone();

    const stone = new THREE.MeshStandardMaterial({
        map: cs ? cs.stone : null, bumpMap: cs ? cs.stone : null, bumpScale: 2.2,
        color: cs ? 0xffffff : 0x2b302e, roughness: 0.97
    });

    const floorM = new THREE.MeshStandardMaterial({
        map: cs ? cs.floor : null, bumpMap: cs ? cs.floor : null, bumpScale: 1.6,
        color: cs ? 0xffffff : 0x121413, roughness: 0.86
    });

    const wood = new THREE.MeshStandardMaterial({ color: 0x3a2818, roughness: 0.95 });

    const iron = new THREE.MeshStandardMaterial({
        color: 0x4a3226, roughness: 0.78, metalness: 0.35
    });

    const glass = new THREE.MeshStandardMaterial({
        color: 0x4a6a4a, roughness: 0.3, transparent: true, opacity: 0.7
    });

    const wax = new THREE.MeshStandardMaterial({ color: 0xcfc6a8, roughness: 1 });

    const flame = new THREE.MeshBasicMaterial({ color: 0xaab6c4 });

    const bone = new THREE.MeshStandardMaterial({ color: 0xcfc8b0, roughness: 0.9 });

    const cloth = new THREE.MeshStandardMaterial({ color: 0x3a2528, roughness: 1 });

    const W = HX * 2 + 0.6;

    const D = HZ * 2 + 0.6;

    // ---- walls, ceiling, floor ----
    const wall = (w, d, x, z) => {

        R.box(stone, w, 3.7, d, x, 0, z);

        R.collider(w, 3.7, d, x, 0, z);
    };

    wall(W, 0.3, 0, -HZ - 0.15);

    wall(W, 0.3, 0, HZ + 0.15);

    // (v51) the west wall has a DOORWAY (to the junction room): gap 1.1 m wide at local z 1.9 (world z 10.5)
    {
        const gz0 = 1.9 - 0.7, gz1 = 1.9 + 0.7;
        const a0 = -D / 2, a1 = D / 2;
        wall(0.3, gz0 - a0, -HX - 0.15, (a0 + gz0) / 2);
        wall(0.3, a1 - gz1, -HX - 0.15, (gz1 + a1) / 2);
        R.box(stone, 0.3, 0.7, gz1 - gz0, -HX - 0.15, 3.0, 1.9);       // above the door (a normal 3 m door)
        R.box(floorM, 0.3, 0.1, gz1 - gz0, -HX - 0.15, -0.1, 1.9);     // the threshold
    }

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
    const rust = new THREE.MeshStandardMaterial({ color: 0x55341f, roughness: 0.88, metalness: 0.4 });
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

    // (v51: the ladder is gone - the way down is the stone steps + the tunnel)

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

    // (v51: Ramu's tin box now stands in the BOX ROOM, behind the second door of the junction room)
        // ---- (v55) MORE THINGS DOWN HERE + hiding places ----
    hideSpot(R, {
        x: wx, z: wz, w: 0.95, h: 2.0, d: 1.55, camY: 1.35,
        label: "inside the old wardrobe",
        exits: [[wx - 1.1, wz], [wx - 1.1, wz + 0.9], [wx - 1.1, wz - 0.9]]
    });
    hideSpot(R, {
        x: tx, z: tz, w: 1.7, h: 0.8, d: 1.0, camY: 0.35,
        label: "under the table",
        exits: [[tx, tz - 1.15], [tx - 1.3, tz], [tx + 1.3, tz - 0.2]]
    });
    // barrels in the south-east corner (the doorway is in the west wall: keep it free)
    for (const [bx, bz] of [[HX - 0.5, HZ - 0.5], [HX - 0.5, 2.05]]) {
        R.cyl(wood, 0.62, 0.9, bx, 0, bz);
        R.cyl(iron, 0.65, 0.04, bx, 0.22, bz);
        R.cyl(iron, 0.65, 0.04, bx, 0.62, bz);
        R.collider(0.66, 0.9, 0.66, bx, 0, bz);
    }
    // an old rug in the middle (flat: you walk over it), candle stubs on the table, a skull on the shelf, bones
    R.box(cloth, 2.2, 0.02, 1.6, 0.2, 0, 0.2, { ry: 0.12 });
    for (const [cx, cz] of [[tx - 0.45, tz + 0.1], [tx + 0.3, tz - 0.15]]) {
        R.cyl(wax, 0.06, 0.14, cx, 0.81, cz);
        R.sph(flame, 0.035, cx, 0.98, cz);
    }
    R.sph(bone, 0.17, -HX + 0.32, 1.16, 0.55);
    R.box(bone, 0.5, 0.03, 0.05, HX - 0.6, 0.02, 2.4, { ry: 0.5 });
    R.box(bone, 0.4, 0.03, 0.05, HX - 0.9, 0.02, 2.6, { ry: -0.3 });
    // chains hanging from the ceiling (high: you can walk under them)
    for (const [hx, hz] of [[-1.2, -1.4], [1.3, -0.8], [-0.4, 1.4]]) {
        for (let k = 0; k < 7; k++) R.box(iron, 0.03, 0.12, 0.03, hx, 3.55 - k * 0.14, hz + (k % 2) * 0.01);
    }
    // ---- one weak bulb that flickers ----
    bulb(R, 0, 0.2, true, "U", { y: 3.0, top: 3.65 });

    R.finish();

    // ---- (v51) the passage: steps, tunnel, junction room with two doors, the box room ----
    buildPassage(scene, collisionSystem, interaction, ctx, { stone, floorM, wood, iron, darkWood, galv, rust, card, sack });
}

// ======================================================
// (v51) THE WAY DOWN: stone steps, a straight tunnel, the junction room with two doors, the box room
//   (all numbers: cellarlayout.js)
// ======================================================
function buildPassage(scene, cs, interaction, ctx, mat) {
    const { stone, floorM, wood, iron, darkWood, rust } = mat;
    const P = newBuilder(ctx, 0, FLOOR, 0);       // local x / z = world x / z, local y 0 = the cellar floor
    const zS = STEP.z;
    const wallBox = (w, h, d, x, yb, z) => { P.box(stone, w, h, d, x, yb, z); P.collider(w, h, d, x, yb, z); };
    const J = JUNC, B = ROOM_B;
    const JH = J.h;                                // the junction room, the corridor end and the box room are 3.3 m high (normal doors are 3 m)
    // ---------- the steps: REAL steps you walk down (isStair boxes, 0.2 up / 0.28 along) ----------
    const stepGroup = new THREE.Group();
    for (let i = 0; i < STEP.n - 1; i++) {
        const top = -STEP.rise * (i + 1), h = top - FLOOR;
        const s = new THREE.Mesh(U.box, stone);
        s.scale.set(STEP.run, h, 1.3);
        s.position.set(STEP.x0 + STEP.run * (i + 0.5), h / 2, zS);       // (local to the passage group, whose y 0 is the cellar floor)
        s.userData.isStair = true;
        stepGroup.add(s);
        cs.add(s);
    }
    // the shaft round the steps (walls you cannot walk through)
    const sx0 = STEP.x0 - 0.1, sx1 = STEPS_X1 + 0.3;
    for (const dz of [-0.75, 0.75]) wallBox(sx1 - sx0, 4.1, 0.2, (sx0 + sx1) / 2, -0.15, zS + dz);
    wallBox(0.2, 4.1, 1.7, sx0 - 0.1, -0.15, zS);
    // the roof of the steps: flat just under the hostel floor (east of the opening), then falling with the steps
    const fx0 = HOLE.x1 - 0.05;
    const fx1 = STEP.x0 + (2.6 + 0.12) / (STEP.rise / STEP.run);
    const sl = STEPS_X1 + STEP.run;
    P.box(stone, fx1 - fx0, 0.1, 1.6, (fx0 + fx1) / 2, 3.88, zS);
    {
        const ax = fx1, ay = -0.12, bx = sl, by = FLOOR + TUNNEL.h;
        const L = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax);
        P.box(stone, L, 0.12, 1.6, (ax + bx) / 2, (ay + by) / 2 - FLOOR + 0.07 - 0.06, zS, { rz: ang });
    }
    // ---------- the TUNNEL (long, straight) ----------
    const tL = TUNNEL.x1 - TUNNEL.x0, tC = (TUNNEL.x0 + TUNNEL.x1) / 2, zT = TUNNEL.z;
    for (const dz of [-1.05, 1.05]) wallBox(tL, 2.8, 0.3, tC, 0, zT + dz);
    wallBox(tL + 0.3, 0.3, 2.4, tC, 2.6, zT);
    P.box(floorM, tL, 0.1, TUNNEL.hw * 2, tC, -0.1, zT);
    cs.platforms.push({ x0: TUNNEL.x0, x1: TUNNEL.x1 + 0.2, z0: zT - TUNNEL.hw, z1: zT + TUNNEL.hw, y: FLOOR });
    // old timber frames every 3.5 m, water pipes on the wall, puddles, stains, cobwebs
    const puddleM = new THREE.MeshStandardMaterial({ color: 0x07090b, roughness: 0.04, metalness: 0.3, transparent: true, opacity: 0.85 });
const stainM = new THREE.MeshBasicMaterial({ color: 0x050706, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
    let seed = 7;
    const rr = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let x = TUNNEL.x0 + 2.5; x < TUNNEL.x1 - 1; x += 3.5) {
        for (const dz of [-0.82, 0.82]) P.box(darkWood, 0.16, 2.45, 0.16, x, 0, zT + dz);
        P.box(darkWood, 0.18, 0.16, 1.8, x, 2.42, zT);
        P.box(darkWood, 0.14, 0.12, 0.5, x, 2.3, zT - 0.5, { rz: 0.7 });
        if (rr() < 0.6) placeWeb(P, x, 2.3, zT + (rr() < 0.5 ? -0.8 : 0.8), 0.9, 0);
    }
    P.box(iron, tL, 0.09, 0.09, tC, 2.05, zT - 0.86);
    P.box(rust, tL, 0.06, 0.06, tC, 1.55, zT - 0.87);
    for (let x = TUNNEL.x0 + 4; x < TUNNEL.x1 - 1; x += 5) P.box(iron, 0.14, 0.2, 0.14, x, 2.0, zT - 0.86);   // pipe clamps
    for (let x = TUNNEL.x0 + 1.5; x < TUNNEL.x1 - 1; x += 2.2 + rr() * 2) {
        P.decal(puddleM, 0.7 + rr() * 0.8, 0.5 + rr() * 0.5, x, zT + (rr() - 0.5) * 1.0, rr() * 3);
        if (rr() < 0.7) P.pln(stainM, 0.6 + rr() * 0.7, 1.2 + rr(), x, 1.2, zT + (rr() < 0.5 ? -0.84 : 0.84), { ry: 0 });
    }
    // ---------- the JUNCTION room (two doors) ----------
    const DW = 1.4;                                              // a normal door: 1.4 wide, 3 m high
    P.box(floorM, J.x1 - J.x0, 0.1, J.z1 - J.z0, (J.x0 + J.x1) / 2, -0.1, (J.z0 + J.z1) / 2);
    const jh = JH + 0.3;
    wallBox(0.3, jh, TUNNEL.z - TUNNEL.hw - (J.z0 - 0.3), J.x0 - 0.15, 0, ((J.z0 - 0.3) + (TUNNEL.z - TUNNEL.hw)) / 2);          // west wall, north of the tunnel
    wallBox(0.3, jh, (J.z1 + 0.3) - (TUNNEL.z + TUNNEL.hw), J.x0 - 0.15, 0, ((J.z1 + 0.3) + (TUNNEL.z + TUNNEL.hw)) / 2);        // west wall, south of the tunnel
    P.box(stone, 0.3, jh - 2.8, TUNNEL.hw * 2, J.x0 - 0.15, 2.8, TUNNEL.z);                                                          // above the tunnel mouth
    wallBox(J.x1 - J.x0 + 0.6, jh, 0.3, (J.x0 - 0.3 + J.x1 + 0.3) / 2, 0, J.z0 - 0.15);                                           // north wall
    const bx0 = DOOR_B.x - DW / 2, bx1 = DOOR_B.x + DW / 2;                                                                       // south wall with the doorway (second door)
    wallBox(bx0 - (J.x0 - 0.3), jh, 0.3, ((J.x0 - 0.3) + bx0) / 2, 0, J.z1 + 0.15);
    wallBox((J.x1 + 0.3) - bx1, jh, 0.3, (bx1 + (J.x1 + 0.3)) / 2, 0, J.z1 + 0.15);
    P.box(stone, DW, jh - 3.0, 0.3, DOOR_B.x, 3.0, J.z1 + 0.15);
    // (v55) the east wall of the junction has a doorway (the second door) and an 8 m TUNNEL behind it leads to the puzzle room
    {
        const dz0 = DOOR_A.z - 0.75, dz1 = DOOR_A.z + 0.75;
        wallBox(0.3, jh, dz0 - (J.z0 - 0.3), J.x1 + 0.15, 0, ((J.z0 - 0.3) + dz0) / 2);
        wallBox(0.3, jh, (J.z1 + 0.3) - dz1, J.x1 + 0.15, 0, (dz1 + (J.z1 + 0.3)) / 2);
        P.box(stone, 0.3, jh - 3.0, dz1 - dz0, J.x1 + 0.15, 3.0, DOOR_A.z);
        // the tunnel between the two rooms
        const lx0 = J.x1 + 0.3, lx1 = LINK.x1 + 0.3, lL = lx1 - lx0, lC = (lx0 + lx1) / 2, lz = LINK.z;
        for (const dz of [-1.05, 1.05]) wallBox(lL, 2.8, 0.3, lC, 0, lz + dz);
        wallBox(lL, 0.3, 2.4, lC, 2.6, lz);
        P.box(floorM, lL, 0.1, LINK.hw * 2, lC, -0.1, lz);
                cs.platforms.push({ x0: lx0, x1: lx1 + 0.2, z0: lz - LINK.hw, z1: lz + LINK.hw, y: FLOOR });
        // timber frames, cobwebs, puddles, a bulb, an old iron pipe on the wall (high up: nothing in the walkway)
        for (let x = lx0 + 1.5; x < lx1 - 1; x += 3) {
            for (const dz of [-0.82, 0.82]) P.box(darkWood, 0.16, 2.45, 0.16, x, 0, lz + dz);
            P.box(darkWood, 0.18, 0.16, 1.8, x, 2.42, lz);
            if (rr() < 0.6) placeWeb(P, x, 2.3, lz + (rr() < 0.5 ? -0.8 : 0.8), 0.9, 0);
        }
        P.box(iron, lL, 0.09, 0.09, lC, 2.05, lz + 0.86);
        for (let x = lx0 + 1; x < lx1 - 0.5; x += 2.6) P.decal(puddleM, 0.6 + rr() * 0.6, 0.5, x, lz + (rr() - 0.5) * 0.8, rr() * 3);
        // a few old things along the wall of the tunnel (against the wall, the middle stays free)
        P.box(wood, 0.55, 0.45, 0.4, lx0 + 2.2, 0, lz - 0.68); P.collider(0.6, 0.5, 0.42, lx0 + 2.2, 0, lz - 0.68);
        P.cyl(wood, 0.45, 0.7, lx0 + 5.6, 0, lz + 0.58); P.collider(0.48, 0.7, 0.48, lx0 + 5.6, 0, lz + 0.58);
        P.cyl(iron, 0.49, 0.04, lx0 + 5.6, 0.3, lz + 0.58);
        bulb(P, lC, lz, rr() < 0.25, "U", { y: 2.3, top: 2.6 });
    }
    wallBox(J.x1 - J.x0 + 0.6, 0.3, J.z1 - J.z0 + 0.6, (J.x0 - 0.3 + J.x1 + 0.3) / 2, JH, (J.z0 + J.z1) / 2);                       // ceiling
    cs.platforms.push({ x0: J.x0 - 0.1, x1: J.x1 + 0.4, z0: J.z0, z1: J.z1 + 0.3, y: FLOOR });
    // dressing: crates, barrels, a bench, rope, a rusted bucket, timber beams, webs, puddles
    P.box(wood, 0.9, 0.7, 0.7, J.x0 + 0.7, 0, J.z0 + 0.6); P.collider(0.95, 0.75, 0.75, J.x0 + 0.7, 0, J.z0 + 0.6);
    P.box(wood, 0.7, 0.55, 0.7, J.x0 + 1.55, 0, J.z0 + 0.5, { ry: 0.3 }); P.collider(0.75, 0.6, 0.75, J.x0 + 1.55, 0, J.z0 + 0.5);
    P.box(wood, 0.6, 0.5, 0.6, J.x0 + 0.9, 0.7, J.z0 + 0.65, { ry: 0.5 });
    P.cyl(wood, 0.6, 0.85, J.x1 - 0.5, 0, J.z0 + 0.55); P.collider(0.62, 0.85, 0.62, J.x1 - 0.5, 0, J.z0 + 0.55);
    for (const yy of [0.2, 0.62]) P.cyl(iron, 0.63, 0.04, J.x1 - 0.5, yy, J.z0 + 0.55);
    P.cyl(wood, 0.6, 0.85, J.x1 - 1.2, 0, J.z0 + 0.4); P.collider(0.62, 0.85, 0.62, J.x1 - 1.2, 0, J.z0 + 0.4);
    // (v55) the low bench in front of the second door is gone: the doorway is free

        P.cyl(rust, 0.28, 0.3, J.x1 - 0.5, 0, J.z1 - 0.45);
    // (v55) a tall old cabinet against the south wall (west of the second door): you can HIDE inside it
    {
        const kx = J.x0 + 0.7, kz = J.z1 - 0.38;
        P.box(darkWood, 1.0, 1.9, 0.6, kx, 0, kz);
        P.box(wood, 0.46, 1.7, 0.03, kx - 0.25, 0.1, kz - 0.32);
        P.box(wood, 0.46, 1.7, 0.03, kx + 0.25, 0.1, kz - 0.32);
        P.box(iron, 0.03, 0.2, 0.03, kx - 0.04, 0.95, kz - 0.35);
        P.box(iron, 0.03, 0.2, 0.03, kx + 0.04, 0.95, kz - 0.35);
        P.collider(1.05, 1.9, 0.65, kx, 0, kz);
        hideSpot(P, {
            x: kx, z: kz - 0.1, w: 1.2, h: 2.0, d: 0.95, camY: 1.35,
            label: "inside the old cabinet",
            exits: [[kx, kz - 1.2], [kx + 0.9, kz - 1.0], [kx - 0.3, kz - 1.6]]
        });
    }
    P.box(mat.sack || mat.card || wood, 0.8, 0.14, 0.6, J.x1 - 1.6, 0, J.z1 - 0.5, { ry: 0.4 });
    // (v55) the two timber posts and the beam in the middle of the junction room are gone: nothing stands in the way
    
    placeWeb(P, J.x0 + 0.05, 3.0, J.z0 + 0.9, 1.4, Math.PI / 2);
    placeWeb(P, J.x1 - 0.05, 3.0, J.z1 - 0.9, 1.4, -Math.PI / 2);
    P.decal(puddleM, 1.2, 0.9, (J.x0 + J.x1) / 2 + 0.5, (J.z0 + J.z1) / 2 + 1.0, 0.4);
    P.decal(puddleM, 0.8, 0.6, J.x0 + 1.2, (J.z0 + J.z1) / 2 - 1.2, 1.2);
    // ---------- the CORRIDOR behind the second door (8 m) ----------
    const C = CORR, cLen = C.z1 - C.z0, cMid = (C.z0 + C.z1) / 2;
    const ch = C.h + 0.3;
    for (const dx of [-1.05, 1.05]) wallBox(0.3, ch, cLen + 0.3, C.x + dx, 0, cMid + 0.15);
    wallBox(2.4, 0.3, cLen + 0.3, C.x, C.h, cMid + 0.15);
    P.box(floorM, C.hw * 2, 0.1, cLen, C.x, -0.1, cMid);
    cs.platforms.push({ x0: C.x - C.hw, x1: C.x + C.hw, z0: C.z0 - 0.1, z1: C.z1 + 0.2, y: FLOOR });
    for (let z = C.z0 + 1.5; z < C.z1 - 0.5; z += 3) {
        for (const dx of [-0.82, 0.82]) P.box(darkWood, 0.16, C.h - 0.15, 0.16, C.x + dx, 0, z);
        P.box(darkWood, 1.8, 0.16, 0.18, C.x, C.h - 0.18, z);
        placeWeb(P, C.x + (rr() < 0.5 ? -0.84 : 0.84), 2.4, z + 0.3, 0.9, rr() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
    }
    for (let z = C.z0 + 1; z < C.z1 - 0.5; z += 2.4) P.decal(puddleM, 0.6 + rr() * 0.5, 0.5, C.x + (rr() - 0.5) * 0.8, z, rr() * 3);
    // ---------- the BOX ROOM (end of the corridor) ----------
    const bcx = (B.x0 + B.x1) / 2, bcz = (B.z0 + B.z1) / 2, bh = JH + 0.3;
    P.box(floorM, B.x1 - B.x0, 0.1, B.z1 - B.z0, bcx, -0.1, bcz);
    wallBox(0.3, bh, B.z1 - B.z0 + 0.6, B.x0 - 0.15, 0, bcz);
    wallBox(0.3, bh, B.z1 - B.z0 + 0.6, B.x1 + 0.15, 0, bcz);
    wallBox(B.x1 - B.x0 + 0.6, bh, 0.3, bcx, 0, B.z1 + 0.15);
    wallBox((C.x - C.hw) - (B.x0 - 0.3), bh, 0.3, ((B.x0 - 0.3) + (C.x - C.hw)) / 2, 0, B.z0 - 0.15);                                 // north wall, either side of the corridor mouth
    wallBox((B.x1 + 0.3) - (C.x + C.hw), bh, 0.3, ((C.x + C.hw) + (B.x1 + 0.3)) / 2, 0, B.z0 - 0.15);
    P.box(stone, C.hw * 2, bh - C.h, 0.3, C.x, C.h, B.z0 - 0.15);
    wallBox(B.x1 - B.x0 + 0.6, 0.3, B.z1 - B.z0 + 0.3, bcx, JH, bcz + 0.15);
    cs.platforms.push({ x0: B.x0, x1: B.x1, z0: B.z0 - 0.2, z1: B.z1, y: FLOOR });
    // Ramu's hideout: a mat, a low crate-table, a stool, a candle stub, two of his drawings
    const matM = new THREE.MeshStandardMaterial({ color: 0x6b5b45, roughness: 1 });
        P.box(matM, 1.7, 0.03, 1.1, bcx + 0.2, 0, bcz + 0.3, { ry: 0.15 });
    // (v55) Ramu's little bed (old cot, thin mattress, a blanket) and a big crate you can HIDE in
    P.box(wood, 0.8, 0.28, 1.9, B.x0 + 0.5, 0, bcz - 0.5);
    P.box(matM, 0.74, 0.1, 1.8, B.x0 + 0.5, 0.28, bcz - 0.5);
    P.box(darkWood, 0.76, 0.06, 0.8, B.x0 + 0.5, 0.38, bcz - 0.05, { ry: 0.05 });
    P.collider(0.85, 0.45, 1.95, B.x0 + 0.5, 0, bcz - 0.5);
    P.box(wood, 0.9, 1.0, 0.9, B.x1 - 0.5, 0, B.z0 + 0.55);
    P.box(darkWood, 0.92, 0.06, 0.92, B.x1 - 0.5, 1.0, B.z0 + 0.55);
    P.collider(0.95, 1.05, 0.95, B.x1 - 0.5, 0, B.z0 + 0.55);
    hideSpot(P, {
        x: B.x1 - 0.5, z: B.z0 + 0.55, w: 1.15, h: 1.3, d: 1.15, camY: 0.7,
        label: "inside the big crate",
        exits: [[B.x1 - 1.5, B.z0 + 0.9], [B.x1 - 1.5, B.z0 + 1.7]]
    });
    P.box(wood, 0.8, 0.45, 0.5, B.x1 - 0.8, 0, B.z1 - 0.6); P.collider(0.85, 0.5, 0.55, B.x1 - 0.8, 0, B.z1 - 0.6);
    P.box(darkWood, 0.34, 0.04, 0.34, B.x1 - 1.9, 0.38, B.z1 - 0.7); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) P.box(darkWood, 0.04, 0.38, 0.04, B.x1 - 1.9 + a * 0.13, 0, B.z1 - 0.7 + b * 0.13);
    P.cyl(M().dark, 0.07, 0.1, B.x1 - 0.8, 0.45, B.z1 - 0.6);
    const drawing = (draw) => new THREE.MeshBasicMaterial({ map: canvasTexture(256, 192, draw, false), color: 0xc8c0b0 });
    P.pln(drawing((g, w, h) => {
        g.fillStyle = "#d8d0b8"; g.fillRect(0, 0, w, h);
        g.strokeStyle = "#3a3a8a"; g.lineWidth = 4;
        g.strokeRect(70, 80, 100, 70); g.beginPath(); g.moveTo(60, 80); g.lineTo(120, 30); g.lineTo(180, 80); g.stroke();
        g.strokeStyle = "#8a2a2a"; g.beginPath(); g.arc(215, 40, 18, 0, 7); g.stroke();
        g.strokeStyle = "#2a6a2a"; g.beginPath(); g.moveTo(20, 150); g.lineTo(236, 150); g.stroke();
    }), 0.85, 0.64, B.x0 + 0.04, 1.5, bcz + 0.2, { ry: Math.PI / 2 });
    P.pln(drawing((g, w, h) => {
        g.fillStyle = "#d8d0b8"; g.fillRect(0, 0, w, h);
        g.strokeStyle = "#222"; g.lineWidth = 5;
        for (let i = 1; i < 3; i++) { g.beginPath(); g.moveTo(60 + i * 45, 30); g.lineTo(60 + i * 45, 160); g.stroke(); g.beginPath(); g.moveTo(60, 30 + i * 43); g.lineTo(195, 30 + i * 43); g.stroke(); }
        g.font = "bold 40px Georgia"; g.fillStyle = "#8a2a2a"; g.fillText("X", 70, 70); g.fillText("O", 118, 115); g.fillText("X", 162, 158);
    }), 0.85, 0.64, B.x1 - 0.04, 1.5, bcz - 0.1, { ry: -Math.PI / 2 });
    placeWeb(P, B.x0 + 0.05, 3.0, B.z0 + 0.8, 1.5, Math.PI / 2);
    placeWeb(P, B.x1 - 0.05, 3.0, B.z1 - 0.8, 1.5, -Math.PI / 2);
    P.decal(puddleM, 0.9, 0.7, bcx - 0.6, bcz - 0.9, 0.7);
    // ---------- Ramu's tin box (the 10th puzzle): the corner of the box room ----------
    const tinMat = new THREE.MeshStandardMaterial({ color: 0x8a8f96, roughness: 0.55, metalness: 0.6 });
    const tinX = B.x0 + 0.75, tinZ = B.z1 - 0.65;
    P.box(tinMat, 0.6, 0.26, 0.4, tinX, 0.0, tinZ);
    P.collider(0.65, 0.3, 0.45, tinX, 0, tinZ);
    P.box(iron, 0.08, 0.06, 0.02, tinX, 0.2, tinZ - 0.21);
    // ---------- lights (dim: the cellar is darker than the hostel) ----------
    bulb(P, -2.2, zS, false, "U", { y: 3.4, top: 3.85 });
    bulb(P, -0.4, zS, false, "U", { y: 2.5, top: 2.95 });
    for (let x = 5; x < TUNNEL.x1 - 1; x += 7) bulb(P, x, TUNNEL.z, rr() < 0.15, "U", { y: 2.3, top: 2.6 });
    bulb(P, (J.x0 + J.x1) / 2, (J.z0 + J.z1) / 2, false, "U", { y: JH - 0.4, top: JH });
    bulb(P, C.x, cMid, false, "U", { y: C.h - 0.3, top: C.h });
    bulb(P, bcx, bcz, true, "U", { y: JH - 0.4, top: JH });
    P.finish();
    const grp = P.group;
    grp.add(stepGroup);
    // the tin box lid (a lid that springs open when the puzzle is solved)
    const lidPivot = new THREE.Group();
    lidPivot.position.set(tinX, 0.26, tinZ + 0.2);
    const lid = new THREE.Mesh(U.box, tinMat);
    lid.scale.set(0.62, 0.04, 0.42);
    lid.position.set(0, 0.02, -0.2);
    lidPivot.add(lid);
    grp.add(lidPivot);
    const syncLid = () => { lidPivot.rotation.x = story.solved("cellar") ? 1.9 : 0; };
    syncLid();
    inventory.resetHooks.push(syncLid);
    events.on("puzzle-solved", (id) => { if (id === "cellar") syncLid(); });
    addStation(interaction, grp, { id: "cellar", label: "Open Ramu's tin box", x: tinX, y: 0.3, z: tinZ, sx: 1.1, sy: 0.9, sz: 1.0 });

    // ---------- the two doors: NORMAL doors, exactly like the doors of the hostel ----------
    const doorMat = getDoorMaterial();
    const doors = {};
    const makeDoor = (id, label, along, cx, cz, openAng) => {
        const pivot = new THREE.Group();
        const geo = along === "x" ? new THREE.BoxGeometry(1.4, 3, 0.15) : new THREE.BoxGeometry(0.15, 3, 1.4);
        const door = new THREE.Mesh(geo, doorMat);
        if (along === "x") { pivot.position.set(cx - 0.7, FLOOR, cz); door.position.set(0.7, 1.5, 0); }
        else { pivot.position.set(cx, FLOOR, cz - 0.7); door.position.set(0, 1.5, 0.7); }
        door.userData.pivot = pivot;
        door.userData.isOpen = false;
        const handle = registerDoor(pivot, 0, openAng, false, "room");
        door.userData.getPrompt = () => "Press E - " + (handle.isOpen ? "Close " : "Open ") + label;
        door.userData.interact = () => { handle.toggle(); door.userData.isOpen = handle.isOpen; };
        pivot.add(door);
        scene.add(pivot);
        cs.add(door);
        interaction.add(door);
        doors[id] = { open: (v) => { handle.setOpen(v); door.userData.isOpen = handle.isOpen; }, handle };
    };
    // east door of the junction -> the puzzle room (opens into the room)
    makeDoor("A", "the door", "z", DOOR_A.x, DOOR_A.z, Math.PI / 2);
    // south door of the junction -> the corridor and the box room (opens away from the junction)
    makeDoor("B", "the door", "x", DOOR_B.x, DOOR_B.z, -Math.PI / 2);
    inventory.resetHooks.push(() => { for (const k in doors) { const h = doors[k].handle, was = h.silent; h.silent = true; h.setOpen(false); h.silent = was; } });
    // Ramu opens them when he comes for you (ghosts.js sends this)
    events.on("cellar-door-open", (id) => { if (doors[id]) doors[id].open(true); });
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
        { spot: "terrace", pos: { x: 4.0, y: 12.5, z: 8.0 + DZ }, ry: 0.4 },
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