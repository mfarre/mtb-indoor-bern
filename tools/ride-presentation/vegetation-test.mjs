// Actual mapped courses, with a canvas stub: geometry/clearance/lifecycle tests,
// not a visual approval or a GPU frame-rate measurement.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from '../../src/MTBIndoorBern/Scene/vendor/three.module.js';
import {installCanvasStub,rendererFixture,syntheticCourse} from '../dentenberg/fixtures.mjs';
import {addSurveyTrees,buildSurveyRoad} from '../../src/MTBIndoorBern/Scene/course-details.js';
import {prepareCourseVegetation,selectCourseVegetationTrees,collectCoursePlants,buildCourseVegetation,updateCourseVegetation,createCourseSpruceGeometry,prewarmCourseVegetation} from '../../src/MTBIndoorBern/Scene/course-vegetation.js';
import {COURSE_VEGETATION_LIMITS as LIMITS,vegetationZone,vegetationTreeStyle,vegetationLightWeight,meadowGroundWeight,buildingKeepout,plantCandidateAccepted} from '../../src/MTBIndoorBern/Scene/course-vegetation-profile.js';
import {prepareGurtenFeatures} from '../../src/MTBIndoorBern/Scene/gurten-features.js';
import {pilotContains} from '../../src/MTBIndoorBern/Scene/el-tony-profile.js';
const restore=installCanvasStub(),report={ok:true,courses:[]};
const json=async path=>JSON.parse(await readFile(new URL('../../src/MTBIndoorBern/Scene/'+path,import.meta.url),'utf8'));
try{
 assert.equal(vegetationZone('al-dente',400,{forest:true}),null,'dedicated Dentenberg woodland stays untouched');
 for(const d of[4950,4970,5083,5310,5330])assert.equal(vegetationZone('gurten',d,{forest:true}),null,'pilot and crown edge remain excluded');
 assert.equal(vegetationZone('eiger-20',8000,{surface:'asphalt',forest:false}),null,'no meadow planting on asphalt');
 assert.equal(vegetationZone('eiger-20',8000,{surface:'gravel',forest:false}),'meadow');
 assert.equal(vegetationZone('uetliberg',8000,{surface:'gravel',forest:false}),null,'no invented Zurich forest outside mapped woodland');
 const forest=[{from:4000,to:6000,forest:true}];
 for(const boundary of[4970,5310]){assert.equal(vegetationLightWeight('gurten',boundary,forest),0);assert.ok(vegetationLightWeight('gurten',boundary-.001,forest)<1e-7);assert.ok(vegetationLightWeight('gurten',boundary+.001,forest)<1e-7);}
 assert.equal(vegetationLightWeight('eiger-20',5000,forest),0,'alpine horizon lighting unchanged');
 const meadowSegments=[{from:0,to:100,surface:'gravel',forest:false},{from:100,to:200,surface:'gravel',forest:false},{from:200,to:300,surface:'asphalt',forest:false}];
 assert.equal(meadowGroundWeight(50,6,3,meadowSegments),.84);assert.equal(meadowGroundWeight(50,18,10,meadowSegments),0);assert.equal(meadowGroundWeight(50,2,0,meadowSegments),0);assert.equal(meadowGroundWeight(250,6,3,meadowSegments),0);
 assert.ok(Math.abs(meadowGroundWeight(100-.001,6,3,meadowSegments)-meadowGroundWeight(100+.001,6,3,meadowSegments))<1e-8,'adjacent meadow metadata does not introduce material seams');
 const blocked=buildingKeepout([{footprint:[[0,0],[10,0],[10,10],[0,10]]}],2);assert.equal(blocked(5,5),true);assert.equal(blocked(-1,5),true);assert.equal(blocked(-3,5),false);assert.equal(blocked(NaN,5),true);
 assert.equal(vegetationTreeStyle('eiger-20',1700,10).kind,'spruce','high alpine woodland uses conifers');
 const kit=createCourseSpruceGeometry();for(const g of Object.values(kit)){const positions=g.attributes.position,normals=g.attributes.normal;assert.ok([...positions.array,...normals.array].every(Number.isFinite));g.computeBoundingBox();assert.ok(g.boundingBox.min.y>=-.01&&g.boundingBox.max.y<1.15);assert.ok(positions.count/3<2300,'bounded tree geometry');g.dispose();}
 const unchanged=rendererFixture(syntheticCourse(),{id:'al-dente'}),snapshot=JSON.stringify(unchanged.world);prepareCourseVegetation(unchanged);selectCourseVegetationTrees(unchanged);buildCourseVegetation(unchanged);updateCourseVegetation(unchanged,400);assert.equal(unchanged.courseVegetation,undefined);assert.equal(JSON.stringify(unchanged.world),snapshot);
 const groundData=syntheticCourse(),groundBefore=rendererFixture(groundData,{id:'eiger-20'}),groundAfter=rendererFixture(groundData,{id:'eiger-20'});
 addSurveyTrees(groundBefore);buildSurveyRoad(groundBefore);prepareCourseVegetation(groundAfter);addSurveyTrees(groundAfter);selectCourseVegetationTrees(groundAfter);buildSurveyRoad(groundAfter);buildCourseVegetation(groundAfter);
 assert.deepEqual(groundAfter.localGroundMesh.geometry.attributes.position.array,groundBefore.localGroundMesh.geometry.attributes.position.array,'meadow shader retains all fine-ground elevations');assert.deepEqual(groundAfter.roadMesh.geometry.attributes.position.array,groundBefore.roadMesh.geometry.attributes.position.array,'meadow shader retains every road vertex');
 const blend=groundAfter.localGroundMesh.geometry.attributes.courseMeadowBlend.array;assert.ok([...blend].every(v=>Number.isFinite(v)&&v>=0&&v<=.840001));assert.ok([...blend].some(v=>v>.2&&v<.8),'feathered meadow margin exists');
 const shader={uniforms:{},vertexShader:'#include <uv_vertex>',fragmentShader:'#include <map_fragment>'};groundAfter.courseVegetation.groundMaterial.onBeforeCompile(shader);assert.ok(shader.uniforms.courseMeadowMap.value.isTexture);assert.ok(shader.fragmentShader.includes('texture2D(courseMeadowMap'));
 updateCourseVegetation(groundAfter,750,true);assert.equal(groundAfter.localGroundMesh.material[0],groundAfter.localGroundAerialMaterial,'overview restores the original aerial texture');updateCourseVegetation(groundAfter,750,false);assert.equal(groundAfter.localGroundMesh.material[0],groundAfter.courseVegetation.groundMaterial,'rider view restores near-ground detail');
 for(const id of['uetliberg','eiger-20','gurten']){
  const [course,world,survey]=await Promise.all(['route.json','world.json','appearance.json'].map(file=>json(`courses/${id}/${file}`))),source=JSON.stringify({course,world,survey});
  const engine=rendererFixture({course,world,survey},{id});
  if(id==='gurten'){const features=await json('courses/gurten/features.json');prepareGurtenFeatures(engine,features);engine.pilotAt=pilotContains;}
  prepareCourseVegetation(engine);addSurveyTrees(engine);const baseline=engine.world.trees.slice();selectCourseVegetationTrees(engine);
  assert.ok(engine.courseVegetation.totalTrees>100,'actual wooded course receives replacement trees');
  for(const tree of engine.courseVegetation.trees){assert.ok(plantCandidateAccepted(engine,tree,1.8,{height:tree.height,expectedZone:tree.zone}));assert.ok(Number.isFinite(tree.y));}
  for(const tree of baseline){const near=engine.nearestRoad(tree[0],tree[2]),s=survey.segments.find(s=>near.d>=s.from&&near.d<s.to)??survey.segments.at(-1);if(!vegetationZone(id,near.d,s)||near.distance>LIMITS.lateralLimit)assert.ok(engine.world.trees.includes(tree),'all outside tree placements are preserved '+JSON.stringify({id,near,tree}));}
  const plants=collectCoursePlants(engine);assert.deepEqual(plants,collectCoursePlants(engine),'fixed positions do not reshuffle between starts');
  for(const [key,items]of Object.entries(plants))for(const item of items)assert.ok(plantCandidateAccepted(engine,item,key==='shrubs'?1.6:key==='ferns'?.45:key==='meadow'?.4:.1,{height:key==='shrubs'?item.size:0,expectedZone:key==='meadow'?'meadow':'forest'}),'every actual-course plant clears route, buildings and features');
  assert.ok(plants.shrubs.length>100&&plants.ferns.length>100);if(id==='eiger-20')assert.ok(plants.meadow.length>500);else assert.equal(plants.meadow.length,0);
  buildCourseVegetation(engine);
  const samples=id==='uetliberg'?[11000,11330,11850,13500,15000]:id==='eiger-20'?[7800,8800,10000,15500,18000]:[1800,4500,5083,5400,5873];
  const counts=[];
  for(const d of samples){engine.lastPresentationEpoch=d;updateCourseVegetation(engine,d);const near=engine.courseVegetation.near;for(const key of ['trees','shrubs','ferns','meadow','litter'])assert.ok(near[key]<=LIMITS[{trees:'tree',shrubs:'shrub',ferns:'fern',meadow:'meadow',litter:'litter'}[key]+'Budget']);assert.equal(engine.courseVegetation.kits.reduce((sum,k)=>sum+k.wood.count,0),near.trees);counts.push({distance:d,...near});}
  // Overview and seek must reset pools immediately, with no stale forest tint.
  updateCourseVegetation(engine,samples[0],true);assert.equal(engine.courseVegetation.group.visible,false);assert.equal(engine.courseVegetation.near.trees,0);if(id!=='eiger-20'){assert.equal(engine.hemisphere.intensity,2.1);assert.equal(engine.sun.intensity,2.3);assert.equal(engine.renderer.toneMappingExposure,1.12);}
  engine.lastPresentationEpoch++;updateCourseVegetation(engine,samples[0],false);assert.equal(engine.courseVegetation.group.visible,true);assert.ok(engine.courseVegetation.near.trees>0);
  await prewarmCourseVegetation(engine);assert.equal(engine.courseVegetationStats.prewarmStatus,'complete');
  assert.equal(JSON.stringify({course,world,survey}),source,'route elevations, source world and surface metadata remain unchanged');
  report.courses.push({id,total:engine.courseVegetation.totals,samples:counts});
 }
 console.log(JSON.stringify(report,null,2));
}finally{restore();}
