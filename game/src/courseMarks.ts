// Vector title cards. Keep the same ink and white keylines as the cabinet
// wordmark, but give each location a silhouette and its own lettering.
export const paints:Record<string,[string,string,string]>={
  'bluewater':['#58dbff','#0865d7','#032556'],
  cairn:['#ffbe45','#b65b14','#291326'],
  redrock:['#ff3038','#b40622','#230e20'],
  coast:['#42ffe1','#009992','#023056'],
  harbour:['#ff54af','#8032df','#120d45']
};

const star=(x:number,y:number,r:number)=>`<path transform="translate(${x} ${y}) scale(${r})" fill="#fff" d="M0-1 .14-.16 1 0 .14.16 0 1-.14.16-1 0-.14-.16Z"/>`;
const repeats=(n:number,draw:(i:number)=>string)=>Array.from({length:n},(_,i)=>draw(i)).join('');
function type(label:string,x:number,y:number,size:number,width:number,fill:string,font='Impact, Arial Black, sans-serif',spacing=0){
  return `<text x="${x}" y="${y}" font-family="${font}" font-size="${size}" font-weight="900" letter-spacing="${spacing}" textLength="${width}" lengthAdjust="spacingAndGlyphs" fill="${fill}" stroke="url(#markInk)" stroke-width="10" paint-order="stroke" stroke-linejoin="round">${label}</text>`;
}
// Fixed outlines keep the last letters inside the badge even in WebKit
// SVG textures, where textLength may be ignored.
const serif:Record<string,[number,string]>={
  ' ':[18,''],
  F:[54,'M0 0H54V21H47L42 9H24V31H34L37 24H43V47H37L34 40H24V61L35 64V70H0V64L7 61V9L0 6Z'],
  O:[64,'M32 0C75 0 75 70 32 70S-11 0 32 0ZM32 8C14 8 14 62 32 62S50 8 32 8Z'],
  R:[66,'M0 0H33C66 0 69 30 46 37L60 61L66 64V70H44L29 41H24V61L31 64V70H0V64L7 61V9L0 6ZM24 9V33H29C47 33 47 9 30 9Z'],
  T:[60,'M0 0H60V22H53L48 9H39V61L48 64V70H12V64L21 61V9H12L7 22H0Z'],
  C:[58,'M57 4V24H50L44 10C11 -4 10 74 44 60L51 45H58L56 65C-17 94 -19 -21 57 4Z'],
  A:[68,'M0 70V64L6 61L29 0H41L63 61L68 64V70H36V64L43 61L39 49H21L17 61L24 64V70ZM24 40H36L30 21Z'],
  I:[33,'M0 0H33V6L25 9V61L33 64V70H0V64L8 61V9L0 6Z'],
  N:[67,'M0 0H24L49 40V9L41 6V0H67V6L60 9V70H48L18 23V61L26 64V70H0V64L7 61V9L0 6Z'],
  B:[60,'M0 0H34C63 0 66 25 46 32C69 36 65 70 35 70H0V64L7 61V9L0 6ZM24 8V29H29C44 29 44 8 30 8ZM24 37V62H30C47 62 47 37 30 37Z'],
  Y:[66,'M0 0H33V6L26 9L38 31L49 9L42 6V0H66V6L60 9L44 40V61L53 64V70H17V64L26 61V40L7 9L0 6Z'],
  r:[42,'M0 23L21 19V29C29 14 46 16 41 33L32 36L27 30L22 35V62L31 64V70H0V64L6 62V30L0 28Z'],
  e:[46,'M46 46H17Q19 70 42 55L46 60C27 84 0 68 0 46C0 12 47 7 46 46ZM17 39H30C30 21 17 21 17 39Z'],
  s:[41,'M39 22V35H33C24 15 5 31 21 36C59 45 40 81 1 68V53H7C16 74 38 58 21 53C-14 46 -2 11 39 22Z'],
  c:[45,'M43 23V36H35L29 27C12 23 11 77 41 55L45 60C25 84 0 67 0 46C0 27 18 12 43 23Z'],
  n:[56,'M0 23L21 19V26Q48 8 50 35V62L56 64V70H29V64L34 62V37Q34 24 22 33V62L27 64V70H0V64L6 62V30L0 28Z'],
  t:[36,'M0 22L9 19L16 6H23V20H35V29H23V55Q23 65 34 59L36 65Q7 82 7 56V29H0Z']
};
function serifWord(label:string,x:number,y:number,size:number,width:number,fill:string){
  const gap=label==='BAY'?9:4;
  let advance=0;
  const paths=Array.from(label,char=>{
    const [w,d]=serif[char],offset=advance;
    advance+=w+gap;
    return d?`<path transform="translate(${offset})" d="${d}"/>`:'';
  }).join('');
  return `<g transform="translate(${x} ${y}) scale(${width/(advance-gap)} ${size/100}) translate(0 -70)" fill="${fill}" fill-rule="evenodd" stroke="url(#markInk)" stroke-width="6" stroke-linejoin="round" paint-order="stroke">${paths}</g>`;
}
function cairnCastle(hot:string,ink:string){
  return `      <path d="M177 60L310 29 443 60 427 175 310 249 193 175Z" fill="#90232a" stroke="#ffca53" stroke-width="9"/>
      <path d="M205 108V49H223V62H240V49H257V88H274V26H290V38H302V26H318V38H330V26H346V88H363V49H380V62H397V49H415V117Z" fill="${hot}" stroke="${ink}" stroke-width="7"/>
      <path d="M234 81V99M310 58V85M386 81V99" stroke="${ink}" stroke-width="9"/>`;
}

