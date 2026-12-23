import * as THREE from 'three';
import gsap from 'gsap';
import { createStars, createNebula, createTrail, rng } from '../gl/sky.js';
import { starMaterial } from '../gl/planets.js';
import { score, MOTIF } from '../audio.js';
import { say, hint, unhint, input, wait, reduced, progress } from '../ui.js';

/*
  EARTH 909 — WRITTEN IN LIGHT
  No faces. No words. No Earth. Two stars, very far apart, while the
  universe gets older around them. Her finger is gravity.
*/
const FAST = new URLSearchParams(location.search).has('fast') ? 6 : 1; // dev only

export function createStarsUniverse(E) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, E.aspect(), 0.1, 6000);
  scene.add(camera);

  const nebula = createNebula({ colA: '#1d1046', colB: '#06244a', colC: '#40122a', intensity: 0.35, seed: 7.7, radius: 2600 });
  nebula.userData.bake(E.renderer, E.isMobile ? 1536 : 2048);
  nebula.material.uniforms.uGlowCol.value.set('#ffe0b0');
  const bg = createStars({ count: E.isMobile ? 7000 : 10000, seed: 909, rMin: 900, rMax: 2400 });
  scene.add(nebula, bg);

  /* a galaxy, forming */
  const G = 14000, R = rng(909);
  const gPos = new Float32Array(G * 3), gA = new Float32Array(G * 4);
  for (let i = 0; i < G; i++) {
    const arm = i % 3;
    const r = 0.04 + Math.pow(R(), 1.1) * 0.96;
    const spread = (R() - 0.5) * (0.5 + r * 0.6);
    gA.set([r, arm * (Math.PI * 2 / 3) + spread, (R() - 0.5) * (0.06 + (1 - r) * 0.12), R()], i * 4);
  }
  const gGeo = new THREE.BufferGeometry();
  gGeo.setAttribute('position', new THREE.BufferAttribute(gPos, 3));
  gGeo.setAttribute('aG', new THREE.BufferAttribute(gA, 4));
  const gMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uGrow: { value: 0 }, uPR: { value: 1 }, uSize: { value: 1100 }, uInt: { value: 0.3 } },
    vertexShader: /* glsl */ `
      attribute vec4 aG; uniform float uTime, uGrow, uPR, uSize; varying vec3 vC; varying float vA;
      void main(){
        float r = aG.x;
        float ang = aG.y + r * 7.5 + uTime * 0.025 / (0.15 + r);
        vec3 p = vec3(cos(ang) * r, aG.z, sin(ang) * r) * uSize;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        float born = smoothstep(r - 0.05, r + 0.05, uGrow * 1.1);
        vC = mix(vec3(1.0, 0.82, 0.6), vec3(0.55, 0.72, 1.0), smoothstep(0.08, 0.55, r));
        if (aG.w > 0.94) vC = vec3(1.0, 0.45, 0.6);
        vA = born * (0.35 + 0.65 * aG.w) * (1.0 - smoothstep(0.8, 1.0, r));
        gl_PointSize = (0.9 + aG.w * 1.4) * uPR;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uInt; varying vec3 vC; varying float vA;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d); gl_FragColor = vec4(vC * a * a * vA * uInt, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const galaxy = new THREE.Points(gGeo, gMat);
  galaxy.position.set(-620, 900, -2300);
  galaxy.rotation.set(0.95, 0.3, 0.4);
  galaxy.frustumCulled = false;
  scene.add(galaxy);

  /* far stars being born and dying while we wait */
  const novae = Array.from({ length: 6 }, (_, i) => {
    const n = E.glow(i % 2 ? '#bcd6ff' : '#ffd3a0', 40);
    n.position.set((R() - 0.5) * 1400, (R() - 0.5) * 1800, -900 - R() * 600);
    n.material.uniforms.uInt.value = 0;
    n.userData.phase = R() * 20;
    scene.add(n);
    return n;
  });

  /* the two of us */
  const mk = (col, size, glowSize) => {
    const body = new THREE.Mesh(new THREE.SphereGeometry(size, 64, 32), starMaterial(col, { hot: 1 }));
    const glow = E.glow(col, glowSize);
    glow.material.uniforms.uFlare.value = 0.5;
    const trail = createTrail(col, 260, 9);
    scene.add(body, glow, trail);
    return { body, glow, trail, pos: new THREE.Vector3(), vel: new THREE.Vector3(), m: 1, baseGlow: glowSize };
  };
  const A = mk('#ffb36a', 1.25, 17), B = mk('#6cc6ff', 1.05, 15);
  A.m = 1.15; B.m = 1.0;

  const S = {
    D: 80, hw: 20, hh: 36, t0: 0,
    phase: 'drift', // drift → captured → bound
    capT: 0, c: new THREE.Vector3(), r0: 0, theta: 0, tilt: 1.05,
    radius: 0, notes: 0, lastHalf: 0, well: 0, lens: 0, done: null,
    climax: false,
  };

  function frame() {
    camera.fov = E.fovFor(50);
    camera.aspect = E.aspect();
    camera.updateProjectionMatrix();
    const tv = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    S.hh = 36;
    S.D = S.hh / tv;
    S.hw = S.D * tv * camera.aspect;
  }

  const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const ray = new THREE.Raycaster();
  const touch = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  function physics(t, dt) {
    const tt = t - S.t0;
    // a quiet, guaranteed kindness: if she can't do it, the universe slowly helps
    const assist = THREE.MathUtils.clamp((tt - 35) / 50, 0, 1);
    tmp.subVectors(B.pos, A.pos);
    const r = Math.max(tmp.length(), 0.001);
    const gm = (0.6 + assist * 24) / (r * 0.06 + 1);
    A.vel.addScaledVector(tmp, (gm / r) * dt / A.m);
    B.vel.addScaledVector(tmp, -(gm / r) * dt / B.m);
    // her gravity
    if (input.down) {
      ray.setFromCamera({ x: input.nx, y: input.ny }, camera);
      ray.ray.intersectPlane(plane, touch);
      [A, B].forEach((s) => {
        const d = touch.clone().sub(s.pos);
        const dl = Math.max(d.length(), 0.5);
        const a = 22 / (dl * 0.12 + 1);
        s.vel.addScaledVector(d, (a / dl) * dt / s.m);
      });
    }
    S.well += ((input.down ? 1 : 0) - S.well) * Math.min(1, dt * 3);
    [A, B].forEach((s, i) => {
      // their own slow wandering
      s.vel.x += Math.sin(t * 0.21 + i * 3) * 0.25 * dt;
      s.vel.y += Math.cos(t * 0.17 + i * 2) * 0.25 * dt;
      s.vel.multiplyScalar(Math.exp(-0.32 * dt));
      if (s.vel.length() > 16) s.vel.setLength(16);
      s.pos.addScaledVector(s.vel, dt);
      // soft walls keep them on screen
      const wx = S.hw * 0.86, wy = S.hh * 0.8;
      if (Math.abs(s.pos.x) > wx) s.vel.x -= Math.sign(s.pos.x) * (Math.abs(s.pos.x) - wx) * 3 * dt;
      if (Math.abs(s.pos.y) > wy) s.vel.y -= Math.sign(s.pos.y) * (Math.abs(s.pos.y) - wy) * 3 * dt;
      s.pos.z *= 0.98;
    });
    if (r < 7.5) capture();
  }

  function capture() {
    S.phase = 'captured';
    S.capT = 0;
    unhint();
    tmp.subVectors(B.pos, A.pos);
    S.c.copy(A.pos).multiplyScalar(A.m).addScaledVector(B.pos, B.m).divideScalar(A.m + B.m);
    S.r0 = tmp.length();
    S.radius = S.r0;
    S.theta = Math.atan2(tmp.y, tmp.x);
    S.cFrom = S.c.clone();
    score.padSet('stars', { gain: 0.06, cutoff: 1800, time: 12 });
    score.padSet('well', { gain: 0, time: 1 });
    score.bell(MOTIF[0], 0, 0.08, 6, -0.4);
  }

  function bound(t, dt) {
    S.capT += dt;
    const p = Math.min(1, (S.capT * FAST) / (reduced ? 7 : 11));
    const ease = 1 - Math.pow(1 - p, 2.2);
    S.radius = THREE.MathUtils.lerp(S.r0, 2.3, ease);
    const omega = 0.55 * Math.pow(S.r0 / S.radius, 1.2);
    S.theta += omega * dt;
    S.c.lerpVectors(S.cFrom, tmp.set(0, S.hh * 0.12, 0), ease);
    const ca = Math.cos(S.theta), sa = Math.sin(S.theta);
    const dir = new THREE.Vector3(ca, sa * Math.cos(S.tilt * ease), sa * Math.sin(S.tilt * ease));
    const tot = A.m + B.m;
    A.pos.copy(S.c).addScaledVector(dir, -S.radius * (B.m / tot));
    B.pos.copy(S.c).addScaledVector(dir, S.radius * (A.m / tot));
    // they sing a note each time they pass each other
    const half = Math.floor(S.theta / Math.PI);
    if (half !== S.lastHalf) {
      S.lastHalf = half;
      const n = S.notes++ % 3;
      score.bell(MOTIF[n] * (p > 0.6 ? 2 : 1), 0, 0.05 + p * 0.05, 5, n === 1 ? 0.4 : -0.4);
    }
    if (p >= 1 && !S.climax) climax();
  }

  async function climax() {
    S.climax = true;
    // the whole universe, lit by the two of them
    const N = nebula.material.uniforms;
    N.uGlowDir.value.set(0, 0.1, -1);
    gsap.to(N.uGlow, { value: 0.62, duration: 2.6, ease: 'power2.out' });
    gsap.to(N.uInt, { value: 0.75, duration: 2.6 });
    gsap.to(E.post.bloom, { strength: 1.1, duration: 2.6 });
    gsap.to([A.glow.scale, B.glow.scale], { x: 38, y: 38, duration: 2.6, ease: 'power2.out' });
    gsap.fromTo(E.F.uWash, { value: 0 }, { value: 0.07, duration: 1.4, yoyo: true, repeat: 1, ease: 'sine.inOut' });
    S.lensTarget = 0.06;
    score.padSet('stars', { gain: 0.11, cutoff: 4200, time: 2.5 });
    score.pad('climax', [110, 164.81, 220, 277.18, 329.63, 440, 493.88], { gain: 0.07, cutoff: 2600, attack: 2.5, type: 'sawtooth', detune: 9 });
    score.motif('bell', { octave: 1, gap: 0.55, gain: 0.12 });
    score.motif('bell', { octave: 0, gap: 0.55, gain: 0.1, when: 0.04 });
    await wait(5.2);
    // then: nothing. Complete silence.
    score.hush(0.25);
    gsap.to(N.uGlow, { value: 0.12, duration: 7, ease: 'sine.out' });
    gsap.to(N.uInt, { value: 0.5, duration: 7 });
    gsap.to(E.post.bloom, { strength: 0.9, duration: 6 });
    gsap.to(A.glow.scale, { x: A.baseGlow * 1.25, y: A.baseGlow * 1.25, duration: 7 });
    gsap.to(B.glow.scale, { x: B.baseGlow * 1.25, y: B.baseGlow * 1.25, duration: 7 });
    S.lensTarget = 0.035;
    await wait(3.2);
    const parts = S.u.message.split('\n\n');
    for (let i = 0; i < parts.length; i++) {
      await say(parts[i], { hold: i === parts.length - 1 ? 4.6 : 3.2, pos: 'low' });
      await wait(0.3);
    }
    // one soft piano note, the only sound after the silence
    score.piano(MOTIF[2], 0, 0.08, 6);
    await wait(2.6);
    S.done && S.done();
  }

  function update(t, dt) {
    nebula.material.uniforms.uTime.value = t;
    bg.material.uniforms.uTime.value = t;
    bg.material.uniforms.uPR.value = E.pr;
    gMat.uniforms.uTime.value = t;
    gMat.uniforms.uPR.value = E.pr;
    const tt = t - S.t0;
    gMat.uniforms.uGrow.value = Math.min(1, tt / 55);
    galaxy.rotation.y += dt * 0.004;
    novae.forEach((n) => {
      const c = ((t + n.userData.phase) % 18) / 18;
      n.material.uniforms.uInt.value = Math.pow(Math.max(0, Math.sin(c * Math.PI)), 12) * 0.9;
      n.material.uniforms.uTime.value = t;
    });

    if (S.phase === 'drift') physics(t, dt);
    else bound(t, dt);

    [A, B].forEach((s) => {
      s.body.position.copy(s.pos);
      s.glow.position.copy(s.pos);
      s.body.material.uniforms.uTime.value = t;
      s.glow.material.uniforms.uTime.value = t;
      s.trail.userData.push(s.pos);
      s.trail.material.uniforms.uPR.value = E.pr;
    });

    // camera: slow breathing + phone parallax
    camera.position.set(input.tilt.x * 3 + Math.sin(t * 0.05) * 1.2, -input.tilt.y * 2.4 + Math.cos(t * 0.04), S.D + S.pull);
    camera.lookAt(0, 0, -200);
    // the sky is infinitely far away: it travels with us, so pulling back never leaves it
    nebula.position.copy(camera.position);
    bg.position.copy(camera.position);

    // lensing: at her finger while she holds, at the pair once bound
    let lp;
    if (S.phase === 'drift') { lp = E.toScreen(touch, camera); S.lens += ((S.well * 0.05) - S.lens) * Math.min(1, dt * 3); }
    else { lp = E.toScreen(S.c, camera); S.lens += ((S.lensTarget ?? 0.018) - S.lens) * Math.min(1, dt * 1.5); }
    E.S.uLensPos.value.set(lp.x, lp.y);
    E.S.uLensMass.value = S.lens;
    E.S.uLensReach.value = 0.35;
    score.padSet('well', { gain: S.phase === 'drift' ? S.well * 0.16 : 0, time: 0.3 });
  }

  /* ── play ─────────────────────────────────────────────────── */
  async function play(u) {
    S.u = u;
    frame();
    E.use(scene, camera);
    E.onResize = frame;
    S.t0 = E.t; S.phase = 'drift'; S.climax = false; S.pull = 0; S.notes = 0; S.lastHalf = 0; S.lens = 0; S.lensTarget = undefined;
    A.pos.set(-S.hw * 0.55, S.hh * 0.42, 0); B.pos.set(S.hw * 0.52, -S.hh * 0.44, 0);
    A.vel.set(0.15, -0.7, 0); B.vel.set(-0.15, 0.7, 0); // parallel lives, never meeting on their own
    [A, B].forEach((s) => { s.trail.userData.reset(); s.glow.scale.setScalar(s.baseGlow); });
    nebula.material.uniforms.uGlow.value = 0;
    nebula.material.uniforms.uInt.value = 0.35;
    E.post.bloom.strength = 0.9;
    E.F.uWashColor.value.set('#fff1dc');
    E.updaters.add(update);

    score.hush(1.5);
    score.pad('stars', [55, 82.41, 110, 138.59], { gain: 0.035, cutoff: 520, attack: 6, type: 'sawtooth' });
    score.pad('well', [41.2, 61.7], { gain: 0, cutoff: 160, attack: 0.3, type: 'sine', detune: 2 });
    score.wind('wind', 0.018, 300);

    gsap.to(E.S.uWarp, { value: 0, duration: 2.4, ease: 'power2.out' });
    gsap.to(E.F.uWash, { value: 0, duration: 3.2, ease: 'power2.out' });
    gsap.to(nebula.material.uniforms.uInt, { value: 0.6, duration: 40, ease: 'sine.inOut' });
    await wait(2.6);
    if (u.intro) await say(u.intro, { hold: 3.4, pos: 'high' });
    if (S.phase === 'drift') hint(u.hint || 'Hold anywhere', { bottom: true });

    // remind her quietly if she hasn't found it
    let idle = 0;
    const nudge = (t, dt) => {
      if (S.phase !== 'drift') { E.updaters.delete(nudge); return; }
      idle = input.down ? 0 : idle + dt;
      if (input.down) unhint();
      if (idle > 9) { hint(u.hint || 'Hold anywhere', { bottom: true }); idle = -20; }
    };
    E.updaters.add(nudge);

    await new Promise((r) => (S.done = r));

    // remember
    const p = progress.load();
    if (!p.visited.includes(u.id)) p.visited.push(u.id);
    progress.save(p);

    // leave: the pair becomes a single point, then a world in the observatory
    score.whoosh(3, false);
    await gsap.timeline()
      .to(S, { pull: 1800, duration: 3.6, ease: 'power3.in' }, 0)
      .to(E.S.uWarp, { value: reduced ? 0 : 0.22, duration: 3, ease: 'power2.in' }, 0.4)
      .to(E.F.uWash, { value: 1, duration: 1.3, ease: 'power2.in' }, 2.3);
    E.updaters.delete(update);
    E.S.uLensMass.value = 0;
    E.S.uLensReach.value = 0.45;
    unhint();
  }

  return { play, scene, camera };
}
