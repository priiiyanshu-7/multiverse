import * as THREE from 'three';
import gsap from 'gsap';
import { NOISE } from '../gl/noise.js';
import { score, MOTIF } from '../audio.js';
import { say, hint, unhint, input, wait, reduced, progress } from '../ui.js';

/*
  INSIDE A UNIVERSE — Planet → clouds → a civilisation at night → one light
  → a window → us.

  One continuous camera move, drawn by a single shader so nothing is a
  crossfade between pictures: the lights of a whole world rush outward as
  we fall toward one of them; that light blooms into a fogged window; we
  pass through the frame; she wipes the glass, and there we are.
*/

const FRAG = NOISE + /* glsl */ `
uniform sampler2D uImg, uMask;
uniform float uTime, uAspect, uImgAspect;
uniform float uCloud, uTravel, uGround, uZoom, uHouse, uWin, uInside, uFrost, uFade;
uniform vec3 uSkyA, uSkyB, uGroundCol, uLightCol;
uniform vec2 uPan;
varying vec2 vUv;

// where on the photograph a screen point lands (cover on phones, contain + soft fill on wide screens)
vec2 photoUV(vec2 uv, float over, out float inside){
  vec2 c = uv - 0.5;
  float sa = uAspect, ia = uImgAspect;
  vec2 s;
  if (sa <= ia * 1.12) { s = sa < ia ? vec2(sa / ia, 1.0) : vec2(1.0, ia / sa); }   // cover
  else { s = vec2(sa / ia, 1.0); }                                                  // contain (wide screens)
  vec2 q = c * s / over + 0.5 + uPan;
  inside = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0);
  return q;
}

vec3 photo(vec2 uv, float blur){
  float inside;
  vec2 q = photoUV(uv, 1.08, inside);
  vec3 sharp = texture2D(uImg, clamp(q, 0.001, 0.999), blur).rgb;
  // wide screens: fill the sides with a deep, blurred echo of the room
  vec3 soft = texture2D(uImg, clamp(q, 0.001, 0.999), 7.0).rgb * 0.45;
  return mix(soft, sharp, inside);
}

float lightsAt(vec2 gp, float k, float seed){
  vec2 cell = floor(gp * k);
  vec2 f = fract(gp * k);
  float h = hash12(cell + seed);
  vec2 pos = vec2(hash12(cell + seed + 1.7), hash12(cell + seed + 4.1)) * 0.7 + 0.15;
  float d = length(f - pos);
  // lights gather into towns and villages
  float town = smoothstep(0.05, 0.55, fbm3(vec3(cell / k * 2.2 + seed, 1.0)) + 0.25);
  return step(0.45, h) * town * exp(-d * d * 260.0) * (0.6 + 0.4 * hash12(cell + 9.0));
}

void main(){
  vec2 uv = vUv;
  vec2 p = (uv - 0.5) * vec2(uAspect, 1.0);
  float t = uTime;

  // ── 1 · the world from altitude ─────────────────────────────────
  float z = exp2(uZoom * 8.5);          // infinite zoom toward the centre
  vec2 gp = p / z + vec2(0.0137, 0.0091);
  // moonlit land: fields, forests, a river, and roads strung between towns
  float terrain = fbm3(vec3(gp * 3.0, 2.0));
  float forest = smoothstep(0.05, 0.35, fbm3(vec3(gp * 7.0, 8.0)));
  float rv = fbm3(vec3(gp * 1.3, 5.0));
  float river = 1.0 - smoothstep(0.0, fwidth(rv) * 2.0 + 0.012, abs(rv));
  vec3 ground = uGroundCol * (0.11 + 0.08 * terrain) * (1.0 - forest * 0.6);
  ground = mix(ground, uSkyA * 0.6, river * 0.85);
  float town = smoothstep(0.0, 0.45, fbm3(vec3(gp * 2.2 + 1.0, 1.0)) + 0.2);
  float rn = fbm3(vec3(gp * 5.0, 11.0));
  float road = 1.0 - smoothstep(0.0, fwidth(rn) * 1.6, abs(rn));
  float rn2 = fbm3(vec3(gp * 9.0, 17.0));
  road = max(road, (1.0 - smoothstep(0.0, fwidth(rn2) * 1.2, abs(rn2))) * 0.35 * town);
  float L = 0.0;
  L += lightsAt(gp, 22.0, 1.0);
  L += lightsAt(gp, 60.0, 7.0) * 0.8;
  L += lightsAt(gp, 160.0, 13.0) * 0.6 * smoothstep(0.1, 0.5, uZoom);
  L += lightsAt(gp, 420.0, 19.0) * 0.5 * smoothstep(0.35, 0.75, uZoom);
  vec3 world = ground + uLightCol * L * 1.6 + uLightCol * road * town * town * 0.3 * (1.0 - river);
  // the one light that is ours, always at the centre, growing as we fall
  float r = length(p);
  float ours = exp(-r * r / (0.00004 + 0.02 * pow(uZoom, 3.0)));
  world += uLightCol * ours * (1.5 + uZoom * 2.0);
  world += uLightCol * exp(-r * 3.0) * 0.25 * uZoom;   // its glow on the snow / fog
  vec3 sky = mix(uSkyB, uSkyA, smoothstep(0.0, 1.0, uv.y));
  world = mix(sky, world, uGround);

  // clouds rushing past (several depths)
  float cl = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float d = fract(uTravel + fi / 4.0);
    float sc = mix(3.2, 0.35, d);
    float fade = smoothstep(0.0, 0.3, d) * smoothstep(1.0, 0.72, d);
    cl += smoothstep(-0.05, 0.55, fbm3(vec3(p * sc + vec2(fi * 3.7, fi * 1.9), fi * 2.0 + t * 0.02))) * fade;
  }
  cl = clamp(cl * uCloud * 0.75, 0.0, 1.0);
  vec3 cloudCol = mix(uSkyB * 1.25 + 0.03, vec3(0.72, 0.76, 0.86), 0.22) * (0.55 + 0.45 * uv.y);
  world = mix(world, cloudCol, cl);

  // ── 2 · the house: a wall, a window, warm light inside ───────────
  vec2 hs = vec2(0.26, 0.36) * uWin;                   // window half-size
  vec2 wp = p / hs;                                  // -1..1 inside the window
  float inWin = step(abs(wp.x), 1.0) * step(abs(wp.y), 1.0);
  float frameW = 0.06;
  float frame = inWin * (1.0 - step(abs(wp.x), 1.0 - frameW) * step(abs(wp.y), 1.0 - frameW * 0.75));
  float mull = inWin * max(step(abs(wp.x), frameW * 0.45), step(abs(wp.y), frameW * 0.35));
  // through the glass: the room, frosted
  float mask = texture2D(uMask, uv).r;
  float fog = clamp(uFrost * (1.0 - mask), 0.0, 1.0);
  float drops = smoothstep(0.62, 0.7, snoise(vec3(uv * vec2(uAspect, 1.0) * 38.0, 1.0))) * fog;
  vec3 room = photo(uv, fog * 5.5);
  room = mix(room, mix(room, vec3(1.0, 0.92, 0.82) * 0.9, 0.35) + 0.04, fog * 0.75);
  room += drops * 0.08;
  // the wall outside, lit by the window
  vec3 wall = uGroundCol * 0.035 + vec3(0.02, 0.018, 0.02);
  float spill = exp(-max(length(max(abs(wp) - 1.0, 0.0)) * 3.0, 0.0)) * (1.0 - inWin);
  wall += uLightCol * spill * 0.22;
  wall *= 0.8 + 0.2 * fbm3(vec3(p * 18.0, 3.0));       // plaster / timber texture
  vec3 woodFrame = vec3(0.09, 0.06, 0.04) + uLightCol * 0.12 * (1.0 - smoothstep(0.0, 0.2, abs(abs(wp.x) - 1.0 + frameW)));
  vec3 house = mix(wall, room, inWin);
  house = mix(house, woodFrame, max(frame, mull) * (1.0 - uInside));
  house = mix(house, room, uInside);                  // through the window: only the room

  // the light of the house resolves out of our light: a bloom covers the cut
  vec3 col = mix(world, house, uHouse);
  float bloomCut = 1.0 - abs(uHouse * 2.0 - 1.0);
  col += uLightCol * bloomCut * 0.9 * exp(-r * 1.5);

  // a little life in the room: breathing warmth
  col *= 1.0 + 0.03 * sin(t * 1.3) * uInside;

  gl_FragColor = vec4(col * uFade, 1.0);
}`;

