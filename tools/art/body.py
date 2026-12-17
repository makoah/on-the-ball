import bpy, bmesh, json, numpy as np, re, math, random
from mathutils import Vector, noise
D='/home/claude/art/dl/'
V=[];F=[];grp=None;G={}
for l in open(D+'base.obj'):
    if l.startswith('v '): V.append([float(x) for x in l.split()[1:4]])
    elif l.startswith('g '): grp=l.split()[1]
    elif l.startswith('f '): f=[int(x.split('/')[0])-1 for x in l.split()[1:]]; G.setdefault(grp,[]).append(f)
V=np.array(V)
def tgt(n,w):
    for l in open(D+n):
        if l[0]=='#' or not l.strip(): continue
        a=l.split(); V[int(a[0])]+=w*np.array([float(x) for x in a[1:4]])
tgt('caucasian-male-young.target',.6);tgt('african-male-young.target',.4)
tgt('universal-male-young-maxmuscle-averageweight.target',.45)
V*=.1
J=lambda n: V[sorted({i for f in G['joint-'+n] for i in f})].mean(0)
low=V[sorted({i for f in G['body'] for i in f}),1].min(); V[:,1]-=low
BON=[('hips','pelvis',None),('spine','spine-3','hips'),('chest','spine-2','spine'),('neck','neck','chest'),('head','head','neck')]
for s in 'lr':
    S=s.upper()
    BON+=[('sh'+S,s+'-clavicle','chest'),('arm'+S,s+'-shoulder','sh'+S),('fore'+S,s+'-elbow','arm'+S),('hand'+S,s+'-hand','fore'+S),
          ('thigh'+S,s+'-upper-leg','hips'),('shin'+S,s+'-knee','thigh'+S),('foot'+S,s+'-ankle','shin'+S),('toe'+S,s+'-foot-1','foot'+S)]
names=[b[0] for b in BON]; jp={b[0]:J(b[1]) for b in BON}
def mp(n):
    S=n[-1] if n.endswith(('.L','.R')) else ''; b=n.split('.')[0]
    for k,v in (('upperleg','thigh'),('lowerleg','shin'),('foot','foot'),('toe','toe'),('upperarm','arm'),('lowerarm','fore'),('wrist','hand'),('metacarpal','hand'),('finger','hand'),('clavicle','sh'),('shoulder','sh')):
        if b.startswith(k): return v+S
    if b in('root','pelvis','spine05'): return 'hips'
    if b in('spine04','spine03'): return 'spine'
    if b.startswith(('spine','breast')): return 'chest'
    if b.startswith('neck'): return 'neck'
    return 'head'
W=np.zeros((len(V),len(names)))
for n,vw in json.load(open(D+'default_weights.mhw'))['weights'].items():
    j=names.index(mp(n))
    for i,w in vw: W[i,j]+=w
W/=np.maximum(W.sum(1,keepdims=True),1e-9)
print('height',V[G['body'][0][0]],V[:,1].max(),{k:np.round(v,2).tolist() for k,v in jp.items()})
bpy.ops.wm.read_factory_settings(use_empty=True)
def obj(name,faces):
    idx=sorted({i for f in faces for i in f}); m={v:i for i,v in enumerate(idx)}
    me=bpy.data.meshes.new(name); me.from_pydata([V[i].tolist() for i in idx],[],[[m[i] for i in f] for f in faces]); me.update()
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o)
    for n in names: o.vertex_groups.new(name=n)
    for i,v in enumerate(idx):
        for j in np.nonzero(W[v]>.01)[0]: o.vertex_groups[int(j)].add([i],float(W[v,j]),'REPLACE')
    return o
def cut(o,co,no):  # houdt de kant waar no naartoe wijst
    bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no,clear_inner=True);bm.to_mesh(o.data);bm.free()
dom=W.argmax(1); fd=lambda f: np.bincount(dom[f],minlength=len(names)).argmax()
def sel(g,keep): return [f for f in G[g] if names[fd(f)] in keep]
def up(o,fn,smooth=0):
    me=o.data
    if smooth:
        bm=bmesh.new();bm.from_mesh(me)
        for _ in range(smooth): bmesh.ops.smooth_vert(bm,verts=[v for v in bm.verts if not v.is_boundary],factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
        bm.to_mesh(me);bm.free()
    me.update(); N=[v.normal.copy() for v in me.vertices]
    for v,n in zip(me.vertices,N): v.co=fn(v.co.copy(),n)
    me.update()
legs=['thighL','thighR'];objs={}
# Shirt, tot net onder de taille, met mouwen tot boven de elleboog
hip=jp['hips'][1]; 
sh=obj('shirt',sel('helper-tights',['hips','spine','chest','neck','shL','shR','armL','armR']))
cut(sh,(0,hip-.02,0),(0,1,0))
for S in 'LR':
    a,b=jp['arm'+S],jp['fore'+S]; d=(a-b)/np.linalg.norm(a-b)
    # alleen de arm afsnijden: splits eerst de rest af
    bm=bmesh.new();bm.from_mesh(sh.data);p=b+(a-b)*.30
    geom=[f for f in bm.faces if (f.calc_center_median().x>.0)==(S=='L')]
    ge=set(geom)|{e for f in geom for e in f.edges}|{v for f in geom for v in f.verts}
    bmesh.ops.bisect_plane(bm,geom=list(ge),plane_co=p,plane_no=d,clear_inner=False)
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if (Vector(f.calc_center_median())-Vector(p)).dot(Vector(d))<0 and (f.calc_center_median().x>0)==(S=='L') and abs(f.calc_center_median().x)>.2],context='FACES')
    bm.to_mesh(sh.data);bm.free()
