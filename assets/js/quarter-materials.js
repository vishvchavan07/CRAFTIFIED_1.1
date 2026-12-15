import * as T from '../vendor/three/three.module.min.js';

const base=new URL('../materials/quarter/',import.meta.url);

// The first frame always has the procedural finishes. Apply all the scans in
// one pass so each surface only needs one shader recompile, including on iOS.
export function fitMaterials({web,scene,street,shopWalls,finishes,floor,stone,plaster,recess,keep,invalidate,disposed}){
  if(navigator.connection?.saveData)return;
  const loader=new T.TextureLoader();
  const maxAniso=web?.capabilities ? Math.min(8,web.capabilities.getMaxAnisotropy()) : 4;
  const paving=street?'stone':'oak';
  const sky=street?'square':'hall';
  const names=[sky,paving,paving+'-normal',paving+'-rough','lime','lime-normal','lime-rough'];
  Promise.all(names.map(async name=>{
    try{
      const tex=await loader.loadAsync(new URL(name+'.webp',base).href);
      if(disposed()){tex.dispose();return;}
      keep(tex);
      if(!name.includes('-'))tex.colorSpace=T.SRGBColorSpace;
      if(name===sky)tex.mapping=T.EquirectangularReflectionMapping;
      else{
        tex.wrapS=tex.wrapT=T.RepeatWrapping;
        tex.anisotropy=maxAniso;
        if(name.startsWith('lime'))tex.repeat.set(2,2);
        else tex.repeat.set(2,street?7:6);
      }
      return tex;
    }catch{return null;}
  })).then(([environment,color,normal,rough,clay,relief,matte])=>{
    if(disposed())return;
    if(environment && !scene.environment){
      if(web){
        const pmrem=new T.PMREMGenerator(web);
        pmrem.compileEquirectangularShader();
        const envRT=pmrem.fromEquirectangular(environment);
        keep(envRT);
        scene.environment=envRT.texture;
        pmrem.dispose();
      }else{
        scene.environment=environment;
      }
    }
    if(color)floor.map=color;
    if(normal){
      floor.normalMap=normal;
      floor.normalScale.setScalar(street ? .88 : .6);
    }
    if(rough)floor.roughnessMap=rough;
    for(const surface of [plaster,stone,...shopWalls]){
      if(clay)surface.map=clay;
      if(relief){
        surface.normalMap=relief;
        surface.normalScale.setScalar(.52);
      }
      if(matte)surface.roughnessMap=matte;
    }
    if(finishes && relief){
      recess.normalMap=relief;
      recess.normalScale.setScalar(.32);
    }
    invalidate();
  });
}

// Thin conservation glass. Combines Schlick Fresnel sky/warm bounce reflections
// with a grazing specular band without darkening the underlying artwork.
export function glazing(keep,street){
  return keep(new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{strength:{value:street ? .115 : .072}},
    vertexShader:`
      varying vec3 eye;
      varying vec3 viewNormal;
      varying vec3 viewDir;
      varying vec2 pane;
      void main(){
        vec4 pos=modelViewMatrix*vec4(position,1.);
        vec3 n=normalize(normalMatrix*normal);
        viewDir=normalize(-pos.xyz);
        viewNormal=n;
        eye=reflect(-viewDir,n);
        pane=uv;
        gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`
      varying vec3 eye;
      varying vec3 viewNormal;
      varying vec3 viewDir;
      varying vec2 pane;
      uniform float strength;
      void main(){
        vec3 r=normalize(eye);
        float cosTheta=clamp(dot(normalize(viewNormal),normalize(viewDir)),0.,1.);
        float fresnel=0.04+0.96*pow(1.-cosTheta,5.);
        float skyMix=smoothstep(-.25,.65,r.y);
        vec3 tint=mix(vec3(1.,.91,.82),vec3(.88,.95,1.),skyMix);
        float x=r.x+r.y*.36+pane.x*.16;
        float windowBand=smoothstep(-.29,-.18,x)*(1.-smoothstep(-.17,-.09,x));
        float light=(windowBand*.85+fresnel*1.35)*strength;
        gl_FragColor=vec4(tint,clamp(light,0.,.38));
      }`
  }));
}
