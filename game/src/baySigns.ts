import * as T from 'three';
import {chevron,hairpinArrow} from './turnSigns';
import type {SpeedwayTrack} from './track';
import type {Art} from './bayArt';

// All distances refer to the smoothed 3D centreline. The sign face goes on
// the outside of the turn and points back along the approach, across the bank.
const runs=[
  [174,248],[332,446],[495,561],[620,681],[810,950],[1040,1132],
  [1560,1700],[1840,1925],[2067,2134],[2160,2224],
  [3000,3050],[3080,3114],[3145,3210],[3290,3290],[3433,3450],
  [3570,3615],[3695,3754],[3788,3860],[4110,4180],[4395,4440],[4518,4658]
];

export function baySigns(track:SpeedwayTrack,root:T.Group,{beam}:Art){
  // Preview the reversal over the vineyard crest, before the distance boards.
  // Reflect the entire symbol with the course, including its descending tip.
  const symbol=hairpinArrow();
  const ink=new T.MeshBasicMaterial({color:0x111932,side:T.DoubleSide});
  for(const bend of track.course.switchbacks!){
    const side=bend.right?-1:1, unit=track.course.metresPerUnit??1;
    const preview=bend.apex>3500*unit?2:bend.apex>2000*unit?24:bend.right?98:60;
    const s=(bend.brake-preview)/unit;
    const f=track.sampleAt(s);
    const p=track.trackToWorld(s,side*(19-track.insetAt(s)),bend.apex>3500*unit?7:5);
    const face=track.trackToWorld(s-70,0,3).sub(p).normalize();
    const across=f.up.clone().cross(face).normalize();
    const basis=new T.Matrix4().makeBasis(across,face.clone().cross(across),face).setPosition(p);
    const board=new T.Mesh(new T.BoxGeometry(5.8,5.8,.3),new T.MeshBasicMaterial({color:0xffc02a}));
    board.applyMatrix4(basis);
    const arrow=new T.Mesh(symbol,ink);
    arrow.scale.set(side*5.65,5.65,1);
    arrow.position.z=.18;
    arrow.name='Vineyard warning';
    arrow.userData.apex=bend.apex;
    arrow.userData.s=s*unit;
    board.add(arrow);
    root.add(board);
    for(const dx of [-1.8,1.8]){
      const leg=p.clone().addScaledVector(across,dx);
      beam(leg.clone().addScaledVector(f.up,-6),leg.clone().addScaledVector(f.up,-2.5),.23,0x49566b);
    }
  }
  const plates:T.Matrix4[]=[];
  const arrows=new Map<number,{s:number,matrix:T.Matrix4}[]>([[-1,[]],[1,[]]]);
  // Mount signs between piers. Offset boards so both tails
  // stay visible past the pillars on each curved approach.
  const rows=track.course.hall!.rows;
  const openings=rows.slice(1).flatMap(([s],i)=>{
    const span=s-rows[i][0],mid=s-span/2+(s>3520?2:s>3333&&s<3400?-3:0);
    return span<25?[[mid,mid]]:[];
  });
  for(const [start,end] of [...runs,...openings]){
    const side=-Math.sign(track.sampleAt((start+end)/2,true).curvature);
    for(let s=start;s<=end;s+=17){
      const f=track.sampleAt(s);
      const across=f.right.clone().addScaledVector(f.tangent,-.55*side).normalize();
      const face=across.clone().cross(f.up).normalize();
      const offset=s>=3290&&s<=3544?17.85:18.65;
      const p=track.trackToWorld(s,side*(offset-track.insetAt(s)),3.65);
      const basis=new T.Matrix4().makeBasis(across,f.up,face).setPosition(p);
      plates.push(basis.clone().scale(new T.Vector3(4.6,4.25,.28)));
      arrows.get(side)!.push({s,matrix:basis.clone().multiply(new T.Matrix4().makeTranslation(0,0,.174))
        .scale(new T.Vector3(3.65,3.54,1))});
      beam(p.clone().addScaledVector(f.up,-4.35),p.clone().addScaledVector(f.up,-1.97),.32,0x46546a);
    }
  }
  const panels=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial({color:0x11172a}),plates.length);
  plates.forEach((m,i)=>panels.setMatrixAt(i,m));
  root.add(panels);
  for(const [side,items] of arrows){
    const mesh=new T.InstancedMesh(chevron(side),new T.MeshBasicMaterial({color:0xffce15}),items.length);
    mesh.name='Bay chevrons';
    mesh.userData.distances=items.map(item=>item.s*(track.course.metresPerUnit??1));
    items.forEach(({matrix},i)=>mesh.setMatrixAt(i,matrix));
    root.add(mesh);
  }
}
