const storageKey = 'rollingstart.keyboard';
export const keyActions = {gas:'Accelerate', brake:'Brake', left:'Steer left', right:'Steer right',
  down:'Shift down', up:'Shift up', camera:'Camera', back:'Look back', practice:'Practice / retry',
  restart:'Restart', music:'Music', mute:'Mute'};
export type KeyAction = keyof typeof keyActions;
const actions = Object.keys(keyActions) as KeyAction[];
const arrows = {left:'ArrowLeft', right:'ArrowRight', gas:'ArrowUp', brake:'ArrowDown',
  down:'KeyA', up:'KeyS', practice:'KeyD', camera:'KeyC', back:'Space', restart:'KeyR', music:'KeyB', mute:'KeyM'};
const wasd = {...arrows,left:'KeyA',right:'KeyD',gas:'KeyW',brake:'KeyS',down:'ArrowDown',up:'ArrowUp',practice:'KeyP'};
const valid = (code:string) => /^(Key[A-Z]|Arrow(Up|Down|Left|Right)|Space|Shift(Left|Right)|Digit[09]|Numpad[0-9]|Comma|Period|Slash|Semicolon|Quote|BracketLeft|BracketRight|Minus|Equal)$/.test(code)
  && !['KeyT','KeyK','KeyU'].includes(code);
let custom = {...arrows};
type Preset = 'Arrows'|'WASD'|'Custom';
function build(name:Preset) {
  const keys = name==='Custom' ? custom : name==='WASD' ? wasd : arrows;
  return {...keys,name, down:name==='WASD'?[keys.down,'KeyQ','ArrowLeft']:[keys.down],
    up:name==='WASD'?[keys.up,'KeyE','ArrowRight']:[keys.up]};
}
export let layout = build('Arrows');
try {
  const saved = JSON.parse(localStorage.getItem(storageKey+'.custom') ?? 'null');
  if(saved && actions.every(k=>typeof saved[k]==='string' && valid(saved[k])) &&
      new Set(actions.map(k=>saved[k])).size===actions.length)
    for(const k of actions) custom[k]=saved[k];
  const name=localStorage.getItem(storageKey);
  if(name==='WASD'||name==='Custom')layout=build(name);
} catch { /* Session only */ }
export function useLayout(name:Preset) {
  layout=build(name);
  try {
    localStorage.setItem(storageKey+'.custom',JSON.stringify(custom));
    localStorage.setItem(storageKey,name);
  } catch { /* Session only */ }
}
export function switchLayout(){useLayout(layout.name==='Arrows'?'WASD':'Arrows')}
export function resetKeyboard(){custom={...arrows};useLayout('Arrows')}
export function bindKey(action:KeyAction, code:string){
  if(!valid(code)) return false;
  const next={...(layout.name==='Custom'?custom:layout.name==='WASD'?wasd:arrows)};
  const other=actions.find(k=>next[k]===code);
  if(other) next[other]=next[action];
  next[action]=code;
  custom=next;
  useLayout('Custom');
  return true;
}
const symbols:Record<string,string>={ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',
  ShiftLeft:'L Shift',ShiftRight:'R Shift',Comma:',',Period:'.',Slash:'/',Semicolon:';',Quote:"'",BracketLeft:'[',BracketRight:']',Minus:'-',Equal:'='};
export const keyLabel=(code:string)=>symbols[code]??code.replace(/^(Key|Digit)/,'').replace('Numpad','Num ');
