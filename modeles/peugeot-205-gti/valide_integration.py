#!/usr/bin/env python3
"""Validate the standalone 205 GTI integration package; standard Python only.

python3 valide_integration.py ASSET_DIRECTORY --output validation-integration.json
Checks actual binary geometry/transforms, instrument calibration and clip keys,
LOD pivots/material variants, and the separate conservative collision envelope.
"""
from __future__ import annotations

import argparse
import gzip
import hashlib
import json
import math
from pathlib import Path
import sys

from valide_glb import Document, IDENTITY, local_matrix, mmul, point, bounds
from integration import describe_instruments, instrument_rotation


EXPECTED = {
    'speedometer': ('km/h', [0,220], [225,-45]),
    'tachometer': ('rpm', [0,8000], [225,-45]),
    'oil_pressure': ('bar', [0,2,4,6], [150,110,70,30]),
    'fuel': ('fraction', [0,.5,1], [150,90,30]),
    'oil_temperature': ('degC', [50,90,140], [150,90,30]),
    'water_temperature': ('degC', [70,90,110], [150,90,30]),
}
RIGID_PIVOTS = ['wheel_FL','wheel_FR','wheel_RL','wheel_RR',
                'steer_FL','steer_FR','steering_wheel']


def require(condition, message):
    if not condition: raise ValueError(message)


def digest(path):
    return hashlib.sha256(Path(path).read_bytes()).hexdigest()


def vector_sub(a,b): return tuple(x-y for x,y in zip(a,b))
def dot(a,b): return sum(x*y for x,y in zip(a,b))
def cross(a,b): return (a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])


class Scene:
    def __init__(self,path):
        self.path=Path(path); self.doc=Document(self.path.read_bytes()); self.data=self.doc.data
        self.world={}; self.indices={}; self.parents={}; self.triangles=0
        for i in range(len(self.data.get('accessors',[]))): self.doc.accessor(i)
        require(not self.data.get('images'), 'Unexpected embedded/external texture image')
        def walk(index,parent,ancestor=None):
            node=self.data['nodes'][index]; name=node['name']
            require(name not in self.indices, 'Duplicate node name '+name)
            self.indices[name]=index; self.parents[name]=ancestor
            self.world[name]=mmul(parent,local_matrix(node))
            if 'mesh' in node:
                for primitive in self.data['meshes'][node['mesh']]['primitives']:
                    require(primitive.get('mode',4)==4,'Non-triangle primitive')
                    count=(self.data['accessors'][primitive['indices']]['count']
                           if 'indices' in primitive else self.data['accessors'][primitive['attributes']['POSITION']]['count'])
                    require(count%3==0,'Incomplete triangle indices')
                    self.triangles+=count//3
            for child in node.get('children',[]): walk(child,self.world[name],name)
        for index in self.data['scenes'][self.data.get('scene',0)]['nodes']: walk(index,IDENTITY)

    def node(self,name): return self.data['nodes'][self.indices[name]]

    def vertices(self,name=None,material=None):
        result=[]
        for item,index in self.indices.items():
            node=self.data['nodes'][index]
            if 'mesh' not in node or (name is not None and item!=name): continue
            for primitive in self.data['meshes'][node['mesh']]['primitives']:
                m=self.data['materials'][primitive['material']]['name']
                if material is not None and m!=material:continue
                result.extend(point(self.world[item],p) for p in self.doc.accessor(primitive['attributes']['POSITION']))
        return result

    def pivot(self,name): return point(self.world[name],(0,0,0))


