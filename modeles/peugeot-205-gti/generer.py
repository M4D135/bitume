#!/usr/bin/env python3
"""Peugeot 205 GTI 1.9, 1989 — original, texture-free procedural model.

Run with Blender 4.3+: blender -b --python generer.py -- --output <directory>
Blender coordinates: X forward, Y left, Z up, metres. Origin: ground / axle midpoint.
No game files are imported or modified. The export remains an independent asset.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import math
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector

PI = math.pi
TAU = math.tau
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

# Reference photographs are taken close to lamp height.  Keep the same view
# for all paint exports so changes to the silhouette remain directly visible.
EXTERIOR_FRONT_VIEW = ((7.0, 3.8, 1.10), (0, 0, .70), 70)
EXTERIOR_REAR_VIEW = ((-6.8, -4.8, 1.30), (-.10, 0, .70), 68)


def parse_args():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--output', type=Path, default=HERE)
    p.add_argument('--render', action='store_true', help='Render actual model views after export')
    p.add_argument('--samples', type=int, default=40)
    p.add_argument('--resolution', type=int, default=1600)
    p.add_argument('--colour', default='rouge-vallelunga', help='Body paint preset from couleurs.py')
    p.add_argument('--views', default='avant,arriere,profil,cockpit,tableau,sellerie',
                   help='Comma-separated exported GLB inspection views')
    p.add_argument('--render-colours', action='store_true', help='Render every standalone paint GLB')
    return p.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])


def material(name, color, roughness=.4, metallic=0, coat=0, alpha=1):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*color, alpha)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Coat Weight'].default_value = coat
    bsdf.inputs['Coat Roughness'].default_value = .15
    bsdf.inputs['Alpha'].default_value = alpha
    m.diffuse_color = (*color, alpha)
    if alpha < 1:
        m.surface_render_method = 'DITHERED'
        m.use_transparency_overlap = False
    return m


def empty(name, parent=None, location=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(o)
    o.empty_display_type = 'PLAIN_AXES'
    o.empty_display_size = .08
    o.parent = parent
    o.location = location
    return o


def mesh(name, verts, faces, mat, parent=None, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.parent = parent
    me.materials.append(mat)
    for f in me.polygons:
        f.use_smooth = smooth
    return ob


def apply_modifier(ob, mod):
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.ops.object.modifier_apply(modifier=mod.name)


def bevel(ob, width=.005, segments=3):
    mod = ob.modifiers.new('Manufactured edge radii', 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    apply_modifier(ob, mod)
    for f in ob.data.polygons:
        f.use_smooth = True
    mod = ob.modifiers.new('Weighted corner normals', 'WEIGHTED_NORMAL')
    mod.keep_sharp = True
    apply_modifier(ob, mod)
    return ob


def box(name, loc, size, mat, parent=None, radius=.005, segments=3):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    ob = bpy.context.object
    ob.name = name
    ob.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    ob.data.materials.append(mat)
    ob.parent = parent
    if radius:
        bevel(ob, min(radius, min(size) * .44), segments)
    return ob


def cylinder(name, loc, radius, depth, mat, parent=None, axis='Y', vertices=48, edge=.001):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc)
    ob = bpy.context.object
    ob.name = name
    if axis == 'Y':
        ob.rotation_euler.x = PI / 2
    elif axis == 'X':
        ob.rotation_euler.y = PI / 2
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    ob.data.materials.append(mat)
    ob.parent = parent
    if edge:
        bevel(ob, edge, 2)
    else:
        for p in ob.data.polygons:
            p.use_smooth = True
    return ob


def tube(name, points, radius, mat, parent=None, cyclic=False, sides=6):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 1
    curve.bevel_depth = radius
    curve.bevel_resolution = max(0, (sides - 4) // 4)
    curve.resolution_u = 1
    curve.use_fill_caps = True
    s = curve.splines.new('POLY')
    s.points.add(len(points) - 1)
    for p, co in zip(s.points, points):
        p.co = (*co, 1)
    s.use_cyclic_u = cyclic
    ob = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(ob)
    ob.data.materials.append(mat)
    ob.parent = parent
    return ob


def ribbon(name, rings, mat, parent, smooth=True):
    n = len(rings[0])
    verts = [p for ring in rings for p in ring]
    faces = [(i*n+j, i*n+j+1, (i+1)*n+j+1, (i+1)*n+j)
             for i in range(len(rings)-1) for j in range(n-1)]
    return mesh(name, verts, faces, mat, parent, smooth)


def panel(name, points, mat, parent, thickness=.008, edge=.003):
    ob = mesh(name, points, [tuple(range(len(points)))], mat, parent)
    if thickness:
        mod = ob.modifiers.new('Panel thickness', 'SOLIDIFY')
        mod.thickness = thickness
        mod.offset = 0
        apply_modifier(ob, mod)
    if edge:
        bevel(ob, edge, 2)
    return ob


def rounded_polygon(points, fraction=.08, subdivisions=4):
    """Round polygon corners in its own surface, without subdivision shrinkage."""
    out = []
    for i, p in enumerate(points):
        a, b, c = Vector(points[i-1]), Vector(p), Vector(points[(i+1) % len(points)])
        before, after = b.lerp(a, fraction), b.lerp(c, fraction)
        for j in range(subdivisions + 1):
            t = j / subdivisions
            out.append(tuple((1-t)**2*before + 2*(1-t)*t*b + t*t*after))
    return out


def text_mesh(name, text, loc, size, mat, parent, normal, right, width=None):
    """Blender's bundled outline font, converted to geometry before export."""
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body, cu.align_x, cu.align_y = text, 'CENTER', 'CENTER'
    cu.size, cu.extrude, cu.bevel_depth = size, .00035, 0
    cu.resolution_u = 2
    cu.bevel_resolution = 0
    ob = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(ob)
    ob.location, ob.parent = loc, parent
    r, n = Vector(right).normalized(), Vector(normal).normalized()
    u = n.cross(r).normalized()
    ob.rotation_euler = Matrix((r, u, n)).transposed().to_euler()
    cu.materials.append(mat)
    bpy.context.view_layer.update()
    if width:
        if cu.body and ob.bound_box:
            actual = max(p[0] for p in ob.bound_box) - min(p[0] for p in ob.bound_box)
            if actual > 0:
                ob.scale.x = width / actual
    return ob


