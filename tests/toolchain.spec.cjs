// No app, credentials, external resources or production data are required.
const {test,expect,chromium,webkit}=require('@playwright/test');
const path=require('node:path');

test('Rapier gravity and collision',async()=>{
  const R=require('@dimforge/rapier3d-compat');
  await R.init();
  const world=new R.World({x:0,y:-9.81,z:0});
  try {
    world.createCollider(R.ColliderDesc.cuboid(2,.1,2));
    const body=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(0,3,0));
    world.createCollider(R.ColliderDesc.ball(.5),body);
    for(let i=0;i<150;i++)world.step();
    expect(body.translation().y).toBeCloseTo(.6,1);
  } finally {world.free();}
});

test('glTF Transform deduplication and GLB round trip',async()=>{
  const {Document,NodeIO}=require('@gltf-transform/core');
  const {dedup}=require('@gltf-transform/functions');
  const {ALL_EXTENSIONS}=require('@gltf-transform/extensions');
  const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc=new Document();
  doc.createBuffer();
  const scene=doc.createScene();
  for(let i=0;i<2;i++){
    const pos=doc.createAccessor().setType('VEC3').setArray(new Float32Array([0,0,0,1,0,0,0,1,0]));
    const mesh=doc.createMesh().addPrimitive(doc.createPrimitive().setAttribute('POSITION',pos));
    scene.addChild(doc.createNode().setMesh(mesh).setTranslation([i,0,0]));
  }
  await doc.transform(dedup());
  const copy=await io.readBinary(await io.writeBinary(doc));
  expect(copy.getRoot().listNodes()).toHaveLength(2);
  expect(copy.getRoot().listAccessors()).toHaveLength(1);
});

test('Theatre project, camera property and Studio entry point',async()=>{
  const {getProject}=require('@theatre/core');
  const project=getProject('Craftified test');
  const camera=project.sheet('Gallery').object('Camera',{zoom:1});
  camera.initialValue={zoom:2};
  expect(camera.value.zoom).toBe(2);
  expect(typeof require('@theatre/studio').default.initialize).toBe('function');
});

for(const engine of [chromium,webkit]){
  test(engine.name()+' scroll timeline and graphics probe',async()=>{
    const desktop=engine===chromium;
    const browser=await engine.launch(desktop?{channel:'chrome'}:{});
    try {
      const page=await browser.newPage(desktop?{}:{isMobile:true,hasTouch:true,viewport:{width:390,height:844}});
      const files={
        '/three.js':'three/build/three.module.min.js',
        '/three.core.min.js':'three/build/three.core.min.js'
      };
      await page.route('https://fixture.invalid/**',route=>{
        const file=files[new URL(route.request().url()).pathname];
        return file?route.fulfill({path:path.resolve('node_modules',file),contentType:'text/javascript'}):
          route.fulfill({contentType:'text/html',body:'<meta name="viewport" content="width=device-width"><body style="height:3000px"><div id="box"></div></body>'});
      });
      await page.goto('https://fixture.invalid/');
      for(const lib of ['gsap','ScrollTrigger'])await page.addScriptTag({path:require.resolve('gsap/dist/'+lib+'.js')});
      const result=await page.evaluate(async()=>{
        gsap.registerPlugin(ScrollTrigger);
        gsap.to('#box',{x:100,ease:'none',scrollTrigger:{start:0,end:400,scrub:true}});
        ScrollTrigger.refresh();
        scrollTo(0,200);
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        ScrollTrigger.update();
        const T=await import('/three.js');
        const canvas=document.createElement('canvas');
        const gl=canvas.getContext('webgl2');
        const info={x:gsap.getProperty('#box','x'),revision:T.REVISION,webgl:!!gl};
        if(!gl)return info;
        const renderer=new T.WebGLRenderer({canvas,context:gl});
        renderer.setSize(32,32);
        const scene=new T.Scene(), camera=new T.PerspectiveCamera(50,1,.1,10);
        camera.position.z=2;
        const mesh=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.7}));
        scene.add(mesh,new T.HemisphereLight(0xffffff,0xffffff,2));
        const pixel=new Uint8Array(4);
        function sample(){
          renderer.render(scene,camera);
          gl.readPixels(16,16,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
          return Array.from(pixel);
        }
        info.lit=sample()[0];
        mesh.material.dispose();
        mesh.material=new T.ShaderMaterial({
          vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader:'void main(){gl_FragColor=vec4(0.,1.,0.,1.);}'
        });
        info.shader=sample();
        mesh.geometry.dispose();mesh.material.dispose();renderer.dispose();
        return info;
      });
      console.log(engine.name(),result);
      expect(result.x).toBeCloseTo(50,0);
      expect(result.revision).toBe('182');
      if(desktop)expect(result.webgl).toBe(true);
      if(result.webgl){
        expect(result.lit).toBeGreaterThan(0);
        expect(result.shader).toEqual([0,255,0,255]);
      }
    }finally{await browser.close();}
  });
}

test('Theatre Studio edits a camera in a disposable browser',async()=>{
  const browser=await chromium.launch({channel:'chrome'});
  try{
    const page=await browser.newPage();
    await page.route('**/*',r=>r.request().url()==='https://fixture.invalid/'?
      r.fulfill({contentType:'text/html',body:'<body></body>'}):r.abort());
    await page.goto('https://fixture.invalid/');
    // Load only the three local CommonJS bundles, with no website build step.
    for(const pkg of ['@theatre/dataverse','@theatre/core','@theatre/studio']){
      const src=require('node:fs').readFileSync(require.resolve(pkg),'utf8');
      await page.addScriptTag({content:`
        window.modules ||= {};
        (function(module,require,process){
          const exports=module.exports;
          ${src}
          window.modules["${pkg}"]=module.exports;
        })({exports:{}},name=>window.modules[name],{env:{NODE_ENV:"development"}});`});
    }
    const zoom=await page.evaluate(async()=>{
      const studio=window.modules['@theatre/studio'].default;
      studio.initialize({usePersistentStorage:false});
      const project=window.modules['@theatre/core'].getProject('Isolated scene');
      const camera=project.sheet('Preview').object('Camera',{zoom:1});
      await project.ready;
      studio.transaction(({set})=>set(camera.props.zoom,2));
      return camera.value.zoom;
    });
    expect(zoom).toBe(2);
  }finally{await browser.close();}
});
