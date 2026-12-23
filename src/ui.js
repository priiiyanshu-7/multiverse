/* Words on screen, and the hands that touch it. */

export const C = window.UNIVERSE || {};
export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
export const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));

const stage = document.getElementById('stage');
const hintEl = document.getElementById('hint');
const plate = document.getElementById('plate');

// Hide [[blanks]] unless in draft mode.
export function clean(text) {
  if (!text) return '';
  return C.draft ? text : text.replace(/\[\[[^\]]*\]\]/g, '').trim();
}

/* Build a line whose words resolve out of blur one after another. */
function build(text, cls) {
  const el = document.createElement('div');
  el.className = 'line ' + (cls || '');
  let i = 0;
  text.split('\n').forEach((row, r, rows) => {
    if (row.trim() === '') { const g = document.createElement('span'); g.className = 'gap'; el.appendChild(g); return; }
    row.split(' ').forEach((word, j, words) => {
      const w = document.createElement('span');
      w.className = 'w';
      w.textContent = word;
      w.style.transitionDelay = `${i * 0.11}s`;
      el.appendChild(w);
      if (j < words.length - 1) el.appendChild(document.createTextNode(' '));
      i++;
    });
    if (r < rows.length - 1 && rows[r + 1].trim() !== '') el.appendChild(document.createElement('br'));
  });
  el.dataset.words = i;
  return el;
}

/* say(text, { hold, pos }) — appear, stay, dissolve. */
export async function say(text, { hold, pos = '', cls = '', keep = false } = {}) {
  text = clean(text);
  if (!text) return null;
  stage.className = pos;
  const el = build(text, cls);
  stage.appendChild(el);
  void el.offsetWidth;
  el.classList.add('on');
  const words = +el.dataset.words;
  const read = hold ?? Math.max(2.6, 1.2 + words * 0.36);
  await wait(read + words * 0.11);
  if (keep) return el;
  await unsay(el);
  return null;
}

export async function unsay(el) {
  if (!el) return;
  el.querySelectorAll('.w').forEach((w, i) => (w.style.transitionDelay = `${i * 0.03}s`));
  el.classList.remove('on');
  el.classList.add('off');
  await wait(1.4);
  el.remove();
}

export function clearStage() { stage.querySelectorAll('.line').forEach((l) => unsay(l)); }

let hintTimer;
export function hint(text, { bottom = false, after = 0 } = {}) {
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => {
    hintEl.textContent = text;
    hintEl.classList.toggle('bottom', bottom);
    hintEl.classList.add('on');
  }, after * 1000);
}
export function unhint() { clearTimeout(hintTimer); hintEl.classList.remove('on'); }

export function showPlate(u, act, live = false) {
  plate.querySelector('.plate-num').textContent = u.number === '∞' ? 'Earth ∞' : `Earth ${u.number}`;
  plate.querySelector('.plate-name').textContent = u.name;
  plate.querySelector('.plate-being').textContent = u.being || '';
  const a = plate.querySelector('.plate-act');
  a.textContent = act || '';
  a.classList.toggle('live', live);
  plate.classList.add('on');
}
export function hidePlate() { plate.classList.remove('on'); }

/* ── Input: one model for mouse, touch and pen ─────────────────────── */
export const input = {
  down: false, x: 0, y: 0, nx: 0, ny: 0, // nx/ny in -1..1
  vx: 0, vy: 0,
  downAt: 0, moved: 0,
  tilt: { x: 0, y: 0 },
  onTap: null, onDown: null, onUp: null, onDrag: null,
};

function setXY(e) {
  input.x = e.clientX; input.y = e.clientY;
  input.nx = (e.clientX / innerWidth) * 2 - 1;
  input.ny = -((e.clientY / innerHeight) * 2 - 1);
}
addEventListener('pointerdown', (e) => {
  if (e.target.closest('button, #letter')) return;
  input.down = true; input.downAt = performance.now(); input.moved = 0;
  setXY(e); input.lx = e.clientX; input.ly = e.clientY;
  input.onDown && input.onDown(e);
});
addEventListener('pointermove', (e) => {
  setXY(e);
  if (!input.down) return;
  const dx = e.clientX - input.lx, dy = e.clientY - input.ly;
  input.lx = e.clientX; input.ly = e.clientY;
  input.moved += Math.abs(dx) + Math.abs(dy);
  input.onDrag && input.onDrag(dx, dy, e);
});
const up = (e) => {
  if (!input.down) return;
  input.down = false;
  const dt = performance.now() - input.downAt;
  input.onUp && input.onUp(e);
  if (dt < 450 && input.moved < 12) input.onTap && input.onTap(e);
};
addEventListener('pointerup', up);
addEventListener('pointercancel', up);
addEventListener('contextmenu', (e) => e.preventDefault());

/* gentle parallax from the phone itself */
export async function enableTilt() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
      const r = await DeviceOrientationEvent.requestPermission();
      if (r !== 'granted') return;
    }
  } catch { return; }
  let base = null;
  addEventListener('deviceorientation', (e) => {
    if (e.beta == null) return;
    if (!base) base = { b: e.beta, g: e.gamma };
    const tx = Math.max(-1, Math.min(1, (e.gamma - base.g) / 25));
    const ty = Math.max(-1, Math.min(1, (e.beta - base.b) / 25));
    input.tilt.x += (tx - input.tilt.x) * 0.1;
    input.tilt.y += (ty - input.tilt.y) * 0.1;
    // slowly re-centre so the resting pose is always "straight ahead"
    base.b += (e.beta - base.b) * 0.004; base.g += (e.gamma - base.g) * 0.004;
  });
}

/* progress that survives closing the tab */
const KEY = 'every-universe-v1';
export const progress = {
  load() { try { return JSON.parse(localStorage.getItem(KEY)) || { visited: [], stage: 0 }; } catch { return { visited: [], stage: 0 }; } },
  save(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} },
  clear() { try { localStorage.removeItem(KEY); } catch {} },
};

/* a true fresh start: forget every world, reload into the first screen */
export function startOver() {
  progress.clear();
  location.replace(location.pathname);
}
