// CPU geometry/gating checks. Optional Scene argument permits installed-copy QA.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const scene=process.argv[2]?pathToFileURL(resolve(process.argv[2])+'/'):new URL('../../src/MTBIndoorBern/Scene/',import.meta.url);
const {BOLL_STATION,geographicPoint,createBollStationLayout,stationPathAt,bollStationContains}=await import(new URL('boll-station-profile.js',scene));
const {prepareBollStation,buildBollStation}=await import(new URL('boll-station.js',scene));
const T=await import(new URL('vendor/three.module.js',scene));
// Synthetic approach derived solely from the PUBLIC station/forecourt map.
const origin={lat:46.95,lon:7.54},access=geographicPoint(origin,BOLL_STATION.access),course={origin,length:200,points:Array.from({length:41},(_,i)=>({d:i*5,x:access.x-i*5,y:566-i*.04,z:access.z+i*.2}))};
const before=JSON.stringify(course),layout=createBollStationLayout(course,{id:'al-dente'});
assert.ok(layout);
assert.equal(createBollStationLayout(course,{id:'eiger-20'}),null,'No landmark on other routes');
assert.equal(createBollStationLayout({...course,points:[{...course.points[0],x:access.x+200}]},{id:'al-dente'}),null,'Public placeholder and unrelated start do not receive a fabricated landmark');
assert.equal(createBollStationLayout({...course,points:[{...course.points[0],x:NaN}]},{id:'al-dente'}),null,'Malformed start is disabled');
assert.equal(createBollStationLayout({...course,origin:{lat:NaN,lon:7.54}},{id:'al-dente'}),null);
assert.equal(createBollStationLayout({...course,points:[]},{id:'al-dente'}),null);
assert.ok(layout.northTrack.at(-1).d>240&&layout.northTrack.at(-1).d<280);
const middle=stationPathAt(layout.northTrack,80),north=stationPathAt(layout.northTrack,80,-8),south=stationPathAt(layout.northTrack,80,8);
assert.ok(north.z<middle.z&&south.z>middle.z,'North forecourt and south rail corridor preserve mapped orientation');
assert.ok(bollStationContains(layout,north.x,north.z));
assert.ok(!bollStationContains(layout,north.x,north.z-100));
const far=[access.x+300,560,access.z+300,12,1],near=[middle.x,560,middle.z,12,1],insideBuilding={footprint:[[middle.x-1,middle.z-1],[middle.x+1,middle.z-1],[middle.x+1,middle.z+1]],height:4,base:560},outsideBuilding={footprint:[[far[0],far[2]],[far[0]+1,far[2]],[far[0],far[2]+1]],height:6,base:560};
const world={trees:[near,far],buildings:[insideBuilding,outsideBuilding]},worldBefore=JSON.stringify(world),prior=(x,z)=>x===123&&z===321;
const renderer={course,info:{id:'al-dente'},world,gurtenKeepClear:prior,scene:new T.Scene(),height:()=>566,roadClearance:()=>4};
prepareBollStation(renderer);
assert.equal(renderer.world.trees.length,1);assert.equal(renderer.world.buildings.length,1);
assert.strictEqual(renderer.world.buildings[0],outsideBuilding);
assert.ok(renderer.gurtenKeepClear(123,321),'Existing exclusion composes');
assert.ok(renderer.gurtenKeepClear(middle.x,middle.z));
assert.equal(renderer.bollStationGround(far[0],far[2],777),777,'Station ground hook preserves every point outside its bounded footprint');
assert.ok(Math.abs(renderer.bollStationGround(north.x,north.z,777)-(renderer.bollStation.height(north.x,north.z)-.05))<1e-8,'Forecourt follows existing approach elevation without protruding aerial triangles');
assert.ok(Math.abs(renderer.bollStationGround(middle.x,middle.z,777)-(renderer.bollStation.height(middle.x,middle.z)-.53))<1e-8,'Rail ballast is recessed in presentation ground only');
assert.equal(JSON.stringify(world),worldBefore,'Source scenery object is not mutated');
const context=new Proxy({},{get:(_o,key)=>key==='measureText'?()=>({width:10}):()=>{},set:()=>true});
const oldDocument=globalThis.document;globalThis.document={createElement:()=>({getContext:()=>context,width:0,height:0})};
try{buildBollStation(renderer);}finally{if(oldDocument===undefined)delete globalThis.document;else globalThis.document=oldDocument;}
let vertices=0;for(const mesh of renderer.scene.children){assert.ok(mesh.isMesh);const p=mesh.geometry.attributes.position;vertices+=p.count;assert.ok([...p.array].every(Number.isFinite),'Every published mesh coordinate is finite');assert.ok(mesh.geometry.boundingSphere.radius<400,'Bounded local landmark, not whole-world scenery');}
assert.ok(vertices<120000,'Bounded merged geometry budget');
assert.ok(renderer.bollStationStats.drawCalls<=15,'Material merging limits draw calls');
assert.equal(renderer.bollStationStats.rails,2);assert.equal(renderer.bollStationStats.platforms,2);
assert.ok(renderer.bollStationStats.columns>=8);assert.equal(renderer.bollStationStats.geometryChangesToRoute,0);
assert.equal(JSON.stringify(course),before,'No route, altitude or chainage edits');
console.log(JSON.stringify({status:'PASS',drawCalls:renderer.bollStationStats.drawCalls,vertices,columns:renderer.bollStationStats.columns,routeUnchanged:true,mapGate:true}));
