"""Blender -b --factory-startup --python-exit-code 1 -t 3 -P aset/blender/orang.py"""
import bpy
import json
import struct
import sys
from math import cos, sin, pi, copysign, radians
from pathlib import Path
from mathutils import Vector as V, Matrix

OUT = Path(__file__).resolve().parent / 'keluaran'
OUT.mkdir(exist_ok=True)
GLB = OUT / 'orang-mentah.glb'
OPTIONS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
DRAFT = 'draft' in OPTIONS
X, Y, Z = V((1, 0, 0)), V((0, 1, 0)), V((0, 0, 1))
SIDES = (-1, 1)
TAU = 2 * pi


def rot(axis, angle):
    return Matrix.Rotation(angle, 3, axis)


def mix(a, b, t):
    return a + (b - a) * t


def power(x, e):
    return copysign(abs(x)**e, x)


def rgb(code):
    if not isinstance(code, str):
        return code
    return V([((int(code[i:i+2], 16)/255+.055)/1.055)**2.4
              if int(code[i:i+2], 16) > 10 else int(code[i:i+2], 16)/3294.6
              for i in (0, 2, 4)])


def shade(c, f):
    return rgb(c)*f


# Semua ukuran pola dalam mm. Putaran ke sumbu Blender hanya di sini.
class Mesh:
    def __init__(self):
        self.verts, self.faces, self.color = [], [], []
        self.local = lambda p: p

    def point(self, p, c):
        x, y, z = self.local(V(p))
        # Panggul miring berlawanan dengan bahu, telapak kaki tetap rata.
        if 580 < y < 1170 and z < 245:
            factor = min(1,(y-580)/280,(1170-y)/170)
            y -= .83*tilt*(x-hip)*factor
        self.verts.append((x*.001, -z*.001, y*.001))
        self.color.append(rgb(c))
        return len(self.verts)-1

    def face(self, indices, flip=False):
        self.faces.append(tuple(reversed(indices)) if flip else tuple(indices))

    def rows(self, rows, c, loop=True, caps=True, flip=False):
        last = None
        for i, row in enumerate(rows):
            ids = [self.point(p, c(i, j) if callable(c) else c) for j, p in enumerate(row)]
            if last:
                for j in range(0 if loop else 1, len(ids)):
                    self.face((last[j-1], last[j], ids[j], ids[j-1]), flip)
            elif caps:
                self.face(ids, not flip)
            last = ids
        if caps:
            self.face(ids, flip)

    def count(self):
        return sum(len(f)-2 for f in self.faces)

    def object(self, name):
        mesh = bpy.data.meshes.new(name)
        used = sorted({idx for f in self.faces for idx in f})
        ix = {v:i for i,v in enumerate(used)}
        self.color = [self.color[v] for v in used]
        self.face_ids = {ix[v] for v in self.face_ids}
        mesh.from_pydata([self.verts[v] for v in used], [],
                         [tuple(ix[v] for v in f) for f in self.faces])
        mesh.update()
        assert not mesh.validate()
        # Bobot luas mempertahankan bidang rata di tepi serong kecil.
        normals = [V() for _ in mesh.vertices]
        for face in mesh.polygons:
            face.use_smooth = True
            normal = face.normal * max(1.e-12, face.area)**.43
            for i in face.vertices:
                normals[i] += normal
        mesh.normals_split_custom_set_from_vertices([n.normalized() for n in normals])
        attr = mesh.color_attributes.new(name='COLOR_0', type='FLOAT_COLOR', domain='POINT')
        for a in attr.data:
            a.color = (1, 1, 1, 1)
        ob = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(ob)
        mesh.materials.append(material)
        return ob


def angles(n):
    return [i*TAU/n for i in range(n)]


def ring(p, a, b, n, u=X, w=Z, e=1):
    return [V(p)+u*(a*power(sin(t), e))+w*(b*power(cos(t), e)) for t in angles(n)]


def profile(c, data, n=12, e=1, caps=True):
    M.rows([ring((x,y,z), a,b,n,e=e) for y,x,z,a,b in data], c, caps=caps)


def oval(c, p, r, n=10, m=6, R=None, e=1):
    a,b,d = r
    rows = []
    for i in range(m):
        t = (i+.5)*pi/m
        row = ring((0, -b*power(cos(t),e), 0), a*sin(t)**e, d*sin(t)**e, n,e=e)
        rows.append([V(p)+(R@v if R else v) for v in row])
    M.rows(rows,c)


def sweep(c, path, widths, n=8, u=X, caps=True, e=1, reverse=False, bend=None):
    path = list(map(V,path))
    if reverse:
        path.reverse()
        widths.reverse()
    rows = []
    for i,p in enumerate(path):
        d = (path[min(i+1,len(path)-1)]-path[max(i-1,0)]).normalized()
        if abs(u.dot(d))>.995:
            u = Y if abs(d.y)<.9 else X
        w = u.cross(d).normalized()
        u = d.cross(w)
        r = widths[i] if isinstance(widths,list) else widths
        a,b = r if isinstance(r,tuple) else (r,r)
        rows.append(ring(p,a,b,n,u,w,e))
    if bend:
        idx = len(path)-1-bend if reverse else bend
        b = path[idx]
        d = (b-path[idx-1]).normalized()
        f = (path[idx+1]-b).normalized()
        axis = d.cross(f).normalized()
        angle = d.angle(f)
        inward = axis.cross((d+f).normalized())
        arc = []
        # Sisi luar siku membulat, sisi dalam bertemu di lipatan.
        for i in range(5):
            q = i/4
            ring_i = []
            for v in rows[idx]:
                lateral = (v-b).dot(axis)
                radial = (v-b).dot(inward)
                if radial<=0:
                    offset = axis.cross(rot(axis,angle*q)@d)*radial
                else:
                    offset = inward*radial*min(1.65,1/cos(angle*.5))
                ring_i.append(b+axis*lateral+offset+mix(-d,f,q)*7)
            arc.append(ring_i)
        rows[idx:idx+1] = arc
    M.rows(rows,c,caps=caps)