def validate(directory):
    directory=Path(directory)
    result={'format':'bitume-205-integration-validation-1','valid':False,'errors':[],
            'warnings':[],'runtime_integration':False}
    try:
        manifest=json.loads((directory/'integration.json').read_text())
        require(manifest['format']=='bitume-205-integration-package-1','Invalid package format')
        require(manifest['asset_revision']==6 and not manifest['runtime_integration'],'Wrong revision/scope')
        main_path=directory/manifest['source_glb']; principal=Scene(main_path)
        require(digest(main_path)==manifest['source_glb_sha256'],'Principal GLB hash differs')
        require(not principal.data.get('animations'),'Principal rest asset contains an animation')
        instruments=describe_instruments(main_path)
        require({x['id'] for x in instruments}==set(EXPECTED),'Six instrument IDs required')
        require(len(instruments)==6,'Duplicate instrument')
        recorded={x['id']:x for x in manifest['instruments']}
        with gzip.open(directory/'peugeot-205-gti.ferro.json.gz','rt') as stream:
            ferro=json.load(stream)
        ferro_groups={x['name']:x for x in ferro['groups']}
        instrument_report=[]
        for instrument in instruments:
            identifier=instrument['id']; name=instrument['node']
            unit,values,angles=EXPECTED[identifier]
            require(instrument['unit']==unit and instrument['value_knots']==values
                    and instrument['angle_knots_degrees']==angles,'Printed scale mismatch: '+identifier)
            axis=instrument['axis_local_gltf']
            require(abs(dot(axis,axis)-1)<2e-6,'Non-unit instrument axis')
            require(principal.parents[name]=='interior','Instrument parent moved')
            require(len(principal.node(name).get('children',[]))==2,'Needle blade/hub missing')
            require(math.dist(principal.pivot(name),recorded[identifier]['pivot_gltf_m'])<2e-6,'Manifest pivot drift')
            fg=ferro_groups[name]
            require(math.dist(fg['pivot_world'],principal.pivot(name))<2e-6,'FERRO pivot drift')
            require(math.dist(fg['rotation_axis_vector_local'],axis)<2e-6,'FERRO axis drift')
            require(fg['instrument']['value_knots']==values and fg['instrument']['angle_knots_degrees']==angles,'FERRO scale mismatch')
            require(abs(fg['instrument']['rest_angle_degrees']-instrument['rest_angle_degrees'])<1e-7,'FERRO rest mismatch')
            instrument_report.append({'id':identifier,'pivot_gltf_m':list(principal.pivot(name)),
                                      'axis_local_gltf':axis,'value_range':[values[0],values[-1]],'unit':unit})
        result['instruments']=instrument_report
        del ferro

        base_box=bounds(principal.vertices())
        variants=principal.data['extensions']['KHR_materials_variants']['variants']
        require(len(variants)==6,'Principal palette incomplete')
        base_materials={m['name']:m for m in principal.data['materials']}
        require([x['level'] for x in manifest['lods']]==[1,2],'Two ordered LODs required')
        lod_report=[]
        previous=principal.triangles
        for item in manifest['lods']:
            path=directory/item['file']; scene=Scene(path)
            require(digest(path)==item['sha256'],'LOD hash differs')
            require(item['source_sha256']==digest(main_path),'LOD source mismatch')
            require(scene.triangles==item['triangles'] and scene.triangles<previous,'Invalid LOD triangle count/order')
            require(.75*item['target_triangles']<=scene.triangles<=1.25*item['target_triangles'],'LOD target outside 25% tolerance')
            previous=scene.triangles
            require(scene.data['extensions']['KHR_materials_variants']['variants']==variants,'LOD palette names differ')
            names={m['name']:m for m in scene.data['materials']}
            require(all(name in base_materials and m==base_materials[name] for name,m in names.items()),'LOD PBR materials differ')
            painted=0
            for mesh in scene.data['meshes']:
                for primitive in mesh['primitives']:
                    if scene.data['materials'][primitive['material']]['name']=='Carrosserie_peinture':
                        painted+=1
                        maps=primitive.get('extensions',{}).get('KHR_materials_variants',{}).get('mappings',[])
                        require(sorted(v for m in maps for v in m['variants'])==list(range(6)),'LOD paint mappings missing')
            require(painted>0,'LOD body paint missing')
            pivot_errors={}
            for name in RIGID_PIVOTS+[x['node'] for x in instruments]:
                require(name in scene.indices,'LOD pivot missing: '+name)
                require(scene.parents[name]==principal.parents[name],'LOD pivot parent changed')
                error=max(abs(a-b) for a,b in zip(scene.world[name],principal.world[name]))
                require(error<3e-6,'LOD pivot transform drift: '+name)
                pivot_errors[name]=error
            box=bounds(scene.vertices())
            bound_error=max(abs(a-b) for key in ('min','max') for a,b in zip(box[key],base_box[key]))
            require(bound_error<.035,'LOD silhouette bounds changed by over 35 mm')
            lod_report.append({'level':item['level'],'triangles':scene.triangles,
                               'bounds_max_error_m':bound_error,'pivot_max_error':max(pivot_errors.values()),
                               'six_material_variants':True})
        result['lods']=lod_report

        collision=manifest['collision']; cp=directory/collision['file']; proxy=Scene(cp)
        descriptor=json.loads((directory/collision['descriptor']).read_text())
        require(digest(cp)==collision['sha256']==descriptor['glb_sha256'],'Collision GLB hash differs')
        require(digest(directory/collision['descriptor'])==collision['descriptor_sha256'],'Collision descriptor hash differs')
        require(descriptor['source_glb_sha256']==digest(main_path),'Collision source mismatch')
        require(len(descriptor['parts'])==5,'One hull and four wheel proxies required')
        require(proxy.triangles<=800,'Collision proxy too complex')
        hull=descriptor['parts'][0]; hp=hull['vertices_gltf_m']
        require(hull['node']=='collision_body' and hull['type']=='convex_hull','Missing convex body')
        actual=proxy.vertices('collision_body')
        require(actual and all(min(math.dist(v,p) for p in hp)<2e-6 for v in actual),'Collision descriptor differs from GLB hull')
        source_points=principal.vertices(material='Carrosserie_peinture')
        escape=-math.inf; convex_error=-math.inf
        for ia,ib,ic in hull['triangles']:
            a,b,c=hp[ia],hp[ib],hp[ic]
            n=cross(vector_sub(b,a),vector_sub(c,a)); length=math.sqrt(dot(n,n))
            require(length>1e-12,'Degenerate collision hull triangle')
            n=tuple(x/length for x in n)
            convex_error=max(convex_error,max(dot(n,vector_sub(p,a)) for p in hp))
            escape=max(escape,max(dot(n,vector_sub(p,a)) for p in source_points))
        require(convex_error<2e-5,'Collision body is not convex')
        require(escape<2e-5,'Collision body does not enclose measured body vertices')
        for part in descriptor['parts'][1:]:
            require(part['type']=='cylinder' and part['node'] in proxy.indices,'Wheel proxy missing')
            require(part['proxy_radius_m']>=part['measured_radius_m']>0 and part['half_width_m']>0,'Invalid wheel proxy dimensions')
            require(math.dist(part['centre_gltf_m'],principal.pivot(part['source_wheel']))<2e-6,'Wheel proxy centre differs')
        result['collision']={'triangles':proxy.triangles,'parts':5,'convexity_error_m':convex_error,
                             'maximum_body_escape_m':escape,'approximation':True}

        demo=manifest['demo']; path=directory/demo['file']; scene=Scene(path)
        require(digest(path)==demo['sha256'],'Demo hash differs')
        require(scene.triangles==principal.triangles,'Demo geometry count differs')
        require(scene.data['nodes']==principal.data['nodes']
                and scene.data['meshes']==principal.data['meshes']
                and scene.data['materials']==principal.data['materials'],
                'Demo changed the rest scene')
        require(scene.doc.buffers[0][:len(principal.doc.buffers[0])]==principal.doc.buffers[0],
                'Demo changed the geometry buffer')
        require(len(scene.data.get('animations',[]))==1,'One demonstration clip required')
        animation=scene.data['animations'][0]
        require(len(animation['channels'])==6,'Demo must animate six needles')
        by_name={x['node']:x for x in instruments}; seen=set(); maximum_error=0.
        geometric_checks=[]
        for channel in animation['channels']:
            target=channel['target']; node=scene.data['nodes'][target['node']]; name=node['name']
            require(name in by_name and name not in seen and target['path']=='rotation','Unexpected demo target')
            seen.add(name); item=by_name[name]
            sampler=animation['samplers'][channel['sampler']]
            times=[row[0] for row in scene.doc.accessor(sampler['input'])]
            require(times==[0,1,2,3,4,5,6] and sampler['interpolation']=='LINEAR','Invalid sweep timeline')
            rotations=scene.doc.accessor(sampler['output'])
            require(len(rotations)==7,'Invalid rotation keys')
            low,high=item['value_knots'][0],item['value_knots'][-1]
            expected=[item['rest_rotation_xyzw']]+[instrument_rotation(item,low+(high-low)*f) for f in [0,.5,1,.5,0]]+[item['rest_rotation_xyzw']]
            for q,expected_q in zip(rotations,expected):
                require(abs(dot(q,q)-1)<2e-6,'Non-unit animation quaternion')
                error=min(math.dist(q,expected_q),math.dist(q,[-x for x in expected_q]))
                maximum_error=max(maximum_error,error)
                require(error<2e-6,'Demo pose/calibration mismatch')
            # Adjacent keys travel at most 135 degrees, avoiding the shortest-
            # path reversal that a single 270-degree quaternion sweep causes.
            require(all(abs(dot(a,b))>.35 for a,b in zip(rotations,rotations[1:])),'Ambiguous long quaternion step')
            # Independent geometric oracle: use the actual needle's furthest
            # vertex, the printed Y/Z dial coordinates and its tilted fp plane.
            # This checks the sign, pivot and physical direction of exported
            # rotations, rather than only comparing them to the controller.
            blade_points=[]
            for child in principal.node(name)['children']:
                child_node=principal.data['nodes'][child]
                if 'mesh' not in child_node:continue
                for primitive in principal.data['meshes'][child_node['mesh']]['primitives']:
                    if principal.data['materials'][primitive['material']]['name']=='cabin_instrument_needles':
                        blade_points.extend(point(local_matrix(child_node),p)
                                            for p in principal.doc.accessor(primitive['attributes']['POSITION']))
            require(blade_points,'Instrument blade geometry missing')
            tip=max(blade_points,key=lambda p:dot(p,p))
            pivot=principal.pivot(name)
            parent_world=principal.world[principal.parents[name]]
            plane_normal=(-1/math.sqrt(1+.18**2),.18/math.sqrt(1+.18**2),0)
            errors=[]; plane_errors=[]; radii=[]; tip_positions=[]
            for index,q in enumerate(rotations):
                posed=dict(principal.node(name)); posed['rotation']=list(q)
                matrix=mmul(parent_world,local_matrix(posed))
                p=point(matrix,tip); tip_positions.append(p)
                v=vector_sub(p,pivot); radius=math.sqrt(dot(v,v)); radii.append(radius)
                plane_errors.append(abs(dot(v,plane_normal)))
                if index not in (1,2,3):continue
                fraction=(index-1)/2
                _,knots,printed=EXPECTED[item['id']]
                value=knots[0]+fraction*(knots[-1]-knots[0])
                interval=next(i for i in range(len(knots)-1) if value<=knots[i+1])
                t=(value-knots[interval])/(knots[interval+1]-knots[interval])
                angle=math.radians(printed[interval]+t*(printed[interval+1]-printed[interval]))
                desired=(.18*math.sin(angle),math.sin(angle),math.cos(angle))
                den=radius*math.sqrt(dot(desired,desired))
                error=math.degrees(math.acos(max(-1,min(1,dot(v,desired)/den))))
                errors.append(error)
            require(max(errors)<.15,'Actual needle points away from printed scale: '+name)
            require(max(plane_errors)<2e-6,'Actual needle leaves dial plane: '+name)
            require(max(radii)-min(radii)<2e-6,'Actual needle changes radius')
            require(math.dist(tip_positions[0],tip_positions[-1])<2e-6,'Actual needle does not return to rest')
            geometric_checks.append({'id':item['id'],'max_scale_direction_error_degrees':max(errors),
                                     'max_plane_error_m':max(plane_errors),'radius_drift_m':max(radii)-min(radii)})
        result['demo']={'seconds':6,'channels':6,'rest_return':True,
                        'poses_validated':['rest','0%','50%','100%','50%','0%','rest'],
                        'quaternion_max_error':maximum_error}
        result['demo']['actual_geometry_checks']=geometric_checks
        for name,expected_hash in manifest['source_files_sha256'].items():
            require(digest(Path(__file__).parent/name)==expected_hash,'Integration source hash differs: '+name)
        result['source_files_verified']=list(manifest['source_files_sha256'])
        result['valid']=True
    except (ValueError,KeyError,IndexError,TypeError,OSError) as exc:
        result['errors'].append(str(exc))
    return result


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('directory',type=Path)
    parser.add_argument('--output',type=Path)
    args=parser.parse_args(); report=validate(args.directory)
    text=json.dumps(report,ensure_ascii=False,indent=2)+'\n'
    if args.output:args.output.write_text(text)
    print(text,end='')
    return 0 if report['valid'] else 1


if __name__=='__main__':sys.exit(main())
