import {damp} from './damping.js';
import {brushedMetalMaps,ceramicGlazeMaps,wovenCanvasMaps} from './pbr-maps.js';
import {stepPropBody} from './street-physics.js';
// Fast perspective 3D studio workbench props with ACES Filmic tone mapping, physical clearcoats,
// static shadow map caching, and smooth zero-stall rigid-body settle physics.
import * as T from '../vendor/three/three.module.min.js';

export function model(stage,desk,craft){
  const dialog=stage.closest('dialog');
  if(!dialog?.open || !stage.isConnected)return;
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'default'});
  if(!gl)return;
  const web=new T.WebGLRenderer({canvas,context:gl,antialias:true});
  web.toneMapping=T.ACESFilmicToneMapping;
  web.toneMappingExposure=1.06;
  const scene=new T.Scene();
  const camera=new T.PerspectiveCamera(26,600/450,40,2200);
  camera.position.set(0,-158,965);
  camera.lookAt(0,0,0);
  const keepSet=new Set();
  const keep=obj=>{keepSet.add(obj);return obj;};
  const materials=new Map();
  const metalMaps=brushedMetalMaps(keep,73,2);
  const weaveMaps=wovenCanvasMaps(keep,4);
  const glazeMaps=ceramicGlazeMaps(keep,37);
  function surface(color,metalness=0,kind='standard'){
    const key=color+':'+metalness+':'+kind;
    if(!materials.has(key)){
      materials.set(key,new T.MeshStandardMaterial({
        color,
        metalness:kind==='physical'?.22:metalness,
        roughness:kind==='physical'?.08:(metalness?.26:.66),
        normalMap:metalness?metalMaps.normalMap:undefined,
        roughnessMap:metalness?metalMaps.roughMap:undefined,
        normalScale:new T.Vector2(.24,.24)
      }));
    }
    return materials.get(key);
  }
  const bodies=[];
  function part(geometry,material,x,y,z,mass=0){
    const object=new T.Mesh(geometry,material);
    object.position.set(x,y,z);
    scene.add(object);
    object.castShadow=object.receiveShadow=true;
    if(mass>0){
      bodies.push({
        object,restX:x,restY:y,restZ:z,
        x,y,z:z+14*mass,vx:0,vy:0,vz:0,
        restitution:.28,friction:.74
      });
    }
    return object;
  }
  const texture=new T.CanvasTexture(desk);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  const table=part(new T.PlaneGeometry(760,570),new T.MeshStandardMaterial({
    map:texture,normalMap:weaveMaps.normalMap,roughnessMap:weaveMaps.roughMap,
    normalScale:new T.Vector2(.14,.14),roughness:.88
  }),0,0,0);
  table.castShadow=false;
  const brass=surface(0xe5aa59,.84), ebony=surface(0x281922,.15), wood=surface(0x8b4a2e);
  const ring=(x,y,z,r,t,m=brass,w=0)=>part(new T.TorusGeometry(r,t,10,36),m,x,y,z,w);
  const disc=(x,y,z,r,h,m,w=0)=>{const o=part(new T.CylinderGeometry(r,r,h,32),m,x,y,z,w);o.rotation.x=Math.PI/2;return o;};
  function rod(x,y,z,l,r,m,angle,w=0){
    const o=part(new T.CylinderGeometry(r,r*.83,l,16),m,x,y,z,w);o.rotation.z=angle;
  }
  if(craft==='photo'||craft==='film'){
    disc(274,-94,10,66,20,ebony,.9);
    for(let i=0;i<6;i++)ring(274,-94,21+i*2,62-i*5,2.5,i===2?brass:surface(0x44383f,.55),.6);
    const lens=part(new T.SphereGeometry(36,28,16),surface(0x1f3d52,.2,'physical'),274,-94,24,.7);
    lens.scale.z=.32;
  }else if(craft==='resin'){
    for(let i=0;i<9;i++){
      const x=i%2?260:-265,y=137-i*36;
      ring(x,y,4,22,3,brass,.45);
      const gem=part(new T.IcosahedronGeometry(10,0),surface(i%2?0x8ed5c7:0xfc9879,.12,'physical'),x,y,10,1.0);
      gem.rotation.z=i;
      ring(x+19,y+18,6,6,1.8,brass,.35);
    }
  }else if(craft==='yarn'){
    for(const [x,y,r,color] of [[-275,132,58,0xeac398],[272,-87,70,0x649c98],[-283,41,43,0xcc6e73]]){
      const fibre=new T.MeshStandardMaterial({
        color,normalMap:weaveMaps.normalMap,roughnessMap:weaveMaps.roughMap,
        normalScale:new T.Vector2(.45,.45),roughness:.92
      });
      materials.set('yarn:'+color,fibre);
      part(new T.SphereGeometry(r,28,20),fibre,x,y,r,.75);
      for(let i=0;i<24;i++){
        const loop=ring(x,y,r,r+.4,1.45,fibre);
        loop.rotation.set(.68+i*.045,i*.122,x);
      }
    }
  }else if(craft==='writing'||craft==='mandala'){
    const x=craft==='writing'?-270:255,y=craft==='writing'?-112:-70;
    disc(x,y,9,39,18,ebony,.65);ring(x,y,20,33,4,brass,.45);ring(x,y,23,26,2,brass,.45);
    const ink=surface(0x211629,.1,'physical');
    disc(x,y,19,25,2,ink);
    rod(-277,-59,13,196,4,brass,.12,.85);
  }else if(craft==='art'){
    for(const [i,color] of [0xcd582e,0xa22e47,0x246962,0xdba038].entries()){
      const y=87-i*63;
      disc(266,y,7,28,14,wood,.55);ring(266,y,15,25,3,surface(0xffebc5),.35);
      const pan=new T.MeshStandardMaterial({
        color,normalMap:glazeMaps.normalMap,roughnessMap:glazeMaps.roughMap,
        normalScale:new T.Vector2(.18,.18),roughness:.18,metalness:.14
      });
      materials.set('pan:'+color,pan);
      disc(266,y,13,23,2,pan);
      for(let k=0;k<4;k++)ring(266,y,14,k*4+4,.42,pan);
    }
    for(const [x,y,a] of [[-282,109,.2],[-271,138,.08],[-230,92,-.27]]){
      rod(x+Math.sin(a)*87,y-Math.cos(a)*87,6,174,4,wood,a,.75);
      rod(x-Math.sin(a)*7,y+Math.cos(a)*7,8,32,5,brass,a,.75);
      const tip=part(new T.ConeGeometry(5,30,16),surface(0x753e25),x-Math.sin(a)*38,y+Math.cos(a)*38,8,.75);
      tip.rotation.z=a;
    }
  }else{
    ring(-268,62,8,32,5,brass,.65);rod(273,-10,6,230,5,brass,.08,.65);
  }
  const sun=new T.DirectionalLight(0xffecd2,1.88);
  sun.position.set(-170,220,450);sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-410,right:410,top:360,bottom:-360,near:1,far:1000});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(512,512);
  sun.shadow.normalBias=.55;
  sun.shadow.radius=2.0;
  scene.add(new T.HemisphereLight(0xfff6f0,0xdfa187,1.45),sun);
  web.shadowMap.enabled=true;
  web.shadowMap.type=T.PCFShadowMap;
  web.shadowMap.autoUpdate=false;
  web.shadowMap.needsUpdate=true;
  web.setSize(innerWidth<700?520:760,innerWidth<700?390:570,false);
  canvas.className='atelier-geometry';canvas.setAttribute('aria-hidden','true');
  desk.after(canvas);

  let frame=0,last=0,disposed=false;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  if(reduce.matches){
    for(const b of bodies)b.z=b.restZ;
  }else{
    for(const b of bodies)b.object.position.z=b.z;
  }

  const velocity={x:0,y:0};
  let x=-170,y=220;
  function draw(now){
    frame=0;
    const dt=Math.min(.04,(now-last)/1000);
    last=now;
    const pos=sun.position;
    pos.x=damp(velocity,'x',pos.x,x,dt,16);
    pos.y=damp(velocity,'y',pos.y,y,dt,16);
    let propsMoving=false;
    if(!reduce.matches && dt>0){
      for(const b of bodies){
        if(stepPropBody(b,420,b.restitution,b.friction,dt)){
          b.object.position.set(b.x,b.y,b.z);
          propsMoving=true;
        }else{
          b.object.position.set(b.restX,b.restY,b.restZ);
        }
      }
      if(propsMoving)web.shadowMap.needsUpdate=true;
    }
    if(!reduce.matches && (Math.hypot(pos.x-x,pos.y-y)>.4 || propsMoving)){
      frame=requestAnimationFrame(draw);
    }else{
      pos.set(x,y,450);
      velocity.x=velocity.y=0;
      for(const b of bodies){
        b.x=b.restX;b.y=b.restY;b.z=b.restZ;b.vx=b.vy=b.vz=0;
        b.object.position.set(b.restX,b.restY,b.restZ);
      }
      web.shadowMap.needsUpdate=true;
    }
    web.render(scene,camera);
  }
  function aim(e){
    x=-170;y=220;
    if(e.type==='pointermove'&&!reduce.matches&&!stage.closest('.enlarged')){
      const box=stage.getBoundingClientRect();
      if(!box.width||!box.height)return;
      x+=180*((e.clientX-box.left)/box.width-.5);
      y+=120*(.5-(e.clientY-box.top)/box.height);
    }
    if(!frame){last=performance.now();frame=requestAnimationFrame(draw);}
  }
  reduce.addEventListener('change',aim);
  stage.addEventListener('pointercancel',aim);
  const observer=new MutationObserver(()=>{if(!stage.isConnected)dispose();});
  function dispose(){
    if(disposed)return;
    disposed=true;
    reduce.removeEventListener('change',aim);
    stage.removeEventListener('pointercancel',aim);
    observer.disconnect();cancelAnimationFrame(frame);
    dialog.removeEventListener('close',dispose);
    stage.removeEventListener('pointermove',aim);stage.removeEventListener('pointerleave',aim);
    canvas.removeEventListener('webglcontextlost',dispose);
    canvas.remove();
    scene.traverse(o=>{if(o.isMesh){o.geometry.dispose();}});
    materials.forEach(m=>m.dispose());
    for(const res of keepSet)res.dispose();
    table.material.dispose();texture.dispose();
    sun.shadow.dispose();web.dispose();web.forceContextLoss();
  }
  observer.observe(stage.closest('.maker-detail'),{childList:true});
  dialog.addEventListener('close',dispose,{once:true});
  canvas.addEventListener('webglcontextlost',dispose,{once:true});
  stage.addEventListener('pointermove',aim,{passive:true});stage.addEventListener('pointerleave',aim);
  try{
    if(!reduce.matches && bodies.length){
      last=performance.now();
      frame=requestAnimationFrame(draw);
    }else{
      web.render(scene,camera);
    }
  }catch{dispose();}
}
