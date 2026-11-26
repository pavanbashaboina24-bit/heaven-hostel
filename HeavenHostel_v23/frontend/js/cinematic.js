import { audio } from "./audio.js";
import { inventory } from "./inventory.js";

// ======================================================
// CHAPTER 2 COMPLETE  -  a short cinematic (about 15 seconds)
//
//   1. the hostel slowly fades into darkness
//   2. a warm, painted memory of Ramu: a boy running along a village road at sunset, flying a kite
//   3. soft music-box notes over a low pad and a little wind: sad, gentle, a bit mysterious
//   4. "CHAPTER 2 COMPLETE - The hostel remembers."
//   5. it fades back out and the story pages for chapter 3 follow
//
//   chapter2Cinematic(done)  -  done() is called when it has finished
// ======================================================

let running = false;

function makeSound() {

    const ctx = audio.ctx;

    if (!ctx) return { stop() { } };

    const out = ctx.createGain();

    out.gain.value = 0.0001;

    out.connect(audio.sfxBus || ctx.destination);

    const t = ctx.currentTime;

    out.gain.setValueAtTime(0.0001, t);
    out.gain.exponentialRampToValueAtTime(0.55, t + 3.0);
    out.gain.setValueAtTime(0.55, t + 11.5);
    out.gain.exponentialRampToValueAtTime(0.0001, t + 15.0);

    const nodes = [out];

    // a low pad: A minor (A3, C4, E4) with a slow shimmer
    for (const [f, g] of [[110, 0.5], [220, 0.35], [261.6, 0.22], [329.6, 0.2], [659.3, 0.05]]) {

        const o = ctx.createOscillator();

        o.type = f > 600 ? "sine" : "triangle";

        o.frequency.value = f;

        o.detune.value = (Math.random() - 0.5) * 10;

        const lfo = ctx.createOscillator(), lg = ctx.createGain();

        lfo.frequency.value = 0.15 + Math.random() * 0.15;

        lg.gain.value = g * 0.4;

        const vg = ctx.createGain();

        vg.gain.value = g * 0.12;

        lfo.connect(lg); lg.connect(vg.gain);

        o.connect(vg); vg.connect(out);

        o.start(t); lfo.start(t);

        o.stop(t + 15.5); lfo.stop(t + 15.5);

        nodes.push(o, lfo, vg, lg);
    }

    // a music box playing a slow, simple tune
    const tune = [[659.3, 2.4], [587.3, 3.1], [523.3, 3.8], [659.3, 4.5], [440, 5.4], [494, 6.4], [523.3, 7.2], [392, 8.4], [440, 9.6], [329.6, 11.0]];

    for (const [f, at] of tune) {

        const o = ctx.createOscillator(), g = ctx.createGain();

        o.type = "triangle";

        o.frequency.value = f;

        g.gain.setValueAtTime(0.0001, t + at);
        g.gain.exponentialRampToValueAtTime(0.16, t + at + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + at + 1.8);

        o.connect(g); g.connect(out);

        o.start(t + at); o.stop(t + at + 2);

        nodes.push(o, g);
    }

    // a little wind
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);

    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

    const ns = ctx.createBufferSource();

    ns.buffer = buf; ns.loop = true;

    const lp = ctx.createBiquadFilter();

    lp.type = "lowpass"; lp.frequency.value = 500;

    const wg = ctx.createGain();

    wg.gain.value = 0.05;

    ns.connect(lp); lp.connect(wg); wg.connect(out);

    ns.start(t); ns.stop(t + 15.5);

    nodes.push(ns, lp, wg);

    return {
        stop() {

            const n = ctx.currentTime;

            out.gain.cancelScheduledValues(n);
            out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), n);
            out.gain.exponentialRampToValueAtTime(0.0001, n + 0.6);
        }
    };
}

