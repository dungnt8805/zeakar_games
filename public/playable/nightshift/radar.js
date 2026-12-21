// A heading-up strip map. Longitudinal distances are compressed relative to
// lane spacing so cars travelling side-by-side remain distinguishable.
export function drawRadar(canvas,field,distance,lateral,curve){
  const c=canvas.getContext('2d');
  c.setTransform(2,0,0,2,0,0);
  c.clearRect(0,0,156,176);
  const origin=112,scale=.49;
  const bend=z=>Math.tanh(curve(distance+z*.43)*z*.62)*36;
  const coords=(x,z)=>[78+bend(z-distance)+x*5.1,origin-(z-distance)*scale];
  function stripe(offset,width,color){
    c.beginPath();
    for(let d=-135;d<250;d+=4) c.lineTo(...coords(offset,distance+d));
    c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  stripe(0,69,'#688ba5');stripe(0,65,'#182943');
  c.setLineDash([4,5]);
  for(const x of [-3,0,3]) stripe(x,1,'#56708b');
  c.setLineDash([]);
  const {chase}=field;
  for(const site of chase.sites){
    if(!site.deployed || site.passed) continue;
    const [x,y]=coords(3.2*site.side,site.z);
    c.fillStyle=site.spikes?'#ffb22e':'#ff3958';c.fillRect(x-16,y-3,32,6);
  }
  for(const car of field.cars){
    if(!car.active) continue;
    const [x,y]=coords(car.x,car.z);
    if(car.kind==='police'){
      const top=Math.min(162,Math.max(6,y-5));
      c.fillStyle='#fff';c.fillRect(x-6,top-1,12,12);
      c.fillStyle='#ff2147';c.fillRect(x-5,top,5,10);
      c.fillStyle='#007cff';c.fillRect(x,top,5,10);
    }else{
      c.fillStyle=car.kind==='traffic'?'#94a6b8':car.color;
      c.fillRect(x-2.5,y-4,5,8);
    }
  }
  if(chase.air){
    const [x,y]=coords(chase.air.x,chase.air.z);
    c.save();c.translate(x,y);
    c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(0,0,8,0,Math.PI*2);c.stroke();
    c.fillStyle='#f25';c.fillRect(-10,-1.5,20,3);c.fillRect(-1.5,-10,3,20);c.restore();
  }
  const [x,y]=coords(lateral,distance);
  c.beginPath();c.moveTo(x,y-10);c.lineTo(x+7,y+7);c.lineTo(x,y+4);c.lineTo(x-7,y+7);c.closePath();
  c.strokeStyle='#101226';c.lineWidth=3;c.stroke();c.fillStyle='#ffcf31';c.fill();
}
