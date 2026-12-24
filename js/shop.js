/* Карточки, корзина и полёт товара. */
import { $, $$, el, gsap, ScrollTrigger, Counter, money, store, plural, say, canHover, calm, toast } from './util.js';
import { PRODUCTS } from './data.js';
import { CONFIG } from './config.js';

const known = new Set(PRODUCTS.map(p => p.id));
export const cart = new Map(Object.entries(store.get('cart', {})).filter(([k, n]) => known.has(k) && Number.isInteger(n) && n > 0 && n < 100));
export const units = () => [...cart.values()].reduce((a, b) => a + b, 0);
export const total = () => units() * CONFIG.PRICE;
const src = id => `assets/img/${id}.webp`;
const counters = {}; let price;

function sync(animate = true) {
  const n = units(); store.set('cart', Object.fromEntries(cart));
  document.documentElement.classList.toggle('has-cart', n > 0);
  $('.cart__n').textContent = `${n} ${plural(n, 'фигурка', 'фигурки', 'фигурок')}`;
  price.set(total(), animate);
  for (const p of PRODUCTS) { const q = cart.get(p.id) || 0; if (counters[p.id].value !== q) counters[p.id].set(q, animate); $(`#card-${p.id} [data-d="-1"]`).disabled = !q; }
}
/* последние три вида товара в корзине */
function pics() { const box = $('.cart__pics'); box.innerHTML = ''; for (const id of [...cart.keys()].slice(-3)) { const d = el('span', 'cart__pic'); d.style.backgroundImage = `url(${src(id)})`; box.append(d); } }

function fly(id, back) {
  const img = $(`#card-${id} .card__front img`), a = img.parentElement.getBoundingClientRect();
  const box = $('.cart').getBoundingClientRect(), had = document.documentElement.classList.contains('has-cart');
  const cx = had ? box.left + 38 : box.left + 38, cy = innerHeight - (innerWidth <= 820 ? 50 : 78), S = 48;
  const f = el('img', 'flyer'); f.src = img.src; f.alt = ''; f.style.width = `${a.width}px`; f.style.height = `${a.height}px`; document.body.append(f);
  const card = { x: a.left, y: a.top, scale: 1, rotation: 0, borderRadius: 26 };
  const spot = { x: cx - a.width / 2, y: cy - a.height / 2, scale: S / a.width, rotation: -200, borderRadius: a.width / 2 };
  const [from, to] = back ? [spot, card] : [card, spot];
  gsap.set(f, from);
  const tl = gsap.timeline({ onComplete() { f.remove(); } });
  if (back) return tl.to(f, { ...to, duration: .6, ease: 'power3.inOut' }).to(f, { opacity: 0, duration: .2 }, .42);
  // подскок над карточкой, потом дуга в корзину
  tl.to(f, { x: to.x, duration: .85, ease: 'power1.in' }, 0)
    .to(f, { keyframes: [{ y: Math.min(from.y - 90, to.y - 160), duration: .34, ease: 'power2.out' }, { y: to.y, duration: .51, ease: 'power2.in' }] }, 0)
    .to(f, { scale: to.scale, rotation: to.rotation, borderRadius: to.borderRadius, duration: .85, ease: 'power2.in' }, 0);
  return tl;
}

export function change(id, d) {
  const was = cart.get(id) || 0, q = Math.min(99, Math.max(0, was + d)); if (q === was) return;
  const name = PRODUCTS.find(p => p.id === id).name;
  if (d < 0) { q ? cart.set(id, q) : cart.delete(id); if (units()) fly(id, true); pics(); sync(); say(`${name}: убрано. Итого ${money(total())}`); return; }
  cart.delete(id); cart.set(id, q); store.set('cart', Object.fromEntries(cart));
  counters[id].set(q); $(`#card-${id} [data-d="-1"]`).disabled = false;
  const first = units() === 1; if (first) { price.set(0, false); document.documentElement.classList.add('has-cart'); $('.cart__n').textContent = '0 фигурок'; }
  fly(id).then(() => {
    if (!cart.size) return; pics(); sync(); if (calm) return;
    gsap.fromTo('.cart', { scaleX: 1, scaleY: 1 }, { keyframes: [{ scaleX: 1.09, scaleY: .84, duration: .1 }, { scaleX: 1, scaleY: 1, duration: .7, ease: 'elastic.out(1,.4)' }], clearProps: 'transform' });
  });
  say(`${name}: в корзине. Итого ${money(total())}`);
}
export function empty() { cart.clear(); pics(); sync(false); }

function tilt(b) {
  b.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const r = b.parentElement.getBoundingClientRect(), t = b.getBoundingClientRect(); b.classList.add('is-tilt'); b.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - .5) * 18}deg`); b.style.setProperty('--rx', `${-((e.clientY - t.top) / t.height - .5) * 14}deg`); });
  b.addEventListener('pointerleave', () => { b.classList.remove('is-tilt'); b.style.setProperty('--ry', '0deg'); b.style.setProperty('--rx', '0deg'); });
}

export function initShop() {
  const grid = $('.shop__grid');
  for (const p of PRODUCTS) {
    const c = el('article', 'card', `
      <h3 class="card__name">${p.name}</h3>
      <p class="card__short">${p.short}</p>
      <div class="card__row"><span class="card__price">${money(CONFIG.PRICE)}</span>
        <div class="step"><button type="button" data-d="-1" aria-label="Убрать: ${p.name}" disabled></button><span class="step__n"></span><button type="button" data-d="1" aria-label="Добавить: ${p.name}"></button></div></div>
      <button class="card__flip" type="button" aria-pressed="false" aria-label="${p.name}: подробнее">
        <span class="card__side card__front"><img src="${src(p.id)}" width="720" height="900" loading="lazy" alt="" draggable="false"></span>
        <span class="card__side card__back"><strong>${p.name}</strong><span>${p.more}</span>
          <span class="card__specs"><span>Высота<b>${p.size}</b></span><span>Материал<b>${p.stuff}</b></span></span></span>
      </button>`);
    c.id = `card-${p.id}`; grid.append(c); counters[p.id] = new Counter($('.step__n', c));
    for (const b of $$('.step button', c)) b.addEventListener('click', () => change(p.id, +b.dataset.d));
    const f = $('.card__flip', c), backSide = $('.card__back', c); backSide.setAttribute('aria-hidden', 'true');
    f.addEventListener('click', () => { const on = f.getAttribute('aria-pressed') !== 'true'; f.classList.remove('is-tilt'); f.setAttribute('aria-pressed', on); f.setAttribute('aria-label', on ? `${p.name}. ${p.more} Высота ${p.size}, ${p.stuff}` : `${p.name}: подробнее`); });
    if (canHover && !calm) tilt(f);
  }
  price = new Counter($('.cart__price'), '$'); pics(); sync(false);

  // карточки раздаются, как из колоды
  if (!calm) {
    const cards = $$('.card'); gsap.set(cards, { opacity: 0 });
    ScrollTrigger.batch(cards, { start: 'top 94%', once: true, onEnter: b => b.forEach((c, i) => {
      const r = c.getBoundingClientRect(), dx = innerWidth / 2 - (r.left + r.width / 2);
      gsap.fromTo(c, { opacity: 0, x: dx * .8, y: 260, rotation: dx > 0 ? -16 : 16, scale: .7 }, { opacity: 1, x: 0, y: 0, rotation: 0, scale: 1, duration: 1.1, delay: i * .09, ease: 'back.out(1.25)', clearProps: 'all' });
    }) });
  }
}
