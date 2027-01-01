# Bataille navale: sea, ships and fire seen straight from above, drawn by Blender (pip install bpy): python navires.py ships booms avion mer, then images.py. 1 unit = 1 square.
import bpy,math,random,sys
from mathutils import Vector
OUT='/tmp/bn/out/';PX=200
def reset(w,h,px,samples=48,catch=True):
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
    s.render.engine='CYCLES';s.cycles.samples=samples;s.cycles.use_denoising=True;s.render.film_transparent=catch
    s.render.resolution_x=int(w*px);s.render.resolution_y=int(h*px);s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast'
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=max(w,h);o=bpy.data.objects.new('c',c);o.location=(0,0,20);s.collection.objects.link(o);s.camera=o
    l=bpy.data.lights.new('s','SUN');l.energy=4.2;l.angle=.03;l.color=(1,.95,.86);o=bpy.data.objects.new('s',l);o.rotation_euler=(math.radians(-27),math.radians(-22),0);s.collection.objects.link(o)
    w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;b=w.node_tree.nodes['Background'];b.inputs[0].default_value=(.45,.62,.85,1);b.inputs[1].default_value=.75
    if catch:
        bpy.ops.mesh.primitive_plane_add(size=40);bpy.context.object.is_shadow_catcher=True
def mat(n,c,rough=.55,metal=0,noise=.12,bump=0):
    m=bpy.data.materials.new(n);m.use_nodes=True;t=m.node_tree;p=t.nodes['Principled BSDF'];p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    x=t.nodes.new('ShaderNodeTexNoise');x.inputs['Scale'].default_value=7;x.inputs['Detail'].default_value=8
    r=t.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.3;r.color_ramp.elements[1].position=.7
    r.color_ramp.elements[0].color=(*[v*(1-noise*2) for v in c],1);r.color_ramp.elements[1].color=(*[min(1,v*(1+noise)) for v in c],1)
    t.links.new(x.outputs['Fac'],r.inputs[0]);t.links.new(r.outputs[0],p.inputs['Base Color']);return m
def pal():
    global HULL,DECK,TOP,DARK,TEAK,FLY,WHITE,YEL,SUB,RED,PLANE
    HULL=mat('hull',(.25,.29,.33));DECK=mat('deck',(.20,.235,.265));TOP=mat('top',(.46,.50,.54));DARK=mat('dark',(.035,.04,.045));TEAK=mat('teak',(.40,.27,.155),noise=.2)
    FLY=mat('fly',(.105,.118,.13),.8);WHITE=mat('white',(.85,.85,.82));YEL=mat('yel',(.85,.56,.05));SUB=mat('sub',(.05,.062,.072),.45);RED=mat('red',(.03,.08,.25));PLANE=mat('plane',(.5,.55,.6))
def fin(o,m,bev=.012):
    o.data.materials.clear();o.data.materials.append(m)
    if bev: b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=2;b.limit_method='ANGLE'
    return o
def prism(pts,z0,z1,m,bev=.012,flare=1):
    n=len(pts);v=[(x*(1 if flare==1 else .985),y*flare,z0) for x,y in pts]+[(x,y,z1) for x,y in pts]
    f=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    me=bpy.data.meshes.new('p');me.from_pydata(v,[],f);me.update();o=bpy.data.objects.new('p',me);bpy.context.scene.collection.objects.link(o);return fin(o,m,bev)
def box(x,y,z,l,w,h,m,bev=.012,rot=0):
    c,s=math.cos(rot),math.sin(rot);return prism([(x+a*c-b*s,y+a*s+b*c) for a,b in((-l/2,-w/2),(l/2,-w/2),(l/2,w/2),(-l/2,w/2))],z,z+h,m,bev)
def cyl(x,y,z,r,h,m,r2=None,bev=.008,seg=28,sx=1):
    r2=r2 or r;pts=[(x+r*sx*math.cos(t*2*math.pi/seg),y+r*math.sin(t*2*math.pi/seg)) for t in range(seg)];return prism(pts,z,z+h,m,bev)
def rod(a,b,r,m):
    a,b=Vector(a),Vector(b);bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=(b-a).length,location=(a+b)/2,vertices=12);o=bpy.context.object;o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler();return fin(o,m,0)