def slab(c, p, size, bevel=2, R=None):
    a,b,d = [v*.5 for v in size]
    r = min(bevel,a*.7,b*.7)
    f = min(d*.55,r*.55)
    rows = []
    for z,k in [(-d,f),(-d+f,0),(d-f,0),(d,f)]:
        row = [V((x,y,z)) for x,y in ((-a+r,b-k),(a-r,b-k),(a-k,b-r),
                (a-k,-b+r),(a-r,-b+k),(-a+r,-b+k),(-a+k,-b+r),(-a+k,b-r))]
        rows.append([V(p)+(R@v if R else v) for v in row])
    M.rows(rows,c,flip=True)


def disc(c, p, axis, r, length, n=8):
    v = V(axis).normalized()*length*.5
    if n>=16 and length>4:
        k = min(2.4,length*.25)
        delta = v.normalized()*k
        sweep(c,[V(p)-v,V(p)-v+delta,V(p)+v-delta,V(p)+v],[r-k,r,r,r-k],n)
    else:
        sweep(c,[V(p)-v,V(p)+v],r,n)


def panel(c, rows, flip=False):
    M.rows(rows,c,False,False,flip)


def line(c, path, width):
    sweep(c,path,width,5)


def shoe(x,z,s,angle):
    R = rot('Y',angle)
    M.local = lambda p: R@p+V((x,0,z))
    # Contoh penampang dari tumit sampai ujung sepatu.
    def outline(y, scale, high=0):
        row = []
        for t in angles(16):
            f = power(cos(t),.77)
            w = (51+5*f+3*sin(2*t)*s)*scale
            row.append((w*power(sin(t),.76)-s*6*f, y+high*(1-f)*.5+max(f,0)**6*8,
                        42+128*scale*f))
        return row
    M.rows([outline(y,k) for y,k in [(0,.94),(4,1),(16,1),(19,.98)]],'373c3e')
    M.rows([outline(y,k) for y,k in [(17,.99),(20,1),(31,1),(34,.96)]],'c7beaa')
    M.rows([outline(32,.97),outline(49,.96,23),outline(64,.85,42),
            outline(71,.63,49),ring((0,112,-8),40,51,16)],'eee8d9')
    oval('a2927f',(0,92,79),(33,16,53),10,5,rot('X',.48))
    for side in SIDES:
        sweep('d2c7b1',[(side*27,116,36),(side*31,102,78),(side*32,82,117)],
              [7,8,6],6)
    for i in range(4):
        zz = 58+i*16
        yy = 124-i*8
        line('fff9e9',[(-31,yy-11,zz-3),(0,yy-2,zz),(31,yy-13,zz+3)],3.3)
    slab('89725a',(0,57,-79),(35,49,11),5)
    M.local = lambda p:p


def legs():
    joint = {}
    for s in SIDES:
        x, z, kx, kz, angle = stance[s]
        shoe(x,z,s,angle)
        hx = hip+s*80
        data = [(90,x,z,51,57),(96,x,z,59,62),(121,x,z,59,61),
                (132,x+s*4,z+3,65,65),(146,x+s*6,z+2,63,62),
                (165,x,z-3,54,54),(190,x,z,57,56),
                (324,mix(x,kx,.57),mix(z,kz,.45)-12,63,68),
                (401,kx,kz-10,62,62),(427,kx,kz,65,65),(442,kx,kz+3,68,66),
                (454,kx,kz,62,63),(478,kx,kz+5,66,69),(504,kx,kz,66,68),
                (523,kx,kz-4,63,65),(551,kx,kz,69,72),
                (674,mix(kx,hx,.4),kz*.68,77,87),
                (748,mix(kx,hx,.8),kz*.25,82,93),(793,hx+s*4,1,83,97),
                (831,hx,0,87,105)]
        rows = []
        for j,(y,cx,cz,a,b) in enumerate(data):
            row = []
            for t in angles(12):
                amp = 1 if 2<=j<=6 or 9<=j<=14 else .25
                dy = (sin(t+s*j*.32)*12+cos(2*t+j*.65)*6)*amp
                fold = (sin(3*t+j*.7+s)*3+cos(5*t+.014*y)*2)*amp
                row.append((cx+(a+fold)*sin(t),y+dy,cz+(b+fold)*cos(t)))
            rows.append(row)
        # Kedua pipa celana berbagi tiga titik di selangkangan.
        for k in (-1,0,1):
            rows[-1][(9+k)*s] = (hip,814+25*abs(k),k*79)
        base = len(M.verts)
        M.rows(rows,lambda i,j:shade(pants,.81 if i in (0,5,11,14) else 1),caps=False)
        M.face(range(base,base+12),True)
        start = len(M.verts)-12
        if s<0:
            joint = {k:start+(-(9+k))%12 for k in (-1,0,1)}
        else:
            for i in range(len(M.faces)-12,len(M.faces)):
                M.faces[i] = tuple(joint.get(id-start-9,id) for id in M.faces[i])
        ids = [start+(j*s)%12 for j in range(-2,9)]
        ids[0],ids[-1] = joint[1],joint[-1]
        for y,a,b,z in [(872,170,112,-4),(900,166,111,-3),(922,159,104,0),(952,152,98,0)]:
            new = []
            for j in range(11):
                t = j*pi/10
                key = (y,j)
                if j in (0,10) and key in joint:
                    new.append(joint[key])
                    continue
                new.append(M.point((hip+s*a*power(sin(t),.91),y,z+b*power(cos(t),.86)),pants))
                joint[key] = new[-1]
            for j in range(10):
                M.face((ids[j],ids[j+1],new[j+1],new[j]),s<0)
            ids = new
        line(shade(pants,.74),[V(row[3*s])+X*s*.6 for row in rows[1:]],1.45)
        line(shade(pants,.65),[(hip+s*109,915,85),(hip+s*136,877,70),
                               (hip+s*160,822,48)],2.2)
    line(shade(pants,.72),[(hip+14,914,107),(hip+14,876,107),(hip+9,855,94),(hip,845,84)],2)
    profile('513929',[(911,hip,0,164,112),(914,hip,0,166,115),
                      (949,hip,0,162,113),(952,hip,0,157,109)],20,.83)
    slab('b69b68',(hip,933,116),(53,33,10),4)
    slab('61472d',(hip,933,121),(37,20,4),3)
    for s in SIDES:
        slab(pants,(hip+77*s,933,103),(14,46,11),2,rot('Y',s*.29))
        R = rot('Y',-s*.34)
        slab(shade(pants,.92),(hip+86*s,858,-100),(87,73,14),8,R)
        slab(shade(pants,1.1),(hip+86*s,885,-108),(88,22,12),4,R)
        disc('867862',(hip+86*s,885,-116),-Z,4,4)


