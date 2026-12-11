import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {auditCourse,writeCourseAudit} from './route-quality.mjs';
import {createRouteSampler,ROUTE_GEOMETRY_VERSION} from '../../src/MTBIndoorBern/Scene/route-sampling.js';

const makeCourse=coords=>{let d=0;return {name:'Synthetic audit fixture',origin:{lat:47,lon:8},points:coords.map(([x,z,y=0],i)=>{if(i)d+=Math.hypot(x-coords[i-1][0],z-coords[i-1][1]);return {d,x,z,y,alt:y+500,grade:0};}),get length(){return d;}};};
const straight=makeCourse([[0,0],[0,20],[0,40],[0,60],[0,80]]);
const snapshot=JSON.stringify(straight),report=auditCourse(straight);
assert.equal(JSON.stringify(straight),snapshot,'audit must not alter source samples');
assert.equal(report.model.geometryVersion,ROUTE_GEOMETRY_VERSION);
assert.equal(report.motion.maxRouteYawDegPerSecond,0);
assert.equal(report.motion.maxCameraYawDegPerSecond,0);
assert.equal(report.visualReview.status,'pending');
assert.equal(report.source.status,'missing');
assert.notEqual(report.status,'automated-checks-clear','missing original checks are explicit');
assert.equal(report.motion.physicalLengthM,createRouteSampler(straight).metresBetween(0,straight.length));
for(const bad of [{...straight,length:NaN},{...straight,points:straight.points.map((p,i)=>i===2?{...p,d:0}:p)},
 {...straight,points:straight.points.map((p,i)=>i===2?{...p,y:Infinity}:p)}]){
 const result=auditCourse(bad);assert.equal(result.status,'blocked');assert.ok(result.issues.some(i=>i.code==='invalid-route'));
}
const sBend=makeCourse([[0,0],[0,12],[8,24],[8,36],[0,48],[0,60],[-8,72],[-8,84]]);
assert.ok(!auditCourse(sBend).issues.some(i=>i.severity==='critical'),'natural alternating turns are not countersteer failures');
const hairpin=makeCourse([[0,0],[0,15],[0,30],[2,15],[2,0]]),hairpinReport=auditCourse(hairpin);
assert.ok(hairpinReport.model.modeledTurnarounds>0);
assert.ok(hairpinReport.issues.some(i=>i.code==='inferred-turnarounds'));
assert.ok(!hairpinReport.issues.some(i=>i.severity==='critical'),'a continuous tight hairpin requires review, not automatic rejection');
const raw={points:[{lat:47,lon:8,altitudeM:500},{lat:47,lon:8,altitudeM:500},{lat:47.0002,lon:8,altitudeM:500}]};
assert.equal(auditCourse(straight,{rawInput:raw}).source.nearDuplicateLegs,1);
assert.ok(auditCourse(straight,{rawInput:raw}).issues.some(i=>i.code==='possible-source-noise'));
// The production parity fixture contains the real, translated Gurten compound
// bend. Audit the actual hint API instead of duplicating its reconstruction.
const parity=JSON.parse(await fs.readFile(new URL('../../src/MTBIndoorBern/Scene/route-parity-fixture.json',import.meta.url),'utf8'));
const compound=parity.additionalCases.find(c=>c.course.geometryHints?.compoundTurns?.length)?.course;
assert.ok(compound,'shared fixture must cover the explicit compound-turn correction');
const compoundOriginal=JSON.stringify(compound.points),compoundReport=auditCourse(compound);
assert.equal(JSON.stringify(compound.points),compoundOriginal,'hint auditing preserves raw source points/elevations');
assert.deepEqual(compoundReport.model.geometryHints,compound.geometryHints);
assert.ok(compoundReport.issues.some(i=>i.code==='explicit-geometry-correction'&&i.severity==='review'));
assert.ok(!compoundReport.issues.some(i=>i.severity==='critical'));
assert.equal(compoundReport.model.diagnostics.compoundTurns[0].radius,3);
assert.ok(compoundReport.model.sampledMaximumDisplacementM>1&&compoundReport.model.sampledMaximumDisplacementM<=1.9,'measure actual corrected displacement against unchanged source geometry');
assert.ok(compoundReport.model.diagnostics.compoundTurns[0].measuredMaximumDeviation<=1.9);

