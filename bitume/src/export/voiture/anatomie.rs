//! Tête, vêtements et membres paramétriques de FERRO World (ferro-human.js).
use crate::export::outils::*;

#[derive(Clone, Copy)]
pub(super) struct Os(pub usize, pub usize, pub f64);
#[derive(Default)]
pub(super) struct Corps {
    pub positions: Vec<V>,
    pub normales: Vec<V>,
    pub indices: Vec<[usize; 3]>,
    pub os: Vec<Os>,
    pub matieres: Vec<u8>,
}

fn borner(v: f64, a: f64, b: f64) -> f64 {
    max(a, min(b, v))
}
fn unite(v: f64) -> f64 {
    borner(v, 0., 1.)
}
fn lisse(a: f64, b: f64, x: f64) -> f64 {
    let t = unite((x - a) / (b - a));
    t * t * (3. - 2. * t)
}

/// Interpolation cubique qui garde la forme : la colonne 0 porte la hauteur, les autres sont interpolées.
fn profil<const N: usize>(y: f64, rangs: &[[f64; N]]) -> [f64; N] {
    if y <= rangs[0][0] {
        return rangs[0];
    }
    let fin = rangs.len() - 1;
    let mut i = 1;
    while i < fin && y > rangs[i][0] {
        i += 1;
    }
    let (a, b) = (rangs[i - 1], rangs[i]);
    let h = b[0] - a[0];
    let t = unite((y - a[0]) / h);
    let pente = |j: usize, k: usize| {
        if j == 0 {
            return (rangs[1][k] - rangs[0][k]) / (rangs[1][0] - rangs[0][0]);
        }
        let h0 = rangs[j][0] - rangs[j - 1][0];
        let d0 = (rangs[j][k] - rangs[j - 1][k]) / h0;
        if j == fin {
            return d0;
        }
        let h1 = rangs[j + 1][0] - rangs[j][0];
        let d1 = (rangs[j + 1][k] - rangs[j][k]) / h1;
        if d0 * d1 <= 0. {
            return 0.;
        }
        3. * (h0 + h1) / ((2. * h1 + h0) / d0 + (h1 + 2. * h0) / d1)
    };
    let mut r = [y; N];
    for k in 1..N {
        let n = (2. * t * t * t - 3. * t * t + 1.) * a[k]
            + (t * t * t - 2. * t * t + t) * h * pente(i - 1, k)
            + (-2. * t * t * t + 3. * t * t) * b[k]
            + (t * t * t - t * t) * h * pente(i, k);
        r[k] = borner(n, min(a[k], b[k]), max(a[k], b[k]));
    }
    r
}

struct Bande {
    bas: f64,
    haut: f64,
    rangs: usize,
    cotes: usize,
    matiere: u8,
}
struct Boule {
    os: Os,
    rangs: usize,
    cotes: usize,
    inclinaison: f64,
}

