import * as THREE from
"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

import { DZ, VOID, inVoid } from "./layout.js";

import {
    RB, M, U, anim, mulberry32, canvasTexture, once, blob, crack,
    bloodDrips, plateTex, textTex, newBuilder, bulb, applyBoxUV,
registerDoor, mergeMeshes, placeSpider, placeWeb, getPlayer, frameHooks, hideSpot, getLegacyDoorMaterial, zoneOf
} from "./haunted.js";

import { events } from "./events.js";
import { inventory } from "./inventory.js";
import { audio } from "./audio.js";
import { story } from "./story.js";
import { locks } from "./locks.js";
import { buildHorror } from "./horror.js";
import { buildBoy } from "./swing.js";
import { addGraveEntrance, ENTRANCE } from "./mystery.js";
import { createGateOpening } from "./gateopen.js";
// ======================================================
// THE OUTSIDE OF HAVEN HOSTEL
//
//   - weathered plaster facade (not just green boxes)
//   - cornices, plinth, corner stones, sills, shutters
//   - entrance porch with columns and a gable
//   - tall old stone compound wall, spikes, pillars
//   - an iron gate you open yourself (game starts outside)
//   - dead forest, graveyard, swing, well, wrecked van
//   - patchy dead ground, grass, drifting mist
// ======================================================

const TAPER = new THREE.CylinderGeometry(0.28, 0.5, 1, 7);

const UP = new THREE.Vector3(0, 1, 0);


// ======================================================
// TEXTURES
// ======================================================

// ======================================================
// (v32) EXTERIOR PALETTE  -  an aged Indian hostel at night
//
//   plaster (walls)        #B6A58A   aged, dirty cream lime plaster
//   borders and bands      #542D32   dark weathered maroon
//   exposed brick          #704538   burnt terracotta
//   plinth / foundation    #343D3B   charcoal stone
//   moss and damp          #68705A   muted olive green
//   window frames / wood   #30231D   dark aged wood
//   entrance light         #D69A45   warm amber
// ======================================================
const PAL = {
    plaster: "#B6A58A", band: "#542D32", brick: "#704538", stone: "#343D3B",
    moss: "#68705A", wood: "#30231D", amber: "#D69A45"
};

// "#rrggbb" -> "rgba(r,g,b,a)", optionally darker (k < 1) or lighter (k > 1)
function rgba(hex, a, k) {

    k = k === undefined ? 1 : k;

    const n = parseInt(hex.slice(1), 16);

    const c = (s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * k)));

    return "rgba(" + c(16) + "," + c(8) + "," + c(0) + "," + a + ")";
}

// phones: the same look with fewer extra layers (see buildNightLook)
const IS_PHONE = (() => {

    try {

        const q = new URLSearchParams(location.search).get("touch");

        if (q === "1") return true;

        if (q === "0") return false;

        return matchMedia("(pointer: coarse)").matches || /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    }
    catch (e) { return false; }
})();

// an irregular outline (a hole in the plaster, a flake of paint); returns its points and leaves the path open for fill / clip
function raggedPath(g, cx, cy, rx, ry, n, jag) {

    const pts = [];

    for (let i = 0; i < n; i++) {

        const a = (i / n) * Math.PI * 2;

        const k = 1 - jag + Math.random() * jag * 2;

        pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
    }

    tracePts(g, pts);

    return pts;
}

function tracePts(g, pts) {

    g.beginPath();

    pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])));

    g.closePath();
}

// courses of real-sized bricks (230 x 75 mm  ~  48 x 16 px) laid over old lime mortar
function drawBricks(g, x0, y0, x1, y1, tone) {

    g.fillStyle = "rgb(138,126,106)";

    g.fillRect(x0, y0, x1 - x0, y1 - y0);

    let row = 0;

    for (let y = y0 - 16; y < y1; y += 16, row++) {

        for (let x = x0 - 48 + (row % 2) * 24; x < x1; x += 48) {

            const burnt = Math.random() < 0.12;

            const k = (tone || 1) * (0.72 + Math.random() * 0.5) * (burnt ? 0.7 : 1);

            g.fillStyle = rgba(PAL.brick, 1, k);

            g.fillRect(x + 1, y + 1, 46, 14);

            // a dusty, worn upper face
            g.fillStyle = "rgba(176,146,124,0.07)";

            g.fillRect(x + 1, y + 1, 46, 5);

            // a chipped corner
            if (Math.random() < 0.3) {

                g.fillStyle = "rgba(38,22,18,0.45)";

                g.fillRect(x + 3 + Math.random() * 36, y + 2 + Math.random() * 8, 3 + Math.random() * 7, 2 + Math.random() * 5);
            }
        }
    }
}


// ======================================================
// TEXTURES
// ======================================================

// the plaster of the walls: aged dirty cream, peeling paint, exposed brick, damp, moss, water stains, cracks
function facadeTex() {

    return once("facadeTex", () =>
        canvasTexture(512, 512, (g, w, h) => {

            const rr = Math.random;

            // aged dirty cream plaster
            g.fillStyle = PAL.plaster;
            g.fillRect(0, 0, w, h);

            // big soft patches: faded, yellowed and dirty paint
            for (let i = 0; i < 46; i++) {

                blob(
                    g, rr() * w, rr() * h, 26 + rr() * 70,
                    rr() < 0.45 ? "rgba(214,201,172,0.15)" : "rgba(118,101,78,0.15)"
                );
            }

            // the grain of the lime plaster
            for (let i = 0; i < 6500; i++) {

                g.fillStyle = rgba(PAL.plaster, 0.10 + rr() * 0.12, 0.8 + rr() * 0.36);

                g.fillRect(rr() * w, rr() * h, 1 + rr() * 3, 1 + rr() * 3);
            }

            // broken plaster showing the old burnt-red brick
            for (let i = 0; i < 5; i++) {

                const pw = 56 + rr() * 80, ph = 40 + rr() * 56;

                const cx = 90 + rr() * (w - 180), cy = 80 + rr() * (h - 160);

                g.save();

                const pts = raggedPath(g, cx, cy, pw / 2, ph / 2, 16, 0.22);

                g.clip();

                drawBricks(g, cx - pw, cy - ph, cx + pw, cy + ph, 1);

                // the recess: the hole is shadowed all round inside
                tracePts(g, pts);

                g.lineJoin = "round";
                g.strokeStyle = "rgba(26,16,14,0.55)";
                g.lineWidth = 9;
                g.stroke();

                g.restore();

                // the broken plaster edge catches a little light; crumbs lie below
                tracePts(g, pts);

                g.strokeStyle = "rgba(216,204,178,0.5)";
                g.lineWidth = 1.4;
                g.stroke();

                for (let k = 0; k < 9; k++) {

                    g.fillStyle = "rgba(196,182,154,0.6)";

                    g.fillRect(cx + (rr() - 0.5) * pw * 1.2, cy + ph / 2 + rr() * 12, 1.5 + rr() * 3, 1.5 + rr() * 2.5);
                }
            }

            // peeling paint: the top coat has curled away from the older lime wash beneath
            for (let i = 0; i < 12; i++) {

                const r = 10 + rr() * 22;

                const cx = 40 + rr() * (w - 80), cy = 40 + rr() * (h - 80);

                const pts = raggedPath(g, cx, cy, r * 1.3, r * 0.85, 11, 0.3);

                g.fillStyle = "rgba(126,114,94,0.92)";
                g.fill();

                g.fillStyle = "rgba(84,74,58,0.22)";
                g.fill();

                // the curled edge: lit on top, shadowed beneath
                g.lineWidth = 1.6;

                g.strokeStyle = "rgba(220,208,180,0.7)";
                g.beginPath();
                for (let k = 0; k <= 6; k++) (k ? g.lineTo(pts[k][0], pts[k][1]) : g.moveTo(pts[k][0], pts[k][1]));
                g.stroke();

                g.strokeStyle = "rgba(44,34,28,0.45)";
                g.beginPath();
                for (let k = 6; k < pts.length; k++) (k > 6 ? g.lineTo(pts[k][0], pts[k][1]) : g.moveTo(pts[k][0], pts[k][1]));
                g.stroke();
            }

            // water stains: rain running down from the sills and the cornices
            for (let i = 0; i < 20; i++) {

                const wd = 4 + rr() * 20, len = 140 + rr() * 300;

                const x = rr() * (w - wd), y0 = rr() * (h - len);

                const gr = g.createLinearGradient(0, y0, 0, y0 + len);

                gr.addColorStop(0, "rgba(84,66,52,0)");
                gr.addColorStop(0.2, "rgba(84,66,52,0.30)");
                gr.addColorStop(1, "rgba(84,66,52,0)");

                g.fillStyle = gr;
                g.fillRect(x, y0, wd, len);
            }

            // old brown water marks
            for (let i = 0; i < 7; i++) {

                blob(g, rr() * w, rr() * h, 16 + rr() * 38, "rgba(112,86,60,0.15)");
            }

            // damp and muted olive moss
            for (let i = 0; i < 12; i++) {

                const x = rr() * w, y = rr() * h, r = 16 + rr() * 38;

                blob(g, x, y, r * 1.25, "rgba(70,62,46,0.16)");

                blob(g, x, y, r, rgba(PAL.moss, 0.2 + rr() * 0.14));

                for (let k = 0; k < 14; k++) {

                    g.fillStyle = rgba(PAL.moss, 0.35, 0.8 + rr() * 0.4);

                    g.fillRect(x + (rr() - 0.5) * r * 1.6, y + (rr() - 0.5) * r * 1.2, 2, 2);
                }
            }

            // cracks (short ones, and two long ones)
            for (let i = 0; i < 9; i++) {

                crack(g, rr() * w, rr() * h, 10 + rr() * 16, "rgba(44,34,30,0.72)", 1 + rr() * 1.4);
            }

            for (let i = 0; i < 2; i++) {

                crack(g, 60 + rr() * (w - 120), 60 + rr() * (h - 160), 46 + rr() * 22, "rgba(44,34,30,0.6)", 1.6);
            }

        }, true)
    );
}

// charcoal stone: plinth, compound wall, steps, gravestones.  Weathered, damp, mossy.
function stoneTex() {

    return once("stoneTex", () =>
        canvasTexture(512, 256, (g, w, h) => {

            const rr = Math.random;

            // dark mortar
            g.fillStyle = rgba(PAL.stone, 1, 0.6);
            g.fillRect(0, 0, w, h);

            const rowH = 42;

            for (let y = 0; y < h; y += rowH) {

                let x = -((y / rowH) % 2) * 40;

                while (x < w) {

                    const bw = 70 + rr() * 60;

                    g.fillStyle = rgba(PAL.stone, 1, 0.82 + rr() * 0.42);

                    g.fillRect(x + 2, y + 2, bw - 4, rowH - 4);

                    // the face catches a little light on top and is dark underneath
                    g.fillStyle = "rgba(190,200,196,0.06)";
                    g.fillRect(x + 2, y + 2, bw - 4, 3);

                    g.fillStyle = "rgba(0,0,0,0.2)";
                    g.fillRect(x + 2, y + rowH - 6, bw - 4, 4);

                    x += bw;
                }
            }

            // grain
            for (let i = 0; i < 2600; i++) {

                g.fillStyle = rgba(PAL.stone, 0.22, 0.7 + rr() * 0.7);

                g.fillRect(rr() * w, rr() * h, 1 + rr() * 2, 1 + rr() * 2);
            }

            // chalky salt on the faces and dark damp patches
            for (let i = 0; i < 8; i++) {

                blob(g, rr() * w, rr() * h, 8 + rr() * 22, "rgba(168,174,168,0.08)");
            }

            for (let i = 0; i < 10; i++) {

                blob(g, rr() * w, rr() * h, 10 + rr() * 28, "rgba(8,12,12,0.28)");
            }

            // muted olive moss
            for (let i = 0; i < 16; i++) {

                blob(g, rr() * w, rr() * h, 10 + rr() * 28, rgba(PAL.moss, 0.22 + rr() * 0.14));
            }

            for (let i = 0; i < 6; i++) {

                crack(g, rr() * w, rr() * h, 8 + rr() * 12, "rgba(8,10,10,0.8)", 1.5);
            }

            // rising damp at the foot
            const mg = g.createLinearGradient(0, h, 0, h - 80);

            mg.addColorStop(0, rgba(PAL.moss, 0.42));
            mg.addColorStop(1, rgba(PAL.moss, 0));

            g.fillStyle = mg;
            g.fillRect(0, h - 80, w, 80);

        }, true)
    );
}

// weathered maroon paint (cornices, quoins, sills, roof caps, porch roof)
function bandTex() {

    return once("bandTex", () =>
        canvasTexture(256, 256, (g, w, h) => {

            const rr = Math.random;

            g.fillStyle = PAL.band;
            g.fillRect(0, 0, w, h);

            // faded, chalky paint
            for (let i = 0; i < 30; i++) {

                blob(g, rr() * w, rr() * h, 14 + rr() * 40, rr() < 0.5 ? "rgba(140,98,98,0.14)" : "rgba(30,16,20,0.16)");
            }

            for (let i = 0; i < 2400; i++) {

                g.fillStyle = rgba(PAL.band, 0.12 + rr() * 0.12, 0.7 + rr() * 0.7);

                g.fillRect(rr() * w, rr() * h, 1 + rr() * 2, 1 + rr() * 2);
            }

            // limewash and rain dirt running down
            for (let i = 0; i < 13; i++) {

                const wd = 3 + rr() * 12, len = 90 + rr() * 140;

                const x = rr() * (w - wd), y0 = rr() * (h - len);

                const gr = g.createLinearGradient(0, y0, 0, y0 + len);

                const c = i < 7 ? "176,156,138" : "18,12,14";

                gr.addColorStop(0, "rgba(" + c + ",0)");
                gr.addColorStop(0.25, "rgba(" + c + "," + (i < 7 ? 0.16 : 0.3) + ")");
                gr.addColorStop(1, "rgba(" + c + ",0)");

                g.fillStyle = gr;
                g.fillRect(x, y0, wd, len);
            }

            // flaked paint showing the pale plaster below
            for (let i = 0; i < 9; i++) {

                const r = 4 + rr() * 9;

                raggedPath(g, 14 + rr() * (w - 28), 14 + rr() * (h - 28), r * 1.3, r * 0.8, 9, 0.3);

                g.fillStyle = "rgba(160,146,122,0.85)";
                g.fill();

                g.strokeStyle = "rgba(20,10,12,0.5)";
                g.lineWidth = 1;
                g.stroke();
            }

            for (let i = 0; i < 4; i++) {

                crack(g, rr() * w, rr() * h, 8 + rr() * 12, "rgba(16,8,10,0.7)", 1.2);
            }

        }, true)
    );
}

// burnt terracotta brick (chimneys)
function brickTex() {

    return once("brickTex", () =>
        canvasTexture(240, 256, (g, w, h) => {

            const rr = Math.random;

            drawBricks(g, 0, 0, w, h, 0.95);

            // soot and rain dirt
            for (let i = 0; i < 8; i++) {

                const wd = 6 + rr() * 16, len = 80 + rr() * 120;

                const x = rr() * (w - wd), y0 = rr() * (h - len);

                const gr = g.createLinearGradient(0, y0, 0, y0 + len);

                gr.addColorStop(0, "rgba(20,14,12,0)");
                gr.addColorStop(0.25, "rgba(20,14,12,0.34)");
                gr.addColorStop(1, "rgba(20,14,12,0)");

                g.fillStyle = gr;
                g.fillRect(x, y0, wd, len);
            }

            // white salt bloom and olive moss in the joints
            for (let i = 0; i < 6; i++) blob(g, rr() * w, rr() * h, 8 + rr() * 18, "rgba(214,206,190,0.13)");

            for (let i = 0; i < 6; i++) blob(g, rr() * w, rr() * h, 8 + rr() * 16, rgba(PAL.moss, 0.28));

        }, true)
    );
}

// dark aged wood: window frames, shutters, posts, signs
function woodTex() {

    return once("woodTex", () =>
        canvasTexture(128, 256, (g, w, h) => {

            const rr = Math.random;

            g.fillStyle = PAL.wood;
            g.fillRect(0, 0, w, h);

            // grain (low contrast: the texture is stretched over boards of every size)
            for (let i = 0; i < 56; i++) {

                g.strokeStyle = rr() < 0.6 ? "rgba(12,8,6,0.28)" : "rgba(96,76,58,0.12)";

                g.lineWidth = 0.6 + rr() * 1.4;

                let px = rr() * w;

                g.beginPath();
                g.moveTo(px, 0);

                for (let y = 24; y <= h; y += 24) {

                    px += (rr() - 0.5) * 5;

                    g.lineTo(px, y);
                }

                g.stroke();
            }

            // grey weathering where the rain hits and the sun dried it
            for (let i = 0; i < 10; i++) blob(g, rr() * w, rr() * h, 10 + rr() * 26, "rgba(112,104,94,0.08)");

            // knots and cracks
            for (let i = 0; i < 2; i++) {

                g.fillStyle = "rgba(10,6,4,0.4)";

                g.beginPath();
                g.ellipse(rr() * w, rr() * h, 4 + rr() * 4, 7 + rr() * 5, 0, 0, 6.28);
                g.fill();
            }

            for (let i = 0; i < 4; i++) crack(g, rr() * w, rr() * h, 10 + rr() * 16, "rgba(8,6,4,0.6)", 1);

        }, true)
    );
}

// a soft dark edge (baked ambient shadow): opaque at the bottom of the picture, clear at the top
function shadeTex() {

    return once("shadeTex", () =>
        canvasTexture(16, 128, (g, w, h) => {

            const gr = g.createLinearGradient(0, h, 0, 0);

            gr.addColorStop(0, "rgba(0,0,0,0.85)");
            gr.addColorStop(0.3, "rgba(0,0,0,0.5)");
            gr.addColorStop(0.65, "rgba(0,0,0,0.14)");
            gr.addColorStop(1, "rgba(0,0,0,0)");

            g.fillStyle = gr;
            g.fillRect(0, 0, w, h);

        }, false)
    );
}

// a soft round light / shadow (white, the alpha does the work; the material gives the colour)
function discTex() {

    return once("discTex", () =>
        canvasTexture(128, 128, (g, w, h) => {

            const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);

            gr.addColorStop(0, "rgba(255,255,255,1)");
            gr.addColorStop(0.3, "rgba(255,255,255,0.62)");
            gr.addColorStop(0.65, "rgba(255,255,255,0.18)");
            gr.addColorStop(1, "rgba(255,255,255,0)");

            g.fillStyle = gr;
            g.fillRect(0, 0, w, h);

        }, false)
    );
}

