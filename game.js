import {initUI,loadPrefs} from './ui.js';
const prefs=loadPrefs();
// level lawan AI: delay=waktu reaksi, miss=peluang luput, noise=ketidaktepatan posisi, speed=laju lari, jump=peluang lompat,
// smash=peluang pukulan keras (kalau kok setinggi smashY), aim=peluang mengincar tempat kosong, softT/hardT=lama terbang kok (kecil = kencang)
const LEVELS={
 easy:{delay:.36,miss:.3,noise:1,speed:.66,jump:.08,smash:.15,smashY:2.4,aim:0,softT:1.45,hardT:1.15},
 medium:{delay:.18,miss:.16,noise:.5,speed:.82,jump:.3,smash:.5,smashY:2.2,aim:0,softT:1.25,hardT:.95},
 hard:{delay:.09,miss:.06,noise:.3,speed:.96,jump:.55,smash:.7,smashY:2,aim:.55,softT:1.14,hardT:.82},
 pro:{delay:.03,miss:.015,noise:.14,speed:1.08,jump:.85,smash:.85,smashY:1.9,aim:.9,softT:1.02,hardT:.72}};
import {startDive,updateDive,racketEnds,racketTip} from './dive.js';
import {makeVFX} from './vfx.js';
import {makePost} from './post.js';
import {makeNetWind} from './net.js';
import * as THREE from 'three';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {makeStands} from './bangku.js';
import {makeFloorReflection} from './reflect.js';
import {chooseCharacter} from './select.js';
import {makeFreeCam} from './freecam.js';
import './feel.js';
// ===== PARAMETER (ubah jika pose kurang pas) =====
const P={speed:4.7, smashLean:.45, airArch:.36, legYawMax:Math.PI/2, lockSmooth:.07, legYawOffset:0, turnSmooth:18, runRate:1.48, accel:21, lean:.09,
 headYawMax:1.1, headPitchMax:.6, headUpMax:1.15, headYawOffset:0, headPitchOffset:0,
 racketLen:.68, racketRoll:0, palm:.6, palmDepth:.025, gripTilt:.3, wristMax:1.2, gripOffset:new THREE.Vector3(0,0,0), gripCurl:.9,
 camDist:12.6, camHeight:9.8, camLookY:0, strideScale:1.15, maxCadence:2.2, airSpeed:.6, headFade:5, headBehind:1.9, legSmooth:.11, runbPhase:0, camYaw:.13, camSmooth:.7};
// pukulan & fisika kok (angka dari RACKO)
const HIT={drag:.09,chargeMax:.2,smashMin:6.5,smashMax:12,smashHigh:7,netClear:1.42,power:6,
 swingBoost:.13,swingEase:.08,swingSlow:.6,swingFast:2.8,hitFrom:.02,hitTo:.18,
 bodyR:1.3,bodyLow:.8,bodyHigh:2.45,shuttleR:.12,aiDelay:.18,aiMiss:.16};
// fase lompat (detik): antisipasi sampai takeoff, mendarat di land, bisa dipotong mulai cancel
const J={takeoff:.05,land:.7,cancel:.76,end:1.05,height:1.55}; // gravitasi lompat = 8*height/(udara^2) ≈ 29
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z), UP=V(0,1,0), G=7, NET=1.3, WS=1.2 /* pelebaran lapangan */, $=id=>document.getElementById(id);
const clamp=THREE.MathUtils.clamp, damp=(k,dt)=>1-Math.exp(-k*dt);

const R=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});R.info.autoReset=false;
// resolusi dinamis: tajam selama FPS aman, turun otomatis kalau berat
let prMax=Math.min(Math.max(devicePixelRatio,1.5),2), prMin=Math.min(devicePixelRatio,1),pr=prMax,prCap=prMax;R.setPixelRatio(pr);
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;document.body.prepend(R.domElement);
const post=makePost(R);
const S=new THREE.Scene(), cam=new THREE.PerspectiveCamera(42,1,.1,200);
const resize=()=>{R.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.fov=cam.aspect<1.5?2*Math.atan(.62/cam.aspect)*57.3:42;cam.updateProjectionMatrix()};
addEventListener('resize',resize);resize();
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
S.background=canvasTex(4,256,(g)=>{const l=g.createLinearGradient(0,0,0,256);l.addColorStop(0,'#3f74e8');l.addColorStop(.5,'#8cc4ff');l.addColorStop(1,'#ffe9f2');g.fillStyle=l;g.fillRect(0,0,4,256)});
S.fog=new THREE.Fog(0xcfcaff,30,75);
S.add(new THREE.HemisphereLight(0xfff6ee,0x8f86e0,1.55));
const sun=new THREE.DirectionalLight(0xffeccb,2.35);sun.position.set(6,12,5);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-14,right:14,top:13,bottom:-13});sun.shadow.normalBias=.03;sun.shadow.bias=-.0004;sun.shadow.radius=3;S.add(sun);
const grad=new THREE.DataTexture(new Uint8Array([120,185,255]),3,1,THREE.RedFormat);grad.needsUpdate=true;
const toon=(o)=>new THREE.MeshToonMaterial({gradientMap:grad,...o});
function box(w,h,d,color,x,y,z){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),toon({color}));m.position.set(x,y,z);m.castShadow=y<3;m.receiveShadow=true;S.add(m);return m}

// ---- lantai + refleksi ----
const tl=new THREE.TextureLoader();
// lapangan.webp baru (1535x753): tepi luar garis lapangan ada di x 32..1503 (panjang/X), y 32..725 (lebar/Z),
// titik tengah lapangan di x 767.5, y 378.5. Seluruh gambar dipetakan ke meter pakai skala itu, lalu digeser (offX,offZ)
// biar titik tengah net persis jatuh di (0,0) dunia.
const LW=1535,LH=753,L0X=32,L1X=1503,L0Y=32,L1Y=725;
const kx=13.4/(L1X-L0X), kz=6.1/(L1Y-L0Y), courtW=LW*kx, courtD=LH*kz;
const offX=((L0X+L1X)/2)*kx-courtW/2, offZ=courtD/2-((L0Y+L1Y)/2)*kz;
const court=tl.load('lapangan.webp');court.colorSpace=THREE.SRGBColorSpace;court.anisotropy=R.capabilities.getMaxAnisotropy();
const cg=new THREE.PlaneGeometry(courtW,courtD);cg.rotateX(-Math.PI/2);cg.scale(1,1,WS);
const cm=new THREE.Mesh(cg,toon({map:court}));cm.position.set(-offX,0,offZ*WS);cm.receiveShadow=true;S.add(cm);
// ---- lantai marmer: mengelilingi lapangan, cukup besar biar kamera dari sudut manapun gak pernah kehabisan lantai
// (dibatasi radius ~85 krn kabut/fog udah nutup total mulai jarak 75, jadi di luar itu gapapa gak kelihatan juga) ----
{const FW=48, FD=34, FZ=-3, TILE=8; // hanya seluas yang terlihat kamera; satu gambar marble = 8x8 kotak 1 m
 const fTex=tl.load('marble.webp');fTex.colorSpace=THREE.SRGBColorSpace;
 fTex.wrapS=fTex.wrapT=THREE.RepeatWrapping;fTex.repeat.set(FW/TILE,FD/TILE);fTex.anisotropy=R.capabilities.getMaxAnisotropy();
 const fg=new THREE.PlaneGeometry(FW,FD);fg.rotateX(-Math.PI/2);
 const fm=new THREE.Mesh(fg,toon({map:fTex}));fm.position.set(0,-.004,FZ);fm.receiveShadow=true;fm.renderOrder=1;S.add(fm)}
// ---- dinding keliling arena: segmen wall.fbx disusun berderet (instancing, ringan) ----
const GAP=2; // jarak dinding dari tepi lapangan (1 kotak ubin = 1 m)
const INX=courtW/2+GAP, INZ=courtD*1.2/2+GAP; // setengah ukuran ruang dalam
const WALL={x:INX,z:INZ,h:.9,t:.22};
{const d='', src=await new FBXLoader().loadAsync(d+'wall.fbx');src.updateMatrixWorld(true);let m0;src.traverse(o=>{if(o.isMesh)m0=o});
 const g=m0.geometry.clone().applyMatrix4(m0.matrixWorld);g.computeBoundingBox();
 const b=g.boundingBox,size=b.getSize(new THREE.Vector3()),mid=b.getCenter(new THREE.Vector3());g.translate(-mid.x,-b.min.y,-mid.z);
 const k=WALL.h/size.y;WALL.t=size.z*k;
 const load=(f,srgb)=>{const t=tl.load(d+f);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=R.capabilities.getMaxAnisotropy();return t};
 const SINK=.095, ky=(WALL.h+SINK)/size.y; // bawah model tidak rata: ditanam sedikit, tinggi yang terlihat tetap WALL.h
 const mat=toon({map:load('walla.webp',1),normalMap:load('walln.webp')});
 WALL.x=INX+WALL.t/2;WALL.z=INZ+WALL.t/2;
 const list=[],o=new THREE.Object3D(),{x:X,z:Z}=WALL,H=INX/2,P2=Math.PI/2;
 // [x, z, arah ke dalam arena]; separuh kiri memperlihatkan sisi BELAKANG ke dalam, separuh kanan sisi DEPAN
 for(const[x,z,inward]of[[-H,-Z,0],[H,-Z,0],[-H,Z,Math.PI],[H,Z,Math.PI],[-X,0,P2],[X,0,-P2]]){
  o.position.set(x,-SINK,z);o.rotation.y=inward+(x<0?Math.PI:0);o.scale.set((x&&!z?2*INZ:INX)/size.x,ky,k);o.updateMatrix();list.push(o.matrix.clone())}
 const w=new THREE.InstancedMesh(g,mat,list.length);list.forEach((m,i)=>w.setMatrixAt(i,m));
 w.castShadow=w.receiveShadow=true;w.frustumCulled=false;S.add(w)}
// ---- tribun penonton kiri & kanan ----
await makeStands(S,R,toon,WALL.z,WALL.t);
// kok memantul di dinding: bulu menyerap energi, jadi pantulannya lemah lalu jatuh
function wallHit(p,v,ox,oy,oz){const R0=.11,top=WALL.h+R0;if(p.y>=top)return;
 const xi=WALL.x-WALL.t/2,xo=WALL.x+WALL.t/2,zi=WALL.z-WALL.t/2,zo=WALL.z+WALL.t/2;
 const ax=Math.abs(p.x),az=Math.abs(p.z);
 if(ax<=xi-R0&&az<=zi-R0||ax>=xo+R0||az>=zo+R0)return;
 if(oy>=top){p.y=top;v.y=Math.abs(v.y)*.22;v.x*=.6;v.z*=.6; // mendarat di atas dinding: menggelinding jatuh
  if(xi-R0<ax&&(ax-WALL.x)**2<(az-WALL.z)**2)v.x+=Math.sign(p.x)*(ax<WALL.x?-.9:.9);else v.z+=Math.sign(p.z)*(az<WALL.z?-.9:.9);return}
 for(const[a,b,old,oldB,inner,outer,outB]of[['x','z',ox,oz,xi-R0,xo+R0,zo+R0],['z','x',oz,ox,zi-R0,zo+R0,xo+R0]]){
  const o=Math.abs(old),n=Math.abs(p[a]),s=Math.sign(old)||1;if(Math.abs(oldB)>=outB)continue;
  const face=o<=inner&&n>inner?inner:o>=outer&&n<outer?outer:null;if(face===null)continue;
  p[a]=s*face;v[a]*=-.28;v[b]*=.65;v.y*=.7}}
