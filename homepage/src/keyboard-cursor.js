const directions = {
  KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0],
  KeyQ: [-1, 0], KeyE: [1, 0], KeyR: [0, -1], KeyF: [0, 1],
};
const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
const held = new Set();
const cursor = document.createElement('img');
cursor.src = '/cursor.svg';
cursor.alt = '';
cursor.hidden = true;
cursor.className = 'keyboard-cursor';
document.body.append(cursor);
let x = innerWidth / 2, y = innerHeight / 2;
let frame = 0, last = 0;

const movePixelsPerSecond = 825;
const scrollPixelsPerSecond = 1100;
let precision = false;
let enabled = true;
let sensitivity = 1;
export function setCursorSensitivity(value) {
  sensitivity = value;
}

let pixelMode = false, magnetMode = false;
let nextPixel = 0;
let snapped = null;
let originControl = null;
const controls = 'button,a[href],input,select,textarea,label,[role="button"],[onclick]';

function clearSnap() {
  snapped?.classList.remove('keysor-snapped');
  snapped = null;
}

export function setCursorModes(pixel, magnet) {
  pixelMode = pixel;
  magnetMode = magnet;
  if (!magnet) clearSnap();
}

// Only acquire on release. Keep the last target excluded until the cursor
// leaves its capture area so one-pixel taps can move away from the center.
function snapNearby() {
  if (!magnetMode || cursor.hidden || precision) return;
  let best = null, radius = 22;
  for (const el of document.querySelectorAll(controls)) {
    if (el.matches(':disabled, [aria-disabled="true"]')) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const gap = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
    if (el === snapped) {
      if (gap > 22) clearSnap();
      else if (!gap) return;
      continue;
    }
    if (gap > radius || el === originControl) continue;
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (document.elementFromPoint(cx, cy)?.closest(controls) !== el) continue;
    best = {el, cx, cy};
    radius = gap;
  }
  if (!best) return;
  clearSnap();
  snapped = best.el;
  snapped.classList.add('keysor-snapped');
  x = best.cx;
  y = best.cy;
  render();
}

function updateGridGlow() {
  document.documentElement.style.setProperty('--mouse-x', `${x + window.scrollX}px`);
  document.documentElement.style.setProperty('--mouse-y', `${y + window.scrollY}px`);
}

let hoverTarget;
function updateHover() {
  const hit = cursor.hidden ? null : document.elementFromPoint(x, y);
  if (snapped) snapped.classList.toggle('keysor-snapped', snapped.contains(hit));
  const target = hit?.closest('#hud-container :is(button:enabled, a[href])') ?? null;
  // undefined means physical pointer, null means keyboard over empty space.
  const next = cursor.hidden ? undefined : target;
  if (next === hoverTarget) return;
  hoverTarget = next;
  document.dispatchEvent(new CustomEvent('keysor-hover', {detail: target}));
}

function render() {
  x = Math.max(0, Math.min(document.documentElement.clientWidth - 1, x));
  y = Math.max(0, Math.min(innerHeight - 1, y));
  cursor.style.transform = `translate(${x - 16}px, ${y - 16}px)`;
  updateGridGlow();

  cursor.hidden = false;
  document.documentElement.classList.add('keyboard-pointing');
  updateHover();
}

function stop() {
  clearSnap();
  cancelAnimationFrame(frame);
  frame = 0;
  held.clear();
  precision = false;
  cursor.hidden = true;
  document.documentElement.classList.remove('keyboard-pointing');
  updateHover();
}

function scrollAtPointer(horizontal, amount) {
  for (let el = document.elementFromPoint(x, y); el && el !== document.body; el = el.parentElement) {
    const style = getComputedStyle(el);
    if (!/^(auto|scroll)$/.test(horizontal ? style.overflowX : style.overflowY)) continue;
    const offset = horizontal ? el.scrollLeft : el.scrollTop;
    const limit = horizontal ? el.scrollWidth - el.clientWidth : el.scrollHeight - el.clientHeight;
    if (amount < 0 ? offset > 0 : offset < limit - 1) {
      el.scrollBy({left: horizontal ? amount : 0, top: horizontal ? 0 : amount, behavior: 'instant'});
      return;
    }
  }
  window.scrollBy({left: horizontal ? amount : 0, top: horizontal ? 0 : amount, behavior: 'instant'});
}

