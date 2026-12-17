from lib import *
s=reset();Q=int(sys.argv[-1]);mode=sys.argv[1]
wood=mat('d',(.20,.085,.032),.38,wood=True)
if mode=='desk':
    for i in range(6):box(0,-1.25+i*.5,0,4,.495,.05,wood,.004).location.x=i*.37%1-.5
    area(-1.5,1.6,1.6,1.2,1,60,(1,.88,.68),(0,0,0));W,H=1400,1000;o=cam((0,0,3),(0,0,0),50,W,H);o.data.type='ORTHO';o.data.ortho_scale=2.2
else:
    s.render.film_transparent=True;steel=mat('s',(.62,.63,.66),.22,1,bump=.02,scale=30);dk=mat('dk',(.05,.05,.055),.4,1);rub=mat('ru',(.03,.03,.03),.7)
    # Klem van staal: voet, scharnier en hefboom
    box(0,0,.02,.62,.16,.02,steel,.008);cyl(0,.03,.055,.028,.5,steel,ry=math.pi/2,bev=.004)
    for q in(-.27,.27):cyl(q,.03,.055,.034,.05,dk,ry=math.pi/2,bev=.004);cyl(q,-.04,.033,.014,.008,dk)
    box(0,-.075,.05,.60,.10,.012,steel,.005,rx=.25);box(0,-.125,.036,.60,.02,.03,rub,.005)
    tube([(-.18,.03,.07),(-.17,.13,.11),(-.1,.17,.12),(.1,.17,.12),(.17,.13,.11),(.18,.03,.07)],.011,steel)
    area(-.8,.9,1.4,.8,.6,14,(1,.93,.82),(0,0,0));area(.7,-.6,1.2,.5,.5,5,(.8,.88,1),(0,0,0));s.world.node_tree.nodes['Background'].inputs[1].default_value=1.6
    o=cam((0,.02,3),(0,.02,0),50,720,400);o.data.type='ORTHO';o.data.ortho_scale=.72;s.render.image_settings.color_mode='RGBA'
render('/home/claude/art/out/'+mode+'.png',Q)
