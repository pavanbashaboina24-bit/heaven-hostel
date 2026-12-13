import * as THREE from
"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

import { inventory, addReadable, addContainer }
    from "./inventory.js";

import { pieceAt, paperPuzzle } from "./gen.js";
import { story } from "./story.js";
import { locks } from "./locks.js";
import { addStation } from "./puzzles.js";
import { placeSecretItems } from "./secrets.js";
import { trunkMaterials } from "./boxes.js";
import { LETTERS, BOOKS, TRINKETS }
    from "./lore.js";


// ======================================================
// HAUNTED HOSTEL  -  atmosphere, textures, room interiors
//
// Tune the mood here:
// ======================================================

import { audio } from "./audio.js";

import { events } from "./events.js";
import { DZ, DOOR_Z, BUILDING_Z0, BUILDING_Z1, inVoid } from "./layout.js";

// the ghost tells the lights where he is (see ghosts.js)
export const ghostFx = { x: 0, y: 0, z: 0, power: 0, flashlight: 0 };

// phones have small, dim screens: the same game, but brighter
const PHONE = (() => {

    try {

        const q = new URLSearchParams(location.search).get("touch");

        if (q === "1") return true;

        if (q === "0") return false;

        return matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    }
    catch (e) { return false; }
})();

export const SETTINGS = {

    // OUTSIDE (yard, roof): the dark night it always was
    ambient: PHONE ? 0.70 : 0.34,
    fogDensity: PHONE ? 0.045 : 0.066,

    // INSIDE the hostel: lit with normal brightness, the lights never go out
    ambientIn: PHONE ? 1.05 : 1.0,
    hemiIn: 0.62,
    fogIn: 0.018,

    flashlight: PHONE ? 150 : 95,         // flashlight strength

    bulb: PHONE ? 22 : 17,                // strength of the room bulbs

    vignette: false                       // (OFF: no dark/blurry screen edges at all)
};


// ======================================================
// SMALL HELPERS
// ======================================================

const rnd = Math.random;

function mulberry32(a) {

    return function () {

        a |= 0;
        a = (a + 0x6D2B79F5) | 0;

        let t = Math.imul(a ^ (a >>> 15), 1 | a);

        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;

        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

const cache = {};

function once(key, fn) {

    if (!(key in cache)) {
        cache[key] = fn();
    }

    return cache[key];
}


// ======================================================
// CANVAS TEXTURES  (all drawn by code - no image files)
// ======================================================

function makeCanvas(w, h) {

    if (
        typeof document === "undefined" ||
        !document.createElement
    ) {
        return null;
    }

    const c = document.createElement("canvas");

    if (!c) return null;

    c.width = w;
    c.height = h;

    const ctx = c.getContext && c.getContext("2d");

    if (!ctx) return null;

    return { c, ctx };
}

function canvasTexture(w, h, draw, repeat) {

    const cv = makeCanvas(w, h);

    if (!cv) return null;

    draw(cv.ctx, w, h);

    const t = new THREE.CanvasTexture(cv.c);

    if (repeat) {
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.RepeatWrapping;
    }

    t.colorSpace = THREE.SRGBColorSpace;

    t.anisotropy = 4;

    return t;
}

function blob(g, x, y, r, col) {

    g.fillStyle = col;
    g.beginPath();

    const n = 9;

    for (let i = 0; i <= n; i++) {

        const a = (i / n) * Math.PI * 2;
        const rr = r * (0.6 + rnd() * 0.7);
        const px = x + Math.cos(a) * rr;
        const py = y + Math.sin(a) * rr;

        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
    }

    g.closePath();
    g.fill();
}

function crack(g, x, y, len, col, wid) {

    g.strokeStyle = col;
    g.lineWidth = wid;
    g.beginPath();
    g.moveTo(x, y);

    let a = rnd() * 6.28;

    for (let i = 0; i < len; i++) {

        a += (rnd() - 0.5) * 1.1;
        x += Math.cos(a) * (6 + rnd() * 10);
        y += Math.sin(a) * (6 + rnd() * 10);

        g.lineTo(x, y);
    }

    g.stroke();
}

// (blood drips on signs, notes and portraits are gone: no blood on every wall)
function bloodDrips() { }


// ======================================================
// (v33) INTERIOR PALETTE  -  an aged Indian student hostel
//
//   walls (ivory)       #C2B49B     lower borders / dado   #633B43 (burgundy)
//   weathered plaster   #A18E75     floors (slate)         #414744
//   doors (walnut)      #39271F     furniture (teak)       #493126
//   accent walls        #68705A     sofa fabric            #35463D
//   curtains (wine)     #59343A     mattresses             #9B907B
//   metal (aged iron)   #51504B     light (amber)          #D9A45E
// ======================================================
const IN = {
    ivory: "#C2B49B", burgundy: "#633B43", sand: "#A18E75", slate: "#414744", walnut: "#39271F",
    teak: "#493126", olive: "#68705A", forest: "#35463D", wine: "#59343A", beige: "#9B907B",
    iron: "#51504B", amber: "#D9A45E"
};

// "#rrggbb" -> "rgba(r,g,b,a)" (k = darker / lighter)
function hx(hex, a, k) {

    k = k === undefined ? 1 : k;

    const n = parseInt(hex.slice(1), 16);

    const c = (s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k)));

    return "rgba(" + c(16) + "," + c(8) + "," + c(0) + "," + a + ")";
}

// shapes that can be drawn twice (once in colour, once in the height picture for the normal map)
function blobPts(x, y, r) {

    const p = [];

    for (let i = 0; i < 10; i++) {

        const a = (i / 10) * 6.283, rr = r * (0.6 + rnd() * 0.7);

        p.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
    }

    return p;
}

function crackPts(x, y, len) {

    const p = [[x, y]];

    let a = rnd() * 6.28;

    for (let i = 0; i < len; i++) {

        a += (rnd() - 0.5) * 1.1;

        x += Math.cos(a) * (5 + rnd() * 9);

        y += Math.sin(a) * (5 + rnd() * 9);

        p.push([x, y]);
    }

    return p;
}

function pathPts(g, p, close) {

    g.beginPath();

    p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));

    if (close) g.closePath();
}

function fillPts(g, p, st) { g.fillStyle = st; pathPts(g, p, true); g.fill(); }

function strokePts(g, p, st, lw, close) { g.strokeStyle = st; g.lineWidth = lw; pathPts(g, p, close); g.stroke(); }

// ONE painting -> a colour texture AND a normal map (made from the height picture, once, at start)
function pairTex(w, h, paint, strength, repeat, withRough) {

    const a = makeCanvas(w, h), b = makeCanvas(w, h);

    if (!a || !b) return null;

    // (v34) optional third picture: roughness (the GREEN channel is read by three.js)
    const rc = withRough ? makeCanvas(w, h) : null;

    if (withRough && !rc) return null;

    b.ctx.fillStyle = "rgb(128,128,128)";

    b.ctx.fillRect(0, 0, w, h);

    if (rc) { rc.ctx.fillStyle = "rgb(0,200,0)"; rc.ctx.fillRect(0, 0, w, h); }

    paint(a.ctx, b.ctx, w, h, rc && rc.ctx);

    const src = b.ctx.getImageData(0, 0, w, h).data;

    const out = makeCanvas(w, h);

    const img = out.ctx.createImageData(w, h);

    const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {

            const dx = (H(x + 1, y) - H(x - 1, y)) * strength;

            const dy = (H(x, y + 1) - H(x, y - 1)) * strength;

            const l = Math.hypot(dx, dy, 1);

            const i = (y * w + x) * 4;

            img.data[i] = ((-dx / l) * 0.5 + 0.5) * 255;
            img.data[i + 1] = ((dy / l) * 0.5 + 0.5) * 255;
            img.data[i + 2] = ((1 / l) * 0.5 + 0.5) * 255;
            img.data[i + 3] = 255;
        }
    }

    out.ctx.putImageData(img, 0, 0);

    const map = new THREE.CanvasTexture(a.c);

    const normal = new THREE.CanvasTexture(out.c);

    for (const t of [map, normal]) {

        if (repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; }

        t.anisotropy = 4;
    }

    map.colorSpace = THREE.SRGBColorSpace;

    normal.colorSpace = THREE.NoColorSpace;

    if (rc) {

        const rough = new THREE.CanvasTexture(rc.c);

        if (repeat) { rough.wrapS = THREE.RepeatWrapping; rough.wrapT = THREE.RepeatWrapping; }

        rough.colorSpace = THREE.NoColorSpace;

        return { map, normal, rough };
    }

    return { map, normal };
}

// (v34) FLOOR / TERRACE pictures carry DATA, not colour: R = which tile this is (0 = worn .. 1 = sandstone),
// G = fine detail (grain, scratches, grout = dark).  The shader turns that into the palette of the zone
// (see floorCode / terraceCode), so a tile keeps its own tone but every zone gets its own colours.
function encodeTileData(set, q, n) {

    if (!set) return set;

    const c = set.map.image, ctx = c.getContext("2d"), w = c.width, h = c.height;

    const im = ctx.getImageData(0, 0, w, h), d = im.data, t = w / n;

    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {

            const i = (y * w + x) * 4;

            const g = d[i];

            d[i] = Math.round(q[Math.floor(y / t) * n + Math.floor(x / t)] * 255);
            d[i + 1] = g;
            d[i + 2] = g;
        }
    }

    ctx.putImageData(im, 0, 0);

    set.map.colorSpace = THREE.NoColorSpace;

    set.map.needsUpdate = true;

    return set;
}

const grey = (v, a) => "rgba(" + Math.round(v * 255) + "," + Math.round(v * 255) + "," + Math.round(v * 255) + "," + (a === undefined ? 1 : a) + ")";

// a scratch / scuff: thin, short, in the colour picture and the height picture
function scratchMark(g, n, x, y, len, ang, light) {

    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;

    g.strokeStyle = light ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.16)";
    g.lineWidth = 0.8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();

    n.strokeStyle = "rgb(104,104,104)";
    n.lineWidth = 1.1;
    n.beginPath(); n.moveTo(x, y); n.lineTo(x2, y2); n.stroke();
}

// a crack with a branch or two, in both pictures
function crackSet(g, n, x, y, len, dark) {

    const c = crackPts(x, y, len);

    strokePts(g, c, "rgba(20,20,20," + dark + ")", 1.3);
    strokePts(n, c, "rgb(52,52,52)", 2.4);

    for (let k = 2; k < c.length - 1; k += 2 + Math.floor(rnd() * 3)) {

        if (rnd() < 0.55) {

            const b = crackPts(c[k][0], c[k][1], 2 + Math.floor(rnd() * 4));

            strokePts(g, b, "rgba(20,20,20," + dark * 0.7 + ")", 0.9);
            strokePts(n, b, "rgb(70,70,70)", 1.6);
        }
    }
}

// ---------- walls: a NEUTRAL detail picture (the paint colour of each floor is added in the shader) ----------
// aged plaster: grain, mottling, ceiling-leak stains, peeling paint over the pale plaster, fine cracks, salt, damp

const wallSet = () => once("wallSet", () => pairTex(512, 512, (g, n, w, h) => {

    g.fillStyle = "rgb(238,233,224)";
    g.fillRect(0, 0, w, h);

    // big soft mottling: faded and darker paint
    for (let i = 0; i < 40; i++) {

        fillPts(g, blobPts(rnd() * w, rnd() * h, 24 + rnd() * 60), rnd() < 0.5 ? "rgba(255,252,244,0.14)" : "rgba(150,128,100,0.12)");
    }

    // grain of the plaster (also in the height picture)
    for (let i = 0; i < 5200; i++) {

        const x = rnd() * w, y = rnd() * h, s = 1 + rnd() * 3, c = 190 + rnd() * 65;

        g.fillStyle = "rgba(" + c + "," + (c - 4) + "," + (c - 12) + "," + (0.05 + rnd() * 0.08) + ")";
        g.fillRect(x, y, s, s);

        const v = 90 + rnd() * 80;

        n.fillStyle = "rgba(" + v + "," + v + "," + v + ",0.4)";
        n.fillRect(x, y, s, s);
    }

    // long brown water stains running down from the ceiling
    for (let i = 0; i < 7; i++) {

        const x = rnd() * w, wd = 5 + rnd() * 16, len = 120 + rnd() * 300;

        const gr = g.createLinearGradient(0, 0, 0, len);

        gr.addColorStop(0, "rgba(122,92,58,0.34)");
        gr.addColorStop(0.7, "rgba(112,84,54,0.18)");
        gr.addColorStop(1, "rgba(110,82,52,0)");

        g.fillStyle = gr;

        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x + wd, 0);
        g.lineTo(x + wd * 0.5 + (rnd() - 0.5) * 8, len);
        g.lineTo(x - wd * 0.2, len * 0.9);
        g.fill();

        g.fillStyle = "rgba(96,70,44,0.30)";
        g.beginPath(); g.ellipse(x + wd * 0.35, len, wd * 0.5, 4 + rnd() * 5, 0, 0, 6.283); g.fill();
    }

    // salt bloom and damp / olive mould patches
    for (let i = 0; i < 6; i++) fillPts(g, blobPts(rnd() * w, rnd() * h, 10 + rnd() * 24), "rgba(238,232,214,0.16)");

    for (let i = 0; i < 8; i++) fillPts(g, blobPts(rnd() * w, rnd() * h, 14 + rnd() * 30), hx(IN.olive, 0.15));

    // peeling paint: the pale sandstone plaster shows underneath, the old paint curls at the edge
    for (let i = 0; i < 8; i++) {

        const p = blobPts(rnd() * w, rnd() * h, 8 + rnd() * 18);

        fillPts(g, p, "rgba(190,174,146,0.92)");
        fillPts(g, p.map((q) => [q[0] + 2, q[1] + 3]), "rgba(60,44,30,0.10)");
        strokePts(g, p, "rgba(255,250,238,0.28)", 1.6, true);
        strokePts(g, p.map((q) => [q[0] + 1.5, q[1] + 2.5]), "rgba(60,44,30,0.24)", 1.4, true);

        fillPts(n, p, "rgb(92,92,92)");
        strokePts(n, p, "rgb(205,205,205)", 2.5, true);
    }

    // fine plaster cracks, some with a branch
    for (let i = 0; i < 7; i++) {

        const c = crackPts(rnd() * w, rnd() * h, 6 + rnd() * 12);

        strokePts(g, c, "rgba(54,42,34,0.78)", 1.1);

        strokePts(n, c, "rgb(28,28,28)", 2);

        if (rnd() < 0.5) {

            const b = crackPts(c[3][0], c[3][1], 3 + rnd() * 5);

            strokePts(g, b, "rgba(54,42,34,0.6)", 0.9);

            strokePts(n, b, "rgb(40,40,40)", 1.6);
        }
    }

}, 2.2, true));

function wallTex() { const s = wallSet(); return s && s.map; }

function wallNormal() { const s = wallSet(); return s && s.normal; }

// ---------- floors (v34): square 0.75 m tiles, recessed grout, scratches, chips, hairline cracks, dirt ----------
// (a DATA picture: see encodeTileData.  Tile size never changes: 4 x 4 tiles per picture, UV scale untouched)
const floorSet = () => once("floorSet", () => {

    const N = 4, q = new Float32Array(N * N);

    const set = pairTex(512, 512, (g, n, w, h) => {

        const t = w / N;

        g.fillStyle = grey(0.4);
        g.fillRect(0, 0, w, h);

        for (let y = 0; y < N; y++) {
            for (let x = 0; x < N; x++) {

                q[y * N + x] = Math.pow(rnd(), 1.2);

                g.fillStyle = grey(0.86 + rnd() * 0.05);
                g.fillRect(x * t, y * t, t, t);

                // dirt gathers along the edges of every tile, the middle is worn a little paler
                const cx = x * t + t / 2, cy = y * t + t / 2;

                const gr = g.createRadialGradient(cx, cy, t * 0.12, cx, cy, t * 0.78);

                gr.addColorStop(0, "rgba(255,255,255,0.06)");
                gr.addColorStop(1, "rgba(0,0,0,0.13)");

                g.fillStyle = gr;
                g.fillRect(x * t, y * t, t, t);

                // each tile sits a hair higher or lower and leans a little: an old, slightly uneven floor
                const hb = 138 + (rnd() - 0.5) * 12;

                const lg = n.createLinearGradient(x * t, y * t, x * t + t * (rnd() - 0.5) * 2, y * t + t);

                lg.addColorStop(0, "rgb(" + Math.round(hb - 4) + "," + Math.round(hb - 4) + "," + Math.round(hb - 4) + ")");
                lg.addColorStop(1, "rgb(" + Math.round(hb + 4) + "," + Math.round(hb + 4) + "," + Math.round(hb + 4) + ")");

                n.fillStyle = lg;
                n.fillRect(x * t, y * t, t, t);

                // scratches and scuffs
                const sc = Math.floor(rnd() * 4);

                for (let k = 0; k < sc; k++) scratchMark(g, n, x * t + 12 + rnd() * (t - 24), y * t + 12 + rnd() * (t - 24), 8 + rnd() * 34, rnd() * 6.283, rnd() < 0.5);
            }
        }

        // fine grain of the glaze / cement (also in the height picture: natural roughness)
        for (let i = 0; i < 3200; i++) {

            const x = rnd() * w, y = rnd() * h, s2 = 1 + rnd() * 2.2, c = 150 + rnd() * 105;

            g.fillStyle = "rgba(" + c + "," + c + "," + c + "," + (0.05 + rnd() * 0.08) + ")";
            g.fillRect(x, y, s2, s2);

            const v = 96 + rnd() * 70;

            n.fillStyle = "rgba(" + v + "," + v + "," + v + ",0.45)";
            n.fillRect(x, y, s2, s2);
        }

        // soft dirt and old damp stains
        for (let i = 0; i < 14; i++) fillPts(g, blobPts(rnd() * w, rnd() * h, 16 + rnd() * 46), rnd() < 0.7 ? "rgba(60,54,46,0.16)" : "rgba(255,255,255,0.07)");

        for (let i = 0; i < 4; i++) {

            g.strokeStyle = "rgba(70,58,44,0.20)";
            g.lineWidth = 1.6;
            g.beginPath(); g.arc(rnd() * w, rnd() * h, 10 + rnd() * 26, 0, 6.283); g.stroke();
        }

        // recessed grout: dark, with a soft shoulder in the height picture (so the normal map shows the joint)
        for (let i = 0; i <= N; i++) {

            g.strokeStyle = grey(0.40);
            g.lineWidth = 5.5;
            g.beginPath(); g.moveTo(i * t, 0); g.lineTo(i * t, h); g.stroke();
            g.beginPath(); g.moveTo(0, i * t); g.lineTo(w, i * t); g.stroke();

            n.strokeStyle = "rgb(112,112,112)";
            n.lineWidth = 10;
            n.beginPath(); n.moveTo(i * t, 0); n.lineTo(i * t, h); n.stroke();
            n.beginPath(); n.moveTo(0, i * t); n.lineTo(w, i * t); n.stroke();

            n.strokeStyle = "rgb(58,58,58)";
            n.lineWidth = 5.5;
            n.beginPath(); n.moveTo(i * t, 0); n.lineTo(i * t, h); n.stroke();
            n.beginPath(); n.moveTo(0, i * t); n.lineTo(w, i * t); n.stroke();
        }

        // dirt packed into the grout
        for (let i = 0; i < 260; i++) {

            const along = rnd() * w, line = Math.floor(rnd() * N) * t;

            const horiz = rnd() < 0.5;

            g.fillStyle = "rgba(20,18,14," + (0.12 + rnd() * 0.2) + ")";
            g.fillRect(horiz ? along : line - 2, horiz ? line - 2 : along, 1 + rnd() * 3, 1 + rnd() * 3);
        }

        // chipped corners
        for (let i = 0; i < 7; i++) {

            const cx = Math.floor(rnd() * N) * t + (rnd() < 0.5 ? 3 : t - 3), cy = Math.floor(rnd() * N) * t + (rnd() < 0.5 ? 3 : t - 3);

            const p = blobPts(cx, cy, 3 + rnd() * 5);

            fillPts(g, p, "rgba(40,36,30,0.55)");
            fillPts(n, p, "rgb(70,70,70)");
        }

        // a few hairline cracks
        for (let i = 0; i < 4; i++) crackSet(g, n, rnd() * w, rnd() * h, 7 + Math.floor(rnd() * 9), 0.7);

    }, 2.6, true);

    return encodeTileData(set, q, N);
});

function floorTex() { const s = floorSet(); return s && s.map; }

function floorNormal() { const s = floorSet(); return s && s.normal; }

