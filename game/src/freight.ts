import { paintRidgePanel } from './ridgeLogo';
import * as T from 'three';
import type { SpeedwayTrack } from './track';

type V=T.Vector3;
export interface CanyonKit {
  root:T.Group;
  count:()=>number;
  plume:(count:number,color:number,opacity:number)=>T.InstancedMesh;
  box:(p:V,w:number,h:number,d:number,c:number)=>void;
  beam:(a:V,b:V,w:number,c:number,h?:number)=>void;
  flush():void;
  flush(parent:T.Group):T.InstancedMesh;
  texture:(w:number,h:number,paint:(ctx:CanvasRenderingContext2D)=>void)=>T.CanvasTexture;
}
const P=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const steel=0x30363c, amber=0xffb413, red=0xd62219, cream=0xffedbc;
const darkSteel=0x23282e, rustSteel=0x6b3b28, girderFlange=0x49281d;
const concrete=0xc6ab8a, concreteDark=0xae9273, concreteLight=0xe3c8a4, masonry=0x9c7656;

// Train coordinates always use the original road, even on a mirrored lap.
// First sighting on the rim, second above the dam, third coming towards
// the player. The fourth run starts in front and loses ground down the straight.
export function trainRun(lap:number) {
  switch(lap) {
    case 2:return {trigger:702,start:181,end:807,y:152,z:384,speed:61,horn:1230};
    case 3:return {trigger:1820,start:-161,end:383,y:17,z:619.65,speed:64,horn:1980};
    case 4:return {trigger:1658,start:383,end:-161,y:17,z:619.65,speed:-80,horn:1795};
    default:return {trigger:300,start:807,end:181,y:152,z:384,speed:-52,horn:Infinity};
  }
}

