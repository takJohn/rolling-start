import * as T from 'three';

// For static, single-material meshes only. Bounds include complete triangles
// or transformed instances. Never use the driver's view to trim a shadow pass.
export function trimScenery(mesh:T.Mesh,stride:number){
  const g=mesh.geometry,instances=mesh instanceof T.InstancedMesh?mesh:undefined;
  const positions=g.attributes.position,index=g.index;
  const count=instances?.count??index?.count??positions.count;
  if(count<=stride)return;
  const boxes:T.Box3[]=[],point=new T.Vector3(),matrix=new T.Matrix4(),item=new T.Box3();
  if(instances&&!g.boundingBox)g.computeBoundingBox();
  for(let i=0;i<count;i+=stride){
    const box=new T.Box3(),end=Math.min(count,i+stride);
    for(let j=i;j<end;j++){
      if(instances){
        instances.getMatrixAt(j,matrix);
        box.union(item.copy(g.boundingBox!).applyMatrix4(matrix));
      }else box.expandByPoint(point.fromBufferAttribute(positions,index?index.getX(j):j));
    }
    boxes.push(box.expandByScalar(.25));
  }
  const view=new T.Frustum();
  function trim(camera:T.Camera){
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    view.setFromProjectionMatrix(matrix);
    let last=boxes.length-1;
    while(last>=0&&!view.intersectsBox(boxes[last]))last--;
    const end=Math.min(count,(last+1)*stride);
    // WebGL instancing always starts at instance zero.
    if(instances)instances.count=end;
    else{
      let first=0;
      while(first<last&&!view.intersectsBox(boxes[first]))first++;
      g.setDrawRange(first*stride,end-first*stride);
    }
  }
  const restore=()=>{
    if(instances)instances.count=count;
    else g.setDrawRange(0,Infinity);
  };
  mesh.onBeforeRender=(_renderer,_scene,camera)=>trim(camera);
  mesh.onBeforeShadow=(_renderer,_object,_camera,light)=>trim(light);
  mesh.onAfterRender=mesh.onAfterShadow=restore;
}
