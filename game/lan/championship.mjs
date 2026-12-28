import {points,rankPlaces} from '../src/championship.ts';
import {AI_LIVERIES,PLAYER_LIVERY} from '../src/carMesh.ts';

const cars=[PLAYER_LIVERY,...AI_LIVERIES];
export const rounds=5;

// Standings use permanent car identities. Race indices change after a departure.
export class LanChampionship {
 completed=0;
 table=[];
 places=cars.map(()=>[]);
 previous=new Map();
 entrants=new Set();

 grid(members){
  const order=members.slice().sort((a,b)=>this.previous.get(a.paint)-this.previous.get(b.paint));
  order.forEach((d,i)=>d.grid=41-members.length+i);
 }

 score(race){
  const {order,numbers}=race.snapshot(0);
  const drivers=race.drivers;
  const entrants=new Set(drivers.map(d=>d.paint));
  // A reserve CPU occupies the empty seat from the next round with zero points.
  for(const id of this.entrants)if(!entrants.has(id))this.places[id]=Array(this.completed).fill(41);
  this.entrants=entrants;
  const finish=order.filter(i=>i>=drivers.length||race.finish.has(i));
  const behind=order.filter(i=>i<drivers.length&&!race.finish.has(i));
  const classified=finish.concat(behind);
  const humanOrder=classified.filter(i=>i<drivers.length);
  this.previous=new Map(humanOrder.map((i,pos)=>[drivers[i].paint,pos]));
  classified.forEach((i,k)=>{
   const id=cars.findIndex(l=>l.number===numbers[i]);
   this.places[id].push(k<finish.length?k+1:41);
  });
  this.completed++;
  this.table=rankPlaces(this.places).map(({id,total,places})=>{
   const d=drivers.find(m=>m.paint===id);
   const place=places.at(-1);
   return {paint:id,number:cars[id].number,name:d?.name??cars[id].sponsor,human:!!d,
    total,place,earned:points(place)};
  });
 }
}