export function buildFreight(track:SpeedwayTrack,kit:CanyonKit) {
  const {root,beam,box,flush}=kit;

  // Helper to build a steel Warren truss bay between x0 and x1 under deck y.
  const trussBay=(x0:number,x1:number,y:number,z:number,depth:number,panels:number)=>{
    const yTop=y-1.6, yBot=y-depth, step=(x1-x0)/panels;
    for(const side of [-1,1]){
      const zs=z+side*2.42;
      beam(P(x0,yBot,zs),P(x1,yBot,zs),.44,darkSteel,.5);
      for(let i=0;i<panels;i++){
        const xa=x0+i*step, xb=xa+step, xm=(xa+xb)*.5;
        beam(P(xa,yTop,zs),P(xm,yBot,zs),.34,steel,.38);
        beam(P(xm,yBot,zs),P(xb,yTop,zs),.34,steel,.38);
        if(i>0)beam(P(xa,yTop,zs),P(xa,yBot,zs),.28,darkSteel,.28);
      }
    }
    // Lateral cross-bracing between the two truss planes
    for(let i=1;i<panels;i++){
      const xi=x0+i*step;
      beam(P(xi,yBot,z-2.42),P(xi,yBot,z+2.42),.3,darkSteel,.3);
      beam(P(xi,yTop,z-2.42),P(xi,yBot,z+2.42),.2,steel,.2);
      beam(P(xi,yBot,z-2.42),P(xi,yTop,z+2.42),.2,steel,.2);
    }
  };

  // Helper to build a parabolic steel deck-arch clear span over a canyon highway crossing.
  // Endpoints x0..x1 penetrate directly into the supporting pier shafts / abutments.
  const archSpan=(x0:number,x1:number,y:number,z:number,rise:number,segs:number)=>{
    const yDeck=y-1.8, ySpring=y-rise, span=x1-x0;
    const archY=(t:number)=>ySpring+(rise-3.2)*(1-Math.pow(2*t-1,2));
    for(let i=0;i<segs;i++){
      const t0=i/segs, t1=(i+1)/segs;
      const xa=x0+t0*span, xb=x0+t1*span;
      const ya=archY(t0), yb=archY(t1);
      for(const side of [-1,1]){
        const zs=z+side*2.55;
        // Heavy twin steel arch rib + bottom flange plate
        beam(P(xa,ya,zs),P(xb,yb,zs),.92,rustSteel,1.28);
        beam(P(xa,ya-.72,zs),P(xb,yb-.72,zs),1.04,girderFlange,.28);
        // Spandrel vertical columns tying every arch node continuously up into the deck girder
        if(i>0 && i<segs){
          const h=yDeck-ya;
          if(h>.75){
            beam(P(xa,ya,zs),P(xa,yDeck,zs),.46,steel,.46);
          } else {
            box(P(xa,(ya+yDeck)*.5,zs),.72,Math.max(.9,yDeck-ya+.6),.65,darkSteel);
          }
        }
        // Diagonal X-bracing between taller spandrel columns
        if(i>0 && i<segs-1){
          const hMid=yDeck-Math.min(ya,yb);
          if(hMid>3.8){
            beam(P(xa,ya,zs),P(xb,yDeck,zs),.24,darkSteel,.24);
            beam(P(xa,yDeck,zs),P(xb,yb,zs),.24,darkSteel,.24);
          }
        }
      }
      // Arch cross-struts & wind bracing between left/right ribs
      if(i>0 && i<segs){
        beam(P(xa,ya,z-2.55),P(xa,ya,z+2.55),.5,darkSteel,.52);
        if(i<segs-1){
          beam(P(xa,ya,z-2.55),P(xb,yb,z+2.55),.24,steel,.24);
          beam(P(xa,ya,z+2.55),P(xb,yb,z-2.55),.24,steel,.24);
        }
      }
    }
  };

  // Massive stepped concrete thrust skewback block mounted on a pier shaft or abutment
  // so every parabolic steel arch springs solidly from concrete with zero mid-air gap.
  const archSkewback=(px:number,ySpring:number,z:number,dirSign:number)=>{
    // Full-width concrete thrust tie-beam uniting the twin pier columns at the springing line
    box(P(px,ySpring-1.2,z),5.6,4.8,9.8,concrete);
    box(P(px,ySpring-4.2,z),5.0,1.6,9.2,concreteDark);
    for(const s of [-1,1]){
      // Stepped concrete thrust pedestal projecting toward the arch span
      box(P(px+dirSign*2.2,ySpring-.4,z+s*2.6),4.8,8.6,3.6,concreteLight);
      box(P(px+dirSign*1.5,ySpring-5.8,z+s*2.6),3.6,3.4,3.2,concreteDark);
      // Heavy steel thrust bearing shoe collar clasping the arch rib springing
      box(P(px+dirSign*4.2,ySpring+2.1,z+s*2.55),2.2,3.1,1.85,darkSteel);
    }
  };

  for(const [a,b,y,z] of [[-161,383,17,619.65],[181,807,152,384]]){
    // Track rails, heavy steel deck-plate girders with flanges & stiffeners, and safety catwalks.
    for(const side of [-1,1]){
      // Polished steel rail (top at y+0.01, strictly below clearance y+0.08)
      beam(P(a,y-.12,z+side*1.16),P(b,y-.12,z+side*1.16),.22,0xa6aaae,.26);
      // Deep steel deck-plate girder web + top/bottom flanges
      beam(P(a,y-1.55,z+side*2.42),P(b,y-1.55,z+side*2.42),.56,rustSteel,2.15);
      beam(P(a,y-.52,z+side*2.42),P(b,y-.52,z+side*2.42),.86,girderFlange,.22);
      beam(P(a,y-2.62,z+side*2.42),P(b,y-2.62,z+side*2.42),.9,girderFlange,.26);
      // Outer safety catwalk deck & twin handrail bars (at z ± 3.1..3.48, outside z ± 2.9 clearance)
      beam(P(a,y-.5,z+side*3.12),P(b,y-.5,z+side*3.12),.78,darkSteel,.16);
      beam(P(a,y+.92,z+side*3.46),P(b,y+.92,z+side*3.46),.09,0x59626b,.09);
      beam(P(a,y+.42,z+side*3.46),P(b,y+.42,z+side*3.46),.07,0x495159,.07);
    }
    // Railroad ties, girder web stiffeners, and catwalk stanchions
    for(let x=a;x<b;x+=1.65)box(P(x,y-.43,z),.52,.42,5.6,0x55382f);
    for(let x=a+4;x<b-4;x+=6.6){
      for(const side of [-1,1]){
        box(P(x,y-1.55,z+side*2.72),.16,2.05,.18,girderFlange);
        box(P(x,y+.22,z+side*3.46),.1,1.46,.1,0x4e565e);
      }
    }

    if(y===17){
      // Lower valley viaduct: Hoover-style stepped concrete piers grounded to y=-18 + steel Warren trusses.
      const piers:number[]=[];
      for(let x=a+34;x<b-20;x+=34)piers.push(x);
      for(const px of piers){
        // Heavy stepped concrete base footing & plinth grounded well below canyon floor
        box(P(px,-11.5,z),6.2,13,9.2,concreteDark);
        box(P(px,-4.4,z),5.2,2.0,8.2,concrete);
        // Tapered 2-tier concrete pier shaft
        box(P(px,.7,z),4.2,8.4,7.0,concreteDark);
        box(P(px,8.7,z),3.5,7.8,6.2,concrete);
        // Horizontal formwork lift shadow bands
        for(const by of [.5,4.8,9.0]){
          const w=by<4.8?4.45:3.75, d=by<4.8?7.25:6.45;
          box(P(px,by,z),w,.42,d,by===4.8?concreteLight:concreteDark);
        }
        // Chamfered vertical pilaster ribs on front/back and side faces
        for(const s of [-1,1]){
          box(P(px,4.8,z+s*3.22),1.1,16.2,.42,concreteDark);
          box(P(px,4.8,z+s*3.42),.55,15.6,.22,concreteLight);
          box(P(px+s*1.85,4.8,z),.38,15.8,1.5,concreteDark);
        }
        // Stepped hammerhead concrete pier cap & steel bearing shoes
        box(P(px,12.7,z),4.6,1.1,7.4,concreteDark);
        box(P(px,13.7,z),5.8,1.4,8.8,concreteLight);
        box(P(px,14.55,z),4.4,.5,7.2,darkSteel);
        // Steel knee braces up to the girders
        for(const j of [-1,1])for(const s of [-1,1])
          beam(P(px,9.2,z+s*2.3),P(px+j*7.5,14.4,z+s*2.3),.62,steel,.62);
      }
      // Warren steel truss bays spanning between piers and abutments
      const nodes=[a+3,...piers,b-3];
      for(let i=0;i<nodes.length-1;i++){
        const span=nodes[i+1]-nodes[i];
        trussBay(nodes[i]+2,nodes[i+1]-2,y,z,5.6,Math.max(3,Math.round(span/8.5)));
      }
    } else {
      // Upper rim canyon viaduct (y=152, z=384):
      // Monumental Hoover-Dam-Bypass tapered/stepped twin-column concrete piers with
      // formwork shadow bands, chamfered vertical pilaster ribs, heavy footings, and hammerhead caps.
      const upperPiers=[305,365,425,485,615,675,735];
      const tiers:[number,number,number,number,number,number][]=[
        [-20,12,6.4,4.2,3.25,concreteDark],   // Tier 0: massive base pedestal
        [12,56,5.4,3.7,3.12,concreteDark],    // Tier 1: lower battered shaft
        [56,102,4.6,3.25,2.98,concrete],      // Tier 2: mid battered shaft
        [102,145,3.95,2.85,2.85,concrete],    // Tier 3: upper shaft
      ];
      for(const px of upperPiers){
        // Broad grounded concrete footing plinth tying both shafts into the canyon floor
        box(P(px,-10,z),7.6,20,11.2,concreteDark);
        box(P(px,1.2,z),6.9,2.4,10.4,concrete);
        for(const s of [-1,1]){
          for(const [y0,y1,w,d,zOff,col] of tiers){
            const h=y1-y0, ym=(y0+y1)*.5;
            box(P(px,ym,z+s*zOff),w,h,d,col);
            // Chamfered vertical pilaster ribs along outer and track-axis faces
            box(P(px,ym,z+s*(zOff+d*.5+.14)),w*.38,h-1.2,.36,col===concrete?concreteDark:masonry);
            box(P(px,ym,z+s*(zOff+d*.5+.34)),w*.18,h-2.0,.2,concreteLight);
            for(const k of [-1,1])box(P(px+k*(w*.5+.12),ym,z+s*zOff),.3,h-1.4,d*.46,concreteDark);
          }
          // Horizontal formwork lift shadow bands every 14m up the shaft
          for(let by=12;by<=138;by+=14){
            const idx=by<56?1:(by<102?2:3);
            const [,,w,d,zOff]=tiers[idx];
            const isStep=by===12||by===56||by===102;
            box(P(px,by,z+s*zOff),w+(isStep?.8:.34),isStep?1.1:.68,d+(isStep?.65:.3),
              isStep?concreteLight:concreteDark);
          }
        }
        // Horizontal concrete cross-struts with beveled haunches & steel X-bracing every 28m
        for(let cy=20;cy<=132;cy+=28){
          box(P(px,cy,z),3.6,2.8,6.6,concreteLight);
          box(P(px,cy-1.8,z),3.1,1.0,6.2,concreteDark);
          if(cy>=76){
            beam(P(px,cy-26,z-2.6),P(px,cy-1,z+2.6),.48,steel,.48);
            beam(P(px,cy-26,z+2.6),P(px,cy-1,z-2.6),.48,steel,.48);
          }
        }
        // Monumental stepped hammerhead concrete pier cap & steel bearing pedestals
        box(P(px,145.4,z),5.6,2.0,9.2,concreteDark);
        box(P(px,147.6,z),7.2,2.6,10.8,concreteLight);
        box(P(px,149.1,z),7.6,.55,11.2,concrete);
        for(const s of [-1,1])box(P(px,149.85,z+s*2.42),4.2,.85,1.55,darkSteel);
      }
      // Two dramatic clear-span parabolic steel deck-arches over the road crossings,
      // anchored solidly into stepped concrete thrust skewback blocks at all 4 springings.
      archSpan(181,305,y,z,32,14);
      archSkewback(181,y-32,z,1);
      archSkewback(305,y-32,z,-1);
      archSpan(485,615,y,z,34,14);
      archSkewback(485,y-34,z,1);
      archSkewback(615,y-34,z,-1);
      // Deep steel Warren trusses on all other bays
      for(const [x0,x1] of [[307,363],[367,423],[427,483],[617,673],[677,733],[737,804]]){
        trussBay(x0,x1,y,z,8.6,6);
      }
    }

    // Rugged stone/concrete tunnel portals with grounded abutment foundations & recessed dark bores.
    for(const x of [a,b]){
      const sign=x===a?1:-1;
      // Grounded concrete abutment tower under EVERY portal (fixes floating upper-left abutment!)
      const baseBottom=-20, abutTop=y-1.2, abutH=abutTop-baseBottom;
      const abutCenterX=x-sign*7.5;
      // Keep depth <= 11.4 so upper-left portal (z=384) stays well clear of the road at z=356.
      box(P(abutCenterX,baseBottom+abutH*.5,z),17,abutH,11.2,concreteDark);
      box(P(x-sign*1.5,baseBottom+abutH*.5,z),5.5,abutH,11.6,masonry);
      // Stepped architectural horizontal ledges on the tall upper canyon abutments
      if(y>50){
        for(let ly=16;ly<y-10;ly+=28){
          box(P(abutCenterX,ly,z),18.2,2.2,11.4,ly%56?concreteLight:concrete);
        }
      }
      // Recessed dark tunnel bore hides each entire wagon cleanly before culling.
      box(P(x-sign*23,y+4,z),1.2,10.4,11.2,0x0c0f18);
      box(P(x-sign*11.2,y+10.1,z),22.4,1.2,12.2,0x3c2720);
      box(P(x-sign*11.2,y-.7,z),22.4,1.25,11.2,darkSteel);
      for(const j of [-1,1])box(P(x-sign*11.2,y+4,z+j*5.6),22.4,10.2,1.6,0x583124);
      // Heavy portal pilasters, stepped wing-walls, crown lintel, keystone & parapet
      for(const j of [-1,1]){
        box(P(x,y+4.2,z+5.8*j),4.4,13.6,3.0,masonry);
        box(P(x+sign*.4,y+1.5,z+7.6*j),3.4,8.2,2.2,concreteDark);
        // Rusticated stone bands on pilasters
        for(let ry=y-1;ry<=y+8;ry+=2.6)box(P(x+sign*.3,ry,z+5.8*j),4.2,.45,3.2,concreteLight);
      }
      // Portal headwall & parapet strictly above y+9.0 railway clearance
      box(P(x,y+10.85,z),4.6,2.8,15.6,concrete);
      box(P(x+sign*.25,y+12.55,z),5.2,1.0,16.4,concreteLight);
      // Raised central keystone block
      box(P(x+sign*2.2,y+10.75,z),1.1,2.6,2.1,0xeed3ae);
      // High-visibility amber hazard chevrons across portal lintel
      for(let i=-2;i<=2;i++)beam(P(x+sign*2.35,y+9.75,z+i*2.1),P(x+sign*2.35,y+11.75,z+i*2.1+1.3),.78,amber);
    }
  }
  flush();

  // Build each wagon in local coordinates. All rolling stock uses a single
  // instance buffer and can enter the portal one vehicle at a time.
  const consist=new T.Group();consist.name='Ridge freight';root.add(consist);
  // Preserve the coupler spacing and rail gauge. Enlarge from rail level,
  // including the lettering, headlamps, smoke and rear marker.
  const height=1.25, breadth=1.08;
  const bodyScale=new T.Matrix4().makeScale(1,height,breadth);
  const engine=new T.Group();engine.name='Ridge locomotive';consist.add(engine);
  const ink=0x16202d, orange=0xf25c12, chrome=0xb6c0c9, charcoal=0x222933;

  // Shared helper to construct a heavy Southwest BNSF-inspired diesel road locomotive.
  // dirSign = +1 for forward lead unit, -1 for nose-to-tail trailing helper unit.
  const buildDieselUnit=(dirSign:number)=>{
    const X=(v:number)=>v*dirSign;
    // The helper faces the pursuing car. Its blue and ivory flank
    // separates it from the sunlit canyon and the gold lead cab.
    const helper=dirSign<0;
    const hood=helper?0x0042ae:0xd9200c, cab=helper?0x0085a4:0xffc112;
    const belt=helper?0x00d9de:amber;
    // Heavy underframe, walkway deck, and central fuel tank + air reservoirs
    box(P(0,1.55,0),18.2,.54,4.72,ink);
    box(P(0,.88,0),6.8,1.12,3.62,charcoal);
    for(const s of [-1,1])box(P(X(.5),.92,s*1.92),5.4,.36,.36,steel);
    // Long hood with dark charcoal top and flared radiator.
    box(P(X(-2.7),3.66,0),11.1,3.92,3.52,hood);
    box(P(X(-2.7),5.68,0),11.18,.48,3.74,charcoal);
    // Flared rear radiator section with dark intake grilles
    box(P(X(-5.72),5.32,0),5.4,1.24,4.22,steel);
    box(P(X(-5.72),5.96,0),5.6,.24,4.42,charcoal);
    // Dynamic brake blister & 3 recessed roof cooling fan housings
    box(P(X(-.3),5.72,0),3.2,.52,4.08,hood);
    for(const fx of [-6.9,-4.5,-2.1]){
      box(P(X(fx),6.12,0),1.45,.26,1.55,darkSteel);
      box(P(X(fx),6.26,0),1.05,.12,1.15,0x495058);
    }
    // Exhaust stack & silencer housing
    box(P(X(-1.36),6.08,0),1.58,.46,1.34,steel);
    box(P(X(-1.36),6.42,0),1.12,.42,.86,ink);
    // Wide-nose North American safety cab
    box(P(X(4.42),3.32,0),3.78,3.22,4.58,cab);
    box(P(X(4.43),5.58,0),3.64,1.44,4.38,0x0f253b);
    // A projecting visor and a raised cab break the roofline against the cliff.
    box(P(X(4.62),6.4,0),4.75,.4,4.9,ink);
    box(P(X(4.5),6.68,0),4.18,.3,4.52,cab);
    // Cab roof AC unit & triple-chime Leslie air horn cluster
    box(P(X(3.8),6.92,0),1.1,.28,1.2,0xd8d3c8);
    for(const hz of [-.32,0,.32])box(P(X(5.15),6.96,hz),.68,.16,.14,chrome);
    // Windshield center post & sun visors
    box(P(X(6.27),5.56,0),.18,1.38,.2,amber);
    box(P(X(6.36),6.24,0),.32,.12,4.34,charcoal);
    // Sloped short nose with illuminated number-board housing
    box(P(X(7.18),3.14,0),1.94,2.72,3.44,helper?cream:cab);
    beam(P(X(6.22),4.69,0),P(X(8.27),4.38,0),3.55,ink,.44);
    box(P(X(8.22),3.23,0),.2,2.5,2.6,helper?hood:orange);
    box(P(X(6.35),6.04,0),.22,.44,2.55,ink);
    box(P(X(6.48),6.04,0),.08,.3,2.25,0xfff3c4);
    // Road-switcher nose grille, bright grab irons and striped pilot.
    for(let k=0;k<3;k++)box(P(X(8.36),3.94+k*.15,0),.12,.08,1.86,ink);
    for(const side of [-1,1]){
      // Red marker lenses on the reverse-facing nose.
      if(helper){
        box(P(X(8.37),4.04,side*.95),.18,.66,.65,ink);
        box(P(X(8.48),4.04,side*.95),.12,.43,.42,0xff3623);
      }
      box(P(X(8.26),3.36,side*1.62),.12,2.18,.12,cream);
      beam(P(X(8.75),.94,side*.86),P(X(8.75),1.54,side*1.84),.12,amber,.22);
    }
    // Angled heavy snowplow / anti-climber pilot & knuckle coupler
    box(P(X(8.46),1.05,0),.54,1.56,4.38,ink);
    for(const j of [-1,1])beam(P(X(8.98),.42,0),P(X(8.56),.48,j*2.05),.52,charcoal,.82);
    box(P(X(9.0),1.15,0),1.06,.5,.78,steel);
    box(P(X(-9.0),1.15,0),1.06,.5,.78,steel);
    // Heritage crimson & cream-gold full-length sill stripes
    box(P(0,1.97,0),18.2,.36,4.78,helper?belt:red);
    box(P(0,2.23,0),18.18,.16,4.8,cream);
    // Side trucks, radiator louvers, speed stripes, safety handrails & boarding steps
    for(const j of [-1,1]){
      box(P(j*5.88,.95,0),5.24,.84,3.54,ink);
      for(const k of [-1,1]){
        box(P(j*5.88,.87,k*1.88),4.9,.44,.34,steel);
        box(P(j*5.88,1.28,k*1.9),4.58,.15,.4,0x73757a);
      }
      // Radiator grille shutters
      for(let i=0;i<6;i++)box(P(X(-7.98+i*.9),5.33,j*2.13),.54,1.16,.1,ink);
      box(P(X(-5.72),5.95,j*2.22),5.6,.16,.08,belt);
      // Contrasting speed stripes along the hood.
      box(P(X(-2.69),4.54,j*1.81),11.14,.26,.13,belt);
      box(P(X(-2.69),2.94,j*1.81),11.14,.24,.13,belt);
      // Full-length walkway safety stanchions & cream handrails
      for(let k=-8;k<=2;k+=2)box(P(X(k),2.62,j*2.29),.085,1.18,.085,cream);
      box(P(X(-3),3.2,j*2.29),10.12,.09,.09,cream);
      // Cab side window mullions & reflective glass tint
      for(const a of [2.67,4.16,6.15])box(P(X(a),5.56,j*2.2),.21,1.42,.18,cab);
      box(P(X(4.49),5.32,j*2.2),3.58,.61,.08,0x1c7199);
      beam(P(X(4.5),5.08,j*2.25),P(X(5.29),6.13,j*2.25),.05,0x94e5ff,.29);
      box(P(X(4.62),6.39,j*2.46),4.74,.17,.06,cream);
      // Paired swept flashes follow the short hood on both sides.
      for(const dx of [0,1.24])
        beam(P(X(2.71+dx),2.56,j*2.32),P(X(4.6+dx),4.7,j*2.32),.1,dx?cream:helper?amber:red,dx?.45:1.04);
      if(helper){
        box(P(X(-4.45),3.73,j*1.8),7.3,.72,.16,cream);
        for(const dx of [0,1.52]){
          beam(P(X(-1.53+dx),3.21,j*1.83),P(X(-.37+dx),4.44,j*1.83),.14,cream,.75);
        }
      }
      beam(P(X(8.34),2.42,j*.03),P(X(8.34),3.41,j*1.58),.45,red,.12);
      beam(P(X(8.36),2.79,j*.03),P(X(8.36),3.78,j*1.58),.16,cream,.12);
      // Front & rear boarding steps + end safety handrails + ditch light housings
      for(let i=0;i<4;i++)box(P(X(8.72),.49+i*.4,j*1.68),.46,.1,.82,amber);
      box(P(X(8.72),2.66,j*1.96),.1,1.7,.1,cream);
      beam(P(X(8.74),3.48,j*1.96),P(X(6.32),3.48,j*2.28),.1,cream);
      box(P(X(8.92),1.98,j*1.38),.4,.56,.64,steel);
    }
  };

  buildDieselUnit(1);
  flush(engine);
  engine.scale.set(1,height,breadth);

  // Numbered railway version of the circuit's fascia.
  const brand=kit.texture(512,96,()=>{});
  paintRidgePanel(brand,'engine');
  const plates=new T.MeshLambertMaterial({map:brand});
  const lettering=[-1,1].map(j=>{
    const plate=new T.Mesh(new T.PlaneGeometry(8.1,1.3),plates);
    plate.rotation.y=j<0?Math.PI:0;plate.position.set(-2.62,3.73,j*1.8);
    engine.add(plate);return plate;
  });

  // Glowing twin headlights + alternating flashing amber ditch lights
  const lights=new T.InstancedMesh(new T.SphereGeometry(1,8,5),
    new T.MeshBasicMaterial({color:0xffffff}),4);
  const glow=kit.texture(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#ffffff');g.addColorStop(.26,'#fff1a8e8');g.addColorStop(.6,'#ffbb5558');g.addColorStop(1,'#ff983300');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  });
  const halo=new T.SpriteMaterial({map:glow,blending:T.AdditiveBlending,depthWrite:false});
  const ditchHaloL=new T.SpriteMaterial({map:glow,color:0xffca4a,blending:T.AdditiveBlending,depthWrite:false});
  const ditchHaloR=new T.SpriteMaterial({map:glow,color:0xffca4a,blending:T.AdditiveBlending,depthWrite:false});
  engine.add(lights);
  const ditchSprites:T.Sprite[]=[];
  for(const [i,[x,y,z,r]] of [[8.38,4.0,0,.28],[8.38,4.42,0,.27],[9.15,1.98,1.38,.26],[9.15,1.98,-1.38,.26]].entries()){
    lights.setMatrixAt(i,new T.Matrix4().makeScale(r,r,r).setPosition(x,y,z));
    const mat=i<2?halo:(i===2?ditchHaloL:ditchHaloR);
    const sprite=new T.Sprite(mat);sprite.position.set(x+.28,y,z);sprite.scale.setScalar(i<2?4.8:3.1);
    engine.add(sprite);
    if(i>=2)ditchSprites.push(sprite);
  }

  // Monumental BNSF-scale consist (24 vehicles, indices 0..23, spaced 19m apart = 437m long,
  // all rolling stock batched into a single InstancedMesh for zero extra draw calls):
  // #0: Lead BNSF-heritage diesel locomotive
  // #1: Second helper locomotive (nose-to-tail lashup)
  // #3,#4,#6,#7,#9,#10,#13,#15,#16,#18,#19,#21,#22: Double-stack intermodal well cars
  // #5,#11,#17: Faceted pressurized tank cars with top dome, catwalk & hazmat placards
  // #8,#14,#20: 3-bay covered grain/cement hopper cars with tapered chutes & roof hatches
  // #2,#12: Flatcars with steel pipe (#2) & timber bundles (#12)
  // #23: Classic Western crimson/amber cupola caboose with flashing red EOT beacon
  const consistCount=24,spacing=19,halfCar=10;
  const ends=[0];
  const shade=(hex:number,f:number)=>new T.Color(hex).multiplyScalar(f).getHex();
  // High-contrast BNSF intermodal container pairs: [lowerColor, upperColor]
  const containerPairs:[number,number][]=[
    [0xc8281c,0xf5f0e2], // crimson / ivory white
    [0x1b5299,0xf25c12], // cobalt blue / BNSF orange
    [0xf5f0e2,0x008281], // ivory white / teal
    [0xf25c12,0x1b5299], // BNSF orange / cobalt blue
    [0x008281,0xeb9e1e], // teal / golden ochre
    [0xeb9e1e,0xc8281c], // golden ochre / crimson
    [0x167385,0xf5f0e2], // canyon teal / ivory white
  ];

  for(let i=1;i<consistCount;i++){
    if(i===1){
      // Second helper diesel unit facing backwards (nose-to-tail lashup)
      buildDieselUnit(-1);
    } else if(i===consistCount-1){
      // Classic Western Cupola Caboose (End-of-Train), tucked strictly <= y+7.0
      box(P(0,1.38,0),17.4,.54,4.54,darkSteel);
      box(P(0,1.28,0),18.8,.32,.68,ink);
      for(const j of [-1,1])box(P(j*5.6,.91,0),4.1,.83,3.7,ink);
      // Main crimson body with golden-amber side belt & charcoal overhang roof
      box(P(0,3.55,0),13.6,3.82,4.48,0xc4221a);
      box(P(0,2.98,0),13.7,.44,4.56,amber);
      box(P(0,5.54,0),16.8,.26,4.74,charcoal);
      // Side windows with cream frames
      for(const wx of [-4.2,-1.6,1.6,4.2]){
        box(P(wx,4.02,0),1.15,1.02,4.56,0x10253a);
        box(P(wx,4.02,0),1.28,1.14,4.52,cream);
      }
      // Raised central observation cupola with lookout windows & roof (top at y=6.98)
      box(P(0,6.22,0),4.6,1.24,3.96,0xc4221a);
      box(P(0,6.28,0),3.8,.72,4.04,0x10253a);
      box(P(0,6.28,0),4.7,.68,2.85,0x10253a);
      box(P(0,6.86,0),5.1,.24,4.28,charcoal);
      // Stovepipe chimney
      box(P(4.2,6.12,1.1),.34,1.15,.34,darkSteel);
      // Front & rear open observation porches with handrails & steps
      for(const end of [-1,1]){
        box(P(end*8.4,2.55,0),.12,1.9,4.3,cream);
        for(const s of [-1,1]){
          box(P(end*8.4,2.55,s*2.12),.12,1.9,.12,cream);
          box(P(end*7.6,3.45,s*2.12),1.7,.1,.1,cream);
          for(let st=0;st<3;st++)box(P(end*8.25,.55+st*.34,s*1.95),.5,.09,.48,amber);
        }
      }
      // Rear EOT marker housing
      box(P(-8.62,2.85,0),.35,.48,.48,red);
    } else if(i===5 || i===11 || i===17){
      // Faceted Pressurized Tank Car (charcoal-black, silver-white, or industrial slate)
      const tankCol=i===5?0x1f252e:(i===11?0xebe6da:0x364452);
      const bandCol=i===5?amber:(i===11?0xc4241a:0xf25c12);
      box(P(0,1.32,0),18.2,.46,4.52,darkSteel);
      box(P(0,1.28,0),19.0,.3,.66,ink);
      for(const j of [-1,1])box(P(j*5.9,.91,0),4.2,.83,3.7,ink);
      // 12-corner faceted cylindrical tank body built from 3 overlapping slabs
      box(P(0,3.78,0),15.8,2.28,4.22,tankCol);
      box(P(0,3.78,0),15.8,3.36,3.36,tankCol);
      box(P(0,3.78,0),15.8,4.16,2.28,tankCol);
      // Rounded-profile end heads
      for(const end of [-1,1]){
        box(P(end*8.1,3.78,0),.65,2.95,2.95,tankCol);
        box(P(end*8.45,3.78,0),.35,1.95,1.95,tankCol);
        // End safety platforms & handrails
        box(P(end*8.75,2.45,0),.12,1.5,4.1,cream);
        for(const s of [-1,1])box(P(end*8.75,2.45,s*2.0),.12,1.5,.12,cream);
      }
      // Identification stripe, center bolster bands & hazmat diamond placard
      box(P(0,3.78,0),15.88,.44,4.3,bandCol);
      for(const bx of [-5.8,0,5.8])box(P(bx,3.78,0),.3,4.22,4.26,darkSteel);
      box(P(0,3.78,0),1.15,1.15,4.38,0xf2d124);
      // Top expansion manway dome, pressure relief valve & top safety catwalk (top at y=6.82)
      box(P(0,6.18,0),2.55,.92,2.2,darkSteel);
      box(P(0,6.7,0),1.55,.24,1.4,steel);
      box(P(0,5.94,0),15.0,.14,1.25,steel);
      for(const s of [-1,1])box(P(0,4.72,s*2.16),.16,2.95,.16,cream);
    } else if(i===8 || i===14 || i===20){
      // 3-Bay Covered Grain / Cement Hopper Car
      const hopCol=i===8?0xdeb682:(i===14?0xb03e26:0xd48e24);
      const ribCol=shade(hopCol,.8);
      box(P(0,1.42,0),18.0,.42,4.58,darkSteel);
      box(P(0,1.28,0),19.0,.3,.66,ink);
      for(const j of [-1,1])box(P(j*5.9,.91,0),4.2,.83,3.7,ink);
      // Tall tapered hopper body + sloped upper eaves (top at y=6.88)
      box(P(0,4.22,0),15.6,3.74,4.62,hopCol);
      box(P(0,6.28,0),15.8,.74,3.72,hopCol);
      box(P(0,6.7,0),16.2,.18,1.55,0x8f8c84);
      // High-contrast vertical structural ribs along sides
      for(let k=-7;k<=7;k+=1.75)box(P(k,4.22,0),.2,3.68,4.78,ribCol);
      // 3 tapered discharge chutes underneath between trucks
      for(const cx of [-3.6,0,3.6]){
        box(P(cx,2.08,0),2.9,.98,3.3,ribCol);
        box(P(cx,1.38,0),1.8,.52,2.1,darkSteel);
      }
      // Roof loading hatches
      for(const hx of [-5.2,-1.8,1.8,5.2])box(P(hx,6.84,0),1.35,.2,1.3,darkSteel);
      // End shear plates & ladders
      for(const end of [-1,1]){
        box(P(end*8.15,3.92,0),.85,4.45,4.48,ribCol);
        for(const s of [-1,1])box(P(end*8.65,3.75,s*1.85),.14,4.4,.14,cream);
      }
    } else if(i===2 || i===12){
      // Low pipe rack and bulkhead timber flatcar share a heavy deck.
      const deckCol=i===12?0xb84824:0xd68e22;
      box(P(0,1.44,0),18.2,.52,4.64,deckCol);
      box(P(0,1.28,0),19.0,.3,.66,ink);
      for(const j of [-1,1])box(P(j*5.9,.91,0),4.2,.83,3.7,ink);
      if(i===12){
        for(const end of [-1,1]){
          box(P(end*8.55,4.02,0),.72,4.8,4.66,deckCol);
          for(const s of [-1,1])box(P(end*8.2,4.02,s*2.15),.22,4.6,.22,darkSteel);
        }
        // 4 tiers of golden-tan milled timber bundles with dark spacer dunnage & amber straps
        for(let tier=0;tier<4;tier++){
          const ty=2.25+tier*1.12;
          for(const s of [-1,1])box(P(0,ty,s*1.08),15.2,.96,1.98,tier%2?0xe8c488:0xd6aa68);
          box(P(0,ty-.52,0),15.0,.14,4.24,0x4d3527);
        }
        for(const sx of [-5.6,-1.9,1.9,5.6])box(P(sx,3.95,0),.16,4.55,4.36,amber);
      } else {
        // A low pipe rack leaves the helper cab visible through the truss.
        // Steel tubes with bright sunlit shoulders and open ends.
        for(const sx of [-5.5,0,5.5]){
          box(P(sx,1.88,0),.55,.38,4.45,0x6e4a32);
          box(P(sx,2.52,0),.34,1.44,4.12,orange);
        }
        for(const z of [-1.32,0,1.32]){
          box(P(0,2.6,z),15.4,.72,1.17,0x354763);
          box(P(0,2.6,z),15.4,1.11,.82,0x6686a2);
          box(P(0,2.6,z),15.46,.65,.74,ink);
        }
      }
    } else {
      // Monumental Double-Stack Intermodal Well Car (signature BNSF canyon freight!)
      // Maximized silhouette strictly inside railway clearance (y <= 6.98, z ± 2.40 < 2.60)
      const wellCol=i%2?0xe6941c:0xa82f1b;
      const [botCol,topCol]=containerPairs[i%containerPairs.length];
      // Low-slung well frame between trucks + raised end platforms & couplings
      box(P(0,1.28,0),19.0,.3,.66,ink);
      for(const j of [-1,1]){
        box(P(j*6.6,.91,0),4.1,.83,3.7,ink);
        box(P(j*7.9,1.52,0),2.4,.52,4.68,wellCol);
        box(P(j*8.85,2.45,0),.14,1.42,4.26,cream);
      }
      // Deep side sills of the well car with high-visibility amber conspicuity stripe
      for(const s of [-1,1]){
        box(P(0,1.46,s*2.36),14.8,.84,.26,wellCol);
        box(P(0,1.46,s*2.5),14.0,.14,.06,amber);
      }
      // Two tall stacked corrugated shipping containers (bottom seated low in the well, top up to y=6.96)
      for(const level of [0,1]){
        const cy=level?5.48:2.68;
        const ch=level?2.74:2.7;
        const col=level?topCol:botCol;
        const ribCol=shade(col,.74);
        const len=level?17.8:14.4;
        const w=level?4.62:4.56;
        const ribMax=level?8:6;
        box(P(0,cy,0),len,ch,w,col);
        // High-contrast corrugated vertical side ribs that read cleanly from the dam road
        for(let k=-ribMax;k<=ribMax;k++)box(P(k,cy,0),.2,ch-.2,w+.18,ribCol);
        // Crisp top/bottom structural rail frame & corner twist-lock castings
        box(P(0,cy+ch*.5-.02,0),len+.12,.18,w+.2,shade(col,.88));
        box(P(0,cy-ch*.5+.02,0),len+.12,.16,w+.2,darkSteel);
        // Bold contrasting shipping-line side branding panel + accent stripe
        const panelCol=col===0xf5f0e2?0xc8281c:(col===0xeb9e1e?0x16202d:cream);
        // Negative space between the stripes and the two swept arrows
        // keeps the freight emblem legible through the road bridge.
        box(P(-2.7,cy+.19,0),5.6,.44,w+.24,panelCol);
        box(P(-2.7,cy-.27,0),5.6,.17,w+.24,panelCol);
        for(const cx of [.4,1.65])for(const dy of [-1,1])
          beam(P(cx,cy+dy*.81,0),P(cx+.91,cy,0),w+.25,panelCol,.46);
        // End door lock bars
        for(const s of [-.88,.88])box(P(len*.5+.06,cy,s),.1,ch-.24,.12,chrome);
      }
    }
    ends.push(kit.count());
  }
  const rolling=flush(consist);
  rolling.name='Ridge rolling stock';
  // Keep the formation rigid in locomotive space. The moving batch needs
  // just one world transform. Only a portal crossing changes its buffers.
  const local=new T.Matrix4();
  for(let car=1;car<consistCount;car++){
    for(let i=ends[car-1];i<ends[car];i++){
      rolling.getMatrixAt(i,local);
      local.premultiply(bodyScale);
      local.elements[12]-=car*spacing;
      rolling.setMatrixAt(i,local);
    }
  }
  const transforms=rolling.instanceMatrix.array.slice();
  const colours=rolling.instanceColor!;
  const paint=colours.array.slice();
  let firstCar=1;
  rolling.frustumCulled=false;

  // Pulsing red End-Of-Train (EOT) marker beacon on the rear caboose
  const eotGlow=kit.texture(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'#ff4433');g.addColorStop(.3,'#ff2211aa');g.addColorStop(1,'#ff000000');
    c.fillStyle=g;c.fillRect(0,0,64,64);
  });
  const eotSprite=new T.Sprite(new T.SpriteMaterial({map:eotGlow,blending:T.AdditiveBlending,depthWrite:false}));
  eotSprite.scale.setScalar(2.8);
  consist.add(eotSprite);

  // Share the detailed wheels between both diesels. The polished sector on
  // each bearing cap rotates with its axle, outside the dark truck frame.
  const profile=[[.15,0],[.15,.98],[.69,1.01],[.66,1.31],
    [.34,2.27],[.28,2.36],[0,2.37]];
  const contour=profile.slice(1).reverse().map(([r,z])=>new T.Vector2(r,-z))
    .concat(profile.map(([r,z])=>new T.Vector2(r,z)));
  const wheelGeo=new T.LatheGeometry(contour,8);
  const vertices=wheelGeo.getAttribute('position'),tints=[];
  for(let i=0;i<vertices.count;i++){
    const z=Math.abs(vertices.getY(i));
    const sector=Math.floor(i/contour.length)%8;
    const tint=new T.Color(z>2.3?(sector<3?cream:0x7c8b99):z>2?ink:z>1?chrome:steel);
    tints.push(tint.r,tint.g,tint.b);
  }
  wheelGeo.setAttribute('color',new T.Float32BufferAttribute(tints,3));
  wheelGeo.rotateX(Math.PI/2);
  const wheels=new T.InstancedMesh(wheelGeo,new T.MeshLambertMaterial({vertexColors:true}),12);
  // Four wheelsets on each of the remaining 22 cars.
  const bogies=new T.InstancedMesh(new T.CylinderGeometry(.66,.66,4,8).rotateX(Math.PI/2),
    new T.MeshLambertMaterial({color:0x656672}),4*(consistCount-2));
  bogies.frustumCulled=false;consist.add(bogies);
  wheels.frustumCulled=false;consist.add(wheels);
  const wheelPose=new T.Matrix4(),wheelScale=P(height,height,1);
  // Both diesel exhaust trails share a single particle batch.
  const smoke=kit.plume(42,0x4c494c,.40);
  engine.add(smoke);
  const m=new T.Matrix4();
  const rail={x:0,z:0,minX:0,maxX:0,speed:0,exposure:0};
  let previous=0,x=0,active=false,sounded=false,clock=0,pace=0,lastS=0,roadSpeed=82;
  consist.visible=false;
  return (dt:number,s:number,lap:number)=>{
    track.railSound=undefined;
    const run=trainRun(lap),dir=Math.sign(run.speed);
    if(lap!==previous){
      previous=lap;active=false;sounded=false;consist.visible=false;
      x=run.start-dir*halfCar;pace=Math.abs(run.speed);lastS=s;roadSpeed=82;
    }
    if(!lap)return;
    if(dt>0)roadSpeed=T.MathUtils.damp(roadSpeed,T.MathUtils.clamp((s-lastS)/dt,44,92),5,dt);
    lastS=s;
    // A green flag just short of the line can still report the wrapped
    // distance from the previous lap. Arm only inside the approach.
    if(!active && (s<run.trigger || s>run.trigger+160))return;
    if(!active){
      active=true;
      // Account for the fraction of a frame past the trigger.
      x+=dir*Math.min(9,s-run.trigger);
      dt=0;
    }
    if(lap===4){
      // Allow a genuine pass. After the tunnel, the train has inertia and
      // cannot reverse or stop when the player brakes or spins.
      const lead=2118-s-x;
      // Keep the cab in the open truss bay on the approach, including
      // fast entries that would otherwise hide it behind the next brace.
      const desired=T.MathUtils.clamp(roadSpeed+(66-lead)*.78,42,96);
      const coast=T.MathUtils.clamp(roadSpeed*.51,26,49);
      pace=T.MathUtils.damp(pace,s<1981?desired:coast,3.4,dt);
    }
    clock+=dt;x+=dir*pace*dt;
    if(!sounded && dir*(x-run.end)<80 && s>=run.horn && s<run.horn+80){
      sounded=true;track.onTrainHorn?.(lap,track.direction);
    }
    const inBore=(v:number)=>dir*(v-run.start)<-halfCar||dir*(v-run.end)>halfCar;
    consist.visible=dir*(x-run.end)<(consistCount-1)*spacing+28;
    if(!consist.visible)return;
    if(lap===3||lap===4){
      // Keep the wheel clatter on exposed wagons after the cab enters rock.
      const tail=x-dir*(consistCount-1)*spacing;
      rail.minX=Math.max(Math.min(run.start,run.end),Math.min(x,tail)-halfCar);
      rail.maxX=Math.min(Math.max(run.start,run.end),Math.max(x,tail)+halfCar);
      rail.x=x;rail.z=run.z;rail.speed=pace;
      rail.exposure=T.MathUtils.smoothstep(Math.min(dir*(x-run.start),dir*(run.end-x)),-halfCar,halfCar);
      if(rail.minX<rail.maxX)track.railSound=rail;
    }
    engine.visible=!inBore(x);
    smoke.visible=dir*(x-run.start)>2 && dir*(x-run.end)<0;
    engine.position.set(x,run.y,run.z);
    engine.rotation.y=dir<0?Math.PI:0;
    for(const plate of lettering)plate.scale.x=track.direction;
    // Alternating amber ditch lights pulse brightly as the locomotive approaches
    const pulse=.5+.5*Math.sin(clock*7.5);
    ditchSprites[0].scale.setScalar(2.0+2.1*pulse);
    ditchSprites[1].scale.setScalar(2.0+2.1*(1-pulse));
    // Rear caboose flashing red EOT beacon
    const cabooseX=x-dir*(consistCount-1)*spacing;
    eotSprite.visible=!inBore(cabooseX);
    if(eotSprite.visible){
      eotSprite.position.set(cabooseX-dir*8.95,run.y+2.85*height,run.z);
      eotSprite.scale.setScalar(Math.sin(clock*6)>0?3.0:1.1);
    }
    wheels.count=bogies.count=0;
    wheelPose.makeRotationZ(-x/(.66*height)).scale(wheelScale);
    for(let i=0;i<consistCount;i++){
      const centre=x-dir*i*spacing;
      if(inBore(centre))continue;
      const threeAxle=i<=1;
      const batch=threeAxle?wheels:bogies;
      for(const side of [-1,1])for(let axle=-1;axle<=1;axle++){
        if(!threeAxle && !axle)continue;
        batch.setMatrixAt(batch.count++,wheelPose.setPosition(centre+side*5.8+axle*(threeAxle?1.89:1.46),run.y+.66*height,run.z));
      }
    }
    wheels.instanceMatrix.needsUpdate=bogies.instanceMatrix.needsUpdate=true;
    rolling.position.copy(engine.position);
    rolling.rotation.y=engine.rotation.y;
    // Drawing a longer prefix reveals arriving cars without an upload.
    // Shift both buffers together when a car leaves or a replay resets.
    const first=Math.max(1,Math.ceil((dir*(x-run.end)-halfCar)/spacing));
    const last=Math.min(consistCount-1,Math.floor((dir*(x-run.start)+halfCar)/spacing));
    const offset=ends[first-1];
    rolling.count=first>last?0:ends[last]-offset;
    if(rolling.count && first!==firstCar){
      rolling.instanceMatrix.array.set(transforms.subarray(offset*16));
      colours.array.set(paint.subarray(offset*3));
      rolling.instanceMatrix.needsUpdate=colours.needsUpdate=true;
      firstCar=first;
    }
    // Each puff starts at its own stack once clear of the portal.
    for(let i=0;i<smoke.count;i++){
      const helper=i>=26,stack=helper?-spacing+1.36:-1.36;
      const f=(clock*(helper?1.88:1.42)+(helper?(i-26)/16:i/26))%1;
      const trail=Math.min(58,pace*(helper?.54:.78))*f;
      const localX=stack-trail;
      const exposed=dir*(x-run.start)+localX;
      const r=(helper?.75:1)*(.44+2.9*Math.sin(Math.PI*f))*T.MathUtils.smoothstep(exposed,0,6);
      m.makeScale(r*1.65,r*1.08,r*1.08).setPosition(localX,6.65+(helper?7.4:10.2)*f+f*Math.sin(i*7),f*Math.sin(i)*1.85);
      smoke.setMatrixAt(i,m);
    }
    smoke.instanceMatrix.needsUpdate=true;
  };
}
