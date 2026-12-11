const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const smooth=t=>t*t*(3-2*t);
const signedArea=(a,b,c)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x);

// Recorded out-and-back passes can occupy the same horizontal position at
// different barometric heights. The road and its earth must use one policy.
export function isRoadPassVisible({distance,riderX,riderZ,a,b,overview=false,radius=28,courseId=null}) {
 if(overview)return true;
 const near=Math.hypot((a.x+b.x)/2-riderX,(a.z+b.z)/2-riderZ);
 const chainageGap=Math.abs((a.d+b.d)/2-distance);
 // Eiger's connected return arms at 9.378 and 13.437 km are not duplicate
 // laps. The old proximity heuristic cut the next road and its soil in half
 // while approaching the turn. Preserve this bounded local neighbourhood;
 // distinct passes farther away in source chainage keep the existing mask.
 if(courseId==='eiger-20'&&chainageGap<=100)return true;
 return !(near<radius&&chainageGap>near*2+8);
}

/**
 * Build continuous, filled earth beneath an already constructed road ribbon.
 * roadPositions is its unmodified position attribute, ordered left to right
 * across each row (normally five columns). No geographical height is changed.
 * ground must sample the rendered ground triangles, rather than only their
 * generating height field, so the outer edge actually meets the ground mesh.
 * Returned segment ranges can share the road's visibility and material groups.
 */