// the painted memory (drawn live, so the kite flutters and the boy runs)
function drawMemory(g, w, h, t) {

    const sky = g.createLinearGradient(0, 0, 0, h * 0.7);

    sky.addColorStop(0, "#5a7aa8"); sky.addColorStop(0.55, "#f0b878"); sky.addColorStop(1, "#f8dca0");

    g.fillStyle = sky; g.fillRect(0, 0, w, h);

    // the sun
    g.fillStyle = "rgba(255,240,200,0.9)"; g.beginPath(); g.arc(w * 0.78, h * 0.5, h * 0.085, 0, 7); g.fill();

    // far hills and trees
    g.fillStyle = "#8a8a78"; g.beginPath(); g.moveTo(0, h * 0.68); g.quadraticCurveTo(w * 0.25, h * 0.52, w * 0.5, h * 0.66); g.quadraticCurveTo(w * 0.78, h * 0.55, w, h * 0.65); g.lineTo(w, h); g.lineTo(0, h); g.fill();

    g.fillStyle = "#6a7a58"; g.beginPath(); g.moveTo(0, h * 0.76); g.quadraticCurveTo(w * 0.4, h * 0.64, w, h * 0.78); g.lineTo(w, h); g.lineTo(0, h); g.fill();

    // the village road
    g.fillStyle = "#b89868"; g.beginPath(); g.moveTo(w * 0.1, h); g.lineTo(w * 0.42, h * 0.74); g.lineTo(w * 0.52, h * 0.74); g.lineTo(w * 0.9, h); g.fill();

    // a tree
    g.fillStyle = "#4a3a28"; g.fillRect(w * 0.12, h * 0.55, w * 0.012, h * 0.22);

    g.fillStyle = "#4f6a3a"; g.beginPath(); g.arc(w * 0.126, h * 0.5, h * 0.09, 0, 7); g.fill();

    // the boy runs along the road (slowly drifting) with the kite string in his hand
    const bx = w * (0.3 + 0.12 * Math.sin(t * 0.0006)), by = h * 0.86;

    const step = Math.sin(t * 0.012);

    g.strokeStyle = "#2a2018"; g.lineWidth = h * 0.012; g.lineCap = "round";

    g.beginPath(); g.moveTo(bx, by - h * 0.1); g.lineTo(bx - h * 0.03 * step, by); g.moveTo(bx, by - h * 0.1); g.lineTo(bx + h * 0.03 * step, by); g.stroke();

    g.beginPath(); g.moveTo(bx, by - h * 0.1); g.lineTo(bx, by - h * 0.2); g.stroke();

    g.beginPath(); g.moveTo(bx, by - h * 0.18); g.lineTo(bx + h * 0.05, by - h * 0.25); g.stroke();

    g.fillStyle = "#2a2018"; g.beginPath(); g.arc(bx, by - h * 0.225, h * 0.026, 0, 7); g.fill();

    // the kite, high up, fluttering
    const kx = bx + w * 0.22 + Math.sin(t * 0.0013) * w * 0.03, ky = h * 0.2 + Math.sin(t * 0.0021) * h * 0.02;

    g.strokeStyle = "rgba(60,40,30,0.7)"; g.lineWidth = 1.2;

    g.beginPath(); g.moveTo(bx + h * 0.05, by - h * 0.25); g.quadraticCurveTo(bx + w * 0.1, h * 0.5, kx, ky + h * 0.05); g.stroke();

    g.save(); g.translate(kx, ky); g.rotate(Math.sin(t * 0.0017) * 0.25);

    g.fillStyle = "#c83a30"; g.beginPath(); g.moveTo(0, -h * 0.06); g.lineTo(h * 0.045, 0); g.lineTo(0, h * 0.07); g.lineTo(-h * 0.045, 0); g.closePath(); g.fill();

    g.strokeStyle = "#f0e0b0"; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -h * 0.06); g.lineTo(0, h * 0.07); g.moveTo(-h * 0.045, 0); g.lineTo(h * 0.045, 0); g.stroke();

    g.restore();

    // birds
    g.strokeStyle = "rgba(40,30,30,0.6)"; g.lineWidth = 2;

    for (let i = 0; i < 4; i++) {

        const bxx = ((t * 0.04 + i * 140) % (w + 80)) - 40, byy = h * (0.18 + i * 0.05), fl = Math.sin(t * 0.01 + i) * 5;

        g.beginPath(); g.moveTo(bxx - 9, byy + fl); g.quadraticCurveTo(bxx, byy - 5, bxx + 9, byy + fl); g.stroke();
    }

    // soft warm vignette and film grain
    const v = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.85);

    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(30,15,5,0.65)");

    g.fillStyle = v; g.fillRect(0, 0, w, h);
}

