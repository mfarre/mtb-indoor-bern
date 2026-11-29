import {createRouteSampler} from './route-sampling.js';

// Percentages refer to the same continuous course gradient used by the ride,
// not the reduced/calibrated trainer load. Boundaries belong to the higher band.
export const GRADE_BANDS=Object.freeze([
 {max:-1,color:'#68b7e5',label:'Downhill',description:'Downhill: below −1%'},
 {max:1,color:'#91a1a5',label:'Flat',description:'Nearly flat: −1% to below 1%'},
 {max:4,color:'#8fcf81',label:'1–4%',description:'Climb: 1% to below 4%'},
 {max:7,color:'#e6d069',label:'4–7%',description:'Climb: 4% to below 7%'},
 {max:10,color:'#f4a05e',label:'7–10%',description:'Climb: 7% to below 10%'},
 {max:15,color:'#eb7577',label:'10–15%',description:'Climb: 10% to below 15%'},
 {max:Infinity,color:'#bf92e3',label:'15%+',description:'Climb: 15% or steeper'}
]);

export function gradeBand(grade){
 return GRADE_BANDS.find(b=>grade<b.max)??GRADE_BANDS.at(-1);
}

export function buildElevationProfile(course,columns=1300){
 const sampler=createRouteSampler(course),count=Math.max(1,Math.floor(columns));
 const points=Array.from({length:count+1},(_,i)=>sampler.sample(course.length*(i/count)));
 const bands=[];
 for(let i=0;i<count;i++){
  const color=gradeBand(sampler.sample(course.length*(i+.5)/count).grade).color;
  const last=bands.at(-1);
  if(last?.color===color)last.to=i+1;
  else bands.push({from:i,to:i+1,color});
 }
 const altitudes=points.map(p=>p.alt);
 return{length:course.length,columns:count,points,bands,min:Math.min(...altitudes)-10,max:Math.max(...altitudes)+10};
}

export function setupGradeLegend(element){
 element.replaceChildren();
 for(const band of GRADE_BANDS){
  const item=document.createElement('span');item.title=band.description;
  const swatch=document.createElement('i');swatch.style.backgroundColor=band.color;swatch.setAttribute('aria-hidden','true');
  item.append(swatch,document.createTextNode(band.label));element.append(item);
 }
 element.setAttribute('aria-label',GRADE_BANDS.map(b=>b.description).join('. '));
}

export function drawElevationProfile(context,model,width,height,distance,startDistance=0){
 const c=context,x=d=>d/model.length*width,y=alt=>height-7-(alt-model.min)/(model.max-model.min)*(height-18);
 const outline=()=>{c.beginPath();model.points.forEach((p,i)=>i?c.lineTo(x(p.d),y(p.alt)):c.moveTo(x(p.d),y(p.alt)));};
 c.clearRect(0,0,width,height);c.save();
 outline();c.lineTo(width,height);c.lineTo(0,height);c.closePath();c.clip();
 c.globalAlpha=.78;
 for(const band of model.bands){c.fillStyle=band.color;c.fillRect(band.from/model.columns*width,0,(band.to-band.from)/model.columns*width,height);}
 c.restore();
 outline();c.strokeStyle='#dce8dc';c.lineWidth=1.6;c.lineJoin='round';c.stroke();
 // Mark the travelled line without washing out its gradient colours.
 const start=Math.max(0,Math.min(model.length,startDistance)),end=Math.max(start,Math.min(model.length,distance));
 if(end>start){c.save();c.beginPath();c.rect(x(start),0,x(end)-x(start),height);c.clip();outline();c.strokeStyle='#ffffff';c.lineWidth=3.5;c.stroke();c.restore();}
}
