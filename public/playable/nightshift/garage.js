const key='nightshift.garage.v1';
const $=id=>document.getElementById(id);
const paints={
  Solar:'#ffa509',Scarlet:'#e31c32',Glacier:'#e6eef6',Lagoon:'#00cbbd',
  Cobalt:'#245aff',Orchid:'#ac45ff',Graphite:'#303341',Acid:'#bbf318'
};
const parts={
  engine:['Engine','Acceleration',n=>(10+n*1.5)+' m/s²'],
  turbo:['Turbo','Top speed',n=>Math.round((58+n*3)*3.6)+' km/h'],
  nitro:['Nitro','Boost time',n=>(6+n*1.5)+' s']
};
const prices=[1000,1800,2800];
export function garage(physics,view,refresh){
  const profile={credits:3000,engine:0,turbo:0,nitro:0,paint:0,rims:0,kit:1};
  let damage=physics.newHandling().damage;
  try{
    const data=JSON.parse(localStorage.getItem(key));
    if(data){
      for(const k of Object.keys(profile)){
        const limit={credits:Number.MAX_SAFE_INTEGER,paint:7,rims:2,kit:2}[k]??3;
        if(Number.isSafeInteger(data[k]) && data[k]>=0 && data[k]<=limit) profile[k]=data[k];
      }
      if(['health','front','rear','left','right'].every(k=>Number.isFinite(data.damage?.[k]) && data.damage[k]>=0 && data.damage[k]<=125) && data.damage.health<=100)
        damage={...data.damage,ready:{}};
    }
  }catch{ $('storage').hidden=false }
  function save(){
    try{localStorage.setItem(key,JSON.stringify({...profile,damage}))}
    catch{ $('storage').hidden=false }
    draw();
  }
  const options={paint:Object.keys(paints),rims:['Factory','Bronze V','Ice mesh'],kit:['Clean','Street','GT Aero']};
  for(const [k,names] of Object.entries(options)){
    names.forEach((name,i)=>{
      const b=document.createElement('button');
      b.title=name;
      b.setAttribute('aria-label',name);
      if(k==='paint') b.style.background=paints[name];
      else b.textContent=name;
      b.onclick=()=>{profile[k]=i;save()};
      $(k).append(b);
    });
  }
  for(const [k,[name,label,stat]] of Object.entries(parts)){
    const b=document.createElement('button');
    b.innerHTML='<span>'+name+' <b></b><small></small></span><strong></strong>';
    b.onclick=()=>{
      const cost=prices[profile[k]];
      if(!cost || cost>profile.credits) return;
      profile.credits-=cost;
      profile[k]++;
      save();
    };
    $('parts').append(b);
    b.id=k+'Part';
  }
  function draw(){
    $('balance').textContent=profile.credits.toLocaleString('en-US')+' CR';
    $('repair').disabled=damage.health===100;
    $('repair').textContent=damage.health===100?'Fully repaired':'Repair free';
    $('integrity').textContent=Math.ceil(damage.health)+'%';
    $('integrity').style.color=damage.health<=40?'#ff526b':'#75ffcf';
    $('finish').textContent=options.paint[profile.paint];
    for(const k of Object.keys(options))
      Array.from($(k).children).forEach((b,i)=>b.setAttribute('aria-pressed',i===profile[k]));
    for(const [k,[,label,stat]] of Object.entries(parts)){
      const n=profile[k],cost=prices[n],b=$(k+'Part');
      b.querySelector('b').textContent='◆'.repeat(n)+'◇'.repeat(3-n);
      b.querySelector('small').textContent=label+' · '+stat(n)+(cost?' → '+stat(n+1):'');
      b.querySelector('strong').textContent=cost?'+ '+cost+' CR':'MAX';
      b.disabled=!cost || cost>profile.credits;
    }
    view.customize(Object.values(paints)[profile.paint],profile.rims,profile.kit);
    refresh(damage);
  }
  $('repair').onclick=()=>{damage=physics.newHandling().damage;save()};
  draw();
  return {
    profile,
    condition:()=>({...damage,ready:{}}),
    finish(d,place,finished,meters){
      damage={...d,ready:{}};
      const reward=finished?[0,2400,1800,1400,1000][place]:Math.floor(meters/100)*30;
      profile.credits+=reward;
      save();
      return reward;
    }
  };
}
