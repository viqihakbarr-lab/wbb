import * as THREE from 'three';
// efek akhir: bloom tipis + color grading (dipakai di preset Medium & High)
export function makePost(R){
 const opt={type:THREE.HalfFloatType,depthBuffer:false};
 const rt=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:4}); // samples = anti-aliasing
 const a=new THREE.WebGLRenderTarget(1,1,opt), b=a.clone(), size=new THREE.Vector2();
 const cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1), quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)), scene=new THREE.Scene().add(quad);
 const pass=(uniforms,body)=>new THREE.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 v;\n'+body});
 // hanya bagian yang sangat terang yang berpendar
 const bright=pass({map:{value:rt.texture},px:{value:new THREE.Vector2()}},`uniform sampler2D map;uniform vec2 px;
  void main(){vec3 c=(texture2D(map,v+px).rgb+texture2D(map,v-px).rgb+texture2D(map,v+vec2(px.x,-px.y)).rgb+texture2D(map,v+vec2(-px.x,px.y)).rgb)*.25;
  float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.82,1.15,l),1.);}`);
 const blur=pass({map:{value:null},d:{value:new THREE.Vector2()}},`uniform sampler2D map;uniform vec2 d;
  void main(){vec3 c=texture2D(map,v).rgb*.227;
  c+=(texture2D(map,v+d*1.385).rgb+texture2D(map,v-d*1.385).rgb)*.316;
  c+=(texture2D(map,v+d*3.231).rgb+texture2D(map,v-d*3.231).rgb)*.070;gl_FragColor=vec4(c,1.);}`);
 const grade=pass({map:{value:rt.texture},glow:{value:a.texture}},`uniform sampler2D map,glow;
  void main(){vec3 c=texture2D(map,v).rgb+texture2D(glow,v).rgb*.45;
  c=sRGBTransferOETF(vec4(clamp(c,0.,1.),1.)).rgb;
  c=mix(c,c*c*(3.-2.*c),.22);                                  // kontras
  float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,1.08);   // saturasi
  c+=mix(vec3(.012,-.004,.032),vec3(.018,.006,-.014),smoothstep(.2,.85,l))*(1.-c); // bayangan sejuk, sorot hangat
  c*=1.-.10*smoothstep(.35,.85,length(v-.5));                  // vignette halus
  gl_FragColor=vec4(c,1.);}`);
 const draw=(m,target)=>{quad.material=m;R.setRenderTarget(target);R.render(scene,cam)};
 function render(S,view,on){
  if(!on){R.setRenderTarget(null);R.render(S,view);return}
  R.getDrawingBufferSize(size);
  if(rt.width!=size.x||rt.height!=size.y){rt.setSize(size.x,size.y);const w=Math.max(1,size.x>>2),h=Math.max(1,size.y>>2);a.setSize(w,h);b.setSize(w,h);bright.uniforms.px.value.set(1/size.x,1/size.y)}
  R.setRenderTarget(rt);R.render(S,view);
  draw(bright,a);
  for(const r of[1,2]){blur.uniforms.map.value=a.texture;blur.uniforms.d.value.set(r/a.width,0);draw(blur,b);
   blur.uniforms.map.value=b.texture;blur.uniforms.d.value.set(0,r/a.height);draw(blur,a)}
  draw(grade,null)}
 return{rt,render};
}
