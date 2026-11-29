// Public map anchors, never recorded rider coordinates. OpenStreetMap contributors,
// railway ways708896393/394/1317371797 and platforms889444204/708896392,
// checked against swisstopo SWISSIMAGE on2026-11-29. Dimensions beyond the mapped
// outlines are a restrained visual interpretation of the modern RBS station.
export const BOLL_STATION = Object.freeze({
 version:1,access:[7.54680,46.95310],startTolerance:85,
 northTrack:[[7.54500,46.9527413],[7.5454249,46.9528426],[7.5457146,46.9528971],[7.5459615,46.9529348],[7.5463940,46.9529921],[7.5467968,46.9530295],[7.5473293,46.9530482],[7.5475647,46.9530478],[7.5477580,46.9530393],[7.5479692,46.9530195],[7.5481502,46.9529918],[7.5483502,46.9529513]],
 southTrack:[[7.54500,46.9527036],[7.5454396,46.9528050],[7.5457221,46.9528598],[7.5459761,46.9529011],[7.5464067,46.9529572],[7.5468019,46.9529936],[7.5473309,46.9530156],[7.5475661,46.9530137],[7.5477587,46.9530038],[7.5479730,46.9529865],[7.5481423,46.9529569],[7.5483501,46.9529097]],
 northPlatform:[[7.5450639,46.9527818],[7.5454171,46.9528574],[7.5458379,46.9529329],[7.5463744,46.9530096],[7.5467384,46.9530398],[7.5467364,46.9531013],[7.5463637,46.9530593],[7.5458164,46.9529766],[7.5453936,46.9529024],[7.5450424,46.9528208]],
 southPlatform:[[7.5468823,46.9529816],[7.5473305,46.9529981],[7.5475651,46.9529983],[7.5477587,46.9529877],[7.5479658,46.9529677],[7.5481511,46.9529368],[7.5483354,46.9528923],[7.5484863,46.9528513],[7.5484617,46.9528201],[7.5481160,46.9529043],[7.5479509,46.9529197],[7.5477437,46.9529422],[7.5475933,46.9529479],[7.5472024,46.9529495],[7.5468862,46.9529379]],
 forecourt:[[7.5457705,46.9530222],[7.5461864,46.9530921],[7.5465201,46.9531288],[7.5467794,46.9531483],[7.5471278,46.9531658],[7.5473945,46.9531671]],
 canopyFrom:10,canopyTo:138,canopyHeight:4.25,
 sources:['https://www.he-holzbau.ch/de/node/255','https://www.strabag.ch/projekte/boll-umfahrung-rbs','https://www.openstreetmap.org/way/889444204','https://map.geo.admin.ch/']
});
export function geographicPoint(origin,[lon,lat]){return{x:(lon-origin.lon)*111320*Math.cos(origin.lat*Math.PI/180),z:(origin.lat-lat)*111320};}
export function stationPath(points){const out=points.map(p=>({...p,d:0}));for(let i=1;i<out.length;i++)out[i].d=out[i-1].d+Math.hypot(out[i].x-out[i-1].x,out[i].z-out[i-1].z);return out;}
export function stationPathAt(path,d,offset=0){d=Math.max(0,Math.min(path.at(-1).d,d));let i=1;while(i<path.length-1&&path[i].d<d)i++;const a=path[i-1],b=path[i],length=b.d-a.d,t=length?(d-a.d)/length:0,dx=(b.x-a.x)/(length||1),dz=(b.z-a.z)/(length||1);return{x:a.x+(b.x-a.x)*t-dz*offset,z:a.z+(b.z-a.z)*t+dx*offset,dx,dz,d};}
export function stationNearest(path,x,z){let best={distance:Infinity,d:0,side:0};for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz),t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/(length*length||1))),px=a.x+dx*t,pz=a.z+dz*t,distance=Math.hypot(x-px,z-pz);if(distance<best.distance)best={distance,d:a.d+t*length,side:((z-pz)*dx-(x-px)*dz)/(length||1),x:px,z:pz};}return best;}
export function createBollStationLayout(course,info){
 if(info?.id!=='al-dente'||!Number.isFinite(course?.origin?.lat)||!Number.isFinite(course?.origin?.lon)||!course.points?.length)return null;
 const start=course.points[0],access=geographicPoint(course.origin,BOLL_STATION.access);
 if(![start.x,start.y,start.z].every(Number.isFinite)||Math.hypot(start.x-access.x,start.z-access.z)>BOLL_STATION.startTolerance||start.y<540||start.y>600)return null;
 const convert=list=>list.map(p=>geographicPoint(course.origin,p));
 return{access,northTrack:stationPath(convert(BOLL_STATION.northTrack)),southTrack:stationPath(convert(BOLL_STATION.southTrack)),northPlatform:convert(BOLL_STATION.northPlatform),southPlatform:convert(BOLL_STATION.southPlatform),forecourt:stationPath(convert(BOLL_STATION.forecourt))};
}
export function bollStationContains(layout,x,z){if(!layout)return false;const n=stationNearest(layout.northTrack,x,z);return n.distance<19&&n.side>-17&&n.side<11;}
