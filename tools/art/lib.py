import bpy,math,random,sys
from mathutils import Vector
random.seed(3)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.use_denoising=True;s.cycles.denoiser='OPENIMAGEDENOISE';s.cycles.max_bounces=6;s.cycles.caustics_reflective=False;s.cycles.caustics_refractive=False
    s.view_settings.view_transform='AgX';s.world=bpy.data.worlds.new('w');s.world.use_nodes=True;return s
def mat(name,col,rough=.5,metal=0,bump=0,scale=60,var=0,img=None,emit=0,wood=False,alpha=1):
    m=bpy.data.materials.get(name)
    if m:return m
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF'];c=tuple(col)+(1,)
    b.inputs['Base Color'].default_value=c;b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if emit:b.inputs['Emission Color'].default_value=c;b.inputs['Emission Strength'].default_value=emit
    tc=n.new('ShaderNodeTexCoord')
    if img:
        t=n.new('ShaderNodeTexImage');t.image=bpy.data.images.load(img);l.new(tc.outputs['UV'],t.inputs[0]);l.new(t.outputs[0],b.inputs['Base Color'])
        if emit:l.new(t.outputs[0],b.inputs['Emission Color'])
    if wood or var:
        mp=n.new('ShaderNodeMapping');l.new(tc.outputs['Object'],mp.inputs[0]);mp.inputs['Scale'].default_value=(1.2,14,14) if wood else (1,1,1)
        t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=3.2 if wood else scale/8;t.inputs['Detail'].default_value=8;t.inputs['Distortion'].default_value=1.2 if wood else 0;l.new(mp.outputs[0],t.inputs['Vector'])
        r=n.new('ShaderNodeValToRGB');k=var or .45;r.color_ramp.elements[0].position=.3;r.color_ramp.elements[1].position=.72;r.color_ramp.elements[0].color=tuple(x*(1-k) for x in col)+(1,);r.color_ramp.elements[1].color=tuple(min(1,x*(1+k*.6)) for x in col)+(1,);l.new(t.outputs[0],r.inputs[0]);l.new(r.outputs[0],b.inputs['Base Color'])
    if bump:
        t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=scale;t.inputs['Detail'].default_value=5;l.new(tc.outputs['Object'],t.inputs['Vector']);bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=bump;l.new(t.outputs[0],bp.inputs['Height']);l.new(bp.outputs[0],b.inputs['Normal'])
    return m
def fin(o,m,bev=0,smooth=False):
    o.data.materials.append(m)
    if bev:
        d=o.modifiers.new('b','BEVEL');d.width=bev;d.segments=3;d.limit_method='ANGLE'
    if smooth or bev:
        for p in o.data.polygons:p.use_smooth=True
    return o
def box(x,y,z,w,d,h,m,bev=.004,rz=0,rx=0,ry=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z));o=bpy.context.object;o.scale=(w,d,h);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.rotation_euler=(rx,ry,rz);return fin(o,m,bev)
def cyl(x,y,z,r,h,m,r2=None,rx=0,ry=0,rz=0,bev=0,v=40):
    if r2 is None:bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,location=(x,y,z),vertices=v)
    else:bpy.ops.mesh.primitive_cone_add(radius1=r,radius2=r2,depth=h,location=(x,y,z),vertices=v)
    o=bpy.context.object;o.rotation_euler=(rx,ry,rz);fin(o,m,bev,True)
    d=o.modifiers.new('e','EDGE_SPLIT');d.split_angle=.8;return o
def sph(x,y,z,r,m,s=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=(x,y,z),segments=40,ring_count=24);o=bpy.context.object;o.scale=s;return fin(o,m,0,True)
def plane(x,y,z,w,h,m,rx=0,ry=0,rz=0):
    bpy.ops.mesh.primitive_plane_add(size=1,location=(x,y,z));o=bpy.context.object;o.scale=(w,h,1);o.rotation_euler=(rx,ry,rz);return fin(o,m)
def lathe(pts,x,y,z,m,s=1):
    v=[];f=[];N=40
    for r,h in pts:
        for i in range(N):a=i/N*math.tau;v.append((r*math.cos(a)*s,r*math.sin(a)*s,h*s))
    for j in range(len(pts)-1):
        for i in range(N):f.append((j*N+i,j*N+(i+1)%N,(j+1)*N+(i+1)%N,(j+1)*N+i))
    me=bpy.data.meshes.new('l');me.from_pydata(v,[],f);o=bpy.data.objects.new('l',me);o.location=(x,y,z);bpy.context.collection.objects.link(o);return fin(o,m,0,True)
def tube(pts,r,m):
    c=bpy.data.curves.new('c','CURVE');c.dimensions='3D';c.bevel_depth=r;s=c.splines.new('NURBS');s.points.add(len(pts)-1)
    for p,q in zip(s.points,pts):p.co=(*q,1)
    s.use_endpoint_u=True;o=bpy.data.objects.new('c',c);bpy.context.collection.objects.link(o);c.materials.append(m);return o
def area(x,y,z,w,h,e,col,look):
    l=bpy.data.lights.new('a','AREA');l.shape='RECTANGLE';l.size=w;l.size_y=h;l.energy=e;l.color=col;o=bpy.data.objects.new('a',l);o.location=(x,y,z);o.rotation_euler=(Vector(look)-Vector((x,y,z))).to_track_quat('-Z','Y').to_euler();bpy.context.collection.objects.link(o);return o
def cam(p,look,lens,W,H):
    c=bpy.data.cameras.new('c');c.lens=lens;o=bpy.data.objects.new('c',c);o.location=p;o.rotation_euler=(Vector(look)-Vector(p)).to_track_quat('-Z','Y').to_euler();bpy.context.collection.objects.link(o);s=bpy.context.scene;s.camera=o;s.render.resolution_x=W;s.render.resolution_y=H;return o
def render(f,n):
    s=bpy.context.scene;s.cycles.samples=n;s.render.filepath=f;bpy.ops.render.render(write_still=True)
def proj(p):
    from bpy_extras.object_utils import world_to_camera_view as w
    bpy.context.view_layer.update();v=w(bpy.context.scene,bpy.context.scene.camera,Vector(p));return round(v.x*100,1),round((1-v.y)*100,1)
def text(t,x,y,z,size,m,rx=0,rz=0,ry=0,align='LEFT'):
    c=bpy.data.curves.new('t','FONT');c.body=t;c.size=size;c.align_x=align;c.extrude=.0004;o=bpy.data.objects.new('t',c);o.location=(x,y,z);o.rotation_euler=(rx,ry,rz);bpy.context.collection.objects.link(o);c.materials.append(m);return o
