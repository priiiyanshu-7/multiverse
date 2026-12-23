import * as THREE from 'three';
import gsap from 'gsap';
import { createStars, createNebula, rng } from '../gl/sky.js';
import { createWorld, planetMaterial } from '../gl/planets.js';
import { score } from '../audio.js';
import { C, hint, unhint, input, showPlate, hidePlate, wait, reduced, progress } from '../ui.js';

/*
  THE MULTIVERSE OBSERVATORY
  She stands at the centre. The worlds hang around her at different
  depths, like an orrery with no machinery. Drag to look. Tap to go closer.
  Tap again to go in.
*/

// where each world hangs: [yaw°, elevation°, distance]
const LAYOUT = [
  [-6, 15, 31], [8, -17, 33], [40, 6, 35], [72, -11, 31], [104, 13, 36], [136, -7, 30],
  [168, 10, 34], [200, -13, 32], [232, 7, 36], [264, -9, 31], [296, 12, 35], [328, -14, 33],
];

export function createObservatory(E) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, E.aspect(), 0.1, 4000);
  const sun = new THREE.Vector3(-0.92, 0.3, 0.12).normalize();

  const nebula = createNebula({ colA: '#1b1440', colB: '#082a48', colC: '#33163a', intensity: 0.7, seed: 3.1 });
  nebula.userData.bake(E.renderer, E.isMobile ? 1536 : 2048);
  const stars = createStars({ count: E.isMobile ? 6500 : 9000, seed: 23 });
  scene.add(nebula, stars);

  // a far, warm sun so every world is lit from the same place
  const sunGlow = E.glow('#ffe7c4', 90);
  sunGlow.position.copy(sun).multiplyScalar(900);
  sunGlow.material.uniforms.uInt.value = 0.55;
  sunGlow.material.uniforms.uFlare.value = 0.6;
  scene.add(sunGlow);

  const worlds = C.universes.map((u, i) => {
    const w = createWorld(u, { sun, envMap: E.env, glow: E.glow });
    const [yaw, el, d] = LAYOUT[i % LAYOUT.length];
    const y = THREE.MathUtils.degToRad(yaw), e = THREE.MathUtils.degToRad(el);
    w.position.set(Math.sin(y) * Math.cos(e) * d, Math.sin(e) * d, -Math.cos(y) * Math.cos(e) * d);
    w.userData.home = w.position.clone();
    w.userData.index = i;
    // every world must lead somewhere: it only appears once its home shot exists
    w.userData.open = false;
    const probe = new Image();
    probe.onload = () => { w.userData.open = true; w.visible = true; };
    probe.onerror = () => { w.userData.open = false; w.visible = !!C.draft; };
    probe.src = u.image;
    w.visible = !!C.draft;
    scene.add(w);
    return w;
  });

  // once visited, a tiny photograph of that life orbits its world
  const texLoader = new THREE.TextureLoader();
  function addCard(w) {
    if (w.userData.card || !w.userData.u.image) return;
    const r = w.userData.radius;
    const mat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const card = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.62, r * 1.1), mat);
    const border = new THREE.Mesh(new THREE.PlaneGeometry(r * 0.7, r * 1.2), new THREE.MeshBasicMaterial({ color: '#f3ece0', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    border.position.z = -0.01;
    const g = new THREE.Group(); g.add(border, card);
    w.add(g);
    w.userData.card = g;
    texLoader.load(w.userData.u.image, (t) => { t.colorSpace = THREE.SRGBColorSpace; mat.map = t; mat.needsUpdate = true; });
    gsap.to([mat, border.material], { opacity: 1, duration: 2.5, delay: 0.6 });
  }

  // a million other versions: small far worlds that are not ours to visit
  const R = rng(5);
  const far = new THREE.Group();
  const farGeo = new THREE.SphereGeometry(1, 32, 16);
  const types = [1, 3, 4, 5, 6, 9, 10];
  const farMats = types.map((t, k) => { const m = planetMaterial(t, { seed: k * 3.7, sun }); m.uniforms.uDim.value = 0.32; return m; });
  for (let i = 0; i < 46; i++) {
    const m = new THREE.Mesh(farGeo, farMats[i % farMats.length]);
    const th = R() * Math.PI * 2, ph = (R() - 0.5) * 1.3, d = 110 + R() * 260;
    m.position.set(Math.sin(th) * Math.cos(ph) * d, Math.sin(ph) * d, -Math.cos(th) * Math.cos(ph) * d);
    m.scale.setScalar(0.8 + R() * 3.5);
    m.rotation.set(R() * 3, R() * 3, R() * 3);
    far.add(m);
  }
  scene.add(far);

  /* portal view: what she sees through the gate before she arrives */
  const portalTarget = new THREE.WebGLRenderTarget(E.isMobile ? 640 : 900, E.isMobile ? 640 : 900, { type: THREE.HalfFloatType });
  const portalCam = new THREE.PerspectiveCamera(46, 1, 0.1, 4000);
  portalCam.position.set(0, 0, 6);
  portalCam.lookAt(0, 0, -30);
  let portalOn = false;
  const portalRender = () => {
    if (!portalOn) return;
    worlds.forEach((w) => w.userData.update(E.t, E.dt));
    nebula.material.uniforms.uTime.value = E.t;
    const r = E.renderer;
    const prev = r.getRenderTarget();
    const tm = r.toneMapping;
    r.toneMapping = THREE.NoToneMapping;
    r.setRenderTarget(portalTarget);
    r.render(scene, portalCam);
    r.setRenderTarget(prev);
    r.toneMapping = tm;
  };

  /* ── looking around ─────────────────────────────────────────── */
  const V = {
    yaw: 0, pitch: 0, vy: 0, vp: 0,
    focus: null, f: 0, deep: 0,
    camFrom: new THREE.Vector3(), lookQ: new THREE.Quaternion(),
    active: false, entering: false, allowEnter: true,
    onEnter: null,
  };
  const freeQ = new THREE.Quaternion(), focusQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4();
  const up = new THREE.Vector3(0, 1, 0);
  const focusPos = new THREE.Vector3(), focusLook = new THREE.Vector3();

  function frame() {
    camera.fov = E.fovFor(56);
    camera.aspect = E.aspect();
    camera.updateProjectionMatrix();
  }

  function focusFrame(w) {
    const r = w.userData.radius;
    const tn = E.tanNarrow(camera);
    const dist = (r * 1.25) / (tn * (E.portrait() ? 0.62 : 0.5));
    const dir = w.position.clone().normalize();
    focusPos.copy(w.position).addScaledVector(dir, -dist);
    // planet sits a little above centre so the name can live beneath it
    focusLook.copy(w.position).addScaledVector(up, -r * (E.portrait() ? 0.55 : 0.3));
    return dist;
  }

  const ray = new THREE.Raycaster();
  const sph = new THREE.Sphere();
  function pick(nx, ny) {
    ray.setFromCamera({ x: nx, y: ny }, camera);
    let best = null, bd = Infinity;
    worlds.forEach((w) => {
      if (!w.visible) return;
      sph.center.copy(w.position);
      sph.radius = w.userData.radius * 1.5 + 0.8;
      const hit = ray.ray.intersectSphere(sph, new THREE.Vector3());
      if (hit) { const d = hit.distanceTo(camera.position); if (d < bd) { bd = d; best = w; } }
    });
    return best;
  }

  function focus(w) {
    if (V.focus === w) return;
    V.focus = w;
    focusFrame(w);
    gsap.killTweensOf(V, 'f');
    V.camFrom.copy(camera.position);
    V.f = 0;
    gsap.to(V, { f: 1, duration: reduced ? 1.2 : 2.4, ease: 'power3.inOut' });
    const u = w.userData.u;
    score.worldTone(w.userData.index);
    const visited = progress.load().visited.includes(u.id);
    const open = w.userData.open;
    const act = open ? (visited ? 'Tap to go back in' : 'Tap to go in') : `Draft: add public/${u.image}`;
    setTimeout(() => V.focus === w && showPlate(u, act, open), 700);
    unhint();
  }

  function unfocus() {
    if (!V.focus) return;
    // hand the view back to free-look without a jump
    const d = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    V.yaw = Math.atan2(d.x, -d.z);
    V.pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
    V.focus = null;
    hidePlate();
    V.camFrom.copy(camera.position);
    gsap.killTweensOf(V, 'f');
    V.f = 1;
    gsap.to(V, { f: 0, duration: 1.8, ease: 'power3.inOut' });
  }

  const handlers = {
    onDrag(dx, dy) {
      if (!V.active || V.entering) return;
      if (V.focus && input.moved > 24) unfocus();
      const k = 0.0042 * (60 / camera.fov);
      V.vy -= dx * k * 0.35; V.vp += dy * k * 0.35;
    },
    onTap(e) {
      if (!V.active || V.entering) return;
      const nx = (e.clientX / innerWidth) * 2 - 1, ny = -((e.clientY / innerHeight) * 2 - 1);
      const w = pick(nx, ny);
      if (w && w === V.focus) {
        if (w.userData.open && V.allowEnter) enter(w);
        return;
      }
      if (w) focus(w); else unfocus();
    },
  };

  let hovered = null;
  addEventListener('pointermove', (e) => {
    if (!V.active || e.pointerType !== 'mouse') return;
    const w = pick((e.clientX / innerWidth) * 2 - 1, -((e.clientY / innerHeight) * 2 - 1));
    if (w !== hovered) {
      if (hovered) gsap.to(hovered.userData, { h: 0, duration: 0.6, onUpdate() { hovered && hovered.userData.setHover(hovered.userData.h); } });
      hovered = w;
      if (w) { w.userData.h = w.userData.h || 0; gsap.to(w.userData, { h: 1, duration: 0.6, onUpdate: () => w.userData.setHover(w.userData.h) }); }
      document.body.style.cursor = w ? 'pointer' : '';
    }
  });

  const ORIGIN = new THREE.Vector3();
  function update(t, dt) {
    nebula.material.uniforms.uTime.value = t;
    stars.material.uniforms.uTime.value = t;
    stars.material.uniforms.uPR.value = E.pr;
    sunGlow.material.uniforms.uTime.value = t;
    worlds.forEach((w) => {
      w.userData.update(t, dt);
      const c = w.userData.card;
      if (c) {
        const r = w.userData.radius, a = t * 0.18 + w.userData.index;
        c.position.set(Math.cos(a) * r * 1.9, r * 0.35 + Math.sin(t * 0.5 + w.userData.index) * 0.15, Math.sin(a) * r * 1.9);
        c.quaternion.copy(camera.quaternion);
        c.rotateZ(Math.sin(t * 0.3 + w.userData.index) * 0.06);
      }
    });
    far.rotation.y += dt * 0.002;

    // inertia, then a gentle magnetic settle onto the nearest world
    if (!input.down && Math.abs(V.vy) < 0.004 && !V.focus) {
      let best = null, bd = 0.6;
      worlds.forEach((w) => {
        if (!w.visible) return;
        const p = w.position;
        const wy = Math.atan2(p.x, -p.z);
        let d = wy - V.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
        if (Math.abs(d) < Math.abs(bd)) { bd = d; best = w; }
      });
      if (best) {
        V.yaw += bd * Math.min(1, dt * 0.9);
        const pe = Math.asin(best.position.y / best.position.length()) * 0.5;
        V.pitch += (pe - V.pitch) * Math.min(1, dt * 0.5);
      }
    }
    V.yaw += V.vy; V.pitch += V.vp;
    V.vy *= Math.pow(0.04, dt); V.vp *= Math.pow(0.04, dt);
    V.pitch = THREE.MathUtils.clamp(V.pitch, -0.55, 0.55);
    const tiltYaw = input.tilt.x * 0.12, tiltPitch = -input.tilt.y * 0.08;
    const drift = Math.sin(t * 0.05) * 0.02;
    freeQ.setFromEuler(new THREE.Euler(V.pitch + tiltPitch, -(V.yaw + tiltYaw + drift), 0, 'YXZ'));

    if (V.entering) return;
    if (V.focus) { focusFrame(V.focus); }
    const f = V.f;
    if (V.focus) {
      camera.position.lerpVectors(V.camFrom, focusPos, f);
      // gentle parallax while looking at a world
      camera.position.x += input.tilt.x * 0.6;
      camera.position.y -= input.tilt.y * 0.4;
      tmpM.lookAt(camera.position, focusLook, up);
      focusQ.setFromRotationMatrix(tmpM);
      camera.quaternion.slerpQuaternions(freeQ, focusQ, f);
    } else {
      camera.position.lerpVectors(ORIGIN, V.camFrom, f);
      camera.quaternion.copy(freeQ);
      if (f > 0) { tmpM.lookAt(camera.position, focusLook, up); focusQ.setFromRotationMatrix(tmpM); camera.quaternion.slerpQuaternions(freeQ, focusQ, f); }
    }
  }

  /* ── going in ──────────────────────────────────────────────── */
  async function enter(w) {
    V.entering = true;
    hidePlate();
    unhint();
    const u = w.userData.u;
    score.whoosh(2.2, true);
    const startPos = camera.position.clone();
    const target = w.position.clone().addScaledVector(w.position.clone().normalize(), -w.userData.radius * 0.6);
    const wash = new THREE.Color(u.sky ? u.sky[1] : '#cfe0ff').lerp(new THREE.Color('#ffffff'), 0.25);
    E.F.uWashColor.value.copy(wash);
    const o = { k: 0 };
    const s = E.toScreen(w.position, camera);
    E.S.uWarpPos.value.set(s.x, s.y);
    const startQ = camera.quaternion.clone(), endQ = new THREE.Quaternion();
    tmpM.lookAt(target, w.position, up); endQ.setFromRotationMatrix(tmpM);
    await gsap.timeline()
      .to(o, { k: 1, duration: 2.4, ease: 'power3.in' }, 0)
      .to(E.S.uWarp, { value: reduced ? 0 : 0.3, duration: 2.2, ease: 'power2.in' }, 0.1)
      .to(E.F.uWash, { value: 1, duration: 0.8, ease: 'power2.in' }, 1.6)
      .eventCallback('onUpdate', () => {
        camera.position.lerpVectors(startPos, target, o.k);
        camera.quaternion.slerpQuaternions(startQ, endQ, Math.min(1, o.k * 2));
      });
    V.active = false;
    E.updaters.delete(update);
    Object.keys(handlers).forEach((k) => (input[k] = null));
    if (V.onEnter) V.onEnter(u, w);
  }

  /* ── arriving / returning ─────────────────────────────────── */
  function syncVisited() {
    const p = progress.load();
    worlds.forEach((w) => { const v = p.visited.includes(w.userData.u.id); w.userData.setVisited(v); if (v) addCard(w); });
  }

  async function arrive({ from = 'gate', world = null } = {}) {
    frame();
    E.use(scene, camera);
    syncVisited();
    E.updaters.add(update);
    V.active = true; V.entering = false;
    Object.assign(input, handlers);
    E.post.bloom.strength = 0.55;
    E.post.bloom.threshold = 0.9;
    E.F.uWashColor.value.set('#fff1dc');
    score.pad('obs', [110, 164.81, 220, 277.18], { gain: 0.03, cutoff: 700, attack: 5, type: 'triangle' });
    score.wind('wind', 0.02, 500);

    if (from === 'gate') {
      V.yaw = 0; V.pitch = 0; V.focus = null; V.f = 0; V.camFrom.set(0, 0, 0);
      camera.position.set(0, 0, 6);
      gsap.to(E.S.uWarp, { value: 0, duration: 2.2, ease: 'power2.out' });
      gsap.to(E.F.uWash, { value: 0, duration: 2.6, ease: 'power2.out' });
      await wait(3.5);
      hint(E.isMobile ? 'Drag to look around · Tap a world' : 'Drag to look around · Click a world');
      setTimeout(() => !V.focus && unhint(), 9000);
    } else if (world) {
      // pulled back out of a world: start close and fall away from it
      const w = worlds.find((x) => x.userData.u.id === world);
      const dn = w.position.clone().normalize();
      V.yaw = Math.atan2(dn.x, -dn.z); V.pitch = Math.asin(dn.y); V.vy = V.vp = 0;
      V.focus = w; V.f = 0;
      focusFrame(w);
      V.camFrom.copy(focusPos).lerp(w.position, 0.9);
      gsap.to(V, { f: 1, duration: 3.4, ease: 'power3.out' });
      gsap.to(E.S.uWarp, { value: 0, duration: 2, ease: 'power2.out' });
      gsap.to(E.F.uWash, { value: 0, duration: 2.4, ease: 'power2.out' });
      await wait(1.6);
      const u = w.userData.u;
      showPlate(u, 'Visited', false);
      await wait(4);
    }
  }

  function leave() {
    V.active = false;
    E.updaters.delete(update);
    Object.keys(handlers).forEach((k) => (input[k] = null));
    hidePlate();
    unhint();
  }

  E.onResize = () => { frame(); };

  return {
    scene, camera, worlds, portalTarget, sun, nebula, stars, far, V,
    portalLive(on) { portalOn = on; if (on) E.beforeRender.add(portalRender); else E.beforeRender.delete(portalRender); },
    arrive, leave, update, syncVisited, unfocus,
    focusWorld(id) { const w = worlds.find((x) => x.userData.u.id === id); if (w) focus(w); },
  };
}
