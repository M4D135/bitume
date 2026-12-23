//! Volumes de chargement : fuseaux en super-ellipses, tubes, ovoïdes, découpes. Tout est calculé en double précision
//! avec les fonctions `Math` de Node, qui construit les fichiers.
use super::hasard::{bruit, melanger};
use crate::circuit::{max, signe};
use ferro::fmath::{
    hypot3,
    v8::{cos, pow, sin},
};
use std::f64::consts::PI;

pub const TAU: f64 = PI * 2.;
pub type V3 = [f64; 3];
/// Trois positions puis trois normales.
pub type Triangle = [V3; 6];
pub type Matrice = [f64; 9];
pub const IDENTITE: Matrice = [1., 0., 0., 0., 1., 0., 0., 0., 1.];
pub const HAUT: V3 = [0., 1., 0.];
pub const AVANT: V3 = [1., 0., 0.];

/// `clamp` de l'original : un NaN traverse.
pub fn borner(n: f64, a: f64, b: f64) -> f64 {
    if n < a {
        a
    } else if n > b {
        b
    } else {
        n
    }
}
pub fn lisse(a: f64, b: f64, n: f64) -> f64 {
    let t = borner((n - a) / (b - a), 0., 1.);
    t * t * (3. - 2. * t)
}
pub fn mix(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}
pub fn carre(x: f64) -> f64 {
    x * x
}
pub fn vsub(a: V3, b: V3) -> V3 {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
pub fn vadd(a: V3, b: V3) -> V3 {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}
pub fn vmul(a: V3, k: f64) -> V3 {
    [a[0] * k, a[1] * k, a[2] * k]
}
fn vdot(a: V3, b: V3) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
fn vcross(a: V3, b: V3) -> V3 {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}
/// Norme, ou 1 quand elle est nulle.
fn norme(a: V3) -> f64 {
    let l = hypot3(a[0], a[1], a[2]);
    if l == 0. || l.is_nan() { 1. } else { l }
}
pub fn vunit(a: V3) -> V3 {
    let l = norme(a);
    [a[0] / l, a[1] / l, a[2] / l]
}
pub fn vlerp(a: V3, b: V3, t: f64) -> V3 {
    [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
    ]
}
pub fn mx(a: f64) -> Matrice {
    let (c, s) = (cos(a), sin(a));
    [1., 0., 0., 0., c, -s, 0., s, c]
}
pub fn mz(a: f64) -> Matrice {
    let (c, s) = (cos(a), sin(a));
    [c, -s, 0., s, c, 0., 0., 0., 1.]
}
pub fn mm(a: Matrice, b: Matrice) -> Matrice {
    std::array::from_fn(|i| {
        let (r, c) = (i / 3, i % 3);
        a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c]
    })
}
pub fn mv(m: Matrice, v: V3) -> V3 {
    [
        m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
        m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
        m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
    ]
}

/// Interpolation cubique monotone d'une grandeur le long d'un corps.
pub struct Courbe {
    u: Vec<f64>,
    v: Vec<f64>,
    m: Vec<f64>,
}
impl Courbe {
    /// Au moins deux clés, abscisses croissantes.
    pub fn nouvelle(u: &[f64], v: Vec<f64>) -> Self {
        let n = u.len();
        let d: Vec<_> = (0..n - 1)
            .map(|k| (v[k + 1] - v[k]) / (u[k + 1] - u[k]))
            .collect();
        let mut m = vec![0.; n];
        m[0] = d[0];
        m[n - 1] = d[n - 2];
        for k in 1..n - 1 {
            m[k] = if d[k - 1] * d[k] <= 0. {
                0.
            } else {
                (d[k - 1] + d[k]) / 2.
            };
        }
        for k in 0..n - 1 {
            if d[k] == 0. {
                m[k] = 0.;
                m[k + 1] = 0.;
                continue;
            }
            let (a, b) = (m[k] / d[k], m[k + 1] / d[k]);
            let s = a * a + b * b;
            if s > 9. {
                let t = 3. / s.sqrt();
                m[k] = t * a * d[k];
                m[k + 1] = t * b * d[k];
            }
        }
        Self {
            u: u.to_vec(),
            v,
            m,
        }
    }
    pub fn a(&self, u: f64) -> f64 {
        let Self { u: us, v: vs, m } = self;
        let n = us.len();
        if u <= us[0] {
            return vs[0];
        }
        if u >= us[n - 1] {
            return vs[n - 1];
        }
        let k = (0..n - 2).find(|&k| u <= us[k + 1]).unwrap_or(n - 2);
        let h = us[k + 1] - us[k];
        let t = (u - us[k]) / h;
        let t2 = t * t;
        let t3 = t2 * t;
        (2. * t3 - 3. * t2 + 1.) * vs[k]
            + (t3 - 2. * t2 + t) * h * m[k]
            + (-2. * t3 + 3. * t2) * vs[k + 1]
            + (t3 - t2) * h * m[k + 1]
    }
}

