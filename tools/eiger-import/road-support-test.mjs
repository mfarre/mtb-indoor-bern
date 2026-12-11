import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../../src/MTBIndoorBern/Scene/vendor/three.module.js';
import {createRouteSampler} from '../../src/MTBIndoorBern/Scene/route-sampling.js';
import {createAlpineGround} from '../../src/MTBIndoorBern/Scene/alpine-ground.js';
import {prepareCourseRoadJoins} from '../../src/MTBIndoorBern/Scene/road-ribbon.js';
import {buildSurveyRoad} from '../../src/MTBIndoorBern/Scene/course-details.js';

const folder=new URL('../../src/MTBIndoorBern/Scene/courses/eiger-20/',import.meta.url),read=name=>JSON.parse(fs.readFileSync(new URL(name,folder),'utf8'));
const course=read('route.json'),{terrain:g}=read('world.json'),survey=read('appearance.json'),sampler=createRouteSampler(course);
const height=(x,z)=>{
 const fx=Math.max(0,Math.min(g.nx-1.001,(x-g.x0)/g.spacing)),fz=Math.max(0,Math.min(g.nz-1.001,(z-g.z0)/g.spacing)),ix=Math.floor(fx),iz=Math.floor(fz),a=fx-ix,b=fz-iz,y=(i,j)=>g.heights[j*g.nx+i];
 return y(ix,iz)*(1-a)*(1-b)+y(ix+1,iz)*a*(1-b)+y(ix,iz+1)*(1-a)*b+y(ix+1,iz+1)*a*b;
};
const ground=createAlpineGround(sampler.points,height),points=sampler.points.filter(p=>p.d>=9350&&p.d<=9410);
const renderer={info:{id:'eiger-20'},course:{...course,points},roadPoints:points,routeSampler:sampler,survey,scene:new T.Scene(),aerial:null,
 height,localGround:ground,uv:()=>[0,0],nearestRoad:()=>({distance:0,d:9370}),at:d=>{const p=sampler.sample(d);return new T.Vector3(p.x,p.y,p.z);},
 surveyMaterials:Object.fromEntries(['asphalt','gravel','leaves','earth','floor'].map(k=>[k,new T.MeshStandardMaterial({side:T.DoubleSide})]))};
buildSurveyRoad(renderer);
const position=renderer.roadMesh.geometry.getAttribute('position'),joins=prepareCourseRoadJoins(renderer.info,sampler,points);
for(let i=0;i<points.length;i++)assert.ok(Math.abs(position.getY(i*5+2)-(points[i].y+.062))<.0002,'every actual road centre retains the original profile height');
const edges=[];
for(const d of [9370,9385]){
 const i=points.findIndex(p=>p.d===d),j=i*5+4,x=position.getX(j),y=position.getY(j),z=position.getZ(j);
 assert.equal(joins.support[i],1,'the demonstrated overlapping arms receive full shoulder support');
 assert.ok(Math.abs(y-ground(x,z)-.062)<.0002,'actual inner edge meets its ground instead of floating');
 edges.push({d,x,y,z,clearance:y-ground(x,z)});
}
assert.ok(edges[1].x-edges[0].x>.4,'opposing road footprints leave a visible ground gap rather than overlap');
const before=renderer.roadMesh.geometry.index.count;
renderer.updateRoadVisibility(9381.899417016451,false);
assert.ok(renderer.roadMesh.geometry.drawRange.count>0&&renderer.roadMesh.geometry.drawRange.count<=before);
console.log(JSON.stringify({result:'PASS',centreRows:points.length,edges,footprintGapM:edges[1].x-edges[0].x,scope:'Eiger opposing arms only; source profile unchanged, connected nearby arms retained'}));
