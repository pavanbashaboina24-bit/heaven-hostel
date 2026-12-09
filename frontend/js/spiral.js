import * as THREE from
"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

import { inventory } from "./inventory.js";
import { audio } from "./audio.js";
import { story } from "./story.js";
import { frameHooks, getPlayer, canvasTexture, getWallMaterial } from "./haunted.js";
import { tween } from "./secrets.js";
import { events } from "./events.js";

// ======================================================
// THE BACK STAIRS:  a round iron staircase behind the hostel
// that climbs to the terrace.
//
//   - it stands on the west side (the back) of the compound
//   - an iron cage with a LOCKED GATE closes the foot of it
//   - the key (spiral_key) lies in a random room of the hostel
//     (gen.js: rooms.gatekey, the hint is on the terrace photograph)
//   - once unlocked the gate STAYS OPEN: you can go up and come back down
//     (the "you are locked in" scene belongs to the MAIN GATE, exterior.js)
//   - it is a dread place: swinging chains and a flickering amber light
//     that flickers, and a few scares on the way up and down
//   - at the top a short bridge leads onto the terrace
//     (a gap in the west parapet, world.js)
//
// Edit the numbers below to move or resize it.
// ======================================================

export const SPIRAL = {
    cx: -20.5, cz: 12.0,       // centre of the tower
    r0: 0.40, r1: 2.40,        // the walkable part of a tread (from, to)
    per: 16,                   // treads in one full turn
    n: 44,                     // number of treads
    top: 12,                   // height of the terrace
    fence: 3.05                // radius of the cage
};

// the terrace ends here: a gap in the west parapet (see world.js)
export const BRIDGE = { z0: 10.8, z1: 13.2, xEnd: -14.9 };

inventory.define("spiral_key", {
    name: "Old iron key (back stairs)", kind: "thing", icon: "\uD83D\uDDDD\uFE0F", text: ""
});

const TAU = Math.PI * 2;

