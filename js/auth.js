/* Окно регистрации вырастает из кнопки и улетает обратно в неё, как приложение на iPhone. */
import { $, $$, gsap, lock, clamp, el, shake, toast, store, calm, say } from './util.js';
import { CONFIG } from './config.js';

const btn = $('.reg'), win = $('.auth'), inn = $('.auth__in'), shade = $('.shade'), form = $('.auth__form'), me = $('.auth__me'), bar = $('.auth__bar');
let open = false, busy = false, size = { w: 0, h: 0 };
const s = { x: 0, y: 0, w: 0, h: 0, r: 0 };

function paint() {
  Object.assign(win.style, { width: `${s.w}px`, height: `${s.h}px`, borderRadius: `${s.r}px`, transform: `translate(${s.x}px,${s.y}px)` });
  inn.style.transform = `scale(${s.w / size.w})`;
}
function target() {
  size.w = Math.min(430, innerWidth - 24); inn.style.width = `${size.w}px`; inn.style.maxHeight = `${innerHeight - 24}px`;
  size.h = Math.min(inn.offsetHeight, innerHeight - 24);
  return { x: (innerWidth - size.w) / 2, y: (innerHeight - size.h) / 2, w: size.w, h: size.h, r: 38 };
}
const home = () => { const r = btn.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, r: r.height / 2 }; };

export async function openAuth() {
  if (open || busy) return; busy = open = true;
  document.documentElement.classList.add('has-auth');
  const user = store.get('user', null); form.hidden = !!user; me.hidden = !user;
  win.hidden = shade.hidden = false; const a = home(), t = target(); Object.assign(s, a); paint(); lock('auth', true);
  gsap.set(btn, { opacity: 0 });
  const tl = gsap.timeline({ onUpdate: paint });
  tl.fromTo(shade, { opacity: 0 }, { opacity: 1, duration: .45 }, 0)
    .fromTo([inn, bar], { opacity: 0 }, { opacity: 1, duration: .3 }, .1)
    .fromTo(win, { backgroundColor: getComputedStyle(btn).backgroundColor }, { backgroundColor: getComputedStyle(document.body).backgroundColor, duration: .3, clearProps: 'backgroundColor' }, .04)
    .to(s, { w: t.w, h: t.h, r: t.r, duration: .75, ease: 'back.out(1.15)' }, 0)
    .to(s, { x: t.x, duration: .7, ease: 'back.out(1.1)' }, 0).to(s, { y: t.y, duration: .78, ease: 'back.out(1.25)' }, 0);
  await tl;
  $('h2', user ? me : form).focus({ preventScroll: true }); busy = false;
}

export async function closeAuth() {
  if (!open || busy) return; busy = true; const a = home();
  const tl = gsap.timeline({ onUpdate: paint });
  tl.to(s, { w: a.w, h: a.h, r: a.h / 2, duration: .52, ease: 'power3.inOut' }, 0)
    .to(s, { x: a.x, duration: .5, ease: 'power2.inOut' }, 0).to(s, { y: a.y, duration: .58, ease: 'back.inOut(1.3)' }, 0)
    .to([inn, bar], { opacity: 0, duration: .22 }, .14)
    .to(win, { backgroundColor: getComputedStyle(btn).backgroundColor, duration: .25 }, .25)
    .to(shade, { opacity: 0, duration: .45 }, .08);
  await tl;
  win.hidden = shade.hidden = true; gsap.set(win, { clearProps: 'backgroundColor' }); gsap.set(btn, { opacity: 1 });
  gsap.fromTo(btn, { scale: 1.16 }, { scale: 1, duration: .7, ease: 'elastic.out(1,.45)', clearProps: 'transform' });
  form.reset(); check(); $('.auth__err').textContent = ''; document.documentElement.classList.remove('has-auth');
  open = busy = false; lock('auth', false); btn.focus({ preventScroll: true });
}

/* смахивание полоски вверх */
function drag() {
  let y0 = 0, x0 = 0, base = null, moved = false, vy = 0, ly = 0;
  bar.addEventListener('pointerdown', e => { if (busy) return; bar.setPointerCapture(e.pointerId); y0 = ly = e.clientY; x0 = e.clientX; base = { ...s }; moved = false; });
  bar.addEventListener('pointermove', e => {
    if (!base) return; const dy = y0 - e.clientY, dx = e.clientX - x0; vy = ly - e.clientY; ly = e.clientY; if (Math.abs(dy) > 4) moved = true;
    const k = clamp(1 - dy / innerHeight * .9, .35, 1.03); s.w = base.w * k; s.h = base.h * k; s.r = 38 + (1 - k) * 30;
    s.x = base.x + (base.w - s.w) / 2 + dx * .8; s.y = base.y + (base.h - s.h) - Math.max(0, dy) * .45; paint();
  });
  const end = () => {
    if (!base) return; const b = base, dy = y0 - ly; base = null;
    if (moved && (dy > 80 || vy > 9)) closeAuth(); else if (moved) gsap.to(s, { ...b, duration: .6, ease: 'back.out(1.7)', onUpdate: paint });
  };
  bar.addEventListener('pointerup', end); bar.addEventListener('pointercancel', end);
  bar.addEventListener('click', () => { if (!moved) closeAuth(); moved = false; });
}

