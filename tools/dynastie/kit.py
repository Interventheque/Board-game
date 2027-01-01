# Sculpting kit: volumes (distance fields), real cloth simulation, armour plates, and a painted-miniature finish. Blender as a module.
import bpy, numpy as np, math, random
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
from skimage.measure import marching_cubes
A=lambda *v:np.array(v,float)
L=lambda v:np.sqrt((v*v).sum(-1))
def ell(p,c,r): q=(p-A(*c))/A(*r);k=L(q);return (k-1)*min(r)*np.where(k>1e-6,1,1)
def cap(p,a,b,ra,rb=None):
    rb=ra if rb is None else rb;a,b=A(*a),A(*b);d=b-a;t=np.clip(((p-a)@d)/(d@d),0,1);return L(p-a-t[...,None]*d)-(ra+(rb-ra)*t)
def box(p,c,h,r=.03): q=np.abs(p-A(*c))-A(*h)+r;return L(np.maximum(q,0))+np.minimum(q.max(-1),0)-r
def un(*d,k=.08):
    o=d[0]
    for e in d[1:]: h=np.clip(.5+.5*(e-o)/k,0,1);o=e*(1-h)+o*h-k*h*(1-h)
    return o
def cut(d,e,k=.05): return -un(-d,e,k=k)
def rotm(ax,deg): return np.array(Matrix.Rotation(math.radians(deg),3,ax))

# ---------- scene
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.unit_settings.system='NONE';return s
def link(me,name,mat=None,smooth=True):
    o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o)
    if mat: me.materials.append(mat)
    if smooth: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    return o
def mesh(v,f,name,mat=None,smooth=True):
    me=bpy.data.meshes.new(name);me.from_pydata([tuple(map(float,x)) for x in v],[],[tuple(map(int,x)) for x in f]);me.update();return link(me,name,mat,smooth)
def sdf(fn,lo,hi,res,name,mat,smooth=True):
    n=[max(4,int((h-l)/res)+1) for l,h in zip(lo,hi)];ax=[np.linspace(l,h,k) for l,h,k in zip(lo,hi,n)]
    g=np.stack(np.meshgrid(*ax,indexing='ij'),-1).reshape(-1,3);d=np.concatenate([fn(g[i:i+200000]) for i in range(0,len(g),200000)]).reshape(n)
    v,f,_,_=marching_cubes(d,0);v=v*[(h-l)/(k-1) for l,h,k in zip(lo,hi,n)]+np.array(lo);return mesh(v,f,name,mat,smooth)
def xf(o,m=None,loc=(0,0,0),scale=1,pivot=(0,0,0)):
    me=o.data;v=np.empty(len(me.vertices)*3);me.vertices.foreach_get('co',v);v=v.reshape(-1,3)-A(*pivot);v=v*scale
    if m is not None: v=v@np.asarray(m).T
    v=v+A(*pivot)+A(*loc);me.vertices.foreach_set('co',v.ravel());me.update();return o
def flat_(mat): # thin rods are all edge: they take the plain colour
    k=mat.name+'_t';m=bpy.data.materials.get(k)
    if not m:
        m=mat.copy();m.name=k
        for l in list(m.node_tree.links):
            if l.from_socket.name=='Pointiness': t=l.to_socket;m.node_tree.links.remove(l);t.default_value=.505
    return m
def tube(pts,r,name,mat,taper=True,res=3,cyclic=False,flat=None):
    c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.resolution_u=6;c.bevel_depth=1;c.bevel_resolution=res;c.use_fill_caps=True
    s=c.splines.new('NURBS' if len(pts)>3 else 'POLY');s.points.add(len(pts)-1);n=len(pts);s.use_cyclic_u=cyclic
    for i,(q,p) in enumerate(zip(s.points,pts)): q.co=(*map(float,p),1);q.radius=(r(i/(n-1)) if callable(r) else r)
    if s.type=='NURBS': s.order_u=4;s.use_endpoint_u=not cyclic
    o=bpy.data.objects.new(name,c);bpy.context.scene.collection.objects.link(o);c.materials.append(flat_(mat));return o