/// Oriente les faces vers l'extérieur, lisse les normales et retire les triangles plats.
fn triangles(p: &[V3], f: &mut [[usize; 3]]) -> Vec<Triangle> {
    let mut volume = 0.;
    for &[a, b, c] in f.iter() {
        let (a, b, c) = (p[a], p[b], p[c]);
        volume += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0])
            + a[2] * (b[0] * c[1] - b[1] * c[0]);
    }
    if volume < 0. {
        for t in f.iter_mut() {
            t.swap(1, 2);
        }
    }
    let normale = |t: &[usize; 3]| vcross(vsub(p[t[1]], p[t[0]]), vsub(p[t[2]], p[t[0]]));
    let mut n = vec![[0.; 3]; p.len()];
    for t in f.iter() {
        let v = normale(t);
        for &i in t {
            n[i] = vadd(n[i], v);
        }
    }
    f.iter()
        .filter(|t| {
            let v = normale(t);
            hypot3(v[0], v[1], v[2]) >= 1e-12
        })
        .map(|&[a, b, c]| [p[a], p[b], p[c], vunit(n[a]), vunit(n[b]), vunit(n[c])])
        .collect()
}

/// Coupe d'un fuseau : centre, demi-hauteurs haute et basse, demi-largeur, exposants haut et bas.
#[derive(Clone, Copy)]
pub struct Section {
    pub c: V3,
    pub h: f64,
    pub b: f64,
    pub l: f64,
    pub eh: f64,
    pub eb: f64,
}
impl Section {
    /// Coupe elliptique.
    pub fn ronde(c: V3, h: f64, b: f64, l: f64) -> Self {
        Self {
            c,
            h,
            b,
            l,
            eh: 2.,
            eb: 2.,
        }
    }
    pub fn exposants(self, eh: f64, eb: f64) -> Self {
        Self { eh, eb, ..self }
    }
}
/// Relief ajouté à un fuseau, selon la coupe, le côté et l'angle.
pub type Bosse<'a> = &'a dyn Fn(usize, usize, f64) -> f64;