def center(y):
    return mix(hip, shoulder, (y-950)/440)


def torso():
    rows = []
    for y,a,b,z in [(937,146,101,0),(965,151,106,1),(985,148,99,1),
                    (1000,150,107,0),(1040,144,100,0),(1110,143,99,2),
                    (1240,166,106,1),(1310,180,109,2),(1370,180,89,-4),
                    (1404,182,80,-5),(1448,72,68,1),(1455,56,53,5)]:
        row = ring((center(y),y,z),a,b,16,e=.87)
        for p in row:
            p.y += tilt*(p.x-center(y)) + (sin(p.x*.04+y*.03)*4 if y<1080 else 0)
        rows.append(row)
    M.rows(rows,shirt)
    placket = [(hip,948,105),(center(975),975,109),(center(1001),1001,111),
               (center(1050),1050,104),(center(1110),1110,105),
               (center(1230),1230,111),(center(1310),1310,113),(shoulder,1370,87),(shoulder,1418,73)]
    sweep(shade(shirt,.91),placket,(10,3),6)
    for p in placket[2::2]:
        disc('c8b998',V(p)+Z*4,Z,4.6,3)
    # Tepi depan rompi melipat kembali ke arah kemeja.
    rows = []
    levels = [(946,173,129,23),(950,176,132,23),(961,175,131,24),
              (1017,169,127,22),(1041,167,126,21),(1054,171,130,20),
              (1068,167,126,21),(1087,166,124,21),(1119,166,124,21),
              (1134,166,124,22),(1220,180,130,28),(1294,193,135,38),
              (1334,196,130,46),(1375,199,120,58),(1425,187,94,72),
              (1448,153,68,73),(1457,92,49,64)]
    for i,(y,a,b,g) in enumerate(levels):
        row = []
        for j in range(21):
            q = g/a
            t = q+(TAU-2*q)*j/20
            x = a*sin(t)
            z = b*power(cos(t),.86)
            if i>=11:
                # Lekuk lubang lengan dan lereng bahu.
                k = (0,.62,.9,.41,.19,.12)[i-11]
                x *= 1-k*.25*abs(sin(t))**5
                z *= 1-k*.09
            dy = tilt*x
            if y>1400:
                dy -= (abs(x)/a)**2*(y-1400)*.34
            if y<1080:
                dy += 4*sin(t*3+.004*y)+sin(2*t+.056*y)*3
            if j in (0,20):
                z += 4
            if 9<=i<=14:
                z += (4*sin(5*t+.35*i)+2*cos(8*t))*sin((i-9)*pi/5)
            row.append(V((center(y)+x,y+dy,z)))
        rows.append([row[0]-Z*11]+row+[row[-1]-Z*11])
    def vest_color(i,j):
        if j in (0,22) or i in (0,4):
            return shade(vest,.63)
        if j in (1,21) or i==2:
            return shade(vest,1.19)
        return vest
    panel(vest_color,rows)
    for i in (0,-1):
        panel(shade(vest,.64),[rows[i],[V((center(p.y),p.y,0))+.89*(p-V((center(p.y),p.y,0))) for p in rows[i]]],i==0)
    def trim(i,k):
        return [V((p.x+(p.x-center(p.y))*.018,p.y+k,p.z*1.023)) for p in rows[i][1:-1]]
    panel('eaf0db',[trim(7,0),trim(8,0)])
    for s in SIDES:
        j = 1 if s==1 else -2
        line(shade(vest,1.53),[p[j]+V((s*3,0,1)) for p in rows[1:]],2.7)
        line(shade(vest,.65),[p[6 if s==1 else -7] for p in rows[1:14]],2)
        seam = [rows[12][1+j if s==1 else -2-j]+Z*1.5 for j in range(4)]
        line(shade(vest,1.42),seam,1.8)
        p = V((center(1010)+s*87,1010+s*87*tilt,116))
        R = rot('Z',tilt)@rot('Y',s*.39)
        slab(shade(vest,.78),p,(97,89,21),8,R)
        slab(shade(vest,1.12),p+R@V((0,-4,10)),(91,77,11),6,R)
        slab(shade(vest,1.32),p+R@V((0,27,18)),(96,29,10),5,R)
        disc('b8a477',p+R@V((0,23,25)),R@Z,5,4)
    # Sambungan kuk pada punggung.
    line(shade(vest,1.32),[p-Z*1.6 for p in rows[12][7:16]],2.3)
    profile(skin,[(1396,shoulder,6,61,62),(1450,shoulder,6,57,53),
                  (1512,head.x,head.z,46,49),(1566,head.x,head.z,56,52)],14)
    for s in SIDES:
        rows = []
        for y,x,z,w,d in [(1377,51,105,3,3),(1385,49,105,8,5),
                          (1421,35,102,24,7),(1441,39,82,30,8),(1450,42,62,20,5)]:
            rows.append(ring((shoulder+s*x,y+tilt*x*s,z),w,d,8,rot('Y',s*.29)@X,
                             rot('Y',s*.29)@Z,e=.65))
        M.rows(rows,shirt)
    profile(shirt,[(1423,shoulder,2,74,72),(1441,shoulder,2,64,64)],16)
    # Kerah tegak, terbuka di tengah.
    collar = []
    for y,a,b,off in [(1418,102,96,.65),(1448,95,90,.74),(1469,88,82,.84),
                      (1469,79,75,.84),(1441,79,76,.74)]:
        collar.append([V((shoulder+a*sin(t),y+tilt*a*sin(t)-max(0,cos(t))*19,b*cos(t)))
                       for t in [off+j*(TAU-2*off)/16 for j in range(17)]])
    panel(shade(vest,1.16),collar)
    panel(shade(vest,.68),[collar[-1],collar[0]])
    for j in (0,16):
        line(shade(vest,1.4),[row[j] for row in collar],4)
    if style=='gaya':
        profile('e2ab3c',[(1398,shoulder,11,59,76),(1417,shoulder,12,83,85),
                          (1436,shoulder,8,81,85),(1451,shoulder,6,75,76),
                          (1464,shoulder,8,58,61)],16)
        oval('f6c449',(shoulder+4,1412,107),(26,23,21),10,5,rot('Z',-.34),.78)
        for s in SIDES:
            sweep('edb033' if s==1 else 'ffcd50',
                  [(shoulder+6,1413,111),(shoulder+16*s,1379,119),
                   (shoulder+29*s,1348+8*s,122),(shoulder+21*s,1323+8*s,120)],
                  [(10,7),(17,8),(16,6),(3,4)],7)