// what the wet ground mirrors (only the puddles and the road use it): a dark sky, the moon, the warm porch lamps.
// It is a small picture; nothing is drawn every frame.
function wetEnvTex() {

    return once("wetEnv", () => {

        const t = canvasTexture(256, 128, (g, w, h) => {

            const sky = g.createLinearGradient(0, 0, 0, h);

            sky.addColorStop(0, "#070a12");
            sky.addColorStop(0.4, "#151c2a");
            sky.addColorStop(0.5, "#232d3d");       // haze on the horizon
            sky.addColorStop(0.52, "#10120f");
            sky.addColorStop(1, "#050504");

            g.fillStyle = sky;
            g.fillRect(0, 0, w, h);

            const spot = (x, y, r, rgb, a) => {

                const gr = g.createRadialGradient(x, y, 0, x, y, r);

                gr.addColorStop(0, "rgba(" + rgb + "," + a + ")");
                gr.addColorStop(1, "rgba(" + rgb + ",0)");

                g.fillStyle = gr;
                g.fillRect(x - r, y - r, r * 2, r * 2);
            };

            // the moon (north-west, high)
            spot(50, 48, 15, "214,224,244", 0.95);

            // the warm porch lamps: low, to the west of the road (the seam of the picture is due west)
            spot(0, 63, 12, "214,154,69", 0.9);
            spot(256, 63, 12, "214,154,69", 0.9);

        }, false);

        if (t) t.mapping = THREE.EquirectangularReflectionMapping;

        return t;
    });
}

// a box whose texture TILES (R.box stretches one copy of the texture over the whole box)
function tbox(R, mat, w, h, d, x, yb, z, tile) {

    const g = new THREE.BoxGeometry(w, h, d);

    applyBoxUV(g, w, h, d, tile || 2.5);

    const m = new THREE.Mesh(g, mat);

    m.position.set(x, yb + h / 2, z);

    R.group.add(m);

    R.merge.push(m);

    return m;
}


// a soft oval for a puddle (the green channel is the opacity)
function puddleMask() {

    return once("puddleMask", () =>
        canvasTexture(128, 128, (g, w, h) => {

            g.fillStyle = "#000";
            g.fillRect(0, 0, w, h);

            const gr = g.createRadialGradient(64, 64, 0, 64, 64, 62);

            gr.addColorStop(0, "#fff");
            gr.addColorStop(0.55, "#fff");
            gr.addColorStop(0.85, "#555");
            gr.addColorStop(1, "#000");

            g.fillStyle = gr;
            g.fillRect(0, 0, w, h);

            for (let i = 0; i < 5; i++) blob(g, 20 + Math.random() * 88, 20 + Math.random() * 88, 12 + Math.random() * 14, "rgba(255,255,255,0.7)");

        }, false)
    );
}

function barkTex() {

    return once("barkTex", () =>
        canvasTexture(256, 256, (g, w, h) => {

            g.fillStyle = "#2b231c";
            g.fillRect(0, 0, w, h);

            // deep vertical fissures with lighter ridges between them
            for (let i = 0; i < 90; i++) {

                const v = 16 + Math.random() * 52;

                g.strokeStyle =
                    "rgba(" + v + "," + (v - 3) + "," + (v - 8) + ",0.85)";

                g.lineWidth = 1.5 + Math.random() * 5;

                g.beginPath();

                let x = Math.random() * w;

                g.moveTo(x, 0);

                for (let y = 0; y < h; y += 14) {

                    x += (Math.random() - 0.5) * 9;

                    g.lineTo(x, y);
                }

                g.stroke();
            }

            // dark cracks
            for (let i = 0; i < 46; i++) {

                g.strokeStyle = "rgba(4,3,2,0.9)";

                g.lineWidth = 1 + Math.random() * 2;

                g.beginPath();

                let x = Math.random() * w;
                let y = Math.random() * h;

                g.moveTo(x, y);

                for (let k = 0; k < 5; k++) {

                    x += (Math.random() - 0.5) * 8;
                    y += 8 + Math.random() * 18;

                    g.lineTo(x, y);
                }

                g.stroke();
            }

            // grey-green lichen and moss patches
            for (let i = 0; i < 22; i++) {

                blob(
                    g, Math.random() * w, Math.random() * h,
                    5 + Math.random() * 16,
                    Math.random() < 0.5
                        ? "rgba(70,84,60,0.45)"
                        : "rgba(120,124,108,0.35)"
                );
            }

            // small knots
            for (let i = 0; i < 4; i++) {

                const kx = Math.random() * w;
                const ky = Math.random() * h;

                g.fillStyle = "rgba(6,4,3,0.85)";
                g.beginPath();
                g.ellipse(kx, ky, 6, 10, 0, 0, 6.28);
                g.fill();

                g.strokeStyle = "rgba(90,80,66,0.7)";
                g.lineWidth = 2;
                g.stroke();
            }

        }, true)
    );
}

function leafTex() {

    return once("leafTex", () =>
        canvasTexture(128, 128, (g, w, h) => {

            g.clearRect(0, 0, w, h);

            for (let i = 0; i < 16; i++) {

                const x = 14 + Math.random() * (w - 28);
                const y = 14 + Math.random() * (h - 28);

                g.save();
                g.translate(x, y);
                g.rotate(Math.random() * 6.28);

                g.fillStyle =
                    "rgba(" + (70 + Math.random() * 50) + "," +
                    (40 + Math.random() * 28) + "," +
                    (14 + Math.random() * 12) + ",0.96)";

                g.beginPath();
                g.ellipse(0, 0, 11 + Math.random() * 5, 4 + Math.random() * 3, 0, 0, 6.28);
                g.fill();

                g.strokeStyle = "rgba(20,10,4,0.8)";
                g.lineWidth = 1;
                g.beginPath();
                g.moveTo(-12, 0);
                g.lineTo(12, 0);
                g.stroke();

                g.restore();
            }

        }, false)
    );
}

function mossTex() {

    return once("mossTex", () =>
        canvasTexture(128, 256, (g, w, h) => {

            g.clearRect(0, 0, w, h);

            // long hanging strands of grey moss
            for (let i = 0; i < 26; i++) {

                const x = 6 + Math.random() * (w - 12);

                g.strokeStyle =
                    "rgba(" + (92 + Math.random() * 20) + "," +
                    (100 + Math.random() * 20) + "," +
                    (76 + Math.random() * 18) + ",0.9)";

                g.lineWidth = 1 + Math.random() * 2;

                g.beginPath();
                g.moveTo(x, 0);

                let px = x;

                for (let y = 0; y < h * (0.5 + Math.random() * 0.5); y += 16) {

                    px += (Math.random() - 0.5) * 7;

                    g.lineTo(px, y);
                }

                g.stroke();
            }

        }, false)
    );
}

function dirtGroundTex() {

    return once("dirtGround", () =>
        canvasTexture(512, 512, (g, w, h) => {

            g.fillStyle = "#26231a";
            g.fillRect(0, 0, w, h);

            // mud, dead grass patches, dark soil, gravel
            for (let i = 0; i < 40; i++) {

                blob(
                    g, Math.random() * w, Math.random() * h,
                    24 + Math.random() * 70,
                    Math.random() < 0.5
                        ? "rgba(56,52,30,0.5)"
                        : "rgba(14,12,9,0.5)"
                );
            }

            for (let i = 0; i < 4500; i++) {

                const v = 30 + Math.random() * 60;

                g.fillStyle =
                    "rgba(" + v + "," + (v - 4) + "," + (v - 18) + ",0.55)";

                g.fillRect(
                    Math.random() * w, Math.random() * h,
                    1 + Math.random() * 3, 1 + Math.random() * 5
                );
            }

            // dead grass blades
            g.lineWidth = 1;

            for (let i = 0; i < 700; i++) {

                const x = Math.random() * w;
                const y = Math.random() * h;

                g.strokeStyle =
                    "rgba(" + (70 + Math.random() * 40) + "," +
                    (64 + Math.random() * 30) + ",30,0.5)";

                g.beginPath();
                g.moveTo(x, y);
                g.lineTo(x + (Math.random() - 0.5) * 8, y - 6 - Math.random() * 10);
                g.stroke();
            }

            // fallen leaves
            for (let i = 0; i < 90; i++) {

                g.fillStyle =
                    "rgba(" + (60 + Math.random() * 40) + "," +
                    (30 + Math.random() * 20) + ",14,0.7)";

                g.beginPath();
                g.ellipse(
                    Math.random() * w, Math.random() * h,
                    2 + Math.random() * 3, 1 + Math.random() * 2,
                    Math.random() * 3, 0, 6.28
                );
                g.fill();
            }

        }, true)
    );
}

function roadTex() {

    return once("roadTex", () =>
        canvasTexture(256, 512, (g, w, h) => {

            g.fillStyle = "#2c2820";
            g.fillRect(0, 0, w, h);

            for (let i = 0; i < 3000; i++) {

                const v = 40 + Math.random() * 50;

                g.fillStyle =
                    "rgba(" + v + "," + (v - 2) + "," + (v - 10) + ",0.6)";

                g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
            }

            // wheel ruts
            for (const rx of [w * 0.28, w * 0.72]) {

                const gr = g.createLinearGradient(rx - 22, 0, rx + 22, 0);

                gr.addColorStop(0, "rgba(8,8,6,0)");
                gr.addColorStop(0.5, "rgba(8,8,6,0.7)");
                gr.addColorStop(1, "rgba(8,8,6,0)");

                g.fillStyle = gr;
                g.fillRect(rx - 22, 0, 44, h);
            }

            // puddles
            for (let i = 0; i < 5; i++) {

                blob(
                    g, Math.random() * w, Math.random() * h,
                    14 + Math.random() * 22, "rgba(10,14,20,0.8)"
                );
            }

        }, false)
    );
}

function grassTex() {

    return once("grassTex", () =>
        canvasTexture(128, 128, (g, w, h) => {

            g.clearRect(0, 0, w, h);

            for (let i = 0; i < 30; i++) {

                const x = 10 + Math.random() * (w - 20);

                g.strokeStyle =
                    "rgba(" + (80 + Math.random() * 50) + "," +
                    (72 + Math.random() * 40) + "," +
                    (30 + Math.random() * 20) + ",0.95)";

                g.lineWidth = 1.5 + Math.random() * 1.5;

                g.beginPath();
                g.moveTo(x, h);
                g.quadraticCurveTo(
                    x + (Math.random() - 0.5) * 24, h * 0.5,
                    x + (Math.random() - 0.5) * 40, h * (0.05 + Math.random() * 0.4)
                );
                g.stroke();
            }

        }, false)
    );
}

function mistTex() {

    return once("mistTex", () =>
        canvasTexture(128, 128, (g, w, h) => {

            const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);

            gr.addColorStop(0, "rgba(150,165,190,0.55)");
            gr.addColorStop(1, "rgba(150,165,190,0)");

            g.fillStyle = gr;
            g.fillRect(0, 0, w, h);

        }, false)
    );
}

function ivyTex() {

    return once("ivyTex", () =>
        canvasTexture(256, 256, (g, w, h) => {

            g.clearRect(0, 0, w, h);

            // dead brown vines with a few dark leaves
            for (let i = 0; i < 9; i++) {

                g.strokeStyle = "rgba(44,34,22,0.95)";
                g.lineWidth = 2 + Math.random() * 2;

                let x = Math.random() * w;
                let y = h;

                g.beginPath();
                g.moveTo(x, y);

                while (y > 0) {

                    x += (Math.random() - 0.5) * 30;
                    y -= 14 + Math.random() * 16;

                    g.lineTo(x, y);

                    if (Math.random() < 0.5) {

                        g.fillStyle =
                            Math.random() < 0.5
                                ? "rgba(70,78,56,0.95)"
                                : "rgba(70,50,24,0.95)";

                        g.beginPath();
                        g.ellipse(
                            x + (Math.random() - 0.5) * 16, y,
                            6 + Math.random() * 5, 3 + Math.random() * 3,
                            Math.random() * 3, 0, 6.28
                        );
                        g.fill();
                    }
                }

                g.stroke();
            }

        }, false)
    );
}


// ======================================================
// MATERIALS
// ======================================================

export function getFacadeMaterial() {

    return once("facadeMat", () => {

        const t = facadeTex();

        return new THREE.MeshStandardMaterial({
            map: t || null,
            bumpMap: t || null,
            bumpScale: 1.0,
            color: t ? 0xffffff : 0xb6a58a,
            roughness: 0.92,
            // faintly lit by the moon so you can see it from the gate (the real moonlight is in buildNightLook)
            emissive: 0x1c2438,
            emissiveMap: t || null,
            emissiveIntensity: 0.55
        });
    });
}

function E() {

    return once("extMats", () => {

        const st = stoneTex();

        const bk = barkTex();

        const wd = woodTex();

        return {

            // charcoal stone (#343D3B): plinth, compound wall, steps, gravestones
            stone: new THREE.MeshStandardMaterial({
                map: st || null,
                bumpMap: st || null,
                bumpScale: 1.4,
                color: st ? 0xffffff : 0x343d3b,
                roughness: 0.96,
                emissive: 0x161c24,
                emissiveMap: st || null,
                emissiveIntensity: 0.5
            }),

            // weathered maroon paint (#542D32): cornices, quoins, sills, roof caps, porch roof, door surround
            band: new THREE.MeshStandardMaterial({
                map: bandTex() || null,
                color: bandTex() ? 0xffffff : 0x542d32,
                roughness: 0.9,
                emissive: 0x1a1518,
                emissiveMap: bandTex() || null,
                emissiveIntensity: 0.5
            }),

            // burnt terracotta brick (#704538): chimneys
            brick: new THREE.MeshStandardMaterial({
                map: brickTex() || null,
                bumpMap: brickTex() || null,
                bumpScale: 1.2,
                color: brickTex() ? 0xffffff : 0x704538,
                roughness: 0.95,
                emissive: 0x1a1412,
                emissiveMap: brickTex() || null,
                emissiveIntensity: 0.45
            }),

            // subtle rusty iron grills (dull, only a little metal: there is no sky to mirror)
            grill: new THREE.MeshStandardMaterial({
                color: 0x4b3123, roughness: 0.74, metalness: 0.3
            }),

            // baked soft shadows (flat, never lit)
            shade: new THREE.MeshBasicMaterial({
                map: shadeTex() || null, color: 0x05060a, transparent: true, opacity: 0.8,
                depthWrite: false, side: THREE.DoubleSide,
                polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
            }),

            shadeDisc: new THREE.MeshBasicMaterial({
                map: discTex() || null, color: 0x05060a, transparent: true, opacity: 0.55,
                depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
            }),

            // low ground fog inside the compound
            fogLow: new THREE.MeshBasicMaterial({
                map: mistTex() || null, color: 0x7f90ad, transparent: true,
                opacity: IS_PHONE ? 0.16 : 0.2, depthWrite: false, side: THREE.DoubleSide, fog: false
            }),

            bark: new THREE.MeshStandardMaterial({
                map: bk || null,
                bumpMap: bk || null,
                bumpScale: 2.2,
                color: bk ? 0xffffff : 0x2a211a,
                roughness: 1,
                emissive: 0x0c0e14,
                emissiveMap: bk || null,
                emissiveIntensity: 0.4
            }),

            leaves: new THREE.MeshStandardMaterial({
                map: leafTex() || null,
                color: 0xffffff,
                transparent: true,
                alphaTest: 0.4,
                side: THREE.DoubleSide,
                roughness: 1
            }),

            moss: new THREE.MeshStandardMaterial({
                map: mossTex() || null,
                color: 0xffffff,
                transparent: true,
                alphaTest: 0.3,
                side: THREE.DoubleSide,
                roughness: 1
            }),

            mossClump: new THREE.MeshStandardMaterial({
                color: 0x4a5340, roughness: 1
            }),

            rust: new THREE.MeshStandardMaterial({
                color: 0x4a2c1e, roughness: 0.78, metalness: 0.35
            }),

            blackIron: new THREE.MeshStandardMaterial({
                color: 0x111214, roughness: 0.55, metalness: 0.8
            }),

            // dark aged wood (#30231D): window frames, shutters, posts, signs
            wood: new THREE.MeshStandardMaterial({
                map: wd || null, color: wd ? 0xffffff : 0x30231d, roughness: 0.88
            }),

            roofTile: new THREE.MeshStandardMaterial({
                color: 0x2f2320, roughness: 1
            }),

            grass: new THREE.MeshStandardMaterial({
                map: grassTex() || null,
                color: 0xffffff,
                transparent: true,
                alphaTest: 0.35,
                side: THREE.DoubleSide,
                roughness: 1
            }),

            ivy: new THREE.MeshStandardMaterial({
                map: ivyTex() || null,
                color: 0xffffff,
                transparent: true,
                alphaTest: 0.3,
                side: THREE.DoubleSide,
                roughness: 1
            }),

            mist: new THREE.MeshBasicMaterial({
                map: mistTex() || null,
                color: 0x8fa0ba,
                transparent: true,
                opacity: 0.3,
                depthWrite: false,
                side: THREE.DoubleSide,
                fog: false
            }),

            // wet ground: still water (smooth, not metal) that mirrors the sky, the moon and the porch lamps
            puddle: new THREE.MeshStandardMaterial({
                color: 0x050609, roughness: 0.07, metalness: 0,
                envMap: wetEnvTex() || null, envMapIntensity: 3.2,
                alphaMap: puddleMask() || null, transparent: true, depthWrite: false,
                polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
            }),

            soil: new THREE.MeshStandardMaterial({
                color: 0x1c140e, roughness: 1
            }),

            van: new THREE.MeshStandardMaterial({
                color: 0x4a2a22, roughness: 0.7, metalness: 0.4
            }),

            glassDark: new THREE.MeshStandardMaterial({
                color: 0x080b10, roughness: 0.1, metalness: 0.5
            }),

            bone: new THREE.MeshStandardMaterial({
                color: 0xcfc8b0, roughness: 0.7
            })
        };
    });
}


// ======================================================
// SMALL BUILDERS
// ======================================================

// ------------------------------------------------------
// REAL-LOOKING DEAD TREES
//
// Every limb is a smooth curved tube that gets thinner toward
// the tip, with a bumpy bark surface, flared roots, crooked
// branches, thin twigs, a few dry leaves and hanging moss.
// ------------------------------------------------------

