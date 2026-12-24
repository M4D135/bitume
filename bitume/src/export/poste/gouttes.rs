//! Pluie fine déposée : perles et coulures sur les surfaces du poste.
use crate::export::outils::*;
use ferro::Random;
use std::collections::HashMap;
use std::sync::LazyLock;

const BUDGET: f64 = 14000.;
const FOCALE: f64 = 1314.;
const CELLULE: f64 = 0.045;
const TAU: f64 = 2. * PI;
const SOLEIL: V = [0.35, 0.78, 0.52];

#[derive(Clone, Debug, Default)]
pub struct Surface {
    pub nom: Option<String>,
    pub groupe: Option<String>,
    pub tri: Vec<Triangle>,
}
#[derive(Clone, Debug, Default)]
pub struct Options {
    pub surfaces: Vec<Surface>,
    pub graine: Option<f64>,
    pub oeil: Option<V>,
    pub echelle: Option<f64>,
    pub densite: Option<f64>,
    pub budget: Option<f64>,
    pub visibles: bool,
    pub niveau: Option<f64>,
}
#[derive(Clone, Debug)]
pub struct Piece {
    pub nom: String,
    pub triangles: Vec<Triangle>,
    pub mat: f64,
    pub couleur: V,
    pub groupe: Option<String>,
    pub support: Option<usize>,
}
fn fini3(p: V) -> bool {
    p.iter().all(|v| v.is_finite())
}
fn sub(a: V, b: V) -> V {
    sous(a, b)
}
fn dot(a: V, b: V) -> f64 {
    scal(a, b)
}
fn unite(a: V) -> V {
    unite_repli(a, [0., 1., 0.])
}
fn unite_repli(a: V, repli: V) -> V {
    let l = hypot3(a[0], a[1], a[2]);
    if l > 1e-12 && l.is_finite() {
        a.map(|v| v / l)
    } else {
        repli
    }
}
fn decale(p: V, n: V, d: f64) -> V {
    plus(p, fois(n, d))
}
fn int32(v: f64) -> i32 {
    if !v.is_finite() {
        return 0;
    }
    let m = v.trunc().rem_euclid(4294967296.) as u32;
    m as i32
}
fn imul(a: i32, b: i32) -> i32 {
    a.wrapping_mul(b)
}
fn cle(x: f64, y: f64, z: f64) -> i32 {
    imul(int32(x), 73856093) ^ imul(int32(y), 19349663) ^ imul(int32(z), 83492791)
}
static CERCLES: LazyLock<HashMap<usize, Vec<[f64; 2]>>> = LazyLock::new(|| {
    let mut m = HashMap::new();
    for compte in [3usize, 4, 6, 8] {
        m.insert(
            compte,
            (0..compte)
                .map(|j| {
                    let q = j as f64 * TAU / compte as f64;
                    [cos(q), sin(q)]
                })
                .collect(),
        );
    }
    m
});
fn graine_uint32(graine: Option<f64>) -> u32 {
    match graine {
        Some(g) if g.is_finite() => g.trunc().rem_euclid(4294967296.) as u32,
        _ => 1,
    }
}
fn profil(surface: &Surface) -> (f64, bool) {
    let nom = surface.nom.as_deref().unwrap_or("").to_lowercase();
    if ["pneu", "gomme", "caoutchouc", "slick", "roulement"]
        .iter()
        .any(|m| nom.contains(m))
    {
        (0.28, false)
    } else if [
        "chrome", "metal", "métal", "jante", "visserie", "retro", "rétro", "jonc", "tube",
    ]
    .iter()
    .any(|m| nom.contains(m))
    {
        (0.18, false)
    } else if ["capot", "coque", "flanc", "carros", "ponton"]
        .iter()
        .any(|m| nom.contains(m))
    {
        (1.15, true)
    } else {
        (0.9, true)
    }
}
fn tangente(n: V, direction: V) -> V {
    let d = dot(n, direction);
    let t = std::array::from_fn(|i| direction[i] - d * n[i]);
    if hypot3(t[0], t[1], t[2]) > 1e-8 {
        unite(t)
    } else {
        unite(croix(
            n,
            if n[2].abs() < 0.9 {
                [0., 0., 1.]
            } else {
                [1., 0., 0.]
            },
        ))
    }
}
struct AnneauPerle {
    debut: usize,
    compte: usize,
}
fn perle(p: V, n: V, rayon: f64, detail: usize, angle: f64, etroit: f64) -> Vec<Triangle> {
    let t0 = tangente(n, [-1., 0., 0.]);
    let s0 = croix(n, t0);
    let (ca, sa) = (cos(angle), sin(angle));
    let t = std::array::from_fn(|i| t0[i] * ca + s0[i] * sa);
    let s = croix(n, t);
    let (a, b, h) = (rayon, rayon * etroit, 0.35 * rayon);
    let mut points: Vec<V> = Vec::new();
    let mut normales: Vec<V> = Vec::new();
    let mut tri: Vec<Triangle> = Vec::new();
    #[allow(clippy::too_many_arguments)]
    fn sommet(
        points: &mut Vec<V>,
        normales: &mut Vec<V>,
        p: V,
        t: V,
        s: V,
        n: V,
        a: f64,
        b: f64,
        h: f64,
        u: f64,
        v: f64,
    ) -> usize {
        let z = h * max(0., 1. - u * u - v * v);
        points.push(std::array::from_fn(|i| {
            p[i] + t[i] * a * u + s[i] * b * v + n[i] * z
        }));
        normales.push(unite(std::array::from_fn(|i| {
            n[i] + t[i] * 2. * h * u / a + s[i] * 2. * h * v / b
        })));
        points.len() - 1
    }
    #[allow(clippy::too_many_arguments)]
    fn anneau(
        points: &mut Vec<V>,
        normales: &mut Vec<V>,
        p: V,
        t: V,
        s: V,
        n: V,
        a: f64,
        b: f64,
        h: f64,
        compte: usize,
        r: f64,
    ) -> AnneauPerle {
        let debut = points.len();
        for c in &CERCLES[&compte] {
            sommet(points, normales, p, t, s, n, a, b, h, r * c[0], r * c[1]);
        }
        AnneauPerle { debut, compte }
    }
    fn face(tri: &mut Vec<Triangle>, points: &[V], normales: &[V], a: usize, b: usize, c: usize) {
        tri.push([
            points[a],
            points[b],
            points[c],
            normales[a],
            normales[b],
            normales[c],
        ]);
    }
    fn relier(
        tri: &mut Vec<Triangle>,
        points: &[V],
        normales: &[V],
        exterieur: &AnneauPerle,
        interieur: &AnneauPerle,
    ) {
        let m = interieur.compte;
        let (o, q) = (exterieur.debut, interieur.debut);
        for j in 0..m {
            let k = (j + 1) % m;
            if exterieur.compte == m {
                face(tri, points, normales, q + j, o + j, o + k);
                face(tri, points, normales, q + j, o + k, q + k);
            } else {
                let a0 = o + 2 * j;
                let a1 = a0 + 1;
                let a2 = o + (2 * j + 2) % (2 * m);
                face(tri, points, normales, q + j, a0, a1);
                face(tri, points, normales, q + j, a1, q + k);
                face(tri, points, normales, q + k, a1, a2);
            }
        }
    }
    let mut coeur = anneau(
        &mut points,
        &mut normales,
        p,
        t,
        s,
        n,
        a,
        b,
        h,
        if detail == 32 { 8 } else { 6 },
        1.,
    );
    if detail > 6 {
        let milieu = anneau(
            &mut points,
            &mut normales,
            p,
            t,
            s,
            n,
            a,
            b,
            h,
            if detail == 32 { 8 } else { 3 },
            if detail == 32 { 0.64 } else { 0.48 },
        );
        relier(&mut tri, &points, &normales, &coeur, &milieu);
        coeur = milieu;
        if detail == 32 {
            let haut = anneau(&mut points, &mut normales, p, t, s, n, a, b, h, 4, 0.28);
            relier(&mut tri, &points, &normales, &coeur, &haut);
            coeur = haut;
        }
    }
    let pole = sommet(&mut points, &mut normales, p, t, s, n, a, b, h, 0., 0.);
    for j in 0..coeur.compte {
        face(
            &mut tri,
            &points,
            &normales,
            pole,
            coeur.debut + j,
            coeur.debut + (j + 1) % coeur.compte,
        );
    }
    tri
}
#[derive(Clone)]
struct Candidat {
    t: Triangle,
    ns: [V; 3],
    face: V,
    pr: (f64, bool),
    si: usize,
    u: V,
    v: V,
    uu: f64,
    uv: f64,
    vv: f64,
    det: f64,
    fin: f64,
}
fn sur_surface(p: V, n: V, supports: &[usize], candidats: &[Candidat]) -> Option<(V, V)> {
    let mut meilleur = 0.008;
    let mut resultat: Option<(V, V)> = None;
    for &si in supports {
        let s = &candidats[si];
        let den = dot(n, s.face);
        if den < 0.35 {
            continue;
        }
        let d = dot(sub(s.t[0], p), s.face) / den;
        if d.abs() > meilleur {
            continue;
        }
        let q = decale(p, n, d);
        let w = sub(q, s.t[0]);
        let (wu, wv) = (dot(w, s.u), dot(w, s.v));
        let b = (s.vv * wu - s.uv * wv) / s.det;
        let c = (s.uu * wv - s.uv * wu) / s.det;
        if b < -1e-8 || c < -1e-8 || b + c > 1. + 1e-8 {
            continue;
        }
        let normale = unite_repli(
            std::array::from_fn(|i| s.ns[0][i] * (1. - b - c) + s.ns[1][i] * b + s.ns[2][i] * c),
            n,
        );
        meilleur = d.abs();
        resultat = Some((q, normale));
    }
    resultat
}
fn coulure(
    p: V,
    n: V,
    rayon: f64,
    longueur: f64,
    supports: &[usize],
    candidats: &[Candidat],
) -> Option<Vec<Triangle>> {
    let t = tangente(n, [-1., -0.45, 0.]);
    let s = croix(n, t);
    let mut points: Vec<V> = Vec::new();
    let mut faces: Vec<[usize; 3]> = Vec::new();
    let sommet = |u: f64, v: f64, points: &mut Vec<V>| -> bool {
        let enveloppe = max(0., 4. * u * (1. - u)).sqrt();
        let largeur =
            rayon * enveloppe * (0.73 + 0.24 * cos(6. * PI * u + 0.3)) * (0.88 + 0.12 * u);
        let base = std::array::from_fn(|i| p[i] + t[i] * (u - 0.5) * longueur + s[i] * largeur * v);
        match sur_surface(base, n, supports, candidats) {
            Some(pose) => {
                points.push(decale(pose.0, pose.1, 0.35 * largeur * (1. - v * v)));
                true
            }
            None => false,
        }
    };
    if !sommet(0., 0., &mut points) {
        return None;
    }
    for u in [0.06, 0.16, 0.28, 0.40, 0.53, 0.66, 0.80, 0.92] {
        for v in [-1., 0., 1.] {
            if !sommet(u, v, &mut points) {
                return None;
            }
        }
    }
    if !sommet(1., 0., &mut points) {
        return None;
    }
    faces.push([0, 1, 2]);
    faces.push([0, 2, 3]);
    for i in 0..7 {
        let a = 1 + i * 3;
        let b = a + 3;
        for j in 0..2 {
            faces.push([a + j, b + j, b + j + 1]);
            faces.push([a + j, b + j + 1, a + j + 1]);
        }
    }
    faces.push([22, 25, 23]);
    faces.push([23, 25, 24]);
    let mut ns: Vec<V> = points.iter().map(|_| [0.; 3]).collect();
    for [a, b, c] in faces.iter().copied() {
        let normale = croix(sub(points[b], points[a]), sub(points[c], points[a]));
        for i in [a, b, c] {
            for j in 0..3 {
                ns[i][j] += normale[j];
            }
        }
    }
    let normales: Vec<V> = ns.iter().map(|&v| unite_repli(v, n)).collect();
    Some(
        faces
            .into_iter()
            .map(|[a, b, c]| {
                [
                    points[a],
                    points[b],
                    points[c],
                    normales[a],
                    normales[b],
                    normales[c],
                ]
            })
            .collect(),
    )
}
fn eclat(tri: &[Triangle], p: V, n: V, rayon: f64, longueur: f64, oeil: V) -> Vec<Triangle> {
    if dot(n, SOLEIL) <= 0.04 {
        return Vec::new();
    }
    let vue = unite(sub(oeil, p));
    let demi = std::array::from_fn(|i| SOLEIL[i] + vue[i]);
    let mut t = tangente(n, demi);
    if dot(t, SOLEIL) < 0. {
        t = tangente(n, SOLEIL);
    }
    let s = croix(n, t);
    let courant = tangente(n, [-1., -0.45, 0.]);
    let centre = decale(decale(p, t, rayon * 0.32), courant, longueur * 0.27);
    let dessus = |q: V, tri: &[Triangle]| -> Option<(V, V)> {
        let x = dot(sub(q, p), t);
        let y = dot(sub(q, p), s);
        for f in tri {
            let uv: [[f64; 2]; 3] =
                std::array::from_fn(|i| [dot(sub(f[i], p), t), dot(sub(f[i], p), s)]);
            let (ax, ay) = (uv[1][0] - uv[0][0], uv[1][1] - uv[0][1]);
            let (bx, by) = (uv[2][0] - uv[0][0], uv[2][1] - uv[0][1]);
            let det = ax * by - ay * bx;
            if det.abs() < 1e-20 {
                continue;
            }
            let b = ((x - uv[0][0]) * by - (y - uv[0][1]) * bx) / det;
            let c = (ax * (y - uv[0][1]) - ay * (x - uv[0][0])) / det;
            if b < -1e-8 || c < -1e-8 || b + c > 1. + 1e-8 {
                continue;
            }
            let nn = unite_repli(
                std::array::from_fn(|i| f[3][i] * (1. - b - c) + f[4][i] * b + f[5][i] * c),
                n,
            );
            let pp = std::array::from_fn(|k| f[0][k] * (1. - b - c) + f[1][k] * b + f[2][k] * c);
            return Some((decale(pp, nn, 0.000006), nn));
        }
        None
    };
    let points: Vec<Option<(V, V)>> = [
        decale(centre, t, rayon * 0.23),
        decale(centre, s, rayon * 0.19),
        decale(centre, t, -rayon * 0.23),
        decale(centre, s, -rayon * 0.19),
    ]
    .iter()
    .map(|&q| dessus(q, tri))
    .collect();
    if points.iter().any(|p| p.is_none()) {
        return Vec::new();
    }
    let points: Vec<(V, V)> = points.into_iter().map(|p| p.unwrap()).collect();
    [[0usize, 1, 2], [0, 2, 3]]
        .into_iter()
        .map(|ids| {
            [
                points[ids[0]].0,
                points[ids[1]].0,
                points[ids[2]].0,
                points[ids[0]].1,
                points[ids[1]].1,
                points[ids[2]].1,
            ]
        })
        .collect()
}
#[derive(Clone)]
struct Pose {
    a: V,
    b: V,
    r: f64,
    suivant: Option<usize>,
}
fn distance2(a: &Pose, b: &Pose) -> f64 {
    let u = sub(a.b, a.a);
    let v = sub(b.b, b.a);
    let w = sub(a.a, b.a);
    let (aa, bb, uv, uw, vw) = (dot(u, u), dot(v, v), dot(u, v), dot(u, w), dot(v, w));
    let (mut s, mut t) = (0., 0.);
    if aa <= 1e-20 {
        t = if bb <= 1e-20 {
            0.
        } else {
            max(0., min(1., vw / bb))
        };
    } else if bb <= 1e-20 {
        s = max(0., min(1., -uw / aa));
    } else {
        let den = aa * bb - uv * uv;
        s = if den > 1e-20 {
            max(0., min(1., (uv * vw - uw * bb) / den))
        } else {
            0.
        };
        t = (uv * s + vw) / bb;
        if t < 0. {
            t = 0.;
            s = max(0., min(1., -uw / aa));
        } else if t > 1. {
            t = 1.;
            s = max(0., min(1., (uv - uw) / aa));
        }
    }
    (0..3).fold(0., |d, i| d + pow(w[i] + s * u[i] - t * v[i], 2.))
}
pub fn creer(options: Options) -> Vec<Piece> {
    let surfaces = options.surfaces;
    let densite = options.densite.unwrap_or(6500.);
    let echelle = match options.echelle {
        Some(e) if e > 0. && e < 8. => e,
        _ => 1.,
    };
    let budget = match options.budget {
        Some(b) if b > 0. => b,
        _ => BUDGET,
    };
    let visibles = options.visibles;
    if !(densite.is_finite() && densite > 0.) || surfaces.is_empty() {
        return Vec::new();
    }
    let oeil = match options.oeil {
        Some(o) if fini3(o) => o,
        _ => [-0.61, 0.779, 0.],
    };
    let mut alea = Random(graine_uint32(options.graine));
    let mut candidats: Vec<Candidat> = Vec::new();
    let mut par_surface: Vec<Vec<usize>> = Vec::new();
    let mut bornes: Vec<(f64, f64)> = Vec::new();
    let mut aire = 0.;
    for (si, surface) in surfaces.iter().enumerate() {
        let pr = profil(surface);
        par_surface.push(Vec::new());
        bornes.push((f64::INFINITY, f64::NEG_INFINITY));
        for t in &surface.tri {
            if !fini3(t[0]) || !fini3(t[1]) || !fini3(t[2]) {
                continue;
            }
            let u = sub(t[1], t[0]);
            let v = sub(t[2], t[0]);
            let g = croix(u, v);
            let l = hypot3(g[0], g[1], g[2]);
            if !(l > 1e-14 && l.is_finite()) {
                continue;
            }
            let face = g.map(|x| x / l);
            let ns: [V; 3] = std::array::from_fn(|k| {
                if fini3(t[k + 3]) {
                    unite_repli(t[k + 3], face)
                } else {
                    face
                }
            });
            if max(max(ns[0][1], ns[1][1]), ns[2][1]) < 0. {
                continue;
            }
            let (uu, uv, vv) = (dot(u, u), dot(u, v), dot(v, v));
            let det = uu * vv - uv * uv;
            if !(det > 0. && det.is_finite()) {
                continue;
            }
            aire += l * 0.5 * pr.0;
            if !aire.is_finite() {
                return Vec::new();
            }
            let idx = candidats.len();
            candidats.push(Candidat {
                t: *t,
                ns,
                face,
                pr,
                si,
                u,
                v,
                uu,
                uv,
                vv,
                det,
                fin: aire,
            });
            par_surface[si].push(idx);
            for v in t.iter().take(3) {
                bornes[si].0 = min(bornes[si].0, v[1]);
                bornes[si].1 = max(bornes[si].1, v[1]);
            }
        }
    }
    if candidats.is_empty() {
        return Vec::new();
    }
    let essais = min(
        if visibles { 160000. } else { 20000. },
        (aire * densite).ceil(),
    );
    let mut cellules: HashMap<i32, usize> = HashMap::new();
    let mut poses: Vec<Pose> = Vec::new();
    let mut sorties: Vec<Piece> = Vec::new();
    let mut maillages: HashMap<usize, usize> = HashMap::new();
    let mut triangles = 0f64;
    for _ in 0..essais as usize {
        if triangles + 8. > budget {
            break;
        }
        let choix = alea.unit() * aire;
        let mut lo = 0usize;
        let mut hi = candidats.len() - 1;
        while lo < hi {
            let mi = (lo + hi) / 2;
            if candidats[mi].fin <= choix {
                lo = mi + 1;
            } else {
                hi = mi;
            }
        }
        let support = candidats[lo].clone();
        let t = support.t;
        let ns = support.ns;
        let (bas, haut) = bornes[support.si];
        let racine = alea.unit().sqrt();
        let b = racine * alea.unit();
        let a = 1. - racine;
        let c = racine - b;
        let n = unite_repli(
            std::array::from_fn(|i| a * ns[0][i] + b * ns[1][i] + c * ns[2][i]),
            support.face,
        );
        let p = std::array::from_fn(|i| a * t[0][i] + b * t[1][i] + c * t[2][i]);
        let haut = if haut - bas > 0.001 {
            (p[1] - bas) / (haut - bas)
        } else {
            1.
        };
        let exposition = (0.18 + 0.82 * n[1] * n[1])
            * if support.pr.1 {
                0.32 + 0.68 * max(n[1], haut)
            } else {
                1.
            };
        if n[1] < 0. || !fini3(p) || alea.unit() >= exposition {
            continue;
        }
        if visibles
            && dot(n, sub(oeil, p)) < 0.06 * hypot3(oeil[0] - p[0], oeil[1] - p[1], oeil[2] - p[2])
        {
            continue;
        }
        let rayon = echelle * (0.0005 + 0.0015 * pow(alea.unit(), 2.8));
        let angle = alea.unit() * TAU;
        let etroit = 0.90 + 0.10 * alea.unit();
        let mut longueur = if support.pr.1 && alea.unit() < 0.045 {
            0.010 + 0.030 * alea.unit()
        } else {
            0.
        };
        let courant = tangente(n, [-1., -0.45, 0.]);
        let mut pose = Pose {
            a: decale(p, courant, -longueur * 0.5),
            b: decale(p, courant, longueur * 0.5),
            r: rayon,
            suivant: None,
        };
        let (ix, iy, iz) = (p[0] / CELLULE, p[1] / CELLULE, p[2] / CELLULE);
        let (ix, iy, iz) = (ix.floor(), iy.floor(), iz.floor());
        let mut libre = true;
        'voisinage: for dx in [-1., 0., 1.] {
            for dy in [-1., 0., 1.] {
                for dz in [-1., 0., 1.] {
                    let (x, y, z) = (ix + dx, iy + dy, iz + dz);
                    let mut j = cellules.get(&cle(x, y, z)).copied();
                    while let Some(idx) = j {
                        let q = &poses[idx];
                        let ecart = rayon + q.r + 0.00012;
                        if distance2(&pose, q) < ecart * ecart {
                            libre = false;
                            break 'voisinage;
                        }
                        j = q.suivant;
                    }
                }
            }
        }
        if !libre {
            continue;
        }
        let distance = hypot3(p[0] - oeil[0], p[1] - oeil[1], p[2] - oeil[2]);
        let pixels = 2. * rayon * FOCALE / max(distance, 0.001);
        let detail = if options.niveau == Some(32.) {
            32
        } else if options.niveau == Some(12.) {
            12
        } else if pixels >= 4. {
            32
        } else if pixels >= 1.7 {
            12
        } else {
            6
        };
        let mut corps = if longueur != 0. {
            coulure(p, n, rayon, longueur, &par_surface[support.si], &candidats)
        } else {
            None
        };
        if corps.is_none() {
            longueur = 0.;
            pose.a = p;
            pose.b = p;
            corps = Some(perle(p, n, rayon, detail, angle, etroit));
        }
        let corps = corps.unwrap();
        let reflet = eclat(&corps, p, n, rayon, longueur, oeil);
        let cout = corps.len() as f64 + reflet.len() as f64;
        if triangles + cout > budget {
            continue;
        }
        let k = cle(ix, iy, iz);
        pose.suivant = cellules.get(&k).copied();
        poses.push(pose);
        cellules.insert(k, poses.len() - 1);
        let rang = if let Some(&r) = maillages.get(&support.si) {
            r
        } else {
            let source = &surfaces[support.si];
            let nom = format!(
                "gouttes-{}-{}",
                source
                    .nom
                    .clone()
                    .filter(|n| !n.is_empty())
                    .unwrap_or_else(|| support.si.to_string()),
                support.si
            );
            sorties.push(Piece {
                nom: nom.clone(),
                triangles: Vec::new(),
                mat: 1.25,
                couleur: [0.20, 0.19, 0.18],
                groupe: source.groupe.clone(),
                support: Some(support.si),
            });
            sorties.push(Piece {
                nom: format!("{nom}-eclats"),
                triangles: Vec::new(),
                mat: 1.25,
                couleur: [0.78, 0.74, 0.66],
                groupe: source.groupe.clone(),
                support: None,
            });
            maillages.insert(support.si, sorties.len() - 2);
            sorties.len() - 2
        };
        sorties[rang].triangles.extend(corps);
        sorties[rang + 1].triangles.extend(reflet);
        triangles += cout;
    }
    sorties.retain(|p| !p.triangles.is_empty());
    sorties
}