// ---------- doors: dark walnut planks, raised panels, scratches, an aged brass handle ----------
const doorSet = () => once("doorSet", () => pairTex(256, 512, (g, n, w, h) => {

    g.fillStyle = IN.walnut;
    g.fillRect(0, 0, w, h);

    // four planks, each a little different
    for (let i = 0; i < 4; i++) {

        g.fillStyle = rnd() < 0.5 ? "rgba(255,226,190,0.04)" : "rgba(0,0,0,0.10)";
        g.fillRect(i * 64, 0, 64, h);

        n.strokeStyle = "rgb(60,60,60)"; n.lineWidth = 3;
        n.beginPath(); n.moveTo(i * 64, 0); n.lineTo(i * 64, h); n.stroke();
    }

    // wood grain
    for (let i = 0; i < 90; i++) {

        let x = rnd() * w;

        const dark = rnd() < 0.62;

        g.strokeStyle = dark ? "rgba(14,8,5,0.34)" : "rgba(120,92,68,0.12)";
        g.lineWidth = 0.6 + rnd() * 1.2;
        g.beginPath();
        g.moveTo(x, 0);

        for (let y = 24; y <= h; y += 24) { x += (rnd() - 0.5) * 4; g.lineTo(x, y); }

        g.stroke();

        n.strokeStyle = "rgba(100,100,100,0.5)"; n.lineWidth = 1;
        n.beginPath(); n.moveTo(x, 0); n.lineTo(x + (rnd() - 0.5) * 6, h); n.stroke();
    }

    // two raised panels with a mould: dark groove, light on the top-left, shadow bottom-right
    for (const [py, ph] of [[30, h * 0.4 - 30], [h * 0.45, h * 0.5]]) {

        g.strokeStyle = "rgba(8,5,3,0.85)"; g.lineWidth = 6; g.strokeRect(30, py, w - 60, ph);

        g.strokeStyle = "rgba(130,100,76,0.30)"; g.lineWidth = 2;
        g.beginPath(); g.moveTo(37, py + ph - 6); g.lineTo(37, py + 6); g.lineTo(w - 37, py + 6); g.stroke();

        g.strokeStyle = "rgba(0,0,0,0.35)";
        g.beginPath(); g.moveTo(w - 37, py + 6); g.lineTo(w - 37, py + ph - 6); g.lineTo(37, py + ph - 6); g.stroke();

        n.strokeStyle = "rgb(20,20,20)"; n.lineWidth = 9; n.strokeRect(30, py, w - 60, ph);
        n.fillStyle = "rgb(150,150,150)"; n.fillRect(36, py + 6, w - 72, ph - 12);
    }

    // scratches, scuffs and the dark age stains
    for (let i = 0; i < 22; i++) {

        const x = rnd() * w, y = rnd() * h, a = rnd() * 3.14, l = 6 + rnd() * 24;

        g.strokeStyle = "rgba(196,164,130,0.26)"; g.lineWidth = 1;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }

    for (let i = 0; i < 4; i++) fillPts(g, blobPts(rnd() * w, rnd() * h, 16 + rnd() * 18), "rgba(12,7,4,0.32)");

    // dirt where feet and mops touch the door
    const dg = g.createLinearGradient(0, h, 0, h - 90);
    dg.addColorStop(0, "rgba(10,6,4,0.5)");
    dg.addColorStop(1, "rgba(10,6,4,0)");
    g.fillStyle = dg; g.fillRect(0, h - 90, w, 90);

    for (let i = 0; i < 4; i++) {

        const c = crackPts(rnd() * w, rnd() * h, 3 + rnd() * 4);

        strokePts(g, c, "rgba(190,160,126,0.3)", 1.3);
        strokePts(n, c, "rgb(35,35,35)", 2);
    }

    // aged brass handle plate and keyhole
    g.fillStyle = "#7a6440"; g.fillRect(w - 58, h * 0.5 - 8, 16, 38);
    g.fillStyle = "rgba(255,230,170,0.25)"; g.fillRect(w - 58, h * 0.5 - 8, 4, 38);
    g.fillStyle = "#14100c"; g.fillRect(w - 52, h * 0.5 + 18, 4, 8);
    n.fillStyle = "rgb(190,190,190)"; n.fillRect(w - 58, h * 0.5 - 8, 16, 38);

}, 2.6, false));

function doorTex() { const s = doorSet(); return s && s.map; }

function doorNormal() { const s = doorSet(); return s && s.normal; }

// the OLD door picture (v32): the one crypt door outside keeps it, so the exterior is not touched
function legacyDoorTex() {

    return once("legacyDoorTex", () =>
        canvasTexture(256, 512, (g, w, h) => {

            g.fillStyle = "#3e2a1f";
            g.fillRect(0, 0, w, h);

            for (let i = 0; i < 90; i++) {

                g.strokeStyle = "rgba(" + (20 + rnd() * 30) + ",12,6,0.35)";
                g.beginPath(); g.moveTo(rnd() * w, 0); g.lineTo(rnd() * w, h); g.stroke();
            }

            g.strokeStyle = "rgba(10,6,3,0.9)";
            g.lineWidth = 6;
            g.strokeRect(30, 30, w - 60, h * 0.4 - 30);
            g.strokeRect(30, h * 0.45, w - 60, h * 0.5);

            for (let i = 0; i < 6; i++) crack(g, rnd() * w, rnd() * h, 4 + rnd() * 6, "rgba(200,170,130,0.35)", 1.5);

            for (let i = 0; i < 3; i++) blob(g, rnd() * w, rnd() * h, 16, "rgba(80,0,0,0.45)");

            g.fillStyle = "#b8a064";
            g.fillRect(w - 56, h * 0.5, 14, 14);

        }, false)
    );
}

// ---------- mattress: dusty beige ticking, brown stains, seams and button tufts ----------
function mattressTex() {

    return once("mattressTex", () =>
        canvasTexture(128, 256, (g, w, h) => {

            g.fillStyle = IN.beige;
            g.fillRect(0, 0, w, h);

            for (let x = 0; x < w; x += 16) { g.fillStyle = "rgba(120,106,84,0.16)"; g.fillRect(x, 0, 7, h); }

            for (let i = 0; i < 1600; i++) {

                g.fillStyle = hx(IN.beige, 0.14, 0.75 + rnd() * 0.5);
                g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1);
            }

            for (let i = 0; i < 6; i++) blob(g, rnd() * w, rnd() * h, 10 + rnd() * 25, "rgba(104,80,48,0.34)");

            blob(g, w * 0.5, h * 0.5, 22, "rgba(86,62,38,0.38)");

            g.strokeStyle = "rgba(60,50,40,0.45)";

            for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }

            for (let y = 16; y < h; y += 32) {
                for (let x = 32; x < w; x += 48) { g.fillStyle = "rgba(50,42,34,0.55)"; g.fillRect(x, y, 3, 3); }
            }

        }, false)
    );
}

// ---------- almirah (the cupboard): dark teak wood with two panelled doors ----------
function almirahTex() {

    return once("almirahTex", () =>
        canvasTexture(256, 512, (g, w, h) => {

            g.fillStyle = IN.teak;
            g.fillRect(0, 0, w, h);

            for (let i = 0; i < 80; i++) {

                let x = rnd() * w;

                g.strokeStyle = rnd() < 0.6 ? "rgba(16,9,6,0.3)" : "rgba(130,96,70,0.12)";
                g.lineWidth = 0.6 + rnd() * 1.3;
                g.beginPath(); g.moveTo(x, 0);

                for (let y = 24; y <= h; y += 24) { x += (rnd() - 0.5) * 5; g.lineTo(x, y); }

                g.stroke();
            }

            // faded, dusty finish: lighter on top, darker at the foot
            const fg = g.createLinearGradient(0, 0, 0, h);
            fg.addColorStop(0, "rgba(170,140,110,0.10)");
            fg.addColorStop(1, "rgba(8,5,3,0.32)");
            g.fillStyle = fg; g.fillRect(0, 0, w, h);

            for (let i = 0; i < 7; i++) blob(g, rnd() * w, rnd() * h, 8 + rnd() * 22, "rgba(14,8,5,0.3)");

            g.strokeStyle = "rgba(8,5,3,0.95)";
            g.lineWidth = 4;
            g.strokeRect(6, 6, w - 12, h - 12);

            g.beginPath(); g.moveTo(w / 2, 6); g.lineTo(w / 2, h - 6); g.stroke();

            // raised door panels
            g.lineWidth = 2;
            g.strokeRect(20, 24, w / 2 - 34, h * 0.42);
            g.strokeRect(w / 2 + 14, 24, w / 2 - 34, h * 0.42);
            g.strokeRect(20, h * 0.5, w / 2 - 34, h * 0.42);
            g.strokeRect(w / 2 + 14, h * 0.5, w / 2 - 34, h * 0.42);

            // scratches
            for (let i = 0; i < 20; i++) {

                const x = rnd() * w, y = rnd() * h, a = rnd() * 3.14, l = 6 + rnd() * 22;

                g.strokeStyle = "rgba(190,150,115,0.22)"; g.lineWidth = 1;
                g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
            }

            // aged iron handles
            g.fillStyle = IN.iron;
            g.fillRect(w / 2 - 14, h * 0.5, 8, 28);
            g.fillRect(w / 2 + 6, h * 0.5, 8, 28);

        }, false)
    );
}

// ---------- washroom tiles (v34): old glazed ceramic - grey-green #68756B, grout #454F49, variation #56645C, glints #8A9383 ----------
// 8 x 8 small tiles per picture; damp marks, rust, moss and dirt gather at the corners (the picture covers
// the washroom floor once, so its corners are the washroom corners); only a few wet pools are glossy.
const tileSet = () => once("tileSet", () => pairTex(256, 256, (g, n, w, h, r) => {

    const N = 8, t = w / N;

    const base = [104, 117, 107], vary = [86, 100, 92], glint = [138, 147, 131];

    const mixc = (a, b, k) => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * k));

    const css = (c, al) => "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + (al === undefined ? 1 : al) + ")";

    g.fillStyle = css([69, 79, 73]);
    g.fillRect(0, 0, w, h);

    for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {

            const k = rnd() * rnd() * 1.3;

            const c = mixc(base, vary, Math.min(1, k));

            g.fillStyle = css(c);
            g.fillRect(x * t, y * t, t, t);

            // glaze glint: the aged ceramic shows a faint highlight on one side of each tile
            const gg = g.createLinearGradient(x * t, y * t, x * t + t, y * t + t);

            gg.addColorStop(0, css(glint, 0.20 + rnd() * 0.10));
            gg.addColorStop(0.55, css(glint, 0.02));
            gg.addColorStop(1, "rgba(0,0,0,0.10)");

            g.fillStyle = gg;
            g.fillRect(x * t, y * t, t, t);

            // tiny tilt of every tile in the height picture
            const hb = 140 + (rnd() - 0.5) * 8;

            n.fillStyle = "rgb(" + Math.round(hb) + "," + Math.round(hb) + "," + Math.round(hb) + ")";
            n.fillRect(x * t, y * t, t, t);

            // glaze crazing (hairlines)
            if (rnd() < 0.55) strokePts(g, crackPts(x * t + rnd() * t, y * t + rnd() * t, 2 + Math.floor(rnd() * 3)), "rgba(36,44,40,0.28)", 0.6);

            r.fillStyle = "rgb(0," + Math.round(150 + rnd() * 16) + ",0)";
            r.fillRect(x * t, y * t, t, t);
        }
    }

    // a tile or two has fallen: the old cream plaster shows
    for (let i = 0; i < 2; i++) {

        const x = Math.floor(rnd() * N) * t, y = Math.floor(rnd() * N) * t;

        g.fillStyle = "rgb(150,138,114)"; g.fillRect(x + 1.5, y + 1.5, t - 3, t - 3);
        g.fillStyle = "rgba(0,0,0,0.26)"; g.fillRect(x + 1.5, y + 1.5, t - 3, 3);

        n.fillStyle = "rgb(74,74,74)"; n.fillRect(x + 1.5, y + 1.5, t - 3, t - 3);
        r.fillStyle = "rgb(0,245,0)"; r.fillRect(x + 1.5, y + 1.5, t - 3, t - 3);
    }

    // grout (recessed, dirty, never glossy)
    for (let i = 0; i <= N; i++) {

        g.strokeStyle = "rgb(69,79,73)"; g.lineWidth = 2.6;
        g.beginPath(); g.moveTo(i * t, 0); g.lineTo(i * t, h); g.stroke();
        g.beginPath(); g.moveTo(0, i * t); g.lineTo(w, i * t); g.stroke();

        n.strokeStyle = "rgb(112,112,112)"; n.lineWidth = 4.6;
        n.beginPath(); n.moveTo(i * t, 0); n.lineTo(i * t, h); n.stroke();
        n.beginPath(); n.moveTo(0, i * t); n.lineTo(w, i * t); n.stroke();

        n.strokeStyle = "rgb(60,60,60)"; n.lineWidth = 2.6;
        n.beginPath(); n.moveTo(i * t, 0); n.lineTo(i * t, h); n.stroke();
        n.beginPath(); n.moveTo(0, i * t); n.lineTo(w, i * t); n.stroke();

        r.strokeStyle = "rgb(0,250,0)"; r.lineWidth = 3;
        r.beginPath(); r.moveTo(i * t, 0); r.lineTo(i * t, h); r.stroke();
        r.beginPath(); r.moveTo(0, i * t); r.lineTo(w, i * t); r.stroke();
    }

    // damp water marks: tide rings and darker wet-looking patches
    for (let i = 0; i < 7; i++) fillPts(g, blobPts(rnd() * w, rnd() * h, 8 + rnd() * 20), "rgba(30,40,32,0.24)");

    for (let i = 0; i < 4; i++) {

        g.strokeStyle = "rgba(190,196,180,0.16)"; g.lineWidth = 1.2;
        g.beginPath(); g.arc(rnd() * w, rnd() * h, 6 + rnd() * 16, 0, 6.283); g.stroke();
    }

    // rust: long streaks from the fittings and a rust ring where a bucket stood
    for (let i = 0; i < 4; i++) {

        const x = rnd() * w, y0 = h * (0.05 + rnd() * 0.4), len = 28 + rnd() * 70;

        const gr = g.createLinearGradient(0, y0, 0, y0 + len);

        gr.addColorStop(0, "rgba(112,70,40,0.42)"); gr.addColorStop(1, "rgba(112,70,40,0)");

        g.fillStyle = gr; g.fillRect(x, y0, 1.5 + rnd() * 2.5, len);
    }

    g.strokeStyle = "rgba(104,64,36,0.30)"; g.lineWidth = 2;
    g.beginPath(); g.arc(w * (0.2 + rnd() * 0.6), h * (0.55 + rnd() * 0.35), 9 + rnd() * 6, 0, 6.283); g.stroke();

    // corners: dirt, then a little moss
    const corners = [[0, 0], [w, 0], [0, h], [w, h]];

    for (const c of corners) {

        const dg = g.createRadialGradient(c[0], c[1], 0, c[0], c[1], 44);

        dg.addColorStop(0, "rgba(20,18,12,0.42)"); dg.addColorStop(1, "rgba(20,18,12,0)");

        g.fillStyle = dg; g.fillRect(c[0] - 44, c[1] - 44, 88, 88);

        for (let k = 0; k < 7; k++) {

            const mx = c[0] + (c[0] === 0 ? 1 : -1) * rnd() * 22, my = c[1] + (c[1] === 0 ? 1 : -1) * rnd() * 22;

            fillPts(g, blobPts(mx, my, 3 + rnd() * 7), "rgba(64,84,44," + (0.18 + rnd() * 0.26) + ")");
        }
    }

    // wet areas that catch the light: a few pools and the foot of the wall (NOT the whole floor)
    for (let i = 0; i < 3; i++) {

        const p = blobPts(rnd() * w, h * (0.45 + rnd() * 0.5), 14 + rnd() * 20);

        fillPts(r, p, "rgb(0,92,0)");
        fillPts(g, p, "rgba(20,30,26,0.16)");
    }

    // hairline cracks
    for (let i = 0; i < 3; i++) crackSet(g, n, rnd() * w, rnd() * h, 3 + Math.floor(rnd() * 5), 0.7);

}, 2.4, true, true));

function tileTex() { const s = tileSet(); return s && s.map; }

function tileNormal() { const s = tileSet(); return s && s.normal; }

function tileRough() { const s = tileSet(); return s && s.rough; }

// ---------- terrace + rooftop (v34): old sandstone / cement slabs, dark brown joints, patched and cracked ----------
// a DATA picture like the floor (R = which slab, G = detail).  4 x 4 slabs of 0.75 m, so the UV scale of the old
// floor is kept; the joints are wide (old mortar), every slab is a little uneven, a few slabs are patched.
const terraceSet = () => once("terraceSet", () => {

    const N = 4, q = new Float32Array(N * N);

    const set = pairTex(512, 512, (g, n, w, h) => {

        const t = w / N;

        g.fillStyle = grey(0.34);
        g.fillRect(0, 0, w, h);

        // which slabs are damaged: always two, sometimes three
        const bad = new Set();

        while (bad.size < 2 + Math.floor(rnd() * 2)) bad.add(Math.floor(rnd() * N * N));

        for (let y = 0; y < N; y++) {
            for (let x = 0; x < N; x++) {

                const id = y * N + x, dmg = bad.has(id);

                q[id] = dmg ? 0.03 + rnd() * 0.07 : 0.2 + Math.pow(rnd(), 0.9) * 0.8;

                g.fillStyle = grey(dmg ? 0.80 : 0.86 + rnd() * 0.06);
                g.fillRect(x * t, y * t, t, t);

                // slow mottling of the stone
                for (let k = 0; k < 7; k++) fillPts(g, blobPts(x * t + rnd() * t, y * t + rnd() * t, 14 + rnd() * 30), rnd() < 0.5 ? "rgba(255,255,255,0.06)" : "rgba(40,34,26,0.09)");

                // trowel / wear streaks
                for (let k = 0; k < 5; k++) {

                    const sx = x * t + rnd() * t, sy = y * t + rnd() * t, l = 20 + rnd() * 50, a = 0.25 + (rnd() - 0.5) * 0.3;

                    g.strokeStyle = rnd() < 0.5 ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.06)";
                    g.lineWidth = 2 + rnd() * 3;
                    g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l); g.stroke();
                }

                // each slab is uneven: it leans and has soft lumps and hollows
                const hb = 140 + (rnd() - 0.5) * 16;

                const lg = n.createLinearGradient(x * t, y * t + rnd() * t, x * t + t, y * t + rnd() * t);

                const l0 = Math.round(hb - 9), l1 = Math.round(hb + 9);

                lg.addColorStop(0, "rgb(" + l0 + "," + l0 + "," + l0 + ")");
                lg.addColorStop(1, "rgb(" + l1 + "," + l1 + "," + l1 + ")");

                n.fillStyle = lg;
                n.fillRect(x * t, y * t, t, t);

                for (let k = 0; k < 5; k++) {

                    const v = 128 + (rnd() - 0.5) * 50;

                    fillPts(n, blobPts(x * t + rnd() * t, y * t + rnd() * t, 10 + rnd() * 24), "rgba(" + Math.round(v) + "," + Math.round(v) + "," + Math.round(v) + ",0.35)");
                }

                // worn rim: the edges of an old slab are rounded and chipped
                n.strokeStyle = "rgba(96,96,96,0.5)";
                n.lineWidth = 7;
                n.strokeRect(x * t + 3, y * t + 3, t - 6, t - 6);

                // damaged slabs: patched with rough cement, more pits and cracks
                if (dmg) {

                    for (let k = 0; k < 16; k++) {

                        const p = blobPts(x * t + 8 + rnd() * (t - 16), y * t + 8 + rnd() * (t - 16), 2 + rnd() * 6);

                        fillPts(g, p, "rgba(30,26,22,0.45)");
                        fillPts(n, p, "rgb(64,64,64)");
                    }

                    for (let k = 0; k < 2; k++) crackSet(g, n, x * t + rnd() * t, y * t + rnd() * t, 6 + Math.floor(rnd() * 8), 0.8);
                }
            }
        }

        // aggregate: grit of the stone / cement, in the colour and the height pictures (natural roughness)
        for (let i = 0; i < 4200; i++) {

            const x = rnd() * w, y = rnd() * h, s2 = 1 + rnd() * 2.6, c = 120 + rnd() * 135;

            g.fillStyle = "rgba(" + c + "," + c + "," + c + "," + (0.06 + rnd() * 0.10) + ")";
            g.fillRect(x, y, s2, s2);

            const v = 84 + rnd() * 90;

            n.fillStyle = "rgba(" + v + "," + v + "," + v + ",0.5)";
            n.fillRect(x, y, s2, s2);
        }

        // old mortar joints: wide, dark brown, dished (the normal map shows them clearly)
        for (let i = 0; i <= N; i++) {

            g.strokeStyle = grey(0.34);
            g.lineWidth = 13;
            g.beginPath(); g.moveTo(i * t, 0); g.lineTo(i * t, h); g.stroke();
            g.beginPath(); g.moveTo(0, i * t); g.lineTo(w, i * t); g.stroke();

            n.strokeStyle = "rgb(110,110,110)";
            n.lineWidth = 19;
            n.beginPath(); n.moveTo(i * t, 0); n.lineTo(i * t, h); n.stroke();
            n.beginPath(); n.moveTo(0, i * t); n.lineTo(w, i * t); n.stroke();

            n.strokeStyle = "rgb(52,52,52)";
            n.lineWidth = 11;
            n.beginPath(); n.moveTo(i * t, 0); n.lineTo(i * t, h); n.stroke();
            n.beginPath(); n.moveTo(0, i * t); n.lineTo(w, i * t); n.stroke();
        }

        // mortar is crumbly and uneven
        for (let i = 0; i < 520; i++) {

            const along = rnd() * w, line = Math.floor(rnd() * N) * t, horiz = rnd() < 0.5, off = (rnd() - 0.5) * 12;

            const v = rnd() < 0.5 ? 70 : 150;

            g.fillStyle = "rgba(" + v + "," + v + "," + v + ",0.35)";
            g.fillRect(horiz ? along : line + off, horiz ? line + off : along, 1 + rnd() * 4, 1 + rnd() * 4);
        }

        // rain streaks and long cracks that run across slabs and joints
        for (let i = 0; i < 6; i++) {

            const x = rnd() * w, y = rnd() * h, len = 40 + rnd() * 90;

            const gr = g.createLinearGradient(x, y, x + 8, y + len);

            gr.addColorStop(0, "rgba(40,34,28,0.16)"); gr.addColorStop(1, "rgba(40,34,28,0)");

            g.fillStyle = gr; g.fillRect(x, y, 3 + rnd() * 7, len);
        }

        for (let i = 0; i < 5; i++) crackSet(g, n, rnd() * w, rnd() * h, 12 + Math.floor(rnd() * 14), 0.75);

        // chipped corners and spalls
        for (let i = 0; i < 10; i++) {

            const p = blobPts(Math.floor(rnd() * N) * t + (rnd() < 0.5 ? 6 : t - 6), Math.floor(rnd() * N) * t + (rnd() < 0.5 ? 6 : t - 6), 4 + rnd() * 8);

            fillPts(g, p, "rgba(30,26,22,0.5)");
            fillPts(n, p, "rgb(60,60,60)");
        }

    }, 2.9, true);

    return encodeTileData(set, q, N);
});

