// Puddles share one road-space definition between the renderer and the tires.
// x = lateral position, y = distance along the course, z/w = half extents.
export const puddles=Array.from({length:55},(_,i)=>[
  [-2.3,2.6,-4.2,3.9,-.6,1.5,-3.4,4.3,0][i%9],
  12+i*44+5*Math.sin(i*1.57),
  1.5+.85*Math.cos(i*2.7)**2,
  3.3+1.7*Math.sin(i*2.1)**2
]);

export function waterDepth(x,s){
  const pool=puddles[Math.round((s-12)/44)];
  if(!pool) return 0;
  const dx=(x-pool[0])/pool[2],dz=(s-pool[1])/pool[3];
  const r=dx*dx+dz*dz+.09*Math.sin(4*x+2*s)+.06*Math.cos(7*x-3*s);
  return Math.min(1,Math.max(0,(1-r)*3));
}

export const surfaceWater=`
  float pool=0.;
  for(int i=0;i<4;i++){
    vec2 q=(roadCoord-basins[i].xy)/basins[i].zw;
    pool=max(pool,1.-smoothstep(.67,1.,dot(q,q)+.09*sin(4.*roadCoord.x+2.*roadCoord.y)
      +.06*cos(7.*roadCoord.x-3.*roadCoord.y)));
  }
`;

// Integrate light scattered by the rain in vehicle coordinates. The depth
// texture cuts the path off at the first opaque surface, including other cars.
export const beamsGLSL=`
  float inBeam(vec3 p){
    float z=-p.z-2.09;
    vec2 d=vec2(abs(p.x)-.72-.047*z,p.y-.66+.096*z);
    vec2 q=d/(vec2(.15,.095)+max(z,0.)*vec2(.18,.127));
    float profile=max(0.,1.-dot(q,q));
    return profile*profile*smoothstep(0.,.4,z)*(1.-smoothstep(9.,24.,z));
  }
`;
export const scatterGLSL=`
  uniform mat4 clipToCar;
  uniform vec3 eyeInCar;
  uniform float stormTime;
  ${beamsGLSL}
  vec3 lightShafts(vec2 uv,float depth){
    vec4 point=clipToCar*vec4(vec3(uv,depth)*2.-1.,1.);
    vec3 ray=point.xyz/point.w-eyeInCar;
    if(ray.z>=-eyeInCar.z-2.09) return vec3(0.);
    float start=-(eyeInCar.z+2.09)/ray.z;
    float stop=min(1.,-(eyeInCar.z+26.)/ray.z);
    float stepSize=(stop-start)/12.;
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    float density=0.;
    for(int i=0;i<12;i++){
      vec3 p=eyeInCar+ray*(start+(float(i)+jitter)*stepSize);
      float mist=.89+.11*sin(p.x*3.+p.z*1.6+stormTime*5.);
      density+=mist*inBeam(p)/(1.+.08*p.z*p.z);
    }
    return vec3(.12,.21,.34)*density*stepSize*length(ray);
  }
`;

// Lens coordinates use the shorter viewport dimension so the droplets keep
// their shape in both orientations. Larger beads slide and leave small trails.
export const lensGLSL=`
  uniform float lensTime,film;
  vec3 bead(vec2 p,float scale,float seed){
    vec2 grid=p*scale;
    vec2 id=floor(grid);
    vec3 hash=fract((vec3(id.x,id.y,id.x+id.y*1.79)+seed)*vec3(.1031,.1030,.0973));
    hash+=dot(hash,hash.yzx+33.33);
    vec3 n=fract((hash.xxy+hash.yzz)*hash.zyx);
    float t=lensTime*(.13+.19*n.z)+n.y;
    float age=fract(t);
    float alive=smoothstep(.0,.07,age)*(1.-smoothstep(.76,1.,age));
    float large=smoothstep(.63,.98,n.z);
    float slide=large*smoothstep(.28,.95,age);
    vec2 q=fract(grid)-.5-(n.xy-.5)*.47;
    q.y+=.37*slide-.16*large;
    q.x+=sin(t*13.+n.x*30.)*.026*slide;
    q.y*=1.-.32*slide;
    q.x*=.94+q.y*(1.15+slide)+.14*n.y;
    float radius=(.033+.089*n.z*n.z)*alive;
    float trail=slide*smoothstep(.0,.12,q.y)*(1.-smoothstep(.12,.32,q.y));
    q.x*=1.+trail*2.;
    float r=length(q)/max(.0001,radius);
    float fade=(1.-smoothstep(.76,1.,r))*alive*step(.36,n.x);
    return vec3(q/max(.001,radius)*fade,fade);
  }
  vec3 lens(vec2 uv){
    vec2 p=(uv-.5)*max(pixel.x,pixel.y)/pixel;
    if(film==0.) return vec3(0.);
  float margin=smoothstep(.17,.43,length(p*vec2(1.,1.3)));
    vec3 a=bead(p,8.3,17.)+.62*bead(p,21.,32.)+.33*bead(p,39.,52.);
    return a*margin*film;
  }
`;