def outline(L,W,bow=.38,stern=.16,sw=.62,n=26):
    # half width along the ship; bow to the right
    def w(t):
        if t>1-bow: u=(t-(1-bow))/bow;return W/2*(1-u**2.1)**.9
        if t<stern: u=1-t/stern;return W/2*(1-(1-sw)*u**2)
        return W/2
    T=[i/n for i in range(n+1)];up=[((t-.5)*L,w(t)) for t in T];return up[:-1]+[(L/2,0)]+[(x,-y) for x,y in reversed(up[:-1])]
def inset(p,k,L): return [(x*(1-k/L*2),y*(1-k*2.6)) for x,y in p]
def hull(L,W,h,deck,**k):
    p=outline(L,W,**k);prism(p,-.02,h,HULL,.01,flare=.9);prism(inset(p,.035,L),h-.01,h+.006,deck,0);return p
def turret(x,y,z,s,d=1,guns=3,m=None,ang=0):
    m=m or TOP;ca,sa=math.cos(ang),math.sin(ang);R=lambda a,b:(x+d*(a*ca-b*sa),y+d*(a*sa+b*ca))
    cyl(x,y,z,s*.52,.03,DARK)
    prism([R(a*s,b*s) for a,b in((-.62,-.34),(-.5,-.46),(.2,-.46),(.52,-.3),(.52,.3),(.2,.46),(-.5,.46),(-.62,.34))],z+.03,z+.03+s*.42,m,.02)
    for g in range(guns):
        o=(g-(guns-1)/2)*s*.25;a=R(s*.45,o);b=R(s*1.55,o);rod((*a,z+.03+s*.25),(*b,z+.05+s*.33),s*.052,DARK)
def aa(x,y,z,s=.05): cyl(x,y,z,s,.03,HULL);box(x,y,z+.03,s*1.1,s*.7,s*.7,TOP,.005);rod((x,y-s*.2,z+.06),(x+s*2,y-s*.2,z+.09),.007,DARK);rod((x,y+s*.2,z+.06),(x+s*2,y+s*.2,z+.09),.007,DARK)
def boat(x,y,z,l=.17):
    prism([(x+a*l,y+b*l) for a,b in((-.5,-.13),(-.3,-.17),(.2,-.17),(.5,0),(.2,.17),(-.3,.17),(-.5,.13))],z,z+.05,WHITE,.008);prism([(x+a*l*.75,y+b*l*.6) for a,b in((-.5,-.13),(.2,-.17),(.45,0),(.2,.17),(-.5,.13))],z+.05,z+.055,TEAK,0)
def funnel(x,y,z,r,h,sx=1.5): cyl(x,y,z,r,h,TOP,sx=sx);cyl(x,y,z+h,r*.78,.006,DARK,sx=sx*1.02,bev=0)
def mast(x,y,z,h,w=.14):
    rod((x,y,z),(x,y,z+h),.012,TOP);rod((x,y-w,z+h*.8),(x,y+w,z+h*.8),.008,TOP);box(x,y,z+h*.6,.03,w*.9,.05,DARK,.004)
def plane(x,y,z,s,rot):
    c,sn=math.cos(rot),math.sin(rot);R=lambda p:[(x+s*(a*c-b*sn),y+s*(a*sn+b*c)) for a,b in p]
    S=lambda p:p+[(a,-b) for a,b in reversed(p)]
    prism(R(S([(.5,.015),(.25,.06),(-.4,.045),(-.5,.02)])),z+.03,z+.075,PLANE,.008)
    prism(R(S([(.16,.05),(.0,.5),(-.14,.5),(-.12,.05)])),z+.035,z+.047,PLANE,.003);prism(R(S([(-.36,.03),(-.42,.2),(-.5,.2),(-.49,.02)])),z+.05,z+.06,PLANE,.003)
    prism(R(S([(.24,.03),(.1,.035),(.02,.02)])),z+.075,z+.09,DARK,.004)
    for q in(-1,1): X=R([(-.07,.36*q)])[0];cyl(*X,z+.048,s*.055,.003,WHITE,bev=0);cyl(*X,z+.051,s*.032,.003,RED,bev=0)
