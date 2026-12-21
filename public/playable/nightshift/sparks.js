import * as T from './vendor/three.module.min.js';

// Spark trails move in track space, so their height follows the bridge deck.
export function sparks(scene,point){
  const capacity=320;
  const particles=[];
  const geometry=new T.BufferGeometry();
  const positions=new T.BufferAttribute(new Float32Array(capacity*6),3).setUsage(T.DynamicDrawUsage);
  const colors=new T.BufferAttribute(new Float32Array(capacity*6),3).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute('position',positions);
  geometry.setAttribute('color',colors);
  const streaks=new T.LineSegments(geometry,new T.LineBasicMaterial({
    vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }));
  streaks.frustumCulled=false;
  streaks.renderOrder=6;
  const flash=new T.PointLight(0xff6415,0,4,1.6);
  scene.add(streaks,flash);
  function burst({side,s,x,speed,rail}){
    const strength=Math.min(1,speed/45);
    const count=Math.floor(25+strength*65);
    for(let i=0;i<count;i++){
      particles.push({s,x,y:.23+Math.random()*.34,
        vx:-side*(.25+Math.random()*7)*strength,
        vy:(Math.random()*10-2)*strength,
        v:speed*(.23+Math.random()*.62),life:.13+Math.random()*.26});
    }
    flash.position.copy(point(s,x-side*.28,.55));
    flash.intensity=(rail?21:30)*strength;
  }
  let previousRun;
  return function update(dt,handling){
    const {contact}=handling;
    if(handling!==previousRun){
      previousRun=handling;
      particles.length=0;
      flash.intensity=0;
    }
    flash.intensity*=Math.exp(-19*dt);
    if(contact) burst(contact);
    let count=0;
    for(const p of particles){
      p.life-=dt;
      if(p.life<=0 || count===capacity) continue;
      const step=dt*(contact ? .45 : 1);
      p.x+=p.vx*step;
      p.s+=p.v*step;
      p.vy-=24*step;
      p.y+=p.vy*step;
      if(p.y<.035){p.y=.035;p.vy=Math.abs(p.vy)*.41}
      const tip=point(p.s,p.x,p.y);
      const tail=point(p.s-p.v*.013,p.x-p.vx*.013,Math.max(.02,p.y-p.vy*.013));
      const light=Math.min(1,p.life*7);
      positions.setXYZ(count*2,tip.x,tip.y,tip.z);
      positions.setXYZ(count*2+1,tail.x,tail.y,tail.z);
      colors.setXYZ(count*2,9*light,3.4*light,.37*light);
      colors.setXYZ(count*2+1,1.6*light,.13*light,0);
      particles[count++]=p;
    }
    particles.length=count;
    geometry.setDrawRange(0,count*2);
    positions.needsUpdate=colors.needsUpdate=true;
  };
}
