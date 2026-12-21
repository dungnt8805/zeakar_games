import {bodyDamage,engineSmoke} from './damage.js';
import * as T from './vendor/three.module.min.js';

function texture(draw,w=256,h=128){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'));
  const t=new T.CanvasTexture(canvas);
  t.colorSpace=T.SRGBColorSpace;
  return t;
}
const halo=texture(c=>{
  const g=c.createRadialGradient(128,64,0,128,64,64);
  g.addColorStop(0,'white');g.addColorStop(.35,'#ffffff60');g.addColorStop(1,'#ffffff00');
  c.fillStyle=g;c.fillRect(0,0,256,128);
});
const plate=new T.MeshBasicMaterial({map:texture(c=>{
  c.fillStyle='#f1e9ce';c.fillRect(0,0,256,128);
  c.fillStyle='#151827';c.font='bold 60px Arial';c.textAlign='center';
  c.fillText('NS-01',128,90);
})});
const shadow=new T.MeshBasicMaterial({map:halo,color:0x000000,transparent:true,depthWrite:false});
const contact=new T.MeshBasicMaterial({map:texture(c=>{
  c.filter='blur(10px)';c.fillStyle='black';c.fillRect(22,12,212,104);
}),transparent:true,depthWrite:false,opacity:.94});
const reflection=new T.MeshBasicMaterial({map:halo,color:0xff2412,transparent:true,
  blending:T.AdditiveBlending,depthWrite:false,opacity:.55});

function finish(color,metalness,roughness){
  return new T.MeshStandardMaterial({color,metalness,roughness,side:T.DoubleSide});
}
const shared={
  tire:finish(0x121216,.04,.84),
  trim:finish(0x24252c,.55,.33),
  glass:finish(0x0d1723,.68,.09),
  alloy:finish(0xb7b9c0,.88,.22),
  disc:finish(0x74767e,.78,.39),
  brake:finish(0xbd2512,.36,.37),
  plate:finish(0x191924,.22,.52),
  head:new T.MeshBasicMaterial({color:new T.Color(0xe5f9ff).multiplyScalar(6)}),
  indicator:finish(0x8d1107,.37,.24)
};

const badge=new T.MeshBasicMaterial({transparent:true,map:texture(c=>{
  c.fillStyle='white';c.font='italic 900 61px Arial';c.textAlign='center';
  c.fillText('N I G H T S H I F T',256,63);
},512,80)});
const exhaust=new T.CylinderGeometry(.084,.084,.18,24,1,true);
const outlet=new T.CircleGeometry(.073,24);
const grille=new T.MeshStandardMaterial({map:texture(c=>{
  c.fillStyle='#101116';c.fillRect(0,0,256,128);
  c.fillStyle='#46464a';
  for(let j=0;j<16;j++)for(let i=0;i<24;i++) c.fillRect(i*11+j%2*5,j*8,8,4);
}),metalness:.62,roughness:.42});
const contactPlane=new T.PlaneGeometry(2.85,5.7);
const reflectionPlane=new T.PlaneGeometry(2.35,3.6);
const wing=new T.BoxGeometry(1.98,.036,.23);
const endplate=new T.BoxGeometry(.024,.125,.265);
const post=new T.BoxGeometry(.039,.25,.115);