# ---------- cloth: hung from its pinned points, it falls on the body by itself
def drape(o,pins,bodies,frames=45,wind=None,mass=.25,stiff=4,bend=.35,quality=7,dist=.03,press=0):
    s=bpy.context.scene
    for b in bodies:
        if not any(m.type=='COLLISION' for m in b.modifiers): b.modifiers.new('c','COLLISION');b.collision.thickness_outer=.025;b.collision.cloth_friction=8
    g=o.vertex_groups.new(name='pin')
    for i,w in pins: g.add([int(i)],float(w),'REPLACE')
    m=o.modifiers.new('cloth','CLOTH');t=m.settings;t.vertex_group_mass='pin';t.quality=quality;t.mass=mass;t.tension_stiffness=t.compression_stiffness=stiff;t.shear_stiffness=stiff;t.bending_stiffness=bend;t.air_damping=1.5
    m.collision_settings.distance_min=dist;m.collision_settings.use_self_collision=True;m.collision_settings.self_distance_min=.02;m.collision_settings.collision_quality=3
    m.point_cache.frame_start=1;m.point_cache.frame_end=frames;w=None
    if wind:
        bpy.ops.object.effector_add(type='WIND',location=(0,0,0));w=bpy.context.object;w.field.strength=wind[0];w.field.noise=1.2;w.field.seed=3
        w.rotation_mode='QUATERNION';w.rotation_quaternion=Vector(wind[1]).to_track_quat('Z','Y')
    s.gravity=(0,0,-9.8);s.frame_start=1;s.frame_end=frames
    for f in range(1,frames+1): s.frame_set(f)
    dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));o.modifiers.clear();o.data=me
    if w: bpy.data.objects.remove(w)
    s.frame_set(1);me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));return o
def thick(o,t=.05,sub=1):
    c=sum((v.co for v in o.data.vertices),Vector())/len(o.data.vertices)
    if sum((q.normal.dot(q.center-c)) for q in o.data.polygons)<0: o.data.flip_normals()
    if sub: m=o.modifiers.new('s','SUBSURF');m.levels=m.render_levels=sub
    m=o.modifiers.new('t','SOLIDIFY');m.thickness=t;m.offset=0;return o
def grid(P,close=False):
    n,m,_=P.shape;f=[(i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j) for i in range(n-1) for j in range(m if close else m-1)];return P.reshape(-1,3),f

# ---------- armour: small plates, laced in rows, laid on a surface
def plate(w,h,t=.035,bulge=.03,point=0):
    nx,nz=5,5;X,Z=np.meshgrid(np.linspace(-1,1,nx),np.linspace(-1,1,nz),indexing='ij');e=np.maximum(np.abs(X),np.abs(Z));y=bulge*(1-X**2)+t*(1-np.clip((e-.72)/.28,0,1)**2)
    c=1-.1*(np.abs(Z)>.9);z=Z*h/2-np.where(Z<0,point*(1-np.abs(X)),0)*np.abs(Z);v=np.stack([X*w/2*c,-y,z],-1).reshape(-1,3)
    f=[(i*nz+j,(i+1)*nz+j,(i+1)*nz+j+1,i*nz+j+1) for i in range(nx-1) for j in range(nz-1)];b=v.copy();b[:,1]=.015
    n=len(v);v=np.vstack([v,b]);rim=[(i,0) for i in range(nx)]+[(nx-1,j) for j in range(1,nz)]+[(i,nz-1) for i in range(nx-2,-1,-1)]+[(0,j) for j in range(nz-2,0,-1)];R=[i*nz+j for i,j in rim]
    f+=[(R[k],R[k-1],R[k-1]+n,R[k]+n) for k in range(len(R))];return v,f
def scatter(pl,frames,name,mat):
    V,F=[],[];v,f=pl;n=0
    for pos,x,y,z in frames: V.append(v@np.stack([x,y,z])+pos);F+=[tuple(i+n for i in q) for q in f];n+=len(v)
    return mesh(np.vstack(V),F,name,mat)
def bvh(objs):
    dg=bpy.context.evaluated_depsgraph_get();V,F,n=[],[],0
    for o in (objs if isinstance(objs,list) else [objs]):
        e=o.evaluated_get(dg);me=e.to_mesh();V+=[o.matrix_world@v.co for v in me.vertices];F+=[[i+n for i in p.vertices] for p in me.polygons];n=len(V);e.to_mesh_clear()
    return BVHTree.FromPolygons(V,F)