function tubeGeometry(pts, r0, r1, radial, flare, rng) {

    const curve = new THREE.CatmullRomCurve3(pts);

    const segs = Math.max(4, pts.length * 2);

    const positions = [];

    const normals = [];

    const uvs = [];

    const index = [];

    const up = new THREE.Vector3(0, 1, 0);

    const side = new THREE.Vector3(1, 0, 0);

    let lengthSoFar = 0;

    let prev = curve.getPoint(0);

    for (let i = 0; i <= segs; i++) {

        const t = i / segs;

        const c = curve.getPoint(t);

        lengthSoFar += c.distanceTo(prev);

        prev = c;

        const tan = curve.getTangent(t).normalize();

        const ref = Math.abs(tan.dot(up)) > 0.95 ? side : up;

        const n = new THREE.Vector3().crossVectors(tan, ref).normalize();

        const b = new THREE.Vector3().crossVectors(tan, n).normalize();

        // thinner toward the tip, wide flared base, little bulges
        let r = r0 + (r1 - r0) * Math.pow(t, 0.85);

        r *= 1 + flare * Math.pow(1 - t, 5);

        r *= 1 + (rng() - 0.5) * 0.12;

        for (let j = 0; j <= radial; j++) {

            const a = (j / radial) * Math.PI * 2;

            const wob = 1 + Math.sin(a * 3 + i * 1.3) * 0.07;

            const dx = n.x * Math.cos(a) + b.x * Math.sin(a);
            const dy = n.y * Math.cos(a) + b.y * Math.sin(a);
            const dz = n.z * Math.cos(a) + b.z * Math.sin(a);

            positions.push(
                c.x + dx * r * wob,
                c.y + dy * r * wob,
                c.z + dz * r * wob
            );

            normals.push(dx, dy, dz);

            uvs.push(j / radial * Math.max(1, r0 * 6), lengthSoFar * 0.55);
        }
    }

    for (let i = 0; i < segs; i++) {
        for (let j = 0; j < radial; j++) {

            const a = i * (radial + 1) + j;
            const b2 = a + radial + 1;

            index.push(a, b2, a + 1, b2, b2 + 1, a + 1);
        }
    }

    const geo = new THREE.BufferGeometry();

    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));

    geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));

    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));

    geo.setIndex(index);

    return geo;
}

// ------------------------------------------------------
// KEEP-OUT ZONE: no tree limb may ever enter the hostel.
// The hostel body is |x|,|z| < 15.25 (plus the porch on the
// east side).  Any limb point inside the zone (with a margin
// for the thickness of the branch) is pushed out to the
// nearest edge, so branches bend round the walls instead.
// ------------------------------------------------------
const KEEP = 17.4;          // hostel half-size + branch margin
const PORCH_X = 21.5;       // porch sticks out on the east side
const PORCH_Z = 8.5;

function pushOut(p) {
    if (Math.abs(p.x) < KEEP && Math.abs(p.z) < KEEP) {
        const dx = KEEP - Math.abs(p.x);
        const dz = KEEP - Math.abs(p.z);
        if (dx < dz) p.x = Math.sign(p.x || 1) * KEEP;
        else p.z = Math.sign(p.z || 1) * KEEP;
    }
    if (p.x > 0 && p.x < PORCH_X && Math.abs(p.z) < PORCH_Z) {
        const dxp = PORCH_X - p.x;
        const dzp = PORCH_Z - Math.abs(p.z);
        if (dxp < dzp) p.x = PORCH_X;
        else p.z = Math.sign(p.z || 1) * PORCH_Z;
    }
    return p;
}

function addLimb(R, pts, r0, r1, radial, flare, rng) {

    for (const q of pts) pushOut(q);
const mesh = new THREE.Mesh(
        tubeGeometry(pts, r0, r1, radial, flare, rng), E().bark
    );

    R.group.add(mesh);

    R.merge.push(mesh);
}

function leafCluster(R, pos, size) {

    const e = E();

    const yaw = Math.random() * 3;

    R._m(U.pln, e.leaves, size, size, 1, pos.x, pos.y, pos.z, { ry: yaw, rx: (Math.random() - 0.5) * 0.7 });

    R._m(U.pln, e.leaves, size, size, 1, pos.x, pos.y, pos.z, { ry: yaw + 1.5, rx: (Math.random() - 0.5) * 0.7 });
}

function hangMoss(R, pos, len) {

    const e = E();

    R._m(U.pln, e.moss, 0.5, len, 1, pos.x, pos.y - len / 2, pos.z, { ry: Math.random() * 3 });
}

// a crooked branch that splits into smaller ones
function grow(R, origin, dir, len, r, depth, rng, detail) {

    // 3-4 points that bend and droop a little
    const pts = [origin.clone()];

    let p = origin.clone();

    let d = dir.clone();

    const steps = 3;

    for (let i = 0; i < steps; i++) {

        d.x += (rng() - 0.5) * 0.55;
        d.z += (rng() - 0.5) * 0.55;
        d.y += (rng() - 0.5) * 0.3 - 0.07 * (3 - depth);

        d.normalize();

        p = pushOut(p.clone().addScaledVector(d, len / steps));

        pts.push(p);
    }

    const tip = depth > 0 ? r * 0.5 : r * 0.12;

    addLimb(R, pts, r, tip, detail > 1 ? 6 : 4, 0, rng);

    if (depth <= 0) {

        // a few dry leaves still clinging to the twig ends
        if (detail > 1 && rng() < 0.28) leafCluster(R, p, 0.32 + rng() * 0.2);

        return;
    }

    const kids = depth > 1 ? 2 + Math.floor(rng() * 2) : 2;

    for (let k = 0; k < kids; k++) {

        const t = 0.45 + rng() * 0.5;

        const at = pts[Math.min(pts.length - 1, Math.floor(t * (pts.length - 1)) + 1)];

        const nd = dir.clone();

        nd.x += (rng() - 0.5) * 1.5;
        nd.z += (rng() - 0.5) * 1.5;
        nd.y += (rng() - 0.25) * 0.6;

        nd.normalize();

        grow(R, at, nd, len * (0.55 + rng() * 0.2), r * 0.52, depth - 1, rng, detail);
    }

    // hanging moss from thicker branches
    if (detail > 1 && depth >= 2 && rng() < 0.45) {

        hangMoss(R, pts[2], 0.6 + rng() * 0.8);
    }
}

// one tree.  detail: 2 = full (in the yard), 1 = lighter (forest)
function deadTree(R, x, z, rng, scale, collide, detail) {

    detail = detail || 2;

    const e = E();

    const h = (5.5 + rng() * 4.0) * scale;

    const r = (0.34 + rng() * 0.2) * scale;

    // --- flared roots creeping over the ground ---
    const roots = detail > 1 ? 7 : 4;

    for (let i = 0; i < roots; i++) {

        const a = (i / roots) * 6.28 + rng() * 0.6;

        const len = (1.3 + rng() * 1.4) * scale;

        const pts = [
            new THREE.Vector3(x + Math.cos(a) * 0.1, 0.55 * scale, z + Math.sin(a) * 0.1),
            new THREE.Vector3(x + Math.cos(a) * len * 0.35, 0.18 * scale, z + Math.sin(a) * len * 0.35),
            new THREE.Vector3(x + Math.cos(a + 0.2) * len * 0.7, 0.04, z + Math.sin(a + 0.2) * len * 0.7),
            new THREE.Vector3(x + Math.cos(a + 0.3) * len, -0.08, z + Math.sin(a + 0.3) * len)
        ];

        addLimb(R, pts, r * 0.55, r * 0.07, 5, 0, rng);
    }

    // moss clumps between the roots
    if (detail > 1) {

        for (let i = 0; i < 4; i++) {

            const a = rng() * 6.28;

            R._m(
                U.sph, e.mossClump, 0.5 + rng() * 0.4, 0.22, 0.5 + rng() * 0.4,
                x + Math.cos(a) * r * 1.3, 0.08, z + Math.sin(a) * r * 1.3
            );
        }
    }

    // --- the trunk: bent, tapering, flared at the bottom ---
    const lean = new THREE.Vector3((rng() - 0.5) * 0.5, 0, (rng() - 0.5) * 0.5);

    const trunk = [];

    for (let i = 0; i <= 5; i++) {

        const t = i / 5;

        trunk.push(new THREE.Vector3(
            x + lean.x * h * t * t + Math.sin(t * 5 + x) * 0.18,
            h * t - 0.15,
            z + lean.z * h * t * t + Math.cos(t * 4 + z) * 0.18
        ));
    }

    addLimb(R, trunk, r, r * 0.16, detail > 1 ? 9 : 6, 1.5, rng);

    // a dark hollow knot on the trunk
    if (detail > 99 && rng() < 0.8) {   // (v23: no dark hole on the trunks)

        const ky = h * (0.12 + rng() * 0.18);

        const a = rng() * 6.28;

        const kx = x + Math.cos(a) * (r * 1.02);
        const kz = z + Math.sin(a) * (r * 1.02);

        R._m(
            U.sph, M().dark, 0.3, 0.46, 0.14,
            kx, ky, kz, { ry: -a + Math.PI / 2 }
        );
    }

    // --- main branches ---
    const nb = detail > 1 ? 6 + Math.floor(rng() * 3) : 4 + Math.floor(rng() * 2);

    for (let i = 0; i < nb; i++) {

        const t = 0.38 + (i / nb) * 0.58;

        const idx = Math.min(trunk.length - 1, Math.floor(t * (trunk.length - 1)) + 1);

        const a = rng() * 6.28 + i * 2.4;

        const dir = new THREE.Vector3(
            Math.cos(a) * 0.85, 0.3 + rng() * 0.75, Math.sin(a) * 0.85
        ).normalize();

        grow(
            R, trunk[idx], dir, (1.9 + rng() * 1.6) * scale,
            r * (0.34 - t * 0.12), detail > 1 ? 3 : 2, rng, detail
        );
    }

    // the broken top
    grow(R, trunk[trunk.length - 1], new THREE.Vector3(rng() - 0.5, 1, rng() - 0.5).normalize(),
        1.3 * scale, r * 0.16, 1, rng, detail);

    // fallen leaves round the base
    if (detail > 1) {

        for (let i = 0; i < 6; i++) {

            const a = rng() * 6.28;

            const d2 = 0.8 + rng() * 2.2;

            R._m(
                U.pln, e.leaves, 0.6, 0.6, 1,
                x + Math.cos(a) * d2, 0.02, z + Math.sin(a) * d2,
                { rx: -Math.PI / 2, rz: rng() * 6 }
            );
        }
    }

    if (collide) {
        R.collider(0.7, 3, 0.7, x, 0, z);
    }
}

// a fallen log lying in the grass
function fallenLog(R, x, z, rng) {

    const a = rng() * 3;

    const len = 3.2 + rng() * 2;

    const dx = Math.cos(a) * len / 2;
    const dz = Math.sin(a) * len / 2;

    const pts = [
        new THREE.Vector3(x - dx, 0.3, z - dz),
        new THREE.Vector3(x - dx * 0.3, 0.34, z - dz * 0.3 + 0.1),
        new THREE.Vector3(x + dx * 0.4, 0.3, z + dz * 0.4),
        new THREE.Vector3(x + dx, 0.26, z + dz)
    ];

    addLimb(R, pts, 0.34, 0.26, 8, 0, rng);

    R.collider(Math.abs(dx) * 2 + 0.5, 0.7, Math.abs(dz) * 2 + 0.5, x, 0, z);
}

function stump(R, x, z, rng) {

    const e = E();

    const pts = [
        new THREE.Vector3(x, -0.05, z),
        new THREE.Vector3(x + 0.04, 0.35, z),
        new THREE.Vector3(x - 0.03, 0.75 + rng() * 0.3, z + 0.03)
    ];

    addLimb(R, pts, 0.42, 0.34, 9, 0.9, rng);

    R._m(U.cyl, e.soil, 0.62, 0.05, 0.62, x - 0.03, 0.9, z + 0.03);

    R.collider(0.9, 1.0, 0.9, x, 0, z);
}

function gravestone(R, x, z, rng, cross) {

    const e = E();

const yaw = 0;      // (v24) tidy graveyard: every stone stands straight, in line
    const tilt = 0;

    // mound of fresh soil
R.box(e.soil, 1.0, 0.14, 2.0, x, 0, z + 1.0);

    // the stone / cross is solid
    R.collider(0.7, 1.3, 0.45, x, 0, z);

    if (cross) {

        R.box(e.stone, 0.12, 1.2, 0.12, x, 0, z, { ry: yaw, rz: tilt });

        R.box(e.stone, 0.6, 0.12, 0.12, x, 0.8, z, { ry: yaw, rz: tilt });
    }
    else {

R.box(e.stone, 0.6, 1.0, 0.14, x, 0, z, { ry: yaw, rz: tilt });
        R.cyl(e.stone, 0.6, 0.14, x, 0.93, z, { rx: Math.PI / 2, ry: yaw });
    }
}


// ======================================================
// FACADE  (cornices, plinth, quoins, sills, shutters, ivy, pipes)
// ======================================================

function buildFacade(R, rng) {

    const e = E();

    const m = M();

    const S = 15.25;                   // outer face of the walls

    // (v32) the new details use their OWN random stream, so the shared rng keeps its sequence:
    // the shutters and the hand prints stay exactly where they were
    const dr = mulberry32(32032);

    // charcoal stone plinth (the foundation) round the bottom
    tbox(R, e.stone, 30.9, 0.9, 0.5, 0, 0, -S - DZ - 0.1);

    tbox(R, e.stone, 30.9, 0.9, 0.5, 0, 0, S + DZ + 0.1);

    tbox(R, e.stone, 0.5, 0.9, 30.9 + 2 * DZ, -S - 0.1, 0, 0);

    tbox(R, e.stone, 0.5, 0.9, 14.5 + DZ, S + 0.1, 0, -8.2 - DZ / 2);

    tbox(R, e.stone, 0.5, 0.9, 14.5 + DZ, S + 0.1, 0, 8.2 + DZ / 2);

    // weathered maroon cornice bands between the floors and under the roof
    for (const y of [3.78, 7.78, 11.78]) {

        tbox(R, e.band, 31.0, 0.26, 0.45, 0, y, -S - DZ - 0.07);

        tbox(R, e.band, 31.0, 0.26, 0.45, 0, y, S + DZ + 0.07);
        if (y > 11) { tbox(R, e.band, 0.45, 0.26, 26.3 + DZ, -S - 0.07, y, -2.35 - DZ / 2); tbox(R, e.band, 0.45, 0.26, 2.3 + DZ, -S - 0.07, y, 14.35 + DZ / 2); }
        else tbox(R, e.band, 0.45, 0.26, 31.0 + 2 * DZ, -S - 0.07, y, 0);
        tbox(R, e.band, 0.45, 0.26, 31.0 + 2 * DZ, S + 0.07, y, 0);
    }

    // corner stones (maroon quoins)
    for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {

            const qz = sz < 0 ? -(S + DZ - 0.05) : S + DZ - 0.05;
            tbox(R, e.band, 0.9, 13.4, 0.9, sx * (S - 0.05), 0, qz);
            tbox(R, e.band, 1.1, 0.3, 1.1, sx * (S - 0.05), 13.4, qz);
        }
    }

    // roof edge: capped parapet (maroon coping), brick chimneys, lightning rod
    tbox(R, e.band, 31.0, 0.2, 0.7, 0, 13.2, -S - DZ + 0.2);

    tbox(R, e.band, 31.0, 0.2, 0.7, 0, 13.2, S + DZ - 0.2);

// (v24) the west cap is cut where the back-stairs gate stands (z 10.8 .. 13.2): nothing runs through the gate
    tbox(R, e.band, 0.7, 0.2, 26.3 + DZ, -S + 0.2, 13.2, -2.35 - DZ / 2);
    tbox(R, e.band, 0.7, 0.2, 2.3 + DZ, -S + 0.2, 13.2, 14.35 + DZ / 2);

    tbox(R, e.band, 0.7, 0.2, 31.0 + 2 * DZ, S - 0.2, 13.2, 0);

    for (const [cx, cz] of [[-8.5, 12.5], [9.5, -12.5]]) {

        tbox(R, e.brick, 1.1, 3.2, 1.1, cx, 12.0, cz, 1.2);

        R.box(e.band, 1.4, 0.25, 1.4, cx, 15.2, cz);

        R.collider(1.1, 3.2, 1.1, cx, 12.0, cz);
    }

    R.cyl(e.blackIron, 0.05, 3.0, 11.5, 12.0, 11.5 + DZ);       // (v54) lightning rod: was over the garden

    // windows: sill, head stone, crooked shutters  (+ v32: dark wooden frame, rusty grill, maroon border, a lit pane here and there)
    const wx = [-11.6, -4.6, 4.6, 11.6];

    // the few windows where a lamp is lit behind the curtains (very faint amber)
    const LIT = new Set(["4|-1|11.6", "8|1|11.6", "0|1|4.6", "8|-1|-4.6", "4|1|-11.6"]);

    for (const fy of [0, 4, 8]) {
        for (const side of [-1, 1]) {
            for (const x of wx) {

                const z = side < 0 ? -(S + DZ) : S + DZ;

                // (v23) the window with its sill and shutters is SOLID from outside: you cannot walk into it
                if (fy === 0) R.collider(3.0, 3.0, 0.9, x, 0, z + side * 0.3);
                // maroon sill + head
                R.box(e.band, 2.1, 0.14, 0.45, x, fy + 0.9, z + side * 0.08);

                R.box(e.band, 2.1, 0.22, 0.4, x, fy + 2.8, z + side * 0.05);

                // (v32) maroon painted border down both sides of the opening (it joins the sill and the head)
                for (const s of [-1, 1]) R.box(e.band, 0.13, 1.76, 0.1, x + s * 0.99, fy + 1.04, z + side * 0.05);

                // (v32) aged dark wooden frame: two jambs, a top rail, a mullion and a transom
                for (const s of [-1, 1]) R.box(e.wood, 0.1, 1.84, 0.09, x + s * 0.85, fy + 0.98, z + side * 0.045);

                R.box(e.wood, 1.8, 0.08, 0.09, x, fy + 2.72, z + side * 0.045);

                R.box(e.wood, 0.06, 1.76, 0.06, x, fy + 1.02, z - side * 0.08);

                R.box(e.wood, 1.62, 0.06, 0.06, x, fy + 1.87, z - side * 0.08);

                // (v32) rusty iron grill just outside the glass: upright bars, two flat cross bars (a bar bent or gone here and there)
                for (let b = -2; b <= 2; b++) {

                    const r = dr();

                    if (r < 0.06) continue;

                    R.cyl(
                        e.grill, 0.03, 1.78, x + b * 0.3 + (r > 0.94 ? 0.05 : 0), fy + 1.01, z - side * 0.03,
                        r > 0.94 ? { rz: (dr() - 0.5) * 0.12 } : undefined
                    );
                }

                R.box(e.grill, 1.62, 0.035, 0.035, x, fy + 1.45, z - side * 0.03);

                R.box(e.grill, 1.62, 0.035, 0.035, x, fy + 2.35, z - side * 0.03);

                // (v32) a very faint lamp glow behind the glass: a pane that only shows from OUTSIDE
                if (LIT.has(fy + "|" + side + "|" + x)) {

                    const gm = new THREE.MeshBasicMaterial({
                        map: discTex() || null, color: new THREE.Color(PAL.amber), transparent: true,
                        opacity: 0.2, depthWrite: false
                    });

                    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.76), gm);

                    pane.position.set(x, fy + 1.9, z - side * 0.2);

                    pane.rotation.y = side > 0 ? 0 : Math.PI;      // faces outwards only

                    R.group.add(pane);

                    NIGHT.windows.push({ mat: gm, base: 0.16 + dr() * 0.08, ph: dr() * 6.28, flick: dr() < 0.4 });
                }

                // shutters hang open at odd angles, some are missing
                for (const s of [-1, 1]) {

                    if (rng() < 0.22) continue;

                    const open = 0.5 + rng() * 1.0;

                    const hang = (rng() - 0.5) * 0.18;

                    const px = x + s * 0.95;

                    R.box(
                        e.wood, 0.8, 1.9, 0.05,
                        px + s * 0.4 * Math.cos(open),
                        fy + 0.95,
                        z + side * (0.1 + 0.4 * Math.sin(open)),
                        { ry: -s * side * open, rz: hang }
                    );
                }
            }
        }
    }

    // down-pipes on the corners
    for (const [px, pz] of [[-S - 0.2, -8], [S + 0.2, 8], [-8, S + DZ + 0.2], [8, -S - DZ - 0.2]]) {

        R.cyl(e.rust, 0.14, 12.6, px, 0, pz);

        for (let y = 1; y < 12; y += 3) {
            R.box(e.rust, 0.22, 0.05, 0.22, px, y, pz);
        }
    }

    // dead vines creeping up the walls
    const ivyPlace = [
        [-S - 0.04, 6, -6, 3.4, 6.5, -Math.PI / 2],
        [-S - 0.04, 5, 8, 3.0, 8.5, -Math.PI / 2],
        [S + 0.04, 7, -9, 3.4, 7.5, Math.PI / 2],
        [-6, 6, S + DZ + 0.04, 3.6, 7.5, 0],
        [7, 5, S + DZ + 0.04, 3.2, 8.5, 0],
        [-8, 6, -S - DZ - 0.04, 3.4, 7.5, Math.PI],
        [6, 5.5, -S - DZ - 0.04, 3.8, 8.5, Math.PI],
        [13, 5, S + DZ + 0.04, 2.6, 7.0, 0]
    ];

    for (const [ix, iy, iz, iw, ih, iry] of ivyPlace) {

        R.pln(e.ivy, iw, ih, ix, iy, iz, { ry: iry });
    }

    // cracks in the plaster and hand prints on the outside
    for (let i = 0; i < 5; i++) {

        R.pln(
            m.hand, 0.3, 0.3,
            -9 + rng() * 6, 1.0 + rng() * 1.2, S + DZ + 0.02,
            { rz: (rng() - 0.5) * 0.6 }
        );
    }

    // web high up under the cornices
    placeWeb(R, -14.9, 11.2, -14.9, 2.2, Math.PI / 4);
}


