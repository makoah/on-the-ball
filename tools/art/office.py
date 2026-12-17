from lib import *
import json
O='/home/claude/art/out/';night='night' in sys.argv;full='full' in sys.argv;Q=int(sys.argv[-1]);SC=float(sys.argv[-2])
s=reset()
wall=mat('wall',(.50,.47,.36),.9,bump=.06,scale=180,var=.06);lam=mat('lam',(.19,.085,.035),.45,wood=True);desk=mat('desk',(.26,.115,.045),.28,wood=True);floor=mat('floor',(.10,.13,.17),.95,bump=.5,scale=300,var=.25)
white=mat('white',(.8,.78,.72),.5);steel=mat('steel',(.55,.56,.58),.3,1);black=mat('black',(.02,.02,.022),.4);paper=mat('paper',(.82,.79,.70),.85,var=.04);red=mat('red',(.45,.02,.02),.22);green=mat('green',(.02,.16,.08),.25);brass=mat('brass',(.75,.5,.16),.25,1);gold=mat('gold',(.95,.62,.16),.18,1);ink=mat('ink',(.03,.03,.04),.8)
# Kamer. Wij zitten achter het bureau en kijken de kamer in (naar +y).
def wallhole(y,x0,x1,z0,z1):
    for a,b,c,d in((-4,x0,0,3),(x1,4,0,3),(x0,x1,0,z0),(x0,x1,z1,3)):box((a+b)/2,y+.1,(c+d)/2,b-a,.2,d-c,wall,0)
wallhole(4.2,-2.75,-.75,1.02,2.42)
box(-3.6,1,1.5,.2,7,3,wall,0);box(3.6,1,1.5,.2,7,3,wall,0);box(0,1,3.05,8,7,.1,mat('ceil',(.6,.58,.52),.9),0);box(0,1,-.05,8,7,.1,floor,0)
for x in range(-16,17):
    if not -2.85<x*.25-.1<-.7 or 1: box(x*.25,4.185,.45,.235,.03,.86,lam,.006)
box(0,4.17,.91,7.2,.06,.05,lam,.01);box(0,4.18,.06,7.2,.05,.12,lam,.01)
# Raam met uitzicht
v=mat('view',(1,1,1),1,img=O+('view_night.jpg' if night else 'view_day.jpg'),emit=.8 if night else .95);vp=plane(-2.15,5.6,1.42,4.6,2.6,v,rx=math.pi/2);vp.visible_shadow=False
for x in(-2.77,-1.75,-.73):box(x,4.2,1.72,.06,.12,1.44,white,.008)
for z in(1.02,2.42):box(-1.75,4.2,z,2.1,.12,.06,white,.008)
box(-1.75,4.08,1.0,2.2,.26,.035,white,.008)
for i in range(7):box(-1.75,4.1,2.38-i*.028,2.0,.05,.003,white,0,rx=.5)
# Plant in de vensterbank
pot=mat('pot',(.42,.16,.07),.8);lathe([(0,0),(.07,0),(.095,.15),(.1,.15),(.085,.14),(0,.13)],-2.45,4.06,1.02,pot);leaf=mat('leaf',(.05,.20,.04),.5,var=.4)
for i in range(26):
    a=random.random()*6.28;L=.18+random.random()*.2;h=.16+random.random()*.26
    tube([(-2.45,4.06,1.15),(-2.45+math.cos(a)*L*.4,4.06+math.sin(a)*L*.3,1.15+h),(-2.45+math.cos(a)*L,4.06+math.sin(a)*L*.6,1.12+h*.75)],.004,leaf);o=sph(-2.45+math.cos(a)*L*.8,4.06+math.sin(a)*L*.5,1.14+h*.85,.055,leaf,(1,.5,.16));o.rotation_euler=(random.random(),random.random(),a)