// ---- aset karakter ----
const fl=new FBXLoader(), load=u=>fl.loadAsync(u);
const texCache={}, tex=(u,srgb)=>texCache[u]??=(()=>{const t=tl.load(u);if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t})();
const base='';
const diving=await new FBXLoader().loadAsync('diving.fbx');
const [idle,run,runb,jump,rk,dgl,dgr]=await Promise.all(['idle.fbx','run.fbx','runb.fbx','jump.fbx',base+'raketkazu.fbx','dgnlkiri.fbx','dgnlkanan.fbx'].map(load));
function hull(g){const h=g.clone(),p=h.attributes.position,n=h.attributes.normal,m=new Map(),K=i=>p.getX(i).toFixed(5)+p.getY(i).toFixed(5)+p.getZ(i).toFixed(5);
 for(let i=0;i<p.count;i++){const k=K(i);(m.get(k)||m.set(k,V()).get(k)).add(V().fromBufferAttribute(n,i))}
 for(let i=0;i<p.count;i++){const v=m.get(K(i)).clone().normalize();n.setXYZ(i,v.x,v.y,v.z)}return h}
const OW={value:.0019}, AS={value:1}; // outline ditipiskan sedikit (sebelumnya .0024, kegedean)
// outline karakter: warnanya versi gelap dari tekstur bagian itu, tipis di sisi terang dan tebal di sisi bayangan
function inkOutline(map,alt){const m=new THREE.MeshBasicMaterial({map,side:THREE.BackSide});
 m.onBeforeCompile=s=>{Object.assign(s.uniforms,{OW,AS,sunV});
  s.vertexShader='uniform float OW,AS;uniform vec3 sunV;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n#ifdef USE_SKINNING\n{vec3 on=normalize(-transformedNormal);float w=mix(1.55,.6,smoothstep(-.5,.7,dot(on,sunV)));gl_Position.xy+=normalize(on.xy+1e-5)*vec2(AS,1.)*OW*w*gl_Position.w;}\n#endif');
  let f=s.fragmentShader;
  if(alt)f=f.replace('#include <map_fragment>','#include <map_fragment>\n{vec3 c=diffuseColor.rgb;float skin=step(c.b*1.15,c.r)*step(.18,c.r);diffuseColor.rgb=mix(c.gbr*1.6+.04,c,skin);}');
  s.fragmentShader=f.replace('#include <opaque_fragment>','outgoingLight=diffuseColor.rgb*diffuseColor.rgb*vec3(.30,.24,.42)+diffuseColor.rgb*.10+vec3(.012,.006,.035);\n#include <opaque_fragment>')};
 m.customProgramCacheKey=()=>'ink'+!!alt;return m}
const edge=new THREE.ShaderMaterial({uniforms:{OW,AS},side:THREE.BackSide,
 vertexShader:'uniform float OW,AS;void main(){vec3 n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.xy+=normalize(n.xy+1e-5)*vec2(AS,1.)*OW*gl_Position.w;}',
 fragmentShader:'void main(){gl_FragColor=vec4(.0232,.011,.0595,1.);\n#include <colorspace_fragment>\n}'});
S.children.filter(o=>o.geometry?.type=='BoxGeometry').forEach(o=>o.add(new THREE.Mesh(hull(o.geometry),edge)));
// ---- cel shading gaya anime ----
const sunV={value:V()};
function anime(mat,alt){mat.onBeforeCompile=s=>{s.uniforms.sunV=sunV;
 let f='uniform vec3 sunV;\n'+s.fragmentShader;
 if(alt)f=f.replace('#include <map_fragment>','#include <map_fragment>\n{vec3 c=diffuseColor.rgb;float skin=step(c.b*1.15,c.r)*step(.18,c.r);diffuseColor.rgb=mix(c.gbr*1.6+.04,c,skin);}');
 s.fragmentShader=f.replace('#include <opaque_fragment>',`{
 // bayangan jatuh (termasuk bayangan badan sendiri) dari shadow-map matahari
 float sh=1.;
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
 if(receiveShadow){DirectionalLightShadow ds=directionalLightShadows[0];sh=getShadow(directionalShadowMap[0],ds.shadowMapSize,ds.shadowBias,ds.shadowRadius,vDirectionalShadowCoord[0]);}
 #endif
 float nl=dot(normal,sunV), direct=min(smoothstep(-.04,.08,nl),smoothstep(.25,.75,sh));
 float high=smoothstep(.55,.68,nl)*direct;
 vec3 wn=inverseTransformDirection(normal,viewMatrix);
 vec3 albedo=diffuseColor.rgb;
 // 3 tingkat: bayangan ungu kebiruan, warna tengah, sorot hangat
 vec3 shade=mix(vec3(.55,.45,.72),vec3(.68,.66,.95),wn.y*.5+.5);
 vec3 c=albedo*mix(shade,vec3(1.02,.99,.97),direct);
 c*=1.+high*vec3(.20,.16,.10);
 c+=albedo*max(-wn.y,0.)*(1.-direct)*vec3(.04,.16,.14); // pantulan cahaya lantai
 // rim light searah matahari (kuat di sisi terang) + rim langit tipis
 float fr=1.-saturate(dot(normal,normalize(vViewPosition)));
 float edgeR=smoothstep(.60,.72,fr);
 c+=edgeR*smoothstep(0.,.5,nl)*sh*(albedo*.5+.22)*vec3(1.,.93,.82);
 c+=edgeR*(1.-direct)*saturate(wn.y+.4)*vec3(.07,.11,.24);
 c=mix(vec3(dot(c,vec3(.299,.587,.114))),c,1.14);
 outgoingLight=c;}
 #include <opaque_fragment>`)};
 mat.customProgramCacheKey=()=>'anime'+!!alt;mat.normalScale?.set(.35,.35);return mat}
function racketModel(){let src;rk.updateMatrixWorld(true);rk.traverse(o=>{if(o.isMesh)src=o});
 const g=src.geometry.clone().applyMatrix4(src.matrixWorld);g.computeBoundingBox();const b=g.boundingBox, k=P.racketLen/(b.max.y-b.min.y);g.scale(k,k,k);
 // area jaring/senar (disisihkan dari outline backside supaya tidak ada segitiga gelap menembus celah jaring):
 // sebelumnya potongan terlalu sempit di bagian bawah jaring (z>.55 & elips kecil), jadi sisa outline di situ
 // masih kebawa dan tampak seperti bercak hitam menembus jaring -> area potong diperlebar ke bawah & sedikit ke samping
 const NET_Z0=.28, NET_CY=.69, NET_RX=.185, NET_RZ=.225, NET_R=.95;
 const q=src.geometry.attributes.position, keep=[];
 for(let i=0;i<q.count;i+=3){const x=(q.getX(i)+q.getX(i+1)+q.getX(i+2))/3,z=(q.getZ(i)+q.getZ(i+1)+q.getZ(i+2))/3;
  if(!(z>NET_Z0&&Math.hypot(x/NET_RX,(z-NET_CY)/NET_RZ)<NET_R))keep.push(i,i+1,i+2)}
 const eg=g.clone();eg.setIndex(keep);
 const d=base+'raketkazu';const m=new THREE.Mesh(g,toon({map:tex(d+'a.webp',1),normalMap:tex(d+'n.webp'),side:2}));m.material=anime(m.material);m.material.map.anisotropy=8;m.add(new THREE.Mesh(hull(eg),edge));m.castShadow=true;return m}

const netWind=makeNetWind(3.83);
// ---- net: satu model tiang diklon kiri-kanan + jaring transparan ----
{const POLE=1.34, SLIM=1.08, TOP=1.3, BOTTOM=.55, Z=3.9, d='';
 const src=await load(d+'net.fbx');src.updateMatrixWorld(true);let m0;src.traverse(o=>{if(o.isMesh)m0=o});
 const g=m0.geometry.clone().applyMatrix4(m0.matrixWorld);g.scale(POLE*SLIM,POLE,POLE*SLIM); // tiang dirampingkan, tinggi tetap pas dengan pita net
 const mat=anime(toon({map:tex(d+'neta.webp',1),normalMap:tex(d+'netan.webp')})), hg=hull(g);
 for(const side of[1,-1]){const p=new THREE.Mesh(g,mat);p.castShadow=p.receiveShadow=true;p.add(new THREE.Mesh(hg,edge));
  p.position.z=side*Z;p.rotation.y=side>0?0:Math.PI;S.add(p)} // pengait di atas tiang menghadap ke jaring
 // jaring: dulu dipotong manual jadi 2 bagian dari jaring.webp dengan skala yang salah, jadi sebagian besar
 // jaring hilang/ketindih dan cuma kelihatan secuil di tengah. Diganti: satu bidang utuh sepanjang net,
 // teksturnya jaringtile.webp (potongan presisi 90 periode kotak-kotak dari jaring.webp, ujung kiri & kanannya
 // sudah pas nyambung) diulang terus pakai RepeatWrapping, jadi kotak jaringnya tetap persegi & penuh di semua panjang net.
 const len=2*(Z-.072*SLIM*POLE/1.624);
 const map=tex(d+'jaringtile.webp',1);map.anisotropy=R.capabilities.getMaxAnisotropy();
 map.wrapS=THREE.RepeatWrapping;map.wrapT=THREE.ClampToEdgeWrapping;map.repeat.x=len/(5.0587*(TOP-BOTTOM)/.812); // 5.0587 = lebar dunia nyata jaringtile.webp (diturunkan dari tinggi net asli)
 const nmat=new THREE.MeshBasicMaterial({map,color:0xeeeeee,transparent:true,alphaTest:.08,depthWrite:false,side:THREE.DoubleSide});
 const q=new THREE.PlaneGeometry(len,TOP-BOTTOM,96,8);
 const n=new THREE.Mesh(q,nmat);n.rotation.y=Math.PI/2;n.position.set(0,(TOP+BOTTOM)/2,0);n.castShadow=true;S.add(n);
 netWind.add(n,'z',(p,i)=>-p.getX(i),BOTTOM,TOP);
 // kamera game melihat net hampir sejajar bidangnya, jadi pita atas & bawah diberi ketebalan
 const tape=new THREE.MeshBasicMaterial({color:0xc3ccf7});
 for(const y of[TOP-.04,BOTTOM+.04]){const t=new THREE.Mesh(new THREE.BoxGeometry(.06,.07,len,1,1,64),tape);t.position.y=y;t.castShadow=true;S.add(t);
  netWind.add(t,'x',(p,i)=>p.getZ(i),BOTTOM,TOP)}}