def lerp_table(x, table):
    for (a, va), (b, vb) in zip(table, table[1:]):
        if a <= x <= b:
            return va + (vb-va)*(x-a)/(b-a)
    return table[0][1] if x < table[0][0] else table[-1][1]


def build_body(body, glass, mats):
    from carrosserie import build_shell
    from pavillon import build_cabin, build_underbody
    api = sys.modules[__name__]
    build_shell(api, body, mats)
    build_cabin(api, body, glass, mats)
    build_underbody(api, body, mats)


def build_faces(body, mats):
    from facades import build_faces as build_curved_faces
    build_curved_faces(sys.modules[__name__], body, mats)


def build_mirrors(body, mats):
    from retroviseurs import build_mirrors as build_curved_mirrors
    build_curved_mirrors(globals(), body, mats)


def lathe_y(name, profile, mat, parent, segments=72):
    verts=[]
    for axial,radius in profile:
        for i in range(segments):
            a=TAU*i/segments
            verts.append((radius*math.sin(a),axial,radius*math.cos(a)))
    faces=[]
    for j in range(len(profile)-1):
        for i in range(segments):
            n=(i+1)%segments
            faces.append((j*segments+i,j*segments+n,(j+1)*segments+n,(j+1)*segments+i))
    return mesh(name,verts,faces,mat,parent,True)


def speedline_bowl(mat,parent):
    """Continuous eight-window alloy dish, with explicit rounded hole walls.

    Each polar sector is a quad annulus around an oval opening. No boolean
    tessellation or weighted normals can introduce spokes of broken shading.
    """
    from carrosserie import _table, _curve
    profile=_table([(.023,.105),(.045,.105),(.060,.102),(.085,.090),
                    (.115,.071),(.136,.070),(.154,.079),(.172,.097),(.180,.100)])
    fractions=(0,.06,.17,.34,.56,.78,1.)
    verts,faces=[],[]
    def point(r,theta,depth=0):
        return (r*math.sin(theta),_curve(r,profile)-depth,r*math.cos(theta))
    def oval(t,expand):
        radial=.135+(.0355+expand)*math.cos(t)
        tangent=(.0335+expand)*math.sin(t)*(1-.06*math.cos(t))
        return math.hypot(radial,tangent),math.atan2(tangent,radial)
    angles=[TAU*j/64 for j in range(64)]
    # Include the four exact rectangle corners. Without these stations the
    # chord between two boundary samples clips a tiny wedge out of each sector.
    for lo,hi,dr_corner in ((0.,PI/2,.045),(PI/2,PI,-.112)):
        def corner_error(t):
            radius,theta=oval(t,.0015)
            return theta*dr_corner-(radius-.135)*(PI/8)
        f_lo=corner_error(lo)
        for _ in range(48):
            mid=(lo+hi)/2
            if corner_error(mid)*f_lo>0:lo=mid
            else:hi=mid
        t=(lo+hi)/2
        angles.extend((t,TAU-t))
    angles=sorted(angles);count=len(angles)
    for sector in range(8):
        angle=TAU*sector/8+PI/8
        outer=[]
        for j in range(count):
            radius,theta=oval(angles[j],.0015)
            dr=radius-.135
            limits=[]
            if abs(theta)>1e-10:limits.append((PI/8)/abs(theta))
            if dr>1e-10:limits.append((.180-.135)/dr)
            if dr<-1e-10:limits.append((.023-.135)/dr)
            k=min(limits)
            outer.append((.135+dr*k,theta*k))
        surfaces=[]
        for depth in (0,.010):
            rows=[]
            for fraction in fractions:
                row=[]
                for j in range(count):
                    radius,theta=oval(angles[j],.0015)
                    radius=radius*(1-fraction)+outer[j][0]*fraction
                    theta=theta*(1-fraction)+outer[j][1]*fraction
                    row.append(len(verts));verts.append(point(radius,angle+theta,depth))
                rows.append(row)
            for ri in range(len(rows)-1):
                for j in range(count):
                    n=(j+1)%count
                    f=(rows[ri][j],rows[ri][n],rows[ri+1][n],rows[ri+1][j])
                    faces.append(f if depth==0 else tuple(reversed(f)))
            surfaces.append(rows)
        # Quarter-round return at the front and back of every oval opening.
        wall=[surfaces[0][0]]
        for expansion,depth in ((.00044,.00044),(0,.0015),(0,.0085),(.00044,.00956)):
            row=[]
            for j in range(count):
                radius,theta=oval(angles[j],expansion)
                row.append(len(verts));verts.append(point(radius,angle+theta,depth))
            wall.append(row)
        wall.append(surfaces[1][0])
        for a,b in zip(wall,wall[1:]):
            for j in range(count):
                n=(j+1)%count;faces.append((a[n],a[j],b[j],b[n]))
        # The radial edges close at the centre cap and rim. Angular sector
        # edges weld to the adjacent sector during the common mesh cleanup.
        for j in range(count):
            n=(j+1)%count
            if any(abs(outer[j][0]-r)<1e-8 and abs(outer[n][0]-r)<1e-8 for r in (.023,.180)):
                a,b=surfaces[0][-1],surfaces[1][-1]
                faces.append((a[j],a[n],b[n],b[j]))
    ob=mesh('speedline_continuous_bowl',verts,faces,mat,parent,True)
    bm=bmesh.new();bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=1e-7)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(ob.data);bm.free();ob.data.update()
    return ob


