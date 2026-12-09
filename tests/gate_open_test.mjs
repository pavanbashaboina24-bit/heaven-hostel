// headless test of the slow gate opening (real gateopen.js + real audio.js gateOpen, mocked Web Audio / doors)
import { createGateOpening, gateTimeline, gateFraction, GATE_TIMING } from "../frontend/js/gateopen.js";
import { audio } from "../frontend/js/audio.js";
globalThis.window = globalThis;
class P{constructor(v=0){this.value=v}setValueAtTime(v){this.value=v}setTargetAtTime(v){this.value=v}cancelScheduledValues(){}linearRampToValueAtTime(v){this.value=v}}
const starts=[],stops=[];
const mkNode=()=>({connect(n){return n},disconnect(){}});
const ctx={currentTime:100,state:"running",
 createGain:()=>({...mkNode(),gain:new P(1)}),createBiquadFilter:()=>({...mkNode(),frequency:new P()}),createStereoPanner:()=>({...mkNode(),pan:new P()}),
 createBufferSource:()=>{const s={...mkNode(),playbackRate:new P(1),start(t){starts.push({t,rate:s.playbackRate.value})},stop(t){stops.push(t)}};return s}};
audio.ctx=ctx;audio.ready=true;audio.mode="game";audio.vol={sfx:1,master:1,music:1};audio.sfxBus=mkNode();audio.revSend=mkNode();
audio.samples={door_open_gate_1:{duration:9.864}};
audio.cam={position:{x:30,y:1.7,z:0},quaternion:{x:0,y:0,z:0,w:1},matrixWorld:{elements:new Array(16).fill(0)}};
audio.spatial=()=>({gain:0.6,pan:0}); audio.route=(b)=>b;
const events={log:[],emit(...a){this.log.push(a)}};
const mkLeaf=(open)=>({pivot:{rotation:{y:0}},closed:0,open,target:0,isOpen:false,speed:2.6,silent:false,
 setOpen(v){if(v===this.isOpen)return;this.isOpen=v;this.target=v?this.open:this.closed;if(!this.silent){this.legacySound=(this.legacySound||0)+1}}});
const L=[mkLeaf(-1.7),mkLeaf(1.7)]; // the two leaves open in opposite directions (as in exterior.js)
const gate=createGateOpening({handles:L,audio,events,x:30,y:1.5,z:0});
const fails=[];const chk=(c,m)=>{if(!c)fails.push(m)};
// door loop of haunted.js (what runs for every door)
const doorLoop=(dt)=>{for(const d of L){const diff=d.target-d.pivot.rotation.y;if(Math.abs(diff)>0.0005){const step=d.speed*dt;d.pivot.rotation.y+=Math.abs(diff)<=step?diff:Math.sign(diff)*step}}};
const frame=(dt)=>{ctx.currentTime+=dt;gate.tick(dt);doorLoop(dt)};
const deg=r=>Math.abs(r*180/Math.PI).toFixed(1);

