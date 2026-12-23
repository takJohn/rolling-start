import * as T from 'three';

// Three separate façades share a single scrolling pond, with a gap between
// panels. Swim in façade space so Mirror reverses both fish and road together.
export function koiScreens(root:T.Group){
  const xyz:number[]=[],coords:number[]=[],index:number[]=[];
  function panel(corners:T.Vector3[],i:number){
    const id=xyz.length/3;
    corners.forEach((p,j)=>{
      xyz.push(...p.toArray());
      coords.push(i*2.35+(j%2)*2.12,Math.floor(j/2));
    });
    index.push(id,id+1,id+2,id+1,id+3,id+2);
  }
  function finish(){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
    geometry.setIndex(index);
    const clock={value:0};
    const material=new T.ShaderMaterial({
      uniforms:{clock},
      vertexShader:`
        varying vec2 pond;
        void main(){
          pond=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 pond;
        uniform float clock;
        float oval(vec2 p,vec2 radii){
          return 1.-smoothstep(.94,1.02,length(p/radii));
        }
        void main(){
          vec2 p=pond;
          float ripple=sin(p.y*18.+2.*sin(p.x*3.-clock)+clock);
          vec3 colour=mix(vec3(.012,.019,.16),vec3(.004,.32,.46),p.y*.62+.18*ripple);
          colour+=vec3(.06,.27,.28)*smoothstep(.94,1.,ripple);
          float a=mod(p.x-clock*.82+1.4,2.8)-1.4;
          float y=p.y-.5-.11*sin(p.x*2.-clock);
          float tail=1.-smoothstep(-.73,.36,a);
          y-=tail*tail*.16*sin(6.*clock+a*4.);
          vec2 q=vec2(a,y);
          vec2 fin=vec2(a,abs(y));
          vec3 gold=vec3(1.,.42,.034),cream=vec3(1.,.91,.72);
          float fan=oval(vec2(fin.x+.92,fin.y-.14+.59*(fin.x+.92)),vec2(.27,.105));
          float wing=oval(vec2(fin.x-.04,fin.y-.25+.45*fin.x),vec2(.21,.089));
          colour=mix(colour,mix(gold,cream,.4+.3*sin(y*71.)),max(wing,fan));
          float body=oval(vec2(q.x+.04,q.y),vec2(.82,.23+.088*a));
          vec3 scale=mix(cream,vec3(.99,.064,.007),smoothstep(.2,.3,sin(a*12.+sin(y*14.))+cos(y*13.+a*6.)));
          scale*=.93+.07*cos(y*82.+sin(38.*a));
          colour=mix(colour,scale,body);
          float eye=length(fin-vec2(.56,.124));
          colour=mix(colour,gold,1.-smoothstep(.047,.055,eye));
          colour=mix(colour,vec3(.006,.012,.03),1.-smoothstep(.027,.033,eye));
          colour+=vec3(1.)*oval(fin-vec2(.57,.134),vec2(.012));
          gl_FragColor=vec4(colour,1.);
          #include <colorspace_fragment>
        }`
    });
    const mesh=new T.Mesh(geometry,material);
    mesh.name='Harbour • koi triptych';
    root.add(mesh);
    return (dt:number,s:number)=>{
      mesh.visible=s>1960&&s<3850;
      clock.value+=dt;
    };
  }
  return {panel,finish};
}
