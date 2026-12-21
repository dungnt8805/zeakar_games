import {newPursuit} from './pursuit.js';
const lanes=[-4.5,-1.5,1.5,4.5];
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

export function createField(){
  const rivals=[
    {kind:'rival',x:-4.5,z:7,pace:55.5,color:'#18deff'},
    {kind:'rival',x:1.5,z:16,pace:54.5,color:'#ff3964'},
    {kind:'rival',x:4.5,z:9,pace:53,color:'#cf8cff'}
  ];
  const patrol=[280,1180,1550].map((trigger,i)=>({
    kind:'police',trigger,x:i?4.5:-4.5,z:0,active:false,color:'#101c32'
  }));
  const traffic=[2,0,3,1,3,2,1,0,2,3,0,1,2,0].map((lane,i)=>({
    kind:'traffic',z:125+i*107,x:lanes[lane],pace:23+(i%3)*3,speed:23+(i%3)*3,
    color:[0x8596a9,0xc49044,0xe6e1d4,0x476575][i%4],tall:i%3===1
  }));
  const cars=[...rivals,...patrol,...traffic];
  cars.forEach((car,id)=>Object.assign(car,{
    id,lane:car.x,speed:car.speed??0,active:car.active??true,think:0,
    yaw:0,slide:0,boost:false,tank:4.8,burst:0,cooldown:5+id*.78,
    pressure:0,recover:0,escape:0,escaped:false,brake:false
  }));
  return {cars,rivals,patrol,chase:newPursuit()};
}

// Choose a lane based on predicted clearance while changing lanes and after
// the pass. A short commitment prevents two drivers repeatedly swapping sides.
function chooseLane(car,others,player,turn){
  const police=car.kind==='police';
  let best=-Infinity,choice=car.lane;
  for(const lane of lanes){
    if(Math.abs(lane-car.x)>3.3) continue;
    let score=-Math.abs(lane-car.x)*1.35+turn*lane*35;
    for(const other of others){
      if(other===car || !other.active) continue;
      const gap=other.z-car.z;
      if(gap>85||gap< -35) continue;
      if(Math.abs(lane-other.x)>2.35 && lane!==other.lane) continue;
      const projected=gap+(other.speed-car.speed)*.85;
      if(Math.abs(gap)<7 || (gap*projected<0 && lane!==car.lane)) score-=180;
      if(gap>0) score-=Math.max(0,34-projected);
      else score-=Math.max(0,12+projected);
    }
    if(police){
      const separation=Math.abs(player.x-lane);
      score-=Math.abs(separation-(player.z-car.z>28?0:3))*3;
    }
    if(score>best){best=score;choice=lane}
  }
  car.lane=choice;
}

function pursue(car,p,dt,others,chase){
  if(car.trigger===1550 && !car.active && chase.heat<5) return;
  if(car.escaped || (!car.active && p.z<car.trigger)) return;
  if(!car.active){
    car.z=p.z-46;
    if(others.some(o=>o.active && Math.abs(o.z-car.z)<12 && Math.abs(o.x-car.x)<2.7)) return;
    car.speed=Math.min(63,p.speed+6);
    car.active=true;
  }
  car.escape=p.z-car.z>95?car.escape+dt:0;
  if(car.escape>(chase.tracked?3.6:2.2)){
    car.active=false;
    car.escaped=true;
  }
}

