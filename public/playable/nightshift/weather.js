import {beamsGLSL,waterDepth} from './storm.js';
import * as T from './vendor/three.module.min.js';

const transparent={transparent:true,depthWrite:false,blending:T.AdditiveBlending};

// Wrap a volume around the camera, keeping the drops stationary in world XZ
// except for wind. Project the relative velocity over a short shutter interval.
function rainfall(scene,compact){
  const count=compact?4300:8700;
  const seeds=new Float32Array(count*6);
  for(let i=0;i<count;i++){
    const x=Math.random(),y=Math.random(),z=Math.random();
    seeds.set([x,y,z,x,y,z],i*6);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(seeds,3));
  const uniforms={worldToCar:{value:new T.Matrix4()},time:{value:0},velocity:{value:new T.Vector3()}};
  const rain=new T.LineSegments(geo,new T.ShaderMaterial({
    ...transparent,uniforms,
    vertexShader:`
      uniform float time;
      uniform vec3 velocity;
      uniform mat4 worldToCar;
      ${beamsGLSL}
      varying float alpha;
      void main(){
        vec3 volume=vec3(44.,14.,44.);
        vec3 fall=vec3(2.7,-12.-5.*position.z,1.);
        vec3 offset=mod(position*volume+fall*time-cameraPosition,volume)-volume*.5;
        float end=float(gl_VertexID%2);
        offset-=(fall-velocity)*end*.017;
        vec4 eye=viewMatrix*vec4(cameraPosition+offset,1.);
        float fade=smoothstep(1.8,5.,-eye.z)*(1.-smoothstep(13.,21.,-eye.z));
        alpha=fade*(.075+.23*position.x)*(1.-.89*end);
        vec3 local=(worldToCar*vec4(cameraPosition+offset,1.)).xyz;
        alpha*=1.+7.*inBeam(local);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying float alpha;
      void main(){ gl_FragColor=vec4(.51,.72,1.,alpha); }`
  }));
  rain.layers.set(1);
  rain.frustumCulled=false;
  rain.renderOrder=5;
  scene.add(rain);
  return uniforms;
}

// Droplets leave the tire contact patches in world space. The fine mist
// spreads more slowly and lingers after the larger drops have fallen.
function tireSpray(scene,compact){
  const capacity=compact?2400:4800;
  const positions=new Float32Array(capacity*3);
  const motion=new Float32Array(capacity*3);
  const state=new Float32Array(capacity*4);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage));
  geo.setAttribute('life',new T.BufferAttribute(state,4).setUsage(T.DynamicDrawUsage));
  const height={value:1};
  const spray=new T.Points(geo,new T.ShaderMaterial({
    ...transparent,uniforms:{height},
    vertexShader:`
      uniform float height;
      attribute vec4 life;
      varying vec4 tint;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        float age=1.-life.x;
        float mist=life.y;
        float diameter=mix(.026,.19+age*.83,mist);
        gl_PointSize=clamp(height*diameter/max(1.,-eye.z),1.,98.);
        float opacity=life.x*life.z*mix(.72,.084,mist);
        tint=vec4(mix(vec3(.51,.72,1.),vec3(1.,.28,.22),life.w*life.x),opacity);
        gl_Position=projectionMatrix*eye;
        if(life.x<=0.) gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float a=max(0.,1.-dot(d,d));
        gl_FragColor=vec4(tint.rgb,tint.a*a*a);
      }`
  }));
  spray.layers.set(1);
  spray.frustumCulled=false;
  spray.renderOrder=4;
  scene.add(spray);
  const pos=new T.Vector3(),v=new T.Vector3();
  let next=0;
  let impact=0;
  function emit(body,speed,dt,x,s,yaw,player,slide){
    if(!body.visible || speed<3) return;
    const force=Math.min(1,speed/55);
    const count=Math.ceil((compact?370:670)*dt*force);
    for(const side of [-1,1]) for(const rear of [false,true]){
      const axle=rear?1.55:-1.25;
      const wheelX=x+side*.98-yaw*axle;
      // Sample throughout the swept distance, even when one frame covers several metres.
      const peak=Math.max(...[0,.5,1].map(t=>waterDepth(wheelX,s-axle-speed*dt*t)));
      const attempts=count+Math.ceil(count*peak*2.6);
      for(let j=0;j<attempts;j++){
        const extra=j>=count;
        const lag=dt*((extra?j-count:j)+Math.random())/(extra?attempts-count:count);
        const depth=waterDepth(wheelX,s-axle-speed*lag);
        if(extra && Math.random()>depth) continue;
        const burst=force*depth;
        if(player) impact=Math.max(impact,burst);
        const mist=Math.random()<.37+.08*burst;
        const i=next;
        next=(next+1)%capacity;
        const outward=(side*(.7+Math.random()*4.8+burst*(6+Math.random()*11))-(rear?slide*9:0))*force;
        v.set(outward,(mist?2.1:4.6)*Math.random()*force+.3+burst*(3+Math.random()*8),-speed*(.32+Math.random()*.48));
        pos.set(side*(.89+Math.random()*.23),.064,(rear?1.87:-.93)+speed*lag);
        pos.addScaledVector(v,lag).applyQuaternion(body.quaternion).add(body.position);
        v.applyQuaternion(body.quaternion);
        pos.toArray(positions,i*3);
        v.toArray(motion,i*3);
        state.set([1,mist?1:0,force*(rear?1:.58)*(1+.56*burst),rear ? .68 : 0],i*4);
      }
    }
  }
  return function update(cars,speeds,dt,canvasHeight,{distance,lateral,handling,vehicles}){
    height.value=canvasHeight;
    if(speeds.every(speed=>speed<1)){state.fill(0);impact=0;}
    for(let i=0;i<capacity;i++){
      const k=i*4,p=i*3;
      if(state[k]<=0) continue;
      const mist=state[k+1];
      state[k]=Math.max(0,state[k]-dt*(mist?2.45:3.65));
      motion[p+1]-=dt*(mist?1:12);
      positions[p]+=motion[p]*dt;
      positions[p+1]+=motion[p+1]*dt;
      positions[p+2]+=motion[p+2]*dt;
    }
    impact=Math.max(0,impact-dt*1.8);
    if(dt>0) cars.forEach(({body},i)=>{
      const rival=vehicles[i-1];
      if(rival && rival.z-distance>55) return;
      emit(body,speeds[i],dt,rival?.x??lateral,rival?.z??distance,i?rival.yaw:handling.yaw,i===0,i?rival.slide:handling.slide);
    });
    geo.attributes.position.needsUpdate=true;
    geo.attributes.life.needsUpdate=true;
    return impact;
  };
}

export function weather(scene,cars){
  const up=new T.Vector3(0,1,0);
  const compact=innerWidth<800;
  const rain=rainfall(scene,compact),spray=tireSpray(scene,compact);
  for(const side of [-1,1]){
    const lamp=new T.SpotLight(0xd5eaff,165,53,.24,.83,1.72);
    lamp.position.set(side*.72,.66,-2.09);
    lamp.target.position.set(side*1.42,-.78,-17);
    cars[0].body.add(lamp,lamp.target);
  }
  return function update(dt,speeds,canvasHeight,state,worldToCar){
    rain.worldToCar.value.copy(worldToCar);
    rain.time.value+=dt;
    rain.velocity.value.set(state.handling.sideSpeed,0,-speeds[0]).applyAxisAngle(up,state.handling.yaw).applyQuaternion(cars[0].body.quaternion);
    return spray(cars,speeds,dt,canvasHeight,state);
  };
}
