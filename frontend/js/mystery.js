import * as THREE from
"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

import { M, U, newBuilder, bulb, canvasTexture, getPlayer, frameHooks } from "./haunted.js";
import { createGhostModel } from "./ghostmodel.js";
import { inventory } from "./inventory.js";
import { audio } from "./audio.js";
import { story } from "./story.js";
import { events } from "./events.js";
import { tween } from "./secrets.js";
import { startOutro, initOutro } from "./outro.js";
import { openRoomGame } from "./puzzles.js";

// ======================================================
// RAMU'S HIDDEN ROOM  -  a quiet, peaceful place far below the graveyard
//
//   - the way in is a small stone door in the old graveyard behind the hostel. It is NOT THERE
//     at the start: the ground is plain ground (the cover below looks exactly like the rest).
//     When chapter 3 is finished the story says "reveal-grave": the ground shakes, the cover
//     drops away and the stone door rises out of the earth.
//   - E on the iron gate opens it. Behind it are real stone stairs (two flights and a landing)
//     that you simply WALK down: 30 steps, no ladder, no trapdoor, no loading screen.
//   - at the bottom a short passage leads to the room: warm light, clean walls, a sofa,
//     books, plants and a little game on the table. No ghost can follow you in here
//     (ghosts.suspended while you are below) and nothing scary happens.
//   - E on the bed with Ramu's letter ends the game (the ending scene).
//
// Edit the numbers below to move things.
// ======================================================

// the room (centre of the floor).  Everything inside is positioned relative to this.
export const ROOM = { x: -20.0, y: -6.0, z: 0.8, hx: 4.4, hz: 3.7 };

// the hole in the ground floor above the first flight of stairs (world x / z).  exterior.js leaves
// this rectangle out of the ground and fills it with a cover until the entrance is revealed.
export const ENTRANCE = { x0: -22.6, x1: -21.0, z0: -8.4, z1: -4.2 };

const PHONE = typeof navigator !== "undefined" && /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);