// The long stone lintel has room for the two words either side of the keep.
export function cairnLintel(){
  const hot='url(#markHot)',ink='url(#markInk)';
  const art=`
    <path d="M0 66H1168V240H0Z" fill="${ink}"/>
    <path d="M6 72H1162V234H6Z" fill="none" stroke="#ffcb61" stroke-width="4"/>
    <g transform="translate(551 0) scale(.83) translate(-310 -17)">
      ${cairnCastle(hot,ink)}
      <path d="M206 108H414L393 167 310 219 227 167Z" fill="${ink}" stroke="#ffcb61" stroke-width="5"/>
      <path d="M254 144L310 169 366 144 310 193Z" fill="${hot}"/>
    </g>
    ${serifWord('FORT',74,201,136,350,hot)}
    ${serifWord('CAIRN',677,201,136,417,hot)}`;
  return titleSvg('cairn','Fort Cairn','0 0 1168 240',art);
}

// Keep the sun and three buttes identical on the menu, pit signs and rolling stock.
export const ridgeOutline=[41,150,97,91,122,84,144,35,198,35,213,98,248,94,275,54,304,54,317,109,389,111,409,72,444,69,459,44,499,44,514,95,562,127,565,176,41,176];
export const ridgeLights=[[145,40,183,40,162,84,123,111],[461,49,482,49,475,77,437,96]];
function ridgeMesa(sunScale=1){
  const ink='url(#markInk)';
  // Only the top of the sun is visible above the ridge. End the disc
  // behind the rock so it cannot peek below a shallow fascia.
  const r=105*sunScale;
  return `<path fill="#ffcb49" d="M${310-r} 121a${r} 105 0 0 1 ${2*r} 0Z"/>
      <path fill="#b3122a" stroke="${ink}" stroke-width="6" d="M${ridgeOutline.join(' ')}Z"/>
      <path d="${ridgeLights.map(points=>'M'+points.join(' ')+'Z').join('')}" fill="#ff4243"/>`;
}

function bayEmblem(hot:string){
  return `
      <path d="M72 171Q184 25 390 32C618 41 562 188 357 216Q106 251 72 171Z" fill="#004678" stroke="#f8e5a5" stroke-width="6"/>
      <path d="M190 100Q311 22 487 58Q373 1 215 59Z" fill="#ffdf88"/>
      <path d="M415 15L402 103H341Q382 78 415 15ZM424 38L460 102H417Z" fill="#fff"/>
      <path d="M30 183Q151 161 283 185T589 139Q534 230 284 202Q136 177 30 208Z" fill="${hot}" stroke="white" stroke-width="3"/>`;
}

