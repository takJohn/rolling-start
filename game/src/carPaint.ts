import { teamPanels } from './teamPanels';
import { brands, orbitLettering, rapidEmblem, rapidLettering, turboEmblem, turboLettering, steelBeam, steelLettering, furyBird, furyLettering, reefLettering, igniteFlame, igniteLettering, cometLettering, flashBolt, flashLettering, emblem, wordmark, redlineLettering, cobaltLettering, wingLettering } from './sponsors';
import * as THREE from 'three';
import type { CarLivery } from './carMesh';

// Each panel gets a continuous UV chart. Leave gutters for the mipmaps.
export type Chart = [number, number, number, number];
export const panels = {
  tail: [4, 4, 1016, 372], side: [4, 388, 1016, 200],
  roof: [4, 600, 504, 334], hood: [516, 600, 504, 334],
  deck: [4, 946, 504, 134], wing: [4, 1094, 1016, 69],
  nose: [4, 1176, 1016, 277], back: [4, 1466, 504, 204],
  front: [516, 1466, 504, 204], quarter: [4, 1680, 1016, 190],
  right: [4, 1880, 1016, 126],
  body: [36, 2025, 8, 8], secondary: [180, 2025, 8, 8],
  accent: [324, 2025, 8, 8], ink: [468, 2025, 8, 8],
  alloy: [612, 2025, 8, 8], black: [756, 2025, 8, 8],
  white: [900, 2025, 8, 8]
} satisfies Record<string, Chart>;

const ink = '#0a1027', white = '#fffefa', alloy = '#a7b2c2';

const maps = new Map<string, THREE.CanvasTexture>();

