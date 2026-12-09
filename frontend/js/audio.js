// ======================================================
//  AUDIO  -  plays ONLY your own sound files
//
//  Put your files here:   frontend/assets/sounds/
//
//  Every file name below is written EXACTLY as it is in that folder (audited in docs/SOUND_AUDIT.md).
//  If you rename or add a file, change / add the one line for it in the tables below.
//  No sound is made by code (no wind, no drone, no music, no generated effects).  If a file is missing,
//  that sound is just silent.
//
//  To add a sound later: put the file in the folder, add one
//  line to SAMPLE_FILES and use  this.play("name").
// ======================================================

import { events } from "./events.js";

const SAMPLE_DIR = "./assets/sounds/";

// ---- one-shot sounds ----
//   step_<surface>_1..6   one footstep       run_<surface>_1..4   one running step
//   surface = tile | concrete | metal | stairs | dirt | grass | hostel
//   grass  = your recording on grass (the yard)        hostel = your recording inside the hostel
const SURFACES = ["tile", "concrete", "metal", "stairs", "dirt", "grass", "hostel"];
// how many recorded variants each surface has (your own grass / hostel recordings have 3 + 2)
const STEPS = (sf) => (sf === "grass" || sf === "hostel" ? 3 : 6);
const RUNS = (sf) => (sf === "grass" || sf === "hostel" ? 2 : 4);
// the dirt and grass footsteps are .mp3 files, all the other surfaces are .wav
const STEP_EXT = { dirt: "mp3", grass: "mp3" };

const NEW_SAMPLES = {};
for (const sf of SURFACES) {
    const ext = STEP_EXT[sf] || "wav";
    for (let i = 1; i <= STEPS(sf); i++) NEW_SAMPLES["step_" + sf + "_" + i] = "step_" + sf + "_" + i + "." + ext;
    for (let i = 1; i <= RUNS(sf); i++) NEW_SAMPLES["run_" + sf + "_" + i] = "run_" + sf + "_" + i + "." + ext;
}

// doors: key (used by audio.door) -> the file.  Note the names on disk: the room and main doors have NO "_" before
// the number (door_open_room1.mp3), the gate has one, and door_open_gate_2 is a .wav.
Object.assign(NEW_SAMPLES, {
    door_open_room_1: "door_open_room1.mp3", door_open_room_2: "door_open_room2.mp3",
    door_close_room_1: "door_close_room1.mp3", door_close_room_2: "door_close_room2.mp3",
    door_open_main_1: "door_open_main1.mp3", door_open_main_2: "door_open_main2.mp3",
    door_close_main_1: "door_close_main1.mp3", door_close_main_2: "door_close_main2.mp3",
    door_open_gate_1: "door_open_gate_1.mp3", door_open_gate_2: "door_open_gate_2.wav",
    door_close_gate_1: "door_close_gate_1.mp3", door_close_gate_2: "door_close_gate_2.mp3"
});

// locks, keys, paper, puzzle, drawer, bell, fall, roof wind
Object.assign(NEW_SAMPLES, {
    door_locked_new: "door_locked_new.mp3", key_unlock: "key_unlock.mp3",
    lock_hit_1: "lock_hit_1.wav", lock_hit_2: "lock_hit_2.wav", lock_break: "lock_break.mp3",
    paper_1: "paper_1.wav", paper_2: "paper_2.wav", paper_3: "paper_3.wav",
    puz_tick: "puz_tick.wav", puz_thunk: "puz_thunk.wav", puz_wrong: "puz_wrong.wav",
    drawer: "drawer.mp3", bell: "bell.wav", thud: "thud.wav", wind: "wind.wav"
});

// NOT in assets/sounds/ at the moment (so they are not loaded; the places that ask for them are simply silent):
//   scream.wav  creak_1/2/3.wav  whisper_loop.wav  door_voice.mp3  roam_1/2/3.mp3  ghost_hide.mp3
// To bring one back: put the file in the folder and add one line for it here (key: "file name").

const SAMPLE_FILES = {
    footstep1: "footstep_1.mp3",
    run: "run.mp3",
    stairs: "stairs.mp3",
    ladder: "ladder.mp3",
    doorOpen: "door_open.mp3",
    doorClose: "door_close.mp3",
    doorLocked: "door_locked.mp3",
    cabinetOpen: "cabinet_open.mp3",
    cabinetClose: "cabinet_close.mp3",
    flicker: "flicker.mp3",
    glass: "glass_break.mp3",
    heartbeat: "heartbeat.mp3",
    menuClick: "menu_click.mp3",
    ghostNear: "ghost_near.mp3",      // the ghost comes near
    ghostKill: "ghost_kill.mp3",      // the ghost kills you
    // ---- ghost + menu (see ghosts.js) ----
    menuLoop: "menu_loop.mp3",        // the long low sound under every menu
    chain: "chain.mp3",               // THE IRON CHAIN he drags (3D, see chainUpdate / chainHit below)
    breath: "ghost_breath.mp3",       // his breathing
    growl: "ghost_growl.mp3",         // he has seen you / the end
    slam: "door_slam.mp3"             // the door that is shut behind you
};
Object.assign(SAMPLE_FILES, NEW_SAMPLES);

// ---- the iron chain, in 3D (all numbers in metres / seconds) ----
// Four warning stages (distance to the player's camera, floors included):
//   22-26 m   faint, distant metallic clanks (no drag yet)
//   14-22 m   the chain drags, clearly audible, with an occasional clank
//    7-14 m   louder, more frequent clanks on top of the drag
//    0-7  m   heavy, prominent dragging
// Every table below is a list of [distance, value] nodes; values are joined with a smoothstep, so the level and the
// clank rhythm glide from one stage to the next (no jumps).  These are first design targets: tune them by ear.
const CHAIN_AUDIO = {
    gain: 3.4,        // chain.mp3 is recorded quietly (about -34 dB): this is its make-up gain at full level
    refDist: 2.0,     // as loud as it gets inside this distance (full, scary, right behind you)
    maxDist: 26,      // completely silent beyond this
    attack: 0.18,     // seconds for the movement level to rise (he starts walking)
    release: 0.35,    // seconds for it to fall (he stops: the chain settles, it does not cut off)
    xfade: 0.6,       // seconds of cross-fade that closes the loop with no gap
    idle: 0.06,       // level of the loop while he stands still (the chain just settling)
    hideBoost: 1.5,   // the wooden cupboard takes a little off the level: lifted slightly so the chain stays audible from inside
    // overall level 0..1 by distance
    level: [[2, 1.0], [7, 0.52], [14, 0.22], [22, 0.085], [24, 0.04], [26, 0]],
    // how much of the dragging loop (the rest is single clanks): none at the far edge, full when close
    bed: [[2, 1.0], [7, 0.95], [14, 0.7], [22, 0.28], [26, 0]],
    // seconds between two single clanks (min, max): rare far away, frequent at 7-14 m, spaced + heavy when close
    gapMin: [[2, 1.9], [4, 1.7], [7, 1.1], [14, 1.2], [22, 2.8], [26, 3.2]],
    gapMax: [[2, 3.0], [4, 2.7], [7, 2.0], [14, 2.2], [22, 4.4], [26, 5.0]],
    // strength of a clank 0..1 (the distance level is applied on top)
    hitStr: [[2, 1.0], [7, 0.95], [14, 0.8], [22, 0.65], [26, 0.55]]
};

// (v43) what stands between the chain and your ears.  The chain NEVER stops while you hide: it always comes from the
// ghost's real position and is only shaped by the hiding place, doors and walls.  Nothing here can mute it.
const CHAIN_ACOUSTICS = {
    hideCutoff: 4200,    // Hz: inside a wooden cupboard / wardrobe the top end is rolled off ("slightly muffled")
    hideClose: 7500,     // Hz: ... but he is at the cupboard door: the sound leaks in, nearly clear
    closeNear: 2.5,      // m: at or inside this distance the "at the door" cutoff applies
    closeFar: 7,         // m: at or beyond this distance the full cupboard cutoff applies
    wallGain: 0.72,      // level kept per thick wall (smooth, multiplied per wall)
    wallCut: 0.55,       // low-pass cutoff kept per thick wall
    doorGain: 0.86,      // a closed wooden door: a little quieter ...
    doorCut: 0.45,       // ... and much duller (less treble)
    minFactor: 0.32,     // walls + door together never take more than this much of the level: never a full block
    minCutoff: 220,      // Hz floor of the low-pass
    follow: 0.22,        // seconds for the acoustics to follow a change (entering a cupboard, a door closing ...)
    inspectBed: 0.3,     // dragging bed level while he stands and inspects (the chain shifting in his hand)
    inspectGap: 1.8,     // clanks are this much further apart while he stands and inspects
    inspectStr: 0.65     // ... and this much softer
};

