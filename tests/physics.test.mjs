import {test} from 'node:test';
import assert from 'node:assert/strict';
import {damp} from '../assets/js/damping.js';
import {streetWeather} from '../assets/js/street-weather.js';
import {Scene} from '../assets/vendor/three/three.module.min.js';

test('Critical damping preserves velocity through reversals across refresh rates',()=>{
  const run=hz=>{
    let value=0;
    const velocity={x:0};
    for(const goal of [1,-1,0]){
      for(let frame=0;frame<hz/10;frame++)value=damp(velocity,'x',value,goal,1/hz,16);
    }
    return [value,velocity.x];
  };
  const reference=run(30);
  for(const hz of [60,90,120])run(hz).forEach((x,i)=>assert(Math.abs(x-reference[i])<1e-10));
});

test('Street precipitation stays bounded, settles and stops for reduced motion',()=>{
  for(const compact of [true,false]){
    const scene=new Scene();
    const weather=streetWeather(scene,obj=>obj,compact);
    for(const mode of ['rain','snow']){
      assert(weather(mode,.016,0,true));
      for(let i=0;i<60;i++){
        weather(mode,1/60,i/20,false);
        for(const {geometry,visible} of scene.children){
          if(!visible)continue;
          const points=geometry.attributes.position;
          const n=geometry.drawRange.count;
          assert(n===Infinity||n<=points.count);
          assert(points.array.every(Number.isFinite));
        }
      }
      for(let i=0;i<260;i++)weather(mode,1/60,3,false);
      assert(!scene.children.some(o=>o.visible));
      assert(weather(mode,1/60,4,false));
      weather(mode,0,4,false);
      assert(!scene.children.some(o=>o.visible));
    }
  }
});

import {paperFlight} from '../assets/js/paper-flight.js';
test('Paper scraps rise, reach one apex and fall before redirection',()=>{
  for(const seed of [0,.25,.5,.75,1]){
    const {frames,duration}=paperFlight(320,568,()=>seed);
    const heights=frames.map(f=>Number(f.transform.split(',')[1].replace('px','')));
    const apex=heights.indexOf(Math.min(...heights));
    assert(apex>0 && apex<heights.length-1);
    for(let i=1;i<heights.length;i++)assert(i<=apex?heights[i]<heights[i-1]:heights[i]>heights[i-1]);
    assert(duration<1500 && frames.at(-1).opacity===0);
  }
});

test('Street dolly stays on track and centres the correct shop in both directions',async()=>{
  const {streetPosition}=await import('../assets/js/damping.js');
  assert.equal(streetPosition(0,11),0);
  assert.equal(streetPosition(11,11),10);
  for(let i=0;i<11;i++){
    const stop=i+.32;
    assert.equal(streetPosition(stop,11),i);
    const before=streetPosition(stop-.001,11),after=streetPosition(stop+.001,11);
    assert(before<=i && after>=i && after-before<.00001);
    if(i<10)assert(Math.abs(streetPosition(stop+.5,11)-i-.5)<1e-8);
  }
});

import {
  canopyRoofHeightAtZ,
  dragLimitedFall,
  stepHangingSign,
  stepPropBody,
  stepSphericalPendulum,
  stepVerletCloth
} from '../assets/js/street-physics.js';

test('Verlet 2-row awning cloth conserves rod lengths and settles cleanly without wind',()=>{
  const nodes=Array.from({length:12},(_,i)=>({
    len:.18,phase:0,y1:-.09,py1:-.09,z1:0,pz1:0,y2:-.18,py2:-.18,z2:0,pz2:0
  }));
  for(let f=0;f<20;f++)stepVerletCloth(nodes,1.5,f/60,1,1/60);
  for(const n of nodes){
    const d1=Math.hypot(n.y1,n.z1), d2=Math.hypot(n.y2-n.y1,n.z2-n.z1);
    assert(Math.abs(d1-n.len*.5)<0.004 && Math.abs(d2-n.len*.5)<0.004);
    assert(Math.abs(n.z2)<=n.len*.68+1e-6);
  }
  for(let f=0;f<300;f++)stepVerletCloth(nodes,0,f/60,0,1/60);
  assert.equal(stepVerletCloth(nodes,0,0,0,1/60),false);
});

test('Spherical pendulum sways in 2 axes, respects wall clamp, and damps to rest',()=>{
  const p={length:2.2,angle:0,speed:0,tilt:0,tiltSpeed:0};
  for(let f=0;f<30;f++)stepSphericalPendulum(p,2.0,1.2,1/60);
  assert(Math.abs(p.angle)>0.01 && Math.abs(p.tilt)>0.002);
  const limit=Math.asin(.34/p.length);
  assert(Math.abs(p.angle)<=limit+1e-6);
  for(let f=0;f<400;f++)stepSphericalPendulum(p,0,0,1/60);
  assert.equal(stepSphericalPendulum(p,0,0,1/60),false);
  assert.equal(p.angle,0);
});

test('Quadratic-drag rain approaches terminal velocity and detects canopy roof occlusion',()=>{
  const slow=dragLimitedFall(8.4,.25,6.5);
  const terminal=dragLimitedFall(8.4,12,6.5);
  assert(slow.speed>0 && slow.speed<6.5);
  assert(Math.abs(terminal.speed-6.5)<1e-3);
  assert(canopyRoofHeightAtZ(.9)>3.8 && canopyRoofHeightAtZ(3.0)===-1);
});

test('Hanging twin-chain signboard oscillates within physical bounds and settles cleanly',()=>{
  const sign={length:.34,pitch:0,pitchVel:0,roll:0,rollVel:0};
  for(let f=0;f<24;f++)stepHangingSign(sign,1.8,1.5,1/60);
  assert(Math.abs(sign.pitch)>0.01 && Math.abs(sign.roll)>0.005);
  assert(Math.abs(sign.pitch)<=0.42+1e-6 && Math.abs(sign.roll)<=0.24+1e-6);
  for(let f=0;f<420;f++)stepHangingSign(sign,0,0,1/60);
  assert.equal(stepHangingSign(sign,0,0,1/60),false);
  assert.equal(sign.pitch,0);
});

test('Rigid-body desk props bounce with restitution and rest accurately on table plane',()=>{
  const b={restZ:10,x:0,y:0,z:24,vx:6,vy:-4,vz:0};
  let bounced=false;
  for(let f=0;f<240;f++){
    stepPropBody(b,420,.26,.75,1/60);
    if(b.vz>0)bounced=true;
    assert(b.z>=b.restZ-1e-6);
  }
  assert(bounced);
  assert.equal(stepPropBody(b,420,.26,.75,1/60),false);
  assert.equal(b.z,b.restZ);
});

test('Gallery track centres each work and reverses smoothly at the same caption boundary',async()=>{
  const {galleryPosition}=await import('../assets/js/damping.js');
  for(const count of [1,5,18]){
    let previous=0;
    for(let i=0;i<=count*1000;i++){
      const x=galleryPosition(i/1000,count);
      assert(x>=previous && x<=count-1 && x-previous<.0031);
      previous=x;
    }
    for(let i=0;i<count;i++){
      assert.equal(galleryPosition(i+.32,count),i);
      if(i<count-1){
        assert.equal(Math.round(galleryPosition(i+.81,count)),i);
        assert.equal(Math.round(galleryPosition(i+.83,count)),i+1);
      }
    }
  }
});
