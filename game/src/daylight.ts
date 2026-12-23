import * as THREE from 'three';

// A moving orthographic shadow window keeps the detail near the racing line.
// Snap in light space, not world space, to keep stationary edges from swimming.
export class Daylight {
  private readonly sun = new THREE.DirectionalLight(0xfff2de, 3.06);
  private readonly fill = new THREE.HemisphereLight(0xccdfff,0xdfb58e,1.32);
  private readonly axis = new THREE.Vector3(255,178,104).normalize();
  private readonly right = new THREE.Vector3().crossVectors(new THREE.Vector3(0,1,0),this.axis).normalize();
  private readonly up = new THREE.Vector3().crossVectors(this.axis,this.right);
  private readonly centre = new THREE.Vector3();
  private readonly span = 148;

  constructor(renderer: THREE.WebGLRenderer, scene: THREE.Scene, circuit: THREE.Group, cars: THREE.Group[]) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    const sun = this.sun, dim = this.span / 2;
    sun.castShadow = true;
    sun.shadow.mapSize.setScalar(renderer.capabilities.maxTextureSize >= 2048 ? 2048 : 1024);
    Object.assign(sun.shadow.camera,{left:-dim, right:dim, top:dim, bottom:-dim, near:15, far:390});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.normalBias = .025;
    sun.shadow.bias = -.00012;
    sun.shadow.intensity = .95;
    scene.add(sun, sun.target, this.fill);
    this.prepare(circuit,cars);
  }

  prepare(circuit: THREE.Group, cars: THREE.Group[] = []) {
    // Feather the outer 12 m of the moving sun map without additional taps.
    // Preserve the custom road, glass and paint programs and their cache keys.
    const shadowChunk = THREE.ShaderChunk.shadowmap_pars_fragment.replace(
      'return mix( 1.0, shadow, shadowIntensity );', `
        vec2 edge = abs(shadowCoord.xy - .5);
        float weight = 1. - smoothstep(.42, .499, max(edge.x, edge.y));
        return mix(1., shadow, shadowIntensity * weight);`);
    const seen = new Set<THREE.Material>();
    function feather(mat: THREE.Material) {
      if (seen.has(mat)) return;
      seen.add(mat);
      const key = mat.customProgramCacheKey();
      const compile = mat.onBeforeCompile;
      mat.customProgramCacheKey = () => key + '-soft-edge';
      mat.onBeforeCompile = function(shader, renderer) {
        compile.call(this, shader, renderer);
        shader.fragmentShader = shader.fragmentShader.replace('#include <shadowmap_pars_fragment>', shadowChunk);
      };
    }
    circuit.traverse(obj=>{
      if (!(obj instanceof THREE.Mesh)) return;
      const mat = obj.material;
      if (mat.transparent || mat.side === THREE.BackSide) return;
      if (mat.isMeshLambertMaterial || mat.isMeshPhongMaterial || mat.isMeshStandardMaterial) {
        feather(mat);
        // Surface ribbons have baked lighting and should only receive.
        obj.castShadow = !obj.receiveShadow && obj.geometry.type !== 'PlaneGeometry';
        obj.receiveShadow = true;
      } else if (mat.alphaTest > .1 && obj instanceof THREE.InstancedMesh) obj.castShadow = true;
    });
    for(const root of cars) root.traverse(obj=>{
      if (!(obj instanceof THREE.Mesh) || obj.material.transparent) return;
      for (const mat of Array.isArray(obj.material) ? obj.material : [obj.material]) feather(mat);
      obj.castShadow = true;
      obj.receiveShadow = true;
    });
  }

  setSky(direction: THREE.Vector3, late:boolean, canyon=false, coast=false, harbour=false) {
    // Compensate for the lower angle while keeping detail on shaded asphalt.
    this.sun.color.setHex(coast ? 0xffdbab : late ? 0xffc27c : canyon ? 0xfff5e6 : 0xfff2de);
    this.sun.intensity = coast ? 4.18 : late ? 4.22 : canyon ? 2.98 : 3.06;
    this.sun.shadow.intensity = coast ? .94 : late ? .87 : canyon ? .90 : .95;
    this.fill.color.setHex(coast ? 0xbfdcff : late ? 0xbdd4ff : canyon ? 0xc8e1ff : 0xccdfff);
    this.fill.groundColor.setHex(coast ? 0xe7bca1 : late ? 0xe3a679 : canyon ? 0xeac3a4 : 0xdfb58e);
    this.fill.intensity = coast ? 1.59 : late ? 1.55 : canyon ? 1.48 : 1.32;
    if(harbour){
      this.sun.color.setHex(0xffdbdc);
      this.sun.intensity=1.86;
      this.sun.shadow.intensity=.68;
      this.fill.color.setHex(0xabcbff);
      this.fill.groundColor.setHex(0xab87ce);
      this.fill.intensity=1.82;
    }
    this.axis.copy(direction);
    this.right.set(0,1,0).cross(this.axis).normalize();
    this.up.crossVectors(this.axis,this.right);
  }

  // Test the same snapped light-space bounds as the shadow camera.
  private readonly offset = new THREE.Vector3();
  covers(position: THREE.Vector3, radius: number) {
    const delta = this.offset.subVectors(position, this.centre);
    const edge = this.span / 2 + radius;
    const depth = 210 - delta.dot(this.axis);
    return Math.abs(delta.dot(this.right)) <= edge && Math.abs(delta.dot(this.up)) <= edge
      && depth >= this.sun.shadow.camera.near - radius && depth <= this.sun.shadow.camera.far + radius;
  }

  follow(position: THREE.Vector3, tangent: THREE.Vector3) {
    const p = this.centre.copy(position).addScaledVector(tangent, 38);
    const texel = this.span / this.sun.shadow.mapSize.x;
    for(const axis of [this.right,this.up]) {
      const d = p.dot(axis);
      p.addScaledVector(axis, Math.round(d / texel) * texel - d);
    }
    this.sun.target.position.copy(p);
    this.sun.position.copy(p).addScaledVector(this.axis,210);
  }
}