def make_wheel_template(mats):
    template=empty('_wheel_template')
    rubber,metal=mats['rubber'],mats['wheel_metal']
    # 185/55 R15-like envelope, smooth round shoulders, physically open centre.
    profile=[(-.086,.188),(-.091,.200),(-.094,.222),(-.0945,.242),
             (-.091,.255),(-.085,.269),(-.074,.279),(-.063,.2845)]
    # Actual recessed circumferential channels in the tread section.
    for y in (-.046,-.017,.017,.046):
        profile.extend([(y-.0031,.2875),(y-.0020,.2845),
                        (y+.0020,.2845),(y+.0031,.2875)])
    profile += [(.063,.2845),(.074,.279),(.085,.269),(.091,.255),
                (.0945,.242),(.094,.222),(.091,.200),(.086,.188),(-.086,.188)]
    tire=lathe_y('tire',profile,rubber,template,112)
    # Fine cross sipes between the four deep longitudinal channels.
    for i in range(44):
        a=TAU*i/44
        for side in (-1,1):
            pts=[]
            for j in range(4):
                y=side*(.027+j*.014)
                rr=.2870-.004*(j/3)**2
                aa=a+side*(j-1.5)*.014
                pts.append((rr*math.sin(aa),y,rr*math.cos(aa)))
            tube('tire_sipe',pts,.0008,mats['tread'],template,sides=4)
    lathe_y('rim_barrel',[(-.081,.177),(-.081,.191),(.080,.191),(.092,.188),(.098,.181),(.091,.175),(-.081,.177)],metal,template)
    # Speedline 1.9: a continuous cast bowl, raised hub, and large oval windows.
    # The centre is part of the curved face, not an extra disc stuck to a flat plate.
    speedline_bowl(metal,template)
    lathe_y('rolled_rim_lip',[(.101,.174),(.104,.178),(.103,.185),
            (.097,.191),(.089,.193),(.084,.190),(.085,.184),(.093,.174),(.101,.174)],
            metal,template,112)
    cylinder('centre_cap',(0,.106,0),.027,.005,metal,template,vertices=48,edge=.001)
    for i in range(4):
        a=TAU*i/4+PI/4
        x,z=.046*math.sin(a),.046*math.cos(a)
        cylinder('lug_well',(x,.107,z),.0138,.003,mats['gap'],template,vertices=28,edge=.001)
        lathe=lathe_y('lug_cast_rim',[(.106,.0148),(.108,.0157),(.110,.0148),
                     (.110,.0125),(.107,.0118),(.106,.0148)],metal,template,28)
        lathe.location=(x,0,z)
        cylinder('lug_bolt',(x,.110,z),.0074,.008,mats['steel'],template,vertices=6,edge=.0006)
    # Small embossed period lion silhouette, drawn as outline geometry.
    lion=[(-.006,-.017),(.002,-.011),(-.001,-.005),(.003,.003),(.008,.008),
          (.011,.006),(.010,.001),(.013,.000),(.014,.008),(.010,.014),
          (.004,.015),(.002,.020),(-.004,.019),(-.007,.014),(-.005,.010),
          (-.010,.007),(-.014,.009),(-.015,.015),(-.018,.013),(-.016,.006),
          (-.010,.002),(-.008,-.003),(-.013,-.010),(-.013,-.014),(-.009,-.016)]
    tube('hub_lion_outline',[(x,.1095,z) for x,z in lion],.00065,
         mats['steel'],template,True,4)
    # Disc rotor is visibly recessed behind the wheel holes.
    cylinder('brake_disc',(0,.042,0),.121,.012,mats['brake'],template,vertices=64,edge=.001)
    cylinder('brake_disc_hub',(0,.050,0),.044,.018,mats['steel'],template,vertices=32,edge=.001)
    valve=cylinder('valve',(.123,.108,.113),.004,.015,mats['gap'],template,vertices=10,edge=.0006)
    # Subtle raised sidewall inscription, real geometry, never a loaded bitmap.
    text_mesh('tire_size','185/55 R15',(0,.095,-.245),.014,mats['rubber_letters'],template,(0,1,0),(-1,0,0),.132)
    # Mould witness rings and a neutral load/radial inscription, not a pasted decal.
    for radius, axial in ((.211,.093),(.265,.0875)):
        pts=[(radius*math.sin(TAU*i/112),axial, radius*math.cos(TAU*i/112)) for i in range(112)]
        tube('sidewall_mould_line',pts,.00045,mats['rubber_letters'],template,True,4)
    text_mesh('tire_radial','RADIAL TUBELESS',(0,.095,.242),.011,mats['rubber_letters'],template,(0,1,0),(-1,0,0),.150)
    return template


