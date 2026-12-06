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
const modeStatus = document.getElementById('keyboard-mode-status');
let sensitivity = 1;
export function setCursorSensitivity(value) {
  sensitivity = value;
}

function updateGridGlow() {
  document.documentElement.style.setProperty('--mouse-x', `${x + window.scrollX}px`);
  document.documentElement.style.setProperty('--mouse-y', `${y + window.scrollY}px`);
}

function render() {
  x = Math.max(0, Math.min(document.documentElement.clientWidth - 1, x));
  y = Math.max(0, Math.min(innerHeight - 1, y));
  cursor.style.transform = `translate(${x - 16}px, ${y - 16}px)`;
  updateGridGlow();
  cursor.hidden = false;
  document.documentElement.classList.add('keyboard-pointing');
}

function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  held.clear();
  precision = false;
  cursor.hidden = true;
  document.documentElement.classList.remove('keyboard-pointing');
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
  const scale = distance / (Math.hypot(dx, dy) || 1);
  x += dx * scale;
  y += dy * scale;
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
      stop();
      modeStatus.textContent = enabled ? 'Keysor ON' : 'Keysor OFF';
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
    const target = document.elementFromPoint(x, y)?.closest('button,a[href],input,select,textarea,label,[role="button"],[onclick]');
    if (target && !target.matches(':disabled')) {
      target.focus({preventScroll: true});
      target.click();
    }
  } else {
    held.add(event.code);
    if (!frame) {
      last = performance.now() - 16;
      step(performance.now());
    }
  }
});
document.addEventListener('keyup', event => {
  precision = event.shiftKey;
  held.delete(event.code);
  if (!held.size) { cancelAnimationFrame(frame); frame = 0; }
});
document.addEventListener('pointermove', event => {
  stop();
  x = event.clientX;
  y = event.clientY;
  updateGridGlow();
});
window.addEventListener('scroll', updateGridGlow, { passive: true });
document.addEventListener('pointerdown', stop);
document.addEventListener('focusin', event => { if (editable(event.target)) stop(); });
document.addEventListener('keydown', event => { if (event.key === 'Tab' || event.key === 'Escape') stop(); });
window.addEventListener('blur', stop);
document.addEventListener('visibilitychange', stop);
