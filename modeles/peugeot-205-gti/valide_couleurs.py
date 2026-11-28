#!/usr/bin/env python3
"""Vérifie les six livrées GLB sans importer le générateur de couleurs.

Usage : python valide_couleurs.py [dossier] [--output rapport.json]

Le contrôle porte sur les fichiers exportés : conteneurs GLB, correspondance
KHR_materials_variants, couleurs linéaires, empreintes et identité de toute la
scène et du buffer entre livrées. Aucun nombre de triangles ni aucune position
de pivot n'est figé ici ; leur intégrité est comparée au GLB principal.
"""

from __future__ import annotations

import argparse
import copy
import hashlib
import json
import math
from pathlib import Path
import re
import struct
import sys


EXTENSION = "KHR_materials_variants"
PAINT = "Carrosserie_peinture"
STRIPE = "GTI_red_inlay"
EXPECTED = {
    "rouge-vallelunga": "Rouge Vallelunga",
    "blanc-meije": "Blanc Meije",
    "noir": "Noir",
    "gris-graphite": "Gris Graphite",
    "gris-futura": "Gris Futura",
    "bleu-topaze": "Bleu Topaze",
}
PIVOTS = ("wheel_FL", "wheel_FR", "wheel_RL", "wheel_RR", "steering_wheel")


class InvalidExport(ValueError):
    """Un export ne respecte pas le contrat du modèle autonome."""


def require(condition, message):
    if not condition:
        raise InvalidExport(message)


def reject_constant(value):
    raise InvalidExport("Constante JSON non finie : " + value)


def unique_keys(pairs):
    result = {}
    for key, value in pairs:
        require(key not in result, "Clé JSON répétée : " + key)
        result[key] = value
    return result


def decode_json(raw):
    return json.loads(raw, parse_constant=reject_constant,
                      object_pairs_hook=unique_keys)


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


def canonical(value):
    return json.dumps(value, ensure_ascii=False, allow_nan=False,
                      sort_keys=True, separators=(",", ":")).encode("utf-8")


def integer(value):
    return isinstance(value, int) and not isinstance(value, bool)


def index(value, collection, message):
    require(integer(value) and 0 <= value < len(collection), message)
    return value


def scalar(value, name, lower=0.0, upper=1.0):
    require(isinstance(value, (int, float)) and not isinstance(value, bool)
            and math.isfinite(value) and lower <= value <= upper,
            name + " doit être un nombre fini dans l'intervalle attendu")
    return value


def close(actual, expected, message):
    if isinstance(expected, list):
        require(isinstance(actual, list) and len(actual) == len(expected), message)
        for a, e in zip(actual, expected):
            close(a, e, message)
    else:
        scalar(actual, message)
        require(math.isclose(actual, expected, rel_tol=1e-6, abs_tol=1e-7), message)


def read_glb(path):
    """Parse strict du conteneur, indépendant de couleurs.read_glb."""
    raw = path.read_bytes()
    require(len(raw) >= 20, "En-tête GLB incomplet")
    magic, version, length = struct.unpack_from("<4sII", raw)
    require(magic == b"glTF" and version == 2 and length == len(raw),
            "Signature, version ou longueur GLB incorrecte")
    chunks, offset = [], 12
    while offset < len(raw):
        require(offset + 8 <= len(raw), "En-tête de chunk tronqué")
        size, kind = struct.unpack_from("<I4s", raw, offset)
        offset += 8
        require(size % 4 == 0 and offset + size <= len(raw),
                "Chunk tronqué ou non aligné sur quatre octets")
        chunks.append((kind, raw[offset:offset + size]))
        offset += size
    require([kind for kind, _ in chunks] == [b"JSON", b"BIN\0"],
            "Deux chunks JSON puis BIN sont attendus")
    data = decode_json(chunks[0][1].decode("utf-8"))
    require(data.get("asset", {}).get("version") == "2.0", "glTF 2.0 attendu")
    binary = chunks[1][1]
    buffers = data.get("buffers", [])
    require(len(buffers) == 1 and "uri" not in buffers[0],
            "Un unique buffer embarqué est attendu")
    size = buffers[0].get("byteLength")
    require(integer(size) and size > 0 and 0 <= len(binary) - size <= 3,
            "Taille du buffer embarqué incorrecte")
    require(not any(binary[size:]), "Padding du buffer binaire non nul")
    views = data.get("bufferViews", [])
    for view in views:
        start, count = view.get("byteOffset", 0), view.get("byteLength")
        require(view.get("buffer") == 0 and integer(start) and integer(count)
                and start >= 0 and count > 0 and start + count <= size,
                "bufferView hors du buffer embarqué")
    require(not data.get("images") and not data.get("textures"),
            "Le modèle procédural ne doit pas embarquer de texture-image")
    return data, binary, {"file": path.name, "bytes": len(raw),
                           "sha256": digest(raw), "bin_sha256": digest(binary)}


