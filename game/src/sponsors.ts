// Sponsor artwork is baked into the existing car and circuit atlases once.
// Each symbol uses a 100-unit square. A second path supplies the spot colour.
type Brand = {
  ground:string; ink:string; spot:string;
  symbol:string; detail:string;
};
const slab='900 100px Rockwell, Georgia, serif';
const round='900 100px "Arial Rounded MT Bold", "Trebuchet MS", sans-serif';
const roman='bold 100px Georgia, "Times New Roman", serif';
const wide='900 100px "Arial Black", Arial, sans-serif';
function brand(ground:string,ink:string,spot:string,symbol:string,detail=''):Brand {
  return {ground:'#'+ground,ink:'#'+ink,spot:'#'+spot,symbol,detail};
}
export const brands:Record<string,Brand>={
  ALPYROX:brand('f4fbff','10388c','00a9ef',
    'M2 85L42 12L54 34L45 50L42 44L19 85ZM33 85L66 28L98 85H79L66 61L52 85Z',
    'M59 85L66 73L73 85Z'),
  VEKZIN:brand('0a1721','c0ff24','02c18e',
    'M5 15L42 26L50 35L58 26L95 15L82 57L59 88H41L18 57ZM19 32L29 49L43 55L38 42ZM81 32L71 49L57 55L62 42Z',
    'M34 60L46 65L43 80ZM66 60L54 65L57 80Z'),
  AXOVIK:brand('db1729','fffdf6','25182b',
    'M4 80L39 16Q44 7 54 11L65 17L29 87H9Q1 87 4 80ZM41 87L52 66H88Q104 87 85 87Z',
    'M70 26L86 56H54Z'),
  FERROZIK:brand('501519','ffbe47','fff1ce',
    'M6 20L50 4L94 20V44L78 38V31L50 21L22 31V61L39 73V92L6 69ZM94 51V69L61 92V73L78 61V45Z',
    'M29 36L50 28L71 36V48L50 41L43 44V51L62 57L52 66L29 57Z'),
  KRESTIVO:brand('004537','fff6d9','eabe6a',
    'M48 94C47 56 29 67 16 42C13 36 14 31 12 25C40 28 43 47 45 54C40 46 32 42 26 39Q48 62 50 68Q52 62 74 39C68 42 60 46 55 54C57 47 60 28 88 25C86 31 87 36 84 42C71 67 53 56 52 94Z',
    'M50 4Q70 24 50 46Q30 24 50 4ZM41 83Q12 85 3 53Q31 54 41 83ZM59 83Q69 54 97 53Q88 85 59 83Z'),
  BEXOLT:brand('052674','ffffff','ff602b',
    'M50 3L92 27V73L50 97L8 73V27ZM50 19L22 35V65L50 81L78 65V35Z',
    'M51 29L64 36L53 46H68L43 70L48 55H32Z'),
  // Paired broadcast arcs share the centre of the transmitter.
  ZINORBI:brand('371559','fff0d5','ff832e',
    'M20 14A47 47 0 0 0 20 86L28 76A34 34 0 0 1 28 24ZM80 14A47 47 0 0 1 80 86L72 76A34 34 0 0 0 72 24Z',
    'M50 25A25 25 0 1 1 50 75A25 25 0 1 1 50 25ZM50 39A11 11 0 1 0 50 61A11 11 0 1 0 50 39Z'),
  // Constant-width headphone band around a softer, tapered face.
  POMZIK:brand('a50059','fffdf7','ffea28',
    'M9 47A41 41 0 0 1 91 47Q98 47 98 62Q98 79 78 79V47H82A32 32 0 0 0 18 47H22V79Q2 79 2 62Q2 47 9 45Z',
    'M50 29C70 29 72 42 72 59Q72 91 50 91Q28 91 28 59C28 42 30 29 50 29Z'),
  // The hooked beak belongs to the silhouette. The cream inlay shares its edge.
  FURY:brand('151219','ed193e','ffeada',
    'M3 11Q25 18 52 18Q75 18 82 39Q101 44 94 67Q87 55 72 57Q51 61 35 91L38 68L12 79L34 53Q18 49 6 34L33 36Q15 27 3 11Z',
    'M82 39Q101 44 94 67Q87 55 72 57Q75 45 82 39ZM43 30L71 37Q60 52 43 30Z'),
  REDLINE:brand('10257d','fff6cc','ff2821',
    'M5 84L24 12H76Q103 12 93 38Q87 54 68 57L88 84H60L39 50L30 84ZM45 29L41 44H60Q70 44 71 35Q72 29 62 29Z',
    'M5 90H91L82.28 97H3.44Z'),
  // Three finials with matching clearance. The lower band follows the crown's arc.
  KING:brand('11131b','ffc451','e31323',
    'M7 34Q32 61 50 22Q68 61 93 34L81 74Q50 68 19 74ZM20 80Q50 74 80 80V90Q50 84 20 90Z'+
    'M1 22A6 6 0 1 0 13 22A6 6 0 1 0 1 22ZM44 10A6 6 0 1 0 56 10A6 6 0 1 0 44 10ZM87 22A6 6 0 1 0 99 22A6 6 0 1 0 87 22Z',
    'M50 40L59 52L50 64L41 52Z'),
  NOVA:brand('fbffff','07334a','00b393',
    'M50 2L59 34L87 13L66 41L98 50L66 59L87 87L59 66L50 98L41 66L13 87L34 59L2 50L34 41L13 13L41 34ZM50 32L32 50L50 68L68 50Z',
    'M50 42L58 50L50 58L42 50Z'),
  // Concentric hexagons with radii 47, 27 and 17. Both terminals are radial.
  COBALT:brand('0033a0','ffdf22','f4f6fa',
    'M90.7 26.5L50 3L9.3 26.5V73.5L50 97L90.7 73.5L73.38 63.5L50 77L26.62 63.5V36.5L50 23L73.38 36.5Z',
    'M50 33L64.72 41.5V58.5L50 67L35.28 58.5V41.5Z'),
  FLASH:brand('201044','efff17','168aff',
    'M37 6H96L81 25H55L48 37H77L16 95L34 56H8Z'),
  // The outer trail, inner arc and pink core share a centre and a flight angle.
  COMET:brand('3c1aab','ffffff','fe3380',
    'M0 -31C24 -31 62 -20 84 -13C53 -15 22 -18 0 -18A18 18 0 1 0 0 18Q18 18 43 14Q19 31 0 31A31 31 0 1 1 0 -31Z',
    'M0 -12C22 -12 47 -10 70 -7Q25 12 0 12A12 12 0 1 1 0 -12Z'),
  // The counter is part of the flame silhouette, so it also reverses on orange.
  IGNITE:brand('0d3671','ff8523','51c4ff',
    'M50 97C25 97 10 80 10 59Q10 44 21 31Q19 45 27 50C26 25 52 20 49 2Q71 14 68 43Q77 37 78 25Q90 42 90 59C90 80 75 97 50 97Z'+
    'M50 84C39 84 31 77 31 67C31 53 48 49 51 32C59 40 61 51 57 61Q64 59 67 51C75 70 66 84 50 84Z'),
  // Concentric arcs about (37,26) leave seven units between belly and wave.
  REEF:brand('004d48','a3ff60','ffda38',
    'M5 59.045Q20 30 44 32Q52 23 68 21Q62 28 62 37L69 42Q81 31 96 28Q85 50 96 69Q81 66 70 58.047A46 46 0 0 1 5 59.045Z'+
    'M22 51A5 5 0 1 0 32 51A5 5 0 1 0 22 51ZM40 39Q55 51 39 65Q46 52 40 39Z',
    'M15 74.218A53 53 0 0 0 72 65.799L82 73Q48 101 15 74.218Z'+
    'M10 23A6 6 0 1 0 22 23A6 6 0 1 0 10 23ZM26 11A4.5 4.5 0 1 0 35 11A4.5 4.5 0 1 0 26 11Z'),
  // Equal flanges and a solid web.
  STEEL:brand('0b254e','e3ebf5','e3ff24',
    'M14 6H86L92 12V24H70L64 30V70L70 76H92V88L86 94H14L8 88V76H30L36 70V30L30 24H8V12Z'),
  // The housing, six swept blades and hub all turn about (47,52).
  TURBO:brand('d41b21','ffc514','101335',
    'M47 8H98V23H80.09A44 44 0 1 1 47 8ZM47 20A32 32 0 1 0 47 84A32 32 0 1 0 47 20Z',
    'M0 -11Q-4 -21 9 -26A27.5 27.5 0 0 1 20 -19Q9 -20 7 -8A11 11 0 0 0 0 -11Z'),
  // A swift seen from above, with mirrored swept wings and a forked tail.
  RAPID:brand('161d40','ffffff','ffb828',
    'M50 7Q58 12 59 25C77 29 93 46 98 75Q82 54 59 52L55 64L69 93L50 78L31 93L45 64L41 52Q18 54 2 75C7 46 23 29 41 25Q42 12 50 7Z'),
  ORBIT:brand('184bdb','f8ffff','15ffb2',
    'M-30 0A30 30 0 1 0 30 0A30 30 0 1 0 -30 0Z',
    'M49 0A49 15 0 0 1 -49 0'),
  LYNX:brand('321055','ff76d9','5bffff',
    'M4 3L35 24L50 20L65 24L96 3L85 38L95 60L80 55L86 76L63 87L57 73L68 61L82 42L57 51L50 68L43 51L18 42L32 61L43 73L37 87L14 76L20 55L5 60L15 38ZM42 85H58L50 95Z',
    'M27 50L39 55L40 62L34 60ZM73 50L61 55L60 62L66 60ZM44 72H56L50 79Z'),
  CINDER:brand('721223','ffb824','ffffef',
    'M5 63L26 28L41 49L62 6L95 63L78 90H22ZM30 66L41 78H59L70 66L60 44L48 64L38 55Z',
    'M40 6L48 18L40 31L32 18Z'),
  QUARTZ:brand('78113b','fff4db','e9ab44',
    'M50 3L83 24L96 51L62 91H38L4 51L17 24ZM50 16L32 43L50 78L68 43ZM23 32L17 46H27ZM77 32L73 46H83Z',
    'M50 29L60 44L50 63L40 44Z'),
  RUSH:brand('23203e','ffed53','fd3273',
    'M3 66Q18 18 96 9L54 39Q31 41 3 66Z',
    'M85 29L56 57H77L21 94L42 66H25Z'),
  MAXX:brand('211636','ff6021','54ffff',
    'M2 7Q10 30 37 24L50 30L63 24Q90 30 98 7Q101 43 78 45L72 68L63 89L50 95L37 89L28 68L22 45Q-1 43 2 7ZM36 72L46 76V82L38 79ZM64 72L54 76V82L62 79Z',
    'M23 39L45 50L42 58L32 53ZM77 39L55 50L58 58L68 53Z'),
  FROST:brand('caeeff','004883','ff3e25',
    'M50 2L58 14L56 31L67 18L83 17L82 33L69 44L86 42L98 50L86 58L69 56L82 67L83 83L67 82L56 69L58 86L50 98L42 86L44 69L33 82L17 83L18 67L31 56L14 58L2 50L14 42L31 44L18 33L17 17L33 18L44 31L42 14ZM50 28L32 50L50 72L68 50Z',
    'M50 38L60 50L50 62L40 50Z'),
  SURGE:brand('12244f','37ffd7','ffed18',
    'M3 53Q27 21 52 34T97 22Q77 61 51 49T3 53ZM3 82Q27 50 52 63T97 51Q77 90 51 78T3 82Z',
    'M26 15A9 9 0 1 0 44 15A9 9 0 1 0 26 15Z'),
  // A winding road cuts through a windblown rally pennant.
  RALLY:brand('f7f9ed','0c2542','00a860',
    'M6 93L24 14C48 1 70 23 98 9L95 22C69 37 37 20 38 41C39 56 66 52 6 93Z',
    'M29 84C91 39 43 50 49 39C53 32 73 41 93 30L83 75C62 88 50 73 29 84Z'),
  // Concentric arcs cut seven units clear of the diagonal on both sides.
  ION:brand('172437','64fff1','208fff',
    'M8.19 69.18A46 46 0 0 1 69.18 8.19L54.06 23.31A27 27 0 0 0 23.31 54.06ZM91.81 30.82A46 46 0 0 1 30.82 91.81L45.94 76.69A27 27 0 0 0 76.69 45.94Z',
    'M12.52 74.75L74.75 12.52L87.48 25.25L25.25 87.48Z'),
  EMBER:brand('a51b09','fff6e5','ffc920',
    'M38 94C8 84 4 45 31 24Q27 39 38 43C50 35 56 18 51 3C77 19 69 46 80 41Q84 38 84 31C97 61 87 85 62 94C78 70 62 53 50 40C38 53 22 70 38 94Z',
    'M50 54C47 60 39 68 39 77Q39 88 50 95Q61 88 61 77C61 68 53 60 50 54Z'),
  // Two light tubes share a bend centre and an eight-unit channel.
  NEON:brand('390964','fff6ff','ff279d',
    'M5 94V50A45 45 0 0 1 95 50V71H80V50A30 30 0 0 0 20 50V94Z',
    'M28 94V50A22 22 0 0 1 72 50V71A8 8 0 0 0 80 79H95V94H80A23 23 0 0 1 57 71V50A7 7 0 0 0 43 50V94Z'),
  MOTOX:brand('ffda00','11142a','ed3610',
    'M4 14H30L50 38L70 14H96L66 50L96 86H70L50 62L30 86H4L34 50Z',
    'M5 30L22 50L5 70ZM95 30L78 50L95 70Z'),
  TIDAL:brand('006469','f8ffff','ffa51d',
    'M3 65C24 60 17 16 61 16Q87 16 97 46Q71 25 54 47C39 68 76 70 96 52Q81 84 50 74Q25 64 3 65Z',
    'M5 77Q22 69 43 79T87 81Q62 103 37 90Q20 81 5 88Z'),
  POLAR:brand('f5fbff','0646ac','f32c39',
    'M7 29L30 28L38 16H62L70 28H93V81H7ZM50 31A23 23 0 1 0 50.1 31ZM76 35V44H87V35Z',
    'M50 37L55 49L67 54L55 59L50 71L45 59L33 54L45 49Z'),
  TORQUE:brand('003dc4','ffed23','ffffff',
    'M40 3H60L63 14L75 21L87 18L97 36L88 44V56L97 64L87 82L75 79L63 86L60 97H40L37 86L25 79L13 82L3 64L12 56V44L3 36L13 18L25 21L37 14ZM50 21A29 29 0 1 0 50 79A29 29 0 1 0 50 21Z',
    'M50 29A21 21 0 1 0 50 71A21 21 0 1 0 50 29ZM50 39L59.53 44.5V55.5L50 61L40.47 55.5V44.5Z'),
  NITRO:brand('072843','fff9e3','ff3f32',
    'M5 70A47 47 0 0 1 95 70H76A29 29 0 0 0 24 70Z',
    'M42 60L72 31L58 70A10 10 0 1 1 42 60Z'),
  VOLTA:brand('5211ac','ffeb09','51ffff',
    'M15 8H85Q103 8 94 24L60 86Q50 104 40 86L6 24Q-3 8 15 8ZM20 21L50 76L80 21Z',
    'M48 2H69L53 30H65L49 60L49 42H38Z'),
  // The rim is 16 units wide on the diagonal faces too.
  OCTANE:brand('ffaf09','141b34','ea3814',
    'M30.53 3H69.47L97 30.53V69.47L69.47 97H30.53L3 69.47V30.53ZM37.16 19L19 37.16V62.84L37.16 81H62.84L81 62.84V37.16L62.84 19Z',
    'M50 26C45 34 32 45 32 56A18 18 0 0 0 68 56C68 45 55 34 50 26Z'),
  SUNJET:brand('005632','ffeb34','ffffff',
    'M6 51A44 44 0 0 1 72.81 13.37L57.54 21.96A30 30 0 0 0 20 51ZM85.38 24.84A44 44 0 0 1 94 51H80A30 30 0 0 0 76.97 37.87ZM8 58H92L84 69H16ZM22 76H78L65 86H35Z',
    'M25 46L89 10L69 41H53L47 52H36L41 42Z'),
  VECTOR:brand('003fbb','ffffff','ffdf00',
    'M4 68L50 5L96 68L50 48ZM4 77L50 57L96 77L50 94Z',
    'M50 68L72 77L50 85L28 77Z'),
};

