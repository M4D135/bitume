//! Corps humains d'EMPRISE : anneaux, ellipsoïdes et deux os par sommet, à la résolution demandée.
use super::{V3, borner, lisse};
use crate::circuit::{max, min};
use ferro::fmath::{
    hypot3,
    v8::{cos, exp, pow, sin},
};
use std::f64::consts::PI;

/// Os principal, second os et poids de celui-ci.
pub(super) type Attache = (u8, u8, f64);
#[derive(Clone, Debug, Default)]
pub(super) struct Surface {
    pub positions: Vec<V3>,
    pub normales: Vec<V3>,
    pub indices: Vec<usize>,
    pub attaches: Vec<Attache>,
    /// 0 peau, 1 haut, 2 bas, 4 chaussures.
    pub matieres: Vec<u8>,
}
/// Anneaux et côtés de chaque partie.
#[derive(Clone, Copy, Debug)]
pub(super) struct Resolution {
    pub chemise: [usize; 2],
    pub bassin: [usize; 2],
    pub bras: [usize; 2],
    pub paume: [usize; 2],
    /// Doigts et pouce, absents de loin.
    pub doigts: Option<[usize; 2]>,
    pub jambe: [usize; 2],
    pub chaussure: [usize; 2],
    pub tete: [usize; 2],
    pub oreille: Option<[usize; 2]>,
    pub cou: [usize; 2],
}
pub(super) const RESOLUTIONS: [Resolution; 2] = [
    Resolution {
        chemise: [10, 16],
        bassin: [4, 16],
        bras: [12, 10],
        paume: [5, 8],
        doigts: Some([3, 5]),
        jambe: [14, 10],
        chaussure: [5, 10],
        tete: [18, 22],
        oreille: Some([4, 6]),
        cou: [3, 12],
    },
    Resolution {
        chemise: [5, 7],
        bassin: [1, 7],
        bras: [4, 5],
        paume: [3, 4],
        doigts: None,
        jambe: [5, 5],
        chaussure: [2, 6],
        tete: [6, 9],
        oreille: None,
        cou: [1, 6],
    },
];
pub(super) const YEUX: [V3; 2] = [[-0.038, 1.701, 0.078], [0.038, 1.701, 0.078]];
pub(super) const SOURCILS: [V3; 2] = [[-0.038, 1.719, 0.079], [0.038, 1.719, 0.079]];

/// Hauteur, rayons en x et z, décalage en z.
type Profil = [[f64; 4]];
const CHEMISE: &Profil = &[
    [1.035, 0.195, 0.140, 0.],
    [1.11, 0.197, 0.145, 0.],
    [1.24, 0.207, 0.150, 0.],
    [1.36, 0.219, 0.143, 0.],
    [1.43, 0.216, 0.122, 0.],
    [1.475, 0.150, 0.088, 0.],
    [1.495, 0.077, 0.066, 0.],
    [1.512, 0.070, 0.064, 0.],
    [1.532, 0.067, 0.061, 0.],
];
const BASSIN: &Profil = &[
    [0.87, 0.158, 0.108, 0.],
    [0.95, 0.185, 0.127, 0.],
    [1.035, 0.195, 0.140, 0.],
];
const BRAS: &Profil = &[
    [0.955, 0.045, 0.049, 0.],
    [1.04, 0.053, 0.058, 0.],
    [1.12, 0.058, 0.063, 0.],
    [1.19, 0.057, 0.062, 0.],
    [1.30, 0.069, 0.076, 0.],
    [1.40, 0.070, 0.076, 0.],
    [1.43, 0.061, 0.068, 0.],
    [1.465, 0.036, 0.043, 0.],
    [1.485, 0.012, 0.018, 0.],
];
const JAMBE: &Profil = &[
    [0.145, 0.058, 0.065, 0.],
    [0.29, 0.072, 0.082, 0.],
    [0.45, 0.078, 0.086, 0.],
    [0.54, 0.080, 0.088, 0.],
    [0.72, 0.096, 0.107, 0.],
    [0.88, 0.103, 0.115, 0.],
    [1.0, 0.102, 0.119, 0.],
];
const CHAUSSURE: &Profil = &[
    [0.005, 0.052, 0.110, 0.027],
    [0.020, 0.059, 0.126, 0.035],
    [0.052, 0.060, 0.124, 0.032],
    [0.088, 0.055, 0.105, 0.023],
    [0.115, 0.047, 0.071, 0.010],
    [0.145, 0.041, 0.052, 0.],
];
const TETE: &Profil = &[
    [1.525, 0.028, 0.028, 0.018],
    [1.55, 0.057, 0.049, 0.026],
    [1.585, 0.079, 0.066, 0.021],
    [1.625, 0.091, 0.080, 0.008],
    [1.67, 0.095, 0.086, 0.],
    [1.71, 0.093, 0.083, -0.002],
    [1.75, 0.092, 0.078, -0.007],
    [1.79, 0.080, 0.067, -0.012],
    [1.815, 0.055, 0.047, -0.015],
    [1.827, 0.006, 0.006, -0.015],
];

