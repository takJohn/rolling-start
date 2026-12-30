// Layered vector scenery. No image downloads, scene textures or animation loop.
const repeat=(n:number,draw:(i:number)=>string)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const path=(d:string,fill:string)=>`<path d="${d}" fill="${fill}"/>`;
const line=(d:string,color:string,w:number)=>`<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
const group=(x:number,y:number,s:number,body:string)=>`<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`;
const disc=(x:number,y:number,r:number,fill:string)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`;
const gradient=(name:string,...colors:string[])=>`<linearGradient id="pc-${name}" x2="0" y2="1">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const ivory='#fff4ce';
function sun(x:number,y:number,r:number){
 return disc(x,y,r*3,'url(#pc-light)')+disc(x,y,r,ivory);
}
function clouds(color:string){
 const plume=path('M0 0Q24 -15 73 -16Q92 -42 120 -32C142 -78 222 -88 238 -40Q273 -46 282 -21L434 -4 257 -1 293 7 78 6 131 0Z',color);
 return '<g class="poster-clouds">'+group(-133,205,1.36,plume)+group(340,126,.62,plume)+group(843,242,1.1,plume)+group(1355,158,.84,plume)+'</g>';
}
function water(top:string,base:string,shine:string,x:number,{reflections='',animate=true}={}){
 return gradient('water',top,base)+path('M0 550H1600V900H0Z','url(#pc-water)')+
   line(repeat(95,i=>`M${(i*i*41+53*i)%1600} ${554+i*29%310}h${12+i*19%90}`),'#ffffff32',3)+
   reflections+
   (animate ? '<g class="poster-glitter">' : '<g opacity=".55">')+line(repeat(46,i=>`M${x-60+(i*77%103)-i} ${555+i*6}h${9+i*23%88}`),shine,4)+'</g>';
}
function gulls(x:number,y:number,color:string){
 return '<g class="poster-flight">'+repeat(4,i=>group(x+67*i,y+[0,-38,-24,16][i],.55+.13*i,
 path('M-43 -13Q-16 -15 0 0Q17 -16 43 -14Q15 -8 0 7Q-13 -7 -43 -13',color)))+'</g>';
}
function park(){
 const wheel=group(1320,320,1,
  line('M-122 245L0 0 122 245','#084f84',26)+line('M-122 245L0 0 122 245','#fff5dd',8)+
  '<g class="poster-wheel"><g fill="none" stroke="#fffadd"><circle r="199" stroke-width="11"/><circle r="179" stroke-width="4"/><circle r="74" stroke-width="5"/></g>'+
  repeat(20,i=>`<g transform="rotate(${18*i})">${line('M-30 -195L0 0 30 -195M-30 -195L0 -178 30 -195','#fffbe3',2)}
  <rect x="-17" y="-215" width="34" height="29" rx="10" fill="${['#fc3842','#ffc420','#1665c9','#fb6374'][i%4]}"/><rect x="-12" y="-210" width="24" height="10" rx="4" fill="#173d75"/></g>`)+disc(0,0,35,'#fffbed')+disc(0,0,26,'#ff5c28')+disc(0,0,16,'#ffd737')+'</g>');
 const rail='M-20 362C125 61 233 70 355 328S590 548 760 387S948 345 1110 466S1455 474 1640 229';
 const supports=repeat(12,i=>group(6+i*42,550,1,line(`M0 0V-${[239,307,358,389,407,408,389,349,283,192,123,78][i]}`,'#216da0',8)+line('M0 0L42 -70M42 0L0 -70','#216da0',4)));
 return clouds('#ffffffbc')+gulls(460,161,'white')+
  path('M0 386Q244 283 566 431T1033 413T1600 389V580H0Z','#52c5cc')+
  wheel+supports+repeat(22,i=>group(495+i*54,551,.9,disc(0,-28,30+i*7%25,'#118895')+disc(-9,-44,21,'#47be93')))+
  line(rail,'#123881',27)+line(rail,'#ff334b',19)+line(rail,'#fff8b9',5)+
  water('#0bdcde','#0050a9','#f6ffddba',1320,{animate:false})+line('M0 550H1600','#194f86',20)+line('M0 539H1600','#ffe191',6)+
  group(224,625,1, path('M-269 72A269 269 0 0 1 269 72Z','#113e7d')+path('M-248 72A248 248 0 0 1 248 72Z','#22b4dd')+
  path('M-219 72A219 219 0 0 1 219 72Z','#09568b')+line('M-252 72A252 252 0 0 1 252 72','#fffed7',5)+
  path('M-182 3Q-161 -34 -54 -56L-64 -116Q-21 -109 1 -58L118 -20 177 -85 161 -15 182 21 118 0 1 14 -50 48 -39 14 -144 17 -113 4Z','#81f6ff')+
  path('M-182 3Q-121 -5 42 -5L-38 14 -144 17 -113 4Z','white')+disc(-120,-20,5,'#062f61')+line('M-78 -33l-7 20M-65 -33l-7 20M-52 -33l-7 20','#075084',4));
}
function fort(){
 const tower=path('M0 240V0H17V15H36V0H54V15H72V0H90V240Z','#4b4960')+
  path('M0 240V0H17V15H36V0H54V240Z','#ffbc72')+path('M0 24H90L54 48 0 35Z','#b05e51')+
  line('M17 60v25M37 60v25M17 121v26M37 121v26M71 63v25M71 126v25','#28324a',7)+line('M4 95h19M39 107h12M8 163h32','#c07856',6);
 const pine=path('M0 0L-28 77 -14 70 -45 125 -22 118 -65 196 -8 177 -8 222H8V177L64 196 23 118 44 125 14 70 28 77Z','#073448');
 return sun(1192,234,94)+clouds('#fff3d766')+
 path('M0 490L418 256 595 374 947 145 990 162 1032 132 1135 259 1304 316 1453 194 1600 307V600H0Z','#708eac')+
 path('M597 380L947 145 990 162 1032 132 1135 259 1031 185 1006 216 953 187 892 272 899 215 772 319 788 279Z','#fff6db')+
 path('M0 325L450 492 721 387 973 447 1277 301 1310 312 1600 219V563H0Z','#407985')+
 path('M0 414L430 510 947 553 1371 390 1600 407V568H0Z','#235668')+
 water('#80dbcf','#114577','#ffdb90',1147)+
 group(109,230,1,path('M0 225V89H380V225Z','#a26151')+group(112,-96,1.42,tower)+tower+group(253,13,.92,tower)+line('M112 -96v-87','#182e44',5)+path('M114 -182q31 -13 57 3t58 0l-20 18 20 14q-33 7 -60 -6t-55 0Z','#e33426'))+
 path('M0 386L128 399 218 373 397 409 494 477 588 505 649 586 364 619 0 681Z','#245155')+
 path('M0 386L128 399 218 373 397 409 494 477 321 438 224 463 74 444 0 476Z','#9cbb53')+
 repeat(8,i=>group(623+i*125,438,1,path('M0 177V0H126V177H115V92A52 52 0 0 0 11 92V177Z','#343b58')+line('M10 169V92A52 52 0 0 1 114 92','#ffba70',6)))+
 line('M623 438H1600','#ffd68f',9)+path('M0 562L385 729 562 900H0Z M1600 420L1340 610 1030 900H1600Z','#073448')+
 repeat(18,i=>group(i%2?1614-i*14:-33+i*21, i%2?285+i*20:410+i*13,1.25+(i%5)*.12,pine))+
 group(610,135,1.15,path('M-87 -20Q-40 -23 0 0Q41 -27 101 -24L57 -10 20 5 6 8 14 20 -12 19 -6 9 -49 -5Z','#153451'));
}
function canyon(){
 const mesa=path('M-152 460L-48 306 -21 256 0 0 59 -6 68 19 156 15 173 217 199 243 215 321 323 460Z','#8d3044')+
 path('M-152 460L-48 306 -21 256 0 0 59 -6 48 139 63 175 28 268 -49 351Z','#ff8742')+
 path('M0 0L59 -6 68 19 156 15 160 60 86 63 90 131 75 111 65 36 16 40 -12 132Z','#ffbd5c')+
 path('M91 94L158 82 169 160 142 172 136 211 124 138 93 132 71 245Z','#b84239')+
 path('M-18 206L56 194 40 222 -19 236Z M-50 304L58 251 29 291 -84 360Z','#d94628')+
 path('M162 174L173 217 199 243 215 321 323 460 178 409 92 327 146 315Z','#632444');
 const cactus=path('M-9 0V-82Q-51 -83 -51 -113V-161Q-51 -173 -36 -168V-118Q-36 -101 -9 -102V-221Q2 -239 12 -221V-133Q39 -133 39 -153V-194Q49 -206 56 -194V-150Q56 -114 12 -110V0Z','#381a37');
 return sun(1198,253,144)+clouds('#ffe2a25c')+
 path('M0 420L390 360 480 202 560 202 570 281 675 282 728 404 973 377 1002 311 1176 313 1270 417 1600 235V730H0Z','#e86742')+
 group(1130,346,.57,mesa)+group(1340,169,1.17,mesa)+group(1548,66,1.6,mesa)+group(45,128,1.26,mesa)+group(336,312,.61,mesa)+
 path('M0 450L330 512 650 571 947 552 1340 496 1600 501V900H0Z','#bb4342')+
 path('M0 527L600 625 891 576 1255 616 1457 521 1600 550V900H0Z','#782946')+
 path('M850 576L614 637 933 646 445 900H1224L1020 633 734 630Z','#ffb351')+
 repeat(12,i=>group(i*140-32,474,1,line('M0 83L70 0 140 83M0 0V83H141M70 0V83','#481d39',9)+(i%3===1?line('M0 81L-39 450M35 81L76 450M0 90L43 181H-9L58 305H-17L44 182M-17 305L76 450M58 305L-39 450','#481d39',12):'')))+
 line('M0 470H1600','#341c36',18)+line('M0 462H1600','#ffd492',5)+
 '<g class="poster-dust">'+path('M-200 582Q350 644 695 546L476 606 1271 605 385 648Z','#ffb25266')+'</g>'+
 path('M0 580L235 653 333 646 550 900H0Z M1600 566L1430 632 1265 651 1136 900H1600Z','#381a37')+
 group(154,669,1.3,cactus)+group(265,677,.6,cactus)+group(1470,664,.87,cactus);
}
function coast(){
 const palm=line('M0 498Q0 90 60 0','#093451',19)+repeat(8,i=>`<g transform="translate(60 0) rotate(${[-81,-46,-12,30,69,106,152,194][i]})">${path('M0 0Q103 -61 188 67L132 28 124 33 108 15 104 25 75 7 69 15 43 2 40 9 0 12Z','#084458')}</g>`);
 const yacht=path('M-60 0H61L36 14H-45Z','#0a4460')+path('M-43 -7L0 -137V-7Z','#fff9d9')+path('M7 -108Q44 -64 50 -7H7Z','#ffb54c');
 return sun(1050,317,106)+clouds('#fffbd793')+gulls(350,151,'white')+
 path('M0 133L194 237 323 227 596 410 855 455 1062 457 1365 344 1600 287V560H0Z','#968da5')+
 path('M0 223L252 282 482 405 707 557H0Z M928 554L1188 464 1449 449 1600 341V566Z','#39798c')+
 water('#29e2cf','#00578d','#ffecb2',1047)+
 '<g clip-path="url(#pc-village)"><clipPath id="pc-village"><path d="M0 0H600V610L0 520Z"/></clipPath>'+repeat(26,i=>{
  const row=Math.floor(i/7),col=i%7;
  if(row+col*.54>4.25)return "";
  return group(26+col*76-row*32,206+col*44+row*79-(i*13%33),.88,
  path('M0 0H96V175H0Z',['#fff3ca','#f88454','#ffbf61','#fee1af'][i%4])+
  path('M71 0H98V171H71Z','#ba5860')+path('M-8 0L27 -31 82 -31 107 0Z','#c04231')+
  line('M-8 0H106','#ffdd82',6)+line('M14 14v24M34 14v24M54 14v24M14 59v24M34 59v24M54 59v24','#235b6e',10)+line('M5 43H64','#fff9df',6));
 })+
 '</g>'+path('M0 395L204 478 355 546 529 587 622 617 509 645 391 659 550 728 260 832 0 751Z M1088 560L1195 502 1319 463 1470 472 1600 388V608L1293 586Z','#205269')+
 path('M1088 560L1195 502 1319 463 1470 472 1600 388 1450 505 1319 492Z','#8fa747')+
 group(1324,252,1,path('M-52 229L-31 0H31L52 229Z','#fff7d2')+path('M-46 161L-39 87H39L46 161Z M-31 17V-47L0 -74 31 -47V17Z','#e73c31')+
 path('M12 0H31L52 229H16Z','#45346550')+line('M-29 -26H29','#fff593',24)+line('M-52 0H52M-46 -45H46M0 -74V-94','#173554',8)+line('M-8 47v19M-8 192v23','#173554',12))+
 group(1062,636,.83,yacht)+group(630,684,.54,yacht)+group(1,248,1.21,palm)+group(1541,355,.93,palm)+path('M0 600Q220 625 570 900H0Z M1600 652L1150 900H1600Z','#093451');
}
function city(){
 const sunX=350;
 const neon=['#fa53ad','#68dfff','#ffac5f','#939aff'];
 const skyline=repeat(26,i=>{
  const h=92+(i*79%173)+(i<6?112:0),col=neon[i%4];
  return group(i*65-12,550-h,1,path(`M0 0H70V${h}H0Z`,i%2?'#252160':'#101844')+
   line(`M0 ${h}V0H68`,col,4)+line(repeat(Math.floor(h/13)-1,j=>`M9 ${j*13+13}h${j%3?41:22}`),col,3));
 });
 const tower=group(1293,74,1,line('M0 0V155L-26 265Q-37 379 -127 469M0 155L26 265Q37 379 127 469M-66 383H66','#fa3448',14)+
 line('M0 0V155M-25 265L37 319 -55 367 93 429M25 265L-37 319 55 367 -93 429M-23 245L19 206 -10 185','#ff9948',5)+
 line('M0 37V64M0 87V109M-19 162H19M-48 268H48','#fff1ce',14)+line('M-47 284H47','#ff3a3c',13)+disc(0,0,8,'white'));
 return sun(sunX,194,92)+line(repeat(62,i=>`M${i*79%1600} ${i*i*13%243}h3`),'#fffaddaa',3)+
 path('M0 307L183 261 288 371 544 206 884 391 1211 251 1600 376V563H0Z','#542d87')+
 skyline+tower+
 group(193,139,1,path('M0 400V32L60 -30 124 14V400Z','#0a1c50')+line('M0 395V32L60 -30V400M60 -30L124 14V400M0 32L124 165 0 307 124 398M124 14L0 148 124 294 0 396','#53f7ff',5))+
 water('#372e91','#050932','#ffe5a6',sunX,{reflections:repeat(17,i=>group(i*98,558,1,line(repeat(14,j=>`M${j*19%41} ${j*11}h${58-j*3}`),neon[i%4]+'ae',6)))})+
 line('M0 521H1600','#081440',37)+line('M0 534H1600','#35e8ff',5)+
 '<g class="poster-rail">'+repeat(5,i=>group(i*137-170,451,1,path(i===4?'M0 0H93Q108 0 138 36L128 47H0Z':'M0 0H134V47H0Z','#daedff')+line('M4 16H104','#182353',17)+line('M0 35H131','#ff3388',6)))+'</g>';
}

const scenes:Record<string,[string,string,string,()=>string]>={
 'bluewater':['#0068e0','#10d2fa','#fffec2',park],cairn:['#0e5494','#75cfec','#ffce8d',fort],
 redrock:['#a22b48','#fb5532','#ffc358',canyon],coast:['#0669b9','#79ddef','#ffce78',coast],
 harbour:['#050d39','#4735a6','#ff6288',city]
};
export function poster(id:string){
 const [sky,mid,horizon,scene]=scenes[id];
 return `<svg class="poster-view" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
 <defs>${gradient('sky',sky,mid,horizon)}
 <radialGradient id="pc-light"><stop stop-color="#fff39b" stop-opacity=".85"/><stop offset="1" stop-color="#ffbb48" stop-opacity="0"/></radialGradient></defs>
 <rect width="1600" height="574" fill="url(#pc-sky)"/><rect y="573" width="1600" height="327" fill="#172444"/>
 ${scene()}</svg>`;
}
