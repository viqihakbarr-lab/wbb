// HUD pilih karakter: satu SVG dengan koordinat gambar referensi (1672x941)
const P=(p,f,x='')=>`<polygon points="${p}" fill="${f}" ${x}/>`;
const T=(x,y,s,t,f='#fff',e='')=>`<text x="${x}" y="${y}" font-size="${s}" fill="${f}" ${e}>${t}</text>`;
const NAVY='#2c2870', LIME='#b9f43f';
// bingkai kartu: jajar genjang dengan sudut terpotong (x,y = kiri atas, g = pelebaran)
function frame(x,y,g=0){const q=[[x+8-g,y-g],[x+131+g,y-g],[x+123+g,y+163+g],[x-g,y+163+g]],c=7,out=[];
 q.forEach((p,i)=>{for(const n of[q[(i+3)%4],q[(i+1)%4]]){const l=Math.hypot(n[0]-p[0],n[1]-p[1]);out.push((p[0]+(n[0]-p[0])*c/l).toFixed(1)+','+(p[1]+(n[1]-p[1])*c/l).toFixed(1))}});return out.join(' ')}
const line=(q,color,w,x='')=>P(q,'none',`stroke="${color}" stroke-width="${w}" stroke-linejoin="round" ${x}`);
const xy=i=>[44+i%3*137,[154,338,521][i/3|0]];
function card(i,pics){
 const [x,y]=xy(i),q=frame(x,y),shadow=`<g transform="translate(3 5)">${P(q,'#1d1a55','opacity=".35"')}</g>`;
 const rim=line(q,'#2b2766',6),white=line(q,'#e9e6ff',3);
 if(!pics[i])return '<g class="lk">'+shadow+rim+P(q,'#4b478f')+white+`<path transform="translate(${x+43} ${y+40}) scale(1.9)" d="M6 10V7a6 6 0 0 1 12 0v3h2v12H4V10zm3 0h6V7a3 3 0 0 0-6 0z" fill="#c9c6ee"/>`+T(x+66,y+120,18,'LOCKED','#c9c6ee','text-anchor="middle" letter-spacing="3"')+'</g>';
 return `<g data-i="${i}" class="b">${shadow}${rim}<clipPath id="c${i}">${P(q,'#000')}</clipPath><image href="${pics[i]}" x="${x}" y="${y}" width="131" height="163" preserveAspectRatio="xMidYMid slice" clip-path="url(#c${i})"/><g clip-path="url(#c${i})">${P(`${x+131},${y+50} ${x+131},${y+163} ${x+92},${y+163}`,'#fff','opacity=".16"')}</g>${white}</g>`}
// bingkai terpilih: pendar hijau, garis lime tebal, garis dalam gelap, label P1
function picked(){const [x,y]=xy(0),q=frame(x,y,3);
 return `<g id="p1">${line(q,'#b9f43f',20,'opacity=".2"')}${line(q,'#b9f43f',13,'opacity=".4"')}${line(q,'#c8ff4a',7)}${line(q,'#f4ffd6',1.5)}${line(frame(x,y,-2),'#24205c',2)}
 ${P('56,146 95,145 98,148 91,172 87,175 49,176 46,173 52,149',LIME,'stroke="#24205c" stroke-width="2.5" stroke-linejoin="round"')}${T(58,169,23,'P1','#1d1a4a')}</g>`}
