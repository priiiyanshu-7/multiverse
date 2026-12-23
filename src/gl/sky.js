import * as THREE from 'three';
import { NOISE } from './noise.js';

// Deterministic randomness, so every visit sees the same sky.
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* Stars: real-ish magnitude distribution, colour temperature, twinkle,
   and a per-star "birth" threshold so the sky can be revealed slowly. */
export function createStars({ count = 7000, rMin = 380, rMax = 900, seed = 7, band = 0.35 } = {}) {
  const r = rng(seed);
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const birth = new Float32Array(count);
  const temps = [[0.62, 0.74, 1.0], [0.8, 0.87, 1.0], [1.0, 0.97, 0.92], [1.0, 0.86, 0.66], [1.0, 0.72, 0.5]];
  for (let i = 0; i < count; i++) {
    // concentrate some stars in a soft galactic band
    let u = r() * 2 - 1;
    if (r() < band) u *= 0.18;
    const th = r() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    const rad = rMin + r() * (rMax - rMin);
    // tilt the band
    const x = s * Math.cos(th), y = u, z = s * Math.sin(th);
    const ty = y * 0.86 - x * 0.5, tx = x * 0.86 + y * 0.5;
    pos.set([tx * rad, ty * rad, z * rad], i * 3);
    const t = temps[Math.min(4, Math.floor(Math.pow(r(), 1.4) * 5))];
    col.set(t, i * 3);
    const m = Math.pow(r(), 9);           // most stars tiny, a few bright
    size[i] = 0.7 + m * 5.5;
    birth[i] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  g.setAttribute('aBirth', new THREE.BufferAttribute(birth, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uReveal: { value: 1 }, uPR: { value: 1 }, uBright: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aSize; attribute float aBirth; attribute vec3 color;
      uniform float uTime, uReveal, uPR, uBright;
      varying vec3 vCol; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        float born = smoothstep(aBirth, aBirth + 0.08, uReveal);
        float tw = 0.75 + 0.25 * sin(uTime * (0.6 + aBirth * 2.4) + aBirth * 60.0);
        vCol = color; vA = born * tw * uBright;
        gl_PointSize = aSize * uPR * (0.85 + 0.3 * tw);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vCol; varying float vA;
      void main(){
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        float a = smoothstep(0.5, 0.0, d);
        a = a * a;
        gl_FragColor = vec4(vCol * a * vA * 1.6, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.renderOrder = -5;
  return pts;
}

/* Nebula sky: slow volumetric-feeling clouds painted on a huge inverted sphere.
   Painted ONCE into an equirectangular texture (bake), then just sampled —
   the expensive noise never runs per frame. Alpha keeps "how much gas is here"
   so the sky can still be lit from within when the two stars meet. */
const NEB_FN = /* glsl */ `
  uniform float uSeed; uniform vec3 uA, uB, uC;
  vec4 nebula(vec3 d){
    vec3 p = d * 1.6 + vec3(uSeed);
    vec3 q = vec3(fbm3(p), fbm3(p + vec3(5.2, 1.3, 2.8)), 0.0);
    float n = fbm(p * 1.3 + q * 1.4);
    float n2 = fbm3(p * 3.1 - q);
    float dens = smoothstep(-0.25, 0.75, n);
    float dust = smoothstep(0.1, 0.6, n2) * 0.6;
    vec3 col = mix(uA, uB, smoothstep(-0.3, 0.6, q.x));
    col = mix(col, uC, smoothstep(0.2, 0.8, n2) * 0.7);
    col *= dens * (1.0 - dust * 0.85);
    float band = exp(-pow(dot(d, normalize(vec3(0.5, 0.86, 0.0))) * 3.2, 2.0));
    col += uA * band * 0.35 * dens;
    float gas = pow(dens, 1.8) * (1.0 - dust * 0.95) * 0.75 + 0.015;
    return vec4(col, gas);
  }`;

export function createNebula({ radius = 950, colA = '#1a1240', colB = '#0b2a4a', colC = '#3a1830', intensity = 1, seed = 0 } = {}) {
  const uniforms = {
    uTime: { value: 0 }, uInt: { value: intensity }, uSeed: { value: seed },
    uA: { value: new THREE.Color(colA) }, uB: { value: new THREE.Color(colB) }, uC: { value: new THREE.Color(colC) },
    uGlow: { value: 0 }, uGlowCol: { value: new THREE.Color('#ffe2b0') }, uGlowDir: { value: new THREE.Vector3(0, 0, -1) },
    uMap: { value: null },
  };
  const m = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; uniform float uInt, uGlow; uniform vec3 uGlowCol, uGlowDir;
      varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + 0.5, asin(clamp(d.y, -1.0, 1.0)) / 3.14159265 + 0.5);
        vec4 neb = texture2D(uMap, uv);
        vec3 col = neb.rgb;
        // lit from within: the nebula shows its own colours, brightest around the light source
        float g = pow(max(dot(d, normalize(uGlowDir)), 0.0), 7.0);
        vec3 own = normalize(col + 1e-3);
        vec3 lit = mix(own * 1.3, uGlowCol, 0.25 + g * 0.45);
        col += lit * uGlow * neb.a * (0.06 + g * 1.6);
        gl_FragColor = vec4(col * uInt, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 32), m);
  mesh.renderOrder = -10;
  mesh.userData.bake = (renderer, w = 2048) => {
    const rt = new THREE.WebGLRenderTarget(w, w / 2, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    const bm = new THREE.ShaderMaterial({
      uniforms: { uSeed: uniforms.uSeed, uA: uniforms.uA, uB: uniforms.uB, uC: uniforms.uC },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: NOISE + NEB_FN + /* glsl */ `
        varying vec2 vUv;
        void main(){
          float lon = (vUv.x - 0.5) * 6.2831853, lat = (vUv.y - 0.5) * 3.14159265;
          vec3 d = vec3(cos(lat) * sin(lon), sin(lat), -cos(lat) * cos(lon));
          gl_FragColor = nebula(d);
        }`,
      depthTest: false, depthWrite: false,
    });
    const sc = new THREE.Scene();
    sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bm));
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const prev = renderer.getRenderTarget(), tm = renderer.toneMapping;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.setRenderTarget(rt);
    renderer.render(sc, cam);
    renderer.setRenderTarget(prev);
    renderer.toneMapping = tm;
    bm.dispose();
    uniforms.uMap.value = rt.texture;
  };
  return mesh;
}

/* A light: core + halo + very faint horizontal flare. Camera-facing. */
export function createGlow(color = '#ffb36a', size = 1) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(color) }, uInt: { value: 1 }, uTime: { value: 0 }, uFlare: { value: 0.35 }, uSeed: { value: Math.random() * 10 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){
        vUv = uv - 0.5;
        // billboard
        vec3 cr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 cu = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 sc = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), 1.0);
        vec3 wp = (modelMatrix * vec4(0.0,0.0,0.0,1.0)).xyz + cr * position.x * sc.x + cu * position.y * sc.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol; uniform float uInt, uTime, uFlare, uSeed;
      varying vec2 vUv;
      void main(){
        float d = length(vUv);
        float core = exp(-d * d * 900.0);
        float halo = exp(-d * 9.0) * 0.55 + exp(-d * 26.0) * 0.6;
        float flare = exp(-abs(vUv.y) * 260.0) * exp(-abs(vUv.x) * 6.0) * uFlare;
        float breathe = 0.92 + 0.08 * sin(uTime * 1.7 + uSeed);
        vec3 c = uCol * (halo + flare) * breathe + vec3(1.0, 0.98, 0.95) * core * 2.2;
        float edge = smoothstep(0.5, 0.36, d);
        gl_FragColor = vec4(c * uInt * edge, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
  mesh.scale.setScalar(size);
  mesh.frustumCulled = false;
  mesh.renderOrder = 10;
  return mesh;
}

/* A trail: a fading dust wake behind a moving light. */
export function createTrail(color = '#ffb36a', length = 160, size = 6) {
  const pos = new Float32Array(length * 3);
  const age = new Float32Array(length);
  for (let i = 0; i < length; i++) age[i] = i / (length - 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aAge', new THREE.BufferAttribute(age, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(color) }, uInt: { value: 1 }, uPR: { value: 1 }, uSize: { value: size } },
    vertexShader: /* glsl */ `
      attribute float aAge; uniform float uPR, uSize; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vA = pow(1.0 - aAge, 1.6);
        gl_PointSize = uSize * uPR * (0.25 + 0.75 * vA) * (60.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol; uniform float uInt; varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        gl_FragColor = vec4(uCol * a * a * vA * uInt * 0.55, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  let count = 0;
  g.setDrawRange(0, 0);
  pts.userData.push = (v) => {
    pos.copyWithin(3, 0, (length - 1) * 3);
    pos[0] = v.x; pos[1] = v.y; pos[2] = v.z;
    count = Math.min(length, count + 1);
    g.setDrawRange(0, count);   // a trail grows from nothing; it never piles up in one spot
    g.attributes.position.needsUpdate = true;
  };
  pts.userData.reset = () => { count = 0; g.setDrawRange(0, 0); };
  return pts;
}
