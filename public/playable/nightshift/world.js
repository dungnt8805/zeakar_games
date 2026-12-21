import {studio} from './studio.js';
import {enforcement} from './enforcement.js';
import {sparks} from './sparks.js';
import {weather} from './weather.js';
import {district} from './district.js';
import {createEffects} from './effects.js';
import {GLTFLoader} from './vendor/gltf.js';
import * as T from './vendor/three.module.min.js';
import {vehicle,commuter,patrol} from './vehicle.js';

const V=T.Vector3;
function texture(w,h,paint){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  paint(canvas.getContext('2d'));
  const t=new T.CanvasTexture(canvas);
  t.colorSpace=T.SRGBColorSpace;
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.anisotropy=4;
  return t;
}
function panorama(random){
  const sky=texture(4096,2048,c=>{
    const g=c.createLinearGradient(0,530,0,1070);
    ['#010412','#04091a','#0e1a36','#293458','#66577c'].forEach((v,i)=>g.addColorStop(i/4,v));
    c.fillStyle=g;c.fillRect(0,0,4096,2048);
    for(let i=0;i<1100;i++){
      c.fillStyle=random()<.5?'#748ad30a':'#050a1a17';
      c.beginPath();c.ellipse(random()*4096,720+random()*290,random()*112,random()*4,0,0,7);c.fill();
    }
    for(let j=0;j<3;j++){
      c.fillStyle=['#25264a','#111933','#0b1023'][j];
      c.beginPath();c.moveTo(0,1060);
      for(let x=0;x<=4096;x+=3)
        c.lineTo(x,994+j*16+14*Math.sin(x*.024+j)+6*Math.sin(x*.085)+random()*5);
      c.lineTo(4096,1060);c.fill();
    }
    c.fillStyle='#24293a';c.fillRect(0,1034,4096,1024);
  });
  sky.mapping=T.EquirectangularReflectionMapping;
  return sky;
}
async function surface(name,repeatX,repeatY,color=false){
  const map=await new T.TextureLoader().loadAsync('./assets/'+name+'.webp');
  if(color) map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(repeatX,repeatY);
  map.anisotropy=8;
  return map;
}
async function facade(id){
  const [map,normalMap,emissiveMap]=await Promise.all([
    surface(id+'-Color',1,2,true),surface(id+'-NormalGL',1,2),
    surface(id+'-Emission',1,2,true)
  ]);
  return new T.MeshStandardMaterial({map,normalMap,emissiveMap,emissive:0xffd4a6,
    emissiveIntensity:1.15,metalness:.48,roughness:.32});
}

function markings(random){
  const map=texture(1024,1024,c=>{
    c.fillStyle='#eee9db';
    for(let lane=1;lane<=3;lane++) c.fillRect(lane*256-5,0,10,354);
    c.fillStyle='#ffbf4a';
    for(const x of [12,1002]) c.fillRect(x,0,10,1024);
    for(let i=0;i<18000;i++) c.clearRect(random()*1024,random()*1024,random()*3,random()*4);
  });
  return new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-2,opacity:.9});
}

// Integrate a unit tangent so game distance is measured along the winding deck.
function route(length){
  function angle(s){
    const t=Math.max(0,s-100);
    return .39*Math.sin(t/87)+.21*Math.sin(t/54);
  }
  const points=[new V(0,0,30)];
  for(let s=-30;s<length+500;s++){
    const a=angle(s+.5);
    points.push(points.at(-1).clone().add(new V(Math.sin(a),0,-Math.cos(a))));
  }
  function point(s,x=0,y=0){
    const i=Math.floor(s)+30;
    const a=angle(s);
    const p=points[i].clone().lerp(points[i+1],s-Math.floor(s));
    p.x+=Math.cos(a)*x;p.z+=Math.sin(a)*x;
    p.y=y+2.8*Math.sin(s/93)+1.1*Math.sin(s/43);
    return p;
  }
  return {point,angle,curvature:s=>(angle(s+3)-angle(s-3))/6};
}

