"""Blender -b --factory-startup --python-exit-code 1 -t 3 -P aset/blender/pinisi.py"""
from pathlib import Path
from math import pi, tau, sin, cos, radians, tan, degrees
from functools import lru_cache
import json
import sys
import time

import bpy
import numpy as np
from mathutils import Vector as V

ROOT = Path(__file__).resolve().parent
OUT = ROOT / 'keluaran'
OUT.mkdir(exist_ok=True)
sys.path.insert(0, str(ROOT))
sys.dont_write_bytecode = True
import tekstur

start = time.monotonic()
def log(*a):
    print(f'{time.monotonic()-start:.1f}s', *a, flush=True)

scene = bpy.context.scene
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 1
scene.cycles.seed = 105
scene.render.bake.margin = 0

def clamp(v):
    return min(1., max(0., v))

def smooth(x, a, b):
    t = clamp((x-a)/(b-a))
    return t*t*(3-2*t)

def curve(points):
    def slope(a, b):
        return (b[1]-a[1])/(b[0]-a[0])
    @lru_cache(None)
    def get(x):
        i = 0
        while i < len(points)-2 and x > points[i+1][0]:
            i += 1
        a, b = points[i:i+2]
        w = b[0]-a[0]
        t = clamp((x-a[0])/w)
        return (a[1]+(b[1]-a[1])*t*t*(3-2*t) +
                w*t*(1-t)*((1-t)*slope(points[max(i-1,0)], b) - t*slope(a, points[min(i+2,len(points)-1)])))
    return get

STERN, BOW = -13., 13.4
beam = curve([(-13,2.35),(-11.5,2.8),(-9,3.2),(-5,3.55),(-1,3.65),(3,3.5),(6.5,2.95),(9.5,2),(11.8,.95),(13.4,.07)])
sheer = curve([(-13,3.75),(-9,2.9),(-4,2.35),(1,2.2),(6,2.75),(10,3.7),(13.4,5.1)])
keel = curve([(-13,2),(-11.8,.6),(-10.2,-.9),(-8,-1.75),(-2,-2),(5,-1.9),(9,-1.4),(11,-.45),(12.5,1.7),(13.4,4.7)])

def side(x,y):
    s, k = sheer(x), keel(x)
    v = clamp((y-k)/(s-k))
    bow, stern = smooth(x,2,12.5), smooth(-x,6,13)
    return beam(x)*(1-(1-v)**(2.7-1.35*bow-.9*stern))**(.72+.5*bow+.2*stern) + max(0,y-s)*(.1+.22*bow)

def rail(x):
    return sheer(x)+.8

def deckY(x,z=0):
    return sheer(x)-.1+.07*(1-(z/3.6)**2)

def bl(p):
    return V((p[0],-p[2],p[1]))

def ship(p):
    return V((p[0],p[2],-p[1]))

MASTS = [(4.6,19.6,12.2),(-3.7,21.4,13.2)]
JIBS = [(13.6,6.42,13.4,6.4,4.9),(16.6,6.25,16,8.4,5.3),(19.8,7.25,18.6,10.6,5.9)]
def cuts():
    for x, top, y in MASTS:
        reach = 6.6 if x > 0 else 7.8
        foot = deckY(x)+(2.1 if x > 0 else 3.1)
        k = (x-reach*.93, y+3.7, -2.5)
        yield (x-.3,foot,-.1), (x-reach,foot+.35,-2.1), k, (x-.3,y,-.12), 20,24,1.15
        yield (x-.3,y+.45,-.14), (k[0]+.5,k[1]+.3,-2.4), (x-.42,top-.5,-.14), (x-.35,top-.7,-.13), 13,16,.55
    for i,(x,y,h,c,l) in enumerate(JIBS):
        yield (x,y,0), (c,l,-1.35-.44*i), (4.85,h-.35,-.05), (5,h-.2,0), 14,20,.45+.18*i

def check_grid(grid):
    worst = 0
    for rows in (grid,list(zip(*grid))):
        for j,row in enumerate(rows):
            for i,(a,b,c) in enumerate(zip(row,row[1:],row[2:]),1):
                angle = degrees((b-a).angle(c-b))
                assert angle<12,(angle,i,j,a,b,c)
                worst = max(worst,angle)
    log('belokan maksimum',round(worst,2))


