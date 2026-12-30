import * as THREE from 'three';
// Diving: disalin dari mekanisme RACKO (angka CFG dan pose lengan sama)
export const DIVE={anim:1.6,from:.25,time:.97,air:.3,skid:[.14,.44],range:3.2,reach:.8,radius:1.1,maxY:1.2,hit:[.06,.55],racketMin:.18};
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),clamp=THREE.MathUtils.clamp,smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const wp=o=>o.getWorldPosition(V());
function turn(bone,q){const p=bone.parent.getWorldQuaternion(new THREE.Quaternion()),w=bone.getWorldQuaternion(new THREE.Quaternion());
 bone.quaternion.copy(p.invert().multiply(q).multiply(w));bone.updateWorldMatrix(false,true)}
// dua ujung raket (ruang lokal raket)
export function racketEnds(r){r.updateWorldMatrix(true,true);const inv=r.matrixWorld.clone().invert(),box=new THREE.Box3();
 r.traverse(o=>{if(o.geometry){o.geometry.computeBoundingBox();box.union(o.geometry.boundingBox.clone().applyMatrix4(inv.clone().multiply(o.matrixWorld)))}});
 const s=box.getSize(V()),k=s.x>s.y&&s.x>s.z?'x':s.y>s.z?'y':'z';
 return[box.min,box.max].map(v=>{const p=box.getCenter(V());p[k]=v[k];return p})}
export function racketTip(c){const h=wp(c.b.RightHand),[a,b]=c.ends.map(p=>c.racket.localToWorld(p.clone()));return a.distanceTo(h)>b.distanceTo(h)?a:b}

export function startDive(c,sh,airStep){
 const me=c.root.position,p=sh.p.clone(),v=sh.v.clone();
 for(let i=0;i<240&&p.y>.09;i++)airStep(p,v,1/60); // titik jatuh kok
 let tx=me.x-c.side*2,tz=me.z;if(p.x*c.side>0){tx=p.x;tz=p.z}
 const dx=tx-me.x,dz=tz-me.z,d=Math.hypot(dx,dz),f=d>.1?Math.atan2(dx,dz):c.face,go=clamp(d-DIVE.reach,0,DIVE.range);
 const q=go/DIVE.range,skid=DIVE.skid[0]+(DIVE.skid[1]-DIVE.skid[0])*q,hold=(skid-DIVE.skid[0])*.65;
 c.dive={t:0,f,skid,hold,x0:me.x,z0:me.z,x1:c.side*clamp((me.x+Math.sin(f)*go)*c.side,.55,Math.max(7.3,me.x*c.side)),z1:clamp(me.z+Math.cos(f)*go,-3.8,3.8),hit:false};
 c.ends??=racketEnds(c.racket);
 c.armBase??=['RightArm','RightForeArm','RightHand'].map(n=>new THREE.Quaternion().fromArray(c.act.idle.getClip().tracks.find(t=>t.name.endsWith(n+'.quaternion')).values));
}

// dipanggil setiap frame; true = baru saja mengenai kok
export function updateDive(c,dt,sh){
 const d=c.dive,t=d.t+=dt,p=c.root.position;
 c.saved?.forEach(([q,pos],i)=>{c.mod[i].quaternion.copy(q);c.mod[i].position.copy(pos)});
 c.charging=false;c.swing=c.queued=null;c.charge=0;c.jt=null;c.vel.set(0,0,0);
 c.tilt.quaternion.identity();c.tilt.position.set(0,0,0);
 // gerak: melayang cepat (hanya sedikit melambat), menyentuh lantai, lalu terseret dengan gesekan.
 // makin jauh diving-nya, makin panjang seretannya
 const A=DIVE.air,F=1.25; // F = laju awal dibanding laju saat menyentuh lantai
 const ta=Math.min(t,A),ts=clamp(t-A,0,d.skid);
 const e=(F*ta-(F-1)*ta*ta/(2*A)+ts-ts*ts/(2*d.skid))/((F+1)*A/2+d.skid/2);
 p.set(d.x0+(d.x1-d.x0)*e,0,d.z0+(d.z1-d.z0)*e);
 // selama terseret, klip diperlambat supaya badan masih rebah dan baru bangkit setelah hampir berhenti
 const tc=t-d.hold*clamp((t-.45)/(d.hold+.1),0,1);
 const r=smooth((t-d.hold-.75)/(DIVE.time-.75));
 c.root.rotation.y=d.f+r*Math.atan2(Math.sin(c.face-d.f),Math.cos(c.face-d.f));
 // klip diputar lurus mulai detik .25, kecepatan 1.6x, masuk dengan crossfade .08
 const k=Math.min(t/.08,1);
 for(const n in c.act)c.act[n].setEffectiveWeight(n=='dive'?k:n=='idle'?1-k:0);
 for(const n in c.w)c.w[n]=n=='idle'?1:0;
 c.act.dive.time=Math.min(DIVE.from+tc*DIVE.anim,c.act.dive.getClip().duration-.001);
 c.mixer.update(dt);
 c.saved=c.mod.map(o=>[o.quaternion.clone(),o.position.clone()]);
 // lengan kanan dikunci: ayun cepat ke atas lalu cepat turun
 const dk=smooth(k),s=smooth((t-.05)/.15)*(1-smooth((t-.22)/.16));
 const bones=[c.b.RightArm,c.b.RightForeArm,c.b.RightHand];
 bones.forEach((b,i)=>b.quaternion.slerp(c.armBase[i],dk));
 c.root.updateMatrixWorld(true);
 const yaw=c.root.quaternion;
 const aimAt=(bone,point,a,b)=>{const cur=point().sub(wp(bone)).normalize(),to=V(...a.map((v,i)=>v+(b[i]-v)*s)).normalize().applyQuaternion(yaw);
  turn(bone,new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(cur,to),dk))};
 aimAt(bones[0],()=>wp(bones[1]),[-.45,-.55,.7],[-.3,.6,.75]);
 aimAt(bones[1],()=>wp(bones[2]),[-.2,-.45,.85],[-.1,.9,.45]);
 aimAt(bones[2],()=>racketTip(c),[0,-.15,1],[0,1,0]);
 // ujung raket tidak boleh menembus lantai
 const tip=racketTip(c);
 if(tip.y<DIVE.racketMin){const from=wp(bones[0]),cur=tip.sub(from),len=cur.length(),y=clamp(DIVE.racketMin-from.y,-len,len),
  m=Math.sqrt(len*len-y*y)/(Math.hypot(cur.x,cur.z)||1e-4),to=V(cur.x*m,y,cur.z*m);
  turn(bones[0],new THREE.Quaternion().setFromUnitVectors(cur.normalize(),to.normalize()))}
 let hit=false;
 if(!d.hit&&t>=DIVE.hit[0]&&t<=DIVE.hit[1]&&sh.state=='fly'&&sh.p.x*c.side>0&&sh.p.y<DIVE.maxY&&
  Math.hypot(sh.p.x-p.x-Math.sin(d.f)*DIVE.reach,sh.p.z-p.z-Math.cos(d.f)*DIVE.reach)<DIVE.radius)hit=d.hit=true;
 if(t>=DIVE.time+d.hold){c.dive=null;c.act.dive.setEffectiveWeight(0);c.act.idle.setEffectiveWeight(1);c.legYaw=c.legV=c.goalYaw=0}
 return hit;
}