function terraceTex() { const s = terraceSet(); return s && s.map; }

function terraceNormal() { const s = terraceSet(); return s && s.normal; }

// ---------- the water tank: weathered charcoal #454844, ribbed, rust runs, dust on top ----------
const tankSet = () => once("tankSet", () => pairTex(256, 256, (g, n, w, h) => {

    g.fillStyle = "rgb(69,72,68)";
    g.fillRect(0, 0, w, h);

    // horizontal ribs of a plastic / steel tank
    const R = 8, rh = h / R;

    for (let i = 0; i < R; i++) {

        const y = i * rh;

        const gr = g.createLinearGradient(0, y, 0, y + rh);

        gr.addColorStop(0, "rgba(255,255,255,0.10)"); gr.addColorStop(0.45, "rgba(255,255,255,0)"); gr.addColorStop(1, "rgba(0,0,0,0.30)");

        g.fillStyle = gr; g.fillRect(0, y, w, rh);

        const hg = n.createLinearGradient(0, y, 0, y + rh);

        hg.addColorStop(0, "rgb(170,170,170)"); hg.addColorStop(0.5, "rgb(150,150,150)"); hg.addColorStop(1, "rgb(70,70,70)");

        n.fillStyle = hg; n.fillRect(0, y, w, rh);
    }

    // mottling, grime and rust runs from the seams
    for (let i = 0; i < 26; i++) fillPts(g, blobPts(rnd() * w, rnd() * h, 10 + rnd() * 30), rnd() < 0.5 ? "rgba(120,124,118,0.08)" : "rgba(10,12,10,0.14)");

    for (let i = 0; i < 12; i++) {

        const x = rnd() * w, y0 = rnd() * h * 0.7, len = 40 + rnd() * 120;

        const gr = g.createLinearGradient(0, y0, 0, y0 + len);

        gr.addColorStop(0, "rgba(120,74,44,0.42)"); gr.addColorStop(1, "rgba(120,74,44,0)");

        g.fillStyle = gr; g.fillRect(x, y0, 1.5 + rnd() * 4, len);
    }

    for (let i = 0; i < 900; i++) {

        const x = rnd() * w, y = rnd() * h, c = 90 + rnd() * 110;

        g.fillStyle = "rgba(" + c + "," + c + "," + c + ",0.06)";
        g.fillRect(x, y, 1 + rnd() * 2, 1 + rnd() * 2);

        const v = 100 + rnd() * 60;

        n.fillStyle = "rgba(" + v + "," + v + "," + v + ",0.4)";
        n.fillRect(x, y, 1 + rnd() * 2, 1 + rnd() * 2);
    }

    // pitted rust spots
    for (let i = 0; i < 14; i++) fillPts(g, blobPts(rnd() * w, rnd() * h, 2 + rnd() * 5), "rgba(104,64,36,0.5)");

}, 2.2, true));

// ---------- rusted iron #594338: railings, posts, gates, antenna ----------
const rustTex = () => once("rustTex", () => canvasTexture(128, 128, (g, w, h) => {

    g.fillStyle = "#594338";
    g.fillRect(0, 0, w, h);

    for (let i = 0; i < 40; i++) fillPts(g, blobPts(rnd() * w, rnd() * h, 5 + rnd() * 14), rnd() < 0.5 ? "rgba(122,78,48,0.22)" : "rgba(30,20,16,0.26)");

    for (let i = 0; i < 700; i++) {

        const c = 40 + rnd() * 110;

        g.fillStyle = "rgba(" + c + "," + Math.round(c * 0.66) + "," + Math.round(c * 0.5) + ",0.14)";
        g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }

}, true));

// ---------- aged teak grain (low contrast, it is stretched over boards of every size) ----------
function teakTex() {

    return once("teakTex", () =>
        canvasTexture(128, 256, (g, w, h) => {

            g.fillStyle = IN.teak;
            g.fillRect(0, 0, w, h);

            for (let i = 0; i < 56; i++) {

                let x = rnd() * w;

                g.strokeStyle = rnd() < 0.6 ? "rgba(16,9,6,0.26)" : "rgba(150,112,84,0.11)";
                g.lineWidth = 0.6 + rnd() * 1.4;
                g.beginPath(); g.moveTo(x, 0);

                for (let y = 24; y <= h; y += 24) { x += (rnd() - 0.5) * 5; g.lineTo(x, y); }

                g.stroke();
            }

            // faded patches, scratches, rings of old cups
            for (let i = 0; i < 9; i++) blob(g, rnd() * w, rnd() * h, 8 + rnd() * 22, rnd() < 0.5 ? "rgba(150,118,92,0.09)" : "rgba(12,7,4,0.18)");

            for (let i = 0; i < 12; i++) {

                const x = rnd() * w, y = rnd() * h, a = rnd() * 3.14, l = 5 + rnd() * 18;

                g.strokeStyle = "rgba(196,160,124,0.2)"; g.lineWidth = 1;
                g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
            }

        }, true)
    );
}

// ---------- curtains: faded wine, soft vertical folds, sun-bleached top, dusty hem ----------
function curtainTex() {

    return once("curtainTex", () =>
        canvasTexture(128, 256, (g, w, h) => {

            g.fillStyle = IN.wine;
            g.fillRect(0, 0, w, h);

            let x = 0;

            while (x < w) {

                const bw = 10 + rnd() * 14;

                const gr = g.createLinearGradient(x, 0, x + bw, 0);

                gr.addColorStop(0, "rgba(0,0,0,0.22)");
                gr.addColorStop(0.5, "rgba(255,200,200,0.10)");
                gr.addColorStop(1, "rgba(0,0,0,0.22)");

                g.fillStyle = gr; g.fillRect(x, 0, bw, h);

                x += bw;
            }

            for (let i = 0; i < 1400; i++) {

                g.fillStyle = rnd() < 0.5 ? "rgba(255,230,230,0.06)" : "rgba(20,8,10,0.08)";
                g.fillRect(rnd() * w, rnd() * h, 1, 2 + rnd() * 3);
            }

            const sg = g.createLinearGradient(0, 0, 0, h);
            sg.addColorStop(0, "rgba(190,160,140,0.24)");
            sg.addColorStop(0.4, "rgba(190,160,140,0)");
            sg.addColorStop(0.85, "rgba(20,12,10,0)");
            sg.addColorStop(1, "rgba(30,22,16,0.4)");
            g.fillStyle = sg; g.fillRect(0, 0, w, h);

            for (let i = 0; i < 5; i++) blob(g, rnd() * w, h - rnd() * 60, 8 + rnd() * 16, "rgba(70,60,40,0.28)");

        }, false)
    );
}


function bloodTex() {

    return once("bloodTex", () =>
        canvasTexture(256, 256, (g, w, h) => {

            g.clearRect(0, 0, w, h);

            blob(g, w / 2, h / 2, 55, "rgba(95,4,4,0.9)");

            for (let i = 0; i < 12; i++) {

                const a = rnd() * 6.28;
                const d = 50 + rnd() * 60;

                blob(
                    g,
                    w / 2 + Math.cos(a) * d,
                    h / 2 + Math.sin(a) * d,
                    4 + rnd() * 10,
                    "rgba(95,4,4,0.85)"
                );
            }

            blob(g, w / 2, h / 2, 30, "rgba(60,0,0,0.9)");

        }, false)
    );
}

function handTex() {

    return once("handTex", () =>
        canvasTexture(128, 128, (g, w, h) => {

            g.clearRect(0, 0, w, h);

            g.fillStyle = "rgba(100,5,5,0.9)";

            g.beginPath();
            g.ellipse(64, 84, 26, 30, 0, 0, 6.28);
            g.fill();

            const fingers = [
                [34, 52, -0.35, 30],
                [48, 40, -0.12, 36],
                [64, 36, 0, 38],
                [80, 40, 0.12, 34],
                [96, 54, 0.6, 26]
            ];

            for (const f of fingers) {

                g.save();
                g.translate(f[0], f[1]);
                g.rotate(f[2]);
                g.fillRect(-5, -f[3], 10, f[3]);
                g.restore();
            }

            bloodDrips(g, 64, 100, 4, 50, 20, "rgba(100,5,5,0.9)");

        }, false)
    );
}

function footTex() {

    return once("footTex", () =>
        canvasTexture(64, 128, (g, w, h) => {

            g.clearRect(0, 0, w, h);

            g.fillStyle = "rgba(95,5,5,0.85)";

            g.beginPath();
            g.ellipse(32, 80, 15, 36, 0, 0, 6.28);
            g.fill();

            g.beginPath();
            g.ellipse(32, 28, 12, 14, 0, 0, 6.28);
            g.fill();

        }, false)
    );
}

function webTex() {

    return once("webTex", () =>
        canvasTexture(256, 256, (g, w, h) => {

            g.clearRect(0, 0, w, h);

            g.strokeStyle = "rgba(225,225,225,0.7)";
            g.lineWidth = 1;

            const cx = w / 2;
            const cy = h / 2;
            const spokes = 12;

            for (let i = 0; i < spokes; i++) {

                const a = (i / spokes) * 6.28 + rnd() * 0.1;

                g.beginPath();
                g.moveTo(cx, cy);
                g.lineTo(
                    cx + Math.cos(a) * 125,
                    cy + Math.sin(a) * 125
                );
                g.stroke();
            }

            for (let r = 14; r < 125; r += 12) {
                for (let i = 0; i < spokes; i++) {

                    if (rnd() < 0.12) continue;

                    const a0 = (i / spokes) * 6.28;
                    const a1 = ((i + 1) / spokes) * 6.28;
                    const am = (a0 + a1) / 2;

                    g.beginPath();

                    g.moveTo(
                        cx + Math.cos(a0) * r,
                        cy + Math.sin(a0) * r
                    );

                    g.quadraticCurveTo(
                        cx + Math.cos(am) * r * 0.9,
                        cy + Math.sin(am) * r * 0.9,
                        cx + Math.cos(a1) * r,
                        cy + Math.sin(a1) * r
                    );

                    g.stroke();
                }
            }

        }, false)
    );
}

function crackedGlassTex() {

    return once("glassTex", () =>
        canvasTexture(256, 256, (g, w, h) => {

            g.clearRect(0, 0, w, h);

            const cx = 60 + rnd() * 140;
            const cy = 60 + rnd() * 140;

            g.strokeStyle = "rgba(230,240,255,0.8)";

            for (let i = 0; i < 9; i++) {

                const a = (i / 9) * 6.28 + rnd() * 0.3;

                g.lineWidth = 1.2;
                g.beginPath();
                g.moveTo(cx, cy);
                g.lineTo(
                    cx + Math.cos(a) * (80 + rnd() * 120),
                    cy + Math.sin(a) * (80 + rnd() * 120)
                );
                g.stroke();
            }

            for (let r = 20; r < 100; r += 26) {

                g.beginPath();
                g.arc(cx, cy, r, 0, 6.28);
                g.stroke();
            }

        }, false)
    );
}

function textTex(text, color, w, h, font) {

    return once("text:" + text + color, () =>
        canvasTexture(w, h, (g) => {

            g.clearRect(0, 0, w, h);

            g.font = font || 'bold 78px "Brush Script MT", cursive';
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillStyle = color;

            g.save();
            g.translate(w / 2, h * 0.45);
            g.rotate((rnd() - 0.5) * 0.08);

            const mw = g.measureText(text).width;
            const s = mw > 0 ? Math.min(1, (w * 0.9) / mw) : 1;

            g.scale(s, s);
            g.fillText(text, 0, 0);
            g.restore();

            bloodDrips(g, w / 2, h * 0.5, 9, w * 0.7, 55, color);

        }, false)
    );
}

function plateTex(text) {

    return once("plate:" + text, () =>
        canvasTexture(256, 96, (g, w, h) => {

            g.fillStyle = "#1d2a22";
            g.fillRect(0, 0, w, h);

            g.strokeStyle = "#8c8c78";
            g.lineWidth = 4;
            g.strokeRect(4, 4, w - 8, h - 8);

            g.fillStyle = "#d8d4bc";

            // shrink the text until it fits inside the board
            let size = 44;
            g.font = "bold " + size + "px Arial, sans-serif";

            while (g.measureText(text).width > w - 32 && size > 14) {

                size -= 2;
                g.font = "bold " + size + "px Arial, sans-serif";
            }

            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillText(text, w / 2, h / 2 + 2);

            for (let i = 0; i < 6; i++) {
                crack(g, rnd() * w, rnd() * h, 3, "rgba(0,0,0,0.5)", 1);
            }

            blob(g, w * 0.8, h * 0.8, 12, "rgba(80,0,0,0.5)");

        }, false)
    );
}

function noticeTex() {

    return once("noticeTex", () =>
        canvasTexture(256, 320, (g, w, h) => {

            g.fillStyle = "#b9b08e";
            g.fillRect(0, 0, w, h);

            blob(g, 60, 240, 40, "rgba(90,70,30,0.4)");
            blob(g, 200, 70, 30, "rgba(90,0,0,0.35)");

            g.fillStyle = "#2a2118";
            g.textAlign = "center";
            g.font = "bold 24px Arial, sans-serif";
            g.fillText("HOSTEL RULES", w / 2, 38);

            g.textAlign = "left";
            g.font = "17px Arial, sans-serif";

            const lines = [
                "1. NO VISITORS AFTER 9 PM",
                "2. SILENCE AFTER 10 PM",
                "3. NEVER LEAVE THE ROOM",
                "    AFTER MIDNIGHT",
                "4. DO NOT ANSWER IF",
                "    SOMEONE KNOCKS",
                "5. KEEP THE WINDOW SHUT",
                "6. DO NOT LOOK UNDER",
                "    THE BED"
            ];

            lines.forEach((l, i) => g.fillText(l, 16, 80 + i * 26));

            g.strokeStyle = "rgba(110,5,5,0.9)";
            g.lineWidth = 4;

            g.beginPath();
            g.moveTo(10, 205);
            g.lineTo(240, 210);
            g.stroke();

        }, false)
    );
}

function mirrorTex() {

    return once("mirrorTex", () =>
        canvasTexture(128, 192, (g, w, h) => {

            g.fillStyle = "#1a2328";
            g.fillRect(0, 0, w, h);

            for (let i = 0; i < 5; i++) {
                crack(g, rnd() * w, rnd() * h, 7, "rgba(200,215,225,0.7)", 1.5);
            }

            g.fillStyle = "rgba(130,8,8,0.9)";
            g.font = 'bold 26px "Brush Script MT", cursive';
            g.textAlign = "center";
            g.fillText("BEHIND", w / 2, 60);
            g.fillText("YOU", w / 2, 92);

            bloodDrips(g, w / 2, 96, 6, 70, 60, "rgba(130,8,8,0.9)");

        }, false)
    );
}

function ceilingStainTex() {

    return once("ceilStain", () =>
        canvasTexture(256, 256, (g, w, h) => {

            g.clearRect(0, 0, w, h);

            for (let i = 0; i < 6; i++) {
                blob(g, w / 2 + (rnd() - 0.5) * 60, h / 2 + (rnd() - 0.5) * 60,
                    25 + rnd() * 40, "rgba(18,22,10,0.35)");
            }

        }, false)
    );
}


// ======================================================
// SHARED MATERIALS
// ======================================================

function stdMat(tex, fallback, extra) {

    return new THREE.MeshStandardMaterial(
        Object.assign(
            {
                map: tex || null,
                color: tex ? 0xffffff : fallback,
                roughness: 0.9,
                metalness: 0.0
            },
            extra || {}
        )
    );
}

// ======================================================
// (v33) ONE SHARED WALL / FLOOR / DOOR MATERIAL, FOUR LOOKS
//   The materials stay shared (as they always were).  The shader reads the HEIGHT of every surface and gives
//   each floor its own identity - no geometry, no new meshes:
//     ground      warm aged ivory, burgundy border, clean slate, best visibility
//     first       faded sandstone, olive accent sections, more damp and peeling
//     second      faded cream, dark burgundy, charcoal, the most neglected
//     underground charcoal stone, damp (the cellar has its own materials, see cellar.js)
//   Floors are 4 m apart: slab tops at y = 0, 4, 8.
// ======================================================
const v3 = (hex) => {

    const c = new THREE.Color(hex);

    return "vec3(" + [c.r, c.g, c.b].map((x) => x.toFixed(4)).join(",") + ")";
};

const GLSL_COMMON =
    "float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n" +
    "float vnoise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);\n" +
    "  return mix(mix(hsh(i), hsh(i + vec2(1.0, 0.0)), f.x), mix(hsh(i + vec2(0.0, 1.0)), hsh(i + vec2(1.0, 1.0)), f.x), f.y); }\n";

function injectLook(mat, name, code, rough) {

    const useN = code.indexOf("vWN") >= 0;

    mat.onBeforeCompile = (shader) => {

        shader.vertexShader = shader.vertexShader
            .replace("#include <common>", "#include <common>\nvarying vec3 vWP;" + (useN ? "\nvarying vec3 vWN;" : ""))
            .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;" + (useN ? "\nvWN = normalize(mat3(modelMatrix) * objectNormal);" : ""));

        shader.fragmentShader = shader.fragmentShader
            .replace("#include <common>", "#include <common>\nvarying vec3 vWP;" + (useN ? "\nvarying vec3 vWN;" : "") + "\n" + GLSL_COMMON)
            .replace("#include <map_fragment>", "#include <map_fragment>\n" + code);

        // (v34) roughness is decided by the same picture: tile bodies a little smoother, grout rough, damp patches wet
        if (rough) {

            shader.fragmentShader = shader.fragmentShader
                .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n" + rough);
        }
    };

    mat.customProgramCacheKey = () => "look34-" + name;

    return mat;
}

function wallCode() {

    return `{
  float fy = vWP.y;
  float below = step(fy, -0.25);
  float fl = clamp(floor(fy / 4.0), 0.0, 2.0);
  float hh = mod(fy, 4.0);
  float f1 = step(0.5, fl) * (1.0 - step(1.5, fl));
  float f2 = step(1.5, fl);
  vec3 det = clamp(mix(vec3(1.0), diffuseColor.rgb / 0.855, 1.0 + 0.3 * f1 + 0.55 * f2 + 0.2 * below), 0.72, 1.2);
  vec2 cell = vec2(floor(vWP.x / 7.0), floor(vWP.z / 7.5));
  float cv = 0.94 + 0.12 * hsh(cell + fl * 5.3);
  vec3 upper = mix(mix(${v3(IN.ivory)}, ${v3(IN.sand)}, f1), ${v3("#B9AA92")}, f2) * cv;
  float acc = step(0.6, hsh(cell + 3.7)) * f1;
  upper = mix(upper, ${v3(IN.olive)}, acc);
  float ter = step(11.995, fy);
  upper = mix(upper, ${v3("#AFA18A")} * cv, ter);
  float dh = 1.22 + 0.16 * f2;
  float dado = 1.0 - smoothstep(dh - 0.02, dh + 0.02, hh);
  float frieze = smoothstep(3.8, 3.84, hh);
  vec3 bur = mix(${v3(IN.burgundy)}, ${v3("#4A2A31")}, f2);
  bur = mix(bur, ${v3("#633B43")}, ter);
  vec3 paint = mix(upper, bur, max(dado, frieze));
  float ln = smoothstep(dh + 0.02, dh + 0.035, hh) * (1.0 - smoothstep(dh + 0.05, dh + 0.07, hh));
  paint *= 1.0 - 0.4 * ln;
  paint = mix(paint, ${v3("#2A302F")}, below);
  vec3 col = paint * det;
  float skirt = 1.0 - smoothstep(0.0, 0.3, hh);
  float ceilD = smoothstep(3.2, 3.95, hh);
  col *= 1.0 - 0.3 * skirt - 0.16 * ceilD;
  float nz = vnoise(vWP.xz * 0.55 + vec2(vWP.y * 0.8, 0.0)) * 0.65 + vnoise(vWP.xz * 1.9 + vec2(vWP.y * 1.3, 3.0)) * 0.35;
  float dmp = smoothstep(0.56, 0.82, nz) * (0.12 + 0.28 * f1 + 0.45 * f2 + 0.5 * below);
  col = mix(col, col * vec3(0.74, 0.76, 0.62), dmp);
  float pn = vnoise(vWP.xz * 3.1 + vec2(vWP.y * 2.3, 9.0));
  float pe = smoothstep(0.76, 0.79, pn) * (0.4 * f1 + 0.8 * f2) * (1.0 - below) * (1.0 - dado);
  col = mix(col, ${v3(IN.sand)} * det * 0.95, pe * 0.6);
  col *= 1.0 - 0.14 * pe * (1.0 - smoothstep(0.79, 0.82, pn));
  diffuseColor.rgb = col;
}`;
}