// value of a node table at distance d (clamped at both ends, smoothstep between nodes)
function chainNodes(T, d) {

    if (d <= T[0][0]) return T[0][1];

    for (let i = 1; i < T.length; i++) {

        if (d <= T[i][0]) {

            const a = T[i - 1], b = T[i], x = (d - a[0]) / (b[0] - a[0]);

            return a[1] + (b[1] - a[1]) * x * x * (3 - 2 * x);
        }
    }

    return T[T.length - 1][1];
}

// distance (m) -> level 0..1; exactly 0 at maxDist (smooth fade, no sudden end)
function chainCurve(d) {

    const C = CHAIN_AUDIO;

    return d >= C.maxDist ? 0 : chainNodes(C.level, d);
}

// the global low-pass while you hide (everything except the chain): dull, but not the 420 Hz of the pause menu
const HIDE_MUFFLE_HZ = 1600;

const PLAYER_EYE = 1.7;       // eye height above the feet (the same value ghosts.js uses)

const IS_MOBILE = typeof navigator !== "undefined" &&
    (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || "") ||
     (/Mac/.test(navigator.platform || "") && (navigator.maxTouchPoints || 0) > 1));

// How loud each file plays (1 = exactly as recorded).
// Make a number smaller to make that sound quieter.
const SAMPLE_VOL = {
    footstep: 2.2,      // walking (recorded quietly)
    run: 1.3,           // running
    stairs: 2.0,
    ladder: 0.6,
    door: 0.5,
    cabinet: 0.5,
    locked: 0.45,
    flicker: 0.6,       // flashlight flicker (your new quiet file)
    glass: 0.8,
    heartbeat: 0.75,
    menu: 0.9,          // every menu button
    ghostNear: 1.0,
    ghostKill: 1.1,
    // (volumes for sounds whose files are not in the folder right now - used again as soon as you add them)
    doorVoice: 1.1,     // the sound behind the front door   (door_voice.mp3)
    roam: 0.6,          // eerie sounds while roaming        (roam_1/2/3.mp3)
    ghostHide: 0.7,     // the ghost prowls while you hide   (ghost_hide.mp3)
    menuLoop: 0.55,
    chain: 1.0,
    breath: 0.9,
    growl: 1.0,
    slam: 1.2
};

const rnd = (a, b) => a + Math.random() * (b - a);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const TAU_ = Math.PI * 2;


class AudioEngine {

    constructor() {

        this.ctx = null;

        this.ready = false;

        this.mode = "off";            // "menu" | "game" | "off"

        this.vol = { master: 0.85, music: 0.7, sfx: 0.9 };

        this.cam = null;

        this.hidden = false;

        this.paused = false;

        this.gameMuted = false;       // pause menu / menu: every game sound is silent

        this.fear = 0;

        this.stepSide = 1;

        this.move = null;             // walking / running loop

        this.lastMoveStep = 0;

        this.samples = null;          // decoded sound files

        this.stairsPlay = null;

        this.stairsEnd = 0;

        this.lastStairStep = 0;

        this.heart = null;

        this.glassTimer = rnd(90, 180);

        this.onLightning = null;      // kept so other files still work
        // ---- horror sounds ----
        this.ghostFear = 0;           // set by the ghost: 0 far .. 1 on top of you
        this.menuLoopNode = null;     // the sound that never stops in the menus
        this.gw = null;               // the ghost's footsteps
        this.cs = null;               // the iron chain's looping voice (see chainUpdate)
        this.cbus = null;             // the chain's shared 3D bus
        this.chainP = null;           // chain.mp3 prepared: seamless loop + the clank positions
        this.chainHitT = 0;
        this.chainLast = null;
        this.doorArmed = true;        // "behind the door" sound, once per approach
        this.roamTimer = rnd(25, 45); // next eerie sound while roaming
        this.hideTimer = rnd(5, 9);   // next prowl sound while hiding
        this.lastUi = 0;
        // The ghost code only has to announce itself:
        //   events.emit("ghost-near", { dist: 6 })   it is close
        //   events.emit("ghost-roam")                it prowls near your hiding place
        //   events.emit("ghost-kill")                it got you
        events.on("ghost-near", (d) => this.ghostNear(d && d.dist));
        events.on("ghost-roam", () => this.ghostRoam());
        events.on("ghost-kill", () => this.ghostKill());
    }


    // ==================================================
    // START  (must be called from a click)
    // ==================================================

    init() {

        if (this.ctx) {

            this.resume();

            return true;
        }

        const AC = window.AudioContext || window.webkitAudioContext;

        if (!AC) return false;

        try {

            const ctx = this.ctx = new AC();

            this.master = ctx.createGain();
            this.master.gain.value = this.vol.master;

            this.comp = ctx.createDynamicsCompressor();
            this.comp.threshold.value = -20;
            this.comp.knee.value = 24;
            this.comp.ratio.value = 6;
            this.comp.attack.value = 0.004;
            this.comp.release.value = 0.25;

            this.muffle = ctx.createBiquadFilter();
            this.muffle.type = "lowpass";
            this.muffle.frequency.value = 20000;

            this.pre = ctx.createGain();

            this.sfxBus = ctx.createGain();
            this.sfxBus.gain.value = this.vol.sfx;

            this.musicBus = ctx.createGain();
            this.musicBus.gain.value = this.vol.music;

            this.sfxBus.connect(this.pre);
            this.musicBus.connect(this.pre);

            this.pre.connect(this.muffle);
            this.muffle.connect(this.comp);

            // (v43) the ghost's chain has its own output path: it follows the sfx volume, the game mute and the
            // pause muffle exactly like every other sound, but it does NOT go through the hiding muffle, because
            // the chain shapes its own cupboard / door / wall acoustics (see chainPlace)
            this.cOut = ctx.createGain();
            this.cOut.gain.value = this.vol.sfx;

            this.cMuf = ctx.createBiquadFilter();
            this.cMuf.type = "lowpass";
            this.cMuf.frequency.value = 20000;

            this.cOut.connect(this.cMuf);
            this.cMuf.connect(this.comp);
            this.comp.connect(this.master);
            this.master.connect(ctx.destination);

            // a little room echo (dark empty building)
            this.reverb = ctx.createConvolver();
            this.reverb.buffer = this.makeImpulse(3.2, 2.4);

            this.revSend = ctx.createGain();
            this.revSend.gain.value = 1;

            this.revReturn = ctx.createGain();
            this.revReturn.gain.value = 0.55;

            this.revSend.connect(this.reverb);
            this.reverb.connect(this.revReturn);
            this.revReturn.connect(this.pre);

            this.ready = true;
        }
        catch (e) {

            console.warn("Audio could not start:", e);

            this.ready = false;
        }

        this.resume();

        if (this.ready) this.loadSamples();

        return this.ready;
    }

    resume() {

        if (this.ctx && this.ctx.state === "suspended") {

            this.ctx.resume();
        }
    }

    makeImpulse(seconds, decay) {

        const ctx = this.ctx;

        const len = Math.floor(ctx.sampleRate * seconds);

        const buf = ctx.createBuffer(2, len, ctx.sampleRate);

        for (let c = 0; c < 2; c++) {

            const d = buf.getChannelData(c);

            for (let i = 0; i < len; i++) {

                d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
            }
        }

        return buf;
    }

    setVolumes(v) {

        Object.assign(this.vol, v);

        if (!this.ready) return;

        const t = this.ctx.currentTime;

        this.master.gain.setTargetAtTime(this.vol.master, t, 0.05);
        this.sfxBus.gain.setTargetAtTime(this.gameMuted ? 0 : this.vol.sfx, t, 0.05);
        if (this.cOut) this.cOut.gain.setTargetAtTime(this.gameMuted ? 0 : this.vol.sfx, t, 0.05);
        this.musicBus.gain.setTargetAtTime(this.vol.music, t, 0.05);
    }


    // ==================================================
    // YOUR SOUND FILES
    // ==================================================

    loadSamples() {

        if (this.samples || !this.ready) return;

        this.samples = {};

        for (const key in SAMPLE_FILES) {

            fetch(SAMPLE_DIR + SAMPLE_FILES[key])
                .then((r) => {

                    if (!r.ok) throw new Error(r.status);

                    return r.arrayBuffer();
                })
                .then((data) => new Promise((ok, fail) => {

                    this.ctx.decodeAudioData(data, ok, fail);
                }))
                .then((buf) => {

                    this.samples[key] = buf;
                })
                .catch(() => {

                    console.warn("Sound file not found:", SAMPLE_DIR + SAMPLE_FILES[key]);
                });
        }
    }