const bolt=(x,y,k,f='#fff')=>`<path transform="translate(${x} ${y}) scale(${k})" d="M8-22-14 4H-3L-9 22 15-6H3Z" fill="${f}"/>`;
const star=(x,y,f)=>`<path transform="translate(${x} ${y})" d="M0-19Q4-5 17 0Q4 5 0 19Q-4 5-17 0Q-4-5 0-19Z" fill="${f}"/>`;
function skill(x,y,label,art){return `<g class="sk"><circle cx="${x}" cy="${y+3}" r="44" fill="#14104a" opacity=".45"/><circle cx="${x}" cy="${y}" r="43" fill="url(#orb)" stroke="#d9d5ff" stroke-width="2.5"/><circle cx="${x}" cy="${y}" r="37" fill="none" stroke="#1c1858" stroke-width="3"/><g transform="translate(${x} ${y})" fill="#fff">${art}</g><rect x="${x-26}" y="${y+40}" width="52" height="21" rx="7" fill="#221e62" stroke="#8d86dd"/>${T(x,y+56,16,label,'#fff','text-anchor="middle" font-weight="600"')}</g>`}
const DASH='<path d="M32-38-12-5 3-4-30 34 22-8 6-9Z"/><path d="M-40 14-10-6-18 8ZM8 16 40-4 18 24ZM-22-14 2-24-8-10Z" fill="#c9c4ff"/>';
const SMASH='<path d="M-12 0 8-37 4-6ZM-7 2 31-36 8 1ZM-1 7 38-18 8 12ZM5 14 34 4 8 20Z" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><path d="M-13-1 3 14-9 27Q-19 37-28 28T-26 9Z"/><path d="M-22 13-9 26" stroke="#37318c" stroke-width="2.5"/>';
const SWIRL='<path d="M-32 2C-34 34 22 42 34 4C22 26-12 30-19 8C-24-10-6-22 8-14C-4-34-30-24-32 2Z"/><path d="M-6 6C-8 18 14 20 18 4C10 11 2 10 2 2Q6-6 16-6L10-20C-2-16-5-4-6 6Z" fill="#c9c4ff"/><circle cx="17" cy="-22" r="7"/>';
// bingkai preview bersudut membulat
const PV='M1246 427.6 1630 414.4Q1643 414 1642 427L1629 569Q1628 581 1616 581.4L1236 592.6Q1223 593 1224 581L1234 440Q1235 428 1246 427.6Z';
// hiasan tepi kanan: deretan bilah miring + tiga chevron (x dihitung dari tepi kanan)
function trim(){let o='';for(let i=0;i<6;i++)o+=P(`${-58+i*10},104 ${-50+i*10},104 ${-72+i*10},138 ${-80+i*10},138`,i<3?'#b9f43f':'#c4bfff',`opacity="${1-i*.11}"`);
 for(let i=0;i<3;i++)o+=`<path d="M${-72+i*18} 722l16 20-16 20" fill="none" stroke="${i==2?'#b9f43f':'#d9d5ff'}" stroke-width="7" opacity="${.45+i*.27}"/>`;return o}
