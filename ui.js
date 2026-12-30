// tombol atas (setting + fullscreen), panel Settings, dan atur tombol sentuh
export const DEFAULTS={lang:'en',diff:'medium',cam:50,marker:true,slash:true};
export function loadPrefs(){try{return{...DEFAULTS,...JSON.parse(localStorage.getItem('rr-prefs'))}}catch{return{...DEFAULTS}}}

const svg=(d,extra='')=>`<svg viewBox="0 0 24 24" ${extra}>${d}</svg>`;
const ICON={
 general:svg('<path fill-rule="evenodd" d="M10 2h4l.5 2.7 1.8.8 2.3-1.6 2.8 2.8-1.6 2.3.8 1.8 2.7.5v4l-2.7.5-.8 1.8 1.6 2.3-2.8 2.8-2.3-1.6-1.8.8L14 22h-4l-.5-2.7-1.8-.8-2.3 1.6-2.8-2.8 1.6-2.3-.8-1.8L2 12.700V10l2.700-.5.8-1.800-1.600-2.300 2.800-2.800 2.300 1.600 1.800-.8zM12 8.400a3.600 3.600 0 1 0 0 7.200 3.600 3.600 0 0 0 0-7.200z"/>'),
 graphics:svg('<path fill-rule="evenodd" d="M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-6v2h3v2H7v-2h3v-2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm0 2v10h16V5z"/>'),
 audio:svg('<path d="M3 9h4l6-5v16l-6-5H3z"/><path d="M16 8.500a5 5 0 0 1 0 7M18.500 5.500a9 9 0 0 1 0 13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
 controls:svg('<path fill-rule="evenodd" d="M7 6h10a6 6 0 0 1 6 6.500c0 3-1 5.500-3 5.500-2.200 0-2.800-3-5-3H9c-2.200 0-2.800 3-5 3-2 0-3-2.500-3-5.500A6 6 0 0 1 7 6zm0 2.500V10H5.500v2H7v1.500h2V12h1.500v-2H9V8.500zM16 8.600a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400zm2.500 2.600a1.200 1.200 0 1 0 0 2.400 1.200 1.200 0 0 0 0-2.400z"/>'),
 account:svg('<circle cx="12" cy="7" r="5"/><path d="M3 21c0-5 4-7.500 9-7.500s9 2.500 9 7.500z"/>'),
 globe:svg('<g fill="none" stroke="currentColor" stroke-width="1.700"><circle cx="12" cy="12" r="9.500"/><ellipse cx="12" cy="12" rx="4.300" ry="9.500"/><path d="M3 9h18M3 15h18"/></g>'),
};
const TXT={
 en:{title:'Settings',general:'General',graphics:'Graphics',audio:'Audio',controls:'Controls',account:'Account',language:'Language',opponent:'AI Opponent',level:'Difficulty',easy:'Easy',medium:'Medium',hard:'Hard',pro:'Professional',
  d_easy:'Slow to react, often misses.',d_medium:'A balanced rally partner.',d_hard:'Fast, accurate, attacks often.',d_pro:'Very fast and aims away from you.',gameplay:'Gameplay',cam:'Camera Follow',marker:'Landing Marker',markerTip:'Shows where the shuttle will land on your side',slash:'Racket Slash Effect',
  quality:'Quality',low:'Low',high:'High',qNote:'Higher quality adds reflections, sharper shadows and post effects.',noSound:'The game has no sound yet, so these sliders are not active.',master:'Master Volume',music:'Music Volume',sfx:'SFX Volume',noAccount:'Accounts are not available yet.',
  move:'Move',jump:'Jump',smash:'Smash',set:'Set / Toss',dive:'Dive',pause:'Pause',mouseL:'J / Left click',mouseR:'K / Right click',edit:'Edit touch buttons',reset:'Reset to Default',apply:'Apply',size:'Size',opacity:'Transparency',done:'Done',resetPos:'Reset',all:'All buttons'},
 id:{title:'Pengaturan',general:'Umum',graphics:'Grafik',audio:'Audio',controls:'Kontrol',account:'Akun',language:'Bahasa',opponent:'Lawan AI',level:'Tingkat',easy:'Mudah',medium:'Sedang',hard:'Sulit',pro:'Profesional',
  d_easy:'Reaksi lambat, sering luput.',d_medium:'Lawan rally yang seimbang.',d_hard:'Cepat, akurat, sering menyerang.',d_pro:'Sangat cepat dan mengincar tempat kosong.',gameplay:'Permainan',cam:'Kamera Mengikuti',marker:'Penanda Jatuh Kok',markerTip:'Menunjukkan tempat kok akan jatuh di sisimu',slash:'Efek Tebasan Raket',
  quality:'Kualitas',low:'Rendah',high:'Tinggi',qNote:'Kualitas tinggi menambah pantulan, bayangan tajam, dan efek layar.',noSound:'Game belum punya suara, jadi slider ini belum aktif.',master:'Volume Utama',music:'Volume Musik',sfx:'Volume Efek',noAccount:'Fitur akun belum tersedia.',
  move:'Gerak',jump:'Lompat',smash:'Smash',set:'Set / Lempar',dive:'Diving',pause:'Jeda',mouseL:'J / Klik kiri',mouseR:'K / Klik kanan',edit:'Atur tombol sentuh',reset:'Kembalikan Awal',apply:'Terapkan',size:'Ukuran',opacity:'Transparansi',done:'Selesai',resetPos:'Reset',all:'Semua tombol'}};

const CSS=`
#veil{position:fixed;inset:0;background:#1b1a4a59;backdrop-filter:blur(3px);z-index:30}#veil[hidden],#ebar[hidden]{display:none}
#set{position:absolute;left:50%;top:50%;width:1126px;height:718px;box-sizing:border-box;border:4px solid #7d6df2;border-radius:30px 22px 30px 22px;background:#eef0fdf7;box-shadow:0 18px 60px #16124a66,inset 0 0 0 3px #fff;color:#23235a;font:italic 700 27px 'Roboto Condensed','Arial Narrow',Arial,sans-serif;touch-action:none}
#set svg{width:36px;height:36px;fill:currentColor;flex:none}#set button{font:inherit;color:inherit;cursor:pointer;border:0;background:none;padding:0;-webkit-tap-highlight-color:transparent}
#set button:focus-visible,#set input:focus-visible,#set select:focus-visible{outline:3px solid #ff9f2e;outline-offset:2px}
.hd{position:absolute;left:9px;right:4px;top:4px;height:80px;border-radius:20px 10px 18px 18px;background:linear-gradient(115deg,transparent 0 72%,#4b429655 72% 76%,transparent 76% 79%,#4b429655 79% 90%,transparent 90%),#2f2b68;color:#fff;display:flex;align-items:center;gap:22px;padding-left:56px;font-size:45px}
.hd svg{width:60px!important;height:60px!important}.hd #sClose{position:absolute;right:24px;top:18px;width:44px;height:44px;color:#fff}#sClose svg{width:44px!important;height:44px!important}
.deco{position:absolute;width:56px;height:56px;pointer-events:none;background:linear-gradient(135deg,transparent 0 40%,#6a58f0 40% 52%,transparent 52% 60%,#6a58f0 60% 66%,transparent 66%)}
.side{position:absolute;left:8px;top:92px;bottom:8px;width:280px;border-radius:14px 10px 10px 22px;background:repeating-linear-gradient(125deg,#dcdefa 0 46px,#d5d7f7 46px 62px)}
.side button{position:absolute;left:8px;width:243px;height:77px;display:flex!important;align-items:center;gap:20px;padding-left:25px!important;border-radius:12px!important;color:#4a4888!important}
.side button.on{background:linear-gradient(100deg,#6352f6,#5a46ea)!important;color:#fff!important;box-shadow:0 4px 10px #4a3ad055}
.pg{position:absolute;left:316px;top:100px;width:780px;height:490px}.pg[hidden]{display:none}
.row{position:absolute;left:0;right:0;height:52px;display:flex;align-items:center}
.row>label,.row>.lb{position:absolute;left:68px;white-space:nowrap;font-weight:600}.row>.ic{position:absolute;left:0;display:flex}
.h{font-size:31px;font-weight:700!important}.line{position:absolute;left:0;right:0;height:4px;border-radius:2px;background:#bfc0ee}
.row select{position:absolute;right:0;width:262px;height:58px;border:0;border-radius:14px;background:#d6d7f6 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%2323235a' stroke-width='4.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 9l7 7 7-7'/%3E%3C/svg%3E") right 20px center/26px no-repeat;-webkit-appearance:none;appearance:none;color:#23235a;font:inherit;font-size:25px;text-align:center;cursor:pointer}
.seg{position:absolute;right:0;display:flex;gap:6px;padding:6px;border-radius:16px;background:#d6d7f6}
#set .seg button{height:46px;padding:0 20px;border-radius:11px;color:#4a4888;font-size:24px}#set .seg button.on{background:#5b4cf5;color:#fff}
.note{position:absolute;left:68px;right:0;font:italic 600 22px 'Roboto Condensed','Arial Narrow',sans-serif;color:#6a68a6}
.row input[type=range]{position:absolute;left:330px;width:375px;height:34px;margin:0;background:none;-webkit-appearance:none;appearance:none;touch-action:none;cursor:pointer}
.row input::-webkit-slider-runnable-track{height:12px;border-radius:6px;background:linear-gradient(90deg,#5b4cf5 var(--v),#b3b5e8 var(--v))}
.row input::-webkit-slider-thumb{-webkit-appearance:none;width:32px;height:32px;margin-top:-10px;border-radius:50%;background:#fff;border:3px solid #a9a6e6;box-shadow:0 2px 6px #2a217055}
.row input::-moz-range-track{height:12px;border-radius:6px;background:#b3b5e8}.row input::-moz-range-progress{height:12px;border-radius:6px;background:#5b4cf5}
.row input::-moz-range-thumb{width:26px;height:26px;border-radius:50%;background:#fff;border:3px solid #a9a6e6}
.row input:disabled{opacity:.45;cursor:default}.row output{position:absolute;right:6px}
#set .sw{position:absolute;right:2px;width:70px;height:39px;border-radius:20px;background:#b3b5e8;transition:background .15s}
.sw::after{content:'';position:absolute;left:4px;top:4px;width:31px;height:31px;border-radius:50%;background:#fff;box-shadow:0 2px 4px #2a217044;transition:transform .15s}
#set .sw[aria-checked=true]{background:#5b4cf5}.sw[aria-checked=true]::after{transform:translateX(31px)}
.q{display:inline-grid;place-items:center;width:32px;height:32px;margin-left:14px;border-radius:50%;background:#bfc0ee;color:#fff;cursor:help;vertical-align:middle;font-size:22px}
.key{position:absolute;right:0;padding:5px 18px;border-radius:10px;background:#d6d7f6;font-size:23px}
.ft{position:absolute;left:326px;right:42px;bottom:26px;display:flex;justify-content:space-between;align-items:center}
#set .ft button{display:flex;align-items:center;justify-content:center;gap:16px;border-radius:14px;font-size:30px}
#set #sReset{width:362px;height:70px;border:3px solid #a9a8dc;background:#e6e8fb;color:#2d2c66;font-size:27px}
#set #sApply{width:330px;height:70px;background:linear-gradient(100deg,#6454f7,#5543e8);color:#fff;box-shadow:0 5px 14px #4a3ad066}
#set button:active{filter:brightness(.92)}
#set .wide{position:absolute;left:68px;height:58px;padding:0 28px;border-radius:14px;background:#d6d7f6}
#ebar{position:fixed;left:50%;top:80px;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;align-items:center;gap:10px;width:min(460px,92vw);padding:10px 14px;box-sizing:border-box;border:3px solid #7d6df2;border-radius:16px;background:#eef0fdf2;color:#23235a;font:italic 700 16px 'Roboto Condensed','Arial Narrow',sans-serif;z-index:31}
#ebar button{font:inherit;border:0;border-radius:9px;padding:7px 16px;background:#5b4cf5;color:#fff;cursor:pointer}#ebar input{accent-color:#5b4cf5;touch-action:pan-x;width:120px}#ebar b{width:100%;text-align:center}`;

export function initUI({getGfx,setGfx,setPaused,prefs,onPrefs}){
 const $=id=>document.getElementById(id),BASE={joy:130,bS:100,bT:76,bJ:76,bD:76};
 let cfg={};try{cfg=JSON.parse(localStorage.getItem('rr-touch'))||{}}catch{}
 const save=()=>{try{localStorage.setItem('rr-touch',JSON.stringify(cfg))}catch{}};
 const apply=()=>{for(const id in BASE){const e=$(id),c=cfg[id]||{},w=BASE[id]/2;
  e.style.transform=`scale(${c.s||1})`;e.style.opacity=c.o??1;
  if(c.x!=null){e.style.right=e.style.bottom='auto';e.style.left=`calc(${c.x*100}% - ${w}px)`;e.style.top=`calc(${c.y*100}% - ${w}px)`}}};
 const orig=Object.fromEntries(Object.keys(BASE).map(id=>[id,$(id).style.cssText]));
 document.head.insertAdjacentHTML('beforeend',`<style>
/* tombol atas: bentuk miring, warna, dan transparansi sama dengan papan skor (satuan --k = skala papan skor) */
.ib{--k:calc(min(220px,52vw) / 426);position:fixed;top:calc(8px + var(--k) * 3);width:calc(var(--k) * 87);height:calc(var(--k) * 54);display:grid;place-items:center;cursor:pointer;z-index:20;-webkit-tap-highlight-color:transparent}
.ib::before{content:"";position:absolute;inset:0;background:linear-gradient(#3471d4,#2657b4);clip-path:polygon(0 0,71.3% 0,100% 100%,28.7% 100%);opacity:.5;transition:opacity .15s}
.ib::after{content:"";position:absolute;inset:-8px 0}.ib:hover::before,.ib.on::before{opacity:.85}
.ib svg{position:relative;width:calc(var(--k) * 34);height:calc(var(--k) * 34);fill:none;stroke:#fff;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
.ib:active svg{transform:scale(.88)}
#bGear{left:calc(50% - var(--k) * 281)}#bFull{left:calc(50% - var(--k) * 353)}
.edit .t{display:grid!important;outline:2px dashed #fff;z-index:10;cursor:move}.edit .t.sel{outline-color:#ffe23d}</style><style>${CSS}</style>`);
 document.body.insertAdjacentHTML('beforeend',`<div id="bFull" class="ib" title="Layar penuh"><svg viewBox="0 0 24 24"><path d="M4 8.5V6a2 2 0 0 1 2-2h2.5M15.5 4H18a2 2 0 0 1 2 2v2.5M20 15.5V18a2 2 0 0 1-2 2h-2.5M8.5 20H6a2 2 0 0 1-2-2v-2.5"/></svg></div><div id="bGear" class="ib" title="Pengaturan"><svg viewBox="0 0 24 24"><path d="M9.8 5.5L10.2 2.9L13.8 2.9L14.2 5.5L16.5 6.8L19.0 5.9L20.8 9.0L18.8 10.7L18.8 13.3L20.8 15.0L19.0 18.1L16.5 17.2L14.2 18.5L13.8 21.1L10.2 21.1L9.8 18.5L7.5 17.2L5.0 18.1L3.2 15.0L5.2 13.3L5.2 10.7L3.2 9.0L5.0 5.9L7.5 6.8Z"/><circle cx="12" cy="12" r="3"/></svg></div>`);
 const t=k=>`<span data-t="${k}"></span>`;
 const slider=(id,key,y,dis)=>`<div class="row" style="top:${y}px"><label for="${id}">${t(key)}</label><input id="${id}" type="range" min="0" max="100" step="5" ${dis?'disabled':''}><output for="${id}"></output></div>`;
 const toggle=(id,key,y,tip)=>`<div class="row" style="top:${y}px"><span class="lb">${t(key)}${tip?'<span class="q">?</span>':''}</span><button class="sw" id="${id}" role="switch" data-k="${key}"></button></div>`;
 const head=(icon,key,y)=>`<div class="row" style="top:${y}px"><span class="ic">${ICON[icon]}</span><span class="lb h">${t(key)}</span></div>`;
 const seg=(key,list,y,label)=>`<div class="row" style="top:${y}px"><span class="lb">${t(label)}</span><div class="seg" data-seg="${key}">${list.map(v=>`<button data-v="${v}">${t(v)}</button>`).join('')}</div></div>`;
 const PAGES={
  general:`${head('globe','language',6)}<div class="row" style="top:6px"><select id="sLang" aria-label="Language"><option value="en">English</option><option value="id">Indonesia</option></select></div><div class="line" style="top:74px"></div>
   ${head('account','opponent',90)}${seg('diff',['easy','medium','hard','pro'],146,'level')}<div class="note" id="sDesc" style="top:204px"></div><div class="line" style="top:248px"></div>
   ${head('controls','gameplay',264)}${slider('sCam','cam',318)}${toggle('sMarker','marker',372,1)}${toggle('sSlash','slash',426)}`,
  graphics:`${head('graphics','graphics',6)}${seg('gfx',['low','medium','high'],80,'quality')}<div class="note" style="top:146px">${t('qNote')}</div>`,
  audio:`${head('audio','audio',6)}${slider('sA1','master',80,1)}${slider('sA2','music',140,1)}${slider('sA3','sfx',200,1)}<div class="note" style="top:276px">${t('noSound')}</div>`,
  controls:`${head('controls','controls',6)}${[['move','WASD'],['jump','Space'],['smash','mouseL'],['set','mouseR'],['dive','Shift / L'],['pause','Esc']].map(([a,k],n)=>`<div class="row" style="top:${62+n*55}px"><span class="lb">${t(a)}</span><span class="key">${k.startsWith('mouse')?t(k):k}</span></div>`).join('')}<button class="wide" id="sEdit" style="top:404px">${t('edit')}</button>`,
  account:`${head('account','account',6)}<div class="note" style="top:80px">${t('noAccount')}</div>`};
 document.body.insertAdjacentHTML('beforeend',`<div id="veil" hidden><div id="set" role="dialog" aria-modal="true">
  <div class="hd">${ICON.general}${t('title')}<button id="sClose" aria-label="Close">${svg('<path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="3.200" stroke-linecap="round"/>')}</button></div>
  <i class="deco" style="left:-3px;top:-3px"></i><i class="deco" style="right:-2px;bottom:-2px;transform:rotate(180deg)"></i>
  <div class="side" role="tablist">${Object.keys(PAGES).map((k,n)=>`<button role="tab" data-tab="${k}" style="top:${24+n*81}px">${ICON[k]}${t(k)}</button>`).join('')}</div>
  ${Object.entries(PAGES).map(([k,h])=>`<div class="pg" data-pg="${k}">${h}</div>`).join('')}
  <div class="ft"><button id="sReset">${svg('<path d="M5 10a7.500 7.500 0 1 1 9 9.300" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round"/><path d="M1.500 9h8L5 15z"/>')}${t('reset')}</button><button id="sApply">${svg('<path d="M4 13l5 5L20 6" fill="none" stroke="currentColor" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"/>')}${t('apply')}</button></div>
 </div></div>
 <div id="ebar" hidden><b id="sName"></b><label>${t('size')} <input id="sSize" type="range" min="0.6" max="1.6" step="0.05"></label><label>${t('opacity')} <input id="sOp" type="range" min="0" max="0.85" step="0.05"></label><button id="eReset">${t('resetPos')}</button><button id="eDone">${t('done')}</button></div>`);
 let sel=null,draft={},tab='general';const veil=$('veil'),panel=$('set'),ebar=$('ebar'),body=document.body;
 const each=(q,f)=>document.querySelectorAll(q).forEach(f);
 // skala panel mengikuti layar (desain dasar 1126x718, sama dengan gambar acuan)
 const fit=()=>panel.style.transform=`translate(-50%,-50%) scale(${Math.min((innerWidth-16)/1126,(innerHeight-16)/718,.85)})`;
 addEventListener('resize',fit);fit();
 const render=()=>{const T=TXT[draft.lang||prefs.lang];
  each('[data-t]',e=>e.textContent=T[e.dataset.t]??e.dataset.t);
  each('[data-tab]',b=>{const on=b.dataset.tab==tab;b.classList.toggle('on',on);b.setAttribute('aria-selected',on)});each('[data-pg]',p=>p.hidden=p.dataset.pg!=tab);
  each('[data-seg]',g=>g.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v==draft[g.dataset.seg])));
  $('sLang').value=draft.lang;$('sDesc').textContent=T['d_'+draft.diff];$('sCam').value=draft.cam;
  for(const[id,v]of[['sA1',80],['sA2',70],['sA3',80]])$(id).value=v;
  each('.row input[type=range]',e=>{e.style.setProperty('--v',e.value+'%');e.nextElementSibling.textContent=e.value+'%'});
  $('sMarker').setAttribute('aria-checked',draft.marker);$('sSlash').setAttribute('aria-checked',draft.slash);panel.querySelector('.q').title=T.markerTip;
  const c=cfg[sel||'bS']||{};$('sSize').value=c.s||1;$('sOp').value=1-(c.o??1);
  $('sName').textContent=sel?($(sel).textContent.trim()||'Analog'):T.all;
  for(const id in BASE)$(id).classList.toggle('sel',id==sel)};
 const open=on=>{veil.hidden=!on;ebar.hidden=true;body.classList.remove('edit');sel=null;$('bGear').classList.toggle('on',on);
  if(on){draft={...prefs,gfx:getGfx()};tab='general';render()}setPaused(on)};
 $('bGear').onclick=()=>open(veil.hidden&&ebar.hidden);$('sClose').onclick=()=>open(false); // X = batal
 panel.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  if(b.dataset.tab)tab=b.dataset.tab;else if(b.dataset.v)draft[b.parentElement.dataset.seg]=b.dataset.v;else if(b.classList.contains('sw'))draft[b.dataset.k]=!draft[b.dataset.k];else return;render()});
 $('sLang').onchange=e=>{draft.lang=e.target.value;render()};$('sCam').oninput=e=>{draft.cam=+e.target.value;render()};
 $('sReset').onclick=()=>{draft={...DEFAULTS,gfx:'medium'};render()};
 $('sApply').onclick=()=>{const{gfx,...p}=draft;Object.assign(prefs,p);try{localStorage.setItem('rr-prefs',JSON.stringify(prefs))}catch{}if(gfx!=getGfx())setGfx(gfx);onPrefs();open(false)};
 $('sEdit').onclick=()=>{veil.hidden=true;ebar.hidden=false;body.classList.add('edit');sel=null;render()};
 $('eDone').onclick=()=>open(false);
 $('eReset').onclick=()=>{cfg={};save();for(const id in BASE)$(id).style.cssText=orig[id];sel=null;render()};
 const set=(k,v)=>{for(const id of sel?[sel]:Object.keys(BASE))(cfg[id]??={})[k]=v;apply();save()};
 $('sSize').oninput=e=>set('s',+e.target.value);$('sOp').oninput=e=>set('o',1-e.target.value);
 // selama panel terbuka, tombol keyboard tidak diteruskan ke game; Esc menutup panel
 addEventListener('keydown',e=>{if(veil.hidden&&ebar.hidden)return;e.stopImmediatePropagation();if(e.code=='Escape')open(false)},true);
 // mode atur: tangkap sentuhan lebih dulu supaya aksi game tidak ikut jalan
 let drag=null;
 addEventListener('pointerdown',e=>{if(!body.classList.contains('edit'))return;const t=e.target.closest('.t');if(!t)return;
  e.preventDefault();e.stopPropagation();sel=t.id;const r=t.getBoundingClientRect();drag={id:t.id,dx:e.clientX-r.x-r.width/2,dy:e.clientY-r.y-r.height/2};render()},true);
 addEventListener('pointermove',e=>{if(!drag)return;e.stopPropagation();const c=cfg[drag.id]??={},lim=v=>Math.min(.96,Math.max(.04,v));
  c.x=lim((e.clientX-drag.dx)/innerWidth);c.y=lim((e.clientY-drag.dy)/innerHeight);apply()},true);
 for(const n of['pointerup','pointercancel'])addEventListener(n,()=>{if(drag){drag=null;save()}},true);
 // fullscreen: tombol hanya muncul kalau belum fullscreen (termasuk F11 / mode aplikasi)
 const root=document.documentElement,req=root.requestFullscreen||root.webkitRequestFullscreen;
 const full=()=>!!(document.fullscreenElement||document.webkitFullscreenElement)||matchMedia('(display-mode: fullscreen)').matches||(innerWidth>=screen.width&&innerHeight>=screen.height);
 const check=()=>$('bFull').style.display=!req||full()?'none':'grid';
 for(const n of['resize','fullscreenchange','webkitfullscreenchange'])addEventListener(n,check);
 $('bFull').onclick=async()=>{try{await req.call(root);await screen.orientation?.lock?.('landscape')}catch{}check()};
 apply();check();
}
