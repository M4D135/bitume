//! Planche et instruments : chaque aiguille est livrée vers le haut, face à l’œil du pilote.
use super::{Peau, ouvrir};
use crate::export::outils::*;

const TAU: f64 = 2. * PI;
const OEIL: V = [-0.61, 0.779, 0.];
const NOIR: V = [0.014, 0.012, 0.010];
const IVOIRE: V = [0.60, 0.51, 0.37];
const PEINTURE: V = [0.022, 0.020, 0.018];
const ALU: V = [0.195, 0.171, 0.148];

/// Repère tourné vers l’œil : droite, haut, puis vers le pilote.
#[derive(Clone, Copy)]
struct Repere {
    centre: V,
    face: V,
    droite: V,
    haut: V,
    echelle: f64,
}
impl Repere {
    fn nouveau(centre: V) -> Self {
        let face = unite(sous(OEIL, centre));
        let droite = unite(croix([0., 1., 0.], face));
        Self {
            centre,
            face,
            droite,
            haut: unite(croix(face, droite)),
            echelle: 1.,
        }
    }
    fn direction(&self, h: f64, v: f64, t: f64) -> V {
        plus(
            fois(self.droite, h),
            plus(fois(self.haut, v), fois(self.face, t)),
        )
    }
    fn p(&self, h: f64, v: f64, t: f64) -> V {
        plus(self.centre, fois(self.direction(h, v, t), self.echelle))
    }
    fn n(&self, h: f64, v: f64, t: f64) -> V {
        unite(self.direction(h, v, t))
    }
}

pub struct Cadran {
    pub id: &'static str,
    pub centre: V,
    r: f64,
    pas: usize,
    min: f64,
    max: f64,
    divisions: usize,
}
pub const CADRANS: [Cadran; 3] = [
    Cadran {
        id: "tours",
        centre: [0.596, 0.51599075, 0.00364001],
        r: 0.05344985,
        pas: 96,
        min: 0.,
        max: 13.,
        divisions: 65,
    },
    Cadran {
        id: "eau",
        centre: [0.596, 0.51422708, -0.07995784],
        r: 0.02419615,
        pas: 64,
        min: 40.,
        max: 120.,
        divisions: 16,
    },
    Cadran {
        id: "huile",
        centre: [0.596, 0.51568363, 0.08292891],
        r: 0.022924,
        pas: 64,
        min: 0.,
        max: 8.,
        divisions: 16,
    },
];
/// Axe de rotation d’une aiguille.
pub fn axe(c: &Cadran) -> V {
    fois(Repere::nouveau(c.centre).face, -1.)
}