def simulate():
    points, faces, pins, panels = [], [], [], []
    for a,b,c,d,n,m,depth in cuts():
        a,b,c,d = map(V,(a,b,c,d))
        normal = (b-a).cross(d-a).normalized()
        if normal.z > 0:
            normal.negate()
        first = len(points)
        stride = 2*n+1
        triangle = (c-d).length<1
        panels.append((first,stride,n,m,a,b,c,d,normal))
        for j in range(2*m+1):
            v = j/(2*m)
            for i in range(stride):
                u = i/(2*n)
                p = a.lerp(b,u).lerp(d.lerp(c,u),v)
                # Lebar kain menyusut ke puncak, begitu pula kedalaman perutnya.
                if triangle:
                    full = (1-v)*(.23+3.15*v)
                else:
                    full = sin(pi*(.115+.885*v))**.85
                draft = 4*u*(1-u)*(1.17-.34*u)
                p += normal*(depth*full*draft)
                if not triangle:
                    p += normal*(.42*u*u*sin(pi*v))
                foot = .23 if triangle else sin(pi*.115)**.85
                p.y += (.45*sin(pi*u)-normal.y*depth*foot*draft)*(1-v)
                k = len(points)
                if i==0 or j in (0,2*m) or i==2*n:
                    pins.append(k)
                points.append(bl(p))
                if i and j:
                    faces.append((k-stride-1,k-stride,k,k-1))
    mesh = bpy.data.meshes.new('pola')
    mesh.from_pydata(points,[],faces)
    cloth = bpy.data.objects.new('pola',mesh)
    bpy.context.collection.objects.link(cloth)
    grp = cloth.vertex_groups.new(name='ikat')
    grp.add(pins,1,'REPLACE')
    mod = cloth.modifiers.new('kain','CLOTH')
    mod.collision_settings.use_collision = False
    s = mod.settings
    s.quality, s.mass, s.air_damping = 6, .22, 6.
    s.vertex_group_mass, s.pin_stiffness = grp.name, 50
    s.tension_stiffness, s.compression_stiffness, s.shear_stiffness, s.bending_stiffness = 86, 74, 53, 1.4
    s.tension_damping, s.compression_damping, s.shear_damping, s.bending_damping = 14,14,12,3
    s.effector_weights.gravity = .015
    bpy.ops.object.effector_add(type='WIND', location=(0,-12,10), rotation=(-pi/2,0,0))
    wind = bpy.context.object
    wind.field.seed = 110
    wind.field.strength = 80
    for frame in range(1,33):
        scene.frame_set(frame)
    result = cloth.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    grids = []
    for first,stride,n,m,a,b,c,d,normal in panels:
        rest = []
        offset = np.zeros((m+1,n+1))
        for j in range(m+1):
            row = []
            for i in range(n+1):
                k = first+2*(i+j*stride)
                row.append(ship(points[k]))
                offset[j,i] = (ship(result.vertices[k].co)-row[-1]).dot(normal)
            rest.append(row)
        # Haluskan simpangan angin saja agar tepi ikat tetap di tempat.
        for _ in range(12):
            offset[1:-1,1:-1] = (offset[:-2,1:-1]+offset[2:,1:-1]+offset[1:-1,:-2]+
                                  offset[1:-1,2:]+4*offset[1:-1,1:-1])/8
        grid = []
        for j,row in enumerate(rest):
            line = []
            v = j/m
            for i,p in enumerate(row):
                u = i/n
                crease = 0
                for t in (u,1-u):
                    r = (t*t+v*v)**.5
                    crease += .012*sin(30*(v-t))*smooth(r,.31,.06)*smooth(t,0,.11)*smooth(v,0,.11)
                line.append(p+normal*(.26*offset[j,i]+crease))
            grid.append(line)
        rise = grid[0][n//2].y-a.lerp(b,(n//2)/n).y
        assert abs(rise-.45)<.025,rise
        for p,q in zip((grid[0][0],grid[0][-1],grid[-1][-1],grid[-1][0]),(a,b,c,d)):
            assert (p-q).length<.0001,(p,q)
        grids.append(grid)

    for o in (cloth,wind):
        bpy.data.objects.remove(o,do_unlink=True)
    scene.frame_set(1)
    return grids

grids = simulate()
maps = tekstur.build()
log('tekstur')

TEAK, DARK, OAK, PALE = 'ae6035', '573121', '81422a', 'd6a56d'
IVORY, GOLD, BRASS, INK, BLUE = 'f9edd1','efac3e','d19147','133f47','17616a'
IRON, HEMP, TAR = '303236', 'c5a571', '674531'
X,Y,Z = V((1,0,0)), V((0,1,0)), V((0,0,1))
BASIS = (X,Y,Z)

@lru_cache(None)
def linear(hexcode):
    return tuple(((c/255+.055)/1.055)**2.4 for c in bytes.fromhex(hexcode))

class Part:
    def __init__(self, name):
        self.name = name
        self.pos, self.tint, self.faces, self.uv, self.motion = [], [], [], [], []
        self.count = 0
        self.seams = []

    def point(self,p,color,uv=(0,0),weight=(0,0)):
        self.pos.append(bl(p))
        self.tint.append((*linear(color),1))
        self.uv.append(uv)
        if self.name == 'layar':
            # glTF membalik V saat ekspor.
            self.motion.append((weight[0],1-weight[1]))
        return len(self.pos)-1

    def face(self,indices,flip=False):
        self.faces.append(indices[::-1] if flip else indices)
        self.count += len(indices)-2

    def patch(self,rows,flip=False):
        for a,b in zip(rows,rows[1:]):
            for i in range(1,len(a)):
                self.face((a[i-1],a[i],b[i],b[i-1]),flip)

    def object(self):
        mesh = bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.pos,[],self.faces,shade_flat=False)
        mesh.update()
        mesh.set_sharp_from_angle(angle=radians(54))
        # Ratakan normal pada sambungan UV dan beri bidang lebar bobot lebih besar.
        if self.seams:
            normals = [v.normal.copy() for v in mesh.vertices]
            for a,b in self.seams:
                normals[a] = normals[b] = (normals[a]+normals[b]).normalized()
            mesh.normals_split_custom_set_from_vertices(normals)
        obj = bpy.data.objects.new(self.name,mesh)
        bpy.context.collection.objects.link(obj)
        if self in (wood,table):
            weighted = obj.modifiers.new('bidang','WEIGHTED_NORMAL')
            weighted.keep_sharp = True
            weighted.weight = 44
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.modifier_apply(modifier=weighted.name)
        idx = np.empty(len(mesh.loops),np.int32)
        mesh.loops.foreach_get('vertex_index',idx)
        if self.name != 'tali':
            layers = [self.uv,self.motion] if self.motion else [self.uv]
            for i,data in enumerate(layers):
                uv = mesh.uv_layers.new(name='UV'+str(i),do_init=False)
                uv.data.foreach_set('uv',np.asarray(data,'f')[idx].ravel())
        colors = mesh.color_attributes.new('warna','FLOAT_COLOR','CORNER')
        mesh.color_attributes.active_color = colors
        self.base = np.asarray(self.tint,'f')[idx]
        colors.data.foreach_set('color',self.base.ravel())
        self.obj = obj
        return obj

parts = [Part(k) for k in ('kayu','tiang','layar','tali','meja')]
wood, spar, sail, cord, table = parts

def budget(label):
    log(label, [p.count for p in parts], sum(p.count for p in parts[:-1]))

def capped(part,ring,points,color,flip):
    # Tutup terpisah supaya normal tepi tetap tegak.
    part.face([part.point(p,color,(.21+.08*cos(tau*i/len(ring)),.062+.043*sin(tau*i/len(ring))))
               for i,p in enumerate(points)],flip)

def axis_frame(direction):
    a = V(direction).normalized()
    b = a.cross(Z if abs(a.z)<.85 else X).normalized()
    return a,b,a.cross(b)

def tube(a,b,profile,color,part=spar,n=10,caps=True):
    a, b = V(a), V(b)
    length = (b-a).length
    axis, e, f = axis_frame(b-a)
    ring = [e*cos(tau*i/n)+f*sin(tau*i/n) for i in range(n+1)]
    rows = []
    for t,r in profile:
        pts = [a.lerp(b,t)+r*d for d in ring]
        rows.append([part.point(p,color,(t*length/2.4, i/n if part==spar else .014+i/n*.095)) for i,p in enumerate(pts)])
        part.seams.append((rows[-1][0],rows[-1][-1]))
        if caps and t in (0,1):
            capped(part,ring[:-1],pts[:-1],color,t==0)
    part.patch(rows)

def pole(a,b,r,color=PALE,n=10,r1=None,part=spar,caps=True):
    tube(a,b,[(0,r),(1,r if r1 is None else r1)],color,part,n,caps)

def post(at,h,r,color,n=8,part=spar):
    pole(at,V(at)+Y*h,r,color,n,part=part)

lines = []
def rope(a,b,r=.021,color=HEMP,n=5,edge=False):
    if not edge:
        lines.append((V(a),V(b)))
    if min(a[1],b[1])>max(deckY(a[0]),deckY(b[0]))+4:
        n = 3 if r<=.025 else 4
    pole(a,b,r,color,n,part=cord,caps=False)