// ======================================================
// THE ROOM (built once, far below the graveyard)
// ======================================================
export function buildMystery(scene, cs, interaction) {

    initOutro(scene);

    const ctx = { scene, cs, floorNumber: 1, floorHeight: ROOM.y, interaction };

    const R = newBuilder(ctx, ROOM.x, ROOM.y, ROOM.z);

    const m = M();

    const std = (color, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: 1 }, extra || {}));

    // warm, clean colours
    const plaster = std(0xe0d2b4, { emissive: 0x1c160c });

    const wood = std(0x9a7448);

    const darkWood = std(0x6a4a2c);

    const iron = std(0x4a4a4c, { roughness: 0.6, metalness: 0.5 });

    const sheet = std(0xf2ecdc);

    const blanket = std(0x4a78a8);

    const cloth = std(0xd9c79c, { emissive: 0x2a2418 });

    const paper = std(0xf0e8cc, { emissive: 0x2a2618 });

    const { hx, hz } = ROOM;

    const W = hx * 2 + 0.6, D = hz * 2 + 0.6;

    // ---- floor: light wooden planks ----
    const plankTex = canvasTexture(256, 256, (g, w, h) => {

        g.fillStyle = "#b08a5a"; g.fillRect(0, 0, w, h);

        for (let i = 0; i < 8; i++) {

            const sh = 150 + Math.floor(Math.random() * 30);

            g.fillStyle = "rgb(" + sh + "," + Math.floor(sh * 0.75) + "," + Math.floor(sh * 0.5) + ")";

            g.fillRect(0, i * 32, w, 31);

            g.fillStyle = "rgba(60,40,20,0.35)"; g.fillRect(0, i * 32 + 31, w, 1);
        }
    });

    if (plankTex) { plankTex.wrapS = plankTex.wrapT = THREE.RepeatWrapping; plankTex.repeat.set(3, 2); }

    const floorM = new THREE.MeshStandardMaterial({ map: plankTex || null, color: plankTex ? 0xffffff : 0x9a7448, roughness: 0.9 });

    R.box(floorM, hx * 2, 0.1, hz * 2, 0, -0.1, 0);

    cs.platforms.push({
        x0: ROOM.x - hx, x1: ROOM.x + hx, z0: ROOM.z - hz, z1: ROOM.z + hz, y: ROOM.y
    });

    // ---- walls (the north wall has the doorway to the stairs) ----
    const wall = (w, d, x, z) => {

        R.box(plaster, w, 3.4, d, x, 0, z);

        R.collider(w, 3.4, d, x, 0, z);
    };

    const DOORW = 1.3;

    const sideW = (W - DOORW) / 2;

    wall(sideW, 0.3, -(DOORW / 2 + sideW / 2), -hz - 0.15);

    wall(sideW, 0.3, (DOORW / 2 + sideW / 2), -hz - 0.15);

    R.box(plaster, DOORW, 1.2, 0.3, 0, 2.2, -hz - 0.15);

    wall(W, 0.3, 0, hz + 0.15);

    wall(0.3, D, -hx - 0.15, 0);

    wall(0.3, D, hx + 0.15, 0);

    // wooden door frame
    R.box(darkWood, 0.1, 2.2, 0.36, -DOORW / 2, 0, -hz - 0.15);

    R.box(darkWood, 0.1, 2.2, 0.36, DOORW / 2, 0, -hz - 0.15);

    R.box(darkWood, DOORW + 0.2, 0.12, 0.36, 0, 2.2, -hz - 0.15);

    // ceiling with wooden beams
    R.box(plaster, W, 0.3, D, 0, 3.3, 0);

    for (const bz of [-2.4, 0, 2.4]) R.box(darkWood, hx * 2, 0.16, 0.22, 0, 3.15, bz);

    // wooden panelling along the lower walls
    R.box(darkWood, hx * 2, 0.9, 0.04, 0, 0, hz - 0.02);

    R.box(darkWood, 0.04, 0.9, hz * 2, -hx + 0.02, 0, 0);

    R.box(darkWood, 0.04, 0.9, hz * 2, hx - 0.02, 0, 0);

    R.box(darkWood, (W - DOORW) / 2 - 0.2, 0.9, 0.04, -2.6, 0, -hz + 0.02);

    R.box(darkWood, (W - DOORW) / 2 - 0.2, 0.9, 0.04, 2.6, 0, -hz + 0.02);

    // ------------------------------------------------ a child's drawing kit (crayon look)
    const FONT = '"Comic Sans MS","Segoe Print","Bradley Hand",cursive';

    const jit = (n) => (Math.random() - 0.5) * n;

    const line = (g, pts, col, wd) => {

        g.strokeStyle = col; g.lineWidth = wd || 4; g.lineCap = "round"; g.lineJoin = "round";

        g.beginPath();

        pts.forEach(([x, y], i) => { if (i) g.lineTo(x + jit(2.5), y + jit(2.5)); else g.moveTo(x, y); });

        g.stroke();
    };

    const fillC = (g, x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x + jit(1.5), y + jit(1.5), r, 0, Math.PI * 2); g.fill(); };

    const txt = (g, t, x, y, sz, col) => { g.font = sz + "px " + FONT; g.fillStyle = col || "#2a2a60"; g.fillText(t, x, y); };

    const kid = (g, x, y, s, col, mood) => {

        fillC(g, x, y, 13 * s, "#f0c8a0");

        line(g, [[x, y + 13 * s], [x, y + 50 * s]], col, 5 * s);

        line(g, [[x - 20 * s, y + 30 * s], [x, y + 24 * s], [x + 20 * s, y + 30 * s]], col, 4 * s);

        line(g, [[x, y + 50 * s], [x - 14 * s, y + 78 * s]], col, 4 * s);

        line(g, [[x, y + 50 * s], [x + 14 * s, y + 78 * s]], col, 4 * s);

        fillC(g, x - 4 * s, y - 2 * s, 1.6 * s, "#222"); fillC(g, x + 4 * s, y - 2 * s, 1.6 * s, "#222");

        line(g, mood === "sad" ? [[x - 5 * s, y + 7 * s], [x, y + 4 * s], [x + 5 * s, y + 7 * s]] : [[x - 5 * s, y + 4 * s], [x, y + 8 * s], [x + 5 * s, y + 4 * s]], "#222", 1.8 * s);

        if (mood === "sad") { line(g, [[x - 5 * s, y + 1], [x - 6 * s, y + 14 * s]], "#59a8ff", 1.6 * s); }
    };

    const tree = (g, x, y, s) => {

        line(g, [[x, y], [x, y - 90 * s]], "#6a4020", 14 * s);

        for (const [dx, dy, r] of [[0, -110, 46], [-38, -86, 32], [38, -88, 33], [4, -140, 30]]) fillC(g, x + dx * s, y + dy * s, r * s, "#2f8a3a");
    };

    const sun = (g, x, y, r) => {

        fillC(g, x, y, r, "#ffd23a");

        for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; line(g, [[x + Math.cos(a) * (r + 5), y + Math.sin(a) * (r + 5)], [x + Math.cos(a) * (r + 18), y + Math.sin(a) * (r + 18)]], "#ffb41a", 4); }
    };

    const sheetTex = (bg, draw) => canvasTexture(512, 384, (g, w, h) => {

        g.fillStyle = bg; g.fillRect(0, 0, w, h);

        for (let i = 0; i < 400; i++) { g.fillStyle = "rgba(90,70,40," + (Math.random() * 0.07) + ")"; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }

        draw(g, w, h);

        g.fillStyle = "rgba(235,225,175,.82)"; g.fillRect(8, 0, 56, 16); g.fillRect(w - 64, 0, 56, 16);

        g.strokeStyle = "rgba(60,45,25,.55)"; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4);
    });

    // ------------------------------------------------ his drawings and his memories
    const D_ = {

        village: sheetTex("#e4e2c2", (g, w, h) => {
            sun(g, 70, 70, 28); g.fillStyle = "#5aa84a"; g.fillRect(0, h - 90, w, 90); tree(g, w / 2 + 40, h - 90, 1.1);
            g.fillStyle = "#c46a3a"; g.fillRect(40, h - 180, 90, 90); g.fillStyle = "#8a2a20"; g.beginPath(); g.moveTo(30, h - 180); g.lineTo(85, h - 230); g.lineTo(140, h - 180); g.fill();
            kid(g, 170, h - 150, 0.9, "#c8302a"); kid(g, 215, h - 150, 0.9, "#2a50c8"); kid(g, 192, h - 128, 0.55, "#2a9a40");
            txt(g, "KOTHAPALLI - my home", 30, 36, 30, "#7a2a20"); txt(g, "Amma  Nanna  Ramu", 28, h - 14, 24, "#222");
        }),

        bangles: sheetTex("#efe0d0", (g, w, h) => {
            kid(g, 150, 110, 1.6, "#c8302a");
            for (let k = 0; k < 4; k++) { g.strokeStyle = "#ffcc22"; g.lineWidth = 4; g.beginPath(); g.arc(98 + k * 5, 168 + k * 3, 11, 0, 7); g.stroke(); }
            txt(g, "Amma's bangles", 270, 90, 30, "#b01818"); txt(g, "Amma sold them", 270, 140, 24); txt(g, "for my fees.", 270, 172, 24); txt(g, "I will buy them", 270, 230, 24, "#1a6a2a"); txt(g, "back one day!", 270, 262, 24, "#1a6a2a");
            line(g, [[260, 290], [470, 290]], "#999", 2);
        }),

        bus: sheetTex("#dfe8f0", (g, w, h) => {
            g.fillStyle = "#e8b020"; g.fillRect(60, 130, 340, 120); g.fillStyle = "#b0e0ff";
            for (let k = 0; k < 5; k++) g.fillRect(80 + k * 62, 150, 48, 40);
            fillC(g, 130, 255, 28, "#222"); fillC(g, 330, 255, 28, "#222");
            kid(g, 266, 160, 0.4, "#2a50c8"); line(g, [[250, 160], [235, 140]], "#2a50c8", 3);
            txt(g, "the bus to the city", 90, 70, 34, "#333"); txt(g, "bye bye Kothapalli", 110, 330, 26, "#7a2a20");
        }),

        hostel: sheetTex("#2a2c3a", (g, w, h) => {
            g.fillStyle = "#4a4a58"; g.fillRect(90, 80, 330, 230);
            for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) { g.fillStyle = (r + c) % 5 === 0 ? "#ffd860" : "#15151c"; g.fillRect(110 + c * 52, 100 + r * 70, 34, 44); }
            fillC(g, 430, 60, 22, "#e8e8d0");
            txt(g, "HEAVEN HOSTEL", 120, 52, 34, "#e8e0b0"); txt(g, "(it does not feel like heaven)", 100, 346, 22, "#c0b8e0");
        }),

        laugh: sheetTex("#d8d0c0", (g, w, h) => {
            for (let k = 0; k < 5; k++) { kid(g, 70 + k * 74, 120 - (k % 2) * 14, 0.9, "#555", ""); txt(g, "HA HA", 44 + k * 74, 96 - (k % 2) * 14, 20, "#a01818"); }
            kid(g, 260, 250, 0.9, "#c8302a", "sad"); txt(g, "me", 246, 360, 24);
            for (let k = 0; k < 30; k++) line(g, [[20 + Math.random() * 470, 20 + Math.random() * 120], [20 + Math.random() * 470, 20 + Math.random() * 120]], "rgba(20,20,20,.25)", 2);
        }),

        terrace: sheetTex("#10162e", (g, w, h) => {
            for (let k = 0; k < 40; k++) fillC(g, Math.random() * w, Math.random() * 150, 1.6, "#fff6c0");
            g.fillStyle = "#3a3a44"; g.fillRect(0, h - 90, w, 90); kid(g, 250, h - 190, 1.0, "#c8a03a");
            line(g, [[270, h - 150], [300, h - 190]], "#c8a03a", 4); g.fillStyle = "#101010"; g.fillRect(296, h - 218, 14, 24);
            for (let k = 0; k < 4; k++) line(g, [[320 + k * 10, h - 200], [320 + k * 10, h - 200 - 6 - k * 5]], "#7fd0ff", 3);
            txt(g, "the only place with signal", 40, 40, 26, "#e8e0b0"); txt(g, "\"Amma, I am fine.\"", 120, 350, 28, "#ffe08a");
        }),

        promises: sheetTex("#f0ecd0", (g, w, h) => {
            for (let k = 0; k < 9; k++) line(g, [[0, 70 + k * 34], [w, 70 + k * 34]], "#8ab0d8", 1.5);
            line(g, [[60, 0], [60, h]], "#d86a6a", 2);
            txt(g, "MY PROMISES", 120, 44, 34, "#1a2a80");
            txt(g, "1. Make Amma proud", 76, 100, 24); txt(g, "2. Fix Nanna's roof", 76, 134, 24); txt(g, "3. Buy back the bangles", 76, 168, 24);
            txt(g, "4. Find one friend", 76, 202, 24); txt(g, "5. Do not cry at night", 76, 236, 24);
            line(g, [[70, 106], [82, 116], [106, 92]], "#1a8a2a", 4); line(g, [[70, 140], [82, 150], [106, 126]], "#1a8a2a", 4);
            txt(g, "(I am trying, Amma)", 130, 320, 24, "#a01818");
        }),

        star: sheetTex("#e8dcc0", (g, w, h) => {
            g.fillStyle = "#ffcf2a"; g.beginPath();
            for (let k = 0; k < 10; k++) { const r = k % 2 ? 50 : 120, a = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(256 + Math.cos(a) * r, 170 + Math.sin(a) * r); }
            g.fill(); g.strokeStyle = "#b07a00"; g.lineWidth = 5; g.stroke();
            txt(g, "FIRST", 196, 190, 46, "#7a2a20"); txt(g, "Amma will be so happy", 90, 350, 28, "#1a2a80");
        }),

        gopal: sheetTex("#d6e6d0", (g, w, h) => {
            g.fillStyle = "#5aa84a"; g.fillRect(0, h - 80, w, 80); kid(g, 170, 130, 1.5, "#c8302a"); kid(g, 330, 130, 1.5, "#2a9a40");
            line(g, [[360, 160], [430, 110]], "#6a4020", 9); fillC(g, 440, 100, 10, "#b02020");
            txt(g, "Gopal never laughed.", 60, 46, 30, "#1a2a80"); txt(g, "maybe he is my friend?", 70, 350, 28, "#7a2a20");
        }),

        calendar: sheetTex("#f4f0e0", (g, w, h) => {
            txt(g, "OCTOBER", 170, 50, 36, "#a01818");
            for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) {
                const n = r * 7 + c + 1; if (n > 31) continue;
                g.strokeStyle = "#999"; g.strokeRect(36 + c * 62, 80 + r * 52, 58, 48); txt(g, String(n), 44 + c * 62, 108 + r * 52, 20, "#333");
                if (n < 24) { line(g, [[40 + c * 62, 84 + r * 52], [90 + c * 62, 122 + r * 52]], "#c02020", 3); line(g, [[90 + c * 62, 84 + r * 52], [40 + c * 62, 122 + r * 52]], "#c02020", 3); }
            }
            g.strokeStyle = "#1a8a2a"; g.lineWidth = 5; g.beginPath(); g.arc(36 + 3 * 62 + 29, 80 + 3 * 52 + 24, 30, 0, 7); g.stroke();
            txt(g, "DASARA - going home!", 100, 370, 26, "#1a8a2a");
        }),

        roof: sheetTex("#e6dfc8", (g, w, h) => {
            g.fillStyle = "#c46a3a"; g.fillRect(110, 190, 220, 130); g.fillStyle = "#8a2a20"; g.beginPath(); g.moveTo(90, 190); g.lineTo(220, 100); g.lineTo(350, 190); g.fill();
            g.fillStyle = "#e6dfc8"; g.fillRect(190, 140, 50, 36); line(g, [[390, 280], [450, 190]], "#6a4020", 8); g.fillStyle = "#666"; g.fillRect(432, 176, 40, 22);
            txt(g, "Nanna's roof has a hole", 50, 46, 28, "#1a2a80"); txt(g, "I will fix it at Dasara.", 60, 352, 28, "#1a8a2a");
        }),

        swing: sheetTex("#dfe0e8", (g, w, h) => {
            g.fillStyle = "#5a5a48"; g.fillRect(0, h - 60, w, 60); line(g, [[256, h - 60], [256, 100]], "#4a3a28", 16); line(g, [[256, 110], [160, 120]], "#4a3a28", 10); line(g, [[256, 110], [352, 120]], "#4a3a28", 10);
            line(g, [[190, 125], [190, 250]], "#333", 3); line(g, [[250, 125], [250, 250]], "#333", 3); g.fillStyle = "#7a5a30"; g.fillRect(186, 250, 68, 12);
            g.fillStyle = "#fff"; g.fillRect(380, 90, 90, 60); line(g, [[380, 90], [425, 125], [470, 90]], "#888", 2);
            txt(g, "where I sit and watch the gate", 40, 44, 26, "#1a2a80"); txt(g, "my letter is safe inside", 70, 350, 26, "#a01818");
        })
    };

    const arts = [];

    const art = (tex, wd, ht, wallId, pos, y, caption) => {

        const off = 0.03;

        let px, pz, ry;

        if (wallId === "N") { px = pos; pz = -hz + off; ry = 0; }
        else if (wallId === "S") { px = pos; pz = hz - off; ry = Math.PI; }
        else if (wallId === "W") { px = -hx + off; pz = pos; ry = Math.PI / 2; }
        else { px = hx - off; pz = pos; ry = -Math.PI / 2; }

        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(wd, ht), new THREE.MeshBasicMaterial({ map: tex, color: 0xb4ab98 }));

        mesh.position.set(px, y, pz);

        mesh.rotation.y = ry;

        R.group.add(mesh);

        arts.push({ px, pz, ry, y, wd, ht, caption });
    };

    art(D_.village, 1.5, 1.13, "N", -1.45, 1.75, "A drawing of a village: a big tamarind tree, a small house, and three people holding hands.\n'KOTHAPALLI - my home.'");
    art(D_.bangles, 1.4, 1.05, "N", -3.1, 1.75, "'Amma sold her bangles for my fees. I will buy them back one day.'");
    art(D_.bus, 1.4, 1.05, "N", 2.9, 1.75, "A yellow bus, and a small boy waving from the window.\n'Bye bye Kothapalli.'");
    art(D_.gopal, 1.4, 1.05, "W", -2.4, 1.75, "'Gopal never laughed. Maybe he is my friend?'");
    art(D_.calendar, 1.3, 1.0, "W", 0.3, 2.15, "Every day crossed off, up to one circled in green:\n'DASARA - going home!'");
    art(D_.swing, 1.4, 1.05, "W", 2.7, 1.75, "A swing under a tree, and a letter drawn inside the seat.\n'My letter is safe inside.'");
    art(D_.promises, 1.4, 1.05, "E", -1.3, 1.9, "'MY PROMISES: make Amma proud. Fix Nanna's roof. Buy back the bangles. Find one friend. Do not cry at night.'\nTwo are ticked. The rest are not.");
    art(D_.star, 1.2, 0.9, "E", 0.9, 1.9, "A gold star. 'FIRST. Amma will be so happy.'");
    art(D_.roof, 1.4, 1.05, "E", 2.7, 1.75, "'Nanna's roof has a hole. I will fix it at Dasara.'");
    art(D_.terrace, 1.4, 1.05, "S", 1.7, 1.75, "A boy on a roof at night, holding a phone to the stars.\n'The only place with signal. Amma, I am fine.'");


    // ------------------------------------------------ the rug (warm patterns) in the middle
    const rugTex = canvasTexture(256, 180, (g, w, h) => {

        g.fillStyle = "#8a3a2c"; g.fillRect(0, 0, w, h);

        g.strokeStyle = "#e8c878"; g.lineWidth = 6; g.strokeRect(10, 10, w - 20, h - 20);

        g.strokeStyle = "#2c5a6a"; g.lineWidth = 4; g.strokeRect(24, 24, w - 48, h - 48);

        g.fillStyle = "#e8c878";

        for (let i = 0; i < 5; i++) {

            const cx = 48 + i * 40;

            g.beginPath(); g.moveTo(cx, h / 2 - 20); g.lineTo(cx + 14, h / 2); g.lineTo(cx, h / 2 + 20); g.lineTo(cx - 14, h / 2); g.closePath(); g.fill();
        }
    });

    R.decal(new THREE.MeshStandardMaterial({ map: rugTex || null, color: rugTex ? 0xffffff : 0x8a3a2c, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }), 3.4, 2.4, 0, 1.5, 0);

    // ------------------------------------------------ the bed (west wall)  [the ending happens here]
    const bx = -hx + 0.75, bz = 0.3;

    for (const dx of [-0.42, 0.42]) {

        for (const dz of [-0.95, 0.95]) {

            R.box(wood, 0.07, 0.4, 0.07, bx + dx, 0, bz + dz);
        }
    }

    R.box(wood, 0.95, 0.05, 2.0, bx, 0.4, bz);

    R.box(sheet, 0.9, 0.12, 1.9, bx, 0.45, bz);

    R.box(blanket, 0.92, 0.06, 1.1, bx, 0.57, bz + 0.4);

    R.box(sheet, 0.5, 0.1, 0.3, bx, 0.57, bz - 0.8);

    R.box(darkWood, 1.0, 0.7, 0.05, bx, 0.4, bz - 1.0);

    R.collider(1.0, 0.7, 2.1, bx, 0, bz);

    // the village shirt, folded at the foot of the bed
    R._m(U.box, cloth, 0.4, 0.07, 0.34, bx, 0.62, bz + 0.78, { keep: true, ry: 0.15 });

    // a little table with a lamp beside the bed
    R.box(wood, 0.45, 0.04, 0.45, -hx + 0.35, 0.5, bz - 1.35);

    R.box(wood, 0.05, 0.5, 0.05, -hx + 0.2, 0, bz - 1.5);

    R.box(wood, 0.05, 0.5, 0.05, -hx + 0.5, 0, bz - 1.2);

    const lampGlow = new THREE.MeshBasicMaterial({ color: 0xb4bfcc });

    R.cyl(iron, 0.14, 0.03, -hx + 0.35, 0.54, bz - 1.35);

    R.cyl(lampGlow, 0.22, 0.18, -hx + 0.35, 0.6, bz - 1.35);

    // ------------------------------------------------ the desk (east wall) with his school bag and books
    const dx0 = hx - 0.8, dz0 = -1.3;

    R.box(wood, 0.7, 0.05, 1.5, dx0, 0.74, dz0);

    for (const sx of [-0.3, 0.3]) {

        for (const sz of [-0.65, 0.65]) {

            R.box(wood, 0.05, 0.74, 0.05, dx0 + sx, 0, dz0 + sz);
        }
    }

    R.collider(0.75, 0.8, 1.55, dx0, 0, dz0);

    R.box(darkWood, 0.34, 0.3, 0.42, dx0, 0.79, dz0 - 0.4);

    R.box(paper, 0.22, 0.1, 0.3, dx0 - 0.05, 0.79, dz0 + 0.2, { ry: 0.3 });

    R.box(std(0x2a5a8a), 0.2, 0.08, 0.28, dx0 - 0.05, 0.89, dz0 + 0.2, { ry: -0.2 });

    R.cyl(lampGlow, 0.16, 0.16, dx0 + 0.15, 0.8, dz0 - 0.1);

    // a chair at the desk
    R.box(wood, 0.45, 0.05, 0.45, dx0 - 0.85, 0.45, dz0 + 0.1);

    R.box(wood, 0.05, 0.45, 0.45, dx0 - 1.05, 0.45, dz0 + 0.1);

    R.collider(0.5, 0.9, 0.5, dx0 - 0.85, 0, dz0 + 0.1);

    // ------------------------------------------------ a comfortable sofa (south wall), armchairs, coffee table
    const teal = std(0x3f7f7a), mustard = std(0xc9a040), cream = std(0xe8dcc0);

    R.box(teal, 1.9, 0.4, 0.85, 0, 0, hz - 0.5);

    R.box(teal, 1.9, 0.55, 0.2, 0, 0.4, hz - 0.18);

    R.box(teal, 0.2, 0.35, 0.85, -0.95, 0.4, hz - 0.5);

    R.box(teal, 0.2, 0.35, 0.85, 0.95, 0.4, hz - 0.5);

    R.box(mustard, 0.8, 0.16, 0.6, -0.4, 0.4, hz - 0.55);

    R.box(mustard, 0.8, 0.16, 0.6, 0.4, 0.4, hz - 0.55);

    R.collider(2.0, 0.95, 0.95, 0, 0, hz - 0.5);

    for (const ax of [-2.5, 2.5]) {

        R.box(std(0x8a5a3a), 0.9, 0.4, 0.8, ax, 0, hz - 0.8);

        R.box(std(0x8a5a3a), 0.9, 0.5, 0.18, ax, 0.4, hz - 0.3);

        R.box(cream, 0.6, 0.12, 0.5, ax, 0.4, hz - 0.85);

        R.collider(0.95, 0.95, 0.85, ax, 0, hz - 0.8);
    }

    // coffee table with tea cups and a bowl of fruit
    R.box(wood, 1.1, 0.05, 0.6, 0, 0.42, hz - 1.9);

    for (const sx of [-0.5, 0.5]) for (const sz of [-0.25, 0.25]) R.box(wood, 0.05, 0.42, 0.05, sx, 0, hz - 1.9 + sz);

    R.collider(1.15, 0.5, 0.65, 0, 0, hz - 1.9);

    R.cyl(sheet, 0.1, 0.07, -0.3, 0.47, hz - 1.85);

    R.cyl(sheet, 0.1, 0.07, -0.1, 0.47, hz - 1.95);

    R.cyl(darkWood, 0.28, 0.06, 0.3, 0.47, hz - 1.9);

    for (const [fx, fz, fc] of [[0.26, hz - 1.88, 0xe08a2a], [0.34, hz - 1.92, 0xd8602a], [0.3, hz - 1.84, 0xe8b030]]) R.sph(std(fc), 0.08, fx, 0.56, fz);

    // ------------------------------------------------ the bookshelf (north wall, right of the doorway)
    const bsx = 1.6, bsz = -hz + 0.22;

    R.box(darkWood, 1.3, 2.0, 0.36, bsx, 0, bsz);

    R.collider(1.3, 2.0, 0.4, bsx, 0, bsz);

    const spines = [0xa84a3a, 0x3a6a4a, 0x3a5a8a, 0xc9a040, 0x7a4a7a, 0x4a8a8a, 0xb07040];

    for (let row = 0; row < 4; row++) {

        R.box(wood, 1.2, 0.03, 0.34, bsx, 0.1 + row * 0.5, bsz + 0.02);

        for (let k = 0; k < 9; k++) {

            R.box(std(spines[(k + row * 3) % spines.length]), 0.11, 0.34 + (k % 3) * 0.04, 0.24, bsx - 0.5 + k * 0.125, 0.13 + row * 0.5, bsz + 0.04);
        }
    }

    // ------------------------------------------------ plants in the corners
    const pot = std(0xa8603a), leaf = std(0x3f8a3f), leaf2 = std(0x5aa050);

    const plant = (x, z, s) => {

        R.cyl(pot, 0.4, 0.34, x, 0, z);

        for (const [ox, oy, oz, d] of [[0, 0.55, 0, 0.5], [0.15, 0.75, 0.05, 0.38], [-0.14, 0.7, -0.08, 0.4], [0.04, 0.95, -0.1, 0.32]]) {

            R.sph(oy > 0.7 ? leaf2 : leaf, d * s, x + ox * s, oy * s + 0.2, z + oz * s);
        }

        R.collider(0.45, 0.9, 0.45, x, 0, z);
    };

    plant(-hx + 0.4, hz - 0.45, 1.2);

    plant(hx - 0.4, hz - 0.45, 1.1);

    plant(hx - 0.45, -hz + 0.5, 1.0);

    // a floor lamp beside the sofa
    R.cyl(iron, 0.3, 0.03, 1.55, 0, hz - 0.35);

    R.cyl(iron, 0.04, 1.5, 1.55, 0, hz - 0.35);

    R.cyl(lampGlow, 0.38, 0.3, 1.55, 1.4, hz - 0.35);

    // ------------------------------------------------ windows with a quiet evening view (south wall)
    const viewTex = canvasTexture(256, 256, (g, w, h) => {

        const sky = g.createLinearGradient(0, 0, 0, h * 0.7);

        sky.addColorStop(0, "#7aa8d8"); sky.addColorStop(0.6, "#f0c890"); sky.addColorStop(1, "#f8e0b0");

        g.fillStyle = sky; g.fillRect(0, 0, w, h);

        g.fillStyle = "#7a9a6a"; g.beginPath(); g.moveTo(0, h * 0.7); g.quadraticCurveTo(w * 0.3, h * 0.5, w * 0.6, h * 0.72); g.quadraticCurveTo(w * 0.85, h * 0.6, w, h * 0.68); g.lineTo(w, h); g.lineTo(0, h); g.fill();

        g.fillStyle = "#5a8a4a"; g.fillRect(0, h * 0.82, w, h * 0.18);

        g.fillStyle = "#6a4a30"; g.fillRect(w * 0.7, h * 0.55, 8, h * 0.3);

        g.fillStyle = "#3f7a3a"; g.beginPath(); g.arc(w * 0.7 + 4, h * 0.5, 30, 0, 7); g.fill();

        g.fillStyle = "#fff4cc"; g.beginPath(); g.arc(w * 0.25, h * 0.22, 16, 0, 7); g.fill();
    });

    for (const wx of [-1.3, 3.2]) {

        const view = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.0), new THREE.MeshBasicMaterial({ map: viewTex || null, color: viewTex ? 0xffffff : 0xf0d8a0 }));

        view.position.set(wx, 1.75, hz - 0.04);

        view.rotation.y = Math.PI;

        R.group.add(view);

        R.box(darkWood, 1.2, 0.1, 0.08, wx, 2.2, hz - 0.06);

        R.box(darkWood, 1.2, 0.1, 0.08, wx, 1.2, hz - 0.06);

        R.box(darkWood, 0.1, 1.1, 0.08, wx - 0.55, 1.15, hz - 0.06);

        R.box(darkWood, 0.1, 1.1, 0.08, wx + 0.55, 1.15, hz - 0.06);

        R.box(darkWood, 0.04, 1.0, 0.06, wx, 1.2, hz - 0.06);

        R.box(std(0xd8a888), 0.28, 1.35, 0.06, wx - 0.78, 1.0, hz - 0.1);

        R.box(std(0xd8a888), 0.28, 1.35, 0.06, wx + 0.78, 1.0, hz - 0.1);
    }

    // a string of small cold lights along the south wall
    const fairy = new THREE.MeshBasicMaterial({ color: 0xb4bfcc });

    for (let i = 0; i < 24; i++) {

        const fx = -4.1 + i * 0.36;

        R._m(U.sph, fairy, 0.07, 0.07, 0.07, fx, 2.8 - Math.sin((i / 23) * Math.PI * 3) * 0.1, hz - 0.1, { keep: true });
    }

    // ------------------------------------------------ THE LITTLE GAME: a wooden table with a board
    const gx = 1.9, gz = -0.4;

    R.box(wood, 0.95, 0.06, 0.95, gx, 0.7, gz);

    for (const sx of [-0.4, 0.4]) for (const sz of [-0.4, 0.4]) R.box(wood, 0.06, 0.7, 0.06, gx + sx, 0, gz + sz);

    const boardTex = canvasTexture(256, 256, (g, w, h) => {

        g.fillStyle = "#d8b878"; g.fillRect(0, 0, w, h);

        g.strokeStyle = "#5a3a1a"; g.lineWidth = 5;

        for (let i = 1; i < 3; i++) {

            g.beginPath(); g.moveTo(i * w / 3, 14); g.lineTo(i * w / 3, h - 14); g.stroke();

            g.beginPath(); g.moveTo(14, i * h / 3); g.lineTo(w - 14, i * h / 3); g.stroke();
        }

        g.strokeStyle = "#8a4a2a"; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8);
    });

    R._m(U.pln, new THREE.MeshStandardMaterial({ map: boardTex || null, color: boardTex ? 0xffffff : 0xd8b878, roughness: 0.8 }), 0.7, 0.7, 1, gx, 0.735, gz, { rx: -Math.PI / 2 });

    const coin = std(0xc9a030, { metalness: 0.6, roughness: 0.4 });

    const bangle = std(0x3aa0a0, { transparent: true, opacity: 0.85 });

    R.cyl(coin, 0.09, 0.02, gx - 0.45, 0.735, gz + 0.3);

    R.cyl(coin, 0.09, 0.02, gx - 0.43, 0.755, gz + 0.3);

    R.cyl(bangle, 0.12, 0.016, gx + 0.45, 0.735, gz - 0.3);

    R.cyl(bangle, 0.12, 0.016, gx + 0.45, 0.751, gz - 0.28);

    R.collider(1.0, 0.8, 1.0, gx, 0, gz);

    const gTrig = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));

    gTrig.scale.set(1.9, 1.4, 1.9);

    gTrig.position.set(ROOM.x + gx, ROOM.y + 0.7, ROOM.z + gz);

    gTrig.visible = false;

    scene.add(gTrig);

    gTrig.userData.getPrompt = () => "Press E - Play noughts and crosses";

    gTrig.userData.interact = () => {
        // (v23) one line of story about the neat room
        if (!inventory.flag("room_neat_said")) {
            inventory.setFlag("room_neat_said");
            inventory.say("The room is clean and neat because Ramu loved it this way. He loved drawing and playing board games.");
        }
        openRoomGame();
    };

    interaction.add(gTrig);

    // ------------------------------------------------ (v35) cold grey light: steady bulbs + soft lamps (no flicker, ever)
    bulb(R, 0, 0, false, "M", { y: 2.9, top: 3.3, color: 0xb4bfcc, light: 0xa4b4c8, steady: true });

    bulb(R, bx + 1.2, bz + 1.0, false, "M", { y: 1.2, top: 3.3, color: 0xb4bfcc, light: 0xa4b4c8, steady: true });

    const roomLights = [];

    const warm = (x, y, z, inten, dist) => {

        const l = new THREE.PointLight(0xa8b6c8, 0, dist, 2);

        l.position.set(ROOM.x + x, ROOM.y + y, ROOM.z + z);

        scene.add(l);

        roomLights.push({ l, inten });
    };

    warm(0, 2.6, 0, 1.5, 11);

    warm(-2.8, 1.5, 0.6, 0.9, 7);

    if (!PHONE) { warm(2.4, 1.6, 2.2, 0.8, 7); warm(0, 1.8, -2.6, 0.6, 6); }

    // the lights only exist for you while you are down here (so no glow leaks up into the graveyard)
    frameHooks.push(() => {

        const p = getPlayer();

        const inRoom = !!p && p.pos.y < -1.5 && p.pos.x < -15;

        for (const r of roomLights) r.l.intensity += ((inRoom ? r.inten : 0) - r.l.intensity) * 0.15;
    });

    R.finish();

    // ------------------------------------------------ the pictures can be looked at (E)
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);

    for (const a of arts) {

        const t = new THREE.Mesh(boxGeo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));

        t.scale.set(a.wd, a.ht, 0.9);

        t.rotation.y = a.ry;

        const inx = Math.sin(a.ry) * 0.45, inz = Math.cos(a.ry) * 0.45;

        t.position.set(ROOM.x + a.px + inx, ROOM.y + a.y, ROOM.z + a.pz + inz);

        t.visible = false;

        scene.add(t);

        t.userData.getPrompt = () => "Press E - Look at the drawing";

        t.userData.interact = () => { audio.paper(); inventory.say(a.caption, 6); };

        interaction.add(t);
    }

    // ---- RAMU, as he really was: the SAME 3D model as the ghost, but a kind boy ----
    // short hair, healthy skin, clean white clothes, a smile.  He appears when the letter lies
    // on his bed, says thank you, and is gone.  (He is a boy, so a bit smaller than the ghost.)
    const ramu = createGhostModel(scene, { ramu: true });

    ramu.root.scale.setScalar(0.82);

    ramu.root.visible = false;

    ramu.root.position.set(ROOM.x + bx + 1.5, ROOM.y, ROOM.z + bz + 0.1);

    scene.add(ramu.root);

    const SCRIPT = [
        { at: 2.2, text: "Ramu:  \"Thank you, my friend. You came, and you listened.\"", sec: 3.2 },
        { at: 5.4, text: "Ramu:  \"Now Amma will hear what I could never tell her.\"", sec: 3.6 },
        { at: 9.2, text: "Ramu:  \"I am not afraid any more. Go home, my friend. Goodbye.\"", sec: 3.8 }
    ];

    let ramuT = -1, ramuLine = 0, ramuGone = false;

    const fadeOf = (t0) => (t0 < 2 ? t0 / 2 : t0 > 13 ? Math.max(0, 1 - (t0 - 13) / 2) : 1);

    frameHooks.push((tt, dt) => {

        if (ramuT < 0) return;

        ramuT += dt;

        const p = getPlayer();

        const pos = ramu.root.position;

        // he turns to look at you and smiles
        if (p) {

            const dx = p.pos.x - pos.x, dz = p.pos.z - pos.z;

            ramu.root.rotation.y = Math.atan2(dx, dz);          // (his FRONT towards you)

            ramu.update(dt, { speed: 0, run: false, look: p.pos, open: undefined, calm: 1, leftTo: null, rightTo: null }, null, false);
        }

        if (ramu.ramu) ramu.ramu.setOpacity(fadeOf(ramuT));

        if (ramuLine < SCRIPT.length && ramuT >= SCRIPT[ramuLine].at) {

            const ln = SCRIPT[ramuLine++];

            inventory.say(ln.text, ln.sec);

            if (ramuLine === 1) audio.play("bell", { vol: 0.5, send: 0.5, ui: true });
        }

        if (ramuT >= 15 && !ramuGone) {

            ramuGone = true;

            ramu.root.visible = false;

            audio.play("bell", { vol: 0.4, send: 0.6, ui: true });

            try { startOutro(() => story.outroPictures()); }
            catch (e) { events.emit("gameover-story"); if (story.onEnd) story.onEnd(); }
        }
    });

    // the letter, lying on the shirt once you put it there
    const letterMesh = new THREE.Mesh(U.box, new THREE.MeshBasicMaterial({ color: 0xf0e8cc }));

    letterMesh.scale.set(0.22, 0.012, 0.3);

    letterMesh.position.set(ROOM.x + bx, ROOM.y + 0.68, ROOM.z + bz + 0.78);

    letterMesh.rotation.y = 0.3;

    letterMesh.visible = false;

    scene.add(letterMesh);

    // ---- the bed: put the letter here ----
    // (its prompt shows whenever you stand near the bed - you do not have to aim at it)
    const trig = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));

    trig.scale.set(1.8, 1.4, 2.6);

    trig.position.set(ROOM.x + bx, ROOM.y + 0.7, ROOM.z + bz);

    trig.visible = false;

    scene.add(trig);

    let done = false;

    trig.userData.always = () => {

        if (done) return false;

        const p = getPlayer();

        if (!p || p.pos.y > ROOM.y + 6 || p.pos.y < ROOM.y - 1) return false;

        return Math.hypot(p.pos.x - (ROOM.x + bx), p.pos.z - (ROOM.z + bz)) < 3.6;
    };

    trig.userData.getPrompt = () => (inventory.has("ramu_letter")
        ? "Press E - Lay Ramu's letter on his bed"
        : "Press E - Look at the bed  (Ramu's letter is not with you)");

    trig.userData.interact = () => {

        if (done) return;

        if (!inventory.has("ramu_letter")) {

            audio.puzzle("tick");

            inventory.say("A narrow bed, neatly made. Someone has been waiting here for a very long time.\nHis letter is not with you: it is sewn inside the swing seat, in the yard.", 6);

            return;
        }

        done = true;

        audio.paper();

        letterMesh.visible = true;

        inventory.setFlag("game_finished");

        if (ramu.ramu && ramu.ramu.ready) {

            // the letter lies on the bed ... and Ramu appears, smiling
            inventory.say("The letter lies on his shirt. The air in the room grows warm and still...", 2.4);

            ramu.ramu.setOpacity(0);

            ramu.root.visible = true;

            ramuT = 0;

            ramuLine = 0;

            ramuGone = false;

            return;
        }

        // (if the model could not load) the ending follows after a moment
        inventory.say("The letter lies on the shirt. The air in the room grows warm and still...", 3);

        setTimeout(() => {

            try { startOutro(() => story.outroPictures()); }
            catch (e) { events.emit("gameover-story"); if (story.onEnd) story.onEnd(); }

        }, 2800);
    };

    interaction.add(trig);

    inventory.resetHooks.push(() => {

        done = false;

        ramuT = -1;

        ramu.root.visible = false;

        if (ramu.ramu) ramu.ramu.setOpacity(0);

        letterMesh.visible = false;
    });
}