/// Traits d’un caractère, largeur et hauteur unité.
fn glyphe(c: char) -> &'static [&'static [[f64; 2]]] {
    match c {
        '0' => &[&[
            [0.5, 0.],
            [0.18, 0.04],
            [0., 0.23],
            [0., 0.77],
            [0.18, 0.96],
            [0.5, 1.],
            [0.82, 0.96],
            [1., 0.77],
            [1., 0.23],
            [0.82, 0.04],
            [0.5, 0.],
        ]],
        '1' => &[
            &[[0.15, 0.76], [0.52, 1.], [0.52, 0.]],
            &[[0.14, 0.], [0.9, 0.]],
        ],
        '2' => &[&[
            [0., 0.78],
            [0.12, 0.95],
            [0.4, 1.],
            [0.75, 0.97],
            [0.98, 0.8],
            [0.96, 0.64],
            [0.72, 0.43],
            [0.08, 0.03],
            [1., 0.03],
        ]],
        '3' => &[
            &[
                [0., 0.92],
                [0.32, 1.],
                [0.72, 0.97],
                [0.96, 0.81],
                [0.93, 0.66],
                [0.67, 0.52],
                [0.35, 0.51],
            ],
            &[
                [0.67, 0.52],
                [0.94, 0.36],
                [1., 0.19],
                [0.78, 0.03],
                [0.36, 0.],
                [0., 0.1],
            ],
        ],
        '4' => &[&[[0.77, 0.], [0.77, 1.], [0., 0.31], [1., 0.31]]],
        '5' => &[&[
            [1., 0.98],
            [0.08, 0.98],
            [0.04, 0.54],
            [0.65, 0.56],
            [0.93, 0.4],
            [0.99, 0.2],
            [0.79, 0.04],
            [0.39, 0.],
            [0., 0.1],
        ]],
        '6' => &[&[
            [0.92, 0.91],
            [0.68, 1.],
            [0.34, 0.94],
            [0.09, 0.7],
            [0., 0.3],
            [0.1, 0.08],
            [0.39, 0.],
            [0.76, 0.04],
            [0.98, 0.24],
            [0.92, 0.45],
            [0.66, 0.57],
            [0.3, 0.54],
            [0.02, 0.38],
        ]],
        '7' => &[&[[0., 1.], [1., 1.], [0.42, 0.]]],
        '8' => &[&[
            [0.48, 0.51],
            [0.09, 0.7],
            [0.02, 0.86],
            [0.25, 0.99],
            [0.7, 0.99],
            [0.97, 0.86],
            [0.91, 0.69],
            [0.48, 0.51],
            [0.06, 0.32],
            [0., 0.14],
            [0.25, 0.01],
            [0.73, 0.01],
            [1., 0.16],
            [0.92, 0.34],
            [0.48, 0.51],
        ]],
        '9' => &[&[
            [0.96, 0.62],
            [0.65, 0.48],
            [0.28, 0.48],
            [0.04, 0.62],
            [0., 0.81],
            [0.22, 0.97],
            [0.64, 1.],
            [0.9, 0.88],
            [1., 0.58],
            [0.93, 0.28],
            [0.68, 0.06],
            [0.38, 0.],
            [0.12, 0.06],
        ]],
        'A' => &[&[[0., 0.], [0.5, 1.], [1., 0.]], &[[0.2, 0.4], [0.8, 0.4]]],
        'B' => &[
            &[
                [0., 0.],
                [0., 1.],
                [0.65, 1.],
                [1., 0.85],
                [0.95, 0.65],
                [0.65, 0.53],
                [0., 0.53],
            ],
            &[[0.65, 0.53], [1., 0.36], [0.98, 0.17], [0.7, 0.], [0., 0.]],
        ],
        'C' => &[&[
            [1., 0.88],
            [0.7, 1.],
            [0.25, 0.94],
            [0., 0.73],
            [0., 0.25],
            [0.25, 0.04],
            [0.7, 0.],
            [1., 0.13],
        ]],
        'E' => &[
            &[[1., 1.], [0., 1.], [0., 0.], [1., 0.]],
            &[[0., 0.52], [0.82, 0.52]],
        ],
        'H' => &[
            &[[0., 0.], [0., 1.]],
            &[[1., 0.], [1., 1.]],
            &[[0., 0.5], [1., 0.5]],
        ],
        'I' => &[
            &[[0.15, 1.], [0.85, 1.]],
            &[[0.5, 1.], [0.5, 0.]],
            &[[0.15, 0.], [0.85, 0.]],
        ],
        'L' => &[&[[0., 1.], [0., 0.], [1., 0.]]],
        'M' => &[&[[0., 0.], [0., 1.], [0.5, 0.47], [1., 1.], [1., 0.]]],
        'N' => &[&[[0., 0.], [0., 1.], [1., 0.], [1., 1.]]],
        'R' => &[
            &[
                [0., 0.],
                [0., 1.],
                [0.65, 1.],
                [1., 0.85],
                [0.95, 0.65],
                [0.65, 0.53],
                [0., 0.53],
            ],
            &[[0.55, 0.53], [1., 0.]],
        ],
        'T' => &[&[[0., 1.], [1., 1.]], &[[0.5, 1.], [0.5, 0.]]],
        'U' => &[&[
            [0., 1.],
            [0., 0.21],
            [0.23, 0.],
            [0.75, 0.],
            [1., 0.21],
            [1., 1.],
        ]],
        'X' => &[&[[0., 0.], [1., 1.]], &[[0., 1.], [1., 0.]]],
        '/' => &[&[[0., 0.], [1., 1.]]],
        '°' => &[&[
            [0.5, 0.68],
            [0.1, 0.74],
            [0., 0.87],
            [0.2, 1.],
            [0.7, 1.],
            [1., 0.87],
            [0.88, 0.74],
            [0.5, 0.68],
        ]],
        _ => &[],
    }
}