def build_wheels(root,body,mats):
    template=make_wheel_template(mats)
    bpy.context.view_layer.update()
    parts=list(template.children)
    for tag,x,side in [('FL',1.21,1),('FR',1.21,-1),('RL',-1.21,1),('RR',-1.21,-1)]:
        pivot=(x,side*.680,.2875)
        if tag[0]=='F':
            steer=empty('steer_'+tag,root,pivot)
            steer['axis_blender']='Z';steer['axis_gltf']='Y'
            wheel=empty('wheel_'+tag,steer)
        else:
            wheel=empty('wheel_'+tag,root,pivot)
        wheel['axis_blender']='Y';wheel['axis_gltf']='Z';wheel['radius_m']=.2875
        R=Matrix.Rotation(PI,4,'Z') if side<0 else Matrix.Identity(4)
        for ob in parts:
            dup=ob.copy()
            bpy.context.collection.objects.link(dup)
            dup.name=tag+'_'+ob.name
            dup.parent=wheel
            dup.matrix_local=R@ob.matrix_local
        cal=box('caliper_'+tag,(x+.083,side*.708,.318),(.066,.050,.126),mats['steel'],body,.012)
    for ob in parts:
        bpy.data.objects.remove(ob,do_unlink=True)
    bpy.data.objects.remove(template,do_unlink=True)


def convert_geometry(root):
    objects=[ob for ob in descendants(root) if ob.type in {'CURVE','FONT'}]
    if objects:
        bpy.ops.object.select_all(action='DESELECT')
        for ob in objects:ob.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        bpy.ops.object.convert(target='MESH')
    bpy.context.view_layer.update()


def descendants(root):
    out=[]
    for child in root.children:
        out.append(child)
        out.extend(descendants(child))
    return out


def merge_static_parts(root):
    """One mesh per rigid assembly/material, preserving wheel and steering pivots."""
    parents=[root]+[o for o in descendants(root) if o.type=='EMPTY']
    for parent in parents:
        groups={}
        for ob in list(parent.children):
            if ob.type!='MESH':continue
            key=tuple(m.name for m in ob.data.materials)
            groups.setdefault(key,[]).append(ob)
        for key,objects in groups.items():
            if len(objects)==1:continue
            bpy.ops.object.select_all(action='DESELECT')
            for ob in objects:ob.select_set(True)
            bpy.context.view_layer.objects.active=objects[0]
            bpy.ops.object.join()
            ob=bpy.context.object
            ob.name=parent.name+'__'+key[0]