    sample(key) {

        return (this.samples && this.samples[key]) || null;
    }

    // plays one of your files; returns { src, gain } or null
    play(key, o) {

        const buf = this.sample(key);

        if (!buf || !this.ready) return null;

        o = o || {};

        const ctx = this.ctx;

        const t = ctx.currentTime + (o.t || 0);

        const vol = (o.vol === undefined ? 1 : Math.max(0.0001, o.vol)) *
            (o.ui ? this.vol.sfx : 1);

        const src = ctx.createBufferSource();

        src.buffer = buf;

        src.loop = !!o.loop;

        src.playbackRate.value = o.rate || 1;

        let node = src;

        if (o.lowpass) {

            const f = ctx.createBiquadFilter();

            f.type = "lowpass";

            f.frequency.value = o.lowpass;

            src.connect(f);

            node = f;
        }

        const g = ctx.createGain();

        g.gain.setValueAtTime(vol, t);

        if (o.fadeAt) {

            const len = o.fadeLen || 0.1;

            g.gain.setValueAtTime(vol, t + o.fadeAt);

            g.gain.linearRampToValueAtTime(0.0001, t + o.fadeAt + len);

            src.start(t);

            src.stop(t + o.fadeAt + len + 0.05);
        }
        else {

            src.start(t);
        }

        node.connect(g);

        // ui sounds skip the pause "muffle" so menus always sound clear
        g.connect(this.route(o.ui ? this.comp : this.sfxBus, o.pan, o.send, 1));

        return { src, gain: g };
    }

    // returns an input gain that leads (panned) to the bus + echo
    route(bus, pan, send, vol) {

        const ctx = this.ctx;

        const g = ctx.createGain();

        g.gain.value = vol === undefined ? 1 : vol;

        let last = g;

        if (pan && ctx.createStereoPanner) {

            const p = ctx.createStereoPanner();

            p.pan.value = clamp(pan, -1, 1);

            last.connect(p);

            last = p;
        }

        last.connect(bus);

        if (send > 0) {

            const s = ctx.createGain();

            s.gain.value = send;

            last.connect(s);

            s.connect(this.revSend);
        }

        return g;
    }

    // ------------------------------------------------------------------
    // the heavy IRON CHAIN he drags: a looping, synthesised clank + rattle.
    // Called every frame while the ghost is near; louder and brighter the closer he is,
    // panned to the side he is on.  If it is not called for a moment it fades away by itself.
    // ------------------------------------------------------------------
    // ------------------------------------------------------------------
    // little synthesised sounds for the ghost's scenes (positional: they come from where he is)
    // ------------------------------------------------------------------
    _gv(x, y, z, vol, floor) {

        if (!this.ready || this.mode !== "game" || !this.ctx || !this.sfxBus) return null;

        const s = this.spatial(x, y, z);

        const v = (vol === undefined ? 0.7 : vol) * (floor === undefined ? (0.25 + s.gain * 1.1) : s.gain);

        if (v < 0.01) return null;

        const ctx = this.ctx;

        const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

        if (pan) pan.pan.value = s.pan;

        const out = ctx.createGain();

        out.gain.value = Math.min(1.4, v);

        const lp = ctx.createBiquadFilter();

        lp.type = "lowpass";

        lp.frequency.value = s.gain < 0.3 ? 1800 : 7000;

        out.connect(lp);

        if (pan) { lp.connect(pan); pan.connect(this.sfxBus); } else lp.connect(this.sfxBus);

        return { ctx, out, t: ctx.currentTime, s };
    }

    _noiseBuf(len) {

        const ctx = this.ctx, n = Math.floor(ctx.sampleRate * len);

        const b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);

        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;