async function makeChar(id,x){
 const alt=false,dir='';
 const o=await load(dir+id+'.fbx');
 const mat=anime(toon({map:tex(dir+id+'a.webp',1),normalMap:tex(dir+id+'n.webp')}),alt);
 const ink=inkOutline(tex(dir+id+'a.webp',1),alt);
 const meshes=[],b={};o.traverse(n=>{if(n.isSkinnedMesh)meshes.push(n);if(n.isBone)b[n.name.replace('mixamorig','')]??=n});
 for(const m of meshes){m.material=mat;m.castShadow=true;m.receiveShadow=true;m.frustumCulled=false;
  const l=new THREE.SkinnedMesh(hull(m.geometry),ink);l.bind(m.skeleton,m.bindMatrix);l.position.copy(m.position);l.quaternion.copy(m.quaternion);l.scale.copy(m.scale);l.frustumCulled=false;m.parent.add(l)}
 o.updateMatrixWorld(true);const wp=n=>n.getWorldPosition(V());
 o.scale.multiplyScalar(1.7/(wp(b.HeadTop_End).y-wp(b.LeftToe_End).y));o.updateMatrixWorld(true);o.position.y=-wp(b.LeftToe_End).y+.02;
 const root=new THREE.Group(), body=new THREE.Group();body.add(o);const tilt=new THREE.Group();tilt.add(body);root.add(tilt);root.position.x=x;S.add(root);
 const rest=b.Hips.position.clone();
 const mixer=new THREE.AnimationMixer(o), act={};
 for(const[k,f]of Object.entries({idle,run,runb,jump,dgl,dgr,dive:diving})){
  const c=f.animations.reduce((a,c)=>c.duration>a.duration?c:a).clone();
  c.tracks=c.tracks.filter(t=>t.name.endsWith('.quaternion')||/Hips\.position$/.test(t.name));
  for(const t of c.tracks)if(t.name.endsWith('.position')){t.values=t.values.slice();for(let i=0;i<t.values.length;i+=3){t.values[i]=rest.x;t.values[i+2]=rest.z;t.values[i+1]*=rest.y/f.getObjectByName('mixamorigHips').position.y;if(k=='jump')t.values[i+1]=Math.min(t.values[i+1],rest.y)}}
  act[k]=mixer.clipAction(c);act[k].play();act[k].setEffectiveWeight(k=='idle'?1:0)}
 act.dive.timeScale=0;act.dive.setEffectiveWeight(0);
 act.jump.setLoop(THREE.LoopOnce);act.jump.clampWhenFinished=true;
 const fingers=Object.entries(b).filter(([n])=>/^RightHand(Index|Middle|Ring|Pinky)[123]$/.test(n)).map(([,n])=>[n,n.quaternion.clone()]);
 const racket=racketModel(), hand=b.RightHand, ws=hand.getWorldScale(V()).x;
 // sumbu genggam dari posisi jari (ruang lokal tulang tangan)
 const F=b.RightHandMiddle1.position.clone().normalize(), A=b.RightHandIndex1.position.clone().sub(b.RightHandPinky1.position).normalize();
 const N=V().crossVectors(A,F).normalize();if(N.clone().applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion())).y>0)N.negate(); // T-pose: telapak menghadap bawah
 const Y=A.clone().addScaledVector(F,P.gripTilt).addScaledVector(N,-A.dot(N)).normalize(), Z=N.clone().addScaledVector(Y,-N.dot(Y)).normalize();
 racket.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(Y,Z),Y,Z)).multiply(new THREE.Quaternion().setFromAxisAngle(UP,P.racketRoll));
 racket.position.copy(b.RightHandMiddle1.position).multiplyScalar(P.palm).addScaledVector(N,P.palmDepth/ws).addScaledVector(P.gripOffset,1/ws);
 racket.scale.setScalar(1/ws);hand.add(racket);
 // sama seperti genggaman raket di atas, tapi untuk tangan kiri (buat posisi kok saat servis di tangan)
 const LF=b.LeftHandMiddle1.position.clone().normalize(), LA=b.LeftHandIndex1.position.clone().sub(b.LeftHandPinky1.position).normalize();
 const LN=V().crossVectors(LA,LF).normalize();if(LN.clone().applyQuaternion(b.LeftHand.getWorldQuaternion(new THREE.Quaternion())).y>0)LN.negate();
 return {root,tilt,body,b,act,mixer,fingers,racket,leftMid:b.LeftHandMiddle1.position.clone(),leftN:LN,side:Math.sign(x),face:-Math.sign(x)*Math.PI/2,vel:V(),y:0,vy:0,legYaw:0,back:false,charge:0,charging:false,swing:null,w:{idle:1,run:0,runb:0,jump:0,dgl:0,dgr:0}};
}
const roster=[await makeChar('kazu',4),await makeChar('heda',-4)];
let [human,ai]=roster;const chars=[human,ai];

const LEG=['Hips','LeftUpLeg','LeftLeg','LeftFoot','LeftToeBase','RightUpLeg','RightLeg','RightFoot','RightToeBase'];
// ukur jarak tempuh satu siklus animasi dari gerak kaki yang menapak
function stride(c,k){const a=c.act[k],dur=a.getClip().duration,f=[c.b.LeftToeBase,c.b.RightToeBase];
 for(const n in c.act)c.act[n].setEffectiveWeight(n==k?1:0);let prev,D=0,Dx=0,Dz=0,re=0,im=0;
 for(let i=0;i<=60;i++){a.time=i/60*dur*.999;c.mixer.update(0);c.root.updateMatrixWorld(true);const p=f.map(n=>n.getWorldPosition(V()));
  if(prev){const j=p[0].y+prev[0].y<p[1].y+prev[1].y?0:1;D+=Math.abs(p[j].z-prev[j].z);Dx+=p[j].x-prev[j].x;Dz+=p[j].z-prev[j].z}
  if(i<60){const d=p[0].y-p[1].y,g=i/60*Math.PI*2;re+=d*Math.cos(g);im+=d*Math.sin(g)}prev=p}
 c.cycle[k]=Math.atan2(im,re)/(Math.PI*2);if(k[0]=='d')D=Math.hypot(Dx,Dz);
 for(const n in c.act)c.act[n].setEffectiveWeight(n=='idle'?1:0);a.time=0;return Math.max(1.2,D)}
for(const c of chars){c.root.updateMatrixWorld(true);c.rest=['RightArm','RightForeArm','RightHand'].map(n=>c.b[n].getWorldQuaternion(new THREE.Quaternion()));}
for(const c of chars){c.cycle={};c.stride={};for(const k of['run','runb','dgl','dgr'])c.stride[k]=stride(c,k);
 c.mod=[...LEG,'Spine','Spine1','Spine2','Neck','Head','RightArm','RightForeArm','RightHand','LeftArm','LeftForeArm','LeftHand',...Object.keys(c.b).filter(n=>/^LeftHand(Thumb|Index|Middle)[123]$/.test(n))].map(n=>c.b[n]).concat(c.fingers.map(f=>f[0]));c.hold=0}

// ---- rotasi tulang dalam ruang dunia ----
const q1=new THREE.Quaternion(),q2=new THREE.Quaternion(),q3=new THREE.Quaternion();
function turn(bone,q){bone.parent.getWorldQuaternion(q1);q2.copy(q1).invert().multiply(q).multiply(q1);bone.quaternion.premultiply(q2)}
const yawQ=(a)=>new THREE.Quaternion().setFromAxisAngle(UP,a);
function aim(bone,child,dir){const a=bone.getWorldPosition(V()),c=child.getWorldPosition(V()).sub(a).normalize();turn(bone,q3.setFromUnitVectors(c,dir));bone.updateWorldMatrix(false,true)}
// pose: lengan atas, lengan bawah, raket (ruang karakter: +z depan, -x kanan)
// pose tangan kanan (ruang karakter: +z depan, -x kanan): lengan atas, lengan bawah, arah raket, arah telapak
const pose=(...a)=>a.map(v=>V(...v).normalize());
const POSE={
 ready:pose([-.45,-.85,.2],[-.05,.15,1],[.15,.85,.5],[.9,-.3,-.1]),
 back:pose([-.85,.15,-.45],[-.25,.95,-.2],[-.15,.2,-1],[1,.1,-.2]),
 // ancang-ancang smash di udara: siku tinggi, raket ditarik jauh ke belakang
 airB:pose([-.8,.22,-.55],[-.2,.95,-.1],[-.08,.72,-.69],[1,.1,-.15]),
 top:pose([-.35,.9,.25],[-.05,1,.2],[0,1,.25],[0,-.25,1]),
 end:pose([-.15,-.25,.95],[.45,-.55,.7],[.65,-.7,.3],[-.2,-.8,-.4]),
 lowB:pose([-.6,-.75,-.3],[-.45,-.85,.15],[-.4,-.7,-.6],[0,-.2,1]),
 lowM:pose([-.35,-.85,.4],[-.1,-.35,.95],[0,-.45,.9],[0,.9,.45]),
 lowE:pose([-.2,-.2,.95],[.1,.7,.7],[.25,.95,-.2],[.9,-.3,.2]),
 // forehand (kok di kanan karakter)
 FB:pose([-.8,-.2,-.5],[-.8,.1,-.6],[-.6,.2,-.8],[-.8,0,.6]),
 FM:pose([-.9,-.3,.3],[-.7,-.15,.7],[-.75,0,.65],[.65,0,.75]),
 FE:pose([-.2,-.15,.95],[.6,.05,.8],[.85,.25,.45],[.45,0,-.85]),
 // backhand (kok di kiri karakter)
 BB:pose([.3,-.35,.75],[.95,-.1,-.15],[.6,.1,-.8],[.8,0,.6]),
 BM:pose([0,-.3,.95],[.55,-.05,.83],[.75,.05,.66],[-.66,0,.75]),
 BE:pose([-.7,-.1,.65],[-.8,.25,.5],[-.8,.45,-.2],[-.25,0,-.95])};
const basis=(a,n)=>{const y=a.clone().normalize(),z=n.clone().addScaledVector(y,-n.dot(y)).normalize();
 return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(y,z),y,z))};
const R0=V(-1,0,0), restU=basis(R0,V(0,0,1)).invert(), restF=basis(R0,V(0,-1,0)).invert();
// orientasi penuh tiap tulang (termasuk puntiran), pergelangan dibatasi supaya tidak patah
function armPose(c,[u,f,r,n]){const[U,F,H]=c.rest;
 const qu=basis(u,f).multiply(restU).multiply(U), qf=basis(f,n).multiply(restF).multiply(F);
 const neutral=qf.clone().multiply(F.clone().invert()).multiply(H), qh=basis(r,n).multiply(c.racket.quaternion.clone().invert());
 const a=neutral.angleTo(qh);return[qu,qf,a>P.wristMax?neutral.slerp(qh,P.wristMax/a):qh]}
const ARM=['RightArm','RightForeArm','RightHand'];
for(const c of chars)c.armQ=armPose(c,POSE.ready);

// ---- kok & aturan ----
const cork=new THREE.Group(), white=toon({color:0xffffff,side:2});
// 16 helai bulu mengembang + dua ikatan benang + kepala gabus
{const pos=[],mk=[],N=16,pt=(a,r,y)=>[Math.cos(a)*r,y,Math.sin(a)*r];
 for(let i=0;i<N;i++){const a=i/N*Math.PI*2,w=Math.PI/N;
  const A=pt(a-w*.45,.038,.02),B=pt(a+w*.45,.038,.02),C=pt(a+w*.95,.098,.155),D=pt(a-w*.95,.098,.155),E=pt(a,.112,.198);
  (i%8?pos:mk).push(...A,...B,...C, ...A,...C,...D, ...D,...C,...E)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();cork.add(new THREE.Mesh(g,white));
 {const m=new THREE.BufferGeometry();m.setAttribute('position',new THREE.Float32BufferAttribute(mk,3));m.computeVertexNormals();cork.add(new THREE.Mesh(m,toon({color:0x8ec5ff,side:2})))}
 const thread=toon({color:0x6fc3ff});for(const[r,y]of[[.056,.055],[.074,.09]]){const m=new THREE.Mesh(new THREE.TorusGeometry(r,.004,6,32),thread);m.rotation.x=Math.PI/2;m.position.y=y;cork.add(m)}
 const head=new THREE.SphereGeometry(.043,16,10,0,Math.PI*2,Math.PI/2,Math.PI/2),base=new THREE.CylinderGeometry(.043,.043,.026,16);base.translate(0,.013,0);
 for(const[geo,color]of[[head,0xfff0c4],[base,0x2f6fd6]]){const m=new THREE.Mesh(geo,toon({color}));cork.add(m)}
 // isi celah antar bulu + garis pemisah bulu
 cork.add(new THREE.Mesh(new THREE.CylinderGeometry(.092,.036,.14,32,1,true).translate(0,.088,0),toon({color:0xd9dcf2,side:2})));
 const ribs=[];for(let i=0;i<N;i++){const a=i/N*Math.PI*2+Math.PI/N;ribs.push(V(...pt(a,.04,.028)),V(...pt(a,.103,.16)))}
 cork.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(ribs),new THREE.LineBasicMaterial({color:0x4a3d7a})));
 // outline tebal (lebar tetap di layar)
 const shape=new THREE.LatheGeometry([[0,-.043],[.031,-.031],[.043,0],[.044,.028],[.07,.09],[.099,.155],[.11,.19],[.1,.199],[0,.17]].map(([x,y])=>new THREE.Vector2(x,y)),32);shape.computeVertexNormals();
 const thick=edge.clone();thick.uniforms={OW:{value:.0032},AS};cork.add(new THREE.Mesh(hull(shape),thick))} // outline kok ditipiskan lagi (sebelumnya .0062, masih tebal)
