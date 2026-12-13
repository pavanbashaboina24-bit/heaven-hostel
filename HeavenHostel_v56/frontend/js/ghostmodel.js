import * as THREE from
"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

// ======================================================
// THE GHOST - 3D MODEL, MATERIALS, ANIMATION AND IRON CHAIN
//
// A 20 year old boy who died in the hostel.  Built from code
// (no model files are needed), with hand-painted textures:
//
//   - tall, thin, slightly wrong proportions (~2 m)
//   - deformed head: sunken eye sockets, hollow cheeks, brow,
//     long jaw, huge crooked mouth with broken teeth,
//     bloodshot eyes that move on their own
//   - messy black hair with a fringe over the forehead
//   - torn maroon shirt, charcoal trousers, mud + blood
//   - long dirty fingers (3 joints each) that twitch and grab
//   - a heavy rusty iron chain (rigid links + a small verlet simulation)
//     so it really hangs, swings, drags on the floor and pulls tight
//
// If you ever want a real model: put a GLB in assets/models/
// and load it in ghosts.js instead of calling createGhostModel().
// ======================================================

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// the real model (see the end of createGhostModel)
const GLB_URL = new URL("../assets/models/scary_ghost.glb", import.meta.url).href;
const GLB_SCALE = 1.06;       // 1.915 m model -> about 2.03 m ghost

async function loadGhostGLB() {
    const mod = await import("./vendor/GLTFLoader.js");
    return await new mod.GLTFLoader().loadAsync(GLB_URL);
}

let seed = 777;
const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
};

function cv(w, h, draw, srgb) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    draw(g, w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
}

function noise(g, w, h, n, a, dark) {
    for (let i = 0; i < n; i++) {
        const v = dark ? 0 : 255;
        g.fillStyle = "rgba(" + v + "," + v + "," + v + "," + (rnd() * a) + ")";
        g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3);
    }
}

function blood(g, x, y, r, a) {
    for (let i = 0; i < 7; i++) {
        g.fillStyle = "rgba(" + (70 + rnd() * 40) + ",6,6," + (a * (0.5 + rnd() * 0.5)) + ")";
        g.beginPath();
        g.arc(x + (rnd() - 0.5) * r, y + (rnd() - 0.5) * r, r * (0.25 + rnd() * 0.55), 0, TAU);
        g.fill();
    }
}

function drip(g, x, y, len, w, a) {
    const grad = g.createLinearGradient(0, y, 0, y + len);
    grad.addColorStop(0, "rgba(78,5,5," + a + ")");
    grad.addColorStop(1, "rgba(50,3,3," + (a * 0.8) + ")");
    g.fillStyle = grad;
    g.fillRect(x - w / 2, y, w, len);
    g.beginPath();
    g.arc(x, y + len, w * 0.85, 0, TAU);
    g.fill();
}

// ------------------------------------------------------
// TEXTURES  (made once, shared)
// ------------------------------------------------------
let TEX = null;

function makeTextures() {

    if (TEX) return TEX;

    const t = {};

    // ----- face (planar projection: u = x, v = y of the head) -----
    t.face = cv(512, 512, (g, w, h) => {

        // pale grey-green dead skin, darker toward the edges
        const base = g.createRadialGradient(w / 2, h * 0.5, 40, w / 2, h * 0.5, w * 0.62);
        base.addColorStop(0, "#a3a69b");
        base.addColorStop(0.6, "#8c8f84");
        base.addColorStop(1, "#5d6058");
        g.fillStyle = base;
        g.fillRect(0, 0, w, h);

        noise(g, w, h, 5000, 0.07, true);
        noise(g, w, h, 2500, 0.05, false);

        // blue-grey veins
        g.lineWidth = 1;
        for (let i = 0; i < 38; i++) {
            g.strokeStyle = "rgba(60,76,90," + (0.12 + rnd() * 0.18) + ")";
            let x = rnd() * w, y = rnd() * h;
            g.beginPath();
            g.moveTo(x, y);
            for (let k = 0; k < 7; k++) {
                x += (rnd() - 0.5) * 36;
                y += (rnd() - 0.2) * 30;
                g.lineTo(x, y);
            }
            g.stroke();
        }

        // eye positions in the texture (u = 0.5 +- 0.16, v = 0.56)
        const ex = [w * 0.34, w * 0.66];
        const ey = h * (1 - 0.565);

        // huge dark sockets (the left one is bigger)
        for (let i = 0; i < 2; i++) {
            const rx = i === 0 ? 62 : 54;
            const ry = i === 0 ? 50 : 44;
            const sg = g.createRadialGradient(ex[i], ey, 6, ex[i], ey, rx * 1.35);
            sg.addColorStop(0, "rgba(8,4,6,0.98)");
            sg.addColorStop(0.55, "rgba(22,12,16,0.85)");
            sg.addColorStop(1, "rgba(30,20,24,0)");
            g.fillStyle = sg;
            g.beginPath();
            g.ellipse(ex[i], ey, rx * 1.3, ry * 1.25, i ? 0.15 : -0.2, 0, TAU);
            g.fill();
        }

        // heavy brow shadow + a forehead gash
        g.strokeStyle = "rgba(20,12,12,0.55)";
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(w * 0.2, h * 0.38);
        g.quadraticCurveTo(w * 0.5, h * 0.33, w * 0.82, h * 0.4);
        g.stroke();

        g.strokeStyle = "rgba(70,12,10,0.9)";
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(w * 0.55, h * 0.12);
        g.lineTo(w * 0.62, h * 0.2);
        g.lineTo(w * 0.58, h * 0.27);
        g.stroke();
        blood(g, w * 0.6, h * 0.2, 22, 0.75);
        drip(g, w * 0.6, h * 0.24, 70, 5, 0.8);

        // old dried blood from the left eye down the cheek
        drip(g, ex[0] - 8, ey + 38, 120, 9, 0.55);
        drip(g, ex[0] + 12, ey + 40, 80, 6, 0.5);
        // fresh blood from the right eye
        drip(g, ex[1] + 4, ey + 36, 150, 7, 0.9);

        // scratches on the right cheek
        g.strokeStyle = "rgba(96,22,18,0.8)";
        g.lineWidth = 2.5;
        for (let i = 0; i < 4; i++) {
            g.beginPath();
            g.moveTo(w * 0.72 + i * 9, h * 0.58);
            g.lineTo(w * 0.78 + i * 10, h * 0.78);
            g.stroke();
        }

        // nose holes and the lines beside the nose
        g.fillStyle = "rgba(10,4,4,0.85)";
        g.beginPath(); g.ellipse(w * 0.465, h * 0.585, 9, 15, 0.2, 0, TAU); g.fill();
        g.beginPath(); g.ellipse(w * 0.535, h * 0.585, 9, 15, -0.2, 0, TAU); g.fill();
        g.strokeStyle = "rgba(20,14,14,0.4)";
        g.lineWidth = 3;
        g.beginPath(); g.moveTo(w * 0.42, h * 0.6); g.quadraticCurveTo(w * 0.36, h * 0.7, w * 0.33, h * 0.77); g.stroke();
        g.beginPath(); g.moveTo(w * 0.58, h * 0.6); g.quadraticCurveTo(w * 0.64, h * 0.7, w * 0.67, h * 0.77); g.stroke();

        // the mouth: too wide, dark lips, grin that curls up
        const my = h * (1 - 0.30);
        g.fillStyle = "rgba(36,12,14,0.95)";
        g.beginPath();
        g.moveTo(w * 0.24, my - 12);
        g.quadraticCurveTo(w * 0.5, my + 16, w * 0.76, my - 18);
        g.quadraticCurveTo(w * 0.5, my + 52, w * 0.24, my - 12);
        g.fill();
        // cracked lips
        g.strokeStyle = "rgba(15,6,8,0.9)";
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(w * 0.24, my - 12);
        g.quadraticCurveTo(w * 0.5, my + 16, w * 0.76, my - 18);
        g.stroke();
        blood(g, w * 0.5, my + 20, 30, 0.7);
        drip(g, w * 0.36, my + 24, 90, 8, 0.85);
        drip(g, w * 0.62, my + 26, 130, 10, 0.9);
        drip(g, w * 0.7, my + 16, 60, 5, 0.7);

        // chin bruise and stubble
        g.fillStyle = "rgba(52,34,50,0.35)";
        g.beginPath(); g.ellipse(w * 0.5, h * 0.88, 60, 34, 0, 0, TAU); g.fill();
        noise(g, w, h, 1800, 0.18, true);
    });

    // ----- generic dirty skin for neck / hands / arms -----
    t.skin = cv(256, 256, (g, w, h) => {
        g.fillStyle = "#8f9288";
        g.fillRect(0, 0, w, h);
        noise(g, w, h, 2400, 0.1, true);
        g.strokeStyle = "rgba(58,74,88,0.2)";
        for (let i = 0; i < 20; i++) {
            let x = rnd() * w, y = rnd() * h;
            g.beginPath(); g.moveTo(x, y);
            for (let k = 0; k < 5; k++) { x += (rnd() - 0.5) * 24; y += (rnd() - 0.5) * 24; g.lineTo(x, y); }
            g.stroke();
        }
        // dirt + blood
        for (let i = 0; i < 12; i++) {
            g.fillStyle = "rgba(40,30,22," + (0.1 + rnd() * 0.25) + ")";
            g.beginPath(); g.arc(rnd() * w, rnd() * h, 6 + rnd() * 18, 0, TAU); g.fill();
        }
        for (let i = 0; i < 6; i++) blood(g, rnd() * w, rnd() * h, 14 + rnd() * 16, 0.8);
    });

    // ----- shirt: faded maroon, wrinkled, stained, torn -----
    t.shirt = cv(512, 512, (g, w, h) => {
        const grad = g.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, "#5a1b1d");
        grad.addColorStop(1, "#431314");
        g.fillStyle = grad;
        g.fillRect(0, 0, w, h);
        noise(g, w, h, 9000, 0.1, true);
        noise(g, w, h, 5000, 0.06, false);
        // wrinkles
        for (let i = 0; i < 60; i++) {
            const x = rnd() * w;
            g.strokeStyle = "rgba(10,2,2," + (0.12 + rnd() * 0.22) + ")";
            g.lineWidth = 1 + rnd() * 3;
            g.beginPath();
            g.moveTo(x, rnd() * h * 0.3);
            g.bezierCurveTo(x + 30, h * 0.35, x - 30, h * 0.7, x + (rnd() - 0.5) * 50, h);
            g.stroke();
        }
        // faded patches
        for (let i = 0; i < 14; i++) {
            g.fillStyle = "rgba(120,80,70," + (0.05 + rnd() * 0.1) + ")";
            g.beginPath(); g.arc(rnd() * w, rnd() * h, 20 + rnd() * 60, 0, TAU); g.fill();
        }
        // mud
        for (let i = 0; i < 16; i++) {
            g.fillStyle = "rgba(38,28,18," + (0.18 + rnd() * 0.3) + ")";
            g.beginPath(); g.ellipse(rnd() * w, h * (0.5 + rnd() * 0.5), 10 + rnd() * 40, 8 + rnd() * 24, rnd(), 0, TAU); g.fill();
        }
        // dried + fresh blood
        for (let i = 0; i < 9; i++) blood(g, rnd() * w, rnd() * h, 30 + rnd() * 50, 0.7);
        for (let i = 0; i < 6; i++) drip(g, rnd() * w, h * 0.3 + rnd() * h * 0.3, 60 + rnd() * 150, 6 + rnd() * 8, 0.8);
        // a dark ring of blood round the collar
        g.fillStyle = "rgba(60,4,4,0.55)";
        g.fillRect(0, 0, w, 36);
        // seams
        g.strokeStyle = "rgba(0,0,0,0.35)";
        g.lineWidth = 2;
        g.setLineDash([6, 5]);
        g.beginPath(); g.moveTo(w * 0.5, 0); g.lineTo(w * 0.5, h); g.stroke();
        g.setLineDash([]);
    });

    // ----- trousers: worn charcoal black, mud + blood -----
    t.pants = cv(256, 512, (g, w, h) => {
        g.fillStyle = "#26272a";
        g.fillRect(0, 0, w, h);
        noise(g, w, h, 6000, 0.12, true);
        noise(g, w, h, 3000, 0.07, false);
        for (let i = 0; i < 40; i++) {
            const x = rnd() * w;
            g.strokeStyle = "rgba(0,0,0," + (0.15 + rnd() * 0.25) + ")";
            g.lineWidth = 1 + rnd() * 3;
            g.beginPath(); g.moveTo(x, rnd() * h); g.lineTo(x + (rnd() - 0.5) * 40, rnd() * h); g.stroke();
        }
        // knees worn out
        g.fillStyle = "rgba(70,70,74,0.28)";
        g.beginPath(); g.ellipse(w * 0.5, h * 0.5, 50, 36, 0, 0, TAU); g.fill();
        for (let i = 0; i < 22; i++) {
            g.fillStyle = "rgba(48,36,22," + (0.2 + rnd() * 0.35) + ")";
            g.beginPath(); g.ellipse(rnd() * w, h * (0.45 + rnd() * 0.55), 8 + rnd() * 34, 6 + rnd() * 22, rnd(), 0, TAU); g.fill();
        }
        for (let i = 0; i < 7; i++) blood(g, rnd() * w, rnd() * h, 24 + rnd() * 34, 0.7);
        // torn hem
        g.fillStyle = "rgba(0,0,0,0.5)";
        for (let x = 0; x < w; x += 9) g.fillRect(x, h - 8 - rnd() * 22, 9, 30);
    });

    // ----- bloodshot eyeball -----
    t.eye = cv(128, 128, (g, w, h) => {
        g.fillStyle = "#d8d0b8";
        g.fillRect(0, 0, w, h);
        g.strokeStyle = "rgba(160,20,20,0.8)";
        for (let i = 0; i < 46; i++) {
            const a = rnd() * TAU;
            g.lineWidth = 0.8 + rnd() * 1.4;
            g.beginPath();
            g.moveTo(w / 2 + Math.cos(a) * 30, h / 2 + Math.sin(a) * 30);
            g.quadraticCurveTo(
                w / 2 + Math.cos(a + 0.2) * 52, h / 2 + Math.sin(a + 0.2) * 52,
                w / 2 + Math.cos(a - 0.1) * 70, h / 2 + Math.sin(a - 0.1) * 70
            );
            g.stroke();
        }
        g.fillStyle = "rgba(120,0,0,0.25)";
        g.fillRect(0, 0, w, h);
        // small dull iris + tiny pupil: the rest of the eye is white and red
        const ig = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, 11);
        ig.addColorStop(0, "#050505");
        ig.addColorStop(0.35, "#050505");
        ig.addColorStop(0.4, "#5a544c");
        ig.addColorStop(1, "#26221e");
        g.fillStyle = ig;
        g.beginPath(); g.arc(w / 2, h / 2, 11, 0, TAU); g.fill();
        g.fillStyle = "#030303";
        g.beginPath(); g.arc(w / 2, h / 2, 3.2, 0, TAU); g.fill();
    });

    // ----- black, greasy, matted hair -----
    t.hair = cv(256, 256, (g, w, h) => {
        g.fillStyle = "#080707";
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 420; i++) {
            const x = rnd() * w;
            g.strokeStyle = "rgba(" + (30 + rnd() * 30) + "," + (26 + rnd() * 24) + "," + (24 + rnd() * 22) + "," + (0.25 + rnd() * 0.5) + ")";
            g.lineWidth = 0.6 + rnd() * 1.6;
            g.beginPath();
            g.moveTo(x, 0);
            g.bezierCurveTo(x + (rnd() - 0.5) * 18, h * 0.3, x + (rnd() - 0.5) * 18, h * 0.65, x + (rnd() - 0.5) * 22, h);
            g.stroke();
        }
        // grease and dirt
        for (let i = 0; i < 18; i++) {
            g.fillStyle = "rgba(60,52,44," + (0.05 + rnd() * 0.1) + ")";
            g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 6 + rnd() * 22, 3 + rnd() * 10, 0, 0, TAU); g.fill();
        }
    });

    // ----- old iron chain: dark, pitted, rusty iron (albedo + roughness) -----
    // x runs along the wire of a link, y round it.  Every blotch is drawn three times (x-W, x, x+W) so the picture tiles with no seam.
    {
        const W = 256, H = 128;
        const shapes = [];
        const add = (o) => shapes.push(o);
        // soft mottling: lighter and darker patches of old metal
        for (let i = 0; i < 110; i++) add({ k: "blob", x: rnd() * W, y: rnd() * H, rx: 6 + rnd() * 26, ry: 3 + rnd() * 10, c: rnd() < 0.55 ? [16, 14, 13] : [88, 82, 76], a: 0.07 + rnd() * 0.13, r: 0 });
        // worn, brighter streaks where links rub on each other
        for (let i = 0; i < 46; i++) add({ k: "line", x: rnd() * W, y: rnd() * H, l: 18 + rnd() * 80, c: [150, 142, 132], a: 0.10 + rnd() * 0.22, w: 0.6 + rnd() * 1.4, r: 1 });
        // rust: clusters of orange-brown blotches (rough, matte)
        for (let i = 0; i < 20; i++) {
            const cx = rnd() * W, cy = rnd() * H, n = 8 + Math.floor(rnd() * 20), sp = 8 + rnd() * 16;
            for (let j = 0; j < n; j++) add({ k: "blob", x: cx + (rnd() - 0.5) * sp * 2.2, y: cy + (rnd() - 0.5) * sp, rx: 2 + rnd() * 8, ry: 1.5 + rnd() * 5, c: rnd() < 0.7 ? [112 + rnd() * 34, 52 + rnd() * 22, 22 + rnd() * 10] : [74, 34, 16], a: 0.22 + rnd() * 0.4, r: 2 });
        }
        // pitting
        for (let i = 0; i < 520; i++) add({ k: "blob", x: rnd() * W, y: rnd() * H, rx: 0.5 + rnd() * 1.5, ry: 0.5 + rnd() * 1.5, c: [6, 5, 5], a: 0.45 + rnd() * 0.45, r: 3 });
        // fine scratches across the wire
        for (let i = 0; i < 60; i++) add({ k: "line", x: rnd() * W, y: rnd() * H, l: 3 + rnd() * 12, c: [120, 114, 106], a: 0.12 + rnd() * 0.2, w: 0.5, r: 1, ang: 0.9 + rnd() * 1.2 });
        const paint = (g, rough) => {
            for (const sh of shapes) {
                for (const dx of [-W, 0, W]) {
                    let col, a = sh.a;
                    if (rough) {
                        // 0 = mottling (neutral), 1 = worn metal (smoother), 2 = rust (rough), 3 = pits (rough)
                        const v = sh.r === 1 ? 62 : sh.r === 2 ? 236 : sh.r === 3 ? 215 : 150;
                        col = [v, v, v]; if (sh.r === 0) a *= 0.4;
                    } else col = sh.c;
                    g.fillStyle = g.strokeStyle = "rgba(" + (col[0] | 0) + "," + (col[1] | 0) + "," + (col[2] | 0) + "," + a + ")";
                    if (sh.k === "blob") { g.beginPath(); g.ellipse(sh.x + dx, sh.y, sh.rx, sh.ry, 0, 0, TAU); g.fill(); }
                    else { g.lineWidth = sh.w; const an = sh.ang || 0; g.beginPath(); g.moveTo(sh.x + dx, sh.y); g.lineTo(sh.x + dx + Math.cos(an) * sh.l, sh.y + Math.sin(an) * sh.l); g.stroke(); }
                }
            }
        };
        t.iron = cv(W, H, (g) => { g.fillStyle = "#34302d"; g.fillRect(0, 0, W, H); paint(g, false); });
        t.ironRough = cv(W, H, (g) => { g.fillStyle = "rgb(150,150,150)"; g.fillRect(0, 0, W, H); paint(g, true); }, false);
        t.iron.wrapS = t.iron.wrapT = THREE.RepeatWrapping;
        t.ironRough.wrapS = t.ironRough.wrapT = THREE.RepeatWrapping;
    }

    TEX = t;

    return t;
}

