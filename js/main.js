import { $, $$, el, gsap, ScrollTrigger, calm, canHover, wait } from './util.js';
import { FAQ } from './data.js';
import { initStage, stage, layout, poke } from './stage.js';
import { initTheme } from './theme.js';
import { initPages, measureMenu, sync, go } from './pages.js';
import { initSearch } from './search.js';
import { initShop } from './shop.js';
import { initAuth } from './auth.js';
import { initCheckout } from './checkout.js';

history.scrollRestoration = 'manual'; scrollTo(0, 0);
const root = document.documentElement;
const split = n => { const t = n.textContent; n.textContent = ''; return [...t].map(c => { const i = el('i'); i.textContent = c === ' ' ? '\u00a0' : c; i.setAttribute('aria-hidden', 'true'); n.append(i); return i; }); };

/* ---------- буквы заголовка тянутся к мыши ---------- */
const letters = $$('.hero__word').flatMap(split);
function reactive() {
  if (!canHover || calm) return;
  const k = letters.map(() => 0); let mx = -1e4, my = -1e4, run = false;
  const tick = () => {
    let live = false;
    letters.forEach((l, i) => { const r = l._r; const d = r ? Math.hypot(mx - r.x, (my - r.y) * .8) : 1e4; const t = Math.max(0, 1 - d / (innerWidth * .15)); k[i] += (t * t * (3 - 2 * t) - k[i]) * .16; if (k[i] > .003) live = true; l.style.setProperty('--k', k[i].toFixed(3)); });
    if (live) requestAnimationFrame(tick); else run = false;
  };
  const measure = () => letters.forEach(l => { let x = l.offsetWidth / 2, y = l.offsetHeight / 2, n = l; while (n && n !== document.body) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } l._r = { x, y }; });
  measure(); document.fonts.ready.then(measure); addEventListener('resize', measure);
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY + scrollY; if (!run && scrollY < innerHeight) { run = true; requestAnimationFrame(tick); } }, { passive: true });
}

/* ---------- слова за бананом ---------- */
function initStory() {
  const w = $$('.story__word'), L = w.map(n => split($('b', n)));
  w.forEach((n, i) => { const b = $('b', n); b.setAttribute('aria-label', L[i].map(l => l.textContent).join('')); b.setAttribute('role', 'text'); });
  const tl = gsap.timeline({ scrollTrigger: { trigger: '.story', start: 'top 40%', end: 'bottom bottom', scrub: .5 } });
  gsap.set(w, { opacity: 1 }); gsap.set(L.flat(), { opacity: 0 }); gsap.set('.story__word span', { opacity: 0 });
  // Крутится: буквы вкручиваются
  tl.fromTo(L[0], { opacity: 0, rotationY: 180, yPercent: 60 }, { opacity: 1, rotationY: 0, yPercent: 0, stagger: .06, duration: .5 }, 0)
    .to($('span', w[0]), { opacity: 1, duration: .2 }, .5)
    .to(L[0], { opacity: 0, rotationY: -160, yPercent: -60, stagger: .03, duration: .35 }, 1.75).to($('span', w[0]), { opacity: 0, duration: .15 }, 1.75);
  // Тянется: слово растягивается вместе с бананом
  tl.fromTo(L[1], { opacity: 0, scaleX: .1 }, { opacity: 1, scaleX: 1, stagger: { each: .04, from: 'center' }, duration: .45 }, 2.1)
    .to(L[1], { scaleY: 1.5, duration: .4, stagger: { each: .02, from: 'center' } }, 2.6).to($('span', w[1]), { opacity: 1, duration: .2 }, 2.5)
    .to(L[1], { scaleY: .5, duration: .35 }, 3.05)
    .to(L[1], { opacity: 0, scaleX: .1, duration: .3 }, 3.4).to($('span', w[1]), { opacity: 0, duration: .15 }, 3.4);
  // Чистится: буквы раскрываются лепестками
  tl.fromTo(L[2], { opacity: 0, rotation: i => (i - 3.5) * 24, y: 160 }, { opacity: 1, rotation: 0, y: 0, stagger: .04, duration: .55 }, 3.7)
    .to($('span', w[2]), { opacity: 1, duration: .2 }, 4.2).to({}, { duration: .35 }, 4.8);
}

/* ---------- вопросы и двери ---------- */
function initFaq() {
  const box = $('.faq__list');
  FAQ.forEach((f, i) => {
    const d = el('div', 'qa', `<button type="button" aria-expanded="false" aria-controls="a${i}">${f.q}</button><div class="qa__a" id="a${i}"><p>${f.a}</p></div>`);
    d.firstChild.addEventListener('click', () => toggle(d)); d.dataset.q = f.q; box.append(d);
  });
  const toggle = (d, on = !d.classList.contains('is-open')) => { $$('.qa.is-open').forEach(o => o !== d && toggle(o, false)); d.classList.toggle('is-open', on); d.firstChild.setAttribute('aria-expanded', on); };
  document.addEventListener('ask', e => { const d = $$('.qa').find(n => n.dataset.q === e.detail); toggle(d, true); d.scrollIntoView({ behavior: 'smooth', block: 'center' }); });
}
function initDoors() {
  for (const d of $$('.door')) { const t = $('.door__word', d).textContent; $('.door__run', d).innerHTML = `<span>${`${t} `.repeat(6)}</span>`.repeat(2); }
}
function initEnd() {
  const p = $('.end__text'), text = p.textContent; p.setAttribute('aria-label', text);
  p.innerHTML = text.split(' ').map(w => `<span style="display:inline-block" aria-hidden="true">${[...w].map(c => `<i>${c}</i>`).join('')}</span>`).join(' ');
  if (!calm) gsap.from('.end__text i', { y: -260, rotation: () => gsap.utils.random(-60, 60), opacity: 0, duration: 1.1, stagger: .022, ease: 'bounce.out', scrollTrigger: { trigger: '.end', start: 'top 30%', toggleActions: 'play none none reverse' } });
}

