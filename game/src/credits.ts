// Shared by the pause booklet and the Harbour City ending.
// Each page is one shot. Course music is keyed by circuit, independent of order.
type Credit={role:string,name:string,link?:string,detail?:string,source?:string,effect?:boolean};
export const opening:Credit[]=[
  {role:'Rolling Start created by',name:'Tak-John Cheung',detail:'Built with Three.js'},
  {role:'Original soundtrack',name:'Tak-John Cheung · Suno'},
  {role:'Title & menus',name:'Ready to Roll'},
  {role:'World Championship finale',name:'What a Ride'}
];
export const tracks:Record<string,string>={
  'bluewater':'Full Throttle',cairn:'Skybound',redrock:'Burn the Sky',coast:'Départ Lancé',harbour:'Neon Empire'
};
const producer:Credit={role:'Produced by',name:'XCH LONDON LIMITED'};
const closingRows:Credit[][]=[
  [
    {role:'Victory lap & winning results',name:'Victory Lane'},
    {role:'Non-winning finish & Time Attack results',name:'One More Run'},
    {role:'Time expired',name:'Time Over',effect:true},
    {role:'Finish fanfare',name:'Finish Line',effect:true}
  ],[
    {role:'Fort Cairn cannons',name:'Cannon Shot by qubodup',effect:true,link:'https://freesound.org/people/qubodup/sounds/187767/',
      detail:'CC0 1.0',source:'https://creativecommons.org/publicdomain/zero/1.0/'},
    {role:'Arcade announcer',name:'ElevenLabs'},
    {role:'Team radio',name:'ElevenLabs'},
    {role:'Original mobile controls',name:'@creativedrewy',link:'https://github.com/creativedrewy'}
  ],[
    {role:'AI development tools',name:'OpenAI Codex',detail:'Astra'},
    {role:'AI development tools',name:'Gemini Antigravity',detail:'Neon · Nano Banana'},
    producer
  ]
];

// Both the booklet and Harbour City list full songs only.
export const closing=closingRows.map(rows=>rows.filter(row=>!row.effect)).filter(rows=>rows.length);

// A short roll for the championship. The booklet lists songs and contributors.
export const driveCredits:Credit[]=[
  opening[0],
  opening[1],
  {role:'Announcer & team radio',name:'ElevenLabs'},
  closingRows[1][3],
  {role:'Development tools',name:'OpenAI Codex · Gemini Antigravity'},
  producer,
  {role:'Rolling Start',name:'Thanks for playing!'}
];

export function creditRows(courses:readonly {id:string,name:string}[]){
  const songs=courses.map(c=>({role:c.name,name:tracks[c.id]}));
  return [...opening,...songs,...closing.flat()] as Credit[];
}

export function booklet(courses:readonly {id:string,name:string}[]){
  const rows=creditRows(courses);
  const anchor=(url:string,name:string)=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${name} ↗</a>`;
  return '<section class="liner"><div class="record" aria-hidden="true"></div>'+rows.map(({role,name,link,detail,source},i)=>
    `<small>${role}</small>`+(link?anchor(link,name):`<h3 class="${i===0?'creator':''}">${name}</h3>`)+
    (detail?`<p>${source?anchor(source,detail):detail}</p>`:'')).join('')+'</section>';
}
