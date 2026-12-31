import * as T from 'three';
import {skinTones} from './supporterArt';

type Role='vendor'|'guest'|'farmer'|'operator';
type Ring=[y:number,width:number,depth:number,forward?:number];
const V=T.Vector3,up=new V(0,1,0),ink=0x1b2134,cream=0xfff4d9;

// One indexed batch per roadside scene. Local +Z faces the action.
// Positions are authored in the same pre-scale space as the furniture.
export class BayPeople {
  private positions:number[]=[];
  private colours:number[]=[];
  private motion:number[]=[];
  private indices:number[]=[];

  private distant?:BayPeople;
  constructor(private simple=false){
    if(!simple)this.distant=new BayPeople(true);
  }

  add(origin:T.Vector3,forward:T.Vector3,role:Role,id:number,shirt:number,cap:number){
    this.distant?.add(origin,forward,role,id,shirt,cap);
    const simple=this.simple;
    const seated=role==='guest',camera=role==='operator',vendor=role==='vendor';
    const skin=new T.Color(skinTones[id%skinTones.length]).getHex(),hair=[0x39272a,0x73482c,0x211d25,0xb07836][id%4];
    const pants=id%2?0x293656:0x374762,trim=vendor?cap:cream;
    const clap=seated&&(id===0||id===3)||vendor&&id===1;
    const pump=seated&&id===1;
    const wave=!camera&&!clap&&!pump&&(!seated||id!==4);
    const phase=id*2.39+(seated?1.3:0);
    const yaw=Math.atan2(forward.x,forward.z),scale=seated?1.08:camera?1.15:1.16+.037*(id%3);
    const {positions,indices,colours,motion}=this;
    // Local displacements are baked once, in the same space as the mesh.
    const still=new V(),delta=new V();
    function form(col:number,rows:Ring[],centre=new V(),n=8,q?:T.Quaternion,from=still,to=from){
      // Preserve the silhouette when a person is only a few pixels tall.
      if(simple){
        if(rows.every(row=>row[1]<.06)&&rows[0][1]<.03)return;
        n=4;
        if(rows.length>3)rows=[rows[0],rows[rows.length-2],rows[rows.length-1]];
      }
      const start=positions.length/3,tint=new T.Color(col);
      rows.forEach(([y,w,d,z=0],r)=>{
        const base=start+r*n;
        delta.lerpVectors(from,to,r/(rows.length-1)).multiplyScalar(scale).applyAxisAngle(up,yaw);
        for(let k=0;k<n;k++){
          const a=k*Math.PI*2/n,s=Math.sin(a),f=Math.cos(a);
          const p=new V(w*s,y,z+d*f);
          if(q)p.applyQuaternion(q);
          p.add(centre).multiplyScalar(scale).applyAxisAngle(up,yaw).add(origin);
          // One signed byte per component, with a quarter-unit motion range.
          motion.push(Math.round(delta.x*508),Math.round(delta.y*508),Math.round(delta.z*508),Math.round(phase*8));
          positions.push(p.x,p.y,p.z);
          const light=(.76+.17*f-.12*s)*(r===0?.68:r===rows.length-1?1.13:1);
          colours.push(tint.r*light,tint.g*light,tint.b*light);
          const u=base+k,v=base+(k+1)%n;
          if(r)indices.push(u-n,v-n,u,v-n,v,u);
        }
      });
      if(simple&&col!==cap&&col!==hair)return;
      const top=start+(rows.length-1)*n;
      for(let k=1;k<n-1;k++)indices.push(start,start+k+1,start+k,top,top+k,top+k+1);
    }
    function link(col:number,a:T.Vector3,b:T.Vector3,r:number,t:number,from=still,to=from){
      const axis=b.clone().sub(a);
      form(col,[[-.012,r,r],[axis.length()+.012,t,t]],a,6,new T.Quaternion().setFromUnitVectors(up,axis.normalize()),from,to);
    }
    const hip=seated?.56:.92,lean=camera?.1:seated?.045:0;
    const torso=new V(0,hip,0);
    form(pants,[[-.11,.16,.13],[.035,.197,.143],[.105,.175,.12]],torso);
    form(shirt,[[.05,.19,.145],[.19,.17,.127],[.39,.198,.14,lean*.67],[.505,.23,.119,lean],[.57,.153,.092,lean],[.588,.075,.072,lean]],torso,10);
    form(trim,[[.557,.158,.1,lean],[.584,.09,.083,lean]],torso);
    form(skin,[[.57,.063,.062,lean],[.681,.055,.055,lean]],torso);
    if(vendor){
      form(cap,[[-.19,.204,.16],[.125,.185,.154]],torso);
      form(cap,[[.094,.143,.018,.14],[.42,.119,.013,.144]],torso);
      for(const k of [-1,1])link(cap,new V(.1*k,hip+.41,.143),new V(.13*k,hip+.57,.055),.02,.017);
    }else{
      form(trim,[[.35,.047,.009,.132],[.387,.047,.009,.132]],new V(.084,hip,lean*.7),5);
    }
    const head=new V(0,hip+.625,lean+(camera?.071:.027));
    const at=(x:number,y:number,z:number)=>head.clone().add(new V(x,y,z));
    form(skin,[[0,.047,.051,.036],[.049,.078,.086,.013],[.11,.09,.106],[.174,.086,.098],[.217,.061,.068]],head,10);
    form(hair,[[.041,.072,.057,-.065],[.141,.096,.1,-.021],[.193,.098,.114],[.235,.066,.086],[.249,.023,.035]],head,10);
    if(!seated||id%2===0){
      form(cap,[[.151,.104,.123],[.216,.098,.114],[.263,.041,.053]],head,10);
      form(cap,[[.146,.093,.077,.099],[.16,.091,.077,.09]],head);
    }else if(id%3){
      form(hair,[[-.091,.061,.053],[.079,.081,.079],[.145,.065,.048]],at(0,0,-.115));
    }
    for(const k of [-1,1]){
      form(camera?ink:skin,[[.071,.015,.018],[.113,.021,.024],[.14,.011,.016]],at(k*.088,0,0),5);
      form(ink,[[.101,.019,.009],[.113,.022,.008]],at(k*.038,0,.097),5);
    }
    form(skin,[[.065,.017,.017,.101],[.117,.008,.009,.098]],head,5);
    form(0x793e36,[[.031,.019,.009,.092],[wave?.055:.044,.025,.007,.093]],head,6);
    for(const k of [-1,1]){
      const knee=new V(k*.118,seated?.54:.49,seated?.435:.047);
      const foot=new V(k*.158,.09,seated?.53:k*.082);
      link(pants,new V(.087*k,hip,0),knee,.105,.081);
      link(pants,knee,foot,.085,.055);
      form(ink,[[-.082,.073,.147,.057],[-.014,.07,.132,.054],[.065,.055,.068]],foot);
      form(cream,[[-.09,.073,.147,.057],[-.071,.073,.147,.057]],foot);
      const raised=(wave||pump)&&k===(id%2?1:-1);
      const shoulder=new V(.204*k,hip+.489,lean);
      const elbow=raised?new V(.432*k,hip+.665,.085):new V(.278*k,hip+(camera?.31:.21),camera?.344:.117+lean);
      const hand=raised?new V(.445*k,hip+.975,.174):
        camera?new V(.32*k,hip+.675,.409):
        seated?new V(.131*k,hip+.12,.386):
        vendor?new V(.149*k,hip+.326,.398):new V(.185*k,hip+.065,.184);
      const bend=new V(),swing=new V();
      if(clap){
        elbow.set(.29*k,hip+.262,lean+.173);
        hand.set(.119*k,hip+.464,lean+.375);
        bend.set(k*.027,.009,0);
        swing.set(k*.052,.011,-.014);
      }else if(raised&&pump){
        elbow.set(k*.378,hip+.605,.174);
        hand.set(k*.331,hip+.877,.243);
        bend.set(-k*.04,.072,0);
        swing.set(-k*.018,.076,.008);
      }else if(raised){
        // Sweep across the forearm, with a smaller follow-through at the elbow.
        bend.set(.023,-k*.021,0);
        swing.set(vendor?.133:.153,-k*.028,.018);
      }
      const cuff=shoulder.clone().lerp(elbow,.52),sleeve=bend.clone().multiplyScalar(.52);
      link(shirt,shoulder,cuff,.091,.075,still,sleeve);
      link(trim,cuff.clone().lerp(shoulder,.1),cuff,.078,.077,sleeve,sleeve);
      link(skin,cuff,elbow,.065,.049,sleeve,bend);
      link(skin,elbow,hand,.055,.034,bend,swing);
      const rot=new T.Quaternion().setFromUnitVectors(up,hand.clone().sub(elbow).normalize());
      const tip=raised&&!pump?bend.clone().lerp(swing,1.34):swing;
      form(skin,[[-.025,.033,.033],[.044,.046,.035],[raised&&!pump?.136:.098,.031,.023]],hand,6,rot,swing,tip);
    }
  }

