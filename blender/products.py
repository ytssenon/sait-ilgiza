"""Фигурки для карточек магазина.
Запуск: Blender -b -P blender/products.py -- <папка> [имя ...]
"""
import bpy, sys, math, random
from mathutils import Vector, noise
args = sys.argv[sys.argv.index("--") + 1:]; OUT, only = args[0], args[1:]
V, VD, R, W, K, L, P, LI = "6d0fd6", "34087a", "e00f28", "7a0b2c", "040205", "f3ecff", "b06bff", "cfa8ff"

def lin(h): return [((c + .055) / 1.055) ** 2.4 if c > .04045 else c / 12.92 for c in (int(h[i:i+2], 16) / 255 for i in (0, 2, 4))]
def mat(h, rough=.22, coat=.6, trans=0, emit=0):
    m = bpy.data.materials.new(h); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"].inputs
    b["Base Color"].default_value = (*lin(h), 1); b["Roughness"].default_value = rough; b["Coat Weight"].default_value = coat
    b["Coat Roughness"].default_value = .06; b["Transmission Weight"].default_value = trans
    if emit: b["Emission Color"].default_value = (*lin(h), 1); b["Emission Strength"].default_value = emit
    return m
def fin(m, sub=0, bev=0):
    o = bpy.context.object; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = True
    if bev: x = o.modifiers.new("b", "BEVEL"); x.width = bev; x.segments = 5; x.limit_method = "ANGLE"
    if sub: x = o.modifiers.new("s", "SUBSURF"); x.levels = x.render_levels = sub
    return o
