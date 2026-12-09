import { freezeTimers, dropFrozenTimers } from "./timefreeze.js";
import * as THREE from
"https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js";

import { createFloor1 } from "./world.js";

import { Player, FEEL } from "./player.js";

import { CollisionSystem } from "./collision.js";

import { RoomSystem } from "./room.js";

import {
    attachFlashlight, updateHaunted, bindPlayer, setMenuMode,
    setBrightness, resetWorld, zoneOf
} from "./haunted.js";

import { InteractionSystem } from "./interaction.js";

import { audio } from "./audio.js";

import { inventory } from "./inventory.js";
import { closePuzzle } from "./puzzles.js";
import { showControlsHint } from "./controlshint.js";
import { initHint } from "./hint.js";
import { story } from "./story.js";
import { locks } from "./locks.js";
import { ensureKeySpot } from "./yard.js";

import { menu, settings } from "./menu.js";
import { GhostSystem } from "./ghosts.js";
import "./ghostvoice.js";
import { events } from "./events.js";
import { initTouch, IS_TOUCH } from "./touch.js";
import "./bell.js";   // (only tidies the old bell out of old saves now)
import "./ambience.js";
import "./online.js";


// =========================================
// SCENE, CAMERA, RENDERER
// =========================================

const scene = new THREE.Scene();

scene.background = new THREE.Color(0x111111);

const camera = new THREE.PerspectiveCamera(
    75,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
);

// START: outside the gate, on the dirt road, looking at the hostel
const START = { x: 38, y: 1.7, z: 0, yaw: Math.PI / 2 };

inventory.camera = camera;   // (the things you pick up fly to the camera)

// RETRY after a death: inside the compound, a few steps in from the gate
const RETRY = { x: 21, y: 1.7, z: 0, yaw: Math.PI / 2 };

camera.position.set(START.x, START.y, START.z);

const renderer = new THREE.WebGLRenderer({ antialias: true });

renderer.setSize(window.innerWidth, window.innerHeight);

renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

document.body.appendChild(renderer.domElement);


// =========================================
// GAME SYSTEMS
// =========================================

const collisionSystem = new CollisionSystem();

const interactionSystem = new InteractionSystem(camera, scene);

// using things makes a small noise that the ghost can hear
interactionSystem.onInteract = () => events.emit("interact");

const roomSystem = new RoomSystem();

createFloor1(scene, collisionSystem, interactionSystem);

const player = new Player(camera, collisionSystem);

attachFlashlight(camera);

bindPlayer(player);

setMenuMode(true);

interactionSystem.setOccluders(collisionSystem.objects);
// the ghost of the hostel (ghosts.js + ghostmodel.js)
const ghosts = new GhostSystem({
    scene, camera, player, collisionSystem, interactionSystem
});


// =========================================
// GAME STATE
//   loading -> title/menu -> playing <-> paused
// =========================================

const state = {
    mode: "menu",          // "menu" | "playing" | "paused"
    session: false         // a game is running (can be resumed)
};

function placePlayer(x, y, z, yaw) {

    player.pos.set(x, y, z);

    player.camY = y;

    player.yaw = yaw;

    player.pitch = 0;

    player.hidden = false;

    player.hideSpot = null;

    player.anim = null;

    player.verticalVelocity = 0;

    player.grounded = true;

    player._airTop = null;

    player.fatalFall = 0;

    player.fallDrop = 0;

    for (const k in player.keys) player.keys[k] = false;

    camera.position.copy(player.pos);
}


// =========================================
// SETTINGS (quality, sensitivity, brightness, shake)
// =========================================

function applyQuality(q) {

    // sharp by default; Low only for slow computers
    const dpr = window.devicePixelRatio || 1;

    const ratio = q === "low"
        ? Math.min(dpr, 0.85)
        : q === "medium"
            ? Math.min(dpr, 1.5)
            : Math.min(dpr, 2);

    renderer.setPixelRatio(ratio);

    renderer.setSize(window.innerWidth, window.innerHeight);

    const fx = scene.userData;

    for (const m of fx.forest || []) m.visible = q !== "low";

    for (const m of fx.grass || []) m.visible = q !== "low";

    for (const m of fx.mist || []) m.visible = q === "high";
}

