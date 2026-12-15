// Integrate linear air resistance and gravity in CSS pixels. Sample the exact
// solution once, so the compositor can run the burst without a JS frame loop.
export function paperFlight(width,height,random=Math.random){
  const drag=1.65+random()*.9;
  const scale=Math.min(1,height/600);
  const speed=(650+random()*310)*scale;
  const gravity=1450*scale;
  const vx=(random()*2-1)*Math.min(420,width*.72);
  const spin=(random()<.5?-1:1)*(4+random()*5);
  const phase=random()*Math.PI*2;
  const duration=1100+random()*230;
  const frames=[];
  for(let i=0;i<=40;i++){
    const u=i/40,t=duration*u/1000;
    const travel=(1-Math.exp(-drag*t))/drag;
    const x=vx*travel+8*Math.sin(phase+t*9)*u;
    const y=gravity/drag*(t-travel)-speed*travel;
    const angle=spin*travel*2;
    frames.push({
      transform:'translate3d('+x+'px,'+y+'px,0) rotateZ('+angle+'rad) rotateX('+(phase+1.6*angle)+'rad)',
      opacity:Math.min(1,(1-u)*4)
    });
  }
  return {frames,duration};
}