def on(tree,o,d,lift=.02,lean=0,up=(0,0,1)):
    # The place where a line from outside meets the surface, with its axes: along, inwards, upwards.
    h,n,_,_=tree.ray_cast(Vector(o),Vector(d))
    if h is None: return None
    n=np.array(n);n=n if n@A(*d)<0 else -n;z=A(*up)-n*(n@A(*up));z/=L(z)+1e-9;z=z+n*lean;z/=L(z);y=-(n-z*(n@z));y/=L(y);x=np.cross(y,z);return np.array(h)+n*lift,x,y,z

# ---------- paint: matte colour, dark in the hollows, light on the edges, as on a miniature painted by hand
def paint(name,col,rough=.62,metal=0,edge=.35,wash=.75,edgecol=None,spec=.35,grain=0,sheen=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF']
    b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Specular IOR Level'].default_value=spec
    g=n.new('ShaderNodeNewGeometry');r=n.new('ShaderNodeValToRGB');l.new(g.outputs['Pointiness'],r.inputs[0]);e=r.color_ramp.elements;c=np.array(col)
    lo=c*(1-wash)*A(.95,.85,.9);hi=np.array(edgecol) if edgecol else c+(1-c)*edge;e[0].position=.42;e[0].color=(*lo,1);e[1].position=.6;e[1].color=(*hi,1)
    x=e.new(.488);x.color=(*c,1);x=e.new(.525);x.color=(*c,1);out=r.outputs[0]
    ao=n.new('ShaderNodeAmbientOcclusion');ao.inputs['Distance'].default_value=.5;ao.samples=3;mx=n.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=.7
    q=n.new('ShaderNodeValToRGB');l.new(ao.outputs['AO'],q.inputs[0]);q.color_ramp.elements[0].color=(.12,.07,.09,1);q.color_ramp.elements[1].position=.75;l.new(out,mx.inputs[6]);l.new(q.outputs[0],mx.inputs[7]);out=mx.outputs[2]
    if grain:
        t=n.new('ShaderNodeTexNoise');t.inputs['Scale'].default_value=7;t.inputs['Detail'].default_value=6;bu=n.new('ShaderNodeBump');bu.inputs['Strength'].default_value=grain;bu.inputs['Distance'].default_value=.03;l.new(t.outputs[0],bu.inputs['Height']);l.new(bu.outputs[0],b.inputs['Normal'])
    l.new(out,b.inputs['Base Color']);return m

def studio(w,h,span,cz,samples=48,elev=32,turn=18,ground=True):
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.device='CPU';s.cycles.samples=samples;s.cycles.use_denoising=True;s.cycles.max_bounces=4;s.cycles.use_adaptive_sampling=True;s.cycles.adaptive_threshold=.03
    s.render.resolution_x=w;s.render.resolution_y=h;s.render.film_transparent=True;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.view_settings.exposure=-.15
    s.render.threads_mode='AUTO';W=bpy.data.worlds.new('w');s.world=W;W.use_nodes=True;W.node_tree.nodes['Background'].inputs[0].default_value=(.62,.66,.78,1);W.node_tree.nodes['Background'].inputs[1].default_value=.55
    def area(loc,power,size,col): d=bpy.data.lights.new('l','AREA');d.energy=power;d.size=size;d.color=col;o=bpy.data.objects.new('l',d);o.location=loc;o.rotation_euler=(Vector((0,0,cz))-Vector(loc)).to_track_quat('-Z','Y').to_euler();s.collection.objects.link(o)
    t=math.radians(turn);rt=lambda x,y,z:(x*math.cos(t)-y*math.sin(t),x*math.sin(t)+y*math.cos(t),z)
    area(rt(-9,-9,17),2600,4,(1,.93,.82));area(rt(11,-7,8),500,8,(.75,.85,1));area(rt(5,12,13),1500,4,(1,.9,.8))
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=span;o=bpy.data.objects.new('c',c);s.collection.objects.link(o);e=math.radians(elev);d=Vector(rt(0,-math.cos(e),math.sin(e)));o.location=Vector((0,0,cz))+d*40;o.rotation_euler=(-d).to_track_quat('-Z','Y').to_euler();c.clip_end=200;s.camera=o
    if ground: bpy.ops.mesh.primitive_plane_add(size=60,location=(0,0,0));bpy.context.object.is_shadow_catcher=True
def shoot(path): bpy.context.scene.render.filepath=path;bpy.ops.render.render(write_still=True)