// ======================================================
// ENTRANCE PORCH  (columns, roof, gable, lanterns)
// ======================================================

function buildPorch(R, rng) {

    const e = E();

    const m = M();

    // porch slab
    R.box(e.stone, 3.6, 0.03, 5.0, 16.9, 0, 0);

    // two steps up to the door (visual)
    R.box(e.stone, 0.5, 0.03, 3.0, 18.95, 0, 0);

    // columns
    for (const cz of [-2.1, 2.1]) {

        // plastered shaft with a maroon base and capital
        R.cyl(getFacadeMaterial(), 0.55, 3.67, 18.2, 0.03, cz);

        R.cyl(e.band, 0.75, 0.2, 18.2, 0.03, cz);

        R.cyl(e.band, 0.75, 0.2, 18.2, 3.5, cz);

        R.collider(0.6, 3.6, 0.6, 18.2, 0, cz);
    }

    // porch roof slab
    R.box(e.band, 3.7, 0.3, 5.4, 16.9, 3.7, 0);

    // gable (triangle) above the roof slab, facing east
    const shape = new THREE.Shape();

    shape.moveTo(-2.7, 0);
    shape.lineTo(2.7, 0);
    shape.lineTo(0, 1.5);
    shape.lineTo(-2.7, 0);

    const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.35, bevelEnabled: false
    });

    // (v32) the gable is plastered like the wall (the texture is scaled to match) with maroon raking boards on both slopes
    const guv = geo.attributes.uv;

    for (let i = 0; i < guv.count; i++) guv.setXY(i, guv.getX(i) * 0.4, guv.getY(i) * 0.4);

    const gable = new THREE.Mesh(geo, getFacadeMaterial());

    gable.rotation.y = Math.PI / 2;

    gable.position.set(18.5, 4.0, 0);

    R.group.add(gable);

    R.merge.push(gable);

    const rake = Math.atan2(1.5, 2.7), rakeLen = Math.hypot(2.7, 1.5) + 0.25;

    for (const sgn of [-1, 1]) R.box(e.band, 0.5, 0.14, rakeLen, 18.675, 4.74, sgn * 1.35, { rx: sgn * rake });

    // stone surround of the front door
    R.box(e.band, 0.3, 3.2, 0.3, 15.35, 0, -1.0);

    R.box(e.band, 0.3, 3.2, 0.3, 15.35, 0, 1.0);

    R.box(e.band, 0.35, 0.3, 2.4, 15.35, 3.1, 0);

    // (v32) a dark wooden head beam over the door
    R.box(e.wood, 0.14, 0.12, 1.9, 15.3, 3.0, 0);

    // (a plain stone lintel: nothing is mounted over the door)

    // porch lanterns (flicker)
    for (const [lz, dead] of [[-2.1, false], [2.1, true]]) {

        R.box(e.blackIron, 0.3, 0.4, 0.3, 17.85, 2.7, lz);

        bulb(R, 17.85, lz, dead, "Y", {
            y: 2.9, top: 3.1, color: 0xE6B36A, light: 0xD69A45
        });
    }

    // old hanging sign swinging in the wind
    const swing = new THREE.Group();

    swing.position.set(17.0, 3.65, 0);

    const sg = plateTex("HAVEN HOSTEL");

    const board = new THREE.Mesh(
        U.pln,
        new THREE.MeshStandardMaterial({
            map: sg || null, color: sg ? 0xffffff : 0x1d2a22,
            side: THREE.DoubleSide, roughness: 0.8
        })
    );

    board.scale.set(1.8, 0.62, 1);

    board.position.set(0, -0.6, 0);

    board.rotation.y = Math.PI / 2;

    swing.add(board);

    for (const dz of [-0.8, 0.8]) {

        const ch = new THREE.Mesh(U.box, e.blackIron);

        ch.scale.set(0.02, 0.3, 0.02);

        ch.position.set(0, -0.15, dz);

        swing.add(ch);
    }

    R.group.add(swing);

    anim.swings.push({ g: swing, speed: 1.1, phase: 0, amp: 0.1 });
}


// ======================================================
// COMPOUND WALL + GATE
// ======================================================

const WALL = 27;              // half-size of the compound
// (v55) the building is 2 x DZ longer, so the compound wall is too: z -WALL_S .. WALL_S (the gate stays at x 27)
const WALL_S = 27 + DZ;
const WALL_N = -WALL_S;

const WALL_H = 2.7;

const GATE_HALF = 1.9;        // half width of the gate opening

function wallSegment(R, x0, z0, x1, z1) {

    const e = E();

    const len = Math.hypot(x1 - x0, z1 - z0);

    const horiz = Math.abs(z1 - z0) < 0.01;

    const w = horiz ? len : 0.55;

    const d = horiz ? 0.55 : len;

    const g = new THREE.BoxGeometry(w, WALL_H, d);

    applyBoxUV(g, w, WALL_H, d, 2.5);

    const mesh = new THREE.Mesh(g, e.stone);

    mesh.position.set((x0 + x1) / 2, WALL_H / 2, (z0 + z1) / 2);

    R.group.add(mesh);

    R.cs.add(mesh);

    // iron spikes along the top
    const n = Math.floor(len / 0.4);

    for (let i = 0; i <= n; i++) {

        const t = i / n;

        const px = x0 + (x1 - x0) * t;

        const pz = z0 + (z1 - z0) * t;

        R._m(
            U.cone, e.blackIron, 0.09, 0.45, 0.09,
            px, WALL_H + 0.22, pz, {}
        );
    }

    R.box(e.blackIron, horiz ? len : 0.05, 0.05, horiz ? 0.05 : len,
        (x0 + x1) / 2, WALL_H + 0.1, (z0 + z1) / 2);
}

function buildCompound(R, rng) {

    const e = E();

    const m = M();

    const W = WALL;

    // four sides (east side is split for the gate)
    wallSegment(R, -W, WALL_N, W, WALL_N);

    // two short wing walls that run OUT from the gate pillars to frame the entrance
    // (the wall now has a proper gateway instead of just ending at the pillars)
// (v23: the two wing walls in front of the gate are removed)

    wallSegment(R, -W, WALL_S, W, WALL_S);

    wallSegment(R, -W, WALL_N, -W, WALL_S);

    wallSegment(R, W, WALL_N, W, -GATE_HALF - 0.6);

    wallSegment(R, W, GATE_HALF + 0.6, W, WALL_S);

    // stone pillars every 9 m
    for (let t = -W; t <= W; t += 9) {
        for (const [px, pz] of [[t, WALL_N], [t, WALL_S]]) {
            R.box(e.stone, 0.95, 3.4, 0.95, px, 0, pz);
            R.box(e.band, 1.15, 0.2, 1.15, px, 3.4, pz);
        }
    }
    // (v54) the long sides: a pillar every 9 m from the north corner to the south corner
    for (const t of [-27, -18, -9, 0, 9, 18, 27]) {
        R.box(e.stone, 0.95, 3.4, 0.95, -W, 0, t);
        R.box(e.band, 1.15, 0.2, 1.15, -W, 3.4, t);
        if (Math.abs(t) > 4) R.box(e.stone, 0.95, 3.4, 0.95, W, 0, t);
    }

    // rubble where the wall has crumbled
    for (const [rx, rz] of [[-14, WALL_S - 0.3], [10, WALL_N + 0.3], [-W + 0.3, 9], [W - 0.3, -15]]) {

        for (let i = 0; i < 9; i++) {

            R.box(
                e.stone, 0.2 + rng() * 0.4, 0.2 + rng() * 0.3, 0.2 + rng() * 0.4,
                rx + (rng() - 0.5) * 2.2, 0, rz + (rng() - 0.5) * 1.2,
                { ry: rng() * 6, rz: (rng() - 0.5) * 0.4 }
            );
        }
    }

    // dead vines on the wall (inside)
    for (const [vx, vz, vr] of [[-8, WALL_S - 0.32, Math.PI], [12, WALL_N + 0.32, 0], [-W + 0.32, -6, Math.PI / 2]]) {

        R.pln(e.ivy, 3.2, 2.6, vx, 1.4, vz, { ry: vr });
    }

    // crows on the wall
    for (let i = 0; i < 12; i++) {

        const side = Math.floor(rng() * 3);

        const u = rng();
        const t = side === 2 ? WALL_N + u * (WALL_S - WALL_N) : -W + u * 2 * W;
        const cx = side === 0 ? t : side === 1 ? t : -W;
        const cz = side === 0 ? WALL_N : side === 1 ? WALL_S : t;

R.sph(m.dark, 0.3, cx, WALL_H + 0.2, cz);          // (v23) the crow SITS on the wall top, not in the air
        R._m(U.cone, m.dark, 0.1, 0.22, 0.1, cx + 0.14, WALL_H + 0.24, cz, { rz: -1.57 });
    }
}

// the gate: two iron leaves you can open
function buildGate(R, rng) {

    const e = E();

    const m = M();

    const W = WALL;

    const GH = 3.0;                    // gate height

    // gate pillars with stone caps and lanterns
    for (const pz of [-GATE_HALF - 0.6, GATE_HALF + 0.6]) {

        R.box(e.stone, 1.2, 4.2, 1.2, W, 0, pz);

        R.box(e.stone, 1.5, 0.28, 1.5, W, 4.2, pz);

        R.collider(1.2, 4.2, 1.2, W, 0, pz);

        // a plain round stone cap on each pillar
        R.sph(e.stone, 0.5, W, 4.6, pz);

        // lantern bolted to the pillar
        R.box(e.blackIron, 0.3, 0.45, 0.3, W + 0.75, 2.6, pz);

        bulb(R, W + 0.75, pz, pz > 0, "Y", {
            y: 2.8, top: 3.1, color: 0xd8e8a8, light: 0xcfe0a0
        });
    }

    // iron arch over the gate, with a swinging sign
    R.box(e.blackIron, 0.2, 0.2, 2 * GATE_HALF + 1.2, W, 4.3, 0);

    const sg = plateTex("HAVEN HOSTEL");

    const swing = new THREE.Group();

    swing.position.set(W, 4.3, 0);

    const board = new THREE.Mesh(
        U.pln,
        new THREE.MeshStandardMaterial({
            map: sg || null, color: sg ? 0xffffff : 0x1d2a22,
            side: THREE.DoubleSide, roughness: 0.8
        })
    );

    board.scale.set(2.8, 0.9, 1);

    board.position.y = -0.98;

    board.rotation.y = Math.PI / 2;

    swing.add(board);

    // the sign hangs from the arch: 2 thick chains reach down to
    // an iron rail along the top of the board, and a rail below it
    for (const dz of [-1.2, 1.2]) {

        const ch = new THREE.Mesh(U.box, e.blackIron);

        ch.scale.set(0.06, 0.55, 0.06);

        ch.position.set(0, -0.27, dz);

        swing.add(ch);
    }

    for (const ry of [-0.53, -1.43]) {

        const rail = new THREE.Mesh(U.box, e.blackIron);

        rail.scale.set(0.07, 0.07, 2.95);

        rail.position.set(0, ry, 0);

        swing.add(rail);
    }

    R.group.add(swing);

    anim.swings.push({ g: swing, speed: 0.7, phase: 1.1, amp: 0.07 });

    // warning plate on the pillar
    const warn = plateTex("TURN BACK");

    if (warn) {

        // iron frame bolted flat onto the pillar, plate on top of it
        R.box(e.blackIron, 0.05, 0.44, 1.0, W + 0.625, 1.48, -GATE_HALF - 0.6);

        R.pln(
            new THREE.MeshStandardMaterial({ map: warn, roughness: 0.8 }),
            0.9, 0.34, W + 0.655, 1.7, -GATE_HALF - 0.6,
            { ry: Math.PI / 2, keep: true }
        );
    }

    // ---------------- the two gate leaves ----------------
    const leaves = [];

    for (const side of [-1, 1]) {

        // hinge on the pillar side
        const pivot = new THREE.Group();

        pivot.position.set(W, 0, side * GATE_HALF);

        R.group.add(pivot);

        const ldir = -side;                // leaf extends toward the centre

        // frame + bars
        const add = (mat, sx, sy, sz, px, py, pz, o) => {

            const mesh = new THREE.Mesh(
                o && o.cyl ? U.cyl : (o && o.cone ? U.cone : U.box), mat
            );

            mesh.scale.set(sx, sy, sz);

            mesh.position.set(px, py, pz);

            pivot.add(mesh);

            return mesh;
        };

        const lw = GATE_HALF;                // leaf width

        add(e.blackIron, 0.07, 0.1, lw, 0, 0.35, ldir * lw / 2);

        add(e.blackIron, 0.07, 0.1, lw, 0, GH - 0.35, ldir * lw / 2);

        add(e.blackIron, 0.07, 0.1, lw, 0, GH * 0.55, ldir * lw / 2);

        add(e.blackIron, 0.1, GH, 0.1, 0, GH / 2, ldir * 0.05);

        add(e.blackIron, 0.1, GH, 0.1, 0, GH / 2, ldir * (lw - 0.05));

        const nb = 9;

        for (let i = 1; i < nb; i++) {

            const pz = ldir * (lw * i / nb);

            add(e.blackIron, 0.045, GH - 0.3, 0.045, 0, GH / 2, pz);

            // spear tip
            add(e.blackIron, 0.1, 0.3, 0.1, 0, GH + 0.05, pz, { cone: true });
        }

        // ornamental ring in the middle
        const ring = new THREE.Mesh(
            new THREE.TorusGeometry(0.28, 0.025, 6, 16), e.blackIron
        );

        ring.rotation.y = Math.PI / 2;

        ring.position.set(0, GH * 0.7, ldir * lw / 2);

        pivot.add(ring);

        // rust and blood hand print on the bars
        const hp = new THREE.Mesh(U.pln, m.hand);

        hp.scale.set(0.35, 0.35, 1);

        hp.position.set(0.06, 1.3, ldir * lw * 0.6);

        hp.rotation.y = Math.PI / 2;

        pivot.add(hp);

        // invisible solid body so you cannot walk through a closed gate
        const body = new THREE.Mesh(U.box, m.dark);

        body.scale.set(0.12, GH, lw);

        body.position.set(0, GH / 2, ldir * lw / 2);

        body.visible = false;

        body.userData.pivot = pivot;

        pivot.add(body);

        R.cs.add(body);

        // invisible trigger (thicker than the body)
        const trig = new THREE.Mesh(
            U.box, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
        );

        trig.scale.set(0.5, GH - 0.4, lw);

        trig.position.set(0, GH / 2, ldir * lw / 2);

        trig.visible = false;

        pivot.add(trig);

        leaves.push({ pivot, trig, ldir });
    }

    // chain and padlock hanging on the left leaf
    {
        // ---- a small, real chain: thin links wound once round the bars where the two leaves
        // meet, held by a padlock.  Smash the gate and the LOCK BREAKS: the chain falls and the
        // broken lock lies on the ground.  It is wound on again when the gate locks behind you.
        const chainG = new THREE.Group();

        chainG.position.set(W, 0, 0);

        R.group.add(chainG);

        const linkGeo = new THREE.TorusGeometry(0.03, 0.007, 5, 10);

        const chainMat = new THREE.MeshStandardMaterial({ color: 0x55565a, roughness: 0.5, metalness: 0.85 });

        const rustMat = new THREE.MeshStandardMaterial({ color: 0x6a3a22, roughness: 0.9, metalness: 0.4 });

        const strand = (parent, y, x, z0, z1) => {

            const n = Math.round(Math.abs(z1 - z0) / 0.042);

            for (let i = 0; i <= n; i++) {

                const link = new THREE.Mesh(linkGeo, i % 4 === 0 ? rustMat : chainMat);

                link.position.set(x, y, z0 + (z1 - z0) * (i / n));

                link.scale.set(1, 0.7, 1);

                link.rotation.set(i % 2 ? Math.PI / 2 : 0, Math.PI / 2, 0);

                parent.add(link);
            }
        };

        // one turn round the bars: in front and behind
        strand(chainG, 1.3, 0.075, -0.4, 0.4);

        strand(chainG, 1.3, -0.075, -0.4, 0.4);

        for (const z of [-0.4, 0.4]) {

            const j = new THREE.Mesh(linkGeo, chainMat);

            j.position.set(0, 1.3, z);

            j.rotation.set(0, 0, Math.PI / 2);

            j.scale.set(2.4, 0.7, 1);

            chainG.add(j);
        }

        // a small padlock hangs from the chain
        const lockG = new THREE.Group();

        lockG.position.set(0.085, 1.24, 0);

        chainG.add(lockG);

        const brassMat = new THREE.MeshStandardMaterial({ color: 0x9a7a30, roughness: 0.4, metalness: 0.8 });

        const lockBody = new THREE.Mesh(U.box, brassMat);

        lockBody.scale.set(0.045, 0.07, 0.06);

        lockBody.position.set(0, -0.04, 0);

        lockG.add(lockBody);

        const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 5, 10, Math.PI), chainMat);

        shackle.position.set(0, 0, 0);

        lockG.add(shackle);

        // ---- after the gate is smashed: the broken lock and a few links on the ground
        const brokenG = new THREE.Group();

        brokenG.position.set(W + 0.35, 0, 0.3);

        R.group.add(brokenG);

        const bLock = new THREE.Mesh(U.box, brassMat);

        bLock.scale.set(0.045, 0.07, 0.06);

        bLock.position.set(0, 0.035, 0);

        bLock.rotation.set(0.2, 0.6, 0.5);

        brokenG.add(bLock);

        // the snapped shackle: only half of it is left, bent open
        const bShackle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 5, 10, Math.PI * 0.7), chainMat);

        bShackle.position.set(0.04, 0.02, 0.03);

        bShackle.rotation.set(1.2, 0.4, 0.9);

        brokenG.add(bShackle);

        for (let i = 0; i < 9; i++) {

            const link = new THREE.Mesh(linkGeo, i % 3 === 0 ? rustMat : chainMat);

            link.position.set(0.12 + i * 0.04 + Math.sin(i * 2.1) * 0.015, 0.012, -0.05 - Math.sin(i * 1.3) * 0.07);

            link.scale.set(1, 0.7, 1);

            link.rotation.set(i % 2 ? Math.PI / 2 : Math.PI / 2 + 0.3, i * 0.9, 0);

            brokenG.add(link);
        }

        // (the visibility is set below, once we know whether the gate has locked behind you)
        leaves.chainG = chainG;

        leaves.lockG = lockG;

        leaves.brokenG = brokenG;

        anim.swings.push({ g: lockG, speed: 1.1, phase: 0.4, amp: 0.04 });
    }

    // both leaves swing inward (toward the hostel, -x):
    // a leaf pointing +z opens with a negative angle, -z with a positive one
    const handles = leaves.map((lf) =>
        registerDoor(lf.pivot, 0, -lf.ldir * 1.7, false, "gate")
    );

    // (v44) ONE slow opening timeline for both leaves + the opening sound (gateopen.js)
    const gate = createGateOpening({ handles, audio, events, x: W, y: 1.5, z: 0 });

    // the ending: the gate opens by itself (slowly, with its sound) and stays open
    events.on("outro-open-gate", () => { if (!gate.open()) handles.forEach((hd) => hd.setOpen(true)); });

    let gateHits = 0;

    // ---- THE TRAP: you open the gate, walk in ... and it closes behind you.
    // Heaven Hostel stays locked until Ramu's story is over.
    const lockedIn = () => inventory.flag("gate_locked_in");

    frameHooks.push((t, dt) => {

        gate.tick(dt);

        // the chain: on while the gate is whole, off once smashed, wound on again when it locks you in
        if (leaves.chainG) leaves.chainG.visible = !inventory.flag("gate_broken") || (lockedIn() && !handles[0].isOpen);

        if (leaves.brokenG) leaves.brokenG.visible = inventory.flag("gate_broken");

        // (the trap waits until the slow opening is over)
        if (lockedIn() || !inventory.flag("gate_broken") || !handles[0].isOpen || gate.active) return;

        const p = getPlayer();

        // far enough inside that the swinging leaves cannot touch you
        if (!p || p.hidden || story.busy || p.pos.x > W - 2.0 || Math.abs(p.pos.z) > 6) return;

        inventory.setFlag("gate_locked_in");

        gateCinematic(p, handles, leaves);
    });

    const toggleAll = () => {

        // the chain and padlock: break them with the stone
        if (!inventory.flag("gate_broken")) {

            if (!inventory.has("gate_stone")) {

                audio.doorLocked();

                inventory.say("The gate is chained shut with a rusty padlock. Something heavy might break it.", 4);

                return;
            }

            gateHits++;

            if (gateHits < 3) {

                audio.lockHit(gateHits);

                inventory.say(gateHits === 1 ? "CLANG. The padlock dents." : "CLANG. The lock is bending...", 2.5);
            }
            else {

                audio.lockHit(3);

                gateHits = 0;

                inventory.remove("gate_stone");

                inventory.setFlag("gate_broken");

                inventory.say("The lock snaps. The chain slides to the ground.", 3.5);

                locks.refresh();

                story.refresh();
            }

            return;
        }

        if (lockedIn()) {

            audio.doorLocked();

            inventory.say("The gate will not move. The chain is wrapped tight.\nRamu is watching you.", 3.5);

            return;
        }

        // (v44) no new action while a leaf is still moving (opening, or swinging shut): it can never be restarted or jump back
        if (gate.moving()) return;

        const next = !handles[0].isOpen;

        if (next) {

            // the slow heavy opening: one timeline moves both leaves and plays the sound once
            if (gate.open()) events.emit("gate");
        }
        else handles.forEach((hd) => hd.setOpen(false));
    };

    leaves.forEach((lf) => {

        lf.trig.userData.getPrompt = () =>
            !inventory.flag("gate_broken")
                ? (inventory.has("gate_stone") ? "Press E - Smash the lock with the stone" : "Press E - The gate is chained shut")
                : lockedIn() ? "The gate is locked"
                : gate.moving() ? "The gate is moving ..."
                : "Press E - " + (handles[0].isOpen ? "Close" : "Open") + " the gate";

        lf.trig.userData.interact = toggleAll;

        if (R.interaction) R.interaction.add(lf.trig);
    });

    return handles;
}