/// Interpolation cubique qui garde la forme du profil.
fn profil(y: f64, r: &Profil) -> V3 {
    let fin = r.len() - 1;
    if y <= r[0][0] {
        return [r[0][1], r[0][2], r[0][3]];
    }
    let i = (1..fin).find(|&i| y <= r[i][0]).unwrap_or(fin);
    let (a, b) = (r[i - 1], r[i]);
    let h = b[0] - a[0];
    let t = borner((y - a[0]) / h, 0., 1.);
    let pente = |j: usize, k: usize| {
        let d = |j: usize| (r[j + 1][k] - r[j][k]) / (r[j + 1][0] - r[j][0]);
        if j == 0 {
            return d(0);
        }
        if j == fin {
            return d(fin - 1);
        }
        let (h0, h1) = (r[j][0] - r[j - 1][0], r[j + 1][0] - r[j][0]);
        let (d0, d1) = (d(j - 1), d(j));
        if d0 * d1 <= 0. {
            0.
        } else {
            3. * (h0 + h1) / ((2. * h1 + h0) / d0 + (h1 + 2. * h0) / d1)
        }
    };
    std::array::from_fn(|k| {
        let k = k + 1;
        let v = a[k];
        let n = (2. * t * t * t - 3. * t * t + 1.) * v
            + (t * t * t - 2. * t * t + t) * h * pente(i - 1, k)
            + (-2. * t * t * t + 3. * t * t) * b[k]
            + (t * t * t - t * t) * h * pente(i, k);
        borner(n, min(v, b[k]), max(v, b[k]))
    })
}

struct Gaine<'a> {
    bas: f64,
    haut: f64,
    taille: [usize; 2],
    matiere: u8,
    /// Ferme les deux bouts.
    fond: bool,
    attache: &'a dyn Fn(f64) -> Attache,
}
impl Surface {
    fn sommet(&mut self, p: V3, attache: Attache, matiere: u8) -> usize {
        self.positions.push(p);
        self.attaches.push(attache);
        self.matieres.push(matiere);
        self.positions.len() - 1
    }
    /// Anneaux empilés de `bas` à `haut`.
    fn gaine(&mut self, g: &Gaine, point: impl Fn(f64, f64) -> V3) {
        let [rangs, cotes] = g.taille;
        let debut = self.positions.len();
        let hauteur = |j: usize| g.bas + (g.haut - g.bas) * j as f64 / rangs as f64;
        for j in 0..=rangs {
            let y = hauteur(j);
            for i in 0..cotes {
                let a = i as f64 * PI * 2. / cotes as f64;
                self.sommet(point(y, a), (g.attache)(y), g.matiere);
            }
        }
        let rang = |j: usize, i: usize| debut + j * cotes + i % cotes;
        for j in 0..rangs {
            for i in 0..cotes {
                let (a, c) = (rang(j, i), rang(j, i + 1));
                let (b, d) = (a + cotes, c + cotes);
                self.indices.extend([a, b, c, c, b, d]);
            }
        }
        if !g.fond {
            return;
        }
        for (j, dessous) in [(0, true), (rangs, false)] {
            let mut p = [0.; 3];
            for i in 0..cotes {
                let q = self.positions[rang(j, i)];
                for k in 0..3 {
                    p[k] += q[k] / cotes as f64;
                }
            }
            let centre = self.sommet(p, (g.attache)(hauteur(j)), g.matiere);
            for i in 0..cotes {
                let (a, b) = (rang(j, i), rang(j, i + 1));
                self.indices.extend(if dessous {
                    [centre, a, b]
                } else {
                    [centre, b, a]
                });
            }
        }
    }
    fn ellipsoide(&mut self, c: V3, r: V3, os: u8, tour: f64, [rangs, cotes]: [usize; 2]) {
        let debut = self.positions.len();
        let (ct, st) = (cos(tour), sin(tour));
        for j in 0..=rangs {
            for i in 0..cotes {
                let v = j as f64 * PI / rangs as f64;
                let u = i as f64 * PI * 2. / cotes as f64;
                let x = r[0] * sin(v) * cos(u);
                let y = r[1] * cos(v);
                let z = r[2] * sin(v) * sin(u);
                let p = [c[0] + ct * x - st * y, c[1] + st * x + ct * y, c[2] + z];
                self.sommet(p, (os, os, 0.), 0);
            }
        }
        for j in 0..rangs {
            for i in 0..cotes {
                let a = debut + j * cotes + i;
                let c = debut + j * cotes + (i + 1) % cotes;
                let (b, d) = (a + cotes, c + cotes);
                if j > 0 {
                    self.indices.extend([a, d, b]);
                }
                if j < rangs - 1 {
                    self.indices.extend([a, c, d]);
                }
            }
        }
    }
    fn lisser(mut self) -> Self {
        let mut normales = vec![[0.; 3]; self.positions.len()];
        for t in self.indices.chunks_exact(3) {
            let [a, b, c] = [t[0], t[1], t[2]].map(|i| self.positions[i]);
            let u: V3 = std::array::from_fn(|k| b[k] - a[k]);
            let v: V3 = std::array::from_fn(|k| c[k] - a[k]);
            let n = [
                u[1] * v[2] - u[2] * v[1],
                u[2] * v[0] - u[0] * v[2],
                u[0] * v[1] - u[1] * v[0],
            ];
            for &i in t {
                for k in 0..3 {
                    normales[i][k] += n[k];
                }
            }
        }
        for n in &mut normales {
            let l = hypot3(n[0], n[1], n[2]);
            *n = if l > 1e-10 {
                n.map(|v| v / l)
            } else {
                [0., 1., 0.]
            };
        }
        self.normales = normales;
        self
    }
}
fn carre(x: f64) -> f64 {
    x * x
}

