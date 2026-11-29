#!/usr/bin/env python3
"""Prepare two standalone LODs, a collision proxy and an instrument demo.

blender -b --factory-startup -t 3 --python preparer_integration.py -- --asset-dir OUT

The final principal GLB is the sole geometry input. No game files are changed.
The separate proxy is an approximate rigid envelope, not a physics setup.
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import json
import math
from pathlib import Path
import sys

import bpy
import bmesh
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from couleurs import read_glb, write_glb, PAINT_NAME
from integration import describe_instruments, make_demo_glb


def sha256(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def descendants(obj):
    for child in obj.children:
        yield child
        yield from descendants(child)


def import_principal(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.threads_mode = 'FIXED'
    bpy.context.scene.render.threads = 3
    bpy.ops.import_scene.gltf(filepath=str(path))
    root = bpy.data.objects.get('peugeot_205_gti')
    if root is None:
        raise ValueError('Missing principal root')
    bpy.context.view_layer.update()
    return root


def triangles(obj):
    obj.data.calc_loop_triangles()
    return len(obj.data.loop_triangles)


def export_glb(root, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    root.select_set(True)
    for obj in descendants(root): obj.select_set(True)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=str(path), export_format='GLB',
        use_selection=True, export_yup=True, export_apply=True,
        export_extras=True, export_texcoords=False, export_normals=True,
        export_materials='EXPORT', export_cameras=False,
        export_lights=False, export_animations=False)


def restore_materials_and_variants(path, principal):
    """Retain the final asset's exact PBR values and its six paint mappings."""
    data, chunks = read_glb(path)
    source, _ = read_glb(principal)
    originals = {m['name']: m for m in source['materials']}
    for i, material in enumerate(data['materials']):
        name = material.get('name')
        if name not in originals:
            raise ValueError('LOD material not present in principal: ' + str(name))
        data['materials'][i] = copy.deepcopy(originals[name])
    index = next(i for i,m in enumerate(data['materials']) if m['name'] == PAINT_NAME)
    source_index = next(i for i,m in enumerate(source['materials']) if m['name'] == PAINT_NAME)
    source_primitive = next(p for mesh in source['meshes'] for p in mesh['primitives']
                            if p.get('material') == source_index)
    mappings = copy.deepcopy(source_primitive['extensions']['KHR_materials_variants']['mappings'])
    for mapping in mappings:
        src = source['materials'][mapping['material']]
        existing = next((i for i,m in enumerate(data['materials']) if m['name'] == src['name']), None)
        if existing is None:
            existing = len(data['materials'])
            data['materials'].append(copy.deepcopy(src))
        mapping['material'] = existing
    for mesh in data['meshes']:
        for primitive in mesh['primitives']:
            if primitive.get('material') == index:
                primitive.setdefault('extensions', {})['KHR_materials_variants'] = {'mappings': copy.deepcopy(mappings)}
    data.setdefault('extensions', {})['KHR_materials_variants'] = copy.deepcopy(source['extensions']['KHR_materials_variants'])
    data['extensionsUsed'] = sorted(set(data.get('extensionsUsed', [])) | set(source.get('extensionsUsed', [])))
    data.setdefault('extras', {})['paint_palette'] = copy.deepcopy(source.get('extras', {}).get('paint_palette', []))
    data['extras']['default_paint'] = source.get('extras', {}).get('default_paint', 'rouge-vallelunga')
    write_glb(path, data, chunks)


def mesh_weight(obj, level):
    names = ' '.join(m.name for m in obj.data.materials)
    # The trim and its fine red inlay form a close layered assembly. Reducing
    # either independently can move the black surface over the red signature.
    # Keep these manufactured strips and small readable lettering intact.
    if any(name in names for name in ('Anthracite_mouldings','Moulding_ridges',
                                      'GTI_red_inlay','Plate_characters','Badge_silver')):
        return None
    if obj.parent and obj.parent.get('animation_kind') == 'instrument_needle':
        return None
    if triangles(obj) < 96:
        return None
    if PAINT_NAME in names: return 1.4
    if 'Slight_green_glazing' in names: return 1.15
    if obj.name.endswith('_tire'): return 1.3
    if 'Speedline' in names: return .9
    if obj.parent and obj.parent.name == 'steering_wheel': return .8
    if 'cabin_' in names: return .7 if level == 1 else .42
    return .9


