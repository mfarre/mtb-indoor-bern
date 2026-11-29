// Presentation only. Distances and speeds are metres and metres/second.
// This module never changes route position, grip, trainer load or ride time.
const finite=(value,fallback=0)=>typeof value==='number'&&Number.isFinite(value)?value:fallback;
const clamp=(value,low,high)=>Math.max(low,Math.min(high,finite(value,low)));
const angle=value=>Math.atan2(Math.sin(value),Math.cos(value));
const mix=(a,b,t)=>a+(b-a)*t;
const heading=frame=>Math.atan2(frame.tangent.x,frame.tangent.z);

export function physicalSpeedMps(state={}) {
 if(Number.isFinite(state.physicalSpeedKmh))return clamp(state.physicalSpeedKmh/3.6,0,30);
 const rate=state.demo&&!state.practice?clamp(state.demoSpeed??1,1,8):1;
 return clamp(finite(state.speed)/3.6/rate,0,30);
}

export function riderCameraTargets(sampler,distance,{speed=0,moving=true,stable=true,roughness=0,featureHeight=()=>0}={}) {
 const d=clamp(distance,0,sampler.length),frame=sampler.frame(d),bodyHeading=heading(frame);
 const advance=metres=>sampler.advance?sampler.advance(d,metres):clamp(d+metres,0,sampler.length);
 const velocity=moving?clamp(speed,0,30):0;
 const before=sampler.sample(advance(-2.4)),after=sampler.sample(advance(2.4));
 const horizontal=Math.hypot(after.x-before.x,after.z-before.z);
 const rise=after.y+finite(featureHeight(after.d))-before.y-finite(featureHeight(before.d));
 const gradePitch=Math.atan2(rise,Math.max(.1,horizontal));
 // The path is C1; second derivatives can change at spline knots. Average
 // heading over a short physical span so those knots cannot twitch the bars.
 const bendBefore=sampler.frame(advance(-1.8)),bendAfter=sampler.frame(advance(1.8));
 const bendSpan=Math.hypot(bendAfter.point.x-bendBefore.point.x,bendAfter.point.z-bendBefore.point.z);
 // A tight hairpin can turn over 180 degrees within that span. Unwrap small
 // increments so its sustained turn cannot become an opposite lean/steer.
 let bendAngle=0,previousHeading=heading(bendBefore);
 for(const localFrame of [sampler.frame(advance(-.9)),frame,sampler.frame(advance(.9)),bendAfter]){
  const localHeading=heading(localFrame);bendAngle+=angle(localHeading-previousHeading);previousHeading=localHeading;
 }
 const curvature=clamp(bendAngle/Math.max(.1,bendSpan),-.4,.4);
 // A short gaze point anticipates a bend without looking across the hairpin.
 // Tight bends shorten the preview instead of magnifying the local tangent.
 const previewMetres=clamp((2.3+Math.min(velocity,15)*.28)/(1+Math.abs(curvature)*3.5),1.25,6);
 const preview=sampler.sample(advance(previewMetres));
 const previewX=preview.x-frame.point.x,previewZ=preview.z-frame.point.z;
 // At the finish the look-ahead point coincides with the bike. atan2(0,0)
 // would invent a last-frame glance toward world north instead of the trail.
 const previewHeading=Math.hypot(previewX,previewZ)>1e-6?Math.atan2(previewX,previewZ):bodyHeading;
 const headHeading=bodyHeading+clamp(angle(previewHeading-bodyHeading),-.35,.35);
 const bodyBank=moving?clamp(Math.atan(curvature*velocity*velocity/9.81),-.23,.23):0;
 const headRoll=bodyBank*(stable?.12:.24);
 const movingWeight=Math.min(1,velocity/7),surface=clamp(roughness,0,1);
 // Deterministic millimetre-scale suspension at the bars, not constant head bob.
 const suspension=moving?movingWeight*surface*(Math.sin(d*5.3)*.004+Math.sin(d*9.7+.8)*.002):0;
 return {heading:headHeading,pitch:clamp(gradePitch*(stable?.45:.58)-.045,-.29,.23),roll:headRoll,
  eyeHeight:1.62,eyeBob:stable?0:suspension*.22,
  fov:67+(stable?3:4.5)*Math.tanh(velocity/11),
  bikeYaw:moving?clamp(angle(bodyHeading-headHeading)+Math.atan(curvature*1.13),-.17,.17):0,
  bikeRoll:bodyBank-headRoll,bikePitch:moving?clamp(gradePitch*.18,-.07,.07):0,
  bikeX:moving?Math.sin(bodyBank)*.035:0,bikeY:suspension,physicalSpeed:velocity,curvature,bodyHeading,steering:Math.atan(curvature*1.13)};
}

