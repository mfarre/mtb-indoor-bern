import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createAlpineGround} from '../../src/MTBIndoorBern/Scene/alpine-ground.js';
import {createRouteSampler} from '../../src/MTBIndoorBern/Scene/route-sampling.js';

// A flat control stays flat beyond the reconstructed shoulder. Near the road,
// the small safety clearance must remain below the visible ribbon.
const straight=Array.from({length:101},(_,i)=>({x:i,y:10,z:0}));
const flat=createAlpineGround(straight,()=>10);
assert.equal(flat(50,30),10);
assert.ok(flat(50,0)<10&&flat(50,0)>9.8);
for(let z=3.8;z<4.2;z+=.001)assert.ok(Math.abs(flat(50,z+.001)-flat(50,z))<.01,'no discontinuous four-metre clearance cutoff');

const folder=new URL('../../src/MTBIndoorBern/Scene/courses/eiger-20/',import.meta.url);
const course=JSON.parse(fs.readFileSync(new URL('route.json',folder),'utf8'));
const {terrain:g}=JSON.parse(fs.readFileSync(new URL('world.json',folder),'utf8'));
const sampler=createRouteSampler(course);
const height=(x,z)=>{
 const fx=Math.max(0,Math.min(g.nx-1.001,(x-g.x0)/g.spacing)),fz=Math.max(0,Math.min(g.nz-1.001,(z-g.z0)/g.spacing));
 const ix=Math.floor(fx),iz=Math.floor(fz),a=fx-ix,b=fz-iz,y=(i,j)=>g.heights[j*g.nx+i];
 return y(ix,iz)*(1-a)*(1-b)+y(ix+1,iz)*a*(1-b)+y(ix,iz+1)*(1-a)*b+y(ix+1,iz+1)*a*b;
};
const ground=createAlpineGround(sampler.points,height);
// The previous nearest-branch implementation jumped 6.59 m in this half metre
// where the two passes of the Eiger switchback have different elevations.
const formerFinStep=Math.abs(ground(703,1793.5)-ground(703.5,1793.5));
assert.ok(formerFinStep<.4,'adjacent switchback branches cannot create a vertical terrain fin');
let maximumSmallStep=0;
for(let x=699;x<=707;x+=.25)for(let z=1789;z<=1804;z+=.25){
 for(const [dx,dz] of [[.001,0],[0,.001]])maximumSmallStep=Math.max(maximumSmallStep,Math.abs(ground(x+dx,z+dz)-ground(x,z)));
}
assert.ok(maximumSmallStep<.005,'the former nearest-branch boundary is a continuous ground field');
// Interpolate the production 2 m ground triangles, not merely the ideal field:
// the actual rendered ground must stay below the course at the rider's wheels.
function meshHeight(x,z){
 const ix=Math.floor(x/2),iz=Math.floor(z/2),a=x/2-ix,b=z/2-iz,v=(i,j)=>ground((ix+i)*2,(iz+j)*2)-.025;
 return a+b<=1?v(0,0)*(1-a-b)+v(1,0)*a+v(0,1)*b:v(1,1)*(a+b-1)+v(1,0)*(1-b)+v(0,1)*(1-a);
}
let maximumGroundAboveRoute=-Infinity,samples=0;
const ds=new Set();for(let d=0;d<course.length;d+=5)ds.add(d);for(let d=16115;d<=16200;d+=.25)ds.add(d);
for(const d of ds){const p=sampler.sample(d),error=meshHeight(p.x,p.z)-p.y;maximumGroundAboveRoute=Math.max(maximumGroundAboveRoute,error);samples++;assert.ok(error<.04,'ground triangle covers the road at '+d);}
console.log(JSON.stringify({result:'PASS',course:'eiger-20',samples,formerFinStepM:formerFinStep,maximumOneMillimetreStepM:maximumSmallStep,maximumGroundAboveRouteM:maximumGroundAboveRoute}));
