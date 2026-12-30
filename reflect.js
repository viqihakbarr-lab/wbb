import * as THREE from 'three';
// refleksi lantai ringan: tipis, memudar mengikuti tinggi objek, langit tidak ikut dipantulkan
export function makeFloorReflection(R,S,cam){
 const depth=new THREE.DepthTexture(), rt=new THREE.WebGLRenderTarget(512,288,{type:THREE.HalfFloatType,depthTexture:depth});
 const vcam=new THREE.PerspectiveCamera(), vp=new THREE.Matrix4(), dir=new THREE.Vector3(), old=new THREE.Color();
 const u={map:{value:rt.texture},dmap:{value:depth},vp:{value:vp},inv:{value:new THREE.Matrix4()},px:{value:new THREE.Vector2()},
  strength:{value:.34},fadeH:{value:2.4}};
 const mat=new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,
  vertexShader:`uniform mat4 vp;varying vec4 q;void main(){vec4 w=modelMatrix*vec4(position,1.);q=vp*w;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`uniform sampler2D map,dmap;uniform mat4 inv;uniform vec2 px;uniform float strength,fadeH;varying vec4 q;
  void main(){vec2 uv=q.xy/q.w*.5+.5;
   float d=texture2D(dmap,uv).r;float h=1.2; // jaring transparan tidak menulis depth: anggap tinggi net
   if(d<1.){vec4 w=inv*vec4(vec3(uv,d)*2.-1.,1.);h=w.y/w.w;}
   float f=1.-smoothstep(0.,fadeH,h);vec2 o=px*(.7+1.8*clamp(h,0.,2.));
   vec4 c=(texture2D(map,uv+o)+texture2D(map,uv-o)+texture2D(map,uv+vec2(o.x,-o.y))+texture2D(map,uv+vec2(-o.x,o.y)))*.25;
   if(c.a<.002)discard;
   gl_FragColor=vec4(c.rgb/c.a,c.a*strength*f*f);
   #include <colorspace_fragment>
  }`});
 const plane=new THREE.Mesh(new THREE.PlaneGeometry(24,17).rotateX(-Math.PI/2),mat);
 plane.position.y=.004;plane.renderOrder=-1;S.add(plane);
 let on=true;
 return{
  set(width){on=width>0;plane.visible=on;if(on){const h=Math.round(width/cam.aspect);rt.setSize(width,h);u.px.value.set(1/width,1/h)}},
  render(){if(!on)return;
   const h=Math.round(rt.width/cam.aspect);if(h!=rt.height){rt.setSize(rt.width,h);u.px.value.set(1/rt.width,1/h)}
   cam.updateMatrixWorld();cam.getWorldDirection(dir);
   vcam.position.set(cam.position.x,-cam.position.y,cam.position.z);
   vcam.lookAt(cam.position.x+dir.x,-cam.position.y-dir.y,cam.position.z+dir.z);vcam.updateMatrixWorld();
   vcam.projectionMatrix.copy(cam.projectionMatrix);vcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
   vp.multiplyMatrices(vcam.projectionMatrix,vcam.matrixWorldInverse);u.inv.value.copy(vp).invert();
   const bg=S.background,auto=R.shadowMap.autoUpdate,alpha=R.getClearAlpha();R.getClearColor(old);
   S.background=null;plane.visible=false;R.shadowMap.autoUpdate=false;R.setClearColor(0,0);
   const hemat=S.userData.hemat||[];for(const h of hemat)h.mesh.visible=false;
   R.setRenderTarget(rt);R.clear();R.render(S,vcam);R.setRenderTarget(null);
   for(const h of hemat)h.mesh.visible=true;
   S.background=bg;plane.visible=true;R.shadowMap.autoUpdate=auto;R.setClearColor(old,alpha)}
 };
}
