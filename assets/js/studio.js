// Three bays travel with the camera. Only the active work and its neighbours have GPU textures.
import * as T from '../vendor/three/three.module.min.js';

import {fitMaterials,glazing} from './quarter-materials.js';
import {miniature} from './miniature.js';
import {galleryMaterials} from './gallery-materials.js';
import {damp,galleryPosition,streetPosition} from './damping.js';
import {streetMaterials} from './street-materials.js';
import {streetWeather} from './street-weather.js';
import {brushedMetalMaps,ceramicGlazeMaps,miniatureBrickMaps,wovenCanvasMaps} from './pbr-maps.js';
import {stepHangingSign,stepSphericalPendulum,stepVerletCloth} from './street-physics.js';
import {
  buildShopInterior,
  createBeveledBoxGeometry,
  createSkyDome,
  createVolumetricCone,
  enhanceArchFrost,
  enhanceFloorWeatherShader
} from './real-world.js';
import {createHdrEnvironment} from './real-world-fx.js';

const studioCanvasCache=new Map();

export function createStudio(canvas, slides, kind, invalidate, unavailable){
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'default'});
  if(!gl)throw new Error('WebGL 2 unavailable');
  const web=new T.WebGLRenderer({canvas,context:gl,antialias:true});
  web.toneMapping=T.ACESFilmicToneMapping;
  web.toneMappingExposure=1.04;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(40,1,.1,65);
  const outside=kind==='street', count=slides.length, spacing=outside?5.5:6.4;
  const gallery=kind==='story'||kind==='gallery';
  const cache=new Set(), paints=new Map(), textures=new Map();
  let disposed=false, width=0,height=0,night=false;
  const keep=obj=>{cache.add(obj);return obj;};
  const paint=(color,metalness=0)=>{
    const key=color+':'+metalness;
    if(!paints.has(key))paints.set(key,keep(new T.MeshStandardMaterial({color,metalness,roughness:metalness?.32:.8})));
    return paints.get(key);
  };
  const flat=color=>keep(new T.MeshBasicMaterial({color}));
  const group=(parent,x=0,y=0,z=0)=>{
    const g=new T.Group();
    g.position.set(x,y,z);parent.add(g);return g;
  };
  function mesh(parent,geo,material,x,y,z){
    const obj=new T.Mesh(keep(geo),material.isMaterial?material:paint(material));
    obj.position.set(x,y,z);
    parent.add(obj);
    return obj;
  }
  const flatCube=keep(new T.BoxGeometry()), cube=keep(createBeveledBoxGeometry(.032)), plane=keep(new T.PlaneGeometry());
  function box(parent,x,y,z,w,h,d,mat,flat=false){
    const obj=mesh(parent,flat?flatCube:cube,mat,x,y,z);
    obj.scale.set(w,h,d);
    return obj;
  }
  function cylinder(parent,x,y,z,rt,rb,h,mat,n=32){
    return mesh(parent,new T.CylinderGeometry(rt,rb,h,n),mat,x,y,z);
  }
  const brassTex=brushedMetalMaps(keep,42,2);
  const brass=keep(new T.MeshStandardMaterial({
    color:0xdfae69,metalness:.88,roughness:.31,
    normalMap:brassTex.normalMap,roughnessMap:brassTex.roughMap,normalScale:new T.Vector2(.28,.28)
  }));
  const canvasWeave=wovenCanvasMaps(keep,8);
  const weatherUniforms={uWetness:{value:0},uFrost:{value:0},uTime:{value:0}};
  const ink=paint(0x381b2d), stone=paint(0xf2dbc3);
  const plaster=paint(0xe6af9a), recess=paint(0xa25a64), floor=paint(0xe3bda3);
  enhanceFloorWeatherShader(floor,weatherUniforms,outside);
  if(outside){
    enhanceArchFrost(stone,weatherUniforms);
    enhanceArchFrost(plaster,weatherUniforms);
  }
  const skyDome=outside?createSkyDome(keep):null;
  if(skyDome)scene.add(skyDome.mesh);
  const lamp=flat(0xffe7a9);
  const fill=new T.HemisphereLight(0xfff3ed,0xb88e95,1.8);
  const key=new T.DirectionalLight(0xffedd6,2.2);
  key.position.set(-4,7,5);
  scene.add(fill,key,key.target);
  // Bake only static architecture. Camera movement never invalidates the map.
  const shadowSize=matchMedia('(max-width: 700px)').matches?512:1024;
  web.shadowMap.enabled=true;
  web.shadowMap.type=shadowSize>=1024?T.PCFSoftShadowMap:T.PCFShadowMap;
  let hdrDay=null, hdrNight=null;
  const getEnv=isNight=>isNight?(hdrNight??=createHdrEnvironment(web,keep,outside,true)):(hdrDay??=createHdrEnvironment(web,keep,outside,false));
  scene.environment=getEnv(false);
  web.shadowMap.autoUpdate=false;
  key.castShadow=true;
  key.shadow.mapSize.set(shadowSize,shadowSize);
  Object.assign(key.shadow.camera,{left:-11,right:11,bottom:-7,top:7,near:.2,far:36});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias=.018;
  key.shadow.bias=-.00025;
  key.shadow.radius=1.6;
  let shadowBay;
  const pendants=[];
  const sun=mesh(scene,new T.SphereGeometry(1.7,36,24),lamp,0,6,-11);
  sun.visible=outside;
  const lights=[];
  scene.fog=new T.Fog(0xfbd1c0,13,32);
  let climate='normal',burst=false;
  let precipitation;
  function weather(value){
    climate=value;
    burst=true;
    light(night);
  }
  const signMaterials=[], hangingSigns=[], lampBeams=[];
  function light(dark){
    night=dark;
    web.toneMappingExposure=dark?.94:1.04;
    scene.environment=getEnv(dark);
    scene.environmentIntensity=dark ? .35 : outside ? .78 : .62;
    for(const mat of signMaterials)mat.emissiveIntensity=dark||climate==='lamps'?.46:.14;
    scene.background=new T.Color(dark?0x24152f:0xfcd6b8);
    scene.fog.color.copy(scene.background);
    if(skyDome){
      skyDome.uniforms.uTopColor.value.set(dark?0x11152c:climate==='rain'?0x5a6e82:climate==='snow'?0xaec3d6:climate==='lamps'?0x2a1433:0x88b3e6);
      skyDome.uniforms.uHorizonColor.value.copy(scene.background);
      skyDome.uniforms.uSunColor.value.set(dark?0x88a2e6:climate==='lamps'?0xffb36c:0xffe4b5);
      skyDome.uniforms.uScatter.value=dark?.28:(climate==='rain'||climate==='snow')?.2:.82;
    }
    weatherUniforms.uWetness.value=climate==='rain'?1:0;
    weatherUniforms.uFrost.value=climate==='snow'?1:0;
    for(const beam of lampBeams){
      beam.uStrength.value=climate==='lamps'?.28:dark?.21:climate==='rain'?.16:.04;
    }
    fill.intensity=dark?.68:1.24;
    fill.color.set(dark?0xbfc4ff:0xfff4eb);
    key.intensity=dark?1.25:2.05;
    for(const light of lights)light.intensity=dark?16:3.2;
    halo.opacity=dark?.66:.23;
    plaster.color.set(dark?0x63344f:0xd8bfaa);
    recess.color.set(dark?0x341f37:0x854354);
    floor.color.set(dark?0x4b3045:0xbbae9d);
    lamp.color.set(dark?0xffdfa6:0xfff3cc);
    const wet=climate==='rain',cold=climate==='snow';
    if(outside){
      // Cool sky fill and a lower sun separate sheltered areas from direct light.
      fill.color.set(dark?0x99baff:0xd5e5ff);
      fill.groundColor.set(dark?0x76505b:0xc99c7b);
      fill.intensity=dark?.54:1.42;
      key.color.set(dark?0xacc6f1:0xffdfb1);
      key.intensity=dark?.8:2.65;
      floor.color.set(dark?0x9d9bac:0xffffff);
      plaster.color.set(dark?0x837780:0xe0d4c2);
      recess.color.set(dark?0x48393b:0x685343);
      for(const wall of shopWalls){
        wall.color.set(wall.userData.tint).multiply(plaster.color);
      }
      street.glass.emissiveIntensity=dark||climate==='lamps'?1.7:.075;
      street.glass.roughness=.08;
      street.glass.metalness=.16;
      street.shade.opacity=dark||wet||cold?.06:.33;
      for(const point of lights)point.intensity=dark?5.5:.62;
    }
    if(gallery){
      fill.color.set(dark?0xafc4ed:0xe8efff);
      fill.groundColor.set(dark?0x704a50:0xdab598);
      fill.intensity=dark?.58:1.32;
      key.color.set(dark?0xaac5f8:0xffe8c5);
      key.intensity=dark?.72:2.05;
      plaster.color.set(dark?0x917885:0xe5d8c5);
      recess.color.set(dark?0x54273c:0x814457);
      floor.color.set(dark?0xa699b5:0xffffff);
      halo.opacity=dark?.45:.12;
      for(const point of lights)point.intensity=dark?7.6:3.1;
    }
    sun.visible=outside && !dark && !wet && !cold;
    floor.roughness=kind==='story' ? .78 : gallery ? .34 : wet ? .28 : outside ? .92 : .8;
    reflection.opacity=climate==='lamps'?.32:0;
    for(const pool of pools)pool.visible=reflection.opacity>0;
    if(wet || cold){
      scene.background.set(dark?0x202039:wet?0x899eb5:0xdce9f2);
      scene.fog.color.copy(scene.background);
      if(skyDome)skyDome.uniforms.uHorizonColor.value.copy(scene.background);
      fill.color.set(0xc1dbff);
      key.intensity*=wet?.55:.8;
      floor.color.set(wet?(dark?0x302b42:0x706476):(dark?0x797c9d:0xe1ebf6));
      for(const point of lights)point.intensity+=outside?2:8;
    }else if(climate==='lamps'){
      key.intensity*=.55;
      halo.opacity=.9;
      for(const point of lights)point.intensity=outside?8:32;
      scene.background.set(0x562e54);
      scene.fog.color.copy(scene.background);
      if(skyDome)skyDome.uniforms.uHorizonColor.value.copy(scene.background);
    }else if(climate==='colour'){
      plaster.color.set(dark?0x86355c:0xf19992);
      recess.color.set(dark?0x21405d:0x337577);
      lamp.color.set(0xffce65);
    }
  }

  // Soft contact shadows stay attached to each object, even with shadow maps disabled.
  const stamp=document.createElement('canvas');
  stamp.width=stamp.height=128;
  const ctx=stamp.getContext('2d'), gradient=ctx.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,'#210f21bb');
  if(kind==='story'||outside)gradient.addColorStop(.45,'#180d20a0');
  gradient.addColorStop(1,'#210f2100');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128);
  const shade=keep(new T.MeshBasicMaterial({map:keep(new T.CanvasTexture(stamp)),transparent:true,depthWrite:false}));
  // Mottled paper fibres and a warm pool of light on each recessed wall (cached once globally).
  let paper=studioCanvasCache.get('paper');
  if(!paper){
    paper=document.createElement('canvas');
    paper.width=paper.height=256;
    const pen=paper.getContext('2d');
    const pool=pen.createRadialGradient(122,52,4,119,92,180);
    pool.addColorStop(0,'#fff');pool.addColorStop(.58,'#e5d4da');pool.addColorStop(1,'#a48597');
    pen.fillStyle=pool;pen.fillRect(0,0,256,256);
    studioCanvasCache.set('paper',paper);
  }
  const wallInk=keep(new T.CanvasTexture(paper));
  wallInk.wrapS=wallInk.wrapT=T.RepeatWrapping;
  wallInk.repeat.set(1/4.66,1/5.1);
  wallInk.offset.set(.5,-.06);
  wallInk.flipY=false;
  if(!outside)recess.map=wallInk;
  let seed=51;
  const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  // Tile seamless mineral grain across the plaster and limestone (cached once per session).
  let mineral=studioCanvasCache.get('mineral');
  if(!mineral){
    mineral=document.createElement('canvas');
    mineral.width=mineral.height=128;
    const mineralCtx=mineral.getContext('2d');
    const pixels=mineralCtx.createImageData(128,128);
    const tones=new Float32Array(128*128).fill(233);
    for(const size of [4,16,64,128]){
      const lattice=Float32Array.from({length:size*size},()=>random()-.5);
      const sample=(x,y)=>lattice[(y%size)*size+x%size];
      for(let j=0;j<tones.length;j++){
        const u=(j%128)*size/128,v=(j>>7)*size/128;
        const x=Math.floor(u),y=Math.floor(v),a=u-x,b=v-y;
        tones[j]+=((1-b)*((1-a)*sample(x,y)+a*sample(x+1,y))+
          b*((1-a)*sample(x,y+1)+a*sample(x+1,y+1)))*(size===128?28:16);
      }
    }
    tones.forEach((n,i)=>pixels.data.set([n,n,n,255],4*i));
    mineralCtx.putImageData(pixels,0,0);
    studioCanvasCache.set('mineral',mineral);
  }
  const grainMap=keep(new T.CanvasTexture(mineral));
  grainMap.wrapS=grainMap.wrapT=T.RepeatWrapping;
  grainMap.repeat.set(2,2);
  const paving=keep(grainMap.clone());
  paving.repeat.set(3,10);
  const defaultRelief=miniatureBrickMaps(keep,2);
  for(const mat of [plaster,stone,floor,recess]){
    mat.map=mat===floor?paving:grainMap;
    mat.normalMap=defaultRelief.normalMap;
    mat.roughnessMap=defaultRelief.roughMap;
    mat.normalScale=new T.Vector2(.32,.32);
  }
  const halo=keep(new T.SpriteMaterial({blending:T.AdditiveBlending,transparent:true,depthWrite:false}));
  const finishes=gallery?galleryMaterials(keep,random,grainMap):null;
  if(gallery){
    floor.map=finishes.oak;
    floor.normalMap=finishes.wood.normalMap;
    floor.roughnessMap=finishes.wood.roughnessMap;
    floor.normalScale.setScalar(.36);
    recess.normalScale.setScalar(.24);
    brass.roughness=.43;
    key.shadow.normalBias=.01;
    key.shadow.radius=2.5;
    scene.fog.near=16;
    scene.fog.far=42;
  }
  const street=outside?streetMaterials(keep,random,grainMap):null;
  if(street){
    floor.map=street.paving;
    key.shadow.radius=2.6;
    key.shadow.normalBias=.009;
    scene.fog.near=16;
    scene.fog.far=45;
  }
  const shopWalls=[];
  const glazed=kind==='story'||outside;
  const glass=glazed ? glazing(keep,outside) : null;
  if(glazed){
    fitMaterials({web,scene,street,shopWalls,finishes,floor,stone,plaster,recess,keep,invalidate,disposed:()=>disposed});
    brass.roughness=.28;
  }
  // Neutralise the shadow stamp for use as an emissive lamp halo.
  const bulb=stamp.cloneNode();
  const bulbCtx=bulb.getContext('2d');
  bulbCtx.drawImage(stamp,0,0);bulbCtx.globalCompositeOperation='source-in';
  bulbCtx.fillStyle='#ffca84';bulbCtx.fillRect(0,0,128,128);
  halo.map=keep(new T.CanvasTexture(bulb));
  // A soft elongated light footprint on wet paving, below the splash rings.
  const pools=[];
  const reflection=keep(new T.MeshBasicMaterial({
    map:halo.map,transparent:true,depthWrite:false,blending:T.AdditiveBlending
  }));
  function shadow(parent,x,y,z,w,d){
    const obj=mesh(parent,plane,shade,x,y,z);
    obj.scale.set(w,d,1);obj.rotation.x=-Math.PI/2;
  }
  function rim(parent,x,y,z,w,h,t,mat){
    box(parent,x,y+h/2,z,w+t,t,t,mat,true);
    box(parent,x,y-h/2,z,w+t,t,t,mat,true);
    for(const sign of [-1,1])box(parent,x+sign*w/2,y,z,t,h,t,mat,true);
  }
  function vessel(parent,x,y,z,scale,mat){
    const g=group(parent,x,y,z);
    g.scale.setScalar(scale);
    const profile=[[0,0],[.29,0],[.31,.08],[.46,.34],[.47,.58],[.41,.74],[.22,.94],[.19,1.14],[.24,1.17],[.24,1.21],[.16,1.21],[.15,1.05],[0,.81]];
    const curve=new T.SplineCurve(profile.map(p=>new T.Vector2(...p)));
    const geo=new T.LatheGeometry(curve.getPoints(28),32);
    mat.roughness=.24;
    mesh(g,geo,mat,0,0,0);
    cylinder(g,0,.57,0,.478,.478,.025,brass,20);
    cylinder(g,0,.5,0,.485,.485,.015,brass,20);
    return g;
  }
  function arch(parent,r,y,mat,z){
    mesh(parent,new T.TorusGeometry(r,.047,6,36,Math.PI),mat,0,y,z);
    for(const sign of [-1,1])cylinder(parent,r*sign,y/2,z,.048,.048,y,mat,10);
  }
  // The awning valance is a 2-row constrained Verlet drape pinned along the top rail
  // with horizontal weave shear coupling across colour boundaries.
  const awnings=[];
  function canopy(parent,slot){
    const steps=54, rows=2, cloth=keep(new T.PlaneGeometry(4.05,.25,steps,rows));
    const stripe=street.fabric[slot];
    const linen=paint(0xf3dfbc);
    const fabric=keep(new T.MeshStandardMaterial({
      vertexColors:true,side:T.DoubleSide,roughness:.94
    }));
    const sheet=cloth.toNonIndexed();
    const posAttr=sheet.attributes.position;
    const colors=[];
    const vCol=new Int16Array(posAttr.count);
    const vRow=new Int8Array(posAttr.count);
    const segW=4.05/steps;
    for(let i=0;i<posAttr.count;i++){
      const vx=posAttr.getX(i), vy=posAttr.getY(i);
      const col=Math.max(0,Math.min(steps,Math.round((vx+2.025)/segW)));
      const row=vy>0.04?0:(vy>-0.04?1:2);
      vCol[i]=col;
      vRow[i]=row;
      const band=Math.floor(col/6)-4;
      const c=(band%2?linen:stripe).color;
      colors.push(c.r,c.g,c.b);
    }
    sheet.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    const edge=mesh(parent,sheet,fabric,0,3.72,1.62);
    edge.receiveShadow=true;
    for(let j=-4;j<=4;j++){
      const tile=box(parent,j*.45,3.95,1.04,.45,.09,1.25,j%2?linen:stripe);
      tile.rotation.x=.4;
    }
    const nodes=[];
    for(let i=0;i<=steps;i++){
      const len=.17+.025*Math.sin(Math.PI*(i%6)/6);
      nodes.push({
        len,phase:slot*1.1,
        y1:-len*.5,py1:-len*.5,z1:0,pz1:0,
        y2:-len,py2:-len,z2:0,pz2:0
      });
    }
    function update(){
      for(let i=0;i<posAttr.count;i++){
        const r=vRow[i];
        if(r===0){
          posAttr.setY(i,0);
          posAttr.setZ(i,0);
        }else{
          const n=nodes[vCol[i]];
          posAttr.setY(i,r===1?n.y1:n.y2);
          posAttr.setZ(i,r===1?n.z1:n.z2);
        }
      }
      posAttr.needsUpdate=true;
      sheet.computeVertexNormals();
    }
    update();
    awnings.push({nodes,update,slot});
  }
  // Hanging twin-chain rigid shop signboard mounted to the upper canopy bar.
  function shopSign(bay,slot){
    const sign=document.createElement('canvas');
    sign.width=1024;sign.height=192;
    const ctx=sign.getContext('2d');
    ctx.scale(2,2);
    const surface=keep(new T.CanvasTexture(sign));
    surface.colorSpace=T.SRGBColorSpace;
    surface.anisotropy=4;
    const signMat=keep(new T.MeshStandardMaterial({
      map:surface,emissiveMap:surface,emissive:0xffd8a8,emissiveIntensity:.14,roughness:.44,metalness:.06
    }));
    signMaterials.push(signMat);
    const hinge=group(bay,0,4.08,1.86);
    for(const cx of [-.86,.86])cylinder(hinge,cx,-.1,0,.01,.01,.2,brass,6);
    const plaque=mesh(hinge,plane,signMat,0,-.31,0);
    plaque.scale.set(2.35,.44,1);
    const backBoard=box(hinge,0,-.31,-.015,2.36,.45,.022,brass);
    const border=group(hinge,0,-.31,0);
    rim(border,0,0,0,2.36,.45,.038,brass);
    hangingSigns.push({hinge,length:.34,pitch:0,pitchVel:0,roll:0,rollVel:0});
    let name=null;
    return title=>{
      if(name===title)return;
      name=title;
      hinge.visible=plaque.visible=border.visible=backBoard.visible=!!name;
      if(!name)return;
      ctx.fillStyle=['#411c31','#143b39','#703735'][slot];
      ctx.fillRect(0,0,512,96);
      ctx.textAlign='center';
      ctx.textBaseline='middle';
      ctx.font='bold 54px Georgia, serif';
      ctx.fillStyle='#ffedce';
      ctx.fillText(name,256,49,455);
      surface.needsUpdate=true;
    };
  }
  function building(slot){
    const bay=group(scene);
    const glow=new T.PointLight(0xffc389,7,5.2,2);
    glow.position.set(1.18,3.32,2.68);
    bay.add(glow);
    lights.push(glow);
    const h=outside?5.4+slot*.48:8;
    box(bay,0,-.13,3,spacing,.26,20,floor,true);
    if(!outside&&!gallery)for(let j=-3;j<=3;j++)box(bay,0,.001,j*1.2,spacing,.003,.014,brass);
    if(!outside&&!gallery)for(let j=-1;j<=1;j++)box(bay,j*spacing/3,.0015,4,.014,.004,14,brass);
    if(!outside)box(bay,0,h/2,-.65,spacing,h,1.4,plaster);
    box(bay,0,.18,.19,spacing,.36,.46,finishes?.wood||recess);
    box(bay,0,.38,.23,spacing,.04,.49,brass);
    if(outside){
      const innerVessel=keep(new T.MeshStandardMaterial({
        color:[0x9c483d,0x356963,0xc78149][slot],roughness:.18,metalness:.14
      }));
      buildShopInterior(bay,slot,keep,flatCube,brass,street.wood,innerVessel,true);
      const {cone,uniforms}=createVolumetricCone(keep,1.05,2.55);
      cone.position.set(.45,3.32,1.2);
      bay.add(cone);
      lampBeams.push(uniforms);
      // Warm limewash behind the windows, with cooler paint on alternate bays.
      const wash=keep(plaster.clone());
      wash.userData.tint=[0xe8ba94,0xadc7bf,0xe5ceac][slot];
      shopWalls.push(wash);
      box(bay,0,h/2,-.65,spacing,h,1.4,wash);
      box(bay,0,h,.1,spacing,.2,.54,recess);
      box(bay,0,h+.15,-.55,spacing-.24,.13,1.62,stone);
      cylinder(bay,1.6,h+.52,-.5,.25,.25,.72,ink);
      cylinder(bay,1.6,h+.91,-.5,.32,.32,.09,brass);
      const crown=mesh(bay,new T.ConeGeometry(1.36,1,4),recess,0,h+.65,-.46);
      crown.rotation.y=Math.PI/4;
      box(bay,0,h-.23,.1,spacing,.1,.38,brass);
      // Put an ornate wrought-iron rail with ring scrollwork and brass finials before the upper windows.
      const iron=paint(0x332c27,.42);
      box(bay,0,4.79,.63,4.54,.045,.054,iron);
      box(bay,0,4.39,.63,4.54,.035,.043,iron);
      const bars=keep(new T.InstancedMesh(cube,iron,23));
      for(let i=0;i<bars.count;i++){
        bars.setMatrixAt(i,new T.Matrix4().makeScale(.021,.40,.025).setPosition((i-11)*.204,4.59,.63));
      }
      bay.add(bars);
      const rings=keep(new T.InstancedMesh(keep(new T.TorusGeometry(.082,.012,8,20)),iron,11));
      for(let i=0;i<rings.count;i++){
        rings.setMatrixAt(i,new T.Matrix4().makeTranslation((i-5)*.408,4.59,.63));
      }
      bay.add(rings);
      const finialGeo=keep(new T.SphereGeometry(.044,12,10));
      for(const fx of [-2.27,0,2.27])mesh(bay,finialGeo,brass,fx,4.85,.63);
      box(bay,0,4.30,.36,4.72,.095,.75,stone);
      // Deep sills, divided glazing and a continuous stone lintel.
      box(bay,0,4.24,.19,spacing,.11,.46,stone);
      for(const side of [-1,0,1]){
        const x=side*1.56;
        box(bay,x,4.88,.085,1.23,1.18,.07,ink);
        box(bay,x,4.88,.135,1.09,1.06,.04,street.glass);
        box(bay,x,4.88,.19,.042,1.1,.07,street.wood);
        box(bay,x,5.1,.2,1.09,.045,.08,street.wood);
        box(bay,x,4.34,.24,1.34,.09,.53,stone);
      }
      const dapple=mesh(bay,plane,street.shade,0,2.75,.062);
      dapple.scale.set(spacing,5.5,1);
      const groundShade=mesh(bay,plane,street.shade,0,.005,3.15);
      groundShade.scale.set(spacing,6.3,1);
      groundShade.rotation.x=-Math.PI/2;
      // Timber window surround, shelf and planting at pavement level.
      box(bay,.45,1.92,.1,3.76,3.06,.085,street.wood);
      box(bay,.45,1.97,.16,3.53,2.86,.03,street.glass);
      box(bay,.45,.49,.36,3.92,.14,.74,stone);
      box(bay,0,3.46,.22,spacing,.16,.48,street.wood);
      for(const side of [-1,1])box(bay,side*2.67,1.94,.18,.16,3.08,.34,stone);
      const px=2.14;
      cylinder(bay,px,.32,.98,.36,.25,.64,street.clay);
      cylinder(bay,px,.61,.98,.39,.39,.11,street.clay);
      cylinder(bay,px,.67,.98,.33,.33,.02,ink);
      street.shrub(bay,px,.63,.98);
      shadow(bay,px,.008,.98,1.6,1.14);
      shadow(bay,px+.29,.009,.94,1.92,.94);
      shadow(bay,.45,.008,.56,6.32,1.37);
      // Brass picture light tucked under the lintel, with a diffuse strip.
      box(bay,.45,3.38,.72,1.16,.064,.21,brass);
      box(bay,.45,3.343,.73,1.09,.018,.16,lamp);
      glow.position.set(.45,3.18,1.57);
      canopy(bay,slot);
      for(const x of [-1.48,0,1.48]){
        const pool=mesh(bay,plane,reflection,x,.007,2.7);
        pool.rotation.x=-Math.PI/2;
        pool.scale.set(1.28,5,1);
        pool.visible=false;
        pools.push(pool);
      }
    }else{
      // The recessed arch has real depth, trim and a pair of pilasters.
      const alcove=new T.Shape();
      alcove.moveTo(-2.33,.4);alcove.lineTo(2.33,.4);
      alcove.lineTo(2.33,3.1);alcove.absarc(0,3.1,2.33,0,Math.PI,false);
      mesh(bay,new T.ExtrudeGeometry(alcove,{depth:.08,bevelEnabled:false}),recess,0,0,.055);
      arch(bay,2.35,3.1,brass,.16);
      arch(bay,2.52,3.1,stone,.12);
      for(const x of [-2.91,2.91]){
        cylinder(bay,x,2.95,.24,.2,.24,5.9,stone);
        for(let j=0;j<5;j++)cylinder(bay,x+.19*Math.cos(j*.78),2.95,.24+.19*Math.sin(j*.78),.037,.052,5.6,plaster,8);
        for(const y of [.24,5.74])cylinder(bay,x,y,.24,.32,.32,.26,brass);
      }
      box(bay,0,5.96,.18,spacing,.25,.58,stone);
      if(gallery){
        if(glazed){
          box(bay,0,.19,.243,4.62,.31,.17,finishes.wood);
          box(bay,0,.36,.33,4.64,.027,.07,brass);
          box(bay,0,.05,.33,4.68,.09,.12,finishes.wood);
          const foot=mesh(bay,plane,shade,0,.004,.36);
          foot.rotation.x=-Math.PI/2;
          foot.scale.set(7.3,1.05,1);
        }
        // A shielded picture light shines down the wall. Its emitter stays
        // clear of the frame when the visitor separates the layers.
        box(bay,0,3.83,.25,.42,.11,.24,brass);
        for(const x of [-.16,.16])box(bay,x,3.83,.51,.024,.024,.46,brass);
        box(bay,0,3.83,.77,1.16,.072,.115,brass);
        box(bay,0,3.789,.76,1.1,.014,.075,lamp);
        glow.position.set(0,3.63,1.53);
        for(const side of [-1,1]){
          const x=side*2.91;
          cylinder(bay,x,.18,.24,.32,.36,.36,stone);
          shadow(bay,x,.009,.4,1.45,1.15);
        }
      }
      for(const x of [-2.04,2.04]){
        const y=x<0?3.7:4.26;
        const length=6.2-y;
        const pivot=group(bay,x,6.2,1.15);
        // Reuse one light per bay so the moving bulb illuminates nearby plaster.
        if(x>0&&!gallery){
          pivot.add(glow);
          glow.position.set(0,-length,.16);
        }
        pendants.push({pivot,length,angle:0,speed:0});
        cylinder(pivot,0,-length/2,0,.012,.012,length,brass,8);
        mesh(pivot,new T.SphereGeometry(gallery?.105:.16,20,14),lamp,0,-length,0);
        if(gallery){
          cylinder(pivot,0,.126-length,0,.055,.17,.15,brass);
          cylinder(pivot,0,.24-length,0,.028,.028,.105,ink);
        }
        const aura=new T.Sprite(halo);
        aura.position.set(0,-length,.18);aura.scale.setScalar(1.28);pivot.add(aura);
        if(!gallery)cylinder(pivot,0,.15-length,0,.05,.12,.1,brass);
      }
    }
    let vase;
    if(outside){
      // Recessed timber entrance, inset glazing, brass pull and threshold.
      const door=group(bay,-2.05,0,.28);
      box(door,0,1.44,.09,1.14,2.88,.18,ink);
      box(door,0,1.45,.2,1,2.68,.08,street.wood);
      box(door,0,1.91,.25,.78,1.45,.02,street.glass);
      rim(door,0,1.91,.28,.8,1.47,.034,brass);
      rim(door,0,.66,.28,.79,.71,.025,brass);
      cylinder(door,.36,1.21,.34,.022,.022,.48,brass,12);
      box(door,0,.11,.46,1.33,.22,.93,stone);
      shadow(bay,-2.05,.008,1,1.88,.74);
    }else{
      const x=-2.23;
      shadow(bay,x,.008,1.37,1.88,1.5);
      cylinder(bay,x,.37,1.35,.42,.42,.74,stone);
      cylinder(bay,x,.75,1.35,.425,.425,.035,brass);
      if(glazed){
        cylinder(bay,x,.045,1.35,.436,.456,.09,brass);
        shadow(bay,x,.769,1.35,.8,.8);
      }
      vase=vessel(bay,x,.77,1.35,gallery?.6:.78,finishes?.ceramic[slot]||keep(new T.MeshStandardMaterial({
        color:[0x6c3445,0x426666,0xd18155][slot],roughness:.18,metalness:.14
      })));
    }
    bay.traverse(obj=>{
      if(!obj.material?.isMeshStandardMaterial)return;
      obj.receiveShadow=true;
      obj.castShadow=outside || obj.parent===bay || obj.parent===vase;
    });
    const table=group(bay,outside?.45:0,2.08,.28);
    // Keep the shadow on the wall when the frame separates into layers.
    const shadowInk=keep(shade.clone());
    if(gallery)shadowInk.map=finishes.shadow;
    const cast=mesh(bay,plane,shadowInk,.12,1.92,outside?.18:.15);
    const back=box(table,0,0,0,3,3,.12,finishes?.wood||ink);
    const mount=box(table,0,0,.076,3,3,.04,finishes?.liner||stone);
    const frame=group(table,0,0,.14);
    if(gallery){
      rim(frame,0,0,0,1,1,.032,finishes.wood);
      rim(frame,0,0,.013,.97,.97,.007,brass);
      rim(frame,0,0,.015,1.023,1.023,.005,brass);
    }else rim(frame,0,0,0,1,1,.037,brass);
    const pictureMat=keep(new T.MeshStandardMaterial({
      color:0xffffff,roughness:.58,metalness:.02,emissive:0xffffff,emissiveIntensity:.34,
      normalMap:canvasWeave.normalMap,normalScale:new T.Vector2(.14,.14)
    }));
    const picture=mesh(table,plane,pictureMat,0,0,.12);
    picture.material.alphaTest=.05;
    if(glazed)mesh(picture,plane,glass,0,0,.006);
    const wires=group(bay,0,2.08,.18);
    wires.visible=false;
    for(const signX of [-1,1]){
      const wire=cylinder(wires,signX*.28,.45,.08,.006,.006,.9,brass,6);
      wire.rotation.z=signX*.55;
    }
    mesh(wires,keep(new T.CylinderGeometry(.032,.032,.04,12)).rotateX(Math.PI/2),brass,0,.85,.02);
    return {bay,cast,back,mount,frame,picture,table,wires,sign:outside?shopSign(bay,slot):null};
  }
  const bays=[0,1,2].map(building);
  const dust=new T.BufferGeometry(), coords=[];
  for(let i=1;i<=110;i++)coords.push(Math.sin(i*42.5)*9,(i*1.871)%7,(i*.636)%4);
  dust.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  const motes=new T.Points(keep(dust),keep(new T.PointsMaterial({color:0xffedd2,size:.022,transparent:true,opacity:.6})));
  scene.add(motes);

  // A folded paper bird with hinged wings and flexing wingtips.
  const bird=group(scene);
  function fold(points,color,parent=bird,x=0,y=0,z=0){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.computeVertexNormals();
    return mesh(parent,geo,keep(new T.MeshStandardMaterial({color,side:T.DoubleSide})),x,y,z);
  }
  fold([-.63,0,0,.35,.06,0,-.16,-.2,0],0xf1a1ad);
  fold([.12,-.07,0,.47,.39,0,.33,.02,0],0xffcacf);
  fold([.47,.39,0,.61,.27,0,.43,.26,0],0xf8c179);
  const wings=[], tipWings=[];
  for(const side of [-1,1]){
    const inner=fold([-.32,0,0,.23,.02,0,-.42,.36,side*.21],side===1?0xffe3dc:0xd27589);
    const tip=fold([-.42,.36,side*.21,-.05,.21,side*.12,-.52,.64,side*.36],side===1?0xfff1ed:0xdf8ea0,inner);
    wings.push(inner);
    tipWings.push(tip);
  }

  function photo(src){
    if(textures.has(src))return textures.get(src);
    const texture=new T.Texture();
    texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=Math.min(8,web.capabilities.getMaxAnisotropy());
    const img=new Image();
    img.onload=()=>{
      if(disposed || textures.get(src)!==texture)return;
      const ratio=Math.min(1,Math.min(1536,web.capabilities.maxTextureSize)/Math.max(img.width,img.height));
      if(src.endsWith('.svg')){
        // SVGs without fixed dimensions need a raster surface for WebGL.
        const tile=document.createElement('canvas');
        tile.width=tile.height=512;
        const brush=tile.getContext('2d');
        brush.fillStyle='#f6dfd5';
        brush.fillRect(0,0,512,512);
        brush.drawImage(img,46,74,420,364);
        texture.image=tile;
      }else if(ratio<1){
        const copy=document.createElement('canvas');
        copy.width=Math.max(1,Math.round(img.width*ratio));copy.height=Math.max(1,Math.round(img.height*ratio));
        copy.getContext('2d').drawImage(img,0,0,copy.width,copy.height);
        texture.image=copy;
      }else texture.image=img;
      texture.needsUpdate=true;
      invalidate();
    };
    img.onerror=()=>{if(!disposed && textures.get(src)===texture)invalidate();};
    textures.set(src,texture);
    img.src=src;
    return texture;
  }
  // Coupled 2-row constrained Verlet cloths & 2-axis spherical pendulums.
  let moving=false, previous,flightTime=0;
  function advance(seconds,position,yaw,split){
    moving=false;
    const change=previous ? position-previous.position+.6*(yaw-previous.yaw)+.35*(split-previous.split) : 0;
    previous={position,yaw,split};
    if(seconds>0)flightTime+=seconds;
    const gust=seconds?T.MathUtils.clamp(change/seconds,-2,2):0;
    const storm=(climate==='rain'||climate==='snow')&&seconds?1:0;
    if(street?.sway){
      street.sway.uTime.value=flightTime;
      street.sway.uWind.value=T.MathUtils.lerp(street.sway.uWind.value,gust+storm*.45*Math.sin(flightTime*2.4),seconds?Math.min(1,seconds*10):1);
    }
    for(const awning of awnings){
      const wasDirty=awning.dirty;
      const active=stepVerletCloth(awning.nodes,gust,flightTime+awning.slot,storm,seconds);
      if(active || (wasDirty && !active)){
        awning.update();
        awning.dirty=active;
      }
      if(active && seconds)moving=true;
    }
    for(const p of pendants){
      const crossWind=gust*.34+(storm?.42*Math.sin(flightTime*3.1+p.pivot.position.x):0);
      const active=stepSphericalPendulum(p,gust,crossWind,seconds);
      p.pivot.rotation.z=p.angle;
      p.pivot.rotation.x=p.tilt||0;
      if(active)moving=true;
    }
    for(const signObj of hangingSigns){
      const crossWind=gust*.28+(storm?.38*Math.sin(flightTime*2.8+signObj.hinge.position.x):0);
      const active=stepHangingSign(signObj,gust,crossWind,seconds);
      signObj.hinge.rotation.x=signObj.pitch;
      signObj.hinge.rotation.z=signObj.roll;
      if(active)moving=true;
    }
    weatherUniforms.uTime.value=flightTime;
    if(motes.visible && seconds){
      const attr=motes.geometry.attributes.position;
      for(let i=0;i<attr.count;i++){
        const x0=coords[i*3], y0=coords[i*3+1], z0=coords[i*3+2];
        const plume=Math.exp(-((x0-Math.round(x0/2.04)*2.04)**2)*1.8);
        const rise=((y0+flightTime*(.12+.22*plume))%6.8);
        attr.setXYZ(i,x0+.14*Math.sin(flightTime*.9+i),rise,z0+.11*Math.cos(flightTime*.7+i*1.7));
      }
      attr.needsUpdate=true;
    }
  }
  // Lower the render budget only after sustained frame pressure, not a single pause.
  let slowFrames=0, pixelBudget=760000;
  let district,wideShadow=false,focus=0,lastAimX=0;
  if(outside){
    const warmDistrict=()=>{
      if(disposed)return;
      if(!district)district=miniature(scene,keep,slides,spacing,floor,invalidate);
    };
    if(window.requestIdleCallback)requestIdleCallback(warmDistrict,{timeout:600});
    else setTimeout(warmDistrict,160);
  }
  const roofs=[],focusSpeed={x:0};
  const projected=new T.Vector3();
  function draw(position,yaw,pitch,split,seconds,liftOff=0,descent=null) {
    if(disposed || !canvas.clientWidth || !canvas.clientHeight)return;
    slowFrames=seconds>.039 && seconds<.09 ? slowFrames+1 : 0;
    if(slowFrames>=12 && pixelBudget>420000){
      pixelBudget=Math.max(420000,pixelBudget*.7);slowFrames=0;width=0;
    }
    if(width!==canvas.clientWidth || height!==canvas.clientHeight){
      width=canvas.clientWidth;height=canvas.clientHeight;
      web.setPixelRatio(Math.min(devicePixelRatio,1.5,Math.sqrt(pixelBudget/(width*height))));
      web.setSize(width,height,false);
      camera.aspect=width/height;
      camera.updateProjectionMatrix();
    }
    advance(seconds,position,yaw,split);
    const index=Math.min(count-1,Math.floor(position)), phase=position-index;
    const travel=T.MathUtils.smootherstep(phase,.62,1);
    const travelIndex=gallery?galleryPosition(position,count):outside?streetPosition(position,count):index+(index<count-1?travel:0);
    const cameraX=spacing*travelIndex;
    const nearest=Math.round(travelIndex);
    if(outside && (climate==='rain'||climate==='snow'))
      precipitation??=streetWeather(scene,keep,shadowSize===512);
    if(precipitation?.(climate,seconds,cameraX,burst,liftOff))moving=true;
    burst=false;
    const ascent=outside ? T.MathUtils.smootherstep(liftOff,0,1) : 0;
    const wide=ascent>.16;
    const overhead=ascent>.67;
    if(outside && ascent>0 && !district)district=miniature(scene,keep,slides,spacing,floor,invalidate);
    if(district){
      district.root.visible=ascent>0;
      // Leave the departure corridor clear until the near roofs are below
      // the bottom edge of the frustum.
      district.foreground.visible=ascent>.40;
      if(ascent>0 && seconds && district.openDoor(nearest,seconds))moving=true;
      district.windows.emissive.set(night||climate==='lamps'?0xffac52:0x000000);
    }
    // A fixed sun covers the whole model once the lens clears the canopies.

    const shadowCenter=wide?(count-1)/2:nearest;
    if(shadowCenter!==shadowBay || wide!==wideShadow){
      shadowBay=shadowCenter;
      wideShadow=wide;
      const x=shadowCenter*spacing;
      key.target.position.set(x,2,1);
      key.position.set(x-(outside?12:8),outside?11:gallery?10:16,11);
      if(outside){
        const range=wide?47:11;
        Object.assign(key.shadow.camera,{left:-range,right:range,bottom:wide?-35:-7,top:wide?35:7,far:wide?145:36});
        if(wide)key.position.sub(key.target.position).multiplyScalar(4).add(key.target.position);
        key.shadow.camera.updateProjectionMatrix();
        key.shadow.normalBias=wide ? .055 : .009;
      }
      web.shadowMap.needsUpdate=true;
    }
    const active=new Set();
    for(const offset of [0,-1,1]){
      const slot=nearest+offset;
      const {bay,cast,picture,frame,back,mount,table,wires,sign}=bays[(slot+3)%3];
      const show=!overhead && !(ascent>0 && (slot<0||slot>=count));
      if(bay.visible!==show){bay.visible=show;web.shadowMap.needsUpdate=true;}
      bay.position.x=slot*spacing;
      // At either end keep the adjacent shop occupied without repeating
      // the selected work or changing the stops of the scrubber.
      const item=count>=3?(slot+count)%count:slot;
      const display=item>=0 && item<count;
      cast.visible=table.visible=display;
      if(wires)wires.visible=display&&!outside&&Number(split)>.02;
      sign?.(slides[item]?.title);
      if(!display || (overhead && !descent))continue;
      const src=slides[item].image;
      active.add(src);
      const texture=photo(src);
      const ratio=texture.image?texture.image.width/texture.image.height:1;
      const w=Math.min(outside?2.25:3.12,(outside?2.25:2.48)*ratio), h=w/ratio;
      picture.visible=!!texture.image;
      if(picture.material.map!==texture){
        picture.material.map=texture;
        if('emissiveMap' in picture.material)picture.material.emissiveMap=texture;
        picture.material.needsUpdate=true;
      }

      picture.scale.set(w,h,1);
      mount.scale.set(w+.32,h+.32,.04);
      back.scale.set(w+.41,h+.41,.12);
      frame.scale.set(w+.35,h+.35,2.4);
      const lift=Number(split);
      mount.position.z=.08+lift*.48;
      picture.position.z=.12+lift*1.06;
      frame.position.z=.14+lift*1.61;
      // Rotate about the wall-side edge so the backing never cuts into plaster.
      table.rotation.y=lift*-.34;
      table.position.z=.28+Math.sin(.34*lift)*(w+.41)/2;
      const blur=.32*lift;
      cast.scale.set((w+.4)*(1.56+blur),(h+.4)*(1.67+blur),1);
      cast.material.opacity=1-lift*.48;
      cast.position.x=(outside?.57:.12)+lift*.18;
      cast.position.y=1.92-lift*.15;
      if(gallery){
        cast.scale.set((w+.41)*(1.3+blur),(h+.41)*(1.3+blur),1);
        cast.position.set(.046+lift*.15,2.01-lift*.13,.15);
        cast.material.opacity=.83-lift*.53;
      }
    if(wires&&wires.visible){wires.position.y=2.08+lift*.12+h*.28;}
    table.position.y=(outside?1.98:2.08)+lift*.12;

    }
    for(const [key,texture] of textures){
      // Keep the last street textures ready for the return descent.
      if((!overhead || descent) && !active.has(key)){texture.dispose();textures.delete(key);}
    }
    if(outside){
      // One lens moves in polar coordinates around the selected storefront.
      // Match the street's exact eye and aim at lift zero, then crane back.
      const arc=Math.sin(travelIndex*Math.PI);
      const distance=Math.max(8.5,6.55/camera.aspect);
      const half=Math.min(3.11,6.38/camera.aspect);
      const fov=2*Math.atan(half/distance)*180/Math.PI;
      if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
      const mix=(a,b)=>T.MathUtils.lerp(a,b,ascent);
      const bearing=mix(yaw*.34+.062*arc-.085,.20+yaw*.43);
      const elevation=(1-(1-ascent)**2.6)*(.87+pitch*.48);
      const span=Math.min(19,38/camera.aspect);
      const radius=T.MathUtils.lerp(distance+.28*arc*arc,span*distance/half,ascent**1.45);
      const center=(count-1)*spacing/2;
      const goal=center+(cameraX-center)*Math.max(.025,1-camera.aspect*.48);
      if(ascent<.01 || !seconds){focus=goal;focusSpeed.x=0;}
      else{
        focus=damp(focusSpeed,'x',focus,goal,seconds,11);
        if(Math.abs(focus-goal)>.002)moving=true;
      }
      // Track from the actual last frame, even when a roof is picked
      // during a pan. Complete lateral travel while the roofs are clear.
      const door=cameraX+.26, aimZ=mix(.38,1.6);
      let aimX=T.MathUtils.lerp(door,focus,ascent**1.5);
      if(descent){
        descent.startX??=lastAimX;
        const pan=T.MathUtils.smootherstep(descent.elapsed/descent.duration,0,.72);
        aimX=T.MathUtils.lerp(descent.startX,door,pan);
      }
      lastAimX=aimX;
      camera.position.set(aimX+Math.sin(bearing)*Math.cos(elevation)*radius,
        mix(2.02+pitch*1.5,2.5)+Math.sin(elevation)*radius,
        aimZ+Math.cos(bearing)*Math.cos(elevation)*radius);
      camera.lookAt(aimX+(1-ascent)*.18*arc,mix(2.34+pitch*.4,2.5),aimZ);
      scene.fog.near=radius+7;
      scene.fog.far=radius+41;
      if(camera.far!==180){camera.far=180;camera.updateProjectionMatrix();}
      camera.updateMatrixWorld();
      roofs.length=0;
      if(ascent>.16)for(let i=0;i<count;i++){
        projected.set(i*spacing,6.5,-1.6).project(camera);
        if(projected.z<1)roofs[i]={x:(projected.x+1)/2,y:(1-projected.y)/2};
      }
    }else if(gallery){
      // Level camera rail with a short pull-back between works. A fixed lens
      // prevents the frame from pulsing as the spring responds to scrolling.
      const distance=Math.max(7.9,6.45/camera.aspect);
      const halfHeight=Math.max(2.46,2.13/camera.aspect);
      const fov=2*Math.atan(Math.min(halfHeight,6.05/camera.aspect)/distance)*180/Math.PI;
      if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
      const crossing=Math.sin(travelIndex*Math.PI);
      const pan=yaw*.46+(glazed ? .055 : .085)*crossing;
      const radius=distance+.43*crossing*crossing+split*1.9;
      camera.position.set(cameraX+Math.sin(pan)*radius,1.68+pitch*1.62,Math.cos(pan)*radius+.4);
      camera.lookAt(cameraX+.14*crossing,2.04+pitch*.36+split*.12,.4+split*.68);
    }else{
      const distance=Math.max(8.35,6.45/camera.aspect);
      const push=kind==='product'?.35:Math.sin(phase*Math.PI)**2;
      const angle=yaw*.72+Math.sin(position*Math.PI*2)*.105;
      const sweep=Math.pow(Math.cos(phase*Math.PI),4);
      const wide=kind==='product'?0:sweep*1.8;
      // Wide inline stages need a narrower vertical field to keep the moving
      // camera inside the three bays, especially mid-way through a pan.
      const desiredFov=Math.min(40,2*Math.atan(8.2/(camera.aspect*(distance+wide)))*180/Math.PI);
      if(Math.abs(camera.fov-desiredFov)>.05){
        camera.fov=desiredFov;
        camera.updateProjectionMatrix();
      }
      const radius=distance*(1-.12*push)+Number(split)*1.7+wide;
      const eye=2.36+pitch*3.7+Math.cos(position*Math.PI*2)*.45+wide*.35;
      camera.position.set(cameraX+Math.sin(angle)*radius,eye,Math.cos(angle)*radius+.38);
      camera.lookAt(cameraX,1.87+pitch*.48+wide*.17,.52);
    }
    if(outside)sun.visible=false;
    if(skyDome){
      skyDome.mesh.position.set(cameraX,0,0);
      skyDome.uniforms.uSunDir.value.copy(key.position).sub(key.target.position).normalize();
    }
    motes.position.set(nearest*spacing,0,0);
    motes.visible=climate==='lamps'||(night && climate!=='rain' && climate!=='snow');
    bird.visible=kind!=='product';
    // Coordinated elliptical flight: curvature dictates the true aerodynamic roll bank,
    // while vertical lift oscillates smoothly after each wing downstroke.
    const orbit=position*2.3-1.3;
    const beat=flightTime*14;
    const dx=1.94*Math.cos(orbit), dz=-.65*Math.sin(orbit);
    const ddx=-1.94*Math.sin(orbit), ddz=-.65*Math.cos(orbit);
    const speedHoriz=Math.hypot(dx,dz);
    const curvature=(dx*ddz-dz*ddx)/Math.max(.02,speedHoriz**3);
    const bank=Math.atan(T.MathUtils.clamp(-curvature*.42,-0.75,0.75));
    const altitude=(outside?4.75:3.77)+.12*Math.sin(2*orbit)+.032*Math.sin(beat-.75);
    bird.position.set(cameraX+1.94*Math.sin(orbit),altitude,(outside?2.62:1.58)+.65*Math.cos(orbit));
    bird.rotation.set(bank,Math.atan2(-dz,dx),
      Math.atan2(.24*Math.cos(2*orbit),speedHoriz),'YZX');
    bird.scale.setScalar(.52+ascent*.46);
    wings.forEach((wing,i)=>wing.rotation.x=(i?1:-1)*(.69+.57*Math.sin(beat)+.08*Math.sin(2*beat)));
    tipWings.forEach((tip,i)=>tip.rotation.x=(i?1:-1)*(.24*Math.cos(beat-.35)));
    web.render(scene,camera);
    return overhead || !!textures.get(slides[glazed ? nearest : index].image)?.image;
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    district?.dispose();
    canvas.removeEventListener('webglcontextlost',unavailable);
    for(const texture of textures.values())texture.dispose();
    textures.clear();
    for(const obj of cache)obj.dispose();
    key.shadow.dispose();
    web.dispose();
    web.forceContextLoss();
  }
  canvas.addEventListener('webglcontextlost',unavailable);
  return {draw,light,weather,dispose,roofs,pick:(x,y)=>district?.pick(camera,x,y)??-1,settling:()=>moving};
}
