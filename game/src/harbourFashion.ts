import * as T from 'three';

// Anchor each frontage to a surveyed lot. No widening into the road or
// neighbouring plots. Brand, occupied floors and setback from the pavement.
export const fashionLots=new Map<number,[number,number,number]>([
  [-487.5,[2,2,1.4]],[-526.5,[3,1,2.5]],[-643.5,[4,3,.7]],
  [-799.5,[0,6,.2]],[-838.5,[2,1,2.3]],[-916.5,[3,3,.4]],
  [-1111.5,[1,8,.2]],[-1150.5,[4,2,2.1]],
  [1181.5,[3,1,1.6]],[-1227.5,[2,4,.25]],[-1273.5,[4,1,2.1]],
  [1365.5,[2,2,.4]],[-1434.5,[3,3,1.7]],[1480.5,[4,1,1.2]],
  [1595.5,[3,2,.4]],[-1756.5,[2,1,2.4]],[-2239.5,[4,3,1.3]]
]);

// The front and return signs share one small sheet. Use individual planes
// so lettering stays upright on the approaching corner in either layout.
export function fashionSigns(root:T.Group){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const c=canvas.getContext('2d')!;
  const signs=[
    ['GALLERIA AO','青   /   青山通り','bold 30px Georgia,serif','#10243d','#ffdfa5'],
    ['SORA TERRACE','そらテラス   •   8F','bold 26px Arial,sans-serif','#332042','#fff2fc'],
    ['N A G I','凪   •   TOKYO','32px Georgia,serif','#f7ecd4','#241829'],
    ['KŌSEN','光線   /   STREETWEAR','italic 900 33px Arial,sans-serif','#c9ff26','#101321'],
    ['MAISON YŪ','結   COLLECTION','25px Georgia,serif','#311329','#ffd3b6']
  ];
  // The shader insets every row by two pixels. Fit visible ink, including
  // macrons, inside that crop even when a different system font is used.
  function line(text:string,font:string,x:number,y:number,w:number,h:number){
    c.save();c.font=font;c.textAlign='left';c.textBaseline='alphabetic';
    const m=c.measureText(text);
    const left=m.actualBoundingBoxLeft||0,top=m.actualBoundingBoxAscent||h;
    const width=Math.max(m.width,left+(m.actualBoundingBoxRight||0));
    c.translate(x,y);c.scale(w/width,h/(top+(m.actualBoundingBoxDescent||0)));
    c.fillText(text,left,top,width);c.restore();
  }
  signs.forEach(([title,sub,font,bg,fg],i)=>{
    c.save();c.translate(0,i*50);c.beginPath();c.rect(0,0,256,50);c.clip();
    c.fillStyle=bg;c.fillRect(0,0,256,50);c.fillStyle=fg;
    const w=[182,187,108,143,176][i];
    const x=i===0||i===1?148:128;
    if(i===0){
      // Galleria's paired gallery arches.
      c.fill(new Path2D('M14 40V24A16 16 0 0 1 46 24V40H41V24A11 11 0 0 0 19 24V40ZM23 40V24A7 7 0 0 1 37 24V40H32V24A2 2 0 0 0 28 24V40Z'));
    }else if(i===1){
      // A rising disc suspended above the two terraces.
      c.beginPath();c.arc(30,24,15,Math.PI,2*Math.PI);c.fill();
      c.fillRect(12,27,36,4);c.fillRect(18,34,24,4);
    }
    line(title,font,x-w/2,6,w,22);
    c.font='bold 11px "Hiragino Sans","Yu Gothic","Noto Sans JP",sans-serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(sub,x,38,182);
    c.restore();
  });
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  const matrices:T.Matrix4[]=[],rows:number[]=[],mirror={value:1};
  const place=(p:T.Vector3,yaw:number,w:number,id:number)=>{
    matrices.push(new T.Matrix4().makeRotationY(yaw).scale(new T.Vector3(w,w/5,1)).setPosition(p));
    rows.push(id);
  };
  function finish(){
    const mat=new T.MeshBasicMaterial({map});
    mat.customProgramCacheKey=()=> 'harbour-fashion';
    mat.onBeforeCompile=shader=>{
      shader.uniforms.mirror=mirror;
      shader.vertexShader='attribute float rowId; uniform float mirror;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
        #include <uv_vertex>
        if(mirror<0.)vMapUv.x=1.-vMapUv.x;
        vMapUv.y=1.-(rowId*50.+2.+46.*(1.-vMapUv.y))/256.;
      `);
    };
    const g=new T.PlaneGeometry();
    g.setAttribute('rowId',new T.InstancedBufferAttribute(new Float32Array(rows),1));
    const mesh=new T.InstancedMesh(g,mat,rows.length);
    mesh.name='Harbour • fashion houses';
    matrices.forEach((m,i)=>mesh.setMatrixAt(i,m));root.add(mesh);
    return (direction:number)=>{mirror.value=direction};
  }
  return {place,finish};
}
