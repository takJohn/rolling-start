// Menu panels are created once, then shown, resized and repopulated in place.
export function installScrollCues(){
  const selector='#front .choices, .pit-body, .pit-actions .liner, #controls .controls-content, #wbody, #wheel-settings aside, #wraw';
  const update=(el:HTMLElement)=>{
    el.classList.toggle('more-below',el.clientHeight>0 && el.scrollHeight-el.scrollTop-el.clientHeight>1);
  };
  const resize=new ResizeObserver(entries=>{
    for(const {target} of entries)update(target as HTMLElement);
  });
  for(const el of document.querySelectorAll<HTMLElement>(selector)){
    const refresh=()=>update(el);
    el.addEventListener('scroll',refresh,{passive:true});
    resize.observe(el);
    // Switching tabs can change the contents without resizing the viewport.
    new MutationObserver(refresh).observe(el,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden']});
  }
}