// ------------------------------------------------------
// MATERIALS
// ------------------------------------------------------
let MAT = null;

function makeMaterials() {

    if (MAT) return MAT;

    const t = makeTextures();

    const std = (o) => new THREE.MeshStandardMaterial(o);

    MAT = {
        face: std({ map: t.face, color: 0x938d88, roughness: 0.86, bumpMap: t.face, bumpScale: 1.1, emissive: 0x140f0c, emissiveIntensity: 0.3 }),
        skin: std({ map: t.skin, color: 0x9d9790, roughness: 0.86, bumpMap: t.skin, bumpScale: 0.6, emissive: 0x140f0c, emissiveIntensity: 0.3 }),
        dirtyTip: std({ color: 0x4a2a22, roughness: 0.9, emissive: 0x100804, emissiveIntensity: 0.5 }),
        shirt: std({ map: t.shirt, color: 0x8c7676, roughness: 0.97, bumpMap: t.shirt, bumpScale: 1.4, side: THREE.DoubleSide, emissive: 0x160606, emissiveIntensity: 0.3 }),
        pants: std({ map: t.pants, color: 0xa0a0a0, roughness: 0.96, bumpMap: t.pants, bumpScale: 1.0, emissive: 0x08080a, emissiveIntensity: 0.35 }),
        shoe: std({ color: 0x2c2118, roughness: 0.92, emissive: 0x0c0806, emissiveIntensity: 0.5 }),
        sole: std({ color: 0x0e0e0e, roughness: 1 }),
        hair: std({ map: t.hair, bumpMap: t.hair, bumpScale: 1.5, color: 0xbbbbbb, roughness: 1, emissive: 0x030202, emissiveIntensity: 0.4 }),
        lip: std({ color: 0x2a1a1c, roughness: 0.95, emissive: 0x080404, emissiveIntensity: 0.2 }),
        eye: std({ map: t.eye, color: 0xb8aea6, roughness: 0.7, emissive: 0x180303, emissiveIntensity: 0.18 }),
        socket: new THREE.MeshBasicMaterial({ color: 0x050304 }),
        mouth: new THREE.MeshBasicMaterial({ color: 0x0a0203 }),
        teeth: std({ color: 0xb4a883, roughness: 0.6, emissive: 0x1a1608, emissiveIntensity: 0.6 }),
        teethBad: std({ color: 0x6d5f3c, roughness: 0.7, emissive: 0x100c04, emissiveIntensity: 0.5 }),
        chain: std({ map: t.iron, roughnessMap: t.ironRough, bumpMap: t.iron, bumpScale: 1.5, color: 0xcfc8c0, metalness: 0.72, roughness: 1, emissive: 0x120b08, emissiveIntensity: 0.4 }),
        shadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false })
    };

    return MAT;
}