// The 35-by-4 start gantry needs a horizontal lockup. Keep the sails
// upright and put the second word on the baseline for the bridge approach.
export function bayGantry(){
  return titleSvg('coast','Crescent Bay','0 0 1050 120',`
    <rect width="1050" height="120" fill="url(#markInk)"/>
    <path d="M0 4H1050M0 116H1050" stroke="#f8e5a5" stroke-width="4"/>
    <path d="M0 89Q99 62 218 89T590 94Q843 106 1050 54V76Q824 128 580 103T204 100Q87 79 0 108Z" fill="url(#markHot)"/>
    <g transform="translate(0 5) scale(.44)">
      ${bayEmblem('url(#markHot)')}
      ${star(121,92,21)}${star(504,65,14)}
    </g>
    <g transform="translate(20 0) skewX(-14)">
      ${serifWord('Crescent',248,94,112,491,'url(#markIce)')}
      ${serifWord('BAY',765,94,91,240,'#ffeaa0')}
    </g>`);
}

// Outlined lettering keeps the condensed arcade face consistent in exported SVGs.
function harbourWordmark(layout:'badge'|'wide'|'club'='badge'){
  const wide=layout==='wide';
  const glyphs={
    P:'M0 68V0H42Q56 0 56 14V30Q56 44 42 44H16V68ZM16 13V31H35Q40 31 40 26V18Q40 13 35 13Z',
    L:'M0 0H16V54H53V68H0Z',
    H:'M0 0H16V26H40V0H56V68H40V41H16V68H0Z',
    A:'M0 68L14 0H42L56 68H39L37 54H19L16 68ZM21 41H35L29 13H27Z',
    R:'M0 68V0H43Q56 0 56 14V28Q56 39 44 41L58 68H39L27 43H16V68ZM16 13V30H35Q40 30 40 25V18Q40 13 35 13Z',
    B:'M0 0H41Q55 0 55 14V23Q55 31 47 33Q56 35 56 45V54Q56 68 42 68H0ZM16 13V27H34Q39 27 39 20Q39 13 34 13ZM16 40V55H34Q40 55 40 48Q40 40 34 40Z',
    O:'M18 0H38Q56 0 56 18V50Q56 68 38 68H18Q0 68 0 50V18Q0 0 18 0ZM23 14Q16 14 16 21V47Q16 54 23 54H33Q40 54 40 47V21Q40 14 33 14Z',
    U:'M0 0H16V47Q16 54 23 54H33Q40 54 40 47V0H56V50Q56 68 38 68H18Q0 68 0 50Z',
    C:'M56 26H40V21Q40 14 33 14H23Q16 14 16 21V47Q16 54 23 54H33Q40 54 40 47V42H56V50Q56 68 38 68H18Q0 68 0 50V18Q0 0 18 0H38Q56 0 56 18Z',
    I:'M0 0H18V68H0Z',
    T:'M0 0H56V15H37V68H19V15H0Z',
    Y:'M0 0H19L30 26L41 0H60L39 43V68H21V43Z'
  };
  function row(letters:(keyof typeof glyphs)[],offsets:number[],fill:string,transform:string){
    const paths=letters.map((letter,i)=>`<path transform="translate(${offsets[i]} 0)" d="${glyphs[letter]}"/>`).join('');
    return `<g transform="${transform}" fill-rule="evenodd">
      <g fill="url(#markInk)" stroke="url(#markInk)" stroke-width="8">${paths}</g>
      <g fill="url(#${fill})">${paths}</g>
    </g>`;
  }
  if(layout==='club')return row(['P','I','T','C','L','U','B'],[0,66,94,181,247,310,376],
    'markIce','translate(1080 24) skewX(-11) scale(1.02 .77)');
  return row(['H','A','R','B','O','U','R'],[0,62,124,188,250,312,374],'markIce',
    wide?'translate(0 0)':'translate(69 111) skewX(-11) scale(1.145 1)')+
    row(['C','I','T','Y'],[0,76,114,187],'markHot',
      wide?'translate(464 0)':'translate(188 192) skewX(-11) scale(.97 .68)');
}

