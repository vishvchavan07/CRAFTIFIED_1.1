import * as T from '../vendor/three/three.module.min.js';
import {miniatureBrickMaps} from './pbr-maps.js';
import {damp} from './damping.js';

// The detailed storefronts sit at z=0. Continue the same street behind them
// and across the square, batching repeated architecture by shape, not colour.
export function miniature(scene,keep,slides,pitch,floor,invalidate){
  const count=slides.length;
  const root=new T.Group();
  scene.add(root);
  // Pack uncropped storefront images into a high-resolution (1024x768) atlas.
  const sheet=document.createElement('canvas');
  sheet.width=1024;sheet.height=768;
  const ctx=sheet.getContext('2d');
  ctx.fillStyle='#f8edd7';
  ctx.fillRect(0,0,1024,768);
  const atlas=keep(new T.CanvasTexture(sheet));
  atlas.colorSpace=T.SRGBColorSpace;
  atlas.anisotropy=8;
  const vertices=[],uv=[];
  const images=slides.map((slide,i)=>{
    const img=new Image(), x=(i%4)*256, y=Math.floor(i/4)*256;
    img.onload=()=>{
      const w=img.naturalWidth||256,h=img.naturalHeight||256;
      const scale=248/Math.max(w,h);
      ctx.drawImage(img,x+128-w*scale/2,y+128-h*scale/2,w*scale,h*scale);
      atlas.needsUpdate=true;
      invalidate();
    };
    img.src=slide.image;
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      vertices.push(i*pitch+.52+(u-.5)*2.22,.84+v*2.22,.206);
      uv.push((x+4+u*248)/1024,1-(y+252-v*248)/768);
    }
    return img;
  });
  const windowsGeo=keep(new T.BufferGeometry());
  windowsGeo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  windowsGeo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  root.add(new T.Mesh(windowsGeo,keep(new T.MeshBasicMaterial({map:atlas}))));
  const mid=(count-1)*pitch/2;
  const entrances=[],bounds=[],chimneys=[];
  const doorMaterial=keep(new T.MeshStandardMaterial({color:0x542e22}));
  const doorShape=keep(new T.BoxGeometry(.94,2.49,.08).translate(-.47,0,0));
  const shapes={
    block:new T.BoxGeometry(),tree:new T.DodecahedronGeometry(.5),
    hip:new T.CylinderGeometry(.18,.71,1,4).rotateY(Math.PI/4),
    drum:new T.CylinderGeometry(.5,.5,1,16),
    dome:new T.SphereGeometry(.5,16,8,0,Math.PI*2,0,Math.PI/2)
  };
  const groups=new Map(),pose=new T.Object3D();
  function add(shape,color,x,y,z,w,h,d,lit=false){
    const id=(z>=10?'front-':'')+shape+(lit?'Lit':'');
    if(!groups.has(id))groups.set(id,{shape,lit,parts:[]});
    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.updateMatrix();
    groups.get(id).parts.push([pose.matrix.clone(),color]);
  }
  const box=(...args)=>add('block',...args);
  const plaster=[0xe5ac80,0x98b5aa,0xe5c6a0,0xc29184,0xe4b596,0xb7bab1];
  const tile=[0xa14932,0xbd5937,0x874737,0xc3724d,0x406665];
  const trim=[0x74364a,0x28574e,0x834638];
  const stone=0xe8d0ad,road=0x776e68,iron=0x473a36,leaf=[0x537647,0x75944f,0x365e4b];
  let seed=131;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  function tree(x,z,h=3){
    add('drum',0x74624d,x,.12,z,1.65,.25,1.65);
    box(0x694433,x,h*.38,z,.2,h*.76,.2);
    for(let k=0;k<3;k++)add('tree',leaf[k],x+Math.sin(k*2.1)*.49,h*(.73+k*.12),z+Math.cos(k*2.1)*.38,1.65,1.95,1.66);
  }
  function house(x,z,w,d,h,i,shop=false){
    const front=z+d/2;
    box(plaster[i%plaster.length],x,h/2,z,w,h,d);
    box(stone,x,h-.22,z,w+.18,.22,d+.22);
    add('hip',tile[i%tile.length],x,h+.63,z,w+.24,1.32,d+.26);
    box(0x764332,x,h+1.3,z,w*.32,.12,d*.28);
    box(stone,x+w*.29,h+.67,z-.65,.55,1.64,.5);
    box(iron,x+w*.29,h+1.51,z-.65,.66,.14,.64);
    if(i%3===0)chimneys.push([x+w*.29,h+1.6,z-.65]);
    for(let y=h-1.24;y>1;y-=2.25){
      for(let j=-1;j<=1;j++){
        const px=x+j*w*.29;
        box(iron,px,y,front,.93,1.35,.09);
        box(0x587175,px,y,front+.06,.73,1.14,.07,true);
        box(stone,px,y-.7,front+.1,1.1,.11,.3);
      }
      box(0x465956,x+w/2,y,z,.1,1.1,d*.56,true);
    }
    if(shop){
      box(trim[i%3],x,1.92,front+.12,w-.35,3.66,.28);
      box(0xfad6a0,x+.52,1.94,front+.29,3.35,2.56,.1,true);
      bounds.push(new T.Box3(new T.Vector3(x-w/2,0,z-d/2),new T.Vector3(x+w/2,h+1.3,front+1.5)));
      box(0xf1ae67,x-1.92,1.5,front+.28,1.03,2.88,.2,true);
      const door=new T.Mesh(doorShape,doorMaterial);
      door.position.set(x-1.45,1.54,front+.46);
      entrances.push(door);
      root.add(door);
      box(0x5e756f,x-1.92,1.93,front+.39,.82,1.43,.05,true);
      box(stone,x-1.92,.14,front+.44,1.37,.28,.91);
      box(stone,x+.52,.78,front+.35,3.47,.16,.57);
      for(let j=-4;j<=4;j++)box(j%2?stone:trim[i%3],x+j*.49,3.82,front+.88,.49,.27,1.67);
      box(stone,x,3.46,front+.26,w,.14,.51);
    }
  }
  // Distinct blocks and side streets, with a pedestrian arcade down the spine.
  box(road,mid,-.39,0,174,.48,128);
  for(const z of [-41,-26,-11,16,31,46]){
    for(let block=-3;block<=3;block++){
      const cx=mid+block*24;
      box(0xc3ab8e,cx,-.12,z,20,.28,11.6);
      for(let j=0;j<4;j++){
        const x=cx+(j-1.5)*4.6;
        if((block+j+z)%7===0){
          tree(x,z,4);tree(x+1,z+3);continue;
        }
        house(x,z,4.46,6+random()*2,3.8+random()*(z===16?2:6),Math.floor(random()*60));
      }
      tree(cx-8.8,z+4.6);tree(cx+8.8,z+4.6);
    }
  }
  const walk=keep(new T.BoxGeometry(count*pitch+.4,.25,10.8));
  const tex=walk.attributes.uv;
  for(let i=0;i<tex.count;i++)tex.setXY(i,tex.getX(i)*count,tex.getY(i)*.54);
  const sidewalk=new T.Mesh(walk,floor);
  sidewalk.position.set(mid,-.135,-.45);
  sidewalk.receiveShadow=true;
  root.add(sidewalk);
  for(let i=0;i<count;i++){
    // The thin setback keeps the close-range plaster in front of the shell.
    house(i*pitch,-2.96,pitch-.18,5.6,5.4+i%3*.48,i,true);
  }
  // The street renderer recycles three bays. These lower detail storefronts
  // are only exposed when the camera has cleared their awnings.
  box(road,mid,.016,7.4,132,.03,4.9);
  for(let i=-24;i<=24;i++){
    box(0xecd5ad,mid+i*2.35,.04,7.4,1.08,.018,.085);
    if(i%2===0)tree(mid+i*2.35,10.55,2.3+random());
    if(i>=-5 && i<5){
      const x=mid+(i+.5)*pitch;
      box(iron,x,1.16,4.74,.082,2.32,.082);
      add('drum',0xffda92,x,2.43,4.74,.35,.49,.35,true);
      add('hip',iron,x,2.76,4.74,.59,.22,.59);
    }
  }
  for(const x of [mid-9,mid+13]){
    for(let j=0;j<7;j++)box(0xe5d5bf,x,.045,5.56+j*.6,1.8,.026,.28);
  }
  for(const [x,z,c] of [[-1,6.1,0xffbb42],[17,8.6,0x93404f],[40,6.1,0xeed9ac],[58,8.6,0x23817b]]){
    box(c,x,.54,z,2.96,.72,1.38);
    box(0x314553,x,.99,z,1.87,.56,1.21);
    box(c,x,1.31,z,1.94,.12,1.25);
    for(const dx of [-.94,.94])box(iron,x+dx,.29,z,.5,.5,1.45);
  }
  const waterUniforms={uTime:{value:0}};
  const waterMat=keep(new T.ShaderMaterial({
    uniforms:waterUniforms,
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`
      varying vec2 vUv;
      uniform float uTime;
      void main(){
        vec2 p=vUv*2.-1.;
        float d=length(p);
        float ripple=sin(d*24.-uTime*4.2)*exp(-d*1.8)*.5+.5;
        vec3 deep=vec3(.18,.44,.52), foam=vec3(.78,.94,.98);
        gl_FragColor=vec4(mix(deep,foam,ripple*.42+smoothstep(.88,1.,d)*.25),1.);
      }`
  }));
  const fountainJets=[];
  for(const x of [mid-35,mid+35]){
    const z=-1;
    add('drum',stone,x,.27,z,6,.6,6);
    const basin=new T.Mesh(keep(new T.CircleGeometry(2.72,32).rotateX(-Math.PI/2)),waterMat);
    basin.position.set(x,.685,z);
    root.add(basin);
    add('drum',stone,x,1.22,z,.77,1.44,.77);
    add('drum',stone,x,1.96,z,2.42,.32,2.42);
    fountainJets.push([x,2.14,z]);
    for(const side of [-1,1])tree(x+side*2.9,z-3.2,3.5);
  }
  const jetCoords=new Float32Array(fountainJets.length*16*3);
  const jetGeo=keep(new T.BufferGeometry());
  jetGeo.setAttribute('position',new T.BufferAttribute(jetCoords,3));
  const fountainSpray=new T.Points(jetGeo,keep(new T.PointsMaterial({
    color:0xe8f9ff,size:.18,transparent:true,opacity:.72,depthWrite:false
  })));
  root.add(fountainSpray);
  for(const x of [mid-13,mid+12]){
    box(0xd69669,x,5.6,-11,3.76,11.2,3.76);
    for(const h of [8.1,11.25])box(stone,x,h,-11,4.3,.34,4.3);
    for(let j=-1;j<=1;j++)box(iron,x+j,9.75,-9.1,.66,2.04,.2);
    add('dome',0x467d78,x,11.36,-11,4.19,5.2,4.19);
    add('drum',0xe0ae55,x,14.27,-11,.14,1.36,.14);
  }
  const brickMaps=miniatureBrickMaps(keep,2);
  const solid=keep(new T.MeshStandardMaterial({
    roughness:.84,normalMap:brickMaps.normalMap,roughnessMap:brickMaps.roughMap,normalScale:new T.Vector2(.38,.38)
  }));
  const windows=keep(new T.MeshStandardMaterial({
    roughness:.18,metalness:.28
  }));
  const foreground=new T.Group();
  root.add(foreground);
  for(const [name,{shape,lit,parts}] of groups){
    const mesh=keep(new T.InstancedMesh(keep(shapes[shape]),lit?windows:solid,parts.length));
    mesh.name=name;
    parts.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,new T.Color(color));});
    mesh.castShadow=!lit;mesh.receiveShadow=true;
    (name.startsWith('front-')?foreground:root).add(mesh);
  }
  root.visible=false;
  const picker=new T.Raycaster(),hit=new T.Vector3();
  function pick(camera,x,y){
    picker.setFromCamera({x,y},camera);
    let distance=Infinity,index=-1;
    bounds.forEach((box,i)=>{
      if(picker.ray.intersectBox(box,hit)){
        const d=hit.distanceToSquared(camera.position);
        if(d<distance){distance=d;index=i;}
      }
    });
    return index;
  }
  // Buoyant wind-bent smoke wisps rising gently from overhead rooftop chimneys.
  const plumeCoords=new Float32Array(chimneys.length*5*3);
  const plumeGeo=keep(new T.BufferGeometry());
  plumeGeo.setAttribute('position',new T.BufferAttribute(plumeCoords,3));
  const smoke=new T.Points(plumeGeo,keep(new T.PointsMaterial({
    color:0xf4eae4,size:.42,transparent:true,opacity:.26,depthWrite:false
  })));
  root.add(smoke);

  const doorVelocities=new Float32Array(Math.max(1,count));
  let simClock=0;
  function openDoor(selected,dt){
    let moving=false;
    if(dt>0 && (chimneys.length || fountainJets.length)){
      simClock+=dt;
      waterUniforms.uTime.value=simClock;
      const attr=smoke.geometry.attributes.position;
      let idx=0;
      for(let c=0;c<chimneys.length;c++){
        const [cx,cy,cz]=chimneys[c];
        for(let p=0;p<5;p++){
          const life=((simClock*.24+c*.19+p*.2)%1);
          const driftX=life*life*1.4+.12*Math.sin(simClock*1.7+p+c);
          attr.setXYZ(idx++,cx+driftX,cy+life*2.1,cz-.35*life);
        }
      }
      attr.needsUpdate=true;
      const spray=fountainSpray.geometry.attributes.position;
      let sIdx=0;
      for(let j=0;j<fountainJets.length;j++){
        const [fx,fy,fz]=fountainJets[j];
        for(let k=0;k<16;k++){
          const a=(k/16)*Math.PI*2;
          const phase=(simClock*.95+k*.0625+j*.3)%1;
          const rad=1.95*phase;
          const arcY=fy+.7*phase-2.15*phase*phase;
          spray.setXYZ(sIdx++,fx+Math.cos(a)*rad,Math.max(.7,arcY),fz+Math.sin(a)*rad);
        }
      }
      spray.needsUpdate=true;
    }
    entrances.forEach((door,i)=>{
      const target=i===selected?1.24:0;
      const next=damp(doorVelocities,i,door.rotation.y,target,dt,10);
      door.rotation.y=next;
      if(Math.abs(next-target)>.003 || Math.abs(doorVelocities[i])>.003)moving=true;
      else {door.rotation.y=target;doorVelocities[i]=0;}
    });
    return moving;
  }
  return {root,windows,foreground,pick,openDoor,dispose(){for(const img of images)img.onload=null;}};

}