type Pen=CanvasRenderingContext2D;
export function emblem(c:Pen,name:string,x:number,y:number,size:number){
  const b=brands[name];
  c.save();
  c.translate(x,y);
  c.scale(size/100,size/100);
  c.translate(-50,-50);
  c.lineJoin='round';
  if(name==='RAPID'){ink(c,b.ink,b.symbol);c.restore();return;}
  if(name==='ORBIT'){
    // A single ellipse passes behind the planet and across its face.
    // Stroke its front arc twice so the gap stays constant around the bend.
    c.translate(50,50);c.rotate(-Math.PI/6);
    const planet=new Path2D(b.symbol),front=new Path2D(b.detail);
    c.beginPath();c.ellipse(0,0,49,15,0,0,Math.PI*2);
    c.lineWidth=8;c.strokeStyle=b.spot;c.stroke();
    c.lineWidth=9;c.strokeStyle=b.ground;c.stroke(planet);
    c.fillStyle=b.ink;c.fill(planet);
    c.beginPath();c.arc(0,0,38,0,Math.PI*2);c.clip();
    c.lineWidth=17;c.stroke(front);
    c.lineWidth=8;c.strokeStyle=b.spot;c.stroke(front);
    c.restore();return;
  }
  if(name==='TURBO'){turbine(c,b.ink);c.restore();return;}
  if(name==='FURY'||name==='STEEL'||name==='RALLY'||name==='BEXOLT'||name==='ALPYROX'){
    ink(c,b.ink,b.symbol);
    if(b.detail)ink(c,b.spot,b.detail);
    c.restore();return;
  }
  if(name==='COMET'){c.translate(36,62);c.rotate(-35*Math.PI/180);}
  for(const [shape,color] of [[b.symbol,b.ink],[b.detail,b.spot]]){
    if(!shape)continue;
    const p=new Path2D(shape);
    // Keep isolated accents legible against the livery as well as a flat sign.
    c.lineWidth=shape===b.symbol?(name==='LYNX'?15:9):7;
    c.strokeStyle=b.ground;c.stroke(p);
    c.fillStyle=color;c.fill(p,'evenodd');
  }
  if(name==='POMZIK'){
    ink(c,b.ground,'M39 46H45V59H39ZM55 46H61V59H55ZM36 65Q50 71 64 65Q50 89 36 65Z');
    ink(c,b.spot,'M10 52H15V69H10ZM85 52H90V69H85Z');
  }
  c.restore();
}