def palette_entry(entry):
    identifier = entry.get("id")
    require(identifier in EXPECTED and entry.get("name") == EXPECTED[identifier],
            "Identifiant ou nom de couleur inattendu")
    color = entry.get("srgb", "")
    require(isinstance(color, str) and re.fullmatch(r"#[0-9a-fA-F]{6}", color),
            "Teinte sRGB attendue au format #RRGGBB")
    rgb = [int(color[i:i + 2], 16) / 255.0 for i in (1, 3, 5)]
    linear = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
              for v in rgb] + [1.0]
    close(entry.get("baseColor"), linear, "Conversion sRGB vers RGB linéaire incohérente")
    for key in ("metallic", "roughness", "coat", "coatRoughness"):
        scalar(entry.get(key), "Palette : " + key)
    return linear


def verify_paint(material, entry):
    pbr = material.get("pbrMetallicRoughness", {})
    close(pbr.get("baseColorFactor"), palette_entry(entry),
          "La teinte PBR ne correspond pas à la palette : " + entry["id"])
    close(pbr.get("metallicFactor"), entry["metallic"],
          "Métallicité différente de la palette")
    close(pbr.get("roughnessFactor"), entry["roughness"],
          "Rugosité différente de la palette")
    coat = material.get("extensions", {}).get("KHR_materials_clearcoat", {})
    close(coat.get("clearcoatFactor"), entry["coat"], "Vernis différent de la palette")
    close(coat.get("clearcoatRoughnessFactor"), entry["coatRoughness"],
          "Rugosité du vernis différente de la palette")
    require(material.get("alphaMode", "OPAQUE") == "OPAQUE",
            "La carrosserie doit rester opaque")


def material_index(data, name):
    indices = [i for i, material in enumerate(data.get("materials", []))
               if material.get("name") == name]
    require(len(indices) == 1, "Un unique matériau est attendu : " + name)
    return indices[0]


def normalize_metadata(data):
    result = copy.deepcopy(data)
    result.get("extras", {}).pop("default_paint", None)
    for node in result.get("nodes", []):
        # La livrée annoncée par le nœud racine est la seule métadonnée de
        # nœud autorisée à varier. Toutes les matrices restent comparées.
        if node.get("name") == "peugeot_205_gti":
            node.get("extras", {}).pop("paint_variant", None)
    return result


def immutable_document(data, paint_index):
    result = normalize_metadata(data)
    result["materials"][paint_index] = {"checked_separately": PAINT}
    return result


def geometry_document(data):
    result = normalize_metadata(data)
    keys = ("scene", "scenes", "nodes", "meshes", "accessors", "bufferViews",
            "buffers", "skins", "animations", "cameras")
    return {key: result[key] for key in keys if key in result}


def pivot_description(data):
    nodes = data.get("nodes", [])
    result = {}
    for name in PIVOTS:
        found = [i for i, node in enumerate(nodes) if node.get("name") == name]
        require(len(found) == 1, "Pivot absent ou ambigu : " + name)
        i = found[0]
        parents = [parent for parent, node in enumerate(nodes) if i in node.get("children", [])]
        require(len(parents) <= 1, "Pivot partagé par plusieurs parents : " + name)
        node = nodes[i]
        result[name] = {
            "node": i,
            "parent": nodes[parents[0]].get("name", parents[0]) if parents else None,
            **{key: node[key] for key in ("matrix", "translation", "rotation", "scale")
               if key in node},
        }
    return result


