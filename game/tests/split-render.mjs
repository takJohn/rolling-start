// Standalone local WebGL audit build. No hooks in the shipped game.
import {build} from 'vite';
import http from 'node:http';
const result=await build({mode:'offline',publicDir:false,build:{write:false},plugins:[{
 name:'split-bench',enforce:'pre',
 load(id){if(/\.(mp3|flac|wav|ogg)(\?|$)/.test(id))return "export default ''"},
 transform(code,id){
   if(id.endsWith('/src/split.ts'))return code.replace('navigator.getGamepads()', 'testPads').replace('export class Split {',`
   export const testPads=[0,1].map(index=>({index,id:'Simulated twin',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},(_,b)=>({pressed:b===7,value:+(b===7)}))}));
   export class Split {`);
   if(!id.endsWith('/src/main.ts'))return;
   return code.replace('requestAnimationFrame(this.loop);','').replace('this.loop(this.lastFrameTime);','').replace('new RollingStartGame();',`
import {testPads} from './split';
const g:any=new RollingStartGame();
g.audio=new Proxy({},{get:()=>()=>{}});
const report=document.createElement('pre');
report.style.cssText='position:fixed;bottom:0;left:0;z-index:9999;background:#041437e8;color:white;font:14px monospace;padding:9px;pointer-events:none;margin:0';
document.body.append(report);
const log=m=>report.textContent+=m+'\\n';
const check=(v,m)=>{if(!v)throw Error(m)};
const frame=()=>new Promise(requestAnimationFrame);
async function audit(){
 g.front.show('mode');g.splitMenu();
 const s=g.splitScreen;
 const press=key=>{s.key(key,true);s.key(key,false)};
 const select=text=>{
  const n=s.panel.querySelectorAll('button');
  const i=[...n].findIndex(b=>b.textContent.startsWith(text));
  check(i>=0,'missing '+text);
  s.selection=i;press('Enter');
 };
 log('Two simulated pads  /  38 CPU  /  mean FPS & p95');
 while(!document.hasFocus())await frame();
 s.frame(0);s.frame(0);
 testPads[1].buttons[9]={pressed:true,value:1};s.frame(0);
 testPads[1].buttons[9]={pressed:false,value:0};s.frame(0);
 check(!s.challenge&&s.page==='setup','P2 Start to join');
 select('Event');select('Start race');
 for(let round=0;round<5;round++){
   check(s.course===round&&s.page==='race','round '+round);
   const race=s.race;
   // Advance through formation using real physics, then measure both cameras.
   while(race.time<0)race.tick();
   for(const mode of ['Horizontal','Vertical']){
     if(s.layout!==mode){
       press('Escape');
       const frozen=race.time;
       while(s.layout!==mode)select('Layout');
       check(s.race===race&&race.time===frozen,'layout restarted');
       press('Escape');
     }
     const samples=[];
     let last=await frame();
     for(let i=0;i<140;i++){
       const now=await frame(),ms=now-last;last=now;
       if(i>=20)samples.push(ms);
       race.players.forEach((p,j)=>testPads[j].axes[0]=Math.max(-1,Math.min(1,-(p.lateral+(j?3:-3)+p.lateralVel*.17)*.28)));
       g.loop(now);
       check(s.page==='race','unexpected pause');
     }
     const avg=samples.length*1000/samples.reduce((a,b)=>a+b,0);
     const p95=samples.sort((a,b)=>a-b)[113];
     check(document.querySelectorAll('#split-race section').length===2,'views');
     check(!g.renderer.getScissorTest(),'scissor leak');
     check([...document.querySelectorAll('#split-race section')].every(el=>el.scrollWidth<=el.clientWidth+1),'HUD overflow');
     log(race.track.course.name+' '+mode[0]+'  '+avg.toFixed(1)+' FPS   '+p95.toFixed(1)+' ms   '+g.renderer.domElement.width+'px');
   }
   // Exercise all four lenses, separation and real scene cleanup.
   for(let k=0;k<4;k++){
     testPads[k%2].buttons[3].pressed=true;
     s.frame(1/60);testPads[k%2].buttons[3].pressed=false;s.frame(1/60);
   }
   race.players[1].totalDistance+=race.track.totalLength*.4;
   race.players[1].s=race.track.wrapS(race.players[1].totalDistance);
   s.frame(1/60);
   check(s.seats.every(t=>t.camera===(round+1)*2%4),'camera input');
   race.limit=race.time+.01;s.frame(1/60);
   check(s.page==='results'&&s.panel.querySelectorAll('.split-rows div').length===40,'standings');
   check(!document.getElementById('split-race'),'race overlay leaked');
   if(round<4)select('Next race');
 }
 check(s.panel.querySelector('h2').textContent==='Final standings','final table');
 select('Exit to menu');
 check(!g.splitScreen&&!document.querySelector('#split-menu'),'exit');
 g.renderFrame(0);
 log('PASS · 5 rounds, 10 views, camera swaps, results & exit');
}
audit().catch(e=>log('FAIL '+e.message+' '+e.stack.slice(0,160)));
`);
 }
}]});
const files=result.output;
const html=files.find(f=>f.fileName==='index.html').source
.replace(/<script type="module" crossorigin src="[^"]+"><\/script>/,()=>'<script type="module">'+files.find(f=>f.type==='chunk').code.replaceAll('</script','<\\/script')+'</script>')
.replace(/<link rel="stylesheet" crossorigin href="[^"]+">/,()=>'<style>'+files.find(f=>f.fileName.endsWith('.css')).source+'</style>');
const server=http.createServer((req,res)=>{
 if(req.url!=='/'){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':'text/html','Cache-Control':'no-store'});res.end(html);
});
server.listen(4292,'127.0.0.1',()=>console.log('Open http://127.0.0.1:4292/'));
setTimeout(()=>server.close(),300000);