impl Corps {
    fn sommet(&mut self, p: V, os: Os, matiere: u8) -> usize {
        self.positions.push(p);
        self.os.push(os);
        self.matieres.push(matiere);
        self.positions.len() - 1
    }
    fn surface(&mut self, b: Bande, point: impl Fn(f64, f64) -> V, os: impl Fn(f64) -> Os) {
        let debut = self.positions.len();
        let hauteur = |j: usize| b.bas + (b.haut - b.bas) * j as f64 / b.rangs as f64;
        for j in 0..=b.rangs {
            let y = hauteur(j);
            for i in 0..b.cotes {
                let angle = i as f64 * PI * 2. / b.cotes as f64;
                self.sommet(point(y, angle), os(y), b.matiere);
            }
        }
        for j in 0..b.rangs {
            for i in 0..b.cotes {
                let a = debut + j * b.cotes + i;
                let c = debut + j * b.cotes + (i + 1) % b.cotes;
                let (e, d) = (a + b.cotes, c + b.cotes);
                self.indices.extend([[a, e, c], [c, e, d]]);
            }
        }
        for (j, bas) in [(0, true), (b.rangs, false)] {
            let mut p = [0.; 3];
            for i in 0..b.cotes {
                for (k, v) in p.iter_mut().enumerate() {
                    *v += self.positions[debut + j * b.cotes + i][k] / b.cotes as f64;
                }
            }
            let centre = self.sommet(p, os(hauteur(j)), b.matiere);
            for i in 0..b.cotes {
                let a = debut + j * b.cotes + i;
                let c = debut + j * b.cotes + (i + 1) % b.cotes;
                self.indices
                    .push(if bas { [centre, a, c] } else { [centre, c, a] });
            }
        }
    }
    fn ellipsoide(&mut self, centre: V, rayons: V, b: Boule) {
        let debut = self.positions.len();
        let (ct, st) = (cos(b.inclinaison), sin(b.inclinaison));
        for j in 0..=b.rangs {
            for i in 0..b.cotes {
                let v = j as f64 * PI / b.rangs as f64;
                let u = i as f64 * PI * 2. / b.cotes as f64;
                let x = rayons[0] * sin(v) * cos(u);
                let y = rayons[1] * cos(v);
                let z = rayons[2] * sin(v) * sin(u);
                let p = [
                    centre[0] + ct * x - st * y,
                    centre[1] + st * x + ct * y,
                    centre[2] + z,
                ];
                self.sommet(p, b.os, 0);
            }
        }
        for j in 0..b.rangs {
            for i in 0..b.cotes {
                let a = debut + j * b.cotes + i;
                let c = debut + j * b.cotes + (i + 1) % b.cotes;
                let (e, d) = (a + b.cotes, c + b.cotes);
                if j > 0 {
                    self.indices.push([a, d, e]);
                }
                if j < b.rangs - 1 {
                    self.indices.push([a, c, d]);
                }
            }
        }
    }
    fn normaliser(mut self) -> Self {
        self.normales = vec![[0.; 3]; self.positions.len()];
        for ids in &self.indices {
            let [a, b, c] = ids.map(|j| self.positions[j]);
            let n = croix(sous(b, a), sous(c, a));
            for &j in ids {
                self.normales[j] = plus(self.normales[j], n);
            }
        }
        for n in &mut self.normales {
            let l = longueur(*n);
            *n = if l > 1e-10 {
                n.map(|v| v / l)
            } else {
                [0., 1., 0.]
            };
        }
        self
    }
}

