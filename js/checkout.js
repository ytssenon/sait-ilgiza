/* Корзина -> веер -> колода -> экран заказа. Касса ненастоящая: ничего не отправляется и не хранится. */
import { $, $$, el, gsap, Counter, money, lock, shake, wait, calm, toast, plural } from './util.js';
import { PRODUCTS } from './data.js';
import { CONFIG } from './config.js';
import { cart, units, total, empty } from './shop.js';
import { addScreen, go, home } from './pages.js';

const scr = $('.checkout'), bg = $('.checkout__bg'), deck = $('.deck'), form = $('.pay'), done = $('.done'), closeB = $('.checkout__close'), goB = $('.pay__go'), err = $('.pay__err');
const F = n => $(`[data-f="${n}"]`, form); const byId = id => PRODUCTS.find(p => p.id === id);
let sum, cards = [], shuffling = false, paying = false, way = 'card';

/* положение карты в колоде: i = 0 сверху */
const inDeck = i => ({ x: i * 3.5, y: -i * 3.5, rotation: i ? ((i * 37) % 11 - 5) * .9 : 0, scale: 1, opacity: 1 });

function build() {
  deck.innerHTML = ''; cards = [];
  const ids = []; for (const [id, n] of cart) for (let i = 0; i < n; i++) ids.push(id);
  // все виды попадают в колоду, даже если штук больше двенадцати
  const pick = [...cart.keys()]; const left = [...ids]; pick.forEach(id => left.splice(left.indexOf(id), 1)); pick.push(...left); pick.splice(12);
  pick.forEach((id, i) => { const c = el('span', 'deck__card', `<img src="assets/img/${id}.webp" alt="">`); c.style.zIndex = 50 - i; deck.append(c); cards.push(c); });
  const list = $('.order'); list.innerHTML = '';
  for (const [id, n] of cart) list.append(el('li', '', `<img src="assets/img/${id}.webp" alt=""><b>${byId(id).name}</b><span>${n} × ${money(CONFIG.PRICE)}</span><strong>${money(n * CONFIG.PRICE)}</strong>`));
  F('fruit').max = Math.max(20, Math.ceil(total() / 5) + 6);
}

async function open() {
  build(); resetForm(); form.hidden = false; done.hidden = true; $('.deck__hint').hidden = cards.length < 2;
  const c = $('.cart').getBoundingClientRect(), ox = c.left + 60, oy = c.top + c.height / 2;
  scr.hidden = false; scr.classList.add('is-moving'); scr.scrollTop = 0; lock('checkout', true);
  gsap.to('.cart', { scale: .7, opacity: 0, duration: .3 });
  const d = deck.getBoundingClientRect(), dx = d.left + d.width / 2, dy = d.top + d.height / 2, n = cards.length;
  const bits = [$('.deck__hint'), closeB, ...form.children].filter(x => !x.hidden);
  gsap.set(bits, { opacity: 0, y: 40 }); gsap.set(bg, { clipPath: `circle(0px at ${ox}px ${oy}px)` });
  const R = Math.hypot(innerWidth, scr.scrollHeight) + 60, spread = Math.min(innerWidth * .8, 170 * n);
  const cx = innerWidth / 2 - dx, cy = innerHeight * .46 - dy, k = innerWidth < 820 ? .95 : .82;
  const tl = gsap.timeline();
  cards.forEach((card, i) => {
    const t = n > 1 ? i / (n - 1) - .5 : 0;
    gsap.set(card, { x: ox - dx, y: oy - dy, scale: .14, rotation: -90, opacity: 1 });
    tl.to(card, { x: cx + t * spread, y: cy + Math.abs(t) ** 2 * 170, rotation: t * 42, scale: k, duration: .85, ease: 'back.out(1.25)' }, i * .055);
  });
  tl.addLabel('gather', '+=.22')
    .to(cards, { x: cx, y: cy, rotation: i => (i % 2 ? 1 : -1) * 4, scale: k, duration: .45, stagger: { each: .025, from: 'edges' }, ease: 'power3.inOut' }, 'gather')
    .to(cards, { x: i => cx + (i % 2 ? 120 : -120) * k, rotation: i => (i % 2 ? 9 : -9), duration: .26, ease: 'power2.out' })
    .to(cards, { x: cx, rotation: 0, duration: .3, stagger: .022, ease: 'power2.in' })
    .addLabel('land')
    .to(bg, { clipPath: `circle(${R}px at ${ox}px ${oy}px)`, duration: 1.05, ease: 'power3.inOut' }, 'land-=.25')
    .to(cards, { x: i => inDeck(i).x, y: i => inDeck(i).y, rotation: i => inDeck(i).rotation, scale: 1, duration: .9, stagger: .018, ease: 'back.out(1.15)' }, 'land')
    .to(bits, { opacity: 1, y: 0, duration: .8, stagger: .05, ease: 'expo.out', clearProps: 'all' }, 'land+=.5')
    .add(() => sum.set(total()), 'land+=.8');
  await tl;
  gsap.set(bg, { clearProps: 'clipPath' }); scr.classList.remove('is-moving'); $('#t-buy').focus({ preventScroll: true });
}

