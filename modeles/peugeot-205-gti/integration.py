"""Independent instrument pivots and portable glTF demonstration controller.

Only ``prepare_instruments`` needs Blender. All glTF inspection, pose and clip
operations use the Python standard library and leave the source asset untouched.
The mappings reproduce the printed scales of this reconstruction; they are not
calibrations of Peugeot sensors or a vehicle simulation.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path
import struct

from couleurs import read_glb, write_glb


INSTRUMENTS = {
    'speedometer': dict(unit='km/h', values=[0, 220], angles=[225, -45]),
    'tachometer': dict(unit='rpm', values=[0, 8000], angles=[225, -45]),
    'oil_pressure': dict(unit='bar', values=[0, 2, 4, 6], angles=[150, 110, 70, 30]),
    'fuel': dict(unit='fraction', values=[0, .5, 1], angles=[150, 90, 30]),
    'oil_temperature': dict(unit='degC', values=[50, 90, 140], angles=[150, 90, 30]),
    'water_temperature': dict(unit='degC', values=[70, 90, 110], angles=[150, 90, 30]),
}


def descendants(root):
    return [child for parent in [root] for child in _descendants(parent)]


def _descendants(root):
    for child in root.children:
        yield child
        yield from _descendants(child)


def prepare_instruments(root):
    """Reparent marked needle meshes under six pivots without moving a vertex.

    Called after the cabin's uniform cluster transform and before static meshes
    are grouped by material. Each input pivot/axis is expressed in its mesh's
    local coordinates, so the actual evaluated transform supplies the placement.
    """
    import bpy
    from mathutils import Matrix, Vector

    bpy.context.view_layer.update()
    groups = {}
    for obj in descendants(root):
        if obj.type == 'MESH' and 'instrument_id' in obj:
            groups.setdefault(obj['instrument_id'], []).append(obj)
    if set(groups) != set(INSTRUMENTS):
        raise ValueError('Six marked instruments required: ' + repr(sorted(groups)))
    for identifier, objects in groups.items():
        if len(objects) != 2:
            raise ValueError('Needle and hub required for ' + identifier)
        exemplar = objects[0]
        if any(ob.parent != exemplar.parent for ob in objects):
            raise ValueError('Instrument parts have different parents')
        pivot = exemplar.matrix_world @ Vector(exemplar['needle_pivot_local'])
        axis_world = (exemplar.matrix_world.to_3x3().inverted().transposed()
                      @ Vector(exemplar['needle_axis_local'])).normalized()
        old = [(ob, ob.matrix_world.copy()) for ob in objects]
        group = bpy.data.objects.new('needle_' + identifier, None)
        bpy.context.collection.objects.link(group)
        group.parent = exemplar.parent
        group.matrix_world = Matrix.Translation(pivot)
        group.empty_display_type = 'PLAIN_AXES'
        group.empty_display_size = .025
        group.rotation_mode = 'QUATERNION'
        axis = (group.matrix_world.to_3x3().inverted() @ axis_world).normalized()
        spec = INSTRUMENTS[identifier]
        group['animation_kind'] = 'instrument_needle'
        group['instrument_id'] = identifier
        group['needle_rest_angle_degrees'] = float(exemplar['needle_rest_angle_degrees'])
        group['needle_axis_blender'] = list(axis)
        group['needle_axis_gltf'] = [axis.x, axis.z, -axis.y]
        # fp(y,z) places print in Y/Z with X following the tilted fascia.
        # Its vertical vector is slightly longer than its horizontal vector.
        # Convert printed angles to true in-plane angles before rotation.
        group['needle_angle_projection_scale'] = 1 / abs(axis.x)
        group['needle_value_unit'] = spec['unit']
        group['needle_value_knots'] = spec['values']
        group['needle_angle_knots_degrees'] = spec['angles']
        group['rest_pose_preserved'] = True
        for ob, world in old:
            ob.parent = group
            ob.matrix_world = world
        bpy.context.view_layer.update()
        if any(max(abs(ob.matrix_world[r][c] - world[r][c])
                   for r in range(4) for c in range(4)) > 1e-6 for ob, world in old):
            raise ValueError('Reparenting moved an instrument')
    bpy.context.view_layer.update()


def ferro_instrument_metadata(obj):
    if obj.get('animation_kind') != 'instrument_needle':
        return {}
    return {
        'rotation_axis_vector_local': list(obj['needle_axis_gltf']),
        'instrument': {
            'id': obj['instrument_id'],
            'unit': obj['needle_value_unit'],
            'value_knots': list(obj['needle_value_knots']),
            'angle_knots_degrees': list(obj['needle_angle_knots_degrees']),
            'rest_angle_degrees': obj['needle_rest_angle_degrees'],
            'angle_projection_scale': obj['needle_angle_projection_scale'],
            'rotation_rule': 'rest_matrix * local_axis_rotation(projected(target_angle) - projected(rest_angle))',
        },
    }


def describe_instruments(path):
    from valide_glb import local_matrix, mmul, point, IDENTITY
    data, _ = read_glb(path)
    world, parents = {}, {}
    def visit(index, transform, parent=None):
        node = data['nodes'][index]
        world[index] = mmul(transform, local_matrix(node))
        parents[index] = parent
        for child in node.get('children', []):
            visit(child, world[index], index)
    for index in data['scenes'][data.get('scene', 0)]['nodes']:
        visit(index, IDENTITY)
    result = []
    for index, node in enumerate(data['nodes']):
        props = node.get('extras', {})
        if props.get('animation_kind') != 'instrument_needle':
            continue
        result.append({
            'id': props['instrument_id'], 'node': node['name'],
            'parent': data['nodes'][parents[index]]['name'],
            'pivot_gltf_m': list(point(world[index], (0, 0, 0))),
            'axis_local_gltf': list(props['needle_axis_gltf']),
            'unit': props['needle_value_unit'],
            'value_knots': list(props['needle_value_knots']),
            'angle_knots_degrees': list(props['needle_angle_knots_degrees']),
            'rest_angle_degrees': props['needle_rest_angle_degrees'],
            'angle_projection_scale': props.get('needle_angle_projection_scale',1/abs(props['needle_axis_gltf'][0])),
            'rest_rotation_xyzw': node.get('rotation', [0, 0, 0, 1]),
        })
    if {item['id'] for item in result} != set(INSTRUMENTS):
        raise ValueError('Instrument pivots missing in exported GLB')
    return sorted(result, key=lambda item: item['id'])


def target_angle(instrument, value):
    """Piecewise linear mapping through the actual printed scale marks."""
    if not math.isfinite(value):
        raise ValueError('Instrument value must be finite')
    values, angles = instrument['value_knots'], instrument['angle_knots_degrees']
    value = min(values[-1], max(values[0], value))
    for i in range(len(values) - 1):
        if value <= values[i + 1]:
            t = (value - values[i]) / (values[i + 1] - values[i])
            return angles[i] + t * (angles[i + 1] - angles[i])
    return angles[-1]


def multiply_quaternion(a, b):
    x, y, z, w = a
    xx, yy, zz, ww = b
    return [w*xx + x*ww + y*zz - z*yy,
            w*yy - x*zz + y*ww + z*xx,
            w*zz + x*yy - y*xx + z*ww,
            w*ww - x*xx - y*yy - z*zz]


def instrument_rotation(instrument, value):
    def projected(angle):
        a = math.radians(angle)
        physical = math.degrees(math.atan2(instrument['angle_projection_scale']*math.sin(a),math.cos(a)))
        return physical + 360*round((angle-physical)/360)
    a = math.radians(projected(target_angle(instrument, value)) - projected(instrument['rest_angle_degrees'])) / 2
    axis = instrument['axis_local_gltf']
    delta = [component * math.sin(a) for component in axis] + [math.cos(a)]
    return multiply_quaternion(instrument['rest_rotation_xyzw'], delta)


def write_pose(source, destination, fraction=None, values=None, rest=False):
    if fraction is not None and not math.isfinite(fraction):
        raise ValueError('Instrument fraction must be finite')
    data, chunks = read_glb(source)
    instruments = describe_instruments(source)
    nodes = {node.get('name'): node for node in data['nodes']}
    for item in instruments:
        node = nodes[item['node']]
        if 'matrix' in node:
            raise ValueError('Expected TRS instrument node, found matrix')
        if rest:
            rotation = item['rest_rotation_xyzw']
        else:
            value = (values or {}).get(item['id'])
            if value is None and fraction is not None:
                lo, hi = item['value_knots'][0], item['value_knots'][-1]
                value = lo + min(1, max(0, fraction)) * (hi - lo)
            if value is None:
                continue
            rotation = instrument_rotation(item, float(value))
        node['rotation'] = rotation
    data.pop('animations', None)
    data.setdefault('extras', {})['instrument_pose_source_sha256'] = hashlib.sha256(Path(source).read_bytes()).hexdigest()
    write_glb(destination, data, chunks)


def make_demo_glb(source, destination):
    """Separate six-second clip: original rest, 0%, 100%, 0%, original rest.

    The principal GLB, Blender scene and FERRO exchange are never modified.
    All joints keep their rest translations/scales; only six rotations animate.
    """
    data, chunks = read_glb(source)
    if len(chunks) != 1 or chunks[0][0] != b'BIN\0' or len(data['buffers']) != 1:
        raise ValueError('One embedded binary buffer is required')
    instruments = describe_instruments(source)
    binary = bytearray(chunks[0][1][:data['buffers'][0]['byteLength']])
    def accessor(rows, kind, minimum=None, maximum=None):
        binary.extend(b'\0' * (-len(binary) % 4))
        offset = len(binary)
        for row in rows:
            binary.extend(struct.pack('<' + 'f' * len(row), *row))
        views = data.setdefault('bufferViews', [])
        view = len(views)
        views.append({'buffer': 0, 'byteOffset': offset, 'byteLength': len(binary)-offset})
        item = {'bufferView': view, 'componentType': 5126, 'count': len(rows), 'type': kind}
        if minimum is not None: item['min'] = minimum
        if maximum is not None: item['max'] = maximum
        index = len(data.setdefault('accessors', []))
        data['accessors'].append(item)
        return index
    animation = {'name': 'gti_instruments_sweep', 'samplers': [], 'channels': []}
    indices = {node.get('name'): index for index, node in enumerate(data['nodes'])}
    for item in instruments:
        rest = item['rest_rotation_xyzw']
        lo = instrument_rotation(item, item['value_knots'][0])
        hi = instrument_rotation(item, item['value_knots'][-1])
        # 270-degree sweeps need intermediate keys, otherwise quaternion slerp
        # would take the shorter 90-degree route through the wrong dial sector.
        mid = instrument_rotation(item, (item['value_knots'][0]+item['value_knots'][-1])/2)
        track_times = [0., 1., 2., 3., 4., 5., 6.]
        track = [rest, lo, mid, hi, mid, lo, rest]
        ti = accessor([[v] for v in track_times], 'SCALAR', [0.], [6.])
        oi = accessor(track, 'VEC4')
        sampler = len(animation['samplers'])
        animation['samplers'].append({'input': ti, 'output': oi, 'interpolation': 'LINEAR'})
        animation['channels'].append({'sampler': sampler, 'target': {'node': indices[item['node']], 'path': 'rotation'}})
    data['animations'] = [animation]
    data['buffers'][0]['byteLength'] = len(binary)
    binary.extend(b'\0' * (-len(binary) % 4))
    data.setdefault('extras', {})['instrument_demo'] = {
        'source_sha256': hashlib.sha256(Path(source).read_bytes()).hexdigest(),
        'seconds': 6, 'fractions': 'rest, 0, .5, 1, .5, 0, rest',
        'scope': 'demonstration of independent pivots; no simulation or sensor calibration'}
    write_glb(destination, data, [(b'BIN\0', bytes(binary))])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('--output', type=Path, required=True)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument('--demo', action='store_true')
    group.add_argument('--fraction', type=float)
    group.add_argument('--values', help='JSON object mapping instrument IDs to values')
    group.add_argument('--rest', action='store_true')
    args = parser.parse_args()
    if args.source.resolve() == args.output.resolve():
        parser.error('Use a distinct output file to preserve the rest asset')
    args.output.parent.mkdir(parents=True, exist_ok=True)
    if args.demo:
        make_demo_glb(args.source, args.output)
    else:
        write_pose(args.source, args.output, args.fraction,
                   json.loads(args.values) if args.values else None, args.rest)


if __name__ == '__main__':
    main()