// ------------------------------------------------------
// HEAD
// ------------------------------------------------------
function buildHead(M) {

    const head = new THREE.Group();

    const g = new THREE.SphereGeometry(1, 64, 48);

    const p = g.attributes.position;

    const uv = g.attributes.uv;

    const rx = 0.102, ry = 0.135, rz = 0.115;

    for (let i = 0; i < p.count; i++) {

        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);

        let X = x * rx, Y = y * ry, Z = z * rz;

        // long, narrow jaw and a forward chin
        if (Y < -0.015) {
            const k = clamp((-Y - 0.015) / (ry - 0.015), 0, 1);
            X *= 1 - 0.38 * Math.pow(k, 1.1);
            Z *= 1 - 0.3 * k;
            if (z > 0) Z += 0.012 * k;
        }

        // asymmetry (left side swollen, crooked jaw)
        if (X < 0) X *= 1.035;
        X += 0.004 * Y / ry;

        if (z > 0) {

            // eye sockets (sunken)
            for (const s of [-1, 1]) {
                const dx = (X - s * 0.04) / (s < 0 ? 0.03 : 0.026);
                const dy = (Y - 0.025) / (s < 0 ? 0.03 : 0.025);
                Z -= 0.024 * Math.exp(-(dx * dx + dy * dy) * 1.3);
                // hollow cheek under each eye
                const cx = (X - s * 0.058) / 0.03;
                const cy = (Y + 0.038) / 0.034;
                Z -= 0.014 * Math.exp(-(cx * cx + cy * cy));
            }

            // heavy brow ridge
            Z += 0.011 * Math.exp(-Math.pow((Y - 0.058) / 0.014, 2)) *
                Math.exp(-Math.pow(X / 0.09, 2));

            // nose
            Z += 0.018 * Math.exp(-(Math.pow(X / 0.014, 2) + Math.pow((Y + 0.008) / 0.03, 2)));

            // the mouth is a trench; temples sink a little
            Z -= 0.009 * Math.exp(-Math.pow((Y + 0.067) / 0.008, 2)) *
                (Math.abs(X) < 0.058 ? 1 : 0);
            Z -= 0.008 * Math.exp(-Math.pow((Math.abs(X) - 0.09) / 0.02, 2)) *
                Math.exp(-Math.pow((Y - 0.04) / 0.04, 2));
        }

        p.setXYZ(i, X, Y, Z);

        // planar projection for the painted face
        uv.setXY(i, 0.5 + X / 0.25, 0.5 + (Y - 0.0) / 0.32);
    }

    g.computeVertexNormals();

    const skull = new THREE.Mesh(g, M.face);

    head.add(skull);

    // ---------- ears ----------
    for (const s of [-1, 1]) {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), M.skin);
        ear.scale.set(0.45, 1.3, 0.8);
        ear.position.set(s * 0.102, -0.005, -0.012);
        head.add(ear);
    }

    // ---------- eyes ----------
    head.userData.eyes = [];

    for (const s of [-1, 1]) {

        const socket = new THREE.Mesh(
            new THREE.SphereGeometry(0.021, 14, 10), M.socket
        );
        socket.scale.set(1.2, 1.1, 0.5);
        socket.position.set(s * 0.04, 0.025, 0.07);
        head.add(socket);

        const eye = new THREE.Group();
        eye.position.set(s * 0.04, 0.025, 0.088);

        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0148, 18, 14), M.eye);
        ball.rotation.y = -Math.PI / 2;           // the iris faces forward (+z)
        eye.add(ball);

        head.add(eye);
        head.userData.eyes.push(eye);
    }

    // ---------- mouth: dark cavity + teeth (a few broken) ----------
    const cavity = new THREE.Mesh(new THREE.CircleGeometry(1, 20), M.mouth);
    cavity.scale.set(0.056, 0.011, 1);
    cavity.position.set(0, -0.0672, 0.0935);
    head.add(cavity);
    head.userData.cavity = cavity;

    const upper = new THREE.Group();
    const lower = new THREE.Group();

    for (let i = 0; i < 11; i++) {
        const u = (i - 5) / 5;
        const x = u * 0.054;
        const curve = Math.sin(u * 1.4) * 0;
        const bad = rnd() < 0.3;
        const th = new THREE.Mesh(
            new THREE.BoxGeometry(0.0065 + rnd() * 0.0025, 0.009 + rnd() * 0.007, 0.005),
            bad ? M.teethBad : M.teeth
        );
        th.position.set(x, -0.061 - rnd() * 0.002, 0.0975 - Math.abs(u) * 0.011 + curve);
        th.rotation.z = (rnd() - 0.5) * 0.35;
        th.rotation.y = -u * 0.5;
        upper.add(th);
        if (rnd() < 0.15) th.visible = false;   // missing tooth
    }

    for (let i = 0; i < 10; i++) {
        const u = (i - 4.5) / 5;
        const x = u * 0.05;
        const bad = rnd() < 0.4;
        const th = new THREE.Mesh(
            new THREE.BoxGeometry(0.006 + rnd() * 0.002, 0.008 + rnd() * 0.006, 0.0045),
            bad ? M.teethBad : M.teeth
        );
        th.position.set(x, -0.0745 + rnd() * 0.002, 0.0965 - Math.abs(u) * 0.011);
        th.rotation.z = (rnd() - 0.5) * 0.4;
        th.rotation.y = -u * 0.5;
        lower.add(th);
        if (rnd() < 0.2) th.visible = false;
    }

    // dark cracked lips (the lower one moves with the jaw)
    const upLip = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), M.lip);
    upLip.scale.set(0.062, 0.0062, 0.0075);
    upLip.position.set(0, -0.0545, 0.0925);
    head.add(upLip);

    const lowLip = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), M.lip);
    lowLip.scale.set(0.054, 0.007, 0.0075);
    lowLip.position.set(0, -0.0865, 0.0915);
    lower.add(lowLip);

    head.add(upper);
    head.add(lower);

    head.userData.jaw = lower;

    // ---------- hair: cap on the back of the skull + hanging strands + a fringe ----------
    const cap = new THREE.Mesh(
        new THREE.SphereGeometry(1, 40, 24, 0, TAU, 0, Math.PI * 0.5), M.hair
    );
    cap.scale.set(rx * 1.08, ry * 1.09, rz * 1.1);
    cap.position.set(0, 0.016, -0.012);
    cap.rotation.x = -0.55;                         // tilted back: forehead and eyes stay clear
    head.add(cap);

    const strandGeo = new THREE.ConeGeometry(0.0032, 0.17, 4, 1, true);
    strandGeo.translate(0, -0.085, 0);              // hangs down from its root

    const COUNT = 330;
    const strands = new THREE.InstancedMesh(strandGeo, M.hair, COUNT);

    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const s3 = new THREE.Vector3();
    const v3 = new THREE.Vector3();

    let n = 0;

    while (n < COUNT) {

        if (n < 46) {
            // the fringe: short strands over the forehead, above the brows
            const x = (rnd() - 0.5) * 0.15;
            const y = 0.086 + rnd() * 0.006;
            const z = rz * Math.sqrt(Math.max(0.01, 1 - (x / rx) * (x / rx) - (y / ry) * (y / ry))) + 0.004;
            v3.set(x, y, z);
            e.set(0.25 + rnd() * 0.25, (rnd() - 0.5) * 0.3, (rnd() - 0.5) * 0.5);
            s3.set(1, 0.3 + rnd() * 0.35, 1);
        }
        else {
            // back and sides: they fall to the shoulders
            const theta = 0.45 + rnd() * 0.95;
            const phi = rnd() * TAU;
            const x = Math.sin(theta) * Math.cos(phi);
            const z = Math.sin(theta) * Math.sin(phi);
            const y = Math.cos(theta);
            if (z > 0.15 && theta > 0.75) continue;           // not over the face
            v3.set(x * rx * 1.04, y * ry * 1.05 + 0.014, z * rz * 1.05 - 0.008);
            e.set(z * 0.45 + (rnd() - 0.5) * 0.25, 0, -x * 0.45 + (rnd() - 0.5) * 0.25);
            s3.set(1, 0.55 + rnd() * 0.95, 1);
        }

        q.setFromEuler(e);
        m4.compose(v3, q, s3);
        strands.setMatrixAt(n, m4);
        n++;
    }

    strands.instanceMatrix.needsUpdate = true;
    strands.frustumCulled = false;
    head.add(strands);

    return head;
}

// ------------------------------------------------------
// HAND  (palm + 4 fingers x 3 joints + thumb x 2 joints)
// ------------------------------------------------------
function buildHand(M, side) {

    const hand = new THREE.Group();

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.09, 0.026), M.skin);
    palm.position.set(0, -0.045, 0);
    hand.add(palm);

    const fingers = [];

    // long, thin, unsettling
    const lens = [[0.052, 0.036, 0.028], [0.058, 0.04, 0.03], [0.054, 0.037, 0.029], [0.044, 0.03, 0.024]];

    for (let i = 0; i < 4; i++) {

        const x = (i - 1.5) * 0.0215;

        const root = new THREE.Group();

        root.position.set(x, -0.09, 0);

        let parent = root;

        const joints = [];

        for (let j = 0; j < 3; j++) {

            const joint = new THREE.Group();

            joint.position.y = j === 0 ? 0 : -lens[i][j - 1];

            parent.add(joint);

            const seg = new THREE.Mesh(
                new THREE.CylinderGeometry(0.0074 - j * 0.0009, 0.0085 - j * 0.0009, lens[i][j], 7),
                j === 2 ? M.dirtyTip : M.skin
            );
            seg.position.y = -lens[i][j] / 2;
            joint.add(seg);

            // the dark, broken nail
            if (j === 2) {
                const nail = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.003), M.sole);
                nail.position.set(0, -lens[i][j] + 0.007, 0.006);
                joint.add(nail);
            }

            joints.push(joint);
            parent = joint;
        }

        hand.add(root);
        fingers.push({ root, joints });
    }

    // thumb
    const troot = new THREE.Group();
    troot.position.set(-side * 0.04, -0.03, 0.006);
    troot.rotation.z = side * 0.6;
    troot.rotation.y = -side * 0.5;
    hand.add(troot);

    const thumb = [];
    let tp = troot;
    for (let j = 0; j < 2; j++) {
        const joint = new THREE.Group();
        joint.position.y = j === 0 ? 0 : -0.04;
        tp.add(joint);
        const seg = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0085 - j * 0.001, 0.0095 - j * 0.001, 0.04, 7),
            j === 1 ? M.dirtyTip : M.skin
        );
        seg.position.y = -0.02;
        joint.add(seg);
        thumb.push(joint);
        tp = joint;
    }

    // curl: 0 = fully open and spread, 1 = tight fist
    hand.userData.curl = (c, jitter, t) => {
        for (let i = 0; i < 4; i++) {
            const k = clamp(c + Math.sin(t * 1.7 + i * 1.9) * jitter, 0, 1.1);
            const f = fingers[i];
            f.joints[0].rotation.x = -k * 1.25;
            f.joints[1].rotation.x = -k * 1.5;
            f.joints[2].rotation.x = -k * 1.0;
            f.root.rotation.z = (i - 1.5) * (1 - c) * 0.12 * (side);
        }
        const kt = clamp(c * 0.8 + Math.sin(t * 1.3) * jitter * 0.5, 0, 1);
        thumb[0].rotation.x = -kt * 0.5;
        thumb[1].rotation.x = -kt * 0.9;
    };

    hand.userData.curl(0.35, 0, 0);

    return hand;
}

// ------------------------------------------------------
// IRON CHAIN  (replaces the old rope)
//   - every link is a real rigid stadium-shaped (rounded rectangle) iron ring, drawn as an InstancedMesh instance
//   - a small verlet simulation (CHAIN_NODES points, 2 links per segment) gives the movement: it hangs, swings with
//     the walking arm, drags and piles up on the floor, pulls tight when tied to your neck
//   - the links are laid out along the simulated line at a FIXED pitch (arc length), so a link is never stretched
//     or squashed, and neighbouring links alternate flat / edge-on like a real chain
//   - 2 draw calls for the whole ghost (the free chain + the wrap round his fist), ~11k triangles
// ------------------------------------------------------
const LINK_L = 0.070;                 // outer length of a link (m)
const LINK_W = 0.042;                 // outer width
const LINK_R = 0.006;                 // wire radius (12 mm iron bar: a heavy chain)
const LINK_PITCH = LINK_L - 4 * LINK_R;   // inner length: how far apart interlocked links sit (0.046)
const CHAIN_NODES = 25;               // simulation points
const CHAIN_SEG = LINK_PITCH * 2;     // 2 links per segment
const CHAIN_LINKS = (CHAIN_NODES - 1) * 2;   // 48 links = 2.2 m of chain

// where the chain is wound round the fist (hand bone frame, see Chain constructor)
const GRIP_Y = 0.075, GRIP_Z = 0.037, GRIP_R = 0.07, GRIP_X0 = -0.01, GRIP_X1 = 0.04;