export function hudSVG(pics){
 return `<svg id="cs" xmlns="http://www.w3.org/2000/svg" font-family="'Roboto Condensed','Arial Narrow',sans-serif" font-weight="700" font-style="italic">
<defs><linearGradient id="pn" x1="0" x2="1" y1="0" y2="0"><stop offset=".06" stop-color="#514ab0" stop-opacity="0"/><stop offset=".3" stop-color="#4a43a6" stop-opacity=".45"/><stop offset=".6" stop-color="#3a3492" stop-opacity=".9"/><stop offset="1" stop-color="#28236c" stop-opacity=".97"/></linearGradient>
<radialGradient id="orb" cx=".4" cy=".25" r=".85"><stop stop-color="#645cd0"/><stop offset=".6" stop-color="#37308f"/><stop offset="1" stop-color="#1d1960"/></radialGradient>
<linearGradient id="bd" x1="0" x2="1"><stop stop-color="#c4bfff" stop-opacity="0"/><stop offset="1" stop-color="#c4bfff"/></linearGradient>
<linearGradient id="lm" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#d8ff66"/><stop offset="1" stop-color="#a6ec2a"/></linearGradient></defs>
<g id="bgL">${P('-40,0 540,0 0,620 -40,660','#dcd8ff','opacity=".22"')}${P('-40,430 34,478 0,540 -40,560',LIME)}${P('-40,860 0,880 260,941 -40,941',NAVY,'opacity=".8"')}${P('0,915 120,941 70,941 0,926',LIME)}</g>
<g id="bgR">${P('-185,0 0,0 0,941 -505,941 -458,335 -330,185','url(#pn)')}${P('-190,0 -128,0 -470,500 -468,420','url(#bd)','opacity=".25"')}${P('0,330 0,455 -335,941 -430,941','url(#bd)','opacity=".18"')}${P('-105,0 0,0 0,190 -205,430','#221d5c','opacity=".65"')}${trim()}
${P('0,232 0,292 -96,428 -112,428','url(#lm)')}${P('0,668 0,696 -128,764 -176,764','url(#lm)')}${P('0,720 0,941 -470,941',NAVY,'opacity=".7"')}${P('-448,941 -338,878 -294,878 -396,941','url(#lm)')}<path d="M0 704-240 830M-340 941-150 846" stroke="#d9d5ff" stroke-width="3" opacity=".5"/></g>
<g id="gTL">${P('-500,28 372,16 344,92 -500,104',NAVY)}${P('378,16 404,16 362,93 344,93',LIME)}
<g transform="translate(60 58) rotate(18)">${bolt(0,0,1.5)}<path d="M-30 8 26-18M-26 18 14 2" stroke="#fff" stroke-width="4"/></g>
${T(113,54,32,'Character Select')}${T(113,80,18,'Choose your character','#dedcff','font-weight="600"')}
</g><g id="gTR">${P('1475,36 1616,34 1601,72 1466,73',NAVY)}<g fill="#fff"><circle cx="1491" cy="47" r="7"/><path d="M1479 65q1-11 12-11t12 11z"/><circle cx="1506" cy="49" r="5"/><path d="M1505 55q9 0 9 10h-9z"/></g>${T(1536,63,27,'1 / 2')}${P('1630,33 1654,33 1632,72 1612,72',LIME)}
</g><g id="gL">${[0,1,2,3,4,5,6,7,8].map(i=>card(i,pics)).join('')}
${picked()}
</g><g id="gR"><g transform="rotate(-9 1282 230)">${T(1284,234,116,'','#1d1a55','id="n2"')}${T(1280,229,116,'','#fff','id="nm"')}</g>
${P('1270,260 1432,224 1422,210 1526,174 1478,221 1496,221 1438,274 1450,240','url(#lm)')}
${P('1272,262 1446,254 1436,292 1267,300',NAVY)}${bolt(1298,277,.75)}${T(1328,285,22,'','#fff','id="ty"')}
${P('1270,314 1490,302 1481,342 1263,355',NAVY)}<g id="st"></g>${T(1266,385,19,'','#eceaff','id="tx" font-weight="600" transform="rotate(-3 1266 385)"')}
<path d="${PV}" transform="translate(4 7)" fill="#14104a" opacity=".45"/><clipPath id="pv"><path d="${PV}"/></clipPath><image id="shot" x="1224" y="414" width="418" height="180" preserveAspectRatio="xMidYMid slice" clip-path="url(#pv)"/><path d="${PV}" fill="none" stroke="#f1efff" stroke-width="3.5"/>
${skill(1318,650,'Dash',DASH)}${skill(1445,648,'Smash',SMASH)}${skill(1574,647,'Skill',SWIRL)}
</g><g id="gBL"><g id="court">${P('30,735 416,749 405,812 22,812',NAVY,'opacity=".94"')}<clipPath id="th">${P('46,739 187,741 181,812 41,810','#000')}</clipPath><image id="thumb" x="40" y="737" width="148" height="77" preserveAspectRatio="xMidYMid slice" clip-path="url(#th)"/>${P('46,739 187,741 181,812 41,810','none','stroke="#fff" stroke-width="3"')}
${T(200,774,20,'Court')}${T(198,799,20,'Standard Court','#fff','font-weight="600"')}<path d="M376 777h19l-6-6M397 789h-19l6 6" stroke="#fff" stroke-width="3" fill="none"/>
</g><g id="bk" class="b">${P('24,862 219,863 205,904 20,903',NAVY)}<rect x="49" y="871" width="44" height="27" rx="6" fill="#fff"/>${T(71,891,18,'Esc','#1d1a4a','text-anchor="middle"')}${T(112,892,23,'Back')}</g>
</g><g id="gBR"><g id="ok" class="b">${P('1350,792 1668,785 1630,888 1310,894',NAVY,'opacity=".8"')}${P('1360,800 1655,795 1622,875 1325,882','url(#lm)')}<path d="M1364 805 1646 800" stroke="#f2ffc4" stroke-width="3"/>${''}${T(1416,850,40,'Confirm','#1b1850')}<path d="m1590 822 18 15-20 15" stroke="#1b1850" stroke-width="6" fill="none"/></g></g></svg>`}
export const starsSVG=n=>[0,1,2,3,4].map(i=>star(1295+i*42,333-i*2.3,i<n?'#d9d4ff':'#6b64b8')).join('');

export function layoutHUD(ui){
 const a=innerWidth/innerHeight, tall=a<1.15, k=tall?innerWidth/900:Math.min(innerWidth/1672,innerHeight/941), w=innerWidth/k, h=innerHeight/k, dx=w-1672, dy=h-941;
 ui.setAttribute('viewBox',`0 0 ${w} ${h}`);
 const at=(id,v)=>ui.querySelector('#'+id).setAttribute('transform',v);
 at('bgL',`scale(1 ${h/941})`);at('bgR',`translate(${w} 0) scale(${tall?.55:1} ${h/941})`);
 at('gTL','');at('gTR',`translate(${dx} 0)`);at('gBL',`translate(0 ${dy})`);at('gBR',`translate(${dx} ${dy})`);
 at('gL',tall?`translate(0 ${h}) scale(.8) translate(0 -850)`:`translate(0 ${dy/2})`);
 at('gR',tall?`translate(${w} 90) scale(.85) translate(-1672 0)`:`translate(${dx} ${dy/2})`);
 ui.querySelector('#court').style.display=tall?'none':'';
}
