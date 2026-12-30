// Build an isolated browser fixture. The only USB service in this test is a fake.
import {build} from 'esbuild';
import {writeFileSync} from 'node:fs';
const result=await build({stdin:{resolveDir:process.cwd(),contents:`
import {Wheel} from './src/wheel.ts';
const assert=(x,label)=>{if(!x)throw Error(label)};
async function test(){
  let pads=[],requests=0;
  const hid=Object.assign(new EventTarget(),{requestDevice:async()=>{requests++;throw new DOMException('denied','SecurityError')}});
  Object.defineProperty(navigator,'hid',{value:hid});
  Object.defineProperty(navigator,'getGamepads',{value:()=>pads});
  const storage=new Map();
  Object.defineProperty(window,'localStorage',{value:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v)}});
  const w=new Wheel();
  document.body.append(w.panel);
  const $=s=>document.querySelector(s);
  const click=text=>Array.from(document.querySelectorAll('button')).find(b=>b.textContent===text).click();
  const poll=()=>w.poll(pads,true);
  const pad={connected:true,index:0,axes:[0,0],buttons:[],id:'Generic controller',mapping:''};
  const pro={...pad,id:'Logitech PRO Racing Wheel (Vendor: 046d Product: c272)',index:2,axes:[0,0,0]};
  poll();w.show(true);
  assert(!w.selected,'empty boot');
  if(window!==window.top){
    click('Force');click('Run browser check');
    assert(!requests&&$('[data-pc=summary]').textContent.includes('Embedded'),'embedded fallback');
    assert(!$('[data-pc=github]').disabled&&!$('[data-pc=copy]').disabled,'report sharing');
    parent.document.body.dataset.frame='PASS';parent.document.title='PASS wheel and iframe';return;
  }
  pads=[pad];poll();assert(w.selected===pad,'controller');
  pads=[pad,null,pro];window.dispatchEvent(new Event('gamepadconnected'));poll();
  assert(w.selected===pro&&$('#wdevice').value==='2','prefer new wheel');
  pads=[pad];poll();assert(w.selected===pad,'restore pad');
  pads=[pad,null,pro];poll();assert(w.selected===pro,'poll without event');
  $('#wdevice').value='0';$('#wdevice').dispatchEvent(new Event('change'));
  pads=[pad];poll();pads=[pad,null,pro];poll();assert(w.selected===pad,'manual selection');
  pads=[];poll();click('Force');pads=[null,null,pro];poll();
  assert(w.selected===pro&&w.tab===3,'hotplug on Force');
  click('Run compatibility check');await Promise.resolve();await Promise.resolve();
  assert(requests===1&&$('[data-pc=summary]').textContent.includes('SecurityError'),'denied USB report');
  click('Setup');
  for(const axes of [[0,0,0],[-1,0,0],[1,0,0],[0,1,0],[0,0,1]]){
    pro.axes=axes;poll();$('#wbody button').click();
  }
  assert(w.active,'calibration');
  click('Force');click('Connect Logitech');
  for(let i=0;i<8;i++)await Promise.resolve();
  assert($('#wstatus').textContent.includes('SecurityError'),'pairing failure');
  click('Browser report only');
  assert($('[data-pc=summary]').textContent.includes('USB selection'),'failure included');
  pads=[];poll();assert(!w.active&&!w.armed,'disconnect');
  pads=[null,null,pro];click('Setup');click('Refresh devices');
  assert(w.active&&!w.armed,'restore without arming');
  document.body.dataset.wheel='PASS';
  const frame=document.createElement('iframe');
  frame.srcdoc='<!doctype html><body>'+document.querySelector('script').outerHTML;
  document.body.append(frame);
}
test().catch(e=>{(window===window.top?document:parent.document).body.dataset.fail=String(e)});
`},bundle:true,write:false});
const output=process.argv[2]||'/tmp/rs-wheel-hotplug.html';
writeFileSync(output,'<!doctype html><body><script>'+result.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>');
