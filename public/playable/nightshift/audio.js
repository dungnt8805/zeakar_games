// Redline speeds in m/s. Separate downshift thresholds keep the gearbox
// from hunting when a tire crosses standing water near a shift point.
const redline=[15,25,36,49,64,87];
export function drivetrain(){
  return {gear:1,rpm:950,shift:0,load:0};
}

export function drive(d,dt,speed,brake,boost,handling){
  const slip=Math.abs(handling.slide);
  d.shift=Math.max(0,d.shift-dt);
  if(!d.shift){
    if(d.gear<6 && speed>=redline[d.gear-1]){d.gear++;d.shift=.13}
    else if(d.gear>1 && speed<redline[d.gear-2]*.76){d.gear--;d.shift=.115}
  }
  d.load=brake ? .05:boost?1:Math.min(1,.36+handling.shake*1.6+slip*.35);
  const clutch=Math.max(0,1-speed/6);
  const target=Math.min(7850,Math.max(950+clutch*d.load*1650,
    speed/redline[d.gear-1]*7550+slip*850+handling.water*330));
  d.rpm+=(target-d.rpm)*(1-Math.exp(-dt*(d.shift?27:16)));
}

// A full four-stroke cycle per waveform. Uneven firing strength in the two
// exhaust banks adds the lower orders under the dominant eight pulses.
function combustion(ctx,bank){
  const real=new Float32Array(81),imag=new Float32Array(81);
  const pulses=bank?[.14,1,.24,.87,.96,.23,.81,.18]:[1,.21,.93,.19,.15,.86,.18,.98];
  for(let n=1;n<real.length;n++){
    const rolloff=Math.exp(-n/25)*Math.min(1,n*.33);
    for(let k=0;k<8;k++){
      const phase=n*(k*Math.PI/4+.017*Math.sin(4*k+bank));
      real[n]+=rolloff*pulses[k]*Math.cos(phase);
      imag[n]+=rolloff*pulses[k]*Math.sin(phase);
    }
  }
  return ctx.createPeriodicWave(real,imag);
}

function noiseBuffer(ctx,rain){
  const rate=ctx.sampleRate;
  const buffer=ctx.createBuffer(2,rate*(rain?5:2),rate);
  for(let ch=0;ch<2;ch++){
    const data=buffer.getChannelData(ch);
    for(let i=0;i<data.length;i++) data[i]=(Math.random()*2-1)*(rain ? .095:1);
    if(!rain) continue;
    // Independently scattered, damped impacts on glass and bodywork.
    for(let k=0;k<1450;k++){
      const start=Math.floor(Math.random()*(data.length-rate*.035));
      const pitch=(1100+Math.random()*4700)*Math.PI*2/rate;
      let level=.04+.39*Math.random()**4;
      const decay=Math.exp(-1/(rate*(.001+Math.random()*.004)));
      for(let j=0;j<rate*.028;j++){
        data[start+j]+=level*(Math.sin(pitch*j)+Math.random()-.5);
        level*=decay;
      }
    }
  }
  return buffer;
}

