import * as THREE from
"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

import {
    RB, M, U, anim, mulberry32, placeSpider, hangSpider, placeWeb,
    chair, bulb, textTex, canvasTexture, once, blob, bloodDrips,
    newBuilder, cabinet, doll, getNetMaterial, getFloorMaterial, hideSpot,
    applyBoxUV, getPlayer
} from "./haunted.js";

import { portraitTex } from "./hall.js";

import { audio } from "./audio.js";

import { events } from "./events.js";
import { addStation } from "./puzzles.js";
import { inventory, addPickup, addReadable } from "./inventory.js";
import { theCase } from "./gen.js";
import { addLeverSecret } from "./secrets.js";


// ======================================================
// THE ROOM ON THE TERRACE
//
//   x -4 .. 4      z -12.5 .. -7.5      walls 3.2 high
//   door on the south side, ladder on the east side
//   (the ladder climbs onto the roof of the room)
// ======================================================

const TERRACE_Y = 12;

const WALL_H = 3.2;

const ROOF_Y = 3.4;          // roof top, relative to the terrace

const LADDER_Z = -10;


function netPanel(R, x0, z0, x1, z1, height) {

    const m = M();

    const len = Math.hypot(x1 - x0, z1 - z0);

    const cx = (x0 + x1) / 2;

    const cz = (z0 + z1) / 2;

    const ang = Math.atan2(x1 - x0, z1 - z0) + Math.PI / 2;

    const geo = new THREE.PlaneGeometry(len, height);

    const uv = geo.attributes.uv;

    for (let i = 0; i < uv.count; i++) {

        uv.setXY(i, uv.getX(i) * len / 0.4, uv.getY(i) * height / 0.4);
    }

    const net = new THREE.Mesh(geo, getNetMaterial());

    net.position.set(cx, height / 2, cz);

    net.rotation.y = ang;

    R.group.add(net);

    // top rail + posts
    const dirx = (x1 - x0) / len;

    const dirz = (z1 - z0) / len;

    R._m(U.box, m.iron, 0.06, 0.06, len, cx, height, cz, { ry: ang - Math.PI / 2 });

    const n = Math.max(2, Math.round(len / 1.3) + 1);

    for (let i = 0; i < n; i++) {

        const t = n === 1 ? 0 : i / (n - 1);

        R.box(
            m.iron, 0.07, height, 0.07,
            x0 + dirx * len * t, 0, z0 + dirz * len * t
        );
    }

    // blocks the player
    const col = new THREE.Mesh(U.box, m.dark);

    col.scale.set(0.12, height, len);

    col.position.set(cx, height / 2, cz);

    col.rotation.y = ang - Math.PI / 2;

    col.visible = false;

    R.group.add(col);

    R.cs.add(col);
}


// ======================================================
// SAFETY NETS AROUND / OVER THE STAIR OPENINGS (terrace)
// ======================================================

function buildNets(R) {

    const m = M();

    // right stair opening: a walkable net you can see down through
    const geo = new THREE.PlaneGeometry(3.0, 8.0);

    const uv = geo.attributes.uv;

    for (let i = 0; i < uv.count; i++) {

        uv.setXY(i, uv.getX(i) * 3.0 / 0.4, uv.getY(i) * 8.0 / 0.4);
    }

    const net = new THREE.Mesh(geo, getNetMaterial());

    net.rotation.x = -Math.PI / 2;

    net.position.set(13, 0.03, 0);

    R.group.add(net);

    // steel frame + cross bars
    R.box(m.iron, 3.2, 0.08, 0.1, 13, 0, -3.95);

    R.box(m.iron, 3.2, 0.08, 0.1, 13, 0, 3.95);

    R.box(m.iron, 0.1, 0.08, 8.0, 11.5, 0, 0);

    R.box(m.iron, 0.1, 0.08, 8.0, 14.5, 0, 0);

    for (let z = -3; z <= 3; z += 1.5) {

        R.box(m.iron, 3.0, 0.05, 0.05, 13, 0, z);
    }

    // left stair opening (the stairs come up here): fence it
    netPanel(R, -11.5, -2.5, -11.5, 4.0, 1.1);

    netPanel(R, -14.5, 4.0, -11.5, 4.0, 1.1);
}


// ======================================================
// BUILD THE WHOLE TERRACE
// ======================================================

