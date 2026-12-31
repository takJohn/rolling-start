import {supporters as makeSupporters} from './supporters';
import * as T from 'three';

// Batch spectators by grandstand section for frustum culling. Flat colours
// and an unlit material keep their silhouettes clear under the canopies.
export function railCrowd(home=0x155cd3,away=0xe11f3a){
  let seed=2941;
  const next=()=> (seed=seed*16807%2147483647)/2147483647;
  const jackets=[home,away,0xfee43e,0xf7faf5,0x0ab497,0xff822c,0x203c76];
  const fans=makeSupporters(jackets,true);
  function row(a:T.Vector3,b:T.Vector3,team:number,side=1,seated=false) {
    const distance=a.distanceTo(b), count=Math.floor(distance/1.02);
    const yaw=Math.atan2(b.x-a.x,b.z-a.z)+side*.62;
    for(let i=1;i<count;i++){
      if(next()<.17)continue;
      const origin=a.clone().lerp(b,(i+next()*.23)/count);
      const shirt=next()<.32?team:jackets[Math.floor(next()*jackets.length)];
      // Cant the figures towards approaching cars so they read along the rail.
      fans.add(origin,Math.sin(yaw),Math.cos(yaw),(seated?1.48:1.78)+next()*.32,shirt,seated);
    }
  }
  function finish(parent:T.Group,clock:{value:number}){
    fans.finish(parent,clock,'Bluewater rail supporters');
  }
  return {row,finish};
}
