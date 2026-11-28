"""Micro-relief procédural de la scène Blender, sans fichier image.

glTF transporte le PBR constant et la recette dans extras.procedural_finish.
Le micro-relief natif Blender exige l'interprétation de cette recette dans un
moteur de jeu : il ne fait pas partie du modèle de matériaux glTF standard.
Les aperçus GLB du dossier apercus restent volontairement du PBR standard.
"""
from __future__ import annotations

import json


def recipe_for(name):
    lower = name.lower()
    if name == 'Carrosserie_peinture':
        return dict(kind='paint_orange_peel', scale_per_m=2400,
                    distance_m=.000018, strength=.09, detail=2.0)
    if any(s in lower for s in ('cloth', 'ramier', 'textile', 'weave', 'carpet', 'headliner')):
        return dict(kind='woven_fibre', scale_per_m=1250,
                    distance_m=.00016, strength=.24, detail=2.5)
    if any(s in lower for s in ('leather', 'bolster', 'cabin_black', 'steering_leather')):
        return dict(kind='fine_leather_grain', scale_per_m=780,
                    distance_m=.00018, strength=.20, detail=3.0)
    if any(s in lower for s in ('plastic', 'anthracite', 'moulding', 'underseal')):
        return dict(kind='moulded_plastic_grain', scale_per_m=1900,
                    distance_m=.00009, strength=.20, detail=2.0)
    if any(s in lower for s in ('rubber', 'tire', 'tyre')):
        return dict(kind='rubber_grain', scale_per_m=2600,
                    distance_m=.00004, strength=.13, detail=2.0)
    if name == 'Speedline_satin_alloy':
        return dict(kind='cast_alloy_grain', scale_per_m=3200,
                    distance_m=.000012, strength=.09, detail=1.5)
    return None


def register(materials, output):
    """Enregistre des recettes explicites avant les exports sans changer le PBR."""
    entries = {}
    for material in materials:
        recipe = recipe_for(material.name)
        if recipe:
            material['procedural_finish'] = recipe
            entries[material.name] = recipe
    manifest = {
        'format': 'bitume-205-procedural-finishes-1',
        'units': 'metres; local object coordinates',
        'native_blender': 'Noise Texture -> Bump -> Principled BSDF Normal',
        'gltf': 'standard PBR plus extras.procedural_finish; no baked textures',
        'ferro': 'recipe metadata only; shader adaptation is not installed in the game',
        'preview': 'apercus renders use the unmodified reimported GLB standard PBR',
        'materials': entries,
    }
    (output/'materiaux.json').write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')


def apply_native(materials):
    """Ajoute le grain seulement au .blend après l'export des bases PBR."""
    for material in materials:
        recipe = recipe_for(material.name)
        if not recipe or not material.use_nodes:
            continue
        nodes, links = material.node_tree.nodes, material.node_tree.links
        shader = nodes.get('Principled BSDF')
        if not shader or shader.inputs['Normal'].is_linked:
            continue
        coords = nodes.new('ShaderNodeTexCoord')
        coords.name = 'Local metric grain coordinates'
        coords.location = (-650, -260)
        noise = nodes.new('ShaderNodeTexNoise')
        noise.name = recipe['kind']
        noise.inputs['Scale'].default_value = recipe['scale_per_m']
        noise.inputs['Detail'].default_value = recipe['detail']
        noise.inputs['Roughness'].default_value = .68
        noise.location = (-430, -260)
        bump = nodes.new('ShaderNodeBump')
        bump.name = 'Submillimetre surface relief'
        bump.inputs['Strength'].default_value = recipe['strength']
        bump.inputs['Distance'].default_value = recipe['distance_m']
        bump.location = (-180, -180)
        links.new(coords.outputs['Object'], noise.inputs['Vector'])
        links.new(noise.outputs['Fac'], bump.inputs['Height'])
        links.new(bump.outputs['Normal'], shader.inputs['Normal'])
