import assert from 'node:assert/strict';
import {RiderCameraMotion,riderCameraTargets,physicalSpeedMps} from '../../src/MTBIndoorBern/Scene/rider-camera.js';
import {flowCueSamples,FLOW_LIMITS,buildTrailFlow,updateTrailFlow} from '../../src/MTBIndoorBern/Scene/trail-flow.js';
import * as T from '../../src/MTBIndoorBern/Scene/vendor/three.module.js';
import {createRouteSampler} from '../../src/MTBIndoorBern/Scene/route-sampling.js';

const close=(a,b,tolerance=1e-9)=>assert.ok(Math.abs(a-b)<=tolerance,`${a} should match ${b}`);
const turn=(curvature=0,grade=0)=>({length:1000,
 sample(d){d=Math.max(0,Math.min(this.length,d));return {d,x:curvature?(1-Math.cos(d*curvature))/curvature:0,y:grade*d,z:curvature?Math.sin(d*curvature)/curvature:d};},
 frame(d){const point=this.sample(d);return {point,tangent:{x:Math.sin(point.d*curvature),y:grade,z:Math.cos(point.d*curvature)},curvature};}});
const ride={presentationEpoch:'ride',presentationFresh:true,presentation:{stableCamera:true},physicalSpeedKmh:36,speed:36};

close(physicalSpeedMps(ride),10);
close(physicalSpeedMps({...ride,demo:true,demoSpeed:8,speed:288}),10);
close(physicalSpeedMps({demo:true,demoSpeed:8,speed:288}),10);
close(physicalSpeedMps({demo:true,practice:true,demoSpeed:8,speed:36}),10);
for(const value of [NaN,Infinity,-3])assert.equal(physicalSpeedMps({speed:value}),0);

const straight=turn(),positiveTurn=turn(.025),negativeTurn=turn(-.025);
// Clamped look-ahead at the finish has zero length. Preserve the final route
// tangent rather than treating atan2(0,0) as an instruction to look north.
for(const direction of [1,-1]){
 const route=turn(direction*.025),end=riderCameraTargets(route,route.length,{speed:8});
 const before=riderCameraTargets(route,route.length-.0001,{speed:8});
 close(end.heading,end.bodyHeading);
 assert.ok(Math.abs(Math.atan2(Math.sin(end.heading-before.heading),Math.cos(end.heading-before.heading)))<.0001,'the finish cannot introduce a last-frame yaw kick');
}
const baseline=riderCameraTargets(straight,80,{speed:10});
close(baseline.heading,0);close(baseline.roll,0);close(baseline.bikeYaw,0);close(baseline.eyeBob,0);
assert.ok(baseline.fov>67&&baseline.fov<70);
for(const speed of [0,2,8,20,100]){
 const a=riderCameraTargets(positiveTurn,80,{speed,stable:true,roughness:1}),b=riderCameraTargets(negativeTurn,80,{speed,stable:true,roughness:1});
 close(a.roll,-b.roll);close(a.bikeYaw,-b.bikeYaw);close(a.bikeRoll,-b.bikeRoll);
 assert.ok(Math.abs(a.roll)<=.23*.12+.00001,'stable head lean stays below 1.6 degrees');
 assert.ok(Math.abs(a.bikeRoll)>=Math.abs(a.roll),'bike banks independently of the stable head');
 assert.ok(Math.abs(a.bikeYaw)<=.17&&Math.abs(a.bikeY)<=.006);
 assert.ok(a.fov>=67&&a.fov<=70);
}
// Verify the actual Three.js transform, not just left/right numeric symmetry.
// Looking along world +Z, camera-local right points toward world -X; a positive
// heading curvature bends toward world +X (rider-left), and both lean and the
// steering assembly must follow that bend.
for(const curvature of [.025,-.025])for(const speed of [2,10]){
 const target=riderCameraTargets(turn(curvature),0,{speed,stable:true});
 const head=new T.PerspectiveCamera();head.lookAt(Math.sin(target.heading),Math.tan(target.pitch),Math.cos(target.heading));head.rotateZ(target.roll);
 const cockpit=new T.Group();cockpit.rotation.set(target.bikePitch,target.bikeYaw,target.bikeRoll,'YXZ');head.add(cockpit);head.updateMatrixWorld(true);
 const forward=new T.Vector3(0,0,-1).transformDirection(cockpit.matrixWorld),turnDirection=new T.Vector3(Math.sign(curvature),0,0);
 const headUp=new T.Vector3(0,1,0).transformDirection(head.matrixWorld),bikeUp=new T.Vector3(0,1,0).transformDirection(cockpit.matrixWorld);
 assert.ok(forward.dot(turnDirection)>0,'cockpit steering points into the physical bend, including at low speed');
 assert.ok(headUp.dot(turnDirection)>0&&bikeUp.dot(turnDirection)>0,'head and bicycle bank into the same physical bend');
 close(Math.atan2(forward.x,forward.z),Math.atan(curvature*1.13),.003);
}
const stable=riderCameraTargets(positiveTurn,90,{speed:12,stable:true,roughness:1});
const natural=riderCameraTargets(positiveTurn,90,{speed:12,stable:false,roughness:1});
assert.ok(Math.abs(stable.roll)<Math.abs(natural.roll));assert.equal(stable.eyeBob,0);
assert.ok(Math.abs(natural.eyeBob)<.0014,'optional head surface movement remains below 1.4 mm');
for(const grade of [-.8,-.2,0,.2,.8])assert.ok(Math.abs(riderCameraTargets(turn(0,grade),80,{speed:9}).pitch)<=.29);
// The averaging window spans more than half a circle on a tight turnaround.
// Its lean and steering must keep following the bend through heading +/-PI,
// never reverse just because the endpoint difference wraps to the other sign.
for(const curvature of [1.25,-1.25]){
 const route=turn(curvature),motion=new RiderCameraMotion();
 for(let n=0;n<=120;n++){
  const d=10+2*n/60,target=riderCameraTargets(route,d,{speed:2}),pose=motion.update(route,d,1/60,'ride',{...ride,physicalSpeedKmh:7.2});
  assert.ok(target.curvature*curvature>0,'a sustained hairpin keeps its signed curvature beyond 180 degrees');
  assert.ok(target.steering*curvature>0&&pose.bikeRoll*curvature>0,'the cockpit cannot counter-bank or counter-steer halfway through the hairpin');
 }
}
// The same physical curve on an intentionally stretched distance axis must
// produce identical preview, grade and steering windows.
const arcCurve=turn(.025,.1);arcCurve.advance=(d,metres)=>Math.max(0,Math.min(1000,d+metres/Math.sqrt(1.01)));
const stretched={length:2000,
 sample(d){const p=arcCurve.sample(d/2);return {...p,d:p.d*2};},
 frame(d){const f=arcCurve.frame(d/2);return {...f,point:{...f.point,d:f.point.d*2}};},
 advance(d,metres){return arcCurve.advance(d/2,metres)*2;}};