/* ---------- проверка полей ---------- */
const RULES = { len: p => p.length >= 8, spec: p => /[^\p{L}\p{N}\s]/u.test(p) };
function check() { const p = form.pass.value; let ok = true; for (const li of $$('.rules li')) { const y = RULES[li.dataset.r](p); li.classList.toggle('is-ok', y); ok &&= y; } return ok; }

function setUser(name) {
  btn.classList.toggle('is-in', !!name);
  $('.reg__text').textContent = name ? '' : 'Регистрация'; $('.reg__icon').style.display = name ? 'none' : '';
  if (name) { btn.dataset.l = [...name][0].toUpperCase(); $('.reg__text').textContent = btn.dataset.l; $('.reg__text').style.display = 'block'; btn.setAttribute('aria-label', `Профиль: ${name}`); $('.auth__ava').textContent = btn.dataset.l; $('h2', me).textContent = `Привет, ${name}!`; }
  else { $('.reg__text').style.display = ''; btn.removeAttribute('aria-label'); }
}
async function enter(name, note) { store.set('user', { name }); setUser(name); await closeAuth(); toast(note || `Готово, ${name}! Аккаунт создан`); }

/* ---------- Google ---------- */
function google() {
  const slot = $('.auth__google');
  if (!CONFIG.GOOGLE_CLIENT_ID) {
    const b = el('button', 'gbtn', 'Войти через Google'); b.type = 'button'; slot.append(b);
    b.addEventListener('click', () => enter('Гость', 'Это демо-вход. Настоящий Google включится, когда в js/config.js появится Client ID'));
    return;
  }
  const sc = el('script'); sc.src = 'https://accounts.google.com/gsi/client'; sc.async = true;
  sc.onload = () => {
    window.google.accounts.id.initialize({ client_id: CONFIG.GOOGLE_CLIENT_ID, callback: ({ credential }) => {
      const raw = atob(credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'));
      const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0)))); enter((data.given_name || data.name || 'Гость').slice(0, 24));
    } });
    window.google.accounts.id.renderButton(slot, { theme: 'outline', size: 'large', shape: 'pill', text: 'signin_with', locale: 'ru', width: 360 });
  };
  sc.onerror = () => { slot.textContent = 'Google сейчас недоступен, войди по почте.'; };
  document.head.append(sc);
}

/* окно подстраивается, когда внутри появляется текст ошибки или меняется экран */
function fit() { if (!open || busy) return; const t = target(); if (Math.abs(t.h - s.h) > 1 || Math.abs(t.w - s.w) > 1 || Math.abs(t.x - s.x) > 1) gsap.to(s, { ...t, duration: .45, ease: 'power3.out', onUpdate: paint, overwrite: true }); }

export function initAuth() {
  new ResizeObserver(fit).observe(inn); addEventListener('resize', fit);
  setUser(store.get('user', null)?.name); google(); drag();
  btn.addEventListener('click', openAuth); shade.addEventListener('click', closeAuth); $('.auth__x').addEventListener('click', closeAuth);
  addEventListener('keydown', e => {
    if (!open) return; if (e.key === 'Escape') closeAuth();
    if (e.key === 'Tab') { const f = $$('button,input', win).filter(n => n.offsetParent && !n.disabled), a = f[0], z = f.at(-1); if (e.shiftKey && (document.activeElement === a || !f.includes(document.activeElement))) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
  });
  form.pass.addEventListener('input', check);
  $('.eye').addEventListener('click', e => { const show = form.pass.type === 'password'; form.pass.type = show ? 'text' : 'password'; e.target.textContent = show ? 'Скрыть' : 'Показать'; e.target.setAttribute('aria-pressed', show); });
  form.addEventListener('input', e => e.target.closest('.field')?.classList.remove('is-bad'));
  form.addEventListener('submit', e => {
    e.preventDefault();
    const f = n => form.elements[n], bad = [];
    if (!f('name').value.trim()) bad.push(['name', 'Напиши имя']);
    if (!/^\S+@\S+\.\S{2,}$/.test(f('mail').value.trim())) bad.push(['mail', 'Почта должна быть вида имя@домен.ру']);
    if (!check()) bad.push(['pass', 'Паролю нужно от 8 символов и хотя бы один специальный']);
    bad.forEach(([n]) => f(n).closest('.field').classList.add('is-bad'));
    $('.auth__err').textContent = bad[0]?.[1] || '';
    if (bad.length) { shake(form); f(bad[0][0]).focus(); return; }
    enter(f('name').value.trim());
  });
  $('.btn', me).addEventListener('click', async () => { store.del('user'); await closeAuth(); setUser(null); toast('Ты вышел из аккаунта'); });
}