// ======================================================
// GROUND, ROAD, FOREST, GRAVEYARD, PROPS
// ======================================================

let groundCover = null;

function buildGround(scene) {

    const e = E();

    const t = dirtGroundTex();

    if (t) t.repeat.set(160, 160);

    const groundMat = new THREE.MeshStandardMaterial({
        map: t || null,
        color: t ? 0xffffff : 0x1b1f15,
        roughness: 1,
        emissive: 0x0c0b09,
        emissiveMap: t || null,
        emissiveIntensity: 0.5
    });

    // the ground is made of strips with one rectangle left out (where the graveyard stairs are).
    // A cover with the very same ground texture fills the gap, so nobody can tell it is there
    // until the entrance is revealed (mystery.js).
    const quad = (x0, x1, z0, z1) => {

        const g = new THREE.BufferGeometry();

        g.setAttribute("position", new THREE.Float32BufferAttribute([x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1], 3));

        g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));

        const U = (x) => (x + 450) / 900, V = (z) => (450 - z) / 900;

        g.setAttribute("uv", new THREE.Float32BufferAttribute([U(x0), V(z0), U(x1), V(z0), U(x1), V(z1), U(x0), V(z1)], 2));

        g.setIndex([0, 2, 1, 0, 3, 2]);

        const m = new THREE.Mesh(g, groundMat);

        m.position.y = -0.04;

        scene.add(m);

        return m;
    };

    const H = ENTRANCE;

    quad(-450, H.x0, -450, 450);
        // (v55) the garden in the middle of the building is a pit: no ground plane over it
    const PT = { x0: VOID.x0, x1: VOID.x1, z0: VOID.z0, z1: VOID.z1 };
    quad(H.x1, PT.x0, -450, 450);
    quad(PT.x1, 450, -450, 450);
    quad(PT.x0, PT.x1, -450, PT.z0);
    quad(PT.x0, PT.x1, PT.z1, 450);
    quad(H.x0, H.x1, -450, H.z0);
    quad(H.x0, H.x1, H.z1, 450);

    groundCover = quad(H.x0, H.x1, H.z0, H.z1);

    // dirt road from the gate out into the forest
    const rt = roadTex();

    if (rt) {

        rt.wrapS = rt.wrapT = THREE.RepeatWrapping;

        rt.repeat.set(1, 14);
    }

    const road = new THREE.Mesh(
        new THREE.PlaneGeometry(6, 70),
        new THREE.MeshStandardMaterial({
            map: rt || null,
            color: rt ? 0xffffff : 0x2c2820,
            // (v32) damp road: a little sheen that mirrors the sky, the moon and the lamps
            roughness: 0.62,
            envMap: wetEnvTex() || null,
            envMapIntensity: 1.3,
            emissive: 0x0a0c10,
            emissiveMap: rt || null,
            emissiveIntensity: 0.45
        })
    );

    road.rotation.set(-Math.PI / 2, 0, Math.PI / 2);

    road.position.set(WALL + 35, -0.02, 0);

    scene.add(road);

    // road continues inside the gate up to the porch
    const inner = road.clone();

    inner.geometry = new THREE.PlaneGeometry(3.4, WALL - 18);

    inner.rotation.set(-Math.PI / 2, 0, Math.PI / 2);

    inner.position.set((WALL + 18) / 2 + 0.4, -0.015, 0);

    scene.add(inner);
}

function buildProps(R, rng) {

    const e = E();

    const m = M();

    // puddles on the road
    for (const [px, pz, s] of [[34, 1.2, 1.8], [41, -1.5, 2.4], [50, 1.0, 2.0], [23, -1.1, 1.5], [29.8, -0.9, 1.5], [24.8, 1.0, 1.3], [20.6, -1.1, 1.2]]) {

        R._m(U.pln, e.puddle, s, s * 0.6, 1, px, 0.012, pz, { rx: -Math.PI / 2 });
    }

    // (the wrecked van is gone: the road outside the gate is kept simple, see buildOutsideGate)

    // wooden warning sign by the road: a post with the board bolted flat
    // onto its road side (-x); the lettering sits right on the board
    R.box(e.wood, 0.14, 2.7, 0.14, 40, 0, -3.2);

    R.box(e.wood, 0.1, 0.75, 1.5, 39.9, 1.7, -3.2);

    // cross brace behind the board
    R.box(e.wood, 0.06, 0.08, 1.5, 40.04, 1.9, -3.2);

    // bolts through the board into the post
    R.box(e.blackIron, 0.03, 0.07, 0.07, 39.84, 1.72, -3.2);

    R.box(e.blackIron, 0.03, 0.07, 0.07, 39.84, 2.4, -3.2);

    const warn = textTex("TURN BACK", "#8a0b0b", 512, 192);

    if (warn) {

        R.pln(
            new THREE.MeshBasicMaterial({
                map: warn, transparent: true, depthWrite: false,
                polygonOffset: true, polygonOffsetFactor: -2
            }),
            1.4, 0.6, 39.84, 2.075, -3.2,
            { ry: -Math.PI / 2, keep: true }
        );
    }

    // roadside lamp that flickers (lights the start)
    R.cyl(e.blackIron, 0.12, 4.4, 36, 0, -3.0);

    R.box(e.blackIron, 0.5, 0.1, 0.5, 36, 4.4, -3.0);

    bulb(R, 36, -3.0, false, "Y", {
        y: 4.2, top: 4.4, color: 0xd8e8a8, light: 0xcfe0a0
    });

    // lamp post near the porch
    R.cyl(e.blackIron, 0.12, 4.2, 20.5, 0, -4.5);

    R.box(e.blackIron, 0.5, 0.1, 0.5, 20.5, 4.2, -4.5);

    bulb(R, 20.5, -4.5, false, "Y", {
        y: 4.05, top: 4.2, color: 0xd8e8a8, light: 0xcfe0a0
    });

    // old well
    {
        const wx = -10;
        const wz = -21 - DZ;      // (v55) the north wing moved north: the well is in the new north part of the yard

        R.cyl(e.stone, 1.6, 0.9, wx, 0, wz);

        R.cyl(m.dark, 1.15, 0.05, wx, 0.88, wz);

        for (const s of [-1, 1]) {
            R.box(e.wood, 0.1, 1.9, 0.1, wx + s * 0.8, 0.9, wz);
        }

        R.box(e.wood, 1.9, 0.1, 0.12, wx, 2.7, wz);

        R.cyl(e.wood, 0.1, 1.2, wx, 2.2, wz, { rz: Math.PI / 2 });

        R.collider(1.7, 2.8, 1.7, wx, 0, wz);
    }

    // swing hanging from a dead tree
    {
        const tx = 14;
        const tz = -21 - DZ;      // (v55) the swing too

        const sw = new THREE.Group();

        sw.position.set(tx, 3.4, tz);

        for (const dz of [-0.25, 0.25]) {

            const rope = new THREE.Mesh(U.box, e.wood);

            rope.scale.set(0.025, 2.4, 0.025);

            rope.position.set(0.10, -1.2, dz);

            sw.add(rope);
        }

        const seat = new THREE.Mesh(U.box, e.wood);

        seat.scale.set(0.46, 0.05, 0.7);
            seat.position.set(0.08, -2.4, 0);

        sw.add(seat);

        R.group.add(sw);

        const swingAnim = { g: sw, speed: 0.8, phase: 0.3, amp: 0.2 };

        anim.swings.push(swingAnim);

        // ---- the player can sit on the swing and swing (key C) ----
        const EYE_LOCAL = new THREE.Vector3(-0.17, -1.715, 0);
        // the boy (14 years old): hands on the ropes, arms, shirt, legs.
        // He sits facing +x - the direction the swing moves - so the
        // player looks STRAIGHT ahead along the swing, not at its side.
        const boyWrap = new THREE.Group();
        boyWrap.rotation.y = Math.PI / 2;
        boyWrap.position.set(-0.07, -0.05, 0);
        const boy = buildBoy();
        boyWrap.add(boy);
        sw.add(boyWrap);
        let prevEyeX = null;
        let legU = 0;

        let riding = false;

        let lastT = 0;

        const trig = new THREE.Mesh(
            U.box, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
        );

        trig.scale.set(0.9, 1.6, 1.1);

        trig.position.set(0, -1.9, 0);

        trig.visible = false;

        trig.userData.key = "C";

        sw.add(trig);

        if (R.interaction) R.interaction.add(trig);

        trig.userData.getPrompt = () =>
            riding ? "Press C - Get off the swing" : "Press C - Sit on the swing";

        trig.userData.interact = () => {

            const p = getPlayer();

            if (!p) return;

                        if (riding) {
                riding = false;
                boy.visible = false;
                p.exitHide();
                return;
            }

            // a free place to step off: in front of the swing
            let exit = null;

            for (const [ex, ez] of [
                [tx, tz + 1.7], [tx + 1.5, tz + 1.2], [tx - 1.5, tz + 1.2], [tx, tz + 2.6]
            ]) {

                const pt = new THREE.Vector3(ex, 1.7, ez);

                if (!exit) exit = pt;

                if (!p.collisionSystem.check(pt, p.playerRadius, p.playerHeight)) {

                    exit = pt;

                    break;
                }
            }

            sw.updateMatrixWorld(true);

            const eye = sw.localToWorld(EYE_LOCAL.clone());

                        riding = true;
            lastT = 0;
            boy.visible = true;
            prevEyeX = null;
            // yaw -PI/2 = facing +x (along the swing's motion); you may
            // look around, and look DOWN to see your hands and legs
            p.enterHide({
                pos: eye, yaw: -Math.PI / 2, pitch: 0, exit, rest: true,
                yawRange: 1.3, pitchMin: -0.25, pitchMax: 0.55
            });
        };

        // ---- the letter is sewn inside the seat (after Ramu's last wish) ----
        const sitHandler = trig.userData.interact;
        const sitPrompt = trig.userData.getPrompt;
        const letterTime = () => inventory.flag("wish_known") && !inventory.flag("letter_found");
        Object.defineProperty(trig.userData, "key", { get: () => (letterTime() ? "E" : "C"), configurable: true });
        trig.userData.getPrompt = () => letterTime() ? "Press E - Cut open the swing seat" : sitPrompt();
        trig.userData.interact = () => {
            if (!letterTime()) { sitHandler(); return; }
            if (!inventory.has("blade")) { inventory.say("The stitching is tight. You need something sharp.", 3); return; }
            audio.paper();
            story.findLetter();
        };

        // every frame: the swing swings harder while you ride, and the
        // camera moves with the seat
        swingAnim.onFrame = (t) => {

            const dt = Math.min(0.1, Math.max(0, t - lastT));

            lastT = t;

            const targetSpeed = riding ? 1.9 : 0.8;

            const targetAmp = riding ? 0.62 : 0.2;

            // change speed without a jump in the swing's phase
            const newSpeed = swingAnim.speed + (targetSpeed - swingAnim.speed) * Math.min(1, dt * 0.8);

            swingAnim.phase += t * (swingAnim.speed - newSpeed);

            swingAnim.speed = newSpeed;

            swingAnim.amp += (targetAmp - swingAnim.amp) * Math.min(1, dt * (riding ? 0.35 : 0.5));

            if (riding) {

                const p = getPlayer();

                if (!p || !p.hidden) {

                    riding = false;

                    return;
                }

                                sw.updateMatrixWorld(true);
                p.pos.copy(sw.localToWorld(EYE_LOCAL.clone()));
                // keep the camera exactly on the seat THIS frame
                p.camY = p.pos.y;
                p.camera.position.copy(p.pos);
                // legs kick out going forward and tuck going back
                if (prevEyeX !== null && dt > 0) {
                    const vx = (p.pos.x - prevEyeX) / dt;
                    const u = Math.max(-1, Math.min(1, vx / 2.6));
                    legU += (u - legU) * Math.min(1, dt * 10);
                    for (const sh of boy.userData.shins) {
                        sh.rotation.x = -0.32 - 0.75 * legU;
                    }
                }
                prevEyeX = p.pos.x;
            }
            else {
                boy.visible = false;
            }
        };

        // the tree the swing hangs from: thick trunk, a branch
        // reaching out over the swing, and a brace under the branch
        deadTree(R, tx, tz - 1.4, rng, 1.15, true, 2);

        // thick branch from the trunk out over the swing
        R.box(e.bark, 0.24, 0.24, 2.7, tx, 3.25, tz - 0.2);

        R.box(e.bark, 0.15, 0.15, 1.1, tx, 2.8, tz - 0.9, { rx: -0.75 });
    }

    // scarecrow in the garden
    {
        const sx = -21;
        const sz = 33;           // (v54) was at the south-west corner of the old yard: that is the building now

        R.box(e.wood, 0.1, 2.3, 0.1, sx, 0, sz);

        R.box(e.wood, 1.6, 0.08, 0.08, sx, 1.6, sz);

        R.box(m.cloth, 0.5, 0.9, 0.2, sx, 0.9, sz);

        R.sph(m.paper, 0.4, sx, 2.05, sz);

        R.sph(m.dark, 0.08, sx - 0.1, 2.1, sz - 0.18);

        R.sph(m.dark, 0.08, sx + 0.1, 2.1, sz - 0.18);

        R.cyl(m.dark, 0.6, 0.06, sx, 2.2, sz);

        R.cyl(m.dark, 0.28, 0.25, sx, 2.25, sz);

        R.collider(1.6, 2.4, 0.5, sx, 0, sz);
    }
}