// Normalised 400 x 100 wordmarks. Use actual glyph bounds so different
// system fonts keep their margins, including the passenger-side UV flip.
// Individual contours in the 400 × 100 decal space. Negative shapes are
// counters, so the same drawings work on the bonnet and the tiny wing UVs.
type LetterArt = (c:Pen,b:Brand)=>void;
function ink(c:Pen,colour:string,path:string){
  c.fillStyle=colour;c.fill(new Path2D(path),'evenodd');
}
// Measure real ink extents, including side bearings, before adding the rake.
// The arguments describe the final silhouette, including the sloped ends.
function fit(c:Pen,colour:string,label:string,font:string,x:number,y:number,w:number,h:number,rake=0,weight=0){
  c.save();c.font=font;c.textAlign='left';c.textBaseline='alphabetic';
  // Use ink bounds, including serifs, so fallback fonts cannot close a gap.
  // Only used when painting the existing texture atlas.
  const letters=Array.from(label);
  const bounds=letters.map(letter=>c.measureText(letter));
  const top=Math.max(...bounds.map(m=>m.actualBoundingBoxAscent));
  const depth=Math.max(...bounds.map(m=>m.actualBoundingBoxDescent));
  const gap=weight+(font===slab?7:6);
  const span=bounds.reduce((sum,m)=>sum+m.actualBoundingBoxLeft+m.actualBoundingBoxRight,0);
  c.translate(x+Math.max(0,rake*h),y);
  c.transform(1,0,-rake,1,0,0);
  c.scale((w-Math.abs(rake)*h)/(span+gap*(letters.length-1)),h/(top+depth));
  c.fillStyle=c.strokeStyle=colour;
  c.lineWidth=weight||1;c.lineJoin='round';
  let cursor=0;
  for(let i=0;i<letters.length;i++){
    const m=bounds[i],left=cursor+m.actualBoundingBoxLeft;
    if(weight)c.strokeText(letters[i],left,top);
    c.fillText(letters[i],left,top);
    cursor=left+m.actualBoundingBoxRight+gap;
  }
  c.restore();
}
const lettering:Record<string,LetterArt>={
  REDLINE(c,b){
    c.translate(5,0);c.scale(.93,1);
    // Carry the cream R and its red baseline from the bonnet onto the wing.
    c.transform(1,0,-.24,1,12,0);
    ink(c,b.ink,
      'M31 68V16H70Q88 16 88 32Q88 46 76 50L91 68H69L50 42V68ZM50 28V39H63Q69 39 69 33T63 28Z'+
      'M94 16H143V29H112V35H138V48H112V55H143V68H94Z'+
      'M149 16H180Q206 16 206 42Q206 68 180 68H149ZM168 29V55H176Q187 55 187 42T176 29Z'+
      'M212 16H231V54H255V68H212ZM261 16H280V68H261ZM286 16H304L322 42V16H339V68H321L303 42V68H286Z'+
      'M345 16H392V29H363V35H388V48H363V55H392V68H345Z');
    ink(c,b.spot,'M31 75H392L381 85H31Z');
  },
  KING(c,b){
    // Full-height engraved capitals. The curved leg of the K stops short of the I.
    ink(c,b.ink,
      'M19 16H72V22L58 25V48L94 25L83 22V16H124V22L112 25L81 45Q103 73 124 78V84Q88 85 62 54L58 57V75L72 78V84H19V78L32 75V25L19 22Z'+
      'M132 16H185V22L171 25V75L185 78V84H132V78L146 75V25L132 22Z'+
      'M194 16H228L273 57V25L259 22V16H297V22L285 25V85H272L218 36V75L232 78V84H194V78L206 75V25L194 22Z'+
      'M376 15V39H368Q362 23 344 23Q322 23 322 50Q322 77 345 77Q351 77 356 74V58L342 55V49H387V55L379 58V79Q362 86 343 86Q295 86 295 50Q295 14 345 14Q357 14 368 18Z');
  },
  NOVA(c,b){
    c.translate(-4,0);c.scale(.978,1);
    ink(c,b.ink,
      'M24 82V18H49L92 56V18H115V82H91L47 44V82Z'+
      'M173 16C208 16 223 26 223 50S208 84 173 84S123 74 123 50S138 16 173 16ZM173 33Q150 33 150 50T173 67Q196 67 196 50T173 33Z'+
      'M222 18H252L275 62L298 18H326L288 82H261ZM299 82L337 18H357L395 82H366L346 42L325 82Z');
    ink(c,b.spot,'M173 38L178 46L190 50L178 54L173 62L168 54L156 50L168 46Z');
  },
  COBALT(c,b){
    c.translate(-2,0);c.scale(.95,1);
    // Counters are cut like the flats of the hexagonal C.
    c.transform(1,0,-.12,1,6,0);
    ink(c,b.ink,
      'M25 31L38 19H86V36H48V64H86V81H38L25 69ZM93 31L105 19H145L157 31V69L145 81H105L93 69ZM116 36V64H134V36Z'+
      'M164 19H217L226 28V43L219 49L228 56V72L219 81H164ZM186 33V43H205V33ZM186 56V67H206V56Z'+
      'M235 81L254 19H282L301 81H280L277 70H259L256 81ZM262 56H274L268 34ZM308 19H330V64H354V81H308ZM337 19H400V36H382V81H361V36H337Z');
  },
  FLASH(c,b){
    // One rake for all five letters, with open joins on the S.
    c.transform(1,0,-.29,1,14.5,0);
    ink(c,b.ink,
      'M23 84V16H85V33H45V43H78V59H45V84Z'+
      'M93 16H115V67H150V84H93Z'+
      'M156 84L173 16H207L224 84H202L199 71H181L178 84ZM184 56H196L190 30Z'+
      'M230 84V67H271V58H242L230 46V28L242 16H292V33H251V42H280L292 54V72L280 84Z'+
      'M301 84V16H323V41H352V16H374V84H352V59H323V84Z');
  },
  COMET(c,b){
    // Rounded, sloped letters with open terminals for the small printed decals.
    c.transform(.98,0,-.28,1,14,0);
    ink(c,b.ink,
      'M92 24L81 39C76 34 71 31 62 31C39 31 37 69 59 69Q71 69 80 59L91 71Q79 86 56 86C6 86 9 14 62 14Q82 14 92 24Z'+
      'M126 29C170 29 165 86 124 86C82 86 85 29 126 29ZM126 43C111 43 109 72 124 72C138 72 141 43 126 43Z');
    c.translate(3,0);
    ink(c,b.ink,
      'M162 84V31H181V38Q198 21 213 37C229 22 256 27 256 49V84H236V52C236 40 219 40 219 54V84H199V52C199 40 182 40 182 54V84Z');
    c.translate(3,0);
    ink(c,b.ink,
      'M282 62Q284 79 311 66L317 77C301 92 262 89 262 59C262 20 329 17 320 62ZM282 51H302C302 38 285 38 282 51Z');
    c.translate(2,0);
    ink(c,b.ink,
      'M332 46H324V31H332V19L352 14V31H371V46H352V63Q352 75 369 68V82C351 91 332 85 332 67Z');
  },
  IGNITE(c,b){
    c.translate(1,0);c.scale(.94,1);
    c.transform(1,0,-.27,1,13,0);
    ink(c,b.ink,
      'M35 20H61V80H35ZM70 36L86 20H148V37H96V63H123V55H107V43H148V80H86L70 65Z'+
      'M157 20H180L210 52V20H232V80H210L179 48V80H157ZM241 20H267V80H241Z'+
      'M276 20H339V37H320V80H295V37H276ZM347 20H401V36H369V43H398V56H369V64H401V80H347Z');
  },
  REEF(c,b){
    // Repeat a single bowl so the two e counters and terminals match.
    ink(c,b.ink,'M25 78V50Q25 24 71 24H87V40H75Q52 40 52 52V78Z');
    for(const x of [95,192]){
      c.save();c.translate(x,0);
      ink(c,b.ink,'M88 57H27Q33 71 68 60L84 69Q66 79 45 78Q0 78 0 51Q0 23 45 23Q88 23 88 57ZM27 45H61Q61 36 44 36Q27 36 27 45Z');
      c.restore();
    }
    ink(c,b.ink,'M301 78V47H289V32H301Q308 7 375 14L373 29Q338 23 330 32H363V47H329V78Z');
  },
  STEEL(c,b){
    // Eight-unit side bearings. The Es use one die and the same corner cuts.
    ink(c,b.ink,
      'M28 17H84L89 22V34H41V42H80L89 51V74L80 83H24L19 78V66H67V58H28L19 49V26Z'+
      'M102 17H162L167 22V35H144V83H120V35H97V22Z');
    for(const x of [175,246]){
      c.save();c.translate(x,0);
      ink(c,b.ink,'M5 17H63V34H23V42H57V58H23V66H63V83H5L0 78V22Z');
      c.restore();
    }
    ink(c,b.ink,'M317 17H341V65H381V78L376 83H322L317 78Z');
  },
  TURBO(c,b){
    // Slab terminals and a shared rake unite the capital and the rounded bowls.
    c.transform(1,0,-.26,1,13,0);
    ink(c,b.ink,
      'M22 16H99V42H85V31H73V70H83V84H39V70H49V31H36V42H22Z'+
      'M107 36H135V62C135 76 155 74 155 59V49H148V36H176V71H180V84H156V78C141 91 114 87 114 66V49H107Z'+
      'M188 36H214V45Q221 33 240 35V52Q215 49 215 66V71H226V84H188V71H194V49H188Z'+
      'M244 15H272V41C292 25 317 40 317 59C317 82 292 94 271 79V84H251V28H244ZM272 60C272 75 296 75 296 60C296 45 272 45 272 60Z'+
      'M357 34C400 34 400 86 357 86C314 86 314 34 357 34ZM357 48C342 48 342 72 357 72C372 72 372 48 357 48Z');
  },
  RAPID(c,b){
    c.transform(.94,0,-.294,1,39,17);
    ink(c,b.ink,'M0 66V0H51Q77 0 77 21Q77 39 56 43Q64 55 84 66H55Q37 54 28 31H45Q54 31 54 23Q54 16 45 16H23V66Z');
    ink(c,b.ink,
      'M92 66L117 0H147L172 66H148L132 18L116 66Z'+
      'M180 66V0H230Q256 0 256 23Q256 46 230 46H203V66ZM203 16V30H225Q233 30 233 23Q233 16 225 16Z'+
      'M265 0H288V66H265ZM298 0H333Q374 0 374 33Q374 66 333 66H298ZM321 16V50H331Q350 50 350 33Q350 16 331 16Z');
  },
  ORBIT(c,b){
    c.translate(-5,0);
    ink(c,b.ink,
      'M73 29C136 29 136 83 73 83C10 83 10 29 73 29ZM73 43C46 43 46 69 73 69C100 69 100 43 73 43Z'+
      'M128 81V55Q128 28 190 30V46Q156 45 156 59V81Z'+
      'M198 14H226V34Q236 29 248 29C307 29 305 83 245 83Q198 83 198 55ZM245 43C218 43 218 69 245 69C272 69 272 43 245 43Z'+
      'M300 36H325V81H300ZM342 19H367V33H386V48H367V58Q367 68 385 67V81Q342 84 342 61V48H333V33H342Z');

  },
  LYNX(c,b){
    ink(c,b.ink,
      'M14 10L53 20L66 65L111 62L88 82H34ZM80 19H117L144 44L169 19H205L159 61L157 82H127L125 61Z'+
      'M209 19H238L267 54L274 19H302L288 82H262L231 48L227 82H197Z'+
      'M310 19H336L350 41L386 15L364 53L383 82H349L336 65L324 82H297L326 51Z');
  },
  CINDER(c,b){
    fit(c,b.ink,'CINDER',slab,27,27,346,46,0,3);
    ink(c,b.spot,'M27 12H373V17H27ZM27 83H373V88H27Z');
  },
  QUARTZ(c,b){
    // A jeweller's Q, with the tail continuing underneath the small caps.
    ink(c,b.ink,'M64 13C124 13 124 78 64 78C4 78 4 13 64 13ZM64 19C35 19 35 72 64 72C93 72 93 19 64 19Z');
    fit(c,b.ink,'UARTZ',roman,112,25,263,49,0,1.2);
    ink(c,b.spot,'M48 53Q66 50 82 65Q100 82 134 81Q104 97 76 74Q60 59 48 53Z');
  },
  RUSH(c,b){
    c.translate(5,5);c.scale(.97,.93);
    ink(c,b.ink,
      'M28 32L98 17Q162 10 108 53L120 71L91 74L73 53L52 79L18 84L52 42L36 45ZM84 34L70 50Q106 39 102 32Z'+
      'M154 22L187 16L151 58Q147 65 171 53L205 17L236 13L196 60Q180 77 131 73Q112 69 135 42Z'+
      'M303 12L291 28L251 34L283 49L265 69L197 74L219 57L255 53L223 41L242 21Z'+
      'M311 16L340 11L322 34L348 31L365 12L393 8L344 65L316 69L337 45L310 49L294 70L272 73Z');
  },
  MAXX(c,b){
    c.translate(3,0);c.scale(.965,1);
    c.transform(1,0,-.15,1,7,0);
    ink(c,b.ink,
      'M26 81V19H62L83 51L102 19H139V81H110V48L90 81H74L54 48V81Z'+
      'M145 81L167 19H193L215 81H191L180 41L169 81ZM221 19H246L259 35L272 19H297L272 50L297 81H272L259 65L246 81H221L246 50Z');
    ink(c,b.spot,'M305 19H330L343 35L356 19H381L356 50L381 81H356L343 65L330 81H305L330 50Z');
  },
  FROST(c,b){
    fit(c,b.ink,'FROST',wide,20,20,360,60,0,2);
  },
  SURGE(c,b){
    ink(c,b.ink,'M15 83L43 56L83 51L46 38L65 20L140 9L120 29L79 34L116 46L92 67Z');
    fit(c,b.ink,'urge',round,117,23,263,66,.3,4);
  },
  RALLY(c,b){
    // The two Ls share a rolled heel and a swept terminal.
    c.transform(1,0,-.23,1,11.5,0);
    ink(c,b.ink,
      'M24 83V17H71Q96 17 96 37Q96 53 79 58L92 83H67L49 49H62Q73 49 73 40Q73 32 62 32H47V83Z'+
      'M100 83L125 27Q130 17 142 17H162L188 83H164L160 71H128L123 83ZM135 55H154L146 32Z'+
      'M194 17H217V65H253L248 83H209Q194 83 194 68Z'+
      'M258 17H281V65H317L312 83H273Q258 83 258 68Z'+
      'M298 17H325L339 40L355 17H382L351 58V83H327V58Z');
  },
  ION(c,b){
    ink(c,b.ink,'M30 17H66V83H30ZM125 15H203Q247 15 247 50Q247 85 203 85H125Q81 85 81 50Q81 15 125 15ZM132 33Q115 33 115 50T132 67H196Q213 67 213 50T196 33ZM265 83V17H295L343 56V17H374V83H344L295 44V83Z');
    ink(c,b.spot,'M153 50A11 11 0 1 0 175 50A11 11 0 1 0 153 50Z');
  },
  EMBER(c,b){
    fit(c,b.ink,'Ember',roman,25,17,350,66,.08,2.8);
  },
  NEON(c,b){
    // Both ends use the same N. The narrow pink tube sits inside the O.
    c.transform(1,0,-.15,1,7.5,0);
    const cap='M22 83V30C22 14 41 11 52 21L84 52V17H107V70C107 86 88 89 77 79L45 48V83Z';
    ink(c,b.ink,cap);
    ink(c,b.ink,'M194 17V34H144Q138 34 138 40V42H187V58H138V60Q138 66 144 66H194V83H138Q115 83 115 61V39Q115 17 138 17Z');
    ink(c,b.ink,'M234 16H251A34 34 0 0 1 251 84H234A34 34 0 0 1 234 16ZM234 27A23 23 0 0 0 234 73H251A23 23 0 0 0 251 27Z');
    ink(c,b.spot,'M234 32H251A18 18 0 0 1 251 68H234A18 18 0 0 1 234 32ZM234 42A8 8 0 0 0 234 58H251A8 8 0 0 0 251 42Z');
    c.translate(271,0);ink(c,b.ink,cap);
  },
  MOTOX(c,b){
    c.translate(1,0);c.scale(.94,1);
    c.transform(1,0,-.23,1,11,0);
    ink(c,b.ink,'M28 77V23H57L73 50L89 23H117V77H95V48L80 77H65L50 48V77Z'+
      'M156 22Q190 22 190 50T156 78Q122 78 122 50T156 22ZM156 36Q146 36 146 50T156 64Q166 64 166 50T156 36Z'+
      'M194 23H251V39H234V77H210V39H194ZM288 22Q322 22 322 50T288 78Q254 78 254 50T288 22ZM288 36Q278 36 278 50T288 64Q298 64 298 50T288 36Z');
    ink(c,b.spot,'M325 17H347L360 37L374 17H397L373 49L396 83H373L359 63L345 83H322L347 49Z');
  },
  TIDAL(c,b){
    ink(c,b.ink,'M23 37Q78 13 130 16L118 31L105 33L74 82H40L74 36L25 46Z');
    fit(c,b.ink,'idal',roman,117,18,265,64,.28,1);
  },
  POLAR(c,b){
    // A camera aperture between a P and the geometric small capitals.
    ink(c,b.ink,'M23 79V21H74Q97 21 97 40Q97 60 74 60H45V79ZM45 35V46H67Q75 46 75 40T67 35Z'+
      'M140 19C192 19 192 81 140 81C88 81 88 19 140 19ZM140 34C117 34 117 66 140 66C163 66 163 34 140 34Z'+
      'M185 21H207V63H233V79H185ZM239 79L266 21H291L317 79H294L278 38L261 79ZM323 79V21H363Q383 21 383 40Q383 51 370 56L388 79H363L341 50V79ZM341 35V47H356Q363 47 363 41T356 35Z');
    ink(c,b.spot,'M140 39L144 46L151 50L144 54L140 61L136 54L129 50L136 46Z');
  },
  TORQUE(c,b){
    fit(c,b.ink,'TORQUE',wide,31,22,337,57,.09,1);
  },
  NITRO(c,b){
    c.translate(1,0);c.scale(.94,1);
    c.transform(1,0,-.23,1,12,0);
    ink(c,b.ink,'M31 81V19H58L88 53V19H112V81H86L55 47V81ZM122 19H148V81H122ZM156 19H229V36H205V81H179V36H156Z'+
      'M236 81V19H284Q308 19 308 39Q308 52 293 57L308 81H279L261 48V81ZM261 33V46H276Q284 46 284 39T276 33Z'+
      'M351 17C404 17 404 83 351 83C298 83 298 17 351 17ZM351 31C327 31 327 69 351 69C375 69 375 31 351 31Z');
    ink(c,b.spot,'M341 50A10 10 0 1 0 361 50A10 10 0 1 0 341 50Z');
  },
  VOLTA(c,b){
    ink(c,b.ink,'M15 21H44L60 62L79 21H106L73 81H44ZM148 20C205 20 205 82 148 82C91 82 91 20 148 20ZM148 36C127 36 127 66 148 66C169 66 169 36 148 36Z'+
      'M198 21H224V64H260V81H198ZM238 21H318V38H294V81H268V38H238ZM301 81L334 21H360L387 81H363L347 40L329 81Z');
  },
  OCTANE(c,b){
    // The O repeats the octagonal fuel badge. Shear all six capitals together
    // so the cut corners and vertical gaps stay parallel at decal scale.
    c.transform(1,0,-.16,1,8,0);
    ink(c,b.ink,
      'M20 30L33 17H64L77 30V70L64 83H33L20 70ZM39 38V62L44 67H53L58 62V38L53 33H44Z'+
      'M84 30L97 17H127L139 29V43H120V37L116 33H108L103 38V62L108 67H116L120 63V57H139V71L127 83H97L84 70Z'+
      'M145 17H202V34H183V83H164V34H145Z'+
      'M193 83L212 17H240L259 83H239L236 71H216L213 83ZM220 56H232L226 32Z'+
      'M265 83V17H284L305 50V17H323V83H305L283 49V83Z'+
      'M331 17H382V33H350V42H377V57H350V67H382V83H331Z');
  },
  SUNJET(c,b){
    fit(c,b.ink,'Sunjet',round,26,14,348,72,.21,4);
  },
  VECTOR(c,b){
    c.translate(1,0);c.scale(.94,1);
    c.transform(1,0,-.15,1,8,0);
    ink(c,b.ink,'M15 22H37L54 63L71 22H94L66 78H40Z'+
      'M100 22H148V36H116V43H143V56H116V64H148V78H100ZM155 35L168 22H210V37H176V63H210V78H168L155 65Z'+
      'M216 22H271V37H254V78H234V37H216ZM304 21Q334 21 334 50T304 79Q274 79 274 50T304 21ZM304 36Q294 36 294 50T304 64Q314 64 314 50T304 36Z'+
      'M340 78V22H377Q396 22 396 40Q396 53 383 56L398 78H375L359 50V78ZM359 35V46H370Q377 46 377 40T370 35Z');
  },
  ALPYROX(c,b){
    // Alpine equipment. The open A and crossing ski tip echo the ridge.
    c.translate(4,0);c.scale(.948,1);c.transform(1,0,-.18,1,10,0);
    ink(c,b.ink,
      'M17 78L45 20H63L79 78H61L52 37L35 78ZM83 20H100V64H126L121 78H83Z'+
      'M129 78V20H162Q182 20 182 40Q182 60 162 60H146V78ZM146 33V47H158Q165 47 165 40Q165 33 158 33Z'+
      'M185 20H202L211 41L222 20H239L219 57V78H202V57Z'+
      'M243 78V20H276Q296 20 296 39Q296 53 283 57L297 78H277L260 50V78ZM260 33V46H273Q279 46 279 39Q279 33 273 33Z'+
      'M329 19Q357 19 357 49Q357 79 329 79Q301 79 301 49Q301 19 329 19ZM329 33Q318 33 318 49Q318 65 329 65Q340 65 340 49Q340 33 329 33Z');
    ink(c,b.spot,'M358 20H374L399 78H383Z');
    ink(c,b.ink,'M354 78L384 20H401L371 78Z');
  },
  VEKZIN(c,b){
    // Sharp terminals and a continuous diagonal through the central Z.
    ink(c,b.ink,'M26 18L57 21L58 61L84 21H109L66 80H40Z'+
      'M118 21H164L153 35H127L124 42H149L139 55H119L115 65H143L132 79H91Z'+
      'M170 21H190L181 45L208 21H234L196 50L210 79H185L177 56L168 79H147Z'+
      'M289 21H310L287 79H266ZM316 21H336L345 54L358 21H380L354 79H335L326 46L313 79H292Z');
    ink(c,b.spot,'M242 21L284 15L245 63L264 60L257 79L213 85L251 38L229 41Z');
  },
  AXOVIK(c,b){
    // Precision tooling. Machined bowls with one offset registration dot.
    ink(c,b.ink,
      'M26 54Q26 29 51 29H87V78H68V72Q61 79 48 79Q26 79 26 54ZM45 54Q45 65 57 65Q68 65 68 54V43H57Q45 43 45 54Z'+
      'M93 29H114L125 43L136 29H156L136 53L157 78H135L124 64L112 78H93L112 53Z'+
      'M190 28C213 28 222 35 222 54C222 73 213 80 190 80C167 80 158 73 158 54C158 35 167 28 190 28ZM190 42Q178 42 178 54Q178 66 190 66Q202 66 202 54Q202 42 190 42Z'+
      'M224 29H244L255 61L267 29H287L266 78H244ZM293 29H312V78H293ZM320 11H339V47L355 29H378L354 52L380 78H355L339 59V78H320Z');
    ink(c,b.spot,'M293 11H312V23H293Z');
  },
  FERROZIK(c,b){
    // Foundry lettering with stepped slab feet and a hot-metal keyline.
    ink(c,b.ink,'M13 22L22 13H378L387 22V78L378 87H22L13 78ZM17 24V76L24 83H376L383 76V24L376 17H24Z');
    c.translate(25,24);c.scale(.965,1);
    ink(c,b.ink,
      'M0 0H42V17H32V11H18V22H33V32H18V42H24V52H0V42H4V10H0Z'+
      'M46 0H88V16H78V10H64V21H78V31H64V42H78V36H88V52H46V42H50V10H46Z'+
      'M93 0H129L137 8V24L130 30L137 42H140V52H124L115 32H111V42H114V52H93V42H97V10H93ZM111 10V22H123V10Z'+
      'M143 0H179L187 8V24L180 30L187 42H190V52H174L165 32H161V42H164V52H143V42H147V10H143ZM161 10V22H173V10Z'+
      'M194 8L202 0H230L238 8V44L230 52H202L194 44ZM208 11V41H224V11Z'+
      'M243 0H285V10L261 42H275V36H285V52H243V42L267 10H253V16H243ZM290 0H312V10H308V42H312V52H290V42H294V10H290Z'+
      'M317 0H338V10H335V22L346 10H343V0H364V10H361L348 24L362 42H365V52H344V42H347L335 28V42H338V52H317V42H321V10H317Z');
  },
  KRESTIVO(c,b){
    // The long leg of the K clears both the R and the baseline.
    fit(c,b.ink,'RESTIVO',roman,92,24,287,43);
    ink(c,b.spot,'M18 86H379V91H18Z');
    ink(c,b.ink,'M17 14H53V18Q45 18 45 24V45Q74 19 61 18V14H87V18Q78 19 57 40C71 56 72 74 102 76Q73 88 60 66L45 47V63Q45 68 53 68V72H17V68Q26 68 26 62V24Q26 18 17 18Z');
  },
  BEXOLT(c,b){
    // Power electronics. Slight overshoot on the orange X.
    c.transform(1,0,-.23,1,12,0);
    ink(c,b.ink,
      'M25 22H69Q88 22 88 36Q88 46 78 49Q90 51 90 62Q90 78 70 78H25ZM45 34V44H62Q68 44 68 39T62 34ZM45 55V66H64Q70 66 70 60T64 55Z'+
      'M96 22H149V35H116V43H145V56H116V65H149V78H96Z'+
      'M250 21C274 21 283 28 283 50C283 72 274 79 250 79C227 79 217 72 217 50C217 28 227 21 250 21ZM250 35Q238 35 238 50T250 65Q262 65 262 50T250 35Z'+
      'M288 22H309V64H331V78H288ZM315 22H376V36H358V78H337V36H315Z');
    ink(c,b.spot,'M156 22H176L185 36L195 22H215L196 50L215 78H195L185 64L176 78H156L174 50Z');
  },
  ZINORBI(c,b){
    // Broadcast equipment. Soft modular arches, paired orange transmitters.
    ink(c,b.ink,'M22 31H71Q84 31 78 43L50 66H79V80H29Q15 80 23 67L51 45H22Z'+
      'M87 31H106V80H87ZM114 80V54Q114 30 143 30Q172 30 172 54V80H153V54Q153 44 143 44Q133 44 133 54V80Z'+
      'M209 29C249 29 249 82 209 82C169 82 169 29 209 29ZM209 44C194 44 194 67 209 67C224 67 224 44 209 44Z'+
      'M246 80V55Q246 29 283 30V46Q265 44 265 57V80Z'+
      'M289 12H308V35C334 20 354 40 348 62C341 91 289 87 289 56ZM319 44C304 44 304 67 319 67C334 67 334 44 319 44ZM356 31H375V80H356Z');
    ink(c,b.spot,'M96.5 7A9 9 0 1 1 96.49 7ZM365.5 7A9 9 0 1 1 365.49 7Z');
  },
  POMZIK(c,b){
    // Pop audio. Bouncing caps, soft counters and a star over the i.
    ink(c,b.ink,
      'M30 79L23 32Q22 21 32 20L53 17C90 12 94 67 52 64L54 76Q54 85 42 86Q31 88 30 79ZM46 35L48 49Q63 49 62 40Q61 33 46 35Z'+
      'M116 28C156 28 156 85 116 85C76 85 76 28 116 28ZM116 44C102 44 102 69 116 69C130 69 130 44 116 44Z'+
      'M152 74L157 31Q158 20 169 20Q179 20 184 31L193 49L204 28Q208 17 219 18Q229 19 229 29L234 72Q235 81 223 82Q212 82 212 73L211 50L202 71Q193 86 184 71L175 51L173 75Q172 84 161 83Q151 82 152 74Z'+
      'M246 27L286 30Q301 31 294 45L267 67L286 68Q299 70 293 83L247 81Q232 80 239 66L265 44L246 43Q234 40 246 27Z'+
      'M302 43L322 43L324 74Q324 84 314 84Q303 84 303 75Z'+
      'M329 28Q328 17 339 16Q349 15 350 26L351 42L365 22Q376 12 383 27L364 50L385 70Q381 88 365 77L352 62L353 73Q353 82 343 83Q332 84 332 73Z');
    ink(c,b.spot,'M311 7L316 15L324 16L318 23L320 32L311 28L303 33L304 23L298 17L307 15Z');
  },
  FURY(c,b){
    c.translate(5,4);c.scale(.975,.92);
    // Hand-cut brush script. The Y tail sweeps back under the word.
    ink(c,b.ink,
      'M15 34Q63 15 124 13L107 29L82 32L72 45L110 39L95 55L60 60L41 84L13 91L53 36L21 41Z'+
      'M141 20L172 15L138 57Q132 70 154 55L186 17L211 15L174 64Q158 78 124 75Q102 70 117 49Z'+
      'M222 17Q295 1 293 25Q291 38 253 49L265 57L246 61L224 50L212 67L188 69L228 27L216 29ZM231 39Q266 32 263 25L243 27Z'+
      'M301 15L328 13L323 36L360 10L387 12L320 58L307 78Q190 81 83 94Q160 77 287 66L301 49Z');
  }
};

