// ======================================================
// THE MAIN GATE OPENS SLOWLY  (v44)
//
// ONE shared timeline drives everything: both iron leaves, the opening sound and the "settling" at the end.
//
//   time below is in seconds OF THE RECORDING (9.86 s); it is played at 75 % speed, so the real times are 1.33x longer:
//   resistance 0.37 s, swing until 7.49 s, settled by 9.87 s, sound gone by 10.5 s
//     0.00 - 0.28   RESISTANCE: the rusty hinges bind; the leaf only shudders a hair (the first clank in the sound)
//     0.28 - 5.62   one slow, heavy swing (smootherstep: starts and ends at zero speed, never linear)
//     5.62          the leaf meets its stop: the loud final CLANG of the recording
//     5.62 - 7.40   SETTLING: the leaf bounces back a hair off the stop and rings out (the sound's decay)
//     7.40 - 7.90   the recording is faded out; nothing plays after the gate has stopped
//   The second leaf starts 0.18 s later and arrives 0.12 s later: real old iron is never even.
//
// The animation only reads the clock: when the sound is playing it follows the audio clock (so picture and sound can
// never drift apart, even if frames are slow); otherwise it just adds up delta time.  No second animation loop:
// exterior.js calls tick(dt) from its existing per-frame hook.
// ======================================================

export const GATE_TIMING = {
    // positions in the recording door_open_gate_1.mp3 (9.864 s), measured from its sound envelope
    srcLen: 9.864,
    rate: 0.75,          // (v44b) the recording plays at 75 % speed (a heavier, slower gate; about 4 semitones lower): everything below is stretched by 1 / rate
    resist: 0.28,        // first clank = the hinge lets go
    stop: 5.62,          // the loud final clang = the leaf reaches its stop
    end: 7.4,            // the sound has died away (5 % of its peak)
    fade: 0.5,           // fade-out length after `end`
    delay2: 0.18,        // second leaf starts later
    late2: 0.12,         // ... and stops later
    shudder: 0.004,      // fraction of the swing used by the initial shudder (about 0.4 degrees)
    bounce: 0.014        // radians: how far the leaf bounces back off its stop
};

// timeline for a recording of `len` seconds (null = the default recording length)
export function gateTimeline(len) {

    const G = GATE_TIMING, k = (len || G.srcLen) / G.srcLen / G.rate;      // seconds of real time per second of recording

    return {
        resist: G.resist * k,
        stop: G.stop * k,
        end: G.end * k,
        fade: G.fade * k,
        len: len || G.srcLen,
        rate: G.rate
    };
}

const sstep = (u) => u * u * u * (u * (6 * u - 15) + 10);        // smootherstep: zero speed AND zero acceleration at both ends

// how far open leaf `i` is at time `el` (0 = closed .. 1 = fully open).  `st` carries the previous value so the swing never goes backwards.
export function gateFraction(el, i, tl, st, openAngle) {

    const G = GATE_TIMING;

    const delay = i ? G.delay2 : 0, stop = tl.stop + (i ? G.late2 : 0);

    const local = el - delay;

    let f;

    if (local <= 0) f = 0;
    else if (el >= tl.end) f = 1;
    else if (local < tl.resist) f = G.shudder * sstep(local / tl.resist);          // the hinge gives a hair, then holds
    else if (el < stop) {

        const u = (local - tl.resist) / (stop - delay - tl.resist);

        f = G.shudder + (1 - G.shudder) * sstep(Math.min(1, u));

        // the hinges still grind a little while it starts to move
        f += G.shudder * 0.35 * Math.sin(local * 31) * Math.max(0, 1 - u * 6) * Math.min(1, u * 40);

        if (st && f < st.f) f = st.f;                             // never backwards during the swing
    }
    else {

        // settling: a small bounce back off the stop, ringing out (never beyond the open position)
        const v = el - stop, span = Math.max(0.1, tl.end - stop);

        const a = G.bounce / Math.max(0.2, Math.abs(openAngle || 1.7));

        f = 1 - a * Math.abs(Math.sin(v * 17)) * Math.exp(-v * 3.4) * Math.max(0, 1 - v / span);
    }

    if (st) st.f = f;

    return Math.max(0, Math.min(1, f));
}

// deps: { handles, audio, events, x, y, z }   (handles = the two registerDoor() leaves)
export function createGateOpening(deps) {

    const { handles, audio, events } = deps;

    const G = {
        active: false,
        t: 0,
        el: 0,
        tl: null,
        snd: null,
        states: [{ f: 0 }, { f: 0 }],
        sounds: 0,           // how many times the sound was started (for tests)

        // start ONE opening.  Returns false if one is already running / the gate is already open.
        open() {

            if (G.active || handles[0].isOpen) return false;

            const sample = audio.gateSampleLength ? audio.gateSampleLength() : 0;

            G.tl = gateTimeline(sample || 0);

            G.t = 0;
            G.el = 0;
            G.states[0].f = 0; G.states[1].f = 0;
            G.active = true;

            // from the gate's real closed position to its existing open position; the shared door loop must not move them
            handles.forEach((hd) => {

                hd.silent = true;                         // no per-leaf random gate sound: the timeline plays the sound once
                hd.setOpen(true);
                hd.silent = false;
                hd.speed = 0;
            });

            events.emit("door", "gate");                  // the ghost still hears it, exactly as before

            // the sound starts in the same tick as the first movement (t = 0)
            G.snd = audio.gateOpen ? audio.gateOpen(deps.x, deps.y, deps.z, G.tl) : null;

            if (G.snd) G.sounds++;

            G.apply();

            return true;
        },

        // the clock: audio clock while the recording runs (stays locked to the sound), delta time otherwise
        clock() {

            const ctx = audio.ctx;

            if (G.snd && ctx && ctx.state === "running") {

                const ea = ctx.currentTime - G.snd.t0;

                if (ea >= 0) return Math.max(ea, 0);
            }

            return G.t;
        },

        apply() {

            const el = G.el;

            handles.forEach((hd, i) => {

                const f = gateFraction(el, i, G.tl, G.states[i], hd.open - hd.closed);

                hd.pivot.rotation.y = hd.closed + (hd.open - hd.closed) * f;
            });
        },

        finish() {

            handles.forEach((hd) => {

                hd.pivot.rotation.y = hd.open;            // exactly the open position, and it stays there
                hd.target = hd.open;
                hd.speed = 2.6;
            });

            G.active = false;
            G.snd = null;
        },

        // somebody closed it / reset the world while it was opening: stop cleanly, let the normal door loop take over
        abort() {

            if (!G.active) return;

            if (audio.stopGate) audio.stopGate();

            handles.forEach((hd) => { hd.speed = 2.6; });

            G.active = false;
            G.snd = null;
        },

        // called every frame (delta time in seconds)
        tick(dt) {

            if (!G.active) return;

            // closed again from outside (new game): abort
            if (handles[0].target !== handles[0].open) { G.abort(); return; }

            G.t += Math.min(Math.max(dt || 0, 0), 0.1);

            G.el = G.snd ? G.clock() : G.t;

            if (G.el >= G.tl.end) { G.el = G.tl.end; G.apply(); G.finish(); return; }

            G.apply();
        },

        // is a leaf still moving (opening by us, or swinging shut by the door loop)?
        moving() {

            return G.active || handles.some((hd) => Math.abs(hd.target - hd.pivot.rotation.y) > 0.01);
        }
    };

    return G;
}