console.log("1. closed -> open; rotations start exactly closed:",L.map(l=>l.pivot.rotation.y));
chk(L.every(l=>l.pivot.rotation.y===0),"not closed at start");
const tl=gateTimeline(9.864);console.log("timeline",JSON.stringify(tl));
chk(gate.open()===true,"open() refused");
// repeated interaction while animating
let extra=0;for(let i=0;i<5;i++){ if(gate.open()) extra++; }
chk(extra===0,"re-started during opening"); chk(gate.moving(),"moving() false while opening");
chk(starts.length===1,"sound start count "+starts.length); chk(starts[0].t===100,"sound not started at t0"); chk(starts[0].rate===0.75,"sound rate "+starts[0].rate);
chk(L.every(l=>l.legacySound===undefined),"legacy per-leaf sound played");
const rows=[];let prev=[0,0],backward=0,maxStep=0,firstMove=null,lastMove=null,speedPk=0;
const dt=1/60;
for(let f=0;f<60*13;f++){
  frame(dt); const el=ctx.currentTime-100;
  const a=L.map(l=>Math.abs(l.pivot.rotation.y));
  a.forEach((v,i)=>{const d=v-prev[i]; if(el<tl.stop && d<-1e-9) backward++; if(i==0)speedPk=Math.max(speedPk,Math.abs(d)/dt); if(Math.abs(d)>1e-5){ if(firstMove===null)firstMove=el; lastMove=el;} maxStep=Math.max(maxStep,Math.abs(d))});
  prev=a;
  if(f%60==0&&el<=12.1) rows.push(`${el.toFixed(2)}s  leaf1 ${deg(L[0].pivot.rotation.y).padStart(5)}°  leaf2 ${deg(L[1].pivot.rotation.y).padStart(5)}°  ${gate.active?"opening":"done"}`);
}
console.log(rows.join("\n"));
console.log("peak speed deg/s:",(speedPk*180/Math.PI).toFixed(1),"| first move at",firstMove.toFixed(2),"s | last move at",lastMove.toFixed(2),"s | max step/frame deg",(maxStep*180/Math.PI).toFixed(3));
chk(!gate.active,"still active at end"); 
chk(L[0].pivot.rotation.y===-1.7&&L[1].pivot.rotation.y===1.7,"not exactly at open position: "+L.map(l=>l.pivot.rotation.y));
chk(L[0].pivot.rotation.y<0&&L[1].pivot.rotation.y>0,"leaves not opposite directions");
chk(backward===0,"swing went backwards "+backward);
chk(firstMove<0.35,"first movement late "+firstMove); chk(lastMove>tl.stop&&lastMove<=tl.end+0.05,"last movement "+lastMove+" outside settle window "+tl.stop+".."+tl.end);
chk(speedPk*180/Math.PI<30,"too fast");
chk(starts.length===1,"sound started more than once");
// audio stop time = natural end + fade, i.e. nothing after the gate has stopped
const stopAt=stops[0]-100; console.log("sound scheduled stop at",stopAt.toFixed(2),"s (gate fully still at",tl.end.toFixed(2),")");
chk(stopAt>=tl.end&&stopAt<=tl.end+tl.fade+0.2,"sound stop not matched to gate end");
// stays open: run another 5 s
for(let i=0;i<300;i++)frame(dt); chk(L[0].pivot.rotation.y===-1.7&&L[1].pivot.rotation.y===1.7,"gate moved after completion");
chk(gate.open()===false,"opening an open gate restarted it"); chk(starts.length===1,"extra sound on already-open gate");
chk(L[0].speed===2.6,"speed not restored");
// slow frames (5 fps) still finish at the same moment because the clock is the audio clock
{ const L2=[mkLeaf(-1.7),mkLeaf(1.7)]; const g2=createGateOpening({handles:L2,audio,events,x:30,y:1.5,z:0}); const t0=ctx.currentTime; g2.open(); let n=0; while(g2.active&&n<1000){ctx.currentTime+=0.2;g2.tick(0.2);n++}
  console.log("5 fps run finished after",(ctx.currentTime-t0).toFixed(2),"s of audio time"); chk(Math.abs(ctx.currentTime-t0-tl.end)<0.25,"5 fps finish time"); }
// no audio available: falls back to delta time
{ const saved=audio.samples; audio.samples={}; const L3=[mkLeaf(-1.7),mkLeaf(1.7)]; const g3=createGateOpening({handles:L3,audio,events,x:30,y:1.5,z:0}); g3.open(); let t=0; while(g3.active&&t<20){g3.tick(1/60);t+=1/60}
  console.log("no sample: silent, dt-based, finished after",t.toFixed(2),"s"); chk(!g3.active&&L3[0].pivot.rotation.y===-1.7,"no-sound fallback failed"); audio.samples=saved; }
// closed again (new game) mid-opening: abort, no jump, sound faded
{ const L4=[mkLeaf(-1.7),mkLeaf(1.7)]; const g4=createGateOpening({handles:L4,audio,events,x:30,y:1.5,z:0}); ctx.currentTime+=20; g4.open(); for(let i=0;i<180;i++){ctx.currentTime+=dt;g4.tick(dt)} const mid=L4[0].pivot.rotation.y; L4.forEach(l=>{l.silent=true;l.setOpen(false)}); g4.tick(dt);
  chk(!g4.active,"not aborted"); chk(L4[0].pivot.rotation.y===mid,"jump on abort"); chk(L4[0].speed===2.6,"speed after abort"); console.log("abort mid-opening at",deg(mid),"° -> normal door loop closes it, no jump"); }
console.log("sounds started:",starts.length,"(expected 3: main run, 5 fps run, abort run; each exactly once per opening)");
chk(starts.length===3,"unexpected sound count "+starts.length);
console.log(fails.length?"FAIL:\n - "+fails.join("\n - "):"ALL CHECKS PASSED"); process.exit(fails.length?1:0);
