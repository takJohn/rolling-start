import * as T from 'three';

// Two whorls of five folded panels. The cleft in each tip and the curling
// edges keep the blossom readable from below as well as from the flyover.
export function sakura(root:T.Group,origin:T.Vector3,radius:number,height:number,steps=28){
  const xyz:number[]=[],rgb:number[]=[],indices:number[]=[];
  const base=new T.Color(0x220944),violet=new T.Color(0x672dc6);
  const tip=new T.Color(0xffba82),vein=new T.Color(0xffbeda);
  const rim=new T.Color(0xfff4d2),light=new T.Color();
  // Repeat one paired sector around the hub. Extra samples round the
  // scallops and roll the bright lip into the shaded underside.
  for(let layer=0;layer<2;layer++){
    const axis=layer*Math.PI/5;
    const rose=new T.Color(layer?0xff635d:0xe51588);
    for(let j=0;j<=steps;j++){
      const t=1-(1-j/steps)**1.34;
      for(let i=0;i<=steps;i++){
        const u=i*2/steps-1,edge=Math.abs(u);
        const angle=axis+u*(.21+.33*Math.sin(Math.PI*t*.91))+.09*t;
        const fold=(.35*edge**2.5+.116*Math.exp(-25*u*u))*t**4;
        const r=radius*(.18+(.82-.26*layer)*(t-fold));
        const y=height*((.62+.38*layer)*(t-.17*Math.sin(Math.PI*t)-fold)+.14*t*u*u-.055*t*edge**8);
        xyz.push(r*Math.sin(angle),y,r*Math.cos(angle));
        // Shade across the folds too, so one petal stays distinct against
        // the next when viewed edge-on from the descending ramp.
        light.copy(base).lerp(violet,Math.min(1,t*2.4))
          .lerp(rose,T.MathUtils.smoothstep(t,.26,.78))
          .lerp(tip,t**5).multiplyScalar(1-.87*edge**2)
          .lerp(vein,.36*t*Math.exp(-32*u*u))
          .lerp(rim,.86*Math.max(t**36,edge**24));
        rgb.push(light.r,light.g,light.b);
        const k=xyz.length/3-1,n=steps+1;
        if(i&&j)indices.push(k-n-1,k-n,k,k-n-1,k,k-1);
      }
    }
  }
  // Each sector carries three filaments. Bow the outer pair away from
  // the taller inner ring and roll their golden anthers towards the light.
  const sector=2*Math.PI/5;
  function stitch(k:number,stride:number){
    indices.push(k-stride-1,k-stride,k,k-stride-1,k,k-1);
  }
  const amber=new T.Color(0xff792b),pollen=new T.Color(0xffcf54),ivory=new T.Color(0xfff9d4);
  for(const i of [-1,0,1]){
    const angle=i*sector/3,reach=i?15:9.5,top=i?52:57;
    const radial=new T.Vector3(Math.sin(angle),0,Math.cos(angle));
    const tangent=new T.Vector3(radial.z,0,-radial.x);
    const point=(t:number)=>radial.clone().multiplyScalar(6+(reach-6)*t*t)
      .addScaledVector(tangent,1.6*t).setY(17+(top-17)*t);
    const head=point(1);
    for(let j=0;j<=7;j++){
      const t=j/7,centre=point(t),w=.54-.27*t;
      for(let k=0;k<=8;k++){
        const a=k*Math.PI/4;
        const pos=centre.clone().addScaledVector(radial,w*Math.cos(a)).addScaledVector(tangent,w*Math.sin(a));
        xyz.push(pos.x,pos.y,pos.z);
        light.copy(amber).lerp(pollen,t).lerp(ivory,.48*t).multiplyScalar(.78+.22*Math.sin(a));
        rgb.push(light.r,light.g,light.b);
        if(j&&k)stitch(xyz.length/3-1,9);
      }
    }
    // A pinched oval with a soft centre seam and a pale pollen ridge.
    for(let j=0;j<=12;j++){
      const u=Math.PI*(j/12-.5),x=Math.sin(u),w=Math.cos(u)*(1.32-.45*Math.exp(-18*x*x));
      for(let k=0;k<=10;k++){
        const a=k*Math.PI/5;
        const pos=head.clone().addScaledVector(tangent,2.43*x).addScaledVector(radial,w*Math.cos(a));
        xyz.push(pos.x,pos.y+.55*i*x+w*Math.sin(a),pos.z);
        light.copy(amber).lerp(pollen,.5+.5*Math.sin(a)).lerp(ivory,.82*Math.max(0,Math.sin(a)))
          .multiplyScalar(1-.36*Math.exp(-42*x*x));
        rgb.push(light.r,light.g,light.b);
        if(j&&k)stitch(xyz.length/3-1,11);
      }
    }
  }
  // One fifth of a continuous style and its five-lobed stigma. The first
  // ring sits inside the central lantern, with the crown above the anthers.
  const profile=[[27,3.6],[30,2.2],[36,1.34],[47,1.04],[51,1.24],[52,1.93],
    [53,3.55],[54,4.13],[55,3.85],[55.75,2.96],[56,1.92],[55.4,0]];
  profile.forEach(([y,r],j)=>{
    for(let k=0;k<=12;k++){
      const a=sector*(k/12-.5),lobe=(1+Math.cos(5*a))*.5;
      const crown=T.MathUtils.smoothstep(y,51,54),d=r*(1+crown*(lobe-.5)*.42);
      xyz.push(d*Math.sin(a),y+10*T.MathUtils.smoothstep(y,30,51)+crown*lobe*r*.24,d*Math.cos(a));
      light.copy(amber).lerp(pollen,.44+.45*Math.cos(5*a)).lerp(ivory,T.MathUtils.smoothstep(y,52,56)*.95);
      rgb.push(light.r,light.g,light.b);
      if(j&&k)stitch(xyz.length/3-1,13);
    }
  });
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Uint8BufferAttribute(rgb.map(v=>Math.round(v*255)),3,true));
  g.setIndex(indices);
  const flower=new T.InstancedMesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}),5);
  for(let i=0;i<5;i++)flower.setMatrixAt(i,new T.Matrix4().makeRotationY(i*2*Math.PI/5));
  flower.name='Harbour • sakura canopy';
  flower.position.copy(origin);
  root.add(flower);
}