/// Range un triangle ; sans normales, sa normale plane.
fn triangle(t: &mut Vec<Triangle>, f: Face, normales: Option<Face>) {
    let plane = || unite(croix(sous(f[1], f[0]), sous(f[2], f[0])));
    ranger(t, f, normales.unwrap_or_else(|| [plane(); 3]));
}
/// Révolution d’un profil fermé, lissée sur les deux axes.
fn tourner(t: &mut Vec<Triangle>, f: &Repere, profil: &[[f64; 2]], pas: usize) {
    let n = profil.len();
    let mut aire = 0.;
    for (i, a) in profil.iter().enumerate() {
        let b = profil[(i + 1) % n];
        aire += a[0] * b[1] - b[0] * a[1];
    }
    let sens = if aire > 0. { 1. } else { -1. };
    let anneaux: Vec<Vec<(V, V)>> = profil
        .iter()
        .enumerate()
        .map(|(i, &a)| {
            let (avant, apres) = (profil[(i + n - 1) % n], profil[(i + 1) % n]);
            let n1 = unite([a[1] - avant[1], avant[0] - a[0], 0.]);
            let n2 = unite([apres[1] - a[1], a[0] - apres[0], 0.]);
            let u = unite(plus(n1, n2));
            // Aux pôles, une normale axiale évite le faux creux d’un disque annulaire.
            let [nr, nt] = if a[0] == 0. {
                [0., signe(u[1] * sens)]
            } else {
                [u[0] * sens, u[1] * sens]
            };
            (0..pas)
                .map(|i| {
                    let q = TAU * i as f64 / pas as f64;
                    let (h, v) = (sin(q), cos(q));
                    (f.p(a[0] * h, a[0] * v, a[1]), f.n(nr * h, nr * v, nt))
                })
                .collect()
        })
        .collect();
    for j in 0..n {
        for i in 0..pas {
            let k = (i + 1) % pas;
            let (r, s) = (&anneaux[j], &anneaux[(j + 1) % n]);
            let (a, b, c, d) = (r[i], r[k], s[k], s[i]);
            ranger4(t, [a.0, b.0, c.0, d.0], [a.1, b.1, c.1, d.1]);
        }
    }
}
fn disque(t: &mut Vec<Triangle>, f: &Repere, r: f64, h: f64, pas: usize) {
    let bord = |i: usize| {
        let a = TAU * i as f64 / pas as f64;
        f.p(r * sin(a), r * cos(a), h)
    };
    for i in 0..pas {
        ranger(t, [f.p(0., 0., h), bord(i), bord(i + 1)], [f.face; 3]);
    }
}
/// Encre en vrais triangles, légèrement décollée du fond.
fn segment(t: &mut Vec<Triangle>, f: &Repere, a: [f64; 2], b: [f64; 2], largeur: f64, z: f64) {
    let (dh, dv) = (b[0] - a[0], b[1] - a[1]);
    let l = hypot2(dh, dv);
    if l == 0. {
        return;
    }
    let (h, v) = (-dv / l * largeur / 2., dh / l * largeur / 2.);
    let (p, q) = (f.p(a[0] + h, a[1] + v, z), f.p(b[0] - h, b[1] - v, z));
    ranger(t, [p, f.p(a[0] - h, a[1] - v, z), q], [f.face; 3]);
    ranger(t, [p, q, f.p(b[0] + h, b[1] + v, z)], [f.face; 3]);
}
fn texte(
    t: &mut Vec<Triangle>,
    f: &Repere,
    mot: &str,
    [h, v]: [f64; 2],
    taille: f64,
    z: f64,
    epaisseur: Option<f64>,
) {
    let epaisseur = epaisseur.unwrap_or(taille * 0.102);
    let (largeur, avance) = (taille * 0.55, taille * 0.79);
    let origine = h - ((mot.chars().count() as f64 - 1.) * avance + largeur) / 2.;
    for (i, c) in mot.chars().enumerate() {
        let place = |p: [f64; 2]| {
            [
                origine + i as f64 * avance + p[0] * largeur,
                v + (p[1] - 0.5) * taille,
            ]
        };
        for chemin in glyphe(c) {
            for s in chemin.windows(2) {
                segment(t, f, place(s[0]), place(s[1]), epaisseur, z);
            }
        }
    }
}
/// Petit volume convexe fermé : la crête et les flancs des aiguilles sont modelés.
fn volume(t: &mut Vec<Triangle>, f: &Repere, contour: &[[f64; 2]], arriere: f64, avant: f64) {
    let n = contour.len();
    let moyenne = |k: usize| contour.iter().fold(0., |s, p| s + p[k]) / n as f64;
    let (h, v) = (moyenne(0), moyenne(1));
    let milieu = f.p(h, v, (arriere + avant) / 2.);
    let devant = f.p(h, v, avant + (avant - arriere) * 0.28);
    let dos = f.p(h, v, arriere);
    for (i, p) in contour.iter().enumerate() {
        let q = contour[(i + 1) % n];
        let (a, b) = (f.p(p[0], p[1], avant), f.p(q[0], q[1], avant));
        let (c, d) = (f.p(q[0], q[1], arriere), f.p(p[0], p[1], arriere));
        let mut nf = unite(croix(sous(a, devant), sous(b, devant)));
        if scal(nf, f.face) < 0. {
            nf = fois(nf, -1.);
        }
        ranger(t, [devant, a, b], [nf; 3]);
        ranger(t, [dos, d, c], [fois(f.face, -1.); 3]);
        let mut n = unite(croix(sous(b, a), sous(c, a)));
        if scal(n, sous(fois(plus(a, b), 0.5), milieu)) < 0. {
            n = fois(n, -1.);
        }
        ranger4(t, [a, b, c, d], [n; 4]);
    }
}

