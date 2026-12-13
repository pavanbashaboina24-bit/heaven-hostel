import fs from "fs";
const src=fs.readFileSync("../frontend/js/ghosts.js","utf8");
const a=src.indexOf("    chainOcclusion(dt, pos) {"), b=src.indexOf("    // ==================================================\n    // WARNING SOUNDS");
const body=src.slice(a,b);
const EYE=1.7; const floorOf=y=>Math.max(0,Math.round(y/4)); const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
class V3{constructor(){this.x=0;this.y=0;this.z=0;} set(x,y,z){this.x=x;this.y=y;this.z=z;return this;} subVectors(a,b){this.x=a.x-b.x;this.y=a.y-b.y;this.z=a.z-b.z;return this;} length(){return Math.hypot(this.x,this.y,this.z);} multiplyScalar(k){this.x*=k;this.y*=k;this.z*=k;return this;}}
const THREE={Vector3:V3};
const mk=new Function("THREE","EYE","floorOf","clamp","return {"+body.replace(/^\s*chainOcclusion\(dt, pos\) \{/,"chainOcclusion(dt, pos) {").trim().replace(/\}\s*$/,"}")+"}");
const o=mk(THREE,EYE,floorOf,clamp);
const wall={}, doorMesh={parent:null}, cup={}, table={};
const boxes=new Map([[wall,{max:{x:6,z:.3},min:{x:0,z:0}}],[cup,{max:{x:.6,z:.6},min:{x:0,z:0}}],[table,{max:{x:1,z:1},min:{x:0,z:0}}],[doorMesh,{max:{x:1,z:.1},min:{x:0,z:0}}]]);
function ghost(hitList,hiding=true,fl=0,pfl=0){ return Object.assign({},o,{chainOcc:null,chainOccT:0,fl,gy:fl*4,player:{pos:{x:0,y:pfl*4+1.15,z:0}},isHiding:()=>hiding,
 ray:{set(){},near:0,far:0,intersectObjects:()=>hitList},losLists:[[],[],[],[]],doors:[{mesh:doorMesh,d:{pivot:doorMesh}}],cs:{getBox:x=>boxes.get(x)}});}
const pos={x:6,z:0};
let g=ghost([{object:cup,distance:5.0}]); console.log("only my cupboard (0.5 m from me):",JSON.stringify(g.chainOcclusion(1,pos)));
g=ghost([{object:wall,distance:3},{object:wall,distance:3.3},{object:cup,distance:5.2}]); console.log("one wall (2 faces) + cupboard:",JSON.stringify(g.chainOcclusion(1,pos)));
g=ghost([{object:doorMesh,distance:3},{object:wall,distance:4},{object:table,distance:2}]); console.log("door + wall + table:",JSON.stringify(g.chainOcclusion(1,pos)));
g=ghost([{object:wall,distance:3}],true,1,0); console.log("other floor (audio handles it):",JSON.stringify(g.chainOcclusion(1,pos)));
g=ghost([{object:wall,distance:3}]); g.chainOcclusion(1,pos); const r1=JSON.stringify(g.chainOcc); g.ray.intersectObjects=()=>{throw new Error("raycast every frame!")}; g.chainOcclusion(0.016,pos); console.log("throttled (no new ray within 0.2 s):",r1===JSON.stringify(g.chainOcc));
