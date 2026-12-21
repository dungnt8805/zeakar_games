import * as T from './vendor/three.module.min.js';

// Draw branching fractures in the local plane of the actual window mesh.
function fractures(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=768;
  const c=canvas.getContext('2d');
  c.fillStyle='#000';c.fillRect(0,0,768,768);
  let seed=747;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(const [x,y] of [[279,589],[471,158],[91,431],[675,341]]){
    const last=[];
    for(let i=0;i<=16;i++){
      const a=i*Math.PI/8+random()*.17;
      let u=x,v=y;
      const segments=4+random()*9;
      for(let j=0;j<segments;j++){
        const theta=a+(random()-.5)*.74,len=9+random()*21;
        const nx=u+Math.cos(theta)*len,ny=v+Math.sin(theta)*len;
        c.strokeStyle='rgba(196,230,255,'+(.98-j*.053)+')';
        c.lineWidth=j<3?3:1.6;
        c.beginPath();c.moveTo(u,v);c.lineTo(nx,ny);
        if(last[j] && random()>.52 && j<5) c.lineTo(...last[j]);
        c.stroke();
        last[j]=[nx,ny];u=nx;v=ny;
      }
    }
  }
  const map=new T.CanvasTexture(canvas);
  map.anisotropy=4;
  return map;
}

export function bodyDamage(model,materials){
  // GLB instances share buffers by default. Only the player's panels deform.
  const panels=[];
  const glass=materials.glass.clone();
  glass.emissiveMap=fractures();
  glass.emissive.set(0xbed8fa);
  glass.emissiveIntensity=0;
  model.updateMatrixWorld(true);
  model.traverse(node=>{
    if(!node.isMesh || ![materials.paint,materials.accent,materials.glass].includes(node.material)) return;
    const g=node.geometry=node.geometry.clone();
    const pos=g.attributes.position;
    const xyz=new Float32Array(pos.count*3);
    const uv=new Float32Array(pos.count*2);
    const p=new T.Vector3();
    for(let i=0;i<pos.count;i++){
      p.fromBufferAttribute(pos,i).applyMatrix4(node.matrixWorld);
      p.toArray(xyz,i*3);
      uv[i*2]=.5+p.x/2.36;
      uv[i*2+1]=.5-p.z/4.48;
    }
    if(node.material===materials.glass){
      node.material=glass;
      g.setAttribute('uv',new T.BufferAttribute(uv,2));
    }else{
      panels.push({g,xyz,inverse:node.matrixWorld.clone().invert(),
        original:pos.array.slice(),normals:g.attributes.normal.array.slice()});
    }
  });
  let last;
  const p=new T.Vector3();
  return damage=>{
    if(last===damage.health) return;
    last=damage.health;
    glass.emissiveIntensity=damage.cracked?(damage.health<40?1.6:1):0;
    glass.emissiveMap.repeat.x=damage.crackSide===1?-1:1;
    glass.emissiveMap.offset.x=damage.crackSide===1?1:0;
    for(const {g,xyz,inverse,original,normals} of panels){
      if(last===100){
        g.attributes.position.array.set(original);
        g.attributes.normal.array.set(normals);
        g.attributes.position.needsUpdate=true;
        g.attributes.normal.needsUpdate=true;
        continue;
      }
      const position=g.attributes.position;
      for(let i=0;i<position.count;i++){
        const x=xyz[i*3],y=xyz[i*3+1],z=xyz[i*3+2];
        const side=Math.min(1,damage[x<0?'left':'right']/27);
        const end=Math.min(1,damage[z<0?'front':'rear']/30);
        const folds=.77+.23*Math.sin(27*y+10*x+8*z);
        const flank=side*Math.exp(-((z-.34)**2)-((y-.62)**2)*12)*Math.abs(x);
        const bumper=end*Math.max(0,Math.abs(z)-1.28)*Math.max(0,1-Math.abs(y-.61));
        p.set(x-.255*flank*folds*Math.sign(x),y+.062*(flank+bumper)*Math.sin(20*x+13*z),
          z-.29*bumper*folds*Math.sign(z)).applyMatrix4(inverse);
        position.setXYZ(i,p.x,p.y,p.z);
      }
      position.needsUpdate=true;
      g.computeVertexNormals();
    }
  };
}

// Soft, expanding smoke curls originate at the engine vents and trail behind
// the car. At lower speeds the plume rises instead of streaming backwards.
export function engineSmoke(body){
  const geo=new T.BufferGeometry();
  const positions=new T.BufferAttribute(new Float32Array(48*3),3);
  const phase=new T.BufferAttribute(new Float32Array(48),1);
  geo.setAttribute('position',positions);geo.setAttribute('age',phase);
  const uniforms={size:{value:1},density:{value:0}};
  const points=new T.Points(geo,new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform float size;
      attribute float age;
      varying float a;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        a=age;
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(size*(.37+age*1.32)/max(1.,-eye.z),1.,200.);
      }`,
    fragmentShader:`
      varying float a;
      uniform float density;
      void main(){
        vec2 p=gl_PointCoord*2.-1.;
        float f=max(0.,1.-dot(p,p));
        float curl=.78+.22*sin(9.*p.x+6.*a+2.*sin(p.y*6.+a*9.));
        gl_FragColor=vec4(mix(vec3(.07,.08,.11),vec3(.46,.51,.59),a),density*f*f*curl*(1.-a));
      }`
  }));
  points.frustumCulled=false;points.layers.set(1);points.renderOrder=7;body.add(points);
  let clock=0;
  return (health,t,speed,height,dt)=>{
    clock+=dt*(.67+speed*.032);
    points.visible=health<=40;
    if(!points.visible) return;
    uniforms.size.value=height;
    uniforms.density.value=.24+(40-health)*.008;
    for(let i=0;i<48;i++){
      const age=(clock+i*.618)%1;
      const side=i%2?1:-1;
      positions.setXYZ(i,side*(.65+age*.7)+.2*Math.sin(i+t*4),
        .93+age*(2.85-speed*.022)+.1*Math.sin(i*9+t*5),
        1.14+age*(.8+speed*.047));
      phase.setX(i,age);
    }
    positions.needsUpdate=phase.needsUpdate=true;
  };
}