def sph(loc, r, m, sc=(1, 1, 1), rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=40, radius=r, location=loc, rotation=rot); o = fin(m); o.scale = sc; return o
def cyl(loc, r, h, m, rot=(0, 0, 0), bev=.04, r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=80, radius1=r, radius2=r if r2 is None else r2, depth=h, location=loc, rotation=rot); return fin(m, bev=bev)
def tor(loc, R_, r, m, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_torus_add(major_segments=96, minor_segments=40, major_radius=R_, minor_radius=r, location=loc, rotation=rot); return fin(m)
def lathe(prof, m, loc=(0, 0, 0), n=96, ribs=0, amp=0, sub=1):
    vs, fs = [], []
    for r, z in prof:
        for i in range(n):
            a = 2 * math.pi * i / n; k = 1 + (amp * math.cos(ribs * a) if ribs else 0); vs.append((r * k * math.cos(a), r * k * math.sin(a), z))
    for j in range(len(prof) - 1):
        for i in range(n): fs.append((j*n+i, j*n+(i+1) % n, (j+1)*n+(i+1) % n, (j+1)*n+i))
    me = bpy.data.meshes.new("l"); me.from_pydata(vs, [], fs); o = bpy.data.objects.new("l", me); bpy.context.collection.objects.link(o)
    o.location = loc; bpy.context.view_layer.objects.active = o; return fin(m, sub=sub)
def tube(pts, r, m, radii=None):
    c = bpy.data.curves.new("t", "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = 12; c.resolution_u = 24; c.use_fill_caps = True
    s = c.splines.new("BEZIER"); s.bezier_points.add(len(pts) - 1)
    for i, (b, p) in enumerate(zip(s.bezier_points, pts)):
        b.co = p; b.handle_left_type = b.handle_right_type = "AUTO"
        if radii: b.radius = radii[i]
    o = bpy.data.objects.new("t", c); bpy.context.collection.objects.link(o); c.materials.append(m); return o
def group(rot, loc=(0, 0, 0)):
    """собрать всё созданное в группу и повернуть"""
    e = bpy.data.objects.new("g", None); bpy.context.collection.objects.link(e)
    for o in list(bpy.data.objects):
        if o != e and o.parent is None: o.parent = e
    e.rotation_euler = [math.radians(a) for a in rot]; e.location = loc

def banana():
    import subprocess, os
    g = os.path.join(OUT, "..", "models", "banana.glb"); bpy.ops.import_scene.gltf(filepath=g)
    o = [x for x in bpy.data.objects if x.type == "MESH"][0]; o.data.shape_keys.key_blocks["Peel3"].value = 1
    for m in o.data.materials:
        m.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = .5
    group((10, 0, 14), (0, 0, .2)); bpy.data.objects["g"].scale = (.8, .8, .8)
def donut():
    random.seed(4); o = tor((0, 0, 0), .92, .46, mat(K, .35))
    ic = tor((0, 0, .06), .92, .485, mat(R, .12, 1)); me = ic.data
    import bmesh; bm = bmesh.new(); bm.from_mesh(me)
    dead = [v for v in bm.verts if v.co.z < -.02 + .13 * math.sin(7 * math.atan2(v.co.y, v.co.x)) + .06 * math.sin(11 * math.atan2(v.co.y, v.co.x))]
    bmesh.ops.delete(bm, geom=dead, context="VERTS"); bm.to_mesh(me); bm.free()
    x = ic.modifiers.new("so", "SOLIDIFY"); x.thickness = .06; x.offset = 1; x = ic.modifiers.new("s", "SUBSURF"); x.render_levels = 2
    ms = [mat(P), mat(L), mat(VD), mat(V)]
    for i in range(95):
        a, b = random.uniform(0, 6.283), random.uniform(.25, math.pi - .25); r = .54
        p = Vector(((.92 + r * math.cos(b)) * math.cos(a), (.92 + r * math.cos(b)) * math.sin(a), .06 + r * math.sin(b)))
        n = (p - Vector((.92 * math.cos(a), .92 * math.sin(a), .06))).normalized(); t = n.orthogonal(); t.rotate(__import__("mathutils").Quaternion(n, random.uniform(0, 6.28)))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=.033, location=p); s = fin(random.choice(ms)); s.scale = (1, 1, 2.6)
        s.rotation_mode = "QUATERNION"; s.rotation_quaternion = t.to_track_quat("Z", "Y")
    group((58, -14, 0), (0, 0, .05))
def cactus():
    g = mat(V, .3); prof = lambda h, r: [(max(.001, r * math.sin(min(1, t * 3.2) * math.pi / 2) if t < .31 else r * (1 if t < .72 else math.sqrt(max(0, 1 - ((t - .72) / .28) ** 2)))), h * t) for t in [i / 40 for i in range(41)]]
    lathe(prof(1.9, .5), g, (0, 0, -.55), ribs=12, amp=.07, n=144)
    tube([(.35, 0, .25), (.78, 0, .28), (.88, 0, .55), (.88, 0, .95)], .19, g); sph((.88, 0, .95), .19, g)
    tube([(-.35, 0, -.02), (-.72, 0, .02), (-.8, 0, .25), (-.8, 0, .55)], .165, g); sph((-.8, 0, .55), .165, g)
    lathe([(.001, -1.35), (.48, -1.35), (.52, -1.3), (.66, -.62), (.76, -.62), (.78, -.58), (.78, -.38), (.74, -.35), (.62, -.35), (.6, -.45), (.001, -.45)], mat(K, .25), sub=2)
    for i in range(7):
        a = i * 2 * math.pi / 7; sph((.16 * math.cos(a), .16 * math.sin(a), 1.42), .13, mat(R), (1, .55, .8), (0, -.5, a))
    sph((0, 0, 1.47), .09, mat(L)); group((6, 0, 14), (0, 0, .0))
def mushroom():
    lathe([(.001, -1.2), (.34, -1.2), (.46, -1.08), (.42, -.75), (.32, -.35), (.27, .05), (.26, .3), (.001, .3)], mat(L, .35), sub=2)
    lathe([(.001, .12), (.5, .1), (.95, 0), (1.12, .02), (1.16, .12), (1.06, .45), (.8, .78), (.42, .98), (.001, 1.04)], mat(R, .12, 1), sub=3)
    for a, e, r in [(-90, 40, .2), (-40, 22, .15), (-140, 20, .16), (-100, 72, .13), (-65, 8, .1), (-115, 6, .09), (10, 40, .2), (170, 45, .2), (-20, 62, .12)]:
        a, e = math.radians(a), math.radians(e); d = Vector((math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)))
        z = .1 + .94 * math.sin(e) ; q = 1.13 * math.cos(e) ** .8
        o = sph((math.cos(a) * q, math.sin(a) * q, z), r, mat(L), (1, 1, .3)); n = Vector((d.x / 1.3, d.y / 1.3, d.z / .8)); o.rotation_mode = "QUATERNION"; o.rotation_quaternion = n.to_track_quat("Z", "Y")
    cyl((.72, -.35, -1.0), .11, .4, mat(L, .35)); sph((.72, -.35, -.82), .3, mat(P, .15), (1, 1, .62)); group((10, 6, 0), (0, 0, .1))
