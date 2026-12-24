/* Три полоски меню и есть три раздела: полоска -> слово -> страница и обратно. */
import { $, $$, gsap, wait, lock, el, toast, canHover, clamp } from './util.js';
import { CONFIG } from './config.js';
import { SERVICES } from './data.js';

const menu = $('.menu'), items = $$('.menu__item');
let current = null, chain = Promise.resolve(), extra = {};

/* ---------- меню ---------- */
const setMenu = on => menu.classList.toggle('is-open', on || menu.classList.contains('is-held'));
export function measureMenu() {
  for (const i of items) i.style.setProperty('--w', `${$('.menu__word', i).offsetWidth + 46}px`);
}
function initMenu() {
  measureMenu(); document.fonts.ready.then(measureMenu);
  menu.addEventListener('pointerenter', e => e.pointerType !== 'touch' && setMenu(true));
  menu.addEventListener('pointerleave', e => e.pointerType !== 'touch' && setMenu(false));
  menu.addEventListener('focusin', e => e.target.matches(':focus-visible') && setMenu(true));
  menu.addEventListener('focusout', e => !menu.contains(e.relatedTarget) && setMenu(false));
  menu.addEventListener('click', e => { if (!menu.classList.contains('is-open')) { e.preventDefault(); e.stopPropagation(); setMenu(true); } }, true);
  document.addEventListener('pointerdown', e => !menu.contains(e.target) && setMenu(false));
}

