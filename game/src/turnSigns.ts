import * as T from 'three';

// One outline per symbol. Positive side means a board on the driver's
// right, pointing left. The course transform mirrors both board and ink.
export function chevron(side:number) {
  const shape=new T.Shape();
  shape.moveTo(-.5*side,0);
  shape.lineTo(0,.5);
  shape.lineTo(.5*side,.5);
  shape.lineTo(0,0);
  shape.lineTo(.5*side,-.5);
  shape.lineTo(0,-.5);
  shape.closePath();
  return new T.ShapeGeometry(shape);
}

// A single continuous stroke around the bend and into the arrowhead.
export function hairpinArrow() {
  const path=new T.Shape();
  path.moveTo(.31,-.4);
  path.lineTo(.31,.12);
  path.absarc(.035,.12,.275,0,Math.PI,false);
  path.lineTo(-.24,-.09);
  path.lineTo(-.4,-.09);
  path.lineTo(-.17,-.41);
  path.lineTo(.06,-.09);
  path.lineTo(-.10,-.09);
  path.lineTo(-.10,.12);
  path.absarc(.035,.12,.135,Math.PI,0,true);
  path.lineTo(.17,-.4);
  path.closePath();
  return new T.ShapeGeometry(path,12);
}