def box(at,size,color,bevel=.012,axes=BASIS,part=wood):
    k = max(range(3),key=lambda i:size[i])
    a,b,c = (axes[(k+i)%3] for i in range(3))
    l,h,w = (size[(k+i)%3]/2 for i in range(3))
    e = min(bevel,.63*min(h,w))
    section = [(-h+e,-w),(h-e,-w),(h,-w+e),(h,w-e),(h-e,w),(-h+e,w),(-h,w-e),(-h,-w+e)] if e else [(-h,-w),(h,-w),(h,w),(-h,w)]
    rows = []
    for x in (-l,l):
        pts = [V(at)+x*a+y*b+z*c for y,z in section]
        cap = [part.point(p,color,(y/2.4, .062+z/max(1.76,19*w) if w<.24 else z/1.76))
               for p,(y,z) in zip(pts,section)]
        part.face(cap,x<0)
        row = []
        for i,(p,(y,z)) in enumerate(zip(pts,section)):
            j = i//2 if e else i
            transverse = (y,z,-y,-z)[j]
            half = (h,w,h,w)[j]
            v = .0625+transverse/max(1.76,19*half) if half<.25 else transverse/1.76
            if not e:
                q = pts[(i+1)%4]
                row.extend([part.point(p,color,(x/2.4,v)),part.point(q,color,(x/2.4,.125-v if half<.25 else -v))])
            else:
                row.append(part.point(p,color,(x/2.4,v)))
        rows.append(row)
    if e:
        part.patch([row+[row[0]] for row in rows])
    else:
        a,b = rows
        for i in range(0,8,2):
            part.face((a[i],a[i+1],b[i+1],b[i]))

def bar(a,b,w,h,color,bevel=.009,part=wood):
    a,b = V(a),V(b)
    box((a+b)*.5,((b-a).length,w,h),color,bevel,axis_frame(b-a),part)

def yaw(angle):
    return (X*cos(angle)-Z*sin(angle), Y, Z*cos(angle)+X*sin(angle))

def slope(x):
    d = (sheer(x+.01)-sheer(x-.01))*50
    a = V((1,d,0)).normalized()
    return a,Z.cross(a),Z

def cover(xs,section,s,color,planks=0,flip=False):
    rows = []
    for j,fn in enumerate(section):
        v = j/(len(section)-1)
        rows.append([wood.point((x,y,s*z),color,(x/2.4,v*planks/8 if planks else .013+v*.099))
                     for x in xs for y,z in [fn(x)]])
    wood.patch(rows,(s<0)!=flip)

def trim(xs,s,path,color):
    # Profil tertutup dilihat dari buritan, berawal dari sudut bawah sisi luar.
    cover(xs,path+[path[0]],s,color)

def hull():
    xs = [-13+.6*i for i in range(45)]
    xs[-1] = BOW
    def water(x):
        return min(sheer(x)-.34,max(.30,keel(x)+.045))
    for s in (-1,1):
        def surface(y,offset=0):
            return lambda x:(y(x),side(x,y(x))+offset)
        def between(a,b,t):
            return lambda x:a(x)+(b(x)-a(x))*t
        cover(xs,[surface(between(keel,water,t)) for t in (0,.055,.17,.34,.55,.77,1)],s,INK,6)
        end = lambda x:sheer(x)-.29
        for i,col in enumerate(('934929','a4552b','af6030','a55730','bb6a35','b16232')):
            edge = lambda t:between(water,end,(i+t)/6)
            cover(xs,[surface(edge(0),.032),surface(edge(.09),.038),surface(edge(1),0)],s,col,1)
            cover(xs,[surface(edge(0),-.004),surface(edge(0),.032)],s,DARK)
        def band(d,off=0):
            return surface(lambda x:sheer(x)+d,off)
        def wale(a,b,w,color):
            trim(xs,s,[band(a,.013),band(a+.028,w),band(b-.024,w),band(b,.013),band(b,-.025),band(a,-.025)],color)
        wale(-.44,-.1,.116,DARK)
        cover(xs,[band(-.33,.119),band(-.28,.119)],s,GOLD)
        cover(xs,[band(-.125),band(.62)],s,IVORY,3)
        cover(xs,[band(.59,.032),band(.81,.032)],s,GOLD,1)
        cover(xs,[band(.55),band(.55,.022)],s,BLUE)
        cover(xs,[band(.55,.022),band(.62,.032)],s,BLUE)
        def inside(d):
            return lambda x:(sheer(x)+d,max(.01,beam(x)-.12))
        cover(xs,[inside(-.12),inside(.045),inside(.68),inside(.82)],s,'edb876',4,True)
        cover(xs,[inside(.78),band(.78,.05)],s,OAK,0,True)
        def cap(y,z):
            return lambda x:(rail(x)+y,(beam(x)-.17 if z<0 else side(x,rail(x))+.09)+z)
        trim(xs,s,[cap(-.04,.008),cap(.062,.008),cap(.096,0),cap(.096,-.02),cap(.073,-.044),cap(-.04,-.044)],DARK)
        def way(d,z):
            return lambda x:(deckY(x,max(.005,beam(x)-z))+d,max(.005,beam(x)-z))
        cover(xs,[way(.018,.12),way(.021,.33),way(.009,.36),way(-.013,.36)],s,OAK)
        def lining(d,z):
            return lambda x:(sheer(x)+d,max(.005,beam(x)-z))
        cover(xs,[lining(.009,.147),lining(.104,.147),inside(.122)],s,DARK,0,True)
        cover(xs,[lining(.633,.144),lining(.703,.144)],s,TEAK,0,True)
        cover(xs,[cap(.098,-.014),cap(.098,-.045)],s,BRASS)
        cover(xs,[cap(.098,.002),cap(.098,.027)],s,TEAK,0,True)
        for i in range(21):
            x = -12.32+i*1.17
            z = s*(beam(x)-.172)
            box((x,sheer(x)+.355,z),(.135,.88,.124),OAK,.017)
            if -6<x<10:
                for dy in (.16,.602):
                    bolt = V((x,sheer(x)+dy,z-s*.056))
                    pole(bolt,bolt-Z*s*.023,.026,BRASS,6,.02)
                box((x,sheer(x)+.735,z),(.172,.06,.15),DARK,0)
        top = []
        for i in range(8):
            x = STERN+.05+.58*i
            z = s*(side(x,rail(x))-.05)
            y = rail(x)
            baluster(x,y,z)
            top.append(V((x,y+.66,z)))
        for a,b in zip(top,top[1:]):
            bar(a,b,.13,.16,DARK,.018)
    # Tambah baris dekat tepi geladak agar bayangan tidak merambat ke tengah.
    rows = []
    for f in (-1,-.96,-.89,-.78,-.6,-.4,-.2,0,.2,.4,.6,.78,.89,.96,1):
        rows.append([wood.point((x,deckY(x,z),z),'e09a52',(x/2.4,z/1.76+.0625))
                     for x in xs for z in [f*max(.01,beam(x)-.096)]])
    wood.patch(rows,True)
    x = STERN
    rows = []
    for i in range(13):
        y = keel(x)+(rail(x)-keel(x))*i/12
        rows.append([wood.point((x,y,s*max(.004,side(x,y))),TEAK,(s*side(x,y)/2.4,y/1.76)) for s in (-1,1)])
    wood.patch(rows)
    for y,h,w,col in ((.84,.13,5.04,DARK),(.66,.21,4.9,GOLD),(.25,.62,4.81,IVORY),(-.27,.36,4.94,DARK),(-.27,.065,4.98,GOLD)):
        box((x-.015,sheer(x)+y,0),(.24 if h>.07 else .26,h,w),col,.015)
    for i in range(-4,5):
        baluster(x+.05,rail(x),i*.5)
    box((x+.05,rail(x)+.66,0),(.16,.13,4.9),DARK)
    for a,b in zip(xs,xs[1:]):
        if b<=-9.4 or a>=9.1:
            bar((a,keel(a),0),(b,keel(b),0),.225,.246,DARK if a>10 else INK,0)
    bar((13.33,4.58,0),(13.38,6.115,0),.26,.32,DARK,.035)
    box((13.38,6.065,0),(.27,.1,.35),GOLD)
    bar((-12.97,2.19,0),(-10.73,-.74,0),.28,.35,DARK)
    bar((-12.05,1.26,0),(-11.81,-1.4,0),.28,.32,IRON)
    box((-12.56,-.07,0),(1.06,2.39,.165),INK,.04)
    box((-12.44,1.26,0),(.96,.45,.183),TEAK,.02)
    box((-11.67,.277,0),(.35,1.758,.234),DARK)
    for y in (-.87,.15,.88):
        box((-12.43,y,0),(1.27,.127,.21),BRASS)
    budget('lambung')

