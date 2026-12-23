import * as THREE from 'three';

// Materials and textures can be shared with a retained course or a car.
// Discard GPU allocations only when no remaining scene root uses them.
function assets(roots:THREE.Object3D[]){
  const items=new Set<{dispose():void}>();
  function collect(m:THREE.Material){
    if(items.has(m))return;
    items.add(m);
    if(m.userData.surfaceTexture instanceof THREE.Texture)items.add(m.userData.surfaceTexture);
    for(const v of Object.values(m))if(v instanceof THREE.Texture)items.add(v);
    if(m instanceof THREE.ShaderMaterial)for(const u of Object.values(m.uniforms))
      if(u.value instanceof THREE.Texture)items.add(u.value);
  }
  for(const root of roots)root.traverse(o=>{
    if(o instanceof THREE.InstancedMesh)items.add(o);
    if(o instanceof THREE.Mesh||o instanceof THREE.Points||o instanceof THREE.Line||o instanceof THREE.Sprite){
      if(!(o instanceof THREE.Sprite))items.add(o.geometry);
      if(Array.isArray(o.material))o.material.forEach(collect);
      else collect(o.material);
    }
  });
  return items;
}
export function disposeTrack(root:THREE.Group,retained:THREE.Object3D[]){
  const keep=assets(retained);
  for(const item of assets([root]))if(!keep.has(item))item.dispose();
}