function applySettings(s) {

    player.sensitivity = 0.002 * s.sens;

    FEEL.roughness = s.shake;

    setBrightness(s.bright);

    applyQuality(s.quality);
}


// =========================================
// START / PAUSE / RESUME
// =========================================

function lockPointer() {

    // a phone has no mouse to lock: the finger drags the view (touch.js)
    if (IS_TOUCH) return;

    document.body.requestPointerLock();
}

function closeAllPanels() {
    try { closePuzzle(); } catch (e) { /* none open */ }
    try {
        if (inventory.mode === "bag") inventory.closeBag();
        else if (inventory.reading) inventory.closeReader();
    } catch (e) { /* none open */ }
}
// nothing may be opened or clicked while the ghost is killing or dragging you
inventory.blocked = () => !!(ghosts && (ghosts.kill || ghosts.dead));

// the pause menu (Esc / leaving pointer lock on a computer, the II button on a phone)
function pauseGame() {

    if (state.mode !== "playing") return;

    state.mode = "paused";

    closeAllPanels();   // (v23) a puzzle / letter / bag never stays open on top of the pause menu

    for (const k in player.keys) player.keys[k] = false;

    interactionSystem.hide();

    menu.save(player);

    menu.showPause();

    audio.setPaused(true);

    // everything stands still: sounds silent, scenes and timers frozen (until Resume)
    audio.setGameMute(true);

    freezeTimers(true);
}

function startPlaying() {

    state.mode = "playing";

    state.session = true;

    dropFrozenTimers();

    audio.setGameMute(false);

    menu.sessionActive = true;

    menu.hideAll();
    setMenuMode(false);
    ghosts.suspend(false);
    ghosts.showDifficulty(false);
    audio.setPaused(false);
    audio.setMode("game");
    showControlsHint(9000);   // (v23) the keys, on a computer and on a phone

    menu.lastPos = null;

    lockPointer();
}

function enterMenuMode() {

    state.mode = "menu";
    setMenuMode(true);
    ghosts.suspend(true);
    interactionSystem.hide();
    audio.setMode("menu");
    // a running game stays frozen behind the menu (no sound, no timers) until Resume
    audio.setGameMute(true);
    if (state.session) freezeTimers(true);
}

// (v29) the HINT button / H key: an advertisement, then you can ask the game questions (hint.js)
initHint({
    canOpen: () => state.mode === "playing" && !ghosts.cinematic && !ghosts.kill && !ghosts.dead && !inventory.reading,
    onOpen: () => {
        state.mode = "hint";
        for (const k in player.keys) player.keys[k] = false;
        interactionSystem.hide();
        audio.setGameMute(true);
        freezeTimers(true);
        try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) { /* ignore */ }
        return true;
    },
    onClose: () => {
        state.mode = "playing";
        for (const k in player.keys) player.keys[k] = false;
        audio.setGameMute(false);
        freezeTimers(false);
        lockPointer();
    }
});
document.addEventListener("pointerlockchange", () => {

    if (IS_TOUCH) return;

    const locked = document.pointerLockElement === document.body;

    if (!locked && state.mode === "playing") pauseGame();
});

document.addEventListener("pointerlockerror", () => {

    if (IS_TOUCH) return;

    // the browser needs a moment before it lets us lock again
    if (state.mode === "playing") {

        state.mode = "paused";

        menu.showPause();

        audio.setGameMute(true);

        freezeTimers(true);
    }
});

document.addEventListener("keydown", (event) => {

    if (state.mode !== "playing" || ghosts.cinematic || ghosts.kill || ghosts.dead) return;

    // Practice Mode: G = Ghost 3D Model View
    if (event.key.toLowerCase() === "g" && menu.practice) { menu.openGhostViewInPractice(); return; }

    if (event.key.toLowerCase() === "e") {

        interactionSystem.interact("E");
    }

    // C = sit / sleep / swing  (E stays for opening, hiding and picking up)
    if (event.key.toLowerCase() === "c") {

        interactionSystem.interact("C");
    }
});


