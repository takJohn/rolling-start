// Exercise the transmission handoff without a WebGL driver.
const assert=require('node:assert/strict');
const fs=require('node:fs'),ts=require('typescript'),THREE=require('three');
const src=fs.readFileSync('src/main.ts','utf8');
const methods=src.slice(src.indexOf('private readonly prepared ='),src.indexOf('private loadCircuit('));
const frames=[],uploads=[],compiled=[],maps=[];
let time=0;
const code=ts.transpileModule('class Grid {'+methods+'}',{
  compilerOptions:{target:ts.ScriptTarget.ES2022}
}).outputText;
const Grid=new Function('THREE','performance','requestAnimationFrame',code+';return Grid')(
  THREE,{now:()=>time++},fn=>frames.push(fn));
const track={coast:true}, texture=new THREE.Texture();
let chunks=0;
const grid=Object.assign(new Grid(),{
  track,front:{confirmingGear:true},hud:{prepareMinimap:t=>maps.push(t)},
  audio:{prepareBayAudio:()=>++chunks>=3},
  renderer:{compile(){
    compiled.push(grid.track);
    return new Set([{map:texture},{map:texture},{map:Object.create(THREE.VideoTexture.prototype)},{}]);
  },initTexture:t=>uploads.push(t)}
});
grid.prepareGrid();
grid.track={};
frames.shift()();
assert.equal(compiled.length,0);
grid.track=track;
grid.prepareGrid();
frames.shift()();
frames.shift()();
grid.front.confirmingGear=false;
frames.shift()();
assert.equal(frames.length,0);
assert.equal(uploads.length,0);
grid.front.confirmingGear=true;
grid.prepareGrid();
while(frames.length)frames.shift()();
assert.deepEqual(uploads,[texture]);
assert.equal(chunks,3);
grid.prepareGrid();
assert.equal(frames.length,0);
assert.equal(maps.length,4); // HUD owns its own mirror-aware cache.
console.log('Grid warmup cancellation, retry and deduplication passed');