const plaques:Record<string,string>={
  REEF:'M9 48Q9 6 71 6H336Q393 6 393 48Q393 97 329 97H61Q9 97 9 48Z',
  QUARTZ:'M2 51L17 4H390L398 51L382 96H22Z',
  RUSH:'M1 97L22 11L399 2L375 90Z',
  TURBO:'M38 3H362Q399 3 399 50Q399 97 362 97H38Q1 97 1 50Q1 3 38 3Z',
  ORBIT:'M49 2H351A48 48 0 0 1 351 98H49A48 48 0 0 1 49 2Z',
  COBALT:'M2 23L20 4H380L398 23V77L380 96H20L2 77Z',
  STEEL:'M2 5H398V95H2Z',
  REDLINE:'M25 5H400L374 96H0Z',
  SUNJET:'M1 84L18 4H397L380 96H1Z',
  RALLY:'M1 95L20 5H399L380 95Z',
  RAPID:'M2 96L32 4H400L370 96Z',
  IGNITE:'M0 95L22 3H400L381 95Z',
  COMET:'M2 94L17 5H398L386 94Z',
  NITRO:'M1 95L25 5H400L376 95Z',
  VECTOR:'M1 95L12 4H399L384 95Z',
  AXOVIK:'M0 30L20 4H380L400 30V70L380 96H20L0 70Z',
  POMZIK:'M48 3H352A47 47 0 0 1 352 97H48A47 47 0 0 1 48 3Z',
  ALPYROX:'M0 95L19 5H400L382 95Z',
  VEKZIN:'M19 4H400L381 96H0Z',
  FERROZIK:'M3 20L20 3H380L397 20V80L380 97H20L3 80Z',
  ZINORBI:'M1 47Q1 3 42 3H371Q399 3 399 47Q399 97 366 97H36Q1 97 1 47Z',
  BEXOLT:'M0 95L19 50L13 5H400L381 50L387 95Z',
  FLASH:'M33 5H399L367 95H1Z',
  KRESTIVO:'M2 97V9L200 3L398 9V97Z',
  FURY:'M1 96L12 8L398 1L392 94Z',
  OCTANE:'M4 26L26 4H374L396 26V74L374 96H26L4 74Z',
};
// The painted panels on #42 supply the blue ground all the way to the stripes.
export function redlineLettering(c:Pen,x:number,y:number,w:number,h:number){
  c.save();
  c.translate(x-w/2,y-h/2);
  c.scale(w/400,h/100);
  lettering.REDLINE(c,brands.REDLINE);
  c.restore();
}

