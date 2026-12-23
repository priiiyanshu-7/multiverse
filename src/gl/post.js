import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/*
  Space pass — everything that bends the picture itself:
  • gravitational lensing around a point (the gate, a pair of stars)
  • a travelling ripple through space-time (when the two lights meet)
  • radial "light-speed" smear for warps
*/
const SpaceShader = {
  uniforms: {
    tDiffuse: { value: null },
    uAspect: { value: 1 },
    uLensPos: { value: new THREE.Vector2(0.5, 0.5) },
    uLensMass: { value: 0 },        // Einstein radius in screen-height units
    uLensReach: { value: 0.45 },
    uRipplePos: { value: new THREE.Vector2(0.5, 0.5) },
    uRippleR: { value: -1 },        // ripple front radius; <0 = off
    uRippleAmp: { value: 0 },
    uWarp: { value: 0 },            // radial smear amount
    uWarpPos: { value: new THREE.Vector2(0.5, 0.5) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uAspect, uLensMass, uLensReach, uRippleR, uRippleAmp, uWarp;
    uniform vec2 uLensPos, uRipplePos, uWarpPos;
    varying vec2 vUv;
    void main(){
      vec2 uv = vUv;
      vec2 asp = vec2(uAspect, 1.0);

      // Lensing: deflect toward the mass, like light skimming a black hole.
      if (uLensMass > 0.0001) {
        vec2 d = (uv - uLensPos) * asp;
        float r = max(length(d), 1e-4);
        // softened: bends the sky around the mass without tearing what sits at its heart
        float soft = uLensMass * 2.2;
        float defl = (uLensMass * uLensMass) * r / (r * r + soft * soft) * 2.0;
        defl *= smoothstep(uLensReach, uLensReach * 0.35, r);
        uv -= (d / r) * defl / asp;
      }

      // Space-time ripple: a single travelling ring.
      if (uRippleR > 0.0) {
        vec2 d = (uv - uRipplePos) * asp;
        float r = length(d);
        float x = (r - uRippleR) / 0.06;
        float wave = exp(-x * x) * sin(x * 3.1);
        uv -= normalize(d + 1e-5) * wave * uRippleAmp / asp;
      }

      vec4 col;
      if (uWarp > 0.0005) {
        vec2 dir = (uv - uWarpPos);
        vec3 acc = vec3(0.0);
        float tot = 0.0;
        for (int i = 0; i < 14; i++) {
          float t = float(i) / 13.0;
          float w = 1.0 - t * 0.7;
          acc += texture2D(tDiffuse, uWarpPos + dir * (1.0 - t * uWarp)).rgb * w;
          tot += w;
        }
        col = vec4(acc / tot, 1.0);
      } else {
        col = texture2D(tDiffuse, uv);
      }
      gl_FragColor = col;
    }`,
};

/*
  Film pass — the grade. Subtle chromatic aberration toward the edges,
  vignette, a whisper of grain, lift/gamma in the shadows, and a
  full-frame light wash used for "passing through" moments.
*/
const FilmShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
    uCA: { value: 0.0016 },
    uVignette: { value: 0.9 },
    uGrain: { value: 0.045 },
    uExposure: { value: 1 },
    uWash: { value: 0 },
    uWashColor: { value: new THREE.Color(1, 0.96, 0.9) },
    uFade: { value: 1 },            // 0 = black
    uTint: { value: new THREE.Color(1, 1, 1) },
  },
  vertexShader: SpaceShader.vertexShader,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime, uCA, uVignette, uGrain, uExposure, uWash, uFade;
    uniform vec2 uRes;
    uniform vec3 uWashColor, uTint;
    varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5;
      float r2 = dot(c, c);
      vec2 off = c * r2 * uCA * 6.0;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv - off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv + off).b;
      col *= uExposure * uTint;

      // vignette (oval, gentle)
      vec2 vc = c * vec2(uRes.x / uRes.y, 1.0);
      float vig = smoothstep(1.05, 0.18, length(vc) * uVignette);
      col *= mix(0.42, 1.0, vig);

      // wash of light
      col = mix(col, uWashColor * 1.4, clamp(uWash, 0.0, 1.0));

      // grain, stronger in mids
      float g = h(vUv * uRes + fract(uTime * 7.13) * 100.0) - 0.5;
      float lum = dot(col, vec3(0.299, 0.587, 0.114));
      col += g * uGrain * (0.35 + 0.65 * smoothstep(0.0, 0.5, lum) * (1.0 - smoothstep(0.6, 1.4, lum)));

      col *= uFade;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createPost(renderer, scene, camera, { bloomScale = 0.5, samples = 4 } = {}) {
  const size = renderer.getSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: renderer.capabilities.isWebGL2 ? samples : 0 });
  const composer = new EffectComposer(renderer, target);
  const render = new RenderPass(scene, camera);
  const space = new ShaderPass(SpaceShader);
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x * bloomScale, size.y * bloomScale), 0.72, 0.62, 0.82);
  const film = new ShaderPass(FilmShader);
  const output = new OutputPass();
  composer.addPass(render);
  composer.addPass(space);
  composer.addPass(bloom);
  composer.addPass(film);
  composer.addPass(output);

  return {
    composer, render, space, bloom, film,
    S: space.uniforms, F: film.uniforms,
    setScene(s, c) { render.scene = s; render.camera = c; },
    setSize(w, h, pr) {
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      bloom.resolution.set(w * bloomScale, h * bloomScale);
      space.uniforms.uAspect.value = w / h;
      film.uniforms.uRes.value.set(w * pr, h * pr);
    },
  };
}