// Swept projector pods fitted along the leading edge of each fender.
function lampCluster(body,side,tail){
  const pod=new T.Group();
  pod.position.set(side*.645,.634,-1.951);
  pod.rotation.set(.82,-side*.37,side*.05,'YXZ');
  body.add(pod);
  const shell=finish(0x101625,.62,.18);
  const chrome=finish(0xabb9c8,.91,.16);
  const led=new T.MeshBasicMaterial({color:new T.Color(0xb4e6ff).multiplyScalar(3.5)});
  const cover=new T.Mesh(new T.SphereGeometry(1,36,16),shell);
  cover.scale.set(.265,.091,.052);pod.add(cover);
  for(const x of [-.08,.014,.108]){
    const bezel=new T.Mesh(new T.TorusGeometry(.034,.006,8,24),chrome);
    bezel.position.set(x*side,0,-.051);pod.add(bezel);
    const lens=new T.Mesh(new T.SphereGeometry(.028,18,10),led);
    lens.scale.z=.48;lens.position.copy(bezel.position);pod.add(lens);
  }
  const path=new T.CatmullRomCurve3([[-.215,.003],[-.16,.049],[.035,.069],[.181,.042],[.231,-.004]]
    .map(([x,y])=>new T.Vector3(x*side,y,-.044)));
  pod.add(new T.Mesh(new T.TubeGeometry(path,28,.008,6,false),led));
  const glow=new T.Sprite(new T.SpriteMaterial({map:halo,color:0xaadfff,opacity:.36,depthWrite:false,blending:T.AdditiveBlending}));
  glow.scale.set(.96,.22,1);glow.position.set(0,0,-.095);pod.add(glow);
  const rear=new T.Group();
  rear.position.set(side*.73,.56,2.155);rear.rotation.y=side*.19;body.add(rear);
  for(let i=0;i<7;i++){
    panel(rear,tail,side*(i*.044-.106),0,.006,.012,.039,.012).rotation.z=-side*.39;
  }
}
export function vehicle(template,color,player=false){
  const body=new T.Group(),model=template.clone(),wheels=[],jets=[];
  model.rotation.y=Math.PI;
  model.position.z=.24;
  body.add(model);
  const materials={...shared,
    paint:new T.MeshPhysicalMaterial({color,metalness:.5,roughness:.21,
      clearcoat:1,clearcoatRoughness:.075,side:T.DoubleSide}),
    accent:finish(0x262830,.71,.24),
    tail:new T.MeshBasicMaterial({color:0xff2716,toneMapped:false})
  };
  if(player){
    materials.tire=finish(0xd2d2d2,.015,.58);
    materials.tread=finish(0x202126,.02,.66);
    materials.hub=finish(0x343943,.84,.26);
    materials.alloy=finish(0xc2c7ce,.91,.19);
    materials.disc=finish(0xbcbec2,.83,.36);
    materials.head=finish(0x182232,.63,.14);
    // The GT retains the original UVs. Tiling differs for rubber and metal.
    const maps={paint:[30,30,.16],disc:[20,10,.75],tire:[1,1,1],tread:[1,4,1.35]};
    model.traverse(node=>{
      const id=node.material?.name;
      if(!maps[id]) return;
      const [u,v,strength]=maps[id];
      for(const key of ['map','normalMap']){
        const map=node.material[key];
        if(!map) continue;
        map.wrapS=map.wrapT=T.RepeatWrapping;
        map.repeat.set(u,v);
        if(id==='tread') map.offset.y=1.5;
        map.anisotropy=4;
        materials[id][key]=map;
      }
      materials[id].normalScale.set(strength,-strength);
    });
  }
  model.traverse(node=>{
    if(node.name.startsWith('Wheel') && !node.isMesh) wheels.push(node);
    if(node.isMesh) node.material=materials[node.material.name];
  });
  function detail(geometry,material,x,y,z){
    const m=new T.Mesh(geometry,material);
    m.position.set(x,y,z);body.add(m);return m;
  }
  detail(new T.PlaneGeometry(.35,.112),plate,0,.317,2.164);
  detail(new T.PlaneGeometry(.54,.08),badge,0,.695,2.179);
  const aero=new T.Group(),raceKit=new T.Group(),rimSets=[];
  if(player){
    body.add(aero,raceKit);
    const blade=detail(wing,shared.trim,0,1.105,2.02);
    blade.rotation.x=-.095;aero.add(blade);
    const splitter=new T.Mesh(new T.CylinderGeometry(1,1,.07,32),shared.trim);
    splitter.scale.set(1.1,1,.5);splitter.position.set(0,.17,-1.76);
    raceKit.add(splitter);
    panel(raceKit,shared.trim,0,.165,1.91,1.96,.085,.45);
    for(let i=-3;i<=3;i++) panel(raceKit,shared.trim,i*.26,.155,2.05,.025,.14,.28).rotation.x=-.18;
    const metals=[finish(0xef9a3d,.76,.24),finish(0xeefaff,.72,.16)];
    const hoop=new T.TorusGeometry(.746,.044,8,48);
    for(const wheel of wheels){
      const sign=Math.sign(wheel.position.x),stock=wheel.children.filter(o=>o.material===materials.alloy||o.material===materials.hub);
      // The caliper steers with the wheel but does not spin with the rotor.
      const caliper=wheel.children.find(m=>m.material===materials.brake);
      if(caliper){
        const knuckle=new T.Group();
        knuckle.position.copy(wheel.position);knuckle.scale.copy(wheel.scale);
        wheel.parent.add(knuckle);knuckle.add(caliper);
        wheel.userData.knuckle=knuckle;
      }
      const custom=metals.map((metal,i)=>{
        const group=new T.Group();
        group.position.x=sign*.34;wheel.add(group);
        const lip=new T.Mesh(hoop,metal);
        lip.rotation.y=Math.PI/2;group.add(lip);
        const hub=new T.Mesh(new T.CylinderGeometry(.18,.18,.11,20),metal);
        hub.rotation.z=Math.PI/2;group.add(hub);
        const count=i?10:5;
        for(let j=0;j<count;j++){
          const pair=new T.Group();group.add(pair);
          pair.rotation.x=j*Math.PI*2/count;
          for(const side of [-1,1]){
            const spoke=panel(pair,metal,0,.425,side*.09,.07,.65,i?.037:.078);
            spoke.rotation.x=side*(i?.35:.2);
          }
        }
        return group;
      });
      rimSets.push({stock,custom});
    }
  }
  const aura=new T.SpriteMaterial({map:halo,color:0xff1707,blending:T.AdditiveBlending,
    transparent:true,depthWrite:false});
  for(const side of [-1,1]){
    if(player){
      lampCluster(body,side,materials.tail);
      const tip=detail(endplate,shared.trim,side*.985,1.105,2.02);
      tip.rotation.x=-.14;aero.add(tip);
      panel(raceKit,materials.paint,side*1.065,.17,.14,.16,.075,1.98);
      panel(raceKit,shared.trim,side*1.085,.12,.14,.18,.04,2.04);
      panel(raceKit,materials.paint,side*1.055,1.15,2.02,.028,.175,.34).rotation.x=-.18;
      const mount=detail(post,shared.trim,side*.55,.986,1.968);
      mount.rotation.x=.36;aero.add(mount);
    }
    detail(exhaust,shared.alloy,side*.51,.29,2.16).rotation.x=Math.PI/2;
    detail(outlet,shared.tire,side*.51,.29,2.242);
    const inset=detail(new T.BoxGeometry(.43,.127,.058),grille,side*.73,.56,2.114);
    inset.rotation.y=side*.19;
    // Recessed twin LED blades follow the angle of the rear quarter.
    const lens=new T.Group();
    lens.position.set(side*.73,.56,2.151);lens.rotation.y=side*.19;body.add(lens);
    panel(lens,materials.tail,0,.036,0,.395,.022,.016);
    panel(lens,materials.tail,side*.043,-.034,0,.28,.012,.016);
    panel(lens,materials.tail,side*.184,0,0,.021,.076,.016).rotation.z=-side*.2;
    const light=new T.Sprite(aura);
    light.scale.set(1.25,.29,1);light.position.set(side*.73,.59,2.19);body.add(light);
    detail(reflectionPlane,reflection,side*.54,.018,2.42).rotation.x=-Math.PI/2;
    const jet=detail(new T.ConeGeometry(.095,1,20),new T.MeshBasicMaterial({color:new T.Color(0x48dcff).multiplyScalar(5)}),
      side*.51,.29,2.73);
    jet.rotation.x=Math.PI/2;
    jets.push(jet);
  }
  detail(contactPlane,contact,0,.009,0).rotation.x=-Math.PI/2;
  detail(new T.PlaneGeometry(7,6.6),shadow,0,.012,0).rotation.x=-Math.PI/2;
  const deform=player?bodyDamage(model,materials):null;
  const smoke=player?engineSmoke(body):null;
  function customize(color,rim,kit){
    materials.paint.color.set(color);
    aero.visible=kit>0;
    aero.scale.set(kit===2?1.07:1,kit===2?1.13:1,1);
    aero.position.y=kit===2?-.10:0;
    raceKit.visible=kit===2;
    for(const {stock,custom} of rimSets){
      stock.forEach(m=>m.visible=rim===0);
      custom.forEach((m,i)=>m.visible=rim===i+1);
    }
  }
  return {body,deform,smoke,customize,animate(z,boost,brake,steering){
    for(const wheel of wheels){
      const turn=wheel.name.includes('Front')?-steering*.21:0;
      wheel.rotation.set(z/.384,turn,0,'YXZ');
      if(wheel.userData.knuckle) wheel.userData.knuckle.rotation.y=turn;
    }
    for(const jet of jets){
      jet.visible=boost;
      if(boost) jet.scale.y=1+Math.random()*.38;
    }
    aura.opacity=brake ? .72:.34;
    materials.tail.color.set(brake?0xff9284:0xff2716).multiplyScalar(brake?8:4);
  }};
}

