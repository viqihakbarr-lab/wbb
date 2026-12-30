// goyangan jaring: angin acak halus + hembusan saat kok melesat melewati net
export function makeNetWind(half){
 const parts=[], gusts=[];let t=0, wind=.6, target=.6, next=0;
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 return{
  // axis: komponen lokal yang digeser ('x' atau 'z', tegak lurus net); zOf: posisi z dunia dari vertex
  add(mesh,axis,zOf,bottom,top){const p=mesh.geometry.attributes.position, v=[];
   for(let i=0;i<p.count;i++){const z=zOf(p,i), y=p.getY(i)+mesh.position.y;
    // diam total dekat tiang lalu naik halus sampai tengah; pita atas (kawat tegang) bergerak lebih sedikit
    v.push({z,w:smooth((half-.12-Math.abs(z))/1.8),h:1-.55*smooth((y-bottom)/(top-bottom)),base:axis=='x'?p.getX(i):p.getZ(i)})}
   parts.push({p,axis,v})},
  // dir: arah kok (+1/-1 sepanjang x), power 0..1
  gust(z,dir,power){gusts.push({z,dir,power,t:0});if(gusts.length>4)gusts.shift()},
  update(dt){t+=dt;
   if(t>next){target=.25+Math.random()*.75;next=t+1.2+Math.random()*2.8} // kekuatan angin berganti acak
   wind+=(target-wind)*Math.min(1,dt*1.2);
   for(const g of gusts)g.t+=dt;
   while(gusts.length&&gusts[0].t>1.8)gusts.shift();
   for(const{p,axis,v}of parts){
    for(let i=0;i<v.length;i++){const{z,w,h,base}=v[i];
     let d=wind*(.038*Math.sin(1.7*t+1.1*z)+.02*Math.sin(3.1*t-2.3*z+1.3)+.011*Math.sin(4.7*t+3.7*z+h*2));
     for(const g of gusts){const dz=(z-g.z)/1.2;d+=g.dir*g.power*.17*Math.exp(-2.6*g.t-dz*dz)*Math.sin(9*g.t)}
     const x=base+d*w*h;
     if(axis=='x')p.setX(i,x);else p.setZ(i,x)}
    p.needsUpdate=true}}
 };
}
