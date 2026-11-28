import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=name=>readFile(new URL(name,import.meta.url),'utf8');
const {devicePresentation,setupRideToolbar}=await import('data:text/javascript;base64,'+Buffer.from(await read('ride-toolbar.js')).toString('base64'));
class Element {
 constructor(doc){this.doc=doc;this.children=[];this.listeners=new Map();this.attributes=new Map();this.hidden=false;this.disabled=false;this.mark={};}
 append(value){this.children.push(value);value.parent=this;}
 setAttribute(key,value){this.attributes.set(key,value);}
 addEventListener(key,fn){this.listeners.set(key,fn);}
 querySelector(){return this.mark;}
 querySelectorAll(){return this.children;}
 contains(value){return value===this||this.children.includes(value);}
 closest(selector){return selector==='button'?this:null;}
 focus(){this.doc.activeElement=this;}
 emit(type,properties={}){let prevented=false,stopped=false;this.listeners.get(type)?.({target:this,preventDefault(){prevented=true;},stopPropagation(){stopped=true;},...properties});return {prevented,stopped};}
}
const doc={elements:new Map(),listeners:new Map(),activeElement:null,getElementById(id){if(!this.elements.has(id))this.elements.set(id,new Element(this));return this.elements.get(id);},createElement(){return new Element(this);},addEventListener(key,fn){this.listeners.set(key,fn);}};
const menu=doc.getElementById('ride-settings-menu');menu.hidden=true;
for(const id of ['devices','bike-settings','brake-setup','presentation-settings','activities-open'])menu.append(doc.getElementById(id));
const sent=[];let brakeClears=0;const toolbar=setupRideToolbar(action=>sent.push(action),doc,()=>brakeClears++);
const equipment=doc.getElementById('equipment'),toggle=doc.getElementById('settings-toggle');
assert.equal(equipment.children.length,5,'both Clicks, trainer, HR and optional brakes have icons');
for(const button of equipment.children){assert.match(button.innerHTML,/<svg/);assert.match(button.attributes.get('aria-label'),/Searching/);}
equipment.children[0].onclick();assert.equal(sent.at(-1),'devices');equipment.children[4].onclick();assert.equal(sent.at(-1),'brake-setup');
const original=equipment.children.slice();equipment.children[1].focus();
toolbar.update([{role:'Trainer',state:'connected',status:'Live data',name:'My trainer'}, {role:'Controller',state:'searching',status:'Searching · every 5 s',detail:'Disconnected'}, {role:'LeftController',state:'paused'}, {role:'HeartRate',state:'waiting'}, {role:'Brakes',state:'fault',detail:'Magnet not detected',inputConfirmed:false}]);
assert.deepEqual(equipment.children,original,'telemetry updates preserve button identity and keyboard focus');assert.equal(doc.activeElement,original[1]);
assert.match(original[0].className,/connected/);assert.match(original[0].attributes.get('aria-label'),/My trainer/);
assert.match(original[1].attributes.get('aria-label'),/Searching/);assert.equal(original[2].mark.textContent,'Ⅱ');assert.equal(original[4].mark.textContent,'!');
assert.equal(devicePresentation({role:'Brakes',state:'warning',status:'Connected',detail:'Provisional magnetic setup'}).title,'Brakes: Provisional magnetic setup');
toggle.onclick();assert.equal(brakeClears,1,'opening settings clears held keyboard braking');assert.equal(menu.hidden,false);assert.equal(toggle.attributes.get('aria-expanded'),'true');assert.equal(doc.activeElement,menu.children[0]);
const arrow=menu.emit('keydown',{key:'ArrowDown'});assert.ok(arrow.prevented&&arrow.stopped);assert.equal(doc.activeElement,menu.children[1]);
menu.emit('keydown',{key:'End'});assert.equal(doc.activeElement,menu.children.at(-1));
const escape=menu.emit('keydown',{key:'Escape'});assert.ok(escape.prevented&&escape.stopped);assert.equal(menu.hidden,true);assert.equal(doc.activeElement,toggle);
toggle.onclick();menu.emit('click',{target:menu.children[3]});assert.equal(menu.hidden,true);assert.equal(doc.activeElement,toggle,'modal return focus is the visible gear, not a hidden menu item');
toggle.onclick();doc.listeners.get('pointerdown')({target:equipment});assert.equal(menu.hidden,true,'outside click dismisses settings');
doc.getElementById('brake-setup').onclick();assert.equal(sent.at(-1),'brake-setup');
const html=await read('index.html'),ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(match=>match[1]);
assert.equal(new Set(ids).size,ids.length,'moving existing handlers into settings does not duplicate IDs');
assert.match(html,/<button id="brake" hidden/);assert.doesNotMatch(html,/class="brand"|A \/ Space|ESC PAUSE/);
assert.match(html,/<button id="sound-toggle"[^>]*aria-label="Enable sound"[^>]*><svg/);
const css=await read('ride-hud.css');assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);assert.match(css,/\.device-icon\.searching \.device-state-mark/);
console.log('Ride toolbar checks passed: five accessible SVG icons, correct actions/status, stable focus, keyboard menu, held-brake clearing, hidden shortcut chrome and reduced motion.');