// ======================================================
// THE OLD KITCHEN  -  a small separate hut in the south-east of the yard, inside the compound.
//   x 11..18, z 17.5..22.5.  The door is on the north side (facing the hostel).
//   Stove, gas cylinder, vessels, plates and utensils, shelves, a small table, water containers,
//   old supplies.  Abandoned: the roof sheet is bent, the door hangs off, things are dusty.
// ======================================================
function buildKitchen(R, rng) {

    const e = E();

    const X0 = 11, X1 = 18, Z0 = 17.5, Z1 = 22.5;

    const cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;

    const std = (c, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 1 }, extra || {}));

    const metal = std(0x7a7a78, { roughness: 0.55, metalness: 0.6 });
    const rustM = std(0x6a3a22, { roughness: 0.9, metalness: 0.3 });
    const soot = std(0x1c1a18);
    const blue = std(0x2a5a8a, { roughness: 0.7 });
    const clay = std(0x9a5a3a);
    const sack = std(0x8a7a58);
    const plate = std(0xd9d2bc, { roughness: 0.95 });           // plain, dull plates (nothing shiny)
    const gasRed = std(0x9a2a24, { roughness: 0.7, metalness: 0.2 });
    const logM = std(0x4a3626, { roughness: 1 });
    const logM2 = std(0x3a2a1c, { roughness: 1 });
    const shingle = std(0x3e3128, { roughness: 1 });
    const shingle2 = std(0x2e241c, { roughness: 1 });
    const cabinet = std(0x44575a, { roughness: 0.9 });
    const cabinet2 = std(0x364648, { roughness: 0.9 });
    const top = std(0x5c5448, { roughness: 0.9 });
    const tileA = std(0x9a9a8a, { roughness: 0.95 }), tileB = std(0x2c3b42, { roughness: 0.95 });
    const soil = std(0x2a2218);
    const cloth = std(0x7a5a4a, { roughness: 1, side: THREE.DoubleSide });

    // ---- floor: an old chequered tile floor, cracked, with grass and soil coming up through it ----
    const T = 0.5;

    for (let ix = 0; ix < Math.round((X1 - X0) / T); ix++) {

        for (let iz = 0; iz < Math.round((Z1 - Z0) / T); iz++) {

            const tx0 = X0 + ix * T + T / 2, tz0 = Z0 + iz * T + T / 2;

            if (rng() < 0.3) R.box(soil, T, 0.03, T, tx0, 0, tz0);                    // the tile is gone: bare earth
            else R.box((ix + iz) % 2 ? tileA : tileB, T - 0.012, 0.03, T - 0.012, tx0, 0, tz0);
        }
    }

    // ---- walls: real log-cabin walls (horizontal logs); the colliders stay as they were ----
    const wall = (w, h, d, x, y, z) => { R.collider(w, h, d, x, y, z); };

    const LOG = 0.32;

    const logsX = (xa, xb, z, yc, m) => R.cyl(m, LOG, xb - xa + 0.02, (xa + xb) / 2, yc - (xb - xa + 0.02) / 2, z, { rz: Math.PI / 2 });

    const logsZ = (za, zb, x, yc, m) => R.cyl(m, LOG, zb - za + 0.02, x, yc - (zb - za + 0.02) / 2, (za + zb) / 2, { rx: Math.PI / 2 });

    for (let r = 0; r < 8; r++) {

        const yc = 0.16 + r * LOG, m = r % 2 ? logM : logM2;

        // north wall (door gap 13.9 .. 15.1, up to y 2.1)
        if (yc < 2.15) { logsX(X0, 13.9, Z0, yc, m); logsX(15.1, X1, Z0, yc, m); } else logsX(X0, X1, Z0, yc, m);

        // south wall (window gap 13.8 .. 15.2, y 1.0 .. 2.0)
        if (yc > 0.85 && yc < 2.15) { logsX(X0, 13.8, Z1, yc, m); logsX(15.2, X1, Z1, yc, m); } else logsX(X0, X1, Z1, yc, m);

        logsZ(Z0, Z1, X0, yc, m);

        logsZ(Z0, Z1, X1, yc, m);
    }

    wall(13.9 - X0, 2.6, 0.3, (X0 + 13.9) / 2, 0, Z0);
    wall(X1 - 15.1, 2.6, 0.3, (15.1 + X1) / 2, 0, Z0);
    wall(13.8 - X0, 2.6, 0.3, (X0 + 13.8) / 2, 0, Z1);
    wall(X1 - 15.2, 2.6, 0.3, (15.2 + X1) / 2, 0, Z1);
    R.collider(1.4, 1.0, 0.3, 14.5, 0, Z1);
    wall(0.3, 2.6, Z1 - Z0 + 0.3, X0, 0, cz);
    wall(0.3, 2.6, Z1 - Z0 + 0.3, X1, 0, cz);

    // window frame, bars and a torn curtain
    R.box(e.wood, 1.5, 0.06, 0.2, 14.5, 0.97, Z1 - 0.05);
    R.box(e.wood, 1.5, 0.06, 0.2, 14.5, 2.0, Z1 - 0.05);
    for (let i = 0; i < 4; i++) R.box(e.blackIron, 0.03, 1.0, 0.03, 14.0 + i * 0.33, 1.0, Z1 - 0.12);
    R.box(cloth, 0.5, 0.85, 0.02, 14.15, 1.1, Z1 - 0.2, { rz: 0.04 });
    R.box(cloth, 0.4, 0.7, 0.02, 14.85, 1.2, Z1 - 0.2, { rz: -0.05 });

    // ---- a real pitched roof: wooden shingles in rows, a ridge beam, gable ends in planks ----
    const rise = 1.05, run = (Z1 - Z0) / 2 + 0.35, ang = Math.atan2(rise, run), slen = Math.hypot(rise, run);

    for (const side of [-1, 1]) {

        const zc = cz + side * run / 2, yc = 2.62 + rise / 2 + 0.05;

        R.box(shingle, 7.7, 0.07, slen, cx, yc - 0.035, zc, { rx: side * ang });

        for (let k = 0; k < 7; k++) {

            const f = (k + 0.5) / 7, zz = cz + side * (run * (1 - f) + 0.0), yy = 2.62 + 0.05 + rise * f + 0.05;

            R.box(k % 2 ? shingle2 : shingle, 7.76, 0.05, 0.42, cx, yy, cz + side * run * (1 - f), { rx: side * ang });
        }
    }

    R.box(e.wood, 7.9, 0.14, 0.18, cx, 2.62 + rise + 0.07, cz);                                // ridge beam

    for (let i = 0; i < 4; i++) R.box(e.wood, 7.5, 0.12, 0.14, cx, 2.55, Z0 + 0.3 + i * 1.5);   // rafter beams under it

    for (const gx of [X0, X1]) {

        for (const [w, yb] of [[4.6, 2.6], [3.3, 2.9], [2.0, 3.2], [0.8, 3.5]]) R.box(logM2, 0.28, 0.32, w, gx, yb, cz);
    }

    // a chimney over the stove
    R.box(e.stone, 0.8, 1.5, 0.8, X0 + 0.8, 3.0, cz);

    // the door: hangs off one hinge
// (v24: the kitchen door is a real hinged door: see buildKitchenExtras)

    // ---- the stove (clay chulha, two burners) on the west wall ----
    const sx = X0 + 0.7, sz = cz;

    R.box(clay, 0.9, 0.7, 1.4, sx, 0, sz);
    R.collider(0.95, 0.9, 1.45, sx, 0, sz);
    for (const dz of [-0.35, 0.35]) R.cyl(soot, 0.34, 0.03, sx, 0.7, sz + dz);
    R.cyl(metal, 0.46, 0.28, sx, 0.7, sz - 0.35);
    R.cyl(metal, 0.42, 0.03, sx, 0.98, sz - 0.35);
    R.cyl(rustM, 0.4, 0.12, sx, 0.7, sz + 0.35);

    for (let i = 0; i < 6; i++) R.cyl(e.wood, 0.1, 0.9, X0 + 0.5 + (i % 3) * 0.14, 0.1 + Math.floor(i / 3) * 0.14, Z1 - 1.0 + (i % 2) * 0.1, { rx: Math.PI / 2 });
    R.collider(0.5, 0.4, 0.95, X0 + 0.6, 0, Z1 - 0.7);

    // ---- gas cylinders in the north-west corner ----
    R.cyl(gasRed, 0.32, 0.8, X0 + 0.5, 0, Z0 + 0.55);
    R.cyl(metal, 0.12, 0.1, X0 + 0.5, 0.8, Z0 + 0.55);
    R.cyl(gasRed, 0.3, 0.7, X0 + 0.95, 0, Z0 + 0.5);
    R.collider(0.9, 0.9, 0.5, X0 + 0.72, 0, Z0 + 0.55);

    // ---- a proper kitchen counter along the south wall: base cabinets, doors, worktop, sink, hanging wall cupboards ----
    for (const [bx, bw] of [[12.2, 1.9], [16.5, 1.9]]) {

        R.box(cabinet, bw, 0.86, 0.55, bx, 0, Z1 - 0.4);

        for (let i = 0; i < 2; i++) {

            const dx = bx - bw / 4 + i * bw / 2;

            R.box(cabinet2, bw / 2 - 0.08, 0.7, 0.03, dx, 0.08, Z1 - 0.11, { ry: i ? 0.0 : 0.0 });

            R.box(metal, 0.02, 0.14, 0.02, dx + (i ? -0.2 : 0.2), 0.45, Z1 - 0.08);
        }

        R.box(top, bw + 0.06, 0.05, 0.62, bx, 0.86, Z1 - 0.4);

        R.collider(bw, 0.95, 0.6, bx, 0, Z1 - 0.4);

        // wall cupboards: one door hangs open
        R.box(cabinet, bw, 0.7, 0.34, bx, 1.55, Z1 - 0.2);
        R.box(cabinet2, bw / 2 - 0.06, 0.6, 0.025, bx - bw / 4, 1.6, Z1 - 0.025);
        R.box(cabinet2, bw / 2 - 0.06, 0.6, 0.025, bx + bw / 4 + 0.15, 1.6, Z1 - 0.12, { ry: 0.9 });

        // plain plates, jars and pots on the worktop
        for (let i = 0; i < 3; i++) R.cyl(plate, 0.24, 0.03, bx - 0.5 + i * 0.01, 0.91 + i * 0.03, Z1 - 0.4);
        for (let i = 0; i < 2; i++) R.cyl(rustM, 0.2, 0.2, bx + 0.2 + i * 0.3, 0.91, Z1 - 0.45);
    }

    // the sink between them
    R.box(metal, 0.7, 0.04, 0.45, 14.5, 0.88, Z1 - 0.38);
    R.box(std(0x2a2a28), 0.56, 0.02, 0.34, 14.5, 0.9, Z1 - 0.38);
    R.cyl(metal, 0.05, 0.3, 14.5, 0.9, Z1 - 0.62);

    // ---- an old refrigerator and a broken cupboard on the east wall ----
R.collider(0.9, 1.9, 0.8, X1 - 0.6, 0, Z0 + 2.0);   // (v24: the fridge is built in buildKitchenExtras - its door opens)

    // ---- a heavy centre table (butcher block) with plain plates, a board and a jug ----
    const tx = 15.0, tz = 19.9;

    R.box(e.wood, 1.7, 0.08, 0.9, tx, 0.84, tz);
    for (const dx of [-0.75, 0.75]) for (const dz of [-0.35, 0.35]) R.box(e.wood, 0.08, 0.84, 0.08, tx + dx, 0, tz + dz);
    R.box(e.wood, 1.6, 0.05, 0.8, tx, 0.25, tz);
    R.collider(1.75, 0.95, 0.95, tx, 0, tz);

    for (let i = 0; i < 3; i++) R.cyl(plate, 0.26, 0.03, tx - 0.5 + i * 0.4, 0.92, tz - 0.12 + (i % 2) * 0.2);
    R.box(std(0x7a5a38), 0.4, 0.03, 0.26, tx + 0.5, 0.92, tz + 0.2, { ry: 0.3 });
    R.cyl(clay, 0.2, 0.26, tx - 0.55, 0.92, tz + 0.3);

    // a stool
    R.box(e.wood, 0.34, 0.05, 0.34, tx - 1.3, 0.42, tz + 0.1);
    for (const dx of [-0.13, 0.13]) for (const dz of [-0.13, 0.13]) R.box(e.wood, 0.04, 0.42, 0.04, tx - 1.3 + dx, 0, tz + 0.1 + dz);

    // ---- water drums and clay pots ----
    R.cyl(blue, 0.56, 0.9, X1 - 0.5, 0, Z1 - 0.7);
    R.sph(clay, 0.55, X1 - 0.5, 0.28, Z1 - 1.5);
    R.collider(0.6, 0.9, 1.5, X1 - 0.5, 0, Z1 - 1.1);

    // ---- old supplies ----
R.collider(1.0, 1.9, 0.7, 16.5, 0, Z0 + 0.45);   // (v24: a tall cupboard you can hide in stands here - see buildKitchenExtras)
    R.cyl(std(0x4a6a8a, { roughness: 0.7, metalness: 0.3 }), 0.34, 0.3, 17.0, 0, 20.9);
    R.box(e.wood, 0.03, 1.4, 0.03, 12.6, 0, Z0 + 0.4, { rz: 0.12 });

    // a few broken plates on the floor
    for (let i = 0; i < 4; i++) R.box(plate, 0.1 + rng() * 0.08, 0.015, 0.08, 13.4 + rng() * 2.2, 0.04, 19.0 + rng() * 2.4, { ry: rng() * 6 });

    // ---- GRASS growing up through the broken floor, all over the kitchen ----
for (let i = 0; i < 0; i++) {   // (v24: no grass inside the kitchen)

        const gx = X0 + 0.5 + rng() * (X1 - X0 - 1.0), gz = Z0 + 0.5 + rng() * (Z1 - Z0 - 1.0);

        // keep the doorway and the table's top clear
        if (Math.abs(gx - tx) < 0.8 && Math.abs(gz - tz) < 0.5) continue;

const s = 0.6 + rng() * 0.7, yaw = rng() * 3;

        R._m(U.pln, e.grass, s, s, 1, gx, s / 2, gz, { ry: yaw });
        R._m(U.pln, e.grass, s, s, 1, gx, s / 2, gz, { ry: yaw + 1.57 });
    }

    // ---- two hanging lamps on cords (a dim lantern light in the middle) ----
    for (const lx of [cx - 1.4, cx + 1.4]) {

        R.cyl(soot, 0.02, 0.9, lx, 2.3, cz);
        R.cyl(std(0x3a3a38, { roughness: 0.6, metalness: 0.5 }), 0.34, 0.16, lx, 2.15, cz);
    }

    bulb(R, cx, cz, false, "Y", { y: 2.0, top: 2.6, color: 0xffc27a, light: 0xffaa55 });
}

// ======================================================
// THE KITCHEN: a real hinged door, a fridge that opens, and two places to hide (v24)
// ======================================================
function buildKitchenExtras(R, scene, cs, interaction) {

    const e = E();
    const std = (c, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.95 }, extra || {}));
    const G = new THREE.Group();
    scene.add(G);
    const box = (mat, w, h, d, x, y, z, parent) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(x, y + h / 2, z);
        (parent || G).add(m);
        return m;
    };
    const Z0 = 17.5;

    // ---- the door: the same kind of door as every room, hinged on the right, opens INTO the kitchen ----
    {
        const pivot = new THREE.Group();
        pivot.position.set(15.1, 0, Z0);
        G.add(pivot);
        const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.1, 0.1), getLegacyDoorMaterial());
        door.position.set(-0.6, 1.05, 0);
        pivot.add(door);
        const knobM = std(0x9a7a3a, { metalness: 0.7, roughness: 0.4 });
        for (const dz of [-0.08, 0.08]) {
            const k = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), knobM);
            k.position.set(-1.05, 1.0, dz);
            door.add(k);
        }
        const handle = registerDoor(pivot, 0, 1.7, false, "room");
        door.userData.isOpen = false;
        door.userData.pivot = pivot;
        door.userData.getPrompt = () => "Press E - " + (handle.isOpen ? "Close" : "Open") + " the kitchen door";
        door.userData.interact = () => { handle.toggle(); door.userData.isOpen = handle.isOpen; };
        cs.add(door);
        interaction.add(door);
    }

    // ---- the fridge: a hollow shell with shelves; the door swings open ----
    {
        const fx = 17.4, fz = 19.5, W = 0.75, D = 0.75, H = 1.85, T = 0.05;
        const outer = std(0x4a6064, { roughness: 0.8 }), inner = std(0xb9bdb4);
        box(outer, T, H, W, fx + D / 2 - T / 2, 0, fz);                 // back
        box(outer, D, H, T, fx, 0, fz - W / 2 + T / 2);                 // sides
        box(outer, D, H, T, fx, 0, fz + W / 2 - T / 2);
        box(outer, D, T, W, fx, H - T, fz);                             // top
        box(outer, D, T, W, fx, 0, fz);                                 // bottom
        for (const sy of [0.5, 0.95, 1.4]) box(inner, D - 0.1, 0.02, W - 0.1, fx, sy, fz);       // shelves
        // what is inside (dull, old, nothing shiny)
        const jar = std(0x6a7a4a), tin = std(0x8a8a82, { roughness: 0.7, metalness: 0.4 }), bowl = std(0xcfc6aa);
        for (const [jx, jy, jz] of [[fx + 0.1, 0.52, fz - 0.2], [fx + 0.05, 0.97, fz + 0.15], [fx + 0.12, 1.42, fz - 0.1]]) {
            const c = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.16, 10), jar);
            c.position.set(jx, jy + 0.08, jz);
            G.add(c);
        }
        const t2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 12), tin);
        t2.position.set(fx + 0.05, 0.55, fz + 0.2);
        G.add(t2);
        const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.07, 12), bowl);
        b2.position.set(fx + 0.08, 1.0, fz - 0.15);
        G.add(b2);
        // the door (hinged on the north edge, opens into the room)
        const pivot = new THREE.Group();
        pivot.position.set(fx - D / 2, 0, fz - W / 2);
        G.add(pivot);
        const dm = box(outer, 0.06, H - 0.05, W, 0, 0.02, W / 2, pivot);
        box(std(0x2a3a3c), 0.04, 0.45, 0.03, -0.04, 1.0, W - 0.1, pivot);
        const h = registerDoor(pivot, 0, -1.9, false, "room");
        dm.userData.getPrompt = () => "Press E - " + (h.isOpen ? "Close" : "Open") + " the fridge";
        dm.userData.interact = () => { h.toggle(); if (h.isOpen) inventory.say("It smells of old food. Nothing here is worth keeping.", 3); };
        interaction.add(dm);
    }

    // ---- hiding place 1: under the heavy centre table ----
    hideSpot(R, {
        x: 15.0, z: 19.9, w: 1.8, h: 0.85, d: 1.0, camY: 0.3,
        label: "under the table",
        exits: [[15.0, 21.1], [15.0, 18.7], [13.4, 19.9], [16.6, 19.9]]
    });

    // ---- hiding place 2: a tall cupboard in the north-east corner ----
    {
        const cx = 16.5, cz = 17.95;
        const wood = std(0x5a432e), dark = std(0x3a2a1c);
        R.box(wood, 1.0, 1.9, 0.7, cx, 0, cz);
        R.box(dark, 0.46, 1.7, 0.03, cx - 0.25, 0.1, cz + 0.36);
        R.box(dark, 0.46, 1.7, 0.03, cx + 0.25, 0.1, cz + 0.36);
        for (const dx of [-0.05, 0.05]) R.box(std(0x9a7a3a, { metalness: 0.6 }), 0.025, 0.12, 0.03, cx + dx, 0.95, cz + 0.39);
        hideSpot(R, {
            x: cx, z: cz + 0.1, w: 1.1, h: 1.95, d: 0.9, camY: 1.35,
            label: "inside the cupboard",
            exits: [[cx, cz + 1.3], [cx - 0.8, cz + 1.2], [cx + 0.8, cz + 1.2]]
        });
    }
}


