"""Habitacle 205 GTI 1.9 de 1989, Ramier, conduite à gauche.

Reconstruction géométrique d'après les photographies de la voiture 1989 du
reportage News d'Anciennes (26 septembre 2022), sans photographie ni texture
embarquée. Les cotes locales sont des estimations visuelles en mètres.
X avant, Y gauche, Z haut. Même habitacle dans toutes les vues.
"""
from __future__ import annotations

import math
import bpy
import bmesh
from mathutils import Vector, Matrix
from carrosserie import REAR_TAIL_DROP

PI, TAU = math.pi, math.tau


def build_interior(parent, materials):
    """Build the complete cabin, retaining the existing independent wheel pivot."""
    created = []

    def material(key, color, roughness=.7, metallic=0.0):
        if key in materials:
            return materials[key]
        mat = bpy.data.materials.new(key)
        mat.diffuse_color = (*color, 1)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value = (*color, 1)
        bsdf.inputs['Roughness'].default_value = roughness
        bsdf.inputs['Metallic'].default_value = metallic
        materials[key] = mat
        return mat

    # Reference 01: broad satin highlights, not polished black vinyl. These
    # constant PBR settings are exported unchanged; no preview-only shader.
    plastic = material('cabin_anthracite_plastic', (.032, .037, .043), .74)
    trim = material('cabin_satin_switches', (.016, .018, .021), .61)
    leather = material('cabin_black_bolsters', (.014, .016, .019), .57)
    rubber = material('cabin_moulded_rubber', (.009, .011, .013), .84)
    cloth = material('cabin_ramier_dark', (.041, .047, .054), .96)
    cloth_light = material('cabin_ramier_grey', (.121, .130, .135), .97)
    thread_dark = material('cabin_ramier_dark_thread', (.058, .065, .073), .98)
    thread_light = material('cabin_ramier_grey_thread', (.151, .160, .164), .98)
    carpet = material('cabin_red_carpet', (.170, .008, .014), 1)
    headliner = material('cabin_headliner', (.103, .108, .111), 1)
    red = material('cabin_red_stitching', (.48, .012, .020), .82)
    silver = material('cabin_brushed_metal', (.27, .29, .31), .38, .78)
    dial = material('cabin_instrument_black', (.0035, .0045, .006), .64)
    ivory = material('cabin_instrument_print', (.74, .74, .70), .68)
    orange = material('cabin_instrument_needles', (.88, .069, .009), .49)
    green = material('cabin_green_symbols', (.014, .12, .028), .65)
    blue = material('cabin_blue_symbols', (.016, .065, .31), .65)
    screen = material('cabin_clock_lcd', (.058, .092, .061), .42)

    def mesh(name, verts, faces, mat, owner=None, smooth=False):
        data = bpy.data.meshes.new('cabin_' + name)
        data.from_pydata(verts, [], faces)
        data.materials.append(mat)
        data.update()
        bm = bmesh.new(); bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(data); bm.free()
        obj = bpy.data.objects.new('cabin_' + name, data)
        bpy.context.collection.objects.link(obj)
        obj.parent = parent if owner is None else owner
        for poly in data.polygons:
            poly.use_smooth = smooth
        created.append(obj)
        return obj

    def bevel(obj, radius=.009, segments=3):
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        m = obj.modifiers.new('Moulded edge radius', 'BEVEL')
        m.width, m.segments = radius, segments
        bpy.ops.object.modifier_apply(modifier=m.name)
        for p in obj.data.polygons:
            p.use_smooth = True
        m = obj.modifiers.new('Weighted surface normals', 'WEIGHTED_NORMAL')
        m.keep_sharp = True
        bpy.ops.object.modifier_apply(modifier=m.name)
        obj.select_set(False)
        return obj

    def box(name, pos, size, mat, radius=.009, owner=None, rot=None):
        # Build directly instead of adding operator cubes for every small switch.
        verts = [(pos[0]+sx*size[0]/2, pos[1]+sy*size[1]/2, pos[2]+sz*size[2]/2)
                 for sx, sy, sz in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),
                                   (-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
        if rot:
            from mathutils import Euler
            m = Euler(rot).to_matrix(); c = Vector(pos)
            verts = [tuple(c + m @ (Vector(v)-c)) for v in verts]
        obj = mesh(name, verts, [(0,3,2,1),(4,5,6,7),(0,1,5,4),
                                (1,2,6,5),(2,3,7,6),(3,0,4,7)], mat, owner)
        if radius:
            bevel(obj, min(radius, min(size)*.44), 3 if radius >= .012 else 2)
        return obj

    def tube(name, points, radius, mat, owner=None, sides=8, closed=False):
        ps = [Vector(p) for p in points]; verts, faces = [], []
        for i,p in enumerate(ps):
            if closed:
                tangent = (ps[(i+1)%len(ps)]-ps[(i-1)%len(ps)]).normalized()
            else:
                tangent = (ps[min(i+1,len(ps)-1)]-ps[max(0,i-1)]).normalized()
            ref = Vector((0,0,1)) if abs(tangent.z)<.9 else Vector((0,1,0))
            u=tangent.cross(ref).normalized(); v=tangent.cross(u).normalized()
            verts += [tuple(p+radius*(u*math.cos(TAU*j/sides)+v*math.sin(TAU*j/sides)))
                      for j in range(sides)]
        for i in range(len(ps) if closed else len(ps)-1):
            k=(i+1)%len(ps)
            faces += [(i*sides+j,i*sides+(j+1)%sides,k*sides+(j+1)%sides,k*sides+j)
                      for j in range(sides)]
        if not closed:
            faces += [tuple(reversed(range(sides))),
                      tuple(range((len(ps)-1)*sides,len(ps)*sides))]
        return mesh(name,verts,faces,mat,owner,True)

    def rod(name, a, b, radius, mat, sides=10, owner=None):
        return tube(name,[a,b],radius,mat,owner,sides)

    def loft(name, sections, mat, segments=24, exponent=3.0):
        verts=[]
        for z,x,y,dx,dy in sections:
            for i in range(segments):
                a=TAU*i/segments; c,s=math.cos(a),math.sin(a)
                verts.append((x+dx*math.copysign(abs(c)**(2/exponent),c),
                              y+dy*math.copysign(abs(s)**(2/exponent),s),z))
        faces=[(j*segments+i,j*segments+(i+1)%segments,
                (j+1)*segments+(i+1)%segments,(j+1)*segments+i)
               for j in range(len(sections)-1) for i in range(segments)]
        faces += [tuple(reversed(range(segments))),
                  tuple(range((len(sections)-1)*segments,len(sections)*segments))]
        return mesh(name,verts,faces,mat,smooth=True)

    def text(name, string, pos, size, mat, normal=(-1,0,0), right=(0,-1,0), owner=None):
        cu=bpy.data.curves.new('cabin_'+name,'FONT')
        cu.body=string; cu.align_x='CENTER'; cu.align_y='CENTER'
        cu.size=size; cu.extrude=.00009; cu.resolution_u=2
        cu.materials.append(mat)
        obj=bpy.data.objects.new('cabin_'+name,cu)
        bpy.context.collection.objects.link(obj)
        obj.location=pos; obj.parent=parent if owner is None else owner
        r,n=Vector(right).normalized(),Vector(normal).normalized()
        obj.rotation_euler=Matrix((r,n.cross(r).normalized(),n)).transposed().to_euler()
        created.append(obj)
        return obj

    def planar(name, points, mat, owner=None, normal=(-1,0,0)):
        order=list(range(len(points)))
        a,b,c=[Vector(p) for p in points[:3]]
        if (b-a).cross(c-a).dot(Vector(normal))<0:
            order.reverse()
        return mesh(name,points,[tuple(order)],mat,owner)

    def circle(name, center, radius, mat, normal=(-1,0,0), right=(0,-1,0), owner=None, segments=48):
        c=Vector(center); r=Vector(right).normalized(); u=Vector(normal).cross(r).normalized()
        verts=[tuple(c)]+[tuple(c+radius*(math.cos(TAU*i/segments)*r+math.sin(TAU*i/segments)*u))
                           for i in range(segments)]
        return mesh(name,verts,[(0,i+1,(i+1)%segments+1) for i in range(segments)],mat,owner)

    def line_strip(name, points, width, mat, owner=None, normal=(-1,0,0)):
        # Flat printed marks: real geometry with very little depth, no raster decals.
        verts=[]; n=Vector(normal)
        for i,p in enumerate(points):
            t=Vector(points[min(len(points)-1,i+1)])-Vector(points[max(0,i-1)])
            lateral=t.cross(n).normalized()*width/2
            verts.extend([tuple(Vector(p)-lateral),tuple(Vector(p)+lateral)])
        return mesh(name,verts,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(len(points)-1)],mat,owner)

    # Red moulded carpet, black mats, raised centre tunnel and lower firewall.
    box('carpet_floor',(-.38,0,.325),(2.25,1.27,.045),carpet,.025)
    box('carpet_firewall',(.51,0,.451),(.11,1.23,.25),carpet,.026)
    box('centre_tunnel',(-.23,0,.379),(1.35,.205,.12),carpet,.035)
    for y in (-.34,.34):
        box('floor_mat',(.11,y,.356),(.71,.43,.011),rubber,.025)
        # Moulded heel pad and ribs remain discernible in the footwell.
        box('mat_heel_pad',(.29,y,.363),(.205,.29,.009),trim,.012)
        for i in range(14):
            box('mat_heel_rib',(.197+i*.014,y,.369),(.003,.265,.002),rubber,0)

    def quilt_surface(name, mapper, u_min, u_max, v_min, v_max, mat, thread):
        nu,nv=8,24
        verts=[mapper(u_min+(u_max-u_min)*i/nu,v_min+(v_max-v_min)*j/nv,0)
               for j in range(nv+1) for i in range(nu+1)]
        faces=[]
        for j in range(nv):
            for i in range(nu):
                a=j*(nu+1)+i; b=a+1; d=a+nu+1; c=d+1
                faces.extend([(a,b,c),(a,c,d)])
        # Seat tops face up, backrest inserts face forward into the cabin.
        a,b,c=[Vector(verts[i]) for i in faces[0][:3]]
        normal=(b-a).cross(c-a)
        outward=Vector((0,0,1)) if abs(normal.z)>abs(normal.x) else Vector((1,0,0))
        reverse=normal.dot(outward)<0
        if reverse: faces=[tuple(reversed(f)) for f in faces]
        mesh(name,verts,faces,mat,smooth=True)
        # A sparse representation of interlaced yarn, with broken directions and
        # low contrast. Continuous raised strips looked like corduroy and their
        # long chords crossed the curved cushion, leaving broad blank bands.
        # Clip every small yarn patch against the actual support triangles so
        # its vertices remain on that surface + 90 micrometres. This prevents
        # intersections without a costly full-resolution fibre simulation.
        support=verts; yarn_verts=[]; yarn_faces=[]
        du=(u_max-u_min)/nu; dv=(v_max-v_min)/nv
        def cross2(a,b):return a[0]*b[1]-a[1]*b[0]
        def clip(poly,a,b):
            result=[]; edge=(b[0]-a[0],b[1]-a[1])
            for p,q in zip(poly,poly[1:]+poly[:1]):
                dp=cross2(edge,(p[0]-a[0],p[1]-a[1]))
                dq=cross2(edge,(q[0]-a[0],q[1]-a[1]))
                if dp>=-1e-14:result.append(p)
                if (dp<0)!=(dq<0):
                    t=dp/(dp-dq)
                    result.append((p[0]+t*(q[0]-p[0]),p[1]+t*(q[1]-p[1])))
            return result
        def patch(poly):
            i0=max(0,int((min(p[0] for p in poly)-u_min)/du))
            i1=min(nu-1,int((max(p[0] for p in poly)-u_min)/du))
            j0=max(0,int((min(p[1] for p in poly)-v_min)/dv))
            j1=min(nv-1,int((max(p[1] for p in poly)-v_min)/dv))
            for j in range(j0,j1+1):
                for i in range(i0,i1+1):
                    a=j*(nu+1)+i; b=a+1; d=a+nu+1; c=d+1
                    corners=[(u_min+i*du,v_min+j*dv),(u_min+(i+1)*du,v_min+j*dv),
                             (u_min+(i+1)*du,v_min+(j+1)*dv),(u_min+i*du,v_min+(j+1)*dv)]
                    for ids,uvs in [((a,b,c),(corners[0],corners[1],corners[2])),
                                    ((a,c,d),(corners[0],corners[2],corners[3]))]:
                        clipped=poly
                        for e in range(3):
                            clipped=clip(clipped,uvs[e],uvs[(e+1)%3])
                            if len(clipped)<3:break
                        if len(clipped)<3:continue
                        p0,p1,p2=[Vector(support[k]) for k in ids]
                        n=(p1-p0).cross(p2-p0).normalized()
                        if n.dot(outward)<0:n=-n
                        a2,b2,c2=uvs; ab=(b2[0]-a2[0],b2[1]-a2[1]); ac=(c2[0]-a2[0],c2[1]-a2[1])
                        det=cross2(ab,ac); start=len(yarn_verts)
                        for u,v in clipped:
                            ap=(u-a2[0],v-a2[1]); wb=cross2(ap,ac)/det; wc=cross2(ab,ap)/det
                            yarn_verts.append(tuple(p0*(1-wb-wc)+p1*wb+p2*wc+n*.00009))
                        for k in range(1,len(clipped)-1):
                            tri=(start,start+k,start+k+1)
                            if reverse:tri=tuple(reversed(tri))
                            aa,bb,cc=[Vector(yarn_verts[x]) for x in tri]
                            if (bb-aa).cross(cc-aa).length>2e-11:yarn_faces.append(tri)
        nx=max(1,round((u_max-u_min)/.0058)); ny=max(1,round((v_max-v_min)/.012))
        seed=sum((i+1)*ord(c) for i,c in enumerate(name))
        def jitter(i,j,salt):
            value=math.sin((i+1)*127.1+(j+1)*311.7+seed*.037+salt*74.7)*43758.5453
            return value-math.floor(value)-.5
        for j in range(ny):
            for i in range(nx):
                u=u_min+(i+.5+.22*jitter(i,j,1))*(u_max-u_min)/nx
                v=v_min+(j+.5+.30*jitter(i,j,2))*(v_max-v_min)/ny
                warp=(i+j)%2==0
                angle=(PI/2 if warp else .20)+.20*jitter(i,j,3)
                length=(.0056 if warp else .0040)*(1+.18*jitter(i,j,4))
                width=.00065*(1+.18*jitter(i,j,5))
                along=(math.cos(angle)*length/2,math.sin(angle)*length/2)
                across=(-math.sin(angle)*width/2,math.cos(angle)*width/2)
                patch([(u+s*along[0]+t*across[0],v+s*along[1]+t*across[1])
                       for s,t in [(-1,-1),(1,-1),(1,1),(-1,1)]])
        mesh(name+'_woven_yarn',yarn_verts,yarn_faces,thread,smooth=True)

    # Ramier 1989: two grey fields divided by a red longitudinal line, leather wings.
    for y,side in [(.34,'driver'),(-.34,'passenger')]:
        box(side+'_seat_rails',(-.25,y,.365),(.49,.36,.047),trim,.008)
        box(side+'_seat_base',(-.22,y,.447),(.54,.46,.145),leather,.055)
        for sign in (-1,1):
            by=y+sign*.190
            loft(side+'_cushion_bolster',[
                (.429,-.225,by,.221,.037),(.447,-.225,by,.245,.048),
                (.48,-.225,by,.255,.054),(.52,-.224,by,.241,.056),
                (.552,-.226,by,.216,.051),(.574,-.231,by,.176,.031),
                (.579,-.232,by,.145,.010)],leather,24,2.8)
        def cushion(u,v,h=0,y=y):
            crease=.006*math.exp(-((v+.115)/.012)**2)+.004*math.exp(-((v+.305)/.016)**2)
            z=.523+.012*math.sin(PI*(v+.405)/.425)-.008*(u/.145)**2-crease+h
            return (v,y+u,z)
        quilt_surface(side+'_ramier_grey',cushion,-.145,-.001,-.405,.020,cloth_light,thread_light)
        quilt_surface(side+'_ramier_dark',cushion,.001,.145,-.405,.020,cloth,thread_dark)
        tube(side+'_cushion_red_divider',[cushion(0,-.405+.425*j/30,.001) for j in range(31)],.0018,red,sides=6)
        for v in (-.115,-.305):
            tube(side+'_cushion_seam',[cushion(-.14+.28*j/24,v,.0007) for j in range(25)],.0007,trim,sides=6)
        back_sections=[(.48,-.456,y,.060,.211),(.57,-.472,y,.070,.234),
                       (.68,-.493,y,.074,.233),(.80,-.519,y,.073,.229),
                       (.91,-.545,y,.067,.220),(1.00,-.566,y,.055,.192),
                       (1.045,-.578,y,.036,.155),(1.058,-.581,y,.017,.114)]
        loft(side+'_backrest_shell',back_sections,leather,28,3.3)
        def back(u,z,h=0,y=y):
            x=-.393-.238*(z-.56)+.013*math.sin(PI*(z-.56)/.44)-.009*(u/.145)**2
            x-=.004*math.exp(-((z-.735)/.012)**2)
            return (x+h,y+u,z)
        quilt_surface(side+'_back_ramier_grey',back,-.145,-.001,.565,.992,cloth_light,thread_light)
        quilt_surface(side+'_back_ramier_dark',back,.001,.145,.565,.992,cloth,thread_dark)
        tube(side+'_back_red_divider',[back(0,.565+.427*j/34,.001) for j in range(35)],.0018,red,sides=6)
        for sign in (-1,1):
            bolster_sections=[
                (.515,-.408,y+sign*.18,.038,.033),(.55,-.406,y+sign*.183,.059,.047),
                (.63,-.426,y+sign*.185,.075,.057),(.75,-.452,y+sign*.187,.076,.056),
                (.85,-.48,y+sign*.185,.072,.054),(.94,-.515,y+sign*.175,.058,.047),
                (1.005,-.55,y+sign*.156,.037,.031),(1.018,-.56,y+sign*.150,.015,.018)]
            loft(side+'_backrest_bolster',bolster_sections,leather,24,2.6)
            # Follow a meridian of the actual loft, including its shoulder roll.
            # The former independent straight line floated in front of the upper
            # bolster. This meridian coincides with the mesh's angular vertex 2
            # (or 22), so its connecting segments remain on the leather surface.
            a=-sign*TAU*2/24
            cx=math.cos(a)**(2/2.6)
            sy=math.copysign(abs(math.sin(a))**(2/2.6),math.sin(a))
            seam=[]
            for z,x,cy,dx,dy in bolster_sections[1:-1]:
                normal=Vector((cx**1.6/dx,math.copysign(abs(sy)**1.6,sy)/dy,0)).normalized()
                seam.append(tuple(Vector((x+dx*cx,cy+dy*sy,z))+normal*.00065))
            tube(side+'_back_wing_piping',seam,.0009,red,sides=6)
            # Double red sewn band at the thigh support, with tiny individual stitches.
            for v in (-.108,-.101):
                pts=[(v,y+sign*(.150+.083*j/14),.545+.022*math.sin(PI*j/14)) for j in range(15)]
                tube(side+'_thigh_red_seam',pts,.00065,red,sides=6)
        for off in (-.082,.082):
            rod(side+'_headrest_stay',(-.58,y+off,1.024),(-.599,y+off,1.13),.007,silver,12)
        box(side+'_headrest',(-.608,y,1.137),(.118,.292,.120),leather,.042,rot=(0,math.radians(-8),0))
        # Upholstery panel seam around each head restraint.
        tube(side+'_headrest_seam',[(-.660,y-.115,1.11),(-.669,y-.117,1.16),
                                   (-.663,y-.085,1.187),(-.658,y+.085,1.187),
                                   (-.669,y+.117,1.16),(-.660,y+.115,1.11)],.00075,trim,sides=6)
        by=y-math.copysign(.251,y)
        box(side+'_buckle',(-.29,by,.495),(.048,.035,.072),trim,.009)
        box(side+'_buckle_release',(-.291,by,.532),(.029,.023,.005),red,.002)
        text(side+'_buckle_label','PRESS',(-.291,by,.535),.006,ivory,(0,0,1),(1,0,0))
        box(side+'_seat_recline_hinge',(-.46,y+math.copysign(.246,y),.45),(.09,.025,.10),trim,.018)

    box('rear_bench_base',(-1.045,0,.472),(.43,1.16,.15),leather,.05)
    box('rear_bench_back',(-1.294,0,.77),(.13,1.14,.48),leather,.046,rot=(0,math.radians(-9),0))
    for y in (-.31,.31):
        def rear_cushion(u,v,h=0,y=y):
            return (v,y+u,.551+.009*math.sin(PI*(v+1.23)/.35)+h)
        def rear_back(u,z,h=0,y=y):
            return (-1.215-.16*(z-.76)+h,y+u,z)
        for name,mapper,v0,v1 in [('base',rear_cushion,-1.225,-.88),('back',rear_back,.57,.97)]:
            quilt_surface('rear_'+name+'_light',mapper,-.19,0,v0,v1,cloth_light,thread_light)
            quilt_surface('rear_'+name+'_dark',mapper,0,.19,v0,v1,cloth,thread_dark)
            tube('rear_'+name+'_red_divider',[mapper(0,v0+(v1-v0)*j/25,.001) for j in range(26)],.0016,red,sides=6)
    # Keep the trailing edge below the lowered hatch and rear glass.
    box('parcel_shelf',(-1.49,0,.868-REAR_TAIL_DROP),(.36,1.13,.028),trim,.014)

    def rounded_rect(yc,zc,w,h,r,steps=6):
        pts=[]
        for cy,cz,start in [(yc+w/2-r,zc+h/2-r,0),(yc-w/2+r,zc+h/2-r,90),
                            (yc-w/2+r,zc-h/2+r,180),(yc+w/2-r,zc-h/2+r,270)]:
            for i in range(steps+1):
                a=math.radians(start+i*90/steps)
                pts.append((cy+r*math.cos(a),cz+r*math.sin(a)))
        return pts

    def boolean_piece(target,tool,operation,label):
        bpy.context.view_layer.objects.active=target
        mod=target.modifiers.new(label,'BOOLEAN')
        mod.operation=operation; mod.solver='EXACT'; mod.object=tool
        bpy.ops.object.modifier_apply(modifier=mod.name)
        created.remove(tool); bpy.data.objects.remove(tool,do_unlink=True)

    def profile_volume(name,profile,y0,y1,mat):
        n=len(profile)
        vs=[(x,y,z) for y in (y0,y1) for x,z in profile]
        fs=[tuple(reversed(range(n))),tuple(range(n,2*n))]
        fs += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        return mesh(name,vs,fs,mat)

    def aperture(name,y,z,width,height,front,depth=.15,radius=.009):
        # A real rounded opening in the common shell, with an inclined face.
        loop=rounded_rect(y,z,width,height,radius)
        n=len(loop)
        vs=[(front(zz)+offset,yy,zz) for offset in (-.035,depth) for yy,zz in loop]
        fs=[tuple(reversed(range(n))),tuple(range(n,2*n))]
        fs += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        tool=mesh(name+'_opening_tool',vs,fs,plastic)
        boolean_piece(dash,tool,'DIFFERENCE','Moulded opening '+name)

    # The original cluster occupied nearly all the width up to the door.
    # Repack the entire assembly uniformly: faces, lettering, gauges and hood
    # keep their proportions; the steering wheel, column and driver stay put.
    cluster_scale=.82
    cluster_source=Vector((.428,.350,.908))
    cluster_target=Vector((.428,.312,.925))
    cluster_transform=(Matrix.Translation(cluster_target) @ Matrix.Scale(cluster_scale,4)
                       @ Matrix.Translation(-cluster_source))

    # Anthracite phase-1.5 dashboard. The upper face rolls into the fascia.
    # The outer end clears the door card instead of intersecting its padding.
    dash_profile=[(.385,.655),(.49,.637),(.722,.709),(.742,.832),
                  (.720,.884),(.695,.898),(.665,.912),(.590,.933),
                  (.500,.949),(.435,.952),(.409,.944),(.395,.921),
                  (.376,.844),(.376,.828)]
    dash=profile_volume('dashboard_sculpted_shell',dash_profile,-.635,.635,plastic)
    # User reference 01: a broad continuous cheek, a solid panel below the
    # grille and a rounded outer return. This is part of the dashboard shell.
    cheek_profile=[(.382,.720),(.480,.687),(.725,.728),(.738,.842),
                   (.699,.901),(.650,.923),(.529,.959),(.456,.985),
                   (.422,.982),(.404,.953),(.383,.888),(.374,.803)]
    cheek=profile_volume('driver_dashboard_cheek',cheek_profile,.510,.638,plastic)
    boolean_piece(dash,cheek,'UNION','Continuous driver cheek')
    # The passenger pocket is cut into this continuous rolled upper fascia.
    # Its upper lip belongs to the same crown as the central/passenger vents:
    # no separate raised box or second instrument-like hood is added.
    # The real instrument cavity cuts through the common dash shell. Without
    # this opening the lower gauges would be buried inside a solid fascia.
    cutter=box('instrument_cavity_tool',(.475,.350,.921),(.300,.493,.282),plastic,.014)
    cutter.matrix_basis=cluster_transform @ cutter.matrix_basis
    boolean_piece(dash,cutter,'DIFFERENCE','Open instrument cavity')
    # Long demister slots follow the cowl and are visible through the windshield.
    for y in (-.39,.39):
        box('screen_demister_recess',(.695,y,.899),(.018,.43,.003),dial,.001,
            rot=(0,math.atan(.50),0))
        for j in range(17):
            box('demister_vane',(.694,y-.20+j*.025,.900),(.014,.0024,.002),trim,0,
                rot=(0,math.atan(.50),0))
    # Passenger glove box, below the distinct open storage pocket.
    box('glovebox_joint',(.372,-.398,.741),(.010,.38,.165),dial,.015)
    box('glovebox_lid',(.365,-.398,.742),(.013,.368,.151),plastic,.016)
    box('glovebox_handle_recess',(.354,-.39,.785),(.012,.083,.024),dial,.006)
    box('glovebox_pull',(.348,-.39,.781),(.014,.062,.010),trim,.003)
    pocket_front=lambda z:.382+.247*(z-.868)
    aperture('passenger_storage_pocket',-.343,.868,.328,.059,pocket_front,.190,.017)
    box('passenger_pocket_floor',(.473,-.343,.840),(.179,.304,.003),trim,.001)
    box('passenger_pocket_back',(.557,-.343,.864),(.004,.303,.048),plastic,.006)

    # Instrument hood: open front ring and deep inner walls, never a solid box
    # laid over the gauges. The six instruments sit recessed behind its lip.
    cluster_first=len(created)
    outer=rounded_rect(.35,.908,.53,.252,.035)
    inner=rounded_rect(.35,.908,.476,.205,.021)
    rows=[]
    for loop,offset in [(outer,0),(inner,-.002),(inner,.047)]:
        rows.append([(.382+.18*(z-.908)+offset,y,z) for y,z in loop])
    verts=[p for row in rows for p in row]; n=len(inner)
    faces=[(j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i)
           for j in range(2) for i in range(n)]
    mesh('instrument_hood_open',verts,faces,plastic,smooth=True)
    def fp(y,z,layer=0):
        return (.428+.18*(z-.908)-layer,y,z)
    planar('instrument_cluster_face',[fp(y,z) for y,z in inner],dial)
    for y in (.188,.350,.513):
        line_strip('cluster_division',[fp(y,.818,.0005),fp(y,1.00,.0005)],.001,trim)
    normal=(-1,0,.18)
    def mark(name,y,z,string,size,mat=ivory):
        return text(name,string,fp(y,z,.0025),size,mat,normal)
    def tick(name,y,z,r0,r1,a,mat=ivory,width=.0010):
        q=math.radians(a)
        return line_strip(name,[fp(y-r0*math.cos(q),z+r0*math.sin(q),.002),
                                fp(y-r1*math.cos(q),z+r1*math.sin(q),.002)],width,mat,normal=normal)
    def needle(name,y,z,length,a):
        q=math.radians(a)
        v=[fp(y+.004*math.sin(q),z+.004*math.cos(q),.004),
           fp(y-length*math.cos(q),z+length*math.sin(q),.004),
           fp(y-.004*math.sin(q),z-.004*math.cos(q),.004)]
        blade=planar(name,v,orange)
        hub=circle(name+'_hub',fp(y,z,.005),.008,trim,normal,segments=24)
        # Keep metadata in the same pre-cluster coordinates as the vertices.
        # The export preparation applies matrix_world exactly once to both.
        for obj in (blade,hub):
            obj['instrument_id']=name.removesuffix('_needle')
            obj['needle_pivot_local']=list(fp(y,z,.004))
            obj['needle_axis_local']=list(Vector(normal).normalized())
            obj['needle_rest_angle_degrees']=float(a)
    for name,y,max_value in [('speedometer',.438,220),('tachometer',.268,80)]:
        z=.913; radius=.073
        circle(name+'_matte_face',fp(y,z,.0008),radius,dial,normal,segments=64)
        divisions=44 if name=='speedometer' else 40
        for i in range(divisions+1):
            major=i%(4 if name=='speedometer' else 5)==0
            value=max_value*i/divisions
            tick(name+'_tick',y,z,.061 if major else .066,.071,225-270*value/max_value,
                 red if name=='tachometer' and value>=62 else ivory,.0014 if major else .0007)
        values=range(20,221,20) if name=='speedometer' else range(0,81,10)
        for value in values:
            a=math.radians(225-270*value/max_value)
            mark(name+'_numeral',y-.052*math.cos(a),z+.052*math.sin(a),str(value),.0105)
        if name=='speedometer':
            mark('speed_units',y,.945,'km/h',.0075)
            for zz,number in [(.928,'088916'),(.884,'0019')]:
                box('odometer_window',fp(y,zz,.0016),(.0018,.050,.011),trim,.001)
                for i,c in enumerate(number):
                    mark('odometer_digit',y+(len(number)-1)*.0035-i*.007,zz,c,.0085)
            needle(name+'_needle',y,z,.057,225)
            rod('trip_reset_stem',fp(y,.839,.006),fp(y,.839,.020),.0035,trim,10)
        else:
            # Full red segmented arc, as on the original Veglia instrument.
            for i in range(23):
                tick('tach_red_zone',y,z,.073,.078,225-270*(62+18*i/22)/80,red,.0025)
            mark('tach_brand',y,.942,'Veglia',.0075)
            mark('tach_units',y,.863,'tr/min x 100',.0068)
            needle(name+'_needle',y,z,.058,225-270*9/80)
    # Four auxiliary gauges: oil pressure/fuel at left, oil/water temperature right.
    for name,y,z,label,labels,angle in [
            ('oil_pressure',.550,.961,'bar',['0','2','4','6'],153),
            ('fuel',.550,.858,'',['0','1/2','1'],92),
            ('oil_temperature',.150,.961,'°C',['50','90','140'],128),
            ('water_temperature',.150,.858,'°C',['70','90','110'],95)]:
        for i in range(9):
            tick(name+'_tick',y,z,.022 if i%2==0 else .026,.031,150-120*i/8,ivory,.0008)
        for i,s in enumerate(labels):
            a=math.radians(150-120*i/max(1,len(labels)-1))
            mark(name+'_number',y-.018*math.cos(a),z+.018*math.sin(a),s,.006)
        mark(name+'_units',y-.022,z-.017,label,.0055)
        needle(name+'_needle',y,z,.027,angle)
        # Tiny printed pictograms use strokes rather than fictitious chrome rings.
        if name=='fuel':
            line_strip('fuel_pump_symbol',[fp(y+.025,z-.017,.003),fp(y+.025,z-.004,.003),
                       fp(y+.014,z-.004,.003),fp(y+.014,z-.017,.003),fp(y+.027,z-.017,.003)],.001,ivory)
        elif 'temperature' in name:
            line_strip(name+'_thermometer',[fp(y+.024,z-.017,.003),fp(y+.024,z-.005,.003)],.0012,ivory)
            circle(name+'_thermometer_bulb',fp(y+.024,z-.018,.003),.0025,ivory,normal,segments=12)
        else:
            line_strip('oil_can',[fp(y+.026,z-.014,.003),fp(y+.015,z-.014,.003),
                       fp(y+.012,z-.008,.003),fp(y+.028,z-.008,.003),fp(y+.026,z-.014,.003)],.001,ivory)
    # Muted warning lenses and turn arrows in the characteristic central column.
    for z,label,mat in [(.956,'STOP',red),(.930,'(!)',red),(.905,'+',red),
                       (.880,'=',red),(.854,'o',green),(.830,'D',blue)]:
        box('warning_lens',fp(.350,z,.0012),(.002,.023,.016),dial,.002)
        mark('warning_symbol',.350,z,label,.007 if label=='STOP' else .010,mat)
    for y,sign in [(.371,1),(.329,-1)]:
        pts=[(y+sign*.007,.987),(y-sign*.001,.993),(y-sign*.001,.989),
             (y-sign*.007,.989),(y-sign*.007,.985),(y-sign*.001,.985),(y-sign*.001,.981)]
        planar('turn_arrow',[fp(a,b,.003) for a,b in pts],green)

    for obj in created[cluster_first:]:
        obj.matrix_basis=cluster_transform @ obj.matrix_basis

    # Rectangular post-1987 vents and genuine three round heater controls.
    def vent(name,y,z,width,height,x=.385,slope=.32):
        front=lambda zz:x+slope*(zz-z)
        aperture(name,y,z,width+.001,height+.001,front,.145,.0085)
        outer=rounded_rect(y,z,width+.007,height+.007,.011)
        inner=rounded_rect(y,z,width,height,.008)
        loops=[[(front(zz)+offset,yy,zz) for yy,zz in loop]
               for loop,offset in [(outer,-.001),(inner,-.001),
                                   (inner,.006),(outer,.006)]]
        n=len(inner)
        verts=[p for loop in loops for p in loop]
        faces=[(row*n+i,row*n+(i+1)%n,((row+1)%4)*n+(i+1)%n,((row+1)%4)*n+i)
               for row in range(4) for i in range(n)]
        mesh(name+'_flush_frame',verts,faces,plastic,smooth=True)
        # Recess walls and a dark backing are behind the visible lip. The
        # vertical vanes are deliberately deeper than the horizontal blades.
        inner_back=[(front(zz)+.046,yy,zz) for yy,zz in inner]
        inner_front=[(front(zz)+.005,yy,zz) for yy,zz in inner]
        mesh(name+'_duct',inner_front+inner_back,
             [(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],trim)
        planar(name+'_dark_back',inner_back,dial)
        angle=math.atan(slope)
        for k in range(6):
            zz=z-height*.40+k*height*.16
            box(name+'_horizontal_louvre',(front(zz)+.007,y,zz),
                (.011,width-.006,.0034),trim,.0011,rot=(0,-angle,0))
        for k in range(1,6):
            yy=y-width/2+k*width/6
            box(name+'_vertical_louvre',(x+.027,yy,z),
                (.015,.0017,height-.005),trim,0,rot=(0,angle,0))
        zz=z+height*.24
        box(name+'_adjuster',(front(zz)+.001,y,zz),(.006,.016,.0055),plastic,.002)
        for k in range(6):
            box(name+'_adjuster_grip',(front(zz)-.0025,y-.006+k*.0024,zz),
                (.001,.00065,.0038),trim,0)
    vent('vent_centre_left',.037,.884,.097,.081,x=.386,slope=.26)
    vent('vent_centre_right',-.080,.884,.097,.081,x=.386,slope=.26)
    vent('vent_driver_side',.585,.920,.091,.082,x=.3933,slope=.3231)
    vent('vent_passenger_side',-.574,.884,.087,.078,x=.386,slope=.26)
    bevel(dash,.006,3)
    box('heater_panel',(.369,-.021,.754),(.041,.238,.115),plastic,.014)
    for index,y in enumerate((.058,-.023,-.104)):
        z=.763; x=.341
        circle('heater_dial_recess',(x,y,z),.033,dial,segments=48)
        circle('heater_control_ring',(x-.001,y,z),.030,trim,segments=48)
        ringmat=ivory if index<2 else red
        pts=[]
        for j in range(45):
            a=math.radians(-50+280*j/44)
            pts.append((x-.002,y-.032*math.cos(a),z+.032*math.sin(a)))
        line_strip('heater_scale',pts,.0013,ringmat)
        rod('heater_knob_axle',(x-.003,y,z),(x-.013,y,z),.019,leather,28)
        box('heater_rotary_grip',(x-.020,y,z),(.015,.009,.040),trim,.003,rot=(math.radians(-18+index*17),0,0))
        box('heater_pointer',(x-.029,y,z+.016),(.002,.003,.007),ivory,0)
        if index==1:
            for k,label in enumerate(['0','1','2','3']):
                a=math.radians(190-75*k)
                text('blower_speed',label,(x-.003,y-.038*math.cos(a),z+.038*math.sin(a)),.007,ivory)
        if index==2:
            # Blue half of the temperature scale, red half retained on the right.
            pts=[(x-.003,y-.032*math.cos(math.radians(165+j*2.7)),z+.032*math.sin(math.radians(165+j*2.7))) for j in range(20)]
            line_strip('heater_cold_scale',pts,.0022,blue)
    for y,label,mat in [(.053,'△',ivory),(-.023,'≋',ivory),(-.099,'|',ivory)]:
        box('switch_row',(.335,y,.684),(.024,.038,.024),trim,.003)
        if label=='△':
            line_strip('hazard_symbol',[(.321,y+.006,.680),(.321,y,.690),(.321,y-.006,.680),(.321,y+.006,.680)],.001,ivory)
        elif label=='≋':
            line_strip('defrost_frame',[(.321,y+.008,.679),(.321,y+.008,.688),(.321,y-.008,.688),(.321,y-.008,.679),(.321,y+.008,.679)],.0006,ivory)
            for off in (-.004,0,.004):
                line_strip('defrost_heat',[(.3208,y+off,.678),(.3208,y+off+.001,.682),(.3208,y+off-.001,.686),(.3208,y+off,.691)],.0005,ivory)
        else:
            text('switch_print','O',( .321,y,.684),.010,mat)
    # Clock and ashtray above the lower radio bay, as in the 1989 fascia.
    box('clock_surround',(.342,-.022,.649),(.026,.126,.031),trim,.004)
    box('clock_display',(.327,-.022,.650),(.002,.083,.017),screen,.001)
    text('clock_digits','12:05',(.325,-.022,.650),.013,ivory)
    for y in (-.076,.034):
        circle('clock_button',(.326,y,.65),.0038,rubber,segments=12)
    console_profile=[(.279,.647),(.357,.647),(.232,.375),(.091,.375),(.091,.405)]
    n=len(console_profile)
    vs=[(x,y,z) for y in (-.143,.097) for x,z in console_profile]
    fs=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    fs += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    bevel(mesh('lower_tapered_console',vs,fs,plastic),.011,3)
    box('ashtray_panel',(.213,-.023,.570),(.014,.204,.054),trim,.006,rot=(0,math.radians(-38),0))
    box('ashtray_pull',(.218,-.023,.586),(.011,.085,.008),plastic,.002)
    box('radio_recess',(.170,-.023,.494),(.016,.196,.056),dial,.004)
    box('radio_face',(.160,-.023,.494),(.012,.187,.048),trim,.003)
    box('radio_display',(.153,-.011,.507),(.003,.073,.013),screen,.001)
    text('radio_frequency','FM 101.5',(.151,-.011,.507),.007,ivory)
    box('cassette_slot',(.151,-.006,.487),(.003,.097,.008),dial,.001)
    for k in range(5):
        box('radio_preset',(.149,.032-k*.020,.476),(.004,.012,.006),plastic,.001)
    for yy in (.052,-.101):
        rod('radio_rotary',(.154,yy,.497),(.142,yy,.497),.010,leather,20)
        tube('radio_knob_edge',[(.141,yy+.009*math.cos(TAU*k/20),.497+.009*math.sin(TAU*k/20)) for k in range(20)],.0006,silver,sides=4,closed=True)
    box('console_storage_recess',(.112,-.023,.438),(.018,.171,.041),dial,.007,rot=(0,math.radians(-38),0))

    # Authentic wheel: three thick moulded spokes angled down, triangular pad.
    steering=bpy.data.objects.new('steering_wheel',None)
    bpy.context.collection.objects.link(steering)
    steering.parent=parent; steering.location=(.26,.34,.84)
    n=Vector((-1,0,.28)).normalized(); u=Vector((.28,0,1)).normalized(); r=Vector((0,-1,0))
    steering.rotation_euler=Matrix((r,u,n)).transposed().to_euler()
    steering['axis_blender']='Z'; steering['axis_gltf']='Y'; steering['radius_m']=.17
    steering['reference']='1989 three-spoke GTI steering wheel'
    created.append(steering)
    verts=[]; faces=[]; major,minor=96,12
    for i in range(major):
        a=TAU*i/major
        # Subtle finger lobes around the two lower grips, not a perfect torus.
        grip=.0018*math.exp(-((a-3.65)/.28)**2)+.0018*math.exp(-((a-5.78)/.28)**2)
        for j in range(minor):
            b=TAU*j/minor; rr=.1525+(.0175+grip)*math.cos(b)
            verts.append((rr*math.cos(a),rr*math.sin(a),.0165*math.sin(b)))
    for i in range(major):
        for j in range(minor):
            faces.append((i*minor+j,((i+1)%major)*minor+j,((i+1)%major)*minor+(j+1)%minor,i*minor+(j+1)%minor))
    mesh('steering_leather_rim',verts,faces,leather,steering,True)
    tube('steering_inside_seam',[(.1395*math.cos(TAU*i/120),.1395*math.sin(TAU*i/120),.008) for i in range(120)],.0007,trim,steering,6,True)
    for i in range(100):
        a=TAU*i/100; da=.009
        rod('steering_thread',(.14*math.cos(a-da),.14*math.sin(a-da),.009),
            (.142*math.cos(a+da),.142*math.sin(a+da),.009),.00032,thread_dark,4,steering)
    def wheel_pad(name,outline,front,back,mat,radius):
        vs=[(x,y,z) for z in (back,front) for x,y in outline]; m=len(outline)
        fs=[tuple(reversed(range(m))),tuple(range(m,2*m))]
        fs += [(i,(i+1)%m,(i+1)%m+m,i+m) for i in range(m)]
        return bevel(mesh(name,vs,fs,mat,steering),radius,3)
    for sign in (-1,1):
        wheel_pad('steering_diagonal_spoke',[(sign*.041,.018),(sign*.146,-.047),
                    (sign*.135,-.079),(sign*.041,-.040)],.005,-.019,plastic,.008)
        # Fine moulded crosshatch on the spokes, seen from the driver's eye.
        for k in range(10):
            x=sign*(.062+k*.007); yy=-.007-k*.0045
            rod('spoke_grain',(x,yy-.010,.007),(x,yy+.008,.007),.00035,trim,4,steering)
    wheel_pad('steering_lower_spoke',[(-.036,-.027),(.036,-.027),(.017,-.150),(-.017,-.150)],.006,-.022,plastic,.009)
    wheel_pad('steering_triangular_horn',[(-.057,.037),(.057,.037),(.075,.014),
                (.057,-.038),(.027,-.065),(-.027,-.065),(-.057,-.038),(-.075,.014)],.030,-.012,leather,.012)
    wheel_pad('steering_badge_recess',[(-.040,.024),(.040,.024),(.044,.014),
                (.039,-.013),(-.039,-.013),(-.044,.014)],.034,.029,trim,.005)
    # Angular outlined GTI lettering, modelled as thin red ink-like strokes.
    logo=[ [(-.033,-.004),(-.031,.015),(-.011,.015),(-.012,.010),(-.025,.010),(-.026,.001),(-.018,.001),(-.018,.005),(-.011,.005),(-.013,-.004),(-.033,-.004)],
           [(-.006,.015),(.015,.015),(.014,.010),(.007,.010),(.005,-.004),(-.002,-.004),(0,.010),(-.007,.010),(-.006,.015)],
           [(.020,.015),(.027,.015),(.024,-.004),(.017,-.004),(.020,.015)] ]
    for shape in logo:
        tube('GTI_horn_outline',[(x,y+.001,.0355) for x,y in shape],.00058,red,steering,6)
    rod('steering_column',(.294,.34,.830),(.475,.34,.779),.027,trim,24)
    box('steering_column_shroud',(.369,.34,.798),(.153,.106,.075),plastic,.018,rot=(0,math.radians(15.6),0))
    for y,sgn,name in [(.403,1,'indicator'),(.277,-1,'wiper')]:
        endy=y+sgn*.105
        rod(name+'_stalk',(.374,y,.815),(.328,endy,.845),.006,trim,12)
        box(name+'_stalk_grip',(.328,endy,.845),(.047,.031,.024),plastic,.009,rot=(0,0,math.radians(sgn*11)))
        for k in range(3):
            box(name+'_stalk_rib',(.310+k*.008,endy,.857),(.002,.023,.002),trim,0)
        text(name+'_stalk_symbols','0  I II',(.302,endy,.846),.0055,ivory)
    circle('ignition_ring',(.365,.224,.750),.013,silver,segments=32)
    circle('ignition_barrel',(.362,.224,.750),.009,trim,segments=24)
    box('ignition_key_slot',(.360,.224,.750),(.001,.002,.012),dial,0)

    # Gear lever: supple tapered boot, lockout collar and legible red BE1 pattern.
    loft('gear_leather_boot',[(.411,.015,0,.069,.057),(.425,.015,0,.061,.052),
                (.444,.010,0,.049,.044),(.458,.005,0,.038,.031),(.479,-.001,0,.025,.023),
                (.493,-.004,0,.016,.016)],leather,24,3.0)
    for side in (-1,1):
        tube('boot_fold',[(-.045,side*.044,.425),(-.034,side*.030,.45),(-.014,side*.014,.485)],.002,trim,sides=6)
    rod('gear_lever_shaft',(-.004,0,.489),(-.034,0,.620),.009,trim,18)
    rod('gear_lockout_collar',(-.027,0,.581),(-.030,0,.596),.016,plastic,24)
    loft('gear_knob',[(.598,-.033,0,.013,.014),(.610,-.036,0,.021,.019),
                     (.632,-.041,0,.027,.024),(.651,-.042,0,.026,.023),
                     (.663,-.041,0,.020,.019),(.668,-.040,0,.015,.014)],leather,32,2.5)
    circle('gear_knob_cap',(-.04,0,.669),.0185,trim,(0,0,1),(1,0,0),segments=40)
    tube('gear_cap_red_border',[(-.04+.0175*math.cos(TAU*k/40),.0175*math.sin(TAU*k/40),.6695) for k in range(40)],.0005,red,sides=6,closed=True)
    # Reading from the driver: screen-right is -Y; top points forward +X.
    for yy in (-.009,0,.009):
        line_strip('gear_H_groove',[(-.045,yy,.670),(-.034,yy,.670)],.00055,red,normal=(0,0,1))
    line_strip('gear_H_crossbar',[(-.039,.009,.670),(-.039,-.009,.670)],.00055,red,normal=(0,0,1))
    for xx,yy,label in [(-.029,.009,'1'),(-.029,0,'3'),(-.029,-.009,'5'),
                         (-.050,.009,'2'),(-.050,0,'4'),(-.029,.016,'R')]:
        text('gear_pattern_number',label,(xx,yy,.6702),.0056,red,(0,0,1),(0,-1,0))
    box('handbrake_socket',(-.40,-.064,.403),(.30,.068,.054),trim,.015)
    rod('handbrake_lever',(-.46,-.064,.427),(-.20,-.064,.483),.016,leather,20)
    rod('handbrake_button',(-.20,-.064,.483),(-.188,-.064,.486),.008,silver,16)
    # Pedals have different widths and actual ribs rather than three identical pads.
    for y,w,h,name in [(.44,.052,.066,'clutch'),(.336,.058,.069,'brake'),(.238,.034,.089,'accelerator')]:
        rod(name+'_arm',(.55,y,.58),(.48,y,.410),.006,silver,8)
        box(name+'_pad',(.463,y,.425),(.019,w,h),rubber,.005,rot=(0,math.radians(-14),0))
        for k in range(5):
            zz=.425-h*.34+k*h*.17
            box(name+'_tread',(.450,y,zz),(.003,w*.80,.002),trim,0)
    box('left_footrest',(.42,.548,.416),(.08,.070,.095),rubber,.008,rot=(0,math.radians(-27),0))

    # Sculpted cards, woven inserts, deep pockets and long armrest/door pull.
    for side,label in [(-1,'R'),(1,'L')]:
        y=side*.660
        outline=[(-.46,.397),(.536,.397),(.617,.54),(.621,.816),(.520,.876),(-.438,.876)]
        vs=[(x,y+dy,z) for dy in (-.016,.016) for x,z in outline]; n=len(outline)
        fs=[tuple(reversed(range(n))),tuple(range(n,2*n))]
        fs += [(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
        bevel(mesh('door_card_'+label,vs,fs,plastic),.015,3)
        # The door's projecting trim ends behind the dashboard cheek. The
        # former full-length padded bar passed through the driver's vent.
        box('door_fabric_'+label,(-.0395,y-side*.021,.657),(.739,.012,.234),cloth,.018)
        box('door_fabric_light_'+label,(-.03975,y-side*.028,.672),(.7035,.004,.142),cloth_light,.007)
        tube('door_red_piping_'+label,[(-.389,y-side*.032,.747),(.310,y-side*.032,.747)],.0014,red,sides=6)
        box('door_upper_pad_'+label,(-.05325,y-side*.022,.832),(.7765,.048,.078),plastic,.025)
        # Armrest is hollow beneath the pull handle, with two real mounting feet.
        for x in (-.11,.185):
            box('door_pull_foot_'+label,(x,y-side*.047,.606),(.057,.072,.051),trim,.014)
        box('door_pull_handle_'+label,(.038,y-side*.082,.619),(.354,.051,.049),trim,.016)
        box('door_latch_recess_'+label,(.246,y-side*.031,.768),(.112,.019,.051),dial,.009)
        box('door_opening_handle_'+label,(.246,y-side*.045,.765),(.080,.015,.019),trim,.004)
        box('door_pocket_back_'+label,(.030,y-side*.030,.456),(.726,.013,.082),dial,.014)
        box('door_pocket_front_'+label,(.030,y-side*.081,.433),(.74,.022,.071),plastic,.012)
        for x in (-.329,.389):
            box('door_pocket_end_'+label,(x,y-side*.055,.438),(.020,.072,.069),plastic,.008)
        # Phase-1.5 electrical window rocker in the armrest, no fictitious crank.
        box('window_switch_'+label,(.147,y-side*.082,.645),(.031,.022,.006),trim,.003)
        box('window_switch_mark_'+label,(.147,y-side*.082,.649),(.012,.010,.001),ivory,0)
        rod('door_lock_pin_'+label,(-.36,y,.865),(-.36,y,.895),.003,trim,8)
        # Belt follows the real B-pillar instead of crossing the rear side glass.
        by=side*.632
        strap=[(-.465,by,.425),(-.455,by,1.010),(-.425,side*.625,1.205)]
        for k in range(2):
            a,b=Vector(strap[k]),Vector(strap[k+1])
            mesh('seatbelt_webbing_'+label,[tuple(a+Vector((-.021,0,0))),tuple(a+Vector((.021,0,0))),
                     tuple(b+Vector((.021,0,0))),tuple(b+Vector((-.021,0,0)))],
                 [(0,1,2,3) if side==1 else (3,2,1,0)],rubber)
        box('seatbelt_top_guide_'+label,(-.424,side*.623,1.202),(.059,.024,.038),plastic,.008)
        box('seatbelt_retractor_'+label,(-.465,by,.435),(.080,.056,.081),trim,.010)
        # Interior pillar cover follows the same slant as the windshield frame.
        tube('A_pillar_lining_'+label,[(.715,side*.682,.908),(.59,side*.660,1.004),
                   (.42,side*.636,1.124),(.22,side*.610,1.265),(.17,side*.602,1.30)],.014,plastic,sides=10)
        box('rear_quarter_card_'+label,(-.96,side*.630,.683),(.84,.035,.36),plastic,.030)

    # The painted exterior A-pillars receive separate dark inner trim. These
    # strips share the windscreen mapping, so they cannot float across the glass.
    from pavillon import front_mapping, side_y
    for name,umin,umax,vmin,vmax,nu,nv in [
            ('windscreen_header_lining',-1,1,.936,1.018,30,3),
            ('windscreen_left_lining',.942,1,.025,.956,3,28),
            ('windscreen_right_lining',-1,-.942,.025,.956,3,28),
            # The black external scuttle does not cover the painted inward
            # face of the lower steel surround. Finish that cabin-facing
            # reveal with the same moulding, without altering the exterior.
            ('windscreen_lower_lining',-.942,.942,0,.061,34,3)]:
        vs=[]
        for j in range(nv+1):
            for i in range(nu+1):
                u=umin+(umax-umin)*i/nu; v=vmin+(vmax-vmin)*j/nv
                point=Vector(front_mapping(u,v))
                d=1e-5
                du=Vector(front_mapping(u+d,v))-Vector(front_mapping(u-d,v))
                dv=Vector(front_mapping(u,v+d))-Vector(front_mapping(u,v-d))
                normal=du.cross(dv).normalized()
                # The roof header now rolls into the side. Offset along its
                # actual normal, and keep U within the steel surround, so the
                # inner moulding cannot protrude beyond the outer A-pillar.
                vs.append(tuple(point-.014*normal))
        fs=[(j*(nu+1)+i,(j+1)*(nu+1)+i,(j+1)*(nu+1)+i+1,j*(nu+1)+i+1)
            for j in range(nv) for i in range(nu)]
        mesh(name,vs,fs,plastic,smooth=True)

    # Side faces of the A-pillars also receive their interior moulding,
    # offset into the cabin from the painted outside sheet.
    for side,label in [(-1,'R'),(1,'L')]:
        outline=[(.758,.894),(.207,1.281),(.174,1.291),(.121,1.261),(.670,.909)]
        pts=[(x,side*(side_y(z)-.014),z) for x,z in outline]
        planar('A_pillar_inner_face_'+label,pts,plastic,normal=(0,-side,0))

    # Closed roof lining, sun visors, roof lamp and centre rear-view mirror.
    rows=[]
    for j in range(15):
        x=.15-1.265*j/14
        rows.append([(x,.612*(-1+2*i/20),1.322+.009*math.sin(PI*j/14)-.034*(-1+2*i/20)**2)
                     for i in range(21)])
    verts=[p for row in rows for p in row]
    faces=[(j*21+i,j*21+i+1,(j+1)*21+i+1,(j+1)*21+i) for j in range(14) for i in range(20)]
    mesh('roof_headlining',verts,[tuple(reversed(f)) for f in faces],headliner,smooth=True)
    for y in (-.34,.34):
        box('sun_visor',(.12,y,1.287),(.165,.405,.022),headliner,.026)
        rod('visor_hinge',(.150,y-.175,1.298),(.150,y+.175,1.298),.004,trim,8)
    box('interior_light_surround',(-.06,0,1.315),(.095,.091,.014),plastic,.012)
    box('interior_light_lens',(-.06,0,1.306),(.071,.064,.004),ivory,.010)
    for j in range(9):
        box('interior_light_flute',(-.09+j*.007,0,1.302),(.002,.057,.002),headliner,0)
    rod('rear_view_mirror_stalk',(.324,0,1.228),(.255,0,1.176),.008,trim,16)
    box('rear_view_mirror_housing',(.243,0,1.171),(.031,.224,.069),trim,.018,rot=(0,math.radians(-5),0))
    mirror_mat=materials.get('mirror') or material('cabin_mirror_silver',(.51,.59,.63),.08,1)
    box('rear_view_mirror_glass',(.225,0,1.170),(.004,.207,.053),mirror_mat,.011,rot=(0,math.radians(-5),0))
    box('rear_view_mirror_dip_tab',(.245,0,1.133),(.026,.037,.012),trim,.004)

    # Convert all printing to true geometry before merging rigid batches.
    bpy.ops.object.select_all(action='DESELECT')
    fonts=[o for o in created if o.type=='FONT']
    if fonts:
        for obj in fonts: obj.select_set(True)
        bpy.context.view_layer.objects.active=fonts[0]
        bpy.ops.object.convert(target='MESH')
    groups={}; instrument_parts=[]
    for obj in created:
        if obj.type=='MESH':
            if 'instrument_id' in obj:
                instrument_parts.append(obj)
            else:
                groups.setdefault((obj.parent,obj.data.materials[0]),[]).append(obj)
    merged=[]
    bpy.ops.object.select_all(action='DESELECT')
    for (owner,mat),objects in groups.items():
        for obj in objects: obj.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        if len(objects)>1: bpy.ops.object.join()
        obj=bpy.context.object
        obj.name=('cabin_steering_' if owner==steering else 'cabin_')+mat.name.removeprefix('cabin_')
        obj.select_set(False); merged.append(obj)
    return {'objects':merged+instrument_parts+[steering],'steering_wheel':steering}
