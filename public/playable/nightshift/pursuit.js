// Each site closes one half of the carriageway, leaving two adjacent lanes.
export function newPursuit(){
  const sites=[820,1280,1740,2190].map((z,i)=>({
    z,side:i%2?-1:1,spikes:i%2===1,required:i%2?3:2,
    deployed:false,passed:false,broken:false
  }));
  return {arrest:0,heat:0,score:0,sites,warning:null,puncture:0,message:'',timer:0,
    air:null,tracked:false};
}

export function updatePursuit(field,player,dt,elapsed){
  const chase=field.chase;
  const {x,z,speed}=player;
  const seen=field.patrol.some(c=>c.active && Math.abs(c.z-z)<95);
  const previous=chase.heat;
  if(seen) chase.score=Math.min(1550,chase.score+dt*(speed+Math.min(speed,7)));
  else chase.score=Math.max(0,chase.score-dt*245);
  chase.heat=[0,190,565,910,1400].filter(n=>chase.score>n).length;
  chase.timer=Math.max(0,chase.timer-dt);
  chase.puncture=Math.max(0,chase.puncture-dt);
  if(previous && !chase.heat){
    chase.message='PURSUIT EVADED';
    chase.timer=1.65;
  }
  // The searchlight sweeps across the deck. Patrols keep tracking longer
  // when the player is in its footprint, but the helicopter can be outrun.
  if(chase.heat>=4){
    const sweep=Math.sin(elapsed*1.45);
    const airZ=z+37+6*Math.sin(elapsed*.86);
    const towerGap=Math.abs((airZ+102)%300-150);
    const span=Math.min(1,Math.max(0,(towerGap-32)/28));
    chase.air={z:airZ,x:(2+9*span)*Math.sin(elapsed*.8),
      aimX:Math.max(-5,Math.min(5,x*.5+4*sweep)),aimZ:z+2+6*Math.cos(elapsed*1.45)};
  }else chase.air=null;
  chase.tracked=!!chase.air && Math.hypot(chase.air.aimX-x,chase.air.aimZ-z)<4.6;
  chase.warning=null;
  for(const site of chase.sites){
    const gap=site.z-z;
    if(!site.deployed && gap<=225 && gap>=175 && chase.heat>=site.required) site.deployed=true;
    if(!site.deployed || site.passed) continue;
    if(gap>0) chase.warning=site;
    if(gap>(site.spikes?1.25:2.2)) continue;
    site.passed=true;
    chase.warning=null;
    if(x*site.side < -(site.spikes ? .98 : 1.12)) continue;
    chase.timer=1.2;
    if(site.spikes){
      chase.message='TIRES HIT';
      chase.puncture=2.8;
      player.speed*=.63;
    }else{
      chase.message='BARRIER HIT';
      site.broken=true;
      player.speed*=.49;
    }
    return site;
  }
  return null;
}

// Only distinct sides count. A pair following in the same lane cannot arrest
// the player. Clearing the cordon or accelerating immediately cancels it.
export const arrestSeconds=3;
export function updateArrest(field,x,z,speed,dt){
  const chase=field.chase;
  const sides=new Set();
  if(speed<9){
    for(const unit of field.patrol){
      if(!unit.active || unit.speed>14) continue;
      const dx=unit.x-x,dz=unit.z-z;
      if(Math.abs(dx)>4.6 || Math.abs(dz)>7.8) continue;
      if(Math.abs(dz)>4.4 && Math.abs(dx)<2.4) sides.add(dz>0?'front':'back');
      else if(Math.abs(dx)>1.9 && Math.abs(dz)<4.5) sides.add(dx>0?'right':'left');
    }
  }
  const boxed=(sides.has('left')&&sides.has('right')) ||
    (sides.has('front')&&sides.has('back')) ||
    (sides.size>=2 && sides.has('front')) ||
    (sides.has('back') && ((x< -3.4 && sides.has('right')) ||
      (x>3.4 && sides.has('left'))));
  chase.arrest=boxed?Math.min(arrestSeconds,chase.arrest+dt):0;
  return chase.arrest>=arrestSeconds;
}