function step(now) {
  const elapsedSeconds = Math.min(40, now - last) / 1000;
  const distance = elapsedSeconds * sensitivity * movePixelsPerSecond / (precision ? 4 : 1);
  const scrollDistance = elapsedSeconds * sensitivity * scrollPixelsPerSecond;
  last = now;
  let dx = 0, dy = 0, sx = 0, sy = 0;
  for (const code of held) {
    const [a, b] = directions[code];
    if (movement.has(code)) { dx += a; dy += b; }
    else { sx += a; sy += b; }
  }
  if (pixelMode) {
    if ((dx || dy) && now >= nextPixel) {
      x += dx;
      y += dy;
      nextPixel = now + (precision ? 100 : 32);
    }
  } else {
    const scale = distance / (Math.hypot(dx, dy) || 1);
    x += dx * scale;
    y += dy * scale;
  }
  if (sx || sy) clearSnap();
  render();
  if (sx) scrollAtPointer(true, sx * scrollDistance);
  if (sy) scrollAtPointer(false, sy * scrollDistance);
  frame = requestAnimationFrame(step);
}

function editable(el) {
  return el?.isContentEditable || el?.closest?.('input, textarea, select, [role="textbox"]');
}
document.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing || editable(event.target)) return stop();
  if (event.code === 'CapsLock' && !event.shiftKey && !event.defaultPrevented) {
    if (!event.repeat) {
      enabled = !enabled;
      document.documentElement.classList.toggle('keysor-off', !enabled);
      stop();
    }
    return;
  }
  if (!enabled) return;
  precision = event.shiftKey;
  if (event.key === 'Shift') return;
  if (precision && !movement.has(event.code)) return stop();
  if (event.defaultPrevented || (!(event.code in directions) && event.code !== 'Space')) return;
  if (event.code === 'Space' && cursor.hidden && event.target.closest?.('a,button,[role="button"]')) return;
  event.preventDefault();
  if (event.repeat) return;
  render();
  if (event.code === 'Space') {
    const target = document.elementFromPoint(x, y)?.closest(controls);
    if (target && !target.matches(':disabled')) {
      target.focus({preventScroll: true});
      target.click();
    }
  } else {
    if (!held.size && movement.has(event.code)) {
      originControl = document.elementFromPoint(x, y)?.closest(controls);
    }
    if (pixelMode && movement.has(event.code)) {
      const [dx, dy] = directions[event.code];
      x += dx;
      y += dy;
      nextPixel = performance.now() + 240;
      render();
    }
    held.add(event.code);
    if (!frame) {
      last = performance.now() - 16;
      step(performance.now());
    }
  }
});
document.addEventListener('keyup', event => {
  precision = event.shiftKey;
  const released = held.delete(event.code);
  if (released && movement.has(event.code) && !held.size) snapNearby();
  if (!held.size) { cancelAnimationFrame(frame); frame = 0; }
});
document.addEventListener('pointermove', event => {
  stop();
  x = event.clientX;
  y = event.clientY;
  updateGridGlow();
}, { capture: true, passive: true });
window.addEventListener('scroll', () => {
  updateGridGlow();
  if (!cursor.hidden) updateHover();
}, { passive: true });
window.addEventListener('resize', updateHover);
document.addEventListener('pointerdown', stop);
document.addEventListener('focusin', event => { if (editable(event.target)) stop(); });
document.addEventListener('keydown', event => { if (event.key === 'Tab' || event.key === 'Escape') stop(); });
window.addEventListener('blur', stop);
document.addEventListener('visibilitychange', stop);