async function close() {
  scr.classList.add('is-moving'); scr.scrollTop = 0; const has = units() > 0;
  gsap.set('.cart', { clearProps: 'all' }); await wait(20);
  const c = $('.cart').getBoundingClientRect(), d = deck.getBoundingClientRect();
  const ox = has ? c.left + 60 : innerWidth / 2, oy = has ? c.top + c.height / 2 : innerHeight / 2, R = Math.hypot(innerWidth, innerHeight) + 60;
  const tl = gsap.timeline();
  tl.to([form, done, closeB, $('.deck__hint')], { opacity: 0, duration: .25 }, 0);
  if (has) tl.to(cards, { x: ox - d.left - d.width / 2, y: oy - d.top - d.height / 2, scale: .14, rotation: -120, duration: .7, stagger: .02, ease: 'power3.in' }, .05);
  tl.fromTo(bg, { clipPath: `circle(${R}px at ${ox}px ${oy}px)` }, { clipPath: `circle(0px at ${ox}px ${oy}px)`, duration: .85, ease: 'power3.inOut' }, .2);
  await tl;
  scr.hidden = true; scr.classList.remove('is-moving'); lock('checkout', false); resetForm();
  gsap.set([form, done, closeB, bg, $('.deck__hint')], { clearProps: 'all' });
  if (has) gsap.fromTo('.cart', { scale: 1.12 }, { scale: 1, duration: .7, ease: 'elastic.out(1,.4)', clearProps: 'all' });
}

/* верхняя карта уходит под низ */
async function shuffle() {
  if (shuffling || cards.length < 2 || paying || scr.classList.contains('is-moving')) return; shuffling = true;
  const top = cards.shift();
  await gsap.to(top, { x: 210, y: -40, rotation: 16, duration: .32, ease: 'power2.out' });
  cards.push(top); cards.forEach((c, i) => { c.style.zIndex = 50 - i; gsap.to(c, { ...inDeck(i), duration: .55, ease: 'back.out(1.5)' }); });
  setTimeout(() => { shuffling = false; }, 260);
}

/* ---------- форма ---------- */
function resetForm() {
  form.reset(); way = 'card'; err.textContent = ''; goB.classList.remove('is-busy', 'is-ok'); paying = false; sum.set(0, false);
  $$('.panel', form).forEach(p => { p.hidden = p.dataset.way !== 'card'; }); $$('.is-bad', form).forEach(n => n.classList.remove('is-bad')); $('.plastic').classList.remove('is-back'); fruit(); plastic();
}
const digits = s => s.replace(/\D/g, '');
function plastic() {
  const n = digits(F('num').value).padEnd(16, '•'); $('.plastic__num').textContent = n.match(/.{4}/g).join(' ');
  $('.plastic__exp').textContent = F('exp').value || 'ММ/ГГ'; $('.plastic__name').textContent = F('name').value.toUpperCase() || 'ИМЯ НА КАРТЕ'; $('.plastic__cvv').textContent = F('cvv').value || '•••';
}
function fruit() { const f = F('fruit'); $('.fruit__n').textContent = f.value; f.style.setProperty('--p', `${f.value / f.max * 100}%`); }
const MASK = {
  num: v => digits(v).slice(0, 16).replace(/(.{4})(?=.)/g, '$1 '),
  exp: v => { const d = digits(v).slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; },
  cvv: v => digits(v).slice(0, 3), name: v => v,
  tel: v => { let d = digits(v); if (!d) return ''; if (/^[78]/.test(d)) d = d.slice(1); d = d.slice(0, 10); return `+7 ${d.slice(0, 3)}${d.length > 3 ? ` ${d.slice(3, 6)}` : ''}${d.length > 6 ? `-${d.slice(6, 8)}` : ''}${d.length > 8 ? `-${d.slice(8)}` : ''}`.trim(); },
};
function validate() {
  if (way === 'card') {
    if (digits(F('num').value).length < 16) return ['num', 'В номере карты должно быть 16 цифр'];
    if (!/^(0[1-9]|1[0-2])\/\d\d$/.test(F('exp').value)) return ['exp', 'Срок пишется так: 08/29'];
    if (F('cvv').value.length < 3) return ['cvv', 'Код с оборота состоит из трёх цифр'];
    if (!F('name').value.trim()) return ['name', 'Напиши имя на карте'];
  }
  if (way === 'sbp' && digits(F('tel').value).length < 11) return ['tel', 'Напиши номер целиком: +7 и десять цифр'];
  if (way === 'fruit') { const need = total() / 5, have = +F('fruit').value; if (have !== need) return ['fruit', have < need ? `Не хватает: нужно ${need} ${plural(need, 'банан', 'банана', 'бананов')}` : `Слишком щедро: хватит ${need}`]; }
  return null;
}

