// Publish only the Vite web entry and its assets. Never inline the audio here.
import {readFileSync, copyFileSync, mkdirSync, readdirSync, statSync} from 'node:fs';
import assert from 'node:assert/strict';
const html=readFileSync('dist/index.html','utf8');
const files=readdirSync('dist/assets');
const startup=files.filter(name=>/\.(js|css)$/.test(name));
assert(startup.some(name=>name.endsWith('.js')) && startup.every(name=>html.includes('./assets/'+name)), 'Run a web build first');
assert(startup.reduce((size,f)=>size+statSync('dist/assets/'+f).size,Buffer.byteLength(html))<5_000_000,'Startup budget exceeded');
for(const file of startup)assert(!readFileSync('dist/assets/'+file,'utf8').includes('data:audio/'),'Unexpected inline audio');
assert(!files.some(name=>name.endsWith('.wav')), 'Uncompressed audio');
mkdirSync('../assets',{recursive:true});
for(const name of files)copyFileSync('dist/assets/'+name,'../assets/'+name);
copyFileSync('dist/index.html','../index.html');
console.log('Pages build ready. Review the root index.html and assets before committing.');
