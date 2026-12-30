import {bayGantry,paints} from './courseMarks';
import {cistern} from './cistern';
import {bellavista} from './bellavista';
import {citrusDisplay} from './citrusDisplay';
import {bayStories} from './bayStories';
import { bayArches, mosaics } from './bayArches';
import { bayShore } from './bayShore';
import { bayHills, ridgeMill } from './bayHills';
import { baySigns } from './baySigns';
import * as T from 'three';
import type { SpeedwayTrack } from './track';
import { casinoName, paintCasino, atelier, move, paint, type Point } from './bayArt';
import { marina } from './marina';
import { town } from './town';

export function buildRiviera(track:SpeedwayTrack){
  const root=new T.Group();
  root.name='Crescent Bay';
  track.group.add(root);
  const art=atelier(root,track.sunDirection), {block,beam}=art;
  const W=(s:number,x=0,h=0)=>track.trackToWorld(s,x,h);
  const ivory=0xfff2d7, grey=0x536176;
  const ground=(p:Point)=>p.clone().setY(-4);
  const end=track.totalLength;

  bayShore(track,art);
  const mill=ridgeMill(root,art);
  const hill=bayHills(track,art);
  const railway=bellavista(root,art,hill);
  const ceramic=mosaics();
  bayArches(track,art,ceramic);
  const pillars=cistern(track,root,art);

  // Piers support the curving approaches. The centre span hangs entirely
  // from the cables, with a clear navigation channel between the towers.
  const blue=0x234565,coral=0xea563c;
  for(let s=4228;s<end-120;s+=39){
    if(s>4690&&s<5078)continue;
    for(const x of [-12,12]){
      const a=W(s,x,-2);
      beam(a,ground(a),4.9,0xddd0bc);
      beam(ground(a),a.clone().setY(1.2),6.8,blue);
      beam(move(a,0,-3.8,0),W(s,x*.5,-2.1),2.3,ivory);
    }
    beam(W(s,-16,-2.1),W(s,16,-2.1),4.7,ivory,2.1);
  }
  const white=0xfffffb,steel=0x658dab,saffron=0xffb322;
  for(const s of [4788,4978]){
    // The straight heads north. Keep the towers plumb as the deck climbs.
    const centre=W(s),P=(x:number,y:number,z=0)=>move(centre,x,y,z);
    for(const side of [-1,1]){
      const x=18.9*side,a=P(x,0);
      block(ground(a),11,15,16,blue);
      beam(ground(a),P(x,65),5.6,white,6);
      // Fluted shafts with a recessed blue steel spine between the ribs.
      for(const z of [-1,1]){
        block(P(x,32,z*3.04),2.7,65,.18,steel);
        block(P(x,32,z*3.19),1.33,65,.22,blue);
        for(const edge of [-1,1])
          block(P(x+edge*1.89,32,z*3.26),1.3,65,.66,white);
        block(P(x,40,z*3.34),.47,30,.23,coral);
      }
      for(const y of [2,20,60,65]){
        block(P(x,y-.72),6.18,.72,7.7,steel);
        block(P(x,y),6.54,1.05,8,white);
      }
      // Stepped saddles, capstones and navigation beacons.
      block(P(x,66),4.7,1.5,5.2,white);
      block(P(x,67),3.4,.66,4,blue);
      beam(P(x,67),P(x,68.4),1.07,0xff3816,1.07,true);
      beam(P(x,10),P(8*side,20),3.7,white,2.8);
      beam(P(x,45),P(6*side,58),3.7,white,2.65);
      beam(P(x,34),P(7*side,23),3.7,white,2.65);
    }
    // Open Warren trusses show daylight between the front and rear chords.
    for(const y of [21,59]){
      for(const k of [-1,1]){
        block(P(0,y+k*2.4),34,1.05,5.7,white);
        block(P(0,y+k*1.76),33,.43,4.7,steel);
        for(let i=0;i<8;i++){
          const node=(j:number)=>P(j*4-16,y+(j%2?1.95:-1.95),k*1.96);
          beam(node(i),node(i+1),.73,white,.94);
        }
      }
      for(const x of [-8,0,8])block(P(x,y),.89,4,4.82,white);
      // Winged medallions. A gold crescent stands proud of the blue enamel.
      for(const k of [-1,1]){
        const mid=P(0,y,k*3.37);
        const rim=(j:number,r:number,d:number)=>{
          const angle=j*Math.PI/10;
          return P(r*Math.cos(angle),y+r*Math.sin(angle),k*d);
        };
        for(let j=0;j<20;j++){
          art.quad(rim(j,2.42,2.38),rim(j+1,2.42,2.38),rim(j+1,2.42,3.42),rim(j,2.42,3.42),blue);
          art.quad(rim(j,2.42,3.42),rim(j+1,2.42,3.42),rim(j+1,2.05,3.37),rim(j,2.05,3.37),saffron);
          art.quad(rim(j,2.05,3.37),rim(j+1,2.05,3.37),mid,mid,0x0c3e70);
        }
        const arc=(j:number)=>P(.99-1.78*Math.sin(Math.PI*j/14),y+1.36*Math.cos(Math.PI*j/14),k*3.45);
        for(let j=0;j<14;j++)
          art.quad(rim(j+3,1.68,3.45),rim(j+4,1.68,3.45),arc(j+1),arc(j),saffron);
        const star=(u:number,v:number)=>P(.54+u,y+v,k*3.45);
        for(const i of [-1,1])for(const j of [-1,1])
          art.quad(star(0,0),star(i,0),star(.3*i,.3*j),star(0,1.09*j),white);
        for(const side of [-1,1]){
          block(P(4.05*side,y+.57,k*2.74),5,.56,.53,white);
          block(P(3*side,y-.45,k*2.74),3.2,.54,.53,saffron);
        }
      }
    }
  }
  for(const side of [-1,1]){
    const x=side*18.9;
    for(const s of [4688,5078]){
      const p=W(s,x+1.5*side);
      beam(ground(p),move(p,0,2.2,0),4.72,blue,5.6);
      block(move(p,0,2.38,0),5.2,.78,6.12,white);
      block(move(p,0,2.96,0),3.85,.59,3,coral);
    }
    for(const [start,finish,a,b,sag,n] of [[4688,4788,2,65,12,10],[4788,4978,65,65,55,20],[4978,5078,65,2,12,10]]){
      const cable=(u:number)=>move(W(start+(finish-start)*u,x),0,a+(b-a)*u-4*sag*u*(1-u),0);
      for(let i=0;i<n;i++){
        const head=cable(i/n),next=cable((i+1)/n);
        beam(head,next,1.05,white);
        const s=start+(finish-start)*i/n;
        // Hanger sockets, deck outriggers and a painted compression band.
        if(i===0)continue;
        const foot=W(s,x,-.67);
        beam(foot,head,.37,white);
        beam(foot,move(foot,0,2.3,0),.78,blue);
        beam(move(foot,0,2.27,0),move(foot,0,2.91,0),.84,saffron);
        beam(W(s,side*15,-.72),W(s,side*19.7,-.72),1.7,blue,1.15);
        if(i%4===2){
          // Numberless amber inspection lights in blue deck housings.
          const p=move(foot,0,3.12,0);
          block(p,1.56,.54,1.46,blue);
          block(move(p,0,.53,0),.84,.72,.81,0xffce5f,0,'lamp');
        }
        block(head,1.48,1.45,1.66,coral);
        beam(move(head,0,-1.24,0),head,.82,steel);
      }
    }
  }
  const checkpointLabel='CHECKPOINT';
  const labels:T.Mesh[]=[];
  const signMaps=new Map<string,T.Texture>();
  function sign(s:number,x:number,y:number,w:number,h:number,text:string,color:string){
    const key=color+text;
    let map=signMaps.get(key);
    if(!map){
      const marker=/^\d+$/.test(text),logo=text==='CRESCENT BAY';
      const width=logo?1050:marker?320:1024,height=logo?120:marker?192:160;
      map=paint(width,height,c=>{
        if(text.includes(casinoName)){paintCasino(c,height,w/h);return}
        if(logo){c.fillStyle=color;c.fillRect(0,0,width,height);return}
        c.fillStyle=color;c.fillRect(0,0,width,height);
        c.strokeStyle='#fff1ce';c.lineWidth=6;c.strokeRect(6,6,width-12,height-12);
        const gate=text===checkpointLabel;
        if(gate){
          // Twin signal flags leave the middle of the gantry for lettering.
          for(const right of [false,true]){
            c.save();
            if(right){c.translate(width,0);c.scale(-1,1)}
            c.transform(1,0,-.16,1,28,0);
            for(let row=0;row<5;row++)for(let col=0;col<3;col++){
              c.fillStyle=(row+col)%2?'#152752':'#fff8de';
              c.fillRect(col*27,12+row*27,27,27);
            }
            c.fillStyle='#ffbd40';c.fillRect(85,12,8,135);
            c.fillStyle='#38decd';c.fillRect(97,12,4,135);
            c.restore();
          }
          c.fillStyle='#10183d';c.font='italic 1000 113px Arial';
          c.textAlign='center';c.fillText(text,width/2+3,125,width-260);
        }
        c.fillStyle='#fff8de';c.font=marker?'italic 900 150px Arial':'italic 1000 113px Arial';
        c.textAlign='center';c.fillText(text,width/2,marker?149:120,width-(marker?38:gate?260:70));
      });
      if(logo && typeof Image!=='undefined'){
        const texture=map;
        const badge=new Image();
        badge.onload=()=>{
          texture.image.getContext('2d')!.drawImage(badge,0,0);
          texture.needsUpdate=true;
        };
        const svg=bayGantry().replace('<svg ',`<svg width="${width}" height="${height}" `);
        badge.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
      }
      map.wrapS=map.wrapT=T.ClampToEdgeWrapping;
      map.name='Bay sign '+text;
      signMaps.set(key,map);
    }
    const mesh=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,side:T.DoubleSide}));
    if(text.includes('CASINO'))mesh.position.set(x,29,-185.26);
    else {mesh.position.copy(W(s,x,y));mesh.lookAt(W(s-2,x,y))}
    root.add(mesh);labels.push(mesh);
    return mesh;
  }
  track.onMirror=()=>labels.forEach(m=>m.scale.x=track.direction);
  for(const s of [0,track.checkpointS]){
    // Sign, frame and posts share one banked section, even on a crest.
    const f=track.sampleAt(s);
    const frame=new T.Matrix4().makeBasis(f.right,f.up,f.tangent.clone().negate());
    for(const x of [-17,17])art.panel(frame.setPosition(W(s,x,3.45)),1.35,8.9,1,grey);
    art.panel(frame.setPosition(W(s,0,10)),35.7,4.3,1,grey);
    const face=sign(s,0,10,35,4,s?checkpointLabel:'CRESCENT BAY',s?'#087a68':paints.coast[2]);
    face.quaternion.setFromRotationMatrix(frame);
    face.position.addScaledVector(f.tangent,-.54);
  }
  baySigns(track,root,art);
  for(const bend of track.course.switchbacks!){
    for(const n of [150,100,50]){
      const s=(bend.brake+150-n)/(track.course.metresPerUnit??1),x=(bend.right?-1:1)*(19-track.insetAt(s));
      const face=sign(s,x,3.4,4.1,2.45,String(n),n===150?'#b62126':'#112952');
      const post=new T.Matrix4().makeRotationFromQuaternion(face.quaternion).setPosition(face.position);
      art.panel(post.multiply(new T.Matrix4().makeTranslation(0,-2.2,-.14)),.24,4,.24,grey);
    }
  }
  town(track,art,sign,ceramic);
  const animate=marina(track,root,art,labels);
  bayStories(track,art);
  const citrus=citrusDisplay(track,root,art);
  art.finish();
  return (dt:number,s=0,lap=0,player?:T.Vector3)=>{
    track.tide.value+=dt;
    animate(dt,s,lap,player);
    mill(dt);
    railway(dt);
    pillars(player);
    citrus(dt,lap);
  };
}