# Tactiekbord
box(.62,4.16,1.82,1.36,.05,.96,lam,.01);gb=mat('gb',(.03,.16,.07),.7,var=.12);box(.62,4.13,1.82,1.26,.02,.86,gb,0);ch=mat('ch',(.75,.78,.72),.9)
def cl(x0,z0,x1,z1):box((x0+x1)/2,4.117,(z0+z1)/2,abs(x1-x0)+.007,.004,abs(z1-z0)+.007,ch,0)
for a in((.05,1.44,1.19,1.44),(.05,2.2,1.19,2.2),(.05,1.44,.05,2.2),(1.19,1.44,1.19,2.2),(.62,1.44,.62,2.2),(.05,1.62,.22,1.62),(.05,2.02,.22,2.02),(.22,1.62,.22,2.02),(1.19,1.62,1.02,1.62),(1.19,2.02,1.02,2.02),(1.02,1.62,1.02,2.02)):cl(*a)
for i,(x,z) in enumerate([(.1,1.82),(.28,1.55),(.28,1.73),(.28,1.91),(.28,2.1),(.48,1.6),(.5,1.82),(.48,2.04),(.72,1.58),(.76,1.82),(.72,2.06)]):cyl(x,4.11,z,.024,.012,mat('mr',(.6,.03,.03),.4),rx=math.pi/2)
for i,(x,z) in enumerate([(.9,1.7),(.92,1.95),(.64,1.7),(.6,1.95)]):cyl(x,4.11,z,.024,.012,mat('my',(.75,.55,.05),.4),rx=math.pi/2)
tube([(.79,4.112,1.84),(.88,4.112,1.93),(1.0,4.112,1.86),(1.12,4.112,1.83)],.004,ch)
# Kalender
box(-.42,4.17,1.86,.34,.02,.46,white,.003);box(-.42,4.155,2.02,.34,.01,.13,red,0)
for r in range(5):
    for c in range(7):box(-.55+c*.043,4.155,1.9-r*.052,.026,.004,.026,ink if (r,c)!=(2,5) else red,0)
# Prijzenkast
X=2.25
box(X,4.0,1.25,1.5,.04,2.3,lam,.004)
for x in(X-.75,X+.75):box(x,3.85,1.25,.05,.34,2.3,lam,.008)
for z in(.1,.62,1.12,1.68,2.4):box(X,3.85,z,1.5,.34,.04,lam,.008)
cup=[(0,0),(.075,0),(.075,.035),(.05,.04),(.018,.07),(.014,.12),(.03,.145),(.07,.18),(.088,.25),(.092,.33),(.086,.33),(.08,.25),(0,.17)]
trop=[]
if full:
    for i in range(8):
        zz=1.14 if i>=4 else 1.70;xx=X-.54+(i%4)*.36;k=[1.15,.95,1.25,1.0,.9,1.2,1.0,1.1][i];lathe(cup,xx,3.82,zz,gold if i%3 else mat('silver',(.8,.82,.85),.15,1),k)
        for q in(-1,1):tube([(xx+q*.085*k,3.82,zz+.3*k),(xx+q*.15*k,3.82,zz+.28*k),(xx+q*.14*k,3.82,zz+.2*k),(xx+q*.07*k,3.82,zz+.19*k)],.007*k,gold)
bc=[(.4,.05,.04),(.05,.15,.35),(.5,.42,.3),(.1,.25,.12),(.3,.2,.1),(.08,.08,.1)]
for z in(.64,.12):
    x=X-.68
    while x<X+(.2 if z>.3 else .62):
        w=.03+random.random()*.035;h=.28+random.random()*.1;box(x+w/2,3.84,z+h/2,w*.94,.22,h,mat('bk%d'%random.randrange(6),bc[random.randrange(6)],.6),.003);x+=w
sph(X+.48,3.8,.76,.11,white)
# Televisie op een kastje
box(2.30,2.3,.42,.82,.52,.06,lam,.01);box(2.30,2.3,.1,.82,.52,.06,lam,.01)
for x in(1.92,2.68):box(x,2.3,.22,.04,.46,.44,lam,.01)
tv=bpy.data.objects.new('tv',None)
R=-.42
def tb(dx,dy,z,w,d,h,m,b=.02):
    x=2.28+dx*math.cos(R)-dy*math.sin(R);y=2.3+dx*math.sin(R)+dy*math.cos(R);return box(x,y,z,w,d,h,m,b,rz=R)
