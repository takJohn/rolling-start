// Run with node tests/gpro-diagnostic.cjs from game/. No hardware access.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/../src/gproCheck.js','utf8').replaceAll('export function','function')+'\nsetup(root,null,()=>window.lastFailure);';
assert(!/sendReport|sendFeatureReport|receiveFeatureReport|inputreport|fetch\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage|serialNumber/.test(source));
const fields={};
const make=()=>({textContent:'',children:[],replaceChildren(){this.children=[]},append(...x){this.children.push(...x)}});
const document={getElementById:id=>fields[id]??=make(),createElement:make};
let selection=[],opens=0,closes=0;
const hid=new EventTarget();
hid.requestDevice=async({filters})=>{
  assert.deepEqual(JSON.parse(JSON.stringify(filters)),[...[0xc272,0xc268,0xc24f].map(productId=>({vendorId:0x046d,productId})),
    {vendorId:0x0eb7,productId:1},{vendorId:0x0eb7,productId:4}]);
  return selection;
};
const window={isSecureContext:true};window.top=window;
const root={classList:{add(){}},querySelector:s=>document.getElementById(s.split('"')[1])};
let draft,copy;
window.open=(url,target,features)=>{draft=new URL(url);assert.equal(target,'_blank');assert.equal(features,'noopener,noreferrer')};
const run=hid=>vm.runInNewContext(source,{document,window,root,URL,navigator:{hid,getGamepads:()=>[null,{connected:true,id:'private (Vendor: 046d Product: c272)',axes:[0,0],buttons:[{}]}],clipboard:{writeText:async text=>{copy=text}}}});
const report=(reportId,reportCount)=>({reportId,items:[{reportCount,reportSize:8}]});
const wheel=productId=>({vendorId:0x046d,productId,productName:'Logitech PRO Racing Wheel',
  serialNumber:'private',async open(){opens++},async close(){closes++},
  collections:[{usagePage:65280,usage:1,inputReports:[report(18,63)],outputReports:[report(16,6)],
    children:[{usagePage:65280,usage:2,outputReports:[report(1,63)]}]}]});