  private geometry(animated:boolean){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new T.Uint8BufferAttribute(this.colours.map(v=>Math.round(Math.min(1,v)*255)),3,true));
    if(animated){
      g.setAttribute('gesture',new T.Int8BufferAttribute(this.motion,4));
      g.computeBoundingSphere();
      g.boundingSphere!.radius+=.27;
    }
    g.setIndex(this.indices);
    return g;
  }

  finish(parent:T.Group,name:string,clock?:{value:number}){
    const near=this.geometry(!!clock),far=this.distant!.geometry(!!clock);
    if(!near.boundingSphere)near.computeBoundingSphere();
    const lod=new T.LOD(),material=new T.MeshBasicMaterial({vertexColors:true});
    if(clock)material.onBeforeCompile=shader=>{
      shader.uniforms.bayTime=clock;
      shader.vertexShader='uniform float bayTime; attribute vec4 gesture;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        #include <begin_vertex>
        float phase=gesture.w*.125;
        float beat=bayTime*(5.2+1.35*sin(phase*1.7))+phase;
        transformed+=(gesture.xyz/508.)*sin(beat+.35*sin(bayTime*1.6+phase));
      `);
    };
    lod.name=name;
    lod.position.copy(near.boundingSphere!.center);
    for(const geometry of [near,far]){
      const mesh=new T.Mesh(geometry,material);
      mesh.position.copy(lod.position).negate();
      mesh.visible=geometry===near;
      lod.addLevel(mesh,geometry===near?0:135,.12);
    }
    // Beyond the streets the figures are a few pixels high and lost in haze.
    lod.addLevel(new T.Object3D(),520,.08);
    parent.add(lod);
  }
}
