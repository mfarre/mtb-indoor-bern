import assert from 'node:assert/strict';
import fs from 'node:fs';
import {surveySurfaceAt,EIGER_WIDTH_TRANSITION_METRES} from '../../src/MTBIndoorBern/Scene/course-surface.js';
import {surfaceAt} from '../../src/MTBIndoorBern/Scene/course-details.js';
import {createRouteSampler} from '../../src/MTBIndoorBern/Scene/route-sampling.js';
import {prepareCourseRoadJoins,roadCrossSection} from '../../src/MTBIndoorBern/Scene/road-ribbon.js';

assert.equal(surfaceAt,surveySurfaceAt,'road, ground, clearance and race consumers share the pure surface helper');
const engine=segments=>({info:{id:'eiger-20'},survey:{segments}});
const narrowFixture=engine([
 {from:0,to:100,width:3.8,surface:'asphalt',forest:false},
 {from:100,to:110,width:1.8,surface:'gravel',forest:true},
 {from:110,to:210,width:3.8,surface:'gravel',forest:false}
]);
for(const [d,width]of[[0,3.8],[95,3.8],[100,2.8],[105,1.8],[110,2.8],[115,3.8],[210,3.8]])assert.ok(Math.abs(surfaceAt(narrowFixture,d).width-width)<1e-12);
assert.equal(surfaceAt(narrowFixture,99).surface,'asphalt','a width transition must not move a material boundary');
assert.equal(surfaceAt(narrowFixture,100).surface,'gravel');
for(const d of[95,100,105,110,115])assert.ok(Math.abs(surfaceAt(narrowFixture,d+.0001).width-surfaceAt(narrowFixture,d-.0001).width)<.0001,'short adjacent windows join continuously');
for(const id of['gurten','al-dente','uetliberg']){
 const other={...narrowFixture,info:{id}};
 for(const d of[95,99.99,100,105,110,115])assert.equal(surfaceAt(other,d),other.survey.segments.find(s=>d>=s.from&&d<s.to),'other courses retain the exact original segment and width');
}

const folder=new URL('../../src/MTBIndoorBern/Scene/courses/eiger-20/',import.meta.url);
const course=JSON.parse(fs.readFileSync(new URL('route.json',folder),'utf8'));
const survey=JSON.parse(fs.readFileSync(new URL('appearance.json',folder),'utf8'));
const beforeSurvey=JSON.stringify(survey),beforeCourse=JSON.stringify(course),renderer={info:{id:'eiger-20'},survey};
const original=d=>survey.segments.find(s=>d>=s.from&&d<s.to)??survey.segments.at(-1);
let widthTransitions=0;
for(let i=1;i<survey.segments.length;i++){
 const a=survey.segments[i-1],b=survey.segments[i];if(a.width===b.width)continue;widthTransitions++;
 const half=Math.min(EIGER_WIDTH_TRANSITION_METRES,(a.to-a.from)/2,(b.to-b.from)/2),start=b.from-half,end=b.from+half;
 assert.ok(Math.abs(surfaceAt(renderer,start).width-a.width)<1e-12);
 assert.ok(Math.abs(surfaceAt(renderer,end).width-b.width)<1e-12);
 for(let d=start;d<=end;d+=.25){
  const s=surfaceAt(renderer,d),raw=original(d);
  assert.ok(s.width>=Math.min(a.width,b.width)-1e-12&&s.width<=Math.max(a.width,b.width)+1e-12,'width interpolation cannot overshoot');
  for(const key of Object.keys(raw))if(key!=='width')assert.deepEqual(s[key],raw[key],'metadata stays at its original chainage');
 }
 assert.ok(Math.abs(surfaceAt(renderer,b.from+.0001).width-surfaceAt(renderer,b.from-.0001).width)<.0001);
}
const sampler=createRouteSampler(course),ps=sampler.points,limits=prepareCourseRoadJoins(renderer.info,sampler,ps);
const area=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function audit(surface){
 const rows=[];let previousWidth=null,maxWidthStepM=0,invertedTriangles=0,degenerateTriangles=0;
 for(let i=0;i<ps.length;i++){
  const p=ps[i],s=surface(p.d),width=s.width*(1+(s.roadEdgeVariation??(s.surface==='earth'?0:s.forest?.07:.015))*Math.sin(p.d*.13));
  if(previousWidth!==null)maxWidthStepM=Math.max(maxWidthStepM,Math.abs(width-previousWidth));previousWidth=width;
  const cross=roadCrossSection(sampler,ps,i,[-1,-.82,0,.82,1].map(k=>k*width/2),limits);
  rows.push(cross.offsets.map(off=>[Math.fround(p.x-cross.tangentZ*off),Math.fround(p.z+cross.tangentX*off)]));
 }
 for(let i=1;i<ps.length;i++)for(let j=0;j<4;j++)for(const triangle of[[rows[i-1][j],rows[i][j],rows[i-1][j+1]],[rows[i-1][j+1],rows[i][j],rows[i][j+1]]]){
  const signedArea=area(...triangle);if(signedArea< -1e-7)invertedTriangles++;if(Math.abs(signedArea)<1e-7)degenerateTriangles++;
 }
 return{triangles:(ps.length-1)*8,invertedTriangles,degenerateTriangles,maxWidthStepM};
}
const before=audit(original),after=audit(d=>surfaceAt(renderer,d));
assert.equal(after.invertedTriangles,0,'width transitions cannot fold any Eiger road triangle');
assert.equal(after.degenerateTriangles,0,'width transitions cannot collapse road triangles');
assert.ok(after.maxWidthStepM<.25,'the actual dense road rows cannot jump by a large fraction of the trail width');
assert.ok(after.maxWidthStepM<before.maxWidthStepM*.15,'map-classification steps are substantially reduced');
assert.equal(JSON.stringify(survey),beforeSurvey,'rendering must not modify source appearance');
assert.equal(JSON.stringify(course),beforeCourse,'rendering must not modify the riding profile');
console.log(JSON.stringify({result:'PASS',widthTransitions,transitionHalfLengthM:EIGER_WIDTH_TRANSITION_METRES,before,after}));