/// Tôle peinte à bord roulé ; rend son contour dans le plan.
fn planche(p: &mut Vec<Peau>, plan: &Repere) -> Vec<[f64; 2]> {
    let mut contour: Vec<[f64; 2]> = (0..=48)
        .map(|i| {
            let a = PI * i as f64 / 48.;
            [
                0.16 * cos(a),
                (0.439 + 0.136 * sin(a) - 0.516) / plan.haut[1],
            ]
        })
        .collect();
    let bas = [
        [-0.157, 0.414],
        [-0.145, 0.386],
        [-0.122, 0.368],
        [-0.078, 0.361],
        [0., 0.36075],
        [0.078, 0.361],
        [0.122, 0.368],
        [0.145, 0.386],
        [0.157, 0.414],
    ];
    contour.extend(bas.map(|[h, y]| [h, (y - 0.516) / plan.haut[1]]));
    let m = contour.len();
    let normales: Vec<V> = (0..m)
        .map(|i| {
            let (a, p, b) = (contour[(i + m - 1) % m], contour[i], contour[(i + 1) % m]);
            let avant = unite([p[1] - a[1], a[0] - p[0], 0.]);
            let apres = unite([b[1] - p[1], p[0] - b[0], 0.]);
            let n = unite(plus(avant, apres));
            plan.n(n[0], n[1], 0.)
        })
        .collect();
    let plaque = ouvrir(p, "planche-grain", 7.375, PEINTURE, "planche");
    let t = &mut p[plaque].triangles;
    let (centre, dos) = (plan.p(0., -0.018, 0.), plan.p(0., -0.018, -0.0064));
    let bord = |i: usize, j: usize| {
        let a = PI * j as f64 / 6.;
        let (retrait, fond) = (0.0032 * (1. - sin(a)), -0.0032 * (1. - cos(a)));
        plus(
            plan.p(contour[i][0], contour[i][1], fond),
            fois(normales[i], -retrait),
        )
    };
    let normale = |i: usize, k: usize| {
        let a = PI * k as f64 / 6.;
        unite(plus(fois(normales[i], sin(a)), fois(plan.face, cos(a))))
    };
    for i in 0..m {
        let k = (i + 1) % m;
        ranger(t, [centre, bord(i, 0), bord(k, 0)], [plan.face; 3]);
        ranger(t, [dos, bord(k, 6), bord(i, 6)], [fois(plan.face, -1.); 3]);
        for j in 0..6 {
            let (a, b, c, d) = (bord(i, j), bord(k, j), bord(k, j + 1), bord(i, j + 1));
            ranger(
                t,
                [a, d, c],
                [normale(i, j), normale(i, j + 1), normale(k, j + 1)],
            );
            ranger(
                t,
                [a, c, b],
                [normale(i, j), normale(k, j + 1), normale(k, j)],
            );
        }
    }
    contour
}
/// Suite pseudo-aléatoire stable dans [0, 1[.
fn hasard(i: u32) -> f64 {
    let n = (i ^ 0x0135_c0de).wrapping_mul(1597334677);
    let n = (n ^ (n >> 16)).wrapping_mul(2246822519);
    f64::from(n ^ (n >> 13)) / 4294967296.
}
/// Grain très bas dans la peinture, hors des instruments.
fn grain(p: &mut Vec<Peau>, plan: &Repere, contour: &[[f64; 2]]) {
    let piece = ouvrir(
        p,
        "planche-grain-relief",
        7.375,
        PEINTURE.map(|v| v * 1.45),
        "planche",
    );
    let t = &mut p[piece].triangles;
    let dedans = |h: f64, v: f64| {
        contour.iter().enumerate().all(|(i, p)| {
            let q = contour[(i + 1) % contour.len()];
            (q[0] - p[0]) * (v - p[1]) - (q[1] - p[1]) * (h - p[0]) > 0.00008
        })
    };
    let mut grains = 0;
    for i in 0..2400 {
        if grains >= 480 {
            break;
        }
        let h = (hasard(i * 5) * 2. - 1.) * 0.155;
        let v = (hasard(i * 5 + 1) * 0.23 - 0.155) / plan.haut[1];
        if !dedans(h, v) {
            continue;
        }
        let p = plan.p(h, v, 0.000025);
        if CADRANS
            .iter()
            .any(|c| hypot2(p[1] - c.centre[1], p[2] - c.centre[2]) < c.r + 0.003)
        {
            continue;
        }
        let r = 0.0004 + hasard(i * 5 + 2) * 0.0005;
        let a = TAU * hasard(i * 5 + 3);
        let sommet = plan.p(h, v, 0.00012 + hasard(i * 5 + 4) * 0.00008);
        let base = [0., 1., 2.].map(|j| {
            let a = a + j * TAU / 3.;
            plan.p(h + r * cos(a), v + r * sin(a), 0.000025)
        });
        for j in 0..3 {
            triangle(t, [sommet, base[j], base[(j + 1) % 3]], None);
        }
        ranger(t, [base[2], base[1], base[0]], [fois(plan.face, -1.); 3]);
        grains += 1;
    }
}
fn visser(p: &mut Vec<Peau>, plan: &Repere) {
    let attaches = [
        [-0.0598115, 0.5453176, 0.94],
        [0.0644368, 0.5444311, 0.75],
        [-0.0745162, 0.4736384, 1.12],
        [0.073151, 0.4740694, 1.12],
        [-0.1206719, 0.5114111, 0.70],
    ];
    for (i, [z, y, echelle]) in attaches.into_iter().enumerate() {
        let f = Repere {
            centre: plan.p(z, (y - 0.516) / plan.haut[1], 0.0003),
            echelle,
            ..*plan
        };
        let nom = |s: &str| format!("vis-{}-{s}", i + 1);
        let bague = [
            [0.003, 0.],
            [0.0059, 0.],
            [0.0062, 0.0004],
            [0.0056, 0.0011],
            [0.0032, 0.0008],
        ];
        let k = ouvrir(p, nom("cuvette"), 7.375, NOIR, "planche");
        tourner(&mut p[k].triangles, &f, &bague, 24);
        let tete = [
            [0.00125, 0.00015],
            [0.0028, 0.00015],
            [0.0031, 0.0007],
            [0.0028, 0.00125],
            [0.00125, 0.00125],
            [0.00125, 0.00035],
        ];
        let k = ouvrir(p, nom("tete"), 1.125, [0.085, 0.072, 0.057], "planche");
        tourner(&mut p[k].triangles, &f, &tete, 24);
        let k = ouvrir(p, nom("fente"), 7., [0.004, 0.0035, 0.003], "planche");
        disque(&mut p[k].triangles, &f, 0.00125, 0.0002, 24);
    }
}