export function createAudio(ctx,initialGear=1){
  const compressor=ctx.createDynamicsCompressor();
  compressor.threshold.value=-13;
  compressor.knee.value=9;
  compressor.ratio.value=5;
  compressor.attack.value=.004;
  compressor.release.value=.18;
  const output=ctx.createGain();
  output.gain.value=.74;
  compressor.connect(output).connect(ctx.destination);
  const noise=noiseBuffer(ctx,false),rain=noiseBuffer(ctx,true);
  const banks=[combustion(ctx,0),combustion(ctx,1)];
  const set=(param,value,t,tau=.04)=>param.setTargetAtTime(value,t,tau);

  function voice(src,type,hz,q,pan,level,t){
    const filter=ctx.createBiquadFilter();
    filter.type=type;
    filter.frequency.value=hz;
    filter.Q.value=q;
    const stereo=ctx.createStereoPanner();
    stereo.pan.value=pan;
    const gain=ctx.createGain();
    gain.gain.value=level;
    src.connect(filter).connect(stereo).connect(gain).connect(compressor);
    if(src.buffer) src.start(t,Math.random()*src.buffer.duration);
    else src.start(t);
    return {src,filter,pan:stereo.pan,gain:gain.gain};
  }
  function hiss(type,hz,q,pan,buf=noise){
    const src=ctx.createBufferSource();
    src.buffer=buf;
    src.loop=true;
    return voice(src,type,hz,q,pan,0,ctx.currentTime);
  }
  function tone(wave,hz,pan){
    const src=ctx.createOscillator();
    if(typeof wave==='string') src.type=wave;
    else src.setPeriodicWave(wave);
    src.frequency.value=hz;
    return voice(src,'lowpass',2900,-3,pan,0,ctx.currentTime);
  }

  // A filtered noise burst or a pitched transient with a short attack.
  function burst(t,duration,from,to,level,pan=0,pitched=false,q=.85){
    const src=pitched?ctx.createOscillator():ctx.createBufferSource();
    if(!pitched){src.buffer=noise;src.loop=true}
    const v=voice(src,pitched?'lowpass':'bandpass',pitched?4200:from,q,pan,0,t);
    const pitch=pitched?src.frequency:v.filter.frequency;
    pitch.setValueAtTime(from,t);
    pitch.exponentialRampToValueAtTime(to,t+duration);
    v.gain.setValueAtTime(0,t);
    v.gain.linearRampToValueAtTime(level,t+.006);
    v.gain.exponentialRampToValueAtTime(.0001,t+duration);
    src.stop(t+duration+.01);
  }

  const exhaust=banks.map((wave,i)=>tone(wave,9,i ? .23:-.23));
  const rumble=tone('sine',70,0);
  const intake=hiss('bandpass',250,1.4,0);
  const road=hiss('lowpass',850,-4,0);
  const drops=hiss('lowpass',6400,-4,0,rain);
  const spray=hiss('bandpass',3100,.67,0);
  const scrub=hiss('bandpass',1150,3,0);
  const squeal=hiss('bandpass',1420,28,0);
  const rubber=tone('triangle',980,0);
  const air=hiss('bandpass',900,.64,0);
  const turbine=tone('sine',620,0);
  const rotor=hiss('lowpass',280,-4,0);
  const siren=tone('sine',740,0);
  let lastGear=initialGear,boosting=false,wet=false,lastContact,lastRail=-1;

  function update({speed,boost,handling,drive:d,unit,air:heli,distance,lateral},t=ctx.currentTime){
    const {slide,water,contact}=handling;
    set(rotor.gain,heli ? .52 : 0,t,.2);
    set(rotor.filter.frequency,265+140*Math.sin(t*74),t,.009);
    if(heli) set(rotor.pan,heli.x/16,t);
    const proximity=unit?Math.max(0,1-Math.abs(unit.z-distance)/90):0;
    set(siren.gain,.053*proximity,t,.16);
    if(unit){
      set(siren.pan,Math.max(-.84,Math.min(.84,(unit.x-lateral)*.15)),t);
      set(siren.src.frequency,835+272*Math.sin(5.8*t),t,.025);
    }
    const pace=Math.min(1,speed/82);
    const slip=Math.abs(slide);
    if(lastGear!==d.gear){
      const up=d.gear>lastGear;
      burst(t,.105,up?2450:1500,420,.32);
      burst(t+.028,.155,up?132:91,up?48:172,.21,0,true);
      burst(t+.071,.1,480,110,.24);
      lastGear=d.gear;
    }
    const cut=d.shift>.048 ? .24:1;
    const cycle=d.rpm/120;
    exhaust.forEach(({src,gain,filter},i)=>{
      set(src.frequency,cycle*(1+i*.00017+.0019*Math.sin(29*t)+.001*Math.sin(71*t)),t,.024);
      set(filter.frequency,390+d.rpm*(.09+.16*d.load),t);
      set(gain,(.195+.185*d.load)*cut,t,.015);
    });
    set(rumble.src.frequency,cycle*2,t,.025);
    set(rumble.gain,Math.min(1,d.rpm/2100)*.095*cut,t);
    set(intake.filter.frequency,100+cycle*9,t);
    set(intake.gain,(.1+.25*d.load)*cut,t);
    set(road.filter.frequency,480+pace*1550,t);
    set(road.gain,pace*.19,t);
    set(drops.gain,.68+.15*pace,t,.15);
    set(spray.gain,.05*pace+.35*water,t,.025);
    if(!wet && water>.25) burst(t,.36,4400,440,.28);
    wet=water>.2;
    const skid=slip*Math.min(1,speed/19)*(1-.38*water);
    set(scrub.gain,.54*skid,t);
    set(squeal.gain,.7*skid,t);
    set(rubber.src.frequency,720+37*Math.sin(33*t)+19*Math.sin(51*t)+pace*360+slip*190,t,.01);
    set(rubber.gain,.089*skid*(.85+.15*Math.sin(81*t)),t,.022);
    set(rubber.pan,-slide*.4,t);
    set(scrub.pan,-slide*.53,t);
    set(squeal.pan,-slide*.36,t);
    set(squeal.filter.frequency,830+520*pace+240*slip+52*Math.sin(39*t),t,.013);

    if(boost!==boosting){
      if(boost){
        burst(t,.37,180,3200,.63);
        burst(t,.28,125,42,.27,0,true);
      }else burst(t,.38,5200,640,.41);
      boosting=boost;
    }
    set(air.gain,boost ? .32:0,t,.065);
    set(air.filter.frequency,850+pace*1550,t);
    set(turbine.src.frequency,boost?950+pace*670:510,t,.18);
    set(turbine.gain,boost ? .029:0,t,.08);

    if(contact && contact!==lastContact){
      const {side,rail,speed:impactSpeed}=contact;
      const pan=side*.72,force=Math.min(1,impactSpeed/52);
      if(!rail || t-lastRail>.22){
        burst(t,.32,158,39,.62*force,pan,true);
        burst(t,.43,rail?1500:680,105,1.22*force,pan);
        burst(t+.024,.21,3950,790,.52*force,pan);
      }
      if(rail){
        burst(t,.18,2350+Math.random()*850,910,.62*force,pan,false,4);
        lastRail=t;
      }else{
        for(let i=0;i<4;i++) burst(t+.05+i*.042,.11,3500-i*540,390,.26*force,pan);
      }
    }
    lastContact=contact;
  }
  return {update,output,ctx};
}
