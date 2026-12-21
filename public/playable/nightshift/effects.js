import {puddles,surfaceWater,lensGLSL,scatterGLSL} from './storm.js';
import * as T from './vendor/three.module.min.js';

const fullscreen=`
varying vec2 uvScreen;
void main(){
  uvScreen=uv;
  gl_Position=vec4(position.xy,0.,1.);
}`;

function pass(fragment,uniforms){
  const scene=new T.Scene();
  const material=new T.ShaderMaterial({
    vertexShader:fullscreen,fragmentShader:fragment,uniforms,depthTest:false,depthWrite:false
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
  quad.frustumCulled=false;
  scene.add(quad);
  return scene;
}

const brightPass=`
varying vec2 uvScreen;
uniform sampler2D image;
uniform vec2 pixel;
void main(){
  vec3 sum=vec3(0.);
  for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++){
    vec3 c=texture2D(image,uvScreen+vec2(float(i),float(j))*pixel*1.4).rgb;
    sum+=max(min(c,vec3(10.))-.72,0.);
  }
  gl_FragColor=vec4(sum/9.,1.);
}`;

const composite=`
varying vec2 uvScreen;
uniform sampler2D image,depthImage,glow;
uniform mat4 reprojection;
uniform vec2 pixel;
uniform float shutter;
${lensGLSL}
${scatterGLSL}

void main(){
  vec3 drop=lens(uvScreen);
  vec2 bend=drop.xy*(.027*max(pixel.x,pixel.y)/pixel);
  vec2 uv=clamp(uvScreen-bend,0.,1.);
  float depth=texture2D(depthImage,uv).x;
  vec3 color=texture2D(image,uv).rgb;
  if(shutter>0.){

    // Reconstruct the previous screen coordinate for this point in the world.
    vec4 prev=reprojection*vec4(vec3(uv,depth)*2.-1.,1.);
    vec2 velocity=uv-(prev.xy/max(.001,prev.w)*.5+.5);
    vec2 delta=velocity*min(shutter,.046/max(.0001,length(velocity)));
    // Keep the chase car, opponents near the vanishing point and HUD readable.
    float edge=smoothstep(.095,.36,abs(uv.x-.5));
    float ground=1.-smoothstep(.04,.26,uv.y);
    delta*=max(edge,ground);
    for(int i=1;i<=7;i++) color+=texture2D(image,uv-delta*(float(i)/7.)).rgb;
    color*=.125;
  }
  vec3 bloom=textureLod(glow,uv,0.).rgb*.13
            +textureLod(glow,uv,1.5).rgb*.19
            +textureLod(glow,uv,3.).rgb*.17;
  color+=bloom+lightShafts(uv,depth);
  if(drop.z>.01){
    vec3 refracted=texture2D(image,uvScreen-bend*1.8).rgb;
    float highlight=pow(max(0.,1.-length(drop.xy-vec2(-.26,.47))*3.4),3.);
    float edge=smoothstep(.34,.68,length(drop.xy));
    color=mix(color,refracted,.39*drop.z)*(1.-.38*drop.z);
    color+=vec3(.66,.82,1.)*(highlight*.95+edge*(.014+.11*max(0.,-drop.y)))*drop.z;
  }
  vec2 p=uv-.5;
  color*=1.-.52*dot(p,p);
  gl_FragColor=vec4(color,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createEffects(renderer,scene,camera,pavement){
  const hdr=renderer.extensions.has('EXT_color_buffer_float');
  const type=hdr?T.HalfFloatType:T.UnsignedByteType;
  const target=new T.WebGLRenderTarget(1,1,{type,samples:innerWidth>=800?2:0,depthTexture:new T.DepthTexture(1,1)});
  const bright=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false,
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const reflection=new T.WebGLRenderTarget(1,1,{type});
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.03;
  const screenCamera=new T.Camera();
  const uniforms={
    clipToCar:{value:new T.Matrix4()},eyeInCar:{value:new T.Vector3()},
    stormTime:{value:0},lensTime:{value:0},film:{value:1},
    pixel:{value:new T.Vector2()},image:{value:target.texture},depthImage:{value:target.depthTexture},
    glow:{value:bright.texture},shutter:{value:0},reprojection:{value:new T.Matrix4()}
  };
  const threshold=pass(brightPass,uniforms),output=pass(composite,uniforms);
  const previous=new T.Matrix4(),current=new T.Matrix4();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let rolling=false;

  // The mirror follows the tangent of the sloped road beneath the car.
  const mirror=new T.PerspectiveCamera();
  const mirrorVP=new T.Matrix4();
  const clock={value:0};
  // Headlight footprints in road coordinates (lateral offset, distance, yaw, intensity).
  const beams=Array.from({length:4},()=>new T.Vector4());
  const basins=Array.from({length:4},()=>new T.Vector4());
  pavement.onBeforeCompile=shader=>{
    shader.uniforms.basins={value:basins};
    shader.uniforms.beams={value:beams};
    shader.uniforms.rainTime=clock;
    shader.uniforms.mirrorMap={value:reflection.texture};
    shader.uniforms.mirrorVP={value:mirrorVP};
    shader.vertexShader='uniform mat4 mirrorVP; varying vec4 wetCoord; varying vec2 roadCoord;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n wetCoord=mirrorVP*modelMatrix*vec4(transformed,1.); roadCoord=vec2((uv.x-.5)*13.,uv.y*12.);'
    );
    shader.fragmentShader='uniform vec4 basins[4]; uniform sampler2D mirrorMap; varying vec4 wetCoord; varying vec2 roadCoord; uniform vec4 beams[4]; uniform float rainTime;\n'+shader.fragmentShader.replace(
      '#include <opaque_fragment>',`
      ${surfaceWater}
      vec2 st=wetCoord.xy/max(.001,wetCoord.w)*.5+.5;
      vec2 grit=texture2D(normalMap,vNormalMapUv).rg-.5;
      float wetNoise=texture2D(roughnessMap,vRoughnessMapUv*.43).g;
      float wet=smoothstep(.42,.77,wetNoise+.14*sin(vRoughnessMapUv.x*9.)+.1*sin(vRoughnessMapUv.y*12.));
      wet=max(wet,pool);
      grit*=1.-pool*.86;
      st+=grit*vec2(.028,.078)*(.45+wet);
      // Randomized concentric rain impacts perturb nearby wet reflections.
      vec2 cell=mat2(.8,.6,-.6,.8)*roadCoord*5.2;
      vec2 id=floor(cell);
      float seed=fract(sin(dot(id,vec2(73.1,39.3)))*4375.2);
      float age=fract(rainTime*1.85+seed*9.);
      vec2 d=fract(cell)-.5+(vec2(seed,fract(seed*7.))-.5)*.48;
      float ring=length(d)-age*.28;
      float ripple=(1.-smoothstep(.0,.085,abs(ring)))*(1.-age)*wet;
      ripple*=1.-smoothstep(4.,20.,vViewPosition.z);
      st+=d*ripple*.09;
      vec3 reflected=texture2D(mirrorMap,st).rgb;
      float fresnel=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      float mask=smoothstep(0.,.04,min(min(st.x,1.-st.x),min(st.y,1.-st.y)));
      float amount=(.09+.34*fresnel)*(.34+.66*wet)*mask*(1.-smoothstep(42.,110.,vViewPosition.z));
      amount=mix(amount,.55+.23*fresnel,pool*mask);
      outgoingLight=mix(outgoingLight,reflected,amount);
      float luminance=0.;
      for(int i=0;i<4;i++){
        vec4 lamp=beams[i];
        float z=roadCoord.y-lamp.y-2.12;
        float dx=abs(roadCoord.x-lamp.x-z*lamp.z);
        float width=.42+max(0.,z)*.19;
        float beam=exp(-pow(abs(dx-.76)/width,2.));
        float spread=smoothstep(.15,4.,z)*(1.-smoothstep(7.,34.,z));
        luminance+=lamp.w*beam*spread;
      }
      float street=exp(-pow(abs(mod(roadCoord.y+12.,24.)-12.)/5.,2.));
      vec3 lighting=vec3(.57,.76,1.)*luminance+vec3(.081,.073,.063)*street;
      outgoingLight+=lighting*(.25+diffuseColor.rgb*5.)*(.72+grit.x*.8)*(1.-.66*pool);
      outgoingLight+=vec3(.041,.058,.073)*ripple;
      #include <opaque_fragment>`);
  };
  pavement.needsUpdate=true;
  function resize(){
    const {x:w,y:h}=renderer.getDrawingBufferSize(new T.Vector2());
    target.setSize(w,h);
    bright.setSize(Math.ceil(w/4),Math.ceil(h/4));
    reflection.setSize(Math.ceil(w*.45),Math.ceil(h*.45));
    uniforms.pixel.value.set(1/w,1/h);
    rolling=false;
  }
  function draw(center,normal,worldToCar,splash,{speed,boost,mode,dt,distance,lateral,handling,racers}){
    const racing=mode==='race';
    clock.value+=dt;
    uniforms.stormTime.value=clock.value;
    uniforms.film.value=reduced.matches?0:1+splash*.32;
    uniforms.lensTime.value+=dt*(1+speed*.009);
    const first=Math.max(0,Math.floor((distance-28)/44));
    basins.forEach((v,i)=>v.fromArray(puddles[first+i]??[0,-100,1,1]));
    beams[0].set(lateral,distance,Math.tan(handling.yaw),.46);
    racers.forEach((r,i)=>beams[i+1].set(r.x,r.z,Math.tan(r.yaw),.14));
    camera.updateMatrixWorld();
    uniforms.eyeInCar.value.copy(camera.position).applyMatrix4(worldToCar);
    uniforms.clipToCar.value.multiplyMatrices(worldToCar,camera.matrixWorld).multiply(camera.projectionMatrixInverse);
    const offset=camera.position.clone().sub(center).reflect(normal);
    mirror.position.copy(center).add(offset);
    mirror.up.copy(camera.up).reflect(normal);
    mirror.lookAt(camera.getWorldDirection(new T.Vector3()).reflect(normal).add(mirror.position));
    mirror.fov=camera.fov; mirror.aspect=camera.aspect;
    mirror.near=camera.near; mirror.far=185; mirror.updateProjectionMatrix();
    mirror.updateMatrixWorld();
    mirrorVP.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    renderer.setRenderTarget(reflection);
    renderer.shadowMap.needsUpdate=true;
    renderer.render(scene,mirror);
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);

    current.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    uniforms.reprojection.value.copy(current).invert().premultiply(previous);
    uniforms.shutter.value=racing && rolling && !reduced.matches && speed>12 ? (boost ? .54 : .32) : 0;
    previous.copy(current);
    rolling=racing;
    renderer.setRenderTarget(bright);
    renderer.render(threshold,screenCamera);
    renderer.setRenderTarget(null);
    renderer.render(output,screenCamera);
  }
  return {draw,resize};
}
