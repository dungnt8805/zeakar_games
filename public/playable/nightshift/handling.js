import {waterDepth} from './storm.js';

const follow=(from,to,rate,dt)=>from+(to-from)*(1-Math.exp(-rate*dt));
export function newHandling(){
  const damage={health:100,front:0,rear:0,left:0,right:0,cracked:false,ready:{}};
  return {damage,sideSpeed:0,yaw:0,yawRate:0,roll:0,trail:0,orbit:0,slipAngle:0,slide:0,water:0,shake:0,driftMeters:0,contact:null};
}

// Track coordinates are metres. The chassis can rotate independently of
// the velocity vector, so releasing the wheel does not instantly stop a slide.
export function advance(h,dt,x,s,speed,steer,curve,handbrake,brake){
  const left=waterDepth(x-.98,s),right=waterDepth(x+.98,s);
  const pace=Math.min(1,speed/48);
  h.water=follow(h.water,Math.max(left,right)*pace,12,dt);
  // A sustained turn loads the outside tires. Shift breaks rear traction,
  // neutral steering carries the slide and opposite lock catches it.
  const pull=curve*speed*speed;
  const bend=Math.tanh(pull/16);
  const lock=handbrake?Math.min(1,Math.max(0,(speed-10)/14)):0;
  const counter=h.slide*steer<0 && Math.abs(steer)>.08;
  const sliding=lock>0 && Math.abs(steer)>.1;
  const carry=h.slide*(1-Math.abs(steer))*.86;
  const entry=steer*(.76+.12*pace+.22*bend*steer+.13*h.water);
  const target=lock*Math.max(-1,Math.min(1,entry+carry));
  const rate=counter?5.9:brake?5:lock?3.65:2.85-.65*h.water;
  h.slide=follow(h.slide,target,rate,dt);
  const slip=Math.abs(h.slide);
  const grip=Math.max(.3,1-.45*h.water-.53*slip);
  const lateralTarget=steer*9.4*Math.min(1,speed/13)*(1-.54*slip-.24*h.water)
    +h.slide*pace*1.15-pull*(.16+.06*h.water+.032*slip)+(left-right)*1.25*pace;
  const previous=h.sideSpeed;
  const catchRate=steer*previous<0?3:0;
  h.sideSpeed=follow(previous,lateralTarget,(brake?12:8.8)*grip+catchRate,dt);

  // Combine actual travel direction and rear slip, then damp angular velocity.
  const travel=Math.atan2(h.sideSpeed,Math.max(22,speed));
  const yawTarget=.63*travel+steer*.065*Math.min(1,speed/14)
    +h.slide*(.31+.31*pace)+h.water*(left-right)*.04;
  const frequency=17-5*slip;
  h.yawRate+=((yawTarget-h.yaw)*frequency*frequency-1.76*frequency*h.yawRate)*dt;
  h.yaw+=h.yawRate*dt;
  const load=(h.sideSpeed-previous)/dt+pull;
  h.roll=follow(h.roll,Math.tanh(load/42)*.05+ h.slide*.022,8,dt);
  h.slipAngle=h.yaw-travel;
  h.orbit=follow(h.orbit,h.slipAngle*Math.min(1,slip*3),5.6,dt);
  h.trail=follow(h.trail,h.sideSpeed*.085,6,dt);
  if(slip>.2) h.driftMeters+=speed*dt;
  else if(!sliding) h.driftMeters=0;
  return x+h.sideSpeed*dt;
}

export function impact(h,side,s,x,speed,rail){
  if(speed>3 && !h.contact) h.contact={side,s,x,speed,rail};
  h.sideSpeed=-side*Math.min(3,Math.abs(h.sideSpeed)*.36);
  h.slide*=.54;
  h.yawRate*=.25;
}

// Damage is charged once per contact, not once per physics step.
// Each section stores accumulated damage for the player's body mesh.
export function damage(h,area,loss,now){
  const d=h.damage;
  if(loss<.5 || now<d.ready[area]) return;
  d.ready[area]=now+(area==='front'||area==='rear' ? .55 : .72);
  d[area]+=loss;
  d.health=Math.max(0,d.health-loss);
  if(d.health<=75 && !d.cracked){
    d.cracked=true;
    d.crackSide=area==='left'?-1:1;
  }
}
