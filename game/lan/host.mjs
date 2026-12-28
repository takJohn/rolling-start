import {lanAddresses,inviteSvg} from './invite.mjs';
import {createServer} from 'node:http';
import {networkInterfaces} from 'node:os';
import {randomInt} from 'node:crypto';
import {readFileSync,readdirSync,createReadStream} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {Room} from './room.mjs';
const port=Number(process.env.PORT||4178);
const base='/'+randomInt(100000,1000000)+'/';
const local=ip=>/^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
const addresses=lanAddresses(networkInterfaces(),local);
const hosts=new Set(['localhost','127.0.0.1',...addresses].map(a=>a+':'+port));
const urls=addresses.map(a=>'http://'+a+':'+port+base);
const invites=new Map(urls.map((url,i)=>['join-'+i+'.svg',inviteSvg(url)]));
const room=new Room(urls);
const root=fileURLToPath(new URL('./game/',import.meta.url));
const html=readFileSync(root+'index.html');
const assets=new Set(readdirSync(root+'assets'));
const types={js:'text/javascript',css:'text/css',mp3:'audio/mpeg',flac:'audio/flac'};
const server=createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('Cache-Control','no-store');
 const reject=status=>{res.writeHead(status);res.end('Use the current address printed by the Rolling Start host.')};
 const host=req.headers.host;
 if(!local(req.socket.remoteAddress)||!hosts.has(host)||!req.url.startsWith(base))return reject(403);
 const path=req.url.slice(base.length);
 if(req.method==='GET'&&invites.has(path)){
  res.setHeader('Content-Type','image/svg+xml');
  return res.end(invites.get(path));
 }
 if(req.method==='GET'&&!path){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html)}
 if(req.method==='GET'&&path.startsWith('assets/')&&assets.has(path.slice(7))){
  res.setHeader('Content-Type',types[path.split('.').pop()]||'application/octet-stream');
  res.setHeader('Cache-Control','private, max-age=86400, immutable');
  return createReadStream(root+path).on('error',()=>res.destroy()).pipe(res);
 }
 if(req.method!=='POST'||path!=='sync'||req.headers.origin!=='http://'+host||req.headers['content-type']!=='application/json')return reject(403);
 let body='';
 try{
  for await(const chunk of req){body+=chunk;if(body.length>2048)return reject(413)}
  const msg=JSON.parse(body);
  if(!msg||typeof msg!=='object')return reject(400);
  const response=room.exchange(msg,performance.now());
  res.setHeader('Content-Type','application/json');
  res.end(JSON.stringify(response));
 }catch{reject(400)}
});
server.on('error',e=>{console.error(e.code==='EADDRINUSE'?'Port in use. Close any previous host or set PORT.':e.message);process.exitCode=1});
server.listen(port,'0.0.0.0',()=>{
 const home='http://127.0.0.1:'+port+base;
 console.log('\nROLLING START   /   LAN RACE\n\n1. Open on this computer: '+home+'\n2. On the same Wi-Fi, scan the QR code on the opening screen or open:\n'+(urls[0]||'Connect to a home Wi-Fi or Ethernet network and restart.')+'\n\nThe first driver to join controls the lobby. Keep this window open. Ctrl+C stops the host.\n');
 setInterval(()=>room.advance(performance.now()),5).unref();
 if(process.argv.includes('--open')){
  const win=process.platform==='win32';
  spawn(win?'explorer.exe':process.platform==='darwin'?'open':'xdg-open',[home],{stdio:'ignore'}).on('error',()=>console.log('Open the local address manually.'));
 }
});