const physicalPose=riderCameraTargets(arcCurve,80,{speed:10}),stretchedPose=riderCameraTargets(stretched,160,{speed:10});
for(const field of ['heading','pitch','curvature','roll','bikeYaw','bikeRoll'])close(stretchedPose[field],physicalPose[field]);

const camera=new RiderCameraMotion();
let pose=camera.update(positiveTurn,80,1/30,'ride',ride,()=>0,1);assert.equal(pose.reset,true);
for(let i=1;i<=20;i++){
 const next=camera.update(positiveTurn,80+i/3,1/30,'ride',ride,()=>0,1);
 assert.ok(next.heading>pose.heading,'constant curve cannot fishtail or alternate heading');
 assert.ok(next.heading-pose.heading<.01,'continuous local tangent advances smoothly');pose=next;
}
const demo=new RiderCameraMotion().update(positiveTurn,80,1/30,'demo',{...ride,demo:true,demoSpeed:8,speed:288},()=>0,1);
const real=new RiderCameraMotion().update(positiveTurn,80,1/30,'ride',ride,()=>0,1);
for(const field of ['fov','heading','roll','bikeYaw','bikeRoll','bikeY','physicalSpeed'])close(demo[field],real[field]);
const paused=camera.update(positiveTurn,90,1/30,'paused',ride,()=>0,1);
assert.equal(paused.moving,false);assert.equal(paused.bikeYaw,0);assert.equal(paused.bikeY,0);assert.equal(paused.fov,67);
assert.deepEqual(camera.update(positiveTurn,90,1/30,'paused',ride,()=>0,1),{...paused,reset:false});
const stale=camera.update(positiveTurn,90,1/30,'ride',{...ride,presentationFresh:false},()=>0,1);
assert.equal(stale.moving,false);assert.equal(stale.roll,0);assert.equal(stale.physicalSpeed,0);
assert.equal(camera.update(negativeTurn,400,1/30,'ride',{...ride,presentationEpoch:'seek'},()=>0,1).reset,true);
assert.equal(camera.update(negativeTurn,80,1/30,'ride',ride,()=>0,1).reset,true,'backwards seek resets state');
assert.equal(camera.update(negativeTurn,80,1/30,'ride',ride,()=>0,1,true).reset,true,'aerial transition resets state');
for(const fps of [30,60]){
 const motion=new RiderCameraMotion();motion.update(straight,80,1/fps,'ride',{...ride,physicalSpeedKmh:0});
 for(let i=0;i<fps;i++)motion.update(straight,80+i/fps,1/fps,'ride',ride);
 close(motion.value.fov,67+(baseline.fov-67)*(1-Math.exp(-1/.65)),1e-9);
}