// Short, low-detail traffic meshes keep the number of triangles bounded.
const box=new T.BoxGeometry();
const tire=new T.CylinderGeometry(.34,.34,.25,14);
const policeMark=new T.MeshBasicMaterial({map:texture(c=>{
  c.fillStyle='#10192d';c.fillRect(0,0,256,128);
  c.fillStyle='#ffffff';c.font='italic 900 59px Arial';c.textAlign='center';
  c.fillText('POLICE',128,85);
})});
function panel(parent,material,x,y,z,w,h,d){
  const part=new T.Mesh(box,material);
  part.position.set(x,y,z);part.scale.set(w,h,d);parent.add(part);
  return part;
}
// Cross sections run from the front bumper to the tailgate. Rounded shoulders
// and tight support loops keep the highlights continuous across each panel.
function shell(rows){
  const points=[],indices=[];
  const ring=[[0,0],[.86,0],[.96,.05],[1,.23],[1,.73],[.97,.89],[.88,.98],[.64,1],[0,1.015],[-.64,1],[-.88,.98],[-.97,.89],[-1,.73],[-1,.23],[-.96,.05],[-.86,0]];
  const n=ring.length;
  rows.forEach(([z,w,y,h,taper=0],i)=>{
    ring.forEach(([a,b],j)=>{
      points.push(a*(w-b*taper),y+b*h,z);
      if(i){
        const k=i*n+j,l=i*n+(j+1)%n;
        indices.push(k-n,l-n,k,l-n,l,k);
      }
    });
  });
  const end=(rows.length-1)*n;
  for(let i=1;i<n-1;i++)indices.push(0,i+1,i,end,end+i,end+i+1);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setIndex(indices);g.computeVertexNormals();return g;
}
const chassis=shell([[-2.23,.72,.25,.43],[-2.15,.9,.21,.55],[-1.94,.98,.2,.62],
  [-1.45,1,.2,.68],[-.84,.98,.2,.73],[.3,.98,.2,.76],[1.45,1,.2,.84],
  [1.95,.99,.21,.81],[2.14,.94,.24,.74],[2.2,.82,.29,.63]]);