def verify_mappings(data, palette, paint_index, stripe_index):
    require(EXTENSION in data.get("extensionsUsed", []),
            "KHR_materials_variants absent de extensionsUsed")
    variants = data.get("extensions", {}).get(EXTENSION, {}).get("variants", [])
    require([v.get("name") for v in variants] == [p["name"] for p in palette],
            "Noms ou ordre des six variantes incohérents")
    materials = data.get("materials", [])
    global_mapping = None
    painted, preserved, stripe_primitives = 0, 0, 0
    for mesh in data.get("meshes", []):
        for primitive in mesh.get("primitives", []):
            material = index(primitive.get("material"), materials,
                             "Indice matériau hors limites")
            extension = primitive.get("extensions", {}).get(EXTENSION)
            if material != paint_index:
                require(extension is None,
                        "Une variante repeint une primitive qui n'est pas la carrosserie")
                preserved += 1
                stripe_primitives += material == stripe_index
                continue
            painted += 1
            require(isinstance(extension, dict), "Carrosserie sans correspondance de variantes")
            mapping = {}
            for item in extension.get("mappings", []):
                target = index(item.get("material"), materials,
                               "Matériau de variante hors limites")
                require(target != paint_index and target != stripe_index,
                        "Matériau de variante confondu avec la base ou le liseré")
                choices = item.get("variants", [])
                require(isinstance(choices, list) and choices, "Mapping de variante vide")
                for choice in choices:
                    index(choice, variants, "Indice de variante hors limites")
                    require(choice not in mapping, "Variante répétée pour une primitive")
                    mapping[choice] = target
            require(set(mapping) == set(range(len(palette))),
                    "Une primitive peinte ne propose pas les six variantes")
            require(len(set(mapping.values())) == len(palette),
                    "Les variantes doivent porter six matériaux distincts")
            if global_mapping is None:
                global_mapping = mapping
            require(mapping == global_mapping, "Mappings différents selon les pièces peintes")
    require(painted > 0 and preserved > 0 and stripe_primitives > 0,
            "Carrosserie, éléments conservés ou liseré GTI absents")
    for variant, target in global_mapping.items():
        verify_paint(materials[target], palette[variant])
        require(materials[target].get("extras", {}).get("paint_id") == palette[variant]["id"],
                "Identifiant du matériau de variante incohérent")
    distinct = {tuple(materials[target]["pbrMetallicRoughness"]["baseColorFactor"])
                for target in global_mapping.values()}
    require(len(distinct) == len(palette), "Les six couleurs PBR ne sont pas distinctes")
    return {"painted_primitives": painted, "preserved_primitives": preserved,
            "red_inlay_primitives": stripe_primitives,
            "variant_material_indices": [global_mapping[i] for i in range(len(palette))]}


