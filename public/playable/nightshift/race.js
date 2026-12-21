'use strict';
const $ = selector => document.querySelector(selector);
const canvas = $('canvas');
let shop,build,previousMode,orbit=1.02;
let view,handling,physics,sound,drive;
let scrapeDelay=0,following=null;
const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const lengthM = 2400;

let mode = 'intro', distance = 0, speed = 0, lateral = 0, steering = 0;
let elapsed = 0, tank = 1, boost = false, hit = 0, place = 4;
let drivers,field,racers,nearestUnit,pursuitSystem,drawRadar;
function grid(){
  field=drivers.createField();
  racers=field.rivals;
  lateral=-1.5;
  nearestUnit=null;
  $('#pursuit').hidden=true;
  $('#capture').hidden=true;
}

const keys=new Set();
function resetInput(){
  keys.clear();
  document.querySelectorAll('.held').forEach(button=>button.classList.remove('held'));
}
function showMenu(title,label){
  silence();
  resetInput();
  needsPaint=true;
  $('#menu').hidden=false;
  $('#hud').hidden=true;
  $('#notice').textContent='';
  $('#openGarage').hidden=mode==='paused';
  $('h1').textContent=title;
  $('#info').textContent='Position '+place+'/4  •  '+elapsed.toFixed(2)+' s  •  '+Math.floor(distance)+' m';
  $('#start').textContent=label;
}
function openGarage(){
  if(!shop || !['intro','done'].includes(mode)) return;
  previousMode=mode;
  mode='garage';
  $('#menu').hidden=true;
  $('#garage').hidden=false;
  $('#shop').scrollTop=0;
  needsPaint=true;
}
function leaveGarage(){
  mode=previousMode;
  if(mode==='done' && handling.damage.health) $('#start').textContent='RACE AGAIN  ❯❯';
  $('#menu').hidden=false;
  $('#garage').hidden=true;
  needsPaint=true;
}
$('#openGarage').onclick=openGarage;
$('#leave').onclick=leaveGarage;
const inspect=$('#inspect');
let dragX;
inspect.onpointerdown=e=>{inspect.setPointerCapture(e.pointerId);dragX=e.clientX};
inspect.onpointermove=e=>{
  if(!inspect.hasPointerCapture(e.pointerId)) return;
  orbit-=(e.clientX-dragX)*.011;
  dragX=e.clientX;
  needsPaint=true;
};
function pause(){
  if(mode==='race'){
    mode='paused';
    showMenu('PAUSED','RESUME  ❯❯');
  }else if(mode==='paused') start();
}
let engine,muted=false;
function silence(){
  if(!engine) return;
  const {ctx,output}=engine;
  engine=null;
  output.gain.setTargetAtTime(0,ctx.currentTime,.012);
  setTimeout(()=>ctx.close().catch(()=>{}),80);
}
function startEngine(){
  if(muted || engine || !window.AudioContext) return;
  try{
    const ctx=new AudioContext();
    engine=sound.createAudio(ctx,drive.gear);
    ctx.resume().catch(()=>{});
  }catch(error){
    console.warn('Audio unavailable',error);
  }
}
function toggleSound(){
  muted=!muted;
  $('#sound').textContent=muted?'Sound off':'Sound on';
  $('#sound').setAttribute('aria-pressed',String(!muted));
  if(muted) silence();
  else if(mode==='race') startEngine();
}
$('#sound').onclick=toggleSound;
function start(){
  if(!view) return;
  if(mode==='race'||mode==='garage') return;
  if(mode!=='paused' && !shop.condition().health) return openGarage();
  if(mode!=='paused'){
    resetInput();
    grid();
    handling=physics.newHandling();
    handling.damage=shop.condition();
    drive=sound.drivetrain();
    scrapeDelay=0;
    following=null;
    distance=speed=elapsed=hit=steering=0;
    tank=1;
    place=4;
    boost=false;
  }
  startEngine();
  mode='race';
  $('#menu').hidden=true;
  $('#hud').hidden=false;
  last=performance.now();
}
$('#start').onclick=start;
$('#pause').onclick=pause;
addEventListener('blur',()=>{if(mode==='race') pause()});
addEventListener('keydown',e=>{
  if(e.repeat) return;
  if(mode==='garage'){
    if(e.code==='Escape') leaveGarage();
    if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
      orbit+=e.code==='ArrowLeft'?-.18:.18;needsPaint=true;
    }
    return;
  }
  if(e.code==='KeyG') openGarage();
  if(e.target===$('#openGarage') && e.code==='Enter') return;
  if(e.code==='KeyM') toggleSound();
  if(e.target===$('#sound') && e.code==='Enter') return;
  if(e.code==='KeyP'||e.code==='Escape') pause();
  if(e.code==='Enter') {e.preventDefault();start()}
  if(mode==='race'){
    if(e.code==='Space') e.preventDefault();
    keys.add(e.code);
  }
});
addEventListener('keyup',e=>keys.delete(e.code));
for(const b of document.querySelectorAll('[data-key]')){
  b.onpointerdown=e=>{
    b.setPointerCapture(e.pointerId);
    keys.add(b.dataset.key);b.classList.add('held');
  };
  b.onlostpointercapture=()=>{
    keys.delete(b.dataset.key);b.classList.remove('held');
  };
}
function simulate(dt){
  scrapeDelay=Math.max(0,scrapeDelay-dt);
  const punctured=field.chase.puncture>0;
  const handbrake=keys.has('ShiftLeft')||keys.has('ShiftRight');
  const previousSpeed=speed;
  elapsed+=dt;
  hit=Math.max(0,hit-dt);
  const brake=keys.has('ArrowDown')||keys.has('KeyS');
  const input=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
  // Ease into full lock on digital controls, but keep corrections responsive.
  const steerRate=input===0?10:input*steering<0?13:9-2*Math.min(1,speed/60);
  steering+=(input-steering)*(1-Math.exp(-steerRate*dt));
  boost=!punctured && !brake && keys.has('Space') && tank>0;
  if(boost) tank=Math.max(0,tank-dt/(6+build.nitro*1.5));
  const target=brake?0:punctured?35:(boost?82:58-7*Math.abs(handling.slide))+build.turbo*3;
  speed+=clamp(target-speed,-(brake?34:12)*dt,((boost?25:10)+build.engine*1.5)*dt);
  const turn=view.curvature(distance);
  lateral=physics.advance(handling,dt,lateral,distance,speed,steering*(punctured ? .62 : 1),turn,handbrake,brake);
  const slip=Math.abs(handling.slide);
  speed=Math.max(0,speed-(slip*7+handling.water*2.5)*dt);
  const acceleration=Math.max(0,(speed-previousSpeed)/dt);
  handling.shake+=(Math.min(1,acceleration/25)-handling.shake)*(1-Math.exp(-10*dt));
  const railLimit=5.25-Math.abs(Math.sin(handling.yaw))*1.62;
  if(Math.abs(lateral)>railLimit){
    const side=Math.sign(lateral);
    lateral=side*railLimit;
    if(scrapeDelay<=0){
      physics.damage(handling,side<0?'left':'right',speed*.047+Math.abs(handling.sideSpeed)*.64,elapsed);
      physics.impact(handling,side,distance,side*6.35,speed,true);
      scrapeDelay=.092;
    }
    speed=Math.max(0,speed-38*dt);
    hit=.15;
  }
  distance=Math.min(lengthM,distance+speed*dt);
  const player={x:lateral,z:distance,speed,active:true};
  const site=pursuitSystem.updatePursuit(field,player,dt,elapsed);
  if(site){
    physics.damage(handling,'front',site.spikes?4:Math.min(24,speed*.33),elapsed);
    physics.impact(handling,site.side,site.z,lateral,speed,true);
    speed=player.speed;
    hit=.4;
    boost=false;
  }
  drivers.advanceField(field,player,dt,view.curvature);
  lateral=player.x;
  const nearby=field.cars.filter(car=>car.active && Math.abs(car.z-distance)<4.7);
  const width=2.24+Math.abs(Math.sin(handling.yaw))*1.52;
  if(following && (following.z-distance>6 || following.z<distance ||
    Math.abs(following.x-lateral)>width+.1)) following=null;
  const clear=x=>Math.abs(x)<=railLimit && nearby.every(car=>Math.abs(car.x-x)>=width);
  if(!clear(lateral)){
    const opponent=nearby.find(car=>Math.abs(car.x-lateral)<width);
    const firstContact=opponent && opponent!==following;
    const closingSpeed=speed;
    const dz=opponent.z-distance,relativeSpeed=Math.abs(speed-opponent.speed);
    const contactSide=Math.sign(opponent.x-lateral)||1;
    const exits=nearby.flatMap(car=>[car.x-width-.01,car.x+width+.01]).filter(clear);
    exits.sort((a,b)=>Math.abs(a-lateral)-Math.abs(b-lateral));
    // Brake behind a blocked lane instead of warping across occupied lanes.
    if(exits.length && Math.abs(exits[0]-lateral)<1.3) lateral=exits[0];
    else if(opponent){
      if(opponent.z>=distance){
        following=opponent;
        distance=Math.max(0,opponent.z-4.71);
        speed=Math.min(speed,opponent.speed);
      }else{
        opponent.z=distance-4.71;
        opponent.speed=Math.min(speed,opponent.speed);
      }
    }
    if(!hit && firstContact){
      const side=contactSide;
      const area=Math.abs(dz)>3.3?(dz>0?'front':'rear'):(side<0?'left':'right');
      const severity=relativeSpeed*.33+Math.abs(handling.sideSpeed)*.47+Math.min(2,closingSpeed*.04);
      physics.damage(handling,area,Math.min(21,severity),elapsed);
      physics.impact(handling,side,(distance+opponent.z)/2,lateral+side*1.13,closingSpeed,false);
      if(following!==opponent) speed*=opponent.kind==='police' ? .84 : .73;
    }
    if(firstContact) hit=.55;
  }
  pursuitSystem.updateArrest(field,lateral,distance,speed,dt);
  sound.drive(drive,dt,speed,brake,boost,handling);
}
function update(dt){
  // Resolve water, inertia and collisions in short steps on slower devices.
  const steps=Math.ceil(dt*120);
  for(let i=0;i<steps && distance<lengthM;i++){
    simulate(dt/steps);
    if(!handling.damage.health || field.chase.arrest>=pursuitSystem.arrestSeconds) break;
  }
  const health=Math.ceil(handling.damage.health);
  $('#durability').textContent='CAR '+health+'%';
  $('#condition').style.width=health+'%';
  $('#condition').style.background=health<=40?'#ff3655':health<=75?'#ffcf31':'#4ce9ac';
  const remaining=pursuitSystem.arrestSeconds-field.chase.arrest;
  $('#capture').hidden=!field.chase.arrest;
  $('#escape').textContent='BREAK FREE  '+remaining.toFixed(1)+' s';
  $('#arrest').style.width=100*field.chase.arrest/pursuitSystem.arrestSeconds+'%';
  $('#rev').textContent='G'+drive.gear+' · '+Math.round(drive.rpm/50)*50+' RPM';
  nearestUnit=field.patrol.filter(c=>c.active).sort((a,b)=>Math.abs(a.z-distance)-Math.abs(b.z-distance))[0];
  const {heat,air,tracked,warning,puncture,message,timer}=field.chase;
  drawRadar($('#radar'),field,distance,lateral,view.curvature);
  $('#heat').textContent=heat?'HEAT '+heat+' / 5':'CLEAR';
  $('#heat').style.setProperty('--level',heat*20+'%');
  const alert=$('#alert');
  alert.hidden=!warning && !puncture && !timer;
  if(warning){
    alert.textContent=(warning.spikes?'SPIKES':'ROADBLOCK')+' · '+Math.ceil(warning.z-distance)+' m · '+(warning.side>0?'◀ KEEP LEFT':'KEEP RIGHT ▶');
  }else alert.textContent=puncture?'TIRES HIT · '+puncture.toFixed(1)+' s':message;
  const pursuit=$('#pursuit');
  pursuit.hidden=!nearestUnit && !air;
  if(!nearestUnit && air) pursuit.textContent=tracked?'AIR LOCK':'AIR UNIT';
  if(nearestUnit){
    const gap=nearestUnit.z-distance;
    pursuit.textContent=(air?(tracked?'AIR LOCK · ':'AIR · '):'')+'POLICE '+(Math.abs(gap)<4?'ALONGSIDE':Math.round(Math.abs(gap))+' m '+(gap<0?'BEHIND':'AHEAD'));
  }
  place=1+racers.filter(car=>car.z>distance).length;
  $('#speed').textContent=Math.round(speed*3.6);
  $('#time').textContent=elapsed.toFixed(2)+' s';
  $('#rank').textContent=place;
  $('#progress').style.width=distance/lengthM*100+'%';
  $('#fuel').style.width=tank*100+'%';
  const drift=handling.driftMeters>=1;
  $('#notice').style.color=drift && !hit?'#ffcf31':'white';
  $('#notice').textContent=hit?'IMPACT':elapsed<1?'GO!':drift?'DRIFT  '+Math.round(Math.abs(handling.slipAngle)*180/Math.PI)+'° · '+Math.floor(handling.driftMeters)+' m':distance>2200?Math.ceil(lengthM-distance)+' m':'';
  if(!health || remaining<=0){
    mode='done';
    speed=0;
    boost=false;
    hit=0;
    showMenu(!health?'WRECKED':'BUSTED','RACE AGAIN  ❯❯');
    $('#info').textContent=(!health?'Vehicle totaled':'Police surrounded you')+'  •  '+Math.floor(distance)+' m';
  }else if(distance>=lengthM){
    mode='done';
    showMenu(place===1?'VICTORY':'PLACE '+place,'RACE AGAIN  ❯❯');
  }
  if(mode==='done'){
    const earned=shop.finish(handling.damage,place,health>0 && remaining>0,distance);
    $('#info').textContent+='  •  +'+earned+' CR';
  }
}
let needsPaint=true;
addEventListener('resize',()=>{needsPaint=true});
let last=performance.now();
const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
function frame(now){
  if(mode==='garage'){
    if(needsPaint) view.inspect(orbit,handling.damage);
    needsPaint=false;
    requestAnimationFrame(frame);
    return;
  }
  const preview=mode==='intro' && !reducedMotion.matches && !document.hidden;
  if(preview && !needsPaint && now-last<40){requestAnimationFrame(frame);return}
  const dt=clamp((now-last)/1000,0,.08);
  last=now;
  if(mode==='race'){
    update(dt);
    engine?.update({speed,boost,handling,drive,unit:nearestUnit,air:field.chase.air,distance,lateral});
  }
  if(mode!=='race' && !preview && !needsPaint) {requestAnimationFrame(frame);return}
  needsPaint=false;
  view.render({chase:field.chase,handling,reduced:reducedMotion.matches,dt:mode==='race'||preview?dt:0,elapsed,distance,lateral,speed,steering,boost,hit,mode,racers,vehicles:field.cars,
    brake:keys.has('ArrowDown')||keys.has('KeyS')});
  handling.contact=null;
  requestAnimationFrame(frame);
}
Promise.all([import('./world.js'),import('./handling.js'),import('./audio.js'),import('./drivers.js'),import('./pursuit.js'),import('./radar.js')]).then(async ([{createWorld},module,audio,ai,pursuit,radar])=>{
  pursuitSystem=pursuit;
  drawRadar=radar.drawRadar;
  drivers=ai;
  grid();
  sound=audio;
  physics=module;
  handling=physics.newHandling();
  view=await createWorld(canvas,field.cars,lengthM);
  const {garage}=await import('./garage.js');
  shop=garage(physics,view,d=>{
    handling.damage={...d,ready:{}};
    $('#start').textContent=!d.health?'REPAIR IN GARAGE':mode==='done'?'RACE AGAIN  ❯❯':'START RACE  ❯❯';
    needsPaint=true;
  });
  build=shop.profile;
  $('#openGarage').disabled=false;
  frame(performance.now());
  $('#start').disabled=false;
}).catch(error=>{
  console.error(error);
  $('#start').textContent='3D UNAVAILABLE';
  $('#info').textContent='Unable to load the track. Check WebGL 2 support and reload.';
});
