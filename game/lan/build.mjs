import {build} from 'esbuild';
import {build as web} from 'vite';
import {mkdir,copyFile} from 'node:fs/promises';
const out='RollingStart-LAN';
await mkdir(out,{recursive:true});
await build({entryPoints:[process.argv[2]||'lan/host.mjs'],platform:'node',format:'esm',target:'node20',outfile:process.argv[2]?'lan/.test-bundle.mjs':out+'/host.mjs',bundle:true,minify:true,plugins:[{
 name:'road-only',setup(b){
  b.onResolve({filter:/^\.\/(courseProps|fort|canyon|riviera|harbourScene|landscape|textures|sceneryBounds)$/},a=>({path:a.path,namespace:'graphics'}));
  b.onLoad({filter:/.*/,namespace:'graphics'},()=>({contents:'module.exports={}',loader:'js'}));
 }
}]});
if(process.argv[2])process.exit(0);
await web({mode:'lan',define:{__LAN__:'true'},build:{outDir:out+'/game',emptyOutDir:true},publicDir:false});
for(const name of ['Start LAN.command','Start LAN.cmd','README.txt'])await copyFile('lan/'+name,out+'/'+name);

await copyFile('LICENSE',out+'/LICENSE');
await copyFile('lan/QR-LICENSE.txt',out+'/QR-LICENSE.txt');