function floorCode() {

    return `float wetK = 0.0, rghK = 1.0;
{
  float fy = vWP.y + 0.02;
  float fl = clamp(floor(fy / 4.0), 0.0, 2.0);
  float f1 = step(0.5, fl) * (1.0 - step(1.5, fl));
  float f2 = step(1.5, fl);
  float q = diffuseColor.r;
  float det = diffuseColor.g;
  float gm = smoothstep(0.50, 0.62, det);
  float dm = clamp(det / 0.88, 0.62, 1.2);
  float ax = abs(vWP.x), az = abs(vWP.z);
  float inHall = step(az, 3.75) * step(ax, 11.5);
  float field = inHall * (1.0 - smoothstep(2.50, 2.56, az));
  float bord = inHall * smoothstep(2.50, 2.56, az) * (1.0 - smoothstep(2.98, 3.04, az));
  float entr = step(11.5, vWP.x) * step(az, 3.75) * (1.0 - step(0.5, fl));
  bord = max(bord, entr * smoothstep(3.05, 3.10, az));
  float spec = max(field, entr);
  float sandK = smoothstep(0.55, 1.0, q);
  float wornK = 1.0 - smoothstep(0.06, 0.20, q);
  vec3 tMain = mix(${v3("#777467")}, ${v3("#928A78")}, sandK * 0.9);
  tMain = mix(tMain, ${v3("#625F55")}, wornK);
  vec3 tHall = mix(${v3("#81705D")}, ${v3("#9B896F")}, smoothstep(0.45, 0.95, q) * 0.85);
  tHall = mix(tHall, ${v3("#695647")}, 1.0 - smoothstep(0.18, 0.55, q));
  vec3 tile = mix(tMain, tHall, spec);
  tile = mix(tile, ${v3("#514239")} * (0.92 + 0.16 * q), bord);
  vec3 groutC = mix(${v3("#514F49")}, ${v3("#3E342D")}, max(spec, bord));
  vec3 col = mix(groutC, tile * dm, gm);
  float g0 = dot(col, vec3(0.3333));
  col = mix(col, vec3(g0), 0.06 * f1 + 0.14 * f2);
  col *= 1.0 - 0.04 * f1 - 0.09 * f2;
  float nz = vnoise(vWP.xz * 0.55) * 0.65 + vnoise(vWP.xz * 2.3 + 3.0) * 0.35;
  float dust = smoothstep(0.52, 0.85, nz) * (0.10 + 0.08 * f1 + 0.14 * f2);
  col = mix(col, ${v3("#8E8574")} * dm, dust * 0.5);
  float dmp = smoothstep(0.62, 0.85, vnoise(vWP.xz * 0.35 + 7.0)) * (0.10 + 0.25 * f1 + 0.40 * f2);
  col = mix(col, col * vec3(0.66, 0.70, 0.64), dmp);
  float ceilK = 1.0 - smoothstep(-0.7, -0.4, vWN.y);
  vec3 slate = mix(mix(${v3(IN.slate)}, ${v3("#3C4240")}, f1), ${v3("#343A39")}, f2);
  col = mix(col, slate * clamp(det / 0.855, 0.0, 1.3), ceilK);
  wetK = dmp * gm * (1.0 - ceilK) * 0.9;
  rghK = mix(1.0, 0.80 - 0.07 * q, gm);
  diffuseColor.rgb = col;
}`;
}

function floorRoughCode() {

    return "roughnessFactor = mix(rghK, 0.5, wetK);";
}

// (v34) TERRACE + ROOFTOP: weathered sandstone #827968, dark brown joints #514338, dusty grey patches #68645A.
// Dust gathers at the corners, damp patches and moss creep in from the parapet, the roof of the owner's room
// is the same stone.  Inside the owner's room (a special room) the floor is vintage sandstone / aged brown.
// It reads the HEIGHT: the terrace is y = 12, the roof of the room y = 15.4.
function terraceCode() {

    return `float wetK = 0.0, rghK = 1.0;
{
  float ceilK = 1.0 - smoothstep(-0.7, -0.4, vWN.y);
  float roofTop = step(14.0, vWP.y);
  float roomXZ = step(abs(vWP.x), 4.0) * step(-12.5, vWP.z) * step(vWP.z, -7.5);
  float inRoom = (1.0 - roofTop) * roomXZ;
  float q = diffuseColor.r;
  float det = diffuseColor.g;
  float gm = smoothstep(0.42, 0.56, det);
  float dm = clamp(det / 0.88, 0.62, 1.2);
  float wornK = 1.0 - smoothstep(0.06, 0.18, q);
  vec3 tOpen = ${v3("#827968")} * (0.88 + 0.22 * q);
  float pat = smoothstep(0.66, 0.74, vnoise(vWP.xz * 0.9 + 11.0));
  tOpen = mix(tOpen, ${v3("#68645A")}, max(wornK * 0.95, pat * 0.6));
  vec3 tRoom = mix(${v3("#81705D")}, ${v3("#9B896F")}, smoothstep(0.5, 0.95, q) * 0.8);
  tRoom = mix(tRoom, ${v3("#695647")}, 1.0 - smoothstep(0.2, 0.55, q));
  vec3 tile = mix(tOpen, tRoom, inRoom);
  vec3 joint = mix(${v3("#514338")}, ${v3("#514239")}, inRoom);
  vec3 col = mix(joint, tile * dm, gm);

  vec2 e = mix(vec2(14.75 - abs(vWP.x), 14.75 - abs(vWP.z)), vec2(4.25 - abs(vWP.x), 2.75 - abs(vWP.z + 10.0)), roofTop);
  e = max(e, vec2(0.0));
  float rd = length(vec2(max(abs(vWP.x) - 4.0, 0.0), max(max(-12.5 - vWP.z, vWP.z + 7.5), 0.0)));
  float edgeD = min(min(e.x, e.y), mix(rd, 9.0, max(roofTop, inRoom)));
  float edge = 1.0 - smoothstep(0.0, 1.2, edgeD);
  float corner = (1.0 - smoothstep(0.0, 2.6, e.x)) * (1.0 - smoothstep(0.0, 2.6, e.y));
  float dn = 0.55 + 0.45 * vnoise(vWP.xz * 2.7);
  float dust = clamp(edge * 0.5 + corner * 0.7, 0.0, 1.0) * dn * (1.0 - 0.6 * inRoom);
  col = mix(col, ${v3("#8E8574")} * dm, dust * 0.55);

  float nz = vnoise(vWP.xz * 0.42) * 0.65 + vnoise(vWP.xz * 1.6 + 5.0) * 0.35;
  float damp = smoothstep(0.54, 0.76, nz) * (1.0 - 0.75 * inRoom);
  float rim = smoothstep(0.50, 0.56, nz) * (1.0 - smoothstep(0.58, 0.66, nz)) * (1.0 - 0.75 * inRoom);
  col = mix(col, col * vec3(0.60, 0.66, 0.66), damp * 0.85);
  col *= 1.0 - 0.18 * rim;
  float moss = smoothstep(0.55, 0.85, vnoise(vWP.xz * 4.3 + 2.0)) * edge * (1.0 - roofTop * 0.6) * (0.4 + 0.6 * damp);
  col = mix(col, col * vec3(0.78, 0.90, 0.62), moss * 0.5);

  float ao = 1.0 - 0.30 * (1.0 - smoothstep(0.0, 0.5, edgeD));
  float tk = length(vWP.xz - vec2(-1.8, -10.6));
  ao *= 1.0 - 0.28 * roofTop * (1.0 - smoothstep(0.75, 1.9, tk));
  col *= ao;

  col = mix(col, ${v3("#343A39")} * clamp(det / 0.855, 0.0, 1.3), ceilK);
  wetK = damp * gm * (1.0 - ceilK) * 0.9;
  rghK = mix(1.0, 0.82 - 0.08 * q, gm);
  diffuseColor.rgb = col;
}`;
}

function doorCode() {

    return `{
  float fl = clamp(floor(vWP.y / 4.0), 0.0, 2.0);
  float f1 = step(0.5, fl) * (1.0 - step(1.5, fl));
  float f2 = step(1.5, fl);
  vec3 c = diffuseColor.rgb;
  float g = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(c, vec3(g), 0.10 * f1 + 0.20 * f2);
  c *= 1.0 - 0.05 * f1 - 0.13 * f2;
  float hh = mod(vWP.y, 4.0);
  c *= 1.0 - 0.25 * (1.0 - smoothstep(0.0, 0.35, hh));
  diffuseColor.rgb = c;
}`;
}

export function getWallMaterial() {

    return once("wallMat", () => {

        const t = wallTex();

        const m = stdMat(t, 0xC2B49B, { normalMap: wallNormal() || null, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.96 });

        return t ? injectLook(m, "wall", wallCode()) : m;
    });
}

export function getFloorMaterial() {

    return once("floorMat", () => {

        const t = floorTex();

        const m = stdMat(t, 0x777467, { normalMap: floorNormal() || null, normalScale: new THREE.Vector2(1, 1), roughness: 0.9 });

        return t ? injectLook(m, "floor", floorCode(), floorRoughCode()) : m;
    });
}

// (v34) the terrace slab and the rooftop have their OWN material (the interior floor material is not used up there)
export function getTerraceMaterial() {

    return once("terraceMat", () => {

        const t = terraceTex();

        const m = stdMat(t, 0x827968, { normalMap: terraceNormal() || null, normalScale: new THREE.Vector2(1.25, 1.25), roughness: 0.9 });

        return t ? injectLook(m, "terrace", terraceCode(), floorRoughCode()) : m;
    });
}

// (v34) the water tank on the roof (weathered charcoal #454844) - NOT the bucket material
export function getTankMaterial() {

    return once("tankMat", () => {

        const t = tankSet();

        return stdMat(t && t.map, 0x454844, { normalMap: t ? t.normal : null, normalScale: new THREE.Vector2(1, 1), roughness: 0.8, metalness: 0.12 });
    });
}

// (v34) rusted iron #594338 for the roof railings, posts, gates and antenna (dull: there is no sky to mirror)
export function getRustIronMaterial() {

    return once("rustIron", () => new THREE.MeshStandardMaterial({
        map: rustTex() || null, color: rustTex() ? 0xffffff : 0x594338, roughness: 0.88, metalness: 0.22
    }));
}

export function getDoorMaterial() {

    return once("doorMat", () => {

        const t = doorTex();

        const m = stdMat(t, 0x39271F, { normalMap: doorNormal() || null, normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.82 });

        return t ? injectLook(m, "door", doorCode()) : m;
    });
}

// the v32 door (the crypt door outside keeps it, so no exterior material changes)
export function getLegacyDoorMaterial() {

    return once("legacyDoorMat", () => stdMat(legacyDoorTex(), 0x3e2a1f));
}

// aged teak grain for the furniture that is made outside haunted.js (the common hall)
export function getGrainTexture() { return teakTex(); }

function M() {

    return once("mats", () => ({

        // aged iron (#51504B): bed rails, grills, fittings (dull, little metal: there is no sky to mirror)
        iron: new THREE.MeshStandardMaterial({
            color: 0x51504b, roughness: 0.72, metalness: 0.45
        }),

        // dusty beige mattresses (#9B907B)
        mattress: stdMat(mattressTex(), 0x9b907b, { roughness: 1 }),

        pillow: new THREE.MeshStandardMaterial({
            color: 0x8f8670, roughness: 1
        }),

        blanket: new THREE.MeshStandardMaterial({
            color: 0x4d3a37, roughness: 1
        }),

        // aged teak (#493126): beds, tables, chairs, window frames - with a faint grain
        teak: new THREE.MeshStandardMaterial({
            map: teakTex() || null, color: teakTex() ? 0xcdc6be : 0x493126, roughness: 0.82
        }),

        wood: new THREE.MeshStandardMaterial({
            map: teakTex() || null, color: teakTex() ? 0xcdc6be : 0x493126, roughness: 0.82
        }),

        // dark teak cupboard (the almirah): wood, not painted steel
        almirah: stdMat(almirahTex(), 0x493126, {
            roughness: 0.78, metalness: 0.0
        }),

        // old ceramic: stained cream, not new white
        porcelain: new THREE.MeshStandardMaterial({
            color: 0xb9b4a0, roughness: 0.45
        }),

        dark: new THREE.MeshStandardMaterial({
            color: 0x050505, roughness: 1
        }),

        bucket: new THREE.MeshStandardMaterial({
            color: 0x3d4a56, roughness: 0.7
        }),

        redWater: new THREE.MeshStandardMaterial({
            color: 0x6a0707, roughness: 0.3
        }),

        // rusty taps and fittings
        steel: new THREE.MeshStandardMaterial({
            color: 0x6a5646, roughness: 0.66, metalness: 0.5
        }),

        // weathered grey-green washroom tiles, dark grout, with a normal map
        // (v34) old glazed ceramic: grey-green #68756B, grout #454F49; roughness comes from a picture (wet pools only)
        tile: stdMat(tileTex(), 0x68756b, { roughness: 1, roughnessMap: tileRough() || null, color: tileTex() ? 0xd8dcd8 : 0x68756b, normalMap: tileNormal() || null, normalScale: new THREE.Vector2(1.15, 1.15) }),

        spider: new THREE.MeshStandardMaterial({
            color: 0x0a0a0a, roughness: 0.8
        }),

        // faded wine curtains (#59343A)
        cloth: new THREE.MeshStandardMaterial({
            map: curtainTex() || null, color: curtainTex() ? 0xffffff : 0x59343a, roughness: 1, side: THREE.DoubleSide
        }),

        paper: new THREE.MeshStandardMaterial({
            color: 0xb8b39c, roughness: 1, side: THREE.DoubleSide
        }),

        // a REAL old note: cream paper, ruled handwriting lines, folds, a coffee ring, burnt corners
        note: new THREE.MeshStandardMaterial({
            map: canvasTexture(128, 160, (g, w, h) => {

                g.fillStyle = "#d9cca6"; g.fillRect(0, 0, w, h);

                for (let i = 0; i < 700; i++) { g.fillStyle = "rgba(110,80,40," + (Math.random() * 0.08) + ")"; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }

                // handwriting: wavy dark-blue lines of different length
                g.strokeStyle = "rgba(30,36,80,0.55)"; g.lineWidth = 1.4;

                for (let y = 22; y < h - 14; y += 9) {

                    const len = 70 + Math.random() * 30;

                    g.beginPath(); g.moveTo(14, y);

                    for (let x = 14; x < 14 + len; x += 4) g.lineTo(x, y + Math.sin(x * 0.8 + y) * 1.6);

                    g.stroke();
                }

                // title scribble
                g.strokeStyle = "rgba(30,36,80,0.8)"; g.lineWidth = 2.2; g.beginPath(); g.moveTo(24, 12); g.bezierCurveTo(44, 4, 66, 18, 100, 9); g.stroke();

                // folds
                g.strokeStyle = "rgba(70,50,25,0.35)"; g.lineWidth = 1.2;
                g.beginPath(); g.moveTo(0, h * 0.5); g.lineTo(w, h * 0.5); g.moveTo(w * 0.5, 0); g.lineTo(w * 0.5, h); g.stroke();
                g.strokeStyle = "rgba(255,245,215,0.35)"; g.beginPath(); g.moveTo(0, h * 0.5 + 1.5); g.lineTo(w, h * 0.5 + 1.5); g.stroke();

                // a coffee ring and a blood-brown drop
                g.strokeStyle = "rgba(90,52,20,0.38)"; g.lineWidth = 4; g.beginPath(); g.arc(88, 112, 17, 0, 6.28); g.stroke();
                g.fillStyle = "rgba(110,12,12,0.55)"; g.beginPath(); g.arc(30, 128, 3.2, 0, 7); g.fill(); g.fillRect(29, 128, 2.4, 9);

                // dark, burnt, torn edges
                const e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, "rgba(40,20,5,0.5)"); e.addColorStop(0.08, "rgba(40,20,5,0)"); e.addColorStop(0.92, "rgba(40,20,5,0)"); e.addColorStop(1, "rgba(40,20,5,0.5)");
                g.fillStyle = e; g.fillRect(0, 0, w, h);
                const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, "rgba(40,20,5,0.4)"); f.addColorStop(0.07, "rgba(40,20,5,0)"); f.addColorStop(0.93, "rgba(40,20,5,0)"); f.addColorStop(1, "rgba(40,20,5,0.55)");
                g.fillStyle = f; g.fillRect(0, 0, w, h);
            }),
            color: 0xe8e0d0, roughness: 1, side: THREE.DoubleSide
        }),

        // weathered plaster (faded sandstone #A18E75) where it shows through
        plaster: new THREE.MeshStandardMaterial({
            color: 0xa18e75, roughness: 1
        }),

        doll: new THREE.MeshStandardMaterial({
            color: 0xc9b9a5, roughness: 0.6
        }),

        dollDress: new THREE.MeshStandardMaterial({
            color: 0x6b1a1a, roughness: 1
        }),

        eyes: new THREE.MeshBasicMaterial({ color: 0xff1a1a }),

        // BLOOD IS RARE NOW: the general blood / hand print / footprint decals are switched off
        // everywhere (visible:false), and only a few story places use "bloodStory".
        blood: new THREE.MeshStandardMaterial({
            map: bloodTex(), transparent: true, depthWrite: false,
            polygonOffset: true, polygonOffsetFactor: -2,
            roughness: 0.3, visible: false
        }),

        bloodStory: new THREE.MeshStandardMaterial({
            map: bloodTex(), transparent: true, depthWrite: false,
            polygonOffset: true, polygonOffsetFactor: -2,
            roughness: 0.3
        }),

        hand: new THREE.MeshStandardMaterial({
            map: handTex(), transparent: true, depthWrite: false,
            polygonOffset: true, polygonOffsetFactor: -2, visible: false
        }),

        foot: new THREE.MeshStandardMaterial({
            map: footTex(), transparent: true, depthWrite: false,
            polygonOffset: true, polygonOffsetFactor: -2, visible: false
        }),

        web: new THREE.MeshBasicMaterial({
            map: webTex(), transparent: true, depthWrite: false,
            side: THREE.DoubleSide, opacity: 0.9
        }),

        // lit-less glass: it can never reflect a lamp as a bright "sun" spot
        glass: new THREE.MeshBasicMaterial({
            color: 0x1c2636, transparent: true, opacity: 0.28,
            side: THREE.DoubleSide, depthWrite: false
        }),

        crackedGlass: new THREE.MeshBasicMaterial({
            map: crackedGlassTex(), color: 0xb8c4d4, transparent: true,
            depthWrite: false, side: THREE.DoubleSide
        }),

        moonbeam: new THREE.MeshBasicMaterial({
            color: 0x000000, transparent: true, opacity: 0
        }),

        notice: stdMat(noticeTex(), 0xb9b08e, { side: THREE.DoubleSide }),

        mirror: stdMat(mirrorTex(), 0x1a2328, {
            roughness: 0.2, metalness: 0.6
        }),

        ceilStain: new THREE.MeshBasicMaterial({
            map: ceilingStainTex(), transparent: true, depthWrite: false
        }),

        tubeOff: new THREE.MeshStandardMaterial({
            color: 0x222222, roughness: 0.8
        })
    }));
}

const U = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 12),
    sph: new THREE.SphereGeometry(0.5, 10, 8),
    pln: new THREE.PlaneGeometry(1, 1),
    cone: new THREE.ConeGeometry(0.5, 1, 10)
};


// ======================================================
// UV SCALING  (so textures tile instead of stretching)
// ======================================================

export function applyBoxUV(geometry, w, h, d, tile) {

    tile = tile || 2.5;

    const uv = geometry.attributes.uv;

    const sc = [
        [d, h], [d, h],
        [w, d], [w, d],
        [w, h], [w, h]
    ];

    const ox = rnd() * 4;
    const oy = rnd() * 4;

    for (let f = 0; f < 6; f++) {
        for (let i = 0; i < 4; i++) {

            const idx = f * 4 + i;

            uv.setXY(
                idx,
                uv.getX(idx) * sc[f][0] / tile + ox,
                uv.getY(idx) * sc[f][1] / tile + oy
            );
        }
    }

    uv.needsUpdate = true;
}


// ======================================================
// MERGE MANY SMALL MESHES  (keeps the game fast)
// ======================================================

function mergeMeshes(meshes, scene) {

    const byMat = new Map();

    for (const m of meshes) {

        m.updateWorldMatrix(true, false);

        const g = m.geometry.index
            ? m.geometry.toNonIndexed()
            : m.geometry.clone();

        g.applyMatrix4(m.matrixWorld);

        if (!byMat.has(m.material)) {
            byMat.set(m.material, []);
        }

        byMat.get(m.material).push(g);

        m.removeFromParent();
    }

    for (const [mat, geos] of byMat) {

        let n = 0;

        for (const g of geos) {
            n += g.attributes.position.count;
        }

        const pos = new Float32Array(n * 3);
        const nor = new Float32Array(n * 3);
        const uv = new Float32Array(n * 2);

        let o = 0;

        for (const g of geos) {

            pos.set(g.attributes.position.array, o * 3);
            nor.set(g.attributes.normal.array, o * 3);
            uv.set(g.attributes.uv.array, o * 2);

            o += g.attributes.position.count;

            g.dispose();
        }

        const mg = new THREE.BufferGeometry();

        mg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
        mg.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
        mg.setAttribute("uv", new THREE.BufferAttribute(uv, 2));

        scene.add(new THREE.Mesh(mg, mat));
    }
}


// ======================================================
// ANIMATION + LIGHT REGISTRIES
// ======================================================

const anim = {
    fans: [],
    curtains: [],
    spiders: [],
    bulbs: [],
    zones: {},
    sheets: [],
    flames: [],
    chains: [],
    flick: [],
    doors: [],
    mist: [],
    swings: []
};

let SCENE = null;

let flashlight = null;

let glow = null;

let flashOn = true;

let menuMode = true;

let ambientLight = null;

let hemiLight = null;

let vigEl = null;

let PLAYER = null;

const pool = [];


// ======================================================
// ROOM BUILDER  (local coordinates inside one room)
//
//   x : across the room      (world x for south rooms)
//   y : up from the floor
//   z : 0 = door wall ... 10.5 = window wall
// ======================================================

class RB {

    constructor(ctx, rowN) {

        Object.assign(this, ctx);

        this.rowN = rowN;

        this.group = new THREE.Group();

        this.group.position.set(
            0,
            ctx.floorHeight,
            rowN ? -(4.25 + DZ) : 4.25 + DZ      // (v55) both wings are DZ metres further from the middle
        );

        this.group.rotation.y = rowN ? Math.PI : 0;

        ctx.scene.add(this.group);

        this.merge = [];
    }

    _m(geo, mat, sx, sy, sz, x, y, z, o) {

        const m = new THREE.Mesh(geo, mat);

        m.scale.set(sx, sy, sz);

        m.position.set(x, y, z);

        if (o) {
            m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
        }

        this.group.add(m);

        if (!(o && o.keep)) {
            this.merge.push(m);
        }

        return m;
    }