// ======================================================
// OUTSIDE THE GATE  -  kept simple and neglected: a few old hats, scattered garbage,
// dry leaves, broken containers and small abandoned things along the dirt road.
// (visual only, nothing blocks the road)
// ======================================================
// a small broken house: low stone walls with a jagged top, a doorway, a half-fallen roof and rubble
function smallRuin(R, rng, x, z, ry) {
    const e = E();
    const wood = new THREE.MeshStandardMaterial({ color: 0x3e3026, roughness: 1 });
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    R.group.add(g);
    const add = (mat, w, h, d, px, py, pz, rz) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(px, py + h / 2, pz);
        if (rz) m.rotation.z = rz;
        g.add(m);
    };
    add(e.stone, 3.0, 0.12, 2.6, 0, 0, 0);                           // floor slab
    add(e.stone, 3.0, 1.9, 0.22, 0, 0.12, -1.3);                     // back wall
    add(e.stone, 0.22, 1.5, 2.6, -1.5, 0.12, 0);                     // left wall
    add(e.stone, 0.22, 0.8, 2.6, 1.5, 0.12, 0);                      // right wall (mostly fallen)
    add(e.stone, 1.0, 1.2, 0.22, -1.0, 0.12, 1.3);                   // front wall left of the doorway
    add(e.stone, 0.8, 0.5, 0.22, 1.1, 0.12, 1.3);                    // front wall right: broken low
    for (let i = 0; i < 4; i++) add(e.stone, 0.3 + rng() * 0.25, 0.25 + rng() * 0.3, 0.22, -1.3 + i * 0.85, 1.95, -1.3);   // jagged top
    add(wood, 1.7, 0.08, 1.4, -0.6, 1.55, -0.6, 0.35);               // a roof board still hanging
    add(wood, 1.4, 0.08, 1.1, 0.5, 0.4, 0.3, -0.2);                  // another one fallen inside
    for (let i = 0; i < 6; i++) add(e.stone, 0.18 + rng() * 0.2, 0.14 + rng() * 0.12, 0.2, -1.2 + rng() * 2.6, 0.12, 1.5 + rng() * 0.8);   // rubble
    // solid (rotated with the house)
    const c = Math.cos(ry), s = Math.sin(ry);
    const wp = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const [bx, bz] = wp(0, 0);
    R.collider(3.2, 1.6, 2.8, bx, 0, bz);
}


function buildOutsideGate(R, rng) {

    const e = E();

    const std = (c, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 1 }, extra || {}));

    const hatM = std(0x9a8450), hat2 = std(0x5a4a3a), paper = std(0xcfc8b0), can = std(0x8a8a88, { metalness: 0.6, roughness: 0.5 });

    const bottle = std(0x6a9a8a, { transparent: true, opacity: 0.7 }), bag = std(0x3a3a3a), leafA = std(0x6a4a24), leafB = std(0x8a6a30), leafC = std(0x4a3a20);

    const rr = (a, b) => a + rng() * (b - a);

    // old hats (a round straw one, a cloth cap, a broken brim)
for (const [hx, hz, c] of [[31.5, 3.4, hatM], [40, -3.6, hat2], [47, 4.2, hatM]]) {
        R.cyl(c, 0.5, 0.03, hx, 0, hz, { ry: rng() * 6 });
        R.cyl(c, 0.26, 0.14, hx, 0.03, hz);
    }
    // (v23) a few small broken houses stand further out
    smallRuin(R, rng, 36, -11, 0.2);
    smallRuin(R, rng, 43, 12, -0.3);
    smallRuin(R, rng, 51, -9, 0.1);

    // scattered garbage: crumpled paper, cans, bottles, torn bags
    for (let i = 0; i < 8; i++) {

        const gx = rr(28.5, 52), gz = rr(-4.5, 4.5);

        const k = Math.floor(rng() * 4);

        if (k === 0) R.box(paper, 0.16, 0.1, 0.14, gx, 0, gz, { ry: rng() * 6, rz: rng() - 0.5 });
        else if (k === 1) R.cyl(can, 0.07, 0.11, gx, 0, gz, { rz: Math.PI / 2, ry: rng() * 6 });
        else if (k === 2) R.cyl(bottle, 0.07, 0.24, gx, 0, gz, { rz: 1.4 + rng() * 0.3, ry: rng() * 6 });
        else R.box(bag, 0.4, 0.02, 0.3, gx, 0, gz, { ry: rng() * 6 });
    }

    // broken containers: a split bucket, a cracked clay pot, a smashed crate
    R.cyl(std(0x4a6a8a, { metalness: 0.4, roughness: 0.7 }), 0.34, 0.28, 33, 0, -3.8, { rz: 1.2 });

    R.sph(std(0x9a5a3a), 0.4, 42, 0.16, 3.9);

    R.box(e.wood, 0.5, 0.06, 0.36, 41.4, 0, 4.1, { ry: 0.5 });

    R.box(e.wood, 0.46, 0.06, 0.3, 41.9, 0.05, 4.4, { ry: -0.6, rz: 0.2 });

    // small abandoned things: one chappal, an old umbrella, a bicycle wheel
    R.box(std(0x2a5a8a), 0.1, 0.03, 0.26, 36, 0, 2.4, { ry: 0.5 });

    R.cyl(std(0x2a2a30), 0.7, 0.05, 48, 0.1, -3.4, { rz: 0.3 });

    R.box(std(0x2a2a30), 0.02, 0.9, 0.02, 48.4, 0, -3.4, { rz: 1.3 });

    R.cyl(can, 0.6, 0.03, 44.5, 0.3, -4.6, { rx: Math.PI / 2, rz: 0.5 });

    // dry leaves lying everywhere along the road
    for (let i = 0; i < 28; i++) {

        R.box([leafA, leafB, leafC][i % 3], 0.1 + rng() * 0.08, 0.01, 0.08 + rng() * 0.05, rr(28.5, 55), 0.012, rr(-6, 6), { ry: rng() * 6 });
    }
}

// ======================================================
// THE GRAVEYARD'S DETAILS  -  the warden's abandoned cross (leaning, rotted, with a rusty shovel
// nearby), broken and fallen stones, cracked slabs, dead bushes, a jar of dead flowers, dry leaves.
// Nothing here is collectible; it is only atmosphere and a quiet clue.
// ======================================================
function graveyardDetails(R, rng) {

    const e = E();

    const std = (c, extra) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 1 }, extra || {}));

    const rotted = std(0x3a2c20), soil = std(0x3a3026), grey = std(0x77756c), dry = std(0x4a3d2a), dry2 = std(0x5a4a30);

    const rr = (a, b) => a + rng() * (b - a);

    // keep clear of the hidden entrance (x -23..-20.4, z -9..-3.4) and of the fence
    const clear = (x, z) => !(x > -23.3 && x < -20.3 && z > -9.2 && z < -3.2);

    // ---- the abandoned cross: the warden's, a little apart from the other graves ----
    const cx = -22.4, cz = 5.2;

    R.box(soil, 1.0, 0.16, 1.9, cx, 0, cz + 0.1);                                   // a low old mound

    R.box(rotted, 0.1, 1.5, 0.08, cx, 0.05, cz - 0.7, { rz: 0.13 });                  // leaning post

    R.box(rotted, 0.7, 0.1, 0.08, cx + 0.08, 1.05, cz - 0.7, { rz: 0.1 });            // slanted cross-arm

    R.box(rotted, 0.1, 0.5, 0.08, cx - 0.4, 0.0, cz - 0.1, { rz: 1.2 });              // a piece that fell off

    // a rusty shovel leaning against it
    R.box(rotted, 0.04, 1.25, 0.04, cx + 0.9, 0.0, cz - 0.4, { rz: -0.25 });

    R.box(std(0x5a3a26, { metalness: 0.5, roughness: 0.8 }), 0.2, 0.3, 0.03, cx + 1.18, 0.0, cz - 0.4, { rz: -0.25 });

    // ---- broken and fallen stones ----
for (let i = 0; i < 0; i++) {   // (v24) no fallen stones: neat and structured
        const x = rr(-24.0, -17.8), z = rr(-16, 6.2);

        if (!clear(x, z)) continue;

        const k = i % 3;

        if (k === 0) R.box(grey, 0.5, 0.35 + rng() * 0.2, 0.14, x, 0, z, { ry: rng() * 6, rz: (rng() - 0.5) * 0.5 });          // a broken stub
        else if (k === 1) R.box(grey, 0.85, 0.08, 0.5, x, 0.0, z, { ry: rng() * 6 });                                           // a cracked slab
        else R.box(grey, 0.14, 0.7, 0.14, x, 0.0, z, { ry: rng() * 6, rz: 1.4 + (rng() - 0.5) * 0.3 });                          // a fallen stone cross piece
    }

    // ---- dead bushes and dry grass ----
for (let i = 0; i < 0; i++) {   // (v24) no dead bushes scattered about
        const x = rr(-24.2, -17.6), z = rr(-16.5, 6.4);

        if (!clear(x, z)) continue;

        for (let s = 0; s < 6; s++) {

            R.box(s % 2 ? dry : dry2, 0.018, 0.4 + rng() * 0.5, 0.018, x + (rng() - 0.5) * 0.3, 0, z + (rng() - 0.5) * 0.3, { rz: (rng() - 0.5) * 0.9, rx: (rng() - 0.5) * 0.9 });
        }
    }

    // ---- a jar of dead flowers on one grave ----
    R.cyl(std(0x8a9a8a, { transparent: true, opacity: 0.6 }), 0.1, 0.18, -20.9, 0, -2.7);

    for (let s = 0; s < 4; s++) R.box(dry, 0.012, 0.25, 0.012, -20.9 + (s - 1.5) * 0.02, 0.18, -2.7, { rz: (s - 1.5) * 0.25 });

    // ---- dry leaves across the ground ----
for (let i = 0; i < 0; i++) {   // (v24) no leaves scattered about
        const x = rr(-24.2, -17.5), z = rr(-16.5, 6.5);

        if (!clear(x, z)) continue;

        R.box(i % 2 ? dry : dry2, 0.1 + rng() * 0.07, 0.01, 0.08 + rng() * 0.05, x, 0.012, z, { ry: rng() * 6 });
    }
}

function buildGraveyard(R, rng) {

    const e = E();

    // Iron fence round the graveyard with FOUR entrances, each one different:
    //   EAST  (towards the hostel)  - stone pillars + a hanging lantern
    //   NORTH                       - a tall rusted iron arch with a cross on top
    //   SOUTH                       - pillars topped with stone balls and a gate left ajar
    //   WEST                        - a ruined gate: one pillar standing, one fallen, gate on the ground
    const GAP0 = -6.2;      // east entrance (z)
    const GAP1 = -3.8;
    const NG = [-22.4, -19.6];    // north + south entrances (x)
    const WG = [-9.4, -6.6];      // west entrance (z)

    const seg = (axis, fixed, a, b) => {

        if (b - a < 0.2) return;

        const mid = (a + b) / 2, len = b - a;

        if (axis === "x") {

            R.box(e.blackIron, len, 0.05, 0.05, mid, 0.8, fixed);

            R.collider(len + 0.2, 2.2, 0.3, mid, 0, fixed);
        }
        else {

            R.box(e.blackIron, 0.05, 0.05, len, fixed, 0.8, mid);

            R.collider(0.3, 2.2, len + 0.2, fixed, 0, mid);
        }
    };

    // a fence line: posts every 1.2, rails + invisible walls in pieces between the gaps
    const line = (axis, fixed, from, to, gap) => {

        seg(axis, fixed, from, gap[0]);

        seg(axis, fixed, gap[1], to);

        for (let v = from; v <= to + 0.01; v += 1.2) {

            if (v > gap[0] - 0.01 && v < gap[1] + 0.01) continue;

            if (axis === "x") R.box(e.blackIron, 0.05, 1.0, 0.05, v, 0, fixed);
            else R.box(e.blackIron, 0.05, 1.0, 0.05, fixed, 0, v);
        }
    };

    line("z", -24.5, -17, 7, WG);          // west side
    line("z", -17.5, -17, 7, [GAP0, GAP1]); // east side
    line("x", -17, -24.5, -17.5, NG);      // north side
    line("x", 7, -24.5, -17.5, NG);        // south side

    // a pillar (stone) with an invisible wall
    const pillar = (x, z, h, cap) => {

        R.box(e.stone, 0.55, h, 0.55, x, 0, z);

        R.box(e.stone, 0.7, 0.12, 0.7, x, h, z);

        if (cap === "ball") R.sph(e.stone, 0.22, x, h + 0.3, z);

        if (cap === "spike") R.box(e.stone, 0.18, 0.5, 0.18, x, h + 0.12, z);

        R.collider(0.6, 2.4, 0.6, x, 0, z);
    };

    // EAST: pillars + lantern
    pillar(-17.5, GAP0 - 0.3, 1.9);
    pillar(-17.5, GAP1 + 0.3, 1.9);
    R.box(e.blackIron, 0.05, 0.05, GAP1 - GAP0 + 0.6, -17.5, 2.05, (GAP0 + GAP1) / 2);
    R.box(e.rust, 0.18, 0.28, 0.18, -17.5, 1.7, (GAP0 + GAP1) / 2);

    // NORTH: tall iron arch + cross
    for (const x of [NG[0] - 0.12, NG[1] + 0.12]) R.box(e.blackIron, 0.12, 3.0, 0.12, x, 0, -17);
    R.box(e.blackIron, NG[1] - NG[0] + 0.5, 0.12, 0.12, (NG[0] + NG[1]) / 2, 3.0, -17);
    R.box(e.blackIron, 0.1, 0.7, 0.1, (NG[0] + NG[1]) / 2, 3.1, -17);
    R.box(e.blackIron, 0.45, 0.1, 0.1, (NG[0] + NG[1]) / 2, 3.45, -17);
    R.collider(0.2, 3.2, 0.2, NG[0] - 0.12, 0, -17);
    R.collider(0.2, 3.2, 0.2, NG[1] + 0.12, 0, -17);

    // SOUTH: ball-topped pillars + a gate leaf left ajar
    pillar(NG[0] - 0.3, 7, 2.0, "ball");
    pillar(NG[1] + 0.3, 7, 2.0, "ball");
    R._m(U.box, e.blackIron, 0.05, 1.5, 1.2, NG[1] - 0.05, 0.75, 7.55, { ry: -0.9 });

    // WEST: one pillar standing, one fallen, the gate lying in the grass
    pillar(-24.5, WG[0] - 0.3, 2.2, "spike");
    R._m(U.box, e.stone, 0.55, 0.55, 1.5, -24.1, 0.28, WG[1] + 0.6, { ry: 0.5 });
    R._m(U.box, e.rust, 1.4, 0.05, 1.5, -25.0, 0.06, (WG[0] + WG[1]) / 2, { ry: 0.3 });

    // the hidden stone door and the stairs down to Ramu's room: NOT THERE until chapter 3 is done
    addGraveEntrance(R, groundCover);

    // old, neglected, mysterious: the abandoned cross, broken stones, dead plants
    graveyardDetails(R, rng);

    // graves
    let k = 0;

    for (let row = 0; row < 5; row++) {
        for (let col = 0; col < 3; col++) {

            // keep the spot of the hidden entrance free
            if (col === 1 && row === 2) { k++; continue; }

            gravestone(
                R, -23.2 + col * 2.3 + (rng() - 0.5) * 0.06,   // (v23) tidy rows
                -15 + row * 4.2 + (rng() - 0.5) * 0.06,
                rng, (k++ % 3) === 0
            );
        }
    }

    // a weeping figure in a hood
    R.cyl(e.stone, 0.8, 0.5, -21, 0, 1.0);

    R.box(e.stone, 0.5, 1.5, 0.4, -21, 0.5, 1.0);

    R.sph(e.stone, 0.4, -21, 2.2, 1.0);

    R.box(e.stone, 0.8, 0.12, 0.3, -21, 1.8, 1.0);

    R.collider(0.9, 2.4, 0.9, -21, 0, 1.0);
}

function buildGrass(R, rng) {

    const e = E();

    // tufts of dead grass, away from the road and the porch
    for (let i = 0; i < 1600; i++) {
        const x = -26 + rng() * 52;
        const z = -26 - DZ + rng() * (52 + 2 * DZ);        // (v55) the compound is longer to the north and south
        // keep the path to the door and the building clear
        if (Math.abs(x) < 15.8 && z > -15.8 - DZ && z < 15.8 + DZ) continue;

if (x > 15 && Math.abs(z) < 2.4) continue;
        // (v24) no grass inside the kitchen, and the graveyard stays neat (no tall grass between the graves)
        if (x > -12.7 && x < -4.3 && z > 23.8 && z < 30.2) continue;      // (v56) the kitchen stands on the south side now
        if (x > -26 && x < -16.5 && z > -18 && z < 8 && rng() < 0.85) continue;
        const s = 0.5 + rng() * 0.7;

        const yaw = rng() * 3;

        R._m(U.pln, e.grass, s, s, 1, x, s / 2, z, { ry: yaw });

        R._m(U.pln, e.grass, s, s, 1, x, s / 2, z, { ry: yaw + 1.57 });
    }
}

