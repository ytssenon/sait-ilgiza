/* Тёмная тема растекается от луны живой волной с неровным краем. */
import { $, calm, store, gsap } from './util.js';
const root = document.documentElement, btn = $('.theme');
let busy = false, over = false;

const dark = () => root.dataset.theme === 'dark';
/* В покое: луна днём, солнце ночью. Под мышью значок меняется на противоположный. */
const icon = () => btn.classList.toggle('is-sun', dark() !== over);

function blob(cx, cy, r, phase, wob) {
  const n = 72, p = [];
  for (let i = 0; i < n; i++) {
    const a = i / n * Math.PI * 2;
    const k = 1 + wob * (Math.sin(a * 5 + phase) * .5 + Math.sin(a * 9 - phase * 1.7) * .3 + Math.sin(a * 3 + phase * .6) * .4);
    p.push(`${(cx + Math.cos(a) * r * k).toFixed(1)}px ${(cy + Math.sin(a) * r * k).toFixed(1)}px`);
  }
  return `polygon(${p.join(',')})`;
}

function apply(next) {
  root.dataset.theme = next; try { localStorage.setItem('theme', next); } catch { /* приватный режим */ }
  $('meta[name=theme-color]').content = next === 'dark' ? '#000000' : '#ffffff';
  btn.setAttribute('aria-label', next === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему');
  over = false; icon();
}

async function toggle() {
  if (busy) return;
  const next = dark() ? 'light' : 'dark';
  if (!document.startViewTransition || calm) return apply(next);
  busy = true;
  const r = btn.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const R = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) * 1.22;
  root.classList.add('is-waving');
  try {
    const vt = document.startViewTransition(() => apply(next)); await vt.ready;
    const N = 14, frames = [];
    for (let i = 0; i <= N; i++) { const t = i / N, e = t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2; frames.push(blob(cx, cy, 4 + R * e, t * 7, .13 * Math.sin(Math.PI * Math.min(1, t * 1.05)))); }
    root.animate({ clipPath: frames }, { duration: 1250, easing: 'linear', pseudoElement: '::view-transition-new(root)', fill: 'forwards' });
    await vt.finished;
  } catch { if ((next === 'dark') !== dark()) apply(next); }
  root.classList.remove('is-waving'); busy = false;
  gsap.fromTo(btn, { scale: .8 }, { scale: 1, duration: .7, ease: 'elastic.out(1,.4)' });
}

export function initTheme() {
  apply(root.dataset.theme === 'dark' ? 'dark' : 'light');
  btn.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') { over = true; icon(); } });
  btn.addEventListener('pointerleave', () => { over = false; icon(); });
  btn.addEventListener('click', toggle);
}