let LINK_GEO = null;

// one link: a closed "stadium" (two straight bars + two half circles) swept with a round wire.  Long axis = Y.
function linkGeometry() {

    if (LINK_GEO) return LINK_GEO;

    const Rc = (LINK_W - 2 * LINK_R) / 2;               // radius of the two end arcs (centre line)
    const hs = (LINK_L - 2 * LINK_R) / 2 - Rc;          // half length of the straight bars
    const per = 4 * hs + TAU * Rc;

    class Stadium extends THREE.Curve {
        getPoint(u, target) {
            const t = (target || new THREE.Vector3());
            let s = ((u % 1) + 1) % 1 * per;
            // right bar (going up), top arc, left bar (going down), bottom arc
            if (s < 2 * hs) return t.set(Rc, -hs + s, 0);
            s -= 2 * hs;
            if (s < Math.PI * Rc) { const a = s / Rc; return t.set(Rc * Math.cos(a), hs + Rc * Math.sin(a), 0); }
            s -= Math.PI * Rc;
            if (s < 2 * hs) return t.set(-Rc, hs - s, 0);
            s -= 2 * hs;
            const a = s / Rc;
            return t.set(-Rc * Math.cos(a), -hs - Rc * Math.sin(a), 0);
        }
    }

    const g = new THREE.TubeGeometry(new Stadium(), 22, LINK_R, 6, true);

    // hand-forged look: the bar is not perfectly round or smooth (tiny, deterministic bumps)
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        const n = Math.sin(x * 310 + y * 170) * Math.sin(y * 260 - z * 400) + 0.6 * Math.sin(z * 520 + x * 90);
        const k = 1 + n * 0.035;
        const cx = x, cy = y;     // push the surface in/out along the vertex normal direction
        pos.setXYZ(i, cx + g.attributes.normal.getX(i) * LINK_R * 0.06 * n, cy + g.attributes.normal.getY(i) * LINK_R * 0.06 * n, z + g.attributes.normal.getZ(i) * LINK_R * 0.06 * n);
        void k;
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();

    LINK_GEO = g;

    return g;
}

// per-link tint: some links are blacker, some rustier (instanceColor multiplies the material colour)
const _tint = new THREE.Color();
function tintLinks(mesh, seedOff) {
    for (let i = 0; i < mesh.count; i++) {
        const r = Math.abs(Math.sin((i + seedOff) * 12.9898) * 43758.5453) % 1;
        const rust = r > 0.72 ? (r - 0.72) / 0.28 : 0;
        const v = 0.62 + (Math.abs(Math.sin((i + seedOff) * 78.233) * 9631.7) % 1) * 0.38;
        _tint.setRGB(v * (1 + rust * 0.45), v * (1 + rust * 0.05), v * (1 - rust * 0.25));
        mesh.setColorAt(i, _tint);
    }
    mesh.instanceColor.needsUpdate = true;
}

export class Chain {

    constructor(scene, mats) {

        this.N = CHAIN_NODES;
        this.seg = CHAIN_SEG;
        this.pitch = LINK_PITCH;
        this.links = CHAIN_LINKS;

        this.p = [];
        this.o = [];

        for (let i = 0; i < this.N; i++) {
            this.p.push(new THREE.Vector3(0, 1, i * -this.seg));
            this.o.push(new THREE.Vector3(0, 1, i * -this.seg));
        }

        this.cum = new Float32Array(this.N);
        this.tn = [];
        this.dir = [];
        for (let i = 0; i < this.N; i++) { this.tn.push(new THREE.Vector3()); this.dir.push(new THREE.Vector3()); }

        const geo = linkGeometry();

        this.mesh = new THREE.InstancedMesh(geo, mats.chain, this.links);
        this.mesh.frustumCulled = false;
        this.mesh.name = "ghostChain";
        tintLinks(this.mesh, 0);
        scene.add(this.mesh);

        // ---- the grip: chain wound twice round the closed fist (lives on the hand bone) ----
        // Hand bone frame (measured on the GLB): the fingers curl round an axis running ACROSS the hand (X);
        // the closed fist (measured on the skinned mesh) is centred at about y = 0.075, z = 0.037 and is about 0.11 x 0.105 m in section.
        // The chain is wound round that, two turns from the thumb side to the little-finger side, and the free chain
        // leaves from the lowest point on the little-finger side (that point is the chain's anchor, this.gripAnchor).
        this.coil = new THREE.Group();
        const TURNS = 2, WRAP = Math.round(TURNS * (TAU * GRIP_R) / LINK_PITCH);
        const wrap = new THREE.InstancedMesh(geo, mats.chain, WRAP);
        wrap.frustumCulled = false;
        wrap.name = "ghostChainGrip";
        const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
        const T = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), yAx = new THREE.Vector3(0, 1, 0);
        const P0 = new THREE.Vector3(), P1 = new THREE.Vector3();
        const at = (phi, out) => out.set(GRIP_X0 + (GRIP_X1 - GRIP_X0) * (phi + TURNS * TAU) / (TURNS * TAU), GRIP_Y + GRIP_R * Math.cos(phi), GRIP_Z + GRIP_R * Math.sin(phi));
        for (let k = 0; k < WRAP; k++) {
            const phi = -TURNS * TAU + (k + 1) / WRAP * TURNS * TAU;          // the last link ends exactly at phi = 0 (the lowest point)
            at(phi, P);
            // every second link sits edge-on on top of the flat ones, so it is pushed outward (nothing sinks into the hand)
            if (k % 2) { P.y += Math.cos(phi) * 0.015; P.z += Math.sin(phi) * 0.015; }
            at(phi - 0.02, P0); at(phi + 0.02, P1);
            T.subVectors(P1, P0).normalize();
            q.setFromUnitVectors(down, T);
            q2.setFromAxisAngle(yAx, (k % 2) * Math.PI / 2);
            q.multiply(q2);
            m.compose(P, q, S);
            wrap.setMatrixAt(k, m);
        }
        tintLinks(wrap, 91);
        wrap.instanceMatrix.needsUpdate = true;
        this.coil.add(wrap);
        this.wrap = wrap;
        // the free chain starts half a link below the last wound link
        this.gripAnchor = at(0, new THREE.Vector3()).add(new THREE.Vector3(0, LINK_PITCH * 0.5, 0));

        this.floorY = 0;
        this.floorClear = 0.018;
        this._m = new THREE.Matrix4();
        this._q = new THREE.Quaternion();
        this._q2 = new THREE.Quaternion();
        this._down = new THREE.Vector3(0, -1, 0);
        this._y = new THREE.Vector3(0, 1, 0);
        this._t = new THREE.Vector3();
        this._c = new THREE.Vector3();
        this._s = new THREE.Vector3(1, 1, 1);
        this._zero = new THREE.Matrix4().makeScale(0, 0, 0);
        this.visible = true;
        this.stretch = 1;          // (diagnostic) longest node distance / rest length, last frame
        this.lastHit = 0;          // (for sound) how hard the chain last landed on the floor
    }

    setVisible(v) {
        this.visible = v;
        this.mesh.visible = v;
        this.coil.visible = v;
    }

    // put the whole chain hanging from `anchor` (used when the ghost appears): straight down to the floor,
    // the rest lying on the floor behind him (never all piled on one point)
    reset(anchor) {

        const fy = this.floorY + this.floorClear;
        let y = anchor.y, x = anchor.x, z = anchor.z, down = true;
        const ax = 0.6, az = 0.8;

        for (let i = 0; i < this.N; i++) {

            if (i > 0) {
                if (down && y - this.seg > fy) y -= this.seg;
                else { down = false; x += ax * this.seg; z += az * this.seg; y = fy; }
            }

            this.p[i].set(x, y, z);
            this.o[i].copy(this.p[i]);
        }

        this.lastHit = 0;
    }

    // anchor = hand (world), end = optional point the end is tied to
    // body = {x, z, r, h0, h1}: a capsule the chain must not enter
    update(dt, anchor, end, body, floorY, taut) {

        if (!this.visible) return;

        dt = Math.min(dt, 0.04);

        if (dt <= 0) return;

        this.floorY = floorY;
        this.tied = !!end;

        const N = this.N, P = this.p, O = this.o, fy = floorY + this.floorClear;

        // ---- integrate: iron is heavy, so little air drag and a lot of floor friction ----
        const g = -9.8 * dt * dt;
        const damp = Math.pow(0.9, dt * 60 * 0.18);     // ~0.981 per 60 Hz frame, frame-rate independent

        let hit = 0;

        for (let i = 1; i < N; i++) {

            const p = P[i], o = O[i];

            const vx = (p.x - o.x) * damp;
            const vy = (p.y - o.y) * damp;
            const vz = (p.z - o.z) * damp;

            o.copy(p);

            p.x += vx;
            p.y += vy + g;
            p.z += vz;

            if (p.y < fy) {
                if (vy < -0.012) hit = Math.max(hit, -vy / dt);     // m/s the link landed with
                p.y = fy;
                o.x = lerp(o.x, p.x, 0.5);         // friction: it drags rather than slides
                o.z = lerp(o.z, p.z, 0.5);
                o.y = p.y;
            }
        }

        if (hit > 0) this.lastHit = Math.max(hit, this.lastHit * 0.9); else this.lastHit *= 0.9;

        // ---- constraints: fixed segment length (links never stretch), hand pins the start ----
        const len = this.seg;
        const ITER = end ? 40 : 8;          // two fixed ends need many more sweeps to stay taut and not stretch

        // one length constraint between node i and i+1 (the hand end is pinned; so is the far end if it is tied)
        const link = (i) => {

            const a = P[i], b = P[i + 1];

            const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;

            const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;

            const diff = (d - len) / d;

            const wa = i === 0 ? 0 : 0.5;
            const wb = (i + 1 === N - 1 && end) ? 0 : (i === 0 ? 1 : 0.5);

            a.x += dx * diff * wa; a.y += dy * diff * wa; a.z += dz * diff * wa;
            b.x -= dx * diff * wb; b.y -= dy * diff * wb; b.z -= dz * diff * wb;
        };

        for (let it = 0; it < ITER; it++) {

            P[0].copy(anchor);

            if (end) P[N - 1].copy(end);

            // sweep down the chain and back up again: a fast-moving hand is felt along the whole length at once
            // (a single direction leaves the links nearest the hand stretched)
            for (let i = 0; i < N - 1; i++) link(i);
            for (let i = N - 2; i >= 0; i--) link(i);

            // keep out of the ghost's body (a vertical capsule)
            if (body) {
                for (let i = 2; i < N; i++) {
                    const p = P[i];
                    if (p.y < body.h0 || p.y > body.h1) continue;
                    const dx = p.x - body.x, dz = p.z - body.z;
                    const d2 = dx * dx + dz * dz;
                    if (d2 < body.r * body.r) {
                        const d = Math.sqrt(d2) || 1e-4;
                        p.x = body.x + dx / d * body.r;
                        p.z = body.z + dz / d * body.r;
                    }
                }
            }

            for (let i = 1; i < N; i++) if (P[i].y < fy) P[i].y = fy;
        }

        // follow-the-leader: iron does not stretch.  Walking out from the hand, every node is put exactly one segment
        // from its parent (on the floor the node slides along it).  The same shift is added to the node's previous
        // position, so the correction never turns into speed.  (Skipped while the far end is tied to something: then the
        // solver above has to find the sag between two fixed points.)
        if (!end) {
            for (let i = 1; i < N; i++) {
                const a = P[i - 1], b = P[i], o = O[i];
                let dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
                const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
                if (Math.abs(d - len) < 1e-5) continue;
                const k = len / d;
                let nx = a.x + dx * k, ny = a.y + dy * k, nz = a.z + dz * k;
                if (ny < fy) {
                    ny = fy;
                    const v = Math.max(len * len - (fy - a.y) * (fy - a.y), 0);
                    const h = Math.hypot(dx, dz) || 1e-6, kh = Math.sqrt(v) / h;
                    nx = a.x + dx * kh; nz = a.z + dz * kh;
                }
                o.x += nx - b.x; o.y += ny - b.y; o.z += nz - b.z;
                b.x = nx; b.y = ny; b.z = nz;
            }
        }

        // a whisper of bending stiffness (iron links do not fold sharply on the spot): pull each node a little toward
        // the middle of its neighbours, once, after the length constraints
        for (let i = 1; i < N - 1; i++) {
            if (end && i === N - 2) continue;
            const a = P[i - 1], b = P[i + 1], p = P[i];
            p.x += ((a.x + b.x) * 0.5 - p.x) * 0.02;
            p.y += ((a.y + b.y) * 0.5 - p.y) * 0.02;
            p.z += ((a.z + b.z) * 0.5 - p.z) * 0.02;
            if (p.y < fy) p.y = fy;
        }

        this.draw();
    }

    // lay the rigid links along the simulated line at a fixed pitch
    draw() {

        const N = this.N, P = this.p, cum = this.cum, dir = this.dir, tn = this.tn;

        let maxS = 1;

        cum[0] = 0;

        for (let i = 0; i < N - 1; i++) {

            const d = dir[i].subVectors(P[i + 1], P[i]);

            const l = d.length() || 1e-6;

            maxS = Math.max(maxS, l / this.seg);

            cum[i + 1] = cum[i] + l;

            d.multiplyScalar(1 / l);
        }

        dir[N - 1].copy(dir[N - 2]);

        this.stretch = maxS;

        // smoothed tangent at each node (so the bend is spread over neighbouring links)
        tn[0].copy(dir[0]);

        for (let i = 1; i < N - 1; i++) tn[i].addVectors(dir[i - 1], dir[i]).normalize();

        tn[N - 1].copy(dir[N - 2]);

        const m = this._m, q = this._q, q2 = this._q2, t = this._t, c = this._c, s = this._s;

        let seg = 0;

        const total = cum[N - 1];

        // if the line is (a little) longer than the chain, because the far end is tied down, the links are spread over it
        // so the last link still reaches the neck (never more than 8%: links must stay in contact)
        const pitch = this.tied ? clamp(total / this.links, this.pitch, this.pitch * 1.08) : this.pitch;

        for (let k = 0; k < this.links; k++) {

            const sArc = (k + 0.5) * pitch;

            if (sArc > total + pitch * 0.5) { this.mesh.setMatrixAt(k, this._zero); continue; }

            while (seg < N - 2 && cum[seg + 1] < sArc) seg++;

            const span = (cum[seg + 1] - cum[seg]) || 1e-6;

            const u = clamp((sArc - cum[seg]) / span, 0, 1);

            c.lerpVectors(P[seg], P[seg + 1], u);

            t.lerpVectors(tn[seg], tn[seg + 1], u).normalize();

            q.setFromUnitVectors(this._down, t);

            q2.setFromAxisAngle(this._y, (k % 2) * Math.PI / 2);

            q.multiply(q2);

            m.compose(c, q, s);

            this.mesh.setMatrixAt(k, m);
        }

        this.mesh.instanceMatrix.needsUpdate = true;
    }

    dispose(scene) {
        scene.remove(this.mesh);
        // (the link geometry and the materials are shared by every chain: they stay)
    }
}

