import * as T from './vendor/three.module.js';

// Small world-fixed verge details provide near parallax without screen-space
// streaks, moving scenery or speed-scaled geometry. Pools have a fixed budget.
export const FLOW_LIMITS=Object.freeze({spacing:1.6,behind:5,ahead:43,stones:192,leaves:144});
const fract=value=>value-Math.floor(value);
const hash=(cell,salt)=>fract(Math.sin(cell*127.1+salt*311.7)*43758.5453123);
const smooth=value=>{const x=Math.max(0,Math.min(1,value));return x*x*(3-2*x);};

export function flowCueSamples(sampler,distance,surfaceAt,groundHeight,featureHeight=()=>0,keepClear=()=>false) {
 if(!Number.isFinite(distance)||!Number.isFinite(sampler.length)||sampler.length<=0)return [];
 const cues=[],first=Math.floor((distance-FLOW_LIMITS.behind)/FLOW_LIMITS.spacing),last=Math.ceil((distance+FLOW_LIMITS.ahead)/FLOW_LIMITS.spacing);
 for(let cell=first;cell<=last;cell++)for(let side of[-1,1]){
  const d=(cell+hash(cell,side+3)*.7)*FLOW_LIMITS.spacing;
  if(d<0||d>sampler.length)continue;
  const frame=sampler.frame(d),p=frame.point,s=surfaceAt(d),half=Math.max(.3,(s.width??2.8)/2);
  const offset=side*(half+.12+hash(cell,side+7)*.8),x=p.x-frame.tangent.z*offset,z=p.z+frame.tangent.x*offset;
  if(keepClear(x,z))continue;
  const ground=groundHeight(x,z),y=Number.isFinite(ground)?ground:p.y+featureHeight(d);
  const ahead=d-distance,fade=smooth((ahead+FLOW_LIMITS.behind)/2)*smooth((FLOW_LIMITS.ahead-ahead)/9);
  if(fade<=0)continue;
  const size=.024+hash(cell,side+11)*.05;
  cues.push({id:cell*2+(side>0?1:0),d,x,y:y+.003,z,size,angle:hash(cell,side+17)*Math.PI*2,fade,
   leaf:!!s.forest&&s.surface!=='asphalt'&&hash(cell,side+23)>.37,tint:hash(cell,side+29)});
 }
 return cues;
}

export function buildTrailFlow(renderer) {
 const stoneGeometry=new T.DodecahedronGeometry(1,0);stoneGeometry.computeBoundingBox();stoneGeometry.translate(0,-stoneGeometry.boundingBox.min.y,0);
 const group=new T.Group(),stones=new T.InstancedMesh(stoneGeometry,new T.MeshStandardMaterial({color:'#93917f',roughness:1}),FLOW_LIMITS.stones);
 const leafGeometry=new T.CircleGeometry(1,5);leafGeometry.rotateX(-Math.PI/2);
 const leaves=new T.InstancedMesh(leafGeometry,new T.MeshStandardMaterial({color:'#aa8c61',roughness:1,side:T.DoubleSide}),FLOW_LIMITS.leaves);
 for(const mesh of[stones,leaves]){mesh.count=0;mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);group.add(mesh);}
 renderer.scene.add(group);renderer.trailFlow={group,stones,leaves,lastDistance:-Infinity,dummy:new T.Object3D(),color:new T.Color(),count:0};
}

export function updateTrailFlow(renderer,distance,overview,surfaceAt) {
 const state=renderer.trailFlow;if(!state)return;state.group.visible=!overview;
 if(overview||Math.abs(distance-state.lastDistance)<.2)return;
 const samples=flowCueSamples(renderer.routeSampler,distance,surfaceAt,(x,z)=>renderer.localGround?renderer.localGround(x,z)-.025:renderer.height(x,z),d=>renderer.featureHeight?.(d)??0,(x,z)=>renderer.gurtenKeepClear?.(x,z)??false);
 let stoneCount=0,leafCount=0;
 for(const cue of samples){
  const mesh=cue.leaf?state.leaves:state.stones,index=cue.leaf?leafCount:stoneCount;
  if(index>=(cue.leaf?FLOW_LIMITS.leaves:FLOW_LIMITS.stones))continue;
  const scale=cue.size*cue.fade,o=state.dummy;
  o.position.set(cue.x,cue.y,cue.z);o.rotation.set(0,cue.angle,0);o.scale.set(scale*(cue.leaf?1.7:1),scale*(cue.leaf?1:.32),scale*(cue.leaf?.8:1.25));o.updateMatrix();mesh.setMatrixAt(index,o.matrix);
  state.color.set(cue.leaf?'#b29468':'#9b998a').multiplyScalar(.65+cue.tint*.4);mesh.setColorAt(index,state.color);
  if(cue.leaf)leafCount++;else stoneCount++;
 }
 for(const [mesh,count]of[[state.stones,stoneCount],[state.leaves,leafCount]]){mesh.count=count;mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;}
 state.lastDistance=distance;state.count=stoneCount+leafCount;
}