/// Angle d’une valeur, de l’aiguille au repos à la butée.
fn angle(part: f64, total: f64) -> f64 {
    -2.36 + 4.72 * part / total
}
/// Graduations, chiffres et zone rouge du cadran.
fn encrer(p: &mut Vec<Peau>, c: &Cadran, f: &Repere, r_ext: f64, fond: f64) {
    let grand = c.id == "tours";
    let polaire = |r: f64, a: f64| [r * sin(a), r * cos(a)];
    let graduations = ouvrir(p, format!("{}-graduations", c.id), 7., IVOIRE, "planche");
    let chiffres = ouvrir(p, format!("{}-chiffres", c.id), 7., IVOIRE, "planche");
    let rouge = if grand {
        ouvrir(p, "tours-zone-rouge", 7., [0.363, 0.033, 0.010], "planche")
    } else {
        graduations
    };
    for i in 0..=c.divisions {
        let a = angle(i as f64, c.divisions as f64);
        let long = i % if grand { 5 } else { 4 } == 0;
        let (retrait, largeur) = match (grand, long) {
            (true, true) => (0.0059, 0.00084),
            (true, false) => (0.0028, 0.00044),
            (false, true) => (0.0038, 0.00060),
            (false, false) => (0.00175, 0.00038),
        };
        let encre = if grand && i >= 60 { rouge } else { graduations };
        let (de, vers) = (polaire(r_ext - retrait, a), polaire(r_ext, a));
        segment(
            &mut p[encre].triangles,
            f,
            de,
            vers,
            largeur,
            fond + 0.00012,
        );
    }
    let z = fond + 0.00015;
    if grand {
        // Bande rouge étroite de 12000 à 13000, sans déplacer l’échelle.
        for i in 0..10 {
            let a = |i: usize| -2.36 + 4.72 * 12. / 13. + 4.72 / 13. * i as f64 / 10.;
            let r = r_ext + 0.0013;
            let t = &mut p[rouge].triangles;
            segment(
                t,
                f,
                polaire(r, a(i)),
                polaire(r, a(i + 1)),
                0.0007,
                fond + 0.00014,
            );
        }
        for i in 0..=13 {
            let encre = if i >= 12 { rouge } else { chiffres };
            let place = polaire(0.0332, angle(f64::from(i), 13.));
            texte(
                &mut p[encre].triangles,
                f,
                &i.to_string(),
                place,
                0.0050,
                z,
                None,
            );
        }
        let t = &mut p[chiffres].triangles;
        texte(t, f, "X1000", [0., -0.027], 0.0030, z, None);
        texte(t, f, "TR/MIN", [0., -0.032], 0.0026, z, None);
        return;
    }
    let (valeurs, nom, unite): (&[f64], _, _) = if c.id == "eau" {
        (&[40., 80., 120.], "EAU", "°C")
    } else {
        (&[0., 2., 4., 6., 8.], "HUILE", "BAR")
    };
    let t = &mut p[chiffres].triangles;
    for valeur in valeurs {
        let place = polaire(c.r * 0.55, angle(valeur - c.min, c.max - c.min));
        texte(t, f, &valeur.to_string(), place, 0.0034, z, Some(0.00036));
    }
    texte(t, f, nom, [0., -0.0065], 0.0024, z, None);
    texte(t, f, unite, [0., -0.0105], 0.0025, z, None);
}