// a closed loop of chain links lying in the local XY plane (the iron loop round your neck in the ghost's scenes)
export function buildChainLoop(mats, radius) {

    const n = Math.round((TAU * radius) / LINK_PITCH);

    const mesh = new THREE.InstancedMesh(linkGeometry(), mats.chain, n);

    mesh.frustumCulled = false;

    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), P = new THREE.Vector3(), T = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);

    const yAx = new THREE.Vector3(0, 1, 0), z = new THREE.Vector3(0, 0, 1);

    for (let k = 0; k < n; k++) {

        const a = (k / n) * TAU;

        P.set(Math.cos(a) * radius, Math.sin(a) * radius, 0);

        T.set(-Math.sin(a), Math.cos(a), 0);

        q.setFromUnitVectors(yAx, T);

        q2.setFromAxisAngle(yAx, (k % 2) * Math.PI / 2);

        q.multiply(q2);

        m.compose(P, q, S);

        mesh.setMatrixAt(k, m);
    }

    tintLinks(mesh, 37);

    mesh.instanceMatrix.needsUpdate = true;

    const grp = new THREE.Group();

    grp.add(mesh);

    void z;

    return grp;
}

// ======================================================
// RAMU'S HAIR (final ending) - from the reference picture:
//   a short textured crop.  Back and sides are cut short and fade down to a clean nape,
//   the top is longer and tousled, brushed round a crown swirl, and a fringe falls forward
//   over the forehead (it stops above the eyebrows).
//   Built to sit on the model's head bone (bone-local units): no gaps, looks right from every angle.
//   head: top y = 0.203, eyebrows y = 0.09, eyes y = 0.07, face front z = 0.13
// ======================================================
function buildRamuHair(THREE, hb, mats) {

    const cx = 0, cy = 0.088, cz = 0.024, rx = 0.104, ry = 0.122, rz = 0.122;

    const sm = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

    // where the hair ends (the lower edge), by direction around the head: 0 = front, PI = back
    const edgeY = (psi) => {

        const a = Math.abs(psi);

        if (a < 0.55) return 0.150;                         // the front hairline, above the eyebrows

        if (a < 1.1) return 0.150 + (0.122 - 0.150) * sm(0.55, 1.1, a);

        if (a < 1.57) return 0.122 + (0.104 - 0.122) * sm(1.1, 1.57, a);     // above the ears

        return 0.104 + (0.026 - 0.104) * sm(1.57, 2.6, a);                   // down to the nape at the back
    };

    const base = new THREE.Color(0x0e0c0b), tipC = new THREE.Color(0x1d1a18), stub = new THREE.Color(0x070605);   // (v23) black hair

    // ---------- the cap: short hair that covers the whole skull ----------
    const SEG = 64, RINGS = 28, pos = [], col = [], idx = [];

    for (let r = 0; r <= RINGS; r++) {

        for (let s = 0; s <= SEG; s++) {

            const psi = (s / SEG) * Math.PI * 2 - Math.PI;                  // -PI .. PI, 0 = front (+z)

            const e = edgeY(psi);

            const thMax = Math.acos(Math.max(-1, Math.min(1, (e - cy) / ry)));

            const th = (r / RINGS) * thMax;

            pos.push(cx + rx * Math.sin(th) * Math.sin(psi), cy + ry * Math.cos(th), cz + rz * Math.sin(th) * Math.cos(psi));

            // fade: long at the top, shorter and darker towards the edge (earlier at the sides and back)
            const t = r / RINGS, start = Math.abs(psi) > 0.9 ? 0.4 : 0.62;

            const f = sm(start, 1.0, t);

            const c = base.clone().lerp(stub, f * (Math.abs(psi) > 0.9 ? 0.85 : 0.5));

            c.offsetHSL(0, 0, (Math.sin(psi * 23 + r * 1.7) * 0.015));

            col.push(c.r, c.g, c.b);
        }
    }

    for (let r = 0; r < RINGS; r++) {

        for (let s = 0; s < SEG; s++) {

            const a = r * (SEG + 1) + s, b = a + 1, c2 = a + SEG + 1, d = c2 + 1;

            idx.push(a, c2, b, b, c2, d);
        }
    }

    const geo = new THREE.BufferGeometry();

    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));

    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));

    geo.setIndex(idx);

    geo.computeVertexNormals();

    const capMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide, transparent: true, opacity: 0 });

    const cap = new THREE.Mesh(geo, capMat);

    cap.frustumCulled = false;

    hb.add(cap);

    mats.push(capMat);

    // ---------- tufts: the textured, tousled top (round a crown swirl) and the fringe ----------
    const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

    const up = v3(0, 1, 0);

    const tuftGeo = new THREE.ConeGeometry(0.0078, 0.04, 5);

    tuftGeo.translate(0, 0.02, 0);

    const bladeGeo = new THREE.ConeGeometry(0.0125, 0.055, 4);

    bladeGeo.translate(0, 0.0275, 0);

    const tufMat = new THREE.MeshStandardMaterial({ roughness: 0.85, transparent: true, opacity: 0 });

    mats.push(tufMat);

    let seed = 7;

    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    const place = (inst, i, p, d, lenK, widthK, flat) => {

        const q = new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize());

        const m4 = new THREE.Matrix4().compose(p, q, v3(widthK * (flat ? 1.5 : 1), lenK, widthK * (flat ? 0.55 : 1)));

        inst.setMatrixAt(i, m4);

        inst.setColorAt(i, base.clone().lerp(tipC, 0.25 + rnd() * 0.75));
    };

    // the top
    const NTOP = 1100;

    const top = new THREE.InstancedMesh(tuftGeo, tufMat, NTOP);

    for (let i = 0; i < NTOP; i++) {

        const th = Math.acos(1 - rnd() * (1 - Math.cos(1.28)));            // spread over the top ~73 degrees

        const psi = rnd() * Math.PI * 2 - Math.PI;

        const sx = Math.sin(th) * Math.sin(psi), sy = Math.cos(th), sz = Math.sin(th) * Math.cos(psi);

        const p = v3(cx + rx * 0.97 * sx, cy + ry * 0.97 * sy, cz + rz * 0.97 * sz);

        const n = v3(sx / rx, sy / ry, sz / rz).normalize();

        const tang = v3(Math.cos(psi), 0, -Math.sin(psi));                    // round the crown: a swirl

        const frontness = Math.max(0, sz);

        const d = n.clone().multiplyScalar(0.7).addScaledVector(tang, 0.5 * (psi > 0 ? 1 : -1) * Math.min(1, th * 1.6))
            .add(v3((rnd() - 0.5) * 0.7, (rnd() - 0.2) * 0.5, (rnd() - 0.5) * 0.7)).add(v3(0, 0, 0.35 * frontness));

        const len = (0.55 + rnd() * 0.65) * (0.45 + 0.55 * Math.cos(th * 0.9));

        place(top, i, p, d, len, 0.8 + rnd() * 0.6, false);
    }

    top.instanceColor.needsUpdate = true;

    top.frustumCulled = false;

    hb.add(top);

    // the fringe: two rows of flat blades brushed forward and down, ending above the eyebrows
    const NF = 70;

    const fr = new THREE.InstancedMesh(bladeGeo, tufMat, NF);

    for (let i = 0; i < NF; i++) {

        const row = i % 2;

        const psi = (((i >> 1) / (NF / 2 - 1)) * 2 - 1) * 0.66;

        const th = Math.acos(Math.max(-1, Math.min(1, ((0.152 + row * 0.03) - cy) / ry)));

        const sx = Math.sin(th) * Math.sin(psi), sy = Math.cos(th), sz = Math.sin(th) * Math.cos(psi);

        const p = v3(cx + rx * 1.0 * sx, cy + ry * sy, cz + rz * 1.0 * sz);

        const d = v3(Math.sin(psi) * 0.35 + (rnd() - 0.5) * 0.25, -0.5 + (rnd() - 0.5) * 0.15, 0.85);

        place(fr, i, p, d, 0.85 + rnd() * 0.5 + row * 0.1, 0.9 + rnd() * 0.4, true);
    }

    fr.instanceColor.needsUpdate = true;

    fr.frustumCulled = false;

    hb.add(fr);
}


