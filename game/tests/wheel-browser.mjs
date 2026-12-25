// Offline test fixture only. No simulated devices or test hooks in shipping code.
import {build} from 'vite';
import {writeFileSync} from 'node:fs';
const result=await build({mode:'offline',build:{write:false},plugins:[{
  name:'wheel-smoke',enforce:'pre',transform(code,id){
    if(id.endsWith('/src/wheel.ts'))return code.replace("'rolling-start.wheel.'","'test.rolling-start.wheel.'");
    if(!id.endsWith('/src/main.ts'))return;
    return code.replace('new RollingStartGame();',`
    const out=(msg:string)=>{document.title=msg;document.body.dataset.wheelTest=msg};
    try{
      const check=(test:boolean,what:string)=>{if(!test)throw Error(what)};
      const p={id:'OpenFFBoard test',connected:true,index:0,mapping:'',axes:[1,-1,0],buttons:[{value:0,pressed:false}]};
      localStorage.removeItem('test.rolling-start.wheel.active');
      Object.defineProperty(document,'hasFocus',{value:()=>true});
      Object.defineProperty(navigator,'getGamepads',{value:()=>p.connected?[p]:[]});
      const reports:number[][]=[];
      const desc=(...sizes:number[][])=>sizes.map(([reportId,reportCount])=>({reportId,items:[{reportSize:8,reportCount}]}));
      const base={vendorId:0x1209,productId:0xffb0,collections:[{outputReports:desc([1,17],[5,3],[10,3],[11,1]),featureReports:desc([17,3],[18,4])}],
        open:async()=>{},close:async()=>{},sendFeatureReport:async()=>{},receiveFeatureReport:async()=>new DataView(Uint8Array.of(18,1,1,0,0).buffer),
        sendReport:async(id:number,data:Uint8Array)=>{reports.push([id,...data])}};
      Object.defineProperty(navigator,'hid',{value:Object.assign(new EventTarget(),{requestDevice:async()=>[base]})});
      const g:any=new RollingStartGame();
      const click=(s:string,i=0)=>(document.querySelectorAll(s)[i] as HTMLButtonElement).click();
      const tab=(i:number)=>click('#wheel-settings nav button',i);
      const poll=()=>g.pollController();
      const run=async()=>{
        poll();g.showControls();click("#controls > nav button",0);
        const arrow=(key:string)=>{
          document.activeElement!.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true}));
          document.activeElement!.dispatchEvent(new KeyboardEvent('keyup',{key,bubbles:true}));
        };
        arrow('ArrowLeft');check(g.wheel.open,'keyboard wrap to Wheel');
        arrow('ArrowRight');check(!g.wheel.open,'keyboard wrap to Keyboard');
        click('#wheel-config');poll();
        for(const axes of [[1,-1,0],[1,-1,1],[1,-1,-1],[-1,-1,0],[1,1,0]]){
          p.axes=axes;poll();click('#wbody button');
        }
        p.axes=[-.4,-1,-.4];poll();
        check(g.wheel.active,'profile');
        document.getElementById('wheel-config')!.focus();
        p.axes=[1,-1,1];poll();check(g.wheel.open,'steering must not navigate');
        p.axes=[-.4,-1,-.4];poll();
        tab(2);click('.wbind',4);poll();
        p.buttons[0]={pressed:true,value:1};poll();p.buttons[0]={pressed:false,value:0};poll();
        p.buttons[0]={pressed:true,value:1};poll();check(!g.wheel.open,'left shoulder to Touch');
        p.buttons[0]={pressed:false,value:0};poll();click('#wheel-config');poll();
        tab(3);
        check(!reports.length,'default off');
        click('#wbody button');for(let i=0;i<15;i++)await Promise.resolve();
        click('#wbody button');for(let i=0;i<10;i++)await Promise.resolve();
        click('#wbody button',2);
        check(g.wheel.armed,'direction check');
        click('#wdone');poll();poll();
        check(g.pad.wheel&&g.pad.steer>.35&&g.pad.gas>.6&&!g.pad.brake,'mapped inputs');
        check(!g.controls.open,'Done closes Controls');g.startRace();p.axes=[-1,-1,0];poll();
        for(let i=0;i<730;i++)g.step(1/120);
        check(g.phase==='racing','countdown');
        p.axes=[-1,-1,-.4];poll();
        p.buttons[0]={pressed:true,value:1};poll();
        check(g.shiftDownQueued,'paddle');
        for(let i=0;i<60;i++)g.step(1/120);
        await Promise.resolve();await Promise.resolve();
        check(reports.filter(r=>r[0]===10&&r[2]===1).length>=2,'race force');
        g.pauseRace();check(reports.some(r=>r[0]===10&&r[2]===3),'stop');
        g.resumeRace();window.dispatchEvent(new Event('blur'));
        check(!g.wheel.armed&&g.pause.open,'focus loss');
        g.resumeRace();p.connected=false;poll();
        check(!g.pad.connected&&!g.pad.steer&&!g.pad.gas&&g.pause.open,'disconnect');
        p.connected=true;poll();check(g.wheel.active&&!g.wheel.armed,'restore');
        out('PASS wheel race');
      };
      run().catch(e=>out('FAIL '+e.message));
    }catch(e){out('FAIL '+String(e))}
    `);
  }
}]});
const assets=result.output;
const get=name=>assets.find(a=>a.fileName===name);
const html=String(get('index.html').source)
  .replace(/<script type="module" crossorigin src="\/?([^"]+)"><\/script>/,(_,n)=>'<script type="module">'+get(n).code.replaceAll('</script','<\\/script')+'</script>')
  .replace(/<link rel="stylesheet" crossorigin href="\/?([^"]+)">/,(_,n)=>'<style>'+get(n).source+'</style>');
writeFileSync('/tmp/rs-wheel-race.html',html);