cork.scale.setScalar(.8);cork.traverse(o=>{if(o.isMesh)o.castShadow=true});S.add(cork); // shadow asli dari shadow-map lampu (sama kaya karakter), bukan bayangan buatan sendiri lagi
// titik terendah kok (relatif terhadap posisinya) untuk arah sumbu tertentu, supaya tidak menembus lantai
const PROFILE=[[0,-.043],[.031,-.031],[.043,0],[.044,.028],[.07,.09],[.099,.155],[.11,.19],[.1,.199]];
function corkLow(){const ay=V(0,1,0).applyQuaternion(cork.quaternion).y,side=Math.sqrt(Math.max(0,1-ay*ay));
 return cork.scale.y*Math.min(...PROFILE.map(([r,y])=>y*ay-r*side))}
// rebah alami: kepala gabus dan bibir bulu sama-sama menyentuh lantai
const LIE=.39; // radian, sudut saat rebah menyamping
const rnd=(a,b)=>a+Math.random()*(b-a);
// saat menghantam lantai: kepala gabus menancap, rok bulu terbawa momentum ke depan
function impact(){let f=V(sh.v.x,0,sh.v.z);const hs=f.length();
 if(hs<.05)f.set(rnd(-1,1),0,rnd(-1,1));f.normalize();
 const a=UP.clone().applyQuaternion(cork.quaternion);
 sh.ground={f,phi:clamp(Math.atan2(a.y,-a.dot(f)),LIE,Math.PI-LIE),w:Math.min(11,hs*1.6+rnd(1.5,3)),turn:(Math.random()<.5?-1:1)*rnd(3,5),spin:9};
 sh.q.copy(cork.quaternion)}
// phi: 0..PI dari condong ke belakang sampai terguling ke depan; gravitasi menarik ke sisi terdekat
function tumble(g,dt){
 for(let i=0;i<4;i++){const h=dt/4;g.w-=30*Math.cos(g.phi)*h;g.phi+=g.w*h;
  const lim=g.phi>Math.PI-LIE?Math.PI-LIE:g.phi<LIE?LIE:null;
  if(lim!==null){g.phi=lim;g.w=Math.abs(g.w)>1.2?-g.w*.34:0}} // bulu membentur lantai lalu goyang kecil
 const flat=Math.abs(Math.cos(g.phi))>.6?1:.25; // setelah rebah, berguling melingkar di sekitar gabus
 g.f.applyAxisAngle(UP,g.turn*flat*dt);g.turn*=Math.exp(-2.6*dt);g.spin*=Math.exp(-6*dt);
 const axis=g.f.clone().multiplyScalar(-Math.cos(g.phi)).setY(Math.sin(g.phi));
 sh.q.premultiply(new THREE.Quaternion().setFromUnitVectors(UP.clone().applyQuaternion(sh.q),axis));
 sh.q.multiply(new THREE.Quaternion().setFromAxisAngle(UP,(g.spin-g.turn*2.4*flat)*dt));
 cork.quaternion.copy(sh.q)}
// di udara: kepala gabus di depan, berputar pada sumbunya, goyang sebentar setelah dipukul
function flySpin(dt){
 if(sh.shots!==sh.poseShot){sh.poseShot=sh.shots;sh.hitT=0}
 sh.hitT+=dt;const speed=sh.v.length();
 if(speed*speed>.2){const to=sh.v.clone().divideScalar(-speed);
  sh.q.premultiply(new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(UP.clone().applyQuaternion(sh.q),to),damp(16,dt)))}
 sh.q.multiply(new THREE.Quaternion().setFromAxisAngle(UP,clamp(speed*1.6,5,11)*dt));
 const side=V(-sh.v.z,0,sh.v.x);if(side.lengthSq()<1e-4)side.set(1,0,0);
 cork.quaternion.setFromAxisAngle(side.normalize(),.38*Math.exp(-7*sh.hitT)*Math.sin(26*sh.hitT)).multiply(sh.q)}
const fx=makeVFX(S,cam);
// penanda titik jatuh + panah arah dari pemain.
// sebelumnya posisi/skala/visibility dipatok ulang persis tiap frame (tanpa interpolasi) jadi kelihatan
// kaku/patah-patah, dan opacity-nya cukup pekat. Sekarang: lebih transparan, dan posisi/skala/rotasi tiap
// chevron di-lerp halus menuju target + fade in/out, bukan dipatok/di-toggle langsung.
const hint=o=>new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:o,depthWrite:false,side:2});
const flatMesh=(g,o)=>{g.rotateX(-Math.PI/2);const m=new THREE.Mesh(g,hint(o));m.position.y=.025;m.visible=false;m.renderOrder=1;m.userData={baseOp:o,vis:0};S.add(m);return m};
const mark=flatMesh(new THREE.RingGeometry(.3,.35,48),.4), markFill=flatMesh(new THREE.CircleGeometry(.3,48),.08);
const chevTex=level=>canvasTex(96,128,(g,w,h)=>{g.beginPath();[[0,0],[.55,0],[1,.5],[.55,1],[0,1],[.45,.5]].forEach(([x,y])=>g.lineTo(x*w,y*h));g.clip();
 g.fillStyle='#fff';const step=12,r=2.8+level*3.6;for(let row=0,y=6;y<h;y+=step*.87,row++)for(let x=row%2*step/2;x<w+step;x+=step){g.beginPath();g.arc(x,y,r,0,7);g.fill()}});
const chevrons=Array.from({length:7},(_,i)=>{const m=flatMesh(new THREE.PlaneGeometry(.45,.62),.3+.22*i/6);m.material.map=chevTex(i/6);m.userData.cur={x:0,z:0,yaw:0,s:0,set:false};return m});
function drawHint(dt){
 const active=prefs.marker&&sh.state=='fly'&&sh.p.y>.1;
 let ok=false,at,m,ux,uz,from,yaw,n,gap,size;
 if(active){at=predict(.09);m=human.root.position;const dx=at.x-m.x,dz=at.z-m.z,d=Math.hypot(dx,dz);
  ok=!(at.x*human.side<=0||d<1.2); // panah hanya saat kok jatuh di sisi pemain
  if(ok){ux=dx/d;uz=dz/d;from=.5;const len=d-.45-from;yaw=Math.atan2(-uz,ux);n=clamp(Math.floor(len/.34),2,7);gap=len/n;size=Math.min(1,gap/.36)}}
 const fade=damp(11,dt),posK=damp(18,dt);
 for(const ring of[mark,markFill]){const u=ring.userData,want=ok?1:0;u.vis+=(want-u.vis)*fade;ring.visible=u.vis>.01;
  if(ok){ring.position.x+=(at.x-ring.position.x)*posK;ring.position.z+=(at.z-ring.position.z)*posK}
  ring.material.opacity=u.baseOp*u.vis}
 for(let i=0;i<chevrons.length;i++){
  const c=chevrons[i],u=c.userData.cur;let slot=-1;
  if(ok)for(let s=0;s<n;s++)if((n==7?s:Math.round(s*6/(n-1)))==i){slot=s;break}
  const want=slot>=0?1:0;c.userData.vis=(c.userData.vis||0)+(want-(c.userData.vis||0))*fade;c.visible=c.userData.vis>.01;
  if(slot>=0){const k=from+gap*(slot+.5),tx=m.x+ux*k,tz=m.z+uz*k; // makin dekat target makin tebal
   if(!u.set){u.x=tx;u.z=tz;u.yaw=yaw;u.s=size;u.set=true}
   u.x+=(tx-u.x)*posK;u.z+=(tz-u.z)*posK;u.s+=(size-u.s)*posK;
   let dy=yaw-u.yaw;dy=Math.atan2(Math.sin(dy),Math.cos(dy));u.yaw+=dy*posK}
  else u.set=false;
  c.position.set(u.x,.03,u.z);c.rotation.y=u.yaw;c.scale.set(u.s,1,u.s);
  c.material.opacity=c.userData.baseOp*c.userData.vis}
}
// kotak servis belakang (jarak dari net, diukur dari garis lapangan)
const BOX={'1':[5.14,6.73],'-1':[5.28,6.68],z:2.5*WS};
const serving=c=>(sh.state=='serve'||sh.state=='toss')&&server==c;
// dulu cuma posisinya yang dipatok ke dalam kotak servis, kecepatannya tidak, jadi kalau input terus
// ditekan ke arah mentok, karakter kelihatan "lari di tempat" (animasi lari tetap jalan padahal diam).
// sekarang begitu posisi kena patok di sumbu itu, kecepatan di sumbu itu juga dipaksa 0 -> animasi balik idle.
function inBox(c){const p=c.root.position,[a,b]=BOX[c.side],x0=p.x,z0=p.z;
 p.x=c.side*clamp(p.x*c.side,a+.08,b-.08);if(p.x!=x0)c.vel.x=0;
 p.z=clamp(p.z,-BOX.z+.08,BOX.z-.08);if(p.z!=z0)c.vel.z=0}
const TOSS=.85; // durasi lempar + tangan kembali turun
// servis lempar (klik kanan): tangan kiri melempar, lalu harus di-smash
function toss(c){const p=sh.p,me=c.root.position;c.b.LeftHand.getWorldPosition(p);p.x=me.x-c.side*.4;p.y=Math.max(p.y,1.2);
 sh.v.set(0,6.2,0);sh.state='toss';sh.rest=false;sh.last=c;sh.shots++;c.raise=TOSS;say(c==human?'Smash sekarang! (klik kiri)':'')}
const sh={p:V(),v:V(),state:'serve',last:null,wait:0,shots:0,rest:false,bounces:0,slide:false,ground:null,q:new THREE.Quaternion(),poseShot:0,hitT:0};const score=[0,0], TRAIL_FADE=.4, trailV=V();let trailK=0;let server=human,clock=0,paused=false;
const say=t=>$('msg').textContent=t;
function reset(){sh.state='serve';sh.wait=1;sh.last=null;sh.rest=false;sh.bounces=0;sh.slide=false;sh.v.set(0,0,0);for(const c of chars){c.dive=null;c.swing=null;c.charging=false;c.queued=null;c.setUsed=false;c.goalYaw=c.legYaw=c.legV=0}server.root.position.x=server.side*5.9;server.vel.set(0,0,0);inBox(server);say(server==human?'Servis: klik kiri (langsung) / klik kanan (lempar lalu smash)':'Lawan servis')}
function point(w){score[w==human?1:0]++;$('s0').textContent=score[0];$('s1').textContent=score[1];server=w;sh.state='dead';sh.wait=1.4;say(w==human?'Poin kamu':'Poin lawan');
 if(Math.max(...score)>=11){say(w==human?'Kamu menang!':'Luna menang');sh.wait=4;sh.over=true}}
// kok asli: melesat cepat, cepat melambat, lalu jatuh curam (hambatan udara ~ v^2)
function airStep(p,v,h){const k=HIT.drag*v.length()*h;v.x-=k*v.x;v.z-=k*v.z;v.y-=k*v.y+G*h;p.addScaledVector(v,h)}
// kapan dan di mana kok turun sampai ketinggian h
function predict(h){const p=sh.p.clone(),v=sh.v.clone();let t=0;while(t<4&&!(p.y<=h&&v.y<=0)){airStep(p,v,1/120);t+=1/120}return{t,x:p.x,z:p.z}}
// cari kecepatan awal supaya (dengan hambatan udara) sampai di target setelah T detik
function launch(tx,tz,T,clear=1.8){const from=sh.p,goal=V(tx,.09,tz);
 for(;;T+=.08){const d=Math.hypot(tx-from.x,tz-from.z),boost=d>.01?Math.expm1(HIT.drag*d)/(HIT.drag*d):1;
  sh.v.set((tx-from.x)/T*boost,(.09-from.y+.5*G*T*T)/T,(tz-from.z)/T*boost);let netY=null;
  for(let i=0;i<14;i++){const p=from.clone(),v=sh.v.clone(),n=Math.ceil(T*120),h=T/n;netY=null;
   for(let j=0;j<n;j++){const x0=p.x;airStep(p,v,h);if(x0*p.x<0)netY=p.y}
   const err=goal.clone().sub(p);if(err.length()<.05)break;sh.v.addScaledVector(err,1.3/T)}
  if(T>3||netY===null||netY>clear)break}
 sh.state='fly';sh.rest=false;sh.bounces=0;sh.slide=false;sh.shots++}