neckcut=jp['neck'][1]
cut(sh,(0,neckcut+.028,-.02),(0,-1,.55))
def fs(co,n):
    r=.011
    for S in 'LR':
        a,b=Vector(jp['arm'+S]),Vector(jp['fore'+S]);t=(co-a).dot(b-a)/(b-a).length_squared
        if t>0 and abs(co.x)>.19: 
            ax=a+(b-a)*t; rad=(co-ax); return co+n*.006+rad.normalized()*(.008+.030*min(t/.7,1))+n*noise.noise(co*22)*.006
    waist=max(0,1-abs(co.y-hip-.06)/.28)
    w=noise.noise(Vector((co.x*9,co.y*24+co.x*14,co.z*9)))*.010*(.35+waist)
    return co+n*(r+.020*waist+w)
up(sh,fs,3)
# Broek, wijd en vrij kort, zoals toen
so=obj('shorts',sel('helper-tights',['hips','spine','thighL','thighR']))
cut(so,(0,hip+.045,0),(0,-1,0)); knee=jp['shinL'][1]; hem=knee+(jp['thighL'][1]-knee)*.36
cut(so,(0,hem,0),(0,1,0))
def fo(co,n):
    S='L' if co.x>0 else 'R';a,b=Vector(jp['thigh'+S]),Vector(jp['shin'+S]);t=(a.y-co.y)/(a.y-b.y)
    if t<=0: return co+n*(.017+max(0,.012*(1+t*3)))
    ax=a+(b-a)*t;rad=co-ax;rad.y=0;ang=math.atan2(rad.z,rad.x)
    g=.016+.052*min(1,t/.6); inner=(rad.x*(1 if S=='L' else -1))<-.02
    if inner: g*=.45
    return co+rad.normalized()*(g+math.sin(ang*7+t*2)*.008*t+noise.noise(co*18)*.006)
up(so,fo,2)
# Kousen en schoenen
sk=obj('socks',sel('helper-tights',['shinL','shinR','footL','footR'])); ank=jp['footL'][1]
cut(sk,(0,knee-.075,0),(0,-1,0)); cut(sk,(0,ank-.02,0),(0,1,0))
up(sk,lambda co,n: co+n*(.006+.006*max(0,(co.y-ank-.2)*4)+(.004 if co.y>knee-.11 else 0)+math.sin(co.y*260)*.001),1)
bo=obj('boots',sel('helper-tights',['footL','footR','toeL','toeR','shinL','shinR'])); cut(bo,(0,ank+.012,0),(0,-1,0))
def fb(co,n):
    c=co+n*.010; 
    if c.y<.02: c.y=-.012
    return c
up(bo,fb,2)
# Huid: hoofd en nek, armen, bovenbenen
sn=obj('skin',sel('body',['head','neck','chest','shL','shR','armL','armR','foreL','foreR','handL','handR','thighL','thighR','shinL','shinR']))
bm=bmesh.new();bm.from_mesh(sn.data);dl=[]
for f in bm.faces:
    c=f.calc_center_median();x=abs(c.x)
    S='L' if c.x>0 else 'R';a,b=jp['arm'+S],jp['fore'+S];t=np.dot(np.array(c)-a,b-a)/np.dot(b-a,b-a)
    arm=x>.2 and c.y>hip-.25
    if c.y>neckcut-.03 and x<.12: continue
    if arm and t>.52: continue
    if not arm and knee-.12<c.y<hem+.06: continue
    dl.append(f)
