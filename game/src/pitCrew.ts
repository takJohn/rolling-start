import * as T from 'three';
import {trimScenery} from './sceneryBounds';

// Metres, soles at zero, +Z towards the circuit. Build once at course load.
// Bake light into the rings so small figures need no textures or shadow pass.
type Pose='radio'|'gun'|'camera'|'signal'|'flag'|'board';
type Ring=[height:number,width:number,depth:number,forward?:number,side?:number];
const V=T.Vector3, boot=0x101724, carbon=0x202b3d, white=0xf1f3ed;
export class PitCrew {
  readonly xyz:number[]=[];
  readonly rgb:number[]=[];
  readonly ix:number[]=[];
  private origin=new V();
  private yaw=0;
  private scale=1;
  private tint=new T.Color();

  private point(x:number,y:number,z:number) {
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw);
    return new V(c*x+s*z,y,c*z-s*x).multiplyScalar(this.scale).add(this.origin);
  }

  // Profile radii follow the local axis of a limb, from the first end to the last.
  private shape(color:number,rows:Ring[],n=6,from?:T.Vector3,to?:T.Vector3,closed=false){
    const axis=from&&to?to.clone().sub(from):undefined;
    const q=axis?new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.clone().normalize()):undefined;
    const height=axis?.length()??1;
    const start=this.xyz.length/3;
    this.tint.setHex(color);
    rows.forEach(([h,w,d,z=0,x=0],r)=>{
      const base=start+r*n;
      for(let j=0;j<n;j++){
        const a=j*2*Math.PI/n,s=Math.sin(a),c=Math.cos(a);
        const local=new V(x+w*s,h*height,z+d*c);
        if(q&&from)local.applyQuaternion(q).add(from);
        const p=this.point(local.x,local.y,local.z);
        this.xyz.push(p.x,p.y,p.z);
        const k=(.69+.31*c-.19*s)*(r===0?.69:r===rows.length-1?1.12:1);
        this.rgb.push(this.tint.r*k,this.tint.g*k,this.tint.b*k);
        const i=base+j,b=base+(j+1)%n;
        if(r)this.ix.push(i-n,b-n,i,b-n,b,i);
      }
    });
    // Omit end caps where adjacent sections cover the joint.
    if(!closed)return;
    const end=start+n*(rows.length-1);
    for(let j=1;j<n-1;j++)this.ix.push(start,start+j+1,start+j,end,end+j,end+j+1);
  }

  private limb(a:T.Vector3,b:T.Vector3,r:number,t:number,col:number,n=6){
    this.shape(col,[[-.06,r,r],[1.06,t,t]],n,a,b);
  }

  // Front-facing trim is part of the same indexed surface as the suit.
  private panel(x:number,y:number,z:number,w:number,h:number,col:number){
    const i=this.xyz.length/3;
    this.tint.setHex(col);
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      const p=this.point(x+u*w/2,y+v*h/2,z);
      this.xyz.push(p.x,p.y,p.z);
      this.rgb.push(this.tint.r,this.tint.g,this.tint.b);
    }
    this.ix.push(i,i+1,i+2,i,i+2,i+3);
  }

  private arm(s:number,elbow:T.Vector3,hand:T.Vector3,suit:number,trim:number){
    const shoulder=new V(s*.214,1.437,.012);
    this.shape(suit,[[-.19,.058,.058],[.04,.099,.099],[1.065,.074,.074]],6,shoulder,elbow,true);
    this.limb(shoulder.clone().lerp(elbow,.28),shoulder.clone().lerp(elbow,.44),.098,.094,trim);
    this.limb(elbow,hand,.08,.053,suit);
    this.limb(elbow.clone().lerp(hand,.68),hand,.065,.055,carbon);
    this.limb(elbow.clone().lerp(hand,.75),elbow.clone().lerp(hand,.84),.067,.065,white);
    const axis=hand.clone().sub(elbow).normalize();
    this.shape(boot,[[-.14,.059,.055],[.11,.064,.059],[.28,.043,.044]],6,hand,hand.clone().addScaledVector(axis,.34),true);
  }

  // The caller can attach just the moving sleeve to a flag or signal pivot.
  raised(suit:number,trim:number,flag=false){
    this.arm(1,flag?new V(.42,1.71,.18):new V(.49,1.64,.06),
      flag?new V(.39,2.075,.25):new V(.56,1.97,.11),suit,trim);
  }

  add(at:T.Vector3,yaw:number,suit:number,trim:number,pose:Pose,scale=1){
    this.origin.copy(at);this.yaw=yaw;this.scale=scale;
    const safety=pose==='flag';
    // Feathered contact patch, in the same opaque batch as the boots.
    if(!safety&&pose!=='signal'){
      const center=this.xyz.length/3;
      for(let j=-1;j<10;j++){
        const angle=j*Math.PI/5;
        const p=this.point(j<0?0:.354*Math.sin(angle),.007,j<0?0:.237*Math.cos(angle)+.03);
        this.xyz.push(p.x,p.y,p.z);
        const k=j<0?.012:.048;
        this.rgb.push(k,k*1.2,k*1.56);
        if(j>=0)this.ix.push(center,center+1+j,center+1+(j+1)%10);
      }
    }
    for(const s of [-1,1]){
      const x=s*(pose==='gun'?.167:.137),z=s*(pose==='radio'?.085:.046);
      const knee=new V(s*.122,.515,.037+z*.6),ankle=new V(x,.112,z);
      this.shape(boot,[[0,.09,.159,z+.051,x],[.072,.091,.157,z+.05,x],[.155,.075,.084,z,x]],8,undefined,undefined,true);
      this.limb(ankle,knee,.072,.093,safety?carbon:suit);
      this.limb(knee,new V(.102*s,.946,-.016),.097,.115,safety?carbon:suit);
      this.limb(ankle,ankle.clone().lerp(knee,.22),.088,.084,boot);
      this.limb(ankle.clone().lerp(knee,.26),ankle.clone().lerp(knee,.37),.09,.091,trim);
    }
    this.shape(safety?carbon:suit,[[.866,.204,.125,-.016],[1.017,.19,.123]],8);
    this.shape(suit,[[1.017,.19,.123],[1.075,.179,.117],[1.33,.222,.136,.018],[1.464,.253,.117,.01],[1.52,.107,.094]],8);
    this.shape(carbon,[[.988,.202,.135],[1.065,.196,.13]],8);
    this.shape(trim,[[1.083,.195,.13],[1.138,.201,.137]],8);
    this.shape(trim,[[1.369,.242,.142,.017],[1.415,.25,.138,.016]],8);
    this.panel(0,1.254,.158,.014,.221,carbon);
    this.panel(.078,1.304,.157,.088,.043,white);
    this.panel(.078,1.304,.159,.061,.015,carbon);
    this.panel(-.078,1.297,.157,.067,.049,trim);
    if(safety)for(const s of [-1,1])this.panel(.117*s,1.278,.156,.04,.35,trim);
    this.shape(boot,[[1.487,.104,.1],[1.593,.094,.096,.023]],8);
    // Shell, chin guard, wraparound visor and reflected strip of sky.
    const helmetStart=this.xyz.length;
    const shell=safety||pose==='radio'?white:suit;
    this.shape(shell,[[1.545,.11,.117,.048],[1.615,.144,.164,.046],[1.736,.144,.15,.027],[1.8,.101,.106,.024],[1.823,.045,.052,.022]],10,undefined,undefined,true);
    this.shape(boot,[[1.626,.149,.167,.048],[1.712,.15,.164,.04]],10);
    this.shape(0x5285a5,[[1.679,.151,.168,.045],[1.702,.152,.167,.043]],10);
    this.shape(trim,[[1.72,.148,.159,.031],[1.742,.144,.153,.029]],10);
    this.panel(0,1.592,.206,.093,.021,carbon);
    for(const s of [-1,1]){
      this.shape(carbon,[[1.602,.025,.04,.013,s*.142],[1.69,.028,.047,.013,s*.142]],6);
    }
    const helmetEnd=this.xyz.length;
    for(const s of [-1,1]){
      if(s===1&&(pose==='flag'||pose==='signal'))continue;
      const radio=pose==='radio'&&s===1;
      const elbow=new V(s*(radio?.384:.302),radio?1.333:1.136,radio?.22:.111);
      const hand=pose==='gun'?new V(s*.144,s<0?1.142:1.042,.355):radio?new V(.191,1.637,.045):pose==='camera'?new V(s*.235,1.385,.404):
        pose==='board'?new V(s*.156,1.197,.356):new V(s*.169,1.018,.311);
      this.arm(s,elbow,hand,suit,trim);
    }
    if(pose==='gun'){
      // Rear grip, impact housing, bright collar and deep socket.
      this.limb(new V(.14,.947,.36),new V(.14,1.163,.36),.038,.042,carbon);
      this.shape(boot,[[0,.066,.066],[.77,.081,.081],[1,.05,.05]],8,
        new V(.228,1.164,.36),new V(-.193,1.164,.36),true);
      this.limb(new V(.078,1.164,.36),new V(-.064,1.164,.36),.084,.085,trim);
      this.limb(new V(-.174,1.164,.36),new V(-.29,1.164,.36),.042,.04,0xabb7c9);
      this.limb(new V(-.278,1.164,.36),new V(-.355,1.164,.36),.048,.048,carbon);
    }
    if(pose==='board'){
      this.panel(0,1.23,.363,.29,.18,boot);
      this.panel(0,1.236,.366,.255,.142,0x394761);
      this.panel(0,1.265,.368,.185,.012,trim);
    }
    return {helmetStart,helmetEnd};
  }

  finish(parent:T.Object3D,name='Pit crews'){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3));
    g.setAttribute('color',new T.Uint8BufferAttribute(this.rgb.map(k=>Math.min(255,Math.round(255*k))),3,true));
    g.setIndex(this.ix);
    const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
    // Crews are added along the pit straight in bay order. Trim whole
    // runs of triangles outside the camera without splitting the draw.
    trimScenery(mesh,3*1500);
    mesh.name=name;parent.add(mesh);
    return mesh;
  }
}