def verify(directory):
    manifest_path = directory / "couleurs.json"
    manifest = decode_json(manifest_path.read_text(encoding="utf-8"))
    require(manifest.get("format") == "bitume-205-paint-palette-1",
            "Format de palette inattendu")
    require(manifest.get("material") == PAINT and manifest.get("gltf_extension") == EXTENSION,
            "Matériau ou extension annoncés incorrects")
    palette = manifest.get("palette", [])
    require(len(palette) == len(EXPECTED), "Six entrées de palette sont attendues")
    by_id = {entry.get("id"): entry for entry in palette}
    require(set(by_id) == set(EXPECTED), "Couleurs absentes, répétées ou inattendues")
    for entry in palette:
        palette_entry(entry)
    default = manifest.get("default")
    require(default in by_id, "Livrée par défaut absente de la palette")
    main, binary, main_info = read_glb(directory / "peugeot-205-gti.glb")
    paint_index = material_index(main, PAINT)
    stripe_index = material_index(main, STRIPE)
    require(paint_index != stripe_index, "Le liseré utilise le matériau de carrosserie")
    require(main.get("extras", {}).get("default_paint") == default,
            "Livrée par défaut GLB différente du manifeste")
    require(main.get("extras", {}).get("paint_palette") == [p["id"] for p in palette],
            "Identifiants de palette GLB différents du manifeste")
    verify_paint(main["materials"][paint_index], by_id[default])
    mapping_info = verify_mappings(main, palette, paint_index, stripe_index)
    stripe = main["materials"][stripe_index]
    rgb = stripe.get("pbrMetallicRoughness", {}).get("baseColorFactor", [])
    require(len(rgb) == 4 and rgb[0] > 2 * max(rgb[1], rgb[2]) and rgb[3] == 1,
            "Le liseré GTI n'est pas rouge et opaque")
    pivots = pivot_description(main)
    immutable = immutable_document(main, paint_index)
    geometry_hash = digest(canonical(geometry_document(main)))
    files = manifest.get("files", [])
    require(len(files) == len(palette) and {f.get("id") for f in files} == set(by_id),
            "Les six fichiers de livrée ne sont pas tous annoncés")
    reports = []
    for item in files:
        identifier = item["id"]
        require(item.get("name") == EXPECTED[identifier], "Nom du fichier incohérent")
        relative = Path(item.get("file", ""))
        require(relative == Path("couleurs") / ("peugeot-205-gti-" + identifier + ".glb"),
                "Chemin de livrée non conforme")
        path = directory / relative
        require(path.resolve().is_relative_to(directory.resolve()),
                "Le fichier de livrée sort du dossier du modèle")
        variant, variant_binary, info = read_glb(path)
        require(info["sha256"] == item.get("sha256") and info["bytes"] == item.get("bytes"),
                "Empreinte ou taille différente du manifeste : " + identifier)
        require(variant_binary == binary, "Buffer géométrique modifié : " + identifier)
        require(immutable_document(variant, paint_index) == immutable,
                "Modification hors peinture/métadonnée de livrée : " + identifier)
        require(pivot_description(variant) == pivots, "Pivots déplacés : " + identifier)
        verify_paint(variant["materials"][paint_index], by_id[identifier])
        require(variant.get("extras", {}).get("default_paint") == identifier,
                "Livrée par défaut du fichier incorrecte : " + identifier)
        roots = [node for node in variant.get("nodes", [])
                 if node.get("name") == "peugeot_205_gti"]
        require(len(roots) == 1 and roots[0].get("extras", {}).get("paint_variant") == identifier,
                "Métadonnée de livrée racine incorrecte : " + identifier)
        require(variant["materials"][stripe_index] == stripe,
                "Le liseré GTI a changé : " + identifier)
        changed = [i for i, material in enumerate(variant["materials"])
                   if material != main["materials"][i]]
        require(set(changed).issubset({paint_index}), "Matériau non peint modifié")
        reports.append({**info, "file": str(relative), "id": identifier,
                        "name": EXPECTED[identifier],
                        "geometry_and_pivots_identical": True,
                        "red_inlay_preserved": True,
                        "changed_material_indices": changed,
                        "base_color_linear": variant["materials"][paint_index]
                        ["pbrMetallicRoughness"]["baseColorFactor"]})
    return {
        "format": "bitume-205-paint-validation-1", "status": "passed",
        "independent_parser": True, "variant_count": len(palette),
        "main": main_info, "manifest_sha256": digest(manifest_path.read_bytes()),
        "geometry_scene_sha256": geometry_hash,
        "immutable_document_sha256": digest(canonical(immutable)),
        "paint_material_index": paint_index, "red_inlay_material_index": stripe_index,
        "red_inlay_material_sha256": digest(canonical(stripe)),
        "pivots": pivots, **mapping_info, "files": reports,
        "scope": "Structural export validation; visual fidelity and real-time performance are separate checks.",
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, nargs="?", default=Path(__file__).parent)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    output = args.output or args.directory / "validation-couleurs.json"
    try:
        report = verify(args.directory)
    except (InvalidExport, OSError, KeyError, TypeError, ValueError, struct.error) as exc:
        report = {"format": "bitume-205-paint-validation-1", "status": "failed",
                  "error": str(exc)}
    output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    if report["status"] == "passed":
        print("6 livrées validées : variantes, PBR, buffers, géométrie, pivots et liseré identiques.")
    else:
        print("ÉCHEC : " + report["error"], file=sys.stderr)
    return 0 if report["status"] == "passed" else 1


if __name__ == "__main__":
    sys.exit(main())