// A tight but coherent bend must keep the nearby ridden line in the central
// view, rather than aiming at the forest outside it. Project the road through
// the actual Three.js eye transform after the camera has settled; testing both
// directions and render rates also covers sign and orientation-lag mistakes.
for(const curvature of [.27,-.27])for(const fps of [30,60,120]){
 const route=turn(curvature),motion=new RiderCameraMotion();let pose,d;
 for(let n=0;n<=fps;n++){
  d=10+8*n/fps;pose=motion.update(route,d,1/fps,'ride',{...ride,physicalSpeedKmh:28.8});
 }
 const point=route.sample(d),eye=new T.PerspectiveCamera(pose.fov,16/9,.1,1000);
 eye.position.set(point.x,point.y+pose.eyeHeight,point.z);
 eye.lookAt(point.x+Math.sin(pose.heading)*12,eye.position.y+Math.tan(pose.pitch)*12,point.z+Math.cos(pose.heading)*12);
 eye.rotateZ(pose.roll);eye.updateMatrixWorld(true);
 const ahead=route.sample(d+4),projected=new T.Vector3(ahead.x,ahead.y,ahead.z).project(eye);
 assert.ok(Math.abs(projected.x)<.36,'the trail four metres ahead stays in the central 36% of the view through a tight turn');
 assert.ok(projected.y>-1&&projected.y<1&&projected.z>-1&&projected.z<1,'the same nearby trail point remains in front of the camera and on screen');
}

// A real sparse-route spline must not reintroduce the old heading steps at
// source vertices or twitch the handlebars at its denser derivative knots.
const points=Array.from({length:17},(_,i)=>{const d=i*5;return {d,x:20*Math.sin(d/20),z:20*(1-Math.cos(d/20)),y:Math.sin(d/30),alt:400+Math.sin(d/30),grade:0};});
const actual=createRouteSampler({length:80,points});
for(let d=.5;d<80;d+=.5){
 const a=riderCameraTargets(actual,d-.0001,{speed:8}),b=riderCameraTargets(actual,d+.0001,{speed:8});
 assert.ok(Math.abs(Math.atan2(Math.sin(b.heading-a.heading),Math.cos(b.heading-a.heading)))<.001,'no yaw discontinuity across spline knots');
 assert.ok(Math.abs(b.bikeYaw-a.bikeYaw)<.001,'spatial bend average keeps steering continuous at derivative knots');
}

const surface=()=>({width:1.1,surface:'leaves',forest:true}),ground=(x,z)=>x*.2+z*.01;
const cues=flowCueSamples(straight,80,surface,ground),later=flowCueSamples(straight,81,surface,ground);
assert.ok(cues.length>30&&cues.length<=FLOW_LIMITS.stones+FLOW_LIMITS.leaves);
for(const cue of cues){
 close(cue.y,ground(cue.x,cue.z)+.003);assert.ok(Math.abs(cue.x)>.55,'objects remain outside the ridden centreline');
 const same=later.find(item=>item.id===cue.id);if(same)for(const key of ['x','y','z','angle','size'])close(cue[key],same[key]);
}
assert.equal(flowCueSamples(straight,80,surface,ground,()=>0,()=>true).length,0,'feature clearance rejects props');
assert.ok(flowCueSamples(straight,0,surface,ground).every(cue=>cue.d>=0));
assert.ok(flowCueSamples(straight,999,surface,ground).every(cue=>cue.d<=1000));
for(const invalid of [NaN,Infinity,-Infinity])assert.equal(flowCueSamples(straight,invalid,surface,ground).length,0);
assert.ok(flowCueSamples(straight,80,()=>({width:3,surface:'asphalt',forest:true}),ground).every(cue=>!cue.leaf));
const renderer={scene:new T.Scene(),routeSampler:straight,localGround:ground};buildTrailFlow(renderer);
renderer.trailFlow.stones.geometry.computeBoundingBox();close(renderer.trailFlow.stones.geometry.boundingBox.min.y,0,1e-7);
for(const d of [0,10,80,400,999]){
 updateTrailFlow(renderer,d,false,surface);
 assert.ok(renderer.trailFlow.stones.count<=FLOW_LIMITS.stones&&renderer.trailFlow.leaves.count<=FLOW_LIMITS.leaves);
 for(const mesh of[renderer.trailFlow.stones,renderer.trailFlow.leaves])assert.ok([...mesh.instanceMatrix.array].every(Number.isFinite));
}
updateTrailFlow(renderer,999,true,surface);assert.equal(renderer.trailFlow.group.visible,false);
console.log('Rider-camera checks passed: continuous turn direction, independent cockpit, physical-speed FOV, stable head, frame-rate independence, lifecycle resets and fixed grounded near-flow pools.');
