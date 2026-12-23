import * as THREE from 'three';
import gsap from 'gsap';
import Lenis from 'lenis';
import { createWorld } from '../gl/planets.js';
import { createStars, createNebula } from '../gl/sky.js';
import { NOISE } from '../gl/noise.js';
import { score, MOTIF } from '../audio.js';
import { C, say, hint, unhint, wait, reduced, clean, input, progress, startOver } from '../ui.js';

/*
  EARTH ∞ — HOME
  Every world she visited falls into line. The line becomes a path. At the
  end of the path, the least spectacular planet of all. Then clouds, then
  us, as we actually are. Then the letter.
*/
export function createFinale(E, obs) {
  const { scene } = obs;
  const camera = obs.camera;

  /* ── Earth ∞ ─────────────────────────────────────────────── */
  const home = createWorld({ id: 'home', number: '∞', name: 'Home' }, { sun: obs.sun, envMap: E.env, glow: E.glow });
  home.scale.setScalar(12);
  home.position.set(0, -6, -520);
  home.visible = false;
  scene.add(home);

  /* ── the path through every universe ─────────────────────── */
  let curve, tube, tubeMat;
  const present = () => obs.worlds.filter((w) => w.visible && w.userData.open);
  function buildPath() {
    const n = present().length;
    const pts = [new THREE.Vector3(0, -10, 20)];
    for (let i = 0; i < n; i++) {
      const s = (i + 1) / (n + 1);
      pts.push(new THREE.Vector3(Math.sin(s * Math.PI * 2.4) * 22 * (1 - s * 0.55), -10 + s * 2, -20 - s * 430));
    }
    pts.push(home.position.clone().add(new THREE.Vector3(0, 4, 70)));
    curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    tubeMat = new THREE.ShaderMaterial({
      uniforms: { uDraw: { value: 0 }, uTime: { value: 0 }, uInt: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform float uDraw, uTime, uInt; varying vec2 vUv;
        void main(){
          float head = smoothstep(uDraw, uDraw - 0.01, vUv.x);
          float spark = exp(-pow((vUv.x - uDraw) * 60.0, 2.0)) * 4.0;
          float flow = 0.7 + 0.3 * sin(vUv.x * 240.0 - uTime * 3.0);
          vec3 c = vec3(1.0, 0.82, 0.55) * (head * flow * 1.4 + spark * step(0.001, uDraw) * step(uDraw, 0.999));
          gl_FragColor = vec4(c * uInt, 1.0);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 600, 0.07, 6, false), tubeMat);
    scene.add(tube);
    return pts;
  }

  /* ── clouds: flying down through the sky ─────────────────── */
  const cloudScene = new THREE.Scene();
  const cloudCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAspect: { value: 1 }, uSpeed: { value: 1 }, uDensity: { value: 1 }, uDusk: { value: 0 }, uNight: { value: 0 }, uTravel: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: NOISE + /* glsl */ `
      uniform float uTime, uAspect, uSpeed, uDensity, uDusk, uNight, uTravel; varying vec2 vUv;
      void main(){
        vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
        float y = vUv.y;
        vec3 day = mix(vec3(0.62, 0.76, 0.95), vec3(0.32, 0.5, 0.82), y);
        vec3 dusk = mix(vec3(0.98, 0.7, 0.5), vec3(0.22, 0.24, 0.45), smoothstep(0.1, 0.95, y));
        dusk = mix(dusk, vec3(1.0, 0.82, 0.62), exp(-pow((y - 0.18) * 5.0, 2.0)) * 0.6);
        vec3 sky = mix(day, dusk, uDusk);
        sky = mix(sky, vec3(0.008, 0.008, 0.02), uNight);
        float c = 0.0;
        for (int i = 0; i < 4; i++) {
          float fi = float(i);
          float z = fract(uTravel + fi / 4.0);
          float scale = mix(3.2, 0.35, z);
          float fade = smoothstep(0.0, 0.3, z) * smoothstep(1.0, 0.75, z);
          float n = fbm3(vec3(p * scale + vec2(fi * 3.7, fi * 1.9), fi * 2.0 + uTime * 0.02));
          c += smoothstep(-0.05, 0.55, n) * fade;
        }
        c = clamp(c * uDensity * 0.7, 0.0, 1.0);
        vec3 cloudDay = vec3(0.98, 0.98, 1.0);
        vec3 cloudDusk = mix(vec3(1.0, 0.86, 0.74), vec3(0.55, 0.5, 0.62), y);
        vec3 cc = mix(cloudDay, cloudDusk, uDusk) * (1.0 - uNight * 0.95);
        vec3 col = mix(sky, cc, c);
        gl_FragColor = vec4(col * 0.9, 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
  cloudScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cloudMat));
  let travelSpeed = 0;
  const cloudUpdate = (t, dt) => {
    cloudMat.uniforms.uTime.value = t;
    cloudMat.uniforms.uAspect.value = E.aspect();
    cloudMat.uniforms.uTravel.value += dt * travelSpeed;
  };

  /* ── the two of us, resting ─────────────────────────────── */
  const usScene = new THREE.Scene();
  const usCam = new THREE.PerspectiveCamera(50, E.aspect(), 0.1, 3000);
  usScene.add(usCam);
  const usStars = createStars({ count: 5000, seed: 2027 });
  const usNeb = createNebula({ colA: '#120d2a', colB: '#061a33', colC: '#1d0f1e', intensity: 0.35, seed: 1.4 });
  usNeb.userData.bake(E.renderer, E.isMobile ? 1536 : 2048);
  const me = E.glow('#ffb36a', 3.4), you = E.glow('#6cc6ff', 3.4);
  usScene.add(usStars, usNeb, me, you);
  const usUpdate = (t) => {
    usStars.material.uniforms.uTime.value = t; usStars.material.uniforms.uPR.value = E.pr;
    usNeb.material.uniforms.uTime.value = t;
    usCam.fov = E.fovFor(50); usCam.aspect = E.aspect(); usCam.updateProjectionMatrix();
    usCam.position.set(input.tilt.x * 0.8, -input.tilt.y * 0.6, 40);
    usCam.lookAt(0, 0, 0);
    const top = 40 * Math.tan(THREE.MathUtils.degToRad(usCam.fov / 2)) * 0.62;
    const a = t * 0.35;
    me.position.set(Math.cos(a) * 0.55, top + Math.sin(a) * 0.18, Math.sin(a) * 0.55);
    you.position.set(-Math.cos(a) * 0.55, top - Math.sin(a) * 0.18, -Math.sin(a) * 0.55);
    me.material.uniforms.uTime.value = you.material.uniforms.uTime.value = t;
  };

  /* ── the piano, alone ───────────────────────────────────── */
  let pianoOn = false;
  async function pianoLoop() {
    const A = MOTIF;
    const phrase = [A[0], A[1], A[2], 0, A[2] * 0.8909, A[2], A[0], 0, A[0] * 0.8409, A[0], A[1], A[2], 0, 0];
    pianoOn = true;
    let i = 0;
    while (pianoOn) {
      const f = phrase[i % phrase.length];
      if (f) score.piano(f, 0, 0.07, 5);
      if (i % 7 === 0) score.piano(A[0] / 4, 0, 0.05, 7);
      i++;
      await wait(1.7);
    }
  }

  /* ── memories ───────────────────────────────────────────── */
  async function memories() {
    const box = document.getElementById('memories');
    let list = (C.memories || []).filter((m) => m && m.src);
    if (!list.length && C.draft) list = Array.from({ length: 5 }, (_, i) => ({ placeholder: `Photo ${i + 1}` }));
    if (!list.length) return;
    box.setAttribute('aria-hidden', 'false');
    const gap = reduced ? 3.6 : 2.7;
    const flights = list.map((m, i) => (async () => {
      await wait(i * gap);
      const fig = document.createElement('figure');
      fig.className = 'mem';
      if (m.placeholder) { const d = document.createElement('div'); d.className = 'ph'; d.textContent = m.placeholder; fig.appendChild(d); }
      else if (m.video) { const v = document.createElement('video'); v.src = m.src; v.muted = true; v.playsInline = true; v.loop = true; v.autoplay = true; fig.appendChild(v); v.play().catch(() => {}); }
      else { const img = new Image(); img.src = m.src; img.alt = ''; img.decoding = 'async'; fig.appendChild(img); }
      if (m.caption) { const c = document.createElement('figcaption'); c.textContent = clean(m.caption); fig.appendChild(c); }
      box.appendChild(fig);
      const side = i % 2 ? 1 : -1;
      const x = side * (E.portrait() ? 9 : 16) + (Math.random() - 0.5) * 6;
      const y = (Math.random() - 0.5) * 10;
      const rot = side * (1.5 + Math.random() * 2.5);
      const st = { z: -1600, o: 0, b: 14 };
      const set = () => { fig.style.transform = `translate(-50%, -50%) translate3d(${x}vw, ${y}vh, ${st.z}px) rotate(${rot}deg)`; fig.style.opacity = st.o; fig.style.filter = `blur(${st.b}px)`; };
      set();
      await gsap.timeline({ onUpdate: set })
        .to(st, { z: -160, o: 1, b: 0, duration: 3.2, ease: 'power2.out' })
        .to(st, { z: 40, duration: 2.6, ease: 'none' })
        .to(st, { z: 700, o: 0, b: 8, duration: 1.6, ease: 'power2.in' });
      fig.remove();
    })());
    await Promise.all(flights);
    box.setAttribute('aria-hidden', 'true');
  }

  /* ── the letter ─────────────────────────────────────────── */
  let letterLenis = null;
  async function letter() {
    const art = document.getElementById('letter');
    const inner = art.querySelector('.letter-inner');
    inner.innerHTML = '';
    const ps = [];
    (C.letter || []).forEach((t, i) => {
      t = clean(t); if (!t) return;
      const p = document.createElement('p');
      p.textContent = t;
      inner.appendChild(p); ps.push(p);
    });
    const close = document.createElement('p');
    close.className = 'close';
    (C.letterClose || []).forEach((l, i, arr) => { const s = document.createElement('span'); s.textContent = l; if (i === arr.length - 1) s.className = 'last'; close.appendChild(s); });
    inner.appendChild(close); ps.push(close);
    const sign = document.createElement('p');
    sign.className = 'sign';
    sign.innerHTML = `${C.signOff || ''}<b></b>`;
    sign.querySelector('b').textContent = C.from || '';
    inner.appendChild(sign); ps.push(sign);
    // the way back to the very beginning
    const again = document.createElement('button');
    again.className = 'ask';
    again.textContent = 'Begin again';
    again.addEventListener('click', startOver);
    inner.appendChild(again); ps.push(again);

    art.setAttribute('aria-hidden', 'false');
    art.scrollTop = 0;
    art.classList.add('on');
    // eased, unhurried scrolling (mouse wheel and touch)
    if (!letterLenis) {
      letterLenis = new Lenis({ wrapper: art, content: inner, lerp: reduced ? 1 : 0.075, smoothWheel: true, syncTouch: true, syncTouchLerp: 0.06, touchInertiaExponent: 1.6, wheelMultiplier: 0.8 });
      gsap.ticker.add((time) => letterLenis.raf(time * 1000));
    }
    letterLenis.scrollTo(0, { immediate: true });

    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('on');
        io.unobserve(e.target);
      }
    }), { root: art, rootMargin: '0px 0px -18% 0px' });
    // the first lines arrive on their own, slowly
    await wait(1.6);
    ps[0].classList.add('on');
    await wait(2.4);
    ps.slice(1).forEach((p) => io.observe(p));
    let scrolled = false;
    art.addEventListener('scroll', () => { scrolled = true; unhint(); }, { once: true });
    setTimeout(() => { if (!scrolled) hint('Scroll gently', { bottom: true }); }, 9000);

    if (C.voiceNote) {
      const a = new Audio(C.voiceNote);
      a.volume = 0.9;
      setTimeout(() => a.play().catch(() => {}), 6000);
    }
  }

  /* ── the whole ending ───────────────────────────────────── */
  async function play({ skipTo } = {}) {
    if (skipTo === 'letter') return toLetter(true);
    obs.leave();
    obs.syncVisited();
    E.use(scene, camera);
    const pts = buildPath();
    home.visible = true;
    home.userData.setDim(0, 1);
    // keep the worlds alive without the explorer's controls
    const live = (t, dt) => {
      present().forEach((w) => w.userData.update(t, dt));
      home.userData.update(t, dt);
      obs.nebula.material.uniforms.uTime.value = t;
      obs.stars.material.uniforms.uTime.value = t;
      tubeMat.uniforms.uTime.value = t;
    };
    E.updaters.add(live);

    score.pad('align', [110, 164.81, 220, 329.63], { gain: 0.04, cutoff: 900, attack: 6, type: 'triangle' });
    await wait(1.2);

    // 1 · the worlds fall into line
    const camStart = camera.position.clone(), qStart = camera.quaternion.clone();
    const look = new THREE.Matrix4(), qEnd = new THREE.Quaternion();
    // high above the path, so it reads as a river of light running up the frame
    const camEnd = new THREE.Vector3(0, 46, 70);
    look.lookAt(camEnd, new THREE.Vector3(0, -14, -210), new THREE.Vector3(0, 1, 0));
    qEnd.setFromRotationMatrix(look);
    const cm = { k: 0 };
    gsap.to(cm, { k: 1, duration: 7, ease: 'sine.inOut', onUpdate: () => { camera.position.lerpVectors(camStart, camEnd, cm.k); camera.quaternion.slerpQuaternions(qStart, qEnd, cm.k); } });
    obs.worlds.forEach((w) => { if (!w.userData.open) w.visible = false; });
    present().forEach((w, i) => {
      const target = pts[i + 1].clone();
      const side = i % 2 ? 1 : -1;
      target.x += side * (w.userData.radius * 2.2 + 2);
      gsap.to(w.position, { x: target.x, y: target.y, z: target.z, duration: 8, delay: i * 0.25, ease: 'power2.inOut' });
      w.userData.setVisited(true);
    });
    gsap.to(obs.far.children.map((m) => m.scale), { x: 0.001, y: 0.001, z: 0.001, duration: 6, stagger: 0.03, ease: 'power2.in' });
    await wait(5);
    score.motif('bell', { octave: 1, gap: 0.8, gain: 0.06 });
    await gsap.to(tubeMat.uniforms.uDraw, { value: 1, duration: 6, ease: 'sine.inOut' });

    // 2 · one final Earth, ordinary
    const hd = { d: 0 };
    gsap.to(hd, { d: 1, duration: 5, ease: 'sine.inOut', onUpdate: () => home.userData.setDim(hd.d, 1) });
    await wait(1.2);
    await say(C.homeLines[0], { hold: 3.6, pos: 'low' });

    // 3 · travel the path home, past every version of us
    score.padSet('align', { cutoff: 2000, gain: 0.06, time: 6 });
    score.whoosh(7, true);
    const tr = { s: 0 };
    const pos = new THREE.Vector3(), ahead = new THREE.Vector3();
    const from = camera.position.clone(), fromQ = camera.quaternion.clone();
    const say2 = say(C.homeLines[1], { hold: 3.2, pos: 'high' });
    await gsap.to(tr, {
      s: 1, duration: reduced ? 6 : 9, ease: 'power2.inOut',
      onUpdate: () => {
        const s = tr.s;
        curve.getPointAt(Math.min(0.999, s), pos);
        curve.getPointAt(Math.min(1, s + 0.04), ahead);
        const blend = Math.min(1, s * 6);
        camera.position.lerpVectors(from, pos, blend);
        look.lookAt(camera.position, s > 0.85 ? home.position : ahead, new THREE.Vector3(0, 1, 0));
        qEnd.setFromRotationMatrix(look);
        camera.quaternion.slerpQuaternions(fromQ, qEnd, blend);
        E.S.uWarp.value = reduced ? 0 : Math.sin(s * Math.PI) * 0.12;
      },
    });
    await say2;
    // 4 · into the atmosphere
    const dive = { k: 0 };
    const d0 = camera.position.clone();
    const d1 = home.position.clone().add(new THREE.Vector3(0, 6, 40 * 1.02));
    E.F.uWashColor.value.set('#dce9ff');
    await gsap.timeline()
      .to(dive, { k: 1, duration: 3, ease: 'power2.in', onUpdate: () => camera.position.lerpVectors(d0, d1, dive.k) }, 0)
      .to(E.F.uWash, { value: 1, duration: 1.4, ease: 'power2.in' }, 1.6);
    E.updaters.delete(live);
    scene.remove(tube);
    score.padStop('align', 4);

    // 5 · clouds
    cloudMat.uniforms.uDusk.value = 0; cloudMat.uniforms.uNight.value = 0; cloudMat.uniforms.uDensity.value = 1.3;
    travelSpeed = 0.55;
    E.updaters.add(cloudUpdate);
    E.use(cloudScene, cloudCam);
    E.post.bloom.strength = 0.4;
    score.wind('air', 0.05, 900);
    gsap.to(E.F.uWash, { value: 0, duration: 2.5, ease: 'power2.out' });
    gsap.to({ v: 0.55 }, { v: 0.04, duration: 9, ease: 'power2.out', onUpdate() { travelSpeed = this.targets()[0].v; } });
    gsap.to(cloudMat.uniforms.uDensity, { value: 0.55, duration: 9, ease: 'sine.inOut' });
    gsap.to(cloudMat.uniforms.uDusk, { value: 1, duration: 10, ease: 'sine.inOut' });
    await wait(3);
    score.padSet('air', { gain: 0.015, time: 6 });
    pianoLoop();

    if (C.homeDescent) await descentVideo(C.homeDescent);

    // 6 · us, as we actually are
    await memories();
    await toLetter(false);
  }

  async function descentVideo(src) {
    const v = document.createElement('video');
    Object.assign(v, { src, muted: true, playsInline: true, autoplay: true });
    v.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:cover;z-index:7;opacity:0;transition:opacity 2s';
    document.body.appendChild(v);
    try { await v.play(); } catch { v.remove(); return; }
    v.style.opacity = 1;
    await new Promise((r) => { v.onended = r; setTimeout(r, (v.duration || 12) * 1000 + 500); });
    v.style.opacity = 0;
    await wait(2);
    v.remove();
  }

  async function toLetter(direct) {
    if (!direct) {
      await gsap.to(cloudMat.uniforms.uNight, { value: 1, duration: 3.2, ease: 'sine.inOut' });
      E.updaters.delete(cloudUpdate);
      score.padStop('air', 3);
    } else {
      E.F.uWash.value = 0; E.F.uFade.value = 1;
      pianoLoop();
    }
    E.use(usScene, usCam);
    E.S.uWarp.value = 0;
    E.post.bloom.strength = 0.85;
    E.F.uFade.value = 0;
    me.material.uniforms.uInt.value = 0; you.material.uniforms.uInt.value = 0;
    E.updaters.add(usUpdate);
    gsap.to(E.F.uFade, { value: 1, duration: 3 });
    gsap.to([me.material.uniforms.uInt, you.material.uniforms.uInt], { value: 1, duration: 4, delay: 1 });
    await wait(2.4);
    await album();
    await letter();
  }

  /* ── the album: one photograph from every life ───────────── */
  async function album() {
    const box = document.getElementById('album');
    const book = box.querySelector('.book');
    book.innerHTML = '';
    const visited = progress.load().visited;
    const lives = C.universes.filter((u) => visited.includes(u.id) && obs.worlds.find((w) => w.userData.u.id === u.id)?.userData.open);
    const pages = [];
    const page = (html, cls = '') => { const d = document.createElement('section'); d.className = 'page ' + cls; d.innerHTML = `<div class="paper">${html}</div>`; return d; };
    const esc = (t) => String(t || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    pages.push(page(`<div class="cover"><span class="dots"><i></i><i></i></span><h2>${esc(C.albumTitle || 'Every version of us')}</h2><p>${lives.length} lives · one love</p></div>`, 'is-cover'));
    lives.forEach((u) => pages.push(page(`
      <div class="pg-num">Earth ${esc(u.number)}</div>
      <figure class="pg-photo"><img src="${esc(u.image)}" alt="" decoding="async"></figure>
      <p class="pg-note">${esc(clean(u.note))}</p>
      <div class="pg-being">${esc(u.being)}</div>`)));
    pages.push(page(`
      <div class="pg-num">Earth ∞</div>
      <figure class="pg-photo is-real"><img src="${esc(C.realPhoto)}" alt="Us" decoding="async"></figure>
      <p class="pg-last">${esc(clean(C.realPhotoLine)).replace(/\n/g, '<br>')}</p>`, 'is-real'));
    // stack: first page on top
    pages.forEach((p, i) => { p.style.zIndex = String(pages.length - i); book.appendChild(p); });

    box.setAttribute('aria-hidden', 'false');
    box.classList.add('on');
    await wait(1.2);
    hint('Tap to turn the page', { bottom: true });

    let i = 0, closeHint = null;
    await new Promise((resolve) => {
      let busy = false;
      const go = (dir) => {
        if (busy) return;
        if (dir > 0) {
          if (i >= pages.length - 1) { clearTimeout(closeHint); resolve(); return; }
          pages[i].classList.add('turned'); i++;
        } else {
          if (i === 0) return;
          i--; pages[i].classList.remove('turned');
        }
        unhint();
        score.page();
        busy = true; setTimeout(() => (busy = false), 650);
        if (i === pages.length - 1) {
          score.piano(MOTIF[0] * 2, 0.8, 0.06, 6); score.piano(MOTIF[1] * 2, 1.6, 0.05, 6); score.piano(MOTIF[2] * 2, 2.8, 0.06, 8);
          clearTimeout(closeHint);
          closeHint = setTimeout(() => i === pages.length - 1 && hint('Tap to close the album', { bottom: true }), 7000);
        }
      };
      let sx = null;
      box.onpointerdown = (e) => { sx = e.clientX; };
      box.onpointerup = (e) => {
        if (sx == null) return;
        const dx = e.clientX - sx; sx = null;
        if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        else go(e.clientX < innerWidth * 0.3 ? -1 : 1);
      };
    });
    unhint();
    box.onpointerdown = box.onpointerup = null;
    box.classList.remove('on');
    box.setAttribute('aria-hidden', 'true');
    await wait(1.6);
  }

  return { play, scenes: [[cloudScene, cloudCam], [usScene, usCam]] };
}