HAIR = '251c1b'


def face():
    M.local = lambda p: head+head_rot@p
    first = len(M.verts)
    # Siluet dagu, rahang, pipi, pelipis dan dahi.
    shape = [(-109,19,23,39),(-104,33,37,32),(-94,45,53,22),(-78,58,67,12),
             (-62,66,76,6),(-47,71,82,1),(-30,77,88,-3),(-19,78,89,-5),
             (-7,77,87,-6),(4,76,86,-7),(15,77,91,-7),(29,78,92,-8),
             (53,76,89,-9),(74,66,79,-10),(92,45,60,-10),(102,22,29,-10)]
    rows = []
    for y,a,b,z in shape:
        row = []
        for t in angles(24):
            x = a*sin(t)
            f = power(cos(t),.78)
            depth = z+b*f
            if f>0:
                if -34<y<-10:
                    depth += 4*sin(2*t)**2
                if -9<y<10:
                    depth -= 3*sin(3*t)**2
                depth += max(0,1-abs(x)/24)*max(0,1-abs(y+9)/36)*6
            row.append((x,y,depth))
        rows.append(row)
    def complexion(i,j):
        if i in (5,6,7) and j in (2,3,21,22):
            return mix(rgb(skin),rgb('bb6046'),.39)
        return shade(skin,.84 if i<2 or i==8 else 1)
    M.rows(rows,complexion)
    profile(skin,[(-40,0,85,6,6),(-36,0,89,11,10),(-30,0,94,13,14),
                  (-24,0,93,12,14),(-17,0,88,10,13),(2,0,81,9,10),
                  (14,0,79,10,7)],10)
    for s in SIDES:
        oval(shade(skin,.95),(s*11,-32,89),(8,6,9),8,4)
        oval('582d23',(s*10,-36,96),(4,2,3),6,3)
        R = rot('Y',s*.62)
        oval(shade(skin,1.04),(s*76,-14,-1),(15,27,14),9,5,R)
        oval(shade(skin,.58),(s*81,-13,7),(8,17,9),8,4,R)
        sweep(skin,[(s*79,-24,14),(s*76,-16,16),(s*79,-9,15),
                    (s*84,-6,12)],[4,5,3,1.8],6)
        R = rot('Y',s*.37)
        p = V((s*32,0,73))
        oval('f8ebd5',p,(15.5,8.4,6),10,5,R)
        gaze = p+R@V((-s*2.2,-3.3 if style=='peta' else 0,5))
        oval('41271f',gaze,(7,7,3),8,4,R)
        oval('19141a',gaze+Z*1.9,(4.4,5,2),8,4)
        oval('fff9e7',gaze+V((-2,2.7,3.6)),(1.95,2,1.5),6,3)
        line(HAIR,[p+R@V((x*s,y,z)) for x,y,z in
                   [(-16,-1,2),(-9,6,4),(0,8,5),(11,6,4),(18,1,1)]],
             [1.1,1.9,2.3,2.6,.75])
        dy = (2*s+4) if style=='gaya' else 0
        sweep(HAIR,[(s*x,y+dy,z) for x,y,z in
                     [(13,17,83),(19,19,83),(33,23,79),(43,23,74),(55,16,61)]],
              [2.5,4.6,5,4,1.4],7,Y)
    if style=='gaya':
        smile()
        glasses()
    else:
        line('663629',[(x,-60+3*(x/25)**2,83-5*(x/25)**2) for x in (-25,-13,0,13,25)],
             [1.5,2.5,2.6,2.5,1.5])
        oval('a85b40',(0,-65,81),(15,3.7,3.1),8,4)
    M.face_ids = range(first,len(M.verts))
    hair()
    if style=='peta':
        bush_hat()
    if style=='kamera':
        cap()
    M.local = lambda p:p


def smile():
    def arc(y,z,curve):
        return [(39*t,y+curve*t*t,z-12*t*t) for t in [k/6 for k in range(-6,7)]]
    panel('552526',[arc(-77,81,28),arc(-65,85,17),arc(-55,86,8)])
    panel('fffaf0',[arc(-69,86,21)[1:-1],arc(-57,87,8)[1:-1]])
    line('86402f',arc(-55,86,8),[1,1.6,1.9,2,2,2.4,2,2.4,2,2,1.9,1.6,1])
    line('b76046',arc(-77,81,28),[.7,1,1.3,1.6,2.4,3.2,3.6,3.2,2.4,1.6,1.3,1,.7])


