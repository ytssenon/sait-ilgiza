/* Поиск: разделы, товары, готовые ответы и действия. Понимает забытую раскладку. */
import { $, el, gsap } from './util.js';
import { PRODUCTS, FAQ, SERVICES } from './data.js';
import { go } from './pages.js';
import { CONFIG } from './config.js';

const box = $('.search'), q = $('#q'), ghost = $('.search__ghost'), found = $('.search__found'), clear = $('.search__clear');
const norm = s => s.toLowerCase().replaceAll('ё', 'е').trim();
const EN = "`qwertyuiop[]asdfghjkl;'zxcvbnm,.", RU = 'ёйцукенгшщзхъфывапролджэячсмитьбю';
const swap = s => [...s.toLowerCase()].map(c => { const i = EN.indexOf(c); return i < 0 ? c : RU[i]; }).join('');
const toShop = id => { const n = $(`#card-${id}`); n.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => gsap.fromTo($('.card__flip', n), { '--s': 1 }, { keyframes: [{ '--s': 1.12, duration: .3 }, { '--s': 1, duration: .5 }], clearProps: '--s' }), 700); };

const INDEX = [
  { t: 'О наших услугах', s: '3D-модели, сайты, анимация, фирменный стиль', k: 'услуги сервис работа заказать что делаете', c: 'var(--violet)', run: () => go('uslugi') },
  { t: 'Контакты', s: 'Почта, телефон и форма письма', k: 'связь написать адрес телеграм email', c: 'var(--red)', run: () => go('kontakty') },
  { t: 'Ильгиз', s: 'Кто это сделал и из чего собран сайт', k: 'автор обо мне кто сделал blender', c: '#000', run: () => go('ilgiz') },
  { t: 'Магазин фигурок', s: `Восемь фигурок, каждая по ${CONFIG.PRICE}$`, k: 'товары каталог купить карточки', img: 'duck', run: () => $('#shop').scrollIntoView({ behavior: 'smooth' }) },
  ...FAQ.map(f => ({ t: f.q, s: f.a, k: f.keys, answer: true, c: '#7a0b2c', run: () => document.dispatchEvent(new CustomEvent('ask', { detail: f.q })) })),
  { t: 'Сменить тему', s: 'Волна от луны перекрасит сайт', k: 'темная светлая ночь день луна солнце', c: '#000', run: () => $('.theme').click() },
  { t: 'Регистрация', s: 'По почте или через Google', k: 'вход войти аккаунт гугл пароль', c: 'var(--violet)', run: () => $('.reg').click() },
  ...PRODUCTS.map(p => ({ t: p.name, s: `${p.short} ${CONFIG.PRICE}$`, k: `${p.keys} фигурка`, img: p.id, run: () => toShop(p.id) })),
  ...SERVICES.map(s => ({ t: s.name, s: s.text, k: 'услуга', img: s.img, run: () => go('uslugi') })),
].map(x => ({ ...x, nt: norm(x.t), nk: norm(`${x.k} ${x.s}`) }));
const CHIPS = ['О наших услугах', 'Контакты', 'Ильгиз', 'Сколько стоит фигурка?', 'Ракета'];
let hits = [], on = 0;

function rank(x, v) {
  if (x.nt.startsWith(v)) return 5;
  if (x.nt.split(/[\s-]+/).some(w => w.startsWith(v))) return 4;
  if (x.nk.split(/[\s.,]+/).some(w => w.startsWith(v))) return 3;
  if (v.length > 2 && x.nt.includes(v)) return 2;
  const ws = v.split(/\s+/).filter(w => w.length > 2);
  return ws.length && ws.every(w => `${x.nt} ${x.nk}`.includes(w)) ? 1 : 0;
}
const look = v => INDEX.map(x => ({ x, r: rank(x, v) })).filter(o => o.r).sort((a, b) => b.r - a.r).map(o => o.x).slice(0, 5);
function mark(node, text, v) {
  const i = norm(text).indexOf(v); if (i < 0 || !v) { node.textContent = text; return; }
  const m = el('mark'); m.textContent = text.slice(i, i + v.length); node.append(text.slice(0, i), m, text.slice(i + v.length));
}

