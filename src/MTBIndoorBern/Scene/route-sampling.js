// Deterministic parity with RouteGeometry.cs. The recorded distance axis stays
// unchanged so sectors, photos and built features retain their original anchors.
export const ROUTE_GEOMETRY_VERSION=4;
const cache=new WeakMap(),norm=(x,z)=>Math.sqrt(x*x+z*z);
function segment(ds,d){let lo=0,hi=ds.length-1;while(hi-lo>1){const mid=Math.floor((lo+hi)/2);if(ds[mid]<=d)lo=mid;else hi=mid;}return lo;}
function grid(source,length,step){const values=new Set(source);for(let d=0;d<length;d+=step)values.add(d);values.add(length);const result=[];for(const value of [...values].sort((a,b)=>a-b))if(!result.length||value-result.at(-1)>1e-6)result.push(value);result[result.length-1]=length;return result;}
function axis(ds,values,monotone=true){
 const n=ds.length,h=[],delta=[],slopes=Array(n).fill(0);
 for(let i=0;i<n-1;i++){h.push(ds[i+1]-ds[i]);delta.push((values[i+1]-values[i])/h[i]);}
 function end(h0,h1,d0,d1){const value=((2*h0+h1)*d0-h0*d1)/(h0+h1);if(Math.sign(value)!==Math.sign(d0))return 0;return Math.sign(d0)!==Math.sign(d1)&&Math.abs(value)>3*Math.abs(d0)?3*d0:value;}
 if(n===2)slopes[0]=slopes[1]=delta[0];
 else if(!monotone){slopes[0]=delta[0];slopes[n-1]=delta.at(-1);for(let i=1;i<n-1;i++)slopes[i]=(h[i]*delta[i-1]+h[i-1]*delta[i])/(h[i-1]+h[i]);}
 else{
  slopes[0]=end(h[0],h[1],delta[0],delta[1]);slopes[n-1]=end(h.at(-1),h.at(-2),delta.at(-1),delta.at(-2));
  for(let i=1;i<n-1;i++){if(delta[i-1]===0||delta[i]===0||Math.sign(delta[i-1])!==Math.sign(delta[i]))continue;const w1=2*h[i]+h[i-1],w2=h[i]+2*h[i-1];slopes[i]=(w1+w2)/(w1/delta[i-1]+w2/delta[i]);}
 }
 return d=>{const i=segment(ds,d),width=ds[i+1]-ds[i],t=(d-ds[i])/width,a=values[i],b=slopes[i]*width,c=3*(values[i+1]-a)-2*b-slopes[i+1]*width,e=2*(a-values[i+1])+b+slopes[i+1]*width;return{value:a+t*(b+t*(c+t*e)),first:(b+t*(2*c+3*e*t))/width,second:(2*c+6*e*t)/(width*width)};};
}
// Source-spaced tangent fillets avoid the countersteering and sub-metre yaw
// spikes introduced by clipping a dense smoothing filter around GPS corners.
function horizontalPath(source,hints=null){
 const add=(a,b)=>[a[0]+b[0],a[1]+b[1]],sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],mul=(a,s)=>[a[0]*s,a[1]*s],len=a=>norm(a[0],a[1]),unit=a=>len(a)>1e-10?mul(a,1/len(a)):[0,1],left=a=>[-a[1],a[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1],cross=(a,b)=>a[0]*b[1]-a[1]*b[0],rot=(a,t)=>[a[0]*Math.cos(t)-a[1]*Math.sin(t),a[0]*Math.sin(t)+a[1]*Math.cos(t)],turn=(a,b,c)=>Math.atan2(cross(sub(b,a),sub(c,b)),dot(sub(b,a),sub(c,b)));
 const turns=hints?.compoundTurns??[],anchors=new Set();let lastTo=-1;
 if(hints!==null&&(typeof hints!=='object'||Array.isArray(hints)||hints.version!==1||('compoundTurns'in hints&&!Array.isArray(hints.compoundTurns))||turns.length>16))throw Error('Invalid course geometry hints.');
 for(const h of turns){if(!h||!['from','to','radius','maxDeviation'].every(k=>Number.isFinite(h[k]))||h.from<=0||h.to>=source.at(-1).d||h.to<=h.from||h.to-h.from>200||h.from<=lastTo||h.radius<.5||h.radius>50||h.maxDeviation<=0||h.maxDeviation>10||typeof h.reason!=='string'||!h.reason.trim()||!source.some(p=>p.d===h.from)||!source.some(p=>p.d===h.to))throw Error('Invalid course compound-turn hint.');anchors.add(h.from);anchors.add(h.to);lastTo=h.to;}
 const vertices=[];
 // Millimetre-rounded straight samples beside a retained GPX corner must not
 // squeeze its fillet. Preserve all source/elevation anchors; collapse only
 // horizontal redundancy with a <25 cm leg, <=2 mm error and <0.02 rad turn.
 for(const point of source){const next={d:point.d,p:[point.x,point.z]};while(vertices.length>=2){if(anchors.has(vertices.at(-1).d))break;const a=vertices.at(-2).p,b=vertices.at(-1).p,u=sub(b,a),v=sub(next.p,b),area=Math.abs(cross(u,v)),chord=len(sub(next.p,a)),forward=dot(u,v),redundant=Math.min(len(u),len(v))<.25&&area<=.002*chord&&Math.abs(Math.atan2(cross(u,v),forward))<.02;if((area>1e-7*Math.max(1,chord)&&!redundant)||forward<0)break;vertices.pop();}vertices.push(next);}
 const count=vertices.length,original=vertices.slice(),sourceDs=original.map(p=>p.d);
 const raw=d=>{const i=segment(sourceDs,d),t=(d-original[i].d)/(original[i+1].d-original[i].d);return add(original[i].p,mul(sub(original[i+1].p,original[i].p),t));};
 for(let i=2;i<count-2;i++){
  if(anchors.has(original[i].d))continue;
  const angle=turn(original[i-1].p,original[i].p,original[i+1].p);
  if(Math.abs(angle)>=.45||angle*turn(original[i-2].p,original[i-1].p,original[i].p)>=0||angle*turn(original[i].p,original[i+1].p,original[i+2].p)>=0)continue;
  let mean=[0,0];const radius=Math.min(6,original[i].d,source.at(-1).d-original[i].d);
  for(let k=-3;k<=3;k++)mean=add(mean,mul(raw(original[i].d+k*radius/3),4-Math.abs(k)));
  let change=sub(mul(mean,1/16),original[i].p);if(len(change)>.25)change=mul(change,.25/len(change));vertices[i]={...original[i],p:add(original[i].p,change)};
 }
 const angles=Array(count).fill(0),cuts=Array(count).fill(0),lengths=vertices.slice(1).map((p,i)=>len(sub(p.p,vertices[i].p)));
 for(let i=1;i<count-1;i++){const a=Math.abs(angles[i]=turn(vertices[i-1].p,vertices[i].p,vertices[i+1].p));if(a<.001||lengths[i-1]<1e-7||lengths[i]<1e-7)continue;cuts[i]=Math.min(.9*Math.min(lengths[i-1],lengths[i]),a>2.2?4:Math.min(8,6*Math.tan(a/2),.9/Math.tan(a/4)));}
 for(let i=0;i<count-1;i++){const sum=cuts[i]+cuts[i+1],available=lengths[i]*.95;if(sum>available&&sum>0){const factor=available/sum;cuts[i]*=factor;cuts[i+1]*=factor;}}
 const at=(p,t)=>{
  if(p.kind===0)return{p:add(p.a,mul(sub(p.b,p.a),t)),first:sub(p.b,p.a),second:[0,0]};
  if(p.kind===1){const r=rot(p.b,p.angle*t);return{p:add(p.a,r),first:mul(left(r),p.angle),second:mul(r,-p.angle*p.angle)};}
  const c1=mul(sub(p.b,p.a),3),c2=mul(add(sub(p.c,mul(p.b,2)),p.a),3),c3=sub(add(sub(p.e,mul(p.c,3)),mul(p.b,3)),p.a);
  return{p:add(add(add(p.a,mul(c1,t)),mul(c2,t*t)),mul(c3,t*t*t)),first:add(add(c1,mul(c2,2*t)),mul(c3,3*t*t)),second:add(mul(c2,2),mul(c3,6*t))};
 };
 const arc=(p,t)=>{
  if(p.kind===0)return len(sub(p.b,p.a))*t;if(p.kind===1)return len(p.b)*Math.abs(p.angle)*t;
  const nodes=[0,-.5384693101056831,.5384693101056831,-.9061798459386640,.9061798459386640],weights=[.5688888888888889,.4786286704993665,.4786286704993665,.2369268850561891,.2369268850561891];let sum=0;
  for(let i=0;i<5;i++)sum+=weights[i]*len(at(p,(nodes[i]+1)*t/2).first);return sum*t/2;
 };
 const pieces=[],turnaroundDistances=[],compoundTurnDecisions=[];let modeledTurnarounds=0,filletCount=0;
 const push=p=>{if(p.to-p.from<=1e-9)return;p.length=arc(p,1);p.startArc=pieces.length?pieces.at(-1).startArc+pieces.at(-1).length:0;pieces.push(p);};
 const line=(a,b,from,to)=>push({kind:0,a,b,from,to});
 const circle=(center,radius,angle,from,middle,to)=>{push({kind:1,a:center,b:radius,angle:angle/2,from,to:middle});push({kind:1,a:center,b:rot(radius,angle/2),angle:angle/2,from:middle,to});};
 const transition=(a,b,direction,from,to)=>{const handle=Math.max(0,dot(sub(b,a),direction))/3;push({kind:2,a,b:add(a,mul(direction,handle)),c:sub(b,mul(direction,handle)),e:b,from,to});};
 let current=vertices[0].p,currentD=vertices[0].d;
 for(let i=1;i<count-1;i++){
  const hint=turns.find(h=>h.from===vertices[i].d);
  if(hint){
   const end=vertices.findIndex(v=>v.d===hint.to),a=vertices[i].p,b=vertices[end].p,u=unit(sub(a,vertices[i-1].p)),v=unit(sub(vertices[end+1].p,b)),angle=Math.atan2(cross(u,v),dot(u,v)),uvCross=cross(u,v);
   if(Math.abs(angle)<.15||Math.abs(angle)>Math.PI-.02||Math.abs(uvCross)<1e-8||Math.abs(turn(vertices[i-1].p,a,vertices[i+1].p))>.02||Math.abs(turn(vertices[end-1].p,b,vertices[end+1].p))>.02)throw Error('Course compound turn requires stable approach and exit tangents.');
   const vertex=add(a,mul(u,cross(sub(b,a),v)/uvCross)),cut=hint.radius*Math.tan(Math.abs(angle)/2),entry=sub(vertex,mul(u,cut)),exit=add(vertex,mul(v,cut)),center=add(entry,mul(left(u),Math.sign(angle)*hint.radius)),entryRun=dot(sub(entry,a),u),exitRun=dot(sub(b,exit),v);
   const from=hint.from+entryRun*(vertices[i+1].d-hint.from)/len(sub(vertices[i+1].p,a)),to=hint.to-exitRun*(hint.to-vertices[end-1].d)/len(sub(b,vertices[end-1].p));
   if(entryRun<=0||exitRun<=0||from>=to||from<=hint.from||to>=hint.to)throw Error('Course compound-turn radius does not fit its approach and exit.');
   const radiusVector=sub(entry,center),modeled=d=>d<from?add(a,mul(sub(entry,a),(d-hint.from)/(from-hint.from))):d>to?add(exit,mul(sub(b,exit),(d-to)/(hint.to-to))):add(center,rot(radiusVector,angle*(d-from)/(to-from)));
   const rawDs=source.map(p=>p.d),sourceAt=d=>{const k=segment(rawDs,d),q=source[k],r=source[k+1],t=(d-q.d)/(r.d-q.d);return[q.x+(r.x-q.x)*t,q.z+(r.z-q.z)*t];};
   let maximum=0;const checks=Math.ceil((hint.to-hint.from)/.02);
   for(let k=0;k<=checks;k++){const d=hint.from+(hint.to-hint.from)*k/checks;maximum=Math.max(maximum,len(sub(modeled(d),sourceAt(d))));}
   for(const p of source)if(p.d>=hint.from&&p.d<=hint.to)maximum=Math.max(maximum,len(sub(modeled(p.d),[p.x,p.z])));
   if(maximum>hint.maxDeviation+1e-8)throw Error('Course compound turn exceeds its declared deviation budget.');
   line(current,a,currentD,hint.from);line(a,entry,hint.from,from);circle(center,radiusVector,angle,from,(from+to)/2,to);line(exit,b,to,hint.to);
   compoundTurnDecisions.push(Object.freeze({...hint,measuredMaximumDeviation:maximum,entryDistance:from,exitDistance:to}));current=b;currentD=hint.to;i=end;continue;
  }
  const p=vertices[i],cut=cuts[i],angle=angles[i];if(cut<1e-7){line(current,p.p,currentD,p.d);current=p.p;currentD=p.d;continue;}
  const u=unit(sub(p.p,vertices[i-1].p)),v=unit(sub(vertices[i+1].p,p.p)),before=(p.d-vertices[i-1].d)/lengths[i-1],after=(vertices[i+1].d-p.d)/lengths[i],from=p.d-cut*before,to=p.d+cut*after,entry=sub(p.p,mul(u,cut)),exit=add(p.p,mul(v,cut));
  line(current,entry,currentD,from);
  if(Math.abs(angle)<=2.2){filletCount++;const radius=cut/Math.tan(Math.abs(angle)/2),center=add(entry,mul(left(u),Math.sign(angle)*radius));circle(center,sub(entry,center),angle,from,p.d,to);}
  else{
   modeledTurnarounds++;turnaroundDistances.push(p.d);const radius=Math.min(.8,cut*.32),startRadius=mul(left(u),-Math.sign(angle)*radius),center=sub(p.p,rot(startRadius,angle/2)),a=add(center,startRadius),b=add(center,rot(startRadius,angle)),offset=radius*Math.sin(Math.abs(angle)/2),arcFrom=p.d-offset*before,arcTo=p.d+offset*after;
   transition(entry,a,u,from,arcFrom);circle(center,startRadius,angle,arcFrom,p.d,arcTo);transition(b,exit,v,arcTo,to);
  }
  current=exit;currentD=to;
 }
 line(current,vertices.at(-1).p,currentD,vertices.at(-1).d);
 if(!pieces.length||pieces.at(-1).startArc+pieces.at(-1).length<=1e-8)throw Error('The course has no measurable length.');
 const starts=[...pieces.map(p=>p.from),pieces.at(-1).to],samples=new Set(source.map(p=>p.d));
 for(const p of pieces){
  let steps=Math.max(1,Math.ceil(p.length/(p.kind===0?1:.5)));if(p.kind===1)steps=Math.max(steps,Math.ceil(Math.abs(p.angle)/(Math.PI/36)));
  if(p.kind===2){let valid=false;while(!valid&&steps<4096){valid=true;for(let i=0;i<steps;i++){const a=at(p,i/steps).first,m=at(p,(i+.5)/steps).first,b=at(p,(i+1)/steps).first;if(Math.abs(Math.atan2(cross(a,m),dot(a,m)))+Math.abs(Math.atan2(cross(m,b),dot(m,b)))>Math.PI/36){valid=false;break;}}if(!valid)steps*=2;}}
  for(let i=0;i<=steps;i++)samples.add(p.from+(p.to-p.from)*i/steps);
 }
 const distinct=[];for(const d of [...samples].sort((a,b)=>a-b))if(!distinct.length||d-distinct.at(-1)>1e-7)distinct.push(d);distinct[distinct.length-1]=source.at(-1).d;
 return{samples:distinct,modeledTurnarounds,diagnostics:Object.freeze({version:ROUTE_GEOMETRY_VERSION,filletCount,modeledTurnarounds,turnaroundDistances:Object.freeze(turnaroundDistances),compoundTurns:Object.freeze(compoundTurnDecisions),filletCorridorMetres:.9,jitterCorrectionMetres:.25,turnaroundRadiusMetres:.8}),at:distance=>{const p=pieces[segment(starts,distance)],t=Math.min(1,Math.max(0,(distance-p.from)/(p.to-p.from))),value=at(p,t),speed=len(value.first);return{position:value.p,tangent:unit(value.first),curvature:speed>1e-9?-cross(value.first,value.second)/(speed*speed*speed):0,scale:speed/(p.to-p.from),arc:p.startArc+arc(p,t)};}};
}
export function createRouteSampler(course){
 if(cache.has(course))return cache.get(course);
 const source=course.points,length=course.length;
 if(!Number.isFinite(length)||length<=0||length>1000000||!Array.isArray(source)||source.length<2||source.some(p=>!p||['d','x','y','z','alt','grade'].some(k=>!Number.isFinite(p[k])))||Math.abs(source[0].d)>1e-8||Math.abs(source.at(-1).d-length)>1e-6||source.some((p,i)=>i&&p.d<=source[i-1].d))throw Error('The course route is invalid.');
 const path=horizontalPath(source,course.geometryHints??null),ds=source.map(p=>path.at(p.d).arc);
 if(ds.some((d,i)=>i&&d<=ds[i-1]))throw Error('The course contains a stationary horizontal segment.');
 const height=axis(ds,source.map(p=>p.y)),altitude=axis(ds,source.map(p=>p.alt)),clamp=d=>Number.isNaN(d)||d<0?0:Math.min(length,d);
 const frame=distance=>{
  const d=clamp(distance),horizontal=path.at(d),y=height(horizontal.arc),alt=altitude(horizontal.arc),grade=y.first*100;
  return{point:{d,x:horizontal.position[0],y:y.value,z:horizontal.position[1],alt:alt.value,grade},tangent:{x:horizontal.tangent[0],y:y.first,z:horizontal.tangent[1]},curvature:horizontal.curvature,horizontalScale:horizontal.scale,spatialScale:horizontal.scale*Math.sqrt(1+y.first*y.first)};
 };
 const sample=d=>frame(d).point,arcDs=path.samples,points=arcDs.map(sample),arc=Array(points.length).fill(0);
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],h=norm(b.x-a.x,b.z-a.z),dy=b.y-a.y;a.grade=h>1e-9?100*dy/h:0;arc[i]=arc[i-1]+Math.sqrt(h*h+dy*dy);}
 points.at(-1).grade=points.at(-2).grade;
 if(arc.at(-1)<=1e-8)throw Error('The course has no measurable length.');
 const arcAt=distance=>{const d=clamp(distance),i=segment(arcDs,d),t=(d-arcDs[i])/(arcDs[i+1]-arcDs[i]);return arc[i]+(arc[i+1]-arc[i])*t;};
 const advance=(distance,metres)=>{if(!Number.isFinite(metres)||metres===0)return clamp(distance);const target=Math.min(arc.at(-1),Math.max(0,arcAt(distance)+metres));if(target>=arc.at(-1))return length;const i=segment(arc,target),span=arc[i+1]-arc[i];return span>1e-10?points[i].d+(points[i+1].d-points[i].d)*(target-arc[i])/span:points[i].d;};
 const sampler={sample,frame,points,length,advance,modeledTurnarounds:path.modeledTurnarounds,diagnostics:path.diagnostics,metresBetween:(from,to)=>arcAt(to)-arcAt(from)};
 cache.set(course,sampler);return sampler;
}
export function prepareRoute(course){
 const sampler=createRouteSampler(course);
 // Props remain at source density; roads use sampler.points. This avoids adding
 // five times as many trees/rocks just because the ribbon is sampled every metre.
 const prepared={...course,points:course.points.map(p=>sampler.sample(p.d)),geometryVersion:ROUTE_GEOMETRY_VERSION};
 cache.set(prepared,sampler);return prepared;
}