def glasses():
    for s in SIDES:
        R = rot('Y',s*.26)
        p = V((s*36,-2,91))
        rows = []
        for a,b,z in [(24,18,-3),(26,19,-2),(26,19,2),(25,18,4),
                      (23,16,4),(22,15,3)]:
            row = []
            for t in angles(16):
                y = b*power(cos(t),.91)
                x = a*power(sin(t),.91)*(1+.06*y/b)
                row.append(p+R@V((x,y,z)))
            rows.append(row)
        M.rows(rows,'27232a',caps=False,flip=True)
        panel('27232a',[rows[-1]+rows[-1][:1],rows[0]+rows[0][:1]],True)
        ids = []
        for v in rows[-1]:
            t = (v.y+17)/30
            ids.append(M.point(v,mix(rgb('293e55'),rgb('92b4c5'),t*t)))
        # Pita mendatar menjaga gradasi lensa setelah triangulasi.
        for j in range(8):
            band = [ids[j],ids[j+1]]
            if j<7:
                band.append(ids[-j-1])
            if j:
                band.append(ids[-j])
            M.face(band,True)
        line('e3faff',[p+R@V((x,y,3.6)) for x,y in ((-15,2),(-7,10))],2.1)
        sweep('302423',[(s*59,5,85),(s*73,6,75),(s*81,8,16),(s*81,3,-8),
                        (s*80,-10,-17)],[2.8,3,3,2.8,2.3],7)
        disc('dfbf7a',(s*60,5,88),Z,2,2)
    line('50382b',[(-13,3,99),(0,6,101),(13,3,99)],1.8)


def hair():
    rows = []
    for j,(a,b,y) in enumerate([(76,93,0),(82,99,0),(86,104,34),(87,102,64),
                                (78,96,91),(53,70,111),(22,37,119)]):
        row = []
        for t in angles(24):
            f = cos(t)
            low = -54+118*max(0,f)**1.25+29*abs(sin(t))**3
            if f<0:
                low += -4*cos(4*t)
            if f>.65:
                low -= 8*sin(t*5)
            h = [low,low+8,max(30,low+18),max(64,low+28),y,y,y][j]
            dz = 9*max(0,f)**2 if style=='gaya' and j>=2 else 0
            row.append((a*sin(t),h,-9+b*f-dz))
        rows.append(row)
    M.rows(rows,lambda i,j:shade(HAIR,.8+.065*i),caps=False)
    M.face(list(range(len(M.verts)-24,len(M.verts))))
    for s in SIDES:
        sweep(HAIR,[(s*71,-25,29),(s*74,0,26),(s*68,36,36),
                    (s*55,69,61)],[(4,5),(7,9),(12,17),(14,21)],8)
    if style=='gaya':
        # Jambul disisir ke samping, alur mengikuti arah helaian.
        rows = []
        for i in range(25):
            t = i*pi/24
            h = sin(t)**.72
            row = []
            for a in angles(16):
                groove = 1-.066*(i%4==2)*max(0,cos(a)+.5)
                y = 81-9*cos(t)+44*h*power(sin(a),.78)*groove
                z = 36+68*h*power(cos(a),.85)*groove
                x = -81*cos(t)+.27*(y-81)+6*sin(a*2)*h
                row.append((x,y,z))
            rows.append(row)
        rows = rows[1:-1]
        M.rows(rows,lambda i,j:shade(HAIR,(.76,1.22,1.35,1.16)[(i-1)%4]),flip=True)


def bush_hat():
    rows = []
    for a,b,y in [(90,104,42),(144,155,35),(164,177,24),
                  (167,179,27),(166,178,32),(145,157,41),(94,107,51)]:
        rows.append([(sin(t)*a,y+(a-90)*(.14*sin(2*t+.5)-.06*cos(t)),b*cos(t)-5)
                     for t in angles(24)])
    M.rows(rows,'d39f48',caps=False)
    profile('cf9a3c',[(40,0,-5,98,110),(61,0,-5,100,111),
                      (106,0,-9,91,102),(122,0,-9,84,93),(125,0,-9,74,83),
                      (123,0,-9,55,66)],20)
    profile('735037',[(49,0,-5,102,114),(70,0,-5,101,113),
                      (73,0,-5,98,111)],20,caps=False)
    for s in SIDES:
        for z in (-28,7):
            disc('513627',(s*94,91,z),s*X,5,6)


def cap():
    profile('d5dccf',[(39,0,-6,95,108),(44,0,-6,99,111),
                      (72,0,-6,99,110),(99,0,-7,87,100),
                      (118,0,-7,68,80),(132,0,-6,39,51),(136,0,-6,13,16)],20)
    disc('81998a',(0,137,-6),Y,12,6)
    rows = []
    for z,y,w in [(45,57,85),(117,65,87),(162,71,81),(179,75,61),
                  (180,81,61),(162,78,81),(117,72,87),(45,64,85)]:
        rows.append([(w*t,y-22*t*t,z-24*t*t) for t in [i/5 for i in range(-5,6)]])
    panel('b5c6b9',rows)
    for a in (0,pi*.4,pi*.8,pi*1.2,pi*1.6):
        line('a2b3a9',[(sin(a)*x,y,z*cos(a)-6) for x,y,z in
             [(99,48,111),(99,72,110),(87,99,100),(68,118,80),(39,132,51),(6,137,8)]],1.4)
    for j in (0,-1):
        line('9cb1a2',[row[j] for row in rows],3)
    slab('859d8b',(0,54,-117),(73,16,7),3)