def make_lod(principal, destination, target, level):
    root = import_principal(principal)
    objects = [obj for obj in descendants(root) if obj.type == 'MESH']
    records = [(obj, triangles(obj), mesh_weight(obj, level)) for obj in objects]
    def projected(scale):
        return sum(count if weight is None else count*min(1, max(.015, scale*weight))
                   for _,count,weight in records)
    lo, hi = 0., 2.
    for _ in range(32):
        mid = (lo+hi)/2
        if projected(mid) > target: hi = mid
        else: lo = mid
    for obj,count,weight in records:
        if weight is None: continue
        ratio = min(1, max(.015, lo*weight))
        if ratio >= .99999: continue
        if obj.data.users > 1: obj.data = obj.data.copy()
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        mod = obj.modifiers.new('Measured LOD simplification', 'DECIMATE')
        mod.decimate_type = 'COLLAPSE'
        mod.ratio = ratio
        mod.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=mod.name)
    from generer import clean_meshes
    clean_meshes(root)
    count = sum(triangles(obj) for obj in objects)
    export_glb(root, destination)
    restore_materials_and_variants(destination, principal)
    exported,_ = read_glb(destination)
    exported_count = sum(exported['accessors'][primitive['indices']]['count']//3
                         for node in exported['nodes'] if 'mesh' in node
                         for primitive in exported['meshes'][node['mesh']]['primitives'])
    return {'level': level, 'file': str(destination.relative_to(principal.parent)),
            'target_triangles': target, 'triangles': exported_count,
            'blender_triangles_before_export':count,
            'bytes': destination.stat().st_size, 'sha256': sha256(destination),
            'source_sha256': sha256(principal),
            'method': 'weighted edge collapse; stronger protection for silhouette, tyres and glazing; pivots unchanged',
            'usage': 'exterior medium distance' if level == 1 else 'exterior far distance',
            'switch_distance': None,
            'switch_note': 'Select using projected pixel size and measured target hardware; no unmeasured runtime distance prescribed'}


def convex_object(name, points, material, parent):
    bm = bmesh.new()
    vertices = [bm.verts.new(p) for p in points]
    bmesh.ops.convex_hull(bm, input=vertices, use_existing_faces=False)
    unused = [v for v in bm.verts if not v.link_faces]
    if unused: bmesh.ops.delete(bm, geom=unused, context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh); bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    mesh.materials.append(material)
    return obj


