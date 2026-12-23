import * as THREE from 'three';

// Shared 1x1 blank texture for undamaged cars so 40 cars do not eagerly allocate
// ~31 MB of RAM and ~40 MB of VRAM at startup. Real panel maps are allocated lazily
// on first contact and released on reset().
const BLANK_MAP = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
BLANK_MAP.magFilter = THREE.LinearFilter;
BLANK_MAP.minFilter = THREE.LinearFilter;
BLANK_MAP.generateMipmaps = false;
BLANK_MAP.needsUpdate = true;

const EMPTY_PIXELS = new Uint8Array(0);

// One strip per panel, indexed from left to right or nose to tail.
// Paint only at contact time. The clean livery and collision hull never change.
export class BodyDamage {
  private readonly level = new THREE.Vector4(0, 0, 0, 0);
  private readonly uniform = { value: BLANK_MAP as THREE.DataTexture };
  private pixels: Uint8Array<ArrayBuffer> = EMPTY_PIXELS;
  private marks: THREE.DataTexture | null = null;
  private serial = 0;

  constructor(private readonly width = 512, private readonly rows = 96) {}

  private ensureMap(): Uint8Array<ArrayBuffer> {
    if (!this.marks) {
      this.pixels = new Uint8Array(this.width * this.rows * 4 * 4);
      const tex = new THREE.DataTexture(this.pixels, this.width, this.rows * 4);
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
      this.marks = tex;
      this.uniform.value = tex;
    }
    return this.pixels;
  }

  reset() {
    if (!this.serial && !this.marks) return;
    this.serial = 0;
    this.level.set(0, 0, 0, 0);
    if (this.marks) {
      this.marks.dispose();
      this.marks = null;
    }
    this.pixels = EMPTY_PIXELS;
    this.uniform.value = BLANK_MAP;
  }

  contact(side: number, end: number, force: number, offset = 0) {
    if (force <= 0 || (!side && !end)) return;
    const pixels = this.ensureMap();
    const { width, rows } = this;
    const index = side ? (side < 0 ? 0 : 1) : (end < 0 ? 2 : 3);
    const size = side ? 5 : 2.3, amount = Math.min(1, force);
    this.level.setComponent(index, Math.min(1, this.level.getComponent(index) + amount));
    let seed = ++this.serial * 9173 + index * 7549 + Math.round(offset * 100);
    const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const cx = THREE.MathUtils.clamp(.5 + offset / size, .035, .965) * width;
    const cy = rows * (.33 + .17 * rand());
    const radius = (side ? .36 + .65 * amount : .19 + .39 * amount) * width / size;
    const height = rows * (.083 + .145 * amount);
    const slope = (rand() - .5) * .56;
    // Smudged rubber, a crease, then broken short gouges of primer and alloy.
    for (let pass = 0; pass < 18 + amount * 24; pass++) {
      const base = pass === 0;
      const x = base ? cx : cx + (rand() - .5) * radius * 1.27;
      const y = base ? cy : cy + (rand() - .5) * height * 1.47;
      const rx = base ? radius : radius * (.045 + .53 * rand() ** 2);
      const ry = base ? height : .55 + rand() ** 2 * height * .32;
      const tilt = slope + (base ? 0 : (rand() - .5) * .45);
      const metal = !base && rand() < .24;
      const value = metal ? 85 + rand() * 104 : 8 + rand() * 48;
      const opacity = (base ? .52 : .52 + rand() * .48) * Math.min(1, .3 + amount * 1.9);
      for (let i = Math.max(0, Math.floor(x - rx)); i <= Math.min(width - 1, x + rx); i++) {
        const u = (i - x) / rx;
        const row = y + height * (tilt * u + Math.sin(u * 5 + pass) * .036);
        const spread = ry * (.58 + .53 * rand());
        for (let j = Math.max(1, Math.floor(row - spread)); j <= Math.min(rows - 2, row + spread); j++) {
          const r = 1 - u * u - ((j - row) / spread) ** 2;
          if (r <= 0) continue;
          const k = ((index * rows + j) * width + i) * 4;
          const alpha = opacity * Math.sqrt(r) * (.47 + .53 * rand());
          if (base) pixels[k] = Math.min(255, pixels[k] + 255 * amount * r);
          if (metal && rand() < .38) continue;
          pixels[k + 1] = value;
          pixels[k + 2] = Math.min(255, pixels[k + 2] * (1 - alpha) + 255 * alpha);
        }
      }
    }
    this.marks!.needsUpdate = true;
  }

  apply(shader: THREE.WebGLProgramParametersWithUniforms) {
    shader.uniforms.wearMap = this.uniform;
    shader.uniforms.wear = { value: this.level };
    const common = `
      uniform sampler2D wearMap;
      uniform vec4 wear;
      varying vec3 panelPoint;
      vec2 wearUV(vec3 p, bool flank) {
        float band = flank ? step(0.,p.x) : 2.+step(0.,p.z);
        return vec2(.5+(flank?p.z/5.:p.x/2.3),(band+clamp(p.y,.02,.96))*.25);
      }
    `;
    shader.vertexShader = common + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      panelPoint=position;
      if(position.y<.94){
        vec2 level=mix(wear.xz,wear.yw,step(vec2(0.),position.xz));
        vec2 depth=vec2(0.);
        if(level.x>0. && abs(position.x)>.75) depth.x=textureLod(wearMap,wearUV(position,true),2.).r;
        if(level.y>0. && abs(position.z)>1.94) depth.y=textureLod(wearMap,wearUV(position,false),2.).r;
        transformed.xz-=sign(position.xz)*smoothstep(vec2(.2),vec2(.88),depth)*vec2(.07,.13);
      }
    `);
    shader.fragmentShader = common + shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec2 level=mix(wear.xz,wear.yw,step(vec2(0.),panelPoint.xz));
      if(panelPoint.y<.91){
        vec3 mark=vec3(0.);
        if(level.x>0. && abs(panelPoint.x)>.85)
          mark=texture2D(wearMap,wearUV(panelPoint,true)).rgb*smoothstep(.85,1.,abs(panelPoint.x));
        if(level.y>0. && abs(panelPoint.z)>2.1){
          vec3 endMark=texture2D(wearMap,wearUV(panelPoint,false)).rgb*smoothstep(2.1,2.29,abs(panelPoint.z));
          if(endMark.b>mark.b) mark=endMark;
        }
        vec3 scuff=vec3(.012,.016,.024)+vec3(.86,.92,1.)*mark.g*mark.g;
        outgoingLight=mix(outgoingLight,scuff,mark.b);
      }
      #include <opaque_fragment>
    `);
  }
}
