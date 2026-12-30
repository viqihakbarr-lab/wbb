// layar pilih karakter: tata letak memakai koordinat referensi 1672x941 lalu diskala ke layar
import * as THREE from 'three';
import {hudSVG,starsSVG,layoutHUD} from './hud.js';
const INFO=[
 {name:'Kazu',pic:'kazu/kazuprofile',type:'Speed Type',star:4,text:'Fast. Focused. Always one step ahead.'},
 {name:'Heda',pic:'heda/hedaprofil',type:'Power Type',star:4,text:'Calm eyes, heavy smashes.'}];
const CSS=`body.sel>*:not(canvas):not(#cs){display:none!important}
#cs{position:fixed;left:0;top:0;width:100%;height:100%;overflow:hidden;pointer-events:none}
#cs .b{pointer-events:all;cursor:pointer}`;
export function chooseCharacter({R,S,AS,sunV,roster}){
 return new Promise(done=>{
  const L=new THREE.Scene(), cam=new THREE.PerspectiveCamera(30,1,.1,50), tl=new THREE.TextureLoader();
  // warna asli tanpa lapisan pucat. Lantai = ubin (diambil dari floorch) sampai kaki latar + lingkaran tengah di atasnya
  const make=(w,h,draw,src)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const t=new THREE.CanvasTexture(c);t.colorSpace=src?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=R.capabilities.getMaxAnisotropy();
   if(src){const im=new Image();im.onload=()=>{draw(c.getContext('2d'),im);t.needsUpdate=true};im.src=''+src+'.webp'}else draw(c.getContext('2d'));return t};
  const bg=make(1448,784,(g,im)=>g.drawImage(im,0,0),'bgch');L.background=bg;
  const tiles=make(512,256,(g,im)=>g.drawImage(im,487,64,472,226,0,0,512,256),'floorch');
  tiles.wrapS=tiles.wrapT=THREE.MirroredRepeatWrapping;tiles.repeat.set(48/1.96,20/.94);
  const far=make(4,256,g=>{const l=g.createLinearGradient(0,0,0,256);l.addColorStop(0,'#000');l.addColorStop(.4,'#fff');g.fillStyle=l;g.fillRect(0,0,4,256)});
  const flat=(w,d,z,y,o)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,...o}));m.position.set(0,y,z);L.add(m);return m};
  flat(48,20,-6,-.004,{map:tiles,alphaMap:far}).renderOrder=-3; // ujung belakang z=-16 memudar ke latar
  const soft=make(256,256,g=>{const l=g.createRadialGradient(128,128,70,128,128,128);l.addColorStop(0,'#fff');l.addColorStop(1,'#000');g.fillStyle=l;g.fillRect(0,0,256,256)});
  const floor=flat(6,4.5,0,0,{map:make(1448,1086,(g,im)=>g.drawImage(im,0,0),'floorch'),alphaMap:soft});floor.renderOrder=-2;
  const sun=new THREE.DirectionalLight(0xfff0dd,2.2);sun.position.set(2,5,4);sun.castShadow=true;
  const shadow=new THREE.Mesh(floor.geometry,new THREE.ShadowMaterial({opacity:.25}));shadow.position.y=.002;shadow.receiveShadow=true;
  L.add(sun,shadow,new THREE.HemisphereLight(0xffffff,0x9a90e0,1.6));
  // cuplikan lapangan asli untuk tiap karakter
  const snap=c=>{const W=840,H=360,v=new THREE.PerspectiveCamera(25,W/H,.1,100);v.position.set(5.6,1.9,5);v.lookAt(2.2,1.15,0);v.updateMatrixWorld();
   const ratio=R.getPixelRatio();R.setPixelRatio(2);R.setSize(W,H,false);
   S.add(c.root);c.root.position.set(3,0,.3);c.root.rotation.set(0,-Math.PI/2,0);
   const run=c.act.run,idle=c.act.idle;run.setEffectiveWeight(1);idle.setEffectiveWeight(0);run.time=run.getClip().duration*.3;c.mixer.update(0);
   sunV.value.set(.4,.8,.5).normalize();AS.value=H/W;roster.forEach(o=>o.root.visible=o===c);R.setRenderTarget(null);R.render(S,v);
   const out=document.createElement('canvas');out.width=W;out.height=H;const g=out.getContext('2d');g.drawImage(R.domElement,0,0,W,H);
   // jejak pukulan: kok melesat dari dekat raket
   const to=p=>{p.project(v);return[(p.x+1)/2*W,(1-p.y)/2*H]},[x0,y0]=to(new THREE.Vector3(2.3,1.45,.1)),[x1,y1]=to(new THREE.Vector3(.2,2.1,-.6));
   const l=g.createLinearGradient(x0,y0,x1,y1);l.addColorStop(0,'#8fd8ff00');l.addColorStop(1,'#fff');g.fillStyle=l;g.shadowColor='#7fd0ff';g.shadowBlur=22;
   g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1-9);g.lineTo(x1,y1+9);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(x1,y1,11,0,7);g.fill();
   run.setEffectiveWeight(0);idle.setEffectiveWeight(1);run.time=0;c.mixer.update(0);
   roster.forEach(o=>o.root.visible=true);R.setPixelRatio(ratio);R.setSize(innerWidth,innerHeight);return out};
  const shots=roster.map(snap);
  const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
  const holder=document.createElement('div');holder.innerHTML=hudSVG(INFO.map(d=>d.pic.split('/').pop()+'.webp'));const ui=holder.firstElementChild;
  document.body.append(ui);document.body.classList.add('sel');
  const $=id=>ui.querySelector('#'+id);let sel=0,yaw=0,drag=null;
  const urls=shots.map(c=>c.toDataURL());
  const pick=i=>{sel=i;yaw=0;const d=INFO[i],c=roster[i];
   roster.forEach(o=>o.root.removeFromParent());L.add(c.root);c.root.position.set(0,0,0);c.root.rotation.set(0,0,0);
   $('p1').setAttribute('transform',`translate(${i*137} 0)`);
   $('nm').textContent=$('n2').textContent=d.name;$('ty').textContent=d.type;$('st').innerHTML=starsSVG(d.star);$('tx').textContent=d.text;
   $('shot').setAttribute('href',urls[i]);$('thumb').setAttribute('href',urls[i])};
  ui.querySelectorAll('[data-i]').forEach(b=>b.onclick=()=>{pick(+b.dataset.i);$('p1').animate([{opacity:0,filter:'brightness(2)'},{opacity:1,filter:'brightness(1)'}],{duration:260,easing:'ease-out'})});
  const down=e=>{if(e.target===R.domElement)drag=e.clientX},move=e=>{if(drag!==null){yaw+=(e.clientX-drag)*.012;drag=e.clientX}},up=()=>drag=null;
  const key=e=>{e.stopImmediatePropagation();if(e.key=='Enter'||e.key=='Escape')e.preventDefault();
   if(e.key=='ArrowLeft'||e.key=='a')pick(0);if(e.key=='ArrowRight'||e.key=='d')pick(1);if(e.key=='q')yaw-=.3;if(e.key=='e')yaw+=.3;if(e.key=='Escape')pick(0);if(e.key=='Enter')finish()};
  const on=[['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',up],['keydown',key]];
  on.forEach(([n,f])=>addEventListener(n,f,true));
  function finish(){R.setAnimationLoop(null);on.forEach(([n,f])=>removeEventListener(n,f,true));roster.forEach(o=>{S.add(o.root)});ui.remove();style.remove();document.body.classList.remove('sel');done(sel)}
  $('ok').onclick=finish;$('bk').onclick=()=>pick(0);pick(0);
  let last=performance.now();
  R.setAnimationLoop(now=>{const dt=Math.min(.033,Math.max(0,(now-last)/1000));last=now;layoutHUD(ui);const c=roster[sel],k=innerWidth/innerHeight<1.15?innerWidth/800:Math.min(innerWidth/1672,innerHeight/941),w=innerWidth/k,h=innerHeight/k,x0=(1672-w)/2,y0=(941-h)/2;
   // latar: tepi bawah gambar di y=694 pada bingkai 1672x941
   const iw=Math.max(1672,w);bg.repeat.set(w/iw,h/905);bg.offset.set((1-w/iw)/2,(694-y0-h)/905);
   cam.fov=2*Math.atan(620/1756)*180/Math.PI;cam.aspect=1672/1240;cam.setViewOffset(1672,1240,x0,y0,w,h);
   cam.position.set(0,.49,4.18);cam.lookAt(0,.49,0);cam.updateMatrixWorld();
   c.root.rotation.y=yaw;c.mixer.update(dt);AS.value=innerHeight/innerWidth;sunV.value.copy(sun.position).normalize().transformDirection(cam.matrixWorldInverse);
   R.setRenderTarget(null);R.render(L,cam)});
 });
}
