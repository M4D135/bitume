"""Curved upper body of the 1989 three-door 205, authored from photo references.

The side sheets and screen surrounds have real window openings. All curves are
geometry; dimensions are metres in Blender's X-forward / Z-up frame.
"""
from __future__ import annotations

import math
import bpy
import bmesh
from mathutils import Vector
from carrosserie import REAR_TAIL_DROP

PI = math.pi
TAU = math.tau
ROOF_FRONT_X = .175
ROOF_REAR_X = -1.160
ROOF_LENGTH = ROOF_FRONT_X-ROOF_REAR_X
HATCH_BOTTOM_Z = .825-REAR_TAIL_DROP


def side_y(z):
    h = min(1, max(0, (z - .896) / .412))
    return .718 - .096 * h + .004 * math.sin(PI * h)


def round_loop(points, radius=.02, step=.028, corner_steps=6):
    """Round in the drawing plane, sampling straight runs as well as corners."""
    radii = radius if isinstance(radius, (tuple, list)) else [radius]*len(points)
    corners = []
    for i, co in enumerate(points):
        p, a, b = Vector(co), Vector(points[i-1]), Vector(points[(i+1) % len(points)])
        r = min(radii[i], .36 * (a-p).length, .36 * (b-p).length)
        before = p + (a-p).normalized() * r
        after = p + (b-p).normalized() * r
        curve = [(1-t)**2 * before + 2*(1-t)*t*p + t*t*after
                 for t in [j/corner_steps for j in range(corner_steps+1)]]
        corners.append(curve)
    out = []
    for i, curve in enumerate(corners):
        out.extend(tuple(p) for p in curve)
        a, b = curve[-1], corners[(i+1) % len(corners)][0]
        n = max(1, math.ceil((b-a).length/step))
        out.extend(tuple(a.lerp(b, j/n)) for j in range(1, n))
    return out