bmesh.ops.delete(bm,geom=dl,context='FACES');bm.to_mesh(sn.data);bm.free()
ey=obj('eyes',G['helper-l-eye']+G['helper-r-eye'])
# Haar: de schedel opgedikt
top=max(v.co.y for v in sn.data.vertices); hc=jp['head']; zs=[v.co.z for v in sn.data.vertices if v.co.y>hc[1]+.05]; zf=max(zs); zb=min(zs); cz=(zf+zb)/2
ears=.0
def hair(name,thick,nape,curl):
    h=obj(name,[f for f in G['body'] if names[fd(f)] in('head','neck')]); bm=bmesh.new();bm.from_mesh(h.data);dl=[]
    for f in bm.faces:
        c=f.calc_center_median();u=(c.z-zb)/(zf-zb);ht=(c.y-hc[1])/(top-hc[1])
        line= nape if u<.42 else (.50+.0 if u<.60 else .50+(u-.60)*1.25)   # haargrens
        if u<.42 and nape>=.2: line=nape+max(0,u-.25)*1.2
        ear = .33<u<.62 and abs(c.x)>.066 and ht<.56
        if ht<line or ear or abs(f.normal.y)>.98 and ht<.5: dl.append(f)
    bmesh.ops.delete(bm,geom=dl,context='FACES')
    lo=[f for f in bm.faces]; bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.004); bm.to_mesh(h.data);bm.free()
    def fh(co,n):
        u=(co.z-zb)/(zf-zb);ht=(co.y-hc[1])/(top-hc[1]);t=thick*(.55+.6*max(0,ht))
        if nape<.1 and u<.35: t+=.012
        return co+n*(t+noise.noise(co*(95 if curl else 45))*(.009 if curl else .005))
    up(h,fh,2); return h
H=[hair('hair0',.009,.30,False),hair('hair1',.026,.22,True),hair('hair2',.016,-.18,False)]
def deci(o,r):
    m=o.modifiers.new('d','DECIMATE');m.ratio=r;bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.modifier_apply(modifier='d');o.select_set(False)
for o,r in ((sn,.42),(sh,.8),(so,1),(sk,.5),(bo,.5),(ey,.35),(H[0],.6),(H[1],.7),(H[2],.6)): deci(o,r)
face={'zf':zf,'hc':hc.tolist(),'top':top}
eyes=[np.array([v.co for v in ey.data.vertices if (v.co.x>0)==s]).mean(0) for s in(True,False)]
out=[];blob=bytearray()
def put(a): 
    while len(blob)%4: blob.append(0)
    o=len(blob);blob.extend(a.tobytes());return o
for o in [sn,sh,so,sk,bo,ey]+H:
    me=o.data;me.update();bm=bmesh.new();bm.from_mesh(me);bmesh.ops.triangulate(bm,faces=bm.faces);bmesh.ops.recalc_face_normals(bm,faces=bm.faces);bm.to_mesh(me);bm.free();me.update()
    n=len(me.vertices);co=np.array([v.co for v in me.vertices]);no=np.array([v.normal for v in me.vertices]);ix=np.array([p.vertices[:] for p in me.polygons],dtype=np.uint16)
    jw=np.zeros((n,4),np.uint8);ww=np.zeros((n,4))
    for v in me.vertices:
        g=sorted([(x.weight,x.group) for x in v.groups],reverse=True)[:4]
        for k,(w,gg) in enumerate(g): jw[v.index,k]=gg;ww[v.index,k]=w
    ww=ww/np.maximum(ww.sum(1,keepdims=True),1e-9);wi=np.round(ww*255).astype(int);wi[:,0]+=255-wi.sum(1)
    c=np.ones((n,3))
    if o.name=='skin':
        e=eyes[0];
        for i,p in enumerate(co):
            x=abs(p[0]);dy=p[1]-e[1];fr=p[2]>e[2]-.004
            if fr and abs(x-e[0])<.024 and .012<dy<.026: c[i]=(.34,.26,.22)
            elif fr and abs(x-e[0])<.02 and abs(dy)<.011: c[i]=(.68,.56,.52)
            elif fr and x<.026 and -.083<dy<-.064 and p[2]>e[2]+.012: c[i]=(.86,.55,.52)
            elif p[1]>neckcut and -.125<dy<-.05 and p[2]>e[2]-.055: c[i]=(.88,.85,.84)
            elif p[1]>neckcut and dy<-.11: c[i]=(.86,.82,.80)
    if o.name=='eyes':
        for i,p in enumerate(co): e=eyes[0 if p[0]>0 else 1]; c[i]=(.1,.08,.07) if np.hypot(p[0]-e[0],p[1]-e[1])<.0062 else (.95,.94,.92)
    out.append({'name':o.name,'n':n,'t':len(ix),'pos':put(np.round(co*10000).astype(np.int16)),'nor':put(np.round(no*127).astype(np.int8)),'col':put(np.round(c*255).astype(np.uint8)),'ji':put(jw),'jw':put(wi.astype(np.uint8)),'ix':put(ix)})
json.dump({'bones':[{'n':b[0],'p':names.index(b[2]) if b[2] else -1,'j':np.round(jp[b[0]],4).tolist()} for b in BON],'parts':out},open('out/body.json','w'));open('out/body.bin','wb').write(blob)
print([(x['name'],x['n'],x['t']) for x in out],len(blob),'top',top)
