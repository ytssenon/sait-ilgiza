/* Живой банан. Модель и ключи раскрытия кожуры сделаны в Blender (blender/banana.py),
   штопор, растяжение и желейность считаются здесь, в вершинном шейдере. */
import * as T from '../vendor/three.min.js';
import { $, clamp, calm, gsap } from './util.js';

const TAU = Math.PI * 2, CAM_Z = 12, FOV = 30;
const WORLD_H = 2 * CAM_Z * Math.tan(FOV * Math.PI / 360);
const u = { uTwist: { value: 0 }, uStretch: { value: 1 }, uDroop: { value: 0 }, uJelly: { value: 0 }, uTime: { value: 0 } };

export const stage = { ready: false, intro: { s: 0, spin: -2.2 }, poke: 0, paused: false };
let renderer, scene, cam, rig, banana, mesh, balls = [], keys = [], scrollS = 0, lastT = 0, mouse = { x: 0, y: 0, sx: 0, sy: 0 }, jelly = 0, jellyV = 0, blank = false, base = 1;

const HERO = { x: 0, y: -.3, rx: .12, ry: -.5, rz: 2.2, s: 1.52, tw: 0, st: 1, pe: 0, dr: 0 };

function deform(mat) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTwist,uStretch,uDroop,uJelly,uTime;
        mat2 rot2(float a){float s=sin(a),c=cos(a);return mat2(c,-s,s,c);}`)
      .replace('#include <morphnormal_vertex>', `#include <morphnormal_vertex>
        float bTw=position.y*uTwist; objectNormal.xz=rot2(bTw)*objectNormal.xz;
        float bDr=uDroop*smoothstep(-.7,1.7,position.y); objectNormal.xy=rot2(bDr)*objectNormal.xy;
        objectNormal.y/=uStretch; objectNormal=normalize(objectNormal);`)
      .replace('#include <morphtarget_vertex>', `#include <morphtarget_vertex>
        transformed.xz=rot2(bTw)*transformed.xz;
        transformed.y+=.7; transformed.xy=rot2(bDr)*transformed.xy; transformed.y-=.7;
        float bT=1./sqrt(uStretch); transformed.y*=uStretch; transformed.xz*=bT;
        transformed.x+=sin(transformed.y*2.1+uTime*9.)*uJelly; transformed.z+=cos(transformed.y*1.7+uTime*8.)*uJelly*.6;`);
  };
}

export async function initStage() {
  const canvas = $('#stage');
  renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  scene = new T.Scene(); cam = new T.PerspectiveCamera(FOV, 1, .1, 60); cam.position.z = CAM_Z;
  const pm = new T.PMREMGenerator(renderer); scene.environment = pm.fromScene(new T.RoomEnvironment(), .03).texture; scene.environmentIntensity = .68;
  const key = new T.DirectionalLight(0xffffff, 1.6); key.position.set(-3, 5, 6);
  const rim = new T.DirectionalLight(0xff2040, 2.2); rim.position.set(5, -2, -3);
  const rim2 = new T.DirectionalLight(0x8a3cff, 1.8); rim2.position.set(-5, 1, -4); scene.add(key, rim, rim2);

  rig = new T.Group(); scene.add(rig); banana = new T.Group(); rig.add(banana);
  const gltf = await new T.GLTFLoader().loadAsync('assets/models/banana.glb');
  const parts = []; gltf.scene.traverse(o => o.isMesh && parts.push(o));
  const aniso = renderer.capabilities.getMaxAnisotropy();
  for (const p of parts) {
    const name = p.material.name, map = p.material.map; if (map) map.anisotropy = Math.min(8, aniso);
    p.material = new T.MeshPhysicalMaterial(name === 'Skin' ? { map, roughness: .34, clearcoat: .85, clearcoatRoughness: .18 }
      : name === 'Flesh' ? { color: 0xff1f42, roughness: .38, clearcoat: .5, clearcoatRoughness: .25 }
        : { color: 0xdcb8ff, roughness: .55, side: T.DoubleSide });
    deform(p.material); p.frustumCulled = false;
  }
  mesh = parts; banana.add(gltf.scene);

  // спутники: три предмета вокруг банана
  const mk = (geo, opt, x, y, z, k) => { const m = new T.Mesh(geo, new T.MeshPhysicalMaterial({ roughness: .16, clearcoat: 1, ...opt })); m.userData = { x, y, z, k }; scene.add(m); balls.push(m); return m; };
  mk(new T.SphereGeometry(.3, 48, 32), { color: 0xe00f28 }, .34, .06, .4, 1);
  mk(new T.TorusGeometry(.27, .105, 28, 72), { color: 0x050308 }, -.35, -.17, -.4, 1.5).userData.ring = true;
  mk(new T.SphereGeometry(.13, 40, 28), { color: 0x7a10ea }, -.24, .1, .9, 2.2);

  addEventListener('resize', layout); layout();
  addEventListener('pointermove', e => { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  await renderer.compileAsync(scene, cam);
  stage.ready = true; scrollS = scrollY; requestAnimationFrame(loop);
}

/* Ключевые позы привязаны к местам страницы. */
export function layout() {
  if (!renderer) return;
  const w = document.documentElement.clientWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(w, h, false);
  cam.aspect = w / h; cam.updateProjectionMatrix(); base = clamp(WORLD_H * cam.aspect / 5.4, .62, 1.12);
  const story = $('.story'), end = $('.end'), top = story.offsetTop, L = (story.offsetHeight - h) / 3, fin = top + 3 * L, foot = end.offsetTop + end.offsetHeight - h;
  const wide = clamp(cam.aspect / 1.5, .55, 1.35), P = Math.PI;
  const k = (at, o) => ({ ...HERO, y: 0, s: 1, rx: .05, ...o, at });
  keys = [
    { ...HERO, at: 0 },
    k(top, { ry: .4, rz: P * 1.02, s: 1.2 }),
    k(top + L * .5, { ry: .4 + P, rz: P * 1.02, tw: 3.3, s: 1.25 }),
    k(top + L * .95, { ry: .4 + TAU, rz: P * 1.02, tw: 0, s: 1.2 }),
    k(top + L * 1.45, { ry: TAU, rz: P * 1.5, st: 1 + .8 * wide, s: 1.36, y: -.75 }),
    k(top + L * 1.72, { ry: TAU, rz: P * 1.55, st: .74, s: 1.3, y: -.4 }),
    k(top + L * 2.02, { ry: TAU, rz: P * 1.94, st: 1.04, s: 1.05 }),
    k(top + L * 2.75, { ry: TAU + 1.5, rz: P * 1.97, pe: 1, s: 1.12, y: -.15 }),
    k(fin, { ry: TAU + 1.9, rz: P * 1.97, pe: 1, s: 1.12, y: -.15 }),
    k(fin + h, { ry: TAU + 2.6, rz: P * 2.02, pe: 1, s: 1.12, y: WORLD_H * .99 }),
    k(fin + h + 1, { y: -WORLD_H * 1.2, pe: 1, dr: 1.2, ry: TAU * 1.5, rz: TAU, s: .8 }),
    k(foot - h * .75, { y: -WORLD_H * 1.0, pe: 1, dr: .4, ry: TAU * 1.5, rz: TAU, s: .8 }),
    k(foot, { y: WORLD_H * .17, pe: 1, dr: 1.25, ry: TAU * 1.5 + .35, rz: TAU + .1, s: .78 }),
  ].map((x, i, a) => ({ ...x, at: i ? Math.max(x.at, a[i - 1].at + (i === 10 ? .01 : 1)) : 0 }));
}

function pose(s) {
  let i = 0; while (i < keys.length - 2 && s > keys[i + 1].at) i++;
  const a = keys[i], b = keys[i + 1]; let t = clamp((s - a.at) / (b.at - a.at || 1), 0, 1);
  if (!(i === 8 || i === 9)) t = t * t * (3 - 2 * t);
  const o = {}; for (const n in HERO) o[n] = a[n] + (b[n] - a[n]) * t; return o;
}

export function poke() { jellyV += 4.2; gsap.fromTo(stage, { poke: 0 }, { poke: 1, duration: 1.5, ease: 'elastic.out(1,.55)', overwrite: true, onComplete() { stage.poke = 0; } }); }

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - lastT) / 1000 || .016); lastT = now;
  if (stage.paused || document.hidden) return;
  const prev = scrollS; scrollS += (scrollY - scrollS) * (calm ? 1 : 1 - Math.exp(-dt * 7));
  const v = (scrollS - prev) / dt / innerHeight, p = pose(scrollS), hidden = Math.abs(p.y) > WORLD_H * .92;
  const heroK = clamp(1 - scrollS / (innerHeight * .9), 0, 1);
  if (hidden) { if (!blank) { renderer.clear(); blank = true; } return; }
  blank = false;

  // желе: пружина, которую раскачивают скролл и толчки
  const target = clamp(v * .035, -.11, .11);
  jellyV += ((target - jelly) * 60 - jellyV * 5) * dt; jelly += jellyV * dt; u.uJelly.value = calm ? 0 : clamp(jelly, -.2, .2);
  const t = now / 1000; u.uTime.value = t;
  mouse.sx += (mouse.x - mouse.sx) * .06; mouse.sy += (mouse.y - mouse.sy) * .06;

  u.uTwist.value = p.tw; u.uDroop.value = p.dr; u.uStretch.value = p.st * (1 - Math.sin(stage.poke * Math.PI) * .16);
  const fl = calm ? 0 : 1;
  rig.position.set(p.x, p.y + Math.sin(t * 1.1) * .05 * fl, 0);
  rig.rotation.set(p.rx + mouse.sy * .22, mouse.sx * .34, 0);
  banana.rotation.set(0, 0, p.rz + Math.sin(t * .8) * .03 * fl);
  banana.children[0].rotation.y = p.ry + stage.intro.spin + stage.poke * TAU;
  rig.scale.setScalar(Math.max(.0001, p.s * base * stage.intro.s));
  const pe = p.pe * 3;
  for (const m of mesh) { const f = m.morphTargetInfluences; f[0] = clamp(pe < 1 ? pe : 2 - pe, 0, 1); f[1] = clamp(pe < 2 ? pe - 1 : 3 - pe, 0, 1); f[2] = clamp(pe - 2, 0, 1); }

  const ww = WORLD_H * cam.aspect;
  for (const b of balls) {
    const d = b.userData; b.visible = heroK > 0;
    b.position.set(d.x * Math.min(ww, 11) + mouse.sx * -.25 * d.k, d.y * WORLD_H + Math.sin(t * .9 + d.k * 2) * .14 * fl + (1 - heroK) * WORLD_H * d.k * .7 - mouse.sy * -.15 * d.k, d.z);
    b.scale.setScalar(Math.max(.0001, stage.intro.s * clamp(base, .7, 1)));
    if (d.ring) { b.rotation.set(t * .5 * fl + .6, t * .35 * fl, 0); b.material.color.lerp(new T.Color(document.documentElement.dataset.theme === 'dark' ? 0xcfa8ff : 0x050308), .08); }
  }
  renderer.render(scene, cam);
}
