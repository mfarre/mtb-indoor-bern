import assert from 'node:assert/strict';
import {RiderCameraMotion} from '../../src/MTBIndoorBern/Scene/rider-camera.js';
const flat={length:100,sample:d=>({d,x:0,y:0,z:d}),frame(d){return {point:this.sample(d),tangent:{x:0,y:0,z:1},curvature:0};},advance:(d,m)=>Math.max(0,Math.min(100,d+m)),metresBetween:(a,b)=>b-a};
const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const mound=d=>{const t=(d-20)/15.5;return t<0||t>1?0:t<.34?smooth(t/.34):t<=.6?1:1-smooth((t-.6)/.4);};
const state=(speed,rate=1,extra={})=>({demo:true,demoSpeed:rate,physicalSpeedKmh:speed*3.6,presentationEpoch:'contact',presentationFresh:true,presentation:{stableCamera:true},...extra});
function run(fps,speed,rate=1,sampler=flat,feature=mound){
 const motion=new RiderCameraMotion(),samples=[];let maximum=0;
 for(let i=0;i<fps*15/rate;i++){
  const d=10+i/fps*speed*rate;if(d>65)break;
  const pose=motion.update(sampler,d,1/fps,'demo',state(speed,rate),feature);
  assert.ok(Number.isFinite(pose.supportLift)&&pose.supportLift>=0,'support cannot place the eye below the surface');
  maximum=Math.max(maximum,pose.supportLift);samples.push({d,pose});
 }
 return {maximum,samples,motion};
}
assert.equal(run(60,2).maximum,0,'slow passage stays in contact');
const low=run(60,10),high=run(60,14);
assert.ok(low.maximum>.02&&high.maximum>low.maximum,'contact loss derives from physical speed and the actual mound');
for(const fps of [12,30,120,144,240])assert.ok(Math.abs(run(fps,14).maximum-high.maximum)<.01,'contact response is stable across frame rates');
assert.ok(Math.abs(run(60,14,8).maximum-high.maximum)<.025,'demo acceleration does not invent a faster takeoff');
const terrain={...flat,sample:d=>({d,x:0,y:mound(d),z:d})};
assert.equal(run(60,14,1,terrain,()=>0).maximum,0,'ordinary route elevation cannot trigger invented flight');
const stopped=new RiderCameraMotion();
for(let i=0;i<180;i++)assert.equal(stopped.update(flat,22,1/60,'demo',state(8),mound).supportLift,0,'a fixed position with reported speed cannot launch');
for(const fraction of [.5,.8]){
 const motion=new RiderCameraMotion();
 for(let i=0;i<150;i++){
  const d=19+i*8/60*fraction;if(d>24)break;
  assert.equal(motion.update(flat,d,1/60,'demo',state(8),mound).supportLift,0,'interpolated travel cannot falsely launch from a rising toe');
 }
}
const zeroStep=new RiderCameraMotion();zeroStep.update(flat,30,1/60,'demo',state(8),mound);
assert.equal(zeroStep.update(flat,30.1,0,'demo',state(8),mound).supportLift,0,'zero elapsed time cannot launch');
for(const transition of [{mode:'paused'},{presentationFresh:false},{presentationEpoch:'seek'},{recovery:2,frontLockCamera:{active:true}}]){
 const motion=new RiderCameraMotion();let flying;
 for(let i=0;i<300;i++){const d=18+i*14/60;const pose=motion.update(flat,d,1/60,'demo',state(14),mound);if(pose.supportLift>.05){flying={d,pose};break;}}
 assert.ok(flying);
 const next=motion.update(flat,flying.d,1/60,transition.mode??'demo',state(14,1,transition),mound);
 assert.equal(next.supportLift,0,'pause/stale/seek/crash clears any previous airborne lift');
}
for(const sample of high.samples.filter(s=>s.d>45))assert.equal(sample.pose.supportLift,0,'landing does not add a rebound');
console.log('Built-feature contact checks passed: physical-speed release, no stationary/ordinary-terrain launch, FPS/demo consistency, clearance, landing and lifecycle reset.');
