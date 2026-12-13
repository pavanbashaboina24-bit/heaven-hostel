import * as THREE from
"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

import {
    newBuilder, M, U, anim, mulberry32, canvasTexture, once, bulb
} from "./haunted.js";

import { VOID, PIT, DOOR_Z } from "./layout.js";

// ======================================================
// THE COURTYARD GARDEN  (v56)
//
//   It is where the old hall was: the middle of the building is ONE sunken garden (PIT = 2 feet below
//   the ground floor), open to the sky, with a walkway round it on every floor.
//
//     * one green lawn, nothing growing in it (no trees, no plants, no beds, no fences, no fountain)
//     * ONE flagstone path from the east end to the west end (the way from the lobby straight through)
//     * flower pots stand all round the edge of the lawn
//     * four short flights of 3 low steps lead down into it (east end, west end, middle of the north
//       and south side); you can also just step off the edge (a short drop)
//     * floors 2, 3 and the terrace look down over an iron railing; only four stone columns carry the floors
// ======================================================

const CX = (VOID.x0 + VOID.x1) / 2;          // 0
const CZ = (VOID.z0 + VOID.z1) / 2;          // 0
const PATH_W = 2.0;
const WALK_Z = (DOOR_Z + VOID.z1) / 2;       // the middle of a walkway (7.875)


// ======================================================
// MATERIALS
// ======================================================

function tex(w, h, draw, rx, ry) {
    const t = canvasTexture(w, h, draw, true);
    if (t && rx) t.repeat.set(rx, ry || rx);
    return t;
}

function G() {
    return once("courtyardMats", () => {
        const std = (color, r, extra) => new THREE.MeshStandardMaterial(Object.assign({ color, roughness: r === undefined ? 0.95 : r }, extra || {}));
        // moonlit lawn: deep green, blades of three greens, a few clover dots
        const grassT = tex(256, 256, (g, w, h) => {
            g.fillStyle = "#3d7a30"; g.fillRect(0, 0, w, h);
            const cols = ["#58a443", "#3f8531", "#6bbb52", "#2f6d27"];
            for (let i = 0; i < 2600; i++) {
                g.strokeStyle = cols[i % 4];
                g.lineWidth = 1 + (i % 3) * 0.4;
                const x = Math.random() * w, y = Math.random() * h, l = 4 + Math.random() * 9;
                g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 4, y - l); g.stroke();
            }
            for (let i = 0; i < 60; i++) {
                g.fillStyle = "rgba(230,230,200," + (0.15 + Math.random() * 0.2) + ")";
                g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 1 + Math.random() * 1.2, 0, 7); g.fill();
            }
        }, 8, 4);
        // flagstones: warm grey blocks with dark joints, a little moss
        const stoneT = tex(256, 256, (g, w, h) => {
            g.fillStyle = "#3a3832"; g.fillRect(0, 0, w, h);
            const rows = 4;
            for (let r = 0; r < rows; r++) {
                let x = -((r * 37) % 60);
                while (x < w) {
                    const bw = 60 + ((x * 7 + r * 13) % 50);
                    const tone = 118 + ((x * 11 + r * 29) % 34);
                    g.fillStyle = "rgb(" + tone + "," + (tone - 6) + "," + (tone - 16) + ")";
                    g.fillRect(x + 2, r * (h / rows) + 2, bw - 4, h / rows - 4);
                    for (let k = 0; k < 40; k++) {
                        g.fillStyle = "rgba(0,0,0," + Math.random() * 0.08 + ")";
                        g.fillRect(x + 2 + Math.random() * (bw - 6), r * (h / rows) + 2 + Math.random() * (h / rows - 6), 3, 3);
                    }
                    x += bw;
                }
            }
            for (let i = 0; i < 90; i++) {
                g.fillStyle = "rgba(70,100,50," + (0.1 + Math.random() * 0.18) + ")";
                g.beginPath(); g.arc(Math.random() * w, Math.random() * h, 2 + Math.random() * 5, 0, 7); g.fill();
            }
        }, 4, 4);
        return {
            grass: new THREE.MeshStandardMaterial({
                map: grassT || null, color: grassT ? 0xffffff : 0x3d7a30, roughness: 1,
                emissive: 0x24501a, emissiveMap: grassT || null, emissiveIntensity: 0.6
            }),
            flag: new THREE.MeshStandardMaterial({
                map: stoneT || null, color: stoneT ? 0xffffff : 0x77736a, roughness: 0.9,
                emissive: 0x1a1812, emissiveMap: stoneT || null, emissiveIntensity: 0.4
            }),
            stone: std(0x6f6c63, 0.9),
            stoneDark: std(0x4c4a44, 0.95),
            plaster: std(0xb09c80, 1),
            band: std(0x5a3a34, 0.9),
            soil: std(0x3a281c, 1),
            wood: std(0xcfc6ae, 0.9),
            woodDark: std(0x4a3426, 0.85),
            iron: std(0x2b2b2a, 0.6, { metalness: 0.5 }),
            water: new THREE.MeshStandardMaterial({ color: 0x0b1a1c, roughness: 0.08, metalness: 0.4 }),
            stem: std(0x2f5a2c, 1),
            clay: std(0xa4553a, 0.9),
            clayDark: std(0x7d3f2b, 0.9),
            bark: std(0x4a392b, 1),
            leaf: [std(0x337a33, 1), std(0x3f8a3a, 1), std(0x2a6a2c, 1), std(0x4b9640, 1)],
            canopy: [std(0x2f6b2f, 1), std(0x3a7c38, 1), std(0x275c2a, 1)],
            petal: [std(0xf0a31a, 0.8), std(0xc2252b, 0.8), std(0xeae6d6, 0.8), std(0xc23a8e, 0.8), std(0x7d4fb0, 0.8), std(0xe8742a, 0.8)],
            lampGlass: new THREE.MeshBasicMaterial({ color: 0xffe2a0 })
        };
    });
}


