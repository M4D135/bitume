"""205 GTI lower body: pressed steel surfaces and moulded arch extensions.

The shell is constructed directly as smooth meshes, in metres, +X forward,
+Y left, +Z up. No textures, reference photographs or external geometry are used.
The public section functions also define the interfaces of the glazing/fascias.
"""
from __future__ import annotations

import math

PI = math.pi
X_REAR, X_FRONT = -1.72, 1.77
AXLES = (-1.21, 1.21)
HUB_Z = .2875
FRONT_NOSE_DROP = .065
REAR_TAIL_DROP = .070
MOULDING_DROP = .070
SHOULDER_DEPTH = .105


def _clamp(v, a=0., b=1.):
    return max(a, min(b, v))


def _smooth(v):
    v=_clamp(v)
    return v*v*(3-2*v)


def _table(points):
    """Shape-preserving cubic Hermite interpolation, with quiet end tangents."""
    p = tuple(points)
    slopes = [(b[1]-a[1])/(b[0]-a[0]) for a, b in zip(p, p[1:])]
    m = [0.]
    for i in range(1, len(p)-1):
        a, b = slopes[i-1], slopes[i]
        if a*b <= 0:
            m.append(0.)
        else:
            h0, h1 = p[i][0]-p[i-1][0], p[i+1][0]-p[i][0]
            w0, w1 = 2*h1+h0, h1+2*h0
            m.append((w0+w1)/(w0/a+w1/b))
    m.append(0.)
    return p, m


def _curve(x, tab):
    p, slopes = tab
    if x <= p[0][0]:
        return p[0][1]
    if x >= p[-1][0]:
        return p[-1][1]
    for i, ((xa, ya), (xb, yb)) in enumerate(zip(p, p[1:])):
        if xa <= x <= xb:
            h = xb-xa
            t = (x-xa)/h
            return ((2*t**3-3*t*t+1)*ya + (t**3-2*t*t+t)*h*slopes[i]
                    + (-2*t**3+3*t*t)*yb + (t**3-t*t)*h*slopes[i+1])
    raise ValueError(x)


def nose_drop(x):
    """Lower the bonnet towards its nose while keeping the cowl untouched."""
    return FRONT_NOSE_DROP*_smooth((x-.73)/.999)


def tail_drop(x):
    """The rear shoulder descends towards the low lamp rail of the hatch."""
    return REAR_TAIL_DROP*_smooth((-x-1.38)/.34)


_BELT = _table([(x,z-nose_drop(x)-tail_drop(x)) for x,z in
               [(-1.72,.825),(-1.59,.854),(-1.48,.881),(-1.38,.894),
                (-.96,.896),(-.40,.896),
                (.30,.896),(.73,.896),(1.02,.876),(1.32,.856),
                (1.60,.846),(1.729,.843)]])
_WIDTH = _table([(-1.72,.747),(-1.59,.751),(-1.30,.756),(-.93,.754),
                 (-.45,.751),(.25,.752),(.73,.754),(1.17,.757),
                 (1.48,.753),(1.66,.746),(1.77,.744)])
_TOP_WIDTH = _table([(-1.72,.720),(-1.48,.722),(-1.02,.722),(-.5,.718),
                     (.30,.718),(.73,.718),(1.12,.722),(1.55,.720),
                     (1.77,.720)])
_BELLY = _table([(0.,-.038),(.07,-.022),(.25,-.008),(.46,.003),
                 (.70,.010),(1.,.005)])


def belt_z(x):
    """Top of the painted side panel, including the rounded front fender nose."""
    if x >= X_FRONT:
        return .815-FRONT_NOSE_DROP
    if x > 1.729:
        t = _clamp((x-1.729)/.041)
        return .815-FRONT_NOSE_DROP + .028*math.sqrt(max(0., 1-t*t))
    return _curve(x, _BELT)


def width_at(x, z):
    """Positive outside Y of the side skin at (X,Z), excluding GTI mouldings.

    The upper 105 mm are an elliptical shoulder. Its horizontal tangent at the
    belt is shared by the bonnet/cowl; the door is gently convex and tucks in
    below the rub strip instead of being a vertical slab.
    """
    top, base = belt_z(x), _curve(x, _WIDTH)
    shoulder_z = top-SHOULDER_DEPTH
    yt = _curve(x, _TOP_WIDTH)
    if z >= top-1.e-12:
        return yt
    if z >= shoulder_z:
        q = _clamp((z-shoulder_z)/SHOULDER_DEPTH)
        return yt + (base+.005-yt)*math.sqrt(max(0., 1-q*q))
    h = _clamp((z-.235)/(shoulder_z-.235))
    return base + _curve(h, _BELLY)


