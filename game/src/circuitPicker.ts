import { harbourCrest } from './harbourLogo';
import type { Circuit } from './track';

// Same axes as the HUD (-Z, X). Trace the authored curves without building
// unselected worlds or filling the texture cache during the title sequence.
export function circuitIcon(course: Circuit) {
  let path = 'M0 0', x = 0, y = 0, left = 0, right = 0, top = 0, bottom = 0;
  course.route((ax,az,bx,bz,ex,ez)=>{
    path += ` C${-az} ${ax} ${-bz} ${bx} ${-ez} ${ex}`;
    for(let i=1;i<=24;i++){
      const t=i/24, u=1-t;
      const px=u*u*u*x-3*u*u*t*az-3*u*t*t*bz-t*t*t*ez;
      const py=u*u*u*y+3*u*u*t*ax+3*u*t*t*bx+t*t*t*ex;
      left=Math.min(left,px);right=Math.max(right,px);
      top=Math.min(top,py);bottom=Math.max(bottom,py);
    }
    x=-ez;y=ex;
  });
  const scale=Math.min(88/(right-left),54/(bottom-top));
  const cx=50-scale*(left+right)/2,cy=33-scale*(top+bottom)/2;
  return `<svg viewBox="0 0 100 66" aria-hidden="true">
    <path d="${path} Z" transform="translate(${cx} ${cy}) scale(${scale})"
      stroke="currentColor" stroke-width="${4/scale}" stroke-linejoin="round" fill="none"/>
    <circle cx="${cx}" cy="${cy}" r="5" fill="#ff4852" stroke="white" stroke-width="2"/>
  </svg>`;
}

export function buildPicker(root: HTMLElement, courses: Circuit[], select: (course:Circuit)=>void) {
  const buttons=courses.map((course,i)=>{
    const button=document.createElement('button');
    button.type='button';
    const master=course.id==='harbour';
    button.className='circuit-choice'+(master?' harbour-choice':'');
    button.innerHTML=circuitIcon(course)+`<span><small>${String(i+1).padStart(2,'0')} · ${course.difficulty}</small><strong>${course.name}</strong></span>`+
      (master?harbourCrest():'');
    button.onclick=e=>{
      if(e.detail>0)button.blur();
      select(course);
    };
    root.append(button);
    return button;
  });
  return (selected:Circuit,mirror:boolean)=>{
    root.classList.toggle('mirrored',mirror);
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(courses[i]===selected)));
  };
}

// Match the two columns in #circuits. Stop at the edge of each row.
export function circuitNeighbour(index:number, count:number, dx:number, dy:number, previousColumn=0) {
  // A lone last tile spans both columns. Up retraces the path into it.
  if(count%2 && count>1){
    const last=count-1;
    if(index===last)return dy<0 ? last-2+(dx ? Number(dx>0) : previousColumn) : index;
    if(dy>0 && index>=last-2)return last;
  }
  const col=index%2+dx;
  const target=index+2*dy+dx;
  return col>=0 && col<2 && target>=0 && target<count ? target : index;
}
