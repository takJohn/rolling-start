// Publish only the Vite web entry and its assets. Never inline the audio here.
import {readFileSync, writeFileSync, copyFileSync, mkdirSync, readdirSync, statSync} from 'node:fs';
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
// Keep the standalone build self-contained. Pages also serves fallback icons.
const icon=html.match(/<link rel="icon" href="data:image\/svg\+xml,([^"]+)"\s*\/>/);
assert(icon, 'Expected the embedded game favicon');
for(const name of ['favicon.ico','apple-touch-icon.png'])assert(statSync('../'+name).size>0);
writeFileSync('../favicon.svg',decodeURIComponent(icon[1])+'\n');
writeFileSync('../index.html',html.replace(icon[0],[
  '<link rel="icon" href="./favicon.ico" sizes="16x16 32x32 48x48" />',
  '<link rel="icon" type="image/svg+xml" sizes="any" href="./favicon.svg" />',
  '<link rel="apple-touch-icon" sizes="180x180" href="./apple-touch-icon.png" />'
].join('\n    ')));
console.log('Pages build ready. Review the root index.html and assets before committing.');