// ======================================================
// THE GROUND-FLOOR GARDEN  (a pit: the ground floor has a hole here, the lawn is PIT lower)
// ======================================================

// a terracotta flower pot with flowers (merged into the builder R)
function pot(R, f, x, z, rng, big) {
    const d = big ? 0.5 : 0.36, h = big ? 0.42 : 0.3;
    R.cyl(f.clay, d, h, x, 0, z);
    R.cyl(f.clayDark, d + 0.07, 0.06, x, h - 0.04, z);          // the rim
    R.cyl(f.soil, d - 0.06, 0.02, x, h + 0.01, z);
    const n = big ? 7 : 4;
    for (let i = 0; i < n; i++) {
        const a = rng() * 6.28, r = rng() * (d * 0.28);
        const fx = x + Math.cos(a) * r, fz = z + Math.sin(a) * r;
        const fh = 0.16 + rng() * 0.2;
        R.cyl(f.stem, 0.012, fh, fx, h, fz);
        R.sph(f.petal[Math.floor(rng() * 6)], 0.1 + rng() * 0.05, fx, h + fh, fz);
    }
    R.sph(f.leaf[Math.floor(rng() * 4)], d * 0.75, x, h + 0.08, z);        // a little green under the flowers
}

function buildGarden(scene, cs, interaction) {
    const f = G();
    const rng = mulberry32(5454);
    const ctx = { scene, cs, floorNumber: 1, floorHeight: 0, interaction };
    const R = newBuilder(ctx, 0, -PIT, 0);            // everything below is measured from the lawn
    const W = VOID.x1 - VOID.x0, D = VOID.z1 - VOID.z0;
    const yw = -PIT;                                  // world height of the lawn
    const SW = 1.2;                                   // half the width of a flight of steps
    const SD = 0.5;                                   // depth of one step
    const RISE = PIT / 3;

    // ---- the player walks on the lawn: no ground floor here, a platform PIT lower instead ----
    cs.holes.push({ x0: VOID.x0, x1: VOID.x1, z0: VOID.z0, z1: VOID.z1, on: true });
    cs.platforms.push({ x0: VOID.x0, x1: VOID.x1, z0: VOID.z0, z1: VOID.z1, y: yw });

    // ---- the four flights of steps (2 steps + the lawn make 3 drops of 0.2 m) ----
    const flights = [
        { ax: "x", sgn: 1 }, { ax: "x", sgn: -1 },       // east end, west end (on the path)
        { ax: "z", sgn: 1 }, { ax: "z", sgn: -1 }         // middle of the south and the north side
    ];
    for (const fl of flights) {
        for (let i = 0; i < 2; i++) {
            const top = yw + RISE * (2 - i);              // i = 0: the upper step (just below the floor)
            const d0 = i * SD, d1 = (i + 1) * SD;         // distance from the edge of the pit
            let x0, x1, z0, z1;
            if (fl.ax === "x") {
                z0 = -SW; z1 = SW;
                if (fl.sgn > 0) { x1 = VOID.x1 - d0; x0 = VOID.x1 - d1; } else { x0 = VOID.x0 + d0; x1 = VOID.x0 + d1; }
            } else {
                x0 = -SW; x1 = SW;
                if (fl.sgn > 0) { z1 = VOID.z1 - d0; z0 = VOID.z1 - d1; } else { z0 = VOID.z0 + d0; z1 = VOID.z0 + d1; }
            }
            cs.platforms.push({ x0, x1, z0, z1, y: top });
            // the stone step you see (from the lawn up to its top)
            const h = top - yw;
            R.box(f.stone, x1 - x0, h, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2);
        }
    }

    // ---- the lawn and the ONE path (flat decals over the lawn) ----
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(W, D), f.grass);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(CX, yw + 0.02, CZ);
    scene.add(lawn);
    const pathLen = W - 2 * 2 * SD;                    // between the foot of the two flights at the ends
    const path = new THREE.Mesh(new THREE.PlaneGeometry(pathLen, PATH_W), f.flag);
    path.rotation.x = -Math.PI / 2;
    path.position.set(CX, yw + 0.035, CZ);
    {
        const uv = path.geometry.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * pathLen / 2.4, uv.getY(i) * PATH_W / 2.4);
    }
    scene.add(path);

    // ---- the retaining wall of the pit (a plain stone face, no collision: you may step off the edge) ----
    const wallH = PIT + 0.04;
    R.box(f.stoneDark, W + 0.6, wallH, 0.3, CX, 0, VOID.z0 - 0.15);
    R.box(f.stoneDark, W + 0.6, wallH, 0.3, CX, 0, VOID.z1 + 0.15);
    R.box(f.stoneDark, 0.3, wallH, D, VOID.x0 - 0.15, 0, CZ);
    R.box(f.stoneDark, 0.3, wallH, D, VOID.x1 + 0.15, 0, CZ);

    // ---- flower pots all round the edge of the lawn (not in front of the steps) ----
    const m = 0.4;
    for (let x = VOID.x0 + 0.6; x <= VOID.x1 - 0.6; x += 1.25) {
        if (Math.abs(x) < SW + 0.5) continue;
        pot(R, f, x, VOID.z0 + m, rng, false);
        pot(R, f, x, VOID.z1 - m, rng, false);
    }
    for (let z = VOID.z0 + 1.2; z <= VOID.z1 - 1.2; z += 1.25) {
        if (Math.abs(z) < SW + 0.5) continue;
        pot(R, f, VOID.x0 + m, z, rng, false);
        pot(R, f, VOID.x1 - m, z, rng, false);
    }
    for (const [cx, cz] of [[VOID.x0 + 0.5, VOID.z0 + 0.5], [VOID.x1 - 0.5, VOID.z0 + 0.5], [VOID.x0 + 0.5, VOID.z1 - 0.5], [VOID.x1 - 0.5, VOID.z1 - 0.5]]) {
        pot(R, f, cx, cz, rng, true);
    }
    R.finish();
}


