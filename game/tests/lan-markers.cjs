// Use real Three.js projections and a recording canvas without a GPU.
const assert=require('node:assert/strict');
const ts=require('typescript');
const THREE=require('three');
const {compileFunction}=require('node:vm');
const out={};
compileFunction(ts.transpileModule(require('node:fs').readFileSync('src/lanMarkers.ts','utf8'),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
}).outputText,['exports','require'])(out,require);
function canvas(width,height){
 const labels=[];
 const surface={width,height,labels,glyphs:[]};
 const ctx=new Proxy({canvas:surface,clip:p=>surface.glyphs.push(p.path),fillText:s=>labels.push(s)},{get:(o,k)=>o[k]??(()=>{})});
 surface.getContext=()=>ctx;
 return surface;
}
global.Path2D=class {constructor(path){assert.match(path,/^M/);this.path=path}};
global.document={createElement:()=>canvas(0,0)};
const markers=new out.LanMarkers(),scene=new THREE.Scene();
const drivers=[7,3,0,2,6,5,1,4].map(paint=>({paint,retired:false}));
const cars=Array.from({length:39},()=>({visual:{root:new THREE.Group()},crash:{height:0}}));
assert.equal(new Set(out.accents).size,8);
const digits=new Map();
for(const local of drivers.keys()){
 markers.load(scene,cars,drivers,local);
 assert.equal(scene.children.length,7);
 assert.equal(markers.localColor,out.accents[drivers[local].paint]);
 for(const t of markers.tags){
  assert.notEqual(t.field,local);
  assert.equal(t.car,cars[(t.field||local)-1]);
  const paint=drivers[t.field].paint;
  assert.equal(t.label,'P'+(paint+1));
  assert.equal(t.color,out.accents[paint]);
  const {glyphs,width,height}=t.sprite.material.map.image;
  assert.equal(width/height,t.aspect);
  assert.equal(glyphs.length,4);
  assert.deepEqual(glyphs.slice(0,2),glyphs.slice(2));
  if(digits.has(paint))assert.equal(glyphs[1],digits.get(paint));
  digits.set(paint,glyphs[1]);
  assert(t.sprite.material.depthTest&&!t.sprite.material.depthWrite);
 }
}
for(const [w,h] of [[844,390],[1920,1080]]){
 const camera=new THREE.PerspectiveCamera(60,w/h,.1,1500);
 camera.position.y=1.94;camera.updateMatrixWorld();
 markers.tags.forEach((t,i)=>t.car.visual.root.position.set(0,0,-10-i));
 markers.update(camera,h);
 const visible=markers.tags.filter(t=>t.sprite.visible);
 assert.equal(visible.length,2);
 assert(visible[0].y+visible[0].height<=visible[1].y);
 const first=markers.tags[0];
 for(const z of [3,-101]){
  first.car.visual.root.position.z=z;markers.update(camera,h);assert(!first.sprite.visible);
 }
 first.car.visual.root.position.z=-10;
 for(const height of [264,332])for(const [x,y] of [[210,height/2],[27,27],[393,height-27]]){
  const map=canvas(420,height);
  markers.drawMap(map.getContext(),.1,x,y,x,y,70,55);
  assert.deepEqual(map.labels,markers.tags.map(t=>t.label));
  for(const t of markers.tags){
   assert(Math.abs(t.mapX-x)>=45||Math.abs(t.mapY-y)>=39);
   for(const u of markers.tags)if(t!==u)assert(Math.abs(t.mapX-u.mapX)>=50||Math.abs(t.mapY-u.mapY)>=39);
  }
 }
}
drivers[0].retired=true;
markers.sync(drivers,[1,0,2,3,4,5,6,7],[115,null,null,null,null,null,null,null]);
assert.deepEqual(markers.tags.filter(t=>t.active).map(t=>t.field),[2,3,4,5,6]);
markers.reset();assert.equal(scene.children.length,0);
console.log('LAN IDs, host swap, projection, crowded map, retirement, finish and cleanup passed.');

assert.equal(new Set(digits.values()).size,8);