export class RiderCameraMotion {
 constructor(){this.reset();}
 reset(){this.previous=null;this.value=null;this.contact=null;}
 support(sampler,distance,dt,moving,speed,featureHeight,reset,rate) {
  const height=d=>sampler.sample(d).y+finite(featureHeight(d)),ground=height(distance);
  if(reset||!moving||!this.contact||!this.previous){this.contact={y:ground,velocity:0,airborne:false};return {supportLift:0,airborne:false};}
  const previous=this.previous.distance;
  const travelled=sampler.metresBetween?Math.max(0,sampler.metresBetween(previous,distance)):Math.max(0,distance-previous);
  // Position interpolation can advance less than one render-frame's travel.
  // Use one consistent physical clock for both support slope and trajectory.
  const elapsed=speed>.5?travelled/speed:dt;
  if(dt<=0||!Number.isFinite(elapsed)||elapsed>Math.max(.25,dt*rate*2.5)){
   this.contact={y:ground,velocity:0,airborne:false};return {supportLift:0,airborne:false};
  }
  const count=Math.max(1,Math.min(64,Math.ceil(elapsed*120))),h=elapsed/count;
  let d0=previous;
  for(let i=1;i<=count;i++){
   const d1=sampler.advance?sampler.advance(previous,travelled*i/count):previous+(distance-previous)*i/count;
   const surface=height(d1),c=this.contact;
   if(c.airborne){
    c.y+=c.velocity*h-.5*9.81*h*h;c.velocity-=9.81*h;
    if(c.y<=surface){c.y=surface;c.velocity=0;c.airborne=false;}
   }else{
    c.y=surface;
    // Only constructed features can release contact. Ordinary GPS elevation
    // and road roughness never create invented flight or a periodic bounce.
    if(travelled>1e-7&&speed>.5&&Math.max(finite(featureHeight(d0)),finite(featureHeight(d1)))>.001){
     const before=sampler.advance?sampler.advance(d0,-.10):Math.max(0,d0-.10),after=sampler.advance?sampler.advance(d0,.10):Math.min(sampler.length,d0+.10);
     const span=sampler.metresBetween?sampler.metresBetween(before,after):after-before;
     const velocity=(height(after)-height(before))/Math.max(.001,span)*speed;
     const free=height(d0)+velocity*h-.5*9.81*h*h;
     if(free>surface+Math.max(1e-9,.05*h*h)){c.y=free;c.velocity=velocity-9.81*h;c.airborne=true;}
    }
   }
   d0=d1;
  }
  // This is a camera/cockpit contact visualization, not added ride physics.
  // Land without an invented rebound and keep the eye above the same surface.
  return {supportLift:Math.max(0,this.contact.y-ground),airborne:this.contact.airborne};
 }
 update(sampler,distance,dt,mode,state={},featureHeight=()=>0,roughness=0,overview=false) {
  const fresh=state.presentationFresh!==false,moving=(mode==='ride'||mode==='demo')&&!state.busy&&fresh;
  const speed=physicalSpeedMps(state),step=clamp(dt,0,.12),epoch=state.presentationEpoch??'';
  const previous=this.previous,rate=state.demo&&!state.practice?clamp(state.demoSpeed??1,1,8):1;
  const discontinuity=!previous||epoch!==previous.epoch||mode!==previous.mode||fresh!==previous.fresh||overview!==previous.overview||
   !Number.isFinite(distance)||distance<previous.distance-.001||Math.abs(distance-previous.distance)>Math.max(8,speed*step*rate*3+2);
  const target=riderCameraTargets(sampler,distance,{speed,moving,stable:state.presentation?.stableCamera!==false,roughness,featureHeight});
  const support=this.support(sampler,distance,step,moving&&!state.frontLockCamera?.active&&!(state.recovery>0),speed,featureHeight,discontinuity,rate);
  if(support.airborne){
   const roadPitch=Math.atan(sampler.frame(distance).tangent.y);
   const unload=clamp(support.supportLift/.1,0,1);
   target.pitch=mix(target.pitch,clamp(roadPitch*(state.presentation?.stableCamera!==false ? .45 : .58)-.045,-.29,.23),unload);
   target.bikePitch=mix(target.bikePitch,clamp(Math.atan2(this.contact.velocity,Math.max(.5,speed))*.18,-.07,.07),unload);
  }
  if(discontinuity||!moving||!this.value)this.value={...target};
  else {
   const response=1-Math.exp(-step/ .16),bikeResponse=1-Math.exp(-step/ .09),fovResponse=1-Math.exp(-step/ .65);
   const old=this.value;
   // Integrate eye orientation over physical travel time in accelerated demo,
   // keeping the same gaze at a given place rather than dragging it backwards.
   const travelled=sampler.metresBetween?Math.max(0,sampler.metresBetween(previous.distance,distance)):Math.max(0,distance-previous.distance);
   const eyeStep=rate>1&&speed>.4?Math.min(step*rate,travelled/speed):step;
   const stable=state.presentation?.stableCamera!==false,yawError=angle(target.heading-old.heading);
   const yawStep=clamp(yawError*(1-Math.exp(-eyeStep/(stable?.08:.055))),-eyeStep*2.8,eyeStep*2.8);
   const eyeHeading=old.heading+yawStep;
   const cockpitTarget=clamp(angle(target.bodyHeading-eyeHeading)+target.steering,-.26,.26);
   this.value={...target,heading:eyeHeading,pitch:mix(old.pitch,target.pitch,response),roll:mix(old.roll,target.roll,response),
    fov:mix(old.fov,target.fov,fovResponse),bikeYaw:mix(old.bikeYaw,cockpitTarget,bikeResponse),
    bikeRoll:mix(old.bikeRoll,target.bikeRoll,bikeResponse),bikePitch:mix(old.bikePitch,target.bikePitch,bikeResponse)};
  }
  this.previous={epoch,mode,fresh,overview,distance:finite(distance)};
  return {...this.value,...support,reset:discontinuity,moving};
 }
}
