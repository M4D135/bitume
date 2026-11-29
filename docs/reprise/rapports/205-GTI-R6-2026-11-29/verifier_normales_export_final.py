import sys,json,math,hashlib,statistics
from pathlib import Path
root=Path('/workspace/scratch/5139a50b5123/qa-r6-exterieur')
sys.path.insert(0,'/workspace/scratch/5139a50b5123/205-r6-final-sources')
from valide_glb import Document
from carrosserie import width_at,belt_z,side_normal

def load(path):
 doc=Document(path.read_bytes()); data=doc.data
 node=next(n for n in data['nodes'] if n.get('name')=='body__Carrosserie_peinture')
 assert not any(k in node for k in ('matrix','translation','rotation','scale'))
 points={}
 for prim in data['meshes'][node['mesh']]['primitives']:
  for p,n in zip(doc.accessor(prim['attributes']['POSITION']),doc.accessor(prim['attributes']['NORMAL'])):
   x,y,z=p[0],-p[2],p[1]
   normal=(n[0],-n[2],n[1])
   if not (-1.70<x<1.70 and .245<z<belt_z(x)-.003 and abs(y)>.70):continue
   if abs(abs(y)-width_at(x,z))>2e-7:continue
   expected=side_normal(x,z,1 if y>0 else -1)
   length=math.sqrt(sum(v*v for v in normal));dot=sum(a*b for a,b in zip(expected,normal))/length
   angle=math.degrees(math.acos(max(-1,min(1,dot))))
   key=tuple(round(q,7) for q in (x,y,z))
   points.setdefault(key,[]).append(angle)
 return points
before=load(root/'baseline/peugeot-205-gti.glb')
after=load(Path('/workspace/scratch/5139a50b5123/205-r6-final/peugeot-205-gti.glb'))
common=before.keys()&after.keys()
def stats(points):
 vals=sorted(max(points[k]) for k in common)
 return {'samples':len(vals),'mean_deg':statistics.mean(vals),'median_deg':statistics.median(vals),'p95_deg':vals[int(.95*(len(vals)-1))],'max_deg':max(vals),'over_5_deg':sum(v>5 for v in vals),'over_15_deg':sum(v>15 for v in vals)}
report={'description':'Angles between exported GLB normals and the derivative of the unchanged continuous side skin. Samples identified by unchanged world position, restricted to the painted sides away from seams/top tangent. Measured after merge_static_parts and clean_meshes, using GLB NORMAL accessors.','before':stats(before),'after':stats(after),'common_position_samples':len(common),'positions_unchanged':before.keys()==after.keys(),'before_source_sha256':hashlib.sha256((root/'baseline/peugeot-205-gti.glb').read_bytes()).hexdigest(),'after_source_sha256':hashlib.sha256((Path('/workspace/scratch/5139a50b5123/205-r6-final/peugeot-205-gti.glb')).read_bytes()).hexdigest()}
(Path('/workspace/scratch/5139a50b5123/205-r6-final-qa/normales-flancs-export-final.json')).write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print(json.dumps(report,ensure_ascii=False,indent=2))
assert report['after']['p95_deg']<.15
assert report['after']['max_deg']<2
assert len(common)>1000


import sys,json,math,statistics,hashlib
from pathlib import Path
root=Path('/workspace/scratch/5139a50b5123/qa-r6-exterieur')
sys.path.insert(0,'/workspace/scratch/5139a50b5123/205-r6-final-sources')
from valide_glb import Document
source=Path('/workspace/scratch/5139a50b5123/205-r6-final/peugeot-205-gti.glb')
doc=Document(source.read_bytes());data=doc.data
node=next(n for n in data['nodes'] if n.get('name')=='body__Carrosserie_peinture')
assert not any(k in node for k in ('matrix','translation','rotation','scale'))
expected={tuple(round(q,6) for q in p['position']):p['normal'] for p in json.loads((root/'valance-expected-normals.json').read_text())}
found={}
for primitive in data['meshes'][node['mesh']]['primitives']:
 for p,n in zip(doc.accessor(primitive['attributes']['POSITION']),doc.accessor(primitive['attributes']['NORMAL'])):
  key=tuple(round(q,6) for q in (p[0],-p[2],p[1]))
  if key not in expected:continue
  normal=(n[0],-n[2],n[1]);target=expected[key]
  dot=sum(a*b for a,b in zip(normal,target))/math.sqrt(sum(a*a for a in normal)*sum(a*a for a in target))
  angle=math.degrees(math.acos(max(-1,min(1,dot))))
  found.setdefault(key,[]).append(angle)
values=sorted(max(v) for v in found.values())
report={'description':'Actual exported GLB NORMAL accessor versus analytic valance derivative at non-boundary vertices of the isolated valance; all normals sharing a matched interior point are checked. No image-derived measurement.','expected_points':len(expected),'matched_points':len(found),'p95_deg':values[int(.95*(len(values)-1))],'max_deg':max(values),'over_1_deg':sum(v>1 for v in values),'source_sha256':hashlib.sha256(source.read_bytes()).hexdigest()}
(Path('/workspace/scratch/5139a50b5123/205-r6-final-qa/normales-jupes-export-final.json')).write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
assert len(found)==len(expected)
assert report['p95_deg']<.15
assert report['max_deg']<1
