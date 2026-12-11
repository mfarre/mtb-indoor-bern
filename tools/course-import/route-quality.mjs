#!/usr/bin/env node
// Offline diagnostics use the same centreline and camera as the game.
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {createRouteSampler, ROUTE_GEOMETRY_VERSION} from '../../src/MTBIndoorBern/Scene/route-sampling.js';
import {RiderCameraMotion} from '../../src/MTBIndoorBern/Scene/rider-camera.js';
import {gurtenLiftAt} from '../../src/MTBIndoorBern/Scene/gurten-features.js';

export const AUDIT_VERSION=1;
const hash=value=>createHash('sha256').update(typeof value==='string'||Buffer.isBuffer(value)?value:JSON.stringify(value)).digest('hex');
const degrees=value=>value*180/Math.PI;
const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const heading=frame=>Math.atan2(frame.tangent.x,frame.tangent.z);
const round=value=>Number.isFinite(value)?+value.toFixed(6):null;
const stats=values=>{
 const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);
 return sorted.length?{count:sorted.length,min:round(sorted[0]),median:round(sorted[Math.floor(sorted.length*.5)]),p95:round(sorted[Math.floor((sorted.length-1)*.95)]),max:round(sorted.at(-1))}:{count:0,min:null,median:null,p95:null,max:null};
};
const location=p=>({distanceM:round(p.d),xM:round(p.x),zM:round(p.z)});
function turnSignals(points){
 const turns=[];
 for(let i=1;i<points.length-1;i++){
  const a=points[i-1],b=points[i],c=points[i+1],u={x:b.x-a.x,z:b.z-a.z},v={x:c.x-b.x,z:c.z-b.z};
  if(Math.hypot(u.x,u.z)<.01||Math.hypot(v.x,v.z)<.01)continue;
  turns.push({...location(b),angleDeg:degrees(Math.atan2(u.z*v.x-u.x*v.z,u.x*v.x+u.z*v.z)),index:i});
 }
 let alternatingSmallTurns=0;
 for(let i=1;i<turns.length;i++)if(turns[i].index===turns[i-1].index+1&&turns[i].angleDeg*turns[i-1].angleDeg<0&&Math.abs(turns[i].angleDeg)<26&&Math.abs(turns[i-1].angleDeg)<26)alternatingSmallTurns++;
 return {alternatingSmallTurns,sharpReversals:turns.filter(t=>Math.abs(t.angleDeg)>126).map(t=>({...t,angleDeg:round(t.angleDeg)})),
  maximumAbsoluteTurnDeg:round(turns.reduce((maximum,t)=>Math.max(maximum,Math.abs(t.angleDeg)),0))};
}
function rawDiagnostics(raw,origin){
 if(!raw?.points?.length)return {status:'missing',note:'Original samples were not supplied; source-noise checks were not run.'};
 if(!origin||!Number.isFinite(origin.lat)||!Number.isFinite(origin.lon)||raw.points.some(p=>!['lat','lon','altitudeM'].every(k=>Number.isFinite(p[k]))))return {status:'invalid',note:'Source samples require finite coordinates/elevations and a route origin.'};
 const sx=111320*Math.cos(origin.lat*Math.PI/180);let chainage=0;
 const points=raw.points.map((p,i)=>{const q={x:(p.lon-origin.lon)*sx,z:-(p.lat-origin.lat)*111320,alt:p.altitudeM};if(i){const a=raw.points[i-1];chainage+=Math.hypot((p.lon-a.lon)*sx,(p.lat-a.lat)*111320);}return {...q,d:chainage};});
 const spacing=points.slice(1).map((p,i)=>p.d-points[i].d);
 return {status:'checked',points:points.length,spacingM:stats(spacing),nearDuplicateLegs:spacing.filter(x=>x<.05).length,
  longGaps:spacing.flatMap((x,i)=>x>100?[{distanceM:round(points[i].d),lengthM:round(x)}]:[]),...turnSignals(points),
  note:'Alternating small turns and sharp reversals are review signals, not proof of bad GPS. Legitimate S-bends/hairpins are retained.'};
}

