const svg = paths => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const icons = {
 Trainer: svg('<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="m6 16 5-9 7 9H6m3-12h4m3 2h3l2 4"/>'),
 Controller: svg('<rect x="6" y="3" width="12" height="18" rx="5"/><path d="M9 9h6m-3-3v6m-2 4h4m-1-2 2 2-2 2"/>'),
 LeftController: svg('<rect x="6" y="3" width="12" height="18" rx="5"/><path d="M9 9h6m1 7h-4m1-2-2 2 2 2"/>'),
 HeartRate: svg('<path d="M20.8 5.8c-2-2-5.1-1.8-6.8.2L12 8l-2-2C8.3 4 5.2 3.8 3.2 5.8c-2 2-1.8 5.2.2 7.2L12 21l8.6-8c2-2 2.2-5.2.2-7.2Z"/><path d="M3 12h5l2-3 3 6 2-3h6"/>'),
 Brakes: svg('<circle cx="8" cy="8" r="3"/><path d="M8 5V2m0 9v11m0-8h7l5-10M11 8h5m-2 6 5 7"/>')
};
const defaults = [
 {role:'Trainer',label:'KICKR'}, {role:'Controller',label:'Right Click'},
 {role:'LeftController',label:'Left Click'}, {role:'HeartRate',label:'Heart rate'}, {role:'Brakes',label:'Brakes'}
];
const states = {connected:'Connected',connecting:'Connecting',searching:'Searching · every 5 s',paused:'Search paused',unpaired:'Not paired',waiting:'Waiting for data',stale:'No recent data',warning:'Check sensor alignment',arming:'Release the levers',uncalibrated:'Calibration required',fault:'Sensor unavailable',disconnected:'Disconnected'};

export function devicePresentation(device) {
 const state = Object.hasOwn(states,device.state) ? device.state : 'disconnected';
 const status = (device.role==='Brakes' ? device.detail || device.status : device.status || device.detail) || states[state];
 const label = device.label || defaults.find(value=>value.role===device.role)?.label || 'Device';
 const title = `${label}: ${status}${device.name && device.name!==label ? ` · ${device.name}` : ''}`;
 return {state,title,action:device.role==='Brakes'?'brake-setup':'devices',
  mark:state==='paused'?'Ⅱ':['fault','stale','warning','uncalibrated'].includes(state)?'!':''};
}

export function setupRideToolbar(send,doc=document,onOpen=()=>{}) {
 const equipment=doc.getElementById('equipment'),toggle=doc.getElementById('settings-toggle'),menu=doc.getElementById('ride-settings-menu');
 const buttons=new Map();let lastKey='';
 const close=(restore=false)=>{menu.hidden=true;toggle.setAttribute('aria-expanded','false');if(restore)toggle.focus();};
 const items=()=>[...menu.querySelectorAll('button')].filter(button=>!button.disabled);
 const open=()=>{onOpen();menu.hidden=false;toggle.setAttribute('aria-expanded','true');items()[0]?.focus();};
 toggle.onclick=()=>menu.hidden?open():close(true);
 toggle.addEventListener('keydown',event=>{if(event.key==='ArrowDown'){event.preventDefault();open();}});
 menu.addEventListener('keydown',event=>{
  event.stopPropagation();const list=items(),index=list.indexOf(doc.activeElement);
  if(event.key==='Escape'){event.preventDefault();close(true);}
  else if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){
   event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?list.length-1:(index+(event.key==='ArrowDown'?1:-1)+list.length)%list.length;list[next]?.focus();
  }else if(event.key==='Tab')close(true);
 });
 menu.addEventListener('keyup',event=>event.stopPropagation());
 // Restore the visible opener before an item's dialog handler records focus.
 menu.addEventListener('click',event=>{if(event.target.closest?.('button'))close(true);},true);
 doc.addEventListener('pointerdown',event=>{if(!menu.hidden&&!menu.contains(event.target)&&!toggle.contains(event.target))close();});
 doc.getElementById('brake-setup').onclick=()=>send('brake-setup');
 function update(devices){
  const input=devices??defaults.map(value=>({...value,state:'searching'}));
  const values=defaults.map(value=>({...value,...input.find(device=>device.role===value.role||device.label===value.label)}));
  const key=JSON.stringify(values.map(device=>[device.role,devicePresentation(device)]));if(key===lastKey)return;lastKey=key;
  for(const device of values){
   let button=buttons.get(device.role);
   if(!button){
    button=doc.createElement('button');button.type='button';button.innerHTML=icons[device.role]+'<span class="device-state-mark" aria-hidden="true"></span>';
    button.onclick=()=>send(device.role==='Brakes'?'brake-setup':'devices');equipment.append(button);buttons.set(device.role,button);
   }
   const view=devicePresentation(device);button.className='device-icon '+view.state;
   button.setAttribute('aria-label',view.title);button.setAttribute('data-tooltip',view.title);button.title=view.title;
   button.querySelector('.device-state-mark').textContent=view.mark;
  }
 }
 update();return {update,close};
}
