
'use strict';
// Match complete USB identities. Fanatec compatibility modes can emulate older bases.
const pro={model:'G PRO',schema:'rolling-start-gpro-1',pattern:/\bPRO Racing Wheel\b/i,pro:true};
const profiles=[
  {vendorId:0x046d,productId:0xc272,...pro},
  {vendorId:0x046d,productId:0xc268,...pro},
  {vendorId:0x046d,productId:0xc24f,model:'G29',schema:'rolling-start-g29-1',pattern:/\bG29\b/i},
  ...[1,4].map(productId=>({
    vendorId:0x0eb7,productId,fanatec:true,schema:'rolling-start-clubsport-1',
    model:'ClubSport '+(productId===1?'V2':'V2.5'),
    pattern:productId===1?/\b(?:ClubSport\s*(?:Wheel\s*)?Base|CSW)\s*V2\b(?!\.\d)/i:
      /\b(?:ClubSport\s*(?:Wheel\s*)?Base|CSW)\s*V2\.5\b/i
  }))
];
const profileFor=d=>profiles.find(p=>p.vendorId===d.vendorId&&p.productId===d.productId);
const hex=(n,len=4)=>'0x'+n.toString(16).padStart(len,'0');
function describe(c){
  const reports=[];
  for(const type of ['input','output','feature']){
    for(const r of c[type+'Reports']||[]){
      const bits=r.items.reduce((n,i)=>n+i.reportSize*i.reportCount,0);
      reports.push({type,id:hex(r.reportId,2),payloadBits:bits,bytesWithId:Math.ceil(bits/8)+(r.reportId?1:0)});
    }
  }
  return {usagePage:hex(c.usagePage),usage:hex(c.usage),reports,children:(c.children||[]).map(describe)};
}
function inspect(d){
  if(!profileFor(d))throw Error('Unexpected device');
  const collections=d.collections.map(describe);
  const flatten=c=>c.reports.concat(c.children.flatMap(flatten));
  const reports=collections.flatMap(flatten);
  const identity={name:d.productName||'Unknown',vendor:hex(d.vendorId),product:hex(d.productId)};
  if(!profileFor(d).pro){
    // Record what the browser exposes, including unnumbered and padded reports.
    // The shape alone cannot establish which commands a wheel accepts.
    const outputs=reports.filter(r=>r.type==='output').map(r=>({id:r.id,payloadBits:r.payloadBits}));
    return {...identity,outputs,access:'Not checked',collections};
  }
  const has=(type,id,size)=>reports.some(r=>r.type===type&&r.id===hex(id,2)&&r.payloadBits===(size-1)*8);
  const hidpp=[16,17,18].some((id,i)=>has('output',id,[7,20,64][i]))&&
    [16,17,18].some((id,i)=>has('input',id,[7,20,64][i]));
  const timedLayout=d.collections.some(c=>['inputReports','outputReports'].every(key=>
    c[key]?.some(r=>r.reportId===17&&r.items.reduce((n,i)=>n+i.reportSize*i.reportCount,0)===152)));
  return {...identity,timedLayout,
    hidppLayout:hidpp,streamLayout:has('output',1,64),access:'Not checked',collections};
}
async function checkAccess(device){
  if(!profileFor(device))return 'Skipped';
  if(device.opened)return 'Already open · left unchanged';
  try{await device.open()}catch(e){return 'Open failed · '+e.name}
  try{await device.close();return 'Opened and closed'}catch(e){return 'Close failed · '+e.name}
}
// Browser diagnostics are available even when USB access is not.
export function hidBlocker(){
  if(window.top!==window)return 'Embedded game. Open Rolling Start in its own Chrome tab for USB access.';
  if(!window.isSecureContext)return 'Insecure page. Open the HTTPS game or localhost in desktop Chrome.';
  if(!navigator.hid?.requestDevice)return 'WebHID unavailable. Try desktop Chrome in a standalone tab.';
  const policy=document.permissionsPolicy||document.featurePolicy;
  if(policy?.allowsFeature&&policy.allowsFeature('hid')===false)return 'USB access blocked by browser permissions policy.';
  return '';
}
function environment(lastFailure){
  const ua=navigator.userAgent||'';
  const browser=/Edg\//.test(ua)?'Edge':/Chrome\//.test(ua)?'Chromium family':/Firefox\//.test(ua)?'Firefox':/Safari\//.test(ua)?'Safari':'Other browser';
  let input='Gamepad API unavailable';
  if(navigator.getGamepads){
    try{
      const pads=Array.from(navigator.getGamepads()).filter(p=>p?.connected);
      input=pads.length?'Inputs '+pads.map(p=>{
        // Avoid collecting device names or arbitrary identifying strings.
        const usb=/\b([a-f0-9]{4})(?:[ -]+|\s+Product:\s*)([a-f0-9]{4})\b/i.exec(p.id);
        return (usb?usb[1]+':'+usb[2]:'unknown USB ID')+' ('+p.axes.length+' axes, '+p.buttons.length+' buttons)';
      }).join(', '):'No gamepad visible';
    }catch(e){input='Gamepad access failed · '+e.name}
  }
  return {browser,input,embedded:window.top!==window,secure:!!window.isSecureContext,
    webHID:!!navigator.hid?.requestDevice,blocker:hidBlocker(),lastFailure:lastFailure?.()||undefined};
}
export function setup(root,logo,lastFailure){
  root.classList.add('procheck');
  root.innerHTML=`
    <div class="pc-top"><div class="pc-logo"></div><div><div class="pc-tag">Experimental</div><div class="pc-title">Wheel compatibility</div></div></div>
    <div class="pc-intro">G29 or Fanatec ClubSport V2 / V2.5 in PC mode, or G PRO with G923 compatibility mode off. No motor commands or setting changes.</div>
    <button data-pc="scan" class="wprimary">Run compatibility check</button>
    <button data-pc="browser">Browser report only</button>
    <button data-pc="direct" hidden>Open game in new tab ↗</button>
    <div data-pc="status" role="status" aria-live="polite">Select your Logitech or Fanatec wheel when prompted.</div>
    <div data-pc="results" hidden>
      <div class="pc-title" data-pc="model"></div><dl data-pc="facts"></dl>
      <button data-pc="access">Check open access</button><button data-pc="clear">Clear results</button>
      <div data-pc="advice"></div>
      <div class="pc-tag">Share results · optional</div>
      <div class="pc-intro">GitHub opens a draft with the summary below. GitHub receives it when you open the draft. Only submit if you’re happy to make it public.</div>
      <pre data-pc="summary"></pre>
      <button data-pc="github" class="wprimary">Report results on GitHub ↗</button>
      <button data-pc="copy">Copy report</button><button data-pc="save">Download report</button>
      <div data-pc="feedback" role="status" aria-live="polite"></div>
      <details><summary>Review full JSON for copy or download</summary><pre data-pc="raw"></pre></details>
    </div>`;
  if(logo)root.querySelector('.pc-logo').append(logo.cloneNode(true));
  const el=id=>root.querySelector('[data-pc="'+id+'"]');
  const status=t=>el('status').textContent=t;
  let devices=[],report=null,revision=0;
  const hid=navigator.hid;
  const reset=message=>{
    revision++;devices=[];report=null;
    for(const id of ['summary','feedback'])el(id).textContent='';
    for(const id of ['github','copy','save','access','clear'])el(id).disabled=true;
    el('results').hidden=true;el('raw').textContent='';el('facts').replaceChildren();
    el('model').textContent=el('advice').textContent='';
    el('scan').disabled=el('browser').disabled=false;status(message);
  };
  const blocked=hidBlocker();
  el('direct').hidden=!blocked;
  el('direct').onclick=()=>window.open('https://takjohn.github.io/rolling-start/','_blank','noopener,noreferrer');
  el('browser').hidden=!!blocked;
  if(blocked)el('scan').textContent='Run browser check';
  reset(blocked||'Select your Logitech or Fanatec wheel when prompted.');
  const context=()=>[report.browser,report.embedded?'Embedded':'Standalone',report.secure?'Secure':'Insecure',
    report.webHID?'WebHID API present':'WebHID unavailable',report.input,report.lastFailure].filter(Boolean).join(' · ');
  function fallback(reason){
    reset(reason);
    report={...environment(lastFailure),model:'Browser',schema:'rolling-start-wheel-browser-1',reason,motorCommands:0,interfaces:[]};
    el('model').textContent='Browser report · no USB scan';
    el('advice').textContent='Focus the game and press a wheel button. Run the check again to update the input list.';
    el('summary').textContent=[reason,context(),'No motor test'].join('\n');
    el('raw').textContent=JSON.stringify(report,null,2);
    el('results').hidden=false;
    for(const id of ['github','copy','save','clear'])el(id).disabled=false;
    el('access').hidden=true;
  }
  el('browser').onclick=()=>fallback(hidBlocker()||'Browser check only.');
  function render(){
    el('access').hidden=false;
    const list=report.interfaces;
    const profile=profileFor(devices[0]);
    const rs=profile.pro&&list.some(x=>/rs\s*50/i.test(x.name));
    const named=profile.fanatec?
      list.every(x=>profile.pattern.test(x.name)&&!/(?:compat|\bDD\b|CSL)/i.test(x.name)):
      list.some(x=>profile.pattern.test(x.name));
    const title=profile.fanatec?'Fanatec '+report.model+' USB ID · '+(named?'name matches':'model unconfirmed'):
      rs?'RS50 in compatibility mode':named?'Logitech '+report.model+' detected':report.model+' USB ID · model unconfirmed';
    el('model').textContent=title;
    const fact=(key,value)=>{
      const k=document.createElement('dt'),v=document.createElement('dd');
      k.textContent=key;v.textContent=value;el('facts').append(k,v);
    };
    el('facts').replaceChildren();
    fact('USB product',list[0].name+' · '+list[0].product);
    fact('Visible interfaces',list.length);
    const layout=key=>list.some(x=>x[key])?'Matching layout visible':'No match visible';
    const outputInfo=x=>x.outputs.slice(0,4).map(o=>o.id+' / '+
      (o.payloadBits%8?o.payloadBits+' bits':o.payloadBits/8+' B')).join(', ')+(x.outputs.length>4?' …':'')||'None visible';
    if(!profile.pro){
      list.forEach((x,i)=>fact('USB '+(i+1)+' output ID / payload',outputInfo(x)));
    }else{
      fact('HID++ reports',layout('hidppLayout'));
      fact('Timed feedback layout',layout('timedLayout'));
      fact('64-byte stream output',layout('streamLayout'));
    }
    list.forEach((entry,i)=>fact('Interface '+(i+1)+' access',entry.access));
    el('advice').textContent=rs?'This USB ID is shared. The product name identifies an RS50.':
      profile.fanatec&&!named?'Check native PC mode. This USB ID may be emulated. Access check unavailable.':
      !named?'Model unconfirmed. Access check unavailable.':
      profile.fanatec?'Other bases can emulate a ClubSport. Confirm the model and native PC mode in your report. The optional check only opens and closes interfaces.':
      !profile.pro?'Optional access check opens and closes each available interface. G29 motor feedback remains disabled.':
      'Optional access check opens and closes each interface once. It cannot verify safe torque cutoff.';
    el('raw').textContent=JSON.stringify(report,null,2);
    el('results').hidden=false;
    el('access').disabled=rs||!named||list.some(x=>x.access!=='Not checked');
    for(const id of ['github','copy','save','clear'])el(id).disabled=false;
    const details=list.slice(0,8).map((x,i)=>'USB '+(i+1)+(!profile.pro?' · Output ID / payload '+outputInfo(x):' · HID++ '+(x.hidppLayout?'yes':'—')+' · Timed layout '+(x.timedLayout?'yes':'no')+' · Stream '+(x.streamLayout?'yes':'—'))+' · '+x.access);
    if(profile.fanatec)details.push('USB identity only. Please specify the physical base and mode.');
    if(list.length>8)details.push('Additional interfaces omitted');
    el('summary').textContent=[title+' · '+list[0].vendor+' / '+list[0].product,
      context()+' · '+list.length+' interface(s)',...details,'Layouts only · no motor test'].join('\n');
    el('feedback').textContent='';
  }
  const onDisconnect=e=>{
    if(devices.includes(e.device))reset('Wheel disconnected. Select it again to create a fresh report.');
  };
  hid?.addEventListener('disconnect',onDisconnect);
  el('github').onclick=()=>{
    if(!report)return;
    const url=new URL('https://github.com/takJohn/rolling-start/issues/new');
    url.searchParams.set('title','[Wheel] '+(devices.length&&profileFor(devices[0]).fanatec?'Fanatec ':'')+report.model+' compatibility report');
    url.searchParams.set('body',el('summary').textContent);
    window.open(url.href,'_blank','noopener,noreferrer');
    el('feedback').textContent='Review the draft on GitHub. If no tab opened, allow pop-ups or copy the report.';
  };
  el('copy').onclick=async()=>{
    if(!report)return;
    const rev=revision;
    try{
      await navigator.clipboard.writeText(el('raw').textContent);
      if(rev===revision)el('feedback').textContent='JSON copied.';
    }catch{
      if(rev===revision)el('feedback').textContent='Clipboard unavailable. Download the report or select the JSON below.';
    }
  };
  el('clear').onclick=()=>reset('Results cleared.');
  el('scan').onclick=async()=>{
    const reason=hidBlocker();
    if(reason)return fallback(reason);
    reset('Choose your wheel in the browser prompt.');
    const rev=revision;
    el('scan').disabled=true;
    try{
      const selected=await hid.requestDevice({filters:profiles.map(({vendorId,productId})=>({vendorId,productId}))});
      if(rev!==revision)return;
      if(!selected.length)return fallback('No wheel selected. If the list was empty, check PC mode and disable G923 compatibility on G PRO.');
      const profile=profileFor(selected[0]);
      if(!profile||selected.some(d=>profileFor(d)!==profile))return reset('Unexpected device selection. No interfaces opened.');
      devices=selected;
      report={...environment(lastFailure),model:profile.model,schema:profile.schema,
        motorCommands:0,interfaces:devices.map(inspect)};
      render();status('Scan complete. No interfaces opened. Force feedback remains off in this tool.');
    }catch(e){if(rev===revision)fallback('USB selection failed ('+e.name+'). Check browser permissions.')}
    finally{if(rev===revision)el('scan').disabled=false}
  };
  el('access').onclick=async()=>{
    if(!report||el('access').disabled)return;
    const rev=revision;
    for(const id of ['scan','access','save','copy','github','browser','clear'])el(id).disabled=true;
    status('Checking open access without sending reports…');
    for(let i=0;i<devices.length;i++){
      const result=await checkAccess(devices[i]);
      if(rev!==revision)return;
      report.interfaces[i].access=result;
      if(result.startsWith('Close failed'))break;
    }
    render();el('scan').disabled=el('browser').disabled=false;
    status(report.interfaces.some(x=>x.access.startsWith('Close failed'))?
      'An interface could not be closed. Close this tab before using the wheel.':'Access check complete. Review the results below.');
  };
  el('save').onclick=()=>{
    if(!report)return;
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([el('raw').textContent],{type:'application/json'}));
    a.download='Rolling-Start-'+report.model.replace(' ','-')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
  };
  return ()=>{revision++;hid?.removeEventListener('disconnect',onDisconnect);devices=[];report=null};
}
