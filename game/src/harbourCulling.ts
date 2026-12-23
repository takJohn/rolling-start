import * as T from 'three';

// Three's bounding sphere around a long deck or tall city block can overlap
// the whole street. Reject only bounds outside the current camera, in local
// space so the mirror, rear view and finish cameras share the same geometry.
export function harbourCulling(){
  const clip=new T.Matrix4(),previous=new T.Matrix4(),frustum=new T.Frustum();
  return (mesh:T.Mesh,spans:T.Box3[]=[],stride=0)=>{
    const instances=mesh instanceof T.InstancedMesh?mesh:undefined;
    const source=instances??mesh.geometry;
    if(!source.boundingBox)source.computeBoundingBox();
    const bounds=source.boundingBox!.clone().expandByScalar(1);
    let count=0;
    mesh.onBeforeRender=(_renderer,_scene,camera)=>{
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(mesh.matrixWorld);
      if(!clip.equals(previous))frustum.setFromProjectionMatrix(previous.copy(clip));
      const visible=frustum.intersectsBox(bounds);
      if(instances){
        count=instances.count;
        if(!visible)instances.count=0;
        else if(spans.length){
          // Only the prefix selected by distance is active this frame.
          const last=Math.ceil(count/stride)-1;
          for(let i=last;i>=0&&!frustum.intersectsBox(spans[i]);i--)instances.count=i*stride;
        }
      }else{
        count=mesh.geometry.drawRange.count;
        if(!visible)mesh.geometry.drawRange.count=0;
      }
    };
    mesh.onAfterRender=()=>{
      if(instances)instances.count=count;
      else mesh.geometry.drawRange.count=count;
    };
  };
}