tb(0,.03,.76,.72,.46,.58,lam);tb(0,-.215,.76,.69,.03,.55,mat('dk',(.03,.028,.026),.35),.015)
scr=mat('scr',(1,1,1),.2,img=O+'ttx.png',emit=1.5 if night else 1.1)
x=2.96+(-.05)*math.cos(R);p=plane(2.28+(-.07)*math.cos(R)+.234*math.sin(R),2.3+(-.07)*math.sin(R)-.234*math.cos(R),.77,.47,.40,scr,rx=math.pi/2,rz=R)
for i in range(4):
    dx=.27;cx=2.28+dx*math.cos(R)+.238*math.sin(R);cy=2.3+dx*math.sin(R)-.238*math.cos(R);cyl(cx,cy,.95-i*.09,.018,.02,steel,rx=math.pi/2,rz=R)
for q in(-.5,.5):tube([(2.28,2.35,1.03),(2.28+q*.3,2.35,1.36)],.004,steel)
# Archiefkast links
G=mat('kast',(.20,.25,.27),.4,var=.08)
box(-2.62,3.25,.515,.62,.7,1.03,G,.012)
for i in range(3):box(-2.62,2.89,.2+i*.33,.56,.03,.3,G,.012);box(-2.62,2.865,.27+i*.33,.16,.03,.02,steel,.004);box(-2.62,2.873,.2+i*.33,.14,.006,.06,paper,0)
# Trainingstas en bal naast de kast
box(-1.55,2.95,.19,.72,.34,.34,mat('tas',(.04,.07,.17),.6),.06);box(-1.55,2.775,.2,.5,.01,.05,white,0);tube([(-1.75,2.95,.35),(-1.7,2.95,.55),(-1.4,2.95,.55),(-1.35,2.95,.35)],.014,black)
import bmesh
def football(x,y,z,r):
    me=bpy.data.meshes.new('f');bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=1,radius=1);co=[v.co.copy().normalized() for v in bm.verts];bm.free();phi=[c for c in co]
    bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=6,radius=1);ic=[v.normalized() for v in [Vector(a) for a in((0,1,1.618),(0,1,-1.618),(0,-1,1.618),(0,-1,-1.618),(1,1.618,0),(1,-1.618,0),(-1,1.618,0),(-1,-1.618,0),(1.618,0,1),(-1.618,0,1),(1.618,0,-1),(-1.618,0,-1))]]
    for f in bm.faces:f.material_index=1 if max(f.calc_center_median().normalized().dot(i) for i in ic)>.935 else 0;f.smooth=True
    bm.to_mesh(me);o=bpy.data.objects.new('f',me);o.location=(x,y,z);o.scale=(r,r,r);o.rotation_euler=(.4,.7,.2);me.materials.append(white);me.materials.append(black);bpy.context.collection.objects.link(o)
football(-1.0,2.8,.115,.115)
# Bureau vooraan
Z=.78
box(0,.95,Z-.03,3.3,1.15,.06,desk,.012);box(0,.98,Z+.001,1.15,.62,.006,mat('vloei',(.025,.10,.06),.8,bump=.1,scale=200),.003)
# Papieren, vulpen en fluitje op het vloeiblad
for i in range(3):box(-.05+i*.02,.93+i*.012,Z+.007+i*.002,.30,.42,.0015,paper,0,rz=.08-i*.07)
for r in range(13):box(-.02-(r%3)*.012,1.08-r*.024,Z+.0125,.2-(r%3)*.025,.003,.0004,ink,0,rz=-.06)
cyl(.21,.9,Z+.018,.006,.15,black,rx=math.pi/2,rz=.6,bev=.001);cyl(.245,.95,Z+.018,.0065,.04,brass,rx=math.pi/2,rz=.6)
cyl(.4,.86,Z+.02,.017,.024,steel,bev=.002);box(.432,.872,Z+.02,.04,.014,.02,steel,.003,rz=.2);tube([(.385,.85,Z+.02),(.33,.78,Z+.006),(.42,.72,Z+.006),(.5,.76,Z+.006),(.47,.84,Z+.006),(.40,.80,Z+.006)],.003,red)
# Krant
k=plane(-.98,.93,Z+.012,.44,.56,mat('krant',(1,1,1),.9,img=O+'krant.png'),rz=.22);box(-.98,.93,Z+.005,.44,.56,.009,paper,.002,rz=.22)
# Telefoon met draaischijf
tx,ty=-.72,1.3
def tel(dx,dy,z,w,d,h,m,b,rx=0):a=-.15;return box(tx+dx*math.cos(a)-dy*math.sin(a),ty+dx*math.sin(a)+dy*math.cos(a),z,w,d,h,m,b,rz=a,rx=rx)
tel(0,0,Z+.035,.23,.20,.06,red,.02);tel(0,.03,Z+.075,.17,.12,.06,red,.025,rx=.35);o=cyl(tx+.0,ty-.035,Z+.083,.058,.012,white,rx=.42,rz=-.15,bev=.003)
for i in range(10):
    a=i/10*5.2+.6;o=cyl(tx+math.cos(a)*.04,ty-.037+math.sin(a)*.037,Z+.091+math.sin(a)*.016,.0085,.006,black,rx=.42)