    box(mat, w, h, d, x, yb, z, o) {
        return this._m(U.box, mat, w, h, d, x, yb + h / 2, z, o);
    }

    cyl(mat, dia, h, x, yb, z, o) {
        return this._m(U.cyl, mat, dia, h, dia, x, yb + h / 2, z, o);
    }

    sph(mat, dia, x, y, z, o) {
        return this._m(U.sph, mat, dia, dia, dia, x, y, z, o);
    }

    pln(mat, w, h, x, y, z, o) {
        return this._m(U.pln, mat, w, h, 1, x, y, z, o);
    }

    decal(mat, w, d, x, z, yaw) {

        return this._m(
            U.pln, mat, w, d, 1, x, 0.012, z,
            { rx: -Math.PI / 2, rz: yaw || 0 }
        );
    }

    // invisible box that blocks the player
    collider(w, h, d, x, yb, z) {

        const m = this._m(
            U.box, M().dark, w, h, d, x, yb + h / 2, z, { keep: true }
        );

        m.visible = false;

        // furniture: the ghost walks through it (walls still stop him)
        m.userData.furniture = true;

        this.cs.add(m);

        return m;
    }

    // solid wall with the dirty wall texture
    solid(w, h, d, x, yb, z) {

        const g = new THREE.BoxGeometry(w, h, d);

        applyBoxUV(g, w, h, d);

        const m = new THREE.Mesh(g, getWallMaterial());

        m.position.set(x, yb + h / 2, z);

        this.group.add(m);

        this.cs.add(m);

        return m;
    }

    finish() {

        this.group.updateMatrixWorld(true);

        mergeMeshes(this.merge, this.scene);

        this.merge.length = 0;

        for (const b of this._bulbs || []) {

            b.pos = new THREE.Vector3()
                .setFromMatrixPosition(b.mesh.matrixWorld);

            b.pos.y -= 0.25;
        }
    }
}


// ======================================================
// SPIDERS
// ======================================================

function makeSpider(sc) {

    const mat = M().spider;

    const g = new THREE.Group();

    const part = (geo, sx, sy, sz, x, y, z) => {

        const m = new THREE.Mesh(geo, mat);

        m.scale.set(sx, sy, sz);

        m.position.set(x, y, z);

        g.add(m);
    };

    part(U.sph, 0.10 * sc, 0.08 * sc, 0.12 * sc, 0, 0, 0.06 * sc);

    part(U.sph, 0.17 * sc, 0.14 * sc, 0.22 * sc, 0, 0.02 * sc, -0.10 * sc);

    const up = new THREE.Vector3(0, 1, 0);

    const seg = (p0, p1) => {

        const dir = p1.clone().sub(p0);

        const len = dir.length();

        const m = new THREE.Mesh(U.box, mat);

        const t = Math.max(0.008, 0.014 * sc);

        m.scale.set(t, len, t);

        m.position.copy(p0).addScaledVector(dir, 0.5);

        m.quaternion.setFromUnitVectors(up, dir.normalize());

        g.add(m);
    };

    for (const s of [-1, 1]) {
        for (let k = 0; k < 4; k++) {

            const a = (k - 1.5) * 0.55;

            const p0 = new THREE.Vector3(s * 0.04, 0, 0.07 - k * 0.04)
                .multiplyScalar(sc);

            const knee = p0.clone().add(
                new THREE.Vector3(
                    s * Math.cos(a) * 0.2,
                    0.14,
                    Math.sin(a) * 0.2
                ).multiplyScalar(sc)
            );

            const foot = knee.clone().add(
                new THREE.Vector3(
                    s * Math.cos(a) * 0.16,
                    -0.22,
                    Math.sin(a) * 0.16
                ).multiplyScalar(sc)
            );

            seg(p0, knee);
            seg(knee, foot);
        }
    }

    return g;
}

// Spiders are SMALL and only a few are kept:
// 1 out of every SPIDER_KEEP_EVERY spots gets a spider.
const SPIDER_SIZE = 0.4;

const SPIDER_KEEP_EVERY = 4;

let spiderSpot = 0;

function keepSpider() {

    return (spiderSpot++ % SPIDER_KEEP_EVERY) === 0;
}

function placeSpider(R, x, y, z, sc, yaw, tiltX) {

    if (!keepSpider()) return;

    const s = makeSpider(sc * SPIDER_SIZE);

    s.position.set(x, y, z);

    s.rotation.set(tiltX || 0, yaw || 0, 0);

    R.group.add(s);

    for (const c of s.children) {
        R.merge.push(c);
    }
}

function hangSpider(R, x, z, len, sc) {

    if (!keepSpider()) return;

    const anchor = new THREE.Group();

    anchor.position.set(x, 4.0, z);

    const thread = new THREE.Mesh(U.box, M().web);

    thread.material = new THREE.MeshBasicMaterial({ color: 0xbfbfbf });

    thread.scale.set(0.006, len, 0.006);

    thread.position.y = -len / 2;

    const spider = makeSpider(sc * SPIDER_SIZE);

    spider.position.y = -len;

    anchor.add(thread);

    anchor.add(spider);

    R.group.add(anchor);

    anim.spiders.push({
        anchor, thread, spider,
        base: len, phase: rnd() * 6.28
    });
}

function placeWeb(R, x, y, z, size, ry) {

    R.pln(M().web, size, size, x, y, z, { ry: ry || 0 });
}


// ======================================================
// FURNITURE
// ======================================================

function singleBed(R, side, z, rng) {

    const m = M();

    const cx = side < 0 ? R.lx0 + 1.05 : R.lx1 - 1.05;

    const head = side < 0 ? R.lx0 + 0.04 : R.lx1 - 0.04;

    // legs
    for (const dx of [-0.95, 0.95]) {
        for (const dz of [-0.44, 0.44]) {
            R.box(m.iron, 0.05, 0.45, 0.05, cx + dx, 0, z + dz);
        }
    }

    // rails
    R.box(m.iron, 2.0, 0.05, 0.04, cx, 0.4, z - 0.45);
    R.box(m.iron, 2.0, 0.05, 0.04, cx, 0.4, z + 0.45);

    // headboard
    R.box(m.iron, 0.04, 0.85, 0.95, head, 0.1, z);

    // mattress
    const broken = rng() < 0.18;

    R.box(
        m.mattress, 1.9, 0.14, 0.88, cx, 0.45, z,
        broken ? { rz: side * 0.12 } : undefined
    );

    // pillow
    R.box(m.pillow, 0.4, 0.1, 0.3,
        head + side * -0 + (side < 0 ? 0.3 : -0.3), 0.6, z);

    // blanket
    if (rng() < 0.7) {

        R.box(
            m.blanket, 1.0, 0.07, 0.86,
            cx + (side < 0 ? 0.35 : -0.35), 0.6, z,
            { ry: (rng() - 0.5) * 0.3 }
        );
    }

    // blood stain on the mattress
    if (rng() < 0.4) {

        R.pln(
            m.blood, 0.8, 0.8,
            cx + (rng() - 0.5) * 0.8, 0.6, z,
            { rx: -Math.PI / 2 }
        );
    }

    R.collider(2.0, 0.9, 0.95, cx, 0, z);

    bedHide(R, cx, z, side, "under the bed", 0.95, true);

    return { cx, z, top: 0.62 };
}

function bunkBed(R, side, z, rng) {

    const m = M();

    const cx = side < 0 ? R.lx0 + 1.05 : R.lx1 - 1.05;

    const head = side < 0 ? R.lx0 + 0.04 : R.lx1 - 0.04;

    const foot = side < 0 ? cx + 0.98 : cx - 0.98;

    // 4 tall posts
    for (const dx of [-0.97, 0.97]) {
        for (const dz of [-0.46, 0.46]) {
            R.box(m.teak, 0.06, 1.85, 0.06, cx + dx, 0, z + dz);
        }
    }

    for (const level of [0, 1]) {

        const y = 0.38 + level * 0.78;

        R.box(m.teak, 1.96, 0.04, 0.04, cx, y, z - 0.46);
        R.box(m.teak, 1.96, 0.04, 0.04, cx, y, z + 0.46);

        if (!(level === 1 && rng() < 0.15)) {

            R.box(
                m.mattress, 1.9, 0.12, 0.88, cx, y + 0.04, z,
                level === 1 && rng() < 0.2
                    ? { rz: side * 0.1 }
                    : undefined
            );

            R.box(m.pillow, 0.38, 0.09, 0.3,
                head + (side < 0 ? 0.28 : -0.28), y + 0.16, z);

            if (rng() < 0.6) {

                R.box(
                    m.blanket, 0.9, 0.06, 0.84,
                    cx + (side < 0 ? 0.4 : -0.4), y + 0.16, z
                );
            }
        }
    }

    // ladder at the foot
    for (const dz of [-0.2, 0.2]) {
        R.box(m.teak, 0.04, 1.5, 0.04, foot, 0, z + dz);
    }

    for (let r = 0; r < 5; r++) {
        R.box(m.teak, 0.04, 0.03, 0.4, foot, 0.25 + r * 0.28, z);
    }

    R.collider(2.1, 1.9, 1.0, cx, 0, z);

    bedHide(R, cx, z, side, "under the bunk", 1.0);

    return { cx, z, top: 0.5 };
}

function almirah(R, side, z, rng) {

    const m = M();

    const cx = side < 0 ? R.lx0 + 0.32 : R.lx1 - 0.32;

    R.box(m.almirah, 0.6, 2.0, 1.1, cx, 0, z);

    // door facing the room, slightly ajar sometimes
    if (rng() < 0.5) {

        R.box(
            m.almirah, 0.04, 1.9, 0.5,
            cx + (side < 0 ? 0.42 : -0.42), 0.05,
            z + 0.45, { ry: side * 0.9 }
        );

        R.box(m.dark, 0.02, 1.7, 0.4,
            cx + (side < 0 ? 0.3 : -0.3), 0.15, z + 0.3);
    }

    R.collider(0.62, 2.0, 1.12, cx, 0, z);
}

function chair(R, x, z, fallen) {

    const m = M();

    const o = fallen
        ? { rz: 1.45, ry: rnd() * 6 }
        : { ry: (rnd() - 0.5) * 0.8 };

    const g = new THREE.Group();

    g.position.set(x, fallen ? 0.2 : 0, z);

    g.rotation.set(0, o.ry, o.rz || 0);

    R.group.add(g);

    const parts = [
        [m.wood, 0.42, 0.04, 0.42, 0, 0.45, 0],
        [m.wood, 0.42, 0.5, 0.04, 0, 0.5, -0.2],
        [m.wood, 0.04, 0.45, 0.04, -0.18, 0, -0.18],
        [m.wood, 0.04, 0.45, 0.04, 0.18, 0, -0.18],
        [m.wood, 0.04, 0.45, 0.04, -0.18, 0, 0.18],
        [m.wood, 0.04, 0.45, 0.04, 0.18, 0, 0.18]
    ];

    for (const p of parts) {

        const mesh = new THREE.Mesh(U.box, p[0]);

        mesh.scale.set(p[1], p[2], p[3]);

        mesh.position.set(p[4], p[5] + p[2] / 2, p[6]);

        g.add(mesh);

        R.merge.push(mesh);
    }

    // sit on it (not on a fallen chair)
    if (!fallen) {

        hideSpot(R, {
            x, z, w: 0.62, h: 1.3, ty: 0.65, d: 0.62, camY: 1.15,
            rest: true, look: [0, 1], verb: "Sit down", upLabel: "Stand up",
            exits: [
                [x, z - 0.9], [x - 0.8, z], [x + 0.8, z], [x, z + 0.9]
            ]
        });
    }
}

function desk(R, x, z) {

    const m = M();

    R.box(m.wood, 1.5, 0.05, 0.7, x, 0.74, z);

    for (const dx of [-0.7, 0.7]) {
        for (const dz of [-0.3, 0.3]) {
            R.box(m.wood, 0.05, 0.74, 0.05, x + dx, 0, z + dz);
        }
    }

    R.box(m.wood, 0.5, 0.25, 0.6, x + 0.45, 0.45, z);

    // the drawer: a real one that slides out towards the room (-z)
    {
        const dr = new THREE.Group();

        const baseZ = z - 0.3;

        dr.position.set(x + 0.45, 0.46, baseZ);

        const dark = new THREE.MeshStandardMaterial({ color: 0x1c130b, roughness: 1 });

        const part = (mat, w, h, d, px, py, pz) => {

            const q = new THREE.Mesh(U.box, mat);

            q.scale.set(w, h, d);

            q.position.set(px, py, pz);

            dr.add(q);
        };

        part(m.wood, 0.46, 0.2, 0.03, 0, 0.1, -0.015);          // the front
        part(new THREE.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.3, metalness: 0.8 }), 0.09, 0.05, 0.05, 0, 0.1, -0.05);   // a big brass knob you can spot
        part(dark, 0.44, 0.02, 0.46, 0, 0.01, 0.23);              // the floor of the drawer
        part(m.wood, 0.02, 0.1, 0.46, -0.21, 0.07, 0.23);
        part(m.wood, 0.02, 0.1, 0.46, 0.21, 0.07, 0.23);
        part(m.wood, 0.44, 0.1, 0.02, 0, 0.07, 0.45);

        R.group.add(dr);

        R.drawer = { dr, baseZ, openZ: baseZ - 0.4, x: x + 0.45 };
    }

    // books + candle stub
    R.box(m.paper, 0.25, 0.12, 0.18, x - 0.5, 0.79, z - 0.1);

    R.cyl(m.paper, 0.05, 0.12, x - 0.1, 0.79, z + 0.1);

    R.collider(1.55, 0.8, 0.75, x, 0, z);

    // hide under the desk, climb out on the open (-z) side
    hideSpot(R, {
        x: x - 0.2, z, tx: x, w: 1.67, h: 0.85, d: 0.87, camY: 0.35,
        label: "under the desk",
        exits: [
            [x - 0.2, z - 1.0], [x - 0.7, z - 1.0], [x + 0.3, z - 1.0],
            [x - 0.2, z - 1.5]
        ]
    });
}

function doll(R, x, y, z, yaw) {

    const m = M();

    const g = new THREE.Group();

    g.position.set(x, y, z);

    g.rotation.y = yaw;

    R.group.add(g);

    const add = (geo, mat, sx, sy, sz, px, py, pz) => {

        const mesh = new THREE.Mesh(geo, mat);

        mesh.scale.set(sx, sy, sz);

        mesh.position.set(px, py, pz);

        g.add(mesh);

        R.merge.push(mesh);
    };

    add(U.cone, m.dollDress, 0.26, 0.3, 0.26, 0, 0.15, 0);

    add(U.sph, m.doll, 0.18, 0.18, 0.18, 0, 0.38, 0);

    add(U.sph, m.dark, 0.035, 0.035, 0.02, -0.04, 0.4, 0.085);

    add(U.sph, m.dark, 0.035, 0.035, 0.02, 0.04, 0.4, 0.085);

    add(U.box, m.dark, 0.07, 0.012, 0.01, 0, 0.34, 0.088);
}

// (v33) light strength of a bulb by floor: the deeper / higher, the weaker
const BULB_K = { 1: 1.12, 2: 0.92, 3: 0.78, U: 0.5 };   // (v53) the cellar bulbs are weaker

// PHONE ONLY: coloured bulbs (the walls are grey, so the colour comes from the light):
// (v35) dim, desaturated grey-blue tones only (no yellow / amber casts)
const BULB_PAL = [0xb4bfcc, 0xaab6c4, 0xbcc6d2, 0xc2cbd6];

// the things lying inside every trunk (materials made once)
let _clutter = null;

function trunkClutter() {

    if (_clutter) return _clutter;

    const st = (c, r, mt) => new THREE.MeshStandardMaterial({ color: c, roughness: r === undefined ? 0.9 : r, metalness: mt || 0 });

    _clutter = {
        lining: st(0x6a2a28), blanket: st(0x56667a), shirt: st(0xd8d4c6), bookA: st(0x6a1e1a), bookB: st(0x1e4a2e),
        brass: st(0x8a6a2a, 0.4, 0.8), glass: st(0x2a6a4a, 0.2, 0.1), rope: st(0x8a7048, 1)
    };

    return _clutter;
}

function bulb(R, x, z, dead, zoneKey, o) {

    o = o || {};

    const tint = null;     // every bulb has the same cold colour on phone and PC (no random tints)

    const y = o.y || 3.52;

    const top = o.top || 4.0;

    const col = o.color || (tint ? new THREE.Color(tint).lerp(new THREE.Color(0xffffff), 0.45).getHex() : 0xb9c4d0);

    const wire = R.cyl(
        M().dark, 0.012, top - y, x, y, z
    );

    const mat = new THREE.MeshBasicMaterial({
        color: dead ? 0x1a1a1a : col
    });

    const mesh = R._m(U.sph, mat, 0.14, 0.18, 0.14, x, y, z, { keep: true });

    const b = {
        mesh, mat, dead,
        phase: rnd() * 100,
        base: new THREE.Color(dead ? 0x1a1a1a : col),
        zone: zoneKey,
        lvl: 1,
        steady: !!o.steady,
        lightColor: o.light || tint || 0x9fb0c4,
        k: BULB_K[String(zoneKey).charAt(0)] || 1
    };

    R._bulbs = R._bulbs || [];

    R._bulbs.push(b);

    anim.bulbs.push(b);

    if (!anim.zones[zoneKey]) anim.zones[zoneKey] = [];

    anim.zones[zoneKey].push(b);

    return wire;
}

function fan(R, x, z, speed) {

    const m = M();

    const g = new THREE.Group();

    g.position.set(x, 3.55, z);

    R.group.add(g);

    const rod = new THREE.Mesh(U.cyl, m.iron);

    rod.scale.set(0.03, 0.45, 0.03);

    rod.position.y = 0.22;

    g.add(rod);

    const motor = new THREE.Mesh(U.cyl, m.iron);

    motor.scale.set(0.22, 0.12, 0.22);

    motor.position.y = -0.02;

    g.add(motor);

    const blades = new THREE.Group();

    blades.position.y = -0.06;

    g.add(blades);

    for (let i = 0; i < 3; i++) {

        const arm = new THREE.Group();

        arm.rotation.y = (i / 3) * Math.PI * 2;

        const b = new THREE.Mesh(U.box, m.iron);

        b.scale.set(0.65, 0.015, 0.13);

        b.position.set(0.42, 0, 0);

        b.rotation.z = 0.06;

        arm.add(b);

        blades.add(arm);
    }

    anim.fans.push({
        g, blades, speed,
        phase: rnd() * 10,
        wobble: 0.015 + rnd() * 0.03
    });
}


// ======================================================
// WASHROOMS
// ======================================================

