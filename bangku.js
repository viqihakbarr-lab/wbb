import * as THREE from 'three';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
// Tribun penonton (bangku.fbx). Texture ditentukan dari NAMA MESH (nama objek di Blender).
// Nama cukup DIAWALI kata di bawah: "tiang", "tiang.001", "tiang_kiri" semuanya dapat texture tiang.
// FBX-nya tidak perlu UV, UV dibuat di sini mengikuti bentuk terbaru.
const DIR='';
// nama mesh : file texture, lebar & tinggi satu gambar (meter; tinggi null = pas setinggi bidang), n=normal map di pbr/
// Semua TOON (ringan, segaya objek lain). Hanya tiang yang PBR (pbr:true) supaya mengkilap.
const MESH={
 tiang:  {map:'tiang.webp',  w:.5, h:.5, pbr:true,r:.17,metal:1,rmap:'tiang',env:1.6,tanpaAO:true},
 ubin1:  {map:'ubin1.webp',  w:.9, h:.9, n:'beton',bump:.3,tint:0xe4e8ff},
 ubin2:  {map:'ubin2.webp',  w:.9, h:.9, n:'ubin2',ulang:true},
 tegak:  {map:'tegak.webp',  w:1.1,h:1.1,n:'beton',bump:.6},
 samping:{map:'samping.webp',w:1.2,h:1.2,n:'beton',bump:.4},
 dinding:{map:'dinding.webp',w:1.6,h:1.6,n:'beton',bump:.45},
 chevron:{map:'chevron.webp',w:.62,h:null},
 bibir:  {map:'bibir.webp',  w:.7, h:.7},
};
const LAIN='samping'; // dipakai kalau nama mesh tidak dikenal
export const STAND={skala:1, gap:.08, n:2}; // skala 1 = 1 m di Blender jadi 1 m di game; jarak dari dinding; jumlah per sisi

// studio kecil untuk dipantulkan: langit bergradasi + beberapa lampu arena (hanya dipakai tiang)
function makeEnv(R){
 const E=new THREE.Scene(), g=new THREE.SphereGeometry(20,32,16), c=[], col=new THREE.Color();
 const top=new THREE.Color(0x6f97f0), mid=new THREE.Color(0xf2ecff), low=new THREE.Color(0x4a4790);
 for(let i=0;i<g.attributes.position.count;i++){const y=g.attributes.position.getY(i)/20;
  col.copy(mid).lerp(y>0?top:low,Math.min(1,Math.abs(y)*1.6));c.push(col.r,col.g,col.b)}
 g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
 E.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})));
 const lamp=new THREE.MeshBasicMaterial({color:new THREE.Color(7,6.6,6),side:THREE.DoubleSide});
 for(const[x,y,z]of[[8,10,6],[-9,9,3],[0,13,-7],[-4,5,12]]){const q=new THREE.Mesh(new THREE.PlaneGeometry(5,2.2),lamp);q.position.set(x,y,z);q.lookAt(0,0,0);E.add(q)}
 const pm=new THREE.PMREMGenerator(R), t=pm.fromScene(E,.02).texture;pm.dispose();return t}

