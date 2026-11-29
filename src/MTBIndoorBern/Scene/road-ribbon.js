// A wide constant-offset strip folds through itself when its inner edge lies
// beyond the centre of a tight turn. Keep the outer shoulder and riding line;
// taper only the inner half of the visible surface before and after that bend.
export function createRoadJoinLimits(sampler,points,{separateArms=false}={}) {
 const left=[],right=[],travel=[0],support=Array(points.length).fill(0),tangents=[];
 for(let i=0;i<points.length;i++){
  const frame=sampler.frame(points[i].d),curvature=frame.curvature;tangents.push(frame.tangent);
  left.push(curvature< -1e-8?.8/-curvature:Infinity);
  right.push(curvature>1e-8?.8/curvature:Infinity);
  if(i)travel.push(travel[i-1]+sampler.metresBetween(points[i-1].d,points[i].d));
 }
 if(separateArms){
  const cells=new Map(),size=8;
  for(let i=0;i<points.length-1;i++){const p=points[i],key=Math.floor(p.x/size)+','+Math.floor(p.z/size);if(!cells.has(key))cells.set(key,[]);cells.get(key).push(i);}
  const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
  for(let i=0;i<points.length;i++){
   const p=points[i],direction=tangents[i],cx=Math.floor(p.x/size),cz=Math.floor(p.z/size);
   for(let ix=-2;ix<=2;ix++)for(let iz=-2;iz<=2;iz++)for(const k of cells.get((cx+ix)+','+(cz+iz))??[]){
    const a=points[k],b=points[k+1],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);if(length<1e-8)continue;
    if((dx*direction.x+dz*direction.z)/length>-.7)continue;
    const t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/(length*length))),d=a.d+(b.d-a.d)*t,gap=Math.abs(d-p.d);
    if(gap<=6||gap>=100)continue;
    const x=a.x+dx*t-p.x,z=a.z+dz*t-p.z,distance=Math.hypot(x,z),side=-direction.z*x+direction.x*z,heightDifference=Math.abs(a.y+(b.y-a.y)*t-p.y);
    // Separate distinct, raised opposing arms, not a shared out-and-back
    // centreline or a distant crossing/bridge. Keep both visible and rideable.
    if(distance<=.75||distance>=8||Math.abs(side)<distance*.8||heightDifference<=.15||heightDifference>=4)continue;
    const limits=side>0?left:right;limits[i]=Math.min(limits[i],Math.abs(side)*.45);
    support[i]=Math.max(support[i],1-smooth(4,8,distance));
   }
  }
  // Shoulder support also fades along the course instead of starting a new
  // cross-slope abruptly at the overlap-detection boundary.
  for(let i=1;i<support.length;i++)support[i]=Math.max(support[i],support[i-1]-(travel[i]-travel[i-1])/6);
  for(let i=support.length-2;i>=0;i--)support[i]=Math.max(support[i],support[i+1]-(travel[i+1]-travel[i])/6);
 }
 // The minimum of these linear cones is continuous even at straight/arc
 // derivative joins; a shoulder moves laterally at most 0.5 m per travel metre.
 for(const limits of [left,right]){
  for(let i=1;i<limits.length;i++)limits[i]=Math.min(limits[i],limits[i-1]+(travel[i]-travel[i-1])*.5);
  for(let i=limits.length-2;i>=0;i--)limits[i]=Math.min(limits[i],limits[i+1]+(travel[i+1]-travel[i])*.5);
 }
 return {left,right,support};
}

// Roll out only to the courses whose moving turn captures were reviewed.
// The reusable algorithm must not silently change an earlier course pilot.
export function prepareCourseRoadJoins(info,sampler,points){
 return sampler&&(info?.id==='eiger-20'||info?.id==='uetliberg')?createRoadJoinLimits(sampler,points,{separateArms:info?.id==='eiger-20'}):null;
}

export function constrainRoadOffsets(offsets,limits,index){
 const positive=Math.max(0,...offsets),negative=-Math.min(0,...offsets);
 const left=positive?Math.min(1,limits.left[index]/positive):1;
 const right=negative?Math.min(1,limits.right[index]/negative):1;
 return offsets.map(offset=>offset*(offset<0?right:left));
}

export function roadCrossSection(sampler,points,index,offsets,limits){
 const adjusted=constrainRoadOffsets(offsets,limits,index);
 const changed=adjusted.some((value,i)=>Math.abs(value-offsets[i])>1e-8);
 const a=points[Math.max(0,index-1)],b=points[Math.min(points.length-1,index+1)],length=Math.hypot(b.x-a.x,b.z-a.z)||1;
 // Dense curve knots can sit centimetres from a source anchor. Their unequal
 // neighbours are not a reliable tangent for a tight, narrowed cross-section.
 const tangent=changed?sampler.frame(points[index].d).tangent:{x:(b.x-a.x)/length,z:(b.z-a.z)/length};
 return {offsets:adjusted,tangentX:tangent.x,tangentZ:tangent.z,changed};
}