// kecepatan dari lama charge + tinggi kontak, sudut dari tinggi kontak + jarak ke net
function smash(c){const p=sh.p,s=c.side,q=c.swing.power,y=p.y,high=clamp((y-1.4)/1.8,0,1);
 const speed=(HIT.smashMin+(HIT.smashMax-HIT.smashMin)*q+HIT.smashHigh*q*high)*(.85+HIT.power*.03);
 const f=clamp(1-(HIT.netClear+.03)/y,.05,.9),nearest=Math.abs(p.x)*(1-f)/f;let depth;
 if(nearest<=6.2){const steep=q*clamp((y-2.4)/.9,0,1);depth=clamp(Math.max(5-3*steep,nearest),1.8,6.2)}
 else depth=3+2.8*q; // kontak terlalu rendah untuk menukik: melambung
 const tx=-s*depth,tz=c.aim?c.aim*2.4:(Math.random()-.5)*2.4;
 launch(tx,tz,Math.hypot(tx-p.x,tz-p.z)/speed,HIT.netClear);say(q>.7&&y>2?'SMASH!':'')}
const newSwing=(type,power)=>({type,t:0,a:0,power,done:false,low:null});
// kok di samping: 'F' forehand (kanan), 'B' backhand (kiri), null = atas/bawah biasa
// sudut kok terhadap arah badan: positif = kanan karakter
const ballAngle=c=>{const h=c.face+c.legYaw,d=Math.atan2(sh.p.x-c.root.position.x,sh.p.z-c.root.position.z);return Math.atan2(Math.sin(h-d),Math.cos(h-d))};
function swingSide(c){if(sh.state!='fly'||c.side*sh.p.x<=0||sh.p.y>2.1)return null;
 const dx=sh.p.x-c.root.position.x,dz=sh.p.z-c.root.position.z;if(Math.hypot(dx,dz)>3)return null;
 const a=ballAngle(c);return Math.abs(Math.sin(a))*Math.hypot(dx,dz)<.3||Math.abs(a)<.55?null:a>0?'F':'B'}
const nearBall=c=>sh.state=='fly'&&c.side*sh.p.x>0&&sh.p.y<2&&Math.hypot(sh.p.x-c.root.position.x,sh.p.z-c.root.position.z)<1.7;
function startCharge(c,type){
 if(type=='set'&&c.setUsed)return; // jatah set: 1x sampai kok menyeberang net
 if(type=='smash'){if(c.charging=='set')release(c,'set');
  if(c.swing?.type=='set'){c.queued??='hold';flushQueue(c);return}}
 if(!c.charging&&!c.swing){c.charging=type;c.charge=0}}
// smash yang ditekan saat ayunan set: mulai begitu set mengenai kok (atau meleset)
function flushQueue(c){const s=c.swing;if(!c.queued||(s&&!s.done&&s.t<=HIT.hitTo))return;
 const tap=c.queued=='tap';c.swing=null;c.queued=null;c.charging='smash';c.charge=0;if(tap)release(c,'smash')}
function release(c,type){if(type=='smash'&&c.queued){c.queued='tap';return}
 if(c.charging==type){c.swing=newSwing(type,c.charge);c.charging=false;c.charge=0}}
// jarak kok ke pusat badan (kapsul, ikut naik saat lompat); < 1 berarti kena
function bodyDist(c){const m=c.root.position,p=sh.p,y=p.y-m.y;return Math.hypot(p.x-m.x,y-clamp(y,HIT.bodyLow,HIT.bodyHigh),p.z-m.z)/(HIT.bodyR+HIT.shuttleR)}
function contact(c){const s=c.swing;
 if(!(sh.state=='fly'||sh.state=='toss'&&c==server&&s.type=='smash')||c.side*sh.p.x<=0||bodyDist(c)>=1||c.whiff&&sh.state=='fly')return;
 s.done=true;sh.last=c;const p=sh.p,me=c.root.position,side=c.side;
 if(s.type=='set'){const T=Math.sqrt(2*Math.max(4-p.y,.5)/G)+Math.sqrt(2*4/G);
  c.setUsed=true;launch(side*clamp(side*(me.x-side*.6),.6,6.4),clamp(me.z,-2.8,2.8),T,0);say('Set! Sekarang smash')}
 else if(c==human){c.aim=Math.abs(input.z)>.3?Math.sign(input.z):0;smash(c)}
 else{const L=LEVELS[prefs.diff],hard=p.y>L.smashY&&Math.random()<L.smash;let depth=2.2+Math.random()*3.6,tz=(Math.random()-.5)*4.6;
  if(Math.random()<L.aim){const h=human.root.position; // pemain di belakang: pukul pendek; pemain di depan: pukul jauh; selalu ke sisi seberang
   depth=Math.abs(h.x)>3.6?1.7+Math.random()*.5:5.5+Math.random()*.6;tz=(h.z>0?-1:1)*(1.7+Math.random()*.9)}
  launch(-side*depth,tz,hard?L.hardT:L.softT+Math.random()*.25);say('')}
 fx.hit(sh.p,sh.v,s.type=='set'?.2:s.power??.5)} // setelah launch: arah bola sudah diketahui

// ---- input: keyboard/mouse, touch, gamepad ----
const keys={},input={x:0,z:0},touch={x:0,z:0};
function press(){if(sh.state=='serve'&&server==human&&sh.wait>0)return;if(sh.state=='serve'&&server==human&&sh.wait<=0){serve(human);return}startCharge(human,'smash')}
const smashUp=()=>release(human,'smash'), setDown=()=>{if(serving(human)){if(sh.state=='serve'&&sh.wait<=0)toss(human);return}startCharge(human,'set')}, setUp=()=>release(human,'set');
const hop=c=>{if(c.jt==null||c.jt>=J.cancel){c.jt=0;c.act.jump.reset().play().timeScale=0}};
function serve(c){c.swing=newSwing('smash',.3);c.swing.done=true;c.swing.low=true;sh.last=c;launch(-c.side*(3+Math.random()*2),(Math.random()-.5)*4,1.45);say('');fx.hit(sh.p,sh.v,.2)}
addEventListener('keydown',e=>{if(e.repeat)return;keys[e.code]=1;if(e.code=='Space'){e.preventDefault();hop(human)}if(e.code=='ShiftLeft'||e.code=='KeyL')dive();if(e.code=='KeyJ')press();if(e.code=='KeyK')setDown();if(e.code=='Escape')paused=!paused});
addEventListener('keyup',e=>{keys[e.code]=0;if(e.code=='KeyJ')smashUp();if(e.code=='KeyK')setUp()});
addEventListener('blur',()=>{for(const k in keys)keys[k]=0;human.charging=false;human.queued=null});
const cv=R.domElement;addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('mousedown',e=>{if(matchMedia('(hover: none)').matches||document.body.classList.contains('sel'))return; // layar pilih: kursor tidak dikunci
 if(!document.pointerLockElement)cv.requestPointerLock?.(); // kunci & sembunyikan kursor saat game diklik
 e.button==0?press():e.button==2&&setDown()});
addEventListener('mouseup',e=>{if(e.button==0)smashUp();if(e.button==2)setUp()});
const mq=matchMedia('(hover: none) and (pointer: coarse)'), setTouch=()=>document.body.classList.toggle('touch',mq.matches);mq.addEventListener('change',setTouch);setTouch();
function bind(id,down,up){const el=$(id);el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);down(e)};el.onpointerup=el.onpointercancel=()=>up&&up()}
bind('bS',press,smashUp);bind('bT',setDown,setUp);bind('bJ',()=>hop(human));
const joy=$('joy'),knob=$('knob');
const stick=e=>{const r=joy.getBoundingClientRect();let x=(e.clientX-r.x-r.width/2)/(r.width*.385),z=(e.clientY-r.y-r.height/2)/(r.width*.385);const l=Math.max(1,Math.hypot(x,z));touch.x=x/l;touch.z=z/l;knob.style.transform=`translate(${touch.x*40}px,${touch.z*40}px)`};
bind('joy',stick,()=>{touch.x=touch.z=0;knob.style.transform=''});joy.onpointermove=e=>joy.hasPointerCapture(e.pointerId)&&stick(e);
let pad=[], padMs=0, padId='tidak ada'; // diagnosa: waktu baca gamepad terlama (tampil di panel P)
// sebelumnya hanya axes[0]/axes[1] yang dibaca untuk gerak, jadi di beberapa gamepad (mapping non-standar)
// yang menaruh stick analog di pasangan axes lain, cuma D-pad yang kebaca gerak & analognya diam saja.
// sekarang: (1) D-pad dibaca langsung lewat tombol standar 12-15, (2) analog dicoba di 2 pasangan axes
// ([0,1] & [2,3]) dan dipakai yang nilainya paling besar tiap frame, jadi tetap jalan di kedua skema mapping.
function readInput(){
 let x=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+touch.x, z=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0)+touch.z;
 const t0=performance.now(), g=[...navigator.getGamepads()].find(g=>g);
 padMs=Math.max(padMs,performance.now()-t0);padId=g?g.id.slice(0,40):'tidak ada';
 if(g){
  const dz=v=>Math.abs(v)>.18?v:0, ax=i=>dz(g.axes[i]||0);
  const pairs=[[ax(0),ax(1)],[ax(2),ax(3)]], best=pairs.reduce((a,b)=>Math.hypot(...b)>Math.hypot(...a)?b:a);
  x+=best[0];z+=best[1];
  const b=g.buttons.map(b=>b.pressed),hit=i=>b[i]&&!pad[i];
  if(menu){pad=b;return}
  if(b[14])x-=1;if(b[15])x+=1;if(b[12])z-=1;if(b[13])z+=1; // D-pad standar: 12 atas,13 bawah,14 kiri,15 kanan
  if(hit(0))hop(human);if(hit(1))setDown();if(pad[1]&&!b[1])setUp();if(hit(2))press();if(pad[2]&&!b[2])smashUp();if(hit(7))dive();if(hit(9))paused=!paused;pad=b}
 const l=Math.max(1,Math.hypot(x,z));input.x=x/l;input.z=z/l}

// ---- AI ----
function think(c,dt){const p=c.root.position,s=c.side;let tx=s*3.8,tz=0;
 if(sh.state=='serve'&&server==c){if(sh.wait<=0){if(Math.random()<.5)toss(c);else serve(c)}return V()}
 if(sh.state=='toss'&&server==c){if(sh.v.y<1.5&&!c.swing)startCharge(c,'smash');if(sh.v.y<0&&sh.p.y<2.9)release(c,'smash');return V()}
 if(sh.state=='fly'){
  if(c.seen!==sh.shots){c.seen=sh.shots;const L=LEVELS[prefs.diff];c.delay=L.delay;const miss=c.whiff=Math.random()<L.miss;c.err=miss?(Math.random()<.5?-1:1)*(HIT.bodyR+1):(Math.random()-.5)*L.noise;c.jumpShot=Math.random()<L.jump}
  c.delay-=dt;const at=predict(1.7),land=predict(.09);
  if(land.x*s>0&&c.delay<=0){tx=s*clamp(s*at.x,.8,6.5);tz=clamp(at.z+c.err,-3,3);
   if(at.t<.55)startCharge(c,'smash');
   if(at.t<.14||(sh.v.y<0&&sh.p.y<1.9&&bodyDist(c)<1))release(c,'smash');
   if(c.jumpShot&&at.t<.35&&at.t>.2&&sh.p.y>2){hop(c);c.jumpShot=false}}
  else{tz=p.z*.5;if(c.charging)release(c,c.charging)}
 }else if(c.charging)release(c,c.charging);
 const d=V(tx-p.x,0,tz-p.z);return d.length()>.15?d.normalize().multiplyScalar(LEVELS[prefs.diff].speed):V()}

