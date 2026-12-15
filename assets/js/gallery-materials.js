import * as T from '../vendor/three/three.module.min.js';
import {buildPbrTriple,ceramicGlazeMaps,wovenCanvasMaps} from './pbr-maps.js';

const canvasCache = new Map();

// Build a small shared set of surfaces once, never during a camera move.
export function galleryMaterials(keep,random,grain){
  function map(size,cacheId,draw){
    let canvas=canvasCache.get(cacheId);
    if(!canvas){
      canvas=document.createElement('canvas');
      canvas.width=canvas.height=size;
      draw(canvas.getContext('2d'),size);
      canvasCache.set(cacheId,canvas);
    }
    const texture=keep(new T.CanvasTexture(canvas));
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.anisotropy=4;
    texture.colorSpace=T.SRGBColorSpace;
    return texture;
  }
  const oak=map(256,'oak',(ctx,size)=>{
    ctx.fillStyle='#463025';
    ctx.fillRect(0,0,size,size);
    for(let row=0;row<8;row++){
      const y=row*32;
      for(let col=-1;col<2;col++){
        const x=col*128+row%3*42;
        ctx.fillStyle=['#a57755','#ae805d','#916344','#ad7852','#95694d'][Math.floor(random()*5)];
        ctx.fillRect(x+1,y+1,127,31);
        ctx.save();
        ctx.beginPath();ctx.rect(x+1,y+1,127,31);ctx.clip();
        for(let line=0;line<28;line++){
          const v=y+random()*32;
          ctx.strokeStyle=random()<.5?'#3b180d36':'#ffdeb435';
          ctx.lineWidth=.3+random()*.7;
          ctx.beginPath();
          for(let j=0;j<=128;j+=8)ctx.lineTo(x+j,v+1.3*Math.sin(j*.064+v*.25)+random()*.8);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  });
  oak.repeat.set(2,6);
  const woodMaps=buildPbrTriple(keep,64,(u,v)=>{
    const row=Math.floor(v*16);
    const edge=(v*16)%1;
    const g=0.5+0.25*Math.sin(v*120+Math.sin(u*10+row)*1.5);
    return (edge<0.06||edge>0.94)?0.18:g;
  },{cacheKey:'gallery-wood',strength:1.9,repeat:4,roughBase:0.46,roughSpan:0.18,aoStrength:0.65});
  const wood=keep(new T.MeshStandardMaterial({
    color:0x765446,map:oak,normalMap:woodMaps.normalMap,roughnessMap:woodMaps.roughMap,
    normalScale:new T.Vector2(.38,.38),roughness:.5
  }));
  const linen=wovenCanvasMaps(keep,6);
  const liner=keep(new T.MeshStandardMaterial({
    color:0xfff8e9,map:grain,normalMap:linen.normalMap,roughnessMap:linen.roughMap,
    normalScale:new T.Vector2(.22,.22),roughness:.92
  }));
  const glaze=ceramicGlazeMaps(keep,91);
  // Single compiled Standard shader permutation avoids slow ANGLE/Metal physical shader stalls.
  const ceramic=[0x435952,0x693741,0x72523a].map(color=>keep(new T.MeshStandardMaterial({
    color,map:grain,normalMap:glaze.normalMap,roughnessMap:glaze.roughMap,
    normalScale:new T.Vector2(.24,.24),roughness:.18,metalness:.14
  })));
  // A feathered rectangular contact shadow stays with the backing during Layers.
  const shadow=map(128,'frame-shadow',ctx=>{
    const pixels=ctx.createImageData(128,128);
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const dx=Math.max(0,Math.abs(x-64)-48),dy=Math.max(0,Math.abs(y-64)-48);
      pixels.data.set([30,14,22,Math.round(190*Math.exp(-(dx*dx+dy*dy)/55))],4*(128*y+x));
    }
    ctx.putImageData(pixels,0,0);
  });
  return {oak,wood,liner,ceramic,shadow};
}
