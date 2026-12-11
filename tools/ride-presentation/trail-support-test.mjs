import assert from 'node:assert/strict';
import {buildTrailSupport,isRoadPassVisible} from '../../src/MTBIndoorBern/Scene/trail-support.js';

function road(points,normal,width=2){return new Float32Array(points.flatMap((p,i)=>[-1,-.82,0,.82,1].flatMap(t=>{const n=normal(i);return [p.x+n.x*t*width/2,p.y+.062,p.z+n.z*t*width/2];})));}
function audit(mesh,input,ground){
 const at=(i,j)=>{const k=(i*mesh.columns+j)*3;return {x:mesh.positions[k],y:mesh.positions[k+1],z:mesh.positions[k+2]};};
 const area=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);
 assert.ok([...mesh.positions].every(Number.isFinite));
 for(let i=0;i<input.length/15;i++){
  // Check every supplied road column, not only its centre or a height-field
  // approximation. This also covers an already lowered Eiger road shoulder.
  for(let j=0;j<5;j++){
   const k=(i*5+j)*3,p=at(i,j+mesh.roadColumnOffset);
   assert.equal(p.x,input[k]);assert.equal(p.z,input[k+2]);
   assert.ok(Math.abs(p.y-(input[k+1]-.03))<1e-4,'unchanged road-to-earth separation');
  }
  for(const j of [0,mesh.columns-1]){const p=at(i,j);assert.ok(Math.abs(p.y-ground(p.x,p.z)+.006)<1e-4,'outer edge meets rendered ground');}
 }
 // Evaluate projected strip topology before index winding is normalised.
 // An inverted inner-turn quad would create overlapping/raised soil wedges.
 for(let i=0;i<input.length/15-1;i++)for(let j=0;j<mesh.columns-1;j++){
  if(j>=mesh.roadColumnOffset&&j<mesh.roadColumnOffset+4)continue;
  const a=at(i,j),b=at(i+1,j),c=at(i,j+1),d=at(i+1,j+1);
  assert.ok(area(a,b,c)>-1e-5,`folded support triangle ${i}/${j}`);
  assert.ok(area(c,b,d)>-1e-5,`folded support triangle ${i}/${j}b`);
 }
 for(let k=0;k<mesh.indices.length;k+=3){
  const p=[0,1,2].map(j=>{const o=mesh.indices[k+j]*3;return{x:mesh.positions[o],z:mesh.positions[o+2]};});
  assert.ok(area(...p)<1e-6,'earth normals point up');
 }
}

const straight=Array.from({length:31},(_,i)=>({d:i,x:i,y:20+i*.12,z:0}));
const source=road(straight,()=>({x:0,z:1})),copy=source.slice();
const ground=(x,z)=>16+x*.12+z*.1;
const fill=buildTrailSupport({roadPositions:source,points:straight,ground});
audit(fill,source,ground);assert.deepEqual(source,copy,'builder must not change the physical road');
assert.ok(fill.extensions.left.every(w=>w>=4&&w<=8));
assert.equal(fill.segments.length,straight.length-1);
assert.equal(fill.segments.at(-1).start+fill.segments.at(-1).count,fill.indices.length);

// A four-metre radius bend cannot accept an eight-metre inside shoulder.
// The extension narrows while the original one-metre riding half-width stays.
const turn=Array.from({length:65},(_,i)=>{const a=-Math.PI/2+i*Math.PI/64;return{d:i*.2,x:4*Math.cos(a),y:12,z:4*Math.sin(a)};});
const turnRoad=road(turn,i=>{const a=-Math.PI/2+i*Math.PI/64;return{x:-Math.cos(a),z:-Math.sin(a)};});
const flat=()=>8;
const turnFill=buildTrailSupport({roadPositions:turnRoad,points:turn,ground:flat});
audit(turnFill,turnRoad,flat);
assert.ok(Math.min(...turnFill.extensions.left)<3.1,'inner extension respects actual curve');