def sheet(api, name, outer, holes, mapping, mat, parent, thickness=.009, cuts=2,
          outward=(0, 1, 0)):
    """Fill nested planar loops, then bend the complete sheet onto its surface."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '2D'
    cu.fill_mode = 'BOTH'
    cu.resolution_u = 1
    for loop in [outer] + holes:
        spline = cu.splines.new('POLY')
        spline.points.add(len(loop)-1)
        for p, (a, b) in zip(spline.points, loop):
            p.co = (a, b, 0, 1)
        spline.use_cyclic_u = True
    ob = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(ob)
    ob.parent = parent
    cu.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.convert(target='MESH')
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=1e-7)
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    if cuts:
        bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=cuts,
                                 use_grid_fill=True)
    # Collinear samples along a window may leave zero-area fill triangles.
    # Remove them while the sheet is still planar: bending first can turn a
    # null triangle into a thin sliver with a wholly incorrect surface normal.
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=1e-7)
    null_faces = [face for face in bm.faces if face.calc_area() < 1e-10]
    if null_faces:
        bmesh.ops.delete(bm, geom=null_faces, context='FACES_ONLY')
    loose_edges = [edge for edge in bm.edges if not edge.link_faces]
    if loose_edges:
        bmesh.ops.delete(bm, geom=loose_edges, context='EDGES')
    loose_verts = [vert for vert in bm.verts if not vert.link_faces]
    if loose_verts:
        bmesh.ops.delete(bm, geom=loose_verts, context='VERTS')
    direction = Vector(outward)
    analytic_normals = {}
    for v in bm.verts:
        a, b = v.co.x, v.co.y
        # Central differences describe the intended continuous surface, not
        # the arbitrary triangulation chosen to fill the surrounding sheet.
        step = 1e-5
        tangent_a = Vector(mapping(a+step, b)) - Vector(mapping(a-step, b))
        tangent_b = Vector(mapping(a, b+step)) - Vector(mapping(a, b-step))
        normal = tangent_a.cross(tangent_b).normalized()
        if normal.dot(direction) < 0:
            normal.negate()
        analytic_normals[v] = normal
        v.co = mapping(a, b)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    if sum(f.normal.dot(direction)*f.calc_area() for f in bm.faces) < 0:
        bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    bm.verts.index_update()
    vertices = [v.co.copy() for v in bm.verts]
    normals = [analytic_normals[v] for v in bm.verts]
    faces = [tuple(v.index for v in face.verts) for face in bm.faces]
    boundary = []
    for edge in bm.edges:
        if len(edge.link_faces) == 1:
            loop = edge.link_loops[0]
            boundary.append((loop.vert.index, loop.link_loop_next.vert.index))
    bm.free()

    # Extrude with the analytic normal. SOLIDIFY used averaged mesh normals
    # and could push narrow window returns sideways through their black seals.
    front_count, vertex_count = len(faces), len(vertices)
    if thickness:
        vertices += [p-thickness*n for p, n in zip(vertices, normals)]
        faces += [tuple(i+vertex_count for i in reversed(face))
                  for face in faces[:front_count]]
        faces += [(b, a, a+vertex_count, b+vertex_count) for a, b in boundary]
    ob.data.clear_geometry()
    ob.data.from_pydata(vertices, [], faces)
    ob.data.update()
    for i, face in enumerate(ob.data.polygons):
        face.use_smooth = i < front_count * (2 if thickness else 1)
    sharp_pairs = {tuple(sorted(pair)) for pair in boundary}
    if thickness:
        sharp_pairs.update(tuple(sorted((a+vertex_count, b+vertex_count)))
                           for a, b in boundary)
    for edge in ob.data.edges:
        if tuple(sorted(edge.vertices)) in sharp_pairs:
            edge.use_edge_sharp = True
    loop_normals = []
    for i, face in enumerate(ob.data.polygons):
        for vertex_index in face.vertices:
            if i < front_count:
                normal = normals[vertex_index]
            elif thickness and i < front_count * 2:
                normal = -normals[vertex_index-vertex_count]
            else:
                normal = face.normal
            loop_normals.append(tuple(normal))
    ob.data.normals_split_custom_set(loop_normals)
    return ob


def window(api, name, outline, mapping, mats, body, glass, outward):
    sheet(api, name, outline, [], mapping, mats['glass'], glass,
          thickness=.0025, cuts=2, outward=outward)
    api.tube(name+'_rubber', [mapping(a,b) for a,b in outline], .0065,
             mats['rubber'], body, True, 8)


def roof_edge_z(x):
    q = min(1, max(0, (ROOF_FRONT_X-x)/ROOF_LENGTH))
    return 1.303 + .005 * math.sin(PI*q)**2


def roof_section_z(u, edge_z=1.303, centre_z=1.341):
    """One tangent-continuous crown, shared by roof, screen and hatch headers.

    A truncated superellipse keeps the centre broad and gently crowned, then
    rolls into the side. Its edge derivative is the inverse side-sheet slope;
    unlike the former parabola/arc pair, there is no shoulder tangent break.
    """
    w = side_y(edge_z)
    height = centre_z-edge_z
    h = min(1, max(0, (edge_z-.896)/.412))
    side_slope = (-.096+.004*PI*math.cos(PI*h))/.412
    edge_slope = 1/abs(side_slope)
    c = 2*height/(edge_slope*w-2*height)
    crown = math.sqrt(max(0., 1-(1-c*c)*u**4))
    return edge_z+height*(crown-c)/(1-c)


def _screen_rise(v):
    """Roll the last 106 mm of the A-pillar into a horizontal roof tangent."""
    start = .82
    if v <= start:
        return v
    t = (v-start)/(1-start)
    # Cubic Hermite: original slope at entry, zero slope at the roof header.
    return start+(1-start)*(t+t*t-t*t*t)


def rear_mapping(u, v):
    z = HATCH_BOTTOM_Z + (1.303-HATCH_BOTTOM_Z)*v
    # The production hatch descends from a roof ending near the rear axle to
    # the lamp rail. The old 30-degree upper ramp and vertical lower strip made
    # a fastback silhouette; this continuous pressing is much closer
    # to the 205's near-vertical rear quarter window and tall rear screen.
    x = -1.728 + (ROOF_REAR_X+1.728)*v
    crown = -.020*(1-u*u)-.03875*(1-u**4)*(1-v)**3
    return (x+crown, side_y(z)*u,
            z + v*v*(roof_section_z(u)-1.303))


def front_mapping(u, v):
    rise = _screen_rise(v)
    z = .896 + .407*rise
    bottom_z = .896+.025*(1-u*u)
    return (.765-.590*v + (.020+.005*math.sin(PI*v))*(1-u*u),
            side_y(z)*u, bottom_z+rise*(roof_section_z(u)-bottom_z))


def _side_badge(api, body, mats, side, label, name, text, x, z, width):
    """Moulded capsule with the red outline lettering of the original plaques.

    Outlines are geometry, not a font decal. Their small square-cut details
    remain readable without making the whole letter a raised red solid.
    """
    h=.038
    straight=(width+.022-h)/2
    outline=[]
    for centre,start in ((x+straight,-PI/2),(x-straight,PI/2)):
        outline.extend((centre+h/2*math.cos(start+PI*j/12),
                        z+h/2*math.sin(start+PI*j/12)) for j in range(13))
    sheet(api,'badge_back_'+name+'_'+label,outline,[],
          lambda xx,zz:(xx,side*(side_y(zz)+.008),zz),mats['trim'],body,
          thickness=.005,cuts=0,outward=(0,side,0))
    glyphs={
        '1':(.49,[[(.05,.78),(.23,1),(.49,1),(.49,0),(.25,0),(.25,.76)]]),
        '.':(.20,[[(0,0),(.20,0),(.20,.18),(0,.18)]]),
        '9':(.80,[[(0,.11),(.12,0),(.67,0),(.80,.13),(.80,.86),(.66,1),
                   (.14,1),(0,.86),(0,.52),(.13,.39),(.59,.39),(.59,.19),
                   (.20,.19),(.15,.25),(0,.25)],
                  [(.19,.61),(.19,.78),(.26,.82),(.55,.82),(.60,.77),(.60,.60)]]),
        'G':(.90,[[(.90,.76),(.77,1),(.16,1),(0,.84),(0,.16),(.16,0),
                   (.75,0),(.90,.16),(.90,.56),(.44,.56),(.44,.36),
                   (.68,.36),(.68,.23),(.60,.19),(.24,.19),(.20,.25),
                   (.20,.76),(.26,.81),(.65,.81),(.70,.72)]]),
        'T':(.88,[[(0,1),(.88,1),(.88,.80),(.55,.80),(.55,0),(.33,0),
                   (.33,.80),(0,.80)]]),
        'I':(.25,[[(0,0),(.25,0),(.25,1),(0,1)]]),
    }
    gap=.13
    total=sum(glyphs[c][0] for c in text)+gap*(len(text)-1)
    sx=width/total
    height=.025
    cursor=-total/2
    for ci,char in enumerate(text):
        advance,paths=glyphs[char]
        for pi,path in enumerate(paths):
            coords=[]
            for u,v in path:
                zz=z+height*(v-.5)
                xx=x-side*sx*(cursor+u+.08*(v-.5))
                coords.append((xx,side*(side_y(zz)+.0093),zz))
            api.tube('badge_outline_'+name+'_'+label+'_'+str(ci)+'_'+str(pi),
                     coords,.00062,mats['stripe'],body,cyclic=True,sides=4)
        cursor+=advance+gap


def build_cabin(api, body, glass, mats):
    paint, trim, rubber = mats['paint'], mats['trim'], mats['rubber']
    # The rear roof edge reaches close to the rear axle, as on the three-door
    # production shell. The roof shoulder rolls into the side, not a flat lid.
    roof_rows = []
    # Extra samples towards the rail resolve its tight final roll without a
    # separate strip or a visible crease across the shoulder.
    roof_sections = [math.sin(PI*j/60) for j in range(-30,31)]
    for i in range(39):
        q = i/38
        x_edge = ROOF_FRONT_X - ROOF_LENGTH*q
        edge_z = roof_edge_z(x_edge)
        centre_z = 1.341 + .014*math.sin(PI*q)**2
        w = side_y(edge_z)
        row = []
        for u in roof_sections:
            y, z = u*w, roof_section_z(u,edge_z,centre_z)
            x = x_edge + .020*(1-u*u)*(1-2*q)
            row.append((x,y,z))
        roof_rows.append(row)
    roof = api.ribbon('double_curvature_roof', roof_rows, paint, body)
    mod = roof.modifiers.new('Roof steel return', 'SOLIDIFY')
    mod.thickness, mod.offset = .010, -1
    api.apply_modifier(roof, mod)

    door = round_loop([(.666,.910),(.111,1.264),(-.390,1.277),(-.425,.910)],
                      radius=(.018,.060,.030,.018),corner_steps=10)
    quarter = round_loop([(-.508,.910),(-.490,1.276),(-1.055,1.267),
                          (-1.073,.910)],
                         radius=(.025,.035,.090,.065),corner_steps=12)
    # Outline includes the rounded upper side rail and the wide triangular C
    # pillar. Both window contours are holes in this continuous steel sheet.
    outer = [(.770,.888)]
    outer += [(front_mapping(1,v)[0],front_mapping(1,v)[2])
              for v in [j/36 for j in range(37)]]
    outer += [(x,roof_edge_z(x)) for x in [ROOF_FRONT_X-ROOF_LENGTH*j/38 for j in range(1,39)]]
    outer += [(rear_mapping(1,v)[0],rear_mapping(1,v)[2])
              for v in [1-j/32 for j in range(1,33)]]
    outer += [(-1.720,HATCH_BOTTOM_Z-.008)]
    # Keep the lower edge eight millimetres inside the side skin as its rear
    # shoulder falls to the lamps; using a horizontal belt here fills the hatch.
    from carrosserie import belt_z
    outer += [(x,belt_z(x)-.008) for x in [-1.72+(2.49*j/64) for j in range(1,65)]]
    for side, label in [(1,'L'),(-1,'R')]:
        def mapping(x,z, side=side):
            return (x,side*side_y(z),z)
        sheet(api,'curved_cabin_sheet_'+label,outer,[door,quarter],mapping,
              paint,body,.011,2,(0,side,0))
        window(api,'glass_door_'+label,door,mapping,mats,body,glass,(0,side,0))
        window(api,'glass_quarter_'+label,quarter,mapping,mats,body,glass,(0,side,0))
        b_loop = round_loop([(-.429,.895),(-.394,1.302),(-.479,1.302),(-.508,.895)],
                            radius=.004,step=.030,corner_steps=3)
        sheet(api,'B_pillar_'+label,b_loop,[],
              lambda x,z: (x,side*(side_y(z)+.0035),z),
              mats['trim_edge'],body,.004,2,(0,side,0))
        api.tube('gutter_'+label,
                 [(x,side*(side_y(roof_edge_z(x))+.002),roof_edge_z(x)+.002)
                  for x in [ROOF_FRONT_X-.002-(ROOF_LENGTH-.003)*j/44 for j in range(45)]],
                 .0028,trim,body,sides=6)
        api.tube('window_sill_'+label,
                 [(x,side*(side_y(.901)+.002),.901)
                  for x in [.687-1.763*j/44 for j in range(45)]],
                 .0043,trim,body,sides=6)
        # Period inserts sit on the broad C-pillar. The fuel cap is part of the
        # right lower plaque, as on the original car.
        for name,txt,x,z,w in [('engine','1.9',-1.237,1.070,.120),
                               ('model','GTI',-1.294,.999,.158)]:
            _side_badge(api,body,mats,side,label,name,txt,x,z,w)

        # The three-door rear quarter window opens on two front hinge pins.
        # The clamp screws and rear over-centre latch are small real objects.
        for z in (1.026,1.216):
            x=-.510+.045*(z-.91)/.366
            api.box('quarter_hinge_body_'+label,(x,side*(side_y(z)-.004),z),
                    (.021,.013,.029),trim,body,.003,2)
            api.cylinder('quarter_hinge_cap_'+label,(x-.008,side*(side_y(z)+.003),z),
                         .0055,.0035,trim,body,vertices=20,edge=.0005)
            api.cylinder('quarter_hinge_fastener_'+label,(x-.008,side*(side_y(z)+.005),z),
                         .0017,.001,mats['steel'],body,vertices=10,edge=0)
        x,z=-1.006,1.003
        api.box('quarter_opening_latch_'+label,(x,side*(side_y(z)-.010),z),
                (.032,.015,.042),trim,body,.004,3)
        api.cylinder('quarter_latch_outer_button_'+label,(x,side*(side_y(z)+.002),z),
                     .0075,.003,trim,body,vertices=24,edge=.0007)
        if side == -1:
            x,z = -1.399,.999
            api.tube('fuel_filler_joint',
                     [(x+.042*math.cos(TAU*j/48),-(side_y(z+.042*math.sin(TAU*j/48))+.001),
                       z+.042*math.sin(TAU*j/48)) for j in range(48)],
                     .0013,mats['gap'],body,True,4)
            api.box('fuel_filler_badge_extension',(x,-(side_y(z)+.009),z),
                    (.069,.009,.034),trim,body,.012,4)
            api.cylinder('fuel_filler_lock',(x,-(side_y(z)+.016),z),.007,.003,
                         mats['badge'],body,vertices=20,edge=.0006)

    # Front frame, rear hatch and glass use the same curved parametrisation on
    # each surface: the seals cannot float above flat panels.
    surround = round_loop([(-1,0),(1,0),(1,1),(-1,1)],radius=.008,step=.045)
    windscreen = round_loop([(-.932,.054),(.932,.054),(.947,.925),(-.947,.925)],
                            radius=(.040,.040,.065,.065),step=.040,corner_steps=10)
    rear_screen = round_loop([(-.921,.130),(.921,.130),(.936,.932),(-.936,.932)],
                             radius=(.085,.085,.060,.060),step=.040,corner_steps=10)
    sheet(api,'curved_windscreen_surround',surround,[windscreen],front_mapping,
          paint,body,.010,2,(1,0,1))
    window(api,'glass_windscreen',windscreen,front_mapping,mats,body,glass,(1,0,1))
    sheet(api,'curved_tailgate_surround',surround,[rear_screen],rear_mapping,
          paint,body,.010,2,(-1,0,1))
    window(api,'glass_tailgate',rear_screen,rear_mapping,mats,body,glass,(-1,0,1))
    # The hatch is a distinct opening: a thin shut-line runs down each sloping
    # C-pillar and below the window, with visible metal around the seal.
    for side,label in ((1,'L'),(-1,'R')):
        points=[]
        for j in range(41):
            x,y,z=rear_mapping(side*.997,.015+.967*j/40)
            points.append((x-.0012,y,z+.0008))
        api.tube('tailgate_panel_gap_'+label,points,.00115,mats['gap'],body,sides=4)
    bottom=[]
    for j in range(49):
        x,y,z=rear_mapping(-.996+1.992*j/48,.007)
        bottom.append((x-.0012,y,z))
    api.tube('tailgate_lower_joint',bottom,.00115,mats['gap'],body,sides=4)

    # Cowl is a curved, thin inset along the lower windscreen edge.
    api.ribbon('scuttle',[[front_mapping(u,v) for u in [-.94+1.88*j/44 for j in range(45)]]
                         for v in [.012,.030,.045]],trim,body)
    for side in (-1,1):
        for i in range(14):
            u=side*(.17+i*.047)
            api.tube('cowl_vent',[front_mapping(u-.003,.018),front_mapping(u-.003,.037)],
                     .0018,mats['gap'],body,sides=4)

    # A slim moulded spoiler follows the transverse roof crown.
    spoiler_rows=[]
    for j in range(49):
        u=-.98+1.96*j/48
        x,y,z=rear_mapping(u,1)
        spoiler_rows.append([(x+.021,y,z-.004),(x+.018,y,z+.010),
                             (x-.024,y,z+.012),(x-.043,y,z+.004),
                             (x-.040,y,z-.008),(x+.021,y,z-.004)])
    api.ribbon('curved_roof_spoiler',spoiler_rows,trim,body)
    # Defroster filaments follow the actual glass curvature.
    for i in range(9):
        v=.215+i*.080
        pts=[]
        for j in range(31):
            x,y,z=rear_mapping(-.85+1.70*j/30,v)
            pts.append((x-.0012,y,z+.0015))
        api.tube('heated_rear_window_'+str(i),pts,.00055,mats['heater'],glass,sides=4)
    # Thin separate wipers lie on the glass, not above the bonnet.
    for label,u in [('L',.48),('R',-.36)]:
        def wp(uu,vv):
            x,y,z=front_mapping(uu,vv)
            return (x+.006,y,z+.006)
        base=wp(u,.065)
        api.cylinder('wiper_pivot_'+label,base,.010,.011,trim,body,axis='Z',vertices=20)
        api.tube('wiper_arm_'+label,[base,wp(u+.13,.19),wp(u+.26,.27)],.0031,trim,body)
        api.tube('wiper_blade_'+label,[wp(u-.02,.19),wp(u+.40,.27)],.0050,trim,body)
    def rp(u,v):
        x,y,z=rear_mapping(u,v)
        return (x-.007,y,z+.006)
    api.cylinder('rear_wiper_pivot',rp(.015,.085),.012,.012,trim,body,axis='X',vertices=20)
    api.tube('rear_wiper_arm',[rp(.015,.085),rp(-.13,.22),rp(-.33,.28)],.0031,trim,body)
    api.tube('rear_wiper_blade',[rp(-.035,.23),rp(-.52,.28)],.0050,trim,body)
    api.box('aerial_foot',(.070,0,1.350),(.058,.038,.013),trim,body,.008)
    api.tube('aerial',[(.070,0,1.355),(-.10,0,1.48),(-.32,0,1.60)],.0015,trim,body)


def build_underbody(api,body,mats):
    api.box('underbody',(-.03,0,.247),(2.99,1.27,.052),mats['underbody'],body,.025)
    api.box('engine_sump',(1.13,0,.225),(.42,.59,.105),mats['underbody'],body,.033)
    api.cylinder('rear_silencer',(-1.48,.45,.24),.078,.33,mats['steel'],body,
                 axis='X',vertices=32,edge=.006)
    api.tube('exhaust_pipe',[(-.50,.22,.205),(-1.1,.27,.20),(-1.52,.43,.20),(-1.785,.49,.225)],
             .026,mats['steel'],body,sides=12)
    api.cylinder('exhaust_tip',(-1.790,.49,.225),.033,.034,mats['metal'],body,
                 axis='X',vertices=32,edge=.001)
    api.cylinder('exhaust_dark_bore',(-1.808,.49,.225),.026,.001,mats['gap'],body,
                 axis='X',vertices=32,edge=0)