// The gantry and Pit Club strip share the badge's lettering at road scale.
export function harbourPanel(pit=false){
  const width=pit?1550:800;
  const right=pit?1000:790;
  return titleSvg('harbour',pit?'Harbour City / Pit Club':'Harbour City',`0 0 ${width} 100`,`
    <defs>
      <linearGradient id="panelGlass" x2="0" y2="1">
        <stop stop-color="#6243d0"/><stop offset="1" stop-color="#201353"/>
      </linearGradient>
      <linearGradient id="panelRim">
        <stop stop-color="#ff36af"/><stop offset=".5" stop-color="#fff2ce"/><stop offset="1" stop-color="#ff36af"/>
      </linearGradient>
    </defs>
    <rect width="${width}" height="100" fill="url(#markInk)"/>
    <g stroke-linejoin="round">
      <path fill="url(#panelGlass)" stroke="url(#panelRim)" stroke-width="4" d="M34 7H${right}L${right-24} 93H10Z"/>
      <path fill="url(#markInk)" d="M25 49Q${right*.5} 75 ${right-15} 49L${right-27} 90H14Z"/>
      <g transform="translate(43 16) scale(${pit?1.32:1.02} 1) skewX(-11)">
        ${harbourWordmark('wide')}
      </g>
      ${pit?`<path fill="#65faff" d="M1036 12H1046L1025 88H1015Z"/>
        ${harbourWordmark('club')}`:''}
    </g>`);
}

