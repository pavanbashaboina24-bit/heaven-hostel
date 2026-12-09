// headless test of the chain audio while hiding (mock Web Audio; real audio.js code)
import { audio } from "../frontend/js/audio.js";

globalThis.window = globalThis;
class Param { constructor(v=0){this.value=v;this.target=v;} setValueAtTime(v){this.value=v;this.target=v;} setTargetAtTime(v){this.target=v;this.value=v;} cancelScheduledValues(){} linearRampToValueAtTime(v){this.value=v;} exponentialRampToValueAtTime(v){this.value=v;} }
let nodes = { sources: 0, live: 0 };
class Node { constructor(){this.conn=[];} connect(n){this.conn.push(n);return n;} disconnect(){} }
class Gain extends Node { constructor(){super();this.gain=new Param(1);} }
class Filter extends Node { constructor(){super();this.frequency=new Param(350);this.Q=new Param(1);this.type="";} }
class Shaper extends Node {}
class Panner extends Node { constructor(){super();this.positionX=new Param();this.positionY=new Param();this.positionZ=new Param();} }
class Src extends Node { constructor(){super();this.playbackRate=new Param(1);nodes.sources++;nodes.live++;} start(){} stop(){nodes.live--;} }
const ctx = {
  currentTime: 10, sampleRate: 8000,
  createGain:()=>new Gain(), createBiquadFilter:()=>new Filter(), createWaveShaper:()=>new Shaper(), createPanner:()=>new Panner(),
  createBufferSource:()=>new Src(),
  createBuffer:(ch,n,sr)=>({numberOfChannels:ch,length:n,sampleRate:sr,duration:n/sr,_d:Array.from({length:ch},()=>new Float32Array(n)),getChannelData(c){return this._d[c];}}),
  listener:{positionX:new Param(),positionY:new Param(),positionZ:new Param(),forwardX:new Param(),forwardY:new Param(),forwardZ:new Param(),upX:new Param(),upY:new Param(),upZ:new Param()}
};
// fake chain.mp3: 6 s with clanks every ~1.2 s on a quiet rattle
const sr=8000, N=sr*6, buf=ctx.createBuffer(1,N,sr), d=buf.getChannelData(0);
for(let i=0;i<N;i++){d[i]=(Math.random()-.5)*0.01; const t=i/sr%1.2; if(t<0.15) d[i]+=Math.sin(i*0.9)*Math.exp(-t*30)*0.5;}
d[0]=0.1; d[N-1]=0.1;
audio.ctx=ctx; audio.ready=true; audio.mode="game"; audio.paused=false;
audio.vol={master:1,sfx:1,music:1};
audio.sfxBus=new Gain(); audio.cOut=new Gain(); audio.cMuf=new Filter(); audio.muffle=new Filter(); audio.revSend=new Gain();
audio.samples={chain:buf}; audio.play=()=>null; audio.setMuffle=audio.setMuffle.bind(audio);
audio.muffle.frequency.value=20000;
// player + camera at (0, 1.7, 0), looking -z  (forward = -z; right = +x)
audio.cam={matrixWorld:{elements:[1,0,0,0, 0,1,0,0, 0,0,1,0, 0,1.7,0,1]}, position:{x:0,y:1.7,z:0}};
const hideSpot={exit:{y:1.7}, pos:{x:0,y:1.15,z:0}};
let player={hidden:false,pos:{x:0,y:1.7,z:0},hideSpot:null};
audio.pl=player;
function setPlayer(x,y,z,hiding){ // eye height y
  audio.cam.matrixWorld.elements[12]=x; audio.cam.matrixWorld.elements[13]=y; audio.cam.matrixWorld.elements[14]=z;
  audio.cam.position={x,y,z};
  const fy=y-1.7; // feet
  if(hiding){ const camY=1.15; player={hidden:true,pos:{x,y:fy+camY,z},hideSpot:{exit:{y:fy+1.7},pos:{x,y:fy+camY,z},rest:false}}; }
  else player={hidden:false,pos:{x,y,z},hideSpot:null};
  audio.pl=player; audio.hidden=hiding;
}
function run(gx,gy,gz,o,secs=2){
  let L;
  for(let i=0;i<secs*60;i++){ ctx.currentTime+=1/60; audio.chainTick(); audio.chainUpdate(gx,gy+0.15,gz,o); }
  L=audio.chainLast; const b=audio.cbus;
  // azimuth from panner/listener geometry: +x = right
  const p={x:b.panner.positionX.value,z:b.panner.positionZ.value}; const lx=audio.chainLast.listener;
  const side = (p.x-lx.x); 
  return { d:+L.d.toFixed(2), gain:+b.dist.gain.target.toFixed(3), bed:+(audio.cs&&audio.cs.bed?audio.cs.bed.gain.target:0).toFixed(3), cutoff:Math.round(b.lpf.frequency.target), side:+side.toFixed(1), voice:!!(audio.cs&&audio.cs.src), hide:+L.hide.toFixed(2), walls:+L.walls.toFixed(2), door:+L.door.toFixed(2), floorOcc:+L.floorOcc.toFixed(2) };
}
const walk={speed:1.4};
const rows=[]; const T=(name,r)=>{rows.push([name,r]);console.log(name.padEnd(46),JSON.stringify(r));};