// ======================================================
// THE HIDDEN STONE DOOR IN THE GRAVEYARD  +  THE STAIRS DOWN TO THE ROOM
//
//   world layout (x / z, y = height):
//     - a small stone hood (a little tomb house) over flight A, door facing south
//     - flight A : 15 steps down, x -22.6..-21.0, walking north (-z), top at the gate (z -4.2)
//     - landing  : y -3.0, z -10.0..-8.4
//     - flight B : 15 steps down, x -20.8..-19.2, walking south (+z) to y -6.0
//     - passage  : z -4.2..-2.8, then the doorway in the north wall of the room
//   0.2 rise, 0.28 run: the same kind of stairs as the hostel's own.
// ======================================================
export function addGraveEntrance(R, cover) {

    const cs = R.cs;

    const stone = new THREE.MeshStandardMaterial({ color: 0x6d6a62, roughness: 1 });

    const stoneDark = new THREE.MeshStandardMaterial({ color: 0x4a4740, roughness: 1 });

    const stepM = new THREE.MeshStandardMaterial({ color: 0x77736a, roughness: 1 });

    const ironM = new THREE.MeshStandardMaterial({ color: 0x2b2824, roughness: 0.6, metalness: 0.6 });

    const mk = (mat, w, h, d, x, y, z, parent) => {

        const o = new THREE.Mesh(U.box, mat);

        o.scale.set(w, h, d);

        o.position.set(x, y, z);

        (parent || R.group).add(o);

        return o;
    };

    const SD = 0.28, N = 15, RISE = 0.2;

    const E = ENTRANCE;

    const ax = (E.x0 + E.x1) / 2, bx = -20.0;

    // ---------- the stairs (they exist from the start, far under the ground and covered) ----------
    for (let i = 0; i < N; i++) {

        const top = -RISE * (i + 1), h = top + 3.2;

        const s = mk(stepM, 1.6, h, SD, ax, -3.2 + h / 2, E.z1 - SD * (i + 0.5));

        s.userData.isStair = true;

        cs.add(s);
    }

    for (let i = 0; i < N; i++) {

        const top = -3.0 - RISE * (i + 1), h = top + 6.2;

        const s = mk(stepM, 1.6, h, SD, bx, -6.2 + h / 2, E.z0 + SD * (i + 0.5));

        s.userData.isStair = true;

        cs.add(s);
    }

    // landing + passage floors
    mk(stoneDark, 3.4, 0.2, 1.6, -20.9, -3.1, -9.2);

    cs.platforms.push({ x0: -22.6, x1: -19.2, z0: -10.0, z1: -8.4, y: -3.0 });

    mk(stoneDark, 1.6, 0.2, 1.5, bx, -6.1, -3.55);

    cs.platforms.push({ x0: -20.8, x1: -19.2, z0: -4.2, z1: -2.8, y: -6.0 });

    // underground walls and ceiling (solid)
    const solid = (mat, w, h, d, x, y, z) => { const o = mk(mat, w, h, d, x, y, z); cs.add(o); return o; };

    solid(stoneDark, 0.2, 6.1, 6.0, -22.7, -3.15, -7.1);        // west wall

    solid(stoneDark, 0.2, 6.1, 7.4, -19.1, -3.15, -6.4);        // east wall

    solid(stoneDark, 3.8, 6.1, 0.2, -20.9, -3.15, -10.1);       // north wall

    solid(stoneDark, 0.2, 6.1, 4.2, -20.9, -3.15, -6.3);        // wall between the two flights

    solid(stoneDark, 0.2, 6.1, 1.4, -20.9, -3.15, -3.5);        // passage, west side

    solid(stoneDark, 3.8, 0.2, 1.5, -20.9, -0.2, -9.35);        // ceiling over the landing

    solid(stoneDark, 1.8, 0.2, 5.8, -19.9, -0.2, -5.7);         // ceiling over flight B and the passage

    // lights on the way down (steady, warm)
    bulb(R, ax, -6.6, false, "Y", { y: 1.6, top: 2.55, color: 0xffc070, light: 0xffaa55 });

    bulb(R, ax, -7.4, false, "M", { y: 0.6, top: 2.55, color: 0xb4bfcc, light: 0xa4b4c8, steady: true });

    bulb(R, -20.9, -9.2, false, "M", { y: -1.3, top: -0.3, color: 0xb4bfcc, light: 0xa4b4c8, steady: true });

    bulb(R, bx, -6.3, false, "M", { y: -1.6, top: -0.3, color: 0xb4bfcc, light: 0xa4b4c8, steady: true });

    bulb(R, bx, -3.6, false, "M", { y: -3.4, top: -0.3, color: 0xb4bfcc, light: 0xa4b4c8, steady: true });

    // ---------- (v23) the entrance is a flat CELLAR DOOR lying in the ground: two heavy plank leaves with iron straps ----------
    const hood = new THREE.Group();
    R.group.add(hood);
    hood.visible = false;
    hood.position.y = -3.6;
    const hw = [];                                   // (no walls: the door lies flat on the ground)
    const zc = (E.z0 + E.z1) / 2, zl = E.z1 - E.z0;
    const woodM = new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 1 });
    const woodM2 = new THREE.MeshStandardMaterial({ color: 0x3a2a1d, roughness: 1 });
    // a low stone kerb round the opening
    mk(stoneDark, 0.28, 0.14, zl + 0.5, E.x0 - 0.14, 0.07, zc, hood);
    mk(stoneDark, 0.28, 0.14, zl + 0.5, E.x1 + 0.14, 0.07, zc, hood);
    mk(stoneDark, E.x1 - E.x0 + 0.56, 0.14, 0.28, ax, 0.07, E.z1 + 0.14, hood);
    mk(stoneDark, E.x1 - E.x0 + 0.56, 0.14, 0.28, ax, 0.07, E.z0 - 0.14, hood);
    // a lantern on a short iron post beside it and a faint beam of warm light
    const lanternM = new THREE.MeshBasicMaterial({ color: 0xffd9a0 });
    mk(ironM, 0.06, 1.2, 0.06, E.x1 + 0.7, 0.6, E.z1 + 0.5, hood);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 10), lanternM);
    lantern.position.set(E.x1 + 0.7, 1.3, E.z1 + 0.5);
    hood.add(lantern);
    const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.9, 6, 16, 1, true),
        new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.08, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })
    );
    beam.position.set(ax, 3.2, zc);
    hood.add(beam);
    // the two leaves, hinged on the long outer edges; they lift up and fall back when opened
    const leaf = (hingeX, dir) => {
        const g = new THREE.Group();
        g.position.set(hingeX, 0.16, zc);
        hood.add(g);
        const W = (E.x1 - E.x0) / 2 + 0.12;
        mk(woodM, W, 0.09, zl + 0.3, dir * W / 2, 0, 0, g);
        for (let i = 0; i < 5; i++) mk(woodM2, 0.02, 0.095, zl + 0.3, dir * (0.1 + i * (W - 0.2) / 4), 0.003, 0, g);
        for (const dz of [-zl * 0.36, 0, zl * 0.36]) mk(ironM, W, 0.03, 0.12, dir * W / 2, 0.06, dz, g);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.016, 6, 14), ironM);
        ring.position.set(dir * (W - 0.12), 0.1, zl * 0.1);
        ring.rotation.x = Math.PI / 2;
        g.add(ring);
        return g;
    };
    const leafL = leaf(E.x0 - 0.06, 1), leafR = leaf(E.x1 + 0.06, -1);
    // invisible blockers: hood walls + the shut gate (added only after the reveal is finished)
    const gateBlock = new THREE.Mesh(U.box, new THREE.MeshBasicMaterial());