def baluster(x,y,z):
    tube((x,y+.06,z),(x,y+.64,z),[(0,.065),(.2,.064),(.34,.042),(.54,.063),(.8,.033),(.9,.062),(1,.062)],PALE,spar,6,False)

hull()

def loop(center,e,f,r,t,color,part=cord,n=20,m=5,spiral=0):
    axis = e.cross(f).normalized()
    rows = []
    for j in range(m+1):
        v = tau*j/m
        row = []
        for i in range(n+1):
            u = tau*i/n
            d = e*cos(u)+f*sin(u)
            p = center+(r+t*cos(v))*d+axis*(t*sin(v)+spiral*i/n)
            row.append(part.point(p,color,(u*r/2.4,.015+.094*j/m)))
        rows.append(row)
        if not spiral:
            part.seams.append((row[0],row[-1]))
    part.patch(rows)

def lantern(at):
    p = V(at)
    post(p,.278,.106,'ffd584',8)
    tube(p-Y*.06,p+Y*.02,[(0,.073),(.65,.137),(1,.131)],IRON,spar,8)
    tube(p+Y*.27,p+Y*.423,[(0,.15),(.16,.15),(.7,.061),(1,.055)],BRASS,spar,8)
    for i in range(4):
        post(p+.11*(X*cos(i*pi/2)+Z*sin(i*pi/2)),.29,.014,IRON,5)
    loop(p+Y*.478,Y,Z,.066,.013,IRON,spar,10,4)

def cabin():
    h = deckY(-8)
    def wall(x,y,z,w,l,d,col,e=.009):
        box((x,h+y,z),(w,l,d),col,e)
    wall(-8,.85,0,4.6,1.75,3.7,IVORY)
    wall(-8,-.14,0,4.59,.37,3.68,DARK)
    wall(-8,1.8,0,5.1,.12,4.2,DARK,.024)
    wall(-8,1.9,0,4.7,.1,3.8,TEAK)
    wall(-8,.3,0,4.66,.16,3.76,GOLD)
    wall(-8,.14,0,4.65,.17,3.75,BLUE)
    for x in (-10.21,-9.06,-7.96,-6.86,-5.79):
        wall(x,1.676,0,.145,.174,4.11,OAK)
    for s in (-1,1):
        for x in (-10.22,-5.78):
            wall(x,.867,s*1.81,.231,1.73,.2,TEAK)
        wall(-8,1.57,s*1.86,4.64,.093,.081,BLUE)
        for x in (-9.4,-8,-6.6):
            wall(x,1.08,s*1.87,.86,.7,.06,DARK)
            wall(x,1.08,s*1.905,.7,.55,.025,INK,0)
            for dx in (-.36,0,.36):
                wall(x+dx,1.08,s*1.93,.054,.6,.06,PALE,0)
            for dy in (-.29,.29):
                wall(x,1.08+dy,s*1.93,.84,.076,.12,TEAK)
            wall(x,1.155,s*1.929,.71,.033,.05,PALE,0)
    wall(-5.68,.8,.7,.06,1.45,.86,DARK)
    for z in (.24,1.16):
        wall(-5.627,.772,z,.124,1.57,.096,OAK)
    wall(-5.614,1.553,.7,.143,.11,1.09,TEAK)
    for y in (.475,1.145):
        wall(-5.646,y,.7,.027,.596,.69,TEAK)
        wall(-5.623,y,.7,.036,.468,.57,OAK)
    pole((-5.61,h+.815,.395),(-5.51,h+.815,.395),.049,BRASS,8)
    wall(-5.45,-.058,.7,.57,.246,1.037,TEAK)
    wall(-5.6,1.559,-.32,.31,.057,.067,IRON)
    lantern((-5.48,h+1.014,-.32))
    wall(-5.68,1.027,-1.18,.074,.798,.806,DARK)
    wall(-5.635,1.027,-1.18,.04,.66,.652,INK)
    wall(-5.601,1.027,-1.18,.044,.699,.056,PALE)
    wall(-5.601,1.11,-1.18,.044,.056,.698,PALE)
    hub = V((-11.4,deckY(-11.4)+1.09,0))
    box(hub+X*.19-Y*.58,(.294,1.29,.31),OAK,.038)
    pole(hub-X*.14,hub+X*.375,.122,DARK,12)
    pole(hub-X*.17,hub-X*.129,.086,BRASS,10)
    loop(hub,Y,Z,.529,.055,TEAK,spar,24,7)
    loop(hub-X*.05,Y,Z,.529,.012,GOLD,spar,24,4)
    for i in range(8):
        d = Y*cos(i*pi/4)+Z*sin(i*pi/4)
        tube(hub,hub+d*.742,[(0,.046),(.54,.025),(.74,.04),(.82,.028),(.95,.045),(1,.032)],OAK,spar,7)
    budget('rumah')

def coil(x,z,r):
    a,b,c = slope(x)
    p = V((x,deckY(x,z),z))+.031*b
    for i in range(3):
        loop(p+b*i*.054,c,a,r,.031,HEMP,cord,14 if x<0 else 16,4,.054)
    for d in (-1,1):
        loop(p+d*r*c+b*.08,c,b,.084,.017,TAR,cord,8,3)

def barrel(x,z):
    p = V((x,deckY(x,z)-.037,z))
    tube(p,p+.969*Y,[(0,.308),(.24,.357),(.5,.37),(.76,.357),(1,.308)],TEAK,spar,14)
    for y,r in ((.09,.335),(.311,.37),(.683,.37),(.91,.334)):
        pole(p+Y*(y-.029),p+Y*(y+.029),r,IRON,14,part=spar,caps=False)
    loop(p+.971*Y,X,Z,.293,.023,OAK,spar,14,4)
    post(p+.966*Y+X*.165,.019,.041,DARK)