/* ---------- заставка: разделы -> три полоски ---------- */
async function intro() {
  const deep = location.hash.startsWith('#/');
  const ui = ['.search', '.theme', '.reg'], bottom = ['.hero__hint', '.hero__about'];
  const show = () => { root.classList.remove('is-loading'); measureMenu(); };
  if (calm) { stage.intro = { s: 1, spin: 0 }; show(); return; }
  const bands = $$('.intro__band'), words = $$('.intro__band span');
  gsap.set(['.menu', ...ui, ...bottom, letters], { opacity: 0 });
  gsap.set(bands, { visibility: 'visible', xPercent: i => (i % 2 ? 101 : -101) });
  await Promise.race([document.fonts.ready, wait(1500)]);
  await gsap.timeline()
    .to(bands, { xPercent: 0, duration: .85, stagger: .11, ease: 'expo.inOut' })
    .from(words, { x: i => (i % 2 ? 1 : -1) * innerWidth * .35, opacity: 0, duration: .8, stagger: .11, ease: 'expo.out' }, .4);
  await Promise.race([new Promise(r => { const t = () => stage.ready || stage.failed ? r() : setTimeout(t, 60); t(); }), wait(5000)]);
  $('.intro').style.background = 'none';
  const lines = $$('.menu__item').map(n => n.getBoundingClientRect());
  await gsap.timeline()
    .to(words, { opacity: 0, scale: .5, duration: .3, stagger: .05, ease: 'power2.in' }, 0)
    .to(bands, { left: i => lines[i].left, top: i => lines[i].top, width: i => lines[i].width, height: i => lines[i].height, borderRadius: 14, duration: 1, stagger: .08, ease: 'expo.inOut' }, .12)
    .to(stage.intro, { s: 1, duration: 1.5, ease: 'elastic.out(1,.75)' }, .75).to(stage.intro, { spin: 0, duration: 1.7, ease: 'expo.out' }, .75)
    .fromTo(letters, { opacity: 0, yPercent: 130, rotation: i => (i % 2 ? 14 : -14) }, { opacity: 1, yPercent: 0, rotation: 0, duration: 1, stagger: .045, ease: 'back.out(1.7)', clearProps: 'all' }, .8)
    .set('.menu', { opacity: 1 }, 1.3)
    .fromTo('.search', { opacity: 0, clipPath: 'inset(0 50% 0 50% round 24px)' }, { opacity: 1, clipPath: 'inset(0 0% 0 0% round 24px)', duration: .8, ease: 'expo.out', clearProps: 'all' }, 1.15)
    .fromTo('.theme', { opacity: 0, rotation: -200, scale: 0 }, { opacity: 1, rotation: 0, scale: 1, duration: .9, ease: 'back.out(1.8)', clearProps: 'all' }, 1.25)
    .fromTo('.reg', { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, duration: .8, ease: 'back.out(1.9)', clearProps: 'all' }, 1.38)
    .fromTo(bottom, { opacity: 0, y: 70 }, { opacity: 1, y: 0, duration: .9, stagger: .1, ease: 'expo.out', clearProps: 'all' }, 1.4)
    .add(show, deep ? 1.5 : 1.7);
}

/* ---------- запуск ---------- */
initTheme(); initPages(); initSearch(); initShop(); initAuth(); initCheckout(); initFaq(); initDoors(); initStory(); initEnd();
initStage().catch(e => { console.error(e); stage.failed = true; root.classList.add('no-3d'); });

document.addEventListener('click', e => {
  const a = e.target.closest('[data-go]'); if (a && !e.defaultPrevented && !e.metaKey && !e.ctrlKey) { e.preventDefault(); go(a.dataset.go); }
  const s = e.target.closest('[data-scroll]'); if (s) { e.preventDefault(); s.dataset.scroll === 'top' ? scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }) : $(s.dataset.scroll).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' }); }
});
$('.hero__poke').addEventListener('click', poke);
let pauseT; document.addEventListener('layers', e => { clearTimeout(pauseT); if (e.detail) pauseT = setTimeout(() => { stage.paused = !$('.auth').offsetParent && $('.auth').hidden; }, 1800); else stage.paused = false; });
new ResizeObserver(() => { layout(); ScrollTrigger.refresh(); }).observe($('#home'));

intro().catch(e => { console.error(e); root.classList.remove('is-loading'); stage.intro.s = 1; stage.intro.spin = 0; gsap.set(['.menu', '.search', '.theme', '.reg', '.hero__hint', '.hero__about', letters], { clearProps: 'all' }); }).then(() => { reactive(); ScrollTrigger.refresh(); layout(); sync(); });
