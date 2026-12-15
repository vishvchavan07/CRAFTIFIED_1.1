// Analytic critically damped spring. Time is in seconds, rate in radians/s.
// Carry the velocity through changes in target, including direction reversals.
export function damp(velocity,axis,value,goal,seconds,rate){
  const displacement=value-goal;
  const impulse=velocity[axis]+rate*displacement;
  const decay=Math.exp(-rate*seconds);
  velocity[axis]=(velocity[axis]-rate*seconds*impulse)*decay;
  return goal+(displacement+seconds*impulse)*decay;
}

// Each stop is centred at i + 0.32. The caption and lens share the same
// continuous track. Zero endpoint speeds allow clean stops and reversals.
export function streetPosition(position,count){
  const x=Math.max(0,Math.min(count-1,position-.32));
  const stop=Math.floor(x),t=x-stop;
  return stop+t*t*(3-2*t);
}

// Leave time for viewing at each end. Zero speed and acceleration at
// the join keep a slow pan from jolting when autoplay advances.
export function galleryPosition(position,count){
  const x=Math.max(0,Math.min(count-1,position-.32));
  const bay=Math.floor(x);
  const t=Math.max(0,Math.min(1,(x-bay-.19)/.62));
  return bay+t*t*t*(10+t*(6*t-15));
}