def fittings():
    p = V((.662,deckY(.6),0))
    box(p+.17*Y,(2.4,.48,2.1),TEAK,.024)
    box(p+.44*Y,(2.6,.08,2.3),DARK,.021)
    box(p+.486*Y,(2.31,.021,2.01),IRON,0)
    for s in (-1,1):
        box(p+.51*Y+s*1.073*Z,(2.53,.09,.116),OAK)
        box(p+.51*Y+s*1.201*X,(.116,.09,2.101),OAK)
        for dx in (-.84,.84):
            box(p+.228*Y+s*1.065*Z+dx*X,(.112,.401,.048),IRON)
    for i in range(-7,8):
        box(p+.516*Y+X*i*.153,(.104,.049,2.062),TEAK,0)
    for j in range(-5,6):
        box(p+.51*Y+Z*j*.179,(2.33,.039,.072),PALE,0)
    coil(-11.8,-1.37,.343)
    coil(2.7,1.9,.36)
    coil(6.7,-1.95,.294)
    for x,z in [(-4.41,2.22),(-5.198,2.45),(7.27,1.84)]:
        barrel(x,z)
    p = V((8.83,deckY(8.83)+.619,0))
    for s in (-1,1):
        box(p-.264*Y+s*.729*Z,(.42,.98,.17),OAK,.027)
        box(p-.569*Y+s*.729*Z,(1.235,.175,.307),DARK,.023,slope(p.x))
        pole(p+s*.796*Z,p+s*1.16*Z,.171,TEAK,10,.205)
        pole(p+s*1.138*Z,p+s*1.21*Z,.224,IRON,10)
        bar(p+s*1.185*Z-Y*.32,p+s*1.185*Z+Y*.47,.06,.062,PALE)
    pole(p-.744*Z,p+.744*Z,.279,TEAK,12)
    for i in range(6):
        loop(p+Z*(i-2.5)*.071,X,Y,.291,.039,HEMP,cord,12,4)
    # Jangkar tergantung di luar pipi haluan.
    x = 10.05
    a = V((x,rail(x)-.256,side(x,rail(x))+.23))
    d = V((-.36,0,.933))
    b = a-1.51*Y
    loop(a,X,Y,.141,.046,IRON,spar,12,5)
    pole(a-.115*Y,b,.072,IRON,8)
    pole(a-.364*Y-d*.59,a-.364*Y+d*.59,.061,OAK,7)
    for s in (-1,1):
        mid = b+.09*Y+s*.342*X
        tip = b+.423*Y+s*.559*X
        pole(b,mid,.077,IRON,7)
        pole(mid,tip,.076,IRON,7)
        pole(tip-.062*Y,tip+.201*Y,.139,IRON,5,.014)
    fair = V((x,rail(x)+.155,side(x,rail(x))))
    pole(fair-.15*Y,fair+.039*Y,.098,IRON)
    rope(p+.294*Y,fair,.045)
    rope(fair,a+Y*.116,.045)
    budget('perlengkapan')

def furniture():
    origin = V((-1.75,deckY(-1.75),-1.55))
    def plank(at,size,color,bevel=.008):
        box(origin+V(at),size,color,bevel,BASIS,table)
    plank((0,.82,0),(1.7,.07,1.05),PALE,.015)
    for s in (-1,1):
        plank((0,.733,s*.403),(1.44,.137,.057),OAK)
        plank((s*.72,.733,0),(.059,.137,.801),OAK)
        for t in (-1,1):
            foot = min(0.,deckY(origin.x+s*.72,origin.z+t*.4)-origin.y-.009)
            plank((s*.72,.4+foot/2,t*.4),(.09,.8-foot,.09),DARK)
            plank((s*.72,.615,t*.4),(.1,.054,.1),BRASS)
    axes = yaw(.22)
    a,b,c = axes
    center = origin-.05*X+.885*Y
    def book(x,y,z,l,h,w,col):
        box(center+x*a+y*b+z*c,(l,h,w),col,.003,axes,table)
    for s in (-1,1):
        book(0,s*.02,0,.62,.01,.46,INK)
        book(0,.027,s*.194,.538,.004,.005,GOLD)
        book(.269*s,.027,0,.005,.004,.39,GOLD)
    book(0,0,0,.60,.03,.44,IVORY)
    book(-.3,0,0,.022,.05,.46,BLUE)
    book(0,.028,0,.362,.005,.219,BRASS)
    book(0,.031,0,.34,.006,.2,IVORY)
    book(.256,.001,0,.05,.056,.47,GOLD)

cabin()
fittings()
furniture()

sail_edges = set()

def canvas():
    for k,(grid,pattern) in enumerate(zip(grids,cuts())):
        a,b,c,d,n,m,depth = pattern
        width, height = (V(b)-V(a)).length,(V(d)-V(a)).length
        rows = []
        # Kelim sempit mengikuti gerak layar di shader.
        hem = [a.lerp(b,.16) for a,b in zip(grid[0],grid[1])]
        check_grid([grid[0],hem]+grid[1:])
        for v,line in [(0,grid[0]),(.16/m,hem)]+[(j/m,grid[j]) for j in range(1,m+1)]:
            row = []
            for i,p in enumerate(line):
                u = i/n
                dist = min(u*width,(1-u)*width,v*height,(1-v)*height)
                tint = ('bd904e' if v==0 else 'e5c591') if dist<.01 else ('fff7e5' if k%2 else 'ffefd3')
                weight = smooth(u,0,.72)*smooth(1-v,0,.54)
                weight += .51*sin(pi*u)*(1-v)**2
                weight *= smooth(1-u+v,0,.26)
                if k not in (0,2):
                    weight *= .65*smooth(1-u,0,.38)*(1-v)
                # Jahitan miring di layar segitiga mengikuti potongan tepi depan.
                uv = ((u*width*(1-.965*v if k not in (0,2) else 1)+.24)/3.2,v*height/3.2)
                row.append(sail.point(p,tint,uv,(clamp(weight),v)))
            rows.append(row)
        sail.patch(rows)
        for row in rows:
            sail_edges.add(row[0])
        sail_edges.update(rows[-1])
        sail_edges.add(rows[0][-1])
    flag_start = len(sail.pos)
    rows = []
    for j in range(5):
        v = j/4
        row = []
        for i in range(17):
            u = i/16
            p = (-4.058-u*2.3,21.32-v*.555*(1-.86*u)-.24*u+.07*sin(8*u)*u,-sin(6*u)*.206*u-.21*sin(pi*u))
            row.append(sail.point(p,'ffb022',(.02+u*.19,v*.21),(u,1-v)))
        rows.append(row)
    sail.patch(rows)
    sail_edges.update(range(flag_start,len(sail.pos),17))

def block(p,r=.109,direction=Y):
    axis = direction.normalized()
    front = (Z-axis*Z.dot(axis)).normalized()
    right = axis.cross(front)
    sides = 10 if r>.11 and p.x>-10 else 7
    def wheel(a,b,radius,color):
        pole(p+front*r*a,p+front*r*b,r*radius,color,sides if color!=BRASS else 6,part=cord)
    wheel(-.29,.29,.83,IRON)
    for s in (-1,1):
        tube(p+front*r*.22*s,p+front*r*.57*s,[(0,.805*r),(.75,.799*r),(1,.696*r)],TEAK,cord,sides)
        wheel(.555*s,.594*s,.429,DARK)
        wheel(.59*s,.678*s,.238,BRASS)
        for t in (-1,1):
            bar(p+front*r*.47*s+axis*r*.41*t,p+axis*r*1.23*t,.043,.04,OAK,0,cord)
    for t in (-1,1):
        pole(p+axis*t*r*1.034,p+axis*t*r*1.44,r*.38,TAR,6,part=cord)
    if r>.11:
        for s in (-1,1):
            a = p+axis*r*s*1.42
            b = p+right*r*.84
            rope(a,b,.019,HEMP,6)