function washroom(R, side, indian, rng) {

    const m = M();

    const xw = side > 0 ? R.lx1 : R.lx0;

    const dirIn = -side;

    // washroom: wide enough to walk into (the player is 0.8 m wide).
    // The window of the room is on the OTHER side of the room, so the
    // washroom never has to be squeezed.
    const WW = 2.7;

    const DOOR_W = 1.2;

    const SOLID = WW - 0.075 - DOOR_W;

    const inner = xw + dirIn * WW;

    const zf = 8.2;

    const stallD = 10.5 - zf;

    // inner side wall (full height)
    R.solid(0.15, 4, stallD, inner, 0, (zf + 10.5) / 2);

    // front wall piece (solid part)
    R.solid(SOLID, 4, 0.15, xw + dirIn * SOLID / 2, 0, zf);

    // small piece above the doorway
    const gapStart = xw + dirIn * SOLID;
    const gapEnd = xw + dirIn * (WW - 0.075);

    R.solid(
        Math.abs(gapEnd - gapStart), 1.8, 0.15,
        (gapStart + gapEnd) / 2, 2.2, zf
    ).userData.noCollide = false;

    // tile floor
    R.pln(
        m.tile, WW - 0.075, stallD,
        xw + dirIn * (WW - 0.075) / 2, 0.014, (zf + 10.5) / 2,
        { rx: -Math.PI / 2 }
    );

    // wall tiles
    R.pln(m.tile, WW - 0.075, 1.5, xw + dirIn * (WW - 0.075) / 2, 0.75, 10.48);

    R.pln(
        m.tile, stallD, 1.5, xw + dirIn * 0.02, 0.75, (zf + 10.5) / 2,
        { ry: dirIn * Math.PI / 2 }
    );

    R.pln(
        m.tile, stallD, 1.5, inner - dirIn * 0.09, 0.75, (zf + 10.5) / 2,
        { ry: -dirIn * Math.PI / 2 }
    );

    // washroom door: press E to open / close (swings out into the room)
    const hinge = new THREE.Group();

    hinge.position.set(xw + dirIn * SOLID, 0, zf);

    R.group.add(hinge);

    const panel = new THREE.Mesh(U.box, getDoorMaterial());

    panel.scale.set(DOOR_W - 0.02, 2.15, 0.05);

    panel.position.set(dirIn * (DOOR_W - 0.02) / 2, 1.075, 0);

    panel.userData.pivot = hinge;

    panel.userData.washDoor = true;

    hinge.add(panel);

    R.cs.add(panel);

    // the door swings almost flat against the front wall (about 160 deg)
    // so the doorway stays completely free for the player
    const wd = registerDoor(hinge, 0, dirIn * 2.75, rng() < 0.5, "wash");

    panel.userData.getPrompt = () =>
        "Press E - " + (wd.isOpen ? "Close" : "Open") +
        " the washroom door";

    panel.userData.interact = () => wd.toggle();

    if (R.interaction) R.interaction.add(panel);

    // INSIDE the washroom the open door lies flat against the wall OUTSIDE, so you could not aim at it
    // any more and could never shut yourself in.  An invisible trigger across the doorway (inside side)
    // answers to the same E key: open or close the door from the inside.
    const inTrig = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W - 0.1, 2.1, 0.8), new THREE.MeshBasicMaterial({ visible: false }));

    inTrig.position.set(xw + dirIn * (SOLID + DOOR_W / 2), 1.05, zf + 0.5);

    inTrig.userData.washDoorInside = true;

    inTrig.userData.getPrompt = panel.userData.getPrompt;

    inTrig.userData.interact = panel.userData.interact;

    R.group.add(inTrig);

    if (R.interaction) R.interaction.add(inTrig);

    // blood hand print on the washroom door (moves with the door)
    const hp = new THREE.Mesh(U.pln, m.hand);

    hp.scale.set(0.3, 0.3, 1);

    hp.position.set(dirIn * 0.4, 1.3, -0.04);

    hp.rotation.y = Math.PI;

    hinge.add(hp);

    // fixtures
    const fx = xw + dirIn * 1.0;

    if (indian) {

        // squat pan
        R.box(m.porcelain, 0.55, 0.06, 0.8, fx, 0, 9.3);

        R.cyl(m.dark, 0.2, 0.07, fx, 0, 9.4);

        R.box(m.porcelain, 0.2, 0.08, 0.28, fx - 0.18, 0.04, 8.85);

        R.box(m.porcelain, 0.2, 0.08, 0.28, fx + 0.18, 0.04, 8.85);

        // flush tank + pipe + chain
        R.box(m.porcelain, 0.5, 0.35, 0.2, fx, 2.2, 10.38);

        R.cyl(m.steel, 0.06, 1.5, fx, 0.6, 10.36);

        R.box(m.iron, 0.01, 0.6, 0.01, fx + 0.15, 1.6, 10.28);
    }
    else {

        // western commode
        R.box(m.porcelain, 0.38, 0.4, 0.45, fx, 0, 10.0);

        R.cyl(m.porcelain, 0.42, 0.08, fx, 0.4, 9.88);

        R.cyl(m.dark, 0.3, 0.02, fx, 0.48, 9.88);

        // lid standing up
        R.box(m.porcelain, 0.38, 0.04, 0.4, fx, 0.75, 10.15, { rx: -1.35 });

        // flush tank
        R.box(m.porcelain, 0.5, 0.45, 0.22, fx, 0.55, 10.37);

        R.box(m.steel, 0.06, 0.02, 0.06, fx, 1.0, 10.37);
    }

    // tap, bucket, mug
    const tx = xw + dirIn * 0.45;

    R.cyl(m.steel, 0.03, 0.1, tx, 0.85, 10.42, { rx: Math.PI / 2 });

    R.cyl(m.bucket, 0.34, 0.32, tx, 0, 10.1);

    R.cyl(m.redWater, 0.3, 0.02, tx, 0.28, 10.1);

    R.cyl(m.bucket, 0.14, 0.12, tx + dirIn * 0.35, 0, 10.2);

    // wash basin + cracked mirror on the room-side wall
    R.box(m.porcelain, 0.5, 0.14, 0.45, xw + dirIn * 0.28, 0.82, 8.95);

    R.box(m.porcelain, 0.1, 0.8, 0.1, xw + dirIn * 0.28, 0, 8.95);

    // (v23: the glass mirror panel on the wall is removed)

    // blood on the washroom floor
    R.decal(m.blood, 0.9, 0.9, fx + (rng() - 0.5) * 0.6, 8.9, rng() * 6);

    R.decal(m.blood, 0.5, 0.5, fx, 9.4, rng() * 6);

    // small frosted window high on the back wall (matches the room window:
    // same moonlit glass and the same dark frame)
    const vx = xw + dirIn * WW / 2;

    R.pln(
        new THREE.MeshBasicMaterial({
            color: 0x5d7488, transparent: true, opacity: 0.75, side: THREE.DoubleSide
        }),
        0.56, 0.44, vx, 1.98, 10.485, { ry: Math.PI }
    );

    R.box(m.iron, 0.66, 0.05, 0.06, vx, 1.73, 10.46);

    R.box(m.iron, 0.66, 0.05, 0.06, vx, 2.2, 10.46);

    R.box(m.iron, 0.05, 0.52, 0.06, vx - 0.305, 1.73, 10.46);

    R.box(m.iron, 0.05, 0.52, 0.06, vx + 0.305, 1.73, 10.46);

    R.box(m.iron, 0.04, 0.47, 0.05, vx, 1.75, 10.46);

    R.box(m.iron, 0.6, 0.04, 0.05, vx, 1.96, 10.46);

    // cobweb + spider in the corner
    placeWeb(R, xw + dirIn * 0.6, 3.5, 10.45, 1.1, 0);

    placeSpider(R, xw + dirIn * 0.5, 3.1, 10.4, 1.0, 0, Math.PI / 2);
}


// ======================================================
// WINDOW (opposite the door)
// ======================================================

function windowFrame(R, x, rng, rowN) {

    const m = M();

    const broken = rng() < 0.4;

    // wooden frame
    R.box(m.wood, 1.9, 0.07, 0.3, x, 0.98, 10.35);

    R.box(m.wood, 1.8, 0.07, 0.12, x, 2.78, 10.45);

    R.box(m.wood, 0.08, 1.8, 0.12, x - 0.85, 1.0, 10.45);

    R.box(m.wood, 0.08, 1.8, 0.12, x + 0.85, 1.0, 10.45);

    // iron bars
    for (let i = 0; i < 6; i++) {

        R.cyl(
            m.iron, 0.025, 1.8,
            x - 0.7 + i * 0.28, 1.0, 10.4
        );
    }

    // glass (also blocks the player)
    const glass = new THREE.Mesh(
        U.box, broken ? m.crackedGlass : m.glass
    );

    glass.scale.set(1.62, 1.8, 0.04);

    glass.position.set(x, 1.9, 10.75);

    R.group.add(glass);

    R.cs.add(glass);

    if (broken) {
        glass.material = m.crackedGlass;
    }

    // curtains (they sway)
    for (const s of [-1, 1]) {

        const c = new THREE.Mesh(U.pln, m.cloth);

        const torn = rng() < 0.5;

        const h = torn ? 1.7 : 2.3;

        c.scale.set(0.7, h, 1);

        const pivot = new THREE.Group();

        pivot.position.set(x + s * 0.7, 3.0, 10.28);

        c.position.y = -h / 2;

        pivot.add(c);

        R.group.add(pivot);

        anim.curtains.push({
            pivot, phase: rnd() * 6.28, amp: 0.04 + rnd() * 0.07
        });
    }

    // curtain rod
    R.cyl(m.iron, 0.025, 2.4, x, 3.0, 10.28, { rz: Math.PI / 2 });

    // spider web across the top of the window
    placeWeb(R, x + 0.55, 2.55, 10.3, 0.9, 0);
}


// ======================================================
// BUILD ONE ROOM
// ======================================================

const COLS = [
    [-15, -7, -10.5],
    [-7, 0, -3.5],
    [0, 7, 3.5],
    [7, 15, 10.5]
];

const SCRIBBLES = [
    "HELP ME", "HE WATCHES", "DON'T SLEEP", "GET OUT",
    "SHE IS BEHIND YOU", "NO ONE LEAVES", "I SEE YOU",
    "IT'S UNDER THE BED", "DON'T OPEN THE DOOR", "RUN", "WE ARE STILL HERE"
];

// ======================================================
// LETTERS, BOOKS AND A SEARCHABLE TRUNK IN EVERY ROOM
// (uses its own random numbers so the rooms keep their old look)
// ======================================================
// x of the window in each column (must match WINDOW_X in world.js)
const WINDOW_X_BY_COL = [-11.6, -4.6, 4.6, 11.6];

let bookMats = null;

function bookMaterials() {

    if (!bookMats) {

        bookMats = [0x5a1c1c, 0x1c2c4a, 0x4a3a1c, 0x233a2a].map(
            (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9 })
        );
    }

    return bookMats;
}

function roomLoot(R, floorNumber, roomNo, deskX, trunkX, W) {

    if (!R.interaction) return;

    const m = M();

    const lr = mulberry32(floorNumber * 7919 + roomNo * 104729 + 5);

    const pick = (arr) => arr[Math.floor(lr() * arr.length)];

    const tag = "f" + floorNumber + "r" + roomNo;

    // a letter in the desk DRAWER.  Which note lies here changes with every new game:
    // a puzzle note (gen.js) if this room has one, otherwise a random old letter
    // (85% of the rooms).  The text is looked up when you read it.
    const deskRoll = lr();

    const lore = pick(LETTERS);

    const D = R.drawer;

    let dOpen = false;

    {
        const mesh = new THREE.Mesh(U.box, m.note);

        mesh.scale.set(0.22, 0.008, 0.3);

        mesh.position.set(0, 0.034, 0.23);

        mesh.rotation.y = (lr() - 0.5) * 1.2;

        D.dr.add(mesh);

        const x = D.x, y = 0.56, z = D.openZ + 0.25;

        const slot = { id: "pz_" + tag, kind: "letter", mesh, x, y, z, size: 0.34, access: () => dOpen };

        Object.defineProperty(slot, "title", { get: () => (pieceAt(tag) || lore).title });

        Object.defineProperty(slot, "text", { get: () => (pieceAt(tag) || lore).text });

        const pk = addReadable(R.interaction, R.group, slot);

        // ---- the drawer itself: E opens it, E again closes it
        const trig = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));

        trig.scale.set(0.5, 0.3, 0.16);

        trig.visible = false;

        trig.userData.outline = true;

        trig.position.set(D.x, 0.56, D.baseZ - 0.08);

        R.group.add(trig);

        let anim = 0;

        const slide = (to) => {

            const from = D.dr.position.z, t0 = performance.now(), id = ++anim;

            const step = () => {

                if (id !== anim) return;

                const k = Math.min(1, (performance.now() - t0) / 520);

                D.dr.position.z = from + (to - from) * (k * k * (3 - 2 * k));

                if (k < 1) requestAnimationFrame(step);
            };

            step();
        };

        const place = () => trig.position.set(D.x, 0.56, (dOpen ? D.openZ : D.baseZ) - 0.08);

        trig.userData.getPrompt = () => (dOpen ? "Press E - Close the drawer" : "Press E - Open the drawer");

        trig.userData.interact = () => {

            dOpen = !dOpen;

            slide(dOpen ? D.openZ : D.baseZ);

            place();

            audio.play(dOpen ? "creak_2" : "thud", { vol: dOpen ? 0.7 : 0.45, send: 0.25 });

            if (dOpen && !inventory.has(slot.id) && pk.mesh !== false) { /* the paper is lying there */ }
        };

        R.interaction.add(trig);

        locks.register(() => {

            // only a PUZZLE paper lies in a drawer now (no random old letters to collect)
            const here = !!pieceAt(tag);

            // the paper of a solved puzzle is gone
            const pz = paperPuzzle(tag);

            const used = !!pz && story.solved(pz);

            if (!here || used || inventory.has(slot.id)) pk.hide();
            else pk.show();
        });

        // a new game: close the drawer
        inventory.resetHooks.push(() => { dOpen = false; anim++; D.dr.position.z = D.baseZ; place(); });
    }


    // a book on the desk
    if (lr() < 0.5) {

        const t = pick(BOOKS);

        const mats = bookMaterials();

        const x = deskX + 0.5;

        const z = 10.0;

        const mesh = R._m(
            U.box, mats[Math.floor(lr() * mats.length)], 0.2, 0.05, 0.28,
            x, 0.815, z, { ry: (lr() - 0.5) * 0.8, keep: true }
        );

        // (just a book lying there: not collectible, no prompt)
        void t; void mesh;
    }

    // Room 101 and Room 104: one important paper each (they were locked until now)
    if (tag === "f1r1" || tag === "f1r4") {

        const doc = tag === "f1r1"
            ? {
                id: "student_statement", title: "A frightened boy's statement", kind: "letter",
                text: "Written in secret, under my mattress. Room 101.\n\nThe week Ramu complained, a man from the trustees came to inspect the hostel. He walked in through the front gate in the afternoon with a leather bag. I carried his tea myself.\n\nHe never came out.\n\nThe warden told us he had left by the evening bus. But that night I saw the caretaker with a shovel behind the building, near the old graveyard. By morning there was a new cross there, and the soil was fresh.\n\nIf anyone finds this: ask what is buried behind Heaven Hostel."
            }
            : {
                id: "warden_log", title: "The warden's log book", kind: "book",
                text: "WARDEN'S LOG - store room, ground floor\n\nMon: Trustees' inspector expected. He must not read the complaint file.\nTue: Inspector arrived. Kept in my office a long time. Caretaker told to wait outside.\nWed: The inspector's bag burned. Caretaker given extra pay. Boarders told he left by bus.\nThu: A cross put up behind the building. Nobody is to dig there.\nFri: Ramu asked about the inspector. Told him to mind his studies.\n\nIf the boy keeps asking, he will have to be dealt with."
            };

        const x = deskX - 0.4, z = 10.0;

        const dm = R._m(U.box, m.note, 0.26, 0.012, 0.34, x, 0.815, z, { ry: 0.3, keep: true });

        addReadable(R.interaction, R.group, Object.assign({ mesh: dm, x, y: 0.88, z, size: 0.55 }, doc));
    }

    // a loose page on the floor
    if (lr() < 0.35) {

        const t = pick(LETTERS);

        const x = R.lx0 + 1.5 + lr() * (W - 3);

        const z = 4.6 + lr() * 2.4;

        const mesh = R._m(
            U.box, m.note, 0.24, 0.006, 0.32, x, 0.012, z,
            { ry: lr() * 6, keep: true }
        );

        // (a loose page on the floor: decoration only, not collectible, no prompt)
        void t; void mesh;
    }

    // the trunk can be searched  (Room 204's trunk is the locked one - puzzle 2)
    if (tag === "f2r4") {


        // the one place where blood belongs: Ramu's room, beside his trunk
        R.decal(m.bloodStory, 1.2, 1.2, trunkX + 0.2, 7.0, 0.5);

        addStation(R.interaction, R.group, {
            id: "cipher", label: "Try the locked trunk",
            x: trunkX, y: 0.28, z: 8.0, sx: 0.74, sy: 0.62, sz: 1.09
        });
    }
    else {

        addContainer(R.interaction, R.group, {
            id: tag + "_trunk", label: "trunk",
            x: trunkX, y: 0.28, z: 8.0, sx: 0.74, sy: 0.62, sz: 1.09,
            item: null, lid: R.trunkLid
        });
    }

    // the cheese and the lever handle (puzzles 7 and 8) lie in two random rooms
    placeSecretItems(R, tag, W);
}


function buildRoom(ctx, rowN, col, roomNo) {

    const m = M();

    const rng = mulberry32(
        ctx.floorNumber * 1000 + roomNo * 37 + 11
    );

    const [a, b, doorX] = COLS[col];

    const x0 = a + 0.25;
    const x1 = b - 0.25;

    const R = new RB(ctx, rowN);

    R.lx0 = rowN ? -x1 : x0;
    R.lx1 = rowN ? -x0 : x1;

    const lD = rowN ? -doorX : doorX;

    const W = R.lx1 - R.lx0;

    const big = W > 7;

    const zoneKey = ctx.floorNumber + "-" + roomNo;

    // the washroom always sits on the side towards the middle of the
    // building, so the room window (always on the outer side) is never
    // inside the bathroom.  (rng() is still called so nothing else changes)
    rng();

    const washSide = (rowN ? -1 : 1) * (col < 2 ? 1 : -1);

    const indian = (ctx.floorNumber + roomNo) % 2 === 0;

    const freeSide = -washSide;

    // ---------- washroom ----------
    washroom(R, washSide, indian, rng);

    // ---------- window opposite the door ----------
    // (kept clear of the washroom wall: it must never sit inside the bathroom)
    const winX = (rowN ? -1 : 1) * WINDOW_X_BY_COL[col];

    windowFrame(R, winX, rng, rowN);

    // ---------- beds ----------
    const slots = [1.9, 3.4, 4.9, 6.4];

    const perSide = big ? 3 + (rng() < 0.5 ? 1 : 0) : 2;

    const bedSpots = [];

    for (const side of [-1, 1]) {

        for (let i = 0; i < perSide; i++) {

            if (!big && rng() < 0.15) continue;

            const z = slots[i];

            // never put a bed in front of the washroom door
            if (side === washSide && z > 5.2) continue;

            const info = big
                ? bunkBed(R, side, z, rng)
                : singleBed(R, side, z, rng);

            bedSpots.push({ side, ...info });
        }
    }

    // ---------- almirahs ----------
    cabinet(R, R.lx0 + 0.31, 0.75, Math.PI / 2);

    cabinet(R, R.lx1 - 0.31, 0.75, -Math.PI / 2);

    // ---------- desk + chair + trunk on the free side ----------
    const deskX = freeSide < 0 ? R.lx0 + 1.0 : R.lx1 - 1.0;

    desk(R, deskX, 10.1);

    chair(R, deskX + (rng() - 0.5) * 0.6, 9.2, rng() < 0.35);

    const trunkX = freeSide < 0 ? R.lx0 + 0.35 : R.lx1 - 0.35;

    // a painted hostel trunk with hero-fan / movie-fan posters (boxes.js)
    const tMats = trunkMaterials(roomNo, ctx.floorNumber);

    // a REAL hollow trunk: a floor and four walls (open at the top), a red cloth lining, and things inside
    {
        R._m(U.box, tMats, 0.6, 0.04, 0.95, trunkX, 0.02, 8.0, { keep: true });                 // floor

        for (const sx of [-1, 1]) R._m(U.box, tMats, 0.04, 0.45, 0.95, trunkX + sx * 0.28, 0.225, 8.0, { keep: true });   // long walls

        for (const sz of [-1, 1]) R._m(U.box, tMats, 0.52, 0.45, 0.04, trunkX, 0.225, 8.0 + sz * 0.455, { keep: true }); // end walls

        const C = trunkClutter();

        R.box(C.lining, 0.5, 0.012, 0.87, trunkX, 0.04, 8.0);

        R.box(C.blanket, 0.46, 0.1, 0.34, trunkX, 0.052, 8.0 - 0.25, { ry: 0.04 });         // a folded blanket
        R.box(C.shirt, 0.34, 0.05, 0.28, trunkX + 0.02, 0.152, 8.0 - 0.25, { ry: -0.08 });   // a folded white shirt on it
        R.box(C.bookA, 0.2, 0.05, 0.28, trunkX - 0.1, 0.052, 8.0 + 0.2, { ry: 0.25 });       // two books
        R.box(C.bookB, 0.19, 0.045, 0.26, trunkX - 0.09, 0.102, 8.0 + 0.2, { ry: -0.15 });
        R.cyl(C.brass, 0.09, 0.16, trunkX + 0.14, 0.052, 8.0 + 0.3);                          // an old lantern
        R.box(C.brass, 0.1, 0.02, 0.1, trunkX + 0.14, 0.212, 8.0 + 0.3);
        R.cyl(C.glass, 0.05, 0.12, trunkX - 0.16, 0.052, 8.0 + 0.38);                         // a small bottle
        R.cyl(C.rope, 0.15, 0.05, trunkX + 0.12, 0.052, 8.0 + 0.02);                           // a coil of rope
    }

    // a REAL lid on a hinge (the side towards the wall): it opens when you press E
    {
        const dir = freeSide < 0 ? 1 : -1;            // the lid reaches from the hinge towards +x (dir 1) or -x

        const pivot = new THREE.Group();

        pivot.position.set(trunkX - 0.3 * dir, 0.45, 8.0);

        const lid = new THREE.Mesh(U.box, tMats);

        lid.scale.set(0.6, 0.06, 0.95);

        lid.position.set(0.3 * dir, 0.03, 0);

        pivot.add(lid);

        R.group.add(pivot);

        // what lies in it (shown only while it is open): a small thing, and the cellar key
        const brass = new THREE.MeshStandardMaterial({ color: 0xb08a3a, roughness: 0.4, metalness: 0.7 });

        const thing = new THREE.Mesh(U.box, brass);

        thing.scale.set(0.14, 0.06, 0.1);

        thing.position.set(trunkX + 0.03, 0.2, 8.0 - 0.25);

        thing.rotation.y = 0.5;

        thing.visible = false;

        R.group.add(thing);

        const keyThing = new THREE.Group();

        const shaft = new THREE.Mesh(U.box, brass);

        shaft.scale.set(0.2, 0.02, 0.025);

        shaft.position.x = 0.1;

        keyThing.add(shaft);

        const bow = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 6, 12), brass);

        bow.rotation.x = Math.PI / 2;

        bow.position.x = -0.02;

        keyThing.add(bow);

        keyThing.position.set(trunkX - 0.1, 0.17, 8.0 - 0.02);

        keyThing.rotation.y = 0.7;

        keyThing.visible = false;

        R.group.add(keyThing);

        R.trunkLid = { pivot, axis: "z", open: dir * 1.75, thing, keyThing };
    }

    R.collider(0.62, 0.5, 0.97, trunkX, 0, 8.0);

    // letters, books and a trunk you can search
    roomLoot(R, ctx.floorNumber, roomNo, deskX, trunkX, W);

    // ---------- ceiling fan + hanging bulb ----------
    const fanSpeed = rng() < 0.3 ? 0 : (0.6 + rng() * 2.4);

    fan(R, (R.lx0 + R.lx1) / 2, 5.3, fanSpeed);

    bulb(R, lD - 1.2, 3.0, rng() < ({ 1: 0.14, 2: 0.3, 3: 0.55 }[ctx.floorNumber] || 0.3), zoneKey);   // (v33) fewer working bulbs the higher you go

    // ---------- spiders and webs ----------
    placeWeb(R, R.lx0 + 0.03, 3.4, 0.9, 1.3, Math.PI / 2);

    placeWeb(R, R.lx1 - 0.03, 3.45, 9.7, 1.4, -Math.PI / 2);

    placeWeb(R, R.lx0 + 0.9, 3.5, 10.45, 1.5, 0);

    placeWeb(R, R.lx1 - 0.9, 3.45, 0.3, 1.2, 0);

    placeSpider(R, R.lx0 + 0.9, 3.15, 10.4, 1.3, 0, Math.PI / 2);

    placeSpider(R, R.lx1 - 0.7, 3.2, 0.3, 0.9, 0, Math.PI / 2);

    for (let i = 0; i < 2 + Math.floor(rng() * 3); i++) {

        const ss = 0.4 + rng() * 0.5;

        placeSpider(
            R,
            R.lx0 + 1 + rng() * (W - 2),
            0.07 * ss + 0.02,
            1.5 + rng() * 8,
            ss,
            rng() * 6.28
        );
    }

    hangSpider(R, lD + (rng() - 0.5) * 2, 3 + rng() * 4, 0.8 + rng() * 0.9,
        0.7 + rng() * 0.5);

    if (rng() < 0.6) {

        hangSpider(R, lD + (rng() - 0.5) * 3, 6 + rng() * 3,
            0.6 + rng() * 0.8, 0.5 + rng() * 0.4);
    }

    // ---------- hostel stuff ----------
    R.pln(m.notice, 0.7, 0.9, lD + 1.5, 1.7, 0.02);

    // hanging clothes
    R.pln(m.cloth, 0.45, 1.0, lD + 1.3, 1.6, 10.44);

    R.pln(m.cloth, 0.4, 0.9, lD - 1.4, 1.65, 10.44);

    // slippers + bottle + papers on the floor
    for (let i = 0; i < 3; i++) {

        R.box(
            m.dark, 0.1, 0.03, 0.24,
            R.lx0 + 1.5 + rng() * (W - 3), 0, 1 + rng() * 8,
            { ry: rng() * 6 }
        );

        R.pln(
            m.note, 0.25, 0.32,
            R.lx0 + 1.5 + rng() * (W - 3), 0.015, 1 + rng() * 8,
            { rx: -Math.PI / 2, rz: rng() * 6 }
        );
    }

    for (let i = 0; i < 4; i++) {

        R.box(
            m.plaster, 0.1 + rng() * 0.15, 0.06, 0.1 + rng() * 0.15,
            R.lx0 + 1 + rng() * (W - 2), 0, 0.5 + rng() * 9,
            { ry: rng() * 6 }
        );
    }

    // ---------- the scary stuff ----------

    // writing on a side wall
    const scribbleSide = rng() < 0.5 ? -1 : 1;

    const text = SCRIBBLES[Math.floor(rng() * SCRIBBLES.length)];

    const tt = textTex(text, "#8a0b0b", 512, 192);

    if (tt) {

        const mat = new THREE.MeshBasicMaterial({
            map: tt, transparent: true, depthWrite: false,
            polygonOffset: true, polygonOffsetFactor: -2
        });

        R.pln(
            mat, 2.4, 0.9,
            scribbleSide < 0 ? R.lx0 + 0.02 : R.lx1 - 0.02,
            2.4, 8.6,
            { ry: scribbleSide < 0 ? Math.PI / 2 : -Math.PI / 2, keep: true }
        );
    }

    // bloody hand prints near the door
    for (let i = 0; i < 3; i++) {

        R.pln(
            m.hand, 0.3, 0.3,
            lD + 0.9 + rng() * 0.8, 1.0 + rng() * 0.9, 0.02,
            { rz: (rng() - 0.5) * 0.6 }
        );
    }

    // big blood pool + drag marks
    R.decal(m.blood, 1.6, 1.6, lD + (rng() - 0.5) * 2, 4 + rng() * 3, rng() * 6);

    R.decal(m.blood, 0.9, 0.9, lD + (rng() - 0.5) * 2, 7.5 + rng(), rng() * 6);

    // footprints from the door
    if (rng() < 0.7) {

        for (let i = 0; i < 7; i++) {

            R.decal(
                m.foot, 0.2, 0.4,
                lD + (i % 2 ? 0.15 : -0.15), 0.8 + i * 0.9, 0.1
            );
        }
    }

    // damp stain on the ceiling
    R.pln(
        m.ceilStain, 3, 3, lD + (rng() - 0.5) * 2, 3.985, 3 + rng() * 5,
        { rx: Math.PI / 2 }
    );

    // creepy doll waiting on a bed
    if (bedSpots.length && rng() < 0.45) {

        const bs = bedSpots[Math.floor(rng() * bedSpots.length)];

        doll(
            R,
            bs.cx + (bs.side < 0 ? 0.3 : -0.3),
            bs.top + 0.04,
            bs.z,
            bs.side < 0 ? Math.PI / 2 : -Math.PI / 2
        );
    }

    // eyes watching from under a bed
    if (bedSpots.length && rng() < 0.3) {

        const bs = bedSpots[Math.floor(rng() * bedSpots.length)];

        const ex = bs.cx + (bs.side < 0 ? 0.55 : -0.55);

        R.sph(m.eyes, 0.04, ex, 0.2, bs.z - 0.07);

        R.sph(m.eyes, 0.04, ex, 0.2, bs.z + 0.07);
    }

    R.finish();

    return R;
}