// Counteract the non-square decal scale so the dot is circular even on a wing.
function orbitDot(c:Pen,w:number,h:number,colour:string){
  const r=Math.min(11,12*w/(4*h));
  c.fillStyle=colour;c.beginPath();c.ellipse(312.5,19,r*4*h/w,r,0,0,Math.PI*2);c.fill();
}

export function orbitLettering(c:Pen,x:number,y:number,w:number,h:number,reverse=false){
  c.save();c.translate(x-w/2,y-h/2);c.scale(w/400,h/100);
  const b=brands.ORBIT;
  lettering.ORBIT(c,reverse?{...b,ink:b.ground}:b);
  orbitDot(c,w,h,reverse?b.ground:b.spot);
  c.restore();
}

export function rapidEmblem(c:Pen,x:number,y:number,size:number){
  c.save();c.translate(x-size/2,y-size/2);c.scale(size/100,size/100);
  ink(c,brands.RAPID.ground,brands.RAPID.symbol);
  c.restore();
}

export function rapidLettering(c:Pen,x:number,y:number,w:number,h:number,colour=brands.RAPID.ink){
  c.save();c.translate(x-w/2,y-h/2);c.scale(w/400,h/100);
  lettering.RAPID(c,{...brands.RAPID,ink:colour});
  c.restore();
}