def shrouds(x,head):
    for s in (-1,1):
        top = V((x-.16,head+.91,s*.14))
        feet = []
        channel = x<0 and s<0
        if channel:
            box((-1.41,3.06,-3.871),(1.72,.128,.573),DARK,.022,slope(-1.41))
        for dx in ((1.69,2.29,2.89) if channel else ((-.04,.85,1.72) if s<0 else (-1.72,-.78,.22))):
            fx = x+dx
            a = V((fx,rail(fx)+.064,s*(side(fx,rail(fx))-.015)))
            if channel:
                a = V((fx,3.12-(fx+1.41)*.025,-4.072))
                bar(a,(fx,sheer(fx)-.23,-beam(fx)-.115),.092,.068,IRON)
            axis = (top-a).normalized()
            low,high = a+.136*axis,a+.534*axis
            bar(a-Y*.077,low,.07,.084,IRON,0)
            for at in (low,high):
                tube(at-Z*.066,at+Z*.066,[(0,.094),(.5,.124),(1,.094)],DARK,cord,7 if s>0 else 8)
                # Di dalam katrol hanya ujung pengikat yang tampak.
                for i in (-1,0,1):
                    for sign in (-1,1):
                        p = at+X*i*.047+Z*sign*.067
                        sides = 4 if s>0 else 5
                        disc = [p+.018*(X*cos(tau*j/sides)+Y*sin(tau*j/sides)) for j in range(sides)]
                        capped(cord,disc,disc,HEMP,sign<0)
            for i in (-1,0,1):
                rope(low+i*.062*X,high+i*.062*X,.014,HEMP,3)
            rope(high,top,.028,TAR,6)
            pole(high+.1*axis,high+.183*axis,.041,HEMP,5,part=cord)
            feet.append(high)
        for i in range(18):
            t = (i+.75)*.046
            a,b,c = (f.lerp(top,t) for f in feet)
            if a.y>deckY(x)+4:
                rope(a,c,.014,'937351',3)
            else:
                rope(a,b,.014,'937351',4)
                rope(b,c,.014,'937351',4)

def cleat(x,s):
    p = V((x,rail(x)+.095,s*(side(x,rail(x))-.04)))
    a,b,c = slope(x)
    for i in (-1,1):
        post(p+i*a*.085-.035*Y,.141,.037,IRON,6)
    pole(p-.219*a+.092*Y,p+.219*a+.092*Y,.041,BRASS,8)
    return p+.087*Y

def mast_foot(x):
    y = deckY(x)
    p = V((x-.041,y,0))
    winding = (20,6) if x<0 else (16,5)
    for i in range(5):
        loop(p+Y*(1.327+.045*i),Z,X,.229,.024,HEMP,cord,*winding)
    for dy in (1.274,1.594):
        for i in range(9):
            d = X*cos(tau*i/9)+Z*sin(tau*i/9)
            pole(p+dy*Y+d*.236,p+dy*Y+d*.259,.017,BRASS,6,.013)
    post(p+Y*1.241,.062,.247,OAK,16)
    post(p+Y*1.56,.07,.243,OAK,16)
    box(p+.077*Y,(.771,.174,.768),DARK,.028,slope(x))
    for dy,r,h,color in ((.15,.314,.149,IRON),(.293,.303,.046,BRASS),(.34,.269,.13,OAK),(.48,.271,.024,GOLD)):
        post(p+Y*dy,h,r,color,16)
    # Rak pasak depan dan belakang terikat dengan dua pipi penyangga.
    for s in (-1,1):
        box(p+s*.313*Z+.429*Y,(.17,.92,.105),OAK,.016)
        box(p+s*.338*X+.846*Y,(.155,.101,.906),TEAK,.016)
        box(p+s*.338*Z+.846*Y,(.59,.101,.127),TEAK)
        for z in (-.302,-.101,.101,.302):
            a = p+s*.338*X+z*Z+.655*Y
            tube(a,a+.4*Y,[(0,.021),(.6,.025),(.7,.045),(.92,.041),(1,.026)],PALE,spar,7)
    hand = 1 if x<0 else -1
    q = p+X*(.479*hand)+Y*.555+Z*.19
    for i in range(3):
        loop(q+X*(.039*i*hand),Z,Y*1.5,.134,.021,'d1b284',cord,15,4)
    start = p+hand*X*.338+.974*Y+.101*Z
    rope(start,q+Y*.201,.022)
    loop(start,Z,X,.054,.021,HEMP,cord,9,4)
    loop(q+.036*hand*X+.201*Y,Y,X,.064,.019,TAR,cord,9,4)
    return p+.338*X-.302*Z+.94*Y

def sheet(a,b):
    # Tiga pilin pada tali yang lewat di depan kamera Mitra.
    lines.append((a,b))
    axis,e,f = axis_frame(b-a)
    rows = []
    for j in range(71):
        row = []
        for i in range(10):
            t = tau*(i/9+j/18)
            d = cos(t)*e+sin(t)*f
            col = ('a48152','ebce99','d4b787')[i%3]
            row.append(cord.point(a.lerp(b,j/70)+d*(.026 if i%3==0 else .03),col))
        rows.append(row)
        cord.seams.append((row[0],row[-1]))
    cord.patch(rows)