def clean_meshes(root):
    for ob in descendants(root):
        if ob.type!='MESH':continue
        # BMesh does not preserve Blender's compressed custom split normals.
        # Carry the evaluated corner directions through ordinary loop data,
        # including newly triangulated corners, then restore them explicitly.
        normal_attribute=None
        if ob.data.has_custom_normals:
            saved=[tuple(n.vector) for n in ob.data.corner_normals]
            normal_attribute=ob.data.attributes.new('_205_preserved_normal','FLOAT_VECTOR','CORNER').name
            for item,value in zip(ob.data.attributes[normal_attribute].data,saved):
                item.vector=value
        bm=bmesh.new();bm.from_mesh(ob.data)
        # Cap tessellation from curved outline lettering can have numerical slivers.
        bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=1e-7)
        bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=1e-9)
        bmesh.ops.triangulate(bm,faces=list(bm.faces),quad_method='BEAUTY',ngon_method='BEAUTY')
        def area64(face):
            a,b,c=[tuple(v.co) for v in face.verts]
            u=[b[k]-a[k] for k in range(3)];v=[c[k]-a[k] for k in range(3)]
            cross=(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])
            return .5*math.sqrt(sum(c*c for c in cross))
        bad=[f for f in bm.faces if area64(f) <= 1e-10]
        if bad:bmesh.ops.delete(bm,geom=bad,context='FACES')
        bm.normal_update()
        bm.to_mesh(ob.data);bm.free();ob.data.update()
        if normal_attribute:
            layer=ob.data.attributes.get(normal_attribute)
            if layer is None or len(layer.data)!=len(ob.data.loops):
                raise ValueError('Custom corner normals were lost during mesh cleanup')
            normals=[]
            for index,item in enumerate(layer.data):
                value=Vector(item.vector)
                if value.length_squared<1e-20:
                    value=Vector(ob.data.corner_normals[index].vector)
                normals.append(tuple(value.normalized()))
            ob.data.normals_split_custom_set(normals)
            ob.data.attributes.remove(layer)
            ob.data.update()
    bpy.context.view_layer.update()


def pbr_values(mat):
    s=mat.node_tree.nodes.get('Principled BSDF')
    values={'name':mat.name,'baseColor':list(s.inputs['Base Color'].default_value),
            'roughness':s.inputs['Roughness'].default_value,'metallic':s.inputs['Metallic'].default_value,
            'coat':s.inputs['Coat Weight'].default_value,
            'coatRoughness':s.inputs['Coat Roughness'].default_value,
            'ior':s.inputs['IOR'].default_value,
            'transmission':s.inputs['Transmission Weight'].default_value}
    if 'paint_id' in mat:values['paint_id']=mat['paint_id']
    if 'procedural_finish' in mat:values['procedural_finish']=dict(mat['procedural_finish'])
    return values


def export_ferro(root,path):
    """Unintegrated FERRO triangle interchange; no engine or game dependency."""
    from integration import ferro_instrument_metadata
    rot=Matrix(((1,0,0),(0,0,1),(0,-1,0)))
    R=rot.to_4x4()
    data={'format':'bitume-procedural-mesh-1','name':'Peugeot 205 GTI 1.9 (1989)','units':'metre','axes':{'forward':'+X','up':'+Y','right':'+Z'},'origin':'ground at wheelbase midpoint','group_transform':'column-major matrix relative to parent; shapes in group-local space','materials':{},'groups':[],'shapes':[]}
    objects=[root]+descendants(root)
    for ob in objects:
        if ob.type=='EMPTY':
            pos=rot@ob.matrix_world.translation
            local=ob.parent.matrix_world.inverted()@ob.matrix_world if ob.parent else ob.matrix_world
            local=R@local@R.inverted()
            data['groups'].append({'name':ob.name,'parent':ob.parent.name if ob.parent else None,'matrix':[round(local[row][col],9) for col in range(4) for row in range(4)],'pivot_world':[round(v,7) for v in pos],'rotation_axis_local':ob.get('axis_gltf'),**ferro_instrument_metadata(ob)})
    deps=bpy.context.evaluated_depsgraph_get()
    for ob in objects:
        if ob.type!='MESH':continue
        evaluated=ob.evaluated_get(deps)
        me=evaluated.to_mesh();me.calc_loop_triangles()
        group=ob.parent
        M=group.matrix_world.inverted()@ob.matrix_world if group else ob.matrix_world
        N=M.to_3x3().inverted().transposed()
        verts=[rot@(M@v.co) for v in me.vertices]
        lo=[min(float(v[k]) for v in verts) for k in range(3)]
        hi=[max(float(v[k]) for v in verts) for k in range(3)]
        center=[(lo[k]+hi[k])*.5 for k in range(3)]
        size=[max(1e-4,hi[k]-lo[k]) for k in range(3)]
        bymat={}
        for tri in me.loop_triangles:
            p=[verts[i] for i in tri.vertices]
            if (p[1]-p[0]).cross(p[2]-p[0]).length <= 2e-12:continue
            ns=[]
            for i in tri.loops:
                n=rot@(N@me.corner_normals[i].vector)
                # A welded, very thin outline can have cancelling smooth
                # corner normals. Use its real triangle normal, as a renderer
                # does, instead of serialising an undefined zero direction.
                if n.length_squared < 1e-20:
                    n=(p[1]-p[0]).cross(p[2]-p[0])
                ns.append(n.normalized())
            # Eight decimal places keep body-scale positions within 20 nm
            # while keeping the portable triangle exchange compact.
            pp=[[round((v[k]-center[k])/size[k],8) for k in range(3)] for v in p]
            nn=[]
            for n in ns:
                n=Vector([n[k]*size[k] for k in range(3)]).normalized()
                nn.append([round(v,7) for v in n])
            bymat.setdefault(tri.material_index,[]).append(pp+nn)
        for index,triangles in bymat.items():
            mat=ob.data.materials[index]
            data['materials'][mat.name]=pbr_values(mat)
            data['shapes'].append({'name':ob.name+'_'+str(index),'group':group.name,'material':mat.name,'centre':[round(v,9) for v in center],'taille':[round(v,9) for v in size],'triangles':triangles})
        evaluated.to_mesh_clear()
    encoded=json.dumps(data,separators=(',',':'),ensure_ascii=False).encode()
    with open(path,'wb') as raw:
        with gzip.GzipFile(filename='',fileobj=raw,mode='wb',mtime=0) as f:f.write(encoded)
    return {'shapes':len(data['shapes']),'triangles':sum(len(s['triangles']) for s in data['shapes']),'uncompressed_bytes':len(encoded)}