/* ---------- маршруты ---------- */
export const route = () => location.hash.replace(/^#\//, '');
export function go(id) { if (route() !== id) location.hash = `#/${id}`; }
export function home() {
  if (!route()) return;
  history.pushState(null, '', location.pathname + location.search); sync();
}
/** зарегистрировать экран, который открывается не из меню (покупка) */
export const addScreen = (id, s) => { extra[id] = s; };

export function sync() {
  chain = chain.then(async () => {
    const want = $(`#p-${CSS.escape(route() || '-')}`) || extra[route()] ? route() : null;
    if (want === current) return;
    if (current) { const c = current; current = null; await (extra[c] ? extra[c].close() : closePage(c)); }
    if (want) {
      if (extra[want] && !extra[want].can()) { history.replaceState(null, '', location.pathname + location.search); return; }
      current = want; await (extra[want] ? extra[want].open() : openPage(want));
    }
  }).catch(e => console.error(e));
}

/* ---------- раскрытие ---------- */
const insetOf = r => `inset(${r.top}px ${innerWidth - r.right}px ${innerHeight - r.bottom}px ${r.left}px round 14px)`;
const FULL = 'inset(0px 0px 0px 0px round 0px)';

function parts(id) {
  const page = $(`#p-${id}`), item = items.find(i => i.dataset.go === id);
  return { page, item, word: $('.menu__word', item), title: $('.page__title', page), rest: [...$('.page__body', page).children, $('.page__close', page)] };
}
function flyword(title) {
  const f = el('p', 'flyword'); f.textContent = title.textContent; f.setAttribute('aria-hidden', 'true');
  f.style.fontSize = getComputedStyle(title).fontSize; document.body.append(f); return f;
}
const centre = w => { const scale = Math.min(1.18, (innerWidth - 40) / w.width); return { scale, x: (innerWidth - w.width * scale) / 2, y: (innerHeight - w.height * scale) / 2 }; };

async function openPage(id) {
  const { page, item, word, title, rest } = parts(id);
  menu.classList.add('is-held'); setMenu(true); await wait(420);
  page.hidden = false; page.classList.add('is-moving'); page.scrollTop = 0; lock('page', true);
  const r = item.getBoundingClientRect(), w = word.getBoundingClientRect(), t = title.getBoundingClientRect(), f = flyword(title);
  gsap.set(title, { visibility: 'hidden' }); gsap.set(rest, { opacity: 0, y: 60 });
  gsap.set(f, { x: w.left, y: w.top, scale: w.width / t.width });
  await gsap.timeline()
    .fromTo(page, { clipPath: insetOf(r) }, { clipPath: FULL, duration: 1, ease: 'expo.inOut' }, 0)
    .to(f, { ...centre(t), duration: 1, ease: 'expo.inOut' }, 0)
    .to(f, { x: t.left, y: t.top, scale: 1, duration: .85, ease: 'expo.inOut' }, 1.08)
    .to(rest, { opacity: 1, y: 0, duration: .9, stagger: .07, ease: 'expo.out' }, 1.55);
  gsap.set(title, { visibility: '' }); f.remove(); gsap.set(page, { clearProps: 'clipPath' }); gsap.set(rest, { clearProps: 'all' });
  page.classList.remove('is-moving'); menu.classList.remove('is-held'); setMenu(false);
  title.focus({ preventScroll: true });
}

async function closePage(id) {
  const { page, item, word, title, rest } = parts(id);
  measureMenu(); menu.classList.add('is-held'); setMenu(true);
  page.classList.add('is-moving');
  const t = title.getBoundingClientRect(), f = flyword(title), hidden = t.bottom < 0;
  const c = centre(t); gsap.set(title, { visibility: 'hidden' });
  gsap.set(f, hidden ? { x: c.x, y: -t.height * 1.3, scale: c.scale } : { x: t.left, y: t.top, scale: 1 });
  await gsap.timeline()
    .to(rest, { opacity: 0, y: -30, duration: .3, stagger: .02, ease: 'power2.in' }, 0)
    .to(f, { ...c, duration: .7, ease: 'expo.inOut' }, .12);
  const r = item.getBoundingClientRect(), w = word.getBoundingClientRect();
  await gsap.timeline()
    .fromTo(page, { clipPath: FULL }, { clipPath: insetOf(r), duration: .85, ease: 'expo.inOut' }, 0)
    .to(f, { x: w.left, y: w.top, scale: w.width / t.width, duration: .85, ease: 'expo.inOut' }, 0);
  page.hidden = true; f.remove(); page.classList.remove('is-moving'); lock('page', false);
  gsap.set([title, page, ...rest], { clearProps: 'visibility,clipPath,opacity,transform' });
  await wait(260); menu.classList.remove('is-held'); if (!menu.matches(':hover')) setMenu(false);
  item.focus({ preventScroll: true }); item.blur();
}

/* ---------- содержимое страниц ---------- */
function fill() {
  const serv = $('.serv'), peek = el('img', 'serv__peek'); peek.alt = ''; $('#p-uslugi').append(peek);
  SERVICES.forEach((s, i) => {
    const d = el('div', 'serv__item', `<button type="button" aria-expanded="false" aria-controls="s${i}">${s.name}</button><div class="serv__more" id="s${i}"><p>${s.text}</p></div>`);
    const b = d.firstChild;
    b.addEventListener('click', () => { const on = d.classList.toggle('is-open'); b.setAttribute('aria-expanded', on); });
    if (canHover) {
      const qx = gsap.quickTo(peek, 'x', { duration: .6, ease: 'power3' }), qy = gsap.quickTo(peek, 'y', { duration: .6, ease: 'power3' }), qr = gsap.quickTo(peek, 'rotation', { duration: .8, ease: 'power3' });
      b.addEventListener('pointerenter', () => { peek.src = `assets/img/${s.img}.webp`; peek.classList.add('is-on'); });
      b.addEventListener('pointermove', e => { qx(Math.min(e.clientX + 30, innerWidth - 250)); qy(clamp(e.clientY - 140, 10, innerHeight - 290)); qr(clamp(e.movementX * 1.6, -16, 16)); });
      b.addEventListener('pointerleave', () => { peek.classList.remove('is-on'); qr(0); });
    }
    serv.append(d);
  });

  for (const c of CONFIG.CONTACTS) {
    const li = el('li', '', '<button type="button"><span></span><b></b></button>');
    $('span', li).textContent = c.label; $('b', li).textContent = c.value;
    li.firstChild.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(c.value); toast(`${c.label}: скопировано`); } catch { toast(c.value); }
    });
    $('.contacts').append(li);
  }
  $('.write').addEventListener('submit', e => {
    e.preventDefault(); const f = e.target, who = f.who.value.trim(), what = f.what.value.trim();
    if (!who || !what) { toast('Напиши имя и пару слов о задаче, тогда письмо соберётся'); (who ? f.what : f.who).focus(); return; }
    location.href = `mailto:${CONFIG.EMAIL}?subject=${encodeURIComponent(`Сайт Ильгиза: пишет ${who}`)}&body=${encodeURIComponent(what)}`;
  });
}

export function initPages() {
  initMenu(); fill();
  for (const b of $$('.page > .page__close')) b.addEventListener('click', home);
  addEventListener('keydown', e => { if (e.key === 'Escape' && current && !document.documentElement.classList.contains('has-auth')) home(); });
  addEventListener('hashchange', sync); addEventListener('popstate', sync);
}
