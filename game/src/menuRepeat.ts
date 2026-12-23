// One active direction across all screens. Only navigation repeats, never actions.
export const HOLD_DELAY=340, HOLD_INTERVAL=135;
let hold:{source:string,dir:number,timer:number}|undefined;

export function stopScroll(source?:string,held=0){
  if(!hold || (source && source!==hold.source) || held===hold.dir)return;
  window.clearTimeout(hold.timer);
  hold=undefined;
}

export function startScroll(source:string,dir:number,move:()=>void,horizontal=false){
  if(horizontal&&source==='pad')source='pad-x';
  stopScroll();
  const repeat=()=>{
    if(document.hidden)return stopScroll();
    move();
    if(hold===current)current.timer=window.setTimeout(repeat,HOLD_INTERVAL);
  };
  const current={source,dir,timer:window.setTimeout(repeat,HOLD_DELAY)};
  hold=current;
}