cyl(tx,ty-.038,Z+.092,.02,.006,red,rx=.42);tel(0,.045,Z+.135,.25,.035,.03,red,.014)
for q in(-.105,.105):tel(q,.045,Z+.118,.052,.055,.04,red,.018)
tube([(tx-.12,ty+.05,Z+.11),(tx-.2,ty+.02,Z+.02),(tx-.17,ty-.06,Z+.02),(tx-.11,ty+.03,Z+.02)],.006,red)
# Postbakje
bx=.80;by=1.27
for zz in(.0,.085):
    box(bx,by,Z+.012+zz,.34,.27,.006,black,.003)
    for q in(-.17,.17):box(bx+q,by,Z+.035+zz,.006,.27,.05,black,.003)
    box(bx,by+.135,Z+.035+zz,.34,.006,.05,black,.003)
    for i in range(5):box(bx+random.uniform(-.015,.015),by-.01+random.uniform(-.015,.015),Z+.02+zz+i*.004,.29,.22,.003,paper,0,rz=random.uniform(-.06,.06))
box(bx-.02,by-.03,Z+.128,.22,.11,.002,mat('env',(.75,.62,.38),.8),0,rz=.12)
# Rekenmachine met papierrol, en muntjes
cx,cy=1.0,.86;box(cx,cy,Z+.03,.2,.25,.045,mat('beige',(.5,.45,.35),.5),.012,rx=.1,rz=-.2);box(cx+.015,cy+.07,Z+.066,.16,.05,.012,mat('dis',(.03,.12,.07),.15),.003,rx=.3,rz=-.2)
for r in range(4):
    for c in range(4):
        dx=-.06+c*.04;dy=.0-r*.032;a=-.2;box(cx+dx*math.cos(a)-dy*math.sin(a),cy+dx*math.sin(a)+dy*math.cos(a),Z+.057-r*.003,.028,.021,.012,black if c<3 else red,.003,rz=-.2)
cyl(cx+.03,cy+.15,Z+.085,.024,.1,paper,ry=math.pi/2,rz=-.2)
for i in range(3):
    for j in range(5-i):cyl(1.2+i*.045,.8+(i%2)*.04,Z+.004+j*.006,.018,.005,brass if i%2 else steel,bev=.001)