// ------------------------------------------------------
// THE GHOST
// ------------------------------------------------------
// createGhostModel(scene)                 the ghost
// createGhostModel(scene, { ramu: true })  the SAME 3D model, but as the kind boy Ramu of the ending:
//   short hair, healthy skin, clean white clothes, a smile, normal eyes - nothing horror
export function createGhostModel(scene, opts) {

    opts = opts || {};

    const M = makeMaterials();

    const root = new THREE.Group();

    root.name = "ghost";

    const body = new THREE.Group();          // everything that bobs / leans

    root.add(body);

    // ---------- blob shadow on the floor ----------
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 20), M.shadow);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    shadow.renderOrder = 2;
    root.add(shadow);

    // ---------- pelvis ----------
    const pelvis = new THREE.Group();
    pelvis.position.y = 1.03;
    body.add(pelvis);

    const hips = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.125, 0.2, 16), M.pants);
    hips.scale.z = 0.7;
    hips.position.y = 0.0;
    pelvis.add(hips);

    // ---------- spine / chest ----------
    const spine = new THREE.Group();
    spine.position.y = 0.08;
    pelvis.add(spine);

    const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.128, 0.122, 0.3, 18, 1, true), M.shirt);
    belly.scale.z = 0.62;
    belly.position.y = 0.14;
    spine.add(belly);

    const chest = new THREE.Group();
    chest.position.y = 0.28;
    spine.add(chest);

    const ribs = new THREE.Mesh(new THREE.CylinderGeometry(0.158, 0.13, 0.34, 20), M.shirt);
    ribs.scale.z = 0.64;
    ribs.position.y = 0.17;
    chest.add(ribs);

    // shoulders: a yoke bridging the arms, and the slope up to the neck
    const yoke = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12), M.shirt);
    yoke.scale.set(0.235, 0.06, 0.1);
    yoke.position.set(0, 0.335, 0);
    chest.add(yoke);

    const slope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.15, 0.1, 16, 1, true), M.shirt);
    slope.scale.z = 0.62;
    slope.position.y = 0.37;
    chest.add(slope);

    // torn hem strips hanging from the shirt
    const strips = [];

    for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU + 0.3;
        const strip = new THREE.Group();
        strip.position.set(Math.cos(a) * 0.12, 0.0, Math.sin(a) * 0.075);
        strip.rotation.y = -a + Math.PI / 2;
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(0.045 + rnd() * 0.03, 0.12 + rnd() * 0.12), M.shirt);
        cloth.position.y = -cloth.geometry.parameters.height / 2;
        strip.add(cloth);
        spine.add(strip);
        strips.push(strip);
    }

    // ---------- neck + head ----------
    const neck = new THREE.Group();
    neck.position.y = 0.36;
    chest.add(neck);

    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.042, 0.14, 14), M.skin);
    neckMesh.position.y = 0.05;
    neck.add(neckMesh);

    for (const s of [-1, 1]) {
        const tendon = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.1, 4, 8), M.skin);
        tendon.position.set(s * 0.02, 0.045, 0.026);
        tendon.rotation.z = s * -0.2;
        neck.add(tendon);
    }

    const adam = new THREE.Mesh(new THREE.SphereGeometry(0.013, 8, 6), M.skin);
    adam.position.set(0, 0.05, 0.036);
    adam.scale.set(0.7, 1, 0.7);
    neck.add(adam);

    const headPivot = new THREE.Group();
    headPivot.position.y = 0.11;
    neck.add(headPivot);

    const head = buildHead(M);
    head.position.set(0, 0.115, 0.012);
    headPivot.add(head);

    // ---------- arms ----------
    const arms = [];

    for (const s of [-1, 1]) {   // -1 = left, +1 = right

        const shoulder = new THREE.Group();
        shoulder.position.set(s * 0.2, 0.33, 0);
        chest.add(shoulder);

        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), M.shirt);
        shoulder.add(ball);

        const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.04, 0.4, 12), M.shirt);
        upper.position.y = -0.2;
        shoulder.add(upper);

        const elbow = new THREE.Group();
        elbow.position.y = -0.4;
        shoulder.add(elbow);

        const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.041, 10, 8), M.shirt);
        elbow.add(elbowBall);

        // sleeve (torn off half way) + bare, bloody forearm
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.16, 12, 1, true), M.shirt);
        sleeve.position.y = -0.08;
        elbow.add(sleeve);

        const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.027, 0.27, 10), M.skin);
        forearm.position.y = -0.265;
        elbow.add(forearm);

        const wrist = new THREE.Group();
        wrist.position.y = -0.41;
        elbow.add(wrist);

        const hand = buildHand(M, s);
        hand.rotation.x = 0.1;
        wrist.add(hand);

        arms.push({ shoulder, elbow, wrist, hand, side: s });
    }

    // ---------- legs ----------
    const legs = [];

    for (const s of [-1, 1]) {

        const hip = new THREE.Group();
        hip.position.set(s * 0.082, -0.04, 0);
        pelvis.add(hip);

        const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.5, 14), M.pants);
        thigh.position.y = -0.25;
        hip.add(thigh);

        const knee = new THREE.Group();
        knee.position.y = -0.5;
        hip.add(knee);

        const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), M.pants);
        knee.add(kneeBall);

        const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.04, 0.46, 12), M.pants);
        shin.position.y = -0.23;
        knee.add(shin);

        const ankle = new THREE.Group();
        ankle.position.y = -0.46;
        knee.add(ankle);

        // ragged shoe: scuffed, muddy, one lace undone
        const shoe = new THREE.Group();
        const upperS = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.075, 0.2), M.shoe);
        upperS.position.set(0, -0.03, 0.05);
        shoe.add(upperS);
        const toe = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), M.shoe);
        toe.scale.set(1, 0.75, 1.05);
        toe.position.set(0, -0.04, 0.14);
        shoe.add(toe);
        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.27), M.sole);
        sole.position.set(0, -0.075, 0.07);
        shoe.add(sole);
        ankle.add(shoe);

        legs.push({ hip, knee, ankle, side: s });
    }

    // ---------- the iron chain ----------
    const rope = new Chain(scene, M);          // (the name "rope" is kept inside this file so the rest of the rig is untouched)

    arms[1].wrist.add(rope.coil);

    rope.coil.position.set(0, -0.07, 0.01);

    // ======================================================
    // ANIMATION
    // ======================================================
    const A = {
        phase: 0,
        t: 0,
        lastSin: 0,
        glanceYaw: 0,
        glancePitch: 0,
        glanceT: 2,
        headYaw: 0,
        headPitch: 0,
        eyeYaw: 0,
        eyePitch: 0,
        lean: 0.12,
        open: 0,
        reachL: 0,
        reachR: 0,
        curlL: 0.35,
        curlR: 0.7,
        doorT: 0,
        crawl: 0,          // 0 = standing, 1 = crawling on the floor
        tiltR: 0           // the unnatural head tilt (radians)
    };

    const tmpV = new THREE.Vector3();
    const tmpL = new THREE.Vector3();
    const tmpQ = new THREE.Quaternion();
    const tmpQ2 = new THREE.Quaternion();
    const down = new THREE.Vector3(0, -1, 0);
    const handWorld = new THREE.Vector3();
    const rootInv = new THREE.Matrix4();

    const model = {

        root, body, rope, chain: rope, head, headPivot, arms, legs, pelvis, chest, strips, M,

        floorY: 0,

        onStep: null,

        // world position of the hand's grip (where the chain hangs from)
        handPos(out) {
            const w = arms[1].wrist;
            w.updateWorldMatrix(true, false);
            out.set(0, -0.09, 0.01);
            return w.localToWorld(out);
        },

        // eyes / neck position of the ghost in world space
        eyePos(out) {
            headPivot.updateWorldMatrix(true, false);
            out.set(0, 0.13, 0.05);
            return headPivot.localToWorld(out);
        },

        // p = {
        //   speed:  m/s the ghost is really moving
        //   run:    true while chasing
        //   look:   Vector3 (world) to look at, or null
        //   open:   0..1 jaw open
        //   leftTo: Vector3 (world) the left hand reaches toward, or null
        //   rightTo:Vector3 (world) the right hand pulls toward, or null
        //   door:   0..1 reaching to a door
        //   calm:   0..1 how relaxed (idle/wander) vs hunting
        // }
        update(dt, p, ropeEnd, taut) {

            A.t += dt;

            const t = A.t;

            const speed = p.speed || 0;
            const run = !!p.run;
            const moving = speed > 0.08;

            // ---------- walking cycle ----------
            const strideLen = run ? 2.3 : 1.0;

            if (moving) A.phase += TAU * (speed / strideLen) * dt;

            const walkK = clamp(speed / (run ? 4 : 1.3), 0, 1);

            const swing = Math.sin(A.phase);

            // footsteps (when the swing passes through zero)
            if (moving && ((swing >= 0) !== (A.lastSin >= 0)) && model.onStep) {
                model.onStep(swing < 0 ? 1 : -1, run);
            }

            A.lastSin = swing;

            // crawling on the floor (p.crawl = 1): the whole body goes down on hands and knees
            A.crawl = lerp(A.crawl, p.crawl ? 1 : 0, Math.min(1, dt * 2.6));

            const cr = A.crawl;

            const amp = ((run ? 0.78 : 0.34) * (1 - cr) + 0.38 * cr) * walkK;

            const legSwing = [-swing * amp, swing * amp];

            for (let i = 0; i < 2; i++) {

                const L = legs[i];

                // (crawling: the thighs point straight down, the shins trail behind on the floor)
                L.hip.rotation.x = lerp(legSwing[i] + (moving ? 0 : 0), -1.38 + legSwing[i] * 0.6, cr);
                L.hip.rotation.z = L.side * 0.02;

                const fwd = i === 0 ? swing : -swing;

                // the knee bends while the leg swings forward
                const flex = Math.max(0, Math.sin(A.phase * (i === 0 ? 1 : 1) + (i === 0 ? 1.1 : 1.1 + Math.PI)));

                L.knee.rotation.x = lerp((moving ? (0.12 + flex * (run ? 1.25 : 0.55)) * walkK : 0.04), 1.3 + Math.max(0, swing * (i ? -1 : 1)) * 0.25, cr);

                L.ankle.rotation.x = -(L.hip.rotation.x + L.knee.rotation.x) * 0.55;
            }

            // ---------- body: heavy hunch, bob, sway ----------
            const hunch = lerp(0.16, run ? 0.42 : 0.2, p.calm === undefined ? 0 : 1 - p.calm);

            A.lean = lerp(A.lean, hunch, Math.min(1, dt * 4));

            pelvis.position.y = lerp(1.03 + Math.abs(Math.cos(A.phase)) * 0.025 * walkK
                + (run ? -0.05 : 0) - Math.sin(t * 1.6) * 0.003, 0.5 + Math.abs(Math.cos(A.phase)) * 0.02 * walkK, cr);

            pelvis.rotation.z = Math.sin(A.phase) * 0.045 * walkK;
            pelvis.rotation.y = -swing * 0.1 * walkK;
            pelvis.rotation.x = 1.38 * cr;                 // crawling: the whole body pitched forward

            spine.rotation.x = A.lean * 0.55 * (1 - cr);
            chest.rotation.x = A.lean * 0.45 * (1 - cr);
            chest.rotation.y = swing * 0.14 * walkK;
            chest.rotation.z = -Math.sin(A.phase) * 0.04 * walkK + Math.sin(t * 0.7) * 0.012;

            // twitching (p.twitch = strength): a jerk through the shoulders and ribs
            const tw = p.twitch || 0;

            if (tw > 0) {

                const jerk = Math.sin(t * 41) * Math.sin(t * 13.7);

                chest.rotation.y += jerk * 0.22 * tw;
                chest.rotation.z += Math.sin(t * 37) * 0.09 * tw;
                spine.rotation.z = Math.sin(t * 29) * 0.06 * tw;
            }
            else spine.rotation.z = 0;

            // breathing
            const breathRate = run ? 5.2 : 1.5;
            const breath = Math.sin(t * breathRate);
            chest.scale.set(1 + breath * 0.012, 1 + breath * 0.018, 1 + breath * 0.012);

            for (let i = 0; i < strips.length; i++) {
                strips[i].rotation.x = Math.sin(t * 2.4 + i * 1.7) * 0.1 + walkK * 0.3 * (run ? 1.6 : 0.8);
            }

            // ---------- arms ----------
            const calm = p.calm === undefined ? 1 : p.calm;

            for (let i = 0; i < 2; i++) {

                const arm = arms[i];

                const isRight = i === 1;

                const target = isRight ? p.rightTo : p.leftTo;

                let reach = isRight ? A.reachR : A.reachL;

                reach = lerp(reach, target ? 1 : 0, Math.min(1, dt * 7));

                if (isRight) A.reachR = reach; else A.reachL = reach;

                // ----- the natural pose -----
                const armSwing = Math.sin(A.phase + (isRight ? 0 : Math.PI)) * (run ? 0.7 : 0.3) * walkK;

                let sx, sz, ex;

                if (run) {
                    // hunting: the left arm claws forward, the rope arm pumps behind
                    sx = isRight ? -0.25 + armSwing : -1.25 + armSwing * 0.3;
                    sz = arm.side * (isRight ? 0.12 : 0.1);
                    ex = isRight ? -0.6 : -0.45;
                }
                else {
                    // dead arms hanging a little forward, fingers twitching
                    sx = (isRight ? -0.2 : 0.05) + armSwing + Math.sin(t * 0.6 + i) * 0.03;
                    sz = arm.side * 0.1;
                    ex = -0.15 - Math.sin(t * 0.9 + i) * 0.04;
                }

                // crawling: the arms hang straight down to the floor and reach alternately
                if (cr > 0.01) sx = lerp(sx, -1.38 - Math.sin(A.phase + (isRight ? 0 : Math.PI)) * 0.45 * walkK, cr);

                if (tw > 0) sx += Math.sin(t * 33 + i * 2) * 0.25 * tw;

                arm.shoulder.rotation.x = lerp(arm.shoulder.rotation.x, sx, Math.min(1, dt * 8));
                arm.shoulder.rotation.z = lerp(arm.shoulder.rotation.z, sz, Math.min(1, dt * 8));
                arm.elbow.rotation.x = lerp(arm.elbow.rotation.x, ex, Math.min(1, dt * 8));

                // ----- reaching (grab, door, pulling the rope) -----
                if (reach > 0.01 && target) {

                    // direction from the shoulder to the target, in the chest frame
                    tmpV.copy(target);
                    chest.worldToLocal(tmpV);
                    tmpV.sub(arm.shoulder.position).normalize();

                    tmpQ.setFromUnitVectors(down, tmpV);

                    tmpQ2.setFromEuler(arm.shoulder.rotation);

                    tmpQ2.slerp(tmpQ, clamp(reach, 0, 1));

                    arm.shoulder.quaternion.copy(tmpQ2);

                    arm.elbow.rotation.x = lerp(arm.elbow.rotation.x, -0.25, reach);
                }

                // ----- hands -----
                const curl = isRight
                    ? lerp(0.78, 0.9, reach)
                    : (target ? lerp(0.3, 0.05, reach) : 0.32 + Math.sin(t * 0.8) * 0.06);

                arm.hand.userData.curl(curl, (calm > 0.5 ? 0.1 : 0.04), t + i * 3);
            }

            // ---------- head: looks where it is told + glances ----------
            A.glanceT -= dt;

            if (A.glanceT <= 0) {
                A.glanceT = 1.5 + rnd() * 3.5;
                A.glanceYaw = (rnd() - 0.5) * 1.5 * calm;
                A.glancePitch = (rnd() - 0.5) * 0.5 * calm;
            }

            let wantYaw = A.glanceYaw + Math.sin(t * 0.37) * 0.08;
            let wantPitch = A.glancePitch + 0.12 + Math.sin(t * 0.5) * 0.04;

            if (p.look) {

                tmpL.copy(p.look);

                headPivot.parent.worldToLocal(tmpL);

                tmpL.sub(headPivot.position);

                const yaw = Math.atan2(tmpL.x, tmpL.z);
                const pit = -Math.atan2(tmpL.y, Math.hypot(tmpL.x, tmpL.z));

                wantYaw = clamp(yaw, -1.2, 1.2);
                wantPitch = clamp(pit, -0.5, 0.6);
            }

            let hk = p.look ? Math.min(1, dt * 7) : Math.min(1, dt * 2.2);

            // the head turned far round (even looking BEHIND him) and snapped to it quickly
            if (p.headYaw !== undefined && p.headYaw !== null) {

                wantYaw = clamp(p.headYaw, -2.9, 2.9);
                hk = Math.min(1, dt * (p.headSnap ? 16 : 3.2));
            }

            A.headYaw = lerp(A.headYaw, wantYaw, hk);
            A.headPitch = lerp(A.headPitch, wantPitch, hk);

            // the unnatural tilt of the head (sideways), eased
            A.tiltR = lerp(A.tiltR, p.headTilt || 0, Math.min(1, dt * 3.5));

            const jit = tw > 0 ? Math.sin(t * 47) * 0.12 * tw : 0;

            headPivot.rotation.set(A.headPitch - A.lean * 0.6 * (1 - cr) - 1.75 * cr, A.headYaw, Math.sin(t * 0.4) * 0.05 + 0.06 + A.tiltR + jit, "YXZ");

            // eyes: they drift on their own, then snap to the target
            const ey = (p.look ? 0 : Math.sin(t * 1.3) * 0.3) + Math.sin(t * 7.1) * 0.015;
            const ep = Math.sin(t * 0.9 + 1) * 0.1;

            A.eyeYaw = lerp(A.eyeYaw, ey, Math.min(1, dt * 6));
            A.eyePitch = lerp(A.eyePitch, ep, Math.min(1, dt * 6));

            for (let i = 0; i < 2; i++) {
                const eye = head.userData.eyes[i];
                // the eyes do not quite agree with each other
                eye.rotation.set(A.eyePitch + (i ? 0.03 : -0.02), A.eyeYaw + (i ? 0.05 : -0.04), 0);
            }

            // jaw hangs open a little, wide when hunting
            const wantOpen = p.open !== undefined ? p.open : 0.12 + (Math.sin(t * 0.7) * 0.5 + 0.5) * 0.1;

            A.open = lerp(A.open, wantOpen, Math.min(1, dt * 6));

            head.userData.jaw.position.y = -A.open * 0.03;

            head.userData.cavity.scale.y = 0.012 + A.open * 0.026;
            head.userData.cavity.position.y = -0.0675 - A.open * 0.012;

            // ---------- chain ----------
            // the real (GLB) hand must already be in this frame's pose, or the chain would trail one frame behind it
            if (model.syncBones) model.syncBones();

            root.updateMatrixWorld(true);

            model.handPos(handWorld);

            const wx = root.position.x, wz = root.position.z;

            rope.update(
                dt,
                handWorld,
                ropeEnd || null,
                { x: wx, z: wz, r: 0.2, h0: model.floorY + 0.1, h1: model.floorY + 1.9 },
                model.floorY,
                !!taut
            );
        },

        // hide / show everything that belongs to the ghost
        setVisible(v) {
            root.visible = v;
            rope.setVisible(v);
        },

        // brightness of the whole figure (0..1) for fading in / out
        setFade(v) {
            // opacity on shared materials would affect every user, so we scale instead
            // (fades by shrinking into the floor / being shown or hidden)
            model._fade = v;
        },

        dispose() {
            rope.dispose(scene);
        }
    };


    // ======================================================
    // REAL 3D MODEL: assets/models/scary_ghost.glb
    // The procedural rig above keeps doing ALL the animation (walk, run, reach,
    // door grab, look-at, jaw, finger curl).  Every frame its joint rotations are
    // copied onto the bones of the GLB, so the new body moves exactly like the old
    // one and nothing in ghosts.js has to change.  If the GLB (or the loader) can't
    // be loaded the old built-in body simply stays visible.
    // ======================================================
    const baseUpdate = model.update;
    const baseHandPos = model.handPos;
    let glb = null;

    // Ramu has no chain and no scary parts
    if (opts.ramu) {
        model.setVisible = (v) => { root.visible = v; };
        rope.setVisible(false);
        shadow.visible = false;
    }

    // ---------- the kind Ramu: clean clothes, healthy skin, normal eyes, short hair, a smile ----------
    function styleRamu(g, bones) {

        // other people in the ending (the girl, her mother, her father) reuse this model with their own clothes and hair
        const OUT = opts.outfit || {};

        const tex = (w, h, draw, flip) => { const t = cv(w, h, draw, true); t.flipY = flip === true; return t; };

        const noise = (gx, w, h, n, a) => { for (let i = 0; i < n; i++) { gx.fillStyle = "rgba(0,0,0," + (Math.random() * a) + ")"; gx.fillRect(Math.random() * w, Math.random() * h, 2, 2); } };

        const skinTex = tex(256, 256, (gx, w, h) => { gx.fillStyle = "#c48c66"; gx.fillRect(0, 0, w, h); noise(gx, w, h, 900, 0.05); });

        // Ramu's final clothes: a RED shirt with BLUE CHECKS (gingham), blue denim jeans, black shoes
        const shirtTex = tex(512, 512, (gx, w, h) => {

            gx.fillStyle = "#b8302a"; gx.fillRect(0, 0, w, h);

            const B = 32;

            gx.fillStyle = "rgba(40,70,150,0.55)";

            for (let x = 0; x < w; x += B * 2) gx.fillRect(x, 0, B, h);

            for (let y = 0; y < h; y += B * 2) gx.fillRect(0, y, w, B);

            gx.strokeStyle = "rgba(20,20,60,0.22)"; gx.lineWidth = 1;

            for (let y = 0; y < h; y += 3) { gx.beginPath(); gx.moveTo(0, y); gx.lineTo(w, y); gx.stroke(); }

            noise(gx, w, h, 700, 0.04);
        });

        const pantsTex = tex(256, 256, (gx, w, h) => {

            gx.fillStyle = "#2f4f86"; gx.fillRect(0, 0, w, h);

            gx.strokeStyle = "rgba(160,190,230,0.14)"; gx.lineWidth = 1;

            for (let y = 0; y < h; y += 3) { gx.beginPath(); gx.moveTo(0, y); gx.lineTo(w, y); gx.stroke(); }

            for (let x = 0; x < w; x += 3) { gx.beginPath(); gx.moveTo(x, 0); gx.lineTo(x, h); gx.stroke(); }

            noise(gx, w, h, 900, 0.06);
        });

        // same layout as the old eye picture: a round eye on the top, a band at the bottom
        const eyeTex = tex(512, 512, (gx, w, h) => {

            gx.fillStyle = "#f1e3da"; gx.fillRect(0, 0, w, h);

            gx.fillStyle = "#f7f4ef"; gx.beginPath(); gx.arc(254, 190, 210, 0, Math.PI * 2); gx.fill();

            gx.fillStyle = "#4a2c18"; gx.beginPath(); gx.arc(254, 190, 74, 0, Math.PI * 2); gx.fill();

            gx.fillStyle = "#7a4a26"; gx.beginPath(); gx.arc(254, 190, 56, 0, Math.PI * 2); gx.fill();

            gx.fillStyle = "#0a0604"; gx.beginPath(); gx.arc(254, 190, 26, 0, Math.PI * 2); gx.fill();

            gx.fillStyle = "rgba(255,255,255,0.95)"; gx.beginPath(); gx.arc(232, 168, 11, 0, Math.PI * 2); gx.fill();

            gx.fillStyle = "#e8d8cc"; gx.fillRect(0, 400, w, 112);
        });

        const mats = [];

        g.traverse((o) => {

            if (!(o.isMesh || o.isSkinnedMesh)) return;

            const n = o.name;

            if (n === "Rags" || n === "NooseRope" || n === "TeethLower" || n === "TeethUpper") { o.visible = false; return; }

            // Ramu himself: the model's own hair is hidden; his new hair is built below (buildRamuHair)
            if (n === "Hair" && !OUT.hair && OUT.shirt === undefined) { o.visible = false; return; }

            // a good boy's hair: the model's own hair, cut to a neat short style (fringe to the brows, over the ears)
            if (n === "Hair" && o.geometry && o.geometry.index && OUT.hair !== "long") {

                const pos = o.geometry.attributes.position, src = o.geometry.index.array, keep = [];

                const cut = (v) => {
                    const x = pos.getX(v), z = pos.getZ(v);
                    const wob = 0.018 * Math.sin(x * 40 + z * 33) + 0.01 * Math.sin(x * 17 + z * 51);
                    const front = z > 0.05 ? 1.805 : (Math.abs(x) > 0.075 ? 1.7 : 1.69);
                    return front + wob;
                };

                for (let i = 0; i + 2 < src.length; i += 3) {
                    const a = src[i], b = src[i + 1], c = src[i + 2];
                    if (pos.getY(a) > cut(a) && pos.getY(b) > cut(b) && pos.getY(c) > cut(c)) keep.push(a, b, c);
                }

                if (keep.length > 300) o.geometry.setIndex(keep);
            }

            // long hair (the girl, the mother): keep it long at the back and sides, but nothing hangs over the face
            if (n === "Hair" && o.geometry && o.geometry.index && OUT.hair === "long") {

                const pos = o.geometry.attributes.position, src = o.geometry.index.array, keep = [];

                const front = (v) => pos.getZ(v) > 0.035 && pos.getY(v) < 1.86 && pos.getY(v) > 1.1;

                for (let i = 0; i + 2 < src.length; i += 3) {
                    const a = src[i], b = src[i + 1], c = src[i + 2];
                    if (!(front(a) || front(b) || front(c))) keep.push(a, b, c);
                }

                if (keep.length > 300) o.geometry.setIndex(keep);
            }

            const m = o.material.clone();

            m.transparent = true;

            m.opacity = 0;

            const clean = (map, emissive) => {

                m.map = map; m.color.set(0xffffff); m.normalMap = null; m.aoMap = null; m.emissiveMap = null;
                m.alphaMap = null; m.roughness = 0.85; m.metalness = 0; m.side = THREE.DoubleSide;
                m.emissive.set(emissive);
            };

            if (n === "Head" || n === "Body") clean(skinTex, 0x1c0f08);
            else if (n === "Shirt") clean(shirtTex, 0x3a2a28);
            else if (n === "Trousers") clean(pantsTex, 0x1c2a44);
            else if (n === "EyeL" || n === "EyeR") { clean(eyeTex, 0x1a1a1a); m.side = THREE.FrontSide; }
            else if (n === "Shoes") { m.color.set(0x101010); m.normalMap = null; m.roughness = 0.55; m.emissive.set(0x050505); }
            else if (n === "Hair") { m.color.set(0x7a5a46); m.emissive.set(0x1a0f08); m.roughness = 0.7; m.side = THREE.DoubleSide; }

            if (OUT.shirt !== undefined && n === "Shirt") { m.map = null; m.color.set(OUT.shirt); m.emissive.set(0x1a1410); }
            if (OUT.pants !== undefined && n === "Trousers") { m.map = null; m.color.set(OUT.pants); m.emissive.set(0x141210); }
            if (OUT.hairColor !== undefined && n === "Hair") { m.color.set(OUT.hairColor); }

            m.needsUpdate = true;

            o.material = m;

            mats.push(m);
        });

        // eyebrows and a SMILE, on the head bone (and Ramu's hair)
        const hb = bones["Head_08"];

        if (!OUT.hair && OUT.shirt === undefined) buildRamuHair(THREE, hb, mats);

        const browMat = new THREE.MeshStandardMaterial({ color: 0x1a120e, roughness: 1, transparent: true, opacity: 0 });

        for (const sx of [-1, 1]) {

            const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0034, 0.03, 3, 6), browMat);

            brow.position.set(sx * 0.03, 0.0925, 0.1305);

            brow.rotation.z = Math.PI / 2 + sx * 0.07;

            hb.add(brow);
        }

        mats.push(browMat);

        // the smile: a thin curved tube lying on the lips
        const pts = [];

        for (let i = -4; i <= 4; i++) {

            const x = (i / 4) * 0.027, k = (x / 0.027) * (x / 0.027);

            pts.push(new THREE.Vector3(x, 0.0045 - 0.0085 * (1 - k), 0.1455 - 0.008 * k));
        }

        const smileMat = new THREE.MeshStandardMaterial({ color: 0x8a3a2c, roughness: 0.6, transparent: true, opacity: 0 });

        hb.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.0034, 6, false), smileMat));

        mats.push(smileMat);

        model.ramu = {
            ready: true,
            setOpacity(v) { for (const m of mats) { m.opacity = v; m.transparent = v < 0.999; } }
        };
    }

    loadGhostGLB().then((gltf) => {
        try { glb = setupGLB(gltf); }
        catch (e) { console.warn("ghost model: could not use the GLB, keeping the built-in body", e); }
    }).catch((e) => console.warn("ghost model: GLB not loaded, keeping the built-in body", e));

    function underNode(o, top) {
        while (o) { if (o === top) return true; o = o.parent; }
        return false;
    }

    function setupGLB(gltf) {
        const g = gltf.scene;
        const bones = {};
        const order = [];
        g.traverse((o) => {
            if (o.isBone) { bones[o.name] = o; order.push(o); }
            if (o.isMesh || o.isSkinnedMesh) { o.frustumCulled = false; }
        });
        g.scale.setScalar(GLB_SCALE);
        root.add(g);

        if (opts.ramu) styleRamu(g, bones);

        // hide the old procedural body (but keep the chain grip in the hand)
        body.traverse((o) => { if (o.isMesh && !underNode(o, rope.coil)) o.visible = false; });

        // rest data
        const rest = new Map();
        for (const b of order) rest.set(b, { q: b.quaternion.clone(), p: b.position.clone(), wq: new THREE.Quaternion() });
        for (const b of order) {
            const r = rest.get(b);
            r.wq.copy(r.q);
            if (b.parent && rest.has(b.parent)) r.wq.premultiply(rest.get(b.parent).wq);
        }
        const hips = bones["Hips_01"];

        // right-hand side of the old rig (arms[1], legs[1]) is the +x side = "Left" bones of the GLB
        const src = {
            Hips_01: () => pelvis,
            Spine_02: () => spine,
            Spine2_04: () => chest,
            Head_08: () => headPivot,
            LeftArm_013: () => arms[1].shoulder, LeftForeArm_014: () => arms[1].elbow, LeftHand_017: () => arms[1].elbow,
            RightArm_039: () => arms[0].shoulder, RightForeArm_040: () => arms[0].elbow, RightHand_043: () => arms[0].elbow,
            LeftUpLeg_063: () => legs[1].hip, LeftLeg_064: () => legs[1].knee, LeftFoot_065: () => legs[1].ankle,
            RightUpLeg_068: () => legs[0].hip, RightLeg_069: () => legs[0].knee, RightFoot_070: () => legs[0].ankle
        };
        const blend = {
            Spine1_03: [() => spine, () => chest, 0.5],
            Neck_05: [() => chest, () => headPivot, 0.3],
            Neck1_06: [() => chest, () => headPivot, 0.55],
            Neck2_07: [() => chest, () => headPivot, 0.8]
        };

        // fingers: the old hands expose curl(c, jitter, t); remember what it was called with
        const fing = [{ side: "Left", arm: arms[1], c: 0.35, j: 0, t: 0 }, { side: "Right", arm: arms[0], c: 0.35, j: 0, t: 0 }];
        for (const f of fing) {
            const orig = f.arm.hand.userData.curl;
            f.arm.hand.userData.curl = (c, jitter, t) => { f.c = c; f.j = jitter; f.t = t; orig(c, jitter, t); };
        }

        // the chain's grip (wrapped round the fist) now sits in the GLB hand
        const handL = bones["LeftHand_017"];
        if (!opts.ramu) {
            handL.add(rope.coil);
            rope.coil.position.set(0, 0, 0);
            rope.coil.rotation.set(0, 0, 0);
        }
        // the chain hangs from where it leaves the fist (the old rope hung from (0, 0.11, 0), inside the hand)
        const handLocal = opts.ramu ? new THREE.Vector3(0, 0.11, 0) : rope.gripAnchor.clone();
        model.handPos = (out) => { handL.updateWorldMatrix(true, false); out.copy(handLocal); return handL.localToWorld(out); };

        const mouthMeshes = [];
        g.traverse((o) => { if (o.morphTargetDictionary && o.morphTargetDictionary.mouthOpen !== undefined) mouthMeshes.push(o); });

        const inv = new THREE.Quaternion(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), qc = new THREE.Quaternion();
        const fin = new Map();
        const eul = new THREE.Euler();
        const axX = new THREE.Vector3(1, 0, 0);

        const rootSpace = (grp, out) => out.copy(grp.getWorldQuaternion(qc)).premultiply(inv);

        function sync() {
            root.updateMatrixWorld(true);
            root.getWorldQuaternion(inv).invert();

            for (const b of order) {
                const r = rest.get(b);
                const pf = b.parent && fin.has(b.parent) ? fin.get(b.parent) : null;
                let want;
                const s = src[b.name], bl = blend[b.name];
                if (s) { want = rootSpace(s(), new THREE.Quaternion()).multiply(r.wq); }
                else if (bl) {
                    rootSpace(bl[0](), qa); rootSpace(bl[1](), qb);
                    want = qa.slerp(qb, bl[2]).clone().multiply(r.wq);
                }
                else {
                    want = (pf ? pf.clone() : new THREE.Quaternion()).multiply(r.q);
                }
                fin.set(b, want);
                if (pf) b.quaternion.copy(pf).invert().multiply(want);
                else b.quaternion.copy(want);
            }

            // pelvis bob / crouch
            hips.position.set(rest.get(hips).p.x, rest.get(hips).p.y + (pelvis.position.y - 1.03) / GLB_SCALE, rest.get(hips).p.z);

            // eyes
            const eyes = head.userData.eyes;
            const eb = [bones["RightEye_010"], bones["LeftEye_09"]];
            for (let i = 0; i < 2; i++) {
                if (!eb[i] || !eyes[i]) continue;
                eul.set(eyes[i].rotation.x, eyes[i].rotation.y, 0);
                eb[i].quaternion.copy(rest.get(eb[i]).q).multiply(qa.setFromEuler(eul));
            }

            // fingers (the rest pose already has a relaxed curl of about 0.3)
            for (const f of fing) {
                const names = ["Index", "Middle", "Ring", "Pinky"];
                for (let i = 0; i < 4; i++) {
                    const k = clamp(f.c + Math.sin(f.t * 1.7 + i * 1.9) * f.j, 0, 1.1) - 0.3;
                    const mult = [1.25, 1.5, 1.0];
                    for (let j = 0; j < 3; j++) {
                        const b = bones[Object.keys(bones).find((n) => n.startsWith(f.side + "Hand" + names[i] + (j + 1)))];
                        if (b) b.quaternion.copy(rest.get(b).q).multiply(qa.setFromAxisAngle(axX, k * mult[j]));
                    }
                }
                const kt = clamp(f.c * 0.8 + Math.sin(f.t * 1.3) * f.j * 0.5, 0, 1) - 0.24;
                for (let j = 0; j < 2; j++) {
                    const b = bones[Object.keys(bones).find((n) => n.startsWith(f.side + "HandThumb" + (j + 1)))];
                    if (b) b.quaternion.copy(rest.get(b).q).multiply(qa.setFromAxisAngle(axX, kt * (j ? 0.9 : 0.5)));
                }
            }

            // jaw
            const open = clamp(-head.userData.jaw.position.y / 0.03, 0, 1.2);
            for (const mm of mouthMeshes) mm.morphTargetInfluences[mm.morphTargetDictionary.mouthOpen] = open * 0.95;
        }
        return { sync };
    }

    // (the bones are synced INSIDE baseUpdate, just before the chain reads the hand: see model.syncBones)
    model.syncBones = () => { if (glb) glb.sync(); };

    model.update = function (dt, p, ropeEnd, taut) {
        baseUpdate.call(model, dt, p, ropeEnd, taut);
        if (glb) root.updateMatrixWorld(true);
    };

    return model;
}