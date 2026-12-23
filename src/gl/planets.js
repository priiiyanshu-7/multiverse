import * as THREE from 'three';
import { NOISE } from './noise.js';

/*
  One planet shader, many worlds. Each world is compiled with its own TYPE so
  mobile GPUs only pay for the branch they use.

  TYPE 1  Somewhere Familiar  — winter Earth, warm city lights
  TYPE 2  The Softest Place   — a knitted patchwork planet, fairy lights at night
  TYPE 3  Beyond Our Stars    — violet continents, living light in the veins
  TYPE 4  A Little Bit Wild   — bamboo-green, snow-dusted, misty
  TYPE 5  Beneath the Blue    — all ocean, glowing reefs
  TYPE 6  Made of Magic       — twilight land, tulip fields, crystal
  TYPE 9  The Long Way Round  — golden-hour Earth
  TYPE 10 Home                — our ordinary blue planet
  TYPE 11 Moon
*/

const VERT = /* glsl */ `
  varying vec3 vObj; varying vec3 vWN; varying vec3 vWP;
  void main(){
    vObj = position;
    vWN = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWP = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

const FRAG = NOISE + /* glsl */ `
  uniform float uTime, uSeed, uDim, uSat, uHover;
  uniform vec3 uSun, uAccent;
  varying vec3 vObj; varying vec3 vWN; varying vec3 vWP;

  vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c*p.x + s*p.z, p.y, -s*p.x + c*p.z); }

  void main(){
    vec3 p = normalize(vObj);
    vec3 N = normalize(vWN);
    vec3 L = normalize(uSun);
    vec3 V = normalize(cameraPosition - vWP);
    vec3 H = normalize(L + V);
    float ndl = dot(N, L);
    float day = smoothstep(-0.15, 0.3, ndl);
    float diff = max(ndl, 0.0);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    vec3 sp = p * 1.0 + vec3(uSeed);

    vec3 alb = vec3(0.5); float spec = 0.0; vec3 emit = vec3(0.0); float cloud = 0.0; vec3 cloudCol = vec3(1.0);
    float rough = 60.0; vec3 rimCol = vec3(0.5, 0.7, 1.0);

  #if TYPE == 1 || TYPE == 10 || TYPE == 9
    float h = fbm(sp * 1.9) + 0.25 * fbm(sp * 6.0);
    float land = smoothstep(0.02, 0.06, h);
    float lat = abs(p.y);
    float detail = fbm3(sp * 14.0);
    vec3 ocean = mix(vec3(0.004, 0.02, 0.06), vec3(0.01, 0.06, 0.14), smoothstep(-0.6, 0.0, h));
    #if TYPE == 1
      vec3 ground = mix(vec3(0.16, 0.15, 0.14), vec3(0.32, 0.3, 0.29), detail * 0.5 + 0.5);
      float snow = smoothstep(0.25, 0.55, lat + h * 0.6 + detail * 0.15);
      ground = mix(ground, vec3(0.86, 0.88, 0.92), snow);
      ocean = mix(ocean, vec3(0.7, 0.78, 0.86), smoothstep(0.78, 0.86, lat + detail * 0.05));
      rimCol = vec3(0.55, 0.72, 1.0);
    #elif TYPE == 9
      vec3 ground = mix(vec3(0.42, 0.28, 0.14), vec3(0.62, 0.48, 0.26), detail * 0.5 + 0.5);
      ground = mix(ground, vec3(0.32, 0.36, 0.16), smoothstep(0.1, 0.5, fbm3(sp * 4.0)));
      ocean = mix(ocean, vec3(0.05, 0.08, 0.12), 0.4);
      rimCol = vec3(1.0, 0.7, 0.45);
    #else
      vec3 ground = mix(vec3(0.09, 0.18, 0.06), vec3(0.33, 0.28, 0.16), smoothstep(-0.2, 0.5, detail + (0.45 - lat) * 0.4));
      ground = mix(ground, vec3(0.55, 0.45, 0.3), smoothstep(0.2, 0.5, fbm3(sp * 3.0 + 7.0)) * (1.0 - smoothstep(0.35, 0.6, lat)));
      ground = mix(ground, vec3(0.92, 0.94, 0.97), smoothstep(0.72, 0.8, lat + detail * 0.05));
      ocean = mix(ocean, vec3(0.9, 0.93, 0.97), smoothstep(0.84, 0.9, lat + detail * 0.04));
      rimCol = vec3(0.45, 0.68, 1.0);
    #endif
    alb = mix(ocean, ground, land);
    spec = (1.0 - land) * 0.9;
    float city = smoothstep(0.62, 0.9, snoise(sp * 40.0)) * smoothstep(0.55, 0.85, fbm3(sp * 5.0) + 0.5) * land * (1.0 - smoothstep(0.55, 0.7, lat));
    emit = vec3(1.0, 0.7, 0.38) * city * 2.4;
    vec3 cp = rotY(p, uTime * 0.012) * 2.0 + vec3(uSeed * 2.0);
    float cb = fbm(cp) + 0.35 * fbm3(cp * 5.0 + 2.0);          // billows + fine wisps, no marbling
    float band = 0.75 + 0.25 * cos(p.y * 9.0);                  // weather belts
    cloud = smoothstep(0.12, 0.55, cb * band) * 0.88;
  #elif TYPE == 2
    float u = atan(p.z, p.x) / 6.2831853 + 0.5;
    float v = asin(clamp(p.y, -1.0, 1.0)) / 3.14159 + 0.5;
    float pn = fbm3(sp * 0.9);
    float pn2 = fbm3(sp * 0.9 + 9.0);
    vec3 cream = vec3(0.62, 0.52, 0.4), caramel = vec3(0.34, 0.19, 0.09), blue = vec3(0.09, 0.22, 0.42), berry = vec3(0.4, 0.08, 0.1);
    vec3 patchC = pn > 0.08 ? caramel : (pn2 > 0.1 ? blue : (pn2 < -0.18 ? berry : cream));
    // knit stitches — little V's
    vec2 st = vec2(u * 90.0 * (0.25 + 0.75 * sqrt(max(1.0 - p.y * p.y, 0.0))), v * 48.0);
    vec2 sf = fract(st); float side = step(0.5, sf.x);
    vec2 lc = vec2(fract(sf.x * 2.0) - 0.5, sf.y - 0.5);
    lc.x += (side > 0.5 ? -1.0 : 1.0) * lc.y * 0.55;
    float stitch = 1.0 - smoothstep(0.18, 0.5, length(lc * vec2(1.3, 0.62)));
    alb = patchC * (0.45 + 0.75 * stitch);
    // seams with running stitches
    float e1 = 1.0 - smoothstep(0.0, 0.025, abs(pn - 0.08));
    float e2 = 1.0 - smoothstep(0.0, 0.025, abs(pn2 - 0.1));
    float seam = max(e1, e2);
    float dash = step(0.5, fract((u + v) * 90.0));
    alb = mix(alb, alb * 0.45, seam);
    alb = mix(alb, vec3(0.95, 0.9, 0.8), seam * dash * 0.8 * (1.0 - smoothstep(0.0, 0.012, min(abs(pn - 0.08), abs(pn2 - 0.1)))));
    rough = 6.0; spec = 0.08;
    float fl = step(0.985, hash13(floor(p * 70.0)));
    float tw = 0.6 + 0.4 * sin(uTime * 2.0 + hash13(floor(p * 70.0)) * 30.0);
    emit = mix(vec3(1.0, 0.75, 0.4), vec3(0.5, 0.8, 1.0), step(0.5, hash13(floor(p * 70.0) + 3.0))) * fl * tw * 3.0;
    rimCol = vec3(1.0, 0.82, 0.62);
    diff = pow(max(ndl * 0.5 + 0.5, 0.0), 1.6); // fabric wraps light softly
  #elif TYPE == 3
    float h = fbm(sp * 1.6);
    float land = smoothstep(-0.02, 0.04, h);
    float veins = pow(ridged(sp * 3.2 + vec3(0.0, uTime * 0.01, 0.0)), 3.0);
    vec3 ground = mix(vec3(0.12, 0.05, 0.16), vec3(0.24, 0.12, 0.3), fbm3(sp * 8.0) * 0.5 + 0.5);
    ground = mix(ground, vec3(0.05, 0.18, 0.2), smoothstep(0.1, 0.4, fbm3(sp * 3.0 + 4.0)));
    vec3 ocean = vec3(0.01, 0.04, 0.05);
    alb = mix(ocean, ground, land);
    spec = (1.0 - land) * 0.6;
    float pulse = 0.55 + 0.45 * sin(uTime * 1.3 - length(p.xz) * 6.0);
    emit = mix(vec3(0.1, 0.9, 0.85), vec3(0.75, 0.35, 1.0), smoothstep(0.3, 0.7, fbm3(sp * 2.0))) * smoothstep(0.35, 0.75, veins) * land * pulse * 2.2;
    vec3 cp = rotY(p, uTime * 0.02) * 3.0 + uSeed;
    cloud = smoothstep(0.25, 0.65, fbm3(cp)) * 0.4;
    cloudCol = vec3(0.85, 0.75, 1.0);
    rimCol = vec3(0.6, 0.45, 1.0);
  #elif TYPE == 4
    float h = fbm(sp * 2.1);
    float land = smoothstep(-0.12, -0.06, h);
    float ridge = ridged(sp * 3.0);
    vec3 bamboo = mix(vec3(0.06, 0.16, 0.06), vec3(0.2, 0.34, 0.12), fbm3(sp * 18.0) * 0.5 + 0.5);
    vec3 ground = mix(bamboo, vec3(0.88, 0.9, 0.92), smoothstep(0.55, 0.75, ridge + abs(p.y) * 0.35));
    alb = mix(vec3(0.03, 0.07, 0.09), ground, land);
    spec = (1.0 - land) * 0.5;
    vec3 cp = rotY(p, uTime * 0.008) * 2.0 + uSeed;
    cloud = smoothstep(-0.1, 0.6, fbm(cp)) * 0.7;
    cloudCol = vec3(0.92, 0.94, 0.96);
    rimCol = vec3(0.75, 0.88, 1.0);
  #elif TYPE == 5
    float depth = fbm(sp * 1.6);
    vec3 abyss = vec3(0.0, 0.02, 0.06), shallow = vec3(0.0, 0.28, 0.36);
    alb = mix(abyss, shallow, smoothstep(-0.1, 0.55, depth));
    float isl = smoothstep(0.52, 0.56, depth);
    alb = mix(alb, vec3(0.75, 0.68, 0.5), isl);
    spec = 1.4 * (1.0 - isl); rough = 140.0;
    float reef = smoothstep(0.3, 0.5, depth) * (1.0 - isl) * smoothstep(0.4, 0.9, snoise(sp * 22.0) * 0.5 + 0.5);
    emit = vec3(0.2, 0.95, 0.85) * reef * (0.6 + 0.4 * sin(uTime * 0.9 + p.x * 9.0)) * 1.6;
    vec3 cp = rotY(p, uTime * 0.01) * 2.6 + uSeed;
    cloud = smoothstep(0.25, 0.7, fbm3(cp)) * 0.55;
    rimCol = vec3(0.3, 0.8, 1.0);
  #elif TYPE == 6
    float h = fbm(sp * 1.8);
    float land = smoothstep(-0.05, 0.0, h);
    vec3 ground = mix(vec3(0.14, 0.1, 0.24), vec3(0.24, 0.22, 0.4), fbm3(sp * 9.0) * 0.5 + 0.5);
    float field = smoothstep(0.0, 0.3, fbm3(sp * 3.5 + 2.0));
    vec3 cp6 = p * 70.0; vec3 cell = floor(cp6);
    float tul = step(0.6, hash13(cell)) * field * smoothstep(0.5, 0.2, length(fract(cp6) - 0.5));
    vec3 tcol = mix(vec3(0.95, 0.38, 0.45), vec3(1.0, 0.72, 0.5), hash13(cell + 1.0));
    ground = mix(ground, tcol, tul * 0.85);
    float crystal = smoothstep(0.6, 0.85, ridged(sp * 4.0)) * land;
    alb = mix(vec3(0.03, 0.04, 0.12), ground, land);
    spec = (1.0 - land) * 0.7 + crystal * 1.2;
    emit = vec3(0.65, 0.8, 1.0) * crystal * (0.5 + 0.5 * sin(uTime * 2.0 + hash13(floor(p * 40.0)) * 20.0)) * 1.4;
    emit += tcol * tul * 0.35;
    vec3 cp = rotY(p, uTime * 0.015) * 2.2 + uSeed;
    cloud = smoothstep(0.3, 0.7, fbm3(cp)) * 0.45;
    cloudCol = vec3(1.0, 0.85, 0.95);
    rimCol = vec3(0.85, 0.55, 1.0);
  #elif TYPE == 7
    // a world that is one glittering city: dark land, grids of light, neon rivers
    float h = fbm(sp * 1.7);
    float land = smoothstep(-0.08, -0.02, h);
    vec3 ground = mix(vec3(0.05, 0.05, 0.07), vec3(0.12, 0.12, 0.15), fbm3(sp * 10.0) * 0.5 + 0.5);
    alb = mix(vec3(0.01, 0.015, 0.03), ground, land);
    spec = (1.0 - land) * 0.9;
    vec2 gg = abs(fract(vec2(atan(p.z, p.x) * 60.0, p.y * 60.0)) - 0.5);
    float grid = (1.0 - smoothstep(0.0, 0.06, min(gg.x, gg.y))) * smoothstep(0.0, 0.5, fbm3(sp * 4.0) + 0.3);
    float towers = step(0.93, hash13(floor(p * 120.0))) * smoothstep(0.0, 0.4, fbm3(sp * 4.0) + 0.2);
    emit = (uAccent * grid * 1.4 + mix(uAccent, vec3(1.0, 0.75, 0.5), 0.5) * towers * 2.5) * land;
    emit += uAccent * smoothstep(0.02, 0.0, abs(h + 0.05)) * 1.5;   // light along the coasts
    vec3 cp = rotY(p, uTime * 0.01) * 2.4 + uSeed;
    cloud = smoothstep(0.3, 0.75, fbm3(cp)) * 0.35;
    cloudCol = vec3(0.6, 0.65, 0.8);
    rimCol = uAccent * 0.8;
  #elif TYPE == 8
    // ice: sheets, crevasses, a dark sea, and an aurora over the night side
    float h = fbm(sp * 1.5);
    float ice = smoothstep(-0.25, -0.1, h) + smoothstep(0.55, 0.75, abs(p.y));
    vec3 sheet = mix(vec3(0.78, 0.86, 0.92), vec3(0.95, 0.97, 1.0), fbm3(sp * 9.0) * 0.5 + 0.5);
    sheet *= 1.0 - smoothstep(0.75, 0.95, ridged(sp * 6.0)) * 0.35;
    alb = mix(vec3(0.01, 0.04, 0.07), sheet, clamp(ice, 0.0, 1.0));
    spec = (1.0 - clamp(ice, 0.0, 1.0)) * 0.8 + 0.15;
    float band = exp(-pow((abs(p.y) - 0.62) * 9.0, 2.0)) * (0.5 + 0.5 * sin(atan(p.z, p.x) * 7.0 + uTime * 0.4));
    emit = mix(vec3(0.2, 1.0, 0.6), vec3(0.5, 0.4, 1.0), smoothstep(0.55, 0.75, abs(p.y))) * band * 1.4;
    vec3 cp = rotY(p, uTime * 0.012) * 2.2 + uSeed;
    cloud = smoothstep(0.2, 0.7, fbm3(cp)) * 0.4;
    rimCol = vec3(0.6, 0.9, 1.0);
  #elif TYPE == 11
    float c = fbm(sp * 3.0);
    float crater = smoothstep(0.55, 0.6, snoise(sp * 7.0) * 0.5 + 0.5);
    alb = vec3(0.42, 0.4, 0.42) * (0.7 + 0.3 * c) * (1.0 - crater * 0.25);
    rimCol = vec3(0.5);
  #endif

    // lighting
    vec3 col = alb * (diff * 1.05 + 0.006);
    float sp2 = pow(max(dot(N, H), 0.0), rough) * spec * day;
    col += vec3(1.0, 0.95, 0.85) * sp2 * 1.4;
    col = mix(col, cloudCol * (diff * 1.2 + 0.01), cloud * (0.35 + 0.65 * day));
    col += emit * (1.0 - day) * (1.0 - cloud * 0.6);
    #if TYPE == 2 || TYPE == 3 || TYPE == 6 || TYPE == 5 || TYPE == 7
      col += emit * day * 0.18;
    #endif
    // limb haze on the lit side, a sliver on the dark side
    col += rimCol * fres * (0.05 + 0.6 * smoothstep(-0.2, 0.7, ndl)) * 0.45;

    float g = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(vec3(g), col, uSat);
    col *= uDim * (1.0 + uHover * 0.25);
    gl_FragColor = vec4(col, 1.0);
  }`;

const ATMO_FRAG = /* glsl */ `
  uniform vec3 uSun, uCol; uniform float uDensity, uDim;
  varying vec3 vObj; varying vec3 vWN; varying vec3 vWP;
  void main(){
    vec3 N = normalize(vWN), V = normalize(cameraPosition - vWP), L = normalize(uSun);
    float f = 1.0 - max(dot(N, V), 0.0);
    float rim = pow(f, 3.2) * smoothstep(1.0, 0.86, f);
    float lit = smoothstep(-0.45, 0.6, dot(N, L));
    float fwd = pow(max(dot(-V, L), 0.0), 6.0) * 0.8;  // backlit glow when the sun is behind
    gl_FragColor = vec4(uCol * rim * (lit * 0.9 + fwd) * uDensity * uDim * 0.6, 1.0);
  }`;

const typeOf = { humans: 1, teddy: 2, aliens: 3, time: 3, pandas: 4, ocean: 5, magic: 6, dragons: 6, heroes: 7, robots: 7, penguins: 8, old: 9, home: 10, dogs: 10 };
const accentOf = { heroes: '#5fb4ff', robots: '#ffe2bd' };
const atmoOf = {
  humans: '#7fb2ff', teddy: '#ffcf9a', aliens: '#9a6bff', time: '#c08bff', pandas: '#cfe6ff', ocean: '#5fd8ff', magic: '#e08bff', dragons: '#ff9a6a', heroes: '#6a8cff', robots: '#cfe8ff', penguins: '#9fe8ff', old: '#ffb070', home: '#6fa8ff', dogs: '#9fc4ff',
};

export function planetMaterial(type, { seed = 0, sun, accent = '#7fc8ff' }) {
  return new THREE.ShaderMaterial({
    defines: { TYPE: type },
    uniforms: { uTime: { value: 0 }, uSeed: { value: seed }, uSun: { value: sun }, uDim: { value: 1 }, uSat: { value: 1 }, uHover: { value: 0 }, uAccent: { value: new THREE.Color(accent) } },
    vertexShader: VERT, fragmentShader: FRAG,
  });
}

function atmosphere(radius, color, sun, density = 1) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: sun }, uCol: { value: new THREE.Color(color) }, uDensity: { value: density }, uDim: { value: 1 } },
    vertexShader: VERT, fragmentShader: ATMO_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(radius * 1.045, 96, 48), m);
}

function ring(inner, outer, colA, colB, sun) {
  const g = new THREE.RingGeometry(inner, outer, 160, 1);
  const m = new THREE.ShaderMaterial({
    uniforms: { uA: { value: new THREE.Color(colA) }, uB: { value: new THREE.Color(colB) }, uIn: { value: inner }, uOut: { value: outer }, uDim: { value: 1 } },
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uA, uB; uniform float uIn, uOut, uDim; varying vec3 vP;
      float hh(float x){ return fract(sin(x * 91.7) * 43758.5); }
      void main(){
        float t = (length(vP.xy) - uIn) / (uOut - uIn);
        float bands = 0.5 + 0.5 * sin(t * 90.0) * sin(t * 23.0 + 1.0);
        float gaps = smoothstep(0.0, 0.03, abs(t - 0.62)) * smoothstep(0.0, 0.02, abs(t - 0.3));
        float a = bands * gaps * smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.85, t) * (0.35 + 0.65 * hh(floor(t * 60.0)));
        gl_FragColor = vec4(mix(uA, uB, t) * a * 0.55 * uDim, 1.0);
      }`,
    side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  return new THREE.Mesh(g, m);
}

