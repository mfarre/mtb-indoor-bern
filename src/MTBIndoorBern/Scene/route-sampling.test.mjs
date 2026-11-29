import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('route-sampling.js',import.meta.url),'utf8');
const {createRouteSampler,prepareRoute}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<=e,`${a} differs from ${b} by more than ${e}`);
const point=(d,x=d,z=0,y=d*.1)=>({d,x,y,z,alt:500+y,grade:10});
const straight={length:200,points:[point(0),point(200)]},line=createRouteSampler(straight);
for(let d=0;d<=200;d+=.37){const f=line.frame(d);near(f.point.x,d);near(f.point.y,d*.1);near(f.point.grade,10);near(f.curvature,0);near(f.tangent.x,1);}
near(line.advance(50,10),50+10/Math.sqrt(1.01));near(line.metresBetween(50,line.advance(50,10)),10);near(line.advance(198,10),200);near(line.advance(1,-10),0);near(line.advance(50,0),50);
assert.equal(line.sample(-1).d,0);assert.equal(line.sample(Infinity).d,200);assert.equal(line.sample(NaN).d,0);
const unchanged=JSON.stringify(straight),prepared=prepareRoute(straight);assert.equal(JSON.stringify(straight),unchanged);assert.equal(prepared.points.length,2,'prop placement retains source density');assert.equal(createRouteSampler(prepared),line,'prepared geometry is not smoothed a second time');assert.ok(line.points.length>straight.points.length);
const uneven=createRouteSampler({length:200,points:[0,.13,1,17.8,18,52.6,99,100,199.8,200].map(d=>point(d))});
for(let d=0;d<=200;d+=1.7){near(uneven.sample(d).x,line.sample(d).x);near(uneven.sample(d).y,line.sample(d).y);near(uneven.frame(d).curvature,0);}
const noisy={length:200,points:Array.from({length:41},(_,i)=>point(i*5,i===0||i===40?0:(i%2?.4:-.4),i*5,0))},filtered=createRouteSampler(noisy);
let maximumShift=0,remainingJitter=0;
for(let d=10;d<=190;d+=.1){const i=Math.min(39,Math.floor(d/5)),t=d/5-i,raw=noisy.points[i].x*(1-t)+noisy.points[i+1].x*t;maximumShift=Math.max(maximumShift,Math.abs(filtered.sample(d).x-raw));remainingJitter=Math.max(remainingJitter,Math.abs(filtered.sample(d).x));}
assert.ok(maximumShift<=.6,'horizontal adjustment stays within conservative corridor');assert.ok(remainingJitter<.16,'alternating GPS jitter is attenuated without re-routing');
const radius=8,length=Math.PI*radius,ds=[];for(let d=0;d<length;d+=1)ds.push(d);ds.push(length);
const bend={length,points:ds.map(d=>point(d,radius*(1-Math.cos(d/radius)),radius*Math.sin(d/radius),d*.05))},hairpin=createRouteSampler(bend);
near(hairpin.sample(0).x,bend.points[0].x);near(hairpin.sample(length).z,bend.points.at(-1).z);
let turns=0;for(let d=2;d<length-2;d+=.2){const f=hairpin.frame(d);assert.ok(Number.isFinite(f.curvature));if(f.curvature>.06)turns++;}
assert.ok(turns>50,'a true eight-metre-radius hairpin retains sustained positive curvature');
const subdivided=[];for(let i=0;i<bend.points.length-1;i++){const a=bend.points[i],b=bend.points[i+1];subdivided.push(a,Object.fromEntries(Object.keys(a).map(k=>[k,a[k]+(b[k]-a[k])*.37])));}subdivided.push(bend.points.at(-1));
const sameHairpin=createRouteSampler({length,points:subdivided});
for(let d=0;d<length;d+=.07){const a=hairpin.frame(d),b=sameHairpin.frame(d);near(a.point.x,b.point.x,1e-8);near(a.point.z,b.point.z,1e-8);near(a.tangent.x,b.tangent.x,1e-8);near(a.tangent.z,b.tangent.z,1e-8);}
for(const p of bend.points){const q=hairpin.sample(p.d);assert.ok(Math.hypot(q.x-p.x,q.z-p.z)<=.6);near(q.alt,p.alt);}
for(const d of [1,5,8,13,19,22]){const a=hairpin.frame(d-1e-7),b=hairpin.frame(d+1e-7);assert.ok(Math.hypot(a.tangent.x-b.tangent.x,a.tangent.z-b.tangent.z)<1e-4,'heading is continuous at source vertices');}
// A sparsely recorded 71-degree corner previously produced countersteering and
// hundreds of degrees per physical metre despite having a continuous tangent.
const angle=71.65*Math.PI/180,cornerCourse={length:9,points:[point(0,0,0,0),point(5,0,5,1),point(9,3.8*Math.sin(angle),5+3.8*Math.cos(angle),2)]},corner=createRouteSampler(cornerCourse);
let lastHeading=0;
for(let d=0;d<=9;d+=.005){const f=corner.frame(d),heading=Math.atan2(f.tangent.x,f.tangent.z);assert.ok(heading>=lastHeading-1e-9&&heading<=angle+1e-9,'fillet never countersteers or overshoots');assert.ok(f.curvature>=-1e-9&&f.curvature<.35,'source-spaced turn has a finite riding radius');assert.ok(f.horizontalScale>.65,'fillet does not hide a vanishing-speed cusp');lastHeading=heading;}
for(const p of cornerCourse.points)near(corner.sample(p.d).y,p.y);
const turnaround=createRouteSampler({length:20,points:[point(0,0,0,0),point(10,0,10,1),point(20,.001,0,2)]});
assert.equal(turnaround.modeledTurnarounds,1);assert.deepEqual(turnaround.diagnostics.turnaroundDistances,[10]);
for(let d=0;d<20;d+=.005){const f=turnaround.frame(d);assert.ok(Number.isFinite(f.curvature)&&Math.abs(f.curvature)<=1.251,'near reversal is an explicit finite-radius turnaround');assert.ok(f.horizontalScale>.65,'near reversal has no stopped or reversing derivative');}
near(turnaround.sample(10).x,0);near(turnaround.sample(10).z,10);near(turnaround.sample(10).y,1);
for(const route of [corner,turnaround])for(let i=1;i<route.points.length;i++){const a=route.frame(route.points[i-1].d).tangent,b=route.frame(route.points[i].d).tangent;assert.ok(Math.abs(Math.atan2(a.z*b.x-a.x*b.z,a.x*b.x+a.z*b.z))<=Math.PI/36+1e-8,'road mesh resolves curve headings at five degrees or finer');}
const peaks={length:60,points:[point(0,0,0,0),point(13.7,13.7,0,3),point(31.2,31.2,0,-1),point(60,60,0,2)]},hill=createRouteSampler(peaks);
for(const p of peaks.points){near(hill.sample(p.d).y,p.y);near(hill.sample(p.d).alt,p.alt);}
for(let d=.01;d<60;d+=.1){const p=hill.sample(d);assert.ok(p.y>=-1&&p.y<=3,'vertical spline introduces no new elevation extrema');const a=hill.sample(d-.00001),b=hill.sample(d+.00001);near(p.grade,(b.y-a.y)/Math.hypot(b.x-a.x,b.z-a.z)*100,1e-5);}
for(const invalid of [{length:20,points:[point(0),point(0)]},{length:20,points:[point(0),{...point(20),x:NaN}]},{length:20,points:[point(0),point(21)]},{length:20,points:[point(0,0,0,0),point(20,0,0,0)]}])assert.throws(()=>createRouteSampler(invalid),/course/);
const fixture=JSON.parse(await readFile(new URL('route-parity-fixture.json',import.meta.url),'utf8')),sampler=createRouteSampler(fixture.course);
for(const testCase of [fixture,...(fixture.additionalCases??[])]){const sampler=createRouteSampler(testCase.course);for(const item of testCase.samples){const f=sampler.frame(item.distance),actual=[f.point.x,f.point.y,f.point.z,f.point.alt,f.point.grade,f.tangent.x,f.tangent.y,f.tangent.z,f.curvature,f.horizontalScale,f.spatialScale,sampler.advance(item.distance,3.25)];actual.forEach((v,i)=>near(v,item.values[i],1e-8));}}
const compoundCourse=fixture.additionalCases.find(c=>c.course.geometryHints).course,compoundSnapshot=JSON.stringify(compoundCourse),compound=createRouteSampler(compoundCourse),unmodified=createRouteSampler({...compoundCourse,geometryHints:null});
const eigerShort=fixture.additionalCases.find(c=>c.name==='eiger-rounded-short-leg').course;
for(const mirror of [1,-1]){
 const input={...eigerShort,points:eigerShort.points.map(p=>({...p,x:p.x*mirror}))},saved=JSON.stringify(input),route=createRouteSampler(input);
 let peak=0;for(let d=30;d<50;d+=.001)peak=Math.max(peak,Math.abs(route.frame(d).curvature));
 assert.ok(peak>.5&&peak<1.05,'the real Eiger corner retains its turn without a false21cm radius from a redundant11cm leg');
 for(const p of input.points){near(route.sample(p.d).y,p.y);near(route.sample(p.d).alt,p.alt);}
 assert.equal(JSON.stringify(input),saved,'short-leg correction never edits source coordinates, heights or chainage');
}
let compoundPeak=0,oldPeak=0;
for(let d=25;d<45;d+=.005){compoundPeak=Math.max(compoundPeak,Math.abs(compound.frame(d).curvature));oldPeak=Math.max(oldPeak,Math.abs(unmodified.frame(d).curvature));}
assert.ok(oldPeak>.7,'fixture represents the actual crowded Gurten bend');near(compoundPeak,1/3,1e-9);
assert.equal(JSON.stringify(compoundCourse),compoundSnapshot,'explicit correction never edits source samples');
for(const p of compoundCourse.points){near(compound.sample(p.d).y,p.y);near(compound.sample(p.d).alt,p.alt);}
assert.ok(compound.diagnostics.compoundTurns[0].measuredMaximumDeviation<1.9);
for(const d of [0,5,10,15,20,50,55,60]){const a=compound.frame(d),b=unmodified.frame(d);near(a.point.x,b.point.x);near(a.point.y,b.point.y);near(a.point.z,b.point.z);near(a.tangent.x,b.tangent.x);near(a.tangent.z,b.tangent.z);}
const originalHint=compoundCourse.geometryHints.compoundTurns[0];
for(const invalid of [{from:-1},{from:24.5},{to:61},{radius:0},{radius:30},{maxDeviation:0},{maxDeviation:.5},{reason:''}])assert.throws(()=>createRouteSampler({...compoundCourse,geometryHints:{version:1,compoundTurns:[{...originalHint,...invalid}]}}),/course/i);
assert.throws(()=>createRouteSampler({...compoundCourse,geometryHints:{version:2,compoundTurns:[originalHint]}}),/course/i);
assert.throws(()=>createRouteSampler({...compoundCourse,geometryHints:{version:1,compoundTurns:[originalHint,originalHint]}}),/course/i);
console.log('Route geometry checks passed: continuous heading, bounded jitter filtering, preserved hairpins/endpoints/elevation/landmark distances, density, physical arc advance and host/browser golden parity.');