pub(super) fn tete() -> Corps {
    const FORME: [[f64; 4]; 10] = [
        [1.525, 0.028, 0.028, 0.018],
        [1.55, 0.057, 0.049, 0.026],
        [1.585, 0.079, 0.066, 0.021],
        [1.625, 0.091, 0.080, 0.008],
        [1.67, 0.095, 0.086, 0.0],
        [1.71, 0.093, 0.083, -0.002],
        [1.75, 0.092, 0.078, -0.007],
        [1.79, 0.080, 0.067, -0.012],
        [1.815, 0.055, 0.047, -0.015],
        [1.827, 0.006, 0.006, -0.015],
    ];
    let g = |x: f64, y: f64, cx: f64, cy: f64, sx: f64, sy: f64| {
        exp(-(pow((x - cx) / sx, 2.) + pow((y - cy) / sy, 2.)))
    };
    let tete = |_| Os(1, 1, 0.);
    let mut m = Corps::default();
    m.surface(
        Bande {
            bas: 1.525,
            haut: 1.827,
            rangs: 32,
            cotes: 40,
            matiere: 0,
        },
        |y, a| {
            let [_, rx, rz, cz] = profil(y, &FORME);
            let x = rx * cos(a);
            let avant = pow(max(0., sin(a)), 6.);
            let mut z = cz + rz * sin(a);
            z += avant
                * (0.023 * g(x, y, 0., 1.669, 0.022, 0.030)
                    + 0.010 * g(x, y, 0., 1.703, 0.015, 0.042)
                    + 0.008 * g(x, y, -0.054, 1.660, 0.026, 0.023)
                    + 0.008 * g(x, y, 0.054, 1.660, 0.026, 0.023)
                    - 0.010 * g(x, y, -0.038, 1.703, 0.021, 0.013)
                    - 0.010 * g(x, y, 0.038, 1.703, 0.021, 0.013)
                    + 0.009 * g(x, y, 0., 1.611, 0.036, 0.008)
                    - 0.003 * g(x, y, 0., 1.617, 0.040, 0.003));
            [x, y, z]
        },
        tete,
    );
    for cote in [-1., 1.] {
        let oreille = Boule {
            os: Os(1, 1, 0.),
            rangs: 10,
            cotes: 16,
            inclinaison: 0.,
        };
        m.ellipsoide(
            [cote * 0.097, 1.669, -0.008],
            [0.014, 0.034, 0.020],
            oreille,
        );
    }
    m.surface(
        Bande {
            bas: 1.465,
            haut: 1.555,
            rangs: 8,
            cotes: 24,
            matiere: 0,
        },
        |y, a| {
            let rx = 0.053 + lisse(1.51, 1.555, y) * 0.009;
            [rx * cos(a), y, 0.004 + 0.050 * sin(a)]
        },
        tete,
    );
    m.normaliser()
}