export function auditCourse(course,{rawInput=null,features=null,speedMps=8,fps=60,modelHashes={},sourceEvidence={status:'missing'}}={}){
 const issues=[];const add=(severity,code,message,details={})=>issues.push({severity,code,message,...details});
 const report={schemaVersion:AUDIT_VERSION,name:course?.name??'Unnamed course',routeSha256:hash(course??null),
  sourceEvidence,model:{geometryVersion:ROUTE_GEOMETRY_VERSION,moduleSha256:modelHashes,geometryHints:structuredClone(course?.geometryHints??null),geometryHintsSha256:hash(course?.geometryHints??null)},
  method:{speedMps,fps,physicalStepM:speedMps/fps,note:'Physical metres via the production sampler; no route rewriting, no invented survey measurements.'},issues,
  visualReview:{status:'pending',required:'Moving captures through hotspots and one straight segment; screenshots alone cannot verify motion.'}};
 if(!Number.isFinite(speedMps)||speedMps<=0||speedMps>30||!Number.isFinite(fps)||fps<12||fps>240)throw Error('Audit speed must be >0 and <=30 m/s; FPS must be 12–240.');
 let sampler;
 try{sampler=createRouteSampler(course);}catch(error){add('critical','invalid-route',error.message);report.status='blocked';return report;}
 const points=course.points,sourceSpacing=points.slice(1).map((p,i)=>p.d-points[i].d);
 report.source=rawDiagnostics(rawInput,course.origin);
 if(report.source.status!=='checked')add('review','source-not-checked',report.source.note);
 if(sourceEvidence.status!=='verified')add('review','original-not-verified','A preserved original GPX and its matching SHA256 have not been verified.');
 if(report.source.nearDuplicateLegs||report.source.alternatingSmallTurns)add('review','possible-source-noise','Inspect duplicate/alternating source samples against imagery or video; do not smooth every S-bend.',{nearDuplicateLegs:report.source.nearDuplicateLegs??0,alternatingSmallTurns:report.source.alternatingSmallTurns??0});
 if(report.source.longGaps?.length)add('review','source-gaps','Sparse original samples need visual review.',{hotspots:report.source.longGaps.slice(0,20)});
 report.imported={points:points.length,chainageM:course.length,spacingM:stats(sourceSpacing),...turnSignals(points)};
 report.model.modeledTurnarounds=sampler.modeledTurnarounds??null;
 report.model.diagnostics=sampler.diagnostics??null;
 report.model.decisions=['Production source-spaced tangent fillets; bounded noise treatment; recorded chainage retained.',
  'Runtime elevation interpolation preserves imported elevation anchors. Imported elevations may already be smoothed.',
  'Near reversals may require an inferred turnaround; these are not field-surveyed geometry.'];
 if(course.geometryHints?.compoundTurns?.length){
  report.model.decisions.push('Explicit compound-turn corrections are recorded in geometryHints; raw source points remain the comparison baseline.');
  add('review','explicit-geometry-correction','This route includes explicit modeled turn corrections. Review their ranges, reasons/provenance, measured displacement and moving captures; they are not surveyed geometry.',{hints:structuredClone(course.geometryHints.compoundTurns)});
 }
 if(report.imported.sharpReversals.length||sampler.modeledTurnarounds)add('review','inferred-turnarounds','Inspect near-reversal locations and approach/exit lines; do not interpret them as surveyed bends.',{hotspots:report.imported.sharpReversals.slice(0,30)});
 let maxDisplacement=0,maxAltitudeError=0,maxHeightError=0,maxGradeMismatch=0,oppositeGrades=0;
 const displaced=[];
 for(let i=0;i<points.length;i++){
  const p=points[i],q=sampler.sample(p.d),shift=Math.hypot(q.x-p.x,q.z-p.z);
  maxDisplacement=Math.max(maxDisplacement,shift);maxAltitudeError=Math.max(maxAltitudeError,Math.abs(q.alt-p.alt));maxHeightError=Math.max(maxHeightError,Math.abs(q.y-p.y));
  displaced.push({...location(p),shiftM:round(shift)});
  if(i<points.length-1){const b=points[i+1],horizontal=Math.hypot(b.x-p.x,b.z-p.z);if(horizontal>.001){const geometric=(b.y-p.y)/horizontal*100;maxGradeMismatch=Math.max(maxGradeMismatch,Math.abs(p.grade-geometric));if(Math.abs(p.grade)>.1&&Math.abs(geometric)>.1&&p.grade*geometric<0)oppositeGrades++;}}
 }
 report.model.sourceAnchorDisplacementM=round(maxDisplacement);report.model.largestDisplacements=displaced.sort((a,b)=>b.shiftM-a.shiftM).slice(0,10);
 report.elevation={maxAnchorAltitudeErrorM:round(maxAltitudeError),maxAnchorHeightErrorM:round(maxHeightError),maxImportedGradeMismatchPercent:round(maxGradeMismatch),oppositeImportedGrades:oppositeGrades};
 if(maxAltitudeError>1e-6||maxHeightError>1e-6)add('critical','elevation-anchor-change','Runtime curve changed an imported elevation anchor.');
 if(maxGradeMismatch>.1||oppositeGrades)add('review','imported-grade-mismatch','Stored grade differs from imported geometry; inspect the elevation pipeline and trainer smoothing.');
 if(maxDisplacement>1)add('review','model-displacement','Runtime centreline moves over 1 m from at least one imported anchor.',{maximumM:round(maxDisplacement)});
 const renderSpacing=sampler.points.slice(1).map((p,i)=>sampler.metresBetween(sampler.points[i].d,p.d));
 report.model.renderSamples=sampler.points.length;report.model.renderSpacingM=stats(renderSpacing);
 // Continuity checks on both sides of the production renderer's knots. A
 // natural S-bend may change curvature sign; that is never a blocker here.
 let largestJoinYaw=0,largestJoinGap=0;
 for(const p of sampler.points){
  const a=sampler.frame(Math.max(0,p.d-1e-6)),b=sampler.frame(Math.min(course.length,p.d+1e-6));
  const at=sampler.frame(p.d);
  if(!Number.isFinite(at.horizontalScale)||at.horizontalScale<=1e-9)add('critical','zero-route-tangent','The underlying horizontal curve has a zero or invalid derivative.',location(p));
  const gap=Math.hypot(b.point.x-a.point.x,b.point.y-a.point.y,b.point.z-a.point.z),yaw=Math.abs(degrees(delta(heading(a),heading(b))));
  largestJoinGap=Math.max(largestJoinGap,gap);largestJoinYaw=Math.max(largestJoinYaw,yaw);
  if(gap>.02||yaw>2)add('critical','geometric-discontinuity','Position or tangent jumps across a production route knot.',{...location(p),gapM:round(gap),yawDeg:round(yaw)});
 }
 report.model.joinContinuity={largestGapM:round(largestJoinGap),largestYawDeg:round(largestJoinYaw)};
 const camera=new RiderCameraMotion(),step=speedMps/fps,dt=1/fps,total=sampler.metresBetween(0,course.length),hotspots=[];
 let previous=null,maxRouteYaw=0,maxCameraYaw=0,maxGrade=0,maxSupportLift=0,finiteFailures=0,sourceIndex=0,maxRuntimeDisplacement=0,runtimeDisplacementLocation=null;
 const featureHeight=features?.jumps?d=>gurtenLiftAt(d,features):()=>0;
 for(let metres=0;metres<=total+step;metres+=step){
  const d=sampler.advance(0,Math.min(total,metres)),frame=sampler.frame(d),pose=camera.update(sampler,d,dt,'ride',{physicalSpeedKmh:speedMps*3.6,presentationEpoch:'audit',presentationFresh:true,presentation:{stableCamera:true}},featureHeight);
  if(![frame.point.x,frame.point.y,frame.point.z,frame.point.grade,frame.tangent.x,frame.tangent.z,frame.horizontalScale,pose.heading,pose.pitch,pose.supportLift].every(Number.isFinite)||Math.hypot(frame.tangent.x,frame.tangent.z)<.99||frame.horizontalScale<=1e-9)finiteFailures++;
  while(sourceIndex<points.length-2&&points[sourceIndex+1].d<d)sourceIndex++;
  const a=points[sourceIndex],b=points[sourceIndex+1],t=(d-a.d)/(b.d-a.d),shift=Math.hypot(frame.point.x-(a.x+(b.x-a.x)*t),frame.point.z-(a.z+(b.z-a.z)*t));
  if(shift>maxRuntimeDisplacement){maxRuntimeDisplacement=shift;runtimeDisplacementLocation=location(frame.point);}
  maxGrade=Math.max(maxGrade,Math.abs(frame.point.grade));maxSupportLift=Math.max(maxSupportLift,pose.supportLift);
  if(previous){const routeYaw=Math.abs(degrees(delta(previous.heading,heading(frame))))/dt,cameraYaw=Math.abs(degrees(delta(previous.camera,pose.heading)))/dt;maxRouteYaw=Math.max(maxRouteYaw,routeYaw);maxCameraYaw=Math.max(maxCameraYaw,cameraYaw);if(routeYaw>80||cameraYaw>80)hotspots.push({...location(frame.point),routeYawDegPerSecond:round(routeYaw),cameraYawDegPerSecond:round(cameraYaw)});}
  previous={heading:heading(frame),camera:pose.heading};if(metres>=total)break;
 }
 const selected=[];
 for(const p of hotspots.sort((a,b)=>b.routeYawDegPerSecond-a.routeYawDegPerSecond))if(!selected.some(q=>Math.abs(q.distanceM-p.distanceM)<10)){selected.push(p);if(selected.length===20)break;}
 report.motion={samples:Math.ceil(total/step)+1,physicalLengthM:round(total),maxRouteYawDegPerSecond:round(maxRouteYaw),maxCameraYawDegPerSecond:round(maxCameraYaw),maxAbsoluteGradePercent:round(maxGrade),maxFeatureSupportLiftM:round(maxSupportLift),hotspots:selected,
  countersteer:'General curvature sign changes are permitted. This audit does not infer monotonic turn intent from arbitrary GPX S-bends.'};
 report.model.sampledMaximumDisplacementM=round(maxRuntimeDisplacement);report.model.sampledMaximumDisplacementLocation=runtimeDisplacementLocation;
 if(maxRuntimeDisplacement>1&&maxDisplacement<=1)add('review','model-displacement','Runtime centreline moves over 1 m from the imported polyline at the same chainage.',{maximumM:round(maxRuntimeDisplacement),...runtimeDisplacementLocation});
 if(finiteFailures)add('critical','invalid-runtime-frame','Runtime route/camera produced non-finite data or a degenerate tangent.',{samples:finiteFailures});
 if(maxRouteYaw>120)add('review','tight-turn-at-audit-speed','The fixed audit speed is too high for some tight turns; inspect moving capture at a realistic speed before changing geometry.',{hotspots:selected});
 if(maxGrade>40)add('review','steep-runtime-grade','Inspect steep elevation segments against source data and trainer grade smoothing.',{maximumPercent:round(maxGrade)});
 report.status=issues.some(i=>i.severity==='critical')?'blocked':issues.length?'review-required':'automated-checks-clear';
 return report;
}