// ======================================================
// ON EVERY FLOOR: four columns, the railing, tube lights
// ======================================================

function ringTube(R, x, z, floorNumber, dead, rotY) {
    const m = M();
    const tc = floorNumber === 3 ? 0xcfe0ff : floorNumber === 2 ? 0xc4cfdc : 0xcbd5e0;
    const zoneKey = floorNumber + "-C";
    R.box(m.iron, rotY ? 0.2 : 1.3, 0.05, rotY ? 1.3 : 0.2, x, 3.9, z);
    const mat = new THREE.MeshBasicMaterial({ color: dead ? 0x222222 : tc });
    const tube = R._m(U.box, mat, rotY ? 0.12 : 1.2, 0.04, rotY ? 1.2 : 0.12, x, 3.86, z, { keep: true });
    const b = {
        mesh: tube, mat, dead,
        phase: Math.random() * 100,
        base: new THREE.Color(dead ? 0x222222 : tc),
        zone: zoneKey, lvl: 1, tube: true,
        lightColor: floorNumber === 3 ? 0xb4c6e6 : 0xa4b4c8,
        k: floorNumber === 1 ? 1.1 : floorNumber === 2 ? 0.9 : 0.75
    };
    R._bulbs = R._bulbs || [];
    R._bulbs.push(b);
    anim.bulbs.push(b);
    if (!anim.zones[zoneKey]) anim.zones[zoneKey] = [];
    anim.zones[zoneKey].push(b);
}