def export_asset(root,out):
    out.mkdir(parents=True,exist_ok=True)
    from finitions import register, apply_native
    register(list(bpy.data.materials),out)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.object.select_all(action='DESELECT')
    root.select_set(True)
    for ob in descendants(root):ob.select_set(True)
    bpy.context.view_layer.objects.active=root
    bpy.ops.export_scene.gltf(filepath=str(out/'peugeot-205-gti.glb'),export_format='GLB',use_selection=True,export_yup=True,export_apply=True,export_extras=True,export_texcoords=False,export_normals=True,export_materials='EXPORT',export_cameras=False,export_lights=False,export_animations=False)
    from couleurs import export_variants
    palette=export_variants(out/'peugeot-205-gti.glb',root.get('paint_variant','rouge-vallelunga'))
    stats=export_ferro(root,out/'peugeot-205-gti.ferro.json.gz')
    apply_native(list(bpy.data.materials))
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'peugeot-205-gti.blend'),compress=True)
    from integration import describe_instruments
    spec={'name':'Peugeot 205 GTI 1.9','asset_revision':6,
          'source_files_sha256':{name:hashlib.sha256((HERE/name).read_bytes()).hexdigest()
                                for name in ('generer.py','carrosserie.py','pavillon.py',
                                             'facades.py','retroviseurs.py','interieur.py',
                                             'couleurs.py','finitions.py','integration.py')},
          'instruments':describe_instruments(out/'peugeot-205-gti.glb'),
          'integration_package':'Run preparer_integration.py on the final export directory for LODs, proxy and demonstration clip',
          'visual_reference':'1989 / phase 1.5, left-hand drive, Ramier upholstery',
          'paint_variant':root.get('paint_variant','rouge-vallelunga'),
          'paint_palette':'couleurs.json','colour_variants':len(palette['palette']),
          'scale':'1 unit = 1 metre','blender_axes':{'forward':'+X','left':'+Y','up':'+Z'},'gltf_ferro_axes':{'forward':'+X','up':'+Y','right':'+Z'},'origin':'ground, midway between axles','nominal_dimensions_m':{'length':3.705,'width_including_arch_extensions_excluding_mirrors':1.589,'roof_height':1.355,'wheelbase':2.42,'tire_radius':.2875},'wheel_centres_gltf':{'wheel_FL':[1.21,.2875,-.680],'wheel_FR':[1.21,.2875,.680],'wheel_RL':[-1.21,.2875,-.680],'wheel_RR':[-1.21,.2875,.680]},'wheel_spin_axis_gltf':'Z','front_steering_axis_gltf':'Y','steering_wheel':'separate steering_wheel node; rotate about its own local axis as documented in README',
          'driver_eye_gltf':[-.44,1.165,-.34],
          'driver_target_gltf':[1.6,1.04,-.34],
          'driver_camera_note':'vehicle-local eye anchor in the rest pose; transform by the vehicle world matrix',
          'runtime_integration':False,'external_textures':False,'ferro':stats}
    (out/'modele.json').write_text(json.dumps(spec,ensure_ascii=False,indent=2)+'\n')
    return spec


