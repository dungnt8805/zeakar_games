import * as T from './vendor/three.module.min.js';

const steel=new T.MeshStandardMaterial({color:0x20283a,metalness:.55,roughness:.34});
const white=new T.MeshStandardMaterial({color:0xd2dbe5,metalness:.23,roughness:.42});
const glass=new T.MeshStandardMaterial({color:0x123a58,metalness:.72,roughness:.11});
const glow=color=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(4)});
const amber=glow(0xff8008),red=glow(0xff1634),blue=glow(0x168aff),ice=glow(0xd9f9ff);
const cube=new T.BoxGeometry(),round=new T.SphereGeometry(1,24,16);

function part(group,geometry,material,x,y,z,w,h,d){
  const mesh=new T.Mesh(geometry,material);
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);
  group.add(mesh);return mesh;
}
function box(group,mat,...args){return part(group,cube,mat,...args)}

function obstacle(spikes){
  const group=new T.Group();
  if(spikes){
    box(group,steel,0,.065,0,6.4,.13,.62);
    box(group,amber,0,.12,.31,6.4,.07,.055);
    const teeth=new T.InstancedMesh(new T.ConeGeometry(.076,.26,6),white,48);
    for(let i=0;i<48;i++) teeth.setMatrixAt(i,new T.Matrix4().makeTranslation(
      -3.05+i%24*.265,.25,i<24?-.14:.14));
    group.add(teeth);
  }else{
    box(group,steel,0,.6,0,6.4,.9,.52);
    box(group,white,0,.99,0,6.4,.09,.55);
    for(let i=-6;i<=6;i++) box(group,red,i*.48,.58,.28,.21,.71,.035).rotation.z=-.44;
    for(const x of [-2.6,0,2.6]) box(group,steel,x,.13,0,.35,.26,1.25);
  }
  for(const side of [-1,1]){
    box(group,steel,side*3.05,.66,0,.12,1.32,.12);
    box(group,side<0?red:blue,side*3.05,1.4,0,.24,.25,.23);
    box(group,amber,side*3.05,.83,0,.15,.2,.15);
  }
  return group;
}

function helicopter(scene){
  const craft=new T.Group(),rotor=new T.Group(),tail=new T.Group();
  part(craft,round,steel,0,0,0,1.31,1.12,2.42);
  part(craft,round,glass,0,.16,1.1,1.23,.97,1.54);
  part(craft,round,white,0,-.48,.24,1.29,.68,2.12);
  part(craft,round,steel,0,1,-.54,.92,.49,1.48);
  const boom=new T.CylinderGeometry(.46,.14,5.9,12);
  part(craft,boom,steel,0,.4,-4.23,1,1,1).rotation.x=1.73;
  box(craft,white,0,1.33,-6.84,.18,2.05,1.12).rotation.x=-.36;
  box(craft,red,0,2.31,-7.15,.2,.21,.29);
  box(craft,steel,0,1.53,0,.17,1.15,.17);
  for(const side of [-1,1]){
    box(craft,steel,side*1.17,-1.55,0,.14,.14,4.24);
    for(const z of [-1.07,1.07]) box(craft,steel,side*.93,-1.13,z,.11,1,.11).rotation.z=side*.54;
    box(craft,side<0?red:blue,side*1.27,-.21,.12,.21,.23,1.04);
    box(craft,steel,side*.46,.28,2.39,.08,1.36,.08).rotation.x=-.35;
  }
  rotor.position.y=2;tail.position.set(.26,1.43,-6.91);
  for(let i=0;i<2;i++){
    box(rotor,steel,0,0,0,13,.062,.27).rotation.y=i*Math.PI/2;
    box(tail,steel,0,0,0,.06,2.2,.13).rotation.x=i*Math.PI/2;
  }
  craft.add(rotor,tail);
  part(craft,round,ice,0,-1,1.25,.35,.32,.35);
  const lamp=new T.SpotLight(0xc2e8ff,0,75,.13,.6,1.25);
  const shaft=new T.Mesh(new T.ConeGeometry(1,1,32,1,true),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    vertexShader:`
      varying float alpha;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        float edge=abs(dot(normalize(normalMatrix*normal),normalize(eye.xyz)));
        alpha=smoothstep(0.,.19,edge)*(.027+.105*uv.y*uv.y);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:'varying float alpha;void main(){gl_FragColor=vec4(.49,.76,1.,alpha);}'
  }));
  shaft.layers.set(1);
  scene.add(craft,shaft,lamp,lamp.target);
  return {craft,rotor,tail,lamp,shaft};
}

export function enforcement(scene,point,angle){
  const block=obstacle(false),strip=obstacle(true);
  scene.add(block,strip);
  const {craft,rotor,tail,lamp,shaft}=helicopter(scene);
  const up=new T.Vector3(0,1,0);
  return function render(chase,distance,elapsed){
    block.visible=strip.visible=false;
    for(const site of chase.sites){
      if(!site.deployed || site.broken || site.z-distance< -6 || site.z-distance>230) continue;
      const object=site.spikes?strip:block;
      object.visible=true;
      object.position.copy(point(site.z,site.side*3.22));
      object.rotation.y=-angle(site.z);
    }
    const air=chase.air;
    craft.visible=shaft.visible=!!air;
    lamp.intensity=air?1850:0;
    if(!air) return;
    craft.position.copy(point(air.z,air.x,11.4+.7*Math.sin(elapsed*1.7)));
    craft.rotation.set(.1,-angle(air.z)+.49+.22*Math.sin(elapsed),.12*Math.sin(elapsed*.8),'YXZ');
    rotor.rotation.y=elapsed*31;
    tail.rotation.x=elapsed*48;
    lamp.position.copy(craft.localToWorld(new T.Vector3(0,-1,1.25)));
    const aim=lamp.target.position.copy(point(air.aimZ,air.aimX));
    const direction=lamp.position.clone().sub(aim);
    const length=direction.length();
    shaft.position.lerpVectors(lamp.position,aim,.5);
    shaft.scale.set(length*.112,length,length*.112);
    shaft.quaternion.setFromUnitVectors(up,direction.normalize());
  };
}
