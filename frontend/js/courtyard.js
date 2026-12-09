import * as THREE from
"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

import {
    newBuilder, M, U, anim, mulberry32, canvasTexture, once, bulb
} from "./haunted.js";

import { VOID, PIT, DOOR_Z } from "./layout.js";

// ======================================================
// THE COURTYARD GARDEN  (v55)
//
//   It is where the old hall was: the middle of the building is a sunken garden (PIT metres below
//   the ground floor), open to the sky, with a walkway round it on every floor.
//
//        north wing: doors of rooms 101-104                          z -9.5
//        ------------------------------------------------------------------
//        north walkway (3 m, roofed)
//        ------------------------------------------------------------------
//   stair |  [bed]  |   lawn   |  [bed]   |  stair                      the GARDEN  (x +-9.4, z +-6.25)
//   block |=========== main path ===========|  block                   the main path runs from the east
//        |  [bed]  |   lawn   |  [bed]   |                           end (the lobby door) to the west end
//        ------------------------------------------------------------------
//        south walkway
//        ------------------------------------------------------------------
//        south wing: doors of rooms 105-108                          z +9.5
//
//   Floors 2, 3 and the terrace look down into the garden over an iron railing; only four stone
//   columns (one in each corner of the opening) carry the floors.
//   The garden lamps use the outdoor light zone "Y".
// ======================================================

const CX = (VOID.x0 + VOID.x1) / 2;          // 0
const CZ = (VOID.z0 + VOID.z1) / 2;          // 0
const PATH_W = 2.0;
const PLAZA_R = 2.0;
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
            bark: std(0x4a392b, 1),
            leaf: [std(0x337a33, 1), std(0x3f8a3a, 1), std(0x2a6a2c, 1), std(0x4b9640, 1)],
            canopy: [std(0x2f6b2f, 1), std(0x3a7c38, 1), std(0x275c2a, 1)],
            petal: [std(0xf0a31a, 0.8), std(0xc2252b, 0.8), std(0xeae6d6, 0.8), std(0xc23a8e, 0.8), std(0x7d4fb0, 0.8), std(0xe8742a, 0.8)],
            lampGlass: new THREE.MeshBasicMaterial({ color: 0xffe2a0 })
        };
    });
}


// ======================================================
// SMALL BUILDING BLOCKS
// ======================================================

// a small picket fence along one straight side (x or z direction); it blocks the player
function fence(R, f, x0, z0, x1, z1) {
    const alongX = Math.abs(z1 - z0) < 0.01;
    const len = alongX ? Math.abs(x1 - x0) : Math.abs(z1 - z0);
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const n = Math.max(2, Math.round(len / 0.3));
    for (const y of [0.17, 0.4]) {
        R.box(f.wood, alongX ? len : 0.035, 0.05, alongX ? 0.035 : len, cx, y, cz);
    }
    for (let i = 0; i <= n; i++) {
        const t = i / n;
        const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t;
        const h = 0.56 - (i % 2 ? 0.05 : 0);
        R.box(f.wood, alongX ? 0.06 : 0.025, h, alongX ? 0.025 : 0.06, px, 0, pz);
    }
    const posts = Math.max(2, Math.round(len / 2.4) + 1);
    for (let i = 0; i < posts; i++) {
        const t = posts === 1 ? 0 : i / (posts - 1);
        R.box(f.woodDark, 0.1, 0.72, 0.1, x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t);
    }
    R.collider(alongX ? len + 0.1 : 0.22, 0.9, alongX ? 0.22 : len + 0.1, cx, 0, cz);
}

