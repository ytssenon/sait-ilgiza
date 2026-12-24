export const gsap = window.gsap;
export const ScrollTrigger = window.ScrollTrigger;
gsap.registerPlugin(ScrollTrigger);

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const canHover = matchMedia('(hover: hover) and (pointer: fine)').matches;
export const wait = ms => new Promise(r => setTimeout(r, calm ? 0 : ms));
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const money = n => `${n}$`;
if (calm) gsap.globalTimeline.timeScale(40);

export const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* приватный режим */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* приватный режим */ } },
};

export const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

/* «шт.» не склоняется, а вот фигурки ещё как */
export const plural = (n, one, few, many) => {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? one : a > 1 && a < 5 && (b < 12 || b > 14) ? few : many;
};

/* Пока открыто окно, остальная страница не прокручивается и не ловит фокус. */
const layers = new Set();
export function lock(name, on) {
  on ? layers.add(name) : layers.delete(name);
  document.documentElement.classList.toggle('is-locked', layers.size > 0);
  const page = layers.size > 0;
  for (const s of ['#home', '.top', '.cart']) $(s).inert = page;
  document.dispatchEvent(new CustomEvent('layers', { detail: layers.size }));
}

export function say(text) { $('#say').textContent = text; }

let toastT;
export function toast(text) {
  const t = $('.toast'); t.textContent = text; t.classList.add('is-on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('is-on'), 4200);
}

export function shake(node) { gsap.fromTo(node, { x: 0 }, { keyframes: { x: [0, -9, 8, -6, 4, 0] }, duration: .45, ease: 'none' }); }

/* Счётчик-барабан: каждая цифра прокручивается, число чуть подрастает. */
export class Counter {
  constructor(node, suffix = '') {
    this.node = node; this.value = 0; this.cols = [];
    node.classList.add('count');
    this.reels = el('span', 'count__reels'); this.reels.setAttribute('aria-hidden', 'true');
    this.sr = el('span', 'sr'); this.suffix = suffix;
    node.append(this.reels, this.sr);
    if (suffix) this.reels.append(el('span', 'count__suf', suffix));
    this.set(0, false);
  }
  set(n, animate = true) {
    const up = n > this.value; const digits = String(n).split('');
    while (this.cols.length < digits.length) {
      const c = el('span', 'count__col', `<i>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(d => `<b>${d}</b>`).join('')}</i>`);
      this.reels.prepend(c); this.cols.unshift(c);
      if (animate) gsap.from(c, { width: 0, opacity: 0, duration: .35 });
    }
    while (this.cols.length > digits.length) this.cols.shift().remove();
    digits.forEach((d, i) => gsap.to(this.cols[i].firstChild, { yPercent: -10 * d, duration: animate ? .7 : 0, delay: animate ? (digits.length - 1 - i) * .05 : 0, ease: 'back.out(1.5)', overwrite: true }));
    if (animate && n !== this.value) {
      gsap.killTweensOf(this.reels);
      gsap.fromTo(this.reels, { scale: 1 }, { keyframes: [{ scale: up ? 1.32 : .84, duration: .16, ease: 'power2.out' }, { scale: 1, duration: .55, ease: 'elastic.out(1,.45)' }] });
    }
    this.value = n; this.sr.textContent = n + this.suffix;
  }
}

/* Заливка кнопок растекается из точки, где вошла мышь. */
document.addEventListener('pointerover', e => {
  const b = e.target.closest?.('.btn'); if (!b || b.contains(e.relatedTarget)) return;
  const r = b.getBoundingClientRect(); b.style.setProperty('--mx', `${e.clientX - r.left}px`); b.style.setProperty('--my', `${e.clientY - r.top}px`);
});
