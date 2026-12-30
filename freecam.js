import * as THREE from 'three';
// M: keluar/masuk free cam. WASD jalan, mouse melihat, Space naik, Ctrl/C turun, Shift ngebut
export function makeFreeCam(cam,canvas,onToggle){
 const api={on:false,update}, keys={}, rot=new THREE.Euler(0,0,0,'YXZ'), move=new THREE.Vector3();
 const hint=document.createElement('div');hint.id='fchint';
 hint.textContent='FREE CAM · WASD jalan · Mouse lihat · Space naik · C turun · Shift ngebut · M kembali';
 hint.style.cssText='position:fixed;left:50%;bottom:16px;transform:translateX(-50%);padding:8px 16px;border-radius:20px;background:#2b2a66cc;font-size:15px;white-space:nowrap;pointer-events:none';
 const style=document.createElement('style');style.textContent='body.free>*:not(canvas):not(#fchint){display:none!important}';document.head.append(style);
 const lock=()=>{try{canvas.requestPointerLock()?.catch?.(()=>{})}catch{}};
 function toggle(){api.on=!api.on;for(const k in keys)delete keys[k];onToggle();document.body.classList.toggle('free',api.on);
  if(api.on){rot.setFromQuaternion(cam.quaternion);document.body.append(hint);lock()}else{hint.remove();if(document.pointerLockElement)document.exitPointerLock()}}
 addEventListener('keydown',e=>{if(e.code=='KeyM'){e.stopImmediatePropagation();if(!e.repeat)toggle();return}
  if(api.on){e.stopImmediatePropagation();e.preventDefault();keys[e.code]=1}},true);
 addEventListener('keyup',e=>{delete keys[e.code]},true);
 addEventListener('blur',()=>{for(const k in keys)delete keys[k]});
 // selama free cam, klik tidak boleh sampai ke kontrol pemain
 for(const n of['pointerdown','pointerup','mousedown','mouseup','click','contextmenu'])
  addEventListener(n,e=>{if(!api.on)return;e.stopImmediatePropagation();e.preventDefault();if(n=='pointerdown'&&!document.pointerLockElement)lock()},true);
 addEventListener('mousemove',e=>{if(!api.on||!document.pointerLockElement)return;
  rot.y-=e.movementX*.0022;rot.x=Math.max(-1.45,Math.min(1.45,rot.x-e.movementY*.0022))},true);
 function update(dt){
  const speed=(keys.ShiftLeft||keys.ShiftRight?14:5)*dt;
  const f=(keys.KeyW?1:0)-(keys.KeyS?1:0), r=(keys.KeyD?1:0)-(keys.KeyA?1:0), u=(keys.Space?1:0)-(keys.KeyC||keys.ControlLeft?1:0);
  move.set(r*Math.cos(rot.y)-f*Math.sin(rot.y),0,-r*Math.sin(rot.y)-f*Math.cos(rot.y));
  if(move.lengthSq())cam.position.addScaledVector(move.normalize(),speed);
  cam.position.y=Math.max(.25,Math.min(30,cam.position.y+u*speed));
  cam.position.x=Math.max(-40,Math.min(40,cam.position.x));cam.position.z=Math.max(-40,Math.min(40,cam.position.z));
  cam.quaternion.setFromEuler(rot);cam.updateMatrixWorld();
 }
 return api;
}
