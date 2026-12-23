import './styles.css';
import gsap from 'gsap';
import { createEngine } from './engine.js';
import { createObservatory } from './chapters/observatory.js';
import { createCosmos } from './chapters/cosmos.js';
import { createHomeUniverse } from './chapters/home.js';
import { createFinale } from './chapters/finale.js';
import { score } from './audio.js';
import { C, enableTilt, progress, wait } from './ui.js';

/*
  IN EVERY UNIVERSE, IT'S YOU
  The director: chapter order, saving her place, the first touch.

  Dev shortcuts (add to the URL):  ?at=gate | observatory | world&id=pandas | finale | letter   &reset
*/

const params = new URLSearchParams(location.search);
if (params.has('fast')) gsap.ticker.lagSmoothing(0); // dev: keep timelines honest on slow test machines
if (params.has('reset')) localStorage.clear();

const E = createEngine(document.getElementById('gl'));
const obs = createObservatory(E);
const cosmos = createCosmos(E, obs);
const home = createHomeUniverse(E);
const finale = createFinale(E, obs);

E.use(cosmos.scene, cosmos.camera);
E.F.uFade.value = 0;
E.start();

/* ── the loader: assemble the universe before she touches anything ── */
const thresholdEl = document.getElementById('threshold');
thresholdEl.classList.add('loading');
let done = 0, total = 0;
const step = () => { done++; thresholdEl.style.setProperty('--p', String(Math.min(1, done / total))); };
const track = (p) => { total++; return Promise.resolve(p).catch(() => {}).finally(step); };
const compileScene = (sc, cam) => (E.renderer.compileAsync ? E.renderer.compileAsync(sc, cam) : Promise.resolve(E.compile(sc, cam)));
const tick = () => new Promise((r) => requestAnimationFrame(() => r()));
const loading = (async () => {
  const jobs = [];
  jobs.push(track(document.fonts ? document.fonts.ready : null));
  // every home shot, decoded and on the GPU
  C.universes.forEach((u) => jobs.push(track(home.preload(u))));
  // the real photo for the album's last page
  if (C.realPhoto) jobs.push(track(new Promise((r) => { const i = new Image(); i.onload = i.onerror = r; i.src = C.realPhoto; }).then(() => {})));
  // every shader, compiled once, now — not mid-flight
  const scenes = [[cosmos.scene, cosmos.camera], [obs.scene, obs.camera], [home.scene, home.cam], ...finale.scenes];
  for (const [sc, cam] of scenes) { jobs.push(track(compileScene(sc, cam))); await tick(); }
  await Promise.all(jobs);
})();
const loadedOrTimeout = Promise.race([loading, wait(25)]);
loadedOrTimeout.then(async () => {
  thresholdEl.style.setProperty('--p', '1');
  await wait(0.9);
  thresholdEl.classList.remove('loading');
});

// the ending arrives once every world that exists has been visited
const openIds = () => obs.worlds.filter((w) => w.userData.open).map((w) => w.userData.u.id);
const allVisited = () => { const ids = openIds(); const v = progress.load().visited; return ids.length > 0 && ids.every((id) => v.includes(id)); };

/* the way home: once every world is visited, the ending can be played again any time */
const goHome = document.getElementById('gohome');
let endingNow = false;
const offerHome = () => goHome.classList.toggle('on', !endingNow && obs.V.active && !obs.V.entering && allVisited());
obs.V.onEntering = () => goHome.classList.remove('on');
async function playEnding() {
  if (endingNow) return;
  endingNow = true;
  goHome.classList.remove('on');
  const p = progress.load(); p.finaleSeen = true; progress.save(p);
  await finale.play();
}
goHome.addEventListener('click', () => { if (obs.V.active && !obs.V.entering) playEnding(); });

/* when she goes into a world */
obs.V.onEnter = async (u) => {
  await home.play(u);
  const p = progress.load();
  p.stage = Math.max(p.stage, 2);
  progress.save(p);
  if (allVisited() && !p.finaleSeen) {
    await obs.arrive({ from: 'world', world: u.id });
    await wait(2);
    await playEnding();
  } else {
    await obs.arrive({ from: 'world', world: u.id });
    offerHome();
  }
};

async function run(at) {
  if (at === 'intro') {
    await cosmos.intro();
    const p = progress.load(); p.stage = Math.max(p.stage, 1); progress.save(p);
    await obs.arrive({ from: 'gate' });
    offerHome();
  } else if (at === 'gate') {
    await cosmos.gateOnly();
    await obs.arrive({ from: 'gate' });
    offerHome();
  } else if (at === 'observatory') {
    E.F.uFade.value = 0;
    gsap.to(E.F.uFade, { value: 1, duration: 3 });
    await obs.arrive({ from: 'gate' });
    offerHome();
  } else if (at === 'ending') {
    // the whole ending again: the worlds fall into line, home, the album, the letter
    E.F.uFade.value = 0;
    gsap.to(E.F.uFade, { value: 1, duration: 3 });
    await obs.arrive({ from: 'gate', quiet: true });
    await playEnding();
  } else if (at === 'world') {
    // dev: ?at=world&id=pandas
    E.F.uFade.value = 1;
    E.F.uWash.value = 1;
    await wait(0.8);
    obs.V.onEnter(C.universes.find((u) => u.id === (params.get('id') || 'humans')));
  } else if (at === 'finale') {
    E.F.uFade.value = 1;
    await obs.arrive({ from: 'gate' });
    E.F.uWash.value = 0;
    await finale.play();
  } else if (at === 'letter') {
    await finale.play({ skipTo: 'letter' });
  }
}

/* ── the first screen ─────────────────────────────────────────── */
const threshold = document.getElementById('threshold');
const seed = document.getElementById('seed');
const resume = threshold.querySelector('.threshold-resume');
const note = threshold.querySelector('.threshold-note');
const saved = progress.load();
if (saved.stage >= 1 && !params.get('at')) { resume.hidden = false; note.hidden = true; }
const sawEveryWorld = (C.universes || []).length > 0 && C.universes.every((u) => (saved.visited || []).includes(u.id));
if (saved.finaleSeen || sawEveryWorld) resume.querySelector('[data-go="ending"]').hidden = false;
if (saved.finaleSeen) resume.querySelector('[data-go="letter"]').hidden = false;

const sound = document.getElementById('sound');
sound.addEventListener('click', () => {
  const on = sound.getAttribute('aria-pressed') !== 'true';
  sound.setAttribute('aria-pressed', String(on));
  sound.setAttribute('aria-label', on ? 'Sound on' : 'Sound off');
  score.setMuted(!on);
});

let begun = false;
async function begin(at) {
  if (begun) return;
  begun = true;
  score.init();
  enableTilt();
  threshold.classList.add('gone');
  setTimeout(() => sound.classList.add('on'), 6000);
  await wait(1.2);
  run(at);
}
seed.addEventListener('click', () => begin(params.get('at') || (saved.stage >= 1 ? 'observatory' : 'intro')));
resume.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.go === 'intro') { const p = progress.load(); p.finaleSeen = false; progress.save(p); }
  begin(b.dataset.go);
});

// keep the page from scrolling or zooming under her fingers
document.addEventListener('touchmove', (e) => { if (!e.target.closest('#letter')) e.preventDefault(); }, { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());

if (C.draft) window.__iu = { E, obs }; // dev handle while drafting
if (C.draft) console.info('%cIn Every Universe — draft mode', 'color:#e8d2a2', '\n?at=gate | observatory | world&id=pandas | finale | letter   &reset');