function texture(canvas: HTMLCanvasElement) {
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

// Keep the rotation stable. KING, NOVA and COBALT are exclusive to their cars.
const partners=['KRESTIVO','TURBO','VECTOR','RUSH','SUNJET','TORQUE','ION','AXOVIK','POLAR','ORBIT','FLASH','QUARTZ'];
export function carSponsors({sponsor,number}: CarLivery) {
  const offset=sponsor==='REDLINE' ? partners.indexOf('TORQUE') : Number(number)%partners.length;
  const associates=partners.slice(offset).concat(partners.slice(0,offset)).filter(n=>n!==sponsor).slice(0,6);
  return {associates, wing:sponsor==='REDLINE' ? associates[0] : sponsor};
}

export function paintCar(livery: CarLivery, fullResolution: boolean) {
  const {number, primary, secondary, accent, spoiler} = livery;
  const scale = fullResolution ? 1 : .375;
  const key = [livery.sponsor, number, primary, secondary, accent, spoiler, scale].join('|');
  const existing = maps.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  const hero = livery.sponsor === 'REDLINE';
  canvas.width = 1024 * scale;
  canvas.height = 2048 * scale;
  const c = canvas.getContext('2d')!;
  c.scale(scale, scale);
  const team = livery.sponsor;
  const {associates,wing}=carSponsors(livery);
  const king = team==='KING';
  const nova = team==='NOVA';
  const cobalt = team==='COBALT';
  const flash = team==='FLASH';
  const comet = team==='COMET';
  const ignite = team==='IGNITE';
  const reef = team==='REEF';
  const fury = team==='FURY';
  const steel = team==='STEEL';
  const turbo = team==='TURBO';
  const rapid = team==='RAPID';
  const orbit = team==='ORBIT';
  const design=teamPanels[team];
  const brand=brands[team];
  const shoulder=brand.ground===primary ? secondary : primary;
  // Clip the stroke to each UV island so mipmaps cannot pick up its ends.
  function contour(edge:string,close:string,colour:string,box:Chart,ribbon?:number){
    const line=new Path2D(edge);
    c.save();c.beginPath();c.rect(...box);c.clip();
    c.lineJoin='round';
    c.fillStyle=colour;
    if(ribbon){
      c.strokeStyle=colour;c.lineWidth=ribbon;c.stroke(line);
    }else c.fill(new Path2D(edge+close+'Z'));
    if(design?.trim){
      c.strokeStyle=accent;c.lineWidth=design.trim;c.stroke(line);
    }
    c.restore();
  }
  type Color = string | CanvasGradient;
  function rect(fill: Color, x: number, y: number, w: number, h: number, radius = 0) {
    c.fillStyle = fill;
    if (!radius) c.fillRect(x, y, w, h);
    else {
      c.beginPath();
      c.roundRect(x, y, w, h, radius);
      c.fill();
    }
  }
  function poly(fill: Color, ...points: number[]) {
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(points[0],points[1]);
    for (let i = 2; i < points.length; i += 2) c.lineTo(points[i],points[i+1]);
    c.closePath();
    c.fill();
  }
  function gradient(y: number, h: number, ...colors: string[]) {
    const g = c.createLinearGradient(0, y, 0, y+h);
    colors.forEach((color, i) => g.addColorStop(i/(colors.length-1), color));
    return g;
  }
  let reverse = false;
  function text(word: string, x: number, y: number, size: number, width: number,
    color = white, outline = ink, stroke = .13) {
    c.save();
    c.translate(x, y);
    if (reverse) c.scale(-1,1);
    c.transform(1, 0, -.19, 1, 0, 0);
    c.font = '900 ' + size + 'px Impact, "Arial Black", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = size * stroke;
    c.strokeStyle = outline;
    if (stroke) c.strokeText(word, 0, 0, width);
    c.fillStyle = color;
    c.fillText(word, 0, 0, width);
    c.restore();
  }
  function bolt(x: number, y: number, r = 4) {
    rect(ink,x-r-1,y-r-1,2*r+2,2*r+2,r);
    rect(alloy,x-r,y-r,2*r,2*r,r);
    rect(white,x-r,y-r,r*1.7,r,r*.4);
    rect(ink,x-r*.6,y-r*.2,r*1.2,r*.4);
  }
  rect(primary,0,0,1024,2048);
  // Tail panel. The light bar is separate geometry so it brightens under braking.
  rect(gradient(0,80,'#1d031bb0','#23031b22','#ffffff00'),0,0,1024,80);
  rect(gradient(115,55,'#3e012200','#3e012233','#3e012211'),0,115,1024,55);
  rect('#20031c66',0,166,1024,9);
  rect('#ffffffaa',0,175,1024,4);
  // Stroke one contour, then cover its outside half with the body colour.
  // All three boundaries follow the same curve through the corner.
  function sweep(path:string,width:number){
    const edge=new Path2D(path);
    for(const [colour,factor] of [[white,1],[accent,.83],[secondary,.66]] as const){
      c.strokeStyle=colour;c.lineWidth=width*factor;c.stroke(edge);
    }
    c.fillStyle=primary;c.fill(edge);
  }
  // Stroke the same edge twice inside the panel for a uniform inset at mitres.
  function steelPanel(d:string){
    const panel=new Path2D(d);
    c.save();c.clip(panel);
    c.fillStyle=secondary;c.fill(panel);
    c.lineJoin='miter';
    c.strokeStyle=accent;c.lineWidth=38;c.stroke(panel);
    c.strokeStyle=secondary;c.lineWidth=16;c.stroke(panel);
    c.restore();
  }
  if(hero){
    rect(primary,0,185,1024,148);
    c.save();
    c.beginPath();c.rect(0,185,1024,148);c.clip();
    rect(accent,0,203,1024,130);
    sweep('M-60 228C135 228 145 365 335 365H689C879 365 889 228 1084 228V450H-60Z',90);
    rect(gradient(205,128,'#ffffff1a','#fff0','#04052166'),0,203,1024,130);
    c.restore();
  }else if(orbit){
    for(const flip of [false,true]){
      c.save();if(flip){c.translate(1024,0);c.scale(-1,1);}
      c.fillStyle=secondary;
      c.fill(new Path2D('M0 189C132 189 129 303 380 333H0Z'));
      c.fillStyle=accent;
      c.fill(new Path2D('M0 244C76 244 112 316 279 333H0Z'));
      c.restore();
    }
  }else if(rapid){
    rect(secondary,0,185,1024,148);
    for(const flip of [false,true]){
      c.save();if(flip){c.translate(1024,0);c.scale(-1,1);}
      c.fillStyle=primary;
      c.fill(new Path2D('M0 184H480C202 184 119 219 0 219Z'));
      c.fillStyle=accent;
      c.fill(new Path2D('M0 235C140 235 168 310 389 332C172 332 88 286 0 286Z'));
      c.restore();
    }
  }else if(turbo){
    rect(secondary,0,185,1024,148);
    for(const flip of [false,true]){
      c.save();if(flip){c.translate(1024,0);c.scale(-1,1);}
      c.fillStyle=accent;
      c.fill(new Path2D('M0 263C152 263 117 327 357 333H0Z'));
      c.fillStyle=primary;
      c.fill(new Path2D('M0 185H340C172 185 165 228 0 228Z'));
      c.restore();
    }
  }else if(steel){
    c.save();c.beginPath();c.rect(0,185,1024,148);c.clip();
    steelPanel('M-50 192H120L224 296H800L904 192H1074V400H-50Z');
    c.restore();
  }else if(fury){
    rect(secondary,0,185,1024,148);
    for(const flip of [false,true]){
      c.save();if(flip){c.translate(1024,0);c.scale(-1,1);}
      c.fillStyle=primary;
      c.fill(new Path2D('M0 184H476Q243 184 0 257Z'));
      c.fillStyle=accent;
      c.fill(new Path2D('M0 268Q129 220 253 221Q86 252 0 323Z'));
      c.restore();
    }
  }else if(reef){
    for(const flip of [false,true]){
      c.save();if(flip){c.translate(1024,0);c.scale(-1,1);}
      c.fillStyle=secondary;
      c.fill(new Path2D('M0 193C128 193 124 333 332 333H0Z'));
      c.fillStyle=accent;
      c.fill(new Path2D('M0 273C66 273 76 319 195 333H0Z'));
      c.restore();
    }
  }else if(ignite){
    rect(secondary,0,185,1024,148);
    for(const flip of [false,true]){
      c.save();if(flip){c.translate(1024,0);c.scale(-1,1);}
      c.fillStyle=primary;
      c.fill(new Path2D('M0 184H500C202 184 196 209 86 234Q45 243 0 240Z'));
      c.fillStyle=accent;
      c.fill(new Path2D('M0 263C91 263 117 241 193 234C139 246 101 279 0 277Z'));
      c.restore();
    }
  }else if(comet){
    // Two tapered ends frame the rear wordmark.
    for(const flip of [false,true]){
      c.save();if(flip){c.translate(1024,0);c.scale(-1,1);}
      c.fillStyle=secondary;c.fill(new Path2D('M0 191C95 191 146 289 341 333H0Z'));
      c.fillStyle=accent;c.fill(new Path2D('M0 274Q62 274 185 333H0Z'));
      c.restore();
    }
  }else if(flash){
    rect(secondary,0,185,1024,148);
    for(const flip of [false,true]){
      c.save();if(flip){c.translate(1024,0);c.scale(-1,1);}
      poly(secondary,0,130,117,130,220,185,0,185);
      poly(accent,0,193,232,193,85,333,0,333);
      c.restore();
    }
  }else if(cobalt){
    // Matched facets wrap the outer edges of the bumper.
    for(const flip of [false,true]){
      c.save();if(flip){c.translate(1024,0);c.scale(-1,1);}
      poly(secondary,0,192,145,192,256,256,123,333,0,333);
      poly(accent,0,271,131,271,88,296,0,296);
      c.restore();
    }
  }else if(nova){
    // The shoulder tapers into the lower edge, leaving a white field for the name.
    for(const flip of [false,true]){
      c.save();if(flip){c.translate(1024,0);c.scale(-1,1);}
      const curve=new Path2D('M0 194C130 194 152 314 338 333H0Z');
      c.fillStyle=secondary;c.fill(curve);
      c.fillStyle=accent;c.fill(new Path2D('M0 251C95 251 121 323 270 333H0Z'));
      c.restore();
    }
  }else if(king){
    // The two rear corner ribbons share a centreline with the side stripes.
    rect(primary,0,185,1024,148);
    for(const side of [false,true]){
      c.save();if(side){c.translate(1024,0);c.scale(-1,1);}
      c.beginPath();c.rect(0,185,512,148);c.clip();
      const edge=new Path2D('M-35 217C138 217 125 315 292 353');
      c.strokeStyle=secondary;c.lineWidth=58;c.stroke(edge);
      c.strokeStyle=primary;c.lineWidth=24;c.stroke(edge);
      c.strokeStyle=accent;c.lineWidth=14;c.stroke(edge);
      c.restore();
    }
  }else if(design){
    rect(brand.ground,0,0,1024,333);
    for(const flip of [false,true]){
      c.save();if(flip){c.translate(1024,0);c.scale(-1,1);}
      contour(design.tail,'H-10',shoulder,[0,181,335,152]);
      c.restore();
    }
  }
  rect(ink,0,333,1024,49);
  rect('#353b4e',0,335,1024,3);
  for (let side=0;side<2;side++) {
    c.save();
    if (side) {c.translate(1024,0); c.scale(-1,1);}
    rect(gradient(36,118,'#230621','#500010','#ffe0ad'),30,36,291,118,22);
    rect('#04091b',34,41,283,108,19);
    rect(gradient(47,89,'#56647c','#4d090e','#300414'),42,47,268,94,13);
    for (let i=0;i<3;i++) {
      const x = 49+85*i;
      rect(gradient(52,81,'#ff7d53','#d11019','#7a0014','#fc1118','#690019'),x,52,80,81,10);
      rect('#ffb397',x+6,55,68,6,3);
      rect('#21081c',x+5,66,70,49,6);
      for(let j=0;j<8;j++) rect('#ff6747',x+j*8+10,104,5,6,2);
      rect(i===2?'#ffcab0':'#ff4330',x+7,118,66,8,4);
    }
    for(let i=0;i<3;i++) rect('#23293e',260,343+i*10,252,4);
    rect(gradient(339,30,'#b3bccd','#434755','#82848d'),55,339,143,30,13);
    rect('#060714',60,344,133,22,10);
    for (const x of [22,333]) bolt(x,153);
    c.restore();
  }
  if(hero){
    // Leave the centre of the light bar to the race number.
    for(const [i,x] of [462,562].entries()) text(number[i],x,93,132,100,ink,secondary,.18);
    for(const [i,x] of [462,562].entries()) text(number[i],x,93,132,100,white,ink,.105);
    redlineLettering(c,512,267,451,122);
  }else if(design){
    emblem(c,team,number.length===1?450:425,91,128);
    text(number,number.length===1?578:595,95,107,136,brand.ink,brand.ground,0);
    wordmark(c,team,512,257,476,125);
  }else if(orbit){
    emblem(c,team,423,95,145);
    text(number,591,96,110,134,accent,primary,0);
    orbitLettering(c,512,256,481,123);
  }else if(rapid){
    rapidEmblem(c,427,94,126);
    text(number,589,95,110,135,secondary,secondary,0);
    rapidLettering(c,512,253,481,120);
  }else if(turbo){
    turboEmblem(c,422,91,133);
    text(number,589,96,107,137,accent,accent,0);
    turboLettering(c,512,259,505,134);
  }else if(steel){
    steelBeam(c,425,92,115);
    text(number,590,96,110,141,secondary,secondary,0);
    steelLettering(c,512,238,467,115,secondary);
  }else if(fury){
    furyBird(c,453,94,142);
    text(number,589,94,117,112,accent,secondary,.09);
    furyLettering(c,512,261,472,126,primary);
  }else if(reef){
    emblem(c,team,426,92,139);
    text(number,589,95,108,132,white,primary,0);
    reefLettering(c,512,260,506,131);
  }else if(ignite){
    igniteFlame(c,424,94,123);
    text(number,586,96,108,132,secondary,secondary,0);
    igniteLettering(c,512,263,496,136);
  }else if(comet){
    emblem(c,team,429,91,137);
    text(number,592,96,104,132,white,primary,0);
    cometLettering(c,512,256,496,130);
  }else if(flash){
    flashBolt(c,454,95,135);
    text(number,586,97,119,106,secondary,secondary,0);
    flashLettering(c,512,260,499,126);
  }else if(cobalt){
    emblem(c,team,428,91,129);
    text(number,590,95,108,132,accent,primary,.08);
    cobaltLettering(c,512,259,472,129);
  }else if(nova){
    emblem(c,team,430,91,120);
    text(number,593,95,106,130,accent,accent,0);
    wordmark(c,team,512,256,473,124);
  }else{
    emblem(c,team,king?452:490,king?94:88,king?127:136);
    text(number,king?598:635,100,king?125:95,108,white);
    wordmark(c,team,512,king?261:271,king?425:374,110);
  }
  const shade = c.createLinearGradient(0,0,1024,0);
  for(const [u,a] of [[0,.63],[.07,.16],[.19,0],[.81,0],[.93,.12],[1,.56]]) {
    shade.addColorStop(u, 'rgba(15,5,21,'+a+')');
  }
  rect(shade,0,0,1024,380);

  // Both sides follow the same stripes. Only the typography is reversed
  // in the second chart so that it reads naturally on the passenger door.
  for (const right of [false,true]) {
    c.save();
    reverse=right;
    if (right) {
      c.translate(0,1880);
      c.scale(1,126/200);
      c.translate(0,-388);
    }
    rect(primary,0,386,1024,205);
    rect(gradient(389,196,'#fffbfb66','#fff0','#fff0','#17042555'),0,388,1024,200);
    if(orbit){
      // The crest wraps the wheel opening and meets the rear band at the seam.
      c.fillStyle=secondary;
      c.fill(new Path2D('M0 505C266 568 494 516 681 453Q872 389 1024 493V587H0Z'));
      c.fillStyle=accent;
      c.fill(new Path2D('M0 534C307 592 513 556 691 482Q876 405 1024 522V587H0Z'));
    }else if(rapid){
      // One continuous band, narrow at the nose and broad over the rear wheel.
      c.fillStyle=secondary;
      c.fill(new Path2D('M0 509C422 526 548 511 734 444C860 399 929 507 1024 507V584H0Z'));
      c.fillStyle=accent;
      c.fill(new Path2D('M0 521C421 538 550 523 739 457C859 415 928 519 1024 519V548C910 548 853 450 749 487C539 562 416 550 0 534Z'));
    }else if(turbo){
      // The red band curls over the rear arch above the midnight-blue sill.
      c.fillStyle=secondary;
      c.fill(new Path2D('M0 505C364 500 477 558 681 460C805 401 924 423 1024 511V587H0Z'));
      c.fillStyle=accent;
      c.fill(new Path2D('M0 535C312 524 523 618 765 460Q911 422 1024 532V587H0Z'));
    }else if(steel){
      c.save();c.beginPath();c.rect(0,388,1024,200);c.clip();
      steelPanel('M-40 508H576L681 430H905L994 496H1064V640H-40Z');
      c.restore();
    }else if(fury){
      // A single swept wing climbs behind the door and rolls over the arch.
      c.fillStyle=secondary;
      c.fill(new Path2D('M0 509C408 567 524 443 818 424Q936 419 1024 525V578H0Z'));
      c.fillStyle=accent;
      c.fill(new Path2D('M0 536C369 588 513 484 763 451Q579 512 458 578H0Z'));
      c.fill(new Path2D('M905 455Q987 490 1024 534V569Q980 507 905 455Z'));
    }else if(reef){
      // Swells dip under the number and lift over the wheel arches.
      c.fillStyle=secondary;
      c.fill(new Path2D('M0 507C221 452 420 578 570 511S811 394 1024 495V578H0Z'));
      c.fillStyle=accent;
      c.fill(new Path2D('M0 544C250 481 412 648 702 463C644 533 521 567 439 578H0Z'));
      c.fill(new Path2D('M887 454Q961 463 1024 539V578H911Q979 511 887 454Z'));
    }else if(ignite){
      // The lower flame splits behind the door, above the exhaust.
      c.fillStyle=secondary;
      c.fill(new Path2D('M0 505C312 542 475 547 626 467Q694 430 773 431C701 447 701 492 642 505C765 509 909 378 1024 520V578H0Z'));
      c.fillStyle=accent;
      c.fill(new Path2D('M0 528C286 556 456 560 582 538C458 573 260 568 0 540Z'));
      c.fill(new Path2D('M915 470Q981 498 1024 533V543Q975 499 915 470Z'));
    }else if(comet){
      // The trail rises from the sill over the rear arch, tapering behind the number.
      c.fillStyle=secondary;
      c.fill(new Path2D('M0 511C370 527 513 559 702 466Q871 392 1024 493V578H0Z'));
      c.fillStyle=accent;
      c.fill(new Path2D('M0 542C313 569 543 579 748 476Q612 582 296 578H0Z'));
      c.fill(new Path2D('M867 472Q965 517 1024 537V578H917Z'));
    }else if(flash){
      // A single bolt points forward from the rear haunch.
      poly(secondary,0,516,365,516,734,424,681,477,1024,460,1024,590,0,590);
      poly(accent,0,545,373,545,646,477,604,519,1024,498,1024,590,0,590);
    }else if(cobalt){
      // One folded band rises behind the door and follows the rear wheel arch.
      poly(secondary,0,506,535,506,677,424,901,424,1024,495,1024,557,879,474,700,474,558,556,0,556);
      poly(accent,0,553,557,553,699,471,880,471,1024,554,1024,572,875,486,704,486,562,568,0,568);
    }else if(nova){
      // A long taper over the arch replaces the repeated slashes.
      c.fillStyle=secondary;
      c.fill(new Path2D('M0 502C516 571 554 373 860 432Q939 448 1024 493V577H0Z'));
      c.fillStyle=accent;
      c.fill(new Path2D('M0 526C535 598 588 415 860 458Q939 473 1024 523V577H0Z'));
    }else if(king){
      // A single gold sweep with a recessed ruby stripe, mirrored on the far side.
      const belt=new Path2D('M-25 538C280 538 458 584 699 478C813 428 900 507 1050 507');
      c.strokeStyle=secondary;c.lineWidth=46;c.stroke(belt);
      c.strokeStyle=primary;c.lineWidth=19;c.stroke(belt);
      c.strokeStyle=accent;c.lineWidth=11;c.stroke(belt);
    }else if(hero){
      poly(accent,0,533,437,518,880,408,1024,408,1024,590,0,590);
      poly(secondary,0,517,410,505,860,400,1024,400,1024,422,872,422,435,539,0,551);
      poly(white,0,512,409,499,856,394,1024,394,1024,400,860,400,410,505,0,517);
      poly(white,858,427,901,427,1024,513,1024,536);
      poly(secondary,883,414,924,414,1024,480,1024,523);
      poly(primary,865,389,1024,389,1024,486);
      poly(primary,0,390,76,390,0,513);
      poly(primary,935,573,1024,473,1024,590,920,590);
      poly(secondary,923,573,1024,467,1024,477,940,573);
    }else if(design){
      contour(design.side,'V594H-10',secondary,[0,386,1024,202],design.ribbon);
    }
    rect(ink,0,577,1024,14);
    rect('#ffffff66',0,573,1024,3);
    rect('#21031488',390,404,2,157);
    rect('#21031488',661,404,2,157);
    rect('#fffa',394,403,265,2);
    text(number,515,490,178,217,ink,secondary,.19);
    text(number,515,490,178,217,white,ink,.105);
    // The rear arch reaches y=422 in the chart. Keep the front badge ahead of its tyre.
    wordmark(c,team,835,406,163,26,reverse);
    wordmark(c,team,58,485,88,26,reverse);
    for (const [i,name] of associates.entries()) {
      const x=305+(i%2)*36, y=450+Math.floor(i/2)*22;
      wordmark(c,name,x+17,y+11,34,18,reverse);
    }
    if(hero || king) for(let i=0;i<3;i++) {
      poly(ink,663+17*i,522,675+17*i,522,686+17*i,551,675+17*i,551);
      rect('#ffffff66',666+17*i,522,10,3);
    }
    rect('#293043',596,556,100,18,6);
    for(let i=0;i<2;i++) rect('#060716',601+47*i,560,43,10,4);
    for (let x=329;x<708;x+=27) bolt(x,582,2);
    c.restore();
  }
  reverse=false;
  // Roof and hood carry contrasting longitudinal coach lines.
  if(design)rect(brand.ground,512,595,512,344);
  for (const start of hero ? [0] : [0,512]) {
    for(let i=0;i<2;i++) {
      c.save(); c.translate(start+(i?512:0),0); c.scale(i?-1:1,1);
      if(orbit){
        c.fillStyle=secondary;c.fill(new Path2D('M0 595H60Q3 767 60 939H0Z'));
        c.fillStyle=accent;c.fill(new Path2D('M0 595H32Q-25 767 32 939H0Z'));
      }else if(rapid){
        rect(secondary,0,595,43,344);
        rect(accent,20,595,11,344);
      }else if(turbo){
        c.fillStyle=secondary;c.fill(new Path2D('M0 595H63Q8 736 54 939H0Z'));
        c.fillStyle=accent;c.fill(new Path2D('M0 595H24Q1 744 27 939H0Z'));
      }else if(steel){
        rect(secondary,0,595,49,344);
        rect(accent,31,595,10,344);
      }else if(fury){
        rect(secondary,0,595,50,344);
        c.fillStyle=accent;c.fill(new Path2D('M0 595H24Q28 785 0 928Z'));
      }else if(reef){
        c.fillStyle=secondary;c.fill(new Path2D('M0 595H57C10 726 69 849 42 939H0Z'));
        c.fillStyle=accent;c.fill(new Path2D('M0 595H22Q34 676 0 752Z'));
      }else if(ignite){
        rect(secondary,0,595,49,344);
        rect(accent,49,595,7,344);
      }else if(comet){
        c.fillStyle=secondary;c.fill(new Path2D('M0 595H63Q5 767 63 939H0Z'));
      }else if(flash){
        rect(secondary,0,595,48,344);
        rect(accent,48,595,15,344);
      }else if(cobalt){
        poly(secondary,0,595,35,595,35,688,61,733,61,801,35,846,35,939,0,939);
        poly(accent,35,595,45,595,45,685,71,730,71,804,45,849,45,939,35,939,35,846,61,801,61,733,35,688);
      }else if(nova){
        rect(secondary,0,595,52,344);
        rect(accent,52,595,13,344);
      }else if(king){
        rect(secondary,0,595,51,344);
        rect(accent,61,595,14,344);
      }else if(hero){
        rect(secondary,0,595,64,344);
        rect(accent,63,595,33,344);
        rect(white,96,595,6,344);
      }else if(design){
        contour(design.top,'H-10V590',start?shoulder:secondary,[0,595,90,344]);
      }
      c.restore();
    }
  }
  text(number,256,774,reef?323:351,reef?291:311,ink,secondary,.155);
  text(number,256,774,reef?323:351,reef?291:311,white,ink,.09);
  c.save();
  c.translate(1536,1534);
  c.rotate(Math.PI);
  if(hero){
    // The centre panel widens towards the nose to carry the full name.
    for(const side of [-1,1]){
      c.save();c.translate(768,0);c.scale(side,1);
      rect(primary,0,595,256,344);
      poly(secondary,0,595,177,595,253,939,0,939);
      poly(accent,0,595,134,595,210,939,0,939);
      poly(white,0,595,118,595,194,939,0,939);
      poly(accent,0,595,112,595,188,939,0,939);
      c.restore();
    }
    emblem(c,team,768,734,154);
    redlineLettering(c,768,867,335,105);
  } else if(design){
    emblem(c,team,768,719,181);
    wordmark(c,team,768,863,365,99);
  } else if(orbit){
    emblem(c,team,768,728,213);
    orbitLettering(c,768,865,378,101);
  } else if(rapid){
    rapidEmblem(c,768,724,193);
    rapidLettering(c,768,864,379,105,secondary);
  } else if(turbo){
    turboEmblem(c,768,720,178);
    turboLettering(c,768,863,375,106,secondary);
  } else if(steel){
    steelBeam(c,768,722,160);
    steelLettering(c,768,864,379,110,secondary);
  } else if(fury){
    furyBird(c,768,724,186);
    furyLettering(c,768,862,379,107,secondary);
  } else if(reef){
    emblem(c,team,768,721,188);
    reefLettering(c,768,868,385,109);
  } else if(ignite){
    igniteFlame(c,768,721,173);
    igniteLettering(c,768,864,382,112,true);
  } else if(comet){
    emblem(c,team,768,719,182);
    cometLettering(c,768,867,379,106);
  } else if(flash){
    flashBolt(c,768,725,161);
    flashLettering(c,768,858,364,107,true);
  } else if(cobalt){
    emblem(c,team,768,722,158);
    cobaltLettering(c,768,862,362,104);
  } else if(nova){
    emblem(c,team,768,724,156);
    wordmark(c,team,768,862,356,99);
  } else {
    emblem(c,team,768,king?737:704,king?167:147);
    wordmark(c,team,768,king?872:834,king?318:378,king?94:107);
  }
  c.restore();
  for(const x of [558,978]) {
    bolt(x,637,9);
    bolt(x,915,9);
    for(let i=0;i<6;i++) rect(ink,x-19,782+i*13,38,6,3);
  }
  rect(hero?accent:primary,0,944,512,142);
  for(let i=0;i<2;i++) {
    c.save(); if(i){c.translate(512,0); c.scale(-1,1);}
    if(hero){
      c.beginPath();c.rect(0,944,256,142);c.clip();
      sweep('M85 900C85 1030 175 1000 175 1120H-50V900Z',56);
    }else if(orbit){
      c.fillStyle=secondary;c.fill(new Path2D('M0 944H60Q95 1055 232 1086H0Z'));
      c.fillStyle=accent;c.fill(new Path2D('M0 944H32Q58 1035 137 1086H0Z'));
    }else if(rapid){
      rect(secondary,0,944,43,142);
      rect(accent,20,944,11,142);
    }else if(turbo){
      c.fillStyle=secondary;c.fill(new Path2D('M0 944H54Q76 1047 212 1086H0Z'));
      c.fillStyle=accent;c.fill(new Path2D('M0 944H27Q37 1047 103 1086H0Z'));
    }else if(steel){
      rect(secondary,0,944,49,142);
      rect(accent,31,944,10,142);
    }else if(fury){
      c.fillStyle=secondary;c.fill(new Path2D('M0 944H50Q64 1036 172 1086H0Z'));
    }else if(reef){
      c.fillStyle=secondary;c.fill(new Path2D('M0 944H42Q49 1045 148 1086H0Z'));
      c.fillStyle=accent;c.fill(new Path2D('M0 988Q19 1051 80 1086H0Z'));
    }else if(ignite){
      rect(secondary,0,944,49,142);
      rect(accent,49,944,7,142);
    }else if(comet){
      c.fillStyle=secondary;c.fill(new Path2D('M0 944H63Q89 1016 168 1086H0Z'));
      c.fillStyle=accent;c.fill(new Path2D('M0 944H31Q47 1034 92 1086H0Z'));
    }else if(flash){
      rect(secondary,0,944,48,142);
      rect(accent,48,944,15,142);
    }else if(cobalt){
      rect(secondary,0,944,35,142);
      rect(accent,35,944,10,142);
    }else if(nova){
      rect(secondary,0,944,52,142);
      rect(accent,52,944,13,142);
    }else if(king){
      rect(secondary,0,944,51,142);
      rect(accent,61,944,14,142);
    }else if(design){
      // Continue the roof border at its trailing width.
      c.save();c.beginPath();c.rect(0,944,108,142);c.clip();
      c.translate(0,1883);c.scale(1,-1);
      contour(design.top,'H-10V590',secondary,[0,797,108,142]);
      c.restore();
    }
    rect('#ffffff99',30,995,37,3);
    bolt(49,998,6);
    c.restore();
  }

  rect(spoiler,0,1090,1024,78);
  rect(gradient(1095,66,'#fff3','#fff0','#17031542'),0,1095,1024,66);
  rect('#ffffffbb',0,1095,1024,5);
  rect('#16042688',0,1157,1024,8);
  for(let s=0;s<2;s++) {
    c.save(); if(s){c.translate(1024,0); c.scale(-1,1);}
    if(hero){
      c.save();c.beginPath();c.rect(0,1094,180,69);c.clip();
      const tip=new Path2D('M-20 1090C90 1090 70 1171 186 1193');
      c.strokeStyle=accent;c.lineWidth=42;c.stroke(tip);
      c.strokeStyle=spoiler;c.lineWidth=9;c.stroke(tip);
      c.restore();
    }else if(king){
      poly(primary,12,1094,69,1094,116,1163,59,1163);
      poly(accent,85,1094,102,1094,149,1163,132,1163);
    }
    bolt(196,1126,5);
    c.restore();
  }
  if(orbit) orbitLettering(c,512,1128,339,70,true);
  else if(rapid) rapidLettering(c,512,1128,352,68);
  else if(turbo) turboLettering(c,512,1128,354,68);
  else if(wing==='STEEL') steelLettering(c,512,1128,356,69);
  else if(wing==='FURY') furyLettering(c,512,1128,333,65,accent);
  else if(wing==='IGNITE') igniteLettering(c,512,1128,382,72);
  else if(wing==='COMET') cometLettering(c,512,1128,367,70);
  else if(wing==='FLASH') flashLettering(c,512,1128,354,67);
  else if(wing==='KING'||wing==='NOVA'||wing==='COBALT'||wing==='REEF') wingLettering(c,wing,512,1128,reef?333:cobalt?382:nova?302:286,reef?72:66);
  else wordmark(c,wing,512,1128,design?351:310,design?69:60);

  // Front grille, paired headlamp lenses, inlet and splitter.
  rect(secondary,0,1296,1024,160);
  if(design){
    rect(brand.ground,0,1315,1024,118);
    if(design.trim)rect(accent,0,1315,1024,design.trim);
  }else if(orbit)rect(accent,0,1340,1024,98);
  else if(rapid)rect(accent,0,1314,1024,19);
  else if(turbo)rect(accent,0,1341,1024,98);
  else if(steel)rect(accent,0,1313,1024,12);
  else if(fury)rect(accent,0,1340,1024,76);
  else if(reef){rect(accent,0,1349,1024,84);}
  else if(ignite)rect(accent,0,1323,1024,9);
  else rect(king||cobalt||comet?primary:accent,0,1313,1024,143);
  if(comet)rect(accent,0,1321,1024,12);
  if(flash)rect(secondary,0,1296,1024,38);
  if(cobalt){
    rect(secondary,0,1296,1024,33);
    rect(accent,0,1329,1024,10);
  }
  if(king)rect(accent,0,1417,1024,10);
  rect(ink,0,1433,1024,27);
  rect(ink,341,1206,342,75,21);
  for(let i=0;i<5;i++) rect('#34405b',352,1216+i*12,320,4);
  emblem(c,team,512,1242,60);
  rect(ink,251,1321,522,104,16);
  for(let y=1331;y<1421;y+=12) rect('#32415a',259,y,506,3);
  for(let x=288;x<768;x+=37) rect('#10111c',x,1323,5,95);
  for(const x of [39,709]) {
    rect(ink,x,1198,276,95,19);
    for(let i=0;i<2;i++) {
      const offset=x+9+i*131;
      rect(gradient(1205,78,white,'#9ccaff',white,'#dfdcd7'),offset,1206,126,78,13);
      for(let j=0;j<11;j++) rect('#56627a55',offset+8+j*10,1221,2,53);
    }
  }
  if(design)text(number,129,1382,87,128,brand.ink,brand.ground,0);
  else if(orbit)text(number,129,1386,90,126,primary,accent,0);
  else if(rapid)text(number,129,1382,92,122,white,secondary,0);
  else if(turbo)text(number,129,1386,89,124,primary,accent,0);
  else if(steel)text(number,129,1378,94,126,white,secondary,0);
  else if(fury)text(number,129,1378,87,120,secondary,secondary,0);
  else if(reef)text(number,129,1374,91,125,primary,primary,0);
  else if(cobalt||flash||comet||ignite)text(number,129,1386,84,124);
  else text(number,129,1379,103,130);
  if(hero) redlineLettering(c,893,1376,201,62);
  else wordmark(c,team,893,1376,201,62);

  // Dark interior, bracing and laminated glass. Moving reflections are a second layer.
  for(let i=0;i<2;i++) {
    const x=i*512;
    rect(ink,x,1462,512,212);
    rect(gradient(1467,202,'#1b324e','#0e1b32','#081425','#030714'),x+13,1473,486,189,22);
    for(const s of [-1,1]) {
      c.save(); c.translate(x+256,0); c.scale(s,1);
      poly('#142234',119,1651,156,1651,142,1496,125,1496);
      rect('#141d2a',105,1530,74,87,16);
      rect('#080c16',90,1590,110,65,12);
      rect('#00071c',207,1476,10,185);
      rect('#708292',208,1480,2,177);
      for(let j=0;j<4;j++) bolt(211,1495+j*49,3);
      c.restore();
    }
    // Paint both tubes after the seats and uprights. One complete tube
    // crosses in front of the other, with a narrow highlight along its edge.
    for(const sign of [-1,1]) {
      c.save();
      c.translate(x+256,0);
      c.scale(sign,1);
      c.lineCap='round';
      for(const [stroke,width,offset] of [['#060f1f',14,0],['#455e7c',10,0],['#91aac0',3,-2.5]] as const) {
        c.strokeStyle=stroke;
        c.lineWidth=width;
        c.beginPath();
        c.moveTo(-181,1647+offset);
        c.lineTo(181,1488+offset);
        c.stroke();
      }
      c.restore();
    }
    if (i) {
      rect(ink,x+5,1467,501,45);
      wordmark(c,team,x+256,1490,266,42);
    } else {
      for(let j=0;j<7;j++) rect('#101a2a88',13,1494+j*23,486,1);
      rect('#080d14',208,1640,96,15,5);
      rect('#c63726',213,1644,86,5);
    }
  }
  rect(ink,0,1677,1024,200);
  rect(gradient(1685,176,'#355783','#10223d','#050b13'),14,1691,996,167,12);
  rect('#090d14',645,1684,38,183);
  rect('#435673',677,1685,4,178);
  for(let j=0;j<14;j++) rect('#080c1788',94+38*j,1693,5,164);
  for(let j=0;j<6;j++) rect('#080c17aa',73,1700+29*j,570,5);
  for(const [i,col] of [primary,secondary,accent,ink,alloy,'#06060e',white].entries()) {
    rect(col,i*144,2013,144,35);
  }
  const map = texture(canvas);
  // Full-size guest paints belong to one local car and are released on slot changes.
  if(!fullResolution || hero)maps.set(key,map);
  return map;
}

export function tyreMap() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const c = canvas.getContext('2d')!;
  c.translate(256,256);
  function disc(radius:number,color:string,x=0,y=0) {
    c.fillStyle=color;
    c.beginPath();
    c.arc(x,y,radius,0,Math.PI*2);
    c.fill();
  }
  disc(364,'#18191f');
  disc(248,'#373a41');
  disc(244,'#13141b');
  disc(232,'#1e2026');
  disc(181,'#11131d');
  disc(177,'#313238');
  disc(166,'#15151c');
  disc(161,'#e6eaf9');
  disc(156,'#7d8ea5');
  disc(151,'#cedae2');
  disc(144,'#091123');
  disc(132,'#313545');
  disc(122,'#939da7');
  for(let j=0;j<10;j++) {
    c.rotate(Math.PI/5);
    disc(28,'#d5e1ef',0,89);
    disc(25,'#050913',0,94);
  }
  disc(58,'#11141a');
  disc(48,'#323746');
  disc(25,'#151822');
  disc(16,'#93a1ba');
  for(let j=0;j<5;j++) {
    c.rotate(Math.PI*2/5);
    disc(10,'#090d18',0,39);
    disc(7,'#ffce2a',0,39);
  }
  c.fillStyle='#ffd543';
  c.font='900 42px Impact, Arial Black, sans-serif';
  c.textBaseline='middle';
  c.textAlign='center';
  for(const word of ['BLUEWATER','RACING']) {
    c.save();
    for(const [i,letter] of [...word].entries()) {
      c.save();
      c.rotate((i-(word.length-1)/2)*.185);
      c.fillText(letter,0,-207,33);
      c.restore();
    }
    c.restore();
    c.rotate(Math.PI);
  }
  return texture(canvas);
}