// ---- update karakter ----
// lintasan lengan kiri saat melempar: [waktu 0..1, arah lengan atas, arah lengan bawah]
const TOSSK=[[0,[.3,-.75,.5],[0,.05,1]],[.16,[.15,.15,.95],[-.05,.55,.85]],[.34,[.15,.8,.6],[0,1,.35]],[.56,[.2,.6,.75],[0,.95,.35]],[1,[.32,-.6,.55],[.03,0,1]]];
// spline Hermite: kecepatan tetap bersambung di tiap keyframe (tidak berhenti-jalan)
function tossDir(u){let i=0;while(i<TOSSK.length-2&&u>TOSSK[i+1][0])i++;
 const h=TOSSK[i+1][0]-TOSSK[i][0],t=clamp((u-TOSSK[i][0])/h,0,1),t2=t*t,t3=t2*t;
 return[1,2].map(k=>{const P=j=>V(...TOSSK[j][k]),M=j=>j<=0||j>=TOSSK.length-1?V():P(j+1).sub(P(j-1)).divideScalar(TOSSK[j+1][0]-TOSSK[j-1][0]);
  return P(i).multiplyScalar(2*t3-3*t2+1).addScaledVector(M(i),(t3-2*t2+t)*h).addScaledVector(P(i+1),3*t2-2*t3).addScaledVector(M(i+1),(t3-t2)*h).normalize()})}
function holdShuttle(c){const b=c.b,hand=b.LeftHand,wp=o=>o.getWorldPosition(V());
 // putar pergelangan: telapak menghadap ke dalam badan, ibu jari di atas
 const axis=wp(hand).sub(wp(b.LeftForeArm)).normalize(),flat=v=>v.addScaledVector(axis,-v.dot(axis)).normalize();
 const cur=flat(c.leftN.clone().applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion())));
 const inward=flat(V(0,0,1).applyQuaternion(yawQ(c.face)).cross(UP));
 turn(hand,new THREE.Quaternion().setFromUnitVectors(cur,inward));hand.updateWorldMatrix(false,true);
 const w=wp(hand),m=wp(b.LeftHandMiddle1),len=w.distanceTo(m),F=m.sub(w).normalize();
 const G=w.addScaledVector(F,len*1.2).addScaledVector(inward,.055);
 // ibu jari, telunjuk, jari tengah menjepit rok bulu
 for(const[name,off]of[['Thumb',F.clone().multiplyScalar(-.045)],['Index',F.clone().multiplyScalar(.05)],['Middle',F.clone().multiplyScalar(.045).addScaledVector(UP,-.035)]]){
  const goal=G.clone().add(off);
  for(let i=1;i<4;i++){const bone=b['LeftHand'+name+i],child=b['LeftHand'+name+(i+1)];if(!bone||!child)break;
   const to=goal.clone();if(i==1)to.addScaledVector(inward,-.035);
   aim(bone,child,to.sub(wp(bone)).normalize());bone.updateWorldMatrix(false,true)}}
 const up=UP.clone().addScaledVector(F,.2).addScaledVector(inward,.1).normalize();
 c.holdQ=new THREE.Quaternion().setFromUnitVectors(UP,up);c.holdPos=G.addScaledVector(up,-.08)}
function dive(){const c=human;if(paused||sh.state!='fly'||c.dive||c.jt!=null)return;
 startDive(c,sh,airStep);}
