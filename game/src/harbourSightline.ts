import type {Vector3} from 'three';

// The grid looks straight down -Z, including during the rolling start.
// Keep the approach through turn one resident until the car reaches it.
// Sample in the unmirrored scenery frame, just like the cell bounds.
export function openingView(p:Vector3){
  return p.z>=-550 && p.z<520 && Math.abs(p.x)<90;
}
