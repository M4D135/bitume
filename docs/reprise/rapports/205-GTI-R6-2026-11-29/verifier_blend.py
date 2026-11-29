"""Read a candidate .blend and export its model into a separate QA directory."""
import argparse
import hashlib
import json
import sys
from pathlib import Path

import bpy

args = argparse.ArgumentParser()
args.add_argument("candidate", type=Path)
args.add_argument("output", type=Path)
opts = args.parse_args(sys.argv[sys.argv.index("--") + 1:])
blend = opts.candidate.resolve() / "peugeot-205-gti.blend"
output = opts.output.resolve()
output.mkdir(parents=True, exist_ok=True)
before = hashlib.sha256(blend.read_bytes()).hexdigest()
bpy.ops.wm.open_mainfile(filepath=str(blend))
root = bpy.data.objects["peugeot_205_gti"]
bpy.ops.object.select_all(action="DESELECT")
root.select_set(True)
for obj in root.children_recursive:
    obj.select_set(True)
bpy.context.view_layer.objects.active = root
export = output / "depuis-blender.glb"
bpy.ops.export_scene.gltf(
    filepath=str(export), export_format="GLB", use_selection=True,
    export_yup=True, export_apply=True, export_extras=True,
    export_texcoords=False, export_normals=True, export_materials="EXPORT",
    export_cameras=False, export_lights=False, export_animations=False,
)
after = hashlib.sha256(blend.read_bytes()).hexdigest()
assert before == after, "Candidate .blend changed during read-only verification"
(output / "provenance-blend.json").write_text(json.dumps({
    "source": str(blend), "source_sha256": before,
    "source_bytes": blend.stat().st_size,
    "export": export.name,
    "export_sha256": hashlib.sha256(export.read_bytes()).hexdigest(),
    "export_bytes": export.stat().st_size,
    "blender_version": bpy.app.version_string,
    "source_unchanged": True,
}, indent=2) + "\n")