function turbine(c:Pen,colour:string){
  const b=brands.TURBO;
  ink(c,colour,b.symbol);
  c.save();c.translate(47,52);
  const blade=new Path2D(b.detail);
  for(let i=0;i<6;i++){
    c.fill(blade);c.rotate(Math.PI/3);
  }
  c.beginPath();c.arc(0,0,6.5,0,Math.PI*2);c.fill();
  c.restore();
}

export function turboEmblem(c:Pen,x:number,y:number,size:number){
  c.save();c.translate(x-size/2,y-size/2);c.scale(size/100,size/100);
  turbine(c,brands.TURBO.ground);
  c.restore();
}

export function turboLettering(c:Pen,x:number,y:number,w:number,h:number,colour=brands.TURBO.ink){
  c.save();c.translate(x-w/2,y-h/2);c.scale(w/400,h/100);
  lettering.TURBO(c,{...brands.TURBO,ink:colour});
  c.restore();
}

export function steelBeam(c:Pen,x:number,y:number,size:number){
  c.save();c.translate(x-size/2,y-size/2);c.scale(size/100,size/100);
  ink(c,brands.STEEL.ground,brands.STEEL.symbol);
  c.restore();
}

export function steelLettering(c:Pen,x:number,y:number,w:number,h:number,colour=brands.STEEL.ink){
  c.save();c.translate(x-w/2,y-h/2);c.scale(w/400,h/100);
  lettering.STEEL(c,{...brands.STEEL,ink:colour});
  c.restore();
}

