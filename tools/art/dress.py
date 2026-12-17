from lib import *
s=reset();Q=int(sys.argv[-1]);SC=float(sys.argv[-2])
tile=mat('tile',(.62,.66,.62),.25,var=.05);grout=mat('gr',(.22,.24,.23),.9);green=mat('gt',(.03,.17,.12),.22,var=.1);wood=mat('w',(.30,.15,.06),.45,wood=True);white=mat('wh',(.8,.78,.72),.7,bump=.08,scale=60);steel=mat('st',(.6,.6,.62),.3,1);black=mat('bl',(.02,.02,.02),.5);fl=mat('fl',(.10,.11,.12),.35,bump=.05,scale=80,var=.2);blue=mat('blu',(.03,.10,.35),.85,bump=.15,scale=50);red=mat('rd',(.4,.02,.02),.85,bump=.1,scale=50)
box(0,0,-.05,9,6,.1,fl,0);box(0,3,1.6,9,.1,3.2,grout,0)
import itertools
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,2.94,0));t=bpy.context.object;t.scale=(.146,.02,.146);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);me=t.data;d=t.modifiers.new('b','BEVEL');d.width=.004;t.data.materials.append(tile)
for i,j in itertools.product(range(-28,29),range(21)):
    o=t.copy();
    if j in(8,): o.data=o.data.copy();o.data.materials[0]=green
    o.location=(i*.15,2.94,.075+j*.15);bpy.context.collection.objects.link(o)
# Bank en kapstok
box(0,2.62,.46,8.6,.42,.05,wood,.01)
for x in range(-4,5):box(x,2.62,.22,.05,.36,.44,black,.005)
box(0,2.9,1.78,8.6,.03,.14,wood,.008)
def shirt(x,m,back):
    # een hangend shirt: golvend doek
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=40,y_subdivisions=40,size=1,location=(x,2.80,1.40));o=bpy.context.object;dl=[]
    for v in o.data.vertices:
        u,w=v.co.x,v.co.y;half=.5 if w>.16 else .33-.02*w;
        yy=w*.78;xx=u*.62
        fold=math.sin(u*17+w*3+x)*.018*(1-max(0,w)*.8)
        v.co=(xx*(1 if w>.2 else .72),-.03-fold-abs(u)*.02,yy-(abs(u)**1.6)*.28*(1 if w>.1 else .3))
    fin(o,m,0,True);q=o.modifiers.new('s','SOLIDIFY');q.thickness=.006
for x in(-4,-3,-2,2,3,4):
    cyl(x,2.86,1.80,.012,.09,steel,rx=math.pi/2);sph(x,2.81,1.81,.018,steel)
for x,m in((-4,blue),(-3,blue),(3,blue),(4,blue),(-2,red)):shirt(x,m,0)
for x in(-3.5,-2.55,2.6,3.5):
    for q in(0,.13):sph(x+q,2.5,.06,.07,black,(.62,1.75,.75))
box(-3.1,2.6,.56,.5,.32,.14,blue,.05);box(3.35,2.62,.55,.34,.28,.1,white,.04)
for i in range(4):cyl(2.25+i*.1,2.62,.60,.033,.22,mat('fles',(.6,.75,.8),.1),bev=.01);cyl(2.25+i*.1,2.62,.72,.016,.03,red)
# Krijtbord in het midden: hier komt de tekst
box(0,2.86,1.62,3.5,.05,1.75,wood,.012);box(0,2.83,1.62,3.36,.02,1.62,mat('bord',(.018,.045,.035),.75,var=.35,scale=20),0);box(0,2.78,.745,3.3,.09,.03,wood,.005);cyl(-.5,2.77,.768,.008,.08,white,ry=math.pi/2);cyl(-.36,2.76,.768,.008,.05,white,ry=math.pi/2);box(.6,2.77,.785,.16,.06,.05,mat('wis',(.3,.25,.15),.9),.01)
# Lampen
for x in(-2.4,0,2.4):box(x,1.7,3.0,1.4,.16,.05,mat('buis',(1,.97,.88),.5,emit=9),.01);area(x,1.6,2.95,1.4,.3,48,(1,.95,.83),(x,2.6,.9))
s.world.node_tree.nodes['Background'].inputs[1].default_value=.12
cam((0,-2.35,1.5),(0,3,1.38),27,int(1600*SC),int(900*SC));s.view_settings.exposure=.3
print('BORD',proj((-1.66,2.82,2.42)),proj((1.66,2.82,.83)))
render('/home/claude/art/out/'+sys.argv[1],Q)