const PART_VERT = /* glsl */ `
attribute vec4 aSeed; uniform float uTime, uPR, uKind, uAmt, uAspect; varying float vA; varying float vS;
void main(){
  float s = aSeed.w;
  vec2 pos = aSeed.xy * 2.0 - 1.0;
  float sp = 0.03 + s * 0.09;
  if (uKind < 0.5) {                      // snow: falls, drifts
    pos.y = 1.1 - mod(aSeed.y * 2.2 + uTime * sp, 2.2);
    pos.x += sin(uTime * 0.6 + s * 20.0) * 0.03;
  } else if (uKind < 1.5) {               // embers: rise, flicker
    pos.y = -1.1 + mod(aSeed.y * 2.2 + uTime * sp * 1.4, 2.2);
    pos.x += sin(uTime * 1.5 + s * 30.0) * 0.04;
  } else if (uKind < 2.5) {               // stardust: hangs, twinkles
    pos += vec2(sin(uTime * 0.1 + s * 9.0), cos(uTime * 0.08 + s * 7.0)) * 0.02;
  } else {                                // dust in lamplight: slow float
    pos += vec2(sin(uTime * 0.15 + s * 11.0), sin(uTime * 0.11 + s * 5.0)) * 0.05;
  }
  gl_Position = vec4(pos, 0.0, 1.0);
  vA = uAmt * (uKind > 1.5 && uKind < 2.5 ? (0.4 + 0.6 * sin(uTime * (1.0 + s * 3.0) + s * 40.0)) : 1.0) * (0.3 + 0.7 * aSeed.z);
  vS = s;
  gl_PointSize = (1.5 + aSeed.z * aSeed.z * 5.0) * uPR * (uKind < 0.5 ? 1.0 : 0.7);
}`;
const PART_FRAG = /* glsl */ `
uniform vec3 uCol; varying float vA; varying float vS;
void main(){
  float d = length(gl_PointCoord - 0.5);
  float a = smoothstep(0.5, 0.05, d);
  gl_FragColor = vec4(uCol * a * vA, 1.0);
}`;