def rig():
    ends = []
    for i,(x,top,gaff) in enumerate(MASTS):
        a,b = V((x,-.5,0)), V((x-.25,top,0))
        def mast(y):
            return a.lerp(b,(y+.5)/(top+.5))
        tube(a,b,[(t,.24-t*.13) for t in (0,.12,.16,.2,.25,.34,.46,.62,.76,.9,1)],PALE,spar,18)
        ends.append(mast_foot(x))
        for h,r in ((gaff-.4,.183),(gaff+.85,.181),(top-.235,.128)):
            post(mast(h),.161,r,DARK,12)
            post(mast(h+.12),.032,r+.007,GOLD,12)
        shrouds(x,gaff)
        g = grids[2*i]
        k = g[-1][-1]
        throat,peak = V((x-.186,gaff+.111,-.112)),k+V((-.4,.353,-.12))
        pole(throat,peak,.121,PALE,12,.071)
        for j in range(1,len(g[-1]),2):
            rope(g[-1][j],throat.lerp(peak,.02+.93*j/(len(g[-1])-1)),.018,TAR,4)
        for j in range(0,len(g),4):
            rope(g[j][0],mast(g[j][0].y),.021,TAR)
        upper = grids[2*i+1]
        for start in (upper[0][0],upper[-1][0]):
            rope(start,mast(start.y),.023,TAR)
        rope(upper[0][-1],k,.023,TAR)
        rope(mast(top-.51),k,.024)
    for i,end in enumerate((ends[1],cleat(-12.4,-1))):
        corner = grids[2*i][0][-1]
        if i==0:
            sheet(corner,end)
        else:
            rope(corner,end,.029)
        block(end.lerp(corner,.184),.126,corner-end)
        if i==0:
            loop(end,Z,X,.052,.022,HEMP,cord,9,4)
            loop(end+Y*.042,Z,X,.05,.022,HEMP,cord,9,4)
    rope((4.36,19.3,0),(-3.94,20.8,0),.026)
    rope((-3.94,20.45,0),(-12.95,rail(-13)+.661,0),.024)
    a,b = V((10.2,4.05,0)),V((20.4,7.3,0))
    pole(a,b,.19,PALE,14,.09)
    def sprit(x):
        return a.lerp(b,(x-a.x)/10.2)
    for s in (-1,1):
        rope(sprit(18.6),cleat(11.6,s),.028)
    rope(sprit(19.8),(12.5,1.75,0),.033)
    for idx,(x,y,h,c,l) in enumerate(JIBS):
        g = grids[4+idx]
        pole(sprit(x-.128),sprit(x+.119),.201-(x-10.2)*.01,TAR,7,part=cord)
        rope(sprit(x),g[0][0],.036)
        rope(g[-1][0],(4.6-.25*(h+.5)/20.1,h,0),.029)
        # Tali tepi mengikuti garis ikat layar cucur sampai ke tiang.
        rope(g[0][0],g[-1][0],.024,'a98152',5,edge=True)
        jib_end = cleat(c-1.6,-1)
        rope(g[0][-1],jib_end,.026)
        block(g[0][-1].lerp(jib_end,.105),.096,g[0][-1]-jib_end)
    budget('akhir')
    assert cord.count<=11000,cord.count

def check_lines():
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons(sail.pos,sail.faces)
    cross = [(f,g) for f,g in tree.overlap(tree) if not set(sail.faces[f]).intersection(sail.faces[g])]
    assert not cross,(len(cross),cross[:8],cross[-8:])
    solids = [BVHTree.FromPolygons(part.pos,part.faces) for part in (spar,cord,wood)]
    for part,other in zip((spar,cord,wood),solids):
        hits = tree.overlap(other)
        # Sentuhan tali pengikat di tepi kain dan pangkal panji disengaja.
        crossed = [f for f,g in hits if not sail_edges.intersection(sail.faces[f])]
        assert not crossed,(part.name,crossed[:20],ship(sail.pos[sail.faces[crossed[0]][0]]))
    for a,b in lines:
        d = (b-a).normalized()
        if (a-b).length < .095:
            continue
        hit = tree.ray_cast(bl(a+.046*d),bl(d),(a-b).length-.092)[0]
        assert hit is None,(a,b,hit)
    # Uji simpangan terjauh dari shader layar pada kedua sisi.
    normals = sail.obj.data.vertices
    for dist in (-.15,.15):
        points = [p+normals[i].normal*(dist*sail.motion[i][0]) for i,p in enumerate(sail.pos)]
        moved = BVHTree.FromPolygons(points,sail.faces)
        hits = [f for solid in solids for f,g in moved.overlap(solid) if not sail_edges.intersection(sail.faces[f])]
        crossing = [(f,g) for f,g in moved.overlap(moved) if not set(sail.faces[f]).intersection(sail.faces[g])]
        assert not hits and not crossing,(dist,hits,crossing)
    log('tujuh layar dan jalur tali aman')

canvas()
rig()
for part in parts:
    part.object()
check_lines()
log('mesh')

def bake_ao():
    mat = bpy.data.materials.new('bayangan')
    tree = mat.node_tree
    ao = tree.nodes.new('ShaderNodeAmbientOcclusion')
    ao.samples = 64
    ao.inputs['Distance'].default_value = .76
    emit = tree.nodes.new('ShaderNodeEmission')
    tree.links.new(ao.outputs[0],emit.inputs[0])
    tree.links.new(emit.outputs[0],tree.nodes.get('Material Output').inputs[0])
    for p in parts:
        p.obj.data.materials.append(mat)
    # Meja tidak boleh membekas saat disembunyikan.
    table.obj.hide_render = True
    for p in parts:
        obj = p.obj
        obj.hide_render = False
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.bake(type='EMIT', target='VERTEX_COLORS', use_selected_to_active=False)
        attr = obj.data.color_attributes['warna']
        pixels = np.empty_like(p.base)
        attr.data.foreach_get('color',pixels.ravel())
        log(p.name,'AO',np.percentile(pixels[:,0],[5,50,95]))
        floor = .69 if p is sail else .31
        p.base[:,:3] *= floor+(1-floor)*np.clip(pixels[:,:1],0,1)
        attr.data.foreach_set('color',p.base.ravel())
        obj.select_set(False)
    log('AO selesai')

def material(name):
    m = bpy.data.materials.new(name)
    m.use_backface_culling = name != 'layar'
    tree = m.node_tree
    bsdf = tree.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = {'layar':.94,'kayu':.77,'tiang':.8,'tali':.96}[name]
    bsdf.inputs['Base Color'].default_value = (1,1,1,1)
    if name in maps:
        color, relief = maps[name]
        tex = tree.nodes.new('ShaderNodeTexImage')
        tex.image = color
        tree.links.new(tex.outputs[0],bsdf.inputs['Base Color'])
        tex = tree.nodes.new('ShaderNodeTexImage')
        tex.image = relief
        normal = tree.nodes.new('ShaderNodeNormalMap')
        tree.links.new(tex.outputs[0],normal.inputs['Color'])
        tree.links.new(normal.outputs[0],bsdf.inputs['Normal'])
    return m

def read(path):
    with open(path,'rb') as f:
        assert f.read(4)==b'glTF'
        f.seek(12)
        size = int.from_bytes(f.read(4),'little')
        assert f.read(4)==b'JSON'
        return json.loads(f.read(size))

def bounds(glb):
    boxes = []
    for node in glb['nodes']:
        offset = np.array(node.get('translation',[0]*3))
        scale = np.array(node.get('scale',[1]*3))
        for prim in glb['meshes'][node['mesh']]['primitives']:
            a = glb['accessors'][prim['attributes']['POSITION']]
            unit = 32767 if a.get('normalized') else 1
            boxes.append([offset+np.array(a[k])*scale/unit for k in ('min','max')])
    return np.array([np.min(boxes,axis=0)[0],np.max(boxes,axis=0)[1]])

