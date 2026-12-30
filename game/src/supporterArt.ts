// Coordinates in a 128 × 256 cell. Also used at reduced scale for distant rows.
export const skinTones=['#ffcca5','#f6ac72','#a65e42','#ffdfad','#d98a64'];
export function paintSupporter(c:CanvasRenderingContext2D,i:number,col:string,skin:string,seated=false){
 const ink='#282039',cream='#fff2ca';
 function stroke(col:string,w:number,...points:number[]){
  c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(points[0],points[1]);
  for(let k=2;k<points.length;k+=2)c.lineTo(points[k],points[k+1]);
  c.stroke();
 }
 function ellipse(x:number,y:number,rx:number,ry:number,col:string){
  c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
 }
   const hair=['#3a1f22','#7d4828','#281e36','#ecbe69'][i%4];
   const trousers=i%3===0?'#384a7d':ink;
   c.lineCap='round';c.lineJoin='round';
   const base=seated?163:151;
   for(const k of [-1,1]){
    const x=64+16*k;
    stroke(trousers,21,x,base-11,x+(seated?9:2)*k,base+22,x+6*k,237);
    stroke(cream,12,x+6*k,242,x+14*k,242);
   }
   if(i%4===2)ellipse(64,81,28,29,hair);
   for(const k of [-1,1]){
    const raised=k<0?i%3===0:i%4!==0;
    const x=64+24*k,elbow=64+45*k;
    const y=raised?66:129,hand=raised?19+i%4*6:151;
    const wrist=64+(raised?52:37)*k;
    stroke(skin,13,x,99,elbow,y,wrist,hand);
    ellipse(wrist,hand,8,10,skin);
    stroke(col,23,x,99,(x+elbow)*.5,(99+y)*.5);
   }
   stroke(col,57,64,108,64,base-13);
   stroke('#2713304a',9,44,114,44,base-7);
   stroke(cream,5,50,93,64,102,78,93);
   c.fillStyle=col===cream?ink:cream;c.font='900 24px Arial';c.textAlign='center';
   c.fillText(String(2+i%8),64,133);
   ellipse(64,81,10,13,skin);
   ellipse(64,61,21,25,skin);ellipse(64,44,22,13,hair);
   if(i%3===1){ellipse(63,44,24,14,col);stroke(cream,6,40,50,91,50)}
   if(i%3===0){ellipse(64,42,27,18,hair);stroke(cream,6,42,51,86,51)}
   for(const k of [-1,1])ellipse(64+k*8,63,i%4===1?8:2.6,i%4===1?5:3,ink);
   stroke('#813937',3,58,74,64,77,70,74);
}
