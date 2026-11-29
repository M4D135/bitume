from pathlib import Path
import bpy, sys, json, hashlib, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root=Path('/workspace/scratch/5139a50b5123/205-r6-final-sources')
sys.path.insert(0,str(root))
source=root/'interieur.py'
report={'source_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),
        'axes':'X forward, Y left, Z up; metres',
        'method':'Evaluated Blender meshes before material batching. Exact triangle BVH overlap, AABB separation and symmetric vertex-to-triangle nearest distance. Nearest distances are sampled at all actual vertices; AABB separation is a conservative lower bound.'}

def check(created):
    bpy.context.view_layer.update()
    dg=bpy.context.evaluated_depsgraph_get()
    cache={}
    def geometry(obj):
        if obj.name in cache:return cache[obj.name]
        ob=obj.evaluated_get(dg); me=ob.to_mesh(); me.calc_loop_triangles()
        vv=[ob.matrix_world@v.co for v in me.vertices]
        tt=[tuple(t.vertices) for t in me.loop_triangles]
        tree=BVHTree.FromPolygons(vv,tt,all_triangles=True,epsilon=0.0)
        bounds=[[min(v[a] for v in vv),max(v[a] for v in vv)] for a in range(3)]
        ob.to_mesh_clear()
        value=(vv,tree,bounds);cache[obj.name]=value;return value
    def bbox_gap(a,b):
        return math.sqrt(sum(max(0,a[k][0]-b[k][1],b[k][0]-a[k][1])**2 for k in range(3)))
    groups={
      'driver_vent':[o for o in created if o.type=='MESH' and o.name.startswith('cabin_vent_driver_side')],
      'instrument_hood':[o for o in created if o.name=='cabin_instrument_hood_open'],
      'dashboard_shell':[o for o in created if o.name=='cabin_dashboard_sculpted_shell'],
      'left_door':[o for o in created if o.type=='MESH' and o.name.startswith('cabin_door_') and '_L' in o.name],
      'right_door':[o for o in created if o.type=='MESH' and o.name.startswith('cabin_door_') and '_R' in o.name],
    }
    report['groups']={}
    for label,objects in groups.items():
        assert objects,label
        boxes=[geometry(o)[2] for o in objects]
        report['groups'][label]={'objects':len(objects),'bounds_xyz':[[min(b[k][0] for b in boxes),max(b[k][1] for b in boxes)] for k in range(3)]}
    results=[]
    for ga,gb in [('driver_vent','left_door'),('driver_vent','instrument_hood'),('dashboard_shell','left_door'),('dashboard_shell','right_door')]:
        hits=[]; nearest=float('inf'); bboxmin=float('inf'); closest=None; count=0
        for a in groups[ga]:
            av,at,ab=geometry(a)
            for b in groups[gb]:
                bv,bt,bb=geometry(b); count+=1
                overlap=at.overlap(bt)
                if overlap:hits.append({'a':a.name,'b':b.name,'triangle_pairs':len(overlap)})
                bboxmin=min(bboxmin,bbox_gap(ab,bb))
                d=min(min(bt.find_nearest(v)[3] for v in av),min(at.find_nearest(v)[3] for v in bv))
                if d<nearest:nearest=d;closest=[a.name,b.name]
        results.append({'a':ga,'b':gb,'tested_object_pairs':count,'triangle_intersections':hits,'minimum_aabb_separation_m':bboxmin,'nearest_vertex_surface_m':nearest,'nearest_pair':closest})
    report['checks']=results
    report['passed']=all(not r['triangle_intersections'] and r['minimum_aabb_separation_m']>0 for r in results)
    out=Path('/workspace/scratch/5139a50b5123/205-r6-final-qa/degagements-interieur.json')
    out.write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report,indent=2))
    assert report['passed'],'Unexpected intersection in corrected zone'

text=source.read_text().replace('    # Convert all printing to true geometry before merging rigid batches.', '    _check(created)\n    return {"objects":created}\n\n    # Convert all printing to true geometry before merging rigid batches.')
ns={'__name__':'qa_interieur','__file__':str(source),'_check':check}
exec(compile(text,str(source),'exec'),ns)
parent=bpy.data.objects.new('qa_identity_parent',None);bpy.context.collection.objects.link(parent)
ns['build_interior'](parent,{})