function update(c,move,dt){
 if(c.dive){if(updateDive(c,dt,sh)){sh.last=c;launch(-c.side*3.5,(Math.random()-.5)*2.4,1.7,1.9);fx.hit(sh.p,sh.v,.45)}
  if(!c.dive)c.out={t:0,q:c.mod.map(o=>o.quaternion.clone()),p:c.mod.map(o=>o.position.clone())}; // simpan pose terakhir
  return}
 c.act.dive.setEffectiveWeight(0);
 updatePose(c,move,dt);
 airLean(c,dt);
 // lebur halus dari pose akhir diving ke animasi berikutnya
 if(c.out){const u=(c.out.t+=dt)/.28;if(u>=1)c.out=null;else{const w=1-u*u*(3-2*u);
  c.mod.forEach((o,i)=>{o.quaternion.slerp(c.out.q[i],w);o.position.lerp(c.out.p[i],w)})}}
}
function airLean(c,dt){
 let x=0,z=0;
 if(c.jt!=null){const u=(c.jt-J.takeoff)/(J.land-J.takeoff);
  if(u>0&&u<1){const k=THREE.MathUtils.smoothstep(u,0,.2)*(1-THREE.MathUtils.smoothstep(u,.55,.95))/Math.max(P.speed*P.airSpeed,c.vel.length()); // tegak lagi sebelum mendarat
   x=c.vel.x*k;z=c.vel.z*k}}
 c.lx=(c.lx||0)+(x-(c.lx||0))*damp(9,dt);c.lz=(c.lz||0)+(z-(c.lz||0))*damp(9,dt);
 const amt=Math.hypot(c.lx,c.lz),co=Math.cos(c.face),si=Math.sin(c.face);
 const axis=amt>1e-4?V((c.lx*si+c.lz*co)/amt,0,-(c.lx*co-c.lz*si)/amt):V(1,0,0);
 c.tilt.quaternion.setFromAxisAngle(axis,.22*amt);
 const hip=V(0,1,0);c.tilt.position.copy(hip).sub(hip.clone().applyQuaternion(c.tilt.quaternion)); // poros di pinggang
}
function updatePose(c,move,dt){
 const p=c.root.position;c.vel.lerp(V(move.x,0,move.z).multiplyScalar(P.speed*(c.jt==null?1:c.jt<J.takeoff?.4:c.jt<J.land?P.airSpeed:c.jt<J.cancel&&!(move.x||move.z)?.4:1)),damp(P.accel,dt));
 p.addScaledVector(c.vel,dt);p.x=c.side*clamp(p.x*c.side,.55,7.3);p.z=clamp(p.z,-3.6*WS,3.8*WS);if(serving(c))inBox(c);
 c.y=0;
 if(c.jt!=null){c.jt+=dt;const u=(c.jt-J.takeoff)/(J.land-J.takeoff);if(u>0&&u<1)c.y=J.height*4*u*(1-u);
  // petakan waktu game ke klip: antisipasi 0-.15, udara .15-.50, mendarat .50-1.00
  const ct=c.jt<J.takeoff?c.jt/J.takeoff*.15:c.jt<J.land?.15+u*.35:.5+(c.jt-J.land);
  c.act.jump.time=Math.min(ct,c.act.jump.getClip().duration-.001);
  if(c.jt>=J.end||c.jt>=J.land&&(move.lengthSq?move.lengthSq()>.01:Math.hypot(move.x,move.z)>.1)||c.jt>=J.cancel&&(c.swing||c.charging))c.jt=null}
 p.y=c.y;c.root.rotation.y=c.face;
 if(c.charging)c.charge=Math.min(1,c.charge+dt/HIT.chargeMax);
 // strafing prosedural: kaki menghadap arah gerak, badan tetap ke net
 (c.av??=V()).lerp(c.vel,damp(14,dt));const sp=Math.hypot(c.av.x,c.av.z);
 c.run=c.jt==null&&sp>.6&&c.vel.length()>.8;const moving=c.run;let target=0;
 if(moving){let rel=Math.atan2(c.av.x,c.av.z)-c.face;rel=Math.atan2(Math.sin(rel),Math.cos(rel));
  if(Math.abs(rel)>1.75)c.back=true;else if(Math.abs(rel)<1.65)c.back=false; // histeresis
  // mundur: 180° = runb, 135° = strafe diagonal (campur di antaranya); sisa sudut diputar badan
  c.diag=0;if(c.back){const a=Math.abs(rel),sg=Math.sign(rel||1);c.diag=clamp((Math.PI-a)/(Math.PI/4),0,1);c.diagKey=sg>0?'dgl':'dgr';rel=a<Math.PI*.75?sg*(a-Math.PI*.75):0}
  target=clamp(rel,-P.legYawMax,P.legYawMax)+P.legYawOffset}
 // saat diam, lompat, ancang-ancang, atau memukul: langsung menghadap net
 const locked=sh.state=='toss'&&server==c;
 if(locked)target=c.goalYaw=0;else if(c.jt!=null)target=c.goalYaw=c.legYaw;else if(moving)c.goalYaw=target;else target=c.goalYaw||0; // berhenti: tahan arah terakhir
 {const w=2/(locked?P.lockSmooth:P.legSmooth),x=w*dt,e=1/(1+x+.48*x*x+.235*x*x*x),d=c.legYaw-target,t=((c.legV||0)+w*d)*dt;c.legV=((c.legV||0)-w*t)*e;c.legYaw=target+(d+t)*e}
 const want=c.jt!=null?'jump':moving?(c.back?'runb':'run'):'idle';
 const mix={[want]:1};if(want=='runb'){mix.runb=1-c.diag;mix[c.diagKey]=c.diag}
 for(const k in c.w){c.w[k]+=((mix[k]||0)-c.w[k])*damp(want=='jump'?45:c.w.jump>.02?24:want=='idle'?10:20,dt);c.act[k].setEffectiveWeight(c.w[k])}
 const stepLen=!c.back?c.stride.run:c.stride.runb+(c.stride[c.diagKey||'dgl']-c.stride.runb)*(c.diag||0);
 if(moving)c.phase=((c.phase||0)+dt*Math.min(P.maxCadence,c.vel.length()/(stepLen*P.strideScale)))%1;c.phase??=0;
 // semua klip lari disamakan fase langkahnya supaya kaki tidak saling silang saat dicampur
 for(const k of['run','runb','dgl','dgr']){const a=c.act[k];a.timeScale=0;a.time=(c.phase+c.cycle[k]-c.cycle.run+1)%1*a.getClip().duration}
 c.saved?.forEach(([q,p],i)=>{c.mod[i].quaternion.copy(q);c.mod[i].position.copy(p)});
 c.mixer.update(dt);
 c.saved=c.mod.map(n=>[n.quaternion.clone(),n.position.clone()]);
 for(const[n]of c.fingers)n.rotateX(P.gripCurl);
 c.root.updateMatrixWorld(true);const b=c.b;
 turn(b.Hips,yawQ(c.legYaw));b.Hips.updateWorldMatrix(false,true);
 flushQueue(c);
 // charge smash saat melayang (bukan untuk kok rendah / di samping)
 const air=c.charging=='smash'&&c.jt!=null&&c.jt>=J.takeoff&&c.jt<J.land&&!nearBall(c)&&!swingSide(c);
 // pose kaki jumping smash: aktif begitu charge di udara, lalu ditahan selama ayunan sampai mendarat
 if(c.jt==null||c.jt<J.takeoff)c.legPose=false;else if(air)c.legPose=true;
 c.airW=(c.airW||0)+((air?1:0)-(c.airW||0))*damp(air?20:11,dt);
 const s=c.swing;let goal=armPose(c,c.charging=='smash'&&swingSide(c)?POSE[swingSide(c)+'B']:c.charging=='set'||c.charging&&nearBall(c)?POSE.lowB:air?POSE.airB:c.charging?POSE.back:POSE.ready),tw=c.charging=='smash'?(swingSide(c)=='B'?.8:-.8)*c.charge*(2-c.charge):c.charging=='set'?-.25:0;
 if(s){s.from??=c.armQ.map(q=>q.clone());s.tw0??=c.tw||0;s.t+=dt;
  // ayunan smash: tap pelan, charge penuh cepat; melaju di awal lalu melambat
  s.a+=dt*(s.type=='smash'?HIT.swingSlow+(HIT.swingFast-HIT.swingSlow)*s.power:1);
  const at=Math.min(s.a+HIT.swingBoost*(1-Math.exp(-s.a/HIT.swingEase)),.44);
  if(s.sd===undefined){s.sd=s.type=='smash'?swingSide(c):null;if(s.sd)s.low=true}s.low??=nearBall(c);s.animT=at;const low=s.low||s.type=='set', T=[0,.06,.12,.23,.43];
  const K=[s.from,...[...(s.sd?[POSE[s.sd+'B'],POSE[s.sd+'M'],POSE[s.sd+'E']]:low?[POSE.lowB,POSE.lowM,POSE.lowE]:[POSE.back,POSE.top,POSE.end]),POSE.ready].map(p=>armPose(c,p))];
  let i=0;while(i<3&&at>T[i+1])i++;let t=clamp((at-T[i])/(T[i+1]-T[i]),0,1);t=t*t*(3-2*t);
  goal=K[i].map((q,j)=>q.clone().slerp(K[i+1][j],t));const amp=(.65+.35*s.power)*(s.type=='set'?.45:s.low?.7:1);
  const W=[s.tw0,Math.min(s.tw0,-.6*amp),-.1*amp,.75*amp,0];tw=W[i]+(W[i+1]-W[i])*t;if(s.sd=='B')tw=-tw; // tarik, lepas, follow-through
  if(!s.done&&s.t>=HIT.hitFrom&&s.t<=HIT.hitTo)contact(c);if(at>=T[4]&&s.t>HIT.hitTo)c.swing=null}
 if((c.charging||s)&&sh.state=='fly')tw-=clamp(ballAngle(c),-1.2,1.2)*.35;
 c.tw=(c.tw||0)+(tw-(c.tw||0))*damp(s?26:c.charging?14:8,dt);
 [b.Spine,b.Spine1,b.Spine2].forEach((n,i)=>{turn(n,yawQ(c.tw*[.22,.33,.45][i]));n.updateWorldMatrix(false,true)});
 c.armQ.forEach((q,i)=>q.slerp(goal[i],damp(s?55:16,dt)));
 const bodyYaw=c.legYaw+c.tw;
 // smash overhead: tarik sedikit ke belakang, lalu badan menghentak condong ke depan, lalu tegak lagi
 let bend=-P.airArch*c.airW;if(s&&s.type=='smash'&&!s.low){const u=s.animT||0,sm=(a,b)=>{const t=clamp((u-a)/(b-a),0,1);return t*t*(3-2*t)};
  bend=P.smashLean*(-.3*(.5+.5*s.power)*sm(0,.05)*(1-sm(.05,.11))+(.35+s.power)*sm(.06,.2)*(1-.35*sm(.3,.43)))}
 c.bend=(c.bend||0)+(bend-(c.bend||0))*damp(Math.abs(bend)>Math.abs(c.bend||0)?24:4.5,dt); // cepat menghentak, pelan tegak lagi
 const lq=new THREE.Quaternion().setFromAxisAngle(V(1,0,0).applyQuaternion(yawQ(c.face+bodyYaw)),c.bend);
 const high=c.charging=='smash'&&!nearBall(c)||s&&s.type=='smash'&&!s.low;c.roll=(c.roll||0)+((high?-c.tw*.2:0)-(c.roll||0))*damp(14,dt);
 lq.premultiply(new THREE.Quaternion().setFromAxisAngle(V(0,0,1).applyQuaternion(yawQ(c.face+bodyYaw)),c.roll));
 for(const n of[b.Spine,b.Spine1,b.Spine2]){turn(n,new THREE.Quaternion().slerp(lq,1/3));n.updateWorldMatrix(false,true)}
 const fq=lq.clone().multiply(yawQ(c.face+bodyYaw));
 {const ax=V(1,0,0).applyQuaternion(yawQ(c.face+bodyYaw)),up=c.chestUp||0;
  for(const[n,w]of[[b.Spine1,.4],[b.Spine2,.6]]){turn(n,new THREE.Quaternion().setFromAxisAngle(ax,-up*w));n.updateWorldMatrix(false,true)}}
 ARM.forEach((n,i)=>{const bone=b[n];bone.parent.getWorldQuaternion(q1);bone.quaternion.copy(q1.invert().multiply(fq).multiply(c.armQ[i]));bone.updateWorldMatrix(false,true)});
 // tangan kiri: menyodorkan kok saat servis, lalu melempar kok ke atas (toss) sebelum di-smash.
 // sebelumnya lemparan cuma loncat dari pose "siap" ke pose "naik" secara instan (2 pose, snap langsung),
 // makanya kelihatan kaku/asal. Sekarang dibuat satu gerakan lempar penuh: ancang2 sedikit turun ke
 // belakang -> lepas kok mengayun naik -> lanjutan ayunan -> mereda ke pose netral, di-ease per segmen.
 c.raise=Math.max(0,(c.raise||0)-dt);
 const tu=c.raise>0?1-c.raise/TOSS:0;
 // bobot lengan kiri: saat melempar memudar halus di paruh akhir, jadi menyatu ke animasi tanpa loncatan
 if(c.raise>0)c.holdW=1-THREE.MathUtils.smoothstep(tu,.45,1);
 else c.holdW=(c.holdW||0)+((sh.state=='serve'&&server==c?1:0)-(c.holdW||0))*damp(14,dt);
 if(c.holdW>.001){
  const yq=yawQ(c.face+bodyYaw),[armDir,foreDir]=tossDir(tu);
  for(const[n,child,dir]of[[b.LeftArm,b.LeftForeArm,armDir],[b.LeftForeArm,b.LeftHand,foreDir]]){
   const a=n.getWorldPosition(V()),cur=child.getWorldPosition(V()).sub(a).normalize(),goal=dir.applyQuaternion(yq);
   turn(n,new THREE.Quaternion().slerp(q3.setFromUnitVectors(cur,goal).clone(),c.holdW));n.updateWorldMatrix(false,true)}}
 // pergelangan & jari tidak lepas seketika: pose genggam terakhir dilebur ke animasi
 const grip=[b.LeftHand,...Object.keys(b).filter(n=>/^LeftHand(Thumb|Index|Middle)[123]$/.test(n)).map(n=>b[n])];
 if(sh.state=='serve'&&server==c){holdShuttle(c);c.grip=grip.map(o=>o.quaternion.clone());c.gripW=1}
 else if(c.gripW>0){c.gripW=Math.max(0,c.gripW-dt/.35);const w=THREE.MathUtils.smoothstep(c.gripW,0,1);
  grip.forEach((o,i)=>o.quaternion.slerp(c.grip[i],w));b.LeftHand.updateWorldMatrix(false,true)}
 // di udara: tangan non-raket menunjuk ke kok untuk keseimbangan
 if(c.airW>.01){
  const yq=yawQ(c.face+bodyYaw),to=cork.position.clone().sub(b.LeftArm.getWorldPosition(V())).normalize().applyQuaternion(yq.clone().invert());
  // dibatasi (+x kiri, +z depan) supaya bahu tidak terpelintir kalau kok di belakang / seberang badan
  to.set(clamp(to.x,-.15,.8),clamp(to.y,.68,.9),Math.max(to.z,.45)).normalize().applyQuaternion(yq);
  for(const[n,child]of[[b.LeftArm,b.LeftForeArm],[b.LeftForeArm,b.LeftHand],[b.LeftHand,b.LeftHandMiddle1]]){
   const cur=child.getWorldPosition(V()).sub(n.getWorldPosition(V())).normalize();
   turn(n,new THREE.Quaternion().slerp(q3.setFromUnitVectors(cur,to).clone(),c.airW));n.updateWorldMatrix(false,true)}}
 airLegs(c,dt);
 // kepala mengikuti kok
 const d=cork.position.clone().sub(b.Head.getWorldPosition(V()));
 let hy=Math.atan2(d.x,d.z)-c.face;hy=Math.atan2(Math.sin(hy),Math.cos(hy));
 const follow=(sh.state=='fly'||sh.state=='toss')&&Math.abs(hy)<P.headBehind?1:0;c.look=(c.look||0)+(follow-(c.look||0))*damp(P.headFade,dt);const lw=c.look*c.look*(3-2*c.look);
 hy=clamp(hy,-P.headBehind,P.headBehind)+P.headYawOffset;
 const hp=clamp(Math.atan2(d.y,Math.hypot(d.x,d.z))*(d.y>0?1.2:1),-P.headPitchMax,P.headUpMax)+P.headPitchOffset;
 // poin/servis: arah terakhir dibekukan, bobot c.look memudar sehingga kepala kembali netral tanpa mengejar kok
 if(sh.state=='fly'||sh.state=='toss'){c.hy=(c.hy||0)+(hy-(c.hy||0))*damp(9,dt);c.hp=(c.hp||0)+(hp-(c.hp||0))*damp(9,dt)}
 c.hy??=0;c.hp??=0;
 const ly=clamp(c.hy-bodyYaw,-P.headYawMax,P.headYawMax)*lw, lp0=c.hp*lw; // putaran kepala relatif terhadap badan
 c.chestUp=Math.max(0,lp0)*.34*(1-c.airW); // saat melengkung di udara dada tidak ditambah dongak lagi // bagian dada, sisanya leher & kepala
 const lp=lp0-c.chestUp-P.airArch*c.airW; // kepala tetap ke kok walau punggung melengkung
 const right=V(1,0,0).applyQuaternion(yawQ(c.face+bodyYaw+ly));
 for(const[n,w]of[[b.Neck,.4],[b.Head,.6]]){turn(n,new THREE.Quaternion().setFromAxisAngle(right,-lp*w).multiply(yawQ(ly*w)));n.updateWorldMatrix(false,true)}
 c.body.rotation.x+=((moving?P.lean*sp/P.speed*(c.back?-.5:1)*Math.cos(c.legYaw):0)-c.body.rotation.x)*damp(8,dt);

}
// kaki saat melayang: paha hampir tegak, lutut ditekuk, telapak terlipat ke belakang (kaki kanan lebih tinggi)
// ruang karakter: +z depan, +x kiri. urutan: paha, betis, telapak
const AIRLEG={Left:[[.13,-.93,.34],[.05,-.42,-.9],[0,-.85,-.5]],Right:[[-.13,-1,-.06],[-.05,.12,-1],[0,-.6,-.8]]};
function airLegs(c,dt){
 let w=0;if(c.jt!=null&&c.legPose){const u=(c.jt-J.takeoff)/(J.land-J.takeoff);w=THREE.MathUtils.smoothstep(u,0,.3)*(1-THREE.MathUtils.smoothstep(u,.62,.96))}
 c.legA=(c.legA||0)+(w-(c.legA||0))*damp(18,dt);if(c.legA<.005)return;
 const yq=yawQ(c.face+c.legYaw),b=c.b;
 for(const side in AIRLEG){const chain=['UpLeg','Leg','Foot','ToeBase'].map(n=>b[side+n]);
  AIRLEG[side].forEach((d,i)=>{const n=chain[i],cur=chain[i+1].getWorldPosition(V()).sub(n.getWorldPosition(V())).normalize();
   turn(n,new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(cur,V(...d).normalize().applyQuaternion(yq)),c.legA));n.updateWorldMatrix(false,true)})}
}
// tebasan hanya muncul saat kepala raket benar-benar melaju (relatif terhadap badan) ketika mengayun / diving
function slashFx(c,dt){
 c.racket.updateWorldMatrix(true,true);c.ends??=racketEnds(c.racket);
 const tip=racketTip(c),rel=tip.clone().sub(c.root.position),speed=c.tipPrev&&dt>0?rel.distanceTo(c.tipPrev)/dt:0;c.tipPrev=rel;
 fx.slash(c,dt,tip,c.b.RightHand.getWorldPosition(V()),prefs.slash&&!!(c.swing||c.dive)&&speed>5);
}
const hud=document.createElement('div');hud.style.cssText='position:fixed;left:12px;top:100px;display:none;padding:6px 10px;background:#000a;border-radius:6px;font:13px monospace;white-space:pre';document.body.append(hud);
addEventListener('keydown',e=>{if(e.code=='KeyP'&&!e.repeat)hud.style.display=hud.style.display=='none'?'block':'none'});
let frames=0,acc=0,worst=0,good=0;
const gpu=(()=>{const g=R.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return g.getParameter(e?e.UNMASKED_RENDERER_WEBGL:g.RENDERER)})();
function perf(ms){if(ms>500)return;frames++;acc+=ms;worst=Math.max(worst,ms);if(acc<1000)return;
 const fps=frames*1000/acc,old=pr;
 if(fps<57){if(good<0)prCap=pr-.15;pr=Math.max(prMin,pr-.15);good=0}
 else if(fps>59&&++good>=4){pr=Math.min(prCap,pr+.15);good=-4}
 else if(good<0)good++;
 if(pr!=old)R.setPixelRatio(pr),resize();
 hud.textContent=`FPS ${fps.toFixed(0)}\nframe terlama ${worst.toFixed(1)} ms\nresolusi ${cv.width}x${cv.height}\ndraw calls ${R.info.render.calls}\nGPU ${gpu}\ngamepad ${padId}\nbaca gamepad ${padMs.toFixed(1)} ms`;
 frames=acc=worst=padMs=0}