const VOICE = { humans: 'piano', dogs: 'piano', hamsters: 'box', pandas: 'box', heroes: 'bell', teddy: 'box', dragons: 'bell', robots: 'bell', celestial: 'bell', time: 'bell', penguins: 'box', old: 'piano' };
const KIND = { snow: 0, embers: 1, stardust: 2, dust: 3, none: -1 };

export function createHomeUniverse(E) {
  const scene = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // the glass she can wipe: a small canvas painted by her finger
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = 256; maskCanvas.height = 256;
  const mctx = maskCanvas.getContext('2d');
  const maskTex = new THREE.CanvasTexture(maskCanvas);

  const U = {
    uImg: { value: null }, uMask: { value: maskTex },
    uTime: { value: 0 }, uAspect: { value: 1 }, uImgAspect: { value: 9 / 16 },
    uCloud: { value: 1 }, uTravel: { value: 0 }, uGround: { value: 0 }, uZoom: { value: 0 }, uHouse: { value: 0 },
    uWin: { value: 0.3 }, uInside: { value: 0 }, uFrost: { value: 0.9 }, uFade: { value: 1 },
    uSkyA: { value: new THREE.Color() }, uSkyB: { value: new THREE.Color() }, uGroundCol: { value: new THREE.Color() }, uLightCol: { value: new THREE.Color() },
    uPan: { value: new THREE.Vector2() },
  };
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: FRAG, depthTest: false, depthWrite: false,
  }));
  quad.frustumCulled = false;
  scene.add(quad);

  const N = 700;
  const seeds = new Float32Array(N * 4);
  for (let i = 0; i < N * 4; i++) seeds[i] = Math.random();
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  pg.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
  const PU = { uTime: U.uTime, uPR: { value: 1 }, uKind: { value: 0 }, uAmt: { value: 0 }, uAspect: U.uAspect, uCol: { value: new THREE.Color('#ffffff') } };
  const parts = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: PU, vertexShader: PART_VERT, fragmentShader: PART_FRAG, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  parts.frustumCulled = false;
  scene.add(parts);

  const loader = new THREE.TextureLoader();
  const cache = {};
  function loadImage(src) {
    if (cache[src]) return cache[src];
    cache[src] = new Promise((res, rej) => loader.load(src, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.anisotropy = 4;
      res(t);
    }, undefined, rej));
    return cache[src];
  }

  const S = { travel: 0.5, pan: new THREE.Vector2(), panT: new THREE.Vector2(), wiped: 0, wiping: false };

  function clearMask() { mctx.fillStyle = '#000'; mctx.fillRect(0, 0, 256, 256); maskTex.needsUpdate = true; S.wiped = 0; }
  function wipeAt(x, y) {
    const cx = (x / innerWidth) * 256, cy = (y / innerHeight) * 256;   // canvas y-down; texture is flipped to match uv
    const g = mctx.createRadialGradient(cx, cy, 0, cx, cy, 34);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    mctx.fillStyle = g; mctx.beginPath(); mctx.arc(cx, cy, 34, 0, Math.PI * 2); mctx.fill();
    maskTex.needsUpdate = true;
    S.wiped += 0.012;
  }

  function update(t, dt) {
    U.uTime.value = t;
    U.uAspect.value = E.aspect();
    U.uTravel.value += dt * S.travel;
    PU.uPR.value = E.pr;
    // look around: finger + phone tilt, gently
    S.pan.lerp(new THREE.Vector2(S.panT.x + input.tilt.x * 0.02, S.panT.y - input.tilt.y * 0.015), Math.min(1, dt * 3));
    U.uPan.value.copy(S.pan).multiplyScalar(U.uInside.value);
  }

  async function play(u) {
    const tex = await loadImage(u.image);
    U.uImg.value = tex;
    U.uImgAspect.value = tex.image.width / tex.image.height;
    U.uSkyA.value.set(u.sky?.[0] || '#0a1020'); U.uSkyB.value.set(u.sky?.[1] || '#334');
    U.uGroundCol.value.set(u.ground || '#ccd'); U.uLightCol.value.set(u.lights || '#ffb36a');
    PU.uKind.value = KIND[u.particles] ?? 3;
    PU.uCol.value.set(u.particles === 'embers' ? '#ffae60' : u.particles === 'stardust' ? '#ffe8c4' : u.particles === 'dust' ? '#ffd9a8' : '#ffffff');
    Object.assign(U.uCloud, { value: 1 }); U.uGround.value = 0; U.uZoom.value = 0; U.uHouse.value = 0;
    U.uWin.value = 0.22; U.uInside.value = 0; U.uFrost.value = 0.7; U.uFade.value = 1;
    S.panT.set(0, 0); S.pan.set(0, 0); S.travel = 0.55;
    clearMask();
    PU.uAmt.value = 0;
    E.use(scene, cam);
    E.post.bloom.strength = 0.5; E.post.bloom.threshold = 0.9;
    E.S.uLensMass.value = 0;
    E.updaters.add(update);

    score.hush(1.2);
    score.wind('air', 0.05, 700);

    // ── the fall ───────────────────────────────────────────────
    const k = reduced ? 0.75 : 1;
    const tl = gsap.timeline();
    tl.to(E.F.uWash, { value: 0, duration: 1.4, ease: 'power2.out' }, 0)
      .to(E.S.uWarp, { value: 0, duration: 1.4 }, 0)
      .to(U.uCloud, { value: 0.12, duration: 3.2 * k, ease: 'sine.inOut' }, 0.4)
      .to(U.uGround, { value: 1, duration: 2.6 * k, ease: 'sine.inOut' }, 0.8)
      .to(S, { travel: 0.08, duration: 3 * k }, 0.5)
      .to(U.uZoom, { value: 1, duration: 5.2 * k, ease: 'power2.in' }, 1.6 * k)
      .to(U.uCloud, { value: 0, duration: 1.5 }, 3.8 * k)
      .to(PU.uAmt, { value: u.particles === 'none' ? 0 : 0.9, duration: 1.6 }, 5.6 * k)
      .to(U.uHouse, { value: 1, duration: 1.3 * k, ease: 'sine.inOut' }, 6.1 * k)
      .to(U.uWin, { value: 0.42, duration: 1.4 * k, ease: 'sine.out' }, 6.1 * k)
      .to(U.uWin, { value: 4.2, duration: 2.4 * k, ease: 'power2.in' }, 7.7 * k)
      .to(U.uInside, { value: 1, duration: 0.5 }, 9.6 * k)
      .to(PU.uAmt, { value: 0, duration: 0.6 }, 9.0 * k)
      // indoors, the snow outside becomes dust drifting in the lamplight
      .call(() => { if (u.particles === 'snow') { PU.uKind.value = 3; PU.uCol.value.set('#ffd9a8'); } }, null, 9.7 * k)
      .to(PU.uAmt, { value: u.particles === 'none' ? 0 : 0.3, duration: 2.5 }, 9.8 * k);
    tl.call(() => score.padSet('air', { gain: 0.012, time: 3 }), null, 7 * k);
    tl.call(() => score.whoosh(2.4, true), null, 7.4 * k);
    await tl;

    // ── inside: the glass clears by itself as we arrive ─────────
    score.pad('room', [110, 164.81, 220, 277.18], { gain: 0.022, cutoff: 900, attack: 4, type: 'triangle' });
    input.onDrag = (dx, dy) => {
      S.panT.x = THREE.MathUtils.clamp(S.panT.x - dx / innerWidth * 0.12, -0.035, 0.035);
      S.panT.y = THREE.MathUtils.clamp(S.panT.y + dy / innerHeight * 0.08, -0.03, 0.03);
    };
    await gsap.to(U.uFrost, { value: 0, duration: reduced ? 1.2 : 2.6, ease: 'sine.inOut' });
    score.motif(VOICE[u.id] || 'bell', { gap: 1.0, gain: VOICE[u.id] === 'box' ? 0.06 : 0.08 });

    // let her simply be there before any words
    await wait(3.2);
    const parts2 = u.message.split('\n\n');
    document.body.classList.add('scrim');
    for (let i = 0; i < parts2.length; i++) {
      await say(parts2[i], { hold: i === parts2.length - 1 ? 4.2 : 3, pos: 'low', cls: 'small' });
    }
    document.body.classList.remove('scrim');

    const p = progress.load();
    if (!p.visited.includes(u.id)) p.visited.push(u.id);
    progress.save(p);

    // she can stay as long as she likes
    await wait(1.2);
    hint('Tap to go back to the multiverse', { bottom: true });
    await new Promise((res) => { input.onTap = () => res(); });
    input.onTap = null; input.onDrag = null;
    unhint();

    // ── back out the way we came ─────────────────────────────
    score.padStop('room', 2);
    score.whoosh(3, false);
    const out = gsap.timeline();
    out.to(U.uFrost, { value: 0.9, duration: 0.9 }, 0)
      .to(U.uInside, { value: 0, duration: 0.3 }, 0.6)
      .to(U.uWin, { value: 0.3, duration: 1.4, ease: 'power2.out' }, 0.6)
      .to(U.uHouse, { value: 0, duration: 0.8 }, 1.6)
      .to(U.uZoom, { value: 0, duration: 2.0, ease: 'power2.out' }, 1.8)
      .to(U.uCloud, { value: 1, duration: 1.2 }, 2.8)
      .to(S, { travel: -0.6, duration: 1.2 }, 2.6)
      .to(E.F.uWash, { value: 1, duration: 0.9, ease: 'power2.in' }, 3.3);
    await out;
    E.updaters.delete(update);
    score.padStop('air', 2);
  }

  // warm-up: upload every home shot to the GPU now, so tapping a planet never stutters
  function preload(u) {
    return loadImage(u.image).then((t) => { E.renderer.initTexture(t); return t; });
  }

  return { play, loadImage, preload, scene, cam };
}