export function furyBird(c:Pen,x:number,y:number,size:number){
  c.save();
  c.translate(x-size/2,y-size/2);
  c.scale(size/100,size/100);
  ink(c,brands.FURY.ground,brands.FURY.symbol);
  ink(c,brands.FURY.spot,brands.FURY.detail);
  c.restore();
}

export function furyLettering(c:Pen,x:number,y:number,w:number,h:number,colour:string){
  c.save();
  c.translate(x-w/2,y-h/2);
  c.scale(w/400,h/100);
  lettering.FURY(c,{...brands.FURY,ink:colour});
  c.restore();
}

export function reefLettering(c:Pen,x:number,y:number,w:number,h:number){
  c.save();
  c.translate(x-w/2,y-h/2);
  c.scale(w/400,h/100);
  lettering.REEF(c,brands.REEF);
  c.restore();
}

export function igniteFlame(c:Pen,x:number,y:number,size:number){
  c.save();
  c.translate(x-size/2,y-size/2);
  c.scale(size/100,size/100);
  ink(c,brands.IGNITE.ground,brands.IGNITE.symbol);
  c.restore();
}

export function igniteLettering(c:Pen,x:number,y:number,w:number,h:number,invert=false){
  c.save();
  c.translate(x-w/2,y-h/2);
  c.scale(w/400,h/100);
  const b=brands.IGNITE;
  lettering.IGNITE(c,invert?{...b,ink:b.ground}:b);
  c.restore();
}

