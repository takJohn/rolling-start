// Field indices identify drivers, not starting positions. Fill vacated colours
// with CPUs so a departing driver never changes another player's car.
export function lanPaintOrder(drivers: readonly {paint:number}[]) {
  const taken=drivers.map(d=>d.paint);
  return taken.concat(Array.from({length:8},(_,i)=>i).filter(i=>!taken.includes(i)));
}
