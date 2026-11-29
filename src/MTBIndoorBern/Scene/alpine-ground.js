// Rendering-only terrain reconstruction. Keep source elevations and ride
// physics unchanged; blend height corrections from every nearby road branch.
// Choosing one nearest branch creates tall Voronoi walls between switchbacks.
export function createAlpineGround(road,height) {
 const size=16,radius=22,cells=new Map();
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 for(let i=0;i<road.length-1;i++){
  const a=road[i],b=road[i+1],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz);
  if(length<1e-9)continue;
  const segment={a,b,dx,dz,length,squared:length*length};
  const key=Math.floor(a.x/size)+','+Math.floor(a.z/size);
  if(!cells.has(key))cells.set(key,[]);cells.get(key).push(segment);
 }
 return (x,z)=>{
  const raw=height(x,z),cx=Math.floor(x/size),cz=Math.floor(z/size);
  let weights=0,correction=0,influence=0,ceiling=Infinity;
  for(let ix=-2;ix<=2;ix++)for(let iz=-2;iz<=2;iz++)for(const s of cells.get((cx+ix)+','+(cz+iz))??[]){
   const t=Math.max(0,Math.min(1,((x-s.a.x)*s.dx+(z-s.a.z)*s.dz)/s.squared));
   const px=s.a.x+s.dx*t,pz=s.a.z+s.dz*t,distance=Math.hypot(x-px,z-pz);
   if(distance>=radius)continue;
   const y=s.a.y+(s.b.y-s.a.y)*t,fade=1-smooth(0,radius,distance);
   // Length weighting keeps dense curve samples from dominating sparse
   // straights. Blend terrain residuals, preserving the hillside's own slope.
   const weight=s.length*fade*fade/(.04+distance*distance);
   correction+=(y-height(px,pz))*weight;weights+=weight;
   influence=Math.max(influence,1-smooth(3,radius,distance));
   // Keep all nearby passes clear, without the former hard 4 m cutoff. The
   // clearance envelope rises continuously and becomes inactive farther out.
   const edge=Math.max(0,distance-3);
   ceiling=Math.min(ceiling,y-.15+Math.max(0,distance-1)*.3+edge*edge*2);
  }
  const base=raw+(weights>0?correction/weights*influence:0);
  return Math.min(base,ceiling);
 };
}
