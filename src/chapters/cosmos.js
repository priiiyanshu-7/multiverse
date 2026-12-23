import * as THREE from 'three';
import gsap from 'gsap';
import { createStars, createNebula, createTrail } from '../gl/sky.js';
import { createGate } from '../gl/gate.js';
import { score } from '../audio.js';
import { C, say, hint, unhint, input, wait, reduced } from '../ui.js';

/*
  CHAPTER 00 — Something I wanted to show you
  CHAPTER 01 — Opening the gate

  One continuous world. The gate is here from the first frame, unlit,
  waiting at the end of the dark. The two lights ride with the camera.
*/
const FAST = new URLSearchParams(location.search).has('fast') ? 10 : 1; // dev only: quicker holds for testing

export function createCosmos(E, obs) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, E.aspect(), 0.1, 3000);
  scene.add(camera);

  const nebula = createNebula({ colA: '#141033', colB: '#0a2140', colC: '#2a1230', intensity: 0 });
  nebula.userData.bake(E.renderer, E.isMobile ? 1536 : 2048);
  const stars = createStars({ count: E.isMobile ? 6000 : 8000, seed: 11 });
  stars.material.uniforms.uReveal.value = 0;
  scene.add(nebula, stars);

  const gate = createGate({ envMap: E.env, portalTexture: obs.portalTarget.texture });
  scene.add(gate.group);

  // the distant point of light — the heart of the gate, seen from far away
  const beacon = E.glow('#f2e6d0', 6);
  beacon.material.uniforms.uInt.value = 0;
  beacon.material.uniforms.uFlare.value = 0.8;
  beacon.position.z = 0.6;
  scene.add(beacon);

  // the two of us
  const me = E.glow('#ffb36a', 3.2), you = E.glow('#6cc6ff', 3.2);
  me.material.uniforms.uInt.value = 0; you.material.uniforms.uInt.value = 0;
  const trailMe = createTrail('#ffb36a', 90, 7), trailYou = createTrail('#6cc6ff', 90, 7);
  trailMe.material.uniforms.uInt.value = 0; trailYou.material.uniforms.uInt.value = 0;
  scene.add(me, you, trailMe, trailYou);

  const S = {
    gateDist: 70, camZ: 400, drift: 0,
    pair: 0,       // 0 = lights hidden, 1 = wandering
    spread: 1,     // 1 = far apart, 0 = together
    close: 0,      // hold progress
    lens: 0,
    merged: false,
  };

  function frameGate() {
    camera.fov = E.fovFor(48);
    camera.aspect = E.aspect();
    camera.updateProjectionMatrix();
    S.gateDist = 13.4 / (E.tanNarrow(camera) * 0.9);
  }
  frameGate();

  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const lightPlane = 34; // distance of the two lights in front of the camera

  function update(t, dt) {
    S.drift = t;
    nebula.material.uniforms.uTime.value = t;
    stars.material.uniforms.uTime.value = t;
    stars.material.uniforms.uPR.value = E.pr;
    gate.setPR(E.pr);
    gate.update(t, dt);
    beacon.material.uniforms.uTime.value = t;

    // camera: slow float + touch/tilt parallax
    const px = input.tilt.x * 2.2 + (input.down ? 0 : Math.sin(t * 0.07) * 0.6);
    const py = -input.tilt.y * 1.6 + Math.cos(t * 0.05) * 0.4;
    camera.position.set(px, py, S.camZ);
    camera.lookAt(px * 0.15, py * 0.15, S.camZ - 600);

    // the two lights, in a plane that rides with the camera
    const halfW = lightPlane * E.tanNarrow(camera);
    const w = (1 - S.close * 0.85) * S.spread;
    const ax = -halfW * 0.62 * w + Math.sin(t * 0.37) * 1.1 * w, ay = Math.sin(t * 0.23 + 1) * 2.2 * w + 0.6 * w;
    const bx = halfW * 0.62 * w + Math.sin(t * 0.29 + 2) * 1.1 * w, by = Math.cos(t * 0.31) * 2.2 * w - 0.6 * w;
    tmp.set(ax, ay, -lightPlane).applyMatrix4(camera.matrixWorld);
    tmp2.set(bx, by, -lightPlane).applyMatrix4(camera.matrixWorld);
    me.position.copy(tmp); you.position.copy(tmp2);
    trailMe.userData.push(tmp); trailYou.userData.push(tmp2);
    [me, you].forEach((m) => (m.material.uniforms.uTime.value = t));
    trailMe.material.uniforms.uPR.value = trailYou.material.uniforms.uPR.value = E.pr;

    // lensing centred on the gate
    const s = E.toScreen(gate.group.position, camera);
    E.S.uLensPos.value.set(s.x, s.y);
    E.S.uLensMass.value = S.lens;
  }

  /* ── Chapter 00 ───────────────────────────────────────────────── */
  async function intro() {
    E.use(scene, camera);
    frameGate();
    E.updaters.add(update);
    E.S.uLensMass.value = 0; E.F.uFade.value = 0; E.F.uWash.value = 0;
    S.camZ = S.gateDist * 4.2;
    E.post.bloom.strength = 0.8;
    E.post.bloom.threshold = 0.85;

    score.wind('wind', 0.025, 380);
    score.pad('void', [55, 82.41, 110], { gain: 0.035, cutoff: 380, attack: 8, type: 'triangle' });

    gsap.to(E.F.uFade, { value: 1, duration: 4, ease: 'sine.inOut' });
    await wait(2.2);
    // a distant point of light
    gsap.to(beacon.material.uniforms.uInt, { value: 0.55, duration: 5, ease: 'sine.inOut' });
    await wait(2.4);
    await say(C.opening[0], { hold: 2.6 });
    gsap.to(stars.material.uniforms.uReveal, { value: 0.12, duration: 6, ease: 'sine.inOut' });
    await say(C.opening[1], { hold: 3.6 });
    // the light begins to move — it pulls slowly toward us
    gsap.to(S, { camZ: S.gateDist * 3.4, duration: 14, ease: 'sine.inOut' });
    gsap.to(stars.material.uniforms.uReveal, { value: 0.55, duration: 9, ease: 'sine.inOut' });
    gsap.to(nebula.material.uniforms.uInt, { value: 0.35, duration: 12, ease: 'sine.inOut' });
    await say(C.opening[2], { hold: 3 });
    // two tiny lights, each moving on its own
    gsap.to(stars.material.uniforms.uReveal, { value: 1, duration: 10, ease: 'sine.inOut' });
    gsap.to([me.material.uniforms.uInt, you.material.uniforms.uInt], { value: 1, duration: 4, ease: 'sine.inOut', stagger: 1.2 });
    gsap.to([trailMe.material.uniforms.uInt, trailYou.material.uniforms.uInt], { value: 1, duration: 4, delay: 1, ease: 'sine.inOut' });
    score.bell(220 * 2, 0.4, 0.05, 6, -0.5);
    score.bell(277.18 * 2, 1.8, 0.05, 6, 0.5);
    await say(C.opening[3], { hold: 3.4 });
    await say(C.opening[4], { hold: 2.4, keep: false });
    await wait(0.6);

    // her hands bring them together
    await bringTogether();

    // silence, then the structure in the dark
    await wait(1.4);
    await revealGate();
  }

  function bringTogether() {
    return new Promise((resolve) => {
      hint('Touch and hold', { bottom: true });
      let notes = 0, idle = 0;
      const step = (t, dt) => {
        if (input.down) { S.close = Math.min(1, S.close + dt * (reduced ? 0.5 : 0.3) * FAST); idle = 0; }
        else { S.close = Math.max(0, S.close - dt * 0.09); idle += dt; }
        if (idle > 7) { hint('Touch and hold', { bottom: true }); idle = -30; }
        // they hum as they come closer: the motif, completed by her
        if (notes === 0 && S.close > 0.02) { score.bell(440, 0, 0.09, 5, -0.4); notes = 1; unhint(); }
        if (notes === 1 && S.close > 0.55) { score.bell(659.25, 0, 0.09, 5, 0.4); notes = 2; }
        score.padSet('void', { cutoff: 380 + S.close * 900, time: 0.5 });
        if (S.close >= 1) {
          E.updaters.delete(step);
          collide().then(resolve);
        }
      };
      E.updaters.add(step);
    });
  }

  async function collide() {
    S.merged = true;
    score.ripple();
    score.bell(554.37, 0.05, 0.11, 7, 0);
    // they become one light, and space ripples
    const s = E.toScreen(me.position, camera);
    E.S.uRipplePos.value.set(s.x, s.y);
    E.S.uRippleR.value = 0.001;
    E.S.uRippleAmp.value = 0.035;
    gsap.to(E.S.uRippleR, { value: 1.6, duration: 3.2, ease: 'power1.out', onComplete: () => (E.S.uRippleR.value = -1) });
    gsap.to(E.S.uRippleAmp, { value: 0, duration: 3.2, ease: 'power1.in' });
    gsap.fromTo(E.F.uWash, { value: 0.0 }, { value: 0.22, duration: 0.12, yoyo: true, repeat: 1, ease: 'power2.out' });
    me.material.uniforms.uCol.value.set('#f6e2bd');
    gsap.to(me.scale, { x: 6, y: 6, duration: 0.25, yoyo: true, repeat: 1, ease: 'power2.out' });
    gsap.to([you.material.uniforms.uInt, trailYou.material.uniforms.uInt, trailMe.material.uniforms.uInt], { value: 0, duration: 0.4 });
    score.padSet('void', { gain: 0.012, cutoff: 260, time: 2 });
    await wait(1.2);
    // the merged light drifts down into the heart of the gate
    gsap.to(me.material.uniforms.uInt, { value: 0, duration: 3.5, ease: 'sine.in' });
    gsap.to(beacon.material.uniforms.uInt, { value: 1.4, duration: 3.5, ease: 'sine.inOut' });
    gsap.to(me.scale, { x: 1, y: 1, duration: 3.5 });
  }

  async function revealGate() {
    score.pad('gate', [55, 82.41, 110, 164.81], { gain: 0.04, cutoff: 300, attack: 6, type: 'sawtooth' });
    gsap.to(gate.state, { light: 1, duration: 7, ease: 'sine.inOut' });
    gsap.to(S, { camZ: S.gateDist * 1.5, duration: 11, ease: 'sine.inOut' });
    gsap.to(S, { lens: 0.03, duration: 8, ease: 'sine.inOut' });
    gsap.to(nebula.material.uniforms.uInt, { value: 0.6, duration: 8 });
    gsap.to(beacon.material.uniforms.uInt, { value: 0, duration: 6, delay: 2 });
    await wait(3.5);
    await say(C.openingAfter, { hold: 2.6, pos: 'high' });
    await wait(1.5);
    await wake();
  }

  /* ── Chapter 01 — she wakes it by holding on ─────────────────── */
  function wake() {
    return new Promise((resolve) => {
      hint('Hold to open it', { bottom: true });
      score.chargeStart();
      let charge = 0, idle = 0, hinted = true;
      const step = (t, dt) => {
        if (input.down) { charge = Math.min(1, charge + dt * (reduced ? 0.4 : 0.2) * FAST); idle = 0; if (hinted) { unhint(); hinted = false; } }
        else { charge = Math.max(0, charge - dt * 0.12); idle += dt; }
        if (idle > 6 && !hinted) { hint('Hold to open it', { bottom: true }); hinted = true; }
        const c = charge;
        gate.state.spin = c * 0.55;
        gate.state.inflow = c * 0.55;
        gate.shared.uIgnite.value = Math.max(gate.shared.uIgnite.value, c * 1.02);
        gate.shared.uEnergy.value = c * 0.7;
        S.lens = 0.03 + c * 0.04;
        S.camZ += ((S.gateDist * (1.5 - c * 0.35)) - S.camZ) * Math.min(1, dt * 1.5);
        score.charge(c);
        E.post.bloom.strength = 0.8 + c * 0.35;
        if (charge >= 1) {
          E.updaters.delete(step);
          open().then(resolve);
        }
      };
      E.updaters.add(step);
    });
  }

  async function open() {
    unhint();
    score.chargeStop(0.3);
    score.padStop('void', 2);
    score.gateOpen();
    obs.portalLive(true);
    const g = gate.group.position;
    const s = E.toScreen(g, camera);
    E.S.uRipplePos.value.set(s.x, s.y);
    E.S.uRippleR.value = 0.001; E.S.uRippleAmp.value = 0.05;
    gsap.to(E.S.uRippleR, { value: 2, duration: 4, ease: 'power1.out', onComplete: () => (E.S.uRippleR.value = -1) });
    gsap.to(E.S.uRippleAmp, { value: 0, duration: 4 });
    gsap.fromTo(E.F.uWash, { value: 0 }, { value: 0.35, duration: 0.15, yoyo: true, repeat: 1 });
    gsap.to(gate.state, { open: 1, duration: 4.2, ease: 'power2.out' });
    gsap.to(gate.state, { spin: 1, inflow: 1, duration: 3, ease: 'power2.out' });
    gsap.to(gate.shared.uEnergy, { value: 1, duration: 2 });
    gsap.to(gate.shared.uIgnite, { value: 1.05, duration: 1 });
    gsap.to(S, { lens: 0.09, duration: 3, ease: 'power2.out' });
    gsap.to(S, { camZ: S.gateDist * 0.95, duration: 9, ease: 'sine.inOut' });
    E.post.bloom.strength = 1.0;
    await wait(2.6);
    await say(C.gateLine, { hold: 3.4, pos: 'low' });
    await wait(0.6);
    // through
    score.whoosh(2.6, true);
    score.padStop('gate', 3);
    const tl = gsap.timeline();
    tl.to(S, { camZ: -2, duration: 2.6, ease: 'power3.in' }, 0);
    tl.to(S, { lens: 0.0, duration: 1.8, ease: 'power2.in' }, 0.4);
    tl.to(E.S.uWarp, { value: reduced ? 0 : 0.45, duration: 2.2, ease: 'power2.in' }, 0.2);
    tl.to(E.F.uWash, { value: 1, duration: 0.9, ease: 'power2.in' }, 1.8);
    await tl;
    E.updaters.delete(update);
    E.S.uLensMass.value = 0;
    obs.portalLive(false);
  }

  /* dev: start at the gate, lights already merged */
  async function gateOnly() {
    E.use(scene, camera);
    frameGate();
    E.updaters.add(update);
    E.F.uFade.value = 1;
    stars.material.uniforms.uReveal.value = 1;
    nebula.material.uniforms.uInt.value = 0.35;
    S.camZ = S.gateDist * 2.2;
    S.merged = true;
    E.post.bloom.threshold = 0.85;
    score.wind('wind', 0.025, 380);
    await revealGate();
  }

  return { intro, gateOnly, scene, camera, gate };
}