// ======================================================
// WHEN THE GHOST HAS KILLED YOU
// ======================================================
function retryGame() {
    ghosts.reset(true);
    resetWorld();
    // the clues, locks and items you found stay as they were
    ensureKeySpot();
    locks.refresh();
    story.refresh();
    menu.stopPractice();
    // after a death you come back INSIDE the gate (the gate stays shut behind you)
    inventory.setFlag("gate_broken");
    inventory.setFlag("gate_locked_in");
    locks.refresh();
    placePlayer(RETRY.x, RETRY.y, RETRY.z, RETRY.yaw);
    startPlaying();
}
ghosts.hooks.retry = retryGame;
// the hidden room at the end: the ghost can not follow you there
events.on("hidden-room", () => { ghosts.suspended = true; });
events.on("hostel-again", () => { ghosts.suspended = false; ghosts.cool = 3; });
story.onEnd = () => ghosts.hooks.menu();
ghosts.hooks.menu = () => {
    ghosts.reset(false);
    state.session = false;
    menu.sessionActive = false;
    enterMenuMode();
    menu.show("title");
};
ghosts.onDeathScreen = () => {
    // nothing may react to the mouse / pointer lock any more
    state.mode = "menu";
    state.session = false;
    menu.sessionActive = false;
    setMenuMode(true);
    interactionSystem.hide();
    audio.setMode("off");
    if (document.pointerLockElement) document.exitPointerLock();
};
menu.init({

    onSettings(s) {

        applySettings(s);
    },

    onNew() {
        ghosts.reset(true);
        resetWorld();

        // empty the bag, put the items back, relock the cellar
        inventory.reset();

        story.refresh();

        menu.stopPractice();

        placePlayer(START.x, START.y, START.z, START.yaw);

        startPlaying();
    },

    onContinue(save) {
        ghosts.reset(true);
        resetWorld();

        menu.stopPractice();

        ensureKeySpot();

        locks.refresh();

        story.refresh();

        if (save) {

            placePlayer(save.x, save.y, save.z, save.yaw);
        }
        else {

            placePlayer(START.x, START.y, START.z, START.yaw);
        }

        startPlaying();
    },

    onPractice() {
        ghosts.reset(false);
        resetWorld();

        // inside the ground-floor hall
        placePlayer(0, 1.7, 2.4, 0);

        menu.startPractice();

        startPlaying();
    },

    onResume() {

        state.mode = "playing";

        menu.hideAll();

        setMenuMode(false);

        ghosts.suspend(false);

        audio.setPaused(false);

        audio.setMode("game");

        // sounds and timers carry on from the very moment the game was stopped
        audio.setGameMute(false);

        freezeTimers(false);

        lockPointer();
    },

    onQuitToMenu() {

        menu.save(player);

        enterMenuMode();
    },

    onMenuShown(name) {
        ghosts.showDifficulty(name === "title" || name === "menu" || name === "choice");

        // title / menus use the slow camera drift and the menu music
        if (name === "title" || name === "menu" || name === "choice") {

            if (state.mode === "playing" || state.mode === "paused") {

                // came back from the game: keep session so it can be resumed
                enterMenuMode();
            }

            if (audio.ready && audio.mode !== "menu" && state.mode === "menu") {

                audio.setMode("menu");
            }
        }
    },

    onAudioReady() {

        audio.setVolumes(settings);
    }
});

// footsteps follow the head bob
player.onStep = (running) => {

    audio.footstep(audio.surface(player.pos, player.onStairs), running);
};

applySettings(settings);

// phones: lighter graphics the first time, and the touch controls
if (IS_TOUCH && !localStorage.getItem("hh_touch_q")) {

    localStorage.setItem("hh_touch_q", "1");

    settings.quality = "medium";

    applySettings(settings);
}

initTouch({ player, interaction: interactionSystem, pause: pauseGame });

// (the old bell that called the ghost is gone: no self-kill)


// =========================================
// LOADING DONE -> TITLE SCREEN
// =========================================

const loading = document.getElementById("loading");

setTimeout(() => loading.classList.add("gone"), 500);


// =========================================
// GAME LOOP
// =========================================

const clock = new THREE.Clock();
// (v25) SAFETY: one failing system must never freeze the whole game.  Every step of the frame is run
// guarded; a failure is logged (first few times only) and the frame carries on and is still drawn.
const hhFails = {};
function safe(name, fn) {
    try { fn(); return true; }
    catch (e) {
        hhFails[name] = (hhFails[name] || 0) + 1;
        if (hhFails[name] <= 3) console.error("[hh] " + name + " failed (game carries on):", e);
        return false;
    }
}
let lastGood = null, killSince = 0, fpsDt = 0;
let lastReal = performance.now() / 1000;

