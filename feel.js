// kursor kustom + animasi tombol (hover, tekan, riak klik)
const arrow="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><path d="M5 4 28 21Q17 19 10 29Z" fill="#fff" stroke="#1d1a4a" stroke-width="1.6" stroke-linejoin="round"/></svg>');
const BTN='button,.ib,.t,#cs .b,#cs .sk,#cs .lk';
const css=document.createElement('style');
css.textContent=`*,*::before,*::after{cursor:url("${arrow}") 5 4,auto!important}
${BTN}{transition:scale .22s cubic-bezier(.34,1.56,.64,1),filter .18s ease}
#cs .b,#cs .sk,#cs .lk{pointer-events:all;transform-box:fill-box;transform-origin:center}
@media(hover:hover){button:not(:disabled):hover,.ib:hover,#cs .b:hover{scale:1.05;filter:brightness(1.12) drop-shadow(0 3px 6px #14104a66)}#cs .sk:hover{scale:1.08;filter:brightness(1.18)}#cs .lk:hover{filter:brightness(1.12)}}
button:not(:disabled):active,.ib:active,.t:active,#cs .b:active,#cs .sk:active{scale:.93!important;transition-duration:.07s}
.rip{position:fixed;width:34px;height:34px;margin:-17px;border:2px solid #c8ff4a;border-radius:50%;pointer-events:none;z-index:99;animation:rip .38s ease-out forwards}
@keyframes rip{from{scale:.3;opacity:.9}to{scale:1.6;opacity:0}}`;
document.head.append(css);
addEventListener('pointerdown',e=>{if(document.pointerLockElement)return;const b=e.target.closest?.(BTN);if(!b)return;
 if(b.matches('.lk'))return void b.animate([{translate:'0'},{translate:'-6px'},{translate:'5px'},{translate:'-3px'},{translate:'0'}],260); // terkunci: geleng kecil
 const r=document.createElement('i');r.className='rip';r.style.left=e.clientX+'px';r.style.top=e.clientY+'px';document.body.append(r);r.onanimationend=()=>r.remove()},true);
