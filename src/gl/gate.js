import * as THREE from 'three';
import { NOISE } from './noise.js';
import { rng } from './sky.js';

/*
  THE THRESHOLD
  An armillary gate older than light: five machined rings of dark,
  lathe-turned titanium, a field of drifting fragments, three broken outer
  arcs, and an obsidian mirror at its heart that becomes a window.

  Its glyphs are made of only two kinds of stroke. They are us.
*/

const GLYPH_CHUNK = /* glsl */ `
uniform float uIgnite, uTime, uEnergy, uRingIndex, uInner, uOuter, uSeedR, uWarmth;
varying vec3 vLocal; varying vec3 vONormal;
float gh(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec3 gateGlyphs(){
  float face = smoothstep(0.55, 0.8, abs(vONormal.z));
  float r = length(vLocal.xy);
  float a = atan(vLocal.y, vLocal.x);
  float an = a / 6.2831853 + 0.5;
  float w = uOuter - uInner;
  float b0 = uInner + w * 0.24, b1 = uOuter - w * 0.24;
  float inBand = smoothstep(b0 - 0.01, b0, r) * smoothstep(b1 + 0.01, b1, r);
  float N = floor(6.2831853 * r / 1.05);
  float cell = floor(an * N);
  float fx = fract(an * N);
  float fy = clamp((r - b0) / (b1 - b0), 0.0, 1.0);
  // each glyph: a 2x3 grid of strokes — only two kinds: a bar (me) and a dot (you)
  vec2 g = vec2((fx - 0.2) / 0.6, fy) * vec2(2.0, 3.0);
  vec2 gi = floor(g), gf = fract(g);
  float inside = step(0.0, g.x) * step(g.x, 2.0);
  float on = step(0.42, gh(vec2(cell * 7.0 + gi.x, gi.y + uSeedR * 13.0)));
  float isDot = step(0.62, gh(vec2(cell + uSeedR, gi.x * 3.0 + gi.y)));
  float horiz = step(0.5, gh(vec2(cell * 3.1, gi.x + gi.y * 2.0 + uSeedR)));
  float hb = smoothstep(0.2, 0.12, abs(gf.y - 0.5)) * smoothstep(0.05, 0.15, gf.x) * smoothstep(0.95, 0.85, gf.x);
  float vb = smoothstep(0.2, 0.12, abs(gf.x - 0.5)) * smoothstep(0.05, 0.15, gf.y) * smoothstep(0.95, 0.85, gf.y);
  float dt = smoothstep(0.22, 0.14, length(gf - 0.5));
  float bar = mix(mix(vb, hb, horiz), dt, isDot) * inside;
  float gap = 1.0;
  float sparse = step(0.18, gh(vec2(cell, uSeedR + 3.0)));
  float glyph = on * bar * gap * sparse * inBand * face;
  float order = fract(an + 0.25 + uSeedR * 0.11);
  float lit = smoothstep(order, order + 0.035, uIgnite * 1.04);
  float run = fract(an - uTime * (0.07 + uRingIndex * 0.023) * (mod(uRingIndex, 2.0) < 0.5 ? 1.0 : -1.0));
  float pulse = exp(-pow((run - 0.5) * 9.0, 2.0)) * uEnergy;
  vec3 warm = vec3(1.0, 0.78, 0.5), cool = vec3(0.55, 0.8, 1.0);
  vec3 tint = mix(cool, warm, uWarmth);
  vec3 col = mix(tint, mix(cool, warm, 1.0 - uWarmth), isDot) * glyph * lit * (0.75 + pulse * 2.2);
  // the inner lip of each ring carries a thread of energy
  float lip = exp(-pow((r - uInner - 0.025) / 0.018, 2.0)) * face;
  col += mix(warm, cool, 0.5) * lip * uEnergy * (0.18 + pulse * 0.9);
  return col;
}
`;

function ringShape(R, w, a0 = 0, a1 = Math.PI * 2) {
  const s = new THREE.Shape();
  if (a1 - a0 >= Math.PI * 2 - 1e-4) {
    s.absarc(0, 0, R, 0, Math.PI * 2, false);
    const h = new THREE.Path();
    h.absarc(0, 0, R - w, 0, Math.PI * 2, true);
    s.holes.push(h);
  } else {
    s.absarc(0, 0, R, a0, a1, false);
    s.absarc(0, 0, R - w, a1, a0, true);
  }
  return s;
}

