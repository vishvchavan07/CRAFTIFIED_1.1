import * as T from '../vendor/three/three.module.min.js';
import {buildPbrTriple,ceramicGlazeMaps,wovenCanvasMaps} from './pbr-maps.js';

const streetCanvasCache=new Map();

// Generated once per browser session via cached procedural canvases for zero mount freeze.
export function streetMaterials(keep,random,grain){
  function texture(size,cacheId,draw){
    let c=streetCanvasCache.get(cacheId);
    if(!c){
      c=document.createElement('canvas');
      c.width=c.height=size;
      const ctx=c.getContext('2d');
      draw(ctx,size);
      streetCanvasCache.set(cacheId,c);
    }
    const tex=keep(new T.CanvasTexture(c));
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=8;
    return tex;
  }
  const standard=options=>keep(new T.MeshStandardMaterial(options));
  function noise(ctx,size,amount){
    const pixels=ctx.getImageData(0,0,size,size);
    for(let i=0;i<pixels.data.length;i+=4){
      const delta=(random()-.5)*amount;
      for(let j=0;j<3;j++)pixels.data[i+j]+=delta;
    }
    ctx.putImageData(pixels,0,0);
  }
  const paving=texture(256,'paving',(ctx,size)=>{
    ctx.fillStyle='#554f49';ctx.fillRect(0,0,size,size);
    for(let row=0;row<4;row++){
      for(let col=-1;col<4;col++){
        const x=col*64+(row%2)*32,y=row*64;
        const v=145+random()*42;
        ctx.fillStyle='rgb('+v+','+(v-6)+','+(v-14)+')';
        ctx.fillRect(x+1,y+1,62,62);
        ctx.fillStyle='#fff6d766';ctx.fillRect(x+1,y+1,62,1);
        ctx.fillStyle='#21181455';ctx.fillRect(x+1,y+62,62,1);
      }
    }
    noise(ctx,size,22);
  });
  paving.repeat.set(2,7);
  const timber=texture(256,'timber',(ctx,size)=>{
    ctx.fillStyle='#734c34';ctx.fillRect(0,0,size,size);
    for(let i=0;i<360;i++){
      const x=random()*size;
      ctx.strokeStyle=random()<.5?'#36180844':'#edbe8026';
      ctx.lineWidth=.35+random()*1.3;ctx.beginPath();
      for(let y=0;y<=size;y+=8)ctx.lineTo(x+3*Math.sin(y*.024+x*.18)+random()*.65,y);
      ctx.stroke();
    }
    noise(ctx,size,10);
  });
  const glaze=ceramicGlazeMaps(keep,55);
  const woodMaps=buildPbrTriple(keep,64,(u,v)=>{
    return .5+.28*Math.sin(u*Math.PI*36+Math.sin(v*12)*1.6);
  },{cacheKey:'street-wood',strength:1.9,repeat:2,roughBase:.48,roughSpan:.18,aoStrength:.5});
  const clay=standard({
    color:0x995b43,map:grain,normalMap:glaze.normalMap,roughnessMap:glaze.roughMap,
    normalScale:new T.Vector2(.36,.36),roughness:.76
  });
  const wood=standard({
    map:timber,normalMap:woodMaps.normalMap,roughnessMap:woodMaps.roughMap,
    normalScale:new T.Vector2(.42,.42),roughness:.52
  });
  const glassMap=texture(128,'glassMap',(ctx,size)=>{
    const sky=ctx.createLinearGradient(0,0,24,size);
    sky.addColorStop(0,'#9eafbd');sky.addColorStop(.52,'#475660');sky.addColorStop(1,'#191d20');
    ctx.fillStyle=sky;ctx.fillRect(0,0,size,size);
    for(let x=0;x<size;x+=32){
      const y=38+random()*44;
      ctx.fillStyle='#1b232983';ctx.fillRect(x,y,32,size);
      ctx.fillStyle='#faf1d93a';
      for(let j=0;j<3;j++)ctx.fillRect(x+4+j*8,y+5,5,12);
    }
  });
  const glass=standard({
    map:glassMap,roughness:.06,metalness:.36,
    transparent:true,opacity:.36,depthWrite:false,emissive:0xffb463,emissiveMap:glassMap
  });
  const shades=texture(256,'shades',(ctx,size)=>{
    ctx.clearRect(0,0,size,size);
    ctx.filter='blur(3px)';
    ctx.fillStyle='rgba(21,26,34,.42)';
    for(let cluster=0;cluster<20;cluster++){
      const cx=random()*size,cy=random()*size;
      for(let i=0;i<18;i++){
        ctx.beginPath();
        ctx.ellipse(cx+(random()-.5)*64,cy+(random()-.5)*46,3+random()*6,2+random()*2,random()*Math.PI,0,Math.PI*2);
        ctx.fill();
      }
    }
  });
  const shade=keep(new T.MeshBasicMaterial({map:shades,transparent:true,depthWrite:false}));
  const swayUniforms={uWind:{value:0},uTime:{value:0}};
  const leaves=standard({color:0xffffff,roughness:.72,side:T.DoubleSide});
  // Euler-Bernoulli cantilever bending proportional to squared leaf height under gusts.
  leaves.onBeforeCompile=shader=>{
    shader.uniforms.uWind=swayUniforms.uWind;
    shader.uniforms.uTime=swayUniforms.uTime;
    shader.vertexShader='uniform float uWind;\nuniform float uTime;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float hFactor = max(0., instanceMatrix[3][1]);
      float flutter = sin(uTime * 5.2 + instanceMatrix[3][0] * 17. + instanceMatrix[3][2] * 13.);
      transformed.z += (uWind * 0.22 + abs(uWind) * 0.08 * flutter) * hFactor * hFactor;
      transformed.x += (uWind * 0.14 * flutter) * hFactor * hFactor;`
    );
  };
  const blade=keep(new T.SphereGeometry(1,5,3));
  function shrub(parent,x,y,z){
    const bush=keep(new T.InstancedMesh(blade,leaves,96));
    const transform=new T.Object3D();
    for(let i=0;i<bush.count;i++){
      const a=i*2.39996, ring=i/bush.count;
      const r=.06+.32*Math.sqrt(ring), h=.08+(1-ring*.72)*.58;
      transform.position.set(r*Math.sin(a),h,r*Math.cos(a));
      transform.rotation.set(.22+ring*.85+random()*.18,a,(random()-.5)*.22);
      transform.scale.set(.026+random()*.02,.13+random()*.11,.012);
      transform.updateMatrix();
      bush.setMatrixAt(i,transform.matrix);
      bush.setColorAt(i,new T.Color().setHSL(.24+random()*.07,.29+random()*.18,.14+h*.22+random()*.07));
    }
    bush.position.set(x,y,z);parent.add(bush);
  }
  const weave=wovenCanvasMaps(keep,8);
  const fabric=[0x68313a,0x304943,0x624636].map(color=>standard({
    color,map:grain,normalMap:weave.normalMap,roughnessMap:weave.roughMap,
    normalScale:new T.Vector2(.42,.42),roughness:.94
  }));
  return {clay,wood,glass,paving,shade,shrub,fabric,sway:swayUniforms};
}