def setup_render(samples,resolution):
    scene=bpy.context.scene
    scene.render.engine='CYCLES'
    scene.cycles.samples=samples
    # Some Linux Blender distributions omit OIDN; a render must still finish.
    import _cycles
    scene.cycles.use_denoising=bool(getattr(_cycles,'with_openimagedenoise',False))
    scene.cycles.adaptive_threshold=.025
    scene.cycles.max_bounces=8
    scene.cycles.transparent_max_bounces=12
    scene.render.resolution_x=resolution
    scene.render.resolution_y=round(resolution*.65)
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.film_transparent=False
    scene.world.use_nodes=True
    scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.31,.37,.48,1)
    scene.world.node_tree.nodes['Background'].inputs[1].default_value=.48
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    scene.view_settings.exposure=0
    floor=material('studio_floor',(.052,.066,.086),.48)
    box('studio_floor',(0,0,-.042),(200,200,.08),floor,None,0)
    def area(name,loc,power,size,color,target):
        ld=bpy.data.lights.new(name,'AREA');ld.energy=power;ld.shape='DISK';ld.size=size;ld.color=color
        ob=bpy.data.objects.new(name,ld);bpy.context.collection.objects.link(ob);ob.location=loc
        ob.rotation_euler=(Vector(target)-ob.location).to_track_quat('-Z','Y').to_euler()
    area('studio_key',(3.5,3.4,5.0),650,4.0,(1,.89,.78),(0,0,.7))
    area('studio_fill',(1,-4,3.1),520,3.0,(.75,.85,1),(0,0,.7))
    area('studio_rim',(-3,1.5,4.5),850,3.0,(.85,.92,1),(0,0,.8))
    area('studio_front',(4.6,-.5,1.7),130,2.2,(1,1,1),(0,0,.7))
    area('studio_cabin_softbox',(-1.3,1.9,1.5),95,1.5,(.96,.98,1),(.38,0,.85))
    bpy.data.objects['studio_cabin_softbox'].hide_render=True
    cam=bpy.data.cameras.new('inspection_camera');obj=bpy.data.objects.new('inspection_camera',cam)
    bpy.context.collection.objects.link(obj);scene.camera=obj;cam.lens=58
    return obj