// Explicit zero clearance must not drag the fixed riding edge inward.
const limited=buildTrailSupport({roadPositions:source,points:straight,ground,joins:{left:straight.map(()=>1),right:straight.map(()=>Infinity)}});
for(let i=0;i<straight.length;i++)assert.equal(limited.extensions.left[i],0);
// Its collapsed outer edge is at road height, so it has no separately exposed
// shoulder; the adjacent section still keeps the unchanged road anchor.
assert.equal(limited.positions[(limited.roadColumnOffset+4)*3+1],fill.positions[(fill.roadColumnOffset+4)*3+1]);

// At Eiger 16.130 km a previous bend's tapered road limit equals the already
// narrowed outside road edge. Earth still needs room to reach the ground.
const sampler={frame:()=>({curvature:-.2}),metresBetween:(a,b)=>b-a};
const outside=buildTrailSupport({roadPositions:source,points:straight,ground,sampler,joins:{right:straight.map(()=>1),left:straight.map(()=>Infinity),support:straight.map(()=>0)}});
assert.ok(outside.extensions.right.every(w=>w>3.9),'a prior road taper must not remove the outside earth');
audit(outside,source,ground);

// Actual unequal-neighbour frames at Gurten 2.984 km. On the negative side
// the other quad diagonal must be checked, or one concave triangle folds.
const unevenRoad=new Float32Array([-332.87017822265625,813.447265625,173.67648315429688,-333.0711975097656,813.447265625,173.8270721435547,-333.987060546875,813.447265625,174.51315307617188,-334.90289306640625,813.447265625,175.19923400878906,-335.10394287109375,813.447265625,175.34982299804688,-332.7825012207031,813.480712890625,173.7879638671875,-332.9758605957031,813.480712890625,173.94822692871094,-333.856689453125,813.480712890625,174.6783447265625,-334.737548828125,813.480712890625,175.40847778320312,-334.9308776855469,813.480712890625,175.56874084472656]);
const unevenPoints=[{d:2983.753257,x:unevenRoad[6],y:813.385289,z:unevenRoad[8]},{d:2984.003257,x:unevenRoad[21],y:813.418723,z:unevenRoad[23]}],unevenGround=()=>813.25;
const uneven=buildTrailSupport({roadPositions:unevenRoad,points:unevenPoints,ground:unevenGround,joins:{right:[4.277,4.371],left:[Infinity,Infinity]}});
audit(uneven,unevenRoad,unevenGround);

const jump=buildTrailSupport({roadPositions:source,points:straight,ground,skipAt:d=>d>=10&&d<=15});
assert.ok(jump.segments.every(s=>s.index<9||s.index>15),'constructed jump earth retains ownership');

const lower={distance:1200,riderX:0,riderZ:0};
assert.equal(isRoadPassVisible({...lower,a:{x:24,z:0,d:100},b:{x:25,z:0,d:101}}),false,'hide nearby upper-pass earth beyond the old twenty-metre radius');
assert.equal(isRoadPassVisible({...lower,a:{x:0,z:0,d:1199},b:{x:1,z:0,d:1201}}),true,'keep active lower pass');
assert.equal(isRoadPassVisible({...lower,a:{x:24,z:0,d:100},b:{x:25,z:0,d:101},overview:true}),true);
for(const gap of[-50,50]){
 const arm={...lower,a:{x:5,z:0,d:1200+gap-1},b:{x:6,z:0,d:1200+gap+1}};
 assert.equal(isRoadPassVisible({...arm,courseId:'eiger-20'}),true,'Eiger retains both nearby connected switchback arms');
 for(const courseId of[null,'al-dente','gurten','uetliberg'])assert.equal(isRoadPassVisible({...arm,courseId}),false,'other courses retain the previous pass policy');
}
assert.equal(isRoadPassVisible({...lower,courseId:'eiger-20',a:{x:5,z:0,d:1300},b:{x:6,z:0,d:1302}}),false,'the Eiger exception is bounded to 100 m in source chainage');
assert.equal(isRoadPassVisible({...lower,courseId:'eiger-20',a:{x:5,z:0,d:100},b:{x:6,z:0,d:102}}),false,'distant repeated passes still hide on Eiger');
console.log('Trail support: exact road anchors, rendered-ground joins, tight-turn topology, constructed-earth ownership and shared branch visibility passed.');