export function buildSpiral(scene, cs, interaction) {

    const S = SPIRAL;

    const dA = TAU / S.per;

    const rise = S.top / S.n;

    // the top tread points to the building (+x), the first one to the south
    const aTop = 0;

    const a0 = aTop - ((S.n - 1) % S.per + 0.5) * dA;

    const centreAngle = (j) => a0 + (j % S.per + 0.5) * dA;

    // ---------------------------------------------------- walking surface
    cs.spirals.push({
        cx: S.cx, cz: S.cz, r0: S.r0, r1: S.r1, a0, dA, per: S.per, n: S.n, y0: 0, rise
    });

    const iron = new THREE.MeshStandardMaterial({ color: 0x3a3b3e, roughness: 0.6, metalness: 0.55 });

    const rust = new THREE.MeshStandardMaterial({ color: 0x4a3a2e, roughness: 0.9, metalness: 0.3 });

    const conc = new THREE.MeshStandardMaterial({ color: 0x4a4944, roughness: 1 });

    const hidden = new THREE.MeshBasicMaterial({ visible: false });

    const group = new THREE.Group();

    group.position.set(S.cx, 0, S.cz);

    scene.add(group);

    const dummy = new THREE.Object3D();

    // collision helper: an invisible box (world coordinates)
    const wallBox = (x, yb, z, w, h, d) => {

        const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hidden);

        o.position.set(x, yb + h / 2, z);

        o.updateMatrixWorld(true);

        cs.add(o);

        return o;
    };

    // ---------------------------------------------------- base + centre pole
    const base = new THREE.Mesh(new THREE.CylinderGeometry(S.fence + 0.25, S.fence + 0.25, 0.04, 40), conc);

    base.position.y = 0.02;

    group.add(base);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, S.top + 0.4, 14), iron);

    pole.position.y = (S.top + 0.4) / 2;

    group.add(pole);

    wallBox(S.cx, 0, S.cz, 0.6, S.top + 0.4, 0.6);

    // ---------------------------------------------------- treads (one draw call)
    // one wedge, centred on angle 0 (three.js: x = sin t, z = cos t, so t = 90deg - a)
    const wedge = new THREE.CylinderGeometry(S.r1, S.r1, 0.12, 1, 1, false, Math.PI / 2 - dA / 2, dA);

    const treads = new THREE.InstancedMesh(wedge, rust, S.n);

    for (let j = 0; j < S.n; j++) {

        dummy.position.set(0, (j + 1) * rise - 0.06, 0);

        // the wedge is built around angle 0 (+x); turn it to the tread's own angle
        dummy.rotation.set(0, -centreAngle(j), 0);

        dummy.scale.set(1, 1, 1);

        dummy.updateMatrix();

        treads.setMatrixAt(j, dummy.matrix);
    }

    group.add(treads);

    // ---------------------------------------------------- rail: posts, handrail, colliders
    const RAIL_R = 2.3;

    const first = 2;                    // the first two treads stay open (you step on there)

    const posts = [];

    // (the last two treads stay open too: that is where you step onto the bridge)
    for (let j = first; j < S.n - 2; j++) {

        const a = centreAngle(j);

        const px = Math.cos(a) * RAIL_R, pz = Math.sin(a) * RAIL_R;

        const top = (j + 1) * rise;

        posts.push({ x: px, z: pz, y0: top, y1: top + 0.95, j });

        // an invisible block you can not walk through
        wallBox(S.cx + Math.cos(a) * (RAIL_R + 0.2), top, S.cz + Math.sin(a) * (RAIL_R + 0.2), 0.44, 1.1, 0.44);
    }

    const postGeo = new THREE.CylinderGeometry(0.03, 0.03, 1, 6);

    const postMesh = new THREE.InstancedMesh(postGeo, iron, posts.length);

    posts.forEach((p, i) => {

        dummy.position.set(p.x, (p.y0 + p.y1) / 2, p.z);

        dummy.rotation.set(0, 0, 0);

        dummy.scale.set(1, p.y1 - p.y0, 1);

        dummy.updateMatrix();

        postMesh.setMatrixAt(i, dummy.matrix);
    });

    group.add(postMesh);

    const railGeo = new THREE.BoxGeometry(1, 1, 1);

    const rails = new THREE.InstancedMesh(railGeo, iron, posts.length - 1);

    for (let i = 0; i < posts.length - 1; i++) {

        const p = posts[i], q = posts[i + 1];

        const a = new THREE.Vector3(p.x, p.y1, p.z), b = new THREE.Vector3(q.x, q.y1, q.z);

        dummy.position.copy(a).add(b).multiplyScalar(0.5);

        dummy.lookAt(dummy.position.x + (b.x - a.x), dummy.position.y + (b.y - a.y), dummy.position.z + (b.z - a.z));

        dummy.scale.set(0.05, 0.05, a.distanceTo(b));

        dummy.updateMatrix();

        rails.setMatrixAt(i, dummy.matrix);
    }

    group.add(rails);

    // ---------------------------------------------------- the cage round the foot
    const gateA = centreAngle(0);                       // the gate faces the first tread

    const NB = 36;

    const dB = TAU / NB;

    const gateHalf = 1.5 * dB;                          // half opening of the gate (radians)

    // bars stand every 10 degrees; the gate sits exactly between two of them
    const wrap = (t) => Math.abs(((t - gateA + Math.PI) % TAU + TAU) % TAU - Math.PI);

    const inGate = (t) => wrap(t) < gateHalf - 1e-3;

    const bars = [];

    for (let i = 0; i < NB; i++) {

        const a = gateA + (i + 0.5) * dB;

        if (inGate(a)) continue;

        bars.push(a);
    }

    const barMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.025, 0.025, 2.5, 6), iron, bars.length);

    bars.forEach((a, i) => {

        dummy.position.set(Math.cos(a) * S.fence, 1.25, Math.sin(a) * S.fence);

        dummy.rotation.set(0, 0, 0);

        dummy.scale.set(1, 1, 1);

        dummy.updateMatrix();

        barMesh.setMatrixAt(i, dummy.matrix);

        wallBox(S.cx + Math.cos(a) * S.fence, 0, S.cz + Math.sin(a) * S.fence, 0.3, 2.5, 0.3);
    });

    group.add(barMesh);

    // horizontal bars between neighbours (not across the gate)
    const hbars = [];

    for (let i = 0; i < NB; i++) {

        const a = gateA + (i + 0.5) * dB, b = a + dB;

        if (inGate(a) || inGate(b)) continue;

        for (const y of [0.55, 2.4]) hbars.push({ a, b, y });
    }

    const hMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.04, 0.04), iron, hbars.length);

    hbars.forEach((h, i) => {

        const x1 = Math.cos(h.a) * S.fence, z1 = Math.sin(h.a) * S.fence;

        const x2 = Math.cos(h.b) * S.fence, z2 = Math.sin(h.b) * S.fence;

        dummy.position.set((x1 + x2) / 2, h.y, (z1 + z2) / 2);

        dummy.rotation.set(0, -Math.atan2(z2 - z1, x2 - x1), 0);

        dummy.scale.set(Math.hypot(x2 - x1, z2 - z1) + 0.04, 1, 1);

        dummy.updateMatrix();

        hMesh.setMatrixAt(i, dummy.matrix);
    });

    group.add(hMesh);

    for (const m of [treads, postMesh, rails, barMesh, hMesh]) m.frustumCulled = false;

    // ---------------------------------------------------- the gate
    const hingeA = gateA - gateHalf;

    const farA = gateA + gateHalf;

    const hx = Math.cos(hingeA) * S.fence, hz = Math.sin(hingeA) * S.fence;

    const fx = Math.cos(farA) * S.fence, fz = Math.sin(farA) * S.fence;

    const gw = Math.hypot(fx - hx, fz - hz);

    const closedYaw = Math.atan2(-(fz - hz), fx - hx);

    // swing OUTWARD (away from the tower): pick the direction that puts the panel further out
    const outDist = (yaw) => {
        const mx = hx + Math.cos(yaw) * gw / 2, mz = hz - Math.sin(yaw) * gw / 2;
        return Math.hypot(mx, mz);
    };

    const openYaw = outDist(closedYaw + 1.75) > outDist(closedYaw - 1.75) ? closedYaw + 1.75 : closedYaw - 1.75;

    const gate = new THREE.Group();

    gate.position.set(hx, 0, hz);

    group.add(gate);

    for (let i = 0; i <= 6; i++) {

        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.3, 6), iron);

        bar.position.set((gw / 6) * i, 1.2, 0);

        gate.add(bar);
    }

    for (const y of [0.35, 1.2, 2.3]) {

        const rail = new THREE.Mesh(new THREE.BoxGeometry(gw, 0.05, 0.05), iron);

        rail.position.set(gw / 2, y, 0);

        gate.add(rail);
    }

    // the padlock + chain
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.06), new THREE.MeshStandardMaterial({ color: 0x6a5a30, roughness: 0.5, metalness: 0.7 }));

    lock.position.set(gw - 0.12, 1.2, 0.06);

    gate.add(lock);

    // what stops you while the gate is shut: a row of SMALL boxes along the gate line
    // (one big box would reach into the cage and trap you inside it)
    const gx = S.cx + (hx + fx) / 2, gz = S.cz + (hz + fz) / 2;

    const gateBlocks = [];

    for (let i = 0; i <= 6; i++) {

        const t = i / 6;

        gateBlocks.push(wallBox(S.cx + hx + (fx - hx) * t, 0, S.cz + hz + (fz - hz) * t, 0.32, 2.5, 0.32));
    }

    let blocking = true;

    const setBlock = (on) => {

        if (on && !blocking) { for (const b of gateBlocks) cs.objects.push(b); blocking = true; }

        if (!on && blocking) {

            for (const b of gateBlocks) {

                const i = cs.objects.indexOf(b);

                if (i >= 0) cs.objects.splice(i, 1);
            }

            blocking = false;
        }
    };

    // ---------------------------------------------------- bridge to the terrace
    const bx0 = S.cx + S.r1 - 0.3, bx1 = BRIDGE.xEnd + 0.4;

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(bx1 - bx0, 0.2, BRIDGE.z1 - BRIDGE.z0), rust);

    bridge.position.set((bx0 + bx1) / 2, S.top - 0.1, (BRIDGE.z0 + BRIDGE.z1) / 2);

    scene.add(bridge);

    cs.platforms.push({ x0: bx0, x1: BRIDGE.xEnd, z0: BRIDGE.z0, z1: BRIDGE.z1, y: S.top });

    for (const z of [BRIDGE.z0 + 0.05, BRIDGE.z1 - 0.05]) {

        const r = new THREE.Mesh(new THREE.BoxGeometry(bx1 - bx0, 0.06, 0.06), iron);

        r.position.set((bx0 + bx1) / 2, S.top + 0.95, z);

        scene.add(r);

        wallBox((bx0 + bx1) / 2, S.top, z + (z < 12 ? -0.1 : 0.1), bx1 - bx0 - 0.6, 1.0, 0.2);
    }

    // ---------------------------------------------------- the lock: E on the gate
    const trig = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));

    trig.scale.set(2.2, 2.2, 2.2);

    trig.position.set(gx + (gx - S.cx) * 0.18, 1.1, gz + (gz - S.cz) * 0.18);

    trig.visible = false;

    scene.add(trig);

    trig.userData.getPrompt = () => {

        if (inventory.flag("spiral_open")) return "Go in - the iron stairs to the terrace";

        return inventory.has("spiral_key") ? "Press E - Unlock the gate" : "Press E - Look at the gate";
    };

    trig.userData.interact = () => {

        if (inventory.flag("spiral_open")) return;

        if (inventory.has("spiral_key")) {

            // (the key stays in your bag: the door at the top of the stairs needs it too)
            inventory.setFlag("spiral_open");

            audio.keyUnlock();

            audio.play("creak_1", { vol: 0.9, send: 0.25, t: 0.3 });

            inventory.say("The key turns. The old padlock falls open and the gate creaks wide.\nKeep the key: the door at the top will need it too.", 4);

            setBlock(false);

            tween(gate, "rotation.y", openYaw, 800);
        }
        else {

            audio.doorLocked();

            inventory.say("A heavy padlock. The iron stairs behind this gate lead up to the terrace.\nThe key must be somewhere inside the hostel.", 4.5);
        }
    };

    interaction.add(trig);

    // ---------------------------------------------------- dread: stains, hands, chains, red light
    const dread = new THREE.Group();

    group.add(dread);

    const stainTex = canvasTexture(128, 128, (g, w, h) => {

        g.clearRect(0, 0, w, h);

        g.fillStyle = "rgba(90,6,8,0.85)";

        for (let i = 0; i < 7; i++) {

            g.beginPath();

            g.ellipse(40 + Math.random() * 50, 40 + Math.random() * 50, 8 + Math.random() * 20, 6 + Math.random() * 14, Math.random() * 3, 0, TAU);

            g.fill();
        }

        g.fillRect(58, 70, 5, 50);

        g.fillRect(84, 66, 4, 36);
    });

    const handTex = canvasTexture(128, 128, (g, w, h) => {

        g.clearRect(0, 0, w, h);

        g.fillStyle = "rgba(120,8,10,0.92)";

        g.beginPath(); g.ellipse(64, 84, 26, 30, 0, 0, TAU); g.fill();

        for (const [fx, fy, fr] of [[34, 52, -0.35], [50, 36, -0.1], [68, 32, 0.08], [86, 40, 0.3], [100, 66, 1.0]]) {

            g.save(); g.translate(fx, fy); g.rotate(fr); g.beginPath(); g.ellipse(0, 0, 7, 20, 0, 0, TAU); g.fill(); g.restore();
        }

        g.fillRect(52, 100, 18, 28);
    });

    const stainMat = new THREE.MeshBasicMaterial({ map: stainTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

    const handMat = new THREE.MeshBasicMaterial({ map: handTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });

    // (no blood stains on the treads any more: blood is kept for the few story places)
    for (let j = 3; j < 0; j += 3) {

        const c = centreAngle(j), rr = 1.0 + ((j * 7) % 10) * 0.12;

        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), stainMat);

        p.rotation.x = -Math.PI / 2;

        p.rotation.z = (j * 1.7) % TAU;

        p.position.set(Math.cos(c) * rr, (j + 1) * rise + 0.012, Math.sin(c) * rr);

        dread.add(p);
    }

    // (no red hand prints on the pole any more)
    for (let k = 0; k < 0; k++) {

        const a = k * 2.3, y = 0.9 + k * 1.25;

        const p = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), handMat);

        p.position.set(Math.cos(a) * 0.335, y, Math.sin(a) * 0.335);

        p.rotation.y = Math.PI / 2 - a;

        p.rotation.z = ((k * 37) % 40 - 20) * 0.02;

        dread.add(p);
    }

    // chains that swing under the stairs
    const chains = [];

    const chainMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.5, metalness: 0.7 });

    for (let k = 0; k < 8; k++) {

        const j = 6 + k * 5, c = centreAngle(j), len = 1.1 + (k % 3) * 0.4;

        const hook = new THREE.Group();

        hook.position.set(Math.cos(c) * 2.15, (j + 1) * rise - 0.14, Math.sin(c) * 2.15);

        const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, len, 5), chainMat);

        ch.position.y = -len / 2;

        hook.add(ch);

        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), chainMat);

        tip.position.y = -len;

        hook.add(tip);

        dread.add(hook);

        chains.push({ hook, ph: k * 1.3, amp: 0.1 + (k % 3) * 0.05 });
    }

    // a sick red light that flickers in the tower
    const redLight = new THREE.PointLight(0xffa060, 0, 10, 2);

    redLight.position.set(0, 4, 0);

    group.add(redLight);

    // the scares: lights die, something thuds, a voice. Each one once per game.
    const beats = [
        { y: 3.0, done: false, say: "Something is breathing on the stairs behind you.", snd: "creak_2" },
        { y: 6.5, done: false, say: "The chains are moving. There is no wind.", snd: "thud" },
        { y: 9.5, done: false, say: "A whisper, right at your ear: 'down...'", snd: "creak_3" }
    ];

    let dark = 0, nextBeat = 0;

    frameHooks.push((t, dt) => {

        const p = getPlayer();

        for (const c of chains) c.hook.rotation.z = Math.sin(t * 1.4 + c.ph) * c.amp;

        const near = p ? Math.hypot(p.pos.x - S.cx, p.pos.z - S.cz) < 5.5 : false;

        const fy = p ? p.pos.y - p.playerHeight : 0;

        if (!near) { redLight.intensity = 0; return; }

        // flicker (a hard flicker now and then)
        const f = Math.sin(t * 17) * Math.sin(t * 5.3);

        redLight.intensity = (dark > 0 ? 0 : 5 + f * 3 + (Math.random() < 0.02 ? -5 : 0));

        if (p) redLight.position.y = Math.max(1.5, fy + 1.4);

        if (dark > 0) dark -= dt;

        if (!p || p.hidden || story.busy || fy > S.top - 0.2) return;

        for (const b of beats) {

            if (b.done || Math.abs(fy - b.y) > 0.5) continue;

            if (inventory.flag("spiral_beat_" + b.y)) { b.done = true; continue; }

            b.done = true;

            inventory.setFlag("spiral_beat_" + b.y);

            dark = 0.7;

            audio.play(b.snd, { vol: 0.9, send: 0.4 });

            inventory.say(b.say, 3);

            break;
        }
    });

    inventory.resetHooks.push(() => { for (const b of beats) b.done = false; dark = 0; });

    // ---------------------------------------------------- the DOOR at the top of the stairs
    // The bridge used to end at a hole in the terrace wall: nothing there.  Now it ends at a
    // real doorway with an old wooden door.  E opens it (it stays open once opened).
    const DX = -15, DY = S.top, DZ0 = BRIDGE.z0, DZ1 = BRIDGE.z1;

    const doorWood = new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.95 });

    const frameWood = new THREE.MeshStandardMaterial({ color: 0x241a12, roughness: 1 });

    const sceneBox = (mat, w, h, d, x, y, z) => {

        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);

        m.position.set(x, y, z);

        scene.add(m);

        return m;
    };

    // THE GATE AT THE TOP OF THE STAIRS - a small black wrought-iron gate between two stone pillars
    // (built from the reference picture: scroll work in the arch, spear tips, scrolls at the foot).
    // 0.95 m wide, 1.95 m high: just big enough to walk through, not a big door.
    // The wall on both sides is exactly as thick as the terrace wall (0.5) and stops at the opening.
    const CZ = (DZ0 + DZ1) / 2, DW_ = 0.95, DH_ = 1.95, jA = CZ - DW_ / 2, jB = CZ + DW_ / 2;

    const stoneM = new THREE.MeshStandardMaterial({ color: 0x6d6a62, roughness: 1 });

    const blackIron = new THREE.MeshStandardMaterial({ color: 0x1d1c1b, roughness: 0.5, metalness: 0.7 });

    const PIL = 0.32;                                   // stone pillar width (along z)

    // the wall to each side of the pillars (same thickness as the terrace wall)
    const wallStone = getWallMaterial();
    const capStone = new THREE.MeshStandardMaterial({ color: 0x77736a, roughness: 1 });
    for (const [za, zb] of [[DZ0, jA - PIL], [jB + PIL, DZ1]]) {

// (v27) the wall beside the gate is the SAME stone wall as the terrace wall (same material, 1.2 m high) with the same stone cap
        sceneBox(wallStone, 0.5, 1.2, zb - za, DX, DY + 0.6, (za + zb) / 2);
        sceneBox(capStone, 0.7, 0.2, zb - za, DX - 0.05, DY + 1.3, (za + zb) / 2);

        wallBox(DX, DY, (za + zb) / 2, 0.5, 4, zb - za);
    }

    // two stone pillars with caps, and the wall filled in above the gate
    for (const pz of [jA - PIL / 2, jB + PIL / 2]) {

        sceneBox(wallStone, 0.5, DH_ + 0.25, PIL, DX, DY + (DH_ + 0.25) / 2, pz);

        sceneBox(stoneM, 0.62, 0.1, PIL + 0.12, DX, DY + DH_ + 0.3, pz);

        const ball = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), stoneM);

        ball.position.set(DX, DY + DH_ + 0.46, pz);

        scene.add(ball);
    }