def arm(s,elbow,wrist):
    a = V((shoulder+s*177,1371+tilt*s*177,-5))
    b,c = V(elbow),V(wrist)
    d,f = (b-a).normalized(),(c-b).normalized()
    u = d.cross(f).normalized()
    short = style=='gaya'
    # Penampang siku mengikuti bidang tekukan agar sisi dalam tak terlipat balik.
    data = [(-.19,22),(-.15,43),(-.08,58),(.04,65),(.18,64),(.35,58),
            (.42,60),(.46,55),(.54,56)]
    data += ([(.58,58),(.65,58),(.66,50)] if short else
             [(.61,54),(.66,60),(.7,57),(.74,52),(.8,56),(.85,55)])
    rows = []
    for t,r in data:
        row = []
        for h in angles(12):
            k = 1 if .35<=t<=.56 or (.6<t<.84 and not short) else .16
            l = r+k*3*sin(3*h+8*t)
            row.append(mix(a,b,t)+d*k*(8*sin(h+12*t)+3*sin(2*h))
                       +u*(l*sin(h))+u.cross(d)*(l*cos(h)))
        rows.append(row)
    M.rows(rows,shirt)
    if short:
        sweep(shade(shirt,.86),[mix(a,b,t) for t in (.573,.58,.655,.66)],
              [58,60,60,56],12,u)
        return [mix(a,b,.55),b-d*72,b,b+f*72,mix(b,c,.38),mix(b,c,.68),mix(b,c,.9)], [
            47,43,36,41,39,30,26]
    sweep(shirt,[b-d*78,b,b+f*78,mix(b,c,.39),mix(b,c,.44),mix(b,c,.48),
                 mix(b,c,.63),mix(b,c,.69),mix(b,c,.76),mix(b,c,.82)],
          [53,52,57,54,49,53,46,49,48,39],12,u,bend=1)
    sweep(shade(shirt,.92),[mix(b,c,t) for t in (.76,.77,.91,.92)],
          [41,45,42,38],12,u)
    return [mix(b,c,.84),mix(b,c,.94)],[32,27]


def finger(path,r=10):
    pts = list(map(V,path))
    d = (pts[-1]-pts[-2]).normalized()
    sweep(skin,pts+[pts[-1]+d*4], [r*1.09,r,r*.88,r*.79,r*.47],7)


def palm(arm_data,path,u):
    base,widths = arm_data
    tip = mix(V(path[-2]),V(path[-1]),1.48)
    sweep(skin,base+path+[tip],widths+[(26,21),(34,22),(38,19),(36,14),(28,8)],
          12,V(u).normalized(),e=.94,reverse=True,bend=2 if style=='gaya' else None)


def pose():
    wrist = arm(-1,(-365,1201,91),(-311,1474,170))
    palm(wrist,[(-311,1466,168),(-310,1503,177),(-316,1541,179),(-318,1558,181)],X)
    finger([(-293,1545,180),(-283,1587,183),(-275,1618,187),(-268,1636,193)])
    finger([(-313,1546,179),(-331,1590,181),(-343,1622,184),(-351,1644,188)])
    for i in range(2):
        x = -342+i*18
        finger([(x,1537,185),(x-2,1566+i*6,197),(x+1,1552+i*4,213),
                (x+5,1536-i*4,215)],9-i*.5)
    finger([(-282,1505,181),(-284,1524,207),(-307,1537,221),(-331,1542,223)],12)
    wrist = arm(1,(381,1196,-14),(174,1061,66))
    palm(wrist,[(179,1063,63),(157,1044,93),(127,1024,119),(114,1012,128)],
         V((-.51,.81,.3)))
    for i in range(4):
        finger([(139-i*11,994+i*15,111+i*6),(117-i*12,982+i*14,130+i*5),
                (98-i*13,970+i*13,133+i*6),(88-i*12,958+i*14,130+i*6)],9.3-i*.42)
    finger([(167,1046,82),(158,1026,58),(150,1009,34),(145,992,21)],11)


def map_reader():
    for s in SIDES:
        wrist = arm(s,(s*273,1114+s*9,66),(s*263,1179+s*12,298))
        palm(wrist,[(s*263,1179+s*12,298),(s*263,1183+s*12,320),
              (s*248,1188+s*12,345),(s*240,1190+s*12,353)],Y)
        for i in range(4):
            y = 1218+s*12-i*17
            z = 346+(y-1190-s*11)*.44
            finger([(s*247,y,z-8),(s*228,y+2,z+13),(s*211,y+2,z+21),
                    (s*195,y+1,z+23)],10-i*.55)
        finger([(s*244,1201+s*12,306),(s*227,1224+s*12,314),
                (s*208,1238+s*12,351),(s*193,1246+s*12,373)],12)
    def paper(x,y,k=0):
        z = 349+.44*(y-1190)+32*(1-abs(abs(x)/115-1))
        return V((x,y+x*.052,z+k))
    def island(x,y,w,h):
        for layer,col in enumerate(('f4e6c3','88ad85','608e74')):
            ids = []
            for t in angles(18):
                r = (1-.19*layer)*(.88+.13*sin(t*3+y)+.08*cos(t*7+x))
                ids.append(M.point(paper(x+w*r*cos(t),y+h*r*sin(t),2+layer),col))
            M.face(ids)
    island(-64,1192,48,118)
    island(42,1271,34,48)
    island(78,1158,28,63)
    island(34,1090,19,16)
    for i in range(4):
        x0 = -230+i*115
        xs = [x0,x0+7,x0+108,x0+115]
        ys = [1036,1045,1336,1345]
        for side in SIDES:
            def ink(m,n):
                if m in (0,3) or n in (0,3):
                    return 'f2ead2'
                if side>0:
                    return ['f2ead2','98c6c9','86b9bf','f2ead2'][i]
                return '8fc7cd'
            panel(ink,[[paper(x,y,side) for x in xs] for y in ys],side<0)
        # Pesisir dan garis rute pada sisi yang dibaca.
        panel('96ac74',[[paper(x0+x,y,-2) for x in (8,55,106)] for y in
                         (1049,1123+i*26)],True)
        line('b56a40',[paper(x0+x,1162+i*24+dy,-6) for x,dy in
                      [(0,0),(32,22),(89,-4),(115,24)]],2)
        disc('b35032',paper(x0+32,1184+i*24,-6),Z,6,3)

    for j,t in enumerate(angles(8)):
        r = 38 if j%2==0 else 23
        pts = [(0,0),(11*cos(t-.46),11*sin(t-.46)),(r*cos(t),r*sin(t)),
               (11*cos(t+.46),11*sin(t+.46))]
        for k in (1,2):
            M.face([M.point(paper(169+pts[m][0],1280+pts[m][1],1.8),
                            'a66642' if k==1 else 'd4a56b') for m in (0,k,k+1)])
    for x,y in [(-32,1095),(-11,1114),(10,1142),(17,1175),(8,1204),(-13,1228)]:
        M.face([M.point(paper(x+4*cos(t),y+4*sin(t),2),'bf5e35') for t in angles(8)])