/// Corps habillé : chemise, bassin, puis bras, main, jambe et chaussure de chaque côté.
pub(super) fn corps(r: &Resolution) -> Surface {
    let mut m = Surface::default();
    let torse = &|_: f64| (0, 0, 0.);
    m.gaine(
        &Gaine {
            bas: 1.035,
            haut: 1.532,
            taille: r.chemise,
            matiere: 1,
            fond: false,
            attache: torse,
        },
        |y, a| {
            let [rx, rz, _] = profil(y, CHEMISE);
            let pli = 0.0015 * sin(y * 58. + a * 3.) * sin(a * 5.);
            [
                (rx + pli) * cos(a),
                y - 0.018 * lisse(1.475, 1.532, y) * carre(max(0., sin(a))),
                (rz + pli) * sin(a),
            ]
        },
    );
    m.gaine(
        &Gaine {
            bas: 0.87,
            haut: 1.035,
            taille: r.bassin,
            matiere: 2,
            fond: true,
            attache: torse,
        },
        |y, a| {
            let [rx, rz, _] = profil(y, BASSIN);
            [rx * cos(a), y, rz * sin(a)]
        },
    );
    for (cote, bras, avant_bras, cuisse, tibia, pied) in
        [(-1., 2, 18, 4, 16, 20), (1., 3, 19, 5, 17, 21)]
    {
        m.gaine(
            &Gaine {
                bas: 0.955,
                haut: 1.485,
                taille: r.bras,
                matiere: 1,
                fond: false,
                attache: &|y| {
                    if y > 1.40 {
                        (bras, 0, lisse(1.40, 1.485, y) * 0.95)
                    } else {
                        (bras, avant_bras, 1. - lisse(1.135, 1.245, y))
                    }
                },
            },
            |y, a| {
                let [rx, rz, _] = profil(y, BRAS);
                let haut = borner((1.43 - y) / 0.24, 0., 1.);
                let bas = borner((1.19 - y) / 0.24, 0., 1.);
                let cx = cote
                    * if y > 1.43 {
                        0.235 - 0.085 * lisse(1.43, 1.485, y)
                    } else if y < 1.19 {
                        0.255 + 0.005 * bas
                    } else {
                        0.235 + 0.020 * haut
                    };
                let cz = 0.015 * bas;
                let pli = 0.0012 * sin(y * 65. + a * 3.);
                [
                    cx + (rx + pli) * cos(a),
                    y - 0.026 * lisse(1.27, 1.43, y) * carre(max(0., cote * cos(a))),
                    cz + (rz + pli) * sin(a),
                ]
            },
        );
        m.ellipsoide(
            [cote * 0.26, 0.910, 0.015],
            [0.042, 0.057, 0.024],
            avant_bras,
            0.,
            r.paume,
        );
        if let Some(doigts) = r.doigts {
            let mains = [
                (0.045, -0.027),
                (0.057, -0.009),
                (0.054, 0.010),
                (0.043, 0.027),
            ];
            for (long, ecart) in mains {
                m.ellipsoide(
                    [cote * (0.26 + ecart), 0.861 - long / 2., 0.018],
                    [0.0095, long / 2. + 0.009, 0.0105],
                    avant_bras,
                    0.,
                    doigts,
                );
            }
            m.ellipsoide(
                [cote * 0.216, 0.900, 0.026],
                [0.012, 0.030, 0.014],
                avant_bras,
                cote * 0.42,
                doigts,
            );
        }
        m.gaine(
            &Gaine {
                bas: 0.145,
                haut: 1.0,
                taille: r.jambe,
                matiere: 2,
                fond: false,
                attache: &|y| {
                    if y > 0.88 {
                        (cuisse, 0, lisse(0.88, 1.0, y) * 0.7)
                    } else {
                        (cuisse, tibia, 1. - lisse(0.465, 0.575, y))
                    }
                },
            },
            |y, a| {
                let [rx, rz, _] = profil(y, JAMBE);
                let pli = 0.0014 * sin(y * 52. + a * 4.);
                [cote * 0.105 + (rx + pli) * cos(a), y, (rz + pli) * sin(a)]
            },
        );
        m.gaine(
            &Gaine {
                bas: 0.005,
                haut: 0.145,
                taille: r.chaussure,
                matiere: 4,
                fond: true,
                attache: &|_| (pied, pied, 0.),
            },
            |y, a| {
                let [rx, rz, cz] = profil(y, CHAUSSURE);
                [
                    cote * 0.105 + rx * cos(a) * (1. - 0.08 * max(0., sin(a))),
                    y,
                    cz + rz * sin(a),
                ]
            },
        );
    }
    m.lisser()
}
/// Tête : nez, pommettes, orbites et lèvres sont des bosses gaussiennes sur le devant du crâne.
pub(super) fn tete(r: &Resolution) -> Surface {
    let mut m = Surface::default();
    let tete = &|_: f64| (1, 1, 0.);
    m.gaine(
        &Gaine {
            bas: 1.525,
            haut: 1.827,
            taille: r.tete,
            matiere: 0,
            fond: true,
            attache: tete,
        },
        |y, a| {
            let [rx, rz, cz] = profil(y, TETE);
            let x = rx * cos(a);
            let devant = pow(max(0., sin(a)), 6.);
            let g = |cx: f64, cy: f64, sx: f64, sy: f64| {
                exp(-(carre((x - cx) / sx) + carre((y - cy) / sy)))
            };
            let mut z = cz + rz * sin(a);
            z += devant
                * (0.023 * g(0., 1.669, 0.022, 0.030)
                    + 0.010 * g(0., 1.703, 0.015, 0.042)
                    + 0.008 * g(-0.054, 1.660, 0.026, 0.023)
                    + 0.008 * g(0.054, 1.660, 0.026, 0.023)
                    - 0.010 * g(-0.038, 1.703, 0.021, 0.013)
                    - 0.010 * g(0.038, 1.703, 0.021, 0.013)
                    + 0.009 * g(0., 1.611, 0.036, 0.008)
                    - 0.003 * g(0., 1.617, 0.040, 0.003));
            [x, y, z]
        },
    );
    if let Some(oreille) = r.oreille {
        for cote in [-1., 1.] {
            m.ellipsoide(
                [cote * 0.097, 1.669, -0.008],
                [0.014, 0.034, 0.020],
                1,
                0.,
                oreille,
            );
        }
    }
    m.gaine(
        &Gaine {
            bas: 1.465,
            haut: 1.555,
            taille: r.cou,
            matiere: 0,
            fond: false,
            attache: tete,
        },
        |y, a| {
            let rx = 0.053 + lisse(1.51, 1.555, y) * 0.009;
            [rx * cos(a), y, 0.004 + 0.050 * sin(a)]
        },
    );
    m.lisser()
}