// Inline SVG paint servers share a document even when the other screen is hidden.
export function scopedMark(id:string,name:string,scope:string){
  const svg=scope==='race'?raceMark(id,name):mark(id,name);
  return svg.replace(/(id="|url\(#|href="#)([\w-]+)/g,`$1${scope}-$2`);
}

// A single silhouette supplies the trailing image and clips the reflection.
function raceMark(id:string,name:string){
  return titleSvg(id,name,'0 0 620 270',`
    <defs>
      <linearGradient id="glint">
        <stop stop-color="white" stop-opacity="0"/>
        <stop offset=".48" stop-color="white" stop-opacity=".22"/>
        <stop offset=".58" stop-color="white" stop-opacity=".56"/>
        <stop offset=".7" stop-color="white" stop-opacity=".27"/>
        <stop offset="1" stop-color="white" stop-opacity="0"/>
      </linearGradient>
      <mask id="silhouette" maskUnits="userSpaceOnUse" x="0" y="0" width="620" height="270" mask-type="alpha">
        <use href="#art"/>
      </mask>
    </defs>
    <use class="course-trail" aria-hidden="true" href="#art"/>
    <g id="art">${board(id)}</g>
    <g mask="url(#silhouette)" aria-hidden="true">
      <rect class="course-glint" x="250" width="120" height="270" fill="url(#glint)"/>
    </g>`);
}

function board(id:string){
  const ice='url(#markIce)',hot='url(#markHot)',ink='url(#markInk)';
  switch(id){
    case 'bluewater':return `
      <g transform="translate(310 123)">
        ${repeats(16,i=>`<path transform="rotate(${i*22.5})" fill="#ffe52e" d="M-8-74 0-113 9-74Z"/>`)}
        <circle r="81" fill="#ffb21c" stroke="#fff" stroke-width="6"/>
        <circle r="64" fill="#ffed5e" stroke="#ec521c" stroke-width="5"/>
        ${repeats(12,i=>`<g transform="rotate(${i*30})"><path stroke="#ec641f" stroke-width="3" d="M0 0V-64"/><circle cy="-64" r="8" fill="#e93046" stroke="white" stroke-width="3"/></g>`)}
      </g>
      <path fill="#67eeff" stroke="${ink}" stroke-width="7" d="M40 160Q100 58 245 105Q206 99 183 117Q377 186 596 76Q570 233 296 216L110 207Z"/>
      <g transform="translate(41 6) skewX(-12) rotate(-4 305 153)">
        ${type('BLUEWATER',30,173,110,536,ice)}
        <path fill="#0058bd" stroke="white" stroke-width="3" d="M60 192Q153 165 277 186T584 170Q448 229 312 208T60 192"/>
        ${type('PARK',191,237,65,225,'#ffeb2f',undefined,9)}
      </g>${star(54,111,25)}${star(529,87,17)}`;
    case 'cairn':return `
      <path d="M32 170L136 73 190 107 260 65 315 77 424 66 482 92 518 68 582 164Z" fill="#763425" stroke="#ffc755" stroke-width="5"/>
      ${cairnCastle(hot,ink)}
      <path d="M12 100H608L590 150 608 200H12L30 150Z" fill="${ink}" stroke="#ffcb61" stroke-width="6"/>
      ${serifWord('FORT CAIRN',40,182,88,540,hot)}
      <path d="M264 205L310 228 356 205 310 216Z" fill="#ffdf76"/>`;
    case 'redrock':{
      const rim='M21 165L80 99 537 99 602 166 540 222 79 222Z';
      return `
      ${ridgeMesa()}
      <path d="${rim}" fill="${ink}" stroke="${ink}" stroke-width="13" stroke-linejoin="round"/>
      <path d="${rim}" fill="none" stroke="#e6eff8" stroke-width="6" stroke-linejoin="round"/>
      <path d="M144 222H459" stroke="${ink}" stroke-width="8"/>
      <g transform="translate(22 0) skewX(-9)">
        ${type('REDROCK',47,170,103,529,hot)}
        ${type('RIDGE',169,235,68,289,'#fff7f2',undefined,11)}
      </g>`;
    }
    case 'coast':return `${bayEmblem(hot)}
      <g transform="translate(30 4) skewX(-14) rotate(-6 320 150)">
        ${serifWord('Crescent',34,163,122,494,ice)}
        ${serifWord('BAY',335,226,70,203,'#ffeaa0')}
      </g>${star(121,92,21)}${star(504,65,14)}`;
    default:return `
      <defs>
        <linearGradient id="settingSun" gradientUnits="userSpaceOnUse" x1="310" y1="12" x2="310" y2="107">
          <stop stop-color="#ffdd69"/><stop offset=".48" stop-color="#ff8032"/><stop offset="1" stop-color="#ff377a"/>
        </linearGradient>
        <linearGradient id="harbourGlass" x2="0" y2="1">
          <stop stop-color="#6243d0"/><stop offset="1" stop-color="#201353"/>
        </linearGradient>
        <linearGradient id="harbourRim">
          <stop stop-color="#ff36af"/><stop offset=".5" stop-color="#fff2ce"/><stop offset="1" stop-color="#ff36af"/>
        </linearGradient>
      </defs>
      <g stroke-linejoin="round">
        <circle cx="310" cy="116" r="104" fill="url(#settingSun)" stroke="${ink}" stroke-width="5"/>
        <path fill="url(#harbourGlass)" d="M122 110V65H147V78H178V48H194V75H216V58H238V83H253V71H268V92H345V68H364V82H385V55H402V68H428V39H443V74H482V110Z"/>
        <path fill="${ink}" stroke="#65faff" stroke-width="3" d="M60 116V96H112V78H133V64L154 52V95H170V80H195V43L221 30V89H241V67H261V93H279V111H341V83H360V55H377V42H391V94H409V73H430V91H449V43L472 55V81H498V94H560V116Z"/>
        <path fill="url(#harbourGlass)" d="M198 46L217 36V92L208 99V51ZM452 49L469 57V88L460 82V60ZM364 59H374V92H364Z"/>
        <g stroke="${ink}" stroke-linejoin="round">
          <path d="M310 5V29" stroke-width="6"/>
          <path d="M310 5V29" stroke="#ffefcf" stroke-width="3"/>
          <path d="M310 5V10M310 16V21" stroke="#fd3224" stroke-width="3"/>
          <path d="M306 26H314L317 61Q319 82 332 102H323L310 89L297 102H288Q301 82 303 61Z" fill="#ff3c21" stroke-width="3"/>
          <path fill="${ink}" stroke="none" d="M310 34L313 54H307ZM305 68H315L310 76ZM304 73L308 80L299 88ZM316 73L321 88L312 80ZM305 86L310 82L315 86Z"/>
          <path d="M303 27H317V33H303ZM297 57H323L321 66H299Z" fill="#ffefd0" stroke-width="2.5"/>
          <path d="M304 30H316M298 61H322" stroke-width="2.5"/>
        </g>
        ${['','translate(620 0) scale(-1 1)'].map(transform=>`
          <g transform="${transform}">
            <path d="M20 110Q74 101 100 40Q147 96 272 101" fill="none" stroke="${ink}" stroke-width="10"/>
            <path d="M20 110Q74 101 100 40Q147 96 272 101" fill="none" stroke="#ff71c6" stroke-width="4"/>
            <path d="M91 107L95 34H105L110 107Z" fill="${ink}" stroke="#63fbff" stroke-width="3"/>
            <path d="M72 80V105M128 64V105M159 79V104M194 91V104" stroke="#ff93ca" stroke-width="3"/>
          </g>`).join('')}
        <path fill="${ink}" stroke="${ink}" stroke-width="13" d="M20 104H600L559 189L457 210L432 248H173L156 210L50 189Z"/>
        <path fill="url(#harbourGlass)" stroke="url(#harbourRim)" stroke-width="5" d="M20 104H600L559 189L457 210L432 248H173L156 210L50 189Z"/>
        <path fill="${ink}" d="M40 150Q310 181 575 150L554 184L450 203L428 242H179L161 203L55 184Z"/>
        ${harbourWordmark()}
      </g>`;
  }
}
export function mark(id:string,name:string){
  return titleSvg(id,name,'0 0 620 270',board(id));
}
function titleSvg(id:string,name:string,viewBox:string,art:string){
  const [accent,mid,ink]=paints[id];
  const gradient=(key:string,colors:string[])=>`<linearGradient id="${key}" x2="0" y2="1">${colors.map((c,i)=>`<stop offset="${[0,.46,.48,1][i]}" stop-color="${c}"/>`).join('')}</linearGradient>`;
  return `<svg viewBox="${viewBox}" role="img" aria-label="${name}" xmlns="http://www.w3.org/2000/svg">
    <defs>${gradient('markIce',['white','#f9ffff',id==='harbour'?'#31ddff':accent,'#faffff'])}
      ${gradient('markHot',id==='redrock' ? ['#ffffff','#fff0ee',accent,mid] : ['#fffed4',id==='harbour'?'#ffa5ed':'#ffdc73',accent,mid])}
      ${gradient('markInk',[ink,ink,ink,ink])}</defs>${art}</svg>`;
}

// Authored at the installed proportions. The club face carries the full
// menu badge. Long fascias and the engine need a single readable line.
export type RidgePanel = 'club'|'stand'|'speedway'|'roundel'|'engine';
export function ridgePanel(layout:RidgePanel){
  const ink=paints.redrock[2], silver='#e6eff8', hot='url(#markHot)';
  const svg=(name:string,w:number,h:number,art:string)=>titleSvg('redrock',name,`0 0 ${w} ${h}`,art);
  if(layout==='roundel'){
    return svg('Redrock Ridge',360,360,`
      <circle cx="180" cy="180" r="179" fill="${ink}"/>
      <circle cx="180" cy="180" r="169" fill="none" stroke="${silver}" stroke-width="8"/>
      <circle cx="180" cy="180" r="154" fill="none" stroke="#b3122a" stroke-width="5"/>
      <g transform="translate(25 47) scale(.5 .64)">${ridgeMesa(.64/.5)}</g>
      <path d="M44 161H316L328 182H32Z" fill="${ink}"/>
      <g transform="translate(38 0) skewX(-9)">
        ${type('RR',74,250,141,198,hot)}
        ${type('RIDGE',107,294,42,165,'#fff7f2',undefined,5)}
      </g>`);
  }
  const club=layout==='club', engine=layout==='engine';
  const w=club?900:engine?1246:1200,h=club?210:200;
  const frame=`<rect width="${w}" height="${h}" fill="${ink}"/>
    <path d="M10 ${h/2}L66 10H${w-66}L${w-10} ${h/2} ${w-66} ${h-10}H66Z"
      fill="none" stroke="${silver}" stroke-width="7" stroke-linejoin="round"/>`;
  if(club)return svg('Redrock Ridge',w,h,`${frame}
    <path d="M25 105L76 22H302L165 188H76Z M875 105L824 22H598L735 188H824Z" fill="#b3122a"/>
    <g transform="translate(208 1) scale(.78)">${board('redrock')}</g>`);
  const speedway=layout==='speedway';
  const name=engine?'Redrock 4014':speedway?'Ridge Speedway':'Redrock Ridge';
  return svg(name,w,h,`${frame}
    <g transform="translate(50 28) scale(.45 .8)">${ridgeMesa(.8/.45)}</g>
    <g transform="translate(28 0) skewX(-9)">
      ${type(speedway?'RIDGE':'REDROCK',303,155,145,speedway?300:engine?578:478,hot)}
      ${type(engine?'4014':speedway?'SPEEDWAY':'RIDGE',engine?915:speedway?630:812,153,
        speedway?114:133,engine?236:speedway?488:300,engine?'#ffcb49':'#fff7f2')}
    </g>`);
}