def carrier():
    L,W=4.7,.62;hull(L,W,.2,DECK,bow=.3,stern=.1,sw=.8)
    p=[(-2.28,-.33),(2.0,-.33),(2.27,-.2),(2.27,.22),(1.6,.3),(.9,.42),(-1.0,.42),(-1.5,.33),(-2.28,.3)];prism(p,.2,.27,HULL,.01);prism([(x*.99,y*.96) for x,y in p],.268,.274,FLY,0);z=.275
    for i in range(15): box(-2.1+i*.29,-.02,z,.15,.02,.002,WHITE,0)
    for y in(-.2,.2): box(-.1,y,z,4.1,.011,.002,WHITE,0)
    for i in range(7): box(-1.9+i*.09,0,z,.011,.5,.002,DARK,0)
    for x in(-.9,.55): box(x,.29,z,.38,.22,.003,DARK,0);box(x,.29,z+.002,.35,.19,.003,DECK,0)
    for i in range(3): box(2.12-i*.05,0,z,.018,.3,.002,YEL,0)
    box(.25,-.265,z,.85,.12,.13,TOP);box(.35,-.265,z+.13,.5,.11,.09,TOP);box(.48,-.265,z+.22,.16,.13,.05,DARK);funnel(.12,-.265,z+.2,.05,.1,1.9);mast(.34,-.265,z+.22,.3,.07)
    cyl(.52,-.265,z+.27,.05,.03,WHITE);box(-.05,-.265,z+.13,.1,.08,.07,HULL)
    for x in(.85,-.35): turret(x,-.265,z,.1,1 if x>0 else -1,2)
    for i in range(6): plane(-2.0+i*.235,.17 if i<3 else .17,z,.25,-.9)
    for i in range(4): plane(-1.95+i*.25,-.2,z,.25,.9)
    plane(1.35,0,z,.27,0);plane(.95,.24,z,.25,-.4)
    for x in(-1.7,-.6,.0,1.35): aa(x,.0+(.45 if -1<x<.9 else .35),.2,.035)
def cruiser():
    L,W=3.75,.52;hull(L,W,.2,TEAK,bow=.42,stern=.25,sw=.5);z=.205
    turret(1.0,0,z,.27);box(.62,0,z,.36,.3,.08,TOP);turret(.62,0,z+.08,.27);turret(-1.12,0,z,.27,-1)
    box(-.16,0,z,1.25,.34,.1,TOP);box(.22,0,z+.1,.42,.28,.12,TOP);cyl(.3,0,z+.22,.11,.1,TOP);box(.34,0,z+.3,.09,.3,.04,DARK);cyl(.22,0,z+.32,.07,.05,WHITE);mast(.12,0,z+.22,.34)
    funnel(-.1,0,z+.1,.085,.2);funnel(-.42,0,z+.1,.085,.18);box(-.68,0,z+.1,.2,.2,.1,TOP);mast(-.7,0,z+.2,.25,.1);cyl(-.64,0,z+.2,.05,.05,DARK)
    for q in(-1,1):
        for x in(-.25,-.5): boat(x,q*.2,z+.1,.19)
        for x in(.05,-.75): turret(x,q*.2,z,.085,1,2,ang=q*.5)
        aa(.42,q*.2,z);aa(-1.45,q*.09,z,.035)
    plane(-1.55,0,z,.3,math.pi*.9);box(1.5,0,z,.05,.05,.03,DARK);rod((1.4,-.03,z+.01),(1.62,-.02,z+.01),.008,DARK);rod((1.4,.03,z+.01),(1.62,.02,z+.01),.008,DARK)
def destroyer():
    L,W=2.75,.36;hull(L,W,.16,DECK,bow=.45,stern=.2,sw=.55);z=.165
    turret(.86,0,z,.17,1,2);box(.58,0,z,.22,.2,.06,TOP);turret(.58,0,z+.06,.17,1,2);box(.3,0,z,.32,.24,.14,TOP);box(.36,0,z+.14,.1,.25,.05,DARK);cyl(.26,0,z+.14,.055,.06,WHITE);mast(.16,0,z+.1,.3,.1)
    funnel(.02,0,z,.06,.16);funnel(-.3,0,z,.06,.15)
    for x in(-.14,-.48): cyl(x,0,z,.07,.03,HULL);[rod((x-.13,y,z+.05),(x+.13,y,z+.05),.016,TOP) for y in(-.05,-.017,.017,.05)]
    box(-.7,0,z,.2,.18,.07,TOP);turret(-.72,0,z+.07,.17,-1,2);turret(-1.0,0,z,.17,-1,2)
    for q in(-1,1): boat(.1,q*.13,z,.15);aa(-.3,q*.13,z,.03);aa(.45,q*.13,z,.03)
    for i in range(3): cyl(-1.22-i*.05,-.06+i*.06,z,.02,.03,DARK)
