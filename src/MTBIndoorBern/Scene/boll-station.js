import * as T from './vendor/three.module.js';
import {BOLL_STATION,createBollStationLayout,bollStationContains,stationPathAt,stationNearest} from './boll-station-profile.js';

function approachHeight(course,x,z){let best=Infinity,y=course.points[0].y;for(let i=1;i<course.points.length&&course.points[i-1].d<170;i++){const a=course.points[i-1],b=course.points[i],dx=b.x-a.x,dz=b.z-a.z,t=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1),distance=Math.hypot(x-a.x-t*dx,z-a.z-t*dz);if(distance<best){best=distance;y=T.MathUtils.lerp(a.y,b.y,t);}}return y;}
export function prepareBollStation(renderer){
 const layout=createBollStationLayout(renderer.course,renderer.info);if(!layout)return;
 const height=(x,z)=>approachHeight(renderer.course,x,z);
 renderer.bollStation={layout,height};renderer.bollStationKeepClear=(x,z)=>bollStationContains(layout,x,z);
 renderer.bollStationGround=(x,z,current)=>{
  if(!renderer.bollStationKeepClear(x,z))return current;const n=stationNearest(layout.northTrack,x,z),end=layout.northTrack.at(-1).d;
  const weight=T.MathUtils.smoothstep(n.d,0,6)*(1-T.MathUtils.smoothstep(n.d,end-6,end))*T.MathUtils.smoothstep(n.side,-17,-14)*(1-T.MathUtils.smoothstep(n.side,8,11));
  const ballast=T.MathUtils.smoothstep(n.side,-2,-1)*(1-T.MathUtils.smoothstep(n.side,5.5,6.4));
  return T.MathUtils.lerp(current,height(x,z)-.05-.48*ballast,weight);
 };
 const prior=renderer.gurtenKeepClear;renderer.gurtenKeepClear=(x,z)=>!!prior?.(x,z)||renderer.bollStationKeepClear(x,z);
 const trees=renderer.world.trees??[],buildings=renderer.world.buildings??[];
 // Replace only mapped station infrastructure inside this short rail corridor.
 // Nearby houses remain the world model; the real route and terrain are untouched.
 const keepBuilding=b=>{const p=b.footprint??[];return !p.some(v=>renderer.bollStationKeepClear(v[0],v[1]))&&!(p.length&&renderer.bollStationKeepClear(p.reduce((s,v)=>s+v[0],0)/p.length,p.reduce((s,v)=>s+v[1],0)/p.length));};
 renderer.world={...renderer.world,trees:trees.filter(p=>!renderer.bollStationKeepClear(p[0],p[2])),buildings:buildings.filter(keepBuilding)};
 renderer.bollStationStats={active:true,version:BOLL_STATION.version,removedTrees:trees.length-renderer.world.trees.length,replacedInfrastructure:buildings.length-renderer.world.buildings.length,source:'public map outlines and contemporary timber canopy photographs',visualApproximation:true};
}
function canvasMap(width,height,paint){const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;paint(canvas.getContext('2d'),width,height);const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;return map;}
function seeded(seed=481){return()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);}
function merge(parts){const values={position:[],normal:[],uv:[]};for(const part of parts){const g=part.index?part.toNonIndexed():part;for(const k of Object.keys(values)){const a=g.attributes[k];if(a)for(const v of a.array)values[k].push(v);else values[k].push(...new Array(g.attributes.position.count*(k==='uv'?2:3)).fill(0));}if(g!==part)g.dispose();part.dispose();}const out=new T.BufferGeometry();for(const[k,a]of Object.entries(values))out.setAttribute(k,new T.Float32BufferAttribute(a,k==='uv'?2:3));out.computeBoundingSphere();return out;}
export function buildBollStation(renderer){
 const state=renderer.bollStation;if(!state)return;const {layout,height}=state,groups=new Map(),materials={};
 const wood=canvasMap(256,512,(c,w,h)=>{const r=seeded();c.fillStyle='#c5a16c';c.fillRect(0,0,w,h);for(let i=0;i<210;i++){const x=r()*w;c.strokeStyle=`rgba(83,52,24,${.025+r()*.10})`;c.lineWidth=.3+r()*1.2;c.beginPath();c.moveTo(x,0);c.bezierCurveTo(x+3,140,x-4,350,x+2,h);c.stroke();}for(let x=0;x<w;x+=32){c.fillStyle='rgba(82,63,35,.22)';c.fillRect(x,0,1,h);}});wood.wrapS=wood.wrapT=T.RepeatWrapping;
 const asphalt=canvasMap(256,256,(c,w,h)=>{const r=seeded(16);c.fillStyle='#565b5a';c.fillRect(0,0,w,h);for(let i=0;i<16000;i++){const n=58+r()*62;c.fillStyle=`rgba(${n},${n+2},${n},.35)`;c.fillRect(r()*w,r()*h,1,1);}});asphalt.wrapS=asphalt.wrapT=T.RepeatWrapping;
 const mat=(key,color,extra={})=>materials[key]??=new T.MeshStandardMaterial({color,roughness:.87,side:T.DoubleSide,...extra});
 mat('wood','#f1d6a9',{map:wood});mat('fascia','#b6813b');mat('dark','#485155');mat('metal','#8b9494',{metalness:.4,roughness:.42});mat('rail','#a4aba9',{metalness:.75,roughness:.34});mat('ballast','#777b74');mat('sleeper','#6d6b60');mat('concrete','#bcbdb4');mat('white','#eee8d8');mat('asphalt','#b6b8b3',{map:asphalt});mat('orange','#e88924');mat('glass','#86abb6',{transparent:true,opacity:.25,depthWrite:false,side:T.DoubleSide});
 const add=(key,g)=>{if(!groups.has(key))groups.set(key,[]);groups.get(key).push(g);};
 const box=(key,x,y,z,w,h,l,yaw=0)=>{const g=new T.BoxGeometry(w,h,l);g.rotateY(yaw);g.translate(x,y,z);add(key,g);};
 const beam=(key,a,b,width,depth=width)=>{const start=new T.Vector3(...a),end=new T.Vector3(...b),g=new T.BoxGeometry(width,start.distanceTo(end),depth);g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),end.clone().sub(start).normalize()));g.translate(...start.add(end).multiplyScalar(.5).toArray());add(key,g);};
 function strip(path,start,end,left,right,key,lift,step=2){const p=[],uv=[],indices=[];let row=0;for(let d=start;d<end+step;d+=step){const dd=Math.min(d,end);for(const off of[left,right]){const q=stationPathAt(path,dd,off);p.push(q.x,height(q.x,q.z)+lift,q.z);uv.push(off/3,dd/3);}if(row){const a=(row-1)*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}row++;if(dd===end)break;}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();add(key,g);}
 function polygon(points,key,lift){const p=[],uv=[];for(const tri of T.ShapeUtils.triangulateShape(points.map(q=>new T.Vector2(q.x,q.z)),[]))for(const i of tri){const q=points[i];p.push(q.x,height(q.x,q.z)+lift,q.z);uv.push(q.x/3,q.z/3);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();add(key,g);}
 // The forecourt is a visual continuation of Bahnhofplatz, not a widened ride
 // surface: geometry, camera heights and all training physics retain their route.
 strip(layout.forecourt,0,layout.forecourt.at(-1).d,-3.6,3.6,'asphalt',.025);
 // The platform outline and street centreline do not describe the paved apron
 // between them. Join it beneath the canopy: otherwise their separate ribbons
 // leave a conspicuous triangular sliver of the old aerial ground exposed.
 // This infill remains below both the platform and the unchanged riding ribbon.
 strip(layout.northTrack,BOLL_STATION.canopyFrom,BOLL_STATION.canopyTo,-14,-2,'asphalt',-.015);
 for(const [platform,track] of[[layout.northPlatform,layout.northTrack],[layout.southPlatform,layout.southTrack]]){polygon(platform,'asphalt',-.005);for(let i=0;i<platform.length;i++){const a=platform[i],b=platform[(i+1)%platform.length];beam('concrete',[a.x,height(a.x,a.z)-.12,a.z],[b.x,height(b.x,b.z)-.12,b.z],.22,.22);}}
 for(const track of[layout.northTrack,layout.southTrack]){
  strip(track,0,track.at(-1).d,-1.55,1.55,'ballast',-.38);
  for(let d=0;d<track.at(-1).d;d+=.8){const q=stationPathAt(track,d);box('sleeper',q.x,height(q.x,q.z)-.31,q.z,1.9,.14,.20,Math.atan2(q.dx,q.dz));}
  for(const side of[-.5,.5])for(let d=0;d<track.at(-1).d;d+=2){const a=stationPathAt(track,d,side),b=stationPathAt(track,Math.min(d+2,track.at(-1).d),side);beam('rail',[a.x,height(a.x,a.z)-.20,a.z],[b.x,height(b.x,b.z)-.20,b.z],.065,.10);}
 }
 // Mapped staggered platforms: the prominent timber canopy is on the north/
 // Bern side, to the rider's left while leaving the station westwards.
 const canopyStart=BOLL_STATION.canopyFrom,canopyEnd=BOLL_STATION.canopyTo,roofHeight=BOLL_STATION.canopyHeight;
 strip(layout.northTrack,canopyStart,canopyEnd,-2.1,-11.4,'wood',roofHeight);
 strip(layout.northTrack,canopyStart,canopyEnd,-2.1,-11.4,'dark',roofHeight+.28);
 for(const off of[-2.1,-11.4])for(let d=canopyStart;d<canopyEnd;d+=2){const a=stationPathAt(layout.northTrack,d,off),b=stationPathAt(layout.northTrack,Math.min(d+2,canopyEnd),off);beam('fascia',[a.x,height(a.x,a.z)+roofHeight+.12,a.z],[b.x,height(b.x,b.z)+roofHeight+.12,b.z],.25,.20);}
 let columns=0;const clear=(q,radius=.35)=>(renderer.roadClearance?.(q.x,q.z)??3)>radius;
 for(let d=canopyStart+4;d<canopyEnd-3;d+=12){const q=stationPathAt(layout.northTrack,d,-4.1),top=stationPathAt(layout.northTrack,d,-5.1);if(!clear(q,.6))continue;beam('wood',[q.x,height(q.x,q.z),q.z],[top.x,height(top.x,top.z)+roofHeight,top.z],1.1,.38);box('concrete',q.x,height(q.x,q.z)-.07,q.z,1.35,.18,.72,Math.atan2(q.dx,q.dz));columns++;}
 // Fine white tactile bands and occasional street furniture give a useful
 // human scale without adding moving traffic or interactive rail crossings.
 for(const off of[-1.1,-1.3,-1.5])strip(layout.northTrack,canopyStart,canopyEnd,off,off-.055,'white',.02);
 for(const off of[1.2,1.4,1.6])strip(layout.southTrack,145,Math.min(255,layout.southTrack.at(-1).d),off,off+.055,'white',.02);
 for(let d=22;d<135;d+=42){const q=stationPathAt(layout.northTrack,d,-3.1);if(!clear(q,.6))continue;const yaw=Math.atan2(-q.dz,q.dx),y=height(q.x,q.z);box('orange',q.x,y+.46,q.z,2.1,.12,.52,yaw);box('orange',q.x-q.dz*.23,y+.78,q.z+q.dx*.23,2.1,.55,.09,yaw);for(const s of[-.7,.7]){const p=stationPathAt(layout.northTrack,d+s,-3.1);box('dark',p.x,y+.24,p.z,.08,.48,.36,yaw);}}
 const signMap=canvasMap(1024,192,(c,w,h)=>{c.fillStyle='#123f69';c.fillRect(0,0,w,h);c.fillStyle='#ed831e';c.fillRect(18,18,125,h-36);c.fillStyle='#fff';c.font='bold 48px Arial';c.textAlign='center';c.fillText('RBS',80,114);c.textAlign='left';c.font='bold 70px Arial';c.fillText('Boll-Utzigen',175,122);});materials.sign=new T.MeshBasicMaterial({map:signMap,side:T.DoubleSide});
 for(const d of[34,123]){const q=stationPathAt(layout.northTrack,d,-2.6);if(!clear(q,.45))continue;const y=height(q.x,q.z);box('dark',q.x,y+1.7,q.z,.075,3.4,.075);const g=new T.PlaneGeometry(3.8,.71);g.rotateY(Math.PI/2+Math.atan2(-q.dz,q.dx));g.translate(q.x,y+3.1,q.z);add('sign',g);}
 // Glass waiting shelter: a shallow frame with orange seats, not the generic
 // solid four-metre box formerly extruded from its mapped footprint.
 const shelter=stationPathAt(layout.northTrack,115,-4.7),sy=height(shelter.x,shelter.z),yaw=Math.atan2(-shelter.dz,shelter.dx);
 if(clear(shelter,1.7)){const local=(u,v,h)=>{const p=stationPathAt(layout.northTrack,115+u,-4.7+v);return[p.x,sy+h,p.z];};for(const u of[-2,2])for(const v of[-.7,.7])beam('metal',local(u,v,0),local(u,v,2.5),.06);box('dark',shelter.x,sy+2.52,shelter.z,4.1,.09,1.5,yaw);for(const v of[-.7,.7]){const q=stationPathAt(layout.northTrack,115,-4.7+v);box('glass',q.x,sy+1.3,q.z,4,2.35,.025,yaw);}for(const u of[-2,2]){const q=stationPathAt(layout.northTrack,115+u,-4.7);box('glass',q.x,sy+1.3,q.z,.025,2.35,1.4,yaw);}}
 // Meter-gauge electrification: one light mast and crossarm per~35m, merged.
 for(let d=8;d<layout.northTrack.at(-1).d;d+=35){const q=stationPathAt(layout.northTrack,d,7.6),a=stationPathAt(layout.northTrack,d,-.6),y=height(q.x,q.z);box('metal',q.x,y+3.3,q.z,.12,6.6,.12);beam('metal',[q.x,y+6.35,q.z],[a.x,y+6.35,a.z],.07);}
 for(const path of[layout.northTrack,layout.southTrack])for(let d=0;d<path.at(-1).d;d+=7){const a=stationPathAt(path,d),b=stationPathAt(path,Math.min(d+7,path.at(-1).d));beam('dark',[a.x,height(a.x,a.z)+5.65,a.z],[b.x,height(b.x,b.z)+5.65,b.z],.014);}
 for(const[key,parts]of groups){const mesh=new T.Mesh(merge(parts),materials[key]);mesh.castShadow=!['white','sign','glass','asphalt','ballast'].includes(key);mesh.receiveShadow=true;renderer.scene.add(mesh);}
 renderer.bollStationStats={...renderer.bollStationStats,drawCalls:groups.size,columns,canopyLength:canopyEnd-canopyStart,rails:2,platforms:2,geometryChangesToRoute:0};
}