        return b;
    }

    // a dry knock on wood (a door, a cupboard)
    knock(x, y, z, vol) {

        const g = this._gv(x, y, z, vol === undefined ? 0.8 : vol);

        if (!g) return;

        const { ctx, out, t } = g;

        const o = ctx.createOscillator();

        o.type = "triangle";

        o.frequency.setValueAtTime(200 + Math.random() * 40, t);

        o.frequency.exponentialRampToValueAtTime(92, t + 0.1);

        const e = ctx.createGain();

        e.gain.setValueAtTime(0.0001, t);
        e.gain.exponentialRampToValueAtTime(0.95, t + 0.004);
        e.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);

        o.connect(e); e.connect(out);

        o.start(t); o.stop(t + 0.24);

        // the click of the knuckles
        const n = ctx.createBufferSource();

        n.buffer = this._noiseBuf(0.05);

        const bp = ctx.createBiquadFilter();

        bp.type = "bandpass"; bp.frequency.value = 1700; bp.Q.value = 1.2;

        const ne = ctx.createGain();

        ne.gain.setValueAtTime(0.6, t); ne.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);

        n.connect(bp); bp.connect(ne); ne.connect(out);

        n.start(t);
    }

    // an old hinge / board creaking
    creak(x, y, z, vol) {

        const g = this._gv(x, y, z, vol === undefined ? 0.6 : vol);

        if (!g) return;

        const { ctx, out, t } = g;

        const dur = 0.9 + Math.random() * 0.5;

        const o = ctx.createOscillator();

        o.type = "sawtooth";

        o.frequency.setValueAtTime(120, t);
        o.frequency.linearRampToValueAtTime(210 + Math.random() * 60, t + dur * 0.55);
        o.frequency.linearRampToValueAtTime(150, t + dur);

        const lfo = ctx.createOscillator(), lg = ctx.createGain();

        lfo.frequency.value = 23; lg.gain.value = 26;

        lfo.connect(lg); lg.connect(o.frequency);

        const bp = ctx.createBiquadFilter();

        bp.type = "bandpass"; bp.frequency.value = 780; bp.Q.value = 5;

        const e = ctx.createGain();

        e.gain.setValueAtTime(0.0001, t);
        e.gain.exponentialRampToValueAtTime(0.5, t + 0.12);
        e.gain.exponentialRampToValueAtTime(0.0001, t + dur);

        o.connect(bp); bp.connect(e); e.connect(out);

        o.start(t); lfo.start(t); o.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
    }

    // a whisper right behind you (breath shaped into syllables)
    ghostWhisper(x, y, z, vol) {

        const g = this._gv(x, y, z, vol === undefined ? 0.6 : vol);

        if (!g) return;

        const { ctx, out, t } = g;

        const dur = 1.5 + Math.random() * 0.8;

        const n = ctx.createBufferSource();

        n.buffer = this._noiseBuf(dur);

        const f1 = ctx.createBiquadFilter(), f2 = ctx.createBiquadFilter();

        f1.type = "bandpass"; f1.frequency.value = 1500; f1.Q.value = 3;
        f2.type = "bandpass"; f2.frequency.value = 3200; f2.Q.value = 2;

        f1.frequency.linearRampToValueAtTime(900 + Math.random() * 900, t + dur);

        const e = ctx.createGain();

        e.gain.setValueAtTime(0.0001, t);

        // 3-4 soft syllables
        const syl = 3 + Math.floor(Math.random() * 2);

        for (let i = 0; i < syl; i++) {

            const a = t + (i / syl) * dur;

            e.gain.linearRampToValueAtTime(0.55, a + 0.12);
            e.gain.linearRampToValueAtTime(0.06, a + dur / syl * 0.85);
        }

        e.gain.linearRampToValueAtTime(0.0001, t + dur);

        n.connect(f1); n.connect(f2); f1.connect(e); f2.connect(e); e.connect(out);

        n.start(t);
    }

    // disturbing laughter: a run of "ha"s that falls in pitch and cracks
    ghostLaugh(x, y, z, vol) {

        const g = this._gv(x, y, z, vol === undefined ? 0.6 : vol);

        if (!g) return;

        const { ctx, out, t } = g;

        const n = 5 + Math.floor(Math.random() * 3);

        const base = 250 + Math.random() * 60;

        for (let i = 0; i < n; i++) {

            const a = t + i * (0.19 + Math.random() * 0.04);

            const o = ctx.createOscillator();

            o.type = "sawtooth";

            const f = base * (1 - i * 0.055);

            o.frequency.setValueAtTime(f * 1.25, a);
            o.frequency.exponentialRampToValueAtTime(f * 0.82, a + 0.15);

            const vib = ctx.createOscillator(), vg = ctx.createGain();

            vib.frequency.value = 38; vg.gain.value = f * 0.07;

            vib.connect(vg); vg.connect(o.frequency);

            const fa = ctx.createBiquadFilter(), fb = ctx.createBiquadFilter();

            fa.type = "bandpass"; fa.frequency.value = 800; fa.Q.value = 4;
            fb.type = "bandpass"; fb.frequency.value = 1300; fb.Q.value = 5;

            const e = ctx.createGain();

            e.gain.setValueAtTime(0.0001, a);
            e.gain.exponentialRampToValueAtTime(0.55 * (1 - i * 0.06), a + 0.02);
            e.gain.exponentialRampToValueAtTime(0.0001, a + 0.16);

            o.connect(fa); o.connect(fb); fa.connect(e); fb.connect(e); e.connect(out);

            o.start(a); vib.start(a); o.stop(a + 0.2); vib.stop(a + 0.2);
        }
    }

    // the ghost's far-away footsteps were REMOVED (no-op so the haunt events keep working)
    distantSteps() { }

    // ==================================================
    // THE GHOST'S IRON CHAIN  (your chain.mp3 as real 3D sound)
    //
    //  one persistent "chain bus":   [looping drag/rattle bed] + [clank accents cut from the same file]
    //        -> low-pass (muffled when far) -> soft limiter -> distance gain -> PannerNode (the ghost's world
    //        position) -> sfx bus (so the sfx volume, the pause muffle and the master volume still apply)
    //        and a little reverb that fades more slowly than the direct sound (far = more echo, less chain)
    //  The listener is the player's camera.  Nothing is restarted every frame: the loop is started once and only
    //  its gains are moved (smoothly); it is stopped only after it has been inaudible / unreported for a while.
    // ==================================================

    // decoded chain.mp3 -> a seamless loop (in memory only) + the positions of its clanks
    chainPrepare() {

        if (this.chainP) return this.chainP;

        const src = this.sample("chain");

        if (!src || !this.ctx) return null;

        const ctx = this.ctx, C = CHAIN_AUDIO, sr = src.sampleRate, ch = src.numberOfChannels, N = src.length;

        const d0 = src.getChannelData(0);

        // cut the silence off both ends
        let a = 0, b = N - 1;

        while (a < N - 1 && Math.abs(d0[a]) < 0.002) a++;
        while (b > a && Math.abs(d0[b]) < 0.002) b--;

        const len = b - a + 1;

        if (len < sr) return null;       // not a usable recording

        // seamless loop: the last `xf` samples are faded under the first ones (equal power), so the end of the
        // loop runs straight into the start with no gap, no click and no jump in level
        const xf = Math.min(Math.floor(C.xfade * sr), len >> 2), M = len - xf;

        const loop = ctx.createBuffer(ch, M, sr);

        for (let c = 0; c < ch; c++) {

            const s = src.getChannelData(c), o = loop.getChannelData(c);

            for (let i = 0; i < M; i++) o[i] = s[a + i];

            for (let i = 0; i < xf; i++) {

                const t = (i + 0.5) / xf;

                o[i] = s[a + i] * Math.sin(t * Math.PI / 2) + s[a + M + i] * Math.cos(t * Math.PI / 2);
            }
        }

        // where the clanks are: a sharp rise above the last 60 ms of the 10 ms RMS envelope
        const win = Math.max(1, Math.floor(sr * 0.01)), nw = Math.floor(len / win), env = new Float32Array(nw);

        for (let w = 0; w < nw; w++) {

            let s2 = 0;

            for (let i = 0; i < win; i++) { const v = d0[a + w * win + i]; s2 += v * v; }

            env[w] = Math.sqrt(s2 / win);
        }

        const sorted = Array.from(env).sort((p, q) => p - q);

        const hi = sorted[Math.floor(nw * 0.97)] || 0.01, thr = hi * 0.45;

        const hits = [];

        let last = -100;

        for (let w = 6; w < nw; w++) {

            let m = 0;

            for (let k = 1; k <= 6; k++) m += env[w - k];

            m /= 6;

            if (env[w] > thr && env[w] > m * 2.2 && w - last > 18) {

                hits.push({ t: Math.max(0, w * 0.01 - 0.02), peak: env[w] });

                last = w;
            }
        }

        // too few detected (an unusual recording): fall back to evenly spaced slices
        if (hits.length < 4) {

            hits.length = 0;

            for (let t = 0.1; t < len / sr - 1; t += 1.7) hits.push({ t, peak: hi });
        }

        for (let i = 0; i < hits.length; i++) {

            const next = i + 1 < hits.length ? hits[i + 1].t : len / sr;

            hits[i].dur = clamp(next - hits[i].t - 0.03, 0.25, 0.7);
        }

        this.chainP = { loop, hits, off: a / sr, dur: len / sr, buf: src };

        return this.chainP;
    }

    // the one shared graph every chain sound goes through
    chainBus() {

        if (this.cbus) return this.cbus;

        const ctx = this.ctx;

        if (!ctx || !this.sfxBus) return null;

        const inp = ctx.createGain();

        const lpf = ctx.createBiquadFilter();

        lpf.type = "lowpass";
        lpf.frequency.value = 600;
        lpf.Q.value = 0.5;

        // soft limiter: the chain can never clip, however loud the makeup gain and however close he is
        const lim = ctx.createWaveShaper();

        const curve = new Float32Array(1025);

        for (let i = 0; i < curve.length; i++) curve[i] = Math.tanh(i / 512 - 1);

        lim.curve = curve;
        lim.oversample = "2x";

        const dist = ctx.createGain();

        dist.gain.value = 0;

        const panner = ctx.createPanner();

        // HRTF where there is power to spare, plain equal-power on phones
        panner.panningModel = IS_MOBILE ? "equalpower" : "HRTF";

        // the distance curve is our own (chainCurve), so the panner only does direction
        panner.distanceModel = "linear";
        panner.refDistance = 1;
        panner.maxDistance = 10000;
        panner.rolloffFactor = 0;

        const rv = ctx.createGain();

        rv.gain.value = 0;

        inp.connect(lpf);
        lpf.connect(lim);
        lim.connect(dist);
        dist.connect(panner);
        panner.connect(this.cOut || this.sfxBus);

        if (this.revSend) { dist.connect(rv); rv.connect(this.revSend); }

        this.cbus = { inp, lpf, lim, dist, panner, rv };

        return this.cbus;
    }

    // the listener is the player's camera
    chainListener() {

        const cam = this.cam, L = this.ctx && this.ctx.listener;

        if (!cam || !L) return null;

        let px, py, pz, fx, fy, fz, ux, uy, uz;

        const e = cam.matrixWorld && cam.matrixWorld.elements;

        if (e && (e[0] || e[5] || e[10])) {

            px = e[12]; py = e[13]; pz = e[14];
            fx = -e[8]; fy = -e[9]; fz = -e[10];
            ux = e[4]; uy = e[5]; uz = e[6];
        }
        else {

            const p = cam.position, q = cam.quaternion;

            px = p.x; py = p.y; pz = p.z;

            // rotate (0,0,-1) and (0,1,0) by the camera's quaternion
            const rot = (vx, vy, vz) => {
                const tx = 2 * (q.y * vz - q.z * vy), ty = 2 * (q.z * vx - q.x * vz), tz = 2 * (q.x * vy - q.y * vx);
                return [vx + q.w * tx + (q.y * tz - q.z * ty), vy + q.w * ty + (q.z * tx - q.x * tz), vz + q.w * tz + (q.x * ty - q.y * tx)];
            };

            [fx, fy, fz] = rot(0, 0, -1);
            [ux, uy, uz] = rot(0, 1, 0);
        }

        // (v43) hiding: the listener sits at the hiding place itself (inside the cupboard / under the bed), not
        // wherever the camera matrix happened to be on the last rendered frame; the view direction is the camera's
        const pl = this.pl;

        let feet = py - PLAYER_EYE;

        if (this.hidden && pl && pl.hidden && pl.pos) {

            px = pl.pos.x; py = pl.pos.y; pz = pl.pos.z;

            // the floor you are on = the height you would stand at when you climb out (the eye is lower inside)
            feet = pl.hideSpot && pl.hideSpot.exit ? pl.hideSpot.exit.y - PLAYER_EYE : py - PLAYER_EYE;
        }

        const t = this.ctx.currentTime;

        if (L.positionX) {

            L.positionX.setValueAtTime(px, t); L.positionY.setValueAtTime(py, t); L.positionZ.setValueAtTime(pz, t);
            L.forwardX.setValueAtTime(fx, t); L.forwardY.setValueAtTime(fy, t); L.forwardZ.setValueAtTime(fz, t);
            L.upX.setValueAtTime(ux, t); L.upY.setValueAtTime(uy, t); L.upZ.setValueAtTime(uz, t);
        }
        else if (L.setPosition) {

            L.setPosition(px, py, pz);
            L.setOrientation(fx, fy, fz, ux, uy, uz);
        }

        return { x: px, y: py, z: pz, feet };
    }

    // distance + level of the chain for a world position; moves the panner to that position
    // (immediate = jump the level there at once, for a sound that starts from silence)
    // (v43) The listener is where you really are (the hiding place while you hide).  The level and the tone are shaped by:
    //   - the storey between you (smooth; measured feet-to-feet, so "one floor up" and "one floor down" behave the same)
    //   - the hiding place you are in (wood: a little dull and a little quieter; open when he is at the door)
    //   - thick walls and a closed door between you (ghosts.js counts them with a ray): quieter and duller, never silent
    chainPlace(x, y, z, immediate) {

        const bus = this.chainBus(), l = this.chainListener();

        if (!bus || !l) return null;

        const C = CHAIN_AUDIO, A = CHAIN_ACOUSTICS, ctx = this.ctx, now = ctx.currentTime;

        const dx = x - l.x, dy = y - l.y, dz = z - l.z;

        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);

        // another storey between you: the ceiling muffles and softens it (smooth between 2.4 and 3.6 m of height)
        const k = clamp((Math.abs((y - 0.15) - l.feet) - 2.4) / 1.2, 0, 1), occ = k * k * (3 - 2 * k);

        // ---- the acoustics follow smoothly (entering a cupboard, a door swinging shut ...) ----
        const ao = this.cocc, fresh = ao && now - ao.t < 1.5;

        const tgt = { hide: this.hidden ? 1 : 0, walls: fresh ? ao.walls : 0, door: fresh ? ao.door : 0 };

        const ac = this.cac || (this.cac = { hide: tgt.hide, walls: tgt.walls, door: tgt.door, t: now });

        const f = 1 - Math.exp(-Math.max(0, now - ac.t) / A.follow);

        ac.hide += (tgt.hide - ac.hide) * f;
        ac.walls += (tgt.walls - ac.walls) * f;
        ac.door += (tgt.door - ac.door) * f;
        ac.t = now;

        // walls and door: a smooth multiplier on level and on cutoff, with a floor so they can never block it fully
        const wallsN = clamp(ac.walls, 0, 4);

        const wg = Math.max(A.minFactor, Math.pow(A.wallGain, wallsN) * Math.pow(A.doorGain, ac.door));

        const wc = Math.pow(A.wallCut, wallsN) * Math.pow(A.doorCut, ac.door);

        // the hiding place: at the door (<= closeNear) the cupboard lets him through almost clear
        const pr = clamp((A.closeFar - d) / (A.closeFar - A.closeNear), 0, 1), prox = pr * pr * (3 - 2 * pr);

        const hideCap = A.hideCutoff + (A.hideClose - A.hideCutoff) * prox;

        const g = chainCurve(d) * (1 - 0.5 * occ) * (1 + (C.hideBoost - 1) * ac.hide) * wg;

        // 0 = far .. 1 = right next to you
        const n = clamp(1 - (d - C.refDist) / (C.maxDist - C.refDist), 0, 1);

        let cutoff = 700 * Math.pow(24, n) * (1 - 0.65 * occ) * wc;

        // soft minimum with the cupboard's cap (no corner), blended in by how far into the hiding place you are
        const capped = 1 / Math.sqrt(1 / (cutoff * cutoff) + 1 / (hideCap * hideCap));

        cutoff = Math.max(A.minCutoff, cutoff + (capped - cutoff) * ac.hide);

        const pn = bus.panner;

        if (pn.positionX) {

            pn.positionX.setValueAtTime(x, now); pn.positionY.setValueAtTime(y, now); pn.positionZ.setValueAtTime(z, now);
        }
        else if (pn.setPosition) pn.setPosition(x, y, z);

        if (immediate) {

            bus.dist.gain.cancelScheduledValues(now);
            bus.dist.gain.setValueAtTime(g, now);
            bus.lpf.frequency.cancelScheduledValues(now);
            bus.lpf.frequency.setValueAtTime(cutoff, now);
            bus.rv.gain.cancelScheduledValues(now);
            bus.rv.gain.setValueAtTime(0.2 * Math.sqrt(g), now);
        }
        else {

            // smooth: ~0.1 s to follow, never a jump
            bus.dist.gain.cancelScheduledValues(now);
            bus.dist.gain.setTargetAtTime(g, now, 0.1);
            bus.lpf.frequency.cancelScheduledValues(now);
            bus.lpf.frequency.setTargetAtTime(cutoff, now, 0.15);
            bus.rv.gain.cancelScheduledValues(now);
            bus.rv.gain.setTargetAtTime(0.2 * Math.sqrt(g), now, 0.15);
        }

        this.chainLast = { d, g, n, occ, cutoff, hide: ac.hide, walls: ac.walls, door: ac.door, floorOcc: occ, listener: { x: l.x, y: l.y, z: l.z } };

        return this.chainLast;
    }

    // every frame while the ghost is about (ghosts.js):  o = { speed, run, crawl, chase, mute }
    chainUpdate(x, y, z, o) {

        if (!this.ready || this.mode !== "game" || !this.cam) return;

        const P = this.chainPrepare();

        if (!P) return;

        o = o || {};

        const C = CHAIN_AUDIO, ctx = this.ctx, now = ctx.currentTime;

        const cs = this.cs || (this.cs = { src: null, bed: null, last: 0, quiet: 0, t: now });

        const dt = clamp(now - cs.t, 0, 0.25);

        cs.t = now;
        cs.last = now;

        // what the ghost's ray found between him and you (ghosts.js, a few times a second)
        if (o.occ) this.cocc = { walls: o.occ.walls || 0, door: o.occ.door ? 1 : 0, t: now };

        const L = this.chainPlace(x, y, z, false);

        if (!L) return;

        // how much of the bed: nothing when he creeps, a whisper when he stands, full when he walks / runs
        const sp = o.speed || 0;

        let mv;

        if (o.mute) mv = 0;
        else if (sp < 0.15 && !o.chase) mv = o.inspect ? CHAIN_ACOUSTICS.inspectBed : C.idle;
        else mv = 0.45 + 0.55 * clamp(sp / 1.4, 0, 1);

        if (o.run || o.chase) mv *= 1.2;
        if (o.crawl) mv *= 1.1;

        // far away it is mostly single clanks, the dragging fades in as he gets closer (stage table)
        mv *= chainNodes(C.bed, L.d);

        const audible = L.g * mv > 0.0015;

        cs.quiet = L.g > 0.003 && !o.mute ? 0 : cs.quiet + dt;

        if (!cs.src && audible) this.chainStartVoice();

        if (cs.src) {

            cs.bed.gain.cancelScheduledValues(now);
            cs.bed.gain.setTargetAtTime(C.gain * mv, now, mv > (cs.mv || 0) ? C.attack : C.release);

            // slower, heavier drag when he crawls or creeps up, a quicker rattle when he runs
            cs.src.playbackRate.setTargetAtTime(o.run || o.chase ? 1.1 : (o.crawl ? 0.86 : (sp < 0.6 ? 0.94 : 1.0)), now, 0.3);

            cs.mv = mv;
        }

        this.chainClanks(x, y, z, o, L, cs, now, sp);
    }

    // single clanks (slices of chain.mp3) on a distance-dependent rhythm: one at a time, never piled up
    chainClanks(x, y, z, o, L, cs, now, sp) {

        const C = CHAIN_AUDIO;

        // standing still, creeping silently or out of range: no clanks, and the rhythm starts afresh next time
        // (he DOES clank while he stands and inspects a hiding place: the chain shifts in his hand)
        const still = sp < 0.15 && !o.chase;

        if (o.mute || (still && !o.inspect) || L.g < 0.004) { cs.nextHit = 0; return; }

        const gait = o.run || o.chase ? "run" : (o.crawl ? "crawl" : "walk");

        if (!cs.nextHit) { cs.nextHit = now + 0.4 + Math.random() * 0.8; return; }

        if (now < cs.nextHit) return;

        // do not talk over the "HIDE!" warning
        if (now - (this.warnT || -9) < 1.0) { cs.nextHit = now + 1.0; return; }

        const d = L.d;

        let gap = chainNodes(C.gapMin, d) + Math.random() * (chainNodes(C.gapMax, d) - chainNodes(C.gapMin, d));

        // heavier and faster when he runs, slower and heavier when he crawls
        if (gait === "run") gap *= 0.65;
        else if (gait === "crawl") gap *= 1.7;

        let str = chainNodes(C.hitStr, d) * (gait === "run" ? 1.25 : 1) * (gait === "crawl" ? 0.95 : 1);

        if (still) { gap *= CHAIN_ACOUSTICS.inspectGap; str *= CHAIN_ACOUSTICS.inspectStr; }

        const played = this.chainHit(x, y, z, str, gait === "crawl", { auto: true, rate: still ? 0.9 : (gait === "walk" ? 0 : (gait === "run" ? 0.88 : 0.84)) });

        cs.nextHit = now + (played ? gap : 0.3);
    }

    chainStartVoice() {

        const cs = this.cs, P = this.chainP, bus = this.chainBus();

        if (!cs || !P || !bus || cs.src) return;

        const ctx = this.ctx;

        const src = ctx.createBufferSource();

        src.buffer = P.loop;

        src.loop = true;

        const bed = ctx.createGain();

        bed.gain.value = 0;

        src.connect(bed);

        bed.connect(bus.inp);

        src.start(0, Math.random() * P.loop.duration);       // wherever in the recording: it is a loop, not a sequence

        cs.src = src;
        cs.bed = bed;
        cs.mv = 0;
    }

    chainStopVoice() {

        const cs = this.cs;

        if (!cs || !cs.src) return;

        const t = this.ctx.currentTime, src = cs.src, bed = cs.bed;

        cs.src = null;
        cs.bed = null;

        bed.gain.cancelScheduledValues(t);
        bed.gain.setTargetAtTime(0, t, 0.08);

        try { src.stop(t + 0.5); } catch (e) { /* stopped */ }

        setTimeout(() => { try { bed.disconnect(); } catch (e) { /* gone */ } }, 700);
    }

    // called every frame by update(): the chain dies away by itself when the ghost stops reporting
    chainTick() {

        const cs = this.cs;

        if (!cs || !cs.src) return;

        const now = this.ctx.currentTime;

        if (now - cs.last > 0.4) {

            cs.bed.gain.cancelScheduledValues(now);
            cs.bed.gain.setTargetAtTime(0, now, 0.15);
            cs.mv = 0;

            this.chainListener();
        }

        // far too far to hear for a while, or no word from the ghost for 2 s: switch the loop off (saves the CPU)
        if (cs.quiet > 3 || now - cs.last > 2) this.chainStopVoice();
    }

    stopChain() {

        this.chainStopVoice();

        if (this.cbus) {

            const t = this.ctx.currentTime;

            this.cbus.dist.gain.cancelScheduledValues(t);
            this.cbus.dist.gain.setTargetAtTime(0, t, 0.05);
        }
    }

    // one clank of the chain (a slice of chain.mp3 from one of its detected clanks), played through the same 3D bus.
    // strength 0..1.  Never twice within 0.14 s.
    // opts (optional): { auto: from the clank rhythm (waits for the previous clank to ring out), rate: fixed pitch, lower = heavier }
    chainHit(x, y, z, strength, long, opts) {

        if (!this.ready || this.mode !== "game" || !this.cam) return;

        const P = this.chainPrepare();

        if (!P) return;

        const C = CHAIN_AUDIO, ctx = this.ctx, now = ctx.currentTime;

        if (now - (this.chainHitT || 0) < 0.14) return false;

        if (opts && opts.auto && now < (this.chainHitEnd || 0) - 0.2) return false;

        const bus = this.chainBus();

        const voiceOn = !!(this.cs && this.cs.src && now - this.cs.last < 0.4);

        // if the loop is already running the bus is already placed at the ghost; otherwise place it now, at once
        const L = this.chainPlace(x, y, z, !voiceOn);

        if (!L || L.g < 0.002) return false;

        this.chainHitT = now;

        // not the same clank twice in a row
        let i;

        do { i = Math.floor(Math.random() * P.hits.length); } while (P.hits.length > 1 && i === this.chainHitI);

        this.chainHitI = i;

        const h = P.hits[i], dur = long ? Math.min(1.1, h.dur + 0.5) : h.dur;

        const src = ctx.createBufferSource();

        src.buffer = P.buf;

        src.playbackRate.value = opts && opts.rate ? opts.rate * (0.97 + Math.random() * 0.06) : 0.94 + Math.random() * 0.12;

        this.chainHitEnd = now + dur;

        const g = ctx.createGain();

        const v = C.gain * clamp(strength, 0, 1.2);

        g.gain.setValueAtTime(0, now);
        g.gain.linearRampToValueAtTime(v, now + 0.008);
        g.gain.setValueAtTime(v, now + Math.max(0.01, dur - 0.14));
        g.gain.linearRampToValueAtTime(0, now + dur);

        src.connect(g);
        g.connect(bus.inp);

        src.start(now, P.off + h.t, dur);

        src.stop(now + dur + 0.05);

        src.onended = () => { try { g.disconnect(); } catch (e) { /* gone */ } };

        return true;
    }

    // for diagnostics / tests
    chainInfo() {

        const cs = this.cs;

        return Object.assign({ voice: !!(cs && cs.src), hits: this.chainP ? this.chainP.hits.length : 0 }, this.chainLast || {});
    }

    spatial(x, y, z) {

        const cam = this.cam;

        if (!cam) return { gain: 1, pan: 0 };

        const dx = x - cam.position.x;
        const dz = z - cam.position.z;
        const dy = y - cam.position.y;

        const dist = Math.max(0.5, Math.hypot(dx, dz));

        const yaw = cam.rotation.y;

        const side = (dx * Math.cos(yaw) + dz * -Math.sin(yaw)) / dist;

        let gain = 1 / (1 + dist * 0.16);

        if (Math.abs(dy) > 3) gain *= 0.55;

        return { gain, pan: clamp(side * 0.85, -1, 1) };
    }

    // a random place around the listener
    around(minD, maxD) {

        const a = rnd(0, Math.PI * 2);

        const d = rnd(minD, maxD);

        return {
            pan: Math.sin(a) * 0.9,
            gain: 1 / (1 + d * 0.11)
        };
    }


    // ==================================================
    // MODES
    // ==================================================

    setMode(mode) {

        if (!this.ready) {

            this.mode = mode;

            return;
        }

        if (mode === this.mode) return;

        this.stopHeart();

        this.stopStairs();

        this.stopMove();

        this.stopGhostWalk();

        this.stopChain();

        // the menu sound goes on until the game really starts
        if (mode !== "menu") this.stopMenuLoop(mode === "game" ? 0.2 : 0.6);

        this.mode = mode;

        this.hidden = false;

        this.setMuffle(false);

        if (mode === "menu" && this.revSend) this.revSend.gain.setTargetAtTime(1, this.ctx.currentTime, 0.1);

        if (mode === "game") {
            this.glassTimer = rnd(90, 180);
            this.roamTimer = rnd(20, 40);
            this.hideTimer = rnd(5, 9);
        }
    }

    setPaused(p) {

        this.paused = p;

        if (!this.ready) return;

        if (p) {

            this.stopStairs();

            this.stopMove();

            this.stopGhostWalk();
        }

        this.setMuffle(p || this.hidden);
    }

    // pause menu / menu: all game sounds go silent (loops, echoes, scares ...) and
    // come back exactly where they were when the game is resumed
    setGameMute(on) {

        this.gameMuted = !!on;

        if (!this.ready) return;

        const t = this.ctx.currentTime;

        this.sfxBus.gain.cancelScheduledValues(t);

        this.sfxBus.gain.setTargetAtTime(on ? 0 : this.vol.sfx, t, on ? 0.03 : 0.12);

        if (this.cOut) {

            this.cOut.gain.cancelScheduledValues(t);
            this.cOut.gain.setTargetAtTime(on ? 0 : this.vol.sfx, t, on ? 0.03 : 0.12);
        }

        // the room echo is cut too (but not while the menu sound plays)
        if (this.revSend) this.revSend.gain.setTargetAtTime(on && this.mode === "game" ? 0 : 1, t, 0.03);
    }

    setMuffle(on) {

        if (!this.ready) return;

        // paused: the whole mix goes dull (as before).  Hiding: the cupboard only takes the top off everything
        // else, so his breathing, knocks and whispers outside stay audible (it used to be the same 420 Hz as pause)
        this.muffle.frequency.setTargetAtTime(
            on ? (this.paused ? 420 : HIDE_MUFFLE_HZ) : 20000, this.ctx.currentTime, on ? 0.12 : 0.3
        );

        // the chain's own path only takes the PAUSE muffle (its hiding acoustics are in chainPlace)
        if (this.cMuf) {

            this.cMuf.frequency.setTargetAtTime(
                on && this.paused ? 420 : 20000, this.ctx.currentTime, on ? 0.12 : 0.3
            );
        }
    }

    surface(pos, onStairs) {

        if (onStairs) return "stairs";

        // outside the building: the dirt road beyond the wall, grass inside the compound
        // (v55) the building is z -20.5 .. 20.5, the compound wall z -32.5 .. 32.5; the garden in the middle is grass
        if (pos.y < 1.5 && pos.x > -9.4 && pos.x < 9.4 && pos.z > -6.25 && pos.z < 6.25) return "grass";
        if (Math.abs(pos.x) > 15 || Math.abs(pos.z) > 20.5) return (Math.abs(pos.x) > 27.5 || Math.abs(pos.z) > 33) ? "dirt" : "grass";

        if (pos.y > 12.5) {

            return (pos.x > 11.5 && Math.abs(pos.z) < 4) ? "metal" : "concrete";
        }

        // inside the hostel
        return "hostel";
    }


    // ==================================================
    // UI + STORY  (no files for these -> silent)
    // ==================================================

    uiHover() { }

    uiClick() {
        // start menu -> any menu, Resume, Back ... all use this sound
        this.menuSound(1);
    }

    uiBack() {
        this.menuSound(0.88);
    }

    menuSound(rate) {
        if (!this.ready) return;
        const now = this.ctx.currentTime;
        if (now - this.lastUi < 0.12) return;      // no pile-ups
        this.lastUi = now;
        this.play("menuClick", {
            vol: SAMPLE_VOL.menu, rate, send: 0.15, ui: true
        });
    }

    // ==================================================
    // HORROR SOUNDS
    // ==================================================

    // walking up from the gate: a sound from the OTHER SIDE of the door
    doorVoice() {
        // (the voice at the main door is now the scripted scene in ghostvoice.js)
        return;
        if (!this.ready) return;
        // the front door is at x 15.25; the sound comes from inside
        const s = this.spatial(13.2, 1.6, 0);
        this.play("doorVoice", {
            vol: SAMPLE_VOL.doorVoice * (0.55 + s.gain),
            pan: s.pan, send: 0.55, lowpass: 1400
        });
    }

    // one of the eerie sounds, somewhere around you
    roamSound() {
        if (!this.ready) return;
        const key = ["roam1", "roam2", "roam3"][Math.floor(Math.random() * 3)];
        const p = this.around(7, 16);
        this.play(key, {
            vol: SAMPLE_VOL.roam * (0.5 + p.gain),
            pan: p.pan, send: 0.5, lowpass: 6000
        });
    }

    // the ghost is close (dist in metres, closer = louder)
    ghostNear(dist) {
        if (!this.ready) return;
        const d = dist === undefined ? 6 : dist;
        const closeness = clamp(1.15 - d / 18, 0.25, 1);
        this.play("ghostNear", {
            vol: SAMPLE_VOL.ghostNear * closeness, send: 0.35
        });
    }

    // the ghost prowls near your hiding place (muffled by the cupboard)
    ghostRoam() {
        if (!this.ready) return;
        const p = this.around(2, 5);
        this.play("ghostHide", {
            vol: SAMPLE_VOL.ghostHide * (0.6 + p.gain),
            pan: p.pan, send: 0.3, lowpass: 1600
        });
    }

    // the ghost kills you
    ghostKill() {
        if (!this.ready) return;
        this.stopMove();
        this.stopStairs();
        this.play("ghostKill", {
            vol: SAMPLE_VOL.ghostKill, send: 0.3, ui: true
        });
    }

    achievement() { }

    whisper() { }

    stinger() { }

    updateMenu() {

        // the same low sound from the first screen until the game starts
        if (!this.ready || this.mode !== "menu") return;

        if (this.menuLoopNode) return;

        const p = this.play("menuLoop", {
            loop: true, vol: 0.0001, ui: true, send: 0.2
        });

        if (!p) return;

        const t = this.ctx.currentTime;

        p.gain.gain.cancelScheduledValues(t);

        p.gain.gain.setValueAtTime(0.0001, t);

        p.gain.gain.setTargetAtTime(SAMPLE_VOL.menuLoop * this.vol.sfx, t, 0.9);

        this.menuLoopNode = p;
    }

    stopMenuLoop(fade) {

        const p = this.menuLoopNode;

        if (!p) return;

        this.menuLoopNode = null;

        const t = this.ctx.currentTime;

        p.gain.gain.cancelScheduledValues(t);

        p.gain.gain.setTargetAtTime(0.0001, t, (fade || 1) / 3);

        try { p.src.stop(t + (fade || 1) + 0.6); } catch (e) { /* stopped */ }
    }

    // ==================================================
    // THE GHOST'S SOUNDS
    // ==================================================
    spatialPan(x, y, z) {
        return this.spatial(x, y, z).pan;
    }

    // a positional sound from the ghost (missing files are simply silent)
    ghostSfx(key, x, y, z, vol) {

        if (!this.ready || this.mode !== "game") return;

        const s = this.spatial(x, y, z);

        const v = (vol === undefined ? 1 : vol) * (SAMPLE_VOL[key] || 1);

        this.play(key, {
            vol: v * (0.25 + s.gain * 1.1),
            pan: s.pan, send: 0.35,
            lowpass: s.gain < 0.4 ? 2600 : 0
        });
    }

    // the "hide now!" warning (level 0..1: faint -> urgent)
    ghostWarn(level, pan) {

        if (!this.ready || this.mode !== "game") return;

        const l = Math.max(0, Math.min(1, level));

        this.warnT = this.ctx.currentTime;       // the chain waits a moment (see chainClanks)

        this.play("ghostNear", {
            vol: SAMPLE_VOL.ghostNear * (0.3 + 0.75 * l),
            pan: pan || 0, send: 0.3,
            rate: 0.92 + 0.14 * l
        });
    }

    // the ghost's footsteps were REMOVED: he moves in silence.
    // (kept as a no-op so every caller keeps working; the player's footstep() is untouched)
    ghostWalk() { this.gwNext = 0; }

    stopGhostWalk() {

        const w = this.gw;

        if (!w) return;

        this.gw = null;

        const t = this.ctx.currentTime;

        w.gain.gain.cancelScheduledValues(t);

        w.gain.gain.setTargetAtTime(0.0001, t, 0.05);

        try { w.src.stop(t + 0.4); } catch (e) { /* stopped */ }
    }


    // ==================================================
    // SOUNDS
    // ==================================================

    flashlightClick() {

        this.play("flicker", { vol: SAMPLE_VOL.flicker });
    }

    glassBreak() {

        if (!this.ready) return;

        const p = this.around(4, 10);

        this.play("glass", {
            vol: SAMPLE_VOL.glass * (0.5 + p.gain), pan: p.pan, send: 0.5
        });
    }


    // called once for EVERY step of the walk cycle (player.onStep).
    // Every step is a separate recorded-style hit, a different variant each
    // time, so it sounds like shoes on the real floor instead of a loop.
    footstep(surface, running) {

        if (!this.ready || this.mode !== "game") return;

        const sf = SURFACES.includes(surface) ? surface : "tile";

        const cnt = running ? RUNS(sf) : STEPS(sf);

        const n = 1 + Math.floor(Math.random() * cnt);

        // never the same variant twice in a row
        let key = (running ? "run_" : "step_") + sf + "_" + n;

        if (key === this.lastStepKey) {

            key = (running ? "run_" : "step_") + sf + "_" + (1 + (n % cnt));
        }

        this.lastStepKey = key;

        if (!this.sample(key)) return;

        const vol = sf === "stairs" ? 0.95 : sf === "dirt" ? 0.8 : sf === "grass" ? 0.4 : sf === "hostel" ? 0.95 : 0.85;

        this.play(key, {
            vol: vol * (running ? 1.1 : 0.9) * (0.88 + Math.random() * 0.24),
            rate: 0.95 + Math.random() * 0.1,
            send: 0.12
        });
    }

    stopMove() {

        if (!this.move) return;

        const t = this.ctx.currentTime;

        const m = this.move;

        this.move = null;

        m.gain.gain.cancelScheduledValues(t);

        m.gain.gain.setTargetAtTime(0.0001, t, 0.05);

        try { m.src.stop(t + 0.4); } catch (e) { /* already stopped */ }
    }

    // stairs.mp3 loops while the player keeps climbing
    stairsStep() {

        return;
        if (!this.sample("stairs")) return;

        this.lastStairStep = this.ctx.currentTime;

        if (this.stairsPlay) return;

        this.stairsPlay = this.play("stairs", {
            loop: true, vol: SAMPLE_VOL.stairs
        });
    }

    stopStairs() {

        if (!this.stairsPlay) return;

        const t = this.ctx.currentTime;

        const p = this.stairsPlay;

        this.stairsPlay = null;

        p.gain.gain.cancelScheduledValues(t);

        p.gain.gain.setTargetAtTime(0.0001, t, 0.05);

        try { p.src.stop(t + 0.4); } catch (e) { /* already stopped */ }
    }

    // every door and gate: x, y, z = where the door is
    door(kind, x, y, z, opening) {

        if (!this.ready || this.mode !== "game") return;

        const s = this.spatial(x, y, z);

        const set = kind === "gate" ? "gate" : kind === "main" ? "main" : "room";

        const key = "door_" + (opening ? "open_" : "close_") + set + "_" + (1 + Math.floor(Math.random() * 2));

        this.play(key, {
            vol: (opening ? 0.95 : 1.05) * (0.35 + s.gain),
            pan: s.pan, send: 0.1, rate: 0.97 + Math.random() * 0.06,
            lowpass: s.gain < 0.35 ? 2600 : undefined
        });
    }

    // (v44) the main gate opening: the ONE recording door_open_gate_1.mp3, slowed to tl.rate (75 %) so it lasts as long as the slow swing (no random pick),
    // started by gateopen.js in the same tick as the first movement.  It is cut right after its own tail (tl.end + tl.fade), so
    // nothing plays once the gate has stopped, and a second call while it is still playing is ignored (one sound per opening).
    gateSampleLength() {

        const b = this.sample("door_open_gate_1");

        return b ? b.duration : 0;
    }

    gateOpen(x, y, z, tl) {

        if (!this.ready || this.mode !== "game" || !tl) return null;

        const now = this.ctx.currentTime;

        if (this.gateSnd && now < this.gateSnd.until) return null;

        if (!this.sample("door_open_gate_1")) return null;

        const s = this.spatial(x, y, z);

        const t0 = now;

        const p = this.play("door_open_gate_1", {
            vol: 0.95 * (0.35 + s.gain),
            pan: s.pan, send: 0.1, rate: tl.rate || 1,
            lowpass: s.gain < 0.35 ? 2600 : undefined,
            fadeAt: tl.end, fadeLen: tl.fade
        });

        if (!p) return null;

        this.gateSnd = { src: p.src, gain: p.gain, t0, until: t0 + tl.end + tl.fade + 0.1 };

        return this.gateSnd;
    }

    // the opening was interrupted (new game): fade the recording out quickly
    stopGate() {

        const g = this.gateSnd;

        if (!g || !this.ctx) return;

        this.gateSnd = null;

        const t = this.ctx.currentTime;

        g.gain.gain.cancelScheduledValues(t);
        g.gain.gain.setTargetAtTime(0.0001, t, 0.05);

        try { g.src.stop(t + 0.3); } catch (e) { /* already stopped */ }
    }

    // locked door / gate: the handle rattles
    doorLocked() {

        if (!this.ready) return;

        if (!this.play("door_locked_new", { vol: 0.95, send: 0.1 })) {

            this.play("doorLocked", { vol: SAMPLE_VOL.locked, send: 0.2 });
        }
    }

    keyUnlock() { if (this.ready) this.play("key_unlock", { vol: 0.9, send: 0.1 }); }

    // stone on the gate lock: n = 1, 2 (hits) or 3 (it breaks)
    lockHit(n) {

        if (!this.ready) return;

        this.play(n >= 3 ? "lock_break" : "lock_hit_" + n, { vol: n >= 3 ? 1.2 : 1.0, send: 0.15 });
    }

    paper() { if (this.ready) this.play("paper_" + (1 + Math.floor(Math.random() * 3)), { vol: 0.8 }); }

    puzzle(kind) {

        if (!this.ready) return;

        const k = { tick: "puz_tick", thunk: "puz_thunk", wrong: "puz_wrong", drawer: "drawer" }[kind];

        if (k) this.play(k, { vol: kind === "tick" ? 0.8 : 1.0, send: 0.08 });
    }

    ladder() {

        if (!this.ready) return;

        // deeper and softer (it sounded too light / childish)
        this.play("ladder", {
            vol: SAMPLE_VOL.ladder * 0.8, t: 0.3, send: 0.2,
            rate: 0.78, lowpass: 3200
        });
    }

    setHidden(h) {

        if (!this.ready) return;

        this.hidden = h;

        this.setMuffle(h || this.paused);

        // cabinet: opens, and shuts behind you when you hide
        this.play("cabinetOpen", { vol: SAMPLE_VOL.cabinet, send: 0.2 });

        if (h) {

            this.play("cabinetClose", {
                t: 1.1, vol: SAMPLE_VOL.cabinet * 1.1, send: 0.2
            });
        }
    }

    // heartbeat.mp3 loops; louder + faster the more scared you are
    heartLoop() {

        if (!this.heart) {

            this.heart = this.play("heartbeat", { loop: true, vol: 0.0001 });
        }

        if (!this.heart) return;

        const t = this.ctx.currentTime;

        this.heart.gain.gain.setTargetAtTime(
            SAMPLE_VOL.heartbeat * (0.25 + 0.75 * this.fear), t, 0.15
        );

        this.heart.src.playbackRate.setTargetAtTime(
            0.85 + 0.5 * this.fear, t, 0.2
        );
    }

    stopHeart() {

        if (!this.heart) return;

        const t = this.ctx.currentTime;

        const h = this.heart;

        this.heart = null;

        h.gain.gain.cancelScheduledValues(t);

        h.gain.gain.setTargetAtTime(0.0001, t, 0.15);

        try { h.src.stop(t + 0.8); } catch (e) { /* already stopped */ }
    }


    // ==================================================
    // EVERY FRAME (game)
    // ==================================================

    update(dt, camera, zone, p) {

        if (!this.ready || this.mode !== "game") return;

        this.cam = camera;

        this.pl = p || null;          // the player: while hiding, the chain is heard from the hiding place itself

        // ---------- the iron chain: dies away by itself if the ghost stops reporting ----------
        this.chainTick();

        // ---------- fear -> heartbeat ----------
        const moving = p && p.keys &&
            (p.keys.forward || p.keys.back || p.keys.left || p.keys.right);

        const running = !!(p && !p.hidden && p.keys && p.keys.run && moving);

        // sitting / sleeping is calm: only real hiding gives the heartbeat
        const hidden = !!(p && p.hidden && !(p.hideSpot && p.hideSpot.rest));

        // the heartbeat is ONLY for hiding (not for running, not for the ghost being near)
        const target = hidden ? 1.0 : 0;

        this.fear += (target - this.fear) *
            Math.min(1, (target > this.fear ? 1.3 : 0.22) * dt);

        if (this.fear > 0.07) this.heartLoop();
        else this.stopHeart();

        // ---------- walk / run / stairs loops stop when the player stops ----------
        const now = this.ctx.currentTime;

        if (this.stairsPlay && now - this.lastStairStep > 0.6) {

            this.stopStairs();
        }

        if (this.move && now - this.lastMoveStep > 0.5) {

            this.stopMove();
        }

        // ---------- walking from the gate toward the door ----------
        if (p && p.pos) {
            const px = p.pos.x;
            const pz = p.pos.z;
            if (px > 28) {
                this.doorArmed = true;                 // outside again: re-arm
            }
            else if (this.doorArmed && px < 24.5 && px > 17 &&
                     Math.abs(pz) < 7 && !this.paused) {
                this.doorArmed = false;
                this.doorVoice();
            }
        }
        // ---------- eerie sounds while roaming ----------
        if (!this.paused && !hidden) {
            this.roamTimer -= dt;
            if (this.roamTimer <= 0) {
                this.roamTimer = rnd(30, 65);
                this.roamSound();
            }
        }
        // ---------- something prowls while you hide ----------
        if (hidden && !this.paused) {
            this.hideTimer -= dt;
            if (this.hideTimer <= 0) {
                this.hideTimer = rnd(8, 15);
                this.ghostRoam();
            }
        }
        else {
            this.hideTimer = Math.max(this.hideTimer, 4);
        }
        // ---------- now and then, glass breaks somewhere inside ----------
        const inside = zone !== "Y" && zone !== "T";

        this.glassTimer -= dt;

        if (this.glassTimer <= 0 && !this.paused) {

            this.glassTimer = rnd(90, 180);

            if (inside) this.glassBreak();
        }
    }
}

export const audio = new AudioEngine();