/// Chemise, pantalon, bras, mains et chaussures. Matières : 0 peau, 1 haut, 2 bas, 4 chaussures.
pub(super) fn vetements() -> Corps {
    const CHEMISE: [[f64; 3]; 9] = [
        [1.035, 0.195, 0.140],
        [1.11, 0.197, 0.145],
        [1.24, 0.207, 0.150],
        [1.36, 0.219, 0.143],
        [1.43, 0.216, 0.122],
        [1.475, 0.150, 0.088],
        [1.495, 0.077, 0.066],
        [1.512, 0.070, 0.064],
        [1.532, 0.067, 0.061],
    ];
    const BASSIN: [[f64; 3]; 3] = [
        [0.87, 0.158, 0.108],
        [0.95, 0.185, 0.127],
        [1.035, 0.195, 0.140],
    ];
    const MANCHE: [[f64; 3]; 9] = [
        [0.955, 0.045, 0.049],
        [1.04, 0.053, 0.058],
        [1.12, 0.058, 0.063],
        [1.19, 0.057, 0.062],
        [1.30, 0.069, 0.076],
        [1.40, 0.070, 0.076],
        [1.43, 0.061, 0.068],
        [1.465, 0.036, 0.043],
        [1.485, 0.012, 0.018],
    ];
    const JAMBE: [[f64; 3]; 7] = [
        [0.145, 0.058, 0.065],
        [0.29, 0.072, 0.082],
        [0.45, 0.078, 0.086],
        [0.54, 0.080, 0.088],
        [0.72, 0.096, 0.107],
        [0.88, 0.103, 0.115],
        [1.0, 0.102, 0.119],
    ];
    const CHAUSSURE: [[f64; 4]; 6] = [
        [0.005, 0.052, 0.110, 0.027],
        [0.020, 0.059, 0.126, 0.035],
        [0.052, 0.060, 0.124, 0.032],
        [0.088, 0.055, 0.105, 0.023],
        [0.115, 0.047, 0.071, 0.010],
        [0.145, 0.041, 0.052, 0.],
    ];
    let mut m = Corps::default();
    let bande = |bas, haut, rangs, cotes, matiere| Bande {
        bas,
        haut,
        rangs,
        cotes,
        matiere,
    };
    let torse = |_| Os(0, 0, 0.);
    m.surface(
        bande(1.035, 1.532, 26, 28, 1),
        |y, a| {
            let [_, rx, rz] = profil(y, &CHEMISE);
            let pli = 0.0015 * sin(y * 58. + a * 3.) * sin(a * 5.);
            [
                (rx + pli) * cos(a),
                y - 0.018 * lisse(1.475, 1.532, y) * pow(max(0., sin(a)), 2.),
                (rz + pli) * sin(a),
            ]
        },
        torse,
    );
    m.surface(
        bande(0.87, 1.035, 10, 28, 2),
        |y, a| {
            let [_, rx, rz] = profil(y, &BASSIN);
            [rx * cos(a), y, rz * sin(a)]
        },
        torse,
    );
    for cote in [-1., 1.] {
        let [bras, avant_bras, cuisse, tibia, pied] = if cote > 0. {
            [3, 19, 5, 17, 21]
        } else {
            [2, 18, 4, 16, 20]
        };
        m.surface(
            bande(0.955, 1.485, 30, 18, 1),
            |y, a| {
                let [_, rx, rz] = profil(y, &MANCHE);
                let t = unite((1.43 - y) / 0.24);
                let bas = unite((1.19 - y) / 0.24);
                let cx = cote
                    * (if y > 1.43 {
                        0.235 - 0.085 * lisse(1.43, 1.485, y)
                    } else if y < 1.19 {
                        0.255 + 0.005 * bas
                    } else {
                        0.235 + 0.020 * t
                    });
                let cz = 0.015 * bas;
                let pli = 0.0012 * sin(y * 65. + a * 3.);
                [
                    cx + (rx + pli) * cos(a),
                    y - 0.026 * lisse(1.27, 1.43, y) * pow(max(0., cote * cos(a)), 2.),
                    cz + (rz + pli) * sin(a),
                ]
            },
            |y| {
                if y > 1.40 {
                    Os(bras, 0, lisse(1.40, 1.485, y) * 0.95)
                } else {
                    Os(bras, avant_bras, 1. - lisse(1.135, 1.245, y))
                }
            },
        );
        let boule = |rangs, cotes, inclinaison| Boule {
            os: Os(avant_bras, avant_bras, 0.),
            rangs,
            cotes,
            inclinaison,
        };
        m.ellipsoide(
            [cote * 0.26, 0.910, 0.015],
            [0.042, 0.057, 0.024],
            boule(10, 16, 0.),
        );
        for (longueur, ecart) in [
            (0.045, -0.027),
            (0.057, -0.009),
            (0.054, 0.010),
            (0.043, 0.027),
        ] {
            m.ellipsoide(
                [cote * (0.26 + ecart), 0.861 - longueur / 2., 0.018],
                [0.0095, longueur / 2. + 0.009, 0.0105],
                boule(7, 8, 0.),
            );
        }
        m.ellipsoide(
            [cote * 0.216, 0.900, 0.026],
            [0.012, 0.030, 0.014],
            boule(10, 12, cote * 0.42),
        );
        m.surface(
            bande(0.145, 1.0, 32, 20, 2),
            |y, a| {
                let [_, rx, rz] = profil(y, &JAMBE);
                let pli = 0.0014 * sin(y * 52. + a * 4.);
                [cote * 0.105 + (rx + pli) * cos(a), y, (rz + pli) * sin(a)]
            },
            |y| {
                if y > 0.88 {
                    Os(cuisse, 0, lisse(0.88, 1.0, y) * 0.7)
                } else {
                    Os(cuisse, tibia, 1. - lisse(0.465, 0.575, y))
                }
            },
        );
        m.surface(
            bande(0.005, 0.145, 12, 20, 4),
            |y, a| {
                let [_, rx, rz, cz] = profil(y, &CHAUSSURE);
                [
                    cote * 0.105 + rx * cos(a) * (1. - 0.08 * max(0., sin(a))),
                    y,
                    cz + rz * sin(a),
                ]
            },
            |_| Os(pied, pied, 0.),
        );
    }
    m.normaliser()
}
