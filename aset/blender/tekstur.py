"""Peta warna dan normal periodik untuk pinisi."""
import bpy
import numpy as np
from math import tau

def grid(n):
    a = (np.arange(n, dtype='f') + .5) / n
    return np.meshgrid(a, a)


def noise(rng, u, v, nx, ny):
    # Interpolasi melingkar juga berlaku sesudah koordinat serat dibengkokkan.
    def axis(a, n):
        r = a * n
        i = np.floor(r).astype(np.int32)
        t = r - i.astype('f')
        return i % n, (i + 1) % n, t*t*(3-2*t)

    x, xx, s = axis(u, nx)
    y, yy, t = axis(v, ny)
    field = rng.uniform(-1, 1, (ny, nx)).astype('f')
    return ((1-s)*field[y, x] + s*field[y, xx])*(1-t) + ((1-s)*field[yy, x] + s*field[yy, xx])*t


def images(name, tone, height, length, width, warmth):
    n = len(tone)
    rgba = np.ones((n, n, 4), 'f')
    def pack(label, linear):
        image = bpy.data.images.new(name+'-'+label, n, n, alpha=False)
        image.colorspace_settings.name = 'Non-Color' if linear else 'sRGB'
        image.pixels.foreach_set(np.clip(rgba, 0, 1).ravel())
        image.pack()
        return image

    rgba[:, :, :3] = tone[:, :, None] * np.array([1, 1-warmth*.38, 1-warmth], 'f')
    color = pack('warna', False)
    if name == 'kayu':
        samples = np.empty_like(rgba)
        color.pixels.foreach_get(samples.ravel())
        r,g,b = samples[:,:,:3].mean(axis=(0,1),dtype=np.float64)
        assert r >= g >= b >= .9*r and r > 0
        print('Rerata kayu',r,g,b,flush=True)
    for axis, span in enumerate((length, width)):
        rgba[:, :, axis] = (np.roll(height, 1, 1-axis)-np.roll(height, -1, 1-axis))*n/(2*span)
    rgb = rgba[:, :, :3]
    rgb[:, :, 2] = 1
    rgb[:] = .5 + .5*rgb/np.linalg.norm(rgb, axis=2, keepdims=True)
    return color, pack('relief', True)


def wood(n, spar=False):
    u, v = grid(n)
    rng = np.random.default_rng(401 if spar else 901)
    def flow(nx, ny, y=v):
        return noise(rng, u, y, nx, ny)

    w = 1.12 if spar else 1.76
    f = v + .007*flow(3, 5) + .002*flow(6, 14) + .0006*flow(13, 21)
    stain = .044*flow(3, 7)
    for x, y, size in [(.31, .197, .019), (.78, .565, .026), (.62, .82, .014), (.16, .697, .011)]:
        dx, dy = ((u-x+.5)%1-.5)*2.4, (v-y)*w
        r = np.hypot(dx*.59, dy) / size
        f -= .88*(dy/w)*np.exp(-((dx*.17)**2 + dy**2)/(size*2.1)**2)
        stain += (.085*np.sin(r*9)-.12)*np.exp(-r*r*.29) - .28*np.exp(-r*r*3)

    phase = tau*(53*f + .54*flow(3, 13, f) + .11*flow(8, 25, f))
    lines = (.5 + .5*np.sin(phase))**4
    grain = .065*flow(4, 50, f) + .05*flow(5, 135, f) + .035*flow(12, 320, f) - .067*lines
    tone = .865 + stain + grain + .012*flow(184, 371)
    height = grain*.0011
    if spar:
        return images('tiang', tone, height, 2.4, w, .046)

    row = (v*8).astype(np.int32)
    yt = v*8-row.astype('f')
    tone += np.array([0, -.046, .042, -.018, .065, -.04, .018, -.082], 'f')[row]
    # Satu sambungan per 2,4 meter, tanpa paku atau sambungan pada lis.
    cuts = np.array([0, .1, .66, .34, .94, .49, .21, .79], 'f')
    dx = np.abs((u-cuts[row]+.5)%1-.5)*2.4
    dx[row == 0] = 5
    gap = np.minimum(dx*1.25, np.minimum(yt, 1-yt)*.22)
    tone *= (1-.90*np.exp(-(gap/.0031)**2) - .09*np.exp(-(gap/.008)**2))
    height -= .0017*np.exp(-(gap/.0043)**2)
    peg = np.hypot(dx-.032, (np.abs(yt-.5)-.298)*.22)
    tone *= 1-.65*np.clip(3-peg*325, 0, 1)+.11*np.exp(-((peg-.01)/.002)**2)
    height -= .00085*np.exp(-(peg/.007)**4)
    return images('kayu', tone, height, 2.4, w, .06)


