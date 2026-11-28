"""Livrées de carrosserie : PBR linéaire, glTF variants et GLB autonomes.

Les teintes sont des interprétations visuelles, sans mesure spectrale d'une
peinture d'époque. Seule la peinture change : baguettes GTI, sellerie et pneus
conservent leurs matériaux. Aucun maillage ni buffer binaire n'est dupliqué
dans le GLB multicolore. Compatible Python standard hors Blender.
"""
from __future__ import annotations

import copy
import hashlib
import json
from pathlib import Path
import struct


PAINT_NAME = 'Carrosserie_peinture'
PALETTE = [
    dict(id='rouge-vallelunga', name='Rouge Vallelunga', srgb='#BA101B',
         metallic=0.0, roughness=.255, coat=.65, period='1989'),
    dict(id='blanc-meije', name='Blanc Meije', srgb='#E4E4DD',
         metallic=0.0, roughness=.25, coat=.62, period='1989'),
    dict(id='noir', name='Noir', srgb='#181C22',
         metallic=0.0, roughness=.235, coat=.70, period='1989'),
    dict(id='gris-graphite', name='Gris Graphite', srgb='#51585E',
         metallic=.60, roughness=.30, coat=.62, period='1989'),
    dict(id='gris-futura', name='Gris Futura', srgb='#A1A9AD',
         metallic=.66, roughness=.29, coat=.60, period='1989'),
    dict(id='bleu-topaze', name='Bleu Topaze', srgb='#38899D',
         metallic=.52, roughness=.28, coat=.64, period='1989'),
]