def side_normal(x, z, side):
    """Normal of the continuous pressing, independent of the wheel-cut mesh.

    Rows climb around the wheel openings and are unevenly spaced in X. Averaged
    polygon normals made that tessellation read as dents in the door/quarter
    highlights. Differentiate the actual skin instead; no vertex is displaced.
    At the top of the elliptical shoulder, use its horizontal limiting normal.
    """
    step = 1e-5
    if z >= belt_z(x)-1e-7:
        slope = (belt_z(x+step)-belt_z(x-step))/(2*step)
        normal = (-slope, 0., 1.)
    else:
        dx = (width_at(x+step,z)-width_at(x-step,z))/(2*step)
        dz = (width_at(x,z+step)-width_at(x,z-step))/(2*step)
        normal = (-dx, side, -dz)
    length = math.sqrt(sum(value*value for value in normal))
    return tuple(value/length for value in normal)


def arch_bottom(x):
    """Upper edge of each actual wheel opening; the shell never spans a tire."""
    for c in AXLES:
        dx = abs(x-c)
        if dx <= .334:
            return HUB_Z+.347*math.sqrt(max(0., 1-(dx/.334)**2))
        if dx < .337:
            return .235 + (.2875-.235)*(1-(dx-.334)/.003)
    return .235


def _skin_bottom(x):
    """Leave the lower rounded corners to the wraparound bumper/valance skin."""
    low=arch_bottom(x)
    if x > 1.55:
        if x < 1.568:
            low=max(low,.235+(.280-MOULDING_DROP)*_smooth((x-1.55)/.018))
        else:
            low=max(low,.515-MOULDING_DROP+.110*_smooth((x-1.568)/.202))
    elif x < -1.55:
        if x > -1.568:
            low=max(low,.235+(.368-MOULDING_DROP)*_smooth((-x-1.55)/.018))
        else:
            # The rear bumper wraps above Z .610. Stop the hidden wing skin
            # underneath that top edge, so it cannot poke through the black
            # moulding when its lateral return narrows around the corner.
            low=max(low,.603-MOULDING_DROP)
    return low


def _ribbon(api, name, rings, mat, parent, reverse=False, smooth=True):
    n = len(rings[0])
    verts = [p for ring in rings for p in ring]
    faces = [(i*n+j, i*n+j+1, (i+1)*n+j+1, (i+1)*n+j)
             for i in range(len(rings)-1) for j in range(n-1)]
    if reverse:
        faces = [f[::-1] for f in faces]
    return api.mesh(name, verts, faces, mat, parent, smooth)