/// Peau tendue sur des coupes de `s` côtés. `caps` avance la pointe de chaque bout.
pub fn fuseau(
    sections: &[Section],
    s: usize,
    reference: V3,
    caps: [f64; 2],
    bosse: Option<Bosse>,
) -> Vec<Triangle> {
    let k_fin = sections.len() - 1;
    let mut p: Vec<V3> = Vec::with_capacity(sections.len() * s + 2);
    let t: Vec<V3> = (0..=k_fin)
        .map(|k| {
            vunit(vsub(
                sections[(k + 1).min(k_fin)].c,
                sections[k.saturating_sub(1)].c,
            ))
        })
        .collect();
    let plan = |v: V3, t: V3| vsub(v, vmul(t, vdot(v, t)));
    let mut n = plan(reference, t[0]);
    if hypot3(n[0], n[1], n[2]) < 1e-6 {
        n = if t[0][1].abs() < 0.9 { HAUT } else { AVANT };
        n = plan(n, t[0]);
    }
    n = vunit(n);
    for (k, coupe) in sections.iter().enumerate() {
        if k > 0 {
            let q = plan(n, t[k]);
            if hypot3(q[0], q[1], q[2]) > 1e-9 {
                n = vunit(q);
            }
        }
        let b = vcross(t[k], n);
        for j in 0..s {
            let th = j as f64 / s as f64 * TAU;
            let (c, si) = (cos(th), sin(th));
            let (e, r) = if c >= 0. {
                (coupe.eh, coupe.h)
            } else {
                (coupe.eb, coupe.b)
            };
            let fy = signe(c) * pow(c.abs(), 2. / e) * r;
            let fz = signe(si) * pow(si.abs(), 2. / e) * coupe.l;
            let g = bosse.map_or(1., |f| f(k, j, th));
            p.push(std::array::from_fn(|i| {
                coupe.c[i] + (n[i] * fy + b[i] * fz) * g
            }));
        }
    }
    let mut f = Vec::with_capacity(2 * s * sections.len());
    for k in 0..k_fin {
        for j in 0..s {
            let (a, d) = (k * s + j, k * s + (j + 1) % s);
            let (b, c) = (a + s, d + s);
            f.push([a, c, b]);
            f.push([a, d, c]);
        }
    }
    let (c0, c1) = (sections[0].c, sections[k_fin].c);
    let pa = p.len();
    p.push(std::array::from_fn(|i| c0[i] - t[0][i] * caps[0]));
    p.push(std::array::from_fn(|i| c1[i] + t[k_fin][i] * caps[1]));
    for j in 0..s {
        f.push([pa, (j + 1) % s, j]);
        f.push([pa + 1, k_fin * s + j, k_fin * s + (j + 1) % s]);
    }
    triangles(&p, &mut f)
}
/// Ellipsoïde de `k` tranches et `s` côtés, tourné par `m` et posé en `c`.
pub fn ovoide(c: V3, [rx, ry, rz]: V3, k: usize, s: usize, m: Matrice) -> Vec<Triangle> {
    let sections: Vec<_> = (1..k)
        .map(|i| {
            let a = PI * i as f64 / k as f64;
            let f = sin(a);
            Section::ronde([-cos(a) * rx, 0., 0.], ry * f, ry * f, rz * f)
        })
        .collect();
    let caps = [
        rx + sections[0].c[0],
        rx - sections[sections.len() - 1].c[0],
    ];
    deplacer(&fuseau(&sections, s, HAUT, caps, None), m, c)
}
/// Tube le long de points. Un rayon donne la hauteur, le dessous et la largeur.
pub fn tube(
    points: &[V3],
    rayons: &[V3],
    s: usize,
    reference: V3,
    caps: Option<[f64; 2]>,
    bosse: Option<Bosse>,
) -> Vec<Triangle> {
    let sections: Vec<_> = points
        .iter()
        .zip(rayons)
        .map(|(&c, r)| Section::ronde(c, r[0], r[1], r[2]))
        .collect();
    let bout = |r: V3| max(r[0], r[2]);
    let caps = caps.unwrap_or([bout(rayons[0]) * 0.5, bout(rayons[rayons.len() - 1]) * 0.6]);
    fuseau(&sections, s, reference, caps, bosse)
}
pub const fn rond(r: f64) -> V3 {
    [r, r, r]
}
/// `k` points d'une courbe paramétrée de 0 à 1.
pub fn ligne(k: usize, f: impl Fn(f64) -> V3) -> Vec<V3> {
    (0..k).map(|i| f(i as f64 / (k - 1) as f64)).collect()
}
pub fn deplacer(tris: &[Triangle], m: Matrice, o: V3) -> Vec<Triangle> {
    tris.iter()
        .map(|t| {
            std::array::from_fn(|i| {
                let v = mv(m, t[i]);
                if i < 3 { vadd(v, o) } else { vunit(v) }
            })
        })
        .collect()
}
/// Le volume et son reflet de l'autre côté de l'animal.
pub fn paire(mut t: Vec<Triangle>) -> Vec<Triangle> {
    let miroir = |v: V3| [v[0], v[1], -v[2]];
    for i in 0..t.len() {
        t.push([0, 2, 1, 3, 5, 4].map(|j| miroir(t[i][j])));
    }
    t
}
/// Partage un volume selon le signe d'un champ : la part négative, puis l'autre.
pub fn decouper(tris: &[Triangle], f: impl Fn(V3) -> f64) -> [Vec<Triangle>; 2] {
    let mut parts = [Vec::new(), Vec::new()];
    for t in tris {
        let v = [f(t[0]), f(t[1]), f(t[2])];
        let s = v.map(|v| usize::from(v >= 0.));
        if s[0] == s[1] && s[1] == s[2] {
            parts[s[0]].push(*t);
            continue;
        }
        let a = if s[0] != s[1] && s[0] != s[2] {
            0
        } else if s[1] != s[0] && s[1] != s[2] {
            1
        } else {
            2
        };
        let (b, c) = ((a + 1) % 3, (a + 2) % 3);
        let (tab, tac) = (v[a] / (v[a] - v[b]), v[a] / (v[a] - v[c]));
        let (pab, pac) = (vlerp(t[a], t[b], tab), vlerp(t[a], t[c], tac));
        let nab = vunit(vlerp(t[3 + a], t[3 + b], tab));
        let nac = vunit(vlerp(t[3 + a], t[3 + c], tac));
        parts[s[a]].push([t[a], pab, pac, t[3 + a], nab, nac]);
        let autres = &mut parts[1 - s[a]];
        autres.push([pab, t[b], t[c], nab, t[3 + b], t[3 + c]]);
        autres.push([pab, t[c], pac, nab, t[3 + c], nac]);
    }
    parts
}
/// Écart à la frontière de cellules irrégulières : négatif sur les joints, de `largeur` mètres.
pub fn voronoi(taille: f64, largeur: f64, graine: u32) -> impl Fn(V3) -> f64 {
    move |p| {
        let g = p.map(|v| (v / taille).floor() as i32);
        let (mut d1, mut d2) = (f64::INFINITY, f64::INFINITY);
        for i in -1..=1 {
            for j in -1..=1 {
                for k in -1..=1 {
                    let c = [g[0] + i, g[1] + j, g[2] + k];
                    let h = melanger(
                        graine
                            ^ (c[0].wrapping_mul(73856093)
                                ^ c[1].wrapping_mul(19349663)
                                ^ c[2].wrapping_mul(83492791)) as u32,
                    );
                    let coin = |a: usize| {
                        (f64::from(c[a]) + 0.15 + bruit(h.wrapping_add(a as u32)) * 0.7) * taille
                    };
                    let d = hypot3(p[0] - coin(0), p[1] - coin(1), p[2] - coin(2));
                    if d < d1 {
                        d2 = d1;
                        d1 = d;
                    } else if d < d2 {
                        d2 = d;
                    }
                }
            }
        }
        d2 - d1 - largeur
    }
}

