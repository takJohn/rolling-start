// Painted once into each course's atlas. Keep a transparent gutter around
// the 128 x 256 cell, including the half-resolution grandstand version.
export const skinTones=['#dfaa84','#c98861','#875038','#edc2a1','#ad6b49'];
export type CheerPose='celebrate'|'wave'|'clap'|'cheer'|'pump'|'hip'|'watch'|'overhead'|'call'|'salute';
export const cheerPoses:readonly CheerPose[]=['wave','clap','cheer','pump','overhead','call','celebrate','salute','watch','hip'];
export function cheerPose(tile:number){
  return cheerPoses[((tile%8)*3+Math.floor(tile/8)*7)%cheerPoses.length];
}
export function paintSupporter(c:CanvasRenderingContext2D,i:number,col:string,skin:string,seated=false,glow?:string,gesture?:CheerPose,beat=0,ridge=false){
  type Paint=string|CanvasGradient;
  const ink='#172032',light='#eeeadd',shade='#10172c55';
  const hair=['#36251f','#714533','#241e23','#a87847','#191718','#534843'][i%6];
  // Keep the outfit fixed across all beats. Offset each row so a team
  // colour does not always imply the same trousers and shoes.
  const outfit=(i*5+Math.floor(i/8)*3)%7;
  const denim=ridge?['#34455e','#917451','#283034','#526d8b','#6a5148','#515d44','#777b83'][outfit]:['#32435a','#262e40','#41454b','#283b52'][i%4];
  const trim=parseInt(col.slice(1,3),16)+parseInt(col.slice(3,5),16)>385?ink:light;
  const side=i%2?1:-1;
  const pose=gesture??['celebrate','wave','clap','cheer','pump','hip','watch'][(i*5+Math.floor(i/6))%7];
  const cap=i%3!==2,longHair=i%5===2||i%7===4;
  const build=[1,.9,1.07,.97,1.03,.94][i%6];
  const hip=seated?175:141,shoulder=hip-69;
  const lean=(i%5-2)*2.1;
  function path(fill:Paint,...p:number[]){
    c.beginPath();c.moveTo(p[0],p[1]);
    for(let j=2;j<p.length;j+=2)c.lineTo(p[j],p[j+1]);
    c.closePath();c.fillStyle=fill;c.fill();
  }
  function line(fill:Paint,width:number,...p:number[]){
    c.beginPath();c.moveTo(p[0],p[1]);
    for(let j=2;j<p.length;j+=2)c.lineTo(p[j],p[j+1]);
    c.lineWidth=width;c.strokeStyle=fill;c.stroke();
  }
  function oval(fill:Paint,x:number,y:number,w:number,h:number){
    c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
  }
  function model(x:number,r:number){
    const g=c.createLinearGradient(x-r,0,x+r,0);
    g.addColorStop(0,'#0b102258');g.addColorStop(.34,'#fff6dc22');
    g.addColorStop(.62,'#ffffff00');g.addColorStop(1,'#100f23a8');
    return g;
  }
  c.save();c.lineCap='round';c.lineJoin='round';
  c.translate(64,hip);c.scale(side,1);
  // Weight on one leg. Seated thighs foreshorten towards the viewer.
  for(const k of [-1,1]){
    const stance=ridge?[-3,2,5,0,-1,4,-4][outfit]:4;
    const knee=seated?18*k:14*k+stance*.5,foot=seated?16*k:(ridge?14+outfit:16+i%4)*k+stance;
    const y=seated?16:48,heel=238-hip;
    const leg=[6*k,-8,19*k,-5,knee+8*k,y,foot+6*k,heel,foot-6*k,heel,knee-7*k,y,0,9];
    path(denim,...leg);path(model(knee,11),...leg);
    if(seated)line('#ffffff1f',5,k*11,0,knee,y-3);
    line(shade,3,knee-5,y+3,knee+5,y+1);
    line(shade,2,foot-4,heel-5,foot+4,heel-7);
    const boot=ridge&&(outfit===2||outfit===5);
    const shoe=ridge?['#ebdfc3','#892f27','#77432a','#233653','#bcbfc1','#462e27','#254266'][outfit]:ink;
    const ankle=heel-(boot?8:2);
    path(shoe,foot-6*k,ankle,foot+6*k,ankle,foot+13*k,heel+4,foot+12*k,heel+8,foot-6*k,heel+8);
    if(ridge){
      line(boot?'#cd9a60':'#ffffffaa',2,foot-2*k,heel+2,foot+5*k,heel);
      line(boot?'#221920':outfit%2?'#fff2d6':'#272736',3,foot-5*k,heel+7,foot+12*k,heel+7);
      continue;
    }
    line('#b6b7b4',2,foot-5*k,heel+8,foot+12*k,heel+8);
  }
  c.translate(lean,shoulder-hip);
  if(longHair)oval(hair,-3,-8,14,22);
  // Shoulder, elbow and wrist are separate landmarks even at 64 px.
  function arm(k:number){
    const raised=pose==='celebrate'||pose==='cheer'||k===1&&(pose==='wave'||pose==='pump');
    const clap=pose==='clap',hipHand=pose==='hip'&&k===-1;
    const x=21*k*build;
    let ex=30*k,ey=35,wx=29*k,wy=64;
    if(raised){
      ex=(pose==='cheer'?42:35)*k;ey=pose==='cheer'?-18:-24;
      wx=(pose==='pump'?24:45)*k;wy=ey-28;
    }else if(clap){ex=30*k;ey=27;wx=k*8;wy=9;}
    else if(hipHand&&!seated){ex=-39;ey=29;wx=-21;wy=52;}
    else if(seated){ex=26*k;ey=39;wx=18*k;wy=77;}
    // Three keyed arm positions. Keep the shoulders centred on the shirt
    // and draw the hands last when they cross the face or chest.
    if(gesture)switch(pose){
      case 'wave':
        if(raised){ex=34;ey=-16;wx=36+13*beat;wy=-44+3*beat*beat}
        break;
      case 'pump':
        if(raised){ex=38;ey=-7-16*beat;wx=30;wy=ey-27}
        break;
      case 'celebrate':
        ex=(36+3*beat)*k;ey=-18-5*beat;wx=(44-4*beat)*k;wy=ey-29;
        break;
      case 'cheer':
        ex=42*k;ey=-8-7*k*beat;wx=46*k;wy=ey-30;
        break;
      case 'clap':
        ex=(31+4*beat)*k;ey=25;wx=(16+9*beat)*k;wy=5-3*beat;
        break;
      case 'overhead':
        ex=28*k;ey=-27;wx=(20+11*beat)*k;wy=-46-4*beat;
        break;
      case 'call':
        ex=34*k;ey=11+3*beat;wx=16*k;wy=-9;
        break;
      case 'salute':
        if(k===1){ex=42;ey=-9;wx=16;wy=-28+3*beat}
        break;
    }
    const dx=wx-ex,dy=wy-ey;
    line(skin,12,x,5,ex,ey);
    line(skin,9,ex,ey,wx,wy);
    line(skin,11,ex,ey,ex+dx*.4,ey+dy*.4);
    line(shade,2.5,ex+3,ey,wx+2.5,wy);
    const mx=x*.4+ex*.6,my=2+ey*.6;
    line(col,17,x,4,mx,my);line(shade,4,x+5,6,mx+5,my);
    line(trim,2,mx-7*(ey-4)/33,my+7*(ex-x)/33,mx+7*(ey-4)/33,my-7*(ex-x)/33);
    if(glow&&raised){
      // Angle the baton out of the fist, inside the atlas gutter.
      c.save();c.shadowColor=glow;c.shadowBlur=3;
      line(glow,6,wx-4*k,wy-2,wx-17*k,wy-14);
      line('#fffef0',2,wx-4*k,wy-2,wx-17*k,wy-14);
      c.restore();
    }
    c.save();c.translate(wx,wy);c.rotate(Math.atan2(dy,dx));
    if((i+k)%3===0)line(ink,3,-2,-4,-2,4);
    oval(skin,5,0,raised&&pose!=='cheer'?5.8:8,4.5);
    oval(skin,4,3*k,3.6,2.2);line(shade,1.5,6,-3,9,0);
    c.restore();
  }
  const handsForward=pose==='clap'||pose==='call'||pose==='salute'||seated;
  if(!handsForward){arm(-1);arm(1);}
  c.save();c.scale(build,1);
  const offset=-lean/build;
  const shirt=[-8,-5,-22,0,-24,14,-20,38,offset-21,57,offset-22,72,offset+20,72,offset+21,63,20,38,24,12,22,0,8,-5];
  path(col,...shirt);path(model(0,24),...shirt);
  path('#11172c33',-21,14,-10,27,-17,23,offset-19,54);
  path('#10172942',offset+20,53,offset+2,60,offset+17,58,offset+21,65);
  line('#ffffff29',2,-17,2,-8,0);
  line(shade,2,offset-19,69,offset+18,70);
  // Team piping and patches stay legible on mirrored cards.
  if(i%3===1)line(trim,4,-19,22,19,22);
  if(i%3===0)path('#11193255',-20,31,20,14,20,22,-20,40);
  path(trim,7,10,14,10,14,15,11,17,7,15);
  line(trim,1.8,-14,12,-7,12);
  c.restore();
  path(skin,-6,-16,6,-16,7,-3,0,3,-7,-3);
  path(shade,-6,-15,6,-15,6,-6,-6,-3);
  line(trim,2,-8,-4,-6,0,0,4,6,0,8,-4);
  c.save();c.translate(0,-22);c.rotate((i%5-2)*.044);
  const turn=[0,3,-3,1,-1][i%5];
  oval(hair,0,-3,11.7,13.9);
  for(const k of [-1,1])oval(skin,10*k,2,2.1,3.4);
  const face=[-10,-6,-7,-11,7,-11,10,-5,9,6,turn+4,13,turn-3,13,-9,7];
  path(skin,...face);path(model(turn,11),...face);
  path('#28172944',turn,0,turn+2,5,turn-1,5);
  if(cap){
    const hat=i%4===0?ink:col;
    oval(hat,0,-11,12,7.8);oval(model(0,12),0,-11,12,7.8);
    path(shade,-10,-6,10,-6,9,1,-9,-2);
    line(hat,3,-11,-7,turn,-8,12+turn,-6);
    line(trim,2,turn-2,-13,turn+2,-13);
  }else path(hair,-11,0,-11,-9,-5,-15,7,-15,11,-8,10,1,7,-8,-4,-5,-8,-6);
  for(const k of [-1,1]){
    if(i%4===1)oval(ink,turn+4.8*k,0,4.6,3.3);
    else line('#342429',1.6,turn+2.6*k,0,turn+6.7*k,-.5);
  }
  if(i%4===1)line(ink,1.6,-9,-1,9,-1);
  if(pose==='celebrate'||pose==='wave'||pose==='cheer'||pose==='call')oval('#542f2b',turn,8,3,2.4);
  else line('#753f36',1.4,turn-3,8,turn+3,7.6);
  c.restore();
  if(handsForward){arm(-1);arm(1);}
  c.restore();
}