export function advanceField(field,p,dt,curve){
  const others=[p,...field.cars];
  for(const car of field.patrol) pursue(car,p,dt,others,field.chase);
  // Dispatch backup behind a slowing suspect only during an active chase.
  // Units must still reach both sides before the arrest clock can start.
  if(p.speed<12 && field.chase.heat>0 && field.patrol.some(u=>u.active && Math.abs(u.z-p.z)<48)){
    const backup=field.patrol.find(u=>!u.active);
    if(backup && field.patrol.filter(u=>u.active && Math.abs(u.z-p.z)<48).length<2){
      const entry=lanes.find(x=>!others.some(o=>o.active && Math.abs(o.z-p.z+34)<12 && Math.abs(o.x-x)<2.5));
      if(entry!==undefined) Object.assign(backup,{active:true,escaped:false,escape:0,
        x:entry,lane:entry,z:p.z-34,speed:19,pressure:0});
    }
  }
  // At low speed two units close in on opposite flanks. At the edge of
  // the bridge the outside unit takes the forward blocking position.
  const closing=p.speed<10
    ?field.patrol.filter(c=>c.active && Math.abs(c.z-p.z)<48).sort((a,b)=>a.x-b.x):[];
  for(const c of field.cars){
    if(!c.active) continue;
    const traffic=c.kind==='traffic',police=c.kind==='police';
    const gap=p.z-c.z;
    const turn=traffic?0:curve(c.z+8);
    const bend=Math.abs(turn);
    c.think-=dt;
    c.recover-=dt;
    c.cooldown-=dt;
    c.pressure=Math.max(0,c.pressure-dt);
    if(!traffic && c.think<=0){
      chooseLane(c,others,p,turn);
      c.think=.26+.032*c.id;
      // One short squeeze at a time. Leave the outer lane free by the rail.
      if(c.recover<=0 && p.z>80 && Math.abs(gap)<6 && Math.abs(p.x)<3.65 &&
        Math.abs(p.x-c.x)>2.45 && Math.abs(p.x-c.x)<4.6 &&
        !field.cars.some(o=>o.pressure>0)){
        c.pressure=police?1.05:.72;
        c.recover=police?3.4:5.5;
        c.side=Math.sign(c.x-p.x);
      }
    }
    const hazard=field.chase.sites.find(site=>site.deployed && !site.broken &&
      site.z-c.z> -6 && site.z-c.z<Math.max(68,c.speed*2.35));
    if(hazard){
      c.pressure=0;
      if(c.lane*hazard.side>0) c.lane=-hazard.side*(Math.abs(c.x)>3?4.5:1.5);
    }else if(traffic && c.think<=0){
      c.lane=lanes.reduce((best,x)=>Math.abs(c.x-x)<Math.abs(c.x-best)?x:best,c.lane);
      c.think=.5;
    }
    let aim=c.lane;
    if(c.pressure>0){
      if(Math.abs(gap)>9 || Math.abs(p.x)>3.8) c.pressure=0;
      else aim=clamp(p.x+c.side*2.36,-4.95,4.95);
    }
    let target=traffic?c.pace:c.pace-Math.max(0,bend-.004)*780;
    if(police){
      // Catch up, pull alongside, then try to get just ahead of the player.
      target=clamp(p.speed+clamp((gap+6)*.44,-14,15),gap> -32||hazard?23:0,70);
    }
    const flank=closing.length>=2 && !hazard && police &&
      (c===closing[0] || c===closing.at(-1));
    if(flank){
      c.pressure=0;
      const side=c===closing[0]?-1:1;
      const edge=Math.abs(p.x+side*2.72)>5;
      const ahead=edge?(gap>0?-6:6):1.8;
      aim=clamp(p.x+side*2.72,-5,5);
      if(edge && gap< -4.5) aim=p.x;
      if(!edge && gap< -5 && Math.abs(c.x-p.x)<2.4) aim=p.x+side*2.72;
      target=clamp(p.speed+(gap+ahead)*1.95,-7,40);
    }
    let forward=Infinity;
    const step=clamp(aim-c.x,-dt*5.5,dt*5.5);
    let dx=step;
    for(const other of others){
      if(other===c || !other.active) continue;
      const dz=other.z-c.z;
      if(dz< -9 || dz>80) continue;
      const clearance=Math.abs(c.x+step-other.x);
      if(Math.abs(dz)<6 && clearance<2.4 && step*(other.x-c.x)>0) dx=0;
      if(dz<=0 || clearance>2.38) continue;
      forward=Math.min(forward,dz);
      if(dz<Math.max(9,6+(c.speed-other.speed)*.8)){
        target=Math.min(target,Math.max(0,other.speed+(dz-7)*.75));
      }
    }
    if(hazard && hazard.z>c.z && c.x*hazard.side> -1.1){
      target=Math.min(target,Math.max(0,(hazard.z-c.z-6)*1.65));
      forward=0;
    }
    if(c.kind==='rival'){
      if(c.cooldown<=0 && c.tank>0 && forward>40 && bend<.004 && c.speed>42 &&
        (gap> -26 || c.z>1800 || field.rivals.some(o=>o.z>c.z))){
        c.burst=Math.min(c.tank,1.35+.2*c.id);
        c.cooldown=6+c.id*.34;
      }
      if(forward<22 || bend>.0065) c.burst=0;
      c.boost=c.burst>0;
      if(c.boost){
        const used=Math.min(dt,c.burst);
        c.burst-=used;
        c.tank=Math.max(0,c.tank-used);
        target+=18;
      }
    }
    const drift=!traffic && !c.boost && c.speed>41 && forward>10
      ?clamp((bend-.0044)*320,0,1)*Math.sign(turn):0;
    c.slide+=(drift-c.slide)*(1-Math.exp(-6*dt));
    c.yaw+=(dx/dt*.017+c.slide*.28-c.yaw)*(1-Math.exp(-9*dt));
    c.x+=dx;
    c.brake=target<c.speed-2;
    if(target<0 && others.some(o=>o!==c && o.active && c.z-o.z>=0 && c.z-o.z<5.3 &&
      Math.abs(o.x-c.x)<2.4)) target=0;
    c.speed+=clamp(target-c.speed,-(flank?49:36)*dt,(c.boost?23:police?16:9.4)*dt);
    if(!flank) c.speed=Math.max(0,c.speed);
    c.z+=c.speed*dt;
    if(hazard && c.x*hazard.side> -1.1 && c.z>hazard.z-3 && c.z<hazard.z){
      c.z=hazard.z-3;c.speed=0;
    }
  }
  // Protect against high closing speeds or simultaneous merges.
  const ordered=field.cars.filter(c=>c.active).sort((a,b)=>b.z-a.z);
  for(let i=1;i<ordered.length;i++){
    const c=ordered[i];
    for(let j=0;j<i;j++){
      const ahead=ordered[j];
      if(ahead.z-c.z<5 && Math.abs(c.x-ahead.x)<2.32){
        c.z=ahead.z-5;
        c.speed=Math.max(0,Math.min(c.speed,ahead.speed));
      }
    }
  }
  for(const c of ordered){
    if(c.pressure>0 && Math.abs(c.z-p.z)<4 && Math.abs(c.x-p.x)<2.63){
      const escape=p.x-c.side*dt*1.65;
      if(Math.abs(escape)<4 && !ordered.some(o=>o!==c && Math.abs(o.z-p.z)<6 &&
        Math.abs(o.x-escape)<2.45)) p.x=escape;
    }
  }
}