def cherry():
    m = mat(R, .08, 1); sph((-.55, 0, -.6), .62, m, (1, 1, .94)); sph((.62, -.12, -.35), .56, mat(V, .08, 1), (1, 1, .94)); s = mat(K, .35)
    tube([(-.55, 0, -.08), (-.4, 0, .55), (.12, .1, 1.25)], .045, s); tube([(.62, -.12, .1), (.55, 0, .7), (.12, .1, 1.25)], .045, s); sph((.12, .1, 1.27), .1, s)
    vs, fs, n = [], [], 24
    for i in range(n + 1):
        t = i / n; w = .3 * math.sin(math.pi * t ** .8) ** .9
        for j in range(9): q = j / 4 - 1; vs.append((.15 + 1.0 * t, .05 + q * w, 1.27 + .22 * math.sin(math.pi * t) - .25 * t + .1 * abs(q) * (w / .3)))
    for i in range(n):
        for j in range(8): fs.append((i*9+j, i*9+j+1, (i+1)*9+j+1, (i+1)*9+j))
    me = bpy.data.meshes.new("leaf"); me.from_pydata(vs, [], fs); o = bpy.data.objects.new("leaf", me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o
    fin(mat(P, .25)); x = o.modifiers.new("s", "SOLIDIFY"); x.thickness = .04; o.rotation_euler = (math.radians(38), 0, 0); o.location = (0, .0, .28 - .0); o.location.y = .78
    group((0, 0, 0), (0, 0, -.1))
def crystal():
    random.seed(2)
    def cr(loc, r, h, rot, m):
        vs = []; n = 6
        for z, k in [(0, .82), (h * .72, 1)]: vs += [(r * k * math.cos(i * math.pi / 3) * (1 + .12 * (i % 2)), r * k * math.sin(i * math.pi / 3), z) for i in range(n)]
        vs += [(.08 * r, .1 * r, h), (0, 0, -.1)]; fs = [(i, (i+1) % n, n + (i+1) % n, n + i) for i in range(n)] + [(n + i, n + (i+1) % n, 2*n) for i in range(n)] + [((i+1) % n, i, 2*n+1) for i in range(n)]
        me = bpy.data.meshes.new("c"); me.from_pydata(vs, [], fs); o = bpy.data.objects.new("c", me); bpy.context.collection.objects.link(o); me.materials.append(m)
        o.location = loc; o.rotation_euler = [math.radians(a) for a in rot]; b = o.modifiers.new("b", "BEVEL"); b.width = .022; b.segments = 3
    a, b, c = mat(P, .05, 1), mat(V, .05, 1), mat(R, .05, 1)
    cr((0, 0, -.85), .46, 2.3, (0, 4, 10), b); cr((.4, -.1, -.85), .32, 1.6, (6, 26, 20), c); cr((-.42, -.05, -.85), .34, 1.75, (4, -24, 0), a)
    cr((.1, -.42, -.85), .24, 1.05, (26, 6, 5), a); cr((-.35, -.42, -.85), .2, .85, (24, -20, 30), c); cr((.62, -.3, -.85), .17, .75, (18, 42, 5), b)
    o = sph((0, 0, -.98), 1.0, mat(K, .6, .1), (1, .85, .3)); t = bpy.data.textures.new("n", "CLOUDS"); t.noise_scale = .4; d = o.modifiers.new("d", "DISPLACE"); d.texture = t; d.strength = .22
    group((4, 0, 0), (0, 0, .05))
def rocket():
    lathe([(.001, -.85), (.34, -.85), (.42, -.7), (.52, -.2), (.52, .25), (.42, .75), (.4, .79)], mat(L, .15, 1), sub=2)
    lathe([(.402, .78), (.36, .9), (.2, 1.25), (.07, 1.45), (.001, 1.5)], mat(R, .12, 1), sub=2); sph((0, 0, 1.5), .06, mat(K))
    tor((0, -.505, .3), .2, .055, mat(R), (math.pi / 2, 0, 0)); sph((0, -.47, .3), .19, mat(VD, .04, 1), (1, .35, 1)); tor((0, 0, -.5), .465, .035, mat(V))
    cyl((0, 0, -.93), .3, .2, mat(K, .3), r2=.24)
    for a in (-90, 30, 150):
        vs = [(.4, -.05, -.25), (.95, -.05, -.85), (.98, -.05, -1.2), (.62, -.05, -.95), (.34, -.05, -.85)]; vs += [(x, .05, z) for x, _, z in vs]; n = 5
        me = bpy.data.meshes.new("f"); me.from_pydata(vs, [], [tuple(range(n)), tuple(range(2*n-1, n-1, -1))] + [(i, n+i, n+(i+1) % n, (i+1) % n) for i in range(n)])
        o = bpy.data.objects.new("f", me); bpy.context.collection.objects.link(o); bpy.context.view_layer.objects.active = o; fin(mat(V, .15, 1), bev=.045); o.rotation_euler = (0, 0, math.radians(a + 25))
    sph((0, 0, -1.22), .22, mat(R, .3, 0, 0, 1.6), (1, 1, 1.7)); sph((0, 0, -1.12), .13, mat(L, .3, 0, 0, 2), (1, 1, 1.6)); group((10, 24, 0), (0, 0, .05))
def duck():
    m = mat(V, .1, 1); mb = bpy.data.metaballs.new("m"); mb.resolution = mb.render_resolution = .035; mb.threshold = .35; o = bpy.data.objects.new("m", mb); bpy.context.collection.objects.link(o); mb.materials.append(m)
    def e(loc, r, s=(1, 1, 1)):
        x = mb.elements.new(type="ELLIPSOID"); x.co = loc; x.radius = r; x.size_x, x.size_y, x.size_z = s
    e((0, 0, -.45), 1.25, (1.05, .82, .66)); e((-.75, 0, -.12), .6, (.9, .6, .7)); e((.48, 0, .62), .92, (1, .95, .95)); e((.4, 0, .1), .6)
    for s in (-1, 1):
        w = sph((-.12, s * .68, -.35), .42, m, (1.15, .32, .7), (0, .35, 0)); sph((.86, s * .3, .84), .1, mat(K, .05, 1), (.7, 1, 1.15)); sph((.93, s * .33, .885), .032, mat(L))
    sph((1.14, 0, .6), .24, mat(R, .12, 1), (1.15, 1.15, .36), (0, .1, 0)); sph((1.1, 0, .5), .2, mat(W, .12, 1), (1.05, 1.05, .3), (0, .22, 0)); group((0, 0, -38), (-.1, 0, .12))

ITEMS = dict(banana=(banana, K), donut=(donut, V), cactus=(cactus, R), mushroom=(mushroom, LI), cherry=(cherry, LI), crystal=(crystal, VD), rocket=(rocket, R), duck=(duck, K))
for name, (fn, bg) in ITEMS.items():
    if only and name not in only: continue
    bpy.ops.wm.read_factory_settings(use_empty=True); fn(); sc = bpy.context.scene
    # фон-циклорама
    n = 40; prof = [(-9, -1.45)] + [(2.2 + 1.8 * math.sin(i / n * math.pi / 2), .35 - 1.8 * math.cos(i / n * math.pi / 2)) for i in range(n + 1)] + [(4, 9)]
    vs = [(x, y, z) for y, z in prof for x in (-14, 14)]; me = bpy.data.meshes.new("cyc"); me.from_pydata(vs, [], [(2*i, 2*i+1, 2*i+3, 2*i+2) for i in range(len(prof) - 1)])
    for p in me.polygons: p.use_smooth = True
    cy = bpy.data.objects.new("cyc", me); sc.collection.objects.link(cy); me.materials.append(bgm := mat(bg, .55 if bg != K else .5, 0))
    if bg == K: bgm.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = .12
    def area(loc, e, size, col=(1, 1, 1)):
        l = bpy.data.lights.new("a", "AREA"); l.energy = e; l.size = size; l.color = col; o = bpy.data.objects.new("a", l); sc.collection.objects.link(o); o.location = loc
        o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    area((-3.2, -4, 5), 340, 2.6); area((4.5, -1.5, 2.5), 230 if bg != L else 120, 2, (1, .75, .85)); area((0, 1.4, 5.5), 260, 2.5, (.85, .8, 1)); area((0, -7, .5), 60, 5)
    if bg == K: area((-4.5, 1.2, 1.5), 420, 1.6, (.45, .2, 1)); area((4.5, 1.2, 0), 380, 1.6, (1, .1, .2))
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes["Background"].inputs[1].default_value = .32 if bg != K else .06
    cd = bpy.data.cameras.new("c"); cam = bpy.data.objects.new("c", cd); sc.collection.objects.link(cam); sc.camera = cam; cd.lens = 70
    cam.location = (0, -9.3, 1.3); cam.rotation_euler = (Vector((0, 0, -.02)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    pr = bpy.context.preferences.addons["cycles"].preferences; pr.compute_device_type = "METAL"; pr.get_devices()
    for d in pr.devices: d.use = True
    sc.render.engine = "CYCLES"; sc.cycles.device = "GPU"; sc.cycles.samples = 48; sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = 720, 900; sc.view_settings.view_transform = "Standard"; sc.view_settings.look = "None"
    sc.render.image_settings.file_format = "PNG"; sc.render.filepath = f"{OUT}/{name}.png"; bpy.ops.render.render(write_still=True); print("DONE", name)
