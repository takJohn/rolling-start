// Both the rim and symbol share the same 32-unit coordinate system.
const faces:Record<string,[string,string]> = {
  '○':['Circle','<circle cx="16" cy="16" r="8.5"/>'],
  '✕':['Cross','<path d="M9.5 9.5l13 13m0-13-13 13"/>'],
  '△':['Triangle','<path d="M16 7 26 23H6Z"/>'],
  '□':['Square','<rect x="8.5" y="8.5" width="15" height="15"/>'],
  A:['A','<path d="M9.5 24 15.5 8h1L22.5 24M12 19h8"/>'],
  B:['B','<path d="M11 8h5.8c6.8 0 6.8 7.5 0 7.5H11m5.8 0c7.8 0 7.8 8.5 0 8.5H11V8"/>'],
  X:['X','<path d="M10 8 22 24M22 8 10 24"/>'],
  Y:['Y','<path d="M9.5 8 16 17 22.5 8M16 17v7"/>'],
  Menu:['Menu','<path d="M9 11H23M9 16H23M9 21H23"/>'],
  '✥':['D-pad or left stick','<path d="M16 6v20M6 16h20M12 10l4-4 4 4M12 22l4 4 4-4M10 12l-4 4 4 4M22 12l4 4-4 4"/>'],
  '↕':['D-pad up or down','<path d="M12 11l4-4 4 4M12 21l4 4 4-4M16 7v18"/>'],
  '↑ ↓':['D-pad up or down','<path d="M12 11l4-4 4 4M12 21l4 4 4-4M16 7v18"/>'],
  '← →':['D-pad left or right','<path d="M11 12l-4 4 4 4M21 12l4 4-4 4M7 16h18"/>']
};
export function setButton(el:HTMLElement,key:string){
  if(el.dataset.button===key)return;
  el.dataset.button=key;
  const face=faces[key];
  el.textContent=key;
  el.removeAttribute('aria-label');
  if(face){
    el.dataset.shape='round';
    el.setAttribute('aria-label',face[0]);
    const label=document.createElementNS('http://www.w3.org/2000/svg','title');
    label.textContent=key;

    el.innerHTML='<svg aria-hidden="true" viewBox="0 0 32 32"><circle cx="16" cy="16" r="15" fill="#101827" stroke="#fff" stroke-width="1.5"/><g fill="none" stroke="white" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round">'+face[1]+'</g></svg>';
    el.firstElementChild!.prepend(label);
  } else el.dataset.shape=/^[LR][2T]$/.test(key)?'trigger':/^[LR][1B]$/.test(key)?'bumper':'pill';
}
export function button(key:string){
  const el=document.createElement('kbd');
  setButton(el,key);
  return el;
}
export function plainKey(el:HTMLElement,key:string){
  delete el.dataset.button;
  delete el.dataset.shape;
  el.removeAttribute('aria-label');
  el.textContent=key;
}

export function keycap(label:string){
  const el=document.createElement('kbd');
  el.textContent=label;
  return el;
}

// Keep shortcuts inside their action. refreshPad supplies the mapped glyph.
export function actionKey(action:'confirm'|'back'){
  return `<span class="action-key" aria-hidden="true"><kbd class="key-controls">${action==='confirm'?'Enter':'Esc'}</kbd><kbd class="pad-controls" data-pad="${action}"></kbd></span>`;
}

export function backLabel(){
  return `${actionKey('back')} Back`;
}
