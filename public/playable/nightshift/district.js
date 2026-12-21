import * as T from './vendor/three.module.min.js';

// All signs and rooftops use the same section batches as the bridge furniture.
export function district(block,buildings,steel,concrete,length,texture){
  const neon=color=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(3.4)});
  const aqua=neon(0x27cdff),rose=neon(0xff184e),amber=neon(0xff9c38);
  const signs=['APEX','NOVA','PORT 01','SOLAR'].map((name,i)=>{
    const map=texture(512,192,c=>{
      c.fillStyle='#080e23';c.fillRect(0,0,512,192);
      c.fillStyle=['#18ceff','#fe2166','#ffa026','#ad85ff'][i];
      for(let x=25;x<110;x+=32){
        c.beginPath();c.moveTo(x,126);c.lineTo(x+40,50);
        c.lineTo(x+61,50);c.lineTo(x+21,126);c.fill();
      }
      c.fillRect(0,180,512,7);
      c.font='italic 900 84px Arial';c.fillText(name,165,121,325);
      c.fillStyle='#dee8ff';c.font='bold 20px Arial';
      c.fillText(['MOTOR CLUB','CITY RADIO','HARBOR DISTRICT','POWER SYSTEMS'][i],170,154);
    });
    return new T.MeshBasicMaterial({map,color:new T.Color(2.8,2.8,2.8)});
  });
  for(const side of [-1,1]){
    for(let s=0;s<length+275;s+=32){
      const n=s/32+(side===1?3:0);
      const color=[aqua,rose,amber][n%3];
      // Waterfront retail podiums, narrow towers with setbacks and rooftop equipment.
      const x=side*(41+7*Math.sin(n*4)),base=6+n%4;
      block(s,x,-11,29,9,32,steel);
      block(s,x,base/2-7,22,base,29,buildings[n%3]);
      block(s,x,base-7,23,.54,30,steel);
      block(s,x-side*11.56,base-7,.1,.16,29,color);
      if(n%4!==0){
        const h=13+((n*29)%44),y=base-7;
        block(s,x,y+h*.5,16,h,22,buildings[(n+1)%3]);
        block(s,x,y+h+.3,16.6,.6,22.6,steel);
        block(s,x,y+h+2.3,10,4,14,concrete);
        block(s,x,y+h+4.4,10.3,.28,14.3,color);
        for(const sign of [-1,1]){
          block(s+sign*10.8,x-side*8.06,y+h*.5,.16,h,.22,steel);
          if(n%3===1) block(s+sign*10.8,x-side*8.18,y+h*.5,.13,h,.13,color);
        }
        if(n%2===1){
          block(s-11.15,x,y+6,13,4.9,.21,signs[Math.floor(n/2)%4]);
          block(s,x,y+h+8,.21,9,.21,steel);
          block(s,x,y+h+12.6,.42,.42,.42,rose);
        }
      }
      for(let j=0;j<4;j++){
        block(s+j*8,side*24,-7,.19,9,.19,steel);
        block(s+j*8,side*24,-2.45,.45,.28,.45,amber);
      }
      // A lower transit viaduct parallel to the race deck.
      block(s,side*24,-5,7,1.2,36,concrete);
      block(s,side*20.47,-4.6,.14,.2,36,aqua);
      block(s,side*24,-10,2,10,2,steel);
    }
    for(let s=36;s<length;s+=96){
      const x=side*8.2;
      block(s,x,2.55,.2,5.1,.2,steel);
      block(s,x,4.3,1.75,2.75,.24,steel);
      for(let j=0;j<3;j++){
        block(s-.16,x-.21*side,3.45+j*.8,.69,.17,.12,amber,side*.65);
        block(s-.16,x+.21*side,3.45+j*.8,.69,.17,.12,amber,-side*.65);
      }
    }
  }
}