function gateMaterial(envMap, shared, ring) {
  const m = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#5a5a62'), metalness: 1, roughness: 0.3,
    clearcoat: 0.6, clearcoatRoughness: 0.18, envMap, envMapIntensity: 0,
  });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, shared, {
      uRingIndex: { value: ring.index }, uInner: { value: ring.inner }, uOuter: { value: ring.outer },
      uSeedR: { value: ring.seed }, uWarmth: { value: ring.warmth },
    });
    sh.vertexShader = 'varying vec3 vLocal; varying vec3 vONormal;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vLocal = position; vONormal = objectNormal;');
    sh.fragmentShader = GLYPH_CHUNK + sh.fragmentShader
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        { float rr = length(vLocal.xy); float lathe = sin(rr * 520.0) * 0.5 + 0.5; float lathe2 = sin(rr * 97.0 + 1.3) * 0.5 + 0.5;
          roughnessFactor = clamp(roughnessFactor + (lathe * 0.10 + lathe2 * 0.08 - 0.09) * smoothstep(0.5, 0.8, abs(vONormal.z)), 0.06, 1.0); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += gateGlyphs();');
  };
  return m;
}

export function createGate({ envMap, portalTexture }) {
  const group = new THREE.Group();
  const shared = {
    uIgnite: { value: 0 }, uTime: { value: 0 }, uEnergy: { value: 0 },
  };
  const state = { light: 0, charge: 0, spin: 0, open: 0, inflow: 0, glow: 0 };
  const R = rng(42);

  /* rings: inner → outer */
  const specs = [
    { R: 6.5, w: 0.9, d: 1.5, speed: 0.55, tiltX: 0.00, tiltY: 0.00, warmth: 0.5 },
    { R: 8.1, w: 1.35, d: 0.55, speed: -0.32, tiltX: 0.34, tiltY: 0.00, warmth: 1.0 },
    { R: 9.7, w: 0.7, d: 1.1, speed: 0.21, tiltX: 0.00, tiltY: 0.42, warmth: 0.0, segs: 18 },
    { R: 11.9, w: 1.9, d: 0.45, speed: -0.13, tiltX: -0.22, tiltY: 0.18, warmth: 0.8 },
    { R: 13.4, w: 0.55, d: 1.7, speed: 0.07, tiltX: 0.08, tiltY: -0.1, warmth: 0.25 },
  ];
  const rings = specs.map((s, i) => {
    const ext = { depth: s.d, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.045, bevelSegments: 3, curveSegments: 220 };
    let geo;
    if (s.segs) {
      // a segmented ring: machined blocks with gaps between them
      const shapes = [];
      const gap = 0.045;
      for (let k = 0; k < s.segs; k++) {
        const a0 = (k / s.segs) * Math.PI * 2 + gap, a1 = ((k + 1) / s.segs) * Math.PI * 2 - gap;
        shapes.push(ringShape(s.R, s.w, a0, a1));
      }
      geo = new THREE.ExtrudeGeometry(shapes, { ...ext, curveSegments: 16 });
    } else {
      geo = new THREE.ExtrudeGeometry(ringShape(s.R, s.w), ext);
    }
    geo.translate(0, 0, -s.d / 2);
    const mat = gateMaterial(envMap, shared, { index: i, inner: s.R - s.w, outer: s.R, seed: i * 1.7 + 0.3, warmth: s.warmth });
    const mesh = new THREE.Mesh(geo, mat);
    const gimbal = new THREE.Group();
    gimbal.add(mesh);
    group.add(gimbal);
    return { mesh, gimbal, spec: s, angle: R() * Math.PI * 2, mat };
  });

  /* broken outer arcs — the ruins of rings that once were */
  const arcMat = gateMaterial(envMap, shared, { index: 7, inner: 0, outer: 0, seed: 9.1, warmth: 0.6 });
  const arcs = [
    { R: 17.2, w: 1.2, d: 1.6, a0: 0.3, a1: 1.25, rx: 0.9, ry: -0.5, rz: 0.2 },
    { R: 19.4, w: 0.9, d: 2.2, a0: 2.4, a1: 3.1, rx: -0.7, ry: 0.8, rz: 1.1 },
    { R: 16.0, w: 1.4, d: 1.2, a0: 4.2, a1: 4.85, rx: 1.1, ry: 0.35, rz: -0.4 },
  ].map((a) => {
    const geo = new THREE.ExtrudeGeometry(ringShape(a.R, a.w, a.a0, a.a1), { depth: a.d, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.035, bevelSegments: 2, curveSegments: 80 });
    geo.translate(0, 0, -a.d / 2);
    const m = new THREE.Mesh(geo, arcMat);
    m.rotation.set(a.rx, a.ry, a.rz);
    group.add(m);
    return { mesh: m, base: m.rotation.clone(), seed: R() * 10 };
  });

  /* fragments */
  const FRAG = 150;
  const fragGeo = new THREE.DodecahedronGeometry(1, 0);
  const fragMat = new THREE.MeshPhysicalMaterial({ color: '#25252b', metalness: 1, roughness: 0.42, clearcoat: 0.4, envMap, envMapIntensity: 0, flatShading: true });
  const frags = new THREE.InstancedMesh(fragGeo, fragMat, FRAG);
  const fragData = [];
  for (let i = 0; i < FRAG; i++) {
    const near = R() < 0.65;
    const rad = near ? 14 + R() * 9 : 24 + R() * 18;
    const s = Math.pow(R(), 2.6) * (near ? 0.75 : 1.6) + 0.06;
    fragData.push({
      rad, ang: R() * Math.PI * 2, z: (R() - 0.5) * (near ? 6 : 22), y0: (R() - 0.5) * 2,
      speed: (0.015 + R() * 0.03) / Math.sqrt(rad / 14) * (R() < 0.5 ? 1 : 1),
      scale: new THREE.Vector3(s, s * (0.25 + R() * 0.8), s * (0.5 + R() * 0.8)),
      q: new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)),
      spinAxis: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), spin: (R() - 0.5) * 0.4,
    });
  }
  group.add(frags);
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpP = new THREE.Vector3();

  /* dust — drawn toward the centre as the gate wakes */
  const DUST = 8000;
  const dPos = new Float32Array(DUST * 3), dSeed = new Float32Array(DUST * 4);
  const lanes = [9, 14.5, 19, 26];
  for (let i = 0; i < DUST; i++) {
    let r0 = 7 + Math.pow(R(), 0.8) * 30;
    if (R() < 0.6) r0 = lanes[(R() * lanes.length) | 0] + (R() - 0.5) * (R() * 3.2);
    dSeed.set([r0, R() * Math.PI * 2, (R() - 0.5) * (0.3 + r0 * 0.035), R()], i * 4);
  }
  const dGeo = new THREE.BufferGeometry();
  dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
  dGeo.setAttribute('aSeed', new THREE.BufferAttribute(dSeed, 4));
  const dMat = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uInflow: { value: 0 }, uVis: { value: 0 }, uPR: { value: 1 }, uSwirl: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed; uniform float uTime, uInflow, uVis, uPR, uSwirl; varying float vA; varying float vW;
      void main(){
        float r0 = aSeed.x, a0 = aSeed.y, z0 = aSeed.z, s = aSeed.w;
        float fall = mod(uTime * (1.5 + s * 2.5) + s * 40.0, 34.0);
        float r = mix(r0, max(5.2, r0 - fall), uInflow);
        float ang = a0 + uTime * (0.02 + uSwirl * 0.5) * (14.0 / max(r, 4.0)) + uSwirl * 2.0 / max(r, 3.0);
        vec3 p = vec3(cos(ang) * r, sin(ang) * r, z0 * mix(1.0, 0.25, uInflow));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float swallow = smoothstep(5.2, 7.5, r);
        vA = uVis * swallow * (0.2 + 0.8 * s * s) * smoothstep(38.0, 18.0, r);
        vW = s;
        gl_PointSize = (0.6 + s * 1.6) * uPR * (70.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      varying float vA; varying float vW;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d);
        vec3 c = mix(vec3(0.95, 0.82, 0.62), vec3(0.6, 0.78, 1.0), step(0.72, vW));
        gl_FragColor = vec4(c * a * vA * 0.9, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dGeo, dMat);
  dust.frustumCulled = false;
  const disc = new THREE.Group();
  disc.rotation.set(-1.18, 0.16, 0.05);   // an accretion disc, seen at a slant: this is what gives the gate its size
  disc.add(dust);
  group.add(disc);

  /* the window */
  const portalMat = new THREE.ShaderMaterial({
    uniforms: { uTex: { value: portalTexture }, uOpen: { value: 0 }, uTime: shared.uTime, uLight: { value: 0 } },
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: NOISE + /* glsl */ `
      uniform sampler2D uTex; uniform float uOpen, uTime, uLight; varying vec2 vUv;
      void main(){
        vec2 p = vUv * 2.0 - 1.0; float r = length(p);
        float ang = atan(p.y, p.x);
        float n = snoise(vec3(p * 2.2, uTime * 0.12));
        float n2 = snoise(vec3(p * 6.0 + 3.0, uTime * 0.2));
        float swirl = (1.0 - r) * (1.0 - r) * 2.2 * (1.0 - uOpen * 0.75) + uTime * 0.03;
        float a2 = ang + swirl;
        vec2 q = vec2(cos(a2), sin(a2)) * r * (0.82 + 0.18 * r * r);
        vec2 tuv = 0.5 + q * 0.5 + vec2(n, n2) * 0.012 * (0.4 + r);
        vec3 world = texture2D(uTex, tuv).rgb;
        float ab = 0.006 * r;
        world.r = texture2D(uTex, tuv + q * ab).r;
        world.b = texture2D(uTex, tuv - q * ab).b;
        float edgeR = uOpen * 1.18;
        float ap = smoothstep(edgeR, edgeR - 0.14, r);
        vec3 dormant = vec3(0.003, 0.003, 0.008) + vec3(0.05, 0.06, 0.1) * pow(r, 5.0) * (0.6 + 0.4 * n) * uLight;
        dormant += vec3(0.9, 0.75, 0.55) * pow(max(0.0, n2), 6.0) * 0.08 * uLight;
        vec3 col = mix(dormant, world * 1.25, ap);
        float rim = exp(-pow((r - edgeR + 0.07) / 0.03, 2.0)) * step(0.005, uOpen) * (1.0 - smoothstep(0.85, 1.0, uOpen));
        col += vec3(1.0, 0.86, 0.66) * rim * 3.5;
        col += vec3(0.6, 0.8, 1.0) * smoothstep(0.93, 1.0, r) * (0.02 + 0.5 * uOpen) * uLight;
        float alpha = smoothstep(1.0, 0.985, r);
        gl_FragColor = vec4(col * alpha, 1.0);
      }`,
  });
  const portal = new THREE.Mesh(new THREE.CircleGeometry(5.62, 96), portalMat);
  group.add(portal);

  function update(t, dt) {
    shared.uTime.value = t;
    // rings: spin accumulates with charge, gyroscopic tilt once awake
    rings.forEach((g, i) => {
      g.angle += dt * g.spec.speed * (0.04 + state.spin * 2.2);
      g.mesh.rotation.z = g.angle;
      const k = state.spin;
      g.gimbal.rotation.x = g.spec.tiltX * k * (0.6 + 0.4 * Math.sin(t * 0.21 + i)) + Math.sin(t * 0.13 + i * 2.1) * 0.012;
      g.gimbal.rotation.y = g.spec.tiltY * k * (0.6 + 0.4 * Math.cos(t * 0.17 + i)) + Math.cos(t * 0.11 + i) * 0.012;
      g.mat.envMapIntensity = state.light * 1.2;
    });
    arcs.forEach((a) => {
      a.mesh.rotation.z = a.base.z + Math.sin(t * 0.05 + a.seed) * 0.08 + state.spin * t * 0.01;
      a.mesh.rotation.x = a.base.x + Math.sin(t * 0.07 + a.seed) * 0.04;
    });
    arcMat.envMapIntensity = state.light * 0.6;
    fragMat.envMapIntensity = state.light * 0.9;
    for (let i = 0; i < FRAG; i++) {
      const f = fragData[i];
      f.ang += dt * f.speed * (1 + state.spin * 4);
      const pull = 1 - state.inflow * 0.12;
      tmpP.set(Math.cos(f.ang) * f.rad * pull, Math.sin(f.ang) * f.rad * pull + f.y0, f.z);
      tmpQ.setFromAxisAngle(f.spinAxis, dt * f.spin * (1 + state.spin * 3));
      f.q.premultiply(tmpQ);
      tmpM.compose(tmpP, f.q, f.scale);
      frags.setMatrixAt(i, tmpM);
    }
    frags.instanceMatrix.needsUpdate = true;
    dMat.uniforms.uInflow.value = state.inflow;
    dMat.uniforms.uVis.value = state.light * (0.35 + state.inflow * 0.65);
    dMat.uniforms.uSwirl.value = state.spin;
    portalMat.uniforms.uOpen.value = state.open;
    portalMat.uniforms.uLight.value = state.light;
  }

  return { group, state, shared, update, portal, dust, rings, setPR(pr) { dMat.uniforms.uPR.value = pr; } };
}