let pausedTotal = 0;

function animate() {

    requestAnimationFrame(animate);

    const delta = Math.min(clock.getDelta(), 0.1);

    const real = performance.now() / 1000;

    // GAME CLOCK: does not run while the pause menu / menu is open, so the ghost's timers,
    // cooldowns and searches stand still too and carry on exactly where they stopped
    if (state.mode !== "playing") pausedTotal += real - lastReal;

    lastReal = real;

    const t = real - pausedTotal;

    if (state.mode === "playing") {

        // (v23) the ghost is killing / dragging you: every panel closes and nothing can be opened
        if ((ghosts.kill || ghosts.dead) && (inventory.reading || inventory.mode)) closeAllPanels();

        // the game stands still while a letter / book / the bag is open
        if (inventory.reading) {

            for (const k in player.keys) {
                player.keys[k] = false;
            }
        }

        // (the ghost takes the camera while he is killing you)
if (!ghosts.cinematic) {
            safe("player", () => player.update(delta));
            // a bad number in the position (NaN) would freeze everything: go back to the last good spot
            const pp = player.pos;
            if (!isFinite(pp.x + pp.y + pp.z)) {
                if (lastGood) { player.pos.set(lastGood.x, lastGood.y, lastGood.z); player.camY = lastGood.y; }
                else placePlayer(START.x, START.y, START.z, START.yaw);
            }
            else lastGood = { x: pp.x, y: pp.y, z: pp.z };
        }

        // a fall from the roof (more than 6 m) kills
        if (player.fatalFall && !ghosts.dead) {

            const drop = player.fatalFall;

            player.fatalFall = 0;

safe("fall", () => ghosts.fallDeath(drop));
        }
if (!inventory.reading) {
            const ok = safe("ghost", () => ghosts.update(delta, t));
            if (!ok && (hhFails.ghost || 0) % 20 === 0) safe("ghost-reset", () => ghosts.reset(true));   // keeps failing: start him afresh
        }
        // a ghost scene (kill / drag) that never ends would leave you with nothing working: after 40 s it is cleared
        if (ghosts.kill && !ghosts.dead) {
            killSince += delta;
            if (killSince > 40) { killSince = 0; safe("kill-clear", () => { ghosts.reset(true); }); }
        }
        else killSince = 0;
        safe("haunted", () => updateHaunted(t, delta, camera, true));
        safe("rooms", () => roomSystem.update(camera.position));
        if (ghosts.cinematic) safe("hide", () => interactionSystem.hide());
        else safe("interact", () => interactionSystem.update());
        safe("menu", () => menu.tick(player, delta));
    }
    else if (state.mode === "paused") {

        updateHaunted(t, delta, camera, false);
    }
    else if (state.session) {

        // a running game is behind the menu: it stands still exactly where you stopped
        // (no jump to the gate); Resume carries on from here
        updateHaunted(t, delta, camera, false);

        audio.updateMenu(delta);        // (the menu sound, as before)
    }
    else {

        // title / menus: the camera slowly drifts in front of the gate
        camera.position.set(
            36 + Math.sin(real * 0.1) * 0.7,
            1.95 + Math.sin(real * 0.23) * 0.05,
            Math.sin(real * 0.07) * 1.4
        );

        camera.rotation.set(
            0.05 + Math.sin(real * 0.13) * 0.012,
            Math.PI / 2 + Math.sin(real * 0.08) * 0.05,
            Math.sin(real * 0.11) * 0.004,
            "YXZ"
        );

        updateHaunted(real, delta, camera, false);

        audio.updateMenu(delta);
    }

    safe("render", () => renderer.render(scene, camera));
}
animate();

// small hook for testing / tweaking from the browser console
import { theCase } from "./gen.js";
window.__game = { theCase, THREE, scene, camera, renderer, player, ghosts, inventory, audio, interactionSystem, collisionSystem, state, placePlayer, startPlaying };


// =========================================
// WINDOW RESIZE
// =========================================

window.addEventListener("resize", () => {

    camera.aspect = window.innerWidth / window.innerHeight;

    camera.updateProjectionMatrix();

    renderer.setSize(window.innerWidth, window.innerHeight);
});