/* A star surface — granulation, limb darkening, a corona that breathes. */
export function starMaterial(color, { hot = 1 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uCol: { value: new THREE.Color(color) }, uHot: { value: hot }, uSeed: { value: Math.random() * 10 } },
    vertexShader: VERT,
    fragmentShader: NOISE + /* glsl */ `
      uniform float uTime, uHot, uSeed; uniform vec3 uCol;
      varying vec3 vObj; varying vec3 vWN; varying vec3 vWP;
      void main(){
        vec3 p = normalize(vObj);
        vec3 N = normalize(vWN), V = normalize(cameraPosition - vWP);
        float mu = max(dot(N, V), 0.0);
        float gran = fbm(p * 7.0 + vec3(uSeed, uTime * 0.06, 0.0)) * 0.5 + 0.5;
        float cells = snoise(p * 28.0 + uTime * 0.12) * 0.5 + 0.5;
        float spots = smoothstep(0.62, 0.7, fbm3(p * 2.2 + uSeed + uTime * 0.01));
        vec3 c = uCol * (0.65 + 0.7 * gran) * (0.85 + 0.25 * cells);
        c *= 1.0 - spots * 0.55;
        c = mix(c, vec3(1.0, 0.97, 0.92), smoothstep(0.55, 1.0, mu) * 0.55);
        c *= 0.35 + 0.65 * pow(mu, 0.45);
        gl_FragColor = vec4(c * 2.2 * uHot, 1.0);
      }`,
  });
}