// one flower bed: soil, bushes, flowers (and a tree if asked), inside its own fence
function bed(R, f, x0, z0, x1, z1, rng, tree) {
    const w = x1 - x0, d = z1 - z0;
    R.box(f.soil, w, 0.1, d, (x0 + x1) / 2, 0, (z0 + z1) / 2);
    // bushes along the back, flowers everywhere
    const bushes = Math.round(w / 1.4);
    for (let i = 0; i < bushes; i++) {
        const bx = x0 + 0.5 + (w - 1.0) * (i + rng() * 0.6) / bushes;
        const bz = z0 + 0.35 + rng() * (d - 0.7);
        if (tree && Math.hypot(bx - tree[0], bz - tree[1]) < 0.9) continue;
        const dia = 0.45 + rng() * 0.45;
        R.sph(f.leaf[Math.floor(rng() * 4)], dia, bx, 0.1 + dia * 0.38, bz);
    }
    const flowers = Math.round(w * d * 2.2);
    for (let i = 0; i < flowers; i++) {
        const fx = x0 + 0.15 + rng() * (w - 0.3);
        const fz = z0 + 0.15 + rng() * (d - 0.3);
        if (tree && Math.hypot(fx - tree[0], fz - tree[1]) < 0.5) continue;
        const h = 0.14 + rng() * 0.26;
        R.cyl(f.stem, 0.012, h, fx, 0.1, fz);
        const colour = Math.floor((i * 7 + Math.floor(fx * 3)) % 6);
        R.sph(f.petal[colour], 0.09 + rng() * 0.05, fx, 0.1 + h, fz);
    }
    // the fence round it
    fence(R, f, x0, z0, x1, z0);
    fence(R, f, x0, z1, x1, z1);
    fence(R, f, x0, z0, x0, z1);
    fence(R, f, x1, z0, x1, z1);
    // a tree (a neem: thin trunk, several round clumps of leaves)
    if (tree) {
        const [tx, tz] = tree;
        R.cyl(f.bark, 0.34, 2.7, tx, 0.1, tz);
        R.cyl(f.bark, 0.14, 1.1, tx + 0.35, 1.9, tz, { rz: -0.8 });
        R.cyl(f.bark, 0.14, 1.0, tx - 0.3, 2.1, tz + 0.1, { rz: 0.8 });
        for (let i = 0; i < 7; i++) {
            const dia = 1.1 + rng() * 0.9;
            R.sph(f.canopy[i % 3], dia, tx + (rng() - 0.5) * 1.8, 3.1 + rng() * 1.3, tz + (rng() - 0.5) * 1.3);
        }
        R.collider(0.6, 3.2, 0.6, tx, 0, tz);
    }
}

// the stone fountain in the middle of the plaza (dry and mossy: the water is black and still)
function fountain(R, f) {
    R.cyl(f.stoneDark, PLAZA_R * 2 + 0.3, 0.1, CX, 0, CZ);
    R.cyl(f.flag, PLAZA_R * 2, 0.14, CX, 0, CZ);
    R.cyl(f.stone, 2.0, 0.6, CX, 0.1, CZ);               // the basin wall
    R.cyl(f.water, 1.7, 0.04, CX, 0.58, CZ);             // the dark water
    R.cyl(f.stoneDark, 2.1, 0.1, CX, 0.65, CZ);          // the rim
    R.cyl(f.stone, 0.4, 1.3, CX, 0.1, CZ);               // the column
    R.cyl(f.stone, 1.1, 0.14, CX, 1.35, CZ);             // the upper bowl
    R.cyl(f.water, 0.9, 0.04, CX, 1.48, CZ);
    R.cyl(f.stone, 0.16, 0.5, CX, 1.45, CZ);
    R.sph(f.stone, 0.28, CX, 2.05, CZ);
    R.collider(2.1, 1.2, 2.1, CX, 0, CZ);
}

// a cast-iron garden lamp (a real, weak light in the outdoor zone "Y")
function lamp(R, f, x, z, dead) {
    R.cyl(f.iron, 0.14, 0.18, x, 0.1, z);
    R.cyl(f.iron, 0.07, 2.6, x, 0.1, z);
    R.box(f.iron, 0.36, 0.06, 0.36, x, 2.68, z);
    for (const [dx, dz] of [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]]) {
        R.box(f.iron, 0.025, 0.4, 0.025, x + dx, 2.72, z + dz);
    }
    R.box(f.iron, 0.4, 0.05, 0.4, x, 3.12, z);
    bulb(R, x, z, dead, "Y", { y: 2.92, top: 3.1, color: 0xf3dcaa, light: 0xe8cf9a });
}

// stone bench
function bench(R, f, x, z, alongX) {
    const w = alongX ? 1.7 : 0.5, d = alongX ? 0.5 : 1.7;
    R.box(f.stone, w, 0.08, d, x, 0.42, z);
    for (const s of [-1, 1]) {
        R.box(f.stoneDark, alongX ? 0.14 : 0.5, 0.42, alongX ? 0.5 : 0.14, x + (alongX ? s * 0.7 : 0), 0, z + (alongX ? 0 : s * 0.7));
    }
    R.collider(w, 0.9, d, x, 0, z);
}


