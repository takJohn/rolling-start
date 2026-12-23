import type { Material } from 'three';

// Sample in course metres so the pattern follows the mirrored landscape.
// The geometric normal selects projections that have area on this face,
// including steep triangles where the ground plane would collapse to a line.
export function terrainMap(material:Material, scale:number, rockScale?:number){
  const prepare=material.onBeforeCompile;
  material.customProgramCacheKey=()=> 'terrain-'+scale+'-'+rockScale;
  material.onBeforeCompile=function(shader,renderer){
    prepare.call(this,shader,renderer);
    const varying='varying vec3 terrainPoint;\n';
    shader.vertexShader=varying+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n terrainPoint=position;');
    shader.fragmentShader=varying+`
      vec3 stoneGrain(sampler2D tile,vec3 p,vec3 weights){
        return texture2D(tile,p.zy).rgb*weights.x
             + texture2D(tile,p.xz).rgb*weights.y
             + texture2D(tile,p.xy).rgb*weights.z;
      }
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 slope=cross(dFdx(terrainPoint),dFdy(terrainPoint));
      vec3 weights=slope*slope;
      weights/=max(dot(weights,vec3(1.)),1.e-25);
      vec3 grain=stoneGrain(map,terrainPoint/${scale.toFixed(2)},weights);
      ${rockScale ? `grain=mix(grain,1.48*stoneGrain(schistMap,terrainPoint/${rockScale.toFixed(2)},weights),vStone);` : ''}
      diffuseColor.rgb*=grain;
    `);
  };
}
