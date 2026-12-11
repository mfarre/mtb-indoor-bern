import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRouteSampler} from '../../src/MTBIndoorBern/Scene/route-sampling.js';
import {createRoadJoinLimits,prepareCourseRoadJoins,roadCrossSection} from '../../src/MTBIndoorBern/Scene/road-ribbon.js';
import {surveySurfaceAt} from '../../src/MTBIndoorBern/Scene/course-surface.js';

const area=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function geometry(sampler,widthAt,courseId=null){
 const ps=sampler.points,limits=courseId===null?createRoadJoinLimits(sampler,ps):prepareCourseRoadJoins({id:courseId},sampler,ps),before=[],after=[],changed=[];
 for(let i=0;i<ps.length;i++){
  const p=ps[i],a=ps[Math.max(0,i-1)],b=ps[Math.min(ps.length-1,i+1)],length=Math.hypot(b.x-a.x,b.z-a.z)||1;
  const offsets=[-1,-.82,0,.82,1].map(side=>side*widthAt(p.d)/2),s=limits?roadCrossSection(sampler,ps,i,offsets,limits):{offsets,tangentX:(b.x-a.x)/length,tangentZ:(b.z-a.z)/length,changed:false};
  before.push(offsets.map(off=>[p.x-(b.z-a.z)/length*off,p.z+(b.x-a.x)/length*off]));
  after.push(s.offsets.map(off=>[p.x-s.tangentZ*off,p.z+s.tangentX*off]));
  assert.deepEqual(after.at(-1)[2],[p.x,p.z],'the ridden centreline cannot move');
  if(s.changed)changed.push(p.d);else assert.deepEqual(after.at(-1),before.at(-1),'ordinary cross-sections remain exact');
 }
 const inverted=(rows,from=0,to=sampler.length)=>{
  let count=0,total=0;
  for(let i=1;i<ps.length;i++)if(ps[i].d>=from&&ps[i-1].d<=to)for(let j=0;j<4;j++){
   for(const vertices of [[rows[i-1][j],rows[i][j],rows[i-1][j+1]],[rows[i-1][j+1],rows[i][j],rows[i][j+1]]]){if(area(...vertices)< -1e-9)count++;total++;}
  }
  return {count,total};
 };
 return {before,after,changed,inverted};
}
for(const mirror of [1,-1]){
 const p=(d,x,z)=>({d,x:x*mirror,z,y:0,alt:400,grade:0});
 const sampler=createRouteSampler({length:20,points:[p(0,0,0),p(10,0,10),p(20,.001,0)]});
 const g=geometry(sampler,()=>3.8);
 assert.ok(g.inverted(g.before).count>0,'wide hairpin reproduces the folded-ribbon defect');
 assert.equal(g.inverted(g.after).count,0,'both turn directions retain correctly oriented triangles');
 for(const id of ['gurten','al-dente'])assert.equal(geometry(sampler,()=>3.8,id).changed.length,0,'unreviewed courses retain their previous road footprint');
}
const results=[];
for(const [id,turns,controls]of[
 ['eiger-20',[[9355,9400],[13420,13455],[16120,16180]],[[8800,8880]]],
 ['uetliberg',[[11315,11350],[7420,7470]],[[11850,11890]]],
 ['gurten',[],[[4500,4548]]]
]){
 const folder=new URL('../../src/MTBIndoorBern/Scene/courses/'+id+'/',import.meta.url);
 const course=JSON.parse(fs.readFileSync(new URL('route.json',folder),'utf8'));
 const {segments}=JSON.parse(fs.readFileSync(new URL('appearance.json',folder),'utf8'));
 const surface=d=>surveySurfaceAt({info:{id},survey:{segments}},d);
 const g=geometry(createRouteSampler(course),d=>{const s=surface(d);return s.width*(1+(s.roadEdgeVariation??(s.surface==='earth'?0:s.forest?.07:.015))*Math.sin(d*.13));},id);
 if(id==='gurten')assert.equal(g.changed.length,0,'the entire existing Gurten pilot geometry is unchanged');
 const measured=turns.map(([from,to])=>{
  const before=g.inverted(g.before,from,to),after=g.inverted(g.after,from,to);
  assert.ok(before.count>0,'actual '+id+' hotspot reproduces folded triangles');
  assert.equal(after.count,0,'actual '+id+' turn has no inverted surface triangles');
  return {from,to,beforeInverted:before.count,afterInverted:after.count,triangles:after.total};
 });
 for(const [from,to]of controls)assert.equal(g.changed.filter(d=>d>=from&&d<=to).length,0,'control road rows stay unchanged');
 results.push({id,changedRows:g.changed.length,turns:measured,unchangedControls:controls});
}
console.log(JSON.stringify({result:'PASS',courses:results}));
