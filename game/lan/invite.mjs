import QRCode from './vendor/qr.cjs';

// Prefer physical network interfaces over VPNs and container bridges.
export function lanAddresses(interfaces,local){
 return [...new Set(Object.entries(interfaces)
  .sort(([a],[b])=>priority(a)-priority(b))
  .flatMap(([,entries])=>entries.filter(x=>x.family==='IPv4'&&!x.internal&&local(x.address)).map(x=>x.address)))];
}
function priority(name){
 return /^(en\d|eth|wl|wi-fi|ethernet)/i.test(name)?0:/tun|vpn|bridge|docker|virtual|vmnet|veth|tailscale/i.test(name)?2:1;
}
export function inviteSvg(url){
 const qr=new QRCode(0,0); // auto size, medium error correction
 qr.addData(url);
 qr.make();
 const n=qr.getModuleCount(),size=n+8;
 let path='';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))path+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+size+' '+size+'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="'+path+'"/></svg>';
}
