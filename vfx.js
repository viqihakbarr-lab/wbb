import * as THREE from 'three';
// VFX pukulan, jejak kok, dan angin terbelah
export function makeVFX(S,cam){
 const tex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t};
 const radial=(g,stops,x,y,r)=>{const l=g.createRadialGradient(x,y,0,x,y,r);stops.forEach(s=>l.addColorStop(...s));g.fillStyle=l;g.fillRect(x-r,y-r,r*2,r*2)};
 const flash=tex(128,128,g=>radial(g,[[0,'#fff'],[.25,'#fffc'],[.55,'#cfefff44'],[1,'#fff0']],64,64,64));
 const ring=tex(128,128,g=>radial(g,[[.68,'#fff0'],[.84,'#ffff'],[.9,'#dff4ffcc'],[1,'#fff0']],64,64,64));
 const streak=tex(128,16,g=>{g.scale(8,1);radial(g,[[0,'#ffff'],[.4,'#fffc'],[1,'#fff0']],8,8,8)});
 const live=[],pool=new Map();
 // sprite dipakai ulang supaya shader tidak dikompilasi ulang (penyebab stutter saat memukul)
 const sprite=(map,p)=>{let s=pool.get(map)?.pop();if(!s){s=new THREE.Sprite(new THREE.SpriteMaterial({map,transparent:true,depthWrite:false}));s.renderOrder=5;S.add(s)}s.visible=true;s.position.copy(p);return s};
 const out=u=>1-(1-u)**3, smooth=u=>u*u*(3-2*u);
 // cincin: bidang 3D tegak lurus arah bola (bukan sprite), dipakai ulang
 const Z=new THREE.Vector3(0,0,1),ringPool=[],ringGeo=new THREE.PlaneGeometry(1,1);
 function ringMesh(p,n){let m=ringPool.pop();
  if(!m){m=new THREE.Mesh(ringGeo,new THREE.MeshBasicMaterial({map:ring,transparent:true,depthWrite:false,side:2}));m.renderOrder=5;S.add(m)}
  m.visible=true;m.position.copy(p);m.quaternion.setFromUnitVectors(Z,n);return m}
 function hit(at,vel,power=.5){const p=at.clone(),k=.8+power*.5,dir=vel.clone().normalize();
  const add=(map,life,fn)=>{const s=sprite(map,p);live.push({s,t:0,life,fn});fn(s,0)};
  add(flash,.12,(s,u)=>{s.scale.setScalar(k*(.4+.5*out(u)));s.material.opacity=1-smooth(u)});
  // jangan sampai cincin terlihat setipis garis kalau arah bola menyamping
  const view=cam.position.clone().sub(p).normalize(),n=dir.clone();if(n.dot(view)<0)view.negate();
  if(n.dot(view)<.38)n.addScaledVector(view,.38-n.dot(view)).normalize();
  const m=ringMesh(p,n);
  live.push({s:m,t:0,life:.22,ring:true,fn:(m,u)=>{m.scale.setScalar(k*(.55+.8*out(u)));m.position.copy(p).addScaledVector(dir,.3*out(u));
   m.material.opacity=.85*Math.min(1,.5+u*8)*(1-u*u)}});
  // percikan menyembur searah laju bola, dalam kerucut
  const count=Math.min(8,5+Math.floor(power*2+Math.random()*2)),inv=cam.quaternion.clone().invert();
  for(let i=0;i<count;i++){const sd=new THREE.Vector3().randomDirection().multiplyScalar(.6).add(dir).normalize();
   const c=sd.clone().applyQuaternion(inv),a=Math.atan2(c.y,c.x),flat=Math.max(.35,Math.hypot(c.x,c.y));
   const len=(.3+Math.random()*.4)*flat,far=.6+Math.random()*.5;
   add(streak,.24+Math.random()*.12,(s,u)=>{s.material.rotation=a;
    s.position.copy(p).addScaledVector(sd,k*(.2+far*out(u)));
    s.scale.set(k*len*Math.sin(Math.PI*Math.min(1,.25+u*.75))+.01,.05*(1-u)+.006,1);s.material.opacity=1-u*u*u})}
 }
 // bekas jatuh di lantai
 const marks=[];
 function land(at,r){const m=new THREE.Mesh(new THREE.CircleGeometry(r,40).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({color:0x2f8cff,transparent:true,opacity:0,depthWrite:false}));
  m.position.set(at.x,.015,at.z);m.renderOrder=1;S.add(m);marks.push({m,t:0})}
 // pita menghadap kamera dengan warna + alpha per titik
 function ribbon(n,order){const g=new THREE.BufferGeometry(),pos=new Float32Array(n*6),col=new Float32Array(n*8),idx=[];
  for(let i=0;i<n-1;i++){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,4));g.setIndex(idx);
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:2}));
  m.frustumCulled=false;m.renderOrder=order;m.visible=false;S.add(m);
  const t=new THREE.Vector3(),sd=new THREE.Vector3();
  m.set=(pts,width,alpha,[r,gr,b])=>{for(let i=0;i<n;i++){const p=pts[i];
    t.subVectors(pts[Math.max(0,i-1)],pts[Math.min(n-1,i+1)]);sd.subVectors(cam.position,p).cross(t).normalize().multiplyScalar(width(i/(n-1)));
    pos.set([p.x+sd.x,p.y+sd.y,p.z+sd.z,p.x-sd.x,p.y-sd.y,p.z-sd.z],i*6);
    const a=alpha(i/(n-1));col.set([r,gr,b,a,r,gr,b,a],i*8)}
   g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true;m.visible=true};
  return m}
 const TN=20,glow=ribbon(TN,2),core=ribbon(TN,3),wind=Array.from({length:7},(_,i)=>Object.assign(ribbon(12,4),{off:i/7,a:0,cyc:-1}));
 let time=0;
 function update(dt,hist,v,fade=1){
  time+=dt;
  for(let i=marks.length-1;i>=0;i--){const e=marks[i];e.t+=dt;const m=e.m;
   m.scale.setScalar(.4+.6*out(Math.min(1,e.t/.18)));m.material.opacity=.45*Math.min(1,e.t/.06)*(1-smooth(THREE.MathUtils.clamp((e.t-2)/.8,0,1)));
   if(e.t>2.8){S.remove(m);m.geometry.dispose();marks.splice(i,1)}}
  for(let i=live.length-1;i>=0;i--){const e=live[i];e.t+=dt;const u=e.t/e.life;
   if(u>=1){e.s.visible=false;const m=e.s.material.map;if(e.ring)ringPool.push(e.s);else{pool.has(m)||pool.set(m,[]);pool.get(m).push(e.s)}live.splice(i,1)}else e.fn(e.s,u)}
  const speed=v.length(),on=hist.length>1;glow.visible=core.visible=on;wind.forEach(w=>w.visible=false);
  if(!on)return;
  const pts=Array.from({length:TN},(_,i)=>hist[Math.min(i,hist.length-1)]),f=THREE.MathUtils.clamp((speed-3)/9,0,1);
  const head=u=>THREE.MathUtils.smoothstep(u,0,.18); // 0 di kok, penuh sedikit di belakangnya
  glow.set(pts,u=>.11*(1-u)*(.12+.88*head(u)),u=>(.16+.14*f)*(1-u)*head(u)*fade,[.45,.85,1]);
  core.set(pts,u=>.035*(1-u)*(.12+.88*head(u)),u=>.85*(1-u)**1.5*head(u)*fade,[1,1,1]);
  // angin terbelah di depan kepala kok, hanya saat melaju cepat
  const k=THREE.MathUtils.clamp((speed-7)/4,0,1);if(!k)return;
 const p=hist[0],d=v.clone().normalize(),e1=d.clone().cross(cam.position.clone().sub(p)).normalize(),e2=d.clone().cross(e1);
  wind.forEach((w,j)=>{ // helai angin mengalir dari kepala ke belakang, acak tiap siklus
   const t=time*(3.4+j*.23)+w.off,c=Math.floor(t),life=t-c;
   if(c!=w.cyc){w.cyc=c;w.a=(j%2?Math.PI:0)+(Math.random()-.5)*1.5;w.len=.3+Math.random()*.25;w.r=.17+Math.random()*.12}
   w.set(Array.from({length:12},(_,i)=>{const u=Math.max(0,life*1.2-.2)+i/11*w.len,
     rad=.02+w.r*Math.sqrt(u)+.018*u*Math.sin(u*14-time*30+j),a=w.a+u*.6;
    return p.clone().addScaledVector(d,.18-u*.85).addScaledVector(e1,Math.cos(a)*rad).addScaledVector(e2,Math.sin(a)*rad)}),
    u=>.003+.015*Math.sin(Math.PI*u),u=>.8*k*fade*Math.sin(Math.PI*life)*Math.sin(Math.PI*(.1+.9*u)),[.93,.98,1])});
 }
 // tebasan angin mengikuti kepala raket: bilah tipis (warna sama dengan buntut kok) + garis tepi putih + 1 helai angin
 function strip(n,order){const g=new THREE.BufferGeometry(),pos=new Float32Array(n*6),col=new Float32Array(n*8),idx=[];
  for(let i=0;i<n-1;i++){const k=i*2;idx.push(k,k+1,k+2,k+1,k+3,k+2)}
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(col,4));g.setIndex(idx);
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:2}));
  m.frustumCulled=false;m.renderOrder=order;m.visible=false;S.add(m);
  m.set=(fn,[r,gr,b])=>{for(let i=0;i<n;i++){const[A,B,a,a2]=fn(i/(n-1));pos.set([A.x,A.y,A.z,B.x,B.y,B.z],i*6);col.set([r,gr,b,a,r,gr,b,a2],i*8)}
   g.attributes.position.needsUpdate=g.attributes.color.needsUpdate=true;m.visible=true};
  return m}
 const trails=new Map(),LIFE=.18,SN=32;
 function slash(key,dt,tip,hand,active){
  let t=trails.get(key);if(!t){t={s:[],last:null,fan:strip(SN,3),edge:strip(SN,4),air:strip(SN,4)};trails.set(key,t)}
  for(const e of t.s)e.age+=dt;
  t.s=t.s.filter(e=>e.age<LIFE);
  const now={a:tip.clone(),b:tip.clone().lerp(hand,.6),age:0};
  if(active){if(t.s.length&&t.s[0].age>dt*1.5)t.s.length=0; // ayunan baru, jangan disambung ke yang lama
   if(!t.s.length&&t.last)t.s.push({...t.last,age:dt});
   t.s.unshift(now)}
  t.last=now;
  t.fan.visible=t.edge.visible=t.air.visible=false;if(t.s.length<2)return;
  const ca=new THREE.CatmullRomCurve3(t.s.map(e=>e.a)),cb=new THREE.CatmullRomCurve3(t.s.map(e=>e.b));
  const fade=1-smooth(Math.min(1,t.s[0].age/LIFE)),taper=u=>Math.sin(Math.PI*Math.min(1,.12+u*.88));
  const at=u=>{const a=ca.getPoint(u),b=cb.getPoint(u);return[a,b,b.clone().sub(a)]}; // d: dari ujung raket ke arah tangan
  t.fan.set(u=>{const[a,,d]=at(u);return[a,a.clone().addScaledVector(d,1-.55*u),.6*(1-u)**1.1*fade,0]},[.45,.85,1]);
  t.edge.set(u=>{const[a,,d]=at(u),n=d.normalize();return[a.clone().addScaledVector(n,-.008),a.clone().addScaledVector(n,.045*taper(u)*(1-u)),.95*(1-u)**1.2*fade,.7*(1-u)**1.2*fade]},[1,1,1]);
  t.air.set(u=>{const[a,,d]=at(Math.min(1,u*.75+.06)),n=d.normalize(),o=-.09-.04*u;
   return[a.clone().addScaledVector(n,o),a.clone().addScaledVector(n,o+.013*taper(u)),.5*taper(u)*(1-u)*fade,.5*taper(u)*(1-u)*fade]},[.93,.98,1]);
 }
 return{hit,land,update,slash};
}