// ======================================================
// ALL ROOMS OF ONE FLOOR
// ======================================================

export function furnishRooms(
    scene, collisionSystem, floorNumber, floorHeight, interaction
) {

    const ctx = {
        scene,
        cs: collisionSystem,
        floorNumber,
        floorHeight,
        interaction
    };

    for (const rowN of [true, false]) {
        for (let col = 0; col < 4; col++) {

            const roomNo = (rowN ? 0 : 4) + col + 1;

            buildRoom(ctx, rowN, col, roomNo);
        }
    }
}


// ======================================================
// ROOM NUMBER PLATE  (above every door, in the corridor)
// ======================================================

export function addRoomPlate(
    scene, doorX, floorHeight, wallZ, roomNumber
) {

    const tex = plateTex("ROOM " + roomNumber);

    const mat = new THREE.MeshStandardMaterial({
        map: tex || null,
        color: tex ? 0xffffff : 0x1d2a22,
        roughness: 0.8
    });

    const plate = new THREE.Mesh(U.pln, mat);

    plate.scale.set(0.9, 0.34, 1);

    if (wallZ < 0) {

        plate.position.set(doorX, floorHeight + 3.5, wallZ + 0.26);
    }
    else {

        plate.position.set(doorX, floorHeight + 3.5, wallZ - 0.26);

        plate.rotation.y = Math.PI;
    }

    scene.add(plate);
}


// ======================================================
// CORRIDOR  (flickering tube lights, blood trail, webs)
// ======================================================

export function decorateCorridor(
    scene, collisionSystem, floorNumber, floorHeight, interaction
) {
    // (v55) the hall is the garden now: this decorates the two WALKWAYS in front of the room doors
    //       (wall lamps, blood, writing, papers, webs).  The ceiling tubes are in courtyard.js.
    const m = M();
    const rng = mulberry32(floorNumber * 7777 + 5);
    const ctx = { scene, cs: collisionSystem, floorNumber, floorHeight, interaction };
    const R = new RB(ctx, false);
    R.group.position.set(0, floorHeight, 0);
    const zoneKey = floorNumber + "-C";
    const WZ = DOOR_Z - 0.25;            // the face of the door walls
    const WC = (DOOR_Z + 6.25) / 2 - 0.0;      // the middle of a walkway
    // (v33) antique wall lamps: aged iron bracket + a small amber glass shade, between the doors.
    // Each is a real, weaker light.  Ground floor: all burn; 1st: most; 2nd: most are dead.
    [-1, 1].forEach((s, si) => {
        [-8, 0, 8].forEach((x, xi) => {
            const idx = si * 3 + xi;
            const dead = floorNumber === 1 ? false : floorNumber === 2 ? idx % 3 === 1 : idx % 3 !== 0;
            R.box(m.iron, 0.12, 0.34, 0.1, x, 2.0, s * (WZ - 0.09));
            R.box(m.iron, 0.04, 0.04, 0.2, x, 2.34, s * (WZ - 0.15));
            const mat = new THREE.MeshBasicMaterial({ color: dead ? 0x22252a : 0xb0bccb });
            const shade = R._m(U.sph, mat, 0.17, 0.24, 0.17, x, 2.5, s * (WZ - 0.25), { keep: true });
            const b = {
                mesh: shade, mat, dead,
                phase: rnd() * 100,
                base: new THREE.Color(dead ? 0x22252a : 0xb0bccb),
                zone: zoneKey, lvl: 1,
                lightColor: 0xa4b4c8, k: 0.55
            };
            R._bulbs = R._bulbs || [];
            R._bulbs.push(b);
            anim.bulbs.push(b);
            if (!anim.zones[zoneKey]) anim.zones[zoneKey] = [];
            anim.zones[zoneKey].push(b);
        });
    });
    // blood trail along the north walkway
    const startX = -10 + rng() * 3;
    for (let i = 0; i < 16; i++) {
        R.decal(
            m.foot, 0.22, 0.45,
            startX + i * 0.85,
            -WC + (i % 2 ? 0.2 : -0.2) + 0.3,
            Math.PI / 2 + (rng() - 0.5) * 0.3
        );
    }
    R.decal(m.blood, 2.2, 2.2, startX + 13.5, -WC + 0.3, rng() * 6);
    R.decal(m.blood, 1.2, 1.2, -8, WC - 0.4, rng() * 6);
    // hand prints and writing on the walkway walls
    for (let i = 0; i < 4; i++) {
        R.pln(
            m.hand, 0.3, 0.3,
            -11 + rng() * 22, 0.9 + rng() * 0.9, -(WZ - 0.03),
            { rz: (rng() - 0.5) * 0.7 }
        );
    }
    const tt = textTex(
        ["LEAVE", "TOO LATE", "HE IS COMING", "NO EXIT"][floorNumber % 4],
        "#7d0a0a", 512, 192
    );
    if (tt) {
        const mat = new THREE.MeshBasicMaterial({
            map: tt, transparent: true, depthWrite: false,
            polygonOffset: true, polygonOffsetFactor: -2
        });
        R.pln(mat, 3.2, 1.2, 5.5, 2.0, WZ - 0.03, { ry: Math.PI, keep: true });
    }
    // papers and rubble on both walkways
    for (let i = 0; i < 12; i++) {
        const side = i % 2 ? 1 : -1;
        R.pln(
            m.note, 0.25, 0.32,
            -12 + rng() * 24, 0.015, side * (WC + (rng() - 0.5) * 1.8),
            { rx: -Math.PI / 2, rz: rng() * 6 }
        );
    }
    // fallen chair
    chair(R, -4 + rng() * 8, -WC + 0.2, true);
    // cobwebs + spiders at the corridor ends and ceiling
    placeWeb(R, -10.9, 3.4, -(WZ - 0.1), 1.6, 0);
    placeWeb(R, 10.9, 3.4, WZ - 0.1, 1.6, Math.PI);
    placeWeb(R, 0, 3.5, WZ - 0.1, 1.4, Math.PI);
    placeSpider(R, -10.9, 3.1, -(WZ - 0.05), 1.4, 0, Math.PI / 2);
    placeSpider(R, 10.9, 3.1, WZ - 0.05, 1.2, Math.PI, Math.PI / 2);
    hangSpider(R, -6, -WC, 1.0, 0.8);
    hangSpider(R, 6, WC, 1.4, 1.0);
    R.finish();
}


// ======================================================
// NIGHT, FOG, MOON, LIGHT POOL
// ======================================================

export function setupHauntedAtmosphere(scene) {

    SCENE = scene;

    scene.background = new THREE.Color(0x0b0a09);

    scene.fog = new THREE.FogExp2(0x0e0d0b, SETTINGS.fogDensity);

    ambientLight = new THREE.AmbientLight(0xdde2e8, SETTINGS.ambient);      // (brightened inside the hostel every frame: see applyLight)

    hemiLight = new THREE.HemisphereLight(0xd2d8de, 0x6e7378, PHONE ? 0.55 : 0.27);   // dirty green above, old brown-maroon bounce below

    scene.add(ambientLight);

    scene.add(hemiLight);

    // two flickering lights that follow the player
    for (let i = 0; i < 2; i++) {

        const l = new THREE.PointLight(0xa4b4c8, 0, 11, 2);        // dim, cold grey-blue tube/bulb (v35: no yellow)

        scene.add(l);

        pool.push({ light: l, target: null, fade: 1 });
    }

    // ground outside
    // ONE moon, on the north side only.  Rooms 01-04 (north row)
    // can see it through their windows, rooms 05-08 (south row)
    // never can.  There is no sun - it is always night.
    const mt = moonTex();

    const moon = new THREE.Mesh(
        new THREE.SphereGeometry(3.2, 24, 18),
        new THREE.MeshBasicMaterial({
            map: mt || null,
            color: mt ? 0x9aa6bd : 0x8f9bb2,
            fog: false
        })
    );

    moon.position.set(-60, 75, -170);

    scene.add(moon);

    // stars
    const n = 700;

    const pos = new Float32Array(n * 3);

    for (let i = 0; i < n; i++) {

        const a = rnd() * 6.28;
        const e = 0.1 + rnd() * 1.2;

        pos[i * 3] = Math.cos(a) * Math.cos(e) * 450;
        pos[i * 3 + 1] = Math.sin(e) * 450;
        pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 450;
    }

    const sg = new THREE.BufferGeometry();

    sg.setAttribute("position", new THREE.BufferAttribute(pos, 3));

    scene.add(new THREE.Points(
        sg,
        new THREE.PointsMaterial({
            color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false
        })
    ));
}


// ======================================================
// FLASHLIGHT  (press F)
// ======================================================

export function attachFlashlight(camera) {

    if (!SCENE) return;

    if (!camera.parent) {
        SCENE.add(camera);
    }

    flashlight = new THREE.SpotLight(
        0xe2e8f0, SETTINGS.flashlight, 22, 0.46, 0.7, 1.8
    );

    flashlight.position.set(0.15, -0.1, 0);

    camera.add(flashlight);

    camera.add(flashlight.target);

    flashlight.target.position.set(0, 0, -5);

    glow = new THREE.PointLight(0xe4eaf2, 2.2, 4.5, 2);

    camera.add(glow);

    document.addEventListener("keydown", (e) => {

if (e.code === "KeyF" && !(PLAYER && PLAYER.hidden) && !(e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName || ""))) {
            flashOn = !flashOn;
            flashlight.visible = flashOn && !menuMode;
            glow.visible = flashOn && !menuMode;

            audio.flashlightClick();

            events.emit("flashlight");
        }
    });

    if (SETTINGS.vignette) {

        const v = document.createElement("div");

        v.style.cssText =
            "position:fixed;inset:0;pointer-events:none;z-index:2;" +
            "background:radial-gradient(ellipse at center," +
            (PHONE ? "rgba(0,0,0,0) 55%,rgba(0,0,0,0.38) 100%);" : "rgba(0,0,0,0) 45%,rgba(0,0,0,0.6) 100%);");

        v.id = "gameVignette";

        document.body.appendChild(v);

        vigEl = v;
    }

    const hint = document.createElement("div");

    hint.textContent = "F - flashlight";

    hint.style.cssText =
        "position:fixed;left:14px;bottom:12px;color:#9a9a9a;" +
        "font:13px Arial,sans-serif;z-index:3;pointer-events:none;";

    hint.id = "gameHint";

    document.body.appendChild(hint);
}


// ======================================================
// UPDATE EVERY FRAME
// ======================================================

function zoneOf(p) {

    // the hidden room and the stairs down to it (under the graveyard): calm, always lit
    if (p.y < -1.5 && p.x < -15) return "M";

    // outside in the yard
    if (Math.abs(p.x) > 15 || p.z < BUILDING_Z0 || p.z > BUILDING_Z1) return "Y";

    // terrace level and the roof of the terrace room
    if (p.y >= 12) {

        if (
            p.y < 15.2 &&
            Math.abs(p.x) < 4 &&
            p.z > -12.5 && p.z < -7.5
        ) {
            return "T-R";
        }

        return "T";
    }

        // (v54) the open garden in the middle of the building is outdoors (moon, thin fog, the garden lamps)
    if (p.y > -0.5 && p.y < 2.5 && inVoid(p.x, p.z, 0.3)) return "Y";
    // the secret cellar under the entrance room
    if (p.y < -0.5) return "U";

    const f = Math.floor(p.y / 4) + 1;

    if (f < 1 || f > 3) return null;

    // entrance room (ground floor, under the right stairs)
    if (f === 1 && p.x > 11.45 && Math.abs(p.z) < 3.75) {
        return "1-E";
    }

    // the two stairwells (torches live here)
    if (Math.abs(p.z) < 3.75 && Math.abs(p.x) > 11.45) {
        return p.x < 0 ? "S-L" : "S-R";
    }

        // (v55) the garden walkways (z +-(4 .. 9.5)) and the stair blocks count as the corridor zone
    if (p.z < -DOOR_Z || p.z > DOOR_Z) {
        const row = p.z < 0 ? 0 : 4;

        const col =
            p.x < -7 ? 0 : p.x < 0 ? 1 : p.x < 7 ? 2 : 3;

        return f + "-" + (row + col + 1);
    }

    return f + "-C";
}

// small jobs other modules want done every frame while you play (spiral.js, mystery.js)
export const frameHooks = [];

// floating dust that hangs in the air around you (a few hundred tiny motes that drift slowly)
let dustPts = null;

function updateDust(dt, camera) {

    if (!SCENE) return;

    const N = PHONE ? 90 : 220, R = 7;

    if (!dustPts) {

        const g = new THREE.BufferGeometry(), arr = new Float32Array(N * 3);

        for (let i = 0; i < N * 3; i++) arr[i] = (Math.random() - 0.5) * 2 * R;

        g.setAttribute("position", new THREE.BufferAttribute(arr, 3));

        dustPts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xc4ccd6, size: 0.03, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));

        dustPts.frustumCulled = false;

        dustPts.userData.noCollide = true;

        SCENE.add(dustPts);
    }

    const a = dustPts.geometry.attributes.position.array, c = camera.position;

    // the motes are kept in a box around the camera: when one leaves, it comes back on the far side
    for (let i = 0; i < N; i++) {

        let x = a[i * 3] + Math.sin(i * 1.3 + dustT) * 0.02 * dt * 60 * 0.5, y = a[i * 3 + 1] - 0.015 * dt, z = a[i * 3 + 2] + Math.cos(i * 0.9 + dustT) * 0.02 * dt * 60 * 0.5;

        const dx = x - c.x, dy = y - c.y, dz = z - c.z;

        if (dx > R) x -= 2 * R; else if (dx < -R) x += 2 * R;

        if (dy > R * 0.6) y -= 2 * R * 0.6; else if (dy < -R * 0.6) y += 2 * R * 0.6;

        if (dz > R) z -= 2 * R; else if (dz < -R) z += 2 * R;

        a[i * 3] = x; a[i * 3 + 1] = y; a[i * 3 + 2] = z;
    }

    dustT += dt * 0.4;

    dustPts.geometry.attributes.position.needsUpdate = true;
}

let dustT = 0;

