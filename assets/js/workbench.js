// A decorative layer only. The original work stays in its own accessible image.
export function decorate(stage, craft) {
  const canvas=document.createElement('canvas');
  canvas.className='atelier-desk';canvas.dataset.studio=craft;
  canvas.setAttribute('aria-hidden','true');
  stage.prepend(canvas);
  const c=canvas.getContext('2d');
  if(!c)return;
  const photo=craft==='photo'||craft==='film', ink=craft==='writing', yarn=craft==='yarn';
  const warm=ink||yarn;
  canvas.width=1200;canvas.height=900;
  c.scale(2,2);
  let seed=719;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  function wash(x,y,w,h,colors){
    const g=c.createLinearGradient(x,y,x+w,y+h);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function rect(x,y,w,h,r,color){
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  function disc(x,y,r,colors){
    const g=c.createRadialGradient(x-r*.27,y-r*.35,1,x,y,r);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  function shade(on){
    c.shadowColor=on?'#160510aa':'transparent';
    c.shadowOffsetX=8;c.shadowOffsetY=14;c.shadowBlur=14;
  }
  const metal=['#382822','#d29b58','#fff1bf','#ae7038','#523328'];
  rect(0,0,600,450,0,wash(0,0,440,450,photo?['#444656','#151524','#35202e']:warm?['#d49e74','#9b5c47','#472336']:['#b68470','#724253','#392331']));
  // Overhead studio desk lamp bloom + corner falloff + central print contact shadow.
  const lamp=c.createRadialGradient(300,145,18,300,205,360);
  lamp.addColorStop(0,'#ffe7c42e');
  lamp.addColorStop(.55,'#ffe0ba0e');
  lamp.addColorStop(1,'#14040e42');
  c.fillStyle=lamp;c.fillRect(0,0,600,450);
  const plinth=c.createRadialGradient(300,242,40,300,245,215);
  plinth.addColorStop(0,'#13040e52');
  plinth.addColorStop(.68,'#13040e24');
  plinth.addColorStop(1,'#13040e00');
  c.fillStyle=plinth;c.fillRect(0,0,600,450);
  // Fibres and directional grain are generated once per opening.
  for(let i=0;i<700;i++){
    const y=random()*450,x=random()*600;
    c.strokeStyle=i%2?'#fff4ce13':'#270e1e20';c.lineWidth=random()*.8;
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+60,y+random()*5,x+(warm?240:40)*random(),y+2);c.stroke();
  }
  function brush(x,y,a,color,pen=false){
    c.save();c.translate(x,y);c.rotate(a);
    shade(true);
    rect(-4,0,8,174,4,wash(-4,0,8,0,['#2f2020',color,'#43262b']));
    shade(false);
    rect(-5,-23,10,32,2,wash(-5,0,10,0,metal));
    for(const y of [-20,3,6])rect(-5,y,10,.8,0,'#43262b');
    c.fillStyle=pen?wash(-5,0,10,0,metal):wash(0,-45,0,23,[color,'#85472f','#361e1a']);
    c.beginPath();c.moveTo(-5,-23);c.quadraticCurveTo(-9,-35,0,-53);c.quadraticCurveTo(8,-38,5,-23);c.fill();
    if(pen)rect(-.6,-52,1.2,18,0,'#392331');
    c.restore();
  }
  if(craft==='resin'){
    // Brass jump rings and pressed petals.
    for(let j=0;j<9;j++){
      const x=j%2?560:35,y=88+j*36;
      c.save();c.translate(x,y);c.rotate(j*5);shade(true);
      c.strokeStyle=wash(-23,-12,42,30,metal);c.lineWidth=4;
      c.beginPath();c.arc(0,0,21,0,Math.PI*2);c.stroke();shade(false);
      for(let k=0;k<6;k++){
        c.rotate(Math.PI/3);
        c.fillStyle=wash(0,0,0,15,['#ab5c69',j%2?'#ffd5dd':'#fff4dd']);
        c.beginPath();c.ellipse(0,9,4,8,0,0,Math.PI*2);c.fill();
      }
      disc(0,0,5,['#fffdd4','#ca6c32']);c.restore();
    }
  }else if(craft==='mandala'){
    c.save();c.translate(557,295);
    c.strokeStyle='#f7d5a6';c.lineWidth=1;
    for(let i=0;i<36;i++){
      c.rotate(Math.PI/18);c.beginPath();
      c.moveTo(0,14);c.quadraticCurveTo(-18,74,0,121);c.quadraticCurveTo(18,74,0,14);c.stroke();
    }
    c.restore();
    brush(40,86,-.14,'#211623',true);brush(57,235,.22,'#a48b67',true);
  }else if(craft==='clay'){
    for(const [x,y] of [[20,136],[572,320]]){
      shade(true);disc(x,y,81,['#c87a45','#62362a','#dfa775']);shade(false);
      disc(x,y,70,['#603529','#ba623e','#ffe3b6']);
      for(let r=24;r<69;r+=6){
        c.strokeStyle='#39181246';c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke();
      }
      c.strokeStyle='#fff4dd52';c.lineWidth=2;
      c.beginPath();c.arc(x,y,74,Math.PI*1.08,Math.PI*1.58);c.stroke();
      c.lineWidth=1;
    }
  }else if(craft==='music'){
    for(const x of [5,540]){
      rect(x,72,55,336,5,'#2a1a19');
      for(let j=0;j<14;j++){
        rect(x+2,74+j*24,51,22,2,'#f4e9ce');
        if(![2,6].includes(j%7))rect(x,91+j*24,30,11,2,'#17151a');
      }
    }
  }else if(craft==='gift'){
    for(const x of [24,571]){
      shade(true);rect(x-13,0,26,450,0,wash(x-13,0,26,0,metal));shade(false);
      for(const side of [-1,1]){
        c.strokeStyle=wash(0,168,0,66,metal);c.lineWidth=10;
        c.beginPath();c.ellipse(x,200+side*27,13,29,.43,0,Math.PI*2);c.stroke();
      }
    }
  }else if(photo){
    c.save();c.translate(39,128);c.rotate(-.18);shade(true);
    rect(-39,-200,78,410,2,'#17121c');shade(false);
    for(let j=-10;j<=10;j++)for(const x of [-36,30])rect(x,j*19,6,10,1,'#9f8070');
    for(let j=-2;j<3;j++)rect(-26,j*80-32,52,69,1,wash(0,0,28,22,['#453032','#81484b']));
    c.restore();
    for(const r of [66,58,53,48,45,34,32,24])disc(574,319,r,['#6d8889','#233248','#120e1a','#938075','#120d14']);
    // Multi-coated optical lens flare arcs.
    c.save();c.lineCap='round';
    c.strokeStyle='#7ee8fa45';c.lineWidth=3.2;
    c.beginPath();c.arc(574,319,17,Math.PI*1.12,Math.PI*1.52);c.stroke();
    c.strokeStyle='#e8a4ff3d';c.lineWidth=2.2;
    c.beginPath();c.arc(574,319,11,Math.PI*.12,Math.PI*.52);c.stroke();
    c.restore();
  }else if(yarn){
    for(const [x,y,r,light,dark] of [[25,93,58,'#fae7bd','#9c5040'],[572,312,70,'#b8cfc3','#19454d'],[17,184,43,'#f8a490','#782844']]){
      shade(true);disc(x,y,r,[light,dark]);shade(false);
      c.save();c.translate(x,y);c.rotate(x);
      c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.clip();
      for(const [turn,rows] of [[.4,17],[1.22,10],[-.86,6]]){
        c.rotate(turn);
        for(let j=-rows;j<=rows;j++){
          const dy=j*r/16;
          c.beginPath();c.moveTo(-r,dy+r*.21);
          c.quadraticCurveTo(0,dy-r*.44,r,dy+r*.37);
          c.strokeStyle=dark+'ca';c.lineWidth=4;c.stroke();
          c.strokeStyle=light+'c0';c.lineWidth=2.2;c.stroke();
          c.strokeStyle='#fff7d972';c.lineWidth=.85;c.stroke();
        }
      }
      c.restore();
    }
    brush(51,273,.17,'#efbf85',true);
  }else if(ink){
    c.save();c.rotate(-.17);shade(true);rect(-40,35,127,248,3,'#eed2ad');shade(false);
    for(let i=65;i<263;i+=14)rect(0,i,80,1,0,'#7853465a');
    c.restore();
    disc(30,338,42,['#613c4c','#120e21','#db9d6c','#241429']);
    brush(581,137,.2,'#17212c',true);
  }else{
    brush(18,116,-.2,'#e39f61');brush(29,87,-.08,'#2c958e');brush(70,133,.27,'#c84d46');
    for(const [i,color] of ['#d97e46','#ce4157','#267980','#dbaf48'].entries()){
      const y=138+i*63;
      shade(true);disc(566,y,28,['#eddbba','#967052','#efe0c0']);shade(false);
      disc(566,y,23,['#fff6d5',color,color,'#3e2132']);
    }
  }
  c.fillStyle=wash(0,0,470,210,['#ffe7ae50','#ffe7ae09','#25112424']);c.fillRect(0,0,600,450);
  for(let i=0;i<3;i++){
    c.save();c.translate(110*i,0);c.transform(1,0,-.38,1,0,0);
    c.fillStyle=wash(0,0,42,0,['#270d1900','#270d1926','#270d1900']);c.fillRect(0,0,42,450);c.restore();
  }
  if(!navigator.connection?.saveData && !matchMedia('(prefers-reduced-motion: reduce)').matches){
    import('./studio-props.js').then(({model})=>model(stage,canvas,craft)).catch(()=>{});
  }
}