function buildForest(R, rng) {

    const trees = [];

    // inside the compound (solid)
        // (all of them stand well away from the hostel walls, the
    //  graveyard (x -26..-16, z -18..8) and the porch)
    const inner = [
        [-23, -22], [-24, 14], [-22, 22], [-6, -24], [6, -25],
        [20, -22], [24, -12], [23, 13], [22, 32], [8, 37],
        [-8, 37], [-23, -12], [-1, 36], [2, -23],
        // (v54) trees in the new south part of the compound
        [-22, 35], [-12, 40], [14, 40]
    ];

    for (const [tx, tz] of inner) {
        deadTree(R, tx, tz, rng, 1.0 + rng() * 0.25, true, 2);
    }

    // stumps and a fallen log or two in the yard
// (v24: the stumps - half trunks with a flat disc on top - are removed)

    // (v23: the fallen logs lying on the grass inside the gate are removed)

    // forest outside the wall - a dense ring, with the road kept open
    let placed = 0;

    let tries = 0;

    while (placed < 78 && tries < 800) {

        tries++;

        const a = rng() * 6.28;

        const d = 31 + rng() * 38;

        const tx = Math.cos(a) * d;

        const tz = Math.sin(a) * d;

        // keep the dirt road open
        if (tx > 24 && Math.abs(tz) < 6) continue;

        if (Math.abs(tx) < 30 && tz > WALL_N - 3 && tz < WALL_S + 3) continue;      // (v54) keep the forest outside the longer compound

        deadTree(R, tx, tz, rng, 1.0 + rng() * 0.5, true, 1);

        placed++;
    }
}

function buildMist(scene) {

    const e = E();

    const rng = mulberry32((Math.random() * 4294967296) >>> 0);   // (v57) the fog drifts differently every game

    for (let i = 0; i < 16; i++) {

        const size = 16 + rng() * 14;

        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), e.mist);

        mesh.rotation.x = -Math.PI / 2;

        const a = rng() * 6.28;

        const d = 31 + rng() * 30;

        const x0 = Math.cos(a) * d;

        const z0 = Math.sin(a) * d;

        mesh.position.set(x0, 0.35 + rng() * 0.9, z0);

        scene.add(mesh);

        anim.mist.push({
            mesh, x0, z0,
            speed: 0.05 + rng() * 0.08,
            range: 2 + rng() * 3,
            phase: rng() * 6
        });
    }

    // (v32) low ground fog inside the compound, along the wall and over the garden;
    // never over the path to the door, so doors and paths stay readable
    const r2 = mulberry32((Math.random() * 4294967296) >>> 0);

    const want = IS_PHONE ? 6 : 10;

    for (let i = 0, tries = 0; i < want && tries < 200; tries++) {

        const x0 = (r2() - 0.5) * 48, z0 = (r2() - 0.5) * 48;

        if (Math.max(Math.abs(x0), Math.abs(z0)) < 17.5) continue;

        if (x0 > 10 && Math.abs(z0) < 7.5) continue;

        const size = 11 + r2() * 6;

        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), e.fogLow);

        mesh.rotation.x = -Math.PI / 2;

        mesh.position.set(x0, 0.25 + r2() * 0.45, z0);

        mesh.userData.noCollide = true;

        scene.add(mesh);

        anim.mist.push({ mesh, x0, z0, speed: 0.04 + r2() * 0.05, range: 1.5 + r2() * 1.5, phase: r2() * 6 });

        i++;
    }
}



// ======================================================
// (v32) NIGHT LOOK
//   - cool blue moonlight on the building (it fades away when you are indoors)
//   - warm amber light round the entrance (a real light on computers, a soft glow on phones)
//   - a very faint amber lamp behind a few windows
//   - baked soft shadows: under the cornices, beside the corner stones, at the foot of the walls,
//     at the foot of the porch pillars
//   - the wet road and the puddles mirror the sky, the moon and the porch lamps (see E().puddle)
//   Everything here is cheap: flat soft meshes and at most two real lights, so it runs the same on a phone.
//   Nothing in it is part of the collision, the light-of-sight or the navigation of the game.
// ======================================================
const NIGHT = { moon: null, moonI: 0, entrance: null, entI: 0, k: 1, windows: [], lamps: [], lampBulb: null };

// a flat soft quad: a -> b is the edge where it is darkest, c -> d the edge where it fades out
class ShadeBatch {

    constructor() { this.p = []; this.uv = []; this.i = []; }

    add(a, b, c, d) {

        const n = this.p.length / 3;

        this.p.push(...a, ...b, ...c, ...d);

        this.uv.push(0, 0, 1, 0, 1, 1, 0, 1);

        this.i.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }

    flush(scene, mat) {

        const g = new THREE.BufferGeometry();

        g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3));

        g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));

        g.setIndex(this.i);

        const m = new THREE.Mesh(g, mat);

        m.frustumCulled = false;

        m.renderOrder = 2;

        scene.add(m);

        return m;
    }
}

function buildNightLook(scene) {

    const e = E();

    const S = 15.25;

    // ---------------- cool blue moonlight ----------------
    // It comes from the north-east, so the north wall and the front (east) wall catch it and the cornices,
    // pillars and corner stones are shaded on their other sides.  A real light with no shadow maps.
    const moon = new THREE.DirectionalLight(0x8fa5d0, IS_PHONE ? 2.1 : 2.5);

    moon.position.set(45, 55, -45);

    scene.add(moon);

    NIGHT.moon = moon;

    NIGHT.moonI = moon.intensity;

    // ---------------- warm amber entrance light ----------------
    if (!IS_PHONE) {

        const l = new THREE.PointLight(0xD69A45, 5, 13, 2);

        l.position.set(17.2, 2.7, -0.4);

        scene.add(l);

        NIGHT.entrance = l;

        NIGHT.entI = 5;
    }

    // the glow of the lamp that still burns (the other one is dead): follows the real lamp's flicker
    NIGHT.lampBulb = anim.bulbs.find((b) => !b.dead && b.pos && Math.abs(b.pos.x - 17.85) < 0.3 && Math.abs(b.pos.z + 2.1) < 0.3) || null;

    const amber = new THREE.Color(PAL.amber);

    const sprite = (size, op, x, y, z) => {

        const s = new THREE.Sprite(new THREE.SpriteMaterial({
            map: discTex() || null, color: amber, transparent: true, opacity: op,
            depthWrite: false, blending: THREE.AdditiveBlending, fog: false
        }));

        s.scale.set(size, size, 1);

        s.position.set(x, y, z);

        scene.add(s);

        NIGHT.lamps.push({ mat: s.material, base: op });
    };

    sprite(1.8, 0.5, 17.85, 2.95, -2.1);

    sprite(5.2, 0.1, 17.85, 2.95, -2.1);

    const pool = (w, h, op, x, y, z, rx, ry) => {

        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({
            map: discTex() || null, color: amber, transparent: true, opacity: op,
            depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide
        }));

        m.position.set(x, y, z);

        m.rotation.set(rx, ry, 0);

        m.renderOrder = 3;

        scene.add(m);

        NIGHT.lamps.push({ mat: m.material, base: op });
    };

    // light on the porch floor, on the road in front of the steps and on the wall beside the door
    pool(6.5, 6.5, 0.2, 17.6, 0.06, -1.0, -Math.PI / 2, 0);

    pool(7.5, 7.5, 0.08, 21.8, 0.04, -0.4, -Math.PI / 2, 0);

    pool(4.4, 3.6, 0.13, S + 0.03, 2.3, -1.9, 0, Math.PI / 2);

    // ---------------- baked soft shadows ----------------
    const B = new ShadeBatch();

    const gy = 0.02;

    // ground: a soft dark band all round the foot of the building (the porch and the door stay free)
    const gstrip = (x0, z0, x1, z1, nx, nz, d) =>
        B.add([x0, gy, z0], [x1, gy, z1], [x1 + nx * d, gy, z1 + nz * d], [x0 + nx * d, gy, z0 + nz * d]);

    const F = S + 0.35;

    gstrip(-F, -(F + DZ), F, -(F + DZ), 0, -1, 1.6);

    gstrip(-F, F + DZ, F, F + DZ, 0, 1, 1.6);

    gstrip(-F, -(F + DZ), -F, F + DZ, -1, 0, 1.6);

    gstrip(F, -(F + DZ), F, -2.7, 1, 0, 1.6);

    gstrip(F, 2.7, F, F + DZ, 1, 0, 1.6);

    // the wall faces: [x0, z0, x1, z1, nx, nz]; the east face leaves the doorway free
    const FACES = [
        [-14.75, -(S + DZ), 14.75, -(S + DZ), 0, -1],
        [-14.75, S + DZ, 14.75, S + DZ, 0, 1],
        [-S, -(14.75 + DZ), -S, 14.75 + DZ, -1, 0],
        [S, -(14.75 + DZ), S, -1.3, 1, 0],
        [S, 1.3, S, 14.75 + DZ, 1, 0]
    ];

    const off = 0.012;

    // a vertical strip on a wall: dark along yBase, fading over hgt (negative = downwards)
    const wstrip = (f, yBase, hgt) =>
        B.add(
            [f[0] + f[4] * off, yBase, f[1] + f[5] * off], [f[2] + f[4] * off, yBase, f[3] + f[5] * off],
            [f[2] + f[4] * off, yBase + hgt, f[3] + f[5] * off], [f[0] + f[4] * off, yBase + hgt, f[1] + f[5] * off]
        );

    // under every cornice band (the west side above the roof gate is left out)
    for (const y of [3.78, 7.78, 11.78]) {

        FACES.forEach((f, i) => { if (y > 11 && i === 2) return; wstrip(f, y, -0.8); });
    }

    // above the plinth
    FACES.forEach((f) => wstrip(f, 0.9, 0.9));

    // beside the corner stones (the wall is darker where it turns into the corner)
    const side = (cx, cz, dx, dz, nx, nz) =>
        B.add(
            [cx + nx * off, 0.9, cz + nz * off], [cx + nx * off, 13.4, cz + nz * off],
            [cx + dx * 1.0 + nx * off, 13.4, cz + dz * 1.0 + nz * off], [cx + dx * 1.0 + nx * off, 0.9, cz + dz * 1.0 + nz * off]
        );

    for (const s of [-1, 1]) {

        side(-14.75, s > 0 ? S + DZ : -(S + DZ), 1, 0, 0, s);          // north / south faces, west corner
        side(14.75, s > 0 ? S + DZ : -(S + DZ), -1, 0, 0, s);          // north / south faces, east corner
        side(s * S, -(14.75 + DZ), 0, 1, s, 0);          // east / west faces, north corner
        side(s * S, 14.75 + DZ, 0, -1, s, 0);          // east / west faces, south corner
    }

    // the compound wall: a dark band at its foot, inside and outside (the gate opening stays free)
    const W = WALL, wf = W + 0.3, wfS = WALL_S + 0.3;      // (v54) the south wall is further away
    for (const sgn of [-1, 1]) {
        const zo = sgn > 0 ? wfS : -wfS;
        const zi = sgn > 0 ? wfS - 0.6 : -(wfS - 0.6);
        gstrip(-wf, zo, wf, zo, 0, sgn, 1.3);                 // north / south, outside
        gstrip(-wf + 0.6, zi, wf - 0.6, zi, 0, -sgn, 1.3);   // inside
    }
    gstrip(-wf, -wfS, -wf, wfS, -1, 0, 1.3);
    gstrip(-wf + 0.6, -wfS + 0.6, -wf + 0.6, wfS - 0.6, 1, 0, 1.3);
    for (const [z0, z1] of [[-wfS, -2.5], [2.5, wfS]]) {

        gstrip(wf, z0, wf, z1, 1, 0, 1.3);

        gstrip(wf - 0.6, z0, wf - 0.6, z1, -1, 0, 1.3);
    }

    B.flush(scene, e.shade);

    // soft dark pools at the foot of the porch pillars
    for (const cz of [-2.1, 2.1]) {

        const m = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7), e.shadeDisc);

        m.rotation.x = -Math.PI / 2;

        m.position.set(18.2, 0.05, cz);

        m.renderOrder = 2;

        scene.add(m);
    }

    // ---------------- every frame ----------------
    frameHooks.push((t, dt) => {

        const p = getPlayer();

        let out = 1;

        if (p && p.pos) {

            const z = zoneOf(p.pos);

            out = (z === "Y" || z === "T" || z === "T-R") ? 1 : 0;
        }

        // moonlight and the entrance light belong to the outside: they fade away when you go in
        NIGHT.k += (out - NIGHT.k) * Math.min(1, dt * 2.5);

        const k = NIGHT.k;

        if (NIGHT.moon) NIGHT.moon.intensity = NIGHT.moonI * k;

        // the lamp that still burns flickers; the light near the ghost stutters with the real bulb
        const fl = 0.55 + 0.45 * (NIGHT.lampBulb ? NIGHT.lampBulb.lvl : 1);

        if (NIGHT.entrance) NIGHT.entrance.intensity = NIGHT.entI * fl * k;

        for (const l of NIGHT.lamps) l.mat.opacity = l.base * fl * (0.25 + 0.75 * k);

        // the faint window lamps: a slow breathing, now and then a flicker
        for (const w of NIGHT.windows) {

            let f = 0.85 + 0.15 * Math.sin(t * 0.7 + w.ph);

            if (w.flick && Math.sin(t * 0.31 + w.ph * 3) > 0.93) f *= 0.35;

            w.mat.opacity = w.base * f;
        }
    });
}

// ======================================================
// BUILD EVERYTHING OUTSIDE
// ======================================================

export function buildExterior(scene, collisionSystem, interaction) {

    const rng = mulberry32(31337);

    const ctx = {
        scene,
        cs: collisionSystem,
        floorNumber: 1,
        floorHeight: 0,
        interaction
    };

    buildGround(scene);

    buildMist(scene);

    const R = newBuilder(ctx, 0, 0, 0);

        buildFacade(R, rng);
    buildHorror(R, rng, E(), anim);
buildPorch(R, rng);

    buildCompound(R, rng);

    buildGate(R, rng);

    buildProps(R, rng);

        // (v56) the kitchen hut stands on the SOUTH side of the hostel now (x -12 .. -5, z 24.5 .. 29.5), its door opens onto
    // the path that runs along the back of the hostel; nothing stands in front of the main door.
    // Everything of it is built inside two groups that carry the offset (the builder's group and a plain group for the doors).
    {
        const KDX = -23, KDZ = 7;
        const KR = newBuilder(ctx, KDX, 0, KDZ);
        const KS = new THREE.Group();
        KS.position.set(KDX, 0, KDZ);
        scene.add(KS);
        buildKitchen(KR, rng);
        buildKitchenExtras(KR, KS, collisionSystem, interaction);
        KS.updateMatrixWorld(true);
        KR.finish();
    }

    buildOutsideGate(R, rng);

    buildGraveyard(R, rng);

    R.finish();

    // (v32) moonlight, entrance light, soft baked shadows (after finish: the lamp's position is known then)
    buildNightLook(scene);

    // grass and the forest are merged separately so the quality
    // setting can switch them off on slow computers
    const track = (fn) => {

        const before = scene.children.length;

        const B = newBuilder(ctx, 0, 0, 0);

        fn(B);

        B.finish();

        return scene.children.slice(before).filter((c) => c.isMesh);
    };

    scene.userData.grass = track((B) => buildGrass(B, rng));

    scene.userData.forest = track((B) => buildForest(B, rng));

    scene.userData.mist = anim.mist.map((m) => m.mesh);
}


// ======================================================
// THE GATE SHUTS  -  you step through and the gate closes behind you in under a second.
//
//   0.00 s  a low iron groan; both leaves start to swing shut, getting faster and faster
//   0.62 s  they SLAM into each other: loud iron impact, a hard camera kick that fades smoothly,
//           the leaves bounce back a little and settle with a damped wobble
//   0.55 s  the chain drops from above, links unfolding, and swings round the bars; the padlock
//           swings and clinks as it hangs still
//   1.9 s   the "locked in" pages: you are trapped, Ramu's puzzles are the only way out
// ======================================================
function gateCinematic(p, handles, leaves) {

    const dirOf = (hd) => (hd.open >= hd.closed ? 1 : -1);

    const T_SHUT = 0.62;

    const t0 = performance.now();

    const chain = leaves.chainG, lock = leaves.lockG;

    handles.forEach((hd, i) => {

        hd.silent = true;

        hd.speed = 0;                     // we move the leaves ourselves for this scene

        hd.setOpen(false);

        hd.silent = false;

        hd._a0 = hd.pivot.rotation.y;
    });

    if (chain) { chain.position.y = 0.7; chain.scale.set(1, 1, 0.25); chain.rotation.x = 0; }

    let slam = false, rattle1 = false, rattle2 = false, storyDone = false;

    audio.play("creak_2", { vol: 0.95, send: 0.5 });

    setTimeout(() => audio.play("creak_3", { vol: 0.8, send: 0.5 }), 330);

    if (p) p.shakeAmt = Math.max(p.shakeAmt || 0, 0.12);

    const tick = () => {

        const t = (performance.now() - t0) / 1000;

        handles.forEach((hd, i) => {

            const dir = dirOf(hd);

            const delay = i ? 0.05 : 0;                 // the second leaf is a hair late: real iron is never even

            const k = Math.min(1, Math.max(0, (t - delay) / (T_SHUT - delay)));

            let a = hd._a0 * (1 - Math.pow(k, 2.4));    // slow at first, then faster and faster

            if (t > T_SHUT) {

                const u = t - T_SHUT;

                a = dir * 0.13 * Math.exp(-u * 6.5) * Math.abs(Math.sin(u * 21));     // bounce and settle
            }

            hd.pivot.rotation.y = hd.closed + a;
        });

        // the chain drops from above while the leaves are closing, then swings
        if (chain) {

            const kc = Math.min(1, Math.max(0, (t - 0.45) / 0.35));

            chain.position.y = 0.7 * (1 - kc * kc);

            chain.scale.z = 0.25 + 0.75 * kc;

            if (t > 0.8) chain.rotation.x = Math.sin((t - 0.8) * 11) * 0.09 * Math.exp(-(t - 0.8) * 2.6);
        }

        if (lock && t > 0.8) lock.rotation.z = Math.sin((t - 0.8) * 13) * 0.35 * Math.exp(-(t - 0.8) * 2.2);

        if (!slam && t >= T_SHUT) {

            slam = true;

            audio.play("slam", { vol: 1.5, send: 0.3, ui: true });

            audio.lockHit(3);

            setTimeout(() => audio.play("thud", { vol: 1.0, send: 0.4 }), 90);

            if (p) p.shakeAmt = 1;                      // strong, smooth, fades by itself
        }

        if (!rattle1 && t >= 0.85) { rattle1 = true; audio.lockHit(1); }

        if (!rattle2 && t >= 1.15) { rattle2 = true; audio.lockHit(2); }

        if (t < 1.9) { requestAnimationFrame(tick); return; }

        // finished: the leaves are exactly shut again and behave like ordinary gate leaves
        handles.forEach((hd) => { hd.pivot.rotation.y = hd.closed; hd.speed = 2.6; });

        if (chain) { chain.position.y = 0; chain.scale.set(1, 1, 1); chain.rotation.x = 0; }

        if (lock) lock.rotation.z = 0;

        if (!storyDone) { storyDone = true; story.lockedIn(); }
    };

    requestAnimationFrame(tick);
}