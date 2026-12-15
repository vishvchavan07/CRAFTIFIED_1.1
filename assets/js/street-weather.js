// World-space precipitation with quadratic air-drag terminal velocity, wind shear,
// canopy occlusion splashes, and fluttering snowflake aerodynamics.
// Three draw calls at most, with fixed buffers owned by the street renderer.
import * as T from '../vendor/three/three.module.min.js';
import {canopyRoofHeightAtZ,dragLimitedFall} from './street-physics.js';

export function streetWeather(scene,keep,compact){
  const count=compact?124:252;
  const drops=Array.from({length:count},(_,i)=>({
    x:(i*.618034%1)*18-9,
    z:i%8===0 ? 1.66+(i*.013%0.04) : 1.25+(i*.414214%1)*5.4,
    awningDrip:i%8===0,
    mist:i%10===0,
    phase:i*.754878%1,
    speed:.82+(i*.369%1)*.34,
    vTerm:i%8===0 ? 4.4 : 6.2+(i*.293%1)*2.6,
    flutterPhase:(i*1.913)%6.283
  }));
  function batch(Type,mat,n){
    const geometry=keep(new T.BufferGeometry());
    geometry.setAttribute('position',new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage));
    const obj=new Type(geometry,keep(mat));
    obj.frustumCulled=false;
    obj.visible=false;
    scene.add(obj);
    return obj;
  }
  const clear={transparent:true,depthWrite:false};
  const rain=batch(T.LineSegments,new T.LineBasicMaterial({...clear,color:0xdceeff}),count*2);
  const rings=batch(T.LineSegments,new T.LineBasicMaterial({...clear,color:0xb9dbff}),count*16);
  const snow=batch(T.Points,new T.PointsMaterial({...clear,color:0xfffcf7,size:.064}),count);
  let time=0,life=0,lastX,lastCamSpeed=0;
  return function update(mode,dt,cameraX,restart,altitude=0){
    const wet=mode==='rain',cold=mode==='snow';
    const dxCamera=lastX===undefined?0:(cameraX-lastX);
    if(restart || Math.abs(dxCamera)>.001)life=4;
    const targetWind=dt?T.MathUtils.clamp(-dxCamera/dt*.18,-1.35,1.35):0;
    lastCamSpeed=T.MathUtils.lerp(lastCamSpeed,targetWind,dt?Math.min(1,dt*6):1);
    lastX=cameraX;
    life=dt && (wet||cold)?Math.max(0,life-dt):0;
    rain.visible=rings.visible=wet && life>0;
    snow.visible=cold && life>0;
    if(!life)return;
    time+=dt;
    for(const effect of [rain,snow,rings]){
      effect.scale.set(1+altitude*3,1+altitude,1+altitude*4);
      effect.position.set(-cameraX*altitude*3,0,-altitude*16);
    }
    snow.material.size=.064+.11*altitude;
    const fade=Math.min(1,life/.7);
    rain.material.opacity=.38*fade;
    rings.material.opacity=.44*fade;
    snow.material.opacity=.88*fade;
    const streaks=rain.geometry.attributes.position;
    const impacts=rings.geometry.attributes.position;
    const flakes=snow.geometry.attributes.position;
    let vertices=0,segments=0;
    const windShear=-.75+lastCamSpeed+.22*Math.sin(time*1.3);
    const shutterDt=.022;
    for(const d of drops){
      const cycle=time*d.speed*(wet?.94:.135)+d.phase;
      const t=cycle%1;
      // Wrap around visible bays cleanly so drops live in street world space.
      const centre=d.x+18*Math.round((cameraX-d.x)/18);
      const xBase=centre+(Math.floor(cycle)%5-2)*.32;
      if(cold){
        const cornerEddy=d.z<2.2 ? .22*Math.cos(time*3.4+d.x) : 0;
        const lift=Math.sin(time*2.6*d.speed+d.flutterPhase);
        const drift=.32*lift+.14*Math.sin(time*5.1+d.z)+cornerEddy+.65*t+.45*lastCamSpeed*t;
        const vy=8*(1-t)+.12*Math.cos(time*2.6+d.flutterPhase);
        flakes.setXYZ(vertices++,xBase+drift,Math.max(.02,vy),d.z);
      }else{
        const yTop=d.awningDrip ? 3.66 : 8.4;
        const groundY=!d.awningDrip && d.z<1.72 && Math.abs(((xBase%5.5)+5.5)%5.5-2.75)<2.0 ? canopyRoofHeightAtZ(d.z) : -1;
        const impactY=groundY>0?groundY:.012;
        const fallDuration=1.05/d.speed;
        const tDrop=t*fallDuration;
        if(t<.78){
          const fallT=tDrop/.78;
          const {y,speed}=dragLimitedFall(yTop,fallT*.72,d.vTerm);
          if(y<=impactY){
            const age=Math.min(1,(impactY-y)/1.4);
            const radius=.018+.14*age;
            const arc=(1-age)*Math.PI/4;
            const xSplash=xBase+windShear*(fallT/fallDuration);
            for(let j=0;j<8;j++){
              const a=j*Math.PI/4;
              const p=segments++;
              impacts.setXYZ(p*2,xSplash+Math.cos(a)*radius,impactY,d.z+Math.sin(a)*radius);
              impacts.setXYZ(p*2+1,xSplash+Math.cos(a+arc)*radius,impactY,d.z+Math.sin(a+arc)*radius);
            }
          }else{
            const vx=windShear*d.speed;
            const x=xBase+vx*(fallT/fallDuration);
            streaks.setXYZ(vertices++,x,y,d.z);
            streaks.setXYZ(vertices++,x-vx*shutterDt,y+speed*shutterDt,d.z);
          }
        }else{
          const age=(t-.78)/.22;
          const radius=.018+.16*age;
          const arc=(1-age)*Math.PI/4;
          const xSplash=xBase+windShear*.78;
          if(d.mist && impactY<0.1){
            const bounceY=.02+.26*age*(1-age)*4;
            streaks.setXYZ(vertices++,xSplash+.06*age,bounceY,d.z);
            streaks.setXYZ(vertices++,xSplash+.08*age,bounceY+.035,d.z);
          }
          for(let j=0;j<8;j++){
            const a=j*Math.PI/4;
            const p=segments++;
            impacts.setXYZ(p*2,xSplash+Math.cos(a)*radius,impactY,d.z+Math.sin(a)*radius);
            impacts.setXYZ(p*2+1,xSplash+Math.cos(a+arc)*radius,impactY,d.z+Math.sin(a+arc)*radius);
          }
        }
      }
    }
    if(wet){
      rain.geometry.setDrawRange(0,vertices);
      rings.geometry.setDrawRange(0,segments*2);
      impacts.needsUpdate=streaks.needsUpdate=true;
    }else flakes.needsUpdate=true;
    return true;
  };
}