def submarine():
    L=2.7;pts=[]
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1,segments=48,ring_count=32);o=bpy.context.object
    for v in o.data.vertices:
        x=v.co.x;k=(1-abs(x)**3.2)**.5/max(1e-4,(1-x*x)**.5) if abs(x)<.999 else 1;v.co=(x*L/2,v.co.y*k*.165,v.co.z*k*.13+.02)
    o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons));fin(o,SUB,0)
    prism(outline(2.35,.16,bow=.3,stern=.3,sw=.3),.1,.155,HULL,.008);z=.155
    prism(outline(.52,.15,bow=.4,stern=.5,sw=.3),z,z+.16,SUB,.015);prism([(x*.82,y*.7) for x,y in outline(.52,.15,bow=.4,stern=.5,sw=.3)],z+.155,z+.165,HULL,0)
    rod((.05,0,z+.16),(.05,0,z+.34),.012,TOP);rod((.11,.02,z+.16),(.11,.02,z+.3),.01,TOP)
    cyl(.52,0,z,.05,.03,DARK);rod((.45,0,z+.05),(.78,0,z+.06),.013,DARK);aa(-.36,0,z,.035)
    box(-1.12,0,.03,.1,.34,.03,SUB);box(.98,0,.03,.1,.32,.03,SUB)
    for i in range(8): box(-.95+i*.06,0,z,.02,.09,.002,DARK,0)
def patrol():
    L,W=1.75,.3;hull(L,W,.13,DECK,bow=.5,stern=.12,sw=.8);z=.135
    box(.12,0,z,.4,.18,.07,TOP);box(.2,0,z+.07,.18,.15,.06,TOP);box(.28,0,z+.085,.03,.16,.035,DARK);mast(.05,0,z+.07,.2,.07);turret(.52,0,z,.11,1,1);aa(-.55,0,z,.04);funnel(-.16,0,z,.035,.07)
    for q in(-1,1):
        for x in(.0,-.4): rod((x-.14,q*.105,z+.03),(x+.16,q*.125,z+.03),.022,HULL)
    boat(-.32,0,z,.15)
SHIPS=dict(porte=(carrier,5),croiseur=(cruiser,4),contre=(destroyer,3),sous=(submarine,3),torpilleur=(patrol,2))
def ship(n,v):
    f,L=SHIPS[n];w,h=(1.2,L) if v else (L,1.2);reset(w,h,PX);pal();f()
    if v:
        e=bpy.data.objects.new('e',None);bpy.context.scene.collection.objects.link(e)
        for o in bpy.context.scene.objects:
            if o.type=='MESH' and not o.is_shadow_catcher: o.parent=e
        e.rotation_euler[2]=math.pi/2
    save(n+('-v' if v else '-h'))
def save(n): s=bpy.context.scene;s.render.filepath=OUT+n+'.png';s.render.image_settings.color_mode='RGBA';s.render.threads_mode='FIXED';s.render.threads=4;bpy.ops.render.render(write_still=True)
def sea(w=12,h=12*1640/2360,px=2360/12):
    reset(w,h,px,16,False)
    bpy.ops.mesh.primitive_plane_add(size=1);o=bpy.context.object;m=o.modifiers.new('o','OCEAN');m.geometry_mode='GENERATE';m.resolution=m.viewport_resolution=22;m.spatial_size=13;m.size=1;m.repeat_x=m.repeat_y=1;m.wave_scale=.16;m.wind_velocity=3.2;m.choppiness=1.2;m.wave_alignment=.25;m.random_seed=4;m.use_foam=True;m.foam_layer_name='foam';m.foam_coverage=-.25
    M=bpy.data.materials.new('w');M.use_nodes=True;t=M.node_tree;p=t.nodes['Principled BSDF'];p.inputs['Roughness'].default_value=.13;p.inputs['IOR'].default_value=1.33
    nz=t.nodes.new('ShaderNodeTexNoise');nz.inputs['Scale'].default_value=.35;nz.inputs['Detail'].default_value=3;tc=t.nodes.new('ShaderNodeTexCoord');t.links.new(tc.outputs['Object'],nz.inputs['Vector'])
    r=t.nodes.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.3;r.color_ramp.elements[1].position=.72;r.color_ramp.elements[0].color=(.004,.045,.10,1);r.color_ramp.elements[1].color=(.008,.115,.17,1)
    t.links.new(nz.outputs['Fac'],r.inputs[0]);t.links.new(r.outputs[0],p.inputs['Base Color'])
    b=t.nodes.new('ShaderNodeTexNoise');b.inputs['Scale'].default_value=5;b.inputs['Detail'].default_value=6;b.inputs['Distortion'].default_value=.6;u=t.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=.35;u.inputs['Distance'].default_value=.06
    t.links.new(tc.outputs['Object'],b.inputs['Vector']);t.links.new(b.outputs['Fac'],u.inputs['Height']);t.links.new(u.outputs[0],p.inputs['Normal'])
    o.data.materials.append(M);save('mer')