export async function createWorld(canvas,vehicles,length){
  const [car,gt,road,normalMap,roughnessMap,...buildings]=await Promise.all([
    new GLTFLoader().loadAsync('./assets/concept.glb'),
    new GLTFLoader().loadAsync('./assets/ns-gt.glb'),
    surface('asphalt',2.35,2.1,true),surface('normal',2.35,2.1),surface('rough',2.35,2.1),
    ...['Facade014','Facade015','Facade018A'].map(facade)
  ]);
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(57,1,.08,850);
  const {point,angle,curvature}=route(length);
  let seed=123;
  function random(){seed=seed*16807%2147483647;return seed/2147483647}
  scene.background=scene.environment=panorama(random);
  scene.environmentIntensity=.85;
  scene.backgroundIntensity=1.1;
  camera.layers.enable(1);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  scene.fog=new T.FogExp2(0x182449,.0064);
  scene.add(new T.HemisphereLight(0x839bdf,0x343963,.59));
  const sun=new T.DirectionalLight(0x8babff,.92);
  const sunOffset=new V(-33,27,-44);
  sun.position.copy(sunOffset);
  sun.castShadow=true;
  const resolution=innerWidth<800?1024:2048;
  sun.shadow.mapSize.set(resolution,resolution);
  Object.assign(sun.shadow.camera,{left:-29,right:29,bottom:-29,top:29,near:.5,far:135});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias=-.00022;
  sun.shadow.normalBias=.027;
  scene.add(sun,sun.target);
  const rim=new T.DirectionalLight(0xb9d4ff,.64);
  rim.position.set(20,25,40);scene.add(rim);
  const basic=color=>new T.MeshBasicMaterial({color});
  const solid=color=>new T.MeshStandardMaterial({color});
  const steel=solid(0x454b58),concrete=solid(0x848493),orange=basic(0xff802e);
  const light=basic(0xfff5dc),cyan=basic(0x98efff);
  light.color.multiplyScalar(2.6);
  cyan.color.multiplyScalar(4);
  orange.color.multiplyScalar(2.6);
  // Skew the tile direction away from the lane stripes while keeping all PBR channels aligned.
  for(const map of [road,normalMap,roughnessMap]) map.rotation=.31;
  const pavement=new T.MeshStandardMaterial({map:road,color:0x9da6b8,roughnessMap,normalMap,
    normalScale:new T.Vector2(.48,.48),roughness:.58,metalness:.19});
  function ribbon(x1,h1,x2,h2,material){
    const g=new T.BufferGeometry(),pos=[],uv=[],idx=[];
    for(let s=-24;s<=length+360;s+=2){
      const i=pos.length/3;
      pos.push(...point(s,x1,h1).toArray(),...point(s,x2,h2).toArray());
      uv.push(0,s/12,1,s/12);
      if(i) idx.push(i-2,i-1,i,i,i-1,i+1);
    }
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();
    material.side=T.DoubleSide;
    const strip=new T.Mesh(g,material);
    strip.receiveShadow=true;
    if(x1*x2<0) strip.layers.set(1);
    scene.add(strip);
  }
  ribbon(-6.5,0,6.5,0,pavement);
  ribbon(-6.5,.002,6.5,.002,markings(random));
  for(const side of [-1,1]){
    ribbon(6.45*side,-.6,6.57*side,.68,concrete);
    ribbon(6.57*side,.68,7*side,.68,concrete);
    ribbon(6.65*side,.91,6.65*side,1.01,steel);
    ribbon(6.65*side,1.01,6.78*side,1.01,steel);
    ribbon(6.5*side,.22,6.51*side,.27,orange);
  }

  // Batch road furniture in sections so distant spans can be culled.
  const batches=new Map(),cube=new T.BoxGeometry();
  function block(s,x,y,w,h,d,material,tilt=0){
    const object=new T.Object3D();
    object.position.copy(point(s,x,y));
    object.rotation.set(0,-angle(s),tilt,'YXZ');
    object.scale.set(w,h,d);
    object.updateMatrix();
    const key=material.id+'-'+Math.floor(s/240);
    if(!batches.has(key)) batches.set(key,{material,matrices:[]});
    batches.get(key).matrices.push(object.matrix);
  }
  const waves=texture(512,512,c=>{
    c.fillStyle='#465679';c.fillRect(0,0,512,512);
    for(let i=0;i<9500;i++){
      c.fillStyle=random()<.5?'#d7dae852':'#15193366';
      c.fillRect(random()*512,random()*512,3+random()*25,1+random());
    }
  });
  waves.repeat.set(56,130);
  const water=new T.MeshStandardMaterial({map:waves,bumpMap:waves,bumpScale:.24,
    metalness:.25,roughness:.44});
  const sea=new T.Mesh(new T.PlaneGeometry(2000,4000),water);
  sea.layers.set(1);sea.rotation.x=-Math.PI/2;sea.position.set(0,-13,-1300);scene.add(sea);
  for(const side of [-1,1]){
    for(let s=-24;s<length+330;s+=4){
      block(s,side*6.72,.83,.13,.36,.16,steel);
      block(s,side*6.48,.47,.08,.12,.42,light);
      if(s%24===0){
        block(s,side*6.89,3.85,.13,7.7,.15,steel);
        block(s,side*5.8,7.93,2.42,.105,.155,steel,-side*.26);
        block(s,side*4.55,8.18,1.15,.095,.34,light);
      }
    }
    for(let s=-16;s<length+325;s+=16){
      block(s,side*126,-14,126,12,39,steel);
      block(s,side*63,-9,1.5,5,32,concrete);
      block(s,side*63,-6.45,1.55,.15,32,light);
    }
    for(let s=0;s<length+315;s+=19){
      if(random()<.29) continue;
      const h=22+random()*94,x=side*(88+random()*74);
      const width=19+random()*14,depth=18+random()*9;
      const building=buildings[Math.floor(random()*buildings.length)];
      const floors=Math.ceil(h/60);
      for(let i=0;i<floors;i++)
        block(s,x,(i+.5)*h/floors-14,width,h/floors,depth,building);
      block(s,x,h-14,width+.3,.85,depth+.3,steel);
      block(s,x,h-12,width*.57,4,depth*.57,concrete);
      if(h>88) block(s,x,h-10,.43,12,.43,steel);
    }
    for(let s=48;s<=length;s+=300){
      block(s,side*7.72,11,1.65,50,2.5,concrete);
      block(s,side*7.72,18, .22,35,2.6,cyan);
      if(side===1){
        block(s,0,29,16,1.5,2.4,concrete);
        block(s,0,28.22,14,.09,2.3,light);
      }
      for(let j=0;j<7;j++) for(const dir of [-1,1]){
        const a=point(s,side*7.7,34-j*1.42);
        const b=point(s+dir*(10+j*4),side*8.6,.3);
        const wire=new T.Mesh(new T.CylinderGeometry(.065,.065,a.distanceTo(b),6),steel);
        wire.position.lerpVectors(a,b,.5);
        wire.quaternion.setFromUnitVectors(new V(0,1,0),a.sub(b).normalize());
        wire.castShadow=true;scene.add(wire);
      }
    }
    block(length,side*6.62,3,.46,6,.46,steel);
  }
  district(block,buildings,steel,concrete,length,texture);
  for(const {matrices,material} of batches.values()){
    const batch=new T.InstancedMesh(cube,material,matrices.length);
    batch.castShadow=material===steel || material===concrete;
    batch.receiveShadow=batch.castShadow;
    matrices.forEach((m,i)=>batch.setMatrixAt(i,m));scene.add(batch);
  }
  const banner=texture(1024,128,c=>{
    c.fillStyle='#141723';c.fillRect(0,0,1024,128);
    c.fillStyle='#ffcc21';c.font='italic 900 100px Arial';c.textAlign='center';c.fillText('FINISH',512,100);
    for(let i=0;i<32;i++) for(let j=0;j<4;j++)
      if((i<9||i>22)&&(i+j)%2) c.fillRect(i*32,j*32,32,32);
  });
  const gate=new T.Mesh(new T.PlaneGeometry(13.7,1.72),new T.MeshBasicMaterial({map:banner}));
  gate.position.copy(point(length,0,5.55));gate.rotation.y=-angle(length);scene.add(gate);
  // Capture the bridge once for local reflections without rendering six extra views per frame.
  const reflections=new T.WebGLCubeRenderTarget(256,{type:renderer.extensions.has("EXT_color_buffer_float")?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const probe=new T.CubeCamera(.3,550,reflections);
  probe.position.copy(point(0,-1.5,1.1));
  probe.layers.enable(1);
  renderer.shadowMap.needsUpdate=true;
  probe.update(renderer,scene);
  const effects=createEffects(renderer,scene,camera,pavement);
  const cars=[vehicle(gt.scene,0xffa509,true),...vehicles.map(r=>
    r.kind==='traffic'?commuter(r):r.kind==='police'?patrol(car.scene):vehicle(car.scene,r.color))];
  cars.forEach(car=>{
    car.body.traverse(node=>{
      if(node.isMesh && node.material.isMeshStandardMaterial){
        node.material.envMap=reflections.texture;
        node.castShadow=node.receiveShadow=true;
      }
      if(node.material?.transparent) node.layers.set(1);
    });
    scene.add(car.body);
  });
  const renderPursuit=enforcement(scene,point,angle);
  const updateSparks=sparks(scene,point);
  const updateWeather=weather(scene,cars);
  const worldToCar=new T.Matrix4();
  const streetLights=[-1,1].map(()=>new T.PointLight(0xffe2bf,100,16,1.8));
  scene.add(...streetLights);
  const beacon=new T.PointLight(0x226dff,0,8,1.7);
  scene.add(beacon);
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.65,1440/innerHeight,Math.sqrt(2600000/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight,false);
    effects.resize();
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
  }
  resize();addEventListener('resize',resize);
  let zoom=0;
  function render(state){
    const {dt,elapsed,distance,lateral,speed,steering,boost,hit,mode,vehicles,brake}=state;
    const {handling,reduced}=state;
    const {slide,yaw,shake}=handling;
    const intro=mode==='intro',portrait=camera.aspect<.85;
    beacon.intensity=0;
    cars.forEach(({body,animate,beacons},i)=>{
      const driver=vehicles[i-1];
      const s=i?driver.z:distance,x=i?driver.x:lateral;
      // Keep tailgaters between the camera and bumper out of the chase view.
      const rearLimit=Math.abs(x-lateral)<2.4?-2.5:-5.2;
      body.visible=!i || (driver.active && s-distance<210 && s-distance>rearLimit);
      if(!body.visible) return;
      body.position.copy(point(s,x,.018));
      const pitch=(point(s+1).y-point(s-1).y)/2;
      const rotation=i?driver.yaw:yaw,drift=i?driver.slide:slide;
      body.rotation.set(pitch,-angle(s)-rotation,i?drift*.024:handling.roll,'YXZ');
      animate(s,i?driver.boost:boost,(i?driver.brake:brake)||Math.abs(drift)>.22,
        i?rotation-drift:steering-slide*1.65);
      if(beacons){
        beacons(elapsed,reduced);
        beacon.color.set(reduced||Math.sin(elapsed*12)>0?0x167bff:0xff1536);
        beacon.position.copy(body.position);beacon.position.y+=1.75;
        beacon.intensity=24;
      }
    });
    cars[0].deform(handling.damage);
    cars[0].smoke(handling.damage.health,elapsed,speed,canvas.height,dt);
    const back=intro?(portrait?9.3:6.45):(portrait?9:7.3);
    // Orbit around the chassis instead of translating parallel to the road.
    const orbit=intro||reduced?0:handling.orbit*(portrait ? .32:.52);
    const offset=intro?(portrait?2.8:4.25):reduced?0:
      -handling.trail*(portrait ? .52:1)-Math.sin(orbit)*back;
    const height=intro?1.67:2.65+speed*.004;
    camera.position.copy(point(distance-back*Math.cos(orbit),lateral+offset,height));
    if(!reduced && mode==='race'){
      const vibration=shake*.047+(hit ? .052 : 0);
      camera.position.y+=vibration*(Math.sin(elapsed*73)+.46*Math.sin(elapsed*117));
      camera.position.x+=vibration*.65*Math.sin(elapsed*91);
    }
    const target=intro?point(distance,lateral,.91):point(distance+6,lateral*.86+(reduced?0:yaw*.85+Math.sin(orbit)*4.5),1.05);
    camera.lookAt(target);
    if(!reduced) camera.rotateZ(-handling.orbit*.06);
    zoom+=((reduced?0:Number(boost)*5+Math.abs(handling.orbit)*5)-zoom)*(1-Math.exp(-9*dt));
    camera.fov=intro?(portrait?60:40):(portrait?68:55)+speed*.075+zoom;
    camera.updateProjectionMatrix();
    sun.target.position.copy(point(distance+10));
    sun.position.copy(sun.target.position).add(sunOffset);
    const forward=point(distance+1).sub(point(distance-1));
    const normal=point(distance,1).sub(point(distance)).cross(forward).normalize();
    const section=Math.floor(distance/24)*24;
    streetLights.forEach((lamp,i)=>{
      const s=section+i*24;
      lamp.position.copy(point(s,0,7.8));
      lamp.intensity=145*Math.max(0,1-Math.abs(distance-s)/24);
    });
    cars[0].body.updateMatrix();
    worldToCar.copy(cars[0].body.matrix).invert();
    const splash=updateWeather(dt,[speed,...vehicles.map(r=>r.speed)],canvas.height,state,worldToCar);
    updateSparks(dt,handling);
    renderPursuit(state.chase,distance,elapsed);
    effects.draw(point(distance),normal,worldToCar,splash,state);
  }
  let showroom;
  function inspect(angle,damage){
    showroom??=studio(renderer,cars[0]);
    showroom(angle,damage);
  }
  return {render,curvature,inspect,customize:cars[0].customize};
}
