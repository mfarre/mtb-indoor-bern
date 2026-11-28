import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('capture.html',import.meta.url),'utf8');
const source=html.split('// BEGIN BENCHMARK FRAME PACER')[1].split('// END BENCHMARK FRAME PACER')[0];
const createFramePacer=new Function(source+';return createFramePacer;')();
for(const refresh of [60,120,144])for(const fps of [30,60]){
 const pace=createFramePacer(1000/fps),rendered=[];
 for(let i=0;i<=refresh*20;i++){
  const now=i===0?0:i*1000/refresh+Math.sin(i*.71)*.19;
  const elapsed=pace(now);if(elapsed!==null){if(rendered.length)assert.ok(Math.abs(elapsed-(now-rendered.at(-1)))<1e-8,'camera receives actual elapsed render time');rendered.push(now);}
 }
 const achieved=(rendered.length-1)*1000/(rendered.at(-1)-rendered[0]);
 assert.ok(Math.abs(achieved-fps)<.11,`${refresh}Hz with timing jitter must stay at${fps}fps, got${achieved}`);
}
const early=createFramePacer(1000/30);
assert.equal(early(0),1000/30);assert.equal(early(16.667),null);
assert.equal(early(33.1),33.1);assert.equal(early(49.8),null,'early accepted frame consumes its deadline');
assert.ok(early(66.6)>33);assert.equal(early(83.3),null);
const stalled=createFramePacer(1000/30);stalled(0);
assert.equal(stalled(1000),1000);assert.equal(stalled(1000),null,'missed slots are skipped, never replayed');
assert.equal(stalled(1016.667),null);assert.ok(stalled(1033.34)>33);
assert.equal(stalled(NaN),null);
console.log('Benchmark pacing checks passed: jittered60/120/144Hz,30/60fps, early deadlines, stalls, no replay and actual render timing.');