# Koffie
lathe([(0,0),(.038,0),(.042,.09),(.038,.09),(.034,.012),(0,.012)],.62,1.08,Z+.0,white);cyl(.62,1.08,Z+.078,.037,.002,mat('kof',(.05,.02,.01),.1));tube([(.66,1.08,Z+.07),(.695,1.08,Z+.06),(.69,1.08,Z+.03),(.655,1.08,Z+.025)],.006,white);cyl(.62,1.08,Z+.002,.065,.006,white,r2=.07)
# Bureaulamp
lx,ly=1.3,1.34;cyl(lx,ly,Z+.012,.09,.024,brass,bev=.005);cyl(lx,ly,Z+.2,.009,.38,brass);o=cyl(lx-.04,ly-.03,Z+.40,.14,.09,green,r2=.07,ry=0);sph(lx-.04,ly-.03,Z+.37,.03,mat('bulb',(1,.8,.5),.5,emit=30 if night else 7))
pl=bpy.data.lights.new('p','POINT');pl.energy=13 if night else 3;pl.color=(1,.72,.4);pl.shadow_soft_size=.04;po=bpy.data.objects.new('p',pl);po.location=(lx-.04,ly-.03,Z+.35);bpy.context.collection.objects.link(po)
# Stoel voor bezoek
le=mat('leer',(.10,.035,.02),.4,bump=.15,scale=90);box(.05,2.35,.46,.56,.52,.1,le,.04);box(.05,2.62,.82,.54,.09,.6,le,.04,rx=-.12)
for q in(-.24,.24):tube([(.05+q,2.1,.02),(.05+q,2.12,.44)],.014,steel);tube([(.05+q,2.62,.02),(.05+q,2.6,.5)],.014,steel)
# Licht
if night:area(-1.75,4.4,1.75,1.9,1.3,14,(.45,.6,1),(-.8,0,.6));area(0,1.4,2.95,1.6,.5,30,(1,.82,.55),(0,1.6,0))
else:area(-1.75,4.55,1.95,1.9,1.4,95,(1,.86,.64),(.3,1.2,.6));area(.5,-.6,2.6,2.6,1.2,42,(.78,.86,1),(0,3,1))
if not night:
    su=bpy.data.lights.new('s','SUN');su.energy=5.5;su.color=(1,.74,.42);su.angle=.02;so=bpy.data.objects.new('s',su);so.rotation_euler=(Vector((.95,-2.1,-.95))).to_track_quat('-Z','Y').to_euler();bpy.context.collection.objects.link(so)
s.world.node_tree.nodes['Background'].inputs[0].default_value=(.05,.07,.14,1) if night else (.5,.6,.8,1);s.world.node_tree.nodes['Background'].inputs[1].default_value=.25
cam((.12,-.78,1.74),(.12,2.6,1.0),22.5,int(1600*SC),int(1000*SC));s.view_settings.exposure=.75
# Klikgebieden in procenten
def R4(*pts):
    q=[proj(p) for p in pts];xs=[a for a,_ in q];ys=[b for _,b in q];return [round(min(xs),1),round(min(ys),1),round(max(xs)-min(xs),1),round(max(ys)-min(ys),1)]
json.dump({'stadion':R4((-2.8,4.2,1),(-.72,4.2,2.45)),'programma':R4((-.6,4.16,1.62),(-.24,4.16,2.1)),'opstelling':R4((-.06,4.1,1.34),(1.3,4.1,2.3)),'erelijst':R4((1.47,3.7,1.1),(3.0,3.7,2.42)),'selectie':R4((-2.93,2.88,0),(-2.31,2.88,1.04)),'training':R4((-1.95,2.78,0),(-.86,2.78,.5)),'krant':R4((-1.2,.68,.8),(-.75,.72,.8),(-1.2,1.15,.8),(-.75,1.2,.8)),'transfers':R4((-.9,1.18,.78),(-.56,1.18,.95),(-.9,1.38,.95)),'post':R4((.62,1.12,.78),(.98,1.12,.78),(.62,1.41,.94)),'financien':R4((.88,.72,.78),(1.32,.72,.78),(.88,1.05,.88)),'teletekst':R4((1.91,2.1,.5),(2.6,1.98,.5),(1.91,2.1,1.1)),
 'bekers':[R4((2.25-.54+(i%4)*.36-.18,3.8,(1.14 if i>=4 else 1.7)),(2.25-.54+(i%4)*.36+.18,3.8,(1.14 if i>=4 else 1.7)+(.5 if i>=4 else .62))) for i in range(8)]},open(O+'hot.json','w'))
if full:
    a=json.load(open(O+'hot.json'))['bekers'];s.render.use_border=True;s.render.use_crop_to_border=True;x0,y0,x1,y1=66,8,94,44;s.render.border_min_x=x0/100;s.render.border_max_x=x1/100;s.render.border_min_y=1-y1/100;s.render.border_max_y=1-y0/100
render(O+sys.argv[1],Q)