def stitches(n):
    # Satu jaring untuk seluruh setik. Pinggiran miring menjadi tinggi benang.
    verts, faces, levels = [], [], []
    for i in range(5):
        for side in (-.005, .005):
            for j in range(64):
                x, y = i/4 + side, (j+.5)/64
                p = len(verts)
                for scale, z in ((1, .001), (.54, .002)):
                    for a, b in ((-1,-1),(1,-1),(1,1),(-1,1)):
                        verts.append((x+a*.001*scale, y+b*.0056*scale, z))
                        levels.append((z*1000-1,)*3+(1,))
                for k in range(4):
                    q = (k+1)%4
                    faces.append((p+k, p+q, p+4+q, p+4+k))
                faces.append(tuple(range(p+4, p+8)))
    mesh = bpy.data.meshes.new('setik')
    mesh.from_pydata(verts, [], faces)
    attr = mesh.color_attributes.new('tinggi', 'FLOAT_COLOR', 'POINT')
    attr.data.foreach_set('color', np.asarray(levels, 'f').ravel())
    source = bpy.data.objects.new('setik', mesh)
    bpy.context.collection.objects.link(source)
    mat = bpy.data.materials.new('benang')
    tree = mat.node_tree
    c = tree.nodes.new('ShaderNodeVertexColor')
    c.layer_name = 'tinggi'
    emit = tree.nodes.new('ShaderNodeEmission')
    tree.links.new(c.outputs[0], emit.inputs[0])
    tree.links.new(emit.outputs[0], tree.nodes.get('Material Output').inputs[0])
    mesh.materials.append(mat)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(.5,.5,0))
    plane = bpy.context.object
    target = bpy.data.materials.new('sasaran')
    plane.data.materials.append(target)
    image = bpy.data.images.new('tinggi', n, n, float_buffer=True)
    tex = target.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = image
    target.node_tree.nodes.active = tex
    source.select_set(True)
    bpy.ops.object.bake(type='EMIT', use_selected_to_active=True, cage_extrusion=.01,
                        max_ray_distance=.02, margin=0, target='IMAGE_TEXTURES')
    pixels = np.empty((n, n, 4), 'f')
    image.pixels.foreach_get(pixels.ravel())
    for obj in (plane, source):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.images.remove(image)
    assert pixels[:,:,0].max() > .5
    return pixels[:,:,0]


def cloth(n):
    u, v = grid(n)
    rng = np.random.default_rng(804)
    def tuft(nx, ny):
        return noise(rng, u, v, nx, ny)
    thread = stitches(n)
    weave = np.sin(tau*171*u)*np.sin(tau*171*v)
    seam = np.abs((u+.125)%.25-.125)
    lap = np.clip((.008-seam)*850, 0, 1)
    hem = np.exp(-((seam-.008)/.0013)**2)
    crease = tuft(13, 60)*np.exp(-seam*31)
    tone = .886+.047*tuft(5, 4)+.023*tuft(23, 28)+.024*weave-.045*lap-.07*hem-.195*thread+.014*crease
    height = .00028*weave + .00095*lap + .0008*thread + .00055*crease + .001*tuft(31, 4)
    return images('layar', tone, height, 3.2, 3.2, .023)


def build():
    return {'kayu': wood(1024), 'tiang': wood(512, True), 'layar': cloth(1024)}