function confetti() {
  if (calm) return; const r = goB.getBoundingClientRect(), col = ['#6b12e0', '#d90d28', '#000', '#cfa8ff'];
  for (let i = 0; i < 54; i++) {
    const b = el('i', 'bit'); b.style.background = col[i % 4]; if (i % 3 === 0) b.style.borderRadius = '50%'; document.body.append(b);
    const a = -Math.PI / 2 + (Math.random() - .5) * 2.3, v = 240 + Math.random() * 420;
    gsap.set(b, { x: r.left + r.width / 2, y: r.top + r.height / 2, scale: .4 + Math.random() });
    gsap.timeline({ onComplete: () => b.remove() }).to(b, { x: `+=${Math.cos(a) * v}`, duration: 1.9, ease: 'power2.out', rotation: Math.random() * 900 - 450 }, 0)
      .to(b, { keyframes: [{ y: `+=${Math.sin(a) * v}`, duration: .7, ease: 'power2.out' }, { y: innerHeight + 60, duration: 1.2, ease: 'power2.in' }] }, 0);
  }
}

async function pay(e) {
  e.preventDefault(); if (paying) return; const bad = validate();
  if (bad) { err.textContent = bad[1]; const f = F(bad[0]); f.closest('.field').classList.add('is-bad'); shake($(`.panel[data-way=${way}]`)); f.focus(); return; }
  paying = true; err.textContent = ''; goB.classList.add('is-busy'); await wait(1500);
  goB.classList.add('is-ok'); confetti(); await wait(850);
  if (scr.hidden || !paying) return;
  const n = units(), t = total(), narrow = innerWidth <= 820;
  scr.scrollTo({ top: 0, behavior: 'smooth' });
  $('.deck__hint').hidden = true;
  await Promise.all([
    gsap.to(form, { opacity: 0, y: -40, duration: .4 }),
    gsap.to(cards, { y: -innerHeight, rotation: i => (i % 2 ? 24 : -24), duration: .8, stagger: .05, ease: 'back.in(1.3)' }),
  ]);
  if (scr.hidden || !paying) return;
  resetForm(); empty(); form.hidden = true; gsap.set(form, { clearProps: 'all' });
  $('.lead', done).textContent = `${n} ${plural(n, 'фигурка', 'фигурки', 'фигурок')} на ${money(t)}. Это была демо-касса: деньги не списаны, данные оплаты уже стёрты.`;
  done.hidden = false;
  const last = cards.slice(0, 1); gsap.set(cards.slice(1), { display: 'none' });
  gsap.fromTo(last, { y: -innerHeight, rotation: -30, x: 0 }, { y: 0, rotation: -5, duration: 1.1, ease: 'bounce.out' });
  gsap.from([...done.children], { opacity: 0, y: narrow ? 30 : 60, duration: .8, stagger: .1, ease: 'expo.out' });
  $('h2', done).focus({ preventScroll: true });
}

export function initCheckout() {
  sum = new Counter($('.order__total b'), '$');
  addScreen('zakaz', { open, close, can: () => units() > 0 });
  $('.cart__buy').addEventListener('click', () => units() ? go('zakaz') : toast('Корзина пока пустая'));
  closeB.addEventListener('click', home); $('.btn', done).addEventListener('click', home); deck.addEventListener('click', shuffle); form.addEventListener('submit', pay);
  form.addEventListener('input', e => {
    const f = e.target; f.closest('.field')?.classList.remove('is-bad'); err.textContent = '';
    if (MASK[f.dataset.f]) { const v = MASK[f.dataset.f](f.value); if (v !== f.value) f.value = v; }
    if (f.dataset.f === 'fruit') fruit(); plastic();
  });
  form.addEventListener('change', e => {
    if (e.target.name !== 'way') return; way = e.target.value; err.textContent = '';
    for (const p of $$('.panel', form)) { p.hidden = p.dataset.way !== way; if (!p.hidden) gsap.from([...p.children], { opacity: 0, y: 26, duration: .55, stagger: .06, ease: 'expo.out', clearProps: 'all' }); }
  });
  F('cvv').addEventListener('focus', () => $('.plastic').classList.add('is-back')); F('cvv').addEventListener('blur', () => $('.plastic').classList.remove('is-back'));
  for (const b of $$('[data-fill]', form)) b.addEventListener('click', () => {
    const v = b.dataset.fill === 'card' ? { num: '4242 4242 4242 4242', exp: '08/29', cvv: '123', name: 'ILGIZ' } : { tel: '+7 000 000-00-00' };
    for (const k in v) F(k).value = v[k]; $$('.is-bad', form).forEach(n => n.classList.remove('is-bad')); err.textContent = ''; plastic(); gsap.fromTo('.plastic', { scale: .94 }, { scale: 1, duration: .6, ease: 'elastic.out(1,.5)' });
  });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !scr.hidden && !paying && !scr.classList.contains('is-moving')) home(); });
}