def photographer():
    wrist = arm(-1,(-288,1291,168),(-111,1491,164))
    palm(wrist,[(-111,1491,164),(-104,1516,172),(-96,1552,181),(-90,1564,185)],Z)
    for i in range(3):
        y = 1542+i*18
        finger([(-94,y,183),(-86,y,209),(-68,y,218),(-50,y,211)],9)
    finger([(-91,1576,183),(-86,1602,191),(-70,1618,190),(-55,1621,185)],10)
    finger([(-87,1527,154),(-87,1559,133),(-77,1584,126),(-60,1593,128)],11)
    wrist = arm(1,(245,1242,181),(88,1481,245))
    palm(wrist,[(88,1481,245),(65,1506,243),(32,1521,246),(12,1526,246)],Z)
    for i in range(4):
        z = 218+i*18
        finger([(33,1522,z),(1,1533,z),(-21,1541,z),(-34,1554,z)],9.5-i*.45)
    finger([(74,1512,222),(64,1536,225),(54,1556,228),(45,1575,231)],12)
    black = '20272b'
    metal = '546067'
    slab(black,(0,1575,160),(145,92,65),10)
    slab('343c40',(0,1611,161),(144,18,61),5)
    slab('15191d',(-57,1570,188),(40,84,50),10)
    slab(black,(0,1625,155),(51,31,57),8)
    slab('12181b',(0,1616,124),(43,29,18),6)
    disc('adb2a6',(-54,1618,187),Y,9,7)
    disc(black,(49,1624,148),Y,14,11,12)
    for z,r,l,c in [(195,43,10,metal),(211,42,26,'222a2e'),(226,45,6,'b58c50'),
                    (249,45,41,'161e23'),(272,46,7,metal),(282,47,14,black),
                    (289,37,3,'0d151f'),(291,30,3,'356273'),(293,22,2,'153345')]:
        disc(c,(0,1579,z),Z,r,l,16)
    oval('aedcda',(-12,1592,296),(7,5,2.4),8,4)
    for s in SIDES:
        sweep('29282b',[(s*61,1584,154),(s*98,1523,145),(s*119,1414,159),
                        (s*122,1292,173),(s*116,1246,166),(s*102,1235,157),(s*89,1247,147),(s*80,1270,141),
                        (s*86,1414,97),(shoulder+s*84,1467,29),(shoulder+s*73,1472,-39),
                        (shoulder+s*51,1464,-63),(shoulder,1464,-73)],
              [(5,3),(6,3),(7,3),(7,3),(7,3),(7,3),(7,3),(8,3),(11,3),(13,3),(12,3),(12,3),(11,3)],6)


def build(name):
    global style,skin,shirt,vest,pants,hip,shoulder,head,head_rot,tilt,stance,M
    style = name
    M = Mesh()
    if style=='gaya':
        skin,shirt,vest,pants = '9a6442','f2efe4','16405c','3f4650'
        hip,shoulder,tilt = -35,-15,-.061
        head,head_rot = V((-10,1600,15)),rot('Z',-.082)@rot('Y',-.065)
        stance = {-1:(-75,0,-84,18,-.19),1:(160,100,113,110,.35)}
    elif style=='peta':
        skin,shirt,vest,pants = '96603f','e6dcc6','0b6f7b','3c4a3d'
        hip,shoulder,tilt = -12,4,.032
        head,head_rot = V((6,1603,36)),rot('X',.245)@rot('Y',.052)
        stance = {-1:(-118,-20,-115,5,-.18),1:(118,42,103,73,.24)}
    else:
        skin,shirt,vest,pants = '835036','dfe3dc','0b6f7b','5a4a39'
        hip,shoulder,tilt = 14,22,-.046
        head,head_rot = V((29,1606,28)),rot('Z',.064)@rot('X',-.04)
        stance = {-1:(-125,-45,-121,14,-.34),1:(114,49,105,79,.17)}
    skin = shade(skin,1.15)
    for fn in (legs,torso,face,{'gaya':pose,'peta':map_reader,'kamera':photographer}[style]):
        n = M.count()
        fn()
        print(name,fn.__name__,M.count()-n,M.count(),flush=True)
    return M.object(style), M.color


def bake(ob,colors):
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    scene.cycles.samples = 4 if DRAFT else 16
    bpy.ops.object.bake(type='EMIT',target='VERTEX_COLORS')
    attr = ob.data.color_attributes['COLOR_0']
    ao = [v.color[0] for v in attr.data]
    print(ob.name,'AO',min(ao),sum(ao)/len(ao),max(ao),flush=True)
    assert .1 < sum(ao)/len(ao) < 1
    for i,(a,c,v) in enumerate(zip(attr.data,colors,ao)):
        floor = .47 if i in M.face_ids else .31
        a.color = (*[min(1,t*(floor+(1-floor)*v)) for t in c],1)
    ob.select_set(False)