fx.hit(V(100,0,0),V(0,1,0));fx.land(V(100,0,0),.1); // pemanasan shader
// pantulan lantai hanya terlihat samar, cukup diperbarui tiap 2 frame
const floorRef=makeFloorReflection(R,S,cam);
R.setRenderTarget(post.rt);await R.compileAsync(S,cam);R.setRenderTarget(null);
// ---- preset grafik (klik tombol atau tekan G) ----
const GFX={low:{label:'Low',max:1,min:.75,shadow:1024,post:false,mirror:0,aniso:2},
 medium:{label:'Medium',max:1.5,min:1,shadow:2048,post:true,mirror:512,aniso:8},
 high:{label:'High',max:2.5,min:1.25,shadow:3072,post:true,mirror:1024,aniso:16}};
const gfxBtn=document.createElement('div');gfxBtn.className='a n';gfxBtn.style.cssText='right:12px;top:62px;cursor:pointer;z-index:2';
let gfx='medium';try{const g=localStorage.getItem('rr-gfx');if(GFX[g])gfx=g}catch{}
function setGfx(name){const q=GFX[gfx=name];try{localStorage.setItem('rr-gfx',name)}catch{}
 gfxBtn.textContent='Grafik: '+q.label;
 prMax=Math.min(Math.max(devicePixelRatio,name=='high'?2:1),q.max);prMin=Math.min(prMax,Math.max(devicePixelRatio,1),q.min);pr=name=='high'?prMin:prMax;prCap=prMax;good=0;R.setPixelRatio(pr);
 sun.shadow.mapSize.set(q.shadow,q.shadow);sun.shadow.map?.dispose();sun.shadow.map=null;
 floorRef.set(q.mirror);
 const an=Math.min(q.aniso,R.capabilities.getMaxAnisotropy());
 S.traverse(o=>{const t=o.material?.map;if(t?.image){t.anisotropy=an;t.needsUpdate=true}});
 resize()}
const nextGfx=()=>setGfx({low:'medium',medium:'high',high:'low'}[gfx]);
gfxBtn.onpointerdown=e=>{e.preventDefault();e.stopPropagation();nextGfx()};
addEventListener('keydown',e=>{if(e.code=='KeyG'&&!e.repeat)nextGfx()});
setGfx(gfx);
const CAM_YAW=P.camYaw, onPrefs=()=>P.camYaw=CAM_YAW*prefs.cam/50;onPrefs();
let menu=false; // panel Settings terbuka: game diam, latar tetap digambar
initUI({getGfx:()=>gfx,setGfx,prefs,onPrefs,setPaused:v=>{menu=v;if(v){human.charging=false;human.queued=null;for(const k in keys)keys[k]=0}}});
bind('bD',dive,()=>{});
let prev=performance.now(),camA=0,hist=[];reset();
{const pick=await chooseCharacter({R,S,AS,sunV,roster});
 human=roster[pick];ai=roster[1-pick];chars[0]=human;chars[1]=ai;
 chars.forEach((c,i)=>{const side=i?-1:1;c.side=side;c.face=-side*Math.PI/2;c.root.position.set(side*4,0,0);c.root.rotation.set(0,c.face,0)});
 server=human;reset();prev=performance.now();}
// setelah Confirm: jeda sebentar lalu kursor dikunci & disembunyikan
if(!matchMedia('(hover: none)').matches)setTimeout(()=>{try{R.domElement.requestPointerLock()?.catch?.(()=>{})}catch{}},450);
// dipasang setelah pilih karakter supaya M tidak aktif di layar pilih
const free=makeFreeCam(cam,R.domElement,()=>{for(const k in keys)keys[k]=0;human.charging=false;human.queued=null});
R.setAnimationLoop(now=>{
 perf(now-prev);R.info.reset();const dt=clamp((now-prev)/1000,0,.033);prev=now;
 // free cam: permainan dibekukan, dunia tetap digambar
 if(free.on){free.update(dt);sunV.value.copy(sun.position).normalize().transformDirection(cam.matrixWorldInverse);AS.value=innerHeight/innerWidth;floorRef.render();post.render(S,cam,GFX[gfx].post);return}
 readInput();if(menu){floorRef.render();post.render(S,cam,GFX[gfx].post);return}if(paused){say('Jeda (Esc / Start)');return}
 clock+=dt;{const t=new Date(clock*1000).toISOString().slice(14,19);if($('tm').textContent!=t)$('tm').textContent=t}
 update(human,input,dt);update(ai,think(ai,dt),dt);
 sh.wait-=dt;
 if(sh.state=='serve'){
  // posisi kok saat servis: dulu cuma tengah tulang tangan +0.08y (dunia), jadi tidak ikut arah hadap
  // telapak & kelihatan melayang/nembus tangan. Sekarang dipatok relatif ke jari tengah & arah telapak
  // tangan kiri (teknik sama persis seperti genggaman raket di tangan kanan), jadi "didudukkan" di telapak.
  if(server.holdPos)sh.p.copy(server.holdPos);hist=[]
 }
 else if(!sh.rest){const n=Math.max(1,Math.ceil(dt*120)),h=dt/n;
  for(let i=0;i<n&&!sh.rest;i++){const x0=sh.p.x,y0=sh.p.y,z0=sh.p.z;
   if(sh.slide){sh.p.addScaledVector(sh.v,h);sh.v.multiplyScalar(Math.exp(-6*h));if(sh.v.lengthSq()<.001)sh.rest=true}else airStep(sh.p,sh.v,h);
   wallHit(sh.p,sh.v,x0,y0,z0);
   if(x0*sh.p.x<0){
    // kok kencang di sekitar net meniup jaring searah laju; kalau mengenai net, dorongannya lebih kuat
    const sp=Math.abs(sh.v.x), hit=sh.p.y<NET, power=hit?Math.min(1.3,.4+sp/9):clamp((sp-4)/6,0,1)*clamp(1-(sh.p.y-NET-.2)/1.1,0,1);
    if(Math.abs(sh.p.z)<3.85&&power>.05)netWind.gust(sh.p.z,Math.sign(sh.v.x),power);
    if(sh.p.y<NET&&Math.abs(sh.p.z)<3.85){
     if(sh.p.y>1.45){sh.v.x*=.2;sh.v.y=1.3} // kena pita net: berguling melewati
     else{sh.p.x=Math.sign(x0)*.08;sh.v.set(-sh.v.x*.12,sh.v.y*.3,sh.v.z*.3)}}
    if(x0*sh.p.x<0)for(const c of chars)c.setUsed=false}
   if(sh.p.y<=.09&&!sh.slide){sh.p.y=.09;
    if(!sh.bounces)fx.land(sh.p,HIT.shuttleR); // hanya sentuhan pertama
    if(sh.state=='toss')point(chars.find(c=>c!=server));else if(sh.state=='fly'){const inside=Math.abs(sh.p.x)<=6.75&&Math.abs(sh.p.z)<=3.1*WS,loser=inside?Math.sign(sh.p.x):sh.last.side;point(chars.find(c=>c.side!=loser))}
    // gabus menyerap benturan: pantulan kecil, lalu meluncur sebentar karena gesekan
    const vyIn=-sh.v.y;if(!sh.bounces)impact();else sh.ground.w+=rnd(-1,1)*vyIn;sh.bounces++;
    sh.v.set(sh.v.x*.42,vyIn*.24,sh.v.z*.42);
    if(sh.v.y<.55||sh.bounces>=3){sh.v.y=0;sh.slide=true}}}}
 if(sh.state=='dead'&&sh.wait<=0){if(sh.over){score.fill(0);$('s0').textContent=$('s1').textContent=0;clock=0;sh.over=false}reset()}
 cork.position.copy(sh.p);
 if(sh.state=='serve'){cork.quaternion.copy(server.holdQ||cork.quaternion);sh.q.copy(cork.quaternion)} // gabus di bawah, di genggaman
 else{
  if(sh.bounces)tumble(sh.ground,dt);else flySpin(dt);
  // turunkan sampai benar-benar menyentuh lantai, tapi tidak pernah menembusnya
  cork.position.y=Math.max(sh.p.y-.055*clamp(1-(sh.p.y-.09)/.4,0,1),.004-corkLow());
 }
 // buntut hanya setelah dipukul; saat jatuh, ekornya menyusut ke titik jatuh sambil memudar
 if(sh.state=='fly'&&!sh.rest){trailK=1;trailV.copy(sh.v);hist.unshift(sh.p.clone());hist.length=Math.min(hist.length,20)}
 else if(sh.state=='serve'||sh.state=='toss')hist.length=0;
 else if(hist.length){if(trailK==1)hist.unshift(sh.p.clone());trailK=Math.max(0,trailK-dt/TRAIL_FADE);hist.length=Math.min(hist.length,Math.ceil(20*trailK))}
 for(const c of chars)slashFx(c,dt);
 netWind.update(dt);fx.update(dt,hist,trailV,trailK);drawHint(dt);
  camA+=((sh.state=='fly'||sh.state=='toss'?clamp(sh.p.x/6.7,-1,1)*P.camYaw:0)-camA)*damp(P.camSmooth,dt);
 cam.position.set(Math.sin(camA)*P.camDist,P.camHeight,Math.cos(camA)*P.camDist);cam.lookAt(0,P.camLookY,0);
 cam.updateMatrixWorld();
 {const bar=$('bar'),on=human.charging;bar.style.display=on?'block':'none';
  if(on){const q=human.root.position.clone();q.x+=human.side*.65;q.y+=1.15;q.project(cam);
   bar.style.left=(q.x+1)/2*innerWidth+'px';bar.style.top=(1-q.y)/2*innerHeight+'px';const c=human.charge,f=$('fill').style;f.clipPath=`inset(${100-c*100}% 0 0 0)`;
   f.background=c>=1?'#ff4438':c>=.45?'#ff9f2e':'#4cc3ff'} // biru > oranye > merah (penuh)
  bar.classList.toggle('max',!!on&&human.charge>=1)}
 sunV.value.copy(sun.position).normalize().transformDirection(cam.matrixWorldInverse);AS.value=innerHeight/innerWidth;
 floorRef.render();post.render(S,cam,GFX[gfx].post);
});
