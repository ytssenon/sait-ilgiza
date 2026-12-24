"""Банан для главного экрана.
Запуск: Blender -b -P blender/banana.py -- <куда сохранить .glb>
Внутри: кожура, мякоть и три ключа формы Peel1..Peel3 (кожура раскрывается).
"""
import bpy, sys, math
import numpy as np

OUT = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)

NU, STRIPS, NPHI = 90, 5, 14          # вдоль, долей кожуры, вершин на долю
U0 = 0.40                              # где кожура начинает раскрываться
LENGTH = 3.3
SECT = 2 * math.pi / STRIPS

# ---------- ось банана: кривизна сильнее у черенка ----------
S = np.linspace(0, 1, 801)
kappa = 0.55 + 1.5 * np.exp(-((S - .17) / .10) ** 2) + .75 * np.exp(-((S - .62) / .25) ** 2)
ang = np.concatenate([[0], np.cumsum((kappa[1:] + kappa[:-1]) / 2 * np.diff(S))])
ang = (ang - ang[len(ang) // 2]) * 1.38
T_all = np.stack([-np.sin(ang), np.zeros_like(ang), np.cos(ang)], 1)
P_all = np.concatenate([[np.zeros(3)], np.cumsum((T_all[1:] + T_all[:-1]) / 2 * np.diff(S)[:, None], 0)]) * LENGTH
P_all -= (P_all.max(0) + P_all.min(0)) / 2

rk = np.array([[0, .105], [.03, .092], [.08, .085], [.13, .105], [.19, .19], [.27, .30], [.38, .375], [.5, .40],
               [.62, .395], [.74, .35], [.84, .265], [.91, .175], [.955, .105], [.98, .08], [1, .07]])
r_dense = np.interp(S, rk[:, 0], rk[:, 1])
k = np.exp(-np.linspace(-2, 2, 45) ** 2); k /= k.sum()
r_all = np.convolve(np.pad(r_dense, 22, mode="edge"), k, "valid") * (1 + .2 * np.clip((S - .12) / .2, 0, 1) * np.clip((1 - S) / .12, 0, 1))

def frame(u):
    p = np.array([np.interp(u, S, P_all[:, i]) for i in range(3)])
    a = np.interp(u, S, ang)
    return p, np.array([-math.sin(a), 0, math.cos(a)]), np.array([math.cos(a), 0, math.sin(a)]), np.array([0, 1., 0])

def section(phi, u):
    """скруглённый пятигранник: у банана есть рёбра"""
    m = (phi % SECT) - SECT / 2
    poly = math.cos(SECT / 2) / np.cos(m)
    k = .62 * min(1, max(0, (u - .1) / .2))
    return (1 - k) * 1.0 + k * (poly / math.cos(SECT / 2) * .9)

def surf(u, phi, scale=1.0, off=0.0):
    p, t, n, b = frame(u)
    r = np.interp(u, S, r_all) * section(phi, u) * scale - off
    return p + (n * math.cos(phi) + b * math.sin(phi)) * r

def nrm(u, phi):
    e = 1e-3
    du = surf(min(u + e, 1), phi) - surf(max(u - e, 0), phi)
    dv = surf(u, phi + e * 6) - surf(u, phi - e * 6)
    n = np.cross(dv, du); l = np.linalg.norm(n)
    return n / l if l > 1e-12 else np.array([0, 0, 1.])

verts, norms, uvs, faces, mats = [], [], [], [], []
keys = {1: [], 2: [], 3: []}

def add(p, n, uv, ks=None):
    verts.append(p); norms.append(n); uvs.append(uv)
    for i in keys: keys[i].append(p if ks is None else ks[i - 1])
    return len(verts) - 1

def grid(ids, mat, flip=False):
    for a, b in zip(ids[:-1], ids[1:]):
        for j in range(len(a) - 1):
            f = [a[j], a[j + 1], b[j + 1], b[j]]
            faces.append(f[::-1] if flip else f); mats.append(mat)

# ---------- 1. нижняя, цельная часть кожуры с черенком ----------
us = np.linspace(0, U0, 42)
full = np.linspace(0, 2 * math.pi, STRIPS * NPHI + 1)
grid([[add(surf(u, f), nrm(u, f), (f / (2 * math.pi), u)) for f in full] for u in us], 0)
c, t, *_ = frame(0)
ci = add(c - t * .012, -t, (.5, 0)); ring = [add(surf(0, f), -t, (f / (2 * math.pi), 0)) for f in full]
for j in range(len(ring) - 1): faces.append([ci, ring[j + 1], ring[j]]); mats.append(0)

# ---------- 2. доли кожуры ----------
SPREAD = [1.0, 1.12, .9, 1.06, .94]
ANG = [math.radians(48), math.radians(105), math.radians(158)]
us = np.linspace(U0, 1, 48)
fine = np.linspace(U0, 1, 400)

for sidx in range(STRIPS):
    phis = np.linspace(sidx * SECT, (sidx + 1) * SECT, NPHI + 1); mid = (sidx + .5) * SECT
    m = np.array([surf(u, mid) for u in fine])
    seg = np.linalg.norm(np.diff(m, axis=0), axis=1); arc = np.concatenate([[0], np.cumsum(seg)])
    def loc(u):
        """локальный репер средней линии доли"""
        e = .004
        p = surf(u, mid); d = surf(min(u + e, 1), mid) - surf(max(u - e, 0), mid); d /= np.linalg.norm(d)
        _, _, n, b = frame(u); w = -n * math.sin(mid) + b * math.cos(mid)
        o = np.cross(w, d); o /= np.linalg.norm(o)
        return p, d, o, w
    p0, d0, o0, w0 = loc(U0)
    if np.dot(o0, p0 - frame(U0)[0]) < 0: raise SystemExit("нормаль доли смотрит внутрь")
    curves = []
    for A in ANG:
        A = A * SPREAD[sidx]
        x = arc / arc[-1]
        a = A * (1 - np.exp(-3.4 * x)) / (1 - math.exp(-3.4)) - math.radians(16) * np.sin(x * math.pi) * (A / 2.7)
        d = np.cos(a)[:, None] * d0 + np.sin(a)[:, None] * o0
        pts = np.concatenate([[p0], p0 + np.cumsum((d[1:] + d[:-1]) / 2 * np.diff(arc)[:, None], 0)])
        curves.append((a, pts))
    def bend(p, u):
        q, dd, oo, ww = loc(u); v = p - q
        cd, co, cw = v @ dd, v @ oo, v @ ww
        s = np.interp(u, fine, arc); out = []
        for a, pts in curves:
            aa = np.interp(s, arc, a); c = np.array([np.interp(s, arc, pts[:, i]) for i in range(3)])
            D = math.cos(aa) * d0 + math.sin(aa) * o0; O = -math.sin(aa) * d0 + math.cos(aa) * o0
            out.append(c + cd * D + co * O * .75 + cw * w0)
        return out
    TH = lambda u: .034 * min(1, (1.02 - u) * 7)
    outer, inner = [], []
    for u in us:
        ro, ri = [], []
        for f in phis:
            p = surf(u, f); ro.append(add(p, nrm(u, f), (f / (2 * math.pi), u), bend(p, u)))
            q = surf(u, f, 1, TH(u)); ri.append(add(q, -nrm(u, f), (f / (2 * math.pi), u), bend(q, u)))
        outer.append(ro); inner.append(ri)
    grid(outer, 0); grid(inner, 1, True)
    def wall(o, i, flip):
        a = [add(verts[x], norms[x], uvs[x], [keys[n][x] for n in keys]) for x in o]
        b = [add(verts[x], -norms[x], uvs[x], [keys[n][x] for n in keys]) for x in i]
        grid([a, b], 1, flip)
    wall([r[0] for r in outer], [r[0] for r in inner], True)
    wall([r[-1] for r in outer], [r[-1] for r in inner], False)
    wall(outer[-1], inner[-1], False)

# ---------- 3. мякоть ----------
def flesh(u, f):
    k = max(0.0, (u - .74) / .19); cap = math.sqrt(max(0, 1 - k ** 2.4))
    p, t, n, b = frame(u); r = (np.interp(u, S, r_all) - .05) * cap * (.93 + .025 * math.cos(3 * f))
    return p + (n * math.cos(f) + b * math.sin(f)) * max(r, 0)
def fn(u, f):
    e = 2e-3; du = flesh(min(u + e, .93), f) - flesh(u - e, f); dv = flesh(u, f + .01) - flesh(u, f - .01)
    n = np.cross(dv, du); l = np.linalg.norm(n); return n / l if l > 1e-10 else frame(u)[1]
fus = np.concatenate([np.linspace(U0 - .06, .80, 26), .93 - .13 * (1 - np.linspace(0, 1, 20)[1:]) ** 2])
fph = np.linspace(0, 2 * math.pi, 41)
grid([[add(flesh(u, f), fn(u, f), (f / (2 * math.pi), u)) for f in fph] for u in fus], 2)

# ---------- сборка ----------
me = bpy.data.meshes.new("Banana")
me.from_pydata([tuple(v) for v in verts], [], faces); me.update()
me.polygons.foreach_set("material_index", mats); me.polygons.foreach_set("use_smooth", [True] * len(faces))
uvl = me.uv_layers.new(name="UV")
uvl.data.foreach_set("uv", np.array(uvs)[[l.vertex_index for l in me.loops]].ravel())
ob = bpy.data.objects.new("Banana", me); bpy.context.collection.objects.link(ob)

# ---------- текстура кожуры ----------
W, H = 1024, 1024
rng = np.random.default_rng(7)
v, x = np.mgrid[0:H, 0:W]; v = v / H; x = x / W
def lerp(a, b, t): return a + (b - a) * t[..., None]
def hexc(h): return np.array([int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)])
def ss(a, b, t): t = np.clip((t - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
col = np.broadcast_to(hexc("7a10ea"), (H, W, 3)).copy()
ridge = np.abs((x * STRIPS) % 1 - .5) * 2
col = lerp(col, hexc("4c08ac"), ss(.72, 1, ridge) * .75)
col = lerp(col, hexc("e5112b"), ss(.70, .93, v) * .92)
col = lerp(col, hexc("43089a"), 1 - ss(.10, .30, v))
streak = np.repeat(np.convolve(rng.normal(size=W + 6), np.ones(7) / 7, "valid")[None], H, 0)
col *= (1 + .05 * streak)[..., None]
for _ in range(230):                    # тёмные крапинки
    cx, cy = rng.random(), rng.uniform(.2, .9); sx = rng.uniform(.0012, .0048); sy = sx * rng.uniform(.8, 2.6)
    dx = np.abs(x - cx); dx = np.minimum(dx, 1 - dx)
    g = np.exp(-((dx / sx) ** 2 + ((v - cy) / sy) ** 2) ** 1.5)
    col = lerp(col, hexc("16033f"), g * rng.uniform(.35, .8))
col = lerp(col, hexc("050208"), np.maximum(1 - ss(.012, .075, v + .012 * np.sin(x * 31)), ss(.945, .972, v + .006 * np.sin(x * 25))))
img = bpy.data.images.new("skin", W, H)
img.pixels.foreach_set(np.concatenate([np.clip(col, 0, 1), np.ones((H, W, 1))], 2).astype(np.float32).ravel())
img.filepath_raw = OUT.replace(".glb", "_skin.png"); img.file_format = "PNG"; img.save()

def mat(name, color, rough, coat=0, tex=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    lin = [((c + .055) / 1.055) ** 2.4 if c > .04045 else c / 12.92 for c in hexc(color)]
    b.inputs["Base Color"].default_value = (*lin, 1); b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    if tex:
        n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = tex; m.node_tree.links.new(n.outputs[0], b.inputs["Base Color"])
    me.materials.append(m)
mat("Skin", "7a10ea", .3, .6, img); mat("Inner", "e9d4ff", .6); mat("Flesh", "ff2f4d", .42, .3)

ob.shape_key_add(name="Basis")
for i in keys:
    kb = ob.shape_key_add(name=f"Peel{i}"); kb.data.foreach_set("co", np.array(keys[i], dtype=np.float32).ravel()); kb.value = 0
me.normals_split_custom_set_from_vertices([tuple(n) for n in norms])

print("VERTS", len(verts), "FACES", len(faces))
bpy.context.view_layer.objects.active = ob; ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_morph=True, export_morph_normal=True,
                          export_image_format="JPEG", export_jpeg_quality=88, export_yup=True)

# ---------- контрольные кадры ----------
if "--preview" in sys.argv:
    sc = bpy.context.scene; sc.render.engine = "CYCLES"; sc.cycles.samples = 24; sc.cycles.use_denoising = True
    sc.render.resolution_x = sc.render.resolution_y = 520; sc.view_settings.view_transform = "Standard"
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1)
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera = cam
    cam.location = (0, -9.5, 0); cam.rotation_euler = (math.pi / 2, 0, 0); cam.data.lens = 60
    l = bpy.data.objects.new("l", bpy.data.lights.new("l", "AREA")); l.data.energy = 500; l.data.size = 3; l.location = (3, -5, 5)
    sc.collection.objects.link(l); l.rotation_euler = (math.radians(45), 0, math.radians(30))
    for i in range(4):
        for j in range(1, 4): me.shape_keys.key_blocks[f"Peel{j}"].value = float(i == j)
        sc.render.filepath = OUT.replace(".glb", f"_p{i}.png"); bpy.ops.render.render(write_still=True)