def _path(points, subdivisions=7):
    """Catmull–Rom path with duplicated end knots, for pressed shut-lines."""
    out = []
    p = [points[0]]+list(points)+[points[-1]]
    for i in range(1, len(p)-2):
        a, b, c, d = p[i-1:i+3]
        for j in range(subdivisions):
            t = j/subdivisions
            out.append(tuple(.5*((2*b[k])+(-a[k]+c[k])*t
                         +(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t
                         +(-a[k]+3*b[k]-3*c[k]+d[k])*t*t*t)
                         for k in range(len(b))))
    out.append(points[-1])
    return out


# One sampled contour defines both the steel shut-line and the separate trim
# pieces. Reference 09 (Bny's rear three-quarter) shows the black moulding and
# red insert interrupted at the same door edges, not a single continuous strip.
DOOR_PANEL_GAP = .0032
DOOR_SHUTLINE = tuple(_path([
    (.729,.895),(.755,.856),(.789,.764),(.811,.655),(.806,.439),
    (.769,.317),(.715,.279),(.20,.276),(-.366,.276),
    (-.454,.299),(-.485,.381),(-.492,.620),(-.487,.895),
],6))


def _door_edges_at(z):
    """Rear/front X intersections with the very same rendered door contour."""
    hits=[]
    for a,b in zip(DOOR_SHUTLINE,DOOR_SHUTLINE[1:]):
        if min(a[1],b[1]) <= z < max(a[1],b[1]):
            t=(z-a[1])/(b[1]-a[1])
            hits.append(a[0]+t*(b[0]-a[0]))
    if len(hits)!=2:
        raise ValueError('Door moulding height must cross both door edges')
    return min(hits),max(hits)


def _strip(api, name, points, width, mat, body, side, offset=.0017):
    """A nearly flush inset line on the skin, not a projecting round rod."""
    rings = []
    for i, (x, z) in enumerate(points):
        p0, p1 = points[max(0, i-1)], points[min(len(points)-1, i+1)]
        dx, dz = p1[0]-p0[0], p1[1]-p0[1]
        norm = max(1.e-9, math.hypot(dx,dz))
        ox, oz = -dz/norm*width/2, dx/norm*width/2
        rings.append([(xx, side*(width_at(xx,zz)+offset), zz)
                      for xx,zz in [(x-ox,z-oz),(x+ox,z+oz)]])
    return _ribbon(api,name,rings,mat,body,reverse=side<0)


def _arch(api, body, mats, side, label, c, axle):
    # Broad, nearly flat moulded face with narrow rolled edges and a returned lip.
    # The factory extension is a flat injection-moulded band, not a round
    # fender flare. Keep a 30 mm planar face, then two much narrower edge rolls.
    # Its peak remains exactly half the nominal 1.589 m GTI body envelope.
    profile = [(-.009,.742), (0.,.777), (.002,.790), (.006,.7945),
               (.036,.7945), (.040,.793), (.044,.7835), (.047,None)]
    rings, returned, well = [], [], []
    steps = 64
    for i in range(steps+1):
        a = -.145+(PI+.290)*i/steps
        ca, sa = math.cos(a), math.sin(a)
        row=[]
        for radial, y in profile:
            x, z = c+(.334+radial)*ca, HUB_Z+(.347+radial)*sa
            if y is None:
                y = width_at(x,z)+.0015
            row.append((x,side*y,z))
        rings.append(row)
        x,z=c+.334*ca,HUB_Z+.347*sa
        returned.append([(x,side*y,z) for y in (width_at(x,z)-.004,.735,.704)])
        well.append([(c+.328*ca,side*y,HUB_Z+.341*sa) for y in (.50,.615,.736)])
    extension=_ribbon(api,'arch_'+axle+'_'+label,rings,mats['trim'],body,reverse=side<0)
    # All polygons in the broad face share the same Y plane. A deliberately
    # split normal at its two moulded edges preserves that flatness in glTF.
    for face in extension.data.polygons:
        if face.index % (len(profile)-1) == 3:
            face.use_smooth=False
    _ribbon(api,'body_arch_return_'+axle+'_'+label,returned,mats['paint'],body,reverse=side<0)
    _ribbon(api,'arch_inner_tub_'+axle+'_'+label,well,mats['rubber'],body,reverse=side>0)
    wall=[(c,side*.50,.238)]+[(c+.328*math.cos(PI*i/48),side*.50,
          HUB_Z+.341*math.sin(PI*i/48)) for i in range(49)]
    api.panel('arch_inner_wall_'+axle+'_'+label,wall,mats['rubber'],body,.004,0)
    # Close the two small moulded cut ends, outside the wheel opening.
    for k,ring in enumerate((rings[0],rings[-1])):
        api.panel('arch_end_'+axle+'_'+label+str(k),ring,mats['trim'],body,.002,0)


def _rubstrip(api, body, mats, side, label):
    # The trim meets the arches at their intersections with the belt moulding.
    # Profile is intentionally flat across its broad face, with 3 mm edge rolls.
    section=[(.515,.001),(.519,.007),(.525,.012),(.543,.014),
             (.572,.014),(.583,.0135),(.589,.0135),(.603,.011),(.608,.004)]
    def endpoints(k, z, part=0):
        dx=.380*math.sqrt(max(0.,1-((z-HUB_Z)/.393)**2))
        # Six millimetres of overlap disappear under each profiled arch edge.
        a,b=[(-1.610,-1.21-dx+.006),
             (-1.21+dx-.006,1.21-dx+.006),
             (1.21+dx-.006,1.610)][k]
        if k==1:
            rear,front=_door_edges_at(z)
            half_gap=DOOR_PANEL_GAP/2
            return [(a,rear-half_gap),(rear+half_gap,front-half_gap),
                    (front+half_gap,b)][part]
        return a,b
    def point(k, t, z, d, part=0):
        z-=MOULDING_DROP
        endblend=0.
        if k==0:
            endblend=1-_smooth(t/.25)
            z-=.012*endblend
        elif k==2:
            endblend=1-_smooth((1-t)/.25)
            z-=.008*endblend
        a,b=endpoints(k,z,part)
        x=a+(b-a)*t
        d*=1-.7*endblend
        return (x,side*(width_at(x,z)+d),z)
    for k,part in ((0,0),(1,0),(1,1),(1,2),(2,0)):
        rings, red, bottom = [], [], []
        suffix=label+str(k)
        if k==1:
            suffix+='_'+('quarter','door','front_wing')[part]
            a,b=endpoints(k,.5615-MOULDING_DROP,part)
            count=max(3,math.ceil((b-a)/.04)+1)
        else:
            count=13
        for i in range(count):
            t=i/(count-1)
            rings.append([point(k,t,z,d,part) for z,d in section])
            red.append([point(k,t,z,.0151,part) for z in (.579,.591)])
            bottom.append([point(k,t,z,.0144,part) for z in (.535,.537)])
        _ribbon(api,'body_rubstrip_'+suffix,rings,mats['trim'],body,reverse=side<0)
        _ribbon(api,'body_red_inlay_'+suffix,red,mats['stripe'],body,reverse=side<0)
        _ribbon(api,'body_rubstrip_lower_ridge_'+suffix,bottom,mats['trim_edge'],body,reverse=side<0)
        # Close every end against the steel; arch edges hide the outer cuts.
        for end, ring in enumerate((rings[0],rings[-1])):
            if k==1:
                # The exposed door ends follow its curved shut-line down to
                # the steel. Quads keep the non-planar cut clean, without a
                # solidify thickness protruding into the 3.2 mm joint.
                cap=[[point(k,end,z,0,part),point(k,end,z,d,part)]
                     for z,d in section]
                _ribbon(api,'body_rubstrip_end_'+suffix+str(end),cap,
                        mats['trim'],body,reverse=(side>0)!=bool(end),smooth=False)
            else:
                cap=ring+[point(k,end,z,0) for z in (.608,.515)]
                api.panel('body_rubstrip_end_'+suffix+str(end),cap,mats['trim'],body,.001,0)


def _rear_corner(api, body, mats, side, label):
    """Roll the upper rear wing into the narrower lower tailgate edge.

    The shoulder descends into the lamp tops, as on the real hatchback. The
    short return joins the lamp fascia to the lower hatch corner; it must not
    continue to the side-window belt height and recreate the old fastback wedge.
    """
    rings=[]
    for i in range(17):
        z=.798-REAR_TAIL_DROP+(.825-.798)*i/16
        xs,ys=X_REAR,width_at(X_REAR,z)
        xh,yh=-1.7295+.0015*i/16,.718
        dx,dy=xs-xh,ys-yh
        controls=[(xs,ys),(xs-.55*dx,ys),(xh,yh+.55*dy),(xh,yh)]
        row=[]
        for j in range(9):
            t=j/8;u=1-t
            weights=(u**3,3*u*u*t,3*u*t*t,t**3)
            x=sum(w*p[0] for w,p in zip(weights,controls))
            y=sum(w*p[1] for w,p in zip(weights,controls))
            row.append((x,side*y,z))
        rings.append(row)
    _ribbon(api,'body_rear_shoulder_corner_'+label,rings,mats['paint'],body,reverse=side<0)


def _bonnet(api, body, mats):
    # The nose rolls down as an elliptical pressing. Its leading boundary is
    # curved in plan; the corners sit 65 mm behind the centre of the nose.
    across=[-1+j/20 for j in range(41)]
    rings=[]
    long_steps=34
    def crown(v):
        return .025+.008*math.sin(PI*v)-.001*v
    def pressing(v,t):
        # The real bonnet has two shallow pressed shoulders, blended into the
        # broad crown rather than the perfectly flat slab of the old outline.
        return .0045*math.sin(PI*v)**2*math.exp(-((abs(t)-.63)/.060)**2)
    for i in range(long_steps+1):
        v=i/long_steps
        xe=.73+.999*v
        w=_curve(xe,_TOP_WIDTH)
        ring=[]
        for t in across:
            x=xe+.065*(1-abs(t)**6)*v*v
            z=belt_z(xe)+crown(v)*(1-t*t)**2+pressing(v,t)
            ring.append((x,w*t,z))
        rings.append(ring)
    for i in range(1,9):
        theta=(PI/2)*i/8
        ring=[]
        for t in across:
            x=1.729+.041*math.sin(theta)+.065*(1-abs(t)**6)
            z=.815-FRONT_NOSE_DROP+(.028+crown(1)*(1-t*t)**2)*math.cos(theta)
            ring.append((x,.720*t,z))
        rings.append(ring)
    ob=_ribbon(api,'bonnet_pressing',rings,mats['paint'],body,reverse=True)
    sol=ob.modifiers.new('Bonnet steel return','SOLIDIFY')
    sol.thickness=.008;sol.offset=-1
    api.apply_modifier(ob,sol)
    # Thin panel gaps sit inside the crown, between bonnet and wing tops.
    for side,label in [(1,'L'),(-1,'R')]:
        seam=[]
        t=side*.866
        for i in range(long_steps+1):
            v=i/long_steps;xe=.73+.999*v;w=_curve(xe,_TOP_WIDTH)
            seam.append((xe+.065*(1-abs(t)**6)*v*v,w*t,
                         belt_z(xe)+crown(v)*(1-t*t)**2+pressing(v,t)+.0011))
        for i in range(1,9):
            th=(PI/2)*i/8
            seam.append((1.729+.041*math.sin(th)+.065*(1-abs(t)**6),
                         .720*t,.815-FRONT_NOSE_DROP+(.028+crown(1)*(1-t*t)**2)*math.cos(th)+.0011))
        api.tube('bonnet_panel_gap_'+label,seam,.00135,mats['gap'],body,sides=4)
    rear=[]
    for i in range(33):
        t=-1+2*i/32
        rear.append((.730,.718*t,.896+.025*(1-t*t)**2+.0011))
    api.tube('bonnet_cowl_gap',rear,.00145,mats['gap'],body,sides=4)


def build_shell(api, body, mats):
    """Create the lower painted shell and trim; everything is parented to body."""
    xs=set(X_REAR+(X_FRONT-X_REAR)*i/108 for i in range(109))
    xs.update([.73,1.729,1.77,1.55,1.559,1.568,-1.55,-1.559,-1.568,
               -1.59,-1.48,-1.38])
    xs.update(1.729+.041*math.sin(PI/2*i/8) for i in range(9))
    for c in AXLES:
        xs.update(c+.334*math.cos(PI*i/36) for i in range(37))
        xs.update((c-.337,c+.337))
    xs=sorted(set(round(x,9) for x in xs))
    for side,label in [(1,'L'),(-1,'R')]:
        rings=[]
        for x in xs:
            low, shoulder = _skin_bottom(x),belt_z(x)-SHOULDER_DEPTH
            zs=[low+(shoulder-low)*t for t in (0.,.08,.20,.36,.53,.70,.86,1.)]
            zs.extend(shoulder+SHOULDER_DEPTH*math.sin(PI/2*i/8) for i in range(1,9))
            rings.append([(x,side*width_at(x,z),z) for z in zs])
        skin=_ribbon(api,'body_continuous_side_'+label,rings,mats['paint'],body,reverse=side<0)
        skin.data.normals_split_custom_set_from_vertices(
            [side_normal(x,z,side) for ring in rings for x,y,z in ring])
        # Fold the painted sill back inward. The broad roll is part of the shell.
        sill=[]
        for i in range(45):
            x=-.876+1.752*i/44
            w=width_at(x,.235)
            sill.append([(x,side*y,z) for y,z in [(w+.001,.262),(w+.003,.245),
                         (w-.001,.233),(w-.012,.223),(w-.038,.221),(w-.050,.230)]])
        _ribbon(api,'body_sill_return_'+label,sill,mats['paint'],body,reverse=side>0)
        for c,axle in [(1.21,'front'),(-1.21,'rear')]:
            _arch(api,body,mats,side,label,c,axle)
        _rubstrip(api,body,mats,side,label)
        _rear_corner(api,body,mats,side,label)

        # Three-door shell: corrected short door and B-pillar at X≈−.44 m.
        _strip(api,'body_door_shutline_'+label,DOOR_SHUTLINE,DOOR_PANEL_GAP,
               mats['gap'],body,side)
        _strip(api,'body_sill_seam_'+label,[(-.85+i*1.70/40,.262) for i in range(41)],
               .0018,mats['gap'],body,side)
        # Door furniture follows the actual convex skin instead of floating flat.
        hx,hz=-.370,.809
        hy=width_at(hx,hz)
        api.box('body_handle_recess_'+label,(hx,side*(hy+.004),hz),
                (.147,.009,.047),mats['gap'],body,.009,4)
        api.box('body_door_handle_'+label,(hx+.003,side*(hy+.012),hz+.002),
                (.124,.022,.028),mats['trim'],body,.008,4)
        api.cylinder('body_door_lock_'+label,(hx-.025,side*(width_at(hx-.025,hz-.047)+.006),hz-.047),
                     .007,.006,mats['metal'],body,vertices=20)
        ix=.939
        iz=belt_z(ix)-.141
        iy=width_at(ix,iz)
        api.box('body_indicator_bezel_'+label,(ix,side*(iy+.004),iz),
                (.066,.010,.026),mats['trim'],body,.008,4)
        api.box('body_indicator_lens_'+label,(ix,side*(iy+.010),iz),
                (.053,.006,.018),mats['amber'],body,.006,4)
    _bonnet(api,body,mats)