function buildFloorRing(scene, cs, interaction, floorNumber, fh) {
    const f = G();
    const ctx = { scene, cs, floorNumber, floorHeight: fh, interaction };
    const R = newBuilder(ctx, 0, fh, 0);
    const covered = fh < 12;

    // ---- only four columns, one in each corner of the opening ----
    if (covered) {
        for (const x of [VOID.x0, VOID.x1]) {
            for (const z of [VOID.z0, VOID.z1]) {
                R.box(f.stoneDark, 0.7, 0.35, 0.7, x, 0, z);                // plinth
                R.box(f.plaster, 0.5, 3.45, 0.5, x, 0.35, z);               // shaft
                R.box(f.band, 0.66, 0.2, 0.66, x, 3.8, z);                  // capital band
                R.collider(0.6, 4, 0.6, x, 0, z);
            }
        }
    }

    // ---- the railing round the open garden (upper floors and the terrace) ----
    if (fh > 0) {
        const H = covered ? 1.0 : 1.15;
        const rail = (x0, z0, x1, z1) => {
            const alongX = Math.abs(z1 - z0) < 0.01;
            const len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
            const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
            for (const y of [0.32, 0.66]) {
                R.box(f.iron, alongX ? len : 0.035, 0.035, alongX ? 0.035 : len, cx, y, cz);
            }
            R.box(f.iron, alongX ? len : 0.07, 0.06, alongX ? 0.07 : len, cx, H, cz);   // handrail
            const n = Math.max(2, Math.round(len / 0.22));
            for (let i = 0; i <= n; i++) {
                const t = i / n;
                R.box(f.iron, 0.025, H, 0.025, x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t);
            }
            R.collider(alongX ? len : 0.2, 1.3, alongX ? 0.2 : len, cx, 0, cz);
        };
        const m = 0.12;     // the railing stands just inside the edge of the walkway
        rail(VOID.x0 + m, VOID.z0 + m, VOID.x1 - m, VOID.z0 + m);
        rail(VOID.x0 + m, VOID.z1 - m, VOID.x1 - m, VOID.z1 - m);
        rail(VOID.x0 + m, VOID.z0 + m, VOID.x0 + m, VOID.z1 - m);
        rail(VOID.x1 - m, VOID.z0 + m, VOID.x1 - m, VOID.z1 - m);
    }

    // ---- tube lights on the ceilings of the walkways (floors 1 - 3) ----
    if (covered) {
        let k = 0;
        for (const x of [-9, -3, 3, 9]) {
            ringTube(R, x, -WALK_Z, floorNumber, (k + floorNumber) % 4 === 0, false); k++;
            ringTube(R, x, WALK_Z, floorNumber, (k + floorNumber) % 5 === 0, false); k++;
        }
        for (const x of [VOID.x0 - 0.8, VOID.x1 + 0.8]) {
            ringTube(R, x, 0, floorNumber, (k + floorNumber) % 3 === 0, true); k++;
        }
    }

    R.finish();
}


// ======================================================
// BUILD EVERYTHING
// ======================================================

export function buildCourtyard(scene, collisionSystem, interactionSystem) {
    buildGarden(scene, collisionSystem, interactionSystem);
    buildFloorRing(scene, collisionSystem, interactionSystem, 1, 0);
    buildFloorRing(scene, collisionSystem, interactionSystem, 2, 4);
    buildFloorRing(scene, collisionSystem, interactionSystem, 3, 8);
    buildFloorRing(scene, collisionSystem, interactionSystem, 4, 12);     // the terrace: only the railing
}