const root=await fs.mkdtemp(path.join(os.tmpdir(),'mtb-course-audit-'));
try{
 const courseDirectory=path.join(root,'course'),workDirectory=path.join(root,'private-import'),reportDirectory=path.join(root,'review');
 await fs.mkdir(courseDirectory);await fs.mkdir(workDirectory);
 await fs.writeFile(path.join(courseDirectory,'route.json'),JSON.stringify(straight));
 const original=Buffer.from('<gpx>exact original bytes\r\n</gpx>'),sha=createHash('sha256').update(original).digest('hex');
 await fs.writeFile(path.join(workDirectory,'original.gpx'),original);
 await fs.writeFile(path.join(workDirectory,'manifest.json'),JSON.stringify({inputSha256:sha}));
 await fs.writeFile(path.join(workDirectory,'input-route.json'),JSON.stringify(raw));
 const first=await writeCourseAudit({courseDirectory,workDirectory,reportDirectory});
 assert.equal(first.sourceEvidence.status,'verified');
 assert.equal(first.visualReview.status,'pending');
 const reviewFile=path.join(reportDirectory,'route-review.md');
 await fs.appendFile(reviewFile,'\nHuman correction: preserve the hairpin; inspected video at 12 km/h.\n');
 await fs.writeFile(path.join(reportDirectory,'review-evidence.json'),JSON.stringify({auditIdentity:first.auditIdentity,decision:'approved',reviewer:'Fixture reviewer',captures:['hairpin.mp4']}));
 const rerun=await writeCourseAudit({courseDirectory,workDirectory,reportDirectory});
 assert.equal(rerun.auditIdentity,first.auditIdentity);assert.equal(rerun.visualReview.status,'approved-manually');
 const changed=await writeCourseAudit({courseDirectory,workDirectory,reportDirectory,speedMps:7});
 assert.equal(changed.visualReview.status,'stale');
 assert.match(await fs.readFile(reviewFile,'utf8'),/Human correction: preserve the hairpin/,'manual notes survive reruns');
 assert.deepEqual(await fs.readFile(path.join(workDirectory,'original.gpx')),original,'audit never edits preserved original');
 await fs.writeFile(path.join(workDirectory,'original.gpx'),'wrong');
 assert.equal((await writeCourseAudit({courseDirectory,workDirectory,reportDirectory})).status,'blocked','source hash mismatch cannot pass');
 const missing=spawnSync(process.execPath,[fileURLToPath(new URL('./route-quality.mjs',import.meta.url)),path.join(root,'missing'),'--out',path.join(root,'missing-review')],{encoding:'utf8'});
 assert.equal(missing.status,2);assert.match(missing.stderr,/NOT COMPLETED/);
 const correctedDirectory=path.join(root,'corrected-course'),correctedReview=path.join(root,'corrected-review');
 await fs.mkdir(correctedDirectory);await fs.writeFile(path.join(correctedDirectory,'route.json'),JSON.stringify(compound));
 const corrected=await writeCourseAudit({courseDirectory:correctedDirectory,reportDirectory:correctedReview});
 await fs.writeFile(path.join(correctedReview,'review-evidence.json'),JSON.stringify({auditIdentity:corrected.auditIdentity,decision:'approved',reviewer:'Fixture reviewer',captures:['compound-turn.mp4']}));
 const reasonChanged=structuredClone(compound);reasonChanged.geometryHints.compoundTurns[0].reason+=' Additional reference reviewed.';
 await fs.writeFile(path.join(correctedDirectory,'route.json'),JSON.stringify(reasonChanged));
 const updated=await writeCourseAudit({courseDirectory:correctedDirectory,reportDirectory:correctedReview});
 assert.notEqual(updated.auditIdentity,corrected.auditIdentity,'hint provenance belongs to the reviewed source identity');
 assert.notEqual(updated.model.geometryHintsSha256,corrected.model.geometryHintsSha256);
 assert.equal(updated.visualReview.status,'stale');
 assert.equal(updated.model.sampledMaximumDisplacementM,corrected.model.sampledMaximumDisplacementM,'a reason-only change does not alter the curve');
 assert.match(await fs.readFile(path.join(correctedReview,'route-review.md'),'utf8'),/25–45 m, requested radius 3 m/);
 // Exercise the real CLI against an isolated source copy. Changing only the
 // renderer's road or ground module must invalidate approved moving evidence,
 // even though the sampled centreline and its motion metrics are identical.
 const modelCopy=path.join(root,'model-copy'),repository=new URL('../../',import.meta.url);
 const copyFiles=['tools/course-import/route-quality.mjs','tools/course-import/fetch_gpx.py','tools/course-import/build_course.mjs',
  ...['route-sampling.js','rider-camera.js','gurten-features.js','road-ribbon.js','alpine-ground.js','course-details.js','course-surface.js','trail-support.js','vendor/three.module.js','vendor/three.core.js'].map(name=>'src/MTBIndoorBern/Scene/'+name)];
 for(const name of copyFiles){const target=path.join(modelCopy,name);await fs.mkdir(path.dirname(target),{recursive:true});await fs.copyFile(new URL(name,repository),target);}
 for(const moduleName of ['road-ribbon.js','alpine-ground.js','course-details.js','course-surface.js','trail-support.js']){
  const directory=path.join(root,'renderer-review-'+moduleName),modulePath=path.join(modelCopy,'src/MTBIndoorBern/Scene',moduleName),originalModule=await fs.readFile(modulePath);
  const runCopiedAudit=async()=>{
   const run=spawnSync(process.execPath,[path.join(modelCopy,'tools/course-import/route-quality.mjs'),courseDirectory,'--out',directory],{encoding:'utf8'});
   assert.equal(run.status,0,run.stderr);return JSON.parse(await fs.readFile(path.join(directory,'route-quality.json'),'utf8'));
  };
  const baseline=await runCopiedAudit();
  assert.equal(baseline.model.moduleSha256[moduleName],createHash('sha256').update(originalModule).digest('hex'));
  await fs.writeFile(path.join(directory,'review-evidence.json'),JSON.stringify({auditIdentity:baseline.auditIdentity,decision:'approved',reviewer:'Fixture reviewer',captures:['switchback.mp4']}));
  assert.equal((await runCopiedAudit()).visualReview.status,'approved-manually');
  await fs.appendFile(modulePath,'\n// Changed renderer source identity for review-staleness regression.\n');
  const modified=await runCopiedAudit();
  assert.notEqual(modified.model.moduleSha256[moduleName],baseline.model.moduleSha256[moduleName]);
  assert.notEqual(modified.auditIdentity,baseline.auditIdentity,'renderer-only changes belong to the reviewed identity');
  assert.equal(modified.visualReview.status,'stale','approved video evidence must not survive a renderer-module change');
  assert.equal(modified.routeSha256,baseline.routeSha256);assert.deepEqual(modified.motion,baseline.motion,'unchanged centreline metrics cannot keep changed rendering approved');
  await fs.writeFile(modulePath,originalModule);
 }
 // Run the actual generic builder with a tiny synthetic cache. Terrain is
 // intentionally absent: this fixture tests the audit hook, not geodata quality.
 const buildWork=path.join(root,'builder-work'),buildOut=path.join(root,'builder-output');
 await fs.mkdir(path.join(buildWork,'terrain'),{recursive:true});
 await fs.writeFile(path.join(buildWork,'original.gpx'),original);
 await fs.writeFile(path.join(buildWork,'manifest.json'),JSON.stringify({name:'Offline builder fixture',origin:straight.origin,inputSha256:sha,output:buildOut,waypoints:[],imagery:{zoom:16,x0:34224,x1:34224,y0:23050,y1:23050}}));
 await fs.writeFile(path.join(buildWork,'input-route.json'),JSON.stringify({source:'synthetic.gpx',summary:{distanceM:80,loopGapM:80},points:[{lat:47,lon:8,altitudeM:500},{lat:47.00036,lon:8,altitudeM:500},{lat:47.00072,lon:8,altitudeM:500}]}));
 const built=spawnSync(process.execPath,[fileURLToPath(new URL('./build_course.mjs',import.meta.url)),buildWork],{encoding:'utf8'});
 assert.equal(built.status,0,built.stderr);
 const automatic=JSON.parse(await fs.readFile(path.join(buildWork,'quality-review','route-quality.json'),'utf8'));
 assert.equal(automatic.sourceEvidence.status,'verified');assert.equal(automatic.visualReview.status,'pending');
 assert.ok(await fs.stat(path.join(buildWork,'quality-review','route-review.md')));
 await assert.rejects(fs.stat(path.join(buildOut,'original.gpx')),{code:'ENOENT'});
}finally{
 const resolved=path.resolve(root),temporaryRoot=path.resolve(os.tmpdir());
 assert.equal(path.dirname(resolved),temporaryRoot);assert.ok(path.basename(resolved).startsWith('mtb-course-audit-'));
 await fs.rm(resolved,{recursive:true,force:true});
}
console.log('Course-import audit checks passed: shared production geometry/camera, source integrity, malformed data, genuine S-bends/hairpins, diagnostics, missing CLI inputs, review identity and preserved human notes.');