def make_proxy(principal, destination):
    root = import_principal(principal)
    paint = [obj for obj in descendants(root) if obj.type == 'MESH'
             and any(mat.name == PAINT_NAME for mat in obj.data.materials)]
    points = [obj.matrix_world @ vertex.co for obj in paint for vertex in obj.data.vertices]
    if not points: raise ValueError('No body surface available for collision measurements')
    wheels = []
    for name in ('wheel_FL','wheel_FR','wheel_RL','wheel_RR'):
        wheel = bpy.data.objects[name]
        centre = wheel.matrix_world.translation.copy()
        p = [obj.matrix_world @ v.co for obj in descendants(wheel) if obj.type == 'MESH' for v in obj.data.vertices]
        radius = max(math.hypot(v.x-centre.x, v.z-centre.z) for v in p)
        half_width = max(abs(v.y-centre.y) for v in p)
        wheels.append((name, centre, radius, half_width))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    proxy = bpy.data.objects.new('collision_205_gti', None)
    bpy.context.collection.objects.link(proxy)
    proxy['role'] = 'separate approximate collision envelope; no runtime physics configured'
    mat = bpy.data.materials.new('collision_proxy')
    mat.diffuse_color = (.08, .5, .8, 1)
    body = convex_object('collision_body', points, mat, proxy)
    initial = triangles(body)
    if initial > 128:
        bpy.context.view_layer.objects.active = body
        body.select_set(True)
        modifier = body.modifiers.new('Bounded hull complexity', 'DECIMATE')
        modifier.ratio = 128 / initial
        modifier.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=modifier.name)
        reduced = [v.co.copy() for v in body.data.vertices]
        bpy.data.objects.remove(body, do_unlink=True)
        body = convex_object('collision_body', reduced, mat, proxy)
    # Enlarge the simplified convex hull minimally so the measured body paint
    # vertices remain inside it. This is deliberately a conservative envelope.
    centre = sum((v.co for v in body.data.vertices), Vector()) / len(body.data.vertices)
    scale = 1.
    for face in body.data.polygons:
        n = face.normal.copy()
        support = n.dot(body.data.vertices[face.vertices[0]].co-centre)
        if support <= 1e-8: raise ValueError('Invalid outward collision hull')
        needed = (max(n.dot(p-centre) for p in points) + .00025) / support
        scale = max(scale, needed)
    for vertex in body.data.vertices: vertex.co = centre + scale*(vertex.co-centre)
    body.data.update()
    hull_points = [list(v.co) for v in body.data.vertices]
    hull_faces = [list(p.vertices) for p in body.data.polygons]
    escape = max(max(face.normal.dot(point-body.data.vertices[face.vertices[0]].co)
                     for point in points) for face in body.data.polygons)
    if escape > 2e-5: raise ValueError('Simplified body proxy does not cover its source points')
    def gltf(v): return [float(v[0]),float(v[2]),float(-v[1])]
    parts = [{'node':'collision_body','type':'convex_hull',
              'vertices_gltf_m':[gltf(p) for p in hull_points], 'triangles':hull_faces,
              'source_surface':'Carrosserie_peinture', 'source_vertices':len(points),
              'maximum_source_escape_m':float(escape),
              'conservative_expansion_factor':float(scale)}]
    for name,centre,radius,half_width in wheels:
        sides = 24
        enclosing_radius = radius / math.cos(math.pi/sides)
        bpy.ops.mesh.primitive_cylinder_add(vertices=sides, radius=enclosing_radius,
            depth=2*half_width, end_fill_type='NGON', location=centre,
            rotation=(math.pi/2,0,0))
        obj = bpy.context.object
        obj.name = 'collision_' + name
        obj.parent = proxy
        obj.data.materials.append(mat)
        parts.append({'node':obj.name,'type':'cylinder','source_wheel':name,
                      'centre_gltf_m':gltf(centre),'axis_gltf':[0,0,1],
                      'measured_radius_m':radius,'proxy_radius_m':enclosing_radius,
                      'half_width_m':half_width,'radial_segments':sides})
    export_glb(proxy, destination)
    descriptor = {'format':'bitume-205-collision-proxy-1','units':'metre',
        'axes':{'forward':'+X','up':'+Y','right':'+Z'},
        'scope':'Approximate rigid body and four wheel envelopes. No simulation mass, inertia, suspension or runtime collisions changed.',
        'limitations':['Body hull fills cabin and wheel arches; mirrors and cosmetic trim are not separately represented.',
                       'Wheel cylinders are conservative circumscribed approximations, not tyre contact patches.'],
        'source_glb_sha256':sha256(principal),'parts':parts,
        'glb':str(destination.relative_to(principal.parent)),
        'glb_sha256':sha256(destination),'glb_bytes':destination.stat().st_size}
    manifest = destination.with_suffix('.json')
    manifest.write_text(json.dumps(descriptor,ensure_ascii=False,indent=2)+'\n')
    return {'file':str(destination.relative_to(principal.parent)),
            'descriptor':str(manifest.relative_to(principal.parent)),
            'sha256':sha256(destination),'descriptor_sha256':sha256(manifest),
            'bytes':destination.stat().st_size,'parts':len(parts),
            'triangles':sum(triangles(obj) for obj in descendants(proxy) if obj.type=='MESH')}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--asset-dir', type=Path, required=True)
    parser.add_argument('--lod1', type=int, default=150000)
    parser.add_argument('--lod2', type=int, default=50000)
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    out = args.asset_dir.resolve()
    principal = out/'peugeot-205-gti.glb'
    before = sha256(principal)
    instruments = describe_instruments(principal)
    lods=[]
    for level,target in [(1,args.lod1),(2,args.lod2)]:
        print('INTEGRATION LOD '+str(level),flush=True)
        lods.append(make_lod(principal,out/'lod'/f'peugeot-205-gti-lod{level}.glb',target,level))
    print('INTEGRATION collision',flush=True)
    collision = make_proxy(principal,out/'collision'/'peugeot-205-gti-collision.glb')
    demo = out/'integration'/'peugeot-205-gti-instruments-demo.glb'
    demo.parent.mkdir(parents=True,exist_ok=True)
    make_demo_glb(principal,demo)
    if sha256(principal)!=before: raise ValueError('Principal was modified')
    result={'format':'bitume-205-integration-package-1','asset_revision':6,
        'blender_version':bpy.app.version_string,
        'source_glb':'peugeot-205-gti.glb','source_glb_sha256':before,
        'runtime_integration':False,'instruments':instruments,
        'instrument_calibration':'Visual mapping of the printed reconstruction; not manufacturer sensor calibration.',
        'rotation_rule':'rest quaternion multiplied by a right-handed local-axis rotation of projected target angle minus projected rest angle; projection accounts for the tilted printed dial plane',
        'lods':lods,'collision':collision,
        'demo':{'file':str(demo.relative_to(out)),'sha256':sha256(demo),
                'bytes':demo.stat().st_size,'seconds':6,'animation':'gti_instruments_sweep',
                'key_times_seconds':[0,1,2,3,4,5,6],
                'poses':['rest','0%','50%','100%','50%','0%','rest']},
        'source_files_sha256':{name:sha256(HERE/name) for name in ['preparer_integration.py','integration.py','generer.py','couleurs.py','valide_glb.py','valide_integration.py']},
        'reproduce':'blender -b --factory-startup -t 3 --python preparer_integration.py -- --asset-dir OUTPUT',
        'pose_command':'python3 integration.py OUTPUT/peugeot-205-gti.glb --fraction 0.5 --output /tmp/205-half.glb'}
    (out/'integration.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n')
    print('INTEGRATION_RESULT '+json.dumps({'lods':[x['triangles'] for x in lods],'collision_triangles':collision['triangles'],'instruments':len(instruments)}),flush=True)


if __name__=='__main__': main()
