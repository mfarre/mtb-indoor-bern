import * as T from './vendor/three.module.js';
import {createPilotTreeGeometry,createUnderstoryGeometry,leafSprigTexture,fernTexture} from './el-tony-pilot.js';
import {createAutumnBeechGeometry,beechAtlas,needles} from './dentenberg-woodland.js';
import {indexWoodland,collectNearby,woodlandSeed} from './dentenberg-profile.js';
import {COURSE_VEGETATION_IDS,COURSE_VEGETATION_LIMITS as LIMITS,vegetationZone,vegetationTreeStyle,vegetationRandom,vegetationLightWeight,meadowGroundWeight,buildingKeepout,plantCandidateAccepted} from './course-vegetation-profile.js';

function merge(parts){const positions=[],normals=[],uv=[];for(const source of parts){const g=source.index?source.toNonIndexed():source;positions.push(...g.attributes.position.array);normals.push(...g.attributes.normal.array);uv.push(...g.attributes.uv.array);if(g!==source)g.dispose();source.dispose();}const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geometry.computeBoundingSphere();return geometry;}
function crossed(){const a=new T.PlaneGeometry(1,1);a.translate(0,.5,0);const b=a.clone();b.rotateY(Math.PI/2);return merge([a,b]);}
function painted(size,paint){const c=document.createElement('canvas');c.width=c.height=size;paint(c.getContext('2d'),size);const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;}
export function createCourseSpruceGeometry(){
 const wood=[],leaves=[],r=vegetationRandom(412),trunk=new T.CylinderGeometry(.004,.015,1,8);trunk.translate(0,.5,0);wood.push(trunk);
 // An irregular tapered crown made of tilted branch sprays, not stacked cones.
 for(let level=0;level<10;level++){const y=.18+level*.078,width=(1-y)*.29;for(let side=0;side<6;side++){
  if(r()<.12)continue;const a=side*Math.PI/3+level*.79,reach=width*(.78+r()*.26),branch=new T.CylinderGeometry(.001,.003,reach,4);branch.rotateZ(-Math.PI/2+.16);branch.translate(reach*.46,y,0);branch.rotateY(a);wood.push(branch);
  for(let spray=0;spray<3;spray++){const g=new T.PlaneGeometry(reach*.95,.13+r()*.04);g.rotateX(-.3-r()*.5);g.rotateZ(.15+r()*.2);g.translate(reach*(.34+spray*.16),y+(r()-.5)*.04,0);g.rotateY(a+(spray-1)*.27);leaves.push(g);}
 }}
 return{wood:merge(wood),leaves:merge(leaves)};
}
function meadowTexture(){const r=vegetationRandom(871);return painted(256,(c,s)=>{for(let i=0;i<42;i++){const x=s*(.15+r()*.7),tip=s*(.15+r()*.5);c.strokeStyle=['#607f32','#86a44b','#a7b86d','#4a6c2d'][i%4];c.lineWidth=1+r()*2;c.beginPath();c.moveTo(s*(.35+r()*.3),s);c.quadraticCurveTo(x,s*.64,x+(r()-.5)*s*.2,tip);c.stroke();if(i%6===0){c.fillStyle=i%12?'#d8cf95':'#eee4c4';c.beginPath();c.ellipse(x,tip,2.2,4,0,0,Math.PI*2);c.fill();}}});}
function meadowGroundTexture(){const r=vegetationRandom(881);const map=painted(512,(c,s)=>{c.fillStyle='#76834c';c.fillRect(0,0,s,s);for(let i=0;i<42000;i++){const x=r()*s,y=r()*s;c.strokeStyle=['#7c8d50','#8c995a','#627442','#a2aa6b','#59693c','#7f8a54'][i%6];c.globalAlpha=.25+r()*.5;c.lineWidth=.5+r()*1.4;c.beginPath();c.moveTo(x,y);c.lineTo(x+(r()-.5)*5,y-1-r()*8);c.stroke();}c.globalAlpha=1;});map.wrapS=map.wrapT=T.RepeatWrapping;return map;}
function pooled(geometry,material,budget,group,shadow=false){const mesh=new T.InstancedMesh(geometry,material,budget);mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=shadow;mesh.receiveShadow=true;group.add(mesh);return mesh;}
function place(mesh,items,transform){const o=new T.Object3D();for(let i=0;i<items.length;i++){const v=items[i];o.position.set(v.x,v.y,v.z);o.rotation.set(0,v.yaw??0,0);o.scale.setScalar(1);transform(o,v);o.updateMatrix();mesh.setMatrixAt(i,o.matrix);}mesh.count=items.length;mesh.instanceMatrix.needsUpdate=true;}
function surface(engine,d){return engine.survey.segments.find(s=>d>=s.from&&d<s.to)??engine.survey.segments.at(-1);}
function pointAt(engine,d,offset){const p=engine.at(d),a=engine.at(d-.5),b=engine.at(d+.5),l=Math.hypot(b.x-a.x,b.z-a.z)||1;p.x-=(b.z-a.z)/l*offset;p.z+=(b.x-a.x)/l*offset;p.y=engine.localGround(p.x,p.z);return p;}
export function prepareCourseVegetation(engine){
 if(!COURSE_VEGETATION_IDS.includes(engine.info.id)||!engine.survey||engine.courseVegetationEnabled===false)return;
 engine.courseVegetation={season:engine.survey.season,alpine:engine.info.id==='eiger-20',lastX:Infinity,lastZ:Infinity,limits:LIMITS,nearSet:new Set(),buildingBlocked:buildingKeepout(engine.world.buildings,2)};
 engine.courseVegetationAt=d=>!!vegetationZone(engine.info.id,d,surface(engine,d));
}
export function configureCourseVegetationGround(engine,geometry,positions){
 const state=engine.courseVegetation;if(!state?.alpine)return;
 const blend=[];for(let i=0;i<positions.length;i+=3){const x=positions[i],z=positions[i+2],n=engine.nearestRoad(x,z);blend.push(state.buildingBlocked(x,z)?0:meadowGroundWeight(n.d,n.distance,engine.roadClearance(x,z),engine.survey.segments));}
 geometry.setAttribute('courseMeadowBlend',new T.Float32BufferAttribute(blend,1));
 // This material replaces only the fine-ground aerial slot in rider view.
 // Overview retains the unmodified aerial material and exactly the same mesh.
 const material=engine.localGroundAerialMaterial.clone(),map=meadowGroundTexture();
 material.onBeforeCompile=shader=>{shader.uniforms.courseMeadowMap={value:map};shader.vertexShader='attribute float courseMeadowBlend;varying float vCourseMeadowBlend;varying vec2 vCourseMeadowXZ;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvCourseMeadowBlend=courseMeadowBlend;vCourseMeadowXZ=position.xz;');shader.fragmentShader='uniform sampler2D courseMeadowMap;varying float vCourseMeadowBlend;varying vec2 vCourseMeadowXZ;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nvec3 meadow=texture2D(courseMeadowMap,vCourseMeadowXZ/2.6).rgb;meadow*=.96+.04*sin(vCourseMeadowXZ.x*.47+sin(vCourseMeadowXZ.y*.73));diffuseColor.rgb=mix(diffuseColor.rgb,meadow,clamp(vCourseMeadowBlend,0.0,.84));');};
 material.customProgramCacheKey=()=> 'eiger-fine-meadow-v1';state.groundMaterial=material;state.groundBlendVertices=blend.filter(v=>v>0).length;
 engine.localGroundMesh.material[0]=material;
}
export function selectCourseVegetationTrees(engine){
 const state=engine.courseVegetation;if(!state)return;const trees=[],retained=[];
 for(const source of engine.world.trees){const n=engine.nearestRoad(source[0],source[2]),s=surface(engine,n.d),zone=vegetationZone(engine.info.id,n.d,s),p={x:source[0],y:source[1],z:source[2]};
  if(!zone||n.distance>LIMITS.lateralLimit){retained.push(source);continue;}
  const height=T.MathUtils.clamp(source[3],10,state.alpine?24:23),style=vegetationTreeStyle(engine.info.id,p.y,woodlandSeed(p.x,p.z));
  // Replace scoped trees; invalid map placements are removed rather than leaving
  // old billboards on a roof, inside a jump or across a neighbouring trail pass.
  if(!plantCandidateAccepted(engine,p,1.8,{height,expectedZone:zone}))continue;
  trees.push({id:trees.length,...p,height,d:n.d,zone,...style});
 }
 engine.world={...engine.world,trees:retained};state.trees=trees;state.treeChunks=indexWoodland(trees);state.totalTrees=trees.length;
}
export function collectCoursePlants(engine){
 const state=engine.courseVegetation,r=vegetationRandom(291126),shrubs=[],ferns=[],meadow=[],litter=[];
 for(let d=2;d<engine.course.length-2;d+=3.6){const s=surface(engine,d),zone=vegetationZone(engine.info.id,d,s);if(!zone)continue;
  const width=engine.featureWidth?.(d,s.width)??s.width,lift=engine.featureHeight?.(d)??0;
  for(const side of[-1,1]){
   if(zone==='forest'){
    const size=.85+r()*1.7,p=pointAt(engine,d+(r()-.5)*1.5,side*(width/2+2.0+lift*.7+r()*5.2));
    if(plantCandidateAccepted(engine,p,1.6,{height:size,expectedZone:zone}))shrubs.push({id:shrubs.length,x:p.x,y:p.y,z:p.z,size,yaw:r()*Math.PI*2});
    const f=pointAt(engine,d,side*(width/2+.7+lift*.7+r()*2.6));
    if(plantCandidateAccepted(engine,f,.45,{expectedZone:zone}))ferns.push({id:ferns.length,x:f.x,y:f.y+.008,z:f.z,size:.25+r()*.5,yaw:r()*Math.PI*2});
    for(let k=0;k<2;k++){const l=pointAt(engine,d+(r()-.5)*2,side*(width/2+.2+lift*.7+r()*.7));if(plantCandidateAccepted(engine,l,.10,{expectedZone:zone}))litter.push({id:litter.length,x:l.x,y:l.y+.012,z:l.z,size:.035+r()*.065,yaw:r()*Math.PI*2});}
   }else{
    for(let k=0;k<3;k++){const p=pointAt(engine,d+(r()-.5)*2,side*(width/2+.6+r()*6));if(plantCandidateAccepted(engine,p,.4,{expectedZone:zone}))meadow.push({id:meadow.length,x:p.x,y:p.y+.008,z:p.z,size:.18+r()*.36,yaw:r()*Math.PI*2});}
   }
  }
 }
 return{shrubs,ferns,meadow,litter};
}
export function buildCourseVegetation(engine){
 const state=engine.courseVegetation;if(!state)return;const autumn=state.season==='late-autumn';
 const group=state.group=new T.Group();group.name='Spatial course vegetation · '+engine.info.id;engine.scene.add(group);
 const leafMap=autumn?beechAtlas():leafSprigTexture(),needleMap=needles(),wood=new T.MeshStandardMaterial({map:engine.bark,color:autumn?'#c6c4b1':'#b6b5a2',roughness:1}),leaves=new T.MeshStandardMaterial({map:leafMap,alphaTest:.30,alphaToCoverage:true,side:T.DoubleSide,color:autumn?'#e5dfc6':'#e2eacb',roughness:1}),spruceLeaves=new T.MeshStandardMaterial({map:needleMap,alphaTest:.28,alphaToCoverage:true,side:T.DoubleSide,color:'#d5e0c7',roughness:1});
 state.kits=[];state.far=[];
 for(let variant=0;variant<4;variant++){
  const spruce=variant===3,kit=spruce?createCourseSpruceGeometry():autumn?createAutumnBeechGeometry(variant):createPilotTreeGeometry(variant);
  state.kits.push({wood:pooled(kit.wood,wood,LIMITS.treeBudget,group,true),leaves:pooled(kit.leaves,spruce?spruceLeaves:leaves,LIMITS.treeBudget,group,true)});
  const items=state.trees.filter(t=>spruce?t.kind==='spruce':t.kind!=='spruce'&&t.variant===variant),far=pooled(crossed(),new T.MeshLambertMaterial({map:engine.sprites[spruce?0:1],alphaTest:.4,side:T.DoubleSide,color:autumn?'#bfb8a6':'#cbd6b5'}),items.length,group);
  items.forEach((v,i)=>{v.far=far;v.farIndex=i;});place(far,items,(o,v)=>o.scale.set(v.height*.65,v.height,v.height*.65));far.frustumCulled=true;far.computeBoundingSphere();state.far.push(far);
 }
 const plants=collectCoursePlants(engine);for(const key of['shrubs','ferns','meadow','litter'])state[key+'Chunks']=indexWoodland(plants[key]);
 const saplings=state.alpine?createCourseSpruceGeometry():createUnderstoryGeometry();state.shrubWood=pooled(saplings.wood,wood,LIMITS.shrubBudget,group);state.shrubLeaves=pooled(saplings.leaves,state.alpine?spruceLeaves:leaves,LIMITS.shrubBudget,group);
 state.ferns=pooled(crossed(),new T.MeshStandardMaterial({map:fernTexture(),alphaTest:.35,side:T.DoubleSide,color:autumn?'#b0a77e':'#b7c6a0',roughness:1}),LIMITS.fernBudget,group);
 state.meadow=pooled(crossed(),new T.MeshLambertMaterial({map:meadowTexture(),alphaTest:.32,side:T.DoubleSide}),LIMITS.meadowBudget,group);
 const leaf=new T.CircleGeometry(1,5);leaf.rotateX(-Math.PI/2);state.litter=pooled(leaf,new T.MeshStandardMaterial({color:autumn?'#9c8059':'#7a7652',roughness:1,side:T.DoubleSide}),LIMITS.litterBudget,group);
 state.totals={trees:state.totalTrees,...Object.fromEntries(Object.entries(plants).map(([k,v])=>[k,v.length]))};state.near={trees:0,shrubs:0,ferns:0,meadow:0,litter:0};
 engine.courseVegetationStats={version:1,season:state.season,limits:LIMITS,totals:state.totals,near:state.near,meadowGroundVertices:state.groundBlendVertices??0};
}
function setFar(tree,hidden){const o=new T.Object3D();o.position.set(tree.x,tree.y,tree.z);o.rotation.y=tree.yaw;o.scale.set(hidden?0:tree.height*.65,hidden?0:tree.height,hidden?0:tree.height*.65);o.updateMatrix();tree.far.setMatrixAt(tree.farIndex,o.matrix);tree.far.instanceMatrix.needsUpdate=true;}
export function updateCourseVegetation(engine,distance,overview=false){
 const state=engine.courseVegetation;if(!state?.group)return;state.group.visible=!overview;
 if(state.groundMaterial)engine.localGroundMesh.material[0]=overview?engine.localGroundAerialMaterial:state.groundMaterial;
 // Only soften non-alpine woodland lighting. Keep distant alpine ridges visible
 // and let the independent El Tony pilot own lighting inside its reviewed range.
 if(!state.alpine&&(overview||!engine.pilotAt?.(distance))){const w=overview?0:vegetationLightWeight(engine.info.id,distance,engine.survey.segments);engine.hemisphere.intensity=T.MathUtils.lerp(2.1,1.45,w);engine.sun.intensity=T.MathUtils.lerp(2.3,2.05,w);engine.renderer.toneMappingExposure=T.MathUtils.lerp(1.12,1.07,w);if(!overview){engine.scene.fog.near=T.MathUtils.lerp(500,170,w);engine.scene.fog.far=T.MathUtils.lerp(1550,780,w);}}
 const p=engine.at(distance),epoch=engine.lastPresentationEpoch;if(Math.hypot(p.x-state.lastX,p.z-state.lastZ)<LIMITS.refreshMetres&&overview===state.lastOverview&&epoch===state.lastEpoch)return;
 state.lastX=p.x;state.lastZ=p.z;state.lastOverview=overview;state.lastEpoch=epoch;
 const trees=overview?[]:collectNearby(state.treeChunks,p.x,p.z,LIMITS.treeRadius,LIMITS.treeBudget),next=new Set(trees);
 for(const old of state.nearSet)if(!next.has(old))setFar(old,false);for(const tree of trees)if(!state.nearSet.has(tree))setFar(tree,true);state.nearSet=next;
 for(let i=0;i<state.kits.length;i++){const list=trees.filter(t=>i===3?t.kind==='spruce':t.kind!=='spruce'&&t.variant===i),transform=(o,t)=>o.scale.set(t.height*t.spread,t.height,t.height/t.spread);place(state.kits[i].wood,list,transform);place(state.kits[i].leaves,list,transform);}
 const nearby=(key,radius,budget)=>overview?[]:collectNearby(state[key+'Chunks'],p.x,p.z,radius,budget),shrubs=nearby('shrubs',LIMITS.shrubRadius,LIMITS.shrubBudget),ferns=nearby('ferns',LIMITS.fernRadius,LIMITS.fernBudget),meadow=nearby('meadow',LIMITS.meadowRadius,LIMITS.meadowBudget),litter=nearby('litter',LIMITS.litterRadius,LIMITS.litterBudget);
 place(state.shrubWood,shrubs,(o,v)=>o.scale.setScalar(v.size));place(state.shrubLeaves,shrubs,(o,v)=>o.scale.setScalar(v.size));place(state.ferns,ferns,(o,v)=>o.scale.set(v.size*1.3,v.size,v.size*1.3));place(state.meadow,meadow,(o,v)=>o.scale.set(v.size*1.4,v.size,v.size*1.4));place(state.litter,litter,(o,v)=>o.scale.set(v.size,1,v.size*.6));
 Object.assign(state.near,{trees:trees.length,shrubs:shrubs.length,ferns:ferns.length,meadow:meadow.length,litter:litter.length});
}
export async function prewarmCourseVegetation(engine){if(!engine.courseVegetation)return;try{await engine.renderer.compileAsync(engine.scene,engine.camera);engine.courseVegetationStats.prewarmStatus='complete';}catch{engine.courseVegetationStats.prewarmStatus='fallback';}}
