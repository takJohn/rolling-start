const assert=require('node:assert/strict');
const ts=require('typescript');
const fs=require('node:fs');
const nav={};
function load(name){
  const api={};
  new Function('exports','require','navigator',ts.transpile(fs.readFileSync('src/'+name+'.ts','utf8'),
    {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}))(api,id=>load(id.slice(2)),nav);
  return api;
}
const {logitechProduct,chooseLogitech,LogitechForce}=load('logitechForce');
const tick=()=>new Promise(r=>setImmediate(r));
function mock(productId){
  const reports=[{reportId:17,items:[{reportSize:8,reportCount:19}]}];
  return Object.assign(new EventTarget(),{
    productId,vendorId:0x046d,collections:[{inputReports:reports,outputReports:reports}],
    log:[],async open(){},async close(){this.closed=true},
    async sendReport(id,data){
      assert.equal(id,17);assert.equal(data.length,19);
      const [destination,index,tag,...p]=data;
      assert.equal(destination,255);
      const fn=tag>>4;
      this.log.push([fn,...p]);
      if(this.drop)return;
      const reply=new Uint8Array(19);
      reply.set([255,index,tag]);
      if(!index){assert.deepEqual(p.slice(0,2),[129,35]);reply[3]=this.noFeature?0:9}
      else{
        assert.equal(index,9);
        if(fn===0)reply[3]=16;
        else if(fn===2){
          assert.deepEqual(p.slice(1,6),[0,0,75,0,0]);
          reply[3]=this.slot??3;
        }else assert.equal(p[0],3);
      }
      const send=()=>this.dispatchEvent(Object.assign(new Event('inputreport'),{reportId:id,data:new DataView(reply.buffer)}));
      if(this.hold){this.resume=send;this.hold=false}else send();
    }
  });
}
(async()=>{
  assert.equal(logitechProduct('Logitech G920 (Vendor: 046d Product: c262)'),0xc262);
  assert.equal(logitechProduct('046D-C26E-G923'),0xc26e);
  for(const id of ['046d-c268','046d-c272','046d-c24f','046d-c266','1234-c262','G920'])assert.equal(logitechProduct(id),undefined);
  let faults=0;
  const create=d=>new LogitechForce(d,()=>faults++);
  for(const pid of [0xc262,0xc26e]){
    const d=mock(pid);
    nav.hid={requestDevice:async({filters})=>{assert.deepEqual(filters,[{vendorId:0x046d,productId:pid}]);return [d]}};
    const f=create(await chooseLogitech(pid));
    await f.init();
    assert.deepEqual(d.log.map(r=>r[0]),[0,0,2]);
    assert.equal(d.log.at(-1)[1],0);
    assert(await f.test());
    assert.deepEqual(d.log.at(-1).slice(0,3),[3,3,2]);
    assert.deepEqual(d.log.at(-2).slice(7,9),[1,236]);
    f.direction=1;f.drive(100,1,60,0,false,0,100,0);await tick();
    assert.deepEqual(d.log.at(-2).slice(7,9),[245,195]);
    d.hold=true;f.drive(200,-1,60,0,false,0,8,0);await tick();
    f.stop();d.resume();await tick();
    assert.deepEqual(d.log.at(-1).slice(0,3),[3,3,1]);
    await f.close();assert(d.closed);assert.deepEqual(d.log.at(-1).slice(0,2),[4,3]);
  }
  const name='Logitech G PRO Racing Wheel';
  for(const pid of [0xc268,0xc272]){
    const id=' (Vendor: 046d Product: '+pid.toString(16)+')';
    assert.equal(logitechProduct(name+id),pid);
    const pro=()=>Object.assign(mock(pid),{productName:name});
    const choose=(...list)=>{
      nav.hid={requestDevice:async()=>list};
      return chooseLogitech(pid);
    };
    for(const bad of ['Logitech RS50','PRO Racing Wheel RS50','G923','']){
      assert.equal(logitechProduct(bad+id),undefined);
      const d=Object.assign(pro(),{productName:bad});
      await assert.rejects(choose(d));await assert.rejects(create(d).init());assert.equal(d.log.length,0);
    }
    await assert.rejects(choose(pro(),pro()));
    await assert.rejects(choose(Object.assign(pro(),{opened:true})));
    const stream=Object.assign(pro(),{collections:[{outputReports:[{reportId:1,items:[{reportCount:63,reportSize:8}]}]}]});
    await assert.rejects(choose(stream));
    const d=pro(),f=create(await choose(stream,d));
    await f.init();assert.equal(stream.log.length,0);
    f.drive(1,1,60,0,false,0,8,0);await tick();
    assert(!d.log.some(r=>r[0]===3));
    assert(await f.test());
    const level=()=>Buffer.from(d.log.at(-2).slice(7,9)).readInt16BE();
    assert.equal(level(),328);
    f.direction=1;
    let now=0;
    async function drive(steer,slip=0,kerb=false,impact=0,texture=0){
      f.drive(now+=200,steer,60,slip,kerb,impact,100,texture);await tick();
      assert.deepEqual(d.log.at(-1).slice(0,3),[3,3,2]);
      assert(Math.abs(level())<=983);return level();
    }
    assert.equal(await drive(1),-983);
    assert.equal(await drive(-1),983);
    assert.equal(await drive(1,1),-295);
    assert.equal(await drive(0),0);
    assert(Math.abs(await drive(0,0,false,0,100))>0);
    assert(Math.abs(await drive(0,0,true,0,100))>45);
    assert(await drive(0,0,false,1,100)>350);
    f.drive(now+30,0,0,0,false,0,3,100);await tick();
    assert.deepEqual(d.log.at(-1).slice(0,3),[3,3,1]);
    d.hold=true;f.drive(now+60,1,60,0,false,0,3,0);await tick();
    const closing=f.close();d.resume();await closing;
    assert.deepEqual(d.log.slice(-2).map(r=>r[0]),[2,4]);assert(d.closed);
    const missing=Object.assign(pro(),{noFeature:true});
    await assert.rejects(create(missing).init());assert.equal(missing.log.length,1);
    const lost=pro(),session=create(lost);await session.init();lost.drop=true;
    assert.equal(await session.test(),false);await session.close();
    assert(!lost.log.some(r=>r[0]===3));assert(lost.closed);
  }
  assert.equal(faults,2);faults=0;
  for(const patch of [{productId:0xc268},{vendorId:0x1209},{collections:[]},{noFeature:true},{slot:0},{slot:17}]){
    const d=Object.assign(mock(0xc262),patch);
    await assert.rejects(create(d).init());assert(!d.log.some(r=>r[0]===3));
  }
  const d=mock(0xc262),f=create(d);await f.init();d.drop=true;
  assert.equal(await f.test(),false);assert.equal(faults,1);await f.close();
  assert(d.closed&&!d.log.some(r=>r[0]===3));
  console.log('Logitech HID++ mock checks passed for G920, G923 Xbox and both G PRO IDs.');
})().catch(e=>{console.error(e);process.exitCode=1});