const optionalJson=async file=>{try{return JSON.parse(await fs.readFile(file,'utf8'));}catch(error){if(error.code==='ENOENT')return null;throw error;}};
export async function writeCourseAudit({courseDirectory,reportDirectory,workDirectory=null,speedMps=8}){
 if(!courseDirectory||!reportDirectory)throw Error('A course directory and explicit report directory are required.');
 const course=JSON.parse(await fs.readFile(path.join(courseDirectory,'route.json'),'utf8'));
 const features=await optionalJson(path.join(courseDirectory,'features.json'));
 const rawInput=workDirectory?await optionalJson(path.join(workDirectory,'input-route.json')):null;
 const manifest=workDirectory?await optionalJson(path.join(workDirectory,'manifest.json')):null;
 let sourceEvidence={status:'missing'};
 if(workDirectory&&manifest){try{const original=await fs.readFile(path.join(workDirectory,'original.gpx'));const actual=hash(original);sourceEvidence={status:actual===manifest.inputSha256?'verified':'mismatch',sha256:actual,expectedSha256:manifest.inputSha256};}catch(error){if(error.code!=='ENOENT')throw error;}}
 // Visible road footprints and switchback terrain can change without altering
 // the riding centreline. Such changes also invalidate an earlier video review.
 const modelHashes={};for(const name of ['route-sampling.js','rider-camera.js','gurten-features.js','road-ribbon.js','alpine-ground.js','course-details.js','course-surface.js','trail-support.js'])modelHashes[name]=hash(await fs.readFile(new URL(`../../src/MTBIndoorBern/Scene/${name}`,import.meta.url)));
 for(const name of ['fetch_gpx.py','build_course.mjs','route-quality.mjs'])modelHashes[`import/${name}`]=hash(await fs.readFile(new URL(name,import.meta.url)));
 const report=auditCourse(course,{rawInput,features,speedMps,modelHashes,sourceEvidence});
 if(sourceEvidence.status==='mismatch'){report.issues.push({severity:'critical',code:'original-hash-mismatch',message:'Preserved GPX differs from its import manifest.'});report.status='blocked';}
 report.auditIdentity=hash({auditVersion:AUDIT_VERSION,route:report.routeSha256,source:sourceEvidence,raw:rawInput?hash(rawInput):null,features:features?hash(features):null,modelHashes,speedMps});
 await fs.mkdir(reportDirectory,{recursive:true});
 const previous=await optionalJson(path.join(reportDirectory,'route-quality.json')),evidence=await optionalJson(path.join(reportDirectory,'review-evidence.json'));
 const stale=!!(previous&&previous.auditIdentity!==report.auditIdentity)||!!(evidence&&evidence.auditIdentity!==report.auditIdentity);
 report.visualReview={...report.visualReview,status:stale?'stale':evidence?.decision==='approved'&&evidence.auditIdentity===report.auditIdentity&&evidence.reviewer&&Array.isArray(evidence.captures)&&evidence.captures.length?'approved-manually':'pending',evidenceFile:evidence?'review-evidence.json':null};
 const summary=['<!-- GENERATED AUDIT SUMMARY: START -->',`## Latest automated audit`,
  `- Result: **${report.status}**; moving visual review: **${report.visualReview.status}**.`,
  `- Audit identity: \`${report.auditIdentity}\``,
  `- Route SHA256: \`${report.routeSha256}\`; geometry version: ${ROUTE_GEOMETRY_VERSION}.`,
  `- Fixed diagnostic speed: ${speedMps} m/s. Tight-turn flags do not mean the GPX should be flattened.`,
  `- Explicit modeled turn corrections (source chainage): ${(report.model.geometryHints?.compoundTurns??[]).map(h=>`${h.from}–${h.to} m, requested radius ${h.radius} m`).join('; ')||'None.'}`,
  `- Review hotspots (route chainage, metres): ${(report.motion?.hotspots??[]).map(p=>p.distanceM).join(', ')||'See JSON issues; none above the motion threshold.'}`,
  `- JSON details: [route-quality.json](route-quality.json).`,
  '<!-- GENERATED AUDIT SUMMARY: END -->'].join('\n');
 const reviewFile=path.join(reportDirectory,'route-review.md');let markdown;
 try{markdown=await fs.readFile(reviewFile,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;}
 if(markdown){const marker=/<!-- GENERATED AUDIT SUMMARY: START -->[\s\S]*?<!-- GENERATED AUDIT SUMMARY: END -->/;markdown=marker.test(markdown)?markdown.replace(marker,summary):`${summary}\n\n${markdown}`;}
 else markdown=`# Course import review\n\n${summary}\n\n## Human review and correction notes\n\nDecision: PENDING\nReviewer / date: \n\n- Source provenance, permission and private/public status:\n- Original GPX preserved and hash checked:\n- Photos / map / video references and what they establish:\n- Source noise, gaps, inferred turnarounds and genuine hairpins:\n- Corrections made, reasons, affected chainages, and measurements before/after:\n- Moving captures: one straight, each flagged bend, uphill/downhill, and constructed jumps if present:\n- Speed, demo multiplier, stable-camera setting and capture frame rate:\n- Profile/road/trainer agreement and regression checks:\n- Remaining limits or inaccuracies:\n\nAfter review, optionally save review-evidence.json with auditIdentity, decision (approved), reviewer and a nonempty captures array. Evidence is a human assertion; the script does not inspect videos. A changed source, route, runtime or audit speed makes earlier evidence stale. Manual notes are retained on rerun. Do not publish private source files or captures without authorization.\n`;
 await fs.writeFile(path.join(reportDirectory,'route-quality.json'),JSON.stringify(report,null,2)+'\n');await fs.writeFile(reviewFile,markdown);
 return report;
}

async function main(){
 const args=process.argv.slice(2),courseDirectory=args.shift();let reportDirectory,workDirectory,speedMps=8;
 while(args.length){const flag=args.shift(),value=args.shift();if(!value)throw Error(`Missing value for ${flag}`);if(flag==='--out')reportDirectory=value;else if(flag==='--work')workDirectory=value;else if(flag==='--speed')speedMps=Number(value);else throw Error(`Unknown option: ${flag}`);}
 if(!courseDirectory||!reportDirectory)throw Error('Usage: node route-quality.mjs COURSE_DIR --out REVIEW_DIR [--work IMPORT_WORK_DIR] [--speed 8]');
 const report=await writeCourseAudit({courseDirectory:path.resolve(courseDirectory),reportDirectory:path.resolve(reportDirectory),workDirectory:workDirectory?path.resolve(workDirectory):null,speedMps});
 console.log(JSON.stringify({status:report.status,visualReview:report.visualReview.status,issues:report.issues.length,reportDirectory:path.resolve(reportDirectory)}));
 if(report.status==='blocked')process.exitCode=2;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url)main().catch(error=>{console.error(`Route audit NOT COMPLETED: ${error.message}`);process.exitCode=2;});