const rim=new T.CylinderGeometry(.245,.245,.26,24);
const hub=new T.CylinderGeometry(.19,.19,.265,20);
export function commuter(car){
  const body=new T.Group();
  const paint=new T.MeshPhysicalMaterial({color:car.color,metalness:.48,roughness:.26,clearcoat:1,clearcoatRoughness:.12});
  const tall=car.tall,roof=tall?1.66:1.42,tail=tall?1.55:.91;
  function add(g,m,x=0,y=0,z=0){
    const object=new T.Mesh(g,m);object.position.set(x,y,z);body.add(object);return object;
  }
  add(chassis,paint);
  add(shell([[-1.21,.86,.87,.04],[-.4,.922,.88,roof-.89,.16],
    [-.24,.93,.88,roof-.85,.16],[tail,.92,.9,roof-.9,.16],
    [tall?1.97:1.81,.87,.96,.07]]),shared.glass);
  add(shell([[-.45,.69,roof-.04,.05],[-.28,.76,roof-.045,.107],
    [tail,.76,roof-.045,.102],[tail+.16,.7,roof-.055,.06]]),paint);
  add(contactPlane,contact,0,.014,0).rotation.x=-Math.PI/2;
  panel(body,shared.trim,0,.315,2.16,1.59,.13,.09);
  panel(body,shared.trim,0,.54,-2.2,1.38,.2,.085);
  panel(body,plate,0,.6,2.21,.42,.14,.02);
  const red=new T.MeshBasicMaterial();
  panel(body,red,0,.85,2.2,1.51,.021,.022);
  for(const sign of [-1,1]){
    const pillar=panel(body,paint,sign*.841,(roof+.92)/2,.37,.055,roof-.9,.106);
    pillar.rotation.z=sign*Math.atan(.154/(roof-.9));
    panel(body,paint,sign*1.018,.991,-.73,.2,.095,.18);
    panel(body,shared.trim,sign*.974,.26,.02,.04,.085,1.98);
    const lamp=panel(body,shared.trim,sign*.69,.82,2.172,.433,.141,.065);
    lamp.rotation.y=sign*.25;
    panel(body,red,sign*.69,.85,2.211,.42,.055,.029).rotation.y=sign*.25;
    panel(body,shared.head,sign*.68,.7,-2.167,.43,.067,.055).rotation.y=-sign*.32;
    add(reflectionPlane,reflection,sign*.67,.019,2.5).rotation.x=-Math.PI/2;
    for(const z of [-1.4,1.4]){
      for(const [g,m] of [[tire,shared.tire],[rim,shared.alloy],[hub,shared.trim]])
        add(g,m,sign*.924,.34,z).rotation.z=Math.PI/2;
    }
  }
  return {body,animate(z,boost,brake){
    red.color.set(brake?0xff6644:0xff1612).multiplyScalar(brake?7:2.5);
  }};
}
export function patrol(template){
  const car=vehicle(template,0x111c35);
  const white=finish(0xe3ecff,.29,.29);
  const bar=[];
  panel(car.body,shared.trim,0,1.21,0,1.36,.09,.24);
  panel(car.body,policeMark,0,.68,2.193,.88,.27,.025);
  for(const side of [-1,1]){
    panel(car.body,white,side*1.06,.54,0,.06,.5,1.68);
    panel(car.body,policeMark,side*1.102,.56,0,.02,.3,1.13);
    const light=new T.MeshBasicMaterial();
    panel(car.body,light,side*.35,1.31,0,.61,.123,.22);
    panel(car.body,light,side*.73,.89,1.98,.34,.069,.1);
    const aura=new T.Sprite(new T.SpriteMaterial({map:halo,blending:T.AdditiveBlending,
      transparent:true,depthWrite:false}));
    aura.position.set(side*.35,1.38,.18);aura.scale.set(3.9,1.24,1);car.body.add(aura);
    bar.push({light,aura,side});
  }
  car.beacons=(t,reduced)=>{
    for(const {light,aura,side} of bar){
      const power=reduced ? .65 :.58+.42*Math.sin(t*12)*side;
      light.color.set(side<0?0xff1026:0x116aff).multiplyScalar(8*power);
      aura.material.color.copy(light.color).multiplyScalar(.56);
    }
  };
  return car;
}