/// Forme ramenée au cube unité, avec la taille et le centre qu'elle avait.
#[derive(Clone, Debug, PartialEq)]
pub struct Forme {
    pub nom: String,
    pub centre: V3,
    pub taille: V3,
    pub triangles: Vec<Triangle>,
}
/// Rang d'une forme dans [`Formes`].
pub type Rang = usize;
/// Formes des animaux, dans l'ordre où le moteur les reçoit.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Formes(pub Vec<Forme>);
impl Formes {
    pub fn inscrire(&mut self, nom: &str, tris: Vec<Triangle>) -> Rang {
        let (mut lo, mut hi) = ([f64::INFINITY; 3], [f64::NEG_INFINITY; 3]);
        for t in &tris {
            for v in &t[..3] {
                for k in 0..3 {
                    if v[k] < lo[k] {
                        lo[k] = v[k];
                    }
                    if v[k] > hi[k] {
                        hi[k] = v[k];
                    }
                }
            }
        }
        let centre: V3 = std::array::from_fn(|k| (lo[k] + hi[k]) / 2.);
        let taille: V3 = std::array::from_fn(|k| max(1e-4, hi[k] - lo[k]));
        let triangles = tris
            .iter()
            .map(|t| {
                std::array::from_fn(|i| {
                    if i < 3 {
                        std::array::from_fn(|k| (t[i][k] - centre[k]) / taille[k])
                    } else {
                        vunit(std::array::from_fn(|k| t[i][k] * taille[k]))
                    }
                })
            })
            .collect();
        self.0.push(Forme {
            nom: format!("bitume-animal-{nom}"),
            centre,
            taille,
            triangles,
        });
        self.0.len() - 1
    }
}