export function buildTerrace(
    scene, collisionSystem, interaction, makeDoor
) {

    const m = M();

    const rng = mulberry32(1313);

    const ctx = {
        scene,
        cs: collisionSystem,
        floorNumber: 4,
        floorHeight: TERRACE_Y,
        interaction
    };

    const R = newBuilder(ctx, 0, TERRACE_Y, 0);

    buildNets(R);

    // ----------------------------------------------------
    // ROOM WALLS
    // ----------------------------------------------------
    R.solid(8.25, WALL_H, 0.25, 0, 0, -12.5);

    R.solid(0.25, WALL_H, 5.25, -4, 0, -10);

    R.solid(0.25, WALL_H, 5.25, 4, 0, -10);

    R.solid(3.425, WALL_H, 0.25, -2.4125, 0, -7.5);

    R.solid(3.425, WALL_H, 0.25, 2.4125, 0, -7.5);

    R.solid(1.4, 0.2, 0.25, 0, 3.0, -7.5);

    // door
    makeDoor(0, TERRACE_Y, -7.5);

    // ----------------------------------------------------
    // ROOF  (you can walk on it)
    // ----------------------------------------------------
    const roofGeo = new THREE.BoxGeometry(8.5, 0.2, 5.5);

    applyBoxUV(roofGeo, 8.5, 0.2, 5.5, 3);

    const roof = new THREE.Mesh(roofGeo, getFloorMaterial());

    roof.position.set(0, WALL_H + 0.1, -10);

    R.group.add(roof);

    collisionSystem.platforms.push({
        x0: -4.25, x1: 4.25,
        z0: -12.75, z1: -7.25,
        y: TERRACE_Y + ROOF_Y
    });

    // low wall round the roof (gap at the ladder)
    R.solid(8.5, 0.5, 0.15, 0, ROOF_Y, -12.7);

    R.solid(8.5, 0.5, 0.15, 0, ROOF_Y, -7.3);

    R.solid(0.15, 0.5, 5.5, -4.2, ROOF_Y, -10);

    R.solid(0.15, 0.5, 2.1, 4.2, ROOF_Y, -11.65);

    R.solid(0.15, 0.5, 2.1, 4.2, ROOF_Y, -8.35);

    // water tank + antenna on the roof
    R.cyl(m.bucket, 1.5, 1.3, -1.8, ROOF_Y + 0.4, -10.6);

    for (const dx of [-0.5, 0.5]) {
        for (const dz of [-0.5, 0.5]) {

            R.box(m.iron, 0.07, 0.4, 0.07, -1.8 + dx, ROOF_Y, -10.6 + dz);
        }
    }

    R.collider(1.6, 1.7, 1.6, -1.8, ROOF_Y, -10.6);

    // climb inside the tank on the roof to hide
    hideSpot(R, {
        x: -1.8, z: -10.6, w: 1.72, h: 2.0, ty: ROOF_Y + 1.0, d: 1.72,
        baseY: ROOF_Y, camY: 1.2, label: "inside the tank",
        exits: [
            [-1.8, -9.0], [-3.4, -10.6], [-0.2, -10.6], [-1.8, -12.0]
        ]
    });

    R.cyl(m.iron, 0.05, 2.8, 2.6, ROOF_Y, -8.3);

    const blinkMat = new THREE.MeshBasicMaterial({ color: 0xff2020 });

    R._m(U.sph, blinkMat, 0.14, 0.14, 0.14, 2.6, ROOF_Y + 2.85, -8.3, { keep: true });

    anim.flick.push({ mat: blinkMat, type: "blink", phase: 1.3 });

    // ----------------------------------------------------
    // LADDER  (east side of the room)
    // ----------------------------------------------------
    // (v23) the ladder is gone: a normal flight of steps leads up to the roof of the room
    const NST = 10, RISE = ROOF_Y / NST, RUN = 0.42, X_FOOT = 4.45 + NST * RUN;
    for (let i = 0; i < NST; i++) {
        const sx = X_FOOT - RUN * (i + 0.5);
        R.solid(RUN, RISE * (i + 1), 1.15, sx, 0, LADDER_Z);
    }
    for (const dz of [-0.62, 0.62]) {
        R.box(m.iron, 0.05, 0.9, 0.05, X_FOOT - 0.1, 0, LADDER_Z + dz);
        R.box(m.iron, 0.05, 0.9, 0.05, 4.7, ROOF_Y - 0.45, LADDER_Z + dz);
        R.box(m.iron, NST * RUN, 0.04, 0.04, X_FOOT - NST * RUN / 2, ROOF_Y * 0.5 + 0.55, LADDER_Z + dz, { rz: Math.atan2(ROOF_Y, NST * RUN) });
    }

    const trigMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });

    const up = new THREE.Mesh(U.box, trigMat);

    up.scale.set(1.1, ROOF_Y, 1.3);

    up.position.set(X_FOOT + 0.45, ROOF_Y / 2, LADDER_Z);

    up.visible = false;

    R.group.add(up);

    const down = new THREE.Mesh(U.box, trigMat);

    down.scale.set(1.4, 0.3, 1.3);

    down.position.set(3.4, ROOF_Y + 0.15, LADDER_Z);

    down.visible = false;

    R.group.add(down);

    const eyeBase = TERRACE_Y + 1.7;

    const eyeRoof = TERRACE_Y + ROOF_Y + 1.7;

    // The player can look at either trigger from the top or the bottom,
    // so BOTH triggers do whatever fits where the player is standing:
    // low = climb up, on the roof = climb down.
    const onRoof = () => {

        const p = getPlayer();

        return !!p && p.pos.y > TERRACE_Y + ROOF_Y * 0.5 + 1.7;
    };

    const climbUp = () => {

        const p = getPlayer();

        if (!p) return;

        events.emit("ladder");
        p.startPath([
            { x: X_FOOT + 0.45, y: eyeBase, z: LADDER_Z, t: 0.45 },
            { x: 4.9, y: eyeRoof + 0.05, z: LADDER_Z, t: 2.6 },
            { x: 3.4, y: eyeRoof, z: LADDER_Z, t: 0.7 }
        ], Math.PI / 2);
    };

    const climbDown = () => {

        const p = getPlayer();

        if (!p) return;

        p.startPath([
            { x: 4.9, y: eyeRoof + 0.05, z: LADDER_Z, t: 0.7 },
            { x: X_FOOT + 0.45, y: eyeBase, z: LADDER_Z, t: 2.4 }
        ], Math.PI / 2);
    };

    const prompt = () => onRoof()
        ? "Press E - Go down the steps"
        : "Press E - Go up the steps";

    const action = () => (onRoof() ? climbDown() : climbUp());

    up.userData.getPrompt = prompt;

    up.userData.interact = action;

    down.userData.getPrompt = prompt;

    down.userData.interact = action;

    interaction.add(up);

    interaction.add(down);

    // ----------------------------------------------------
    // INSIDE THE ROOM  -  the hostel owner's own room
    //   (a normal, neat room that was simply left behind: dust, old files, poor light)
    // ----------------------------------------------------

    // one dim warm bulb
    bulb(R, 0, -10, false, "T-R", {
        y: 2.55, top: 3.2, color: 0xffd9a0, light: 0xffc070
    });

    const oakM = new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 0.85 });
    const boxM = new THREE.MeshStandardMaterial({ color: 0x7a6548, roughness: 1 });
    const fileM = new THREE.MeshStandardMaterial({ color: 0xb9ad8c, roughness: 1 });
    const brassM = new THREE.MeshStandardMaterial({ color: 0x8a6a2c, roughness: 0.45, metalness: 0.7 });
    const lampM = new THREE.MeshBasicMaterial({ color: 0xffdfa0 });

    // ---- the owner's iron bed, along the east wall ----
    R.box(m.iron, 1.05, 0.06, 2.05, 3.3, 0.3, -10.95);

    for (const bx of [2.82, 3.78]) {
        for (const bz of [-11.93, -9.97]) {
            R.box(m.iron, 0.05, 0.3, 0.05, bx, 0, bz);
        }
    }

    R.box(m.iron, 1.05, 0.75, 0.05, 3.3, 0.3, -11.97);
    R.box(m.iron, 1.05, 0.45, 0.05, 3.3, 0.3, -9.95);
    R.box(m.mattress, 0.98, 0.18, 1.95, 3.3, 0.36, -10.95);
    R.box(m.pillow, 0.6, 0.1, 0.36, 3.3, 0.54, -11.65);
    R.box(m.blanket, 0.98, 0.05, 1.15, 3.3, 0.54, -10.35, { rz: 0.02 });
    R.collider(1.1, 0.8, 2.1, 3.3, 0, -10.95);

    // ---- writing desk + chair, by the east wall near the door ----
    R.box(oakM, 0.9, 0.06, 1.5, 3.3, 0.72, -8.7);

    for (const dx of [-0.4, 0.4]) {
        for (const dz of [-0.7, 0.7]) {
            R.box(oakM, 0.06, 0.72, 0.06, 3.3 + dx, 0, -8.7 + dz);
        }
    }

    R.box(oakM, 0.82, 0.2, 0.4, 3.3, 0.5, -8.7);                    // drawer box under the top
    R.collider(0.95, 0.8, 1.55, 3.3, 0, -8.7);

    chair(R, 2.35, -8.7, false);

    // on the desk: a stack of old files, an open register, a table lamp
    R.box(fileM, 0.3, 0.12, 0.22, 3.4, 0.78, -9.15, { ry: 0.12 });
    R.box(m.paper, 0.3, 0.02, 0.22, 3.38, 0.9, -9.14, { ry: -0.1 });
    R.box(oakM, 0.28, 0.03, 0.38, 3.2, 0.78, -8.55, { ry: 0.3 });
    R.box(m.paper, 0.26, 0.015, 0.17, 3.14, 0.81, -8.55, { ry: 0.3 });
    R.box(m.paper, 0.26, 0.015, 0.17, 3.27, 0.81, -8.62, { ry: 0.3 });
    R.cyl(brassM, 0.12, 0.03, 3.5, 0.78, -8.15);                     // lamp base
    R.cyl(brassM, 0.025, 0.28, 3.5, 0.78, -8.15);                    // lamp stem
    R.cyl(lampM, 0.2, 0.15, 3.5, 1.04, -8.15);                       // lamp shade (glows a little)

    // ---- the almirah (cupboard) on the west wall ----
    R.box(m.almirah, 0.55, 1.9, 1.1, -3.6, 0, -10.4);
    R.collider(0.6, 1.9, 1.15, -3.6, 0, -10.4);

    // ---- the register cabinet at the back wall: PUZZLE - the seven registers ----
    R.box(oakM, 2.1, 0.8, 0.5, 0, 0, -12.2);
    R.collider(2.1, 0.8, 0.5, 0, 0, -12.2);

    const spine = [0x5b2b24, 0x2b4a3e, 0x2e3a5b, 0x6a5a2c, 0x4a2f4a, 0x3d3d3d, 0x6b4a2a];

    for (let i = 0; i < 7; i++) {

        R.box(new THREE.MeshStandardMaterial({ color: spine[i], roughness: 0.9 }),
            0.15, 0.34 + (i % 3) * 0.02, 0.26, -0.9 + i * 0.3, 0.8, -12.2, { rz: i === 3 ? 0.08 : 0 });
    }

    addStation(R.interaction, R.group, {
        id: "candles", label: "Look at the seven registers",
        x: 0, y: 1.0, z: -11.45, sx: 2.4, sy: 0.9, sz: 1.0
    });

    // a wall shelf with more old files above the registers
    R.box(oakM, 1.9, 0.04, 0.28, 0, 1.25, -12.3);

    for (let i = 0; i < 5; i++) {
        R.box(fileM, 0.12, 0.26, 0.2, -0.7 + i * 0.32, 1.29, -12.3, { rz: i === 2 ? -0.1 : 0 });
    }

    // old photographs of boarders, a wall clock that stopped
    const photoTex = canvasTexture(256, 320, (g, w, h) => {

        g.fillStyle = "#b8a780"; g.fillRect(0, 0, w, h);

        g.fillStyle = "rgba(60,45,25,0.55)";

        for (let i = 0; i < 3; i++) {

            const px = 60 + i * 68;

            g.beginPath(); g.arc(px, 120, 20, 0, 6.28); g.fill();

            g.beginPath(); g.moveTo(px - 28, 230); g.quadraticCurveTo(px, 150, px + 28, 230); g.fill();
        }

        g.fillStyle = "rgba(40,30,15,0.5)"; g.font = "18px serif"; g.textAlign = "center";
        g.fillText("Boarders, 1998", w / 2, 285);

        for (let i = 0; i < 400; i++) { g.fillStyle = "rgba(90,70,40," + (Math.random() * 0.1) + ")"; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
    });

    if (photoTex) {

        const pm = new THREE.MeshStandardMaterial({ map: photoTex, roughness: 0.9 });

        for (const px of [-0.8, 0.0, 0.8]) {

            R.box(oakM, 0.46, 0.58, 0.03, px, 1.62, -12.38);
            R.pln(pm, 0.38, 0.5, px, 1.9, -12.355, { keep: true });
        }
    }

    const clockTex = canvasTexture(256, 256, (g, w, h) => {

        g.fillStyle = "#cfc5a8"; g.beginPath(); g.arc(128, 128, 120, 0, 6.28); g.fill();
        g.strokeStyle = "#2a2118"; g.lineWidth = 8; g.stroke();
        g.fillStyle = "#2a2118";

        for (let i = 0; i < 12; i++) {
            const a = i / 12 * 6.28;
            g.fillRect(128 + Math.sin(a) * 100 - 3, 128 - Math.cos(a) * 100 - 3, 6, 6);
        }

        g.lineWidth = 7; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(0.2) * 56, 128 - Math.cos(0.2) * 56); g.stroke();
        g.lineWidth = 4; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(2.1) * 84, 128 - Math.cos(2.1) * 84); g.stroke();
    });

    if (clockTex) {
        R.pln(new THREE.MeshStandardMaterial({ map: clockTex, roughness: 0.8 }), 0.5, 0.5, 1.45, 2.4, -12.36, { keep: true });
    }

    // storage boxes in the corner
    R.box(boxM, 0.6, 0.4, 0.5, 2.1, 0, -12.0, { ry: 0.05 });
    R.box(boxM, 0.5, 0.35, 0.45, 2.15, 0.4, -12.0, { ry: -0.12 });
    R.box(boxM, 0.55, 0.38, 0.5, 1.45, 0, -11.95, { ry: 0.1 });
    R.collider(1.3, 0.9, 0.7, 1.9, 0, -12.0);

    // one chair knocked over (the owner left in a hurry)
    chair(R, -1.0, -9.7, true);

    // puzzle 3: the fuse box on the wall beside the door (inside)
    R.box(m.iron, 0.7, 0.9, 0.1, -1.9, 1.15, -7.72);
    for (let i = 0; i < 6; i++) {
        R.box(m.dark, 0.05, 0.14, 0.06, -2.12 + i * 0.085, 1.25, -7.65);
    }
    R.box(m.wood, 0.1, 0.35, 0.06, -1.9, 0.95, -7.65);
    addStation(R.interaction, R.group, {
        id: "fuse", label: "Open the fuse box",
        x: -1.9, y: 1.15, z: -7.85, sx: 0.8, sy: 1.0, sz: 0.5
    });

    // puzzle 8: the lever without a handle + the hidden wall cupboard (secrets.js)
    addLeverSecret(R);

    // boarded window on the north wall
    for (let i = 0; i < 3; i++) {

        R.box(
            m.wood, 1.3, 0.14, 0.05,
            2.6, 1.3 + i * 0.28, -12.34,
            { rz: (i - 1) * 0.08 }
        );
    }

    // a place to hide
    cabinet(R, -3.56, -8.2, Math.PI / 2);

    // webs and spiders
    placeWeb(R, -3.84, 2.7, -12.2, 1.5, Math.PI / 2);

    placeWeb(R, 3.84, 2.8, -7.9, 1.5, -Math.PI / 2);

    placeWeb(R, 0.0, 2.9, -12.36, 1.6, 0);

    placeSpider(R, -3.8, 2.4, -12.2, 1.8, Math.PI / 2, Math.PI / 2);

    placeSpider(R, 0.3, 2.6, -12.34, 1.4, 0, Math.PI / 2);

    hangSpider(R, 1.0, -9.8, 1.0, 1.2);

    hangSpider(R, -0.6, -11.0, 0.7, 0.9);

    // ----------------------------------------------------
    // OUTSIDE ON THE TERRACE
    // ----------------------------------------------------

    // clothes line with old gardener dresses and cook uniforms (they sway)
    for (const px of [-10.5, -3.0]) {

        R.cyl(m.iron, 0.07, 2.3, px, 0, 10.5);
    }

    R.box(m.iron, 7.5, 0.02, 0.02, -6.75, 2.2, 10.5);

    // old clothes hanging on the line (they sway in the wind):
    // faded gardener dresses and cook's uniforms
    const clothMat = (color) => new THREE.MeshStandardMaterial({
        color, roughness: 1, side: THREE.DoubleSide
    });

    const dressMat = clothMat(0x4f5a3a);       // faded green gardener dress
    const patchMat = clothMat(0x6b4f2e);       // brown patches
    const coatMat = clothMat(0xa9a28a);        // yellowed cook coat
    const stainMat = clothMat(0x5a1a1a);       // old stains
    const buttonMat = clothMat(0x2a2620);

    const shapeMesh = (pts, mat) => {

        const sh = new THREE.Shape();

        pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));

        return new THREE.Mesh(new THREE.ShapeGeometry(sh), mat);
    };

    const garden = () => {

        const g = new THREE.Group();

        // shoulders, narrow waist, wide ragged hem
        g.add(shapeMesh([
            [-0.2, 0], [0.2, 0], [0.22, -0.4], [0.52, -1.36], [0.4, -1.3],
            [0.28, -1.42], [0.15, -1.32], [0.02, -1.44], [-0.12, -1.33],
            [-0.26, -1.43], [-0.4, -1.3], [-0.52, -1.38], [-0.22, -0.4]
        ], dressMat));

        const patch = shapeMesh([
            [-0.18, -0.8], [0.02, -0.82], [0.0, -1.0], [-0.2, -0.98]
        ], patchMat);

        patch.position.z = 0.004;

        g.add(patch);

        return g;
    };

    const cook = () => {

        const g = new THREE.Group();

        // coat with two hanging sleeves
        g.add(shapeMesh([
            [-0.58, 0], [-0.28, 0], [0.28, 0], [0.58, 0], [0.62, -0.62],
            [0.34, -0.66], [0.3, -1.05], [-0.3, -1.05], [-0.34, -0.66],
            [-0.62, -0.62]
        ], coatMat));

        const stain = shapeMesh([
            [0.02, -0.55], [0.18, -0.6], [0.14, -0.78], [-0.02, -0.74]
        ], stainMat);

        stain.position.z = 0.004;

        g.add(stain);

        for (let k = 0; k < 4; k++) {

            const b = new THREE.Mesh(U.sph, buttonMat);

            b.scale.set(0.035, 0.035, 0.02);

            b.position.set(-0.07, -0.15 - k * 0.22, 0.012);

            g.add(b);
        }

        return g;
    };

    ["garden", "cook", "garden", "cook", "garden"].forEach((kind, i) => {

        const pivot = new THREE.Group();

        pivot.position.set(-9.8 + i * 1.5, 2.2, 10.5);

        pivot.add(kind === "garden" ? garden() : cook());

        R.group.add(pivot);

        anim.sheets.push({
            pivot, phase: Math.random() * 6.28, amp: 0.1 + Math.random() * 0.1
        });
    });

    // water tanks
    for (const [tx, tz] of [[9, -11.5], [11.3, -10]]) {

        R.cyl(m.dark, 1.5, 1.5, tx, 0.5, tz);

        for (const dx of [-0.5, 0.5]) {
            for (const dz of [-0.5, 0.5]) {

                R.box(m.iron, 0.08, 0.5, 0.08, tx + dx, 0, tz + dz);
            }
        }

        R.collider(1.6, 2.0, 1.6, tx, 0, tz);

        // climb inside the water tank to hide
        hideSpot(R, {
            x: tx, z: tz, w: 1.72, h: 2.1, ty: 1.05, d: 1.72, camY: 1.3,
            label: "inside the tank",
            exits: [
                [tx, tz + 1.6], [tx - 1.6, tz], [tx + 1.6, tz], [tx, tz - 1.6]
            ]
        });
    }

    // antenna with a blinking red light
    R.cyl(m.iron, 0.07, 4.2, -10.5, 0, -11);

    R.box(m.iron, 1.2, 0.05, 0.05, -10.5, 3.6, -11);

    const blink2 = new THREE.MeshBasicMaterial({ color: 0xff2020 });

    R._m(U.sph, blink2, 0.16, 0.16, 0.16, -10.5, 4.3, -11, { keep: true });

    anim.flick.push({ mat: blink2, type: "blink", phase: 0 });

    R.collider(0.3, 4.2, 0.3, -10.5, 0, -11);

    // scarecrow watching the stairs
    {
        const sx = 9.5;
        const sz = 6.5;

        R.box(m.wood, 0.1, 2.3, 0.1, sx, 0, sz);

        R.box(m.wood, 1.6, 0.08, 0.08, sx, 1.6, sz);

        R.box(m.cloth, 0.5, 0.9, 0.2, sx, 0.9, sz);

        R.box(m.cloth, 0.3, 0.5, 0.1, sx - 0.65, 1.15, sz);

        R.box(m.cloth, 0.3, 0.5, 0.1, sx + 0.65, 1.15, sz);

        R.sph(m.paper, 0.4, sx, 2.05, sz);

        R.sph(m.dark, 0.08, sx - 0.1, 2.1, sz - 0.18);

        R.sph(m.dark, 0.08, sx + 0.1, 2.1, sz - 0.18);

        R.cyl(m.dark, 0.6, 0.06, sx, 2.2, sz);

        R.cyl(m.dark, 0.28, 0.25, sx, 2.25, sz);

        R.collider(1.6, 2.4, 0.5, sx, 0, sz);
    }

    // rusty cot, broken chairs, rubble, papers
    R.box(m.iron, 0.9, 0.05, 1.9, -9.5, 0.4, -6.5);

    for (const dx of [-0.4, 0.4]) {
        for (const dz of [-0.9, 0.9]) {

            R.box(m.iron, 0.05, 0.4, 0.05, -9.5 + dx, 0, -6.5 + dz);
        }
    }

    R.box(m.mattress, 0.85, 0.12, 1.8, -9.5, 0.45, -6.5, { rz: 0.05 });

    R.collider(1.0, 0.6, 2.0, -9.5, 0, -6.5);

    chair(R, 6.5, -2.5, true);

    chair(R, -6.0, 5.5, true);

    chair(R, 4.0, 8.0, false);

    for (let i = 0; i < 14; i++) {

        R.box(
            m.plaster, 0.1 + rng() * 0.25, 0.08, 0.1 + rng() * 0.25,
            -13 + rng() * 26, 0, -14 + rng() * 28,
            { ry: rng() * 6 }
        );
    }

    for (let i = 0; i < 12; i++) {

        R.pln(
            m.note, 0.25, 0.32,
            -13 + rng() * 26, 0.015, -13 + rng() * 26,
            { rx: -Math.PI / 2, rz: rng() * 6 }
        );
    }

    // (no blood and no red writing out here any more)

    // crows sitting on the wall
    for (let i = 0; i < 10; i++) {

        const side = Math.floor(rng() * 4);

        const t = -13 + rng() * 26;

        const cx = side === 0 ? t : side === 1 ? t : side === 2 ? -14.9 : 14.9;

        const cz = side === 0 ? -14.9 : side === 1 ? 14.9 : t;

        R.sph(m.dark, 0.3, cx, 1.35, cz);

        R.cone = R.cone || null;

        R._m(U.cone, m.dark, 0.1, 0.2, 0.1, cx + 0.12, 1.4, cz, { rz: -1.57 });
    }

    // ----------------------------------------------------
    // THE TWO KEYS OF THE LOCKED GROUND-FLOOR ROOMS  +  THE PAPER ON THE ROOF
    //   - key104: on the old rusty cot on the terrace (opens Room 104, the warden's store room)
    //   - key101: on top of the terrace room, under a stone, with Ramu's page (opens Room 101)
    //   You reach the roof by the ladder on the east side of the terrace room.
    // ----------------------------------------------------
    inventory.define("key104", { name: "Rusty key (Room 104)", kind: "key", icon: "\uD83D\uDDDD\uFE0F", text: "" });

    inventory.define("key101", { name: "Old brass key (Room 101)", kind: "key", icon: "\uD83D\uDDDD\uFE0F", text: "" });

    const keyMesh = (color, x, y, z, ry) => {

        const g = new THREE.Group();

        const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.6, emissive: 0x2a1c08 });

        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.011, 8, 16), mat);

        ring.rotation.x = Math.PI / 2;

        ring.position.x = -0.1;

        g.add(ring);

        const shaft = new THREE.Mesh(U.box, mat);

        shaft.scale.set(0.16, 0.016, 0.016);

        shaft.position.x = 0.02;

        g.add(shaft);

        for (const dx of [0.07, 0.1]) {

            const tooth = new THREE.Mesh(U.box, mat);

            tooth.scale.set(0.014, 0.016, 0.04);

            tooth.position.set(dx, 0, 0.02);

            g.add(tooth);
        }

        g.scale.setScalar(1.7);

        g.position.set(x, y, z);

        g.rotation.y = ry;

        scene.add(g);

        return g;
    };

    {
        // (v23) the keys lie somewhere different in every new game
        const ksp = () => (theCase() || {}).kspot || {};
        // all three places are built; only the one picked for THIS game is active (it changes with every new game)
        [[-9.5, TERRACE_Y + 0.56, -6.5], [6.9, TERRACE_Y + 0.04, -2.2], [-5.6, TERRACE_Y + 0.04, 5.9]].forEach((S4, i) => {
            const k4 = keyMesh(0x7a5a30, S4[0], S4[1], S4[2], 0.5);
            addPickup(interaction, scene, { id: "key104", mesh: k4, x: S4[0], y: S4[1] + 0.06, z: S4[2], size: 0.8, active: () => (ksp().k104 || 0) === i });
        });

        // the roof: a stone holds down a page, and the key lies beside it
        const RY = TERRACE_Y + ROOF_Y;

        [[2.3, -11.7], [-3.2, -8.1], [3.2, -8.6]].forEach((S1, i) => {
            const k1 = keyMesh(0xb08d3a, S1[0], RY + 0.12, S1[1], 1.1);
            addPickup(interaction, scene, { id: "key101", mesh: k1, x: S1[0], y: RY + 0.2, z: S1[1], size: 0.8, active: () => (ksp().k101 || 0) === i });
        });
        const px = 1.3, pz = -11.4;
        const page = new THREE.Mesh(U.box, m.note);
        page.scale.set(0.24, 0.008, 0.32);
        page.position.set(px, RY + 0.115, pz);

        page.rotation.y = 0.4;

        scene.add(page);

        const stone = new THREE.Mesh(U.box, new THREE.MeshStandardMaterial({ color: 0x6a665e, roughness: 1 }));

        stone.scale.set(0.12, 0.07, 0.1);

stone.position.set(px + 0.04, RY + 0.17, pz + 0.04);

        scene.add(stone);

        addReadable(interaction, scene, {
id: "roof_page", kind: "letter", mesh: page, x: px, y: RY + 0.2, z: pz, size: 0.7,
            title: "A page held down by a stone",
            text: "In Ramu's handwriting:\n\n\"This is the highest place in Heaven Hostel. From here I can see the whole compound, and the old graveyard behind the building.\n\nThe warden's cross stands at the back, a little apart from the others. Last night a light moved between the graves. Someone is still down there.\n\nI left the key of Room 101 somewhere on this roof. The boy who slept there saw what happened to the inspector. Read what he wrote. It is hidden under his mattress.\n\nThe key of the warden's store room is down on the terrace, where a tired boy would sit or lie on a hot night.\""
        });
    }

    // lanterns on poles (they flicker)
    R.box(m.iron, 0.4, 0.1, 0.4, 1.9, 2.75, -7.15);

    bulb(R, 1.9, -7.15, false, "T", {
        y: 2.55, top: 2.75, color: 0xffb060, light: 0xffa050
    });

    R.cyl(m.iron, 0.1, 2.6, -6.5, 0, 6.5);

    bulb(R, -6.5, 6.5, false, "T", {
        y: 2.6, top: 2.7, color: 0xffb060, light: 0xffa050
    });

    R.cyl(m.iron, 0.1, 2.6, 9.5, 0, -8.0);

    bulb(R, 9.5, -8.0, true, "T", {
        y: 2.6, top: 2.7, color: 0xffb060, light: 0xffa050
    });

    // webs + big spider by the door
    placeWeb(R, -1.2, 2.5, -7.34, 1.2, 0);

    placeSpider(R, -1.3, 2.3, -7.34, 1.4, 0, Math.PI / 2);

    R.finish();

    return R;
}