// ======================================================
// THE GROUND-FLOOR GARDEN  (a pit: the ground floor has a hole here, the lawn is PIT lower)
// ======================================================

function buildGarden(scene, cs, interaction) {
    const f = G();
    const rng = mulberry32(5454);
    const ctx = { scene, cs, floorNumber: 1, floorHeight: 0, interaction };
    const R = newBuilder(ctx, 0, -PIT, 0);            // everything below is measured from the lawn
    const W = VOID.x1 - VOID.x0, D = VOID.z1 - VOID.z0;
    const yw = -PIT;                                  // world height of the lawn

    // the player walks on the lawn: no ground floor here, a platform PIT lower instead
    cs.holes.push({ x0: VOID.x0, x1: VOID.x1, z0: VOID.z0, z1: VOID.z1, on: true });
    cs.platforms.push({ x0: VOID.x0, x1: VOID.x1, z0: VOID.z0, z1: VOID.z1, y: yw });

    // ---- the lawn and the main path (flat decals over the lawn) ----
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(W, D), f.grass);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(CX, yw + 0.02, CZ);
    scene.add(lawn);
    const flat = (w, d, x, z, y) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), f.flag);
        m.rotation.x = -Math.PI / 2;
        m.position.set(x, yw + y, z);
        const uv = m.geometry.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 2.4, uv.getY(i) * d / 2.4);
        scene.add(m);
    };
    flat(W, PATH_W, CX, CZ, 0.035);                    // THE way: from the east end to the west end

    // ---- the retaining wall of the pit and its stone coping ----
    const wallH = PIT + 0.06;
    R.box(f.stoneDark, W + 0.6, wallH, 0.3, CX, 0, VOID.z0 - 0.15);
    R.box(f.stoneDark, W + 0.6, wallH, 0.3, CX, 0, VOID.z1 + 0.15);
    R.box(f.stoneDark, 0.3, wallH, D, VOID.x0 - 0.15, 0, CZ);
    R.box(f.stoneDark, 0.3, wallH, D, VOID.x1 + 0.15, 0, CZ);

    // ---- four beds, each with its own small fence; the middle strip stays open lawn ----
    const pw = PATH_W / 2;
    const bx0 = VOID.x0 + 0.5, bx1 = VOID.x1 - 0.5;
    const inner = PLAZA_R + 1.2;                       // the beds start outside the plaza
    const nz0 = VOID.z0 + 0.55, nz1 = CZ - pw - 0.8;
    const sz0 = CZ + pw + 0.8, sz1 = VOID.z1 - 0.55;
    bed(R, f, bx0, nz0, CX - inner, nz1, rng, [-6.3, (nz0 + nz1) / 2]);
    bed(R, f, CX + inner, nz0, bx1, nz1, rng, [6.3, (nz0 + nz1) / 2]);
    bed(R, f, bx0, sz0, CX - inner, sz1, rng, [-6.3, (sz0 + sz1) / 2]);
    bed(R, f, CX + inner, sz0, bx1, sz1, rng, [6.3, (sz0 + sz1) / 2]);

    // ---- the fountain in the middle of the main path ----
    fountain(R, f);

    // ---- lamps in the beds (beside the path), two benches on the lawn ----
    lamp(R, f, -3.9, nz1 - 0.1, false);
    lamp(R, f, 3.9, nz1 - 0.1, true);
    lamp(R, f, -3.9, sz0 + 0.1, true);
    lamp(R, f, 3.9, sz0 + 0.1, false);
    bench(R, f, 0, -3.4, true);
    bench(R, f, 0, 3.4, true);

    // ---- round shrubs on the open lawn ----
    for (const [sx, sz] of [[-2.2, -5.4], [2.2, -5.4], [-2.2, 5.4], [2.2, 5.4], [-2.6, -3.0], [2.6, 3.0]]) {
        const dia = 0.6 + rng() * 0.3;
        R.sph(f.leaf[Math.floor(rng() * 4)], dia, sx, dia * 0.4, sz);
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