gateBlock.scale.set(1.7, 2.2, E.z1 - E.z0 + 0.3);
    gateBlock.position.set(ax, 1.1, (E.z0 + E.z1) / 2);

    gateBlock.visible = false;

    R.group.add(gateBlock);

    const hole = { x0: E.x0, x1: E.x1, z0: E.z0, z1: E.z1, on: false };

    cs.holes.push(hole);

    const csAdd = (o) => { cs._boxCache.delete(o); if (!cs.objects.includes(o)) cs.add(o); };

    const csRemove = (o) => {

        const i = cs.objects.indexOf(o);

        if (i >= 0) cs.objects.splice(i, 1);

        cs._boxCache.delete(o);
    };

    let revealed = false, gateOpen = false;

    const finishReveal = () => {

        hole.on = true;

        for (const w of hw) { w.updateWorldMatrix(true, false); csAdd(w); }

        if (!gateOpen) { gateBlock.updateWorldMatrix(true, false); csAdd(gateBlock); }
    };

    const revealNow = (animate) => {

        if (revealed) return;

        revealed = true;

        inventory.setFlag("grave_open");

        hood.visible = true;

        const p = getPlayer();

        // never leave the player standing where the stone house comes up
        if (p && p.pos.y > -1 && p.pos.x > -23.2 && p.pos.x < -20.4 && p.pos.z > -9 && p.pos.z < -3.4) {

            p.pos.z = -2.6;

            p.camera.position.copy(p.pos);
        }

        if (!animate) {

            hood.position.y = 0;

            if (cover) cover.visible = false;

            finishReveal();

            return;
        }

        // the discovery: the ground shakes, the earth gives way, a stone house rises
        audio.play("slam", { vol: 1.0, send: 0.5 });

        setTimeout(() => audio.play("thud", { vol: 1.1, send: 0.4 }), 700);

        setTimeout(() => audio.play("creak_3", { vol: 0.8, send: 0.5 }), 1600);

        if (p) {

            const d = Math.hypot(p.pos.x - ax, p.pos.z + 6.3);

            p.shakeAmt = Math.max(p.shakeAmt || 0, d < 50 ? 0.9 : 0.35);
        }

        if (cover) tween(cover, "position.y", -2.5, 1500);

        setTimeout(() => { if (cover) cover.visible = false; }, 1550);

        tween(hood, "position.y", 0, 3600, finishReveal);
    };

    const openGate = () => {

        if (!revealed || gateOpen) return;

        gateOpen = true;

        inventory.setFlag("grave_gate_open");

        audio.play("creak_3", { vol: 1.0, send: 0.4 });

tween(leafL, "rotation.z", 1.85, 1400);
        tween(leafR, "rotation.z", -1.85, 1400);

        setTimeout(() => csRemove(gateBlock), 500);

inventory.say("The heavy door lifts and falls open. Stone steps lead down, and a warm light waits at the bottom.", 5);
    };

    // the gate trigger (E)
    const trig = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));

    trig.scale.set(2.6, 2.2, 1.6);