(async()=>{
  for(const mode of ['missing','frame','insecure','policy','denied']){
    window.top=mode==='frame'?{}:window;
    window.isSecureContext=mode!=='insecure';
    document.featurePolicy={allowsFeature:()=>mode!=='policy'};
    let calls=0;
    const usb=Object.assign(new EventTarget(),{requestDevice:async()=>{calls++;throw new DOMException('private','SecurityError')}});
    window.lastFailure='USB open failed';
    run(mode==='missing'?undefined:usb);
    assert(!fields.scan.disabled);
    await fields.scan.onclick();
    assert.equal(calls,mode==='denied'?1:0);
    assert(!fields.results.hidden&&fields.access.disabled&&!fields.copy.disabled);
    assert.match(fields.summary.textContent,/046d:c272/);
    assert.match(fields.summary.textContent,/USB open failed/);
    assert(!fields.raw.textContent.includes('private'));
    fields.github.onclick();assert.match(draft.searchParams.get('title'),/Browser/);
    await fields.copy.onclick();assert.equal(JSON.parse(copy).motorCommands,0);
    draft=copy=window.lastFailure=undefined;
  }
  run(hid);
  const read=()=>JSON.parse(fields.raw.textContent).interfaces;
  await fields.scan.onclick();assert.match(fields.summary.textContent,/No wheel selected/);
  selection=[wheel(0xc26e)];await fields.scan.onclick();assert(fields.results.hidden);
  for(const pid of [0xc272,0xc268]){
    selection=[wheel(pid),{...wheel(pid),collections:[],async open(){throw Error('blocked')}}];
    await fields.scan.onclick();
    assert(!fields.results.hidden&&!fields.access.disabled);
    assert(!fields.raw.textContent.includes('private'));
    assert(read()[0].streamLayout&&read()[0].hidppLayout&&!read()[1].streamLayout);
    assert.equal(read()[0].access,'Not checked');assert.equal(read()[0].timedLayout,false);
    await fields.access.onclick();
    assert.equal(read()[0].access,'Opened and closed');
    assert.match(read()[1].access,/Open failed/);
  }
  assert(!draft&&!copy);
  fields.github.onclick();
  assert.equal(draft.origin+draft.pathname,'https://github.com/takJohn/rolling-start/issues/new');
  assert.equal(draft.searchParams.get('body'),fields.summary.textContent);
  assert(!draft.href.includes('private')&&!draft.href.includes('collections'));
  await fields.copy.onclick();assert.equal(copy,fields.raw.textContent);
  fields.clear.onclick();assert(!fields.summary.textContent&&fields.github.disabled);
  assert.equal(opens,2);assert.equal(closes,2);
  selection=[{...wheel(0xc272),productName:'Logitech RS50 Base for PlayStation/PC'}];
  await fields.scan.onclick();assert(fields.access.disabled);assert.match(fields.model.textContent,/RS50/);
  selection=[wheel(0xc268)];await fields.scan.onclick();
  const pending=fields.access.onclick();
  hid.dispatchEvent(Object.assign(new Event('disconnect'),{device:selection[0]}));await pending;
  assert(fields.results.hidden);assert.equal(fields.raw.textContent,'');assert.equal(closes,3);
  const g29={...wheel(0xc24f),productName:'G29 Driving Force Racing Wheel',
    collections:[{usagePage:1,usage:4,inputReports:[report(0,12)],children:[
      {usagePage:1,usage:0,outputReports:[report(0,16),report(5,7)]}]}]};
  for(const invalid of [[g29,wheel(0xc272)],[{...g29,vendorId:1}],[{...g29,productId:0xc29b}]]){
    selection=invalid;await fields.scan.onclick();assert(fields.results.hidden);
  }
  selection=[{...g29,productName:''}];await fields.scan.onclick();
  assert(fields.access.disabled);await fields.access.onclick();assert.equal(opens,3);
  selection=[g29,{...g29,opened:true,collections:[]},{...g29,async open(){throw Error('blocked')}}];
  await fields.scan.onclick();
  assert.equal(opens,3);assert.equal(closes,3);assert(!fields.access.disabled);
  assert.match(fields.model.textContent,/G29 detected/);
  assert(fields.summary.textContent.includes('0x00 / 16 B, 0x05 / 7 B'));
  assert.match(fields.summary.textContent,/None visible/);
  assert(!/HID\+\+|Stream|G PRO/.test(fields.summary.textContent));
  const g29Report=JSON.parse(fields.raw.textContent);
  assert.equal(g29Report.schema,'rolling-start-g29-1');assert.equal(g29Report.motorCommands,0);
  assert.deepEqual(read()[0].outputs,[{id:'0x00',payloadBits:128},{id:'0x05',payloadBits:56}]);
  await fields.access.onclick();assert.equal(opens,4);assert.equal(closes,4);
  assert.match(read()[1].access,/Already open/);assert.match(read()[2].access,/Open failed/);
  fields.github.onclick();assert.equal(draft.searchParams.get('title'),'[Wheel] G29 compatibility report');
  assert.equal(draft.searchParams.get('body'),fields.summary.textContent);
  await fields.copy.onclick();assert(!copy.includes('private'));assert.equal(copy,fields.raw.textContent);
  selection=[g29];await fields.scan.onclick();const opening=fields.access.onclick();
  hid.dispatchEvent(Object.assign(new Event('disconnect'),{device:g29}));await opening;
  assert(fields.results.hidden);assert.equal(fields.raw.textContent,'');assert.equal(closes,5);
  const csw=productId=>({...g29,vendorId:0x0eb7,productId,
    productName:'FANATEC ClubSport Wheel Base '+(productId===1?'V2':'V2.5')});
  for(const invalid of [[csw(1),csw(4)],[csw(4),g29],[csw(0x20)],[wheel(1)],[{...g29,vendorId:0x0eb7}]]){
    selection=invalid;await fields.scan.onclick();assert(fields.results.hidden);
  }
  for(const productName of ['',csw(4).productName,'CSL DD','CSW V2 compatibility mode']){
    selection=[{...csw(1),productName}];await fields.scan.onclick();
    assert.match(fields.model.textContent,/unconfirmed/);assert(fields.access.disabled);
    await fields.access.onclick();assert.equal(opens,5);
  }
  for(const [pid,model] of [[1,'ClubSport V2'],[4,'ClubSport V2.5']]){
    const before=opens;
    selection=[csw(pid),{...csw(pid),opened:true,collections:[]}];
    await fields.scan.onclick();assert.equal(opens,before);
    const data=JSON.parse(fields.raw.textContent);
    assert.equal(data.model,model);assert.equal(data.motorCommands,0);
    assert.equal(data.interfaces[0].vendor,'0x0eb7');
    assert.equal(data.interfaces[0].outputs[0].payloadBits,128);
    assert.match(fields.summary.textContent,/USB identity only/);
    assert(!fields.access.disabled);await fields.access.onclick();
    assert.equal(opens,before+1);assert.equal(closes,opens);
    assert.match(read()[1].access,/Already open/);
    fields.github.onclick();assert.equal(draft.searchParams.get('title'),'[Wheel] Fanatec '+model+' compatibility report');
    assert.equal(draft.searchParams.get('body'),fields.summary.textContent);
    await fields.copy.onclick();assert(!copy.includes('private'));
    assert(!/Logitech|G PRO|G29|HID\+\+/.test(copy));
    hid.dispatchEvent(Object.assign(new Event('disconnect'),{device:selection[0]}));
    assert(fields.results.hidden);assert.equal(fields.raw.textContent,'');
  }
  console.log('G PRO, G29 and ClubSport V2 / V2.5 diagnostic checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