def check_glb():
    data = GLB.read_bytes()
    size, = struct.unpack_from('<I',data,12)
    g = json.loads(data[20:20+size])
    assert len(g['nodes'])==3 and {v['name'] for v in g['nodes']}==set(names)
    assert len(g['scenes'][0]['nodes'])==3
    assert not g['materials'][0].get('doubleSided',False)
    assert len(g['materials'])==1 and g['materials'][0]['name']=='orang'
    assert abs(g['materials'][0]['pbrMetallicRoughness']['roughnessFactor']-.82)<.001
    assert all(k not in g for k in ['cameras','animations','textures'])
    total = 0
    for node in g['nodes']:
        assert set(node)=={'name','mesh'}
        prim, = g['meshes'][node['mesh']]['primitives']
        assert prim['material']==0
        attr = prim['attributes']
        assert set(attr)=={'POSITION','NORMAL','COLOR_0'}
        acc = g['accessors']
        pos = acc[attr['POSITION']]
        assert all(acc[k]['count']==pos['count'] for k in attr.values())
        assert abs(pos['min'][1])<.005 and 1.65<=pos['max'][1]<=1.85
        for field,fmt in [('NORMAL','3f'),('COLOR_0','4H')]:
            info = acc[attr[field]]
            view = g['bufferViews'][info['bufferView']]
            off = size+28+view.get('byteOffset',0)+info.get('byteOffset',0)
            stride = view.get('byteStride',struct.calcsize('<'+fmt))
            values = [struct.unpack_from('<'+fmt,data,off+i*stride) for i in range(info['count'])]
            if field=='NORMAL':
                assert info['componentType']==5126 and all(.99<V(v).length<1.01 for v in values)
            else:
                assert info['componentType']==5123 and info['normalized']
                assert all(v[3]==65535 for v in values) and len(set(values))>100
        tris = acc[prim['indices']]['count']//3
        print(node['name'],tris,pos['min'],pos['max'])
        assert tris<=16000
        total += tris
    print(total,'triangles',len(data),'bytes',flush=True)
    assert total<=42000


def preview(people):
    # Cycles tetap merender sisi belakang meski glTF membuangnya.
    side = graph.nodes.new('ShaderNodeNewGeometry')
    switch = graph.nodes.new('ShaderNodeMixShader')
    transparent = graph.nodes.new('ShaderNodeBsdfTransparent')
    graph.links.new(side.outputs['Backfacing'],switch.inputs[0])
    graph.links.new(bsdf.outputs[0],switch.inputs[1])
    graph.links.new(transparent.outputs[0],switch.inputs[2])
    graph.links.new(switch.outputs[0],output.inputs[0])
    camera = bpy.data.cameras.new('preview')
    cam = bpy.data.objects.new('preview',camera)
    scene.collection.objects.link(cam)
    scene.camera = cam
    sky = bpy.data.worlds.new('sky')
    if not sky.node_tree:
        sky.use_nodes = True
    sky.node_tree.nodes['Background'].inputs[0].default_value = (.57,.74,.88,1)
    sky.node_tree.nodes['Background'].inputs[1].default_value = .85
    scene.world = sky
    for direction,energy,color in [((-4,3,5),3.3,(1,.80,.59)),((2,3,-4),2,(1,.91,.74))]:
        data = bpy.data.lights.new('sun','SUN')
        sun = bpy.data.objects.new('sun',data)
        scene.collection.objects.link(sun)
        sun.rotation_euler = V((direction[0],-direction[2],direction[1])).to_track_quat('Z','Y').to_euler()
        data.energy = energy
        data.angle = .17
        data.color = color
    scene.cycles.max_bounces = 2
    scene.cycles.use_denoising = True
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = .4
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    for ob in people:
        for other in people:
            other.hide_render = ob!=other
        for label,angle in [('front',0),('back',180),('three-quarter',-42),('face',4),('60px',4)]:
            small = label=='60px'
            face_view = small or label=='face'
            if face_view and ob.name!='gaya':
                continue
            if DRAFT and len(OPTIONS)>1 and label not in OPTIONS and ob.name+'-'+label not in OPTIONS:
                continue
            target = V((0,-.04,1.58 if face_view else .879))
            phi = radians(angle)
            offset = V((sin(phi),-cos(phi),.04 if face_view else .067))
            cam.location = target+offset*(1.08 if face_view else 3.9)
            cam.rotation_euler = (-offset).to_track_quat('-Z','Y').to_euler()
            camera.lens = 86 if face_view else 73
            w = 512 if DRAFT else 800
            if small:
                w = 256
                cam.location = target+offset*4.5
                camera.lens = 162
                scene.cycles.samples = 24
            else:
                scene.cycles.samples = 3 if DRAFT else 8
            scene.render.resolution_x = w
            scene.render.resolution_y = w if face_view else int(w*1.75)
            scene.render.filepath = str(OUT/f'orang-{ob.name}-{label}.png')
            bpy.ops.render.render(write_still=True)


scene = bpy.context.scene
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete()
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.seed = 19
material = bpy.data.materials.new('orang')
if not material.node_tree:
    material.use_nodes = True
material.use_backface_culling = True
graph = material.node_tree
output = graph.nodes['Material Output']
bsdf = graph.nodes['Principled BSDF']
bsdf.inputs['Roughness'].default_value = .82
ao = graph.nodes.new('ShaderNodeAmbientOcclusion')
ao.inputs['Distance'].default_value = .19
ao.samples = 4
ao.only_local = True
emit = graph.nodes.new('ShaderNodeEmission')
graph.links.new(ao.outputs['AO'],emit.inputs['Color'])
graph.links.new(emit.outputs[0],output.inputs[0])
names = ('gaya','peta','kamera')
people = []
for name in names:
    ob,colors = build(name)
    people.append(ob)
    bake(ob,colors)
graph.nodes.remove(ao)
graph.nodes.remove(emit)
color_node = graph.nodes.new('ShaderNodeVertexColor')
color_node.layer_name = 'COLOR_0'
graph.links.new(color_node.outputs['Color'],bsdf.inputs['Base Color'])
graph.links.new(bsdf.outputs[0],output.inputs[0])
if not DRAFT:
    bpy.ops.export_scene.gltf(filepath=str(GLB),export_format='GLB',export_yup=True,
                              export_vertex_color='ACTIVE',export_animations=False,
                              export_cameras=False,export_lights=False)
    check_glb()
preview(people)