export function updateHaunted(t, dt, camera, playing) {


    if (playing === undefined) playing = true;

    if (playing) for (const f of frameHooks) f(t, dt);

    // ceiling fans
    for (const f of anim.fans) {

        if (f.speed > 0) {

            const stutter =
                Math.sin(t * 0.7 + f.phase) > 0.92 ? 0.15 : 1;

            f.blades.rotation.y += f.speed * stutter * dt * 3;
        }

        f.g.rotation.z = Math.sin(t * 1.3 + f.phase) * f.wobble;

        f.g.rotation.x = Math.cos(t * 1.1 + f.phase) * f.wobble;
    }

    // curtains
    for (const c of anim.curtains) {

        c.pivot.rotation.z = Math.sin(t * 0.8 + c.phase) * c.amp;

        c.pivot.rotation.x = Math.sin(t * 0.6 + c.phase * 2) * c.amp;
    }

    // hanging spiders
    for (const s of anim.spiders) {

        const len = s.base + Math.sin(t * 0.7 + s.phase) * 0.22;

        s.thread.scale.y = len;

        s.thread.position.y = -len / 2;

        s.spider.position.y = -len;

        s.spider.rotation.y += dt * 0.8;

        s.anchor.rotation.z = Math.sin(t * 0.9 + s.phase) * 0.05;
    }

    // doors swing smoothly
    for (const d of anim.doors) {

        const diff = d.target - d.pivot.rotation.y;

        if (Math.abs(diff) > 0.0005) {

            const step = d.speed * dt;

            d.pivot.rotation.y +=
                Math.abs(diff) <= step ? diff : Math.sign(diff) * step;
        }
    }

    // drifting ground mist
    for (const mi of anim.mist) {

        mi.mesh.position.x = mi.x0 + Math.sin(t * mi.speed + mi.phase) * mi.range;

        mi.mesh.position.z = mi.z0 + Math.cos(t * mi.speed * 0.7 + mi.phase) * mi.range * 0.6;
    }

    // swings / hanging signs
    for (const s of anim.swings) {

        s.g.rotation.z = Math.sin(t * s.speed + s.phase) * s.amp;

        s.g.rotation.x = Math.cos(t * s.speed * 0.7 + s.phase) * s.amp * 0.5;

        if (s.onFrame) s.onFrame(t);
    }

    // clothes / sheets on the terrace
    for (const s of anim.sheets) {

        s.pivot.rotation.x = Math.sin(t * 0.9 + s.phase) * s.amp;

        s.pivot.rotation.z = Math.sin(t * 0.55 + s.phase * 2) * s.amp * 0.5;
    }

    // candle flames
    for (const f of anim.flames) {

        const k = 0.8 + Math.sin(t * 17 + f.phase) * 0.15 +
            Math.random() * 0.12;

        f.mesh.scale.set(f.sx * k, f.sy * (0.8 + k * 0.4), f.sx * k);
    }

    // hanging chains
    for (const c of anim.chains) {

        c.g.rotation.z = Math.sin(t * 0.8 + c.phase) * 0.08;

        c.g.rotation.x = Math.cos(t * 0.6 + c.phase) * 0.06;
    }

    // static TVs and blinking lights
    for (const f of anim.flick) {

        if (f.type === "blink") {

            f.mat.color.setHex(
                Math.sin(t * 2.2 + f.phase) > 0.55 ? 0xff2020 : 0x300000
            );
        }
        else {

            const v = 0.15 + Math.random() * 0.5;

            f.mat.color.setRGB(v, v, v * 1.1);
        }
    }

    // bulbs flicker
    for (const b of anim.bulbs) {

        if (b.dead) continue;

        // steady bulbs (the peaceful hidden room): no flicker, no ghost interference
        if (b.steady) { b.lvl = 1; b.mat.color.copy(b.base); continue; }

        let lvl = 0.85 + 0.15 *
            Math.sin(t * 37 + b.phase) * Math.sin(t * 11 + b.phase * 2);

        const s = Math.sin(t * 0.9 + b.phase * 3.1);

        if (s > 0.985) lvl = 0.02;

        if (b.tube && Math.sin(t * 2.3 + b.phase) > 0.8) {
            lvl *= Math.random() < 0.5 ? 0.1 : 1;
        }

        // lights near the ghost stutter and die
        if (ghostFx.power > 0 && b.pos) {
            const gx = b.pos.x - ghostFx.x, gz = b.pos.z - ghostFx.z;
            if (Math.abs(b.pos.y - (ghostFx.y + 1.5)) < 3.4 && gx * gx + gz * gz < 190) {
                if (Math.random() < ghostFx.power * 0.35) lvl *= 0.04 + Math.random() * 0.5;
            }
        }
        b.lvl = lvl;

        b.mat.color.copy(b.base).multiplyScalar(0.25 + lvl * 0.75);
    }

    // light pool follows the player
    const zone = zoneOf(camera.position);

    const list = zone && anim.zones[zone]
        ? anim.zones[zone].filter((b) => !b.dead && b.pos)
        : [];

    list.sort((p, q) =>
        p.pos.distanceToSquared(camera.position) -
        q.pos.distanceToSquared(camera.position)
    );

    const isCorridor = zone && (zone.endsWith("-C") || zone === "T" || zone === "Y" || zone === "S-L" || zone === "S-R");

    for (let i = 0; i < pool.length; i++) {

        const p = pool[i];

        const target = (i === 0 || isCorridor) ? (list[i] || null) : null;

        if (target !== p.target) {

            p.target = target;

            p.fade = 0;

            if (target) {
                p.light.position.copy(target.pos);
                p.light.color.setHex(target.lightColor || 0xa4b4c8);
            }
        }

        p.fade = Math.min(1, p.fade + dt * 4);

        p.light.intensity = target
            ? SETTINGS.bulb * Math.max(ghostFx.power > 0.05 ? 0 : 0.8, target.lvl) * Math.max(ghostFx.power > 0.05 ? 0 : 0.8, target.power || 1) * (target.k || 1) * p.fade
            : 0;
    }

    // sound follows the player
    if (playing) {

        audio.update(dt, camera, zone, PLAYER);
    }

    // fog: thinner outside so the hostel can be seen from the gate
    if (SCENE && SCENE.fog) {

        const outside = zone === "Y" || zone === "T" || zone === "T-R";

        const wanted =
            zone === "Y" ? 0.034 :
            zone === "T" ? 0.042 :
            zone === "M" ? 0.004 :
            outside ? SETTINGS.fogDensity :
            SETTINGS.fogIn * lookCur.fogD;

        SCENE.fog.density += (wanted - SCENE.fog.density) * Math.min(1, dt * 1.5);

        // light inside, dark night outside: blend smoothly when you walk through the doors
        lightMix += ((outside ? 0 : 1) - lightMix) * Math.min(1, dt * 2.5);

        updateLook(dt, zone, camera.position.y);

        applyLight();

        // muted grey fog, the same on phone and PC; the sky behind it follows so far objects fade into the same colour
        // (v35) indoors the fog base is neutral-cool instead of warm brown: no yellow haze (outside is unchanged)
        SCENE.fog.color.setRGB(
            (0.050 - lightMix * 0.006) + lightMix * 0.150 * lookCur.fog[0],
            0.046 + lightMix * 0.137 * lookCur.fog[1],
            (0.039 + lightMix * 0.011) + lightMix * 0.113 * lookCur.fog[2]
        );

        if (SCENE.background && SCENE.background.isColor) SCENE.background.copy(SCENE.fog.color).multiplyScalar(0.8);
    }

    // flashlight flickers once in a while
    if (flashlight && flashlight.visible && !menuMode) {

        const s = Math.sin(t * 0.37) * Math.sin(t * 1.9);

        flashlight.intensity =
            SETTINGS.flashlight * (s > 0.93 ? 0.35 + Math.random() * 0.4 : 1);
        // the torch stutters when the ghost is very close
        if (ghostFx.flashlight > 0 && Math.random() < ghostFx.flashlight * 0.3) {
            flashlight.intensity *= 0.08 + Math.random() * 0.5;
        }
    }
}


// ======================================================
// A LITTLE "TEST HOOK" (used for automatic checks)
// ======================================================

export const _internal = { anim, COLS };


// ======================================================
// MORE TEXTURES (ground, net, signs)
// ======================================================

function moonTex() {

    return once("moonTex", () =>
        canvasTexture(256, 128, (g, w, h) => {

            g.fillStyle = "#d9dcd6";
            g.fillRect(0, 0, w, h);

            for (let i = 0; i < 30; i++) {

                blob(g, rnd() * w, rnd() * h, 6 + rnd() * 16,
                    "rgba(110,115,125,0.45)");
            }

            for (let i = 0; i < 24; i++) {

                const x = rnd() * w;
                const y = rnd() * h;
                const r = 3 + rnd() * 9;

                g.strokeStyle = "rgba(90,95,105,0.6)";
                g.lineWidth = 1.5;
                g.beginPath();
                g.arc(x, y, r, 0, 6.28);
                g.stroke();
            }

        }, false)
    );
}

function groundTex() {

    return once("groundTex", () =>
        canvasTexture(256, 256, (g, w, h) => {

            g.fillStyle = "#1b1f15";
            g.fillRect(0, 0, w, h);

            for (let i = 0; i < 2600; i++) {

                const v = 20 + rnd() * 35;

                g.fillStyle =
                    "rgba(" + v + "," + (v + 8) + "," + (v - 6) + ",0.5)";

                g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 4);
            }

            for (let i = 0; i < 14; i++) {
                blob(g, rnd() * w, rnd() * h, 8 + rnd() * 20,
                    "rgba(8,6,3,0.4)");
            }

        }, true)
    );
}

function netTex() {

    return once("netTex", () =>
        canvasTexture(128, 128, (g, w, h) => {

            g.clearRect(0, 0, w, h);

            g.strokeStyle = "rgba(190,190,180,0.9)";
            g.lineWidth = 3;

            for (let i = -h; i < w + h; i += 32) {

                g.beginPath();
                g.moveTo(i, 0);
                g.lineTo(i + h, h);
                g.stroke();

                g.beginPath();
                g.moveTo(i + h, 0);
                g.lineTo(i, h);
                g.stroke();
            }

        }, true)
    );
}

export function getNetMaterial() {

    return once("netMat", () =>
        new THREE.MeshStandardMaterial({
            map: netTex() || null,
            color: 0xffffff,
            transparent: true,
            alphaTest: 0.3,
            side: THREE.DoubleSide,
            roughness: 0.7,
            metalness: 0.5
        })
    );
}

export function signTex(text) {
    return plateTex(text);
}

export function getGroundMaterialHint() {
    return groundTex();
}


// ======================================================
// BUILDER FOR OTHER MODULES (hall, entrance, yard, terrace)
// ======================================================

export function newBuilder(ctx, x, y, z) {

    const R = new RB(ctx, false);

    R.group.position.set(x, y, z);

    R.floorHeight = y;

    return R;
}


// ======================================================
// HIDING CABINETS  (press E in front of one to hide)
//
// The front of the cabinet is local +z. Rotate it with ry.
// ======================================================

export function getPlayer() {

    return PLAYER;
}

export function bindPlayer(player) {

    PLAYER = player;

    player.onHideChange = setHiddenView;
}

let restView = false;

function setHiddenView(hidden) {

    // sitting on a chair / sleeping on a bed is NOT hiding:
    // no dark screen, no cabinet sound, flashlight stays as it is
    if (hidden) restView = !!(PLAYER && PLAYER.hideSpot && PLAYER.hideSpot.rest);

    const rest = restView;

    if (!hidden) restView = false;

    if (rest) return;

    audio.setHidden(hidden);

    if (hidden) events.emit("hide");

    if (flashlight) {
        flashlight.visible = !hidden && flashOn && !menuMode;
        glow.visible = !hidden && flashOn && !menuMode;
    }

    if (vigEl) {

        vigEl.style.background = hidden
            ? "radial-gradient(ellipse at center," +
              "rgba(0,0,0,0.25) 10%,rgba(0,0,0,0.96) 85%)"
            : "radial-gradient(ellipse at center," +
              "rgba(0,0,0,0) 45%,rgba(0,0,0,0.6) 100%)";
    }
}

export function cabinet(R, x, z, ry, o) {

    o = o || {};

    const m = M();

    const Wd = o.w || 1.1;
    const D = o.d || 0.62;
    const H = o.h || 2.0;

    const g = new THREE.Group();

    g.position.set(x, 0, z);

    g.rotation.y = ry;

    R.group.add(g);

    const part = (mat, sx, sy, sz, px, py, pz) => {

        const mesh = new THREE.Mesh(U.box, mat);

        mesh.scale.set(sx, sy, sz);

        mesh.position.set(px, py + sy / 2, pz);

        g.add(mesh);

        R.merge.push(mesh);
    };

    // body
    part(m.almirah, Wd, H, 0.04, 0, 0, -D / 2 + 0.02);

    part(m.almirah, 0.04, H, D, -(Wd / 2 - 0.02), 0, 0);

    part(m.almirah, 0.04, H, D, Wd / 2 - 0.02, 0, 0);

    part(m.almirah, Wd, 0.04, D, 0, H - 0.04, 0);

    part(m.dark, Wd - 0.08, 0.1, D - 0.04, 0, 0, 0);

    // front doors with a thin gap in the middle and a slit at eye level
    const slit = 0.03;

    const doorW = Wd / 2 - 0.02 - slit;

    for (const s of [-1, 1]) {

        const cx = s * (slit + doorW / 2);

        part(m.almirah, doorW, 1.4, 0.03, cx, 0.05, D / 2 - 0.015);

        part(m.almirah, doorW, H - 0.04 - 1.6, 0.03, cx, 1.6, D / 2 - 0.015);

        part(m.iron, 0.025, 0.14, 0.03, s * (slit + 0.04), 0.95, D / 2 + 0.01);
    }

    // solid block the player cannot walk through
    const col = new THREE.Mesh(U.box, m.dark);

    col.scale.set(Wd, H, D);

    col.position.set(0, H / 2, 0);

    col.visible = false;

    g.add(col);

    col.userData.furniture = true;

    R.cs.add(col);

    // invisible trigger in front of the doors
    const trig = new THREE.Mesh(
        U.box,
        new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
    );

    trig.scale.set(Wd - 0.1, H - 0.3, 0.05);

    trig.position.set(0, H / 2, D / 2 + 0.04);

    trig.visible = false;

    g.add(trig);

    const floorY = R.floorHeight;

    const get = () => {

        g.updateWorldMatrix(true, false);

        const inside = new THREE.Vector3(0, 0, 0).applyMatrix4(g.matrixWorld);

        inside.y = floorY + 1.55;

        const dir = new THREE.Vector3(0, 0, 1).transformDirection(g.matrixWorld);

        const exit = new THREE.Vector3(0, 0, D / 2 + 0.9)
            .applyMatrix4(g.matrixWorld);

        exit.y = floorY + 1.7;

        return {
            pos: inside,
            yaw: Math.atan2(-dir.x, -dir.z),
            exit
        };
    };

    trig.userData.getPrompt = () =>
        PLAYER && PLAYER.hidden
            ? "Press E - Come out"
            : "Press E - Hide inside";

    trig.userData.hideAt = get;
    trig.userData.interact = () => {

        if (!PLAYER) return;

        if (PLAYER.hidden) {
            PLAYER.exitHide();
        }
        else {
            PLAYER.enterHide(get());
        }
    };

    if (R.interaction) {
        R.interaction.add(trig);
    }

    return g;
}



// ======================================================
// HIDE SPOTS  (under beds / desks / tables, inside tanks)
//
// o = {
//   x, z       centre of the thing (builder coordinates)
//   w, h, d    size of the invisible E-trigger over it
//   ty         trigger centre height (default h / 2)
//   camY       eye height while hiding
//   label      "under the bed"  ->  "Press E - Hide under the bed"
//   exits      [[x, z], ...]  places to climb out; the first one
//              with free space is used
// }
// ======================================================
export function hideSpot(R, o) {

    const trig = new THREE.Mesh(
        U.box,
        new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
    );

    trig.scale.set(o.w, o.h, o.d);

    // (the trigger is centred on tx / tz when given: it must be a little
    //  BIGGER than the solid block, or the block hides it from the view ray)
    trig.position.set(
        o.tx === undefined ? o.x : o.tx,
        o.ty === undefined ? o.h / 2 : o.ty,
        o.tz === undefined ? o.z : o.tz
    );

    trig.rotation.y = o.ry || 0;

    trig.visible = false;

    R.group.add(trig);

    const floorY = R.floorHeight + (o.baseY || 0);

    const get = () => {

        R.group.updateWorldMatrix(true, false);

        const inside = new THREE.Vector3(o.x, 0, o.z)
            .applyMatrix4(R.group.matrixWorld);

        inside.y = floorY + o.camY;

        let exit = null;

        for (const [ex, ez] of o.exits) {

            const p = new THREE.Vector3(ex, 0, ez)
                .applyMatrix4(R.group.matrixWorld);

            p.y = floorY + 1.7;

            if (!exit) exit = p;

            const blocked = PLAYER.collisionSystem.check(
                p, PLAYER.playerRadius, PLAYER.playerHeight
            );

            if (!blocked) {

                exit = p;

                break;
            }
        }

        // look towards the place we will climb out to
        // (or, when sitting / lying, along o.look = [dx, dz])
        let yaw = Math.atan2(
            -(exit.x - inside.x), -(exit.z - inside.z)
        );

        if (o.look) {

            const d = new THREE.Vector3(o.look[0], 0, o.look[1])
                .transformDirection(R.group.matrixWorld);

            yaw = Math.atan2(-d.x, -d.z);
        }

        return {
            pos: inside, yaw, exit,
            rest: !!o.rest, pitch: o.pitch || 0
        };
    };

    // sitting / sleeping use the C key; hiding keeps E
    const keyName = o.rest ? "C" : "E";

    trig.userData.key = keyName;

    trig.userData.getPrompt = () => {

        if (PLAYER && PLAYER.hidden) {

            return o.rest
                ? "Press C - " + (o.upLabel || "Get up")
                : "Press E - Come out";
        }

        return "Press " + keyName + " - " + (o.verb || ("Hide " + o.label));
    };

    trig.userData.hideAt = get;
    trig.userData.interact = () => {

        if (!PLAYER) return;

        if (PLAYER.hidden) {
            PLAYER.exitHide();
        }
        else {
            PLAYER.enterHide(get());
        }
    };

    if (R.interaction) {
        R.interaction.add(trig);
    }
}

// a bed: hide under it, climb out at the foot end.
// A single bed also lets you lie on it and sleep (look at the mattress).
function bedHide(R, cx, z, side, label, h, sleepOn) {

    const fx = -side;                    // foot end direction (+x / -x)

    const out = cx + fx * 1.75;

    const exits = [
        [out, z], [out, z + 0.8], [out, z - 0.8], [out - fx * 0.3, z]
    ];

    if (sleepOn) {

        // low part of the bed = hide under it
        hideSpot(R, {
            x: cx, z, w: 2.12, h: 0.5, ty: 0.25, d: 1.07, camY: 0.3,
            label, exits
        });

        // top part = lie down on the mattress and sleep
        hideSpot(R, {
            x: cx, z, w: 2.12, h: 0.5, ty: 0.75, d: 1.07, camY: 1.0,
            rest: true, pitch: 1.1, look: [fx, 0],
            verb: "Lie down and sleep", upLabel: "Get up",
            exits
        });

        return;
    }

    hideSpot(R, {
        x: cx, z, w: 2.12, h, d: 1.07, camY: 0.3, label, exits
    });
}

// ======================================================
// EXPORTS FOR hall.js AND terrace.js
// ======================================================

export {
    RB, M, U, anim, mulberry32, makeSpider, placeSpider,
    hangSpider, placeWeb, chair, bulb, textTex, canvasTexture,
    once, blob, crack, bloodDrips, plateTex, mergeMeshes,
    singleBed, desk, doll
};


// ======================================================
// SMOOTH DOORS  (they swing, they are never instant)
// ======================================================

export function registerDoor(pivot, closedAngle, openAngle, startOpen, kind) {

    const d = {
        pivot,
        closed: closedAngle,
        open: openAngle,
        target: startOpen ? openAngle : closedAngle,
        isOpen: !!startOpen,
        speed: 2.6,
        kind: kind || "room",
        silent: false,
        setOpen(v) {

            if (v === this.isOpen) return;

            this.isOpen = v;

            this.target = v ? this.open : this.closed;

            if (!this.silent) {

                const wp = new THREE.Vector3();

                this.pivot.getWorldPosition(wp);

                audio.door(this.kind, wp.x, wp.y + 1.5, wp.z, v);

                if (v) events.emit("door", this.kind);
            }
        },
        toggle() {
            this.setOpen(!this.isOpen);
        }
    };

    pivot.rotation.y = d.target;

    anim.doors.push(d);

    return d;
}


// ======================================================
// MENU / SETTINGS HELPERS
// ======================================================

export function setMenuMode(on) {

    menuMode = on;

    if (flashlight) {

        flashlight.visible = !on && flashOn && !(PLAYER && PLAYER.hidden);

        glow.visible = flashlight.visible;
    }
}

let lightMix = 0;           // 0 = outside (dark night), 1 = inside the hostel (lit)

let brightV = 1;            // the player's brightness setting

// ======================================================
// (v33) EACH FLOOR HAS ITS OWN LIGHT
//   ground  : neutral, slightly brighter (you arrive here)   (v35: every yellow cast removed)
//   first   : dim cold grey
//   second  : cooler, blue shadows
//   cellar  : the darkest, a faint amber (the hidden room "M" keeps the ground floor look)
// The numbers glide while you climb or descend.
// ======================================================
const LOOKS = {
    g: { amb: 1.08, col: new THREE.Color(0xe2e6ec), hemi: 1.06, sky: new THREE.Color(0xd2d8de), gnd: new THREE.Color(0x70757a), fog: [0.96, 1.0, 1.05], fogD: 1.0 },
    f1: { amb: 0.98, col: new THREE.Color(0xd8dee8), hemi: 1.0, sky: new THREE.Color(0xcad2dc), gnd: new THREE.Color(0x666c74), fog: [0.94, 0.99, 1.06], fogD: 1.0 },
    f2: { amb: 0.9, col: new THREE.Color(0xb8c6e4), hemi: 0.95, sky: new THREE.Color(0xa8b8d8), gnd: new THREE.Color(0x5e5a60), fog: [0.84, 0.93, 1.12], fogD: 1.15 },
    u: { amb: 0.26, col: new THREE.Color(0xb6bcc8), hemi: 0.3, sky: new THREE.Color(0x70767f), gnd: new THREE.Color(0x2a2d32), fog: [0.36, 0.38, 0.42], fogD: 2.4 }
};

const lookCur = {
    amb: 1, col: new THREE.Color(0xdde2e8), hemi: 1, sky: new THREE.Color(0xd2d8de), gnd: new THREE.Color(0x6e7378), fog: [1, 1, 1], fogD: 1
};

function updateLook(dt, zone, y) {

    const L = LOOKS[zone === "U" ? "u" : zone === "M" ? "g" : y >= 8 ? "f2" : y >= 4 ? "f1" : "g"];

    const k = Math.min(1, dt * 1.6);

    lookCur.amb += (L.amb - lookCur.amb) * k;
    lookCur.hemi += (L.hemi - lookCur.hemi) * k;
    lookCur.fogD += (L.fogD - lookCur.fogD) * k;
    lookCur.col.lerp(L.col, k);
    lookCur.sky.lerp(L.sky, k);
    lookCur.gnd.lerp(L.gnd, k);

    for (let i = 0; i < 3; i++) lookCur.fog[i] += (L.fog[i] - lookCur.fog[i]) * k;
}

function applyLight() {

    const k = lightMix;

    if (ambientLight) {

        ambientLight.intensity = (SETTINGS.ambient + (SETTINGS.ambientIn * lookCur.amb - SETTINGS.ambient) * k) * brightV;

        ambientLight.color.setHex(0xdde2e8).lerp(lookCur.col, k);
    }

    const hb = PHONE ? 0.55 : 0.27;

    if (hemiLight) {

        hemiLight.intensity = (hb + (SETTINGS.hemiIn * lookCur.hemi - hb) * k) * brightV;

        hemiLight.color.setHex(0xd2d8de).lerp(lookCur.sky, k);

        hemiLight.groundColor.setHex(0x6e7378).lerp(lookCur.gnd, k);
    }
}

export function setBrightness(v) {

    brightV = v;

    applyLight();
}

// every door shut again (new game) - silently
export function resetWorld() {

    for (const d of anim.doors) {

        const was = d.silent;

        d.silent = true;

        d.setOpen(false);

        d.silent = was;
    }
}

export { zoneOf };