export async function makeStands(S,R,toon,wallZ,wallT){
 const src=await new FBXLoader().loadAsync(DIR+'bangku.fbx');src.updateMatrixWorld(true);
 const env=makeEnv(R), tl=new THREE.TextureLoader(), cache={};
 const load=(f,srgb,wrap)=>{const key=f+wrap;if(!cache[key]){const t=cache[key]=tl.load(DIR+f);
   if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=R.capabilities.getMaxAnisotropy();t.wrapS=t.wrapT=wrap}return cache[key]};
 const buatMat=o=>{const R1=THREE.RepeatWrapping;
  const map=load(o.map,1,o.ulang?R1:THREE.MirroredRepeatWrapping); // cermin = tanpa garis sambungan
  if(o.pbr)return new THREE.MeshStandardMaterial({map,roughness:o.r,metalness:o.metal,roughnessMap:load(o.rmap+'_r.webp',0,R1),
   envMap:env,envMapIntensity:o.env,vertexColors:true});
  const m=toon({map,color:o.tint??0xdcdfff,vertexColors:true});
  if(o.n){m.normalMap=load(o.n+'_n.webp',0,R1);m.normalScale.setScalar(o.bump??1)}
  return m};
 const nama=Object.keys(MESH), parts=Object.fromEntries(nama.map(n=>[n,{p:[],n:[],uv:[],c:[]}]));
 // titik nol Blender = patokan: tengah, lantai, muka depan tribun. Menambah mesh tidak menggeser yang lain.
 const k=(src.userData.unitScaleFactor||1)/100*STAND.skala;
 const tris=[], planes=new Map();
 src.traverse(o=>{if(!o.isMesh)return;
  let jenis=nama.find(n=>o.name.toLowerCase().startsWith(n));
  if(!jenis){jenis=LAIN;console.warn('bangku.fbx: nama mesh "'+o.name+'" tidak dikenal, pakai texture '+LAIN)}
  let g=o.geometry.clone().applyMatrix4(o.matrixWorld);if(g.index)g=g.toNonIndexed();g.scale(k,k,k);
  if(!g.attributes.normal)g.computeVertexNormals();
  const P=g.attributes.position,N=g.attributes.normal, balik=o.matrixWorld.determinant()<0; // hasil mirror (skala minus)
  for(let i=0;i<P.count;i+=3){
   const id=balik?[i,i+2,i+1]:[i,i+1,i+2];
   const v=id.map(j=>new THREE.Vector3().fromBufferAttribute(P,j)), n=id.map(j=>new THREE.Vector3().fromBufferAttribute(N,j));
   const f=new THREE.Vector3().subVectors(v[1],v[0]).cross(new THREE.Vector3().subVectors(v[2],v[0])).normalize();
   if(!f.lengthSq())continue;
   // bidang datar yang sama digabung, supaya texture tetap utuh walau mesh dipotong-potong
   const key=o.uuid+[f.x,f.y,f.z,f.dot(v[0])].map(x=>Math.round(x*50)).join();
   let box=planes.get(key);if(!box)planes.set(key,box=new THREE.Box3());
   v.forEach(q=>box.expandByPoint(q));
   tris.push({v,n,f,jenis,box})}});
 const semua=new THREE.Box3();
 for(const{v,n,f,jenis,box}of tris){
  const{w,h,tanpaAO}=MESH[jenis], d=parts[jenis], {min,max}=box, dy=max.y-min.y, dz=max.z-min.z;
  const ax=Math.abs(f.x),ay=Math.abs(f.y),az=Math.abs(f.z), datar=ay>=ax&&ay>=az, samping=!datar&&ax>=az;
  const y0=h?0:min.y, hh=h||(datar?w:dy||1);
  for(let j=0;j<3;j++){const q=v[j];semua.expandByPoint(q);d.p.push(q.x,q.y,q.z);d.n.push(n[j].x,n[j].y,n[j].z);
   // bayangan halus: makin gelap ke arah belakang lantai / bawah dinding
   const ao=tanpaAO?1:datar?(dz>.01?.62+.38*(q.z-min.z)/dz:1):(dy>.01?.68+.32*(q.y-min.y)/dy:1);
   d.c.push(ao,ao,ao);
   if(datar)d.uv.push(q.x/w,-q.z/(h||w));
   else d.uv.push((samping?-q.z*Math.sign(f.x):q.x*Math.sign(f.z))/w,(q.y-y0)/hh)}}
 const geo=new THREE.BufferGeometry(),p=[],n=[],uv=[],c=[],mats=[];
 for(const jenis of nama){const d=parts[jenis];if(!d.p.length)continue;
  geo.addGroup(p.length/3,d.p.length/3,mats.length);mats.push(buatMat(MESH[jenis]));
  for(const x of d.p)p.push(x);for(const x of d.n)n.push(x);for(const x of d.uv)uv.push(x);for(const x of d.c)c.push(x)}
 geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
 geo.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
 geo.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
 // dua sisi panjang lapangan = kanan & kiri pemain; tiap sisi disambung STAND.n tribun
 const Z=wallZ+wallT/2+STAND.gap, len=semua.max.x-semua.min.x;
 // isi depth dulu, jadi tiap piksel tribun hanya di-shade sekali
 const depthSaja=new THREE.MeshBasicMaterial({colorWrite:false});
 const hemat=S.userData.hemat=[];
 for(const s of[-1,1])for(let i=0;i<STAND.n;i++){const m=new THREE.Mesh(geo,mats);
  m.position.set((i-(STAND.n-1)/2)*len,0,s*Z);m.rotation.y=s<0?0:Math.PI; // hadap ke lapangan
  m.castShadow=m.receiveShadow=true;S.add(m);
  const d=new THREE.Mesh(geo,depthSaja);d.position.copy(m.position);d.rotation.copy(m.rotation);d.renderOrder=-2;S.add(d);
  hemat.push({mesh:d})}
}