def verify(path):
    g = read(path)
    tris = {}
    assert len(g['nodes'])==len(parts)==len(g['scenes'][0]['nodes'])
    assert not g.get('animations') and not g.get('cameras')
    assert len(g['images'])==6
    for node in g['nodes']:
        name = node['name']
        assert not set(node)&{'children','translation','scale','rotation','matrix'}
        prim, = g['meshes'][node['mesh']]['primitives']
        mat = g['materials'][prim['material']]
        assert mat['name'] == ('kayu' if name=='meja' else name)
        assert mat.get('doubleSided',False)==(name=='layar')
        attrs = {'POSITION','NORMAL','COLOR_0'}
        if name!='tali':
            attrs.add('TEXCOORD_0')
            assert 'normalTexture' in mat and 'baseColorTexture' in mat['pbrMetallicRoughness']
        if name=='layar':
            attrs.add('TEXCOORD_1')
        assert attrs == set(prim['attributes']),(name,prim)
        tris[name] = g['accessors'][prim['indices']]['count']//3
    assert tris['tali']<=11000,tris
    assert set(tris)=={p.name for p in parts}
    assert all(tris[p.name]==p.count for p in parts)
    total = sum(tris.values())-tris['meja']
    assert total<=48000,total
    ref = bounds(read(ROOT.parents[1]/'public/aset/pinisi.glb'))
    log('GLB',tris,total,path.stat().st_size,'batas',bounds(g),'acuan',ref)
    assert np.max(np.abs(bounds(g)-ref))<.4

bake_ao()
mats = {p.name:material(p.name) for p in parts[:-1]}
for p in parts:
    p.obj.data.materials[0] = mats['kayu' if p==table else p.name]
path = OUT/'pinisi-mentah.glb'
bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_yup=True,
    export_vertex_color='ACTIVE',export_normals=True,export_texcoords=True,
    export_animations=False,export_cameras=False,export_lights=False)

def preview():
    for name,m in mats.items():
        tree = m.node_tree
        bsdf = tree.nodes.get('Principled BSDF')
        colors = tree.nodes.new('ShaderNodeVertexColor')
        colors.layer_name = 'warna'
        base = bsdf.inputs['Base Color']
        if base.is_linked:
            mix = tree.nodes.new('ShaderNodeMixRGB')
            mix.blend_type = 'MULTIPLY'
            mix.inputs[0].default_value = 1
            tree.links.new(base.links[0].from_socket,mix.inputs[1])
            tree.links.new(colors.outputs[0],mix.inputs[2])
            tree.links.new(mix.outputs[0],base)
        else:
            tree.links.new(colors.outputs[0],base)
        if name!='layar':
            facing = tree.nodes.new('ShaderNodeNewGeometry')
            cull = tree.nodes.new('ShaderNodeMixShader')
            tree.links.new(facing.outputs['Backfacing'],cull.inputs[0])
            tree.links.new(bsdf.outputs[0],cull.inputs[1])
            tree.links.new(tree.nodes.new('ShaderNodeBsdfTransparent').outputs[0],cull.inputs[2])
            tree.links.new(cull.outputs[0],tree.nodes.get('Material Output').inputs[0])
        if name=='layar':
            trans = tree.nodes.new('ShaderNodeBsdfTranslucent')
            tree.links.new(mix.outputs[0],trans.inputs[0])
            combine = tree.nodes.new('ShaderNodeMixShader')
            combine.inputs[0].default_value=.285
            tree.links.new(bsdf.outputs[0],combine.inputs[1])
            tree.links.new(trans.outputs[0],combine.inputs[2])
            tree.links.new(combine.outputs[0],tree.nodes.get('Material Output').inputs[0])
    scene.world = bpy.data.worlds.new('langit')
    t = scene.world.node_tree
    sky = t.nodes.new('ShaderNodeValToRGB')
    sky.color_ramp.elements[0].color = (1.47,1.256,.877,1)
    sky.color_ramp.elements[1].position = .5
    sky.color_ramp.elements[1].color = (.329,.661,.909,1)
    sep = t.nodes.new('ShaderNodeSeparateXYZ')
    t.links.new(t.nodes.new('ShaderNodeTexCoord').outputs['Normal'],sep.inputs[0])
    inv = t.nodes.new('ShaderNodeMath')
    inv.operation = 'MULTIPLY'
    inv.inputs[1].default_value = -1.5
    t.links.new(sep.outputs[2],inv.inputs[0])
    t.links.new(inv.outputs[0],sky.inputs[0])
    t.links.new(sky.outputs[0],t.nodes.get('Background').inputs[0])
    bpy.ops.object.light_add(type='SUN')
    sun = bpy.context.object
    sun.data.energy = 6.15
    sun.data.color = (1,.792,.52)
    sun.data.angle = .14
    bpy.ops.mesh.primitive_plane_add(size=1800)
    ocean = bpy.context.object
    mat = bpy.data.materials.new('laut')
    ocean.data.materials.append(mat)
    t = mat.node_tree
    bsdf = t.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (.016,.182,.221,1)
    bsdf.inputs['Roughness'].default_value = .206
    bump = t.nodes.new('ShaderNodeBump')
    bump.inputs['Distance'].default_value = .026
    noise = t.nodes.new('ShaderNodeTexNoise')
    noise.inputs['Scale'].default_value = 1.268
    noise.inputs['Detail'].default_value = 2.
    t.links.new(t.nodes.new('ShaderNodeTexCoord').outputs['Object'],noise.inputs[0])
    t.links.new(noise.outputs[0],bump.inputs['Height'])
    t.links.new(bump.outputs[0],bsdf.inputs['Normal'])
    bpy.ops.object.camera_add()
    cam = scene.camera = bpy.context.object
    cam.data.clip_end = 1000
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.cycles.max_bounces = 3
    fast = 'cepat' in sys.argv
    scene.cycles.samples = 4 if fast else 8
    scene.cycles.use_denoising = True
    scene.render.resolution_x,scene.render.resolution_y = (896,560) if fast else (1440,900)
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    def shot(name,at,dist,bearing,pitch,fov,light,shift=(0,0)):
        p,b = radians(pitch),radians(bearing)
        vec = bl((-cos(b)*cos(p),sin(p),-sin(b)*cos(p)))
        cam.location = bl(at)+vec*dist
        cam.rotation_euler = (-vec).to_track_quat('-Z','Y').to_euler()
        cam.data.lens = 36/(3.2*tan(radians(fov/2)))
        cam.data.shift_x,cam.data.shift_y = shift
        sun.rotation_euler = (-bl(light)).to_track_quat('-Z','Y').to_euler()
        table.obj.hide_render = name!='mitra'
        scene.render.filepath = str(OUT/(name+'.png'))
        bpy.ops.render.render(write_still=True)
        log('foto',name)
    shot('kapal-buritan',(0,9,0),45,40,1.2,40,(-.85,.37,-.45),(-.2,.058))
    shot('geladak',(3.2,3.3,-1),5.2,22,8,50,(-.52,.6,-.78),(-.24,.125))
    shot('mitra',(-1.8,3,-1.6),4.1,-68,19,50,(-.43,.79,.67),(-.24,.125))
    shot('layar-detail',(-7,8,-1.5),5,83,0,49,(-.7,.35,-.38))
    shot('kapal-samping',(2.4,9.8,0),46,-69,8,32,(.58,.47,.66))
    shot('kapal-depan',(1.1,9.25,0),46,139,12,32,(.58,.47,-.66))

if 'uji' not in sys.argv:
    preview()

verify(path)