def render_views(out,samples,resolution,selected=None,render_colours=False):
    # Inspect the exported GLB, not a separate decorative reconstruction.
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    bpy.ops.import_scene.gltf(filepath=str(out/'peugeot-205-gti.glb'))
    cam=setup_render(samples,resolution)
    views=[('avant',*EXTERIOR_FRONT_VIEW),
           ('arriere',*EXTERIOR_REAR_VIEW),
           ('profil',(0,6.9,.78),(.05,0,.78),60),
           ('face',(6.5,0,.90),(.0,0,.70),65),
           ('cockpit',(-.44,.34,1.165),(1.6,.34,1.04),25),
           ('aerateur',(-.28,.53,1.22),(.44,.49,.88),32),
           ('tableau',(-.40,.17,1.12),(.42,0,.84),24),
           ('compteurs',(-.12,.35,1.125),(.43,.35,.91),38),
           ('sellerie',(-.05,-.39,1.18),(-.58,.11,.70),22),
           ('jante',(2.06,1.58,.63),(1.21,.68,.30),72),
           ('optique',(2.65,1.05,1.02),(1.8,.42,.69),50)]
    if selected is not None:views=[view for view in views if view[0] in selected]
    dest=out/'apercus';dest.mkdir(exist_ok=True)
    records=[]
    palette=[]
    if render_colours:
        from couleurs import PALETTE
        palette=PALETTE
    expected=[name+'.png' for name,*_ in views]+['couleur-'+entry['id']+'.png' for entry in palette]
    manifest={'engine':'Blender Cycles','samples':samples,'width_px':resolution,
              'color_transform':'AgX / Medium High Contrast',
              'asset_source':'exported GLB reimported into an empty Blender scene',
              'procedural_blender_microrelief_applied':False,
              'oidn_in_blender':bool(bpy.context.scene.cycles.use_denoising),
              'generator_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
              'expected_views':expected,'views':records}
    def checkpoint(status):
        manifest['status']=status
        temporary=dest/'rendus.json.tmp'
        temporary.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
        temporary.replace(dest/'rendus.json')
    def record_image(record):
        record['image_sha256']=hashlib.sha256((dest/record['image']).read_bytes()).hexdigest()
        record['dimensions_px']=[bpy.context.scene.render.resolution_x,bpy.context.scene.render.resolution_y]
        records.append(record)
        checkpoint('rendering')
    checkpoint('rendering')
    for name,loc,target,lens in views:
        bpy.data.objects['studio_floor'].hide_render=(name=='profil')
        cam.location=loc;cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
        cam.data.lens=lens;cam.data.type='ORTHO' if name=='profil' else 'PERSP';cam.data.ortho_scale=4.7
        cam.data.clip_start=.008
        interior=name in ('cockpit','aerateur','tableau','sellerie','compteurs')
        bpy.data.objects['studio_cabin_softbox'].hide_render=not interior
        bpy.context.scene.render.resolution_y=round(resolution*(.5625 if interior else .65))
        bpy.context.scene.view_settings.exposure=.8 if interior else 0
        bpy.context.scene.render.filepath=str(dest/(name+'.png'))
        bpy.ops.render.render(write_still=True)
        record_image({'image':name+'.png','source':'peugeot-205-gti.glb',
                        'source_sha256':hashlib.sha256((out/'peugeot-205-gti.glb').read_bytes()).hexdigest(),
                        'camera_blender':{'position':loc,'target':target,'lens_mm':lens},
                        'exposure_stops':.8 if interior else 0})
    if render_colours:
        for entry in palette:
            bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
            bpy.ops.import_scene.gltf(filepath=str(out/'couleurs'/('peugeot-205-gti-'+entry['id']+'.glb')))
            cam=setup_render(samples,resolution)
            loc,target,lens=EXTERIOR_FRONT_VIEW
            cam.location=loc
            cam.rotation_euler=(Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
            cam.data.lens=lens
            bpy.context.scene.render.filepath=str(dest/('couleur-'+entry['id']+'.png'))
            bpy.ops.render.render(write_still=True)
            source='couleurs/peugeot-205-gti-'+entry['id']+'.glb'
            record_image({'image':'couleur-'+entry['id']+'.png','source':source,
                            'source_sha256':hashlib.sha256((out/source).read_bytes()).hexdigest(),
                            'camera_blender':{'position':loc,'target':target,'lens_mm':lens},
                            'exposure_stops':0})
    checkpoint('completed')


def main():
    args=parse_args()
    args.output=args.output.expanduser().resolve()
    bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
    for datablock in list(bpy.data.materials):bpy.data.materials.remove(datablock)
    bpy.context.scene.unit_settings.system='METRIC'
    bpy.context.scene.unit_settings.scale_length=1
    mats={
        'paint':material('Carrosserie_peinture',(.49,.005,.011),.255,0,.65),
        'stripe':material('GTI_red_inlay',(.72,.014,.023),.29,.02,.15),
        'trim':material('Anthracite_mouldings',(.023,.027,.030),.58),
        'trim_edge':material('Moulding_ridges',(.035,.039,.043),.52),
        'rubber':material('Tire_and_seal_rubber',(.013,.016,.020),.75),
        'rubber_letters':material('Raised_tire_lettering',(.031,.034,.038),.77),
        'tread':material('Tread_grooves',(.005,.006,.008),.88),
        'gap':material('Recesses',(.004,.006,.008),.65),
        'metal':material('Bright_metal',(.55,.58,.61),.25,.85),
        'wheel_metal':material('Speedline_satin_alloy',(.49,.51,.54),.38,.55,.12),
        'polished':material('Rim_edge_metal',(.70,.73,.76),.19,.85),
        'steel':material('Steel',(.16,.18,.20),.40,.75),
        'brake':material('Brake_rotor',(.27,.28,.29),.43,.82),
        'underbody':material('Underseal',(.018,.023,.025),.81),
        'glass':material('Slight_green_glazing',(.045,.075,.067),.065,0,0,.17),
        'mirror':material('Mirror_silver',(.57,.66,.70),.08,1),
        'reflector':material('Lamp_reflector',(.70,.73,.75),.17,.84),
        'headlamp':material('Headlamp_glass',(.72,.77,.73),.18,.23,0,.86),
        'lens_rib':material('Headlamp_fluting',(.37,.43,.45),.27,.3),
        'amber':material('Amber_indicator',(.88,.18,.004),.21,.16,.35),
        'yellow_lens':material('Yellow_driving_lights',(.82,.63,.055),.085,0,.45,.38),
        'yellow_rib':material('Yellow_lens_fluting',(.39,.30,.035),.27,.18),
        'red_lens':material('Red_tail_lens',(.40,.006,.013),.21,.18,.45),
        'red_rib':material('Red_lens_prisms',(.61,.008,.017),.28,.12),
        'badge':material('Badge_silver',(.72,.75,.78),.26,.60),
        'heater':material('Heated_window_filament',(.12,.052,.018),.55,.20),
        'plate_front':material('Front_plate',(.80,.82,.77),.42),
        'plate_rear':material('Rear_plate',(.86,.63,.08),.42),
        'plate_ink':material('Plate_characters',(.008,.012,.015),.5),
    }
    from couleurs import apply_blender
    apply_blender(mats['paint'],args.colour)
    root=empty('peugeot_205_gti')
    root['description']='Original procedural Peugeot 205 GTI 1.9, 1989. Detailed Ramier cockpit and paint variants. Unintegrated asset.'
    root['paint_variant']=args.colour
    root['metres_per_unit']=1.0
    body=empty('body',root);glass=empty('glazing',root);cabin=empty('interior',root)
    # Create modifier-heavy assemblies before the larger body surfaces so
    # Blender does not repeatedly update those surfaces for small controls.
    print('BUILD interior',flush=True)
    from interieur import build_interior
    build_interior(cabin,mats)
    print('BUILD wheels',flush=True)
    build_wheels(root,body,mats)
    print('BUILD body',flush=True)
    build_body(body,glass,mats)
    print('BUILD faces and mirrors',flush=True)
    build_faces(body,mats)
    build_mirrors(body,mats)
    print('BUILD mesh conversion',flush=True)
    convert_geometry(root)
    from integration import prepare_instruments
    prepare_instruments(root)
    merge_static_parts(root)
    clean_meshes(root)
    print('BUILD export',flush=True)
    spec=export_asset(root,args.output)
    print('ASSET_RESULT '+json.dumps(spec['ferro']))
    if args.render:render_views(args.output,args.samples,args.resolution,
                               args.views.split(','),args.render_colours)


if __name__=='__main__':main()