def linear_rgb(hex_color):
    values = [int(hex_color.lstrip('#')[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return [v/12.92 if v <= .04045 else ((v+.055)/1.055)**2.4 for v in values]


def preset(identifier):
    for entry in PALETTE:
        if entry['id'] == identifier:
            return entry
    raise ValueError('Couleur inconnue : ' + identifier)


def paint_pbr(entry):
    return {
        'baseColorFactor': linear_rgb(entry['srgb']) + [1.0],
        'metallicFactor': entry['metallic'],
        'roughnessFactor': entry['roughness'],
    }


def apply_blender(material, identifier):
    entry = preset(identifier)
    shader = material.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = (*linear_rgb(entry['srgb']), 1)
    shader.inputs['Metallic'].default_value = entry['metallic']
    shader.inputs['Roughness'].default_value = entry['roughness']
    shader.inputs['Coat Weight'].default_value = entry['coat']
    shader.inputs['Coat Roughness'].default_value = .14
    material.diffuse_color = (*linear_rgb(entry['srgb']), 1)
    material.name = PAINT_NAME
    material['paint_id'] = entry['id']
    material['paint_label'] = entry['name']
    material['finish'] = 'metallic' if entry['metallic'] else 'solid'


def read_glb(path):
    raw = Path(path).read_bytes()
    magic, version, length = struct.unpack_from('<4sII', raw)
    if magic != b'glTF' or version != 2 or length != len(raw):
        raise ValueError('En-tête GLB invalide')
    offset, chunks = 12, []
    while offset < len(raw):
        size, kind = struct.unpack_from('<I4s', raw, offset)
        offset += 8
        chunks.append((kind, raw[offset:offset+size]))
        offset += size
    if offset != len(raw) or not chunks or chunks[0][0] != b'JSON':
        raise ValueError('Chunks GLB invalides')
    return json.loads(chunks[0][1]), chunks[1:]


def write_glb(path, data, binary_chunks):
    encoded = json.dumps(data, separators=(',', ':'), ensure_ascii=False).encode('utf-8')
    encoded += b' ' * (-len(encoded) % 4)
    chunks = [(b'JSON', encoded)] + binary_chunks
    length = 12 + sum(8+len(content) for _, content in chunks)
    with Path(path).open('wb') as stream:
        stream.write(struct.pack('<4sII', b'glTF', 2, length))
        for kind, content in chunks:
            stream.write(struct.pack('<I4s', len(content), kind))
            stream.write(content)


def variant_material(base, entry):
    material = copy.deepcopy(base)
    material['name'] = PAINT_NAME + '__' + entry['id']
    material['pbrMetallicRoughness'] = paint_pbr(entry)
    material.setdefault('extensions', {})['KHR_materials_clearcoat'] = {
        'clearcoatFactor': entry['coat'], 'clearcoatRoughnessFactor': .14}
    material.setdefault('extras', {}).update({
        'paint_id': entry['id'], 'paint_label': entry['name'],
        'finish': 'metallic' if entry['metallic'] else 'solid'})
    return material


def export_variants(path, default='rouge-vallelunga'):
    """Ajoute KHR_materials_variants et écrit les GLB immédiatement utilisables."""
    path = Path(path)
    data, chunks = read_glb(path)
    material_indices = [i for i, m in enumerate(data['materials'])
                        if m.get('name') == PAINT_NAME]
    if len(material_indices) != 1:
        raise ValueError('Un unique matériau de carrosserie est attendu')
    paint_index = material_indices[0]
    base = data['materials'][paint_index]
    painted = [p for mesh in data['meshes'] for p in mesh['primitives']
               if p.get('material') == paint_index]
    if not painted:
        raise ValueError('Aucune primitive de carrosserie')
    # Make repeated processing safe; the generator normally starts from a fresh GLB.
    if 'KHR_materials_variants' in data.get('extensions', {}):
        raise ValueError('Le GLB possède déjà des variantes : régénérer le fichier source')
    indices = []
    for entry in PALETTE:
        indices.append(len(data['materials']))
        data['materials'].append(variant_material(base, entry))
    used = data.setdefault('extensionsUsed', [])
    for extension in ('KHR_materials_variants', 'KHR_materials_clearcoat'):
        if extension not in used:
            used.append(extension)
    data.setdefault('extensions', {})['KHR_materials_variants'] = {
        'variants': [{'name': e['name']} for e in PALETTE]}
    mapping = [{'material': material_index, 'variants': [i]}
               for i, material_index in enumerate(indices)]
    for primitive in painted:
        primitive.setdefault('extensions', {})['KHR_materials_variants'] = {
            'mappings': copy.deepcopy(mapping)}
    data.setdefault('extras', {})['paint_palette'] = [entry['id'] for entry in PALETTE]
    data['extras']['default_paint'] = default
    write_glb(path, data, chunks)
    output = path.parent / 'couleurs'
    output.mkdir(exist_ok=True)
    files = []
    for entry in PALETTE:
        variant = copy.deepcopy(data)
        variant['materials'][paint_index] = variant_material(base, entry)
        variant['materials'][paint_index]['name'] = PAINT_NAME
        variant['extras']['default_paint'] = entry['id']
        for node in variant.get('nodes', []):
            if node.get('name') == 'peugeot_205_gti':
                node.setdefault('extras', {})['paint_variant'] = entry['id']
        destination = output / ('peugeot-205-gti-' + entry['id'] + '.glb')
        write_glb(destination, variant, chunks)
        files.append({'id': entry['id'], 'name': entry['name'],
                      'file': str(destination.relative_to(path.parent)),
                      'bytes': destination.stat().st_size,
                      'sha256': hashlib.sha256(destination.read_bytes()).hexdigest()})
    manifest = {
        'format': 'bitume-205-paint-palette-1',
        'scope': 'body paint only; identical geometry, cabin and GTI red inlays',
        'colour_accuracy': 'visual approximation; no measured historical paint sample',
        'default': default, 'material': PAINT_NAME,
        'gltf_extension': 'KHR_materials_variants',
        'ferro': 'replace only materials.Carrosserie_peinture PBR values',
        'palette': [{**entry, 'baseColor': linear_rgb(entry['srgb'])+[1.0],
                     'coatRoughness': .14} for entry in PALETTE],
        'files': files,
    }
    (path.parent / 'couleurs.json').write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    return manifest
