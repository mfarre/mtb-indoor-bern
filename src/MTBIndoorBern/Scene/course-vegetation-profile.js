// Recreated scenery only. No route, elevation, handling or trainer-load changes.
import {EL_TONY_PILOT} from './el-tony-profile.js';
import {forestWeight} from './dentenberg-profile.js';
export const COURSE_VEGETATION_LIMITS=Object.freeze({treeBudget:72,treeRadius:88,shrubBudget:84,shrubRadius:58,fernBudget:128,fernRadius:38,meadowBudget:180,meadowRadius:46,litterBudget:96,litterRadius:28,lateralLimit:24,refreshMetres:8});
export const COURSE_VEGETATION_IDS=Object.freeze(['uetliberg','gurten','eiger-20']);
export function vegetationZone(id,d,surface){
 if(!COURSE_VEGETATION_IDS.includes(id)||!Number.isFinite(d)||!surface)return null;
 // Keep the independently reviewed El Tony pilot and its immediate crown edge.
 if(id==='gurten'&&d>=EL_TONY_PILOT.from-20&&d<=EL_TONY_PILOT.to+20)return null;
 if(surface.forest)return 'forest';
 if(id==='eiger-20'&&surface.surface!=='asphalt')return 'meadow';
 return null;
}
export function vegetationTreeStyle(id,y,seed){
 // Species/height are visual estimates: summer spruce in the alpine course,
 // mostly beech around Zurich and Gurten. Existing woodland positions are kept.
 const r=vegetationRandom(seed),spruce=id==='eiger-20'?(y>1300||r()<.8):r()<.12;
 return {kind:spruce?'spruce':'broadleaf',variant:Math.floor(r()*3),yaw:r()*Math.PI*2,spread:.88+r()*.22};
}
export function vegetationRandom(seed=291126){return()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);}
export function vegetationLightWeight(id,d,segments=[]){
 if(id==='eiger-20')return 0;
 const p=EL_TONY_PILOT,gap=id==='gurten'?(d<p.from?p.from-d:d>p.to?d-p.to:0):Infinity,t=Math.max(0,Math.min(1,gap/p.fade));
 return forestWeight(d,segments)*t*t*(3-2*t);
}
export function meadowGroundWeight(d,distance,clearance,segments=[]){
 const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
 const meadow=s=>s&&!s.forest&&s.surface!=='asphalt',s=segments.find(s=>d>=s.from&&d<s.to);if(!meadow(s))return 0;
 const before=segments.some(v=>meadow(v)&&Math.abs(v.to-s.from)<.01),after=segments.some(v=>meadow(v)&&Math.abs(v.from-s.to)<.01);
 return .84*smooth(.1,1.2,clearance)*(1-smooth(9,17,distance))*(before?1:smooth(0,12,d-s.from))*(after?1:smooth(0,12,s.to-d));
}
export function buildingKeepout(buildings=[],padding=2){
 const cells=new Map(),size=32;
 for(const building of buildings){const ps=building.footprint;if(!ps?.length)continue;
  const box={x0:Math.min(...ps.map(p=>p[0]))-padding,x1:Math.max(...ps.map(p=>p[0]))+padding,z0:Math.min(...ps.map(p=>p[1]))-padding,z1:Math.max(...ps.map(p=>p[1]))+padding};
  for(let ix=Math.floor(box.x0/size);ix<=Math.floor(box.x1/size);ix++)for(let iz=Math.floor(box.z0/size);iz<=Math.floor(box.z1/size);iz++){const key=`${ix},${iz}`;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(box);}
 }
 // Conservative footprint boxes also leave house entrances clear.
 return(x,z)=>!Number.isFinite(x)||!Number.isFinite(z)||(cells.get(`${Math.floor(x/size)},${Math.floor(z/size)}`)??[]).some(b=>x>=b.x0&&x<=b.x1&&z>=b.z0&&z<=b.z1);
}
export function plantCandidateAccepted(engine,p,minClearance,{height=0,expectedZone=null}={}){
 if(![p.x,p.y,p.z].every(Number.isFinite)||engine.courseVegetation?.buildingBlocked(p.x,p.z)||engine.gurtenKeepClear?.(p.x,p.z))return false;
 const nearest=engine.nearestRoad(p.x,p.z),surface=engine.survey.segments.find(s=>nearest.d>=s.from&&nearest.d<s.to),zone=vegetationZone(engine.info.id,nearest.d,surface);
 if(!zone||(expectedZone&&zone!==expectedZone)||nearest.distance>COURSE_VEGETATION_LIMITS.lateralLimit||engine.roadClearance(p.x,p.z)<minClearance)return false;
 return (engine.gurtenVegetationClearance?.(p.x,p.z)??Infinity)>height*.55;
}