trig.position.set(ax, 1.1, E.z1 + 0.4);

    trig.visible = false;

    R.group.add(trig);

    if (R.interaction) R.interaction.add(trig);

trig.userData.getPrompt = () => (!revealed || gateOpen ? "" : "Press E - Open the old cellar door");
    trig.userData.interact = () => {
        // (v23) it opens only once you hold Ramu's letter
        if (!inventory.has("ramu_letter") && !inventory.flag("letter_found")) {
            inventory.say("The old cellar door will not move. Something heavy holds it from below. Ramu's letter must come first.", 5);
            return;
        }
        openGate();
    };

    // back to the start state (new game) / forward to the saved state (loaded game)
    const sync = () => {

        if (inventory.flag("grave_open") || inventory.flag("story4_shown")) {

            if (!revealed) revealNow(false);

            if (inventory.flag("grave_gate_open") && !gateOpen) {

                gateOpen = true;

leafL.rotation.z = 1.85;
                leafR.rotation.z = -1.85;

                csRemove(gateBlock);
            }

            return;
        }

        revealed = false;

        gateOpen = false;

        hole.on = false;

        hood.visible = false;

        hood.position.y = -3.6;

leafL.rotation.z = 0;
        leafR.rotation.z = 0;

        if (cover) { cover.visible = true; cover.position.y = -0.04; }

        for (const w of hw) csRemove(w);

        csRemove(gateBlock);
    };

    inventory.resetHooks.push(sync);

    events.on("reveal-grave", () => revealNow(true));

    sync();

    // ---------- while you are down here: no ghost, calm.  Back up: the hostel is as it was ----------
    let below = false, announced = false;

    frameHooks.push(() => {

        const p = getPlayer();

        if (!p) return;

        // THE REVEAL FOLLOWS YOUR PROGRESS: as soon as chapter 3 is done (flag story4_shown) the
        // entrance appears - whether the story pages ran, you loaded a save, or the flag was
        // set quietly by a refresh.  (It waits until no story page / reading screen is open.)
        if (!revealed && inventory.flag("story4_shown") && document.body.classList.contains("playing") && !story.busy && !inventory.reading) {

            revealNow(true);

            if (!announced) {

                announced = true;

                setTimeout(() => inventory.say("Something heavy shifted behind the hostel, in the old graveyard.", 6), 1200);
            }
        }

        const now = p.pos.y < -1.5 && p.pos.x < -15;

        if (now && !below) {

            below = true;

            inventory.setFlag("room_entered");

            events.emit("hidden-room");

            story.refresh();
        }
        else if (!now && below) {

            below = false;

            events.emit("hostel-again");
        }
    });

    if (typeof window !== "undefined") {

        // (for testing in the console)  hhReveal() makes the entrance appear
        window.hhReveal = () => { events.emit("reveal-grave"); return "the ground shakes..."; };

        // (for testing) hhRoom() makes the entrance appear and puts you in front of the gate
        window.hhRoom = () => {

            inventory.setFlag("story4_shown");

            revealNow(false);

            const p = getPlayer();

            if (p) { p.pos.set(-21.8, 1.7, -2.4); p.camera.position.copy(p.pos); }

            return "you are at the entrance of the hidden room";
        };
    }
}