// (v23) nothing is built over the gate: the tall wall above it is gone

    // a stone step
    sceneBox(stoneM, 0.7, 0.05, DW_, DX, DY + 0.025, CZ);

    // a little lamp above that does not quite work
const lampBulb = sceneBox(new THREE.MeshBasicMaterial({ color: 0xb4bfcc }), 0.12, 0.16, 0.12, DX, DY + DH_ + 0.7, jB + PIL / 2);

    const lampLight = new THREE.PointLight(0xa4b4c8, 0, 7, 2);

lampLight.position.set(DX + 0.2, DY + DH_ + 0.6, jB + PIL / 2);

    scene.add(lampLight);

    // the gate leaf, hinged on the south pillar: it swings out onto the terrace
    const dw = DW_ - 0.04;

    const pivotZ = jA + 0.02;

    const leafPivot = new THREE.Group();

    leafPivot.position.set(DX, DY, pivotZ);

    scene.add(leafPivot);

    const ib = (w, h, d, x, y, z) => {

        const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), blackIron);

        o.position.set(x, y, z);

        leafPivot.add(o);

        return o;
    };

    const ring2 = (r, tube, y, z, arc) => {

        const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, 22, arc || Math.PI * 2), blackIron);

        o.rotation.y = Math.PI / 2;               // lies in the plane of the gate

        o.position.set(0, y, z);

        leafPivot.add(o);

        return o;
    };

    const HB = 1.5;                               // top of the straight part

    // side stiles reach up to the finials, rails across, vertical bars with spear tips
    ib(0.045, DH_ - 0.4, 0.045, 0, (DH_ - 0.4) / 2 + 0.05, 0.02);

    ib(0.045, DH_ - 0.4, 0.045, 0, (DH_ - 0.4) / 2 + 0.05, dw - 0.02);

    for (const y of [0.12, 0.5, HB]) ib(0.04, 0.045, dw, 0, y, dw / 2);

    for (let k = 1; k < 7; k++) {

        const z = (dw / 7) * k;

        ib(0.025, HB - 0.1, 0.025, 0, (HB - 0.1) / 2 + 0.1, z);

        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.1, 5), blackIron);

        tip.position.set(0, HB + 0.05, z);

        leafPivot.add(tip);
    }

    // scroll work at the foot (three rings) and in the arch (two big scrolls, a cross, the arc)
    for (const z of [dw * 0.2, dw * 0.5, dw * 0.8]) ring2(0.085, 0.011, 0.3, z);

    ring2(dw / 2, 0.013, HB, dw / 2, Math.PI);                       // the arch itself

    for (const z of [dw * 0.27, dw * 0.73]) { ring2(0.13, 0.011, HB + 0.2, z); ring2(0.06, 0.009, HB + 0.2, z); }

    ib(0.025, 0.3, 0.025, 0, HB + 0.3, dw / 2);                       // cross finial in the middle

    ib(0.025, 0.025, 0.16, 0, HB + 0.34, dw / 2);

    for (const z of [0.02, dw - 0.02]) {                              // fleur-de-lis style finials on the stiles

        const f = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.13, 6), blackIron);

        f.position.set(0, DH_ - 0.27, z);

        leafPivot.add(f);
    }

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.01, 6, 12), blackIron);

    ring.position.set(0.05, 1.0, dw - 0.1);

    ring.rotation.y = Math.PI / 2;

    leafPivot.add(ring);

    // what stops you while the door is shut
    const doorBlocks = [];

    for (let i = 0; i <= 4; i++) doorBlocks.push(wallBox(DX, DY, pivotZ + (dw * i) / 4, 0.34, DH_, 0.34));

    let doorBlocking = true;

    const setDoorBlock = (on) => {

        if (on && !doorBlocking) { for (const b of doorBlocks) cs.objects.push(b); doorBlocking = true; }

        if (!on && doorBlocking) {

            for (const b of doorBlocks) { const i = cs.objects.indexOf(b); if (i >= 0) cs.objects.splice(i, 1); }

            doorBlocking = false;
        }
    };

    const DOOR_OPEN = 1.75;

    const dTrig = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));

    dTrig.scale.set(2.0, DH_, 1.5);

    dTrig.position.set(DX, DY + DH_ / 2, CZ);

    dTrig.visible = false;

    scene.add(dTrig);

    // The door has a lock too.  You open it FROM THE STAIRS SIDE with the key you found downstairs
    // (the same key as the gate).  After that it is unlocked for good and opens / closes any time.
    let doorNow = false;

    const onStairSide = () => { const p = getPlayer(); return !!p && p.pos.x < DX; };

    const swingDoor = (open) => {

        doorNow = open;

        events.emit("spiral-door", !!open);

        setDoorBlock(!open);

        audio.play(open ? "creak_3" : "thud", { vol: open ? 1.0 : 0.6, send: 0.4 });

        tween(leafPivot, "rotation.y", open ? DOOR_OPEN : 0, open ? 900 : 700);
    };

    dTrig.userData.getPrompt = () => {

        if (!inventory.flag("terrace_door_unlocked")) return onStairSide() ? "Press E - Unlock the door (the stair key)" : "Press E - Look at the door";

        return doorNow ? "Press E - Close the door" : "Press E - Open the door";
    };

    dTrig.userData.interact = () => {

        if (!inventory.flag("terrace_door_unlocked")) {

            if (!onStairSide()) {

                audio.doorLocked();

                inventory.say("Locked. Its lock is on the other side: the stairs side.", 3.5);

                return;
            }

            if (inventory.has("spiral_key") || inventory.flag("spiral_open")) {

                if (inventory.has("spiral_key")) inventory.remove("spiral_key");

                inventory.setFlag("terrace_door_unlocked");

                audio.keyUnlock();

                inventory.say("The same key turns in the old lock. The door is open for good now.", 3.5);

                swingDoor(true);
            }
            else {

                audio.doorLocked();

                inventory.say("Locked. You need the stair key.", 3);
            }

            return;
        }

        swingDoor(!doorNow);
    };

    interaction.add(dTrig);

    // the lamp above the door flickers while you are near it
    frameHooks.push((t) => {

        const p = getPlayer();

        const near = p && Math.hypot(p.pos.x - DX, p.pos.z - (DZ0 + DZ1) / 2) < 9 && p.pos.y > 9;

        lampLight.intensity = near ? Math.max(0, 2.4 + Math.sin(t * 13) * Math.sin(t * 4.1) * 2 - (Math.random() < 0.03 ? 3 : 0)) : 0;

        lampBulb.visible = near ? lampLight.intensity > 0.5 : true;
    });

    // ---------------------------------------------------- new game: lock it again
    const sync = () => {

        const open = inventory.flag("spiral_open");

        gate.rotation.y = open ? openYaw : closedYaw;

        setBlock(!open);

        doorNow = false;

        events.emit("spiral-door", false);

        leafPivot.rotation.y = 0;

        setDoorBlock(true);
    };

    inventory.resetHooks.push(sync);

    // the ghost opens this door himself when it is in his way (once it has been unlocked)
    events.on("ghost-opens-spiral-door", () => { if (inventory.flag("terrace_door_unlocked") && !doorNow) swingDoor(true); });

    sync();
}