export function cometLettering(c:Pen,x:number,y:number,w:number,h:number){
  c.save();
  c.translate(x-w/2,y-h/2);
  c.scale(w/400,h/100);
  lettering.COMET(c,brands.COMET);
  c.restore();
}

// Invert both marks on a fluorescent panel without adding a plaque.
export function flashBolt(c:Pen,x:number,y:number,size:number){
  c.save();
  c.translate(x-size/2,y-size/2);
  c.scale(size/100,size/100);
  ink(c,brands.FLASH.ground,brands.FLASH.symbol);
  c.restore();
}

export function flashLettering(c:Pen,x:number,y:number,w:number,h:number,invert=false){
  c.save();
  c.translate(x-w/2,y-h/2);
  c.scale(w/400,h/100);
  const b=brands.FLASH;
  lettering.FLASH(c,invert?{...b,ink:b.ground}:b);
  c.restore();
}

// Single-colour lettering printed directly onto the wing.
export function wingLettering(c:Pen,name:"KING"|"NOVA"|"COBALT"|"REEF",x:number,y:number,w:number,h:number){
  c.save();
  c.translate(x-w/2,y-h/2);
  c.scale(w/400,h/100);
  const b=brands[name];
  lettering[name](c,{...b,ink:b.ground,spot:b.ground});
  c.restore();
}

// Direct printing keeps the bonnet and tail free of a decal background.
export function cobaltLettering(c:Pen,x:number,y:number,w:number,h:number){
  c.save();
  c.translate(x-w/2,y-h/2);
  c.scale(w/400,h/100);
  lettering.COBALT(c,brands.COBALT);
  c.restore();
}

export function wordmark(c:Pen,name:string,x:number,y:number,w:number,h:number,flip=false){
  const b=brands[name];
  c.save();
  c.translate(x,y);
  c.scale((flip?-w:w)/400,h/100);
  c.translate(-200,-50);
  const plate=new Path2D(plaques[name] || '');
  if(!plaques[name])plate.roundRect(2,3,396,94,12);
  c.fillStyle=b.ground;c.fill(plate);
  if(name==='ION'){
    c.strokeStyle=b.spot;
    c.lineWidth=4;c.stroke(plate);
  }
  lettering[name](c,b);
  if(name==='ORBIT')orbitDot(c,w,h,b.spot);
  c.restore();
}

export function sponsorBoard(c:Pen,name:string){
  const b=brands[name];
  c.fillStyle=b.ground;c.fillRect(0,0,1024,256);
  c.fillStyle=b.spot;
  switch(name){
    case 'REDLINE':
      // Let the name span the board. Its initial already carries the R.
      redlineLettering(c,512,128,1000,252);
      return;
    case 'RAPID':
      rapidLettering(c,512,128,956,239);
      return;
    case 'KING':
      emblem(c,name,153,131,202);
      wordmark(c,name,625,128,700,191);
      return;
    case 'KRESTIVO':
      c.globalAlpha=.25;
      c.fill(new Path2D('M0 14H1024V20H0ZM0 236H1024V242H0Z'));
      c.globalAlpha=1;
      c.fillRect(0,248,1024,8);
      break;

    case 'FLASH':
      // Crop the same diagonal at opposite corners, clear of the artwork.
      c.fill(new Path2D('M0 0H82L0 145ZM1024 256H942L1024 111Z'));
      emblem(c,name,165,128,201);
      flashLettering(c,606,128,720,191);
      return;
    case 'OCTANE':
    case 'ION':
      emblem(c,name,149,128,183);
      wordmark(c,name,622,128,678,178);
      return;
  }
  emblem(c,name,166,124,183);
  wordmark(c,name,610,126,696,183);
}