export function chapter2Cinematic(done) {

    if (running) { if (done) done(); return; }

    running = true;

    const root = document.createElement("div");

    root.style.cssText = "position:fixed;inset:0;z-index:95;background:#000;opacity:0;transition:opacity 1.8s ease;" +
        "display:flex;flex-direction:column;align-items:center;justify-content:center;color:#e8d8c0;font-family:Georgia,serif";

    const cv = document.createElement("canvas");

    cv.width = 640; cv.height = 360;

    cv.style.cssText = "width:min(86vw,150vh * 0.9);aspect-ratio:16/9;opacity:0;transition:opacity 1.5s ease;box-shadow:0 0 60px rgba(0,0,0,.9);border-radius:2px";

    const cap = document.createElement("div");

    cap.style.cssText = "margin-top:3.2vh;min-height:3.4em;max-width:80vw;text-align:center;font-style:italic;font-size:clamp(15px,2.4vw,24px);" +
        "letter-spacing:.05em;line-height:1.5;opacity:0;transition:opacity 1.2s ease;text-shadow:0 0 12px #000";

    const title = document.createElement("div");

    title.style.cssText = "position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;opacity:0;transition:opacity 1.2s ease;text-align:center";

    title.innerHTML = '<div style="font-size:clamp(13px,1.8vw,18px);letter-spacing:.5em;color:#b89868">CHAPTER 2</div>' +
        '<div style="font-size:clamp(28px,6vw,64px);letter-spacing:.18em;margin:1.2vh 0;color:#f0e0c0">COMPLETE</div>' +
        '<div style="font-size:clamp(14px,2.2vw,22px);font-style:italic;color:#c8b090;letter-spacing:.1em">The hostel remembers.</div>';

    root.append(cv, cap, title);

    document.body.appendChild(root);

    // freeze the game like the story pages do
    inventory.reading = true;

    inventory.mode = "story";

    inventory.puzzleKey = () => { };

    const g = cv.getContext("2d");

    let raf = 0, alive = true;

    const frame = (t) => { if (!alive) return; drawMemory(g, cv.width, cv.height, t); raf = requestAnimationFrame(frame); };

    const at = (ms, fn) => setTimeout(fn, ms);

    const snd = (() => { try { return makeSound(); } catch (e) { return { stop() { } }; } })();

    at(60, () => { root.style.opacity = "1"; });                          // 1. the hostel fades into the dark

    at(1900, () => { raf = requestAnimationFrame(frame); cv.style.opacity = "1"; });      // 2. the memory

    at(3600, () => { cap.textContent = "Ramu, before Heaven Hostel."; cap.style.opacity = "1"; });

    at(6600, () => { cap.style.opacity = "0"; });

    at(7500, () => { cap.textContent = "He laughed easily. He flew kites. He wanted to be a teacher."; cap.style.opacity = "1"; });

    at(10600, () => { cap.style.opacity = "0"; cv.style.opacity = "0"; });                // 3. the memory fades

    at(11800, () => { title.style.opacity = "1"; });                                       // 4. the message

    at(14400, () => { title.style.opacity = "0"; root.style.opacity = "0"; });            // 5. back to the game

    at(16300, () => {

        alive = false;

        cancelAnimationFrame(raf);

        snd.stop();

        root.remove();

        inventory.reading = false;

        inventory.mode = null;

        inventory.puzzleKey = null;

        running = false;

        if (done) done();
    });
}

