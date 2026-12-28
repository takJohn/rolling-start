export type Gear='AT'|'MT';
export type Season={gear:Gear,mirror:boolean,rounds:number[][]};
export const YOU=39;
const key='rollingstart.world.v1';
export const field=Array.from({length:40},(_,id)=>id);
export function points(place:number){
  return [50,44,41][place-1]??Math.max(0,41-place);
}
export function standings(s:Season){
  return rankPlaces(field.map(id=>s.rounds.map(order=>order[40]===-1&&id===YOU?41:order.indexOf(id)+1)));
}
export function rankPlaces(results:number[][]){
  const scores=results.map((places,id)=>{
    return {id,places,total:places.reduce((sum,p)=>sum+points(p),0)};
  });
  // Countback by best finishes, then the most recent result.
  const best=scores.map(row=>row.places.slice().sort((a,b)=>a-b));
  return scores.sort((a,b)=>{
    if(a.total!==b.total)return b.total-a.total;
    for(let i=0;i<a.places.length;i++){
      const d=best[a.id][i]-best[b.id][i];
      if(d)return d;
    }
    return (a.places.at(-1)??0)-(b.places.at(-1)??0)||b.id-a.id;
  });
}
export function classify(cars:{id:number,totalDistance:number}[],distance:number,timeout:boolean){
  const order=cars.slice().sort((a,b)=>b.totalDistance-a.totalDistance);
  const rank=timeout?39:order.filter(c=>c.totalDistance>distance).length;
  const ids=order.map(c=>c.id);
  ids.splice(rank,0,YOU);
  // Negative sentinel distinguishes a DNF from a classified last place.
  if(timeout)ids.push(-1);
  return ids;
}
type Personal={place:number,total:number};
export class Championship {
  active?:Season;
  records:Record<string,Personal>={};
  persistent=true;
  constructor(){
    try{
      const data=JSON.parse(localStorage.getItem(key)??'{}');
      for(const id of ['AT','MT','AT-M','MT-M']){
        const best=data.records?.[id];
        if(Number.isInteger(best?.place)&&best.place>=1&&best.place<=40&&Number.isInteger(best.total)&&best.total>=0&&best.total<=250)this.records[id]=best;
      }
    }catch{this.persistent=false}
  }
  private saveRecords(){
    try{localStorage.setItem(key,JSON.stringify({records:this.records}));this.persistent=true}
    catch{this.persistent=false}
  }
  start(gear:Gear,mirror:boolean){
    this.active={gear,mirror,rounds:[]};
  }
  finish(order:number[]){
    const s=this.active!;
    s.rounds.push(order);
    if(s.rounds.length===5){
      const table=standings(s),place=table.findIndex(r=>r.id===YOU)+1,total=table[place-1].total;
      const id=s.gear+(s.mirror?'-M':'');
      const best=this.records[id];
      if(!best||place<best.place||place===best.place&&total>best.total)this.records[id]={place,total};
      this.saveRecords();
    }
  }
}
