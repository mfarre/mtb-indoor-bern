import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from '../../src/MTBIndoorBern/Scene/vendor/three.module.js';
import {prepareRoute,createRouteSampler} from '../../src/MTBIndoorBern/Scene/route-sampling.js';
import {addSurveyTrees,buildSurveyRoad} from '../../src/MTBIndoorBern/Scene/course-details.js';
import {gurtenLiftAt,gurtenWidthAt,buildGurtenEarth} from '../../src/MTBIndoorBern/Scene/gurten-features.js';
import {prepareBollStation} from '../../src/MTBIndoorBern/Scene/boll-station.js';
import {isRoadPassVisible} from '../../src/MTBIndoorBern/Scene/trail-support.js';

// Exercise the production meshes, including their real 2 m terrain triangles,
// rather than checking only the analytic height field at the riding line.
const ids=['al-dente','uetliberg','eiger-20','gurten'];
const hotspots={
 'al-dente':[0,170,4596,4621,4650,4679,4800,12134,12165],
 uetliberg:[4140,10726,11933],
 'eiger-20':[6355.092083467369,8407,9362.052839348147,...Array.from({length:13},(_,i)=>9350+i*5),...Array.from({length:11},(_,i)=>13415+i*5),16130,16135],
 gurten:[2666,4178,5080,5258]
};
const failures=[],results=[];
const check=(condition,message,details={})=>{if(!condition)failures.push({message,...details});};
function audit(id){
 const folder=new URL(`../../src/MTBIndoorBern/Scene/courses/${id}/`,import.meta.url);
 const read=name=>JSON.parse(fs.readFileSync(new URL(name,folder),'utf8'));
 const source=read('route.json'),sourceBefore=JSON.stringify(source),course=prepareRoute(source),before=JSON.stringify(course);
 const world=read('world.json'),survey=read('appearance.json'),sampler=createRouteSampler(course),g=world.terrain;
 const height=(x,z)=>{
  const fx=Math.max(0,Math.min(g.nx-1.001,(x-g.x0)/g.spacing)),fz=Math.max(0,Math.min(g.nz-1.001,(z-g.z0)/g.spacing)),ix=Math.floor(fx),iz=Math.floor(fz),a=fx-ix,b=fz-iz,y=(i,j)=>g.heights[j*g.nx+i];
  return y(ix,iz)*(1-a)*(1-b)+y(ix+1,iz)*a*(1-b)+y(ix,iz+1)*(1-a)*b+y(ix+1,iz+1)*a*b;
 };
 const r={info:{id},course,world,survey,routeSampler:sampler,roadPoints:sampler.points,isAlpine:id==='eiger-20',height,
  scene:new T.Scene(),aerial:null,uv:()=>[0,0],at:d=>{const p=sampler.sample(d);return new T.Vector3(p.x,p.y,p.z);},
  surveyMaterials:Object.fromEntries(['asphalt','gravel','leaves','earth','floor'].map(k=>[k,new T.MeshStandardMaterial({side:T.DoubleSide})]))};
 if(id==='gurten'){
  r.gurtenFeatures=read('features.json');r.gurtenEarthTexture=null;r.featureHeight=d=>gurtenLiftAt(d,r.gurtenFeatures);r.featureWidth=(d,w)=>gurtenWidthAt(d,r.gurtenFeatures,w);
 }
 prepareBollStation(r);addSurveyTrees(r);buildSurveyRoad(r);
 const constructed=new T.Group();if(r.gurtenFeatures){buildGurtenEarth(r,r.gurtenFeatures,constructed);r.scene.add(constructed);}
 r.scene.updateMatrixWorld(true);
 assert.equal(JSON.stringify(source),sourceBefore,`${id}: source route cannot be rewritten by scenery`);
 assert.equal(JSON.stringify(course),before,`${id}: prepared riding profile cannot be rewritten by scenery`);
 const road=r.roadMesh.geometry.getAttribute('position'),support=r.trailSupport.geometry,positions=support.positions,ps=r.roadPoints;
 const segments=new Set(support.segments.map(s=>s.index));
 if(id==='eiger-20'){
  const i=ps.reduce((best,p,index)=>Math.abs(p.d-16130)<Math.abs(ps[best].d-16130)?index:best,0);
  check(support.extensions.right[i]>.2,'Tapering an earlier corner must not collapse the Eiger 16130 m soil shoulder',{id,distance:ps[i].d,extension:support.extensions.right[i]});
 }
 let maxAnchorError=0,maxOuterError=0,maxBaseAboveRoad=-Infinity,maxBaseLocation=null,ordinaryRows=0,skippedJumpSegments=0,invertedFaces=0,nonFinite=0;
 const topOffset=support.roadColumnOffset??(support.columns-5)/2;
 for(let i=0;i<ps.length;i++){
  for(let j=0;j<5;j++){
   const k=(i*support.columns+topOffset+j)*3,ri=i*5+j;
   const error=Math.max(Math.abs(positions[k]-road.getX(ri)),Math.abs(positions[k+2]-road.getZ(ri)),Math.abs(positions[k+1]-(road.getY(ri)-.03)));
   maxAnchorError=Math.max(maxAnchorError,error);
  }
  for(const j of [0,support.columns-1]){
   const k=(i*support.columns+j)*3,ground=r.trailSupport.groundSurface(positions[k],positions[k+2]);
   maxOuterError=Math.max(maxOuterError,Math.abs(positions[k+1]-(ground-.006)));
  }
  if((r.featureHeight?.(ps[i].d)??0)<.001){
   ordinaryRows++;
   for(const j of [0,2,4]){
    const ri=i*5+j,above=r.trailSupport.groundSurface(road.getX(ri),road.getZ(ri))-road.getY(ri);
    if(above>maxBaseAboveRoad){maxBaseAboveRoad=above;maxBaseLocation={distance:ps[i].d,column:j,x:road.getX(ri),z:road.getZ(ri),roadY:road.getY(ri)};}
   }
  }
  if(i<ps.length-1){
   const jump=[ps[i].d,ps[i+1].d,(ps[i].d+ps[i+1].d)/2].some(d=>(r.featureHeight?.(d)??0)>.001);
   if(jump){skippedJumpSegments++;check(!segments.has(i),'Constructed jump must retain its own earth, not a second support layer',{id,d:ps[i].d});}
   else check(segments.has(i),'Every ordinary road segment needs filled support',{id,d:ps[i].d});
  }
 }
 for(const v of positions)if(!Number.isFinite(v))nonFinite++;
 for(let i=0;i<support.indices.length;i+=3){
  const a=support.indices[i]*3,b=support.indices[i+1]*3,c=support.indices[i+2]*3;
  const up=(positions[b+2]-positions[a+2])*(positions[c]-positions[a])-(positions[b]-positions[a])*(positions[c+2]-positions[a+2]);
  if(up< -1e-7)invertedFaces++;
 }
 check(maxAnchorError<.0003,'Support must follow every actual road anchor by 3 cm',{id,maxAnchorError});
 check(maxOuterError<.004,'Support endpoints must join the actual grid triangles',{id,maxOuterError});
 check(maxBaseAboveRoad<.04,'Underlying terrain must not cover the rendered road beyond 4 cm grid tolerance',{id,maxBaseAboveRoad,location:maxBaseLocation});
 check(invertedFaces===0,'Support cannot introduce inverted projected faces',{id,invertedFaces});
 check(nonFinite===0,'Support geometry must be finite',{id,nonFinite});
 const rayChecks=[];
 const distances=[...hotspots[id],...(r.gurtenFeatures?.jumps??[]).map(j=>j.distance+j.length*.5)];
 for(const distance of distances){
  r.updateRoadVisibility(distance,false);
  const p=r.at(distance),expected=p.y+(r.featureHeight?.(distance)??0)+.062;
  const ray=new T.Raycaster(new T.Vector3(p.x,expected+30,p.z),new T.Vector3(0,-1,0),0,60);
  const roadHits=ray.intersectObject(r.roadMesh,false),groundHits=ray.intersectObjects([r.localGroundMesh,constructed],true);
  const roadY=roadHits[0]?.point.y,groundY=groundHits[0]?.point.y;
  const roadError=roadY===undefined?Infinity:roadY-expected,groundAbove=groundY===undefined?Infinity:groundY-expected;
  let existingOverlap=null;
  if(id==='eiger-20'&&distance===13440){
   // Newly inspected apex: a neighbouring footprint already crosses the active
   // line by 8.66 cm with the old mask. Do not hide that known limitation by
   // relaxing every road check. Compare the exact same mesh under both masks.
   const info=r.info;r.info={...info,id:'legacy-pass-visibility'};r.updateRoadVisibility(distance,false);
   const legacyRoad=ray.intersectObject(r.roadMesh,false),legacyError=legacyRoad[0]?.point.y-expected;
   r.info=info;r.updateRoadVisibility(distance,false);
   existingOverlap={legacyRoadErrorM:legacyError,currentRoadErrorM:roadError};
   check(Number.isFinite(legacyError)&&legacyError<=.09,'Known upper-apex overlap cannot grow beyond its measured baseline',{id,distance,legacyError});
   check(Math.abs(roadError-legacyError)<1e-8,'Nearby-arm visibility cannot introduce an additional upper-apex overlap',{id,distance,roadError,legacyError});
   check(roadHits.some(hit=>Math.abs(hit.point.y-expected)<.001&&[hit.face.a,hit.face.b,hit.face.c].some(vertex=>Math.abs(ps[Math.floor(vertex/5)].d-distance)<.5)),
    'The actual active upper-apex road remains at its unchanged riding height',{id,distance});
  }else check(Math.abs(roadError)<.08,'Active road must remain at the riding profile in both passes',{id,distance,roadError});
  check(groundAbove<.08,'An inactive pass or its earth cannot cover the active riding line',{id,distance,groundAbove});
  check(groundAbove>-.08,'Filled earth must support the active riding line, including constructed jumps',{id,distance,groundAbove});
  const visibleSupport=support.segments.filter(s=>isRoadPassVisible({distance,riderX:p.x,riderZ:p.z,a:ps[s.index],b:ps[s.index+1],courseId:id})).reduce((n,s)=>n+s.count,0);
  const groundGeometry=r.localGroundMesh.geometry;
  const actualSupport=groundGeometry.groups.reduce((total,group)=>total+Array.from(groundGeometry.index.array.subarray(group.start,group.start+group.count)).filter(i=>i>=r.trailSupport.baseVertex).length,0);
  check(actualSupport===visibleSupport,'Road and earth must share one active-pass mask',{id,distance,actualSupport,visibleSupport});
  if(id==='eiger-20'&&Math.abs(distance-9362.052839348147)<.001){
   const returnRow=ps.findIndex(q=>q.d===9390),roadIndices=r.roadMesh.geometry.index.array.subarray(0,r.roadMesh.geometry.drawRange.count);
   check(returnRow>=0&&roadIndices.includes(returnRow*5+2),'The approaching rider must see the connected return arm beyond its former 9387 m cut',{id,distance});
  }
  for(const mesh of [r.roadMesh,r.localGroundMesh])for(const group of mesh.geometry.groups)check(!!mesh.material[group.materialIndex],'Every visible material group must resolve',{id,distance,materialIndex:group.materialIndex});
  rayChecks.push({distance,roadErrorM:roadError,groundBelowRoadM:-groundAbove,visibleSupportIndices:visibleSupport,...(existingOverlap?{existingOverlap}: {})});
 }
 const result={id,roadRows:ps.length,supportVertices:positions.length/3,supportTriangles:support.indices.length/3,ordinaryRowsChecked:ordinaryRows,skippedJumpSegments,maxAnchorErrorM:maxAnchorError,maxOuterErrorM:maxOuterError,maxBaseAboveRoadM:maxBaseAboveRoad,maxBaseLocation,invertedFaces,nonFinite,rayChecks};
 r.scene.traverse(mesh=>{mesh.geometry?.dispose();for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])material?.dispose();});
 return result;
}
for(const id of ids){const result=audit(id);results.push(result);const {rayChecks,...summary}=result;console.log(JSON.stringify({...summary,rayChecks:rayChecks.length}));globalThis.gc?.();}
const report={result:failures.length?'FAIL':'PASS',results,failures};
if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(report,null,2));
if(failures.length)console.error(JSON.stringify({failures},null,2));
assert.equal(failures.length,0,'Grounded-course regressions failed; see report above');