// ======================================================
// THE GATE SLAMS SHUT  (v23)  -  a short cinematic of its own (about 11 seconds)
//
//   lightning flashes -> iron chain links crawl across the screen and wind round -> the title
//   LOCKED IN slams in with a shake -> the story lines type out one by one
//   Enter / tap / click skips it.   gateLockCinematic(done)
// ======================================================
let gateRunning = false;

export function gateLockCinematic(done) {
    if (gateRunning) return;
    gateRunning = true;
    try { audio.play("slam", { vol: 1.0, send: 0.5 }); } catch (e) { /* no sound yet */ }
    const st = document.createElement("style");
    st.textContent =
        "#hh-glk{position:fixed;inset:0;z-index:3000;background:#000;overflow:hidden;font-family:var(--text-font,Georgia,serif);color:#d9d0b6;cursor:pointer}" +
        "#hh-glk canvas{position:absolute;inset:0;width:100%;height:100%}" +
        "#hh-glk .fl{position:absolute;inset:0;background:#cfe0ff;opacity:0;pointer-events:none}" +
        "#hh-glk .vg{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 35%,rgba(120,0,0,.65) 100%);animation:glkp 1.4s ease-in-out infinite}" +
        "@keyframes glkp{0%,100%{opacity:.35}50%{opacity:1}}" +
        "#hh-glk .ti{position:absolute;left:0;right:0;top:34%;text-align:center;font-size:min(13vw,92px);letter-spacing:.18em;font-weight:700;color:#e8e0cc;" +
        "text-shadow:0 0 18px rgba(200,0,0,.8),0 0 2px #000;opacity:0;transform:scale(2.6)}" +
        "#hh-glk .ti.on{animation:glks .5s cubic-bezier(.2,1.6,.4,1) forwards,glkj 2.6s .5s steps(1) infinite}" +
        "@keyframes glks{to{opacity:1;transform:scale(1)}}" +
        "@keyframes glkj{0%,100%{transform:translate(0,0)}20%{transform:translate(-3px,2px)}40%{transform:translate(3px,-2px)}60%{transform:translate(-2px,-3px)}80%{transform:translate(2px,3px)}}" +
        "#hh-glk .tx{position:absolute;left:8%;right:8%;bottom:14%;text-align:center;font-size:min(4.6vw,24px);line-height:1.6;min-height:3.4em;text-shadow:0 0 6px #000}" +
        "#hh-glk .sk{position:absolute;right:14px;bottom:10px;font-size:12px;opacity:.5;letter-spacing:.1em}" +
        "#hh-glk.shk{animation:glkq .08s linear 8}" +
        "@keyframes glkq{0%{transform:translate(6px,4px)}50%{transform:translate(-6px,-4px)}100%{transform:translate(0,0)}}";
    document.head.appendChild(st);
    const root = document.createElement("div");
    root.id = "hh-glk";
    root.innerHTML = '<canvas></canvas><div class="vg"></div><div class="fl"></div><div class="ti">LOCKED IN</div><div class="tx"></div><div class="sk">ENTER - SKIP</div>';
    document.body.appendChild(root);
    const cv = root.querySelector("canvas"), g = cv.getContext("2d");
    const fl = root.querySelector(".fl"), ti = root.querySelector(".ti"), tx = root.querySelector(".tx");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const fit = () => { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; };
    fit();
    let alive = true, t0 = performance.now(), flashes = [0.3, 0.9, 1.5, 2.2], titled = false, lineI = 0, lineAt = 3.8;
    const LINES = [
        "The gate slams shut behind you.",
        "The chain winds itself round the bars. The padlock turns, all by itself.",
        "Nobody who came in was ever allowed out.",
        "Finish what Ramu left behind. Only then will the gate open."
    ];
    const typed = (s, i) => (tx.textContent = s.slice(0, i));
    let typing = null;
    const typeLine = (s) => {
        let i = 0;
        clearInterval(typing);
        typing = setInterval(() => { i += 2; typed(s, i); if (i >= s.length) clearInterval(typing); }, 38);
    };
    // the chain: links that appear one after another along two ropes crossing the screen
    const links = [];
    const W = () => cv.width, H = () => cv.height;
    for (let k = 0; k < 2; k++) for (let i = 0; i < 26; i++) links.push({ k, i });
    const draw = (t) => {
        g.clearRect(0, 0, W(), H());
        const sc = W() / 1000;
        g.lineWidth = 7 * sc;
        for (const L of links) {
            const born = 0.5 + L.i * 0.07 + L.k * 0.25;
            if (t < born) continue;
            const a = Math.min(1, (t - born) * 4);
            const f = L.i / 25;
            // two diagonal chains making an X over the picture
            const x = (L.k ? 1 - f : f) * W(), y = f * H() * (L.k ? 0.9 : 1) + Math.sin(t * 2 + L.i) * 5 * sc + (L.k ? 0.05 * H() : 0);
            g.save();
            g.translate(x, y);
            g.rotate((L.k ? -1 : 1) * 0.9 + (L.i % 2 ? 0 : Math.PI / 2));
            g.globalAlpha = a;
            g.strokeStyle = L.i % 2 ? "#8a8a88" : "#4a4a48";
            g.beginPath();
            g.ellipse(0, 0, 34 * sc, 16 * sc, 0, 0, Math.PI * 2);
            g.stroke();
            g.restore();
        }
        // a padlock where the chains cross
        if (t > 2.4) {
            const a = Math.min(1, (t - 2.4) * 3), cx = W() / 2, cy = H() * 0.47, s = sc * 1.3;
            g.save(); g.globalAlpha = a; g.translate(cx, cy);
            g.fillStyle = "#5a4a2a"; g.fillRect(-34 * s, -4 * s, 68 * s, 56 * s);
            g.strokeStyle = "#8a8a88"; g.lineWidth = 9 * s; g.beginPath(); g.arc(0, -4 * s, 24 * s, Math.PI, 0); g.stroke();
            g.fillStyle = "#101010"; g.beginPath(); g.arc(0, 22 * s, 7 * s, 0, 7); g.fill();
            g.restore();
        }
    };
    const finish = () => {
        if (!alive) return;
        alive = false; gateRunning = false;
        clearInterval(typing);
        root.style.transition = "opacity .6s"; root.style.opacity = "0";
        removeEventListener("keydown", onKey, true);
        setTimeout(() => { root.remove(); st.remove(); if (done) done(); }, 650);
    };
    const onKey = (e) => { if (e.code === "Enter" || e.code === "Space" || e.code === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); finish(); } };
    addEventListener("keydown", onKey, true);
    root.addEventListener("click", () => { if ((performance.now() - t0) > 1500) finish(); });
    const loop = () => {
        if (!alive) return;
        const t = (performance.now() - t0) / 1000;
        draw(t);
        // lightning
        let f = 0;
        for (const ft of flashes) { const d = t - ft; if (d > 0 && d < 0.35) f = Math.max(f, (1 - d / 0.35) * (ft === 0.3 ? 0.9 : 0.55)); }
        fl.style.opacity = f;
        if (!titled && t > 2.6) { titled = true; ti.classList.add("on"); root.classList.add("shk"); try { audio.play("thud", { vol: 1.1, send: 0.4 }); } catch (e) { /* ignore */ } }
        if (t > lineAt && lineI < LINES.length) { typeLine(LINES[lineI++]); lineAt += 2.2; }
        if (t > lineAt + 1.5 && lineI >= LINES.length) { finish(); return; }
        requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
}