def boom(n,seed,smoke=False):
    reset(2,2,160,96,True);bpy.data.objects.remove(next(o for o in bpy.context.scene.objects if o.type=='MESH'))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.95);o=bpy.context.object;M=bpy.data.materials.new('v');M.use_nodes=True;t=M.node_tree;N=t.nodes;K=t.links;N.remove(N['Principled BSDF']);V=N.new('ShaderNodeVolumePrincipled');K.new(V.outputs[0],N['Material Output'].inputs['Volume'])
    tc=N.new('ShaderNodeTexCoord');nz=N.new('ShaderNodeTexNoise');nz.noise_dimensions='4D';nz.inputs['W'].default_value=seed;nz.inputs['Scale'].default_value=3.2;nz.inputs['Detail'].default_value=7;nz.inputs['Roughness'].default_value=.62;K.new(tc.outputs['Object'],nz.inputs['Vector'])
    ln=N.new('ShaderNodeVectorMath');ln.operation='LENGTH';K.new(tc.outputs['Object'],ln.inputs[0])
    def ma(op,a,b,c=None):
        q=N.new('ShaderNodeMath');q.operation=op
        for i,x in enumerate((a,b,c)):
            if x is None: continue
            if isinstance(x,(int,float)): q.inputs[i].default_value=x
            else: K.new(x,q.inputs[i])
        return q.outputs[0]
    d=ma('SUBTRACT',ma('MULTIPLY',nz.outputs['Fac'],1.9),ma('ADD',ma('MULTIPLY',ln.outputs['Value'],1.25),.28));d2=ma('MAXIMUM',d,0)
    K.new(ma('MULTIPLY',d2,70 if not smoke else 30),V.inputs['Density']);V.inputs['Color'].default_value=(.10,.09,.085,1)
    if not smoke:
        heat=ma('MAXIMUM',ma('SUBTRACT',d2,.16),0);K.new(ma('MULTIPLY',heat,75),V.inputs['Emission Strength'])
        r=N.new('ShaderNodeValToRGB');r.color_ramp.elements[0].position=.1;r.color_ramp.elements[0].color=(1,.10,.008,1);r.color_ramp.elements[1].position=.6;r.color_ramp.elements[1].color=(1,.62,.12,1);K.new(d2,r.inputs[0]);K.new(r.outputs[0],V.inputs['Emission Color'])
    bpy.context.scene.view_settings.view_transform='Standard';bpy.context.scene.view_settings.look='None'
    o.data.materials.append(M);bpy.context.scene.cycles.volume_bounces=1;save(n)
for a in sys.argv[1:]:
    if a=='mer': sea()
    elif a=='ships': [ship(n,v) for n in SHIPS for v in(0,1)]
    elif a=='avion':
        reset(2.2,2.2,160,48,True);pal();bpy.data.objects.remove(next(o for o in bpy.context.scene.objects if o.type=='MESH'))
        plane(0,0,0,2,0);[box(.42,q*.34,.1,.34,.11,.09,PLANE,.03) for q in(-1,1)];[cyl(.64,q*.34,.12,.19,.004,DARK,bev=0) for q in ()]
        save('avion')
    elif a=='booms': [boom(f'feu{i}',i*7.3) for i in range(3)];boom('fumee',50,True)
    else: ship(a,0)
