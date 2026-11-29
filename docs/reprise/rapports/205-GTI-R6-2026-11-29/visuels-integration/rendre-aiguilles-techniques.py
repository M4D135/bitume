"""Read-only visual proof of all six final needles, camera ahead of wheel."""
import hashlib
import json
from pathlib import Path
import sys
import bpy
from mathutils import Vector

ROOT = Path('/workspace/scratch/9644a048b147/qa-r6')
SOURCE = Path('/workspace/scratch/5139a50b5123/205-r6-final-sources')
ASSET = Path('/workspace/scratch/5139a50b5123/205-r6-final')
sys.path.insert(0, str(SOURCE))
import generer
from integration import write_pose

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

manifest = {
    'format': 'bitume-205-instrument-visual-proof/v1',
    'status': 'rendering',
    'source_glb_sha256': sha(ASSET/'peugeot-205-gti.glb'),
    'generator_sha256': sha(SOURCE/'generer.py'),
    'controller_sha256': sha(SOURCE/'integration.py'),
    'proof_script_sha256': sha(Path(__file__)),
    'engine': 'Blender Cycles',
    'width_px': 800,
    'samples': 24,
    'threads': 2,
    'geometry_hidden_or_removed': False,
    'camera_note': 'Technical orthographic camera physically ahead of steering wheel; driver-eye view is documented separately.',
    'camera_blender': {'position': [.34, .312, .944], 'target': [.423, .312, .92906], 'ortho_scale_m': .49},
    'views': [],
}

def save():
    (ROOT/'aiguilles-rendus.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')

save()
for fraction in (0, .5, 1):
    stem = 'aiguilles-techniques-'+str(round(fraction*100))
    posed = ROOT/(stem+'.glb')
    image = ROOT/(stem+'.png')
    write_pose(ASSET/'peugeot-205-gti.glb', posed, fraction=fraction)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    bpy.ops.import_scene.gltf(filepath=str(posed))
    cam = generer.setup_render(24,800)
    cam.location = (.34,.312,.944)
    target = Vector((.423,.312,.92906))
    cam.rotation_euler = (target-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = .49
    cam.data.clip_start = .003
    bpy.data.objects['studio_cabin_softbox'].hide_render = False
    scene = bpy.context.scene
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 2
    scene.render.resolution_y = 450
    scene.view_settings.exposure = .8
    scene.render.filepath = str(image)
    bpy.ops.render.render(write_still=True)
    manifest['views'].append({'image':image.name,'pose_fraction':fraction,'posed_glb':posed.name,'posed_glb_sha256':sha(posed),'image_sha256':sha(image)})
    manifest['oidn_in_blender'] = bool(scene.cycles.use_denoising)
    save()
manifest['status'] = 'completed'
save()
