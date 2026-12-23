import { MathUtils } from 'three';

// Metres along the lap. The seating, terrain cuts and crowd mix share a footprint.
export const terraces = [
  {s:555, side:-1, spacing:23, covered:true},
  {s:2095, side:1, spacing:13, covered:false},
];

export function seatingClearance(s:number,side:number) {
  return terraces.some(t=>side===t.side && Math.abs(s-t.s)<1.5*t.spacing+11);
}

export function crowdLevel(s:number,length:number) {
  let level=1-MathUtils.smoothstep(Math.min(s,length-s),110,245);
  for(const t of terraces) {
    const end=1.5*t.spacing;
    level=Math.max(level,1-MathUtils.smoothstep(Math.abs(s-t.s),end,end+65));
  }
  return level;
}