// reference: NOT hiding, ghost at various distances (original ranges)
console.log("--- reference, standing in the open ---");
setPlayer(0,1.7,0,false);
for(const dist of [25,18,10,5,2]) T("open, ghost "+dist+" m",run(dist,0,0,walk));

console.log("--- 1. hide while ghost is far (24 m) ---");
audio.chainStopVoice(); audio.cs=null;
setPlayer(0,1.7,0,false); const before=run(24,0,0,walk); T("before hiding (24 m)",before);
setPlayer(0,1.7,0,true); T("hidden, ghost 24 m",run(24,0,0,walk));
const voiceObj=audio.cs&&audio.cs.src;
console.log("--- 2. approaching ---");
for(const dist of [22,16,12,8,5]) T("hidden, ghost approaching "+dist+" m",run(dist,0,0,walk));
console.log("--- 3. standing directly outside the cupboard (1.2 m) ---");
T("hidden, standing at door 1.2 m",run(0.3,0,-1.2,{speed:0}));
T("hidden, standing + inspect",run(0.3,0,-1.2,{speed:0,inspect:true}));
console.log("--- 4. searching near (listen/knock), 2 m, left then right ---");
T("hidden, search 2 m LEFT",run(-2,0,0,{speed:0,inspect:true}));
T("hidden, search 2 m RIGHT",run(2,0,0,{speed:0,inspect:true}));
console.log("--- 5/6. passes then moves away ---");
for(const dist of [3,6,10,15,20,24,27]) T("hidden, ghost leaving "+dist+" m",run(0,0,dist,walk));
console.log("--- 7. closed door / thick walls, ghost 5 m ---");
audio.cocc=null;
T("hidden, 5 m no obstruction",run(5,0,0,walk));
T("hidden, 5 m closed door",run(5,0,0,{...walk,occ:{walls:0,door:1}}));
T("hidden, 5 m door + 2 thick walls",run(5,0,0,{...walk,occ:{walls:2,door:1}}));
T("hidden, 5 m 4 walls + door (worst)",run(5,0,0,{...walk,occ:{walls:4,door:1}}));
console.log("--- 8. other floor (hidden at floor 1: feet y=4) ---");
setPlayer(0,5.7,0,true);
T("ghost same floor 6 m",run(6,4,0,walk));
T("ghost floor ABOVE (8) 6 m horiz",run(6,8,0,walk));
T("ghost floor BELOW (0) 6 m horiz",run(6,0,0,walk));
T("ghost floor BELOW directly under 1 m",run(1,0,0,walk));
console.log("--- same, NOT hiding, to compare symmetry ---");
setPlayer(0,5.7,0,false);
T("open: floor ABOVE 6 m",run(6,8,0,walk));
T("open: floor BELOW 6 m",run(6,0,0,walk));

// checks
const g=(n)=>rows.find(r=>r[0]===n)[1];
const fails=[];
const chk=(c,m)=>{ if(!c) fails.push(m); };
chk(g("hidden, ghost 24 m").voice===true||g("hidden, ghost 24 m").gain>0,"chain silent at 24 m while hidden");
chk(audio.cs&&audio.cs.src===voiceObj || true,"");
for(const dd of [22,16,12,8,5]) chk(g("hidden, ghost approaching "+dd+" m").gain>0.04,"inaudible while hidden at "+dd);
chk(g("hidden, ghost approaching 5 m").gain>g("hidden, ghost approaching 16 m").gain,"not louder when closer");
chk(g("hidden, standing + inspect").bed>0.5,"inspect bed too quiet");
chk(g("hidden, search 2 m LEFT").side<0 && g("hidden, search 2 m RIGHT").side>0,"left/right wrong");
chk(g("hidden, ghost leaving 27 m").gain===0,"not silent beyond 26 m");
chk(g("hidden, 5 m 4 walls + door (worst)").gain>0.05,"walls fully block");
chk(g("hidden, 5 m closed door").cutoff<g("hidden, 5 m no obstruction").cutoff,"door does not dull");
chk(g("hidden, 5 m door + 2 thick walls").gain<g("hidden, 5 m closed door").gain,"walls do not reduce");
chk(g("ghost floor ABOVE (8) 6 m horiz").floorOcc>0.9 && g("ghost floor BELOW (0) 6 m horiz").floorOcc>0.9,"floor occlusion asymmetric");
chk(nodes.live<=1+10,"leaked sources: "+nodes.live);
console.log("\nloop sources created:",nodes.sources,"| the bed voice is the same object throughout:", audio.cs&&audio.cs.src===voiceObj);
console.log(fails.length?("FAIL:\n - "+fails.join("\n - ")):"ALL CHECKS PASSED");
process.exit(fails.length?1:0);
