import * as THREE from 'three';
import { createPost } from './gl/post.js';
import { createEnvironment } from './gl/env.js';
import { createGlow } from './gl/sky.js';

/*
  The engine: one renderer, one post chain, any number of scenes.
  Chapters register update callbacks and swap the active scene/camera.
*/
export function createEngine(canvas) {
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && innerWidth < 900);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.setClearColor(0x020206, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const maxPR = Math.min(window.devicePixelRatio || 1, isMobile ? 2 : 1.75);
  const E = {
    THREE, renderer, isMobile,
    pr: maxPR, maxPR,
    w: innerWidth, h: innerHeight,
    t: 0, dt: 0,
    updaters: new Set(),
    env: createEnvironment(renderer),
    scene: new THREE.Scene(),
    camera: new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 3000),
    glow: createGlow,
    beforeRender: new Set(),
  };
  E.post = createPost(renderer, E.scene, E.camera, { bloomScale: isMobile ? 0.5 : 0.6, samples: isMobile ? 2 : 4 });
  E.S = E.post.S; E.F = E.post.F;

  E.aspect = () => E.w / E.h;
  E.portrait = () => E.h > E.w;
  // vertical FOV that keeps a comfortable horizontal view on tall phones
  E.fovFor = (base = 50) => (E.portrait() ? Math.min(72, base + 14 * (1 - E.aspect())) : base);
  // tan of half the narrowest field of view
  E.tanNarrow = (cam) => {
    const tv = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    return Math.min(tv, tv * cam.aspect);
  };

  E.use = (scene, camera) => {
    E.scene = scene; E.camera = camera;
    E.post.setScene(scene, camera);
    resize();
  };

  function resize() {
    E.w = innerWidth; E.h = innerHeight;
    renderer.setPixelRatio(E.pr);
    renderer.setSize(E.w, E.h, false);
    E.post.setSize(E.w, E.h, E.pr);
    if (E.camera) { E.camera.aspect = E.w / E.h; E.camera.updateProjectionMatrix(); }
    E.onResize && E.onResize();
  }
  addEventListener('resize', resize);
  E.resize = resize;

  // project a world point to 0..1 screen uv
  const v = new THREE.Vector3();
  E.toScreen = (p, cam = E.camera) => {
    v.copy(p).project(cam);
    return { x: v.x * 0.5 + 0.5, y: v.y * 0.5 + 0.5, behind: v.z > 1 };
  };

  // adaptive quality: watch frame times, step resolution down if we struggle
  let acc = 0, n = 0, settle = 0;
  function adapt(dt) {
    settle += dt;
    if (settle < 2) return;
    acc += dt; n++;
    if (n >= 90) {
      const avg = acc / n;
      if (avg > 1 / 45 && E.pr > 1) { E.pr = Math.max(1, E.pr - 0.25); resize(); settle = 0; }
      else if (avg < 1 / 58 && E.pr < E.maxPR) { E.pr = Math.min(E.maxPR, E.pr + 0.25); resize(); settle = 0; }
      acc = 0; n = 0;
    }
  }

  const clock = new THREE.Clock();
  function frame() {
    const dt = Math.min(clock.getDelta(), 1 / 20);
    E.dt = dt; E.t += dt;
    E.F.uTime.value = E.t;
    E.updaters.forEach((f) => f(E.t, dt));
    E.beforeRender.forEach((f) => f(E.t, dt));
    E.post.composer.render(dt);
    adapt(dt);
  }
  E.start = () => renderer.setAnimationLoop(frame);
  E.compile = (scene, cam) => { try { renderer.compile(scene, cam); } catch (e) { /* ignore */ } };

  resize();
  return E;
}