pub fn creer() -> Vec<Peau> {
    let mut p = Vec::new();
    let plan = Repere::nouveau([0.608, 0.516, 0.]);
    let contour = planche(&mut p, &plan);
    grain(&mut p, &plan, &contour);
    visser(&mut p, &plan);
    for c in &CADRANS {
        let (r, pas, f) = (c.r, c.pas, Repere::nouveau(c.centre));
        let grand = c.id == "tours";
        let (bord, fond) = (if grand { 0.00275 } else { 0.00172 }, -0.0032);
        let nom = |s: &str| format!("{}-{s}", c.id);
        let boitier = [
            [r - 0.001, -0.012],
            [r, -0.010],
            [r, -0.0008],
            [r - bord, -0.0004],
            [r - bord - 0.0003, fond],
            [r - 0.003, -0.011],
        ];
        let k = ouvrir(&mut p, nom("boitier"), 7., NOIR, "planche");
        tourner(&mut p[k].triangles, &f, &boitier, pas);
        let lunette = [
            [r - 0.0004, -0.0010],
            [r, -0.0003],
            [r, 0.0003],
            [r - bord * 0.24, 0.0011],
            [r - bord * 0.5, 0.0015],
            [r - bord * 0.76, 0.0011],
            [r - bord, 0.00035],
            [r - bord, -0.0010],
        ];
        let k = ouvrir(&mut p, nom("lunette"), 1.25, ALU, "planche");
        tourner(&mut p[k].triangles, &f, &lunette, pas);
        let k = ouvrir(&mut p, nom("fond"), 7., [0.016, 0.014, 0.011], "planche");
        disque(&mut p[k].triangles, &f, r - bord + 0.00005, fond, pas);
        let rehaut = [
            [r - bord, -0.0011],
            [r - bord, fond],
            [r - bord - 0.0012, fond],
            [r - bord - 0.0008, -0.0015],
        ];
        let k = ouvrir(&mut p, nom("rehaut"), 7., [0.012, 0.010, 0.0075], "planche");
        tourner(&mut p[k].triangles, &f, &rehaut, pas);
        let r_ext = r - bord - if grand { 0.0023 } else { 0.00135 };
        encrer(&mut p, c, &f, r_ext, fond);

        let groupe = format!("aiguille-{}", c.id);
        let (longueur, l) = if grand {
            (0.0435, 0.00152)
        } else {
            (r * 0.77, 0.00087)
        };
        let queue = -if grand { 0.017 } else { 0.0054 };
        let hanche = 0.006 * if grand { 1. } else { 0.5 };
        let contour = [
            [-l, queue],
            [l, queue],
            [l * 0.72, hanche],
            [l * 0.33, longueur * 0.88],
            [0., longueur],
            [-l * 0.33, longueur * 0.88],
            [-l * 0.72, hanche],
        ];
        let k = ouvrir(&mut p, nom("aiguille"), 16., [0.95, 0.171, 0.013], &groupe);
        volume(&mut p[k].triangles, &f, &contour, -0.00015, 0.0011);
        let rm = if grand { 0.0055 } else { 0.0025 };
        // Le bras orange passe devant le moyeu.
        let moyeu = [
            [0., -0.0017],
            [rm * 0.9, -0.0017],
            [rm, -0.0011],
            [rm * 0.93, -0.0003],
            [rm * 0.70, 0.],
            [0., 0.],
        ];
        let k = ouvrir(&mut p, nom("moyeu"), 7., [0.005, 0.005, 0.0045], &groupe);
        tourner(&mut p[k].triangles, &f, &moyeu, if grand { 40 } else { 28 });
    }
    p
}