/*
  Build a world for the observatory. Returns a group with:
    userData.radius   — for hit-testing and framing
    userData.update(t)
    userData.setVisited(bool)
*/
export function createWorld(u, { sun, envMap, glow }) {
  const g = new THREE.Group();
  const mats = [];
  let radius = 3.2;
  let spinner = null;

  if (u.id === 'stars' || u.id === 'celestial') {
    radius = 2.6;
    const a = new THREE.Mesh(new THREE.SphereGeometry(0.9, 64, 32), starMaterial('#ffb36a'));
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.75, 64, 32), starMaterial('#6cc6ff'));
    const ga = glow('#ffb36a', 9), gb = glow('#6cc6ff', 8);
    const pair = new THREE.Group();
    pair.add(a, b, ga, gb);
    g.add(pair);
    mats.push(a.material, b.material, ga.material, gb.material);
    g.userData.tick = (t) => {
      const w = t * 0.6;
      a.position.set(Math.cos(w) * 1.3, Math.sin(w) * 0.25, Math.sin(w) * 1.3);
      b.position.set(-Math.cos(w) * 1.55, -Math.sin(w) * 0.25, -Math.sin(w) * 1.55);
      ga.position.copy(a.position); gb.position.copy(b.position);
    };
  } else if (u.id === 'tiny' || u.id === 'hamsters') {
    // a Christmas ornament, hanging in space, with a whole Earth inside
    radius = 3.0;
    const inner = new THREE.Mesh(new THREE.SphereGeometry(1.45, 96, 48), planetMaterial(10, { seed: 3.3, sun }));
    mats.push(inner.material);
    spinner = inner;
    // hand-made glass: fresnel rim, two window reflections (amber + blue, us again), thin-film shimmer.
    // Far cheaper than true transmission, which would re-render the whole scene.
    const glass = new THREE.Mesh(
      new THREE.SphereGeometry(2.7, 96, 64),
      new THREE.ShaderMaterial({
        uniforms: { uSun: { value: sun }, uTime: { value: 0 }, uDim: { value: 1 } },
        vertexShader: VERT,
        fragmentShader: /* glsl */ `
          uniform vec3 uSun; uniform float uTime, uDim;
          varying vec3 vObj; varying vec3 vWN; varying vec3 vWP;
          void main(){
            vec3 N = normalize(vWN), V = normalize(cameraPosition - vWP), L = normalize(uSun);
            float nv = max(dot(N, V), 0.0);
            float fres = 0.04 + 0.96 * pow(1.0 - nv, 5.0);
            vec3 R = reflect(-V, N);
            // thin film: colour drifts with viewing angle
            vec3 film = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + nv * 1.6 + 0.2));
            vec3 col = film * fres * 0.55;
            // window-light reflections
            float sunSpec = pow(max(dot(R, L), 0.0), 220.0) * 6.0;
            float amber = pow(max(dot(R, normalize(vec3(-0.5, 0.35, 0.8))), 0.0), 60.0);
            float blue = pow(max(dot(R, normalize(vec3(0.6, -0.2, 0.75))), 0.0), 60.0);
            col += vec3(1.0, 0.97, 0.92) * sunSpec + vec3(1.0, 0.7, 0.4) * amber * 1.4 + vec3(0.45, 0.75, 1.0) * blue * 1.2;
            col += vec3(0.85, 0.9, 1.0) * pow(1.0 - nv, 3.0) * 0.25;
            gl_FragColor = vec4(col * uDim, 1.0);
          }`,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }),
    );
    mats.push(glass.material);
    const capMat = new THREE.MeshPhysicalMaterial({ color: '#c9a36a', metalness: 1, roughness: 0.28, envMap, envMapIntensity: 1.4 });
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.72, 48, 1), capMat);
    cap.position.y = 2.72;
    // fluted cap detail
    const flute = new THREE.Mesh(new THREE.TorusGeometry(0.66, 0.05, 8, 48), capMat);
    flute.rotation.x = Math.PI / 2; flute.position.y = 2.4;
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 12, 40), capMat);
    loop.position.y = 3.35;
    const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 80, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color('#e8d2a2').multiplyScalar(0.55) }));
    thread.position.y = 3.6 + 40;
    g.add(inner, glass, cap, flute, loop, thread);
    g.userData.tick = (t) => { g.rotation.z = Math.sin(t * 0.4) * 0.03; g.rotation.x = Math.cos(t * 0.33) * 0.02; };
  } else {
    const type = typeOf[u.id] || 1;
    radius = { humans: 3.4, teddy: 3.0, aliens: 3.6, time: 3.5, pandas: 3.1, ocean: 3.8, magic: 3.3, dragons: 3.4, heroes: 3.3, robots: 3.0, penguins: 3.2, dogs: 3.1, old: 3.2, home: 3.4 }[u.id] || 3.2;
    const body = new THREE.Mesh(new THREE.SphereGeometry(radius, 128, 64), planetMaterial(type, { seed: (u.number | 0) * 0.37 % 17 + (u.id === 'robots' ? 5.5 : 0), sun, accent: accentOf[u.id] }));
    body.rotation.z = 0.32;
    spinner = body;
    mats.push(body.material);
    const atmo = atmosphere(radius, atmoOf[u.id] || '#7fb2ff', sun, u.id === 'teddy' ? 0.8 : 1.1);
    mats.push(atmo.material);
    g.add(body, atmo);

    if (u.id === 'aliens' || u.id === 'time') {
      const r = ring(radius * 1.45, radius * 2.3, '#b48cff', '#6be0d6', sun);
      r.rotation.x = -1.2; r.rotation.y = 0.3;
      mats.push(r.material);
      g.add(r);
      [[0.55, 6.2, 0.4, 0.0], [0.38, 8.2, 0.25, 2.0]].forEach(([s, d, sp, ph]) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(s, 48, 24), planetMaterial(11, { seed: ph + 3, sun }));
        mats.push(m.material);
        m.userData.orbit = { d, sp, ph };
        g.add(m);
      });
    }
    if (u.id === 'magic' || u.id === 'dragons') {
      const moon = new THREE.Mesh(new THREE.SphereGeometry(1.1, 64, 32), planetMaterial(11, { seed: 8, sun }));
      mats.push(moon.material);
      moon.userData.orbit = { d: 7.5, sp: 0.05, ph: 1.0, tilt: 0.5 };
      g.add(moon);
      // floating islands
      const isl = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#3a3050', roughness: 0.9, flatShading: true, envMap, envMapIntensity: 0.6 }), 40);
      const M = new THREE.Matrix4();
      for (let i = 0; i < 40; i++) {
        const a = (i / 40) * Math.PI * 2 + Math.random() * 0.1;
        const rr = radius * (1.35 + Math.random() * 0.25);
        const s = 0.05 + Math.random() * 0.14;
        M.compose(new THREE.Vector3(Math.cos(a) * rr, (Math.random() - 0.5) * 0.4, Math.sin(a) * rr), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.random() * 3, Math.random() * 3, 0)), new THREE.Vector3(s, s * 0.6, s));
        isl.setMatrixAt(i, M);
      }
      isl.rotation.x = 0.25;
      g.add(isl);
      g.userData.islands = isl;
    }
  }

  // the golden orbit a world earns once she has visited it
  const orbitGeo = new THREE.TorusGeometry(radius * 1.75, 0.012, 6, 256);
  const orbitMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd79a').multiplyScalar(2.2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const orbit = new THREE.Mesh(orbitGeo, orbitMat);
  orbit.rotation.x = Math.PI / 2 - 0.35; orbit.rotation.y = 0.2;
  g.add(orbit);
  const mote = glow('#ffd79a', 1.6);
  mote.material.uniforms.uInt.value = 0;
  g.add(mote);

  g.userData.radius = radius;
  g.userData.u = u;
  g.userData.visited = 0;
  g.userData.setVisited = (v) => { g.userData.visited = v ? 1 : 0; };
  g.userData.update = (t, dt) => {
    mats.forEach((m) => { if (m.uniforms && m.uniforms.uTime) m.uniforms.uTime.value = t; });
    if (spinner) spinner.rotation.y += dt * 0.035;
    if (g.userData.tick) g.userData.tick(t);
    g.children.forEach((c) => {
      const o = c.userData.orbit;
      if (o) { const a = t * o.sp + o.ph; c.position.set(Math.cos(a) * o.d, Math.sin(a) * o.d * (o.tilt || 0.15), Math.sin(a) * o.d); c.rotation.y += dt * 0.05; }
    });
    if (g.userData.islands) g.userData.islands.rotation.y += dt * 0.02;
    const vis = g.userData.visited;
    orbitMat.opacity += (vis * 0.9 - orbitMat.opacity) * Math.min(1, dt * 0.8);
    const ma = t * 0.35;
    const R = radius * 1.75;
    const lp = new THREE.Vector3(Math.cos(ma) * R, 0, Math.sin(ma) * R).applyEuler(orbit.rotation);
    mote.position.copy(lp);
    mote.material.uniforms.uInt.value = orbitMat.opacity;
    mote.material.uniforms.uTime.value = t;
  };
  g.userData.setDim = (d, sat) => {
    mats.forEach((m) => { if (m.uniforms && m.uniforms.uDim) m.uniforms.uDim.value = d; if (m.uniforms && m.uniforms.uSat) m.uniforms.uSat.value = sat; });
  };
  g.userData.setHover = (h) => { mats.forEach((m) => { if (m.uniforms && m.uniforms.uHover) m.uniforms.uHover.value = h; }); };
  return g;
}