export function buildTrailSupport({roadPositions,points,ground,joins=null,sampler=null,skipAt=()=>false,columns=5,strips=4}) {
 if(columns<2||strips<1||roadPositions.length!==points.length*columns*3)throw new Error('Trail support requires complete road rows');
 if(typeof ground!=='function')throw new Error('Trail support requires rendered ground heights');
 const rows=points.length,totalColumns=columns+strips*2,positions=[],indices=[],segments=[];
 const read=(i,j)=>{const k=(i*columns+j)*3;return {x:roadPositions[k],y:roadPositions[k+1]-.03,z:roadPositions[k+2]};};
 const anchors=points.map((_,i)=>Array.from({length:columns},(_,j)=>read(i,j)));
 const edges=[[],[]],extensions=[[],[]],travel=[0];
 for(let i=0;i<rows;i++){
  if(i)travel.push(travel[i-1]+(sampler?.metresBetween?.(points[i-1].d,points[i].d)??Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z)));
  const centre=anchors[i][Math.floor(columns/2)],curvature=sampler?.frame(points[i].d).curvature??0;
  for(let side=0;side<2;side++){
   const edge=anchors[i][side?columns-1:0],half=Math.hypot(edge.x-centre.x,edge.z-centre.z),dx=(edge.x-centre.x)/(half||1),dz=(edge.z-centre.z)/(half||1);
   edges[side].push({edge,dx,dz});
   const gap=Math.max(0,edge.y-ground(edge.x,edge.z));
   // A broad slope, not a vertical curtain. At the largest observed gaps the
   // eight-metre shoulder gives about a 1:2 rise/run embankment.
   const desired=clamp(4+gap,4,8),roadLimit=joins?.[side?'left':'right']?.[i]??Infinity;
   // Road join limits include taper cones before/after bends. Reusing them
   // literally can leave no earth beyond an already narrowed road edge,
   // including on the outside of the next bend (Eiger 16.130 km). Constrain
   // earth by the current turn radius, then validate its actual triangles.
   // Retain explicit opposing-arm clearance where the road is already lowered
   // to the shared ground; earth must not fill the intervening lower arm.
   const inside=side?curvature< -1e-8:curvature>1e-8;
   const radiusLimit=inside ? .95/Math.abs(curvature) : Infinity;
   const limit=sampler?Math.min(radiusLimit,(joins?.support?.[i]??0)>1e-5?roadLimit:Infinity):roadLimit;
   extensions[side].push(Math.max(0,Math.min(desired,limit-half)));
  }
 }
 // Changes in inner-turn clearance taper along the road. Only the additional
 // earth is narrowed: the supplied road-edge anchors are never rescaled.
 for(const widths of extensions){
  for(let i=1;i<rows;i++)widths[i]=Math.min(widths[i],widths[i-1]+(travel[i]-travel[i-1])*.5);
  for(let i=rows-2;i>=0;i--)widths[i]=Math.min(widths[i],widths[i+1]+(travel[i+1]-travel[i])*.5);
 }
 // Validate the same Float32 coordinates that WebGL receives. Rounding only
 // after topology checks can flip a very small triangle near a dense knot.
 const lateral=(i,side,t,width=extensions[side][i])=>{const {edge,dx,dz}=edges[side][i];return {x:Math.fround(edge.x+dx*width*t),z:Math.fround(edge.z+dz*width*t)};};
 function validShoulder(i,side,scale=1){
  // The original road rows can use a neighbour tangent instead of the route
  // sampler tangent. Check their actual projected triangles as a final guard.
  for(let j=0;j<strips;j++){
   const t0=j/strips,t1=(j+1)/strips;
   const a=lateral(i,side,t0,extensions[side][i]*scale),b=lateral(i+1,side,t0,extensions[side][i+1]*scale),c=lateral(i,side,t1,extensions[side][i]*scale),d=lateral(i+1,side,t1,extensions[side][i+1]*scale);
   // On the negative side the final row runs outer-to-inner, and therefore
   // uses the other quad diagonal. Checking the same diagonal on both sides
   // would miss a concave quad at an irregular source tangent.
   const areas=side?[signedArea(a,b,c),signedArea(c,b,d)]:[signedArea(c,d,a),signedArea(a,d,b)];
   if(areas.some(area=>area< -1e-9))return false;
  }
  return true;
 }
 // Shrinking one row may affect its neighbour. Each pass only decreases the
 // extensions, and the zero-width limit is safe even at a sharp source join.
 for(let pass=0;pass<8;pass++){
  let changed=false;
  for(let i=0;i<rows-1;i++)for(let side=0;side<2;side++)if(!validShoulder(i,side)){
   let lo=0,hi=1;for(let k=0;k<25;k++){const mid=(lo+hi)/2;if(validShoulder(i,side,mid))lo=mid;else hi=mid;}
   const scale=lo*.999;extensions[side][i]*=scale;extensions[side][i+1]*=scale;changed=true;
  }
  if(!changed)break;
 }
 // Numerical or extreme cusp cases must not leave a folded soil strip.
 for(let pass=0;pass<rows;pass++){
  let changed=false;
  for(let i=0;i<rows-1;i++)for(let side=0;side<2;side++)if(!validShoulder(i,side)){extensions[side][i]=0;extensions[side][i+1]=0;changed=true;}
  if(!changed)break;
 }
 function shoulder(i,side,t){
  const {edge}=edges[side][i],outer=lateral(i,side,1),p=lateral(i,side,t),target=ground(outer.x,outer.z)-.006;
  // Use the ground along the strip as a lower bound. This avoids burying the
  // whole shoulder under an intervening hillside before reaching its endpoint.
  const bank=edge.y+(target-edge.y)*smooth(t),terrain=ground(p.x,p.z)-.006;
  return {x:p.x,y:t===0?edge.y:Math.max(bank,terrain),z:p.z};
 }
 for(let i=0;i<rows;i++){
  const row=[];for(let j=strips;j>=1;j--)row.push(shoulder(i,0,j/strips));
  row.push(...anchors[i]);for(let j=1;j<=strips;j++)row.push(shoulder(i,1,j/strips));
  for(const p of row)positions.push(p.x,p.y,p.z);
 }
 const storedPositions=new Float32Array(positions);
 function triangle(a,b,c){
  const pa={x:storedPositions[a*3],z:storedPositions[a*3+2]},pb={x:storedPositions[b*3],z:storedPositions[b*3+2]},pc={x:storedPositions[c*3],z:storedPositions[c*3+2]},area=signedArea(pa,pb,pc);
  if(Math.abs(area)<1e-10)return;
  // Upward normals for the earth, including routes with a reversed frame.
  if(area>0)indices.push(a,c,b);else indices.push(a,b,c);
 }
 for(let i=0;i<rows-1;i++){
  if(skipAt(points[i].d)||skipAt(points[i+1].d)||skipAt((points[i].d+points[i+1].d)/2))continue;
  const start=indices.length;
  for(let j=0;j<totalColumns-1;j++){const a=i*totalColumns+j,b=a+totalColumns;triangle(a,b,a+1);triangle(a+1,b,b+1);}
  segments.push({index:i,start,count:indices.length-start});
 }
 return {positions:storedPositions,indices:new Uint32Array(indices),segments,columns:totalColumns,roadColumnOffset:strips,extensions:{left:extensions[1],right:extensions[0]}};
}