function draw() {
  let v = norm(q.value); clear.hidden = !q.value; found.innerHTML = ''; ghost.innerHTML = '';
  hits = v ? look(v) : INDEX.slice(0, 4);
  if (v && !hits.length) { const w = norm(swap(q.value)); const h = look(w); if (h.length) { hits = h; v = w; } }
  on = 0;
  hits.forEach((x, i) => {
    const b = el('button', 'hit', '<span class="hit__pic"></span><span><b></b><small></small></span>'); b.type = 'button'; b.id = `hit${i}`; b.tabIndex = -1; b.setAttribute('role', 'option');
    const pic = $('.hit__pic', b); if (x.img) pic.style.backgroundImage = `url(assets/img/${x.img}.webp)`; else pic.style.setProperty('--c', x.c);
    mark($('b', b), x.t, v); $('small', b).textContent = x.s;
    b.addEventListener('pointerenter', () => { on = i; paint(); }); b.addEventListener('click', () => pick(i)); found.append(b);
  });
  if (!hits.length) found.append(el('p', 'search__none', 'Такого раздела нет. Попробуй «контакты», «оплата» или «утка».'));
  else {
    gsap.from([...found.children], { opacity: 0, y: 14, duration: .35, stagger: .035, ease: 'power3.out' });
    if (v && hits[0].nt.startsWith(v) && norm(q.value) === v) { const i = el('i'); i.textContent = q.value; ghost.append(i, hits[0].t.slice(q.value.trimStart().length)); }
  }
  paint();
}
function paint() { [...found.querySelectorAll('.hit')].forEach((n, i) => { n.classList.toggle('is-on', i === on); n.setAttribute('aria-selected', i === on); }); hits.length ? q.setAttribute('aria-activedescendant', `hit${on}`) : q.removeAttribute('aria-activedescendant'); }
function open() { if (box.classList.contains('is-open')) return; box.classList.add('is-open'); q.setAttribute('aria-expanded', 'true'); draw(); gsap.from('.chip', { opacity: 0, y: -12, scale: .7, duration: .5, stagger: .04, delay: .1, ease: 'back.out(2)', clearProps: 'all' }); }
function close() { box.classList.remove('is-open'); q.setAttribute('aria-expanded', 'false'); q.value = ''; ghost.innerHTML = ''; clear.hidden = true; q.blur(); }
function pick(i) { const h = hits[i]; if (!h) return; close(); setTimeout(h.run, 120); }

export function initSearch() {
  for (const c of CHIPS) { const b = el('button', 'chip'); b.type = 'button'; b.textContent = c; b.addEventListener('click', () => { q.value = c; q.focus(); draw(); }); $('.search__chips').append(b); }
  box.addEventListener('focusin', open); box.addEventListener('click', e => { if (!e.target.closest('button')) q.focus(); });
  q.addEventListener('input', draw); clear.addEventListener('click', () => { q.value = ''; q.focus(); draw(); });
  document.addEventListener('pointerdown', e => !box.contains(e.target) && box.classList.contains('is-open') && close());
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); on = (on + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % (hits.length || 1); paint(); $(`#hit${on}`)?.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter') { e.preventDefault(); pick(on); }
    else if (e.key === 'Escape') { e.stopPropagation(); close(); }
    else if ((e.key === 'Tab' && !e.shiftKey || e.key === 'ArrowRight') && ghost.textContent && q.selectionStart === q.value.length) { e.preventDefault(); q.value = hits[0].t; draw(); }
    else if (e.key === 'Tab') close();
  });
  addEventListener('keydown', e => { if ((e.key === 'k' || e.key === 'л') && (e.metaKey || e.ctrlKey) && !$('.top').inert) { e.preventDefault(); q.focus(); } });
}
