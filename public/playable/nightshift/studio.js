import * as T from './vendor/three.module.min.js';

// The race and inspection bay share one chassis and one WebGL context.
export function studio(renderer,car){
  const room=new T.Scene(),lens=new T.PerspectiveCamera(32,1,.05,80);
  lens.layers.enable(1);
  room.background=new T.Color(0x10192e);
  room.fog=new T.Fog(0x121c34,9,23);
  room.add(new T.HemisphereLight(0xe2f3ff,0x9b93af,1.05));
  const key=new T.DirectionalLight(0xfff6ee,2.85);
  key.position.set(4,7,3);room.add(key);
  const blue=new T.PointLight(0x36dfff,42,12);
  blue.position.set(-3,2,0);room.add(blue);
  const warm=new T.PointLight(0xff5838,30,10);
  warm.position.set(2,2,-4);room.add(warm);
  const floor=new T.Mesh(new T.PlaneGeometry(70,70),new T.MeshStandardMaterial({color:0x303b51,roughness:.4,metalness:.35}));
  floor.rotation.x=-Math.PI/2;room.add(floor);
  const grid=new T.GridHelper(60,40,0x485772,0x485772);
  grid.position.y=.002;room.add(grid);
  const strip=new T.MeshBasicMaterial({color:new T.Color(0x75edff).multiplyScalar(5)});
  const steel=new T.MeshStandardMaterial({color:0x222d46,metalness:.42,roughness:.45});
  const cube=new T.BoxGeometry();
  for(let i=0;i<36;i++){
    const bay=new T.Group();
    bay.rotation.y=i*Math.PI/18;
    for(const [width,height,y,z,mat] of [[1.76,10,4,-10,steel],[.065,6,3,-9.82,strip],[1.74,.05,.45,-9.8,strip],[.48,.05,5,-6,strip]]){
      const m=new T.Mesh(cube,mat);m.scale.set(width,height,y===5?6:.12);m.position.set(0,y,z);bay.add(m);
    }
    room.add(bay);
  }
  for(const [a,b,y,m] of [[0,3.35,.008,steel],[3.25,3.28,.01,strip],[3.36,3.37,.01,strip]]){
    const ring=new T.Mesh(new T.RingGeometry(a,b,128),m);
    ring.rotation.x=-Math.PI/2;ring.position.y=y;room.add(ring);
  }
  const probe=new T.WebGLCubeRenderTarget(256,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType});
  const camera=new T.CubeCamera(.1,60,probe);
  camera.position.y=1;
  camera.update(renderer,room);
  room.environment=probe.texture;
  const originals=new Map();
  car.body.traverse(o=>{
    if(o.material?.isMeshStandardMaterial) originals.set(o.material,o.material.envMap);
  });
  return (angle,damage)=>{
    const rect=document.getElementById('inspect').getBoundingClientRect();
    const w=rect.width,h=rect.height;
    lens.aspect=w/h;
    const radius=Math.max(6.5,10.6/lens.aspect);
    room.fog.near=radius+2;room.fog.far=radius+17;
    lens.position.set(radius*Math.sin(angle),.61+radius*.22,radius*Math.cos(angle));
    lens.lookAt(0,.61,0);
    lens.updateProjectionMatrix();
    const parent=car.body.parent;
    room.add(car.body);
    car.body.position.set(0,.014,0);car.body.rotation.set(0,0,0);
    car.animate(0,false,false,0);car.deform(damage);car.smoke(100,0,0,0,0);
    for(const m of originals.keys()) m.envMap=probe.texture;
    renderer.setViewport(0,innerHeight-h,w,h);
    renderer.render(room,lens);
    renderer.setViewport(0,0,innerWidth,innerHeight);
    for(const [m,map] of originals) m.envMap=map;
    parent.add(car.body);
  };
}
