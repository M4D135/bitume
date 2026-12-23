//! Oiseaux et baleine.
use super::formes::*;
use super::quadrupedes::{abscisse, depuis_echine};
use crate::circuit::max;
use ferro::fmath::v8::{cos, exp, pow, sin};
use std::f64::consts::PI;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum FormeBec {
    Droit,
    Crochu,
    Coude,
    /// Poche du pélican.
    Poche,
}
#[derive(Clone, Copy, Debug, PartialEq)]
struct Queue {
    long: f64,
    large: f64,
    fourche: bool,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum FormeCou {
    /// En S au repos, `tendu` en vol chez le flamant.
    Sinueux {
        tendu: bool,
    },
    Oblique,
    /// Dressé, chez l'autruche.
    Droit,
}
#[derive(Clone, Copy, Debug, PartialEq)]
struct Cou {
    long: f64,
    rayon: f64,
    forme: FormeCou,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Aile {
    /// Envergure, corde à l'attache et corde au bout.
    pub int: [f64; 3],
    pub ext: [f64; 3],
    doigts: usize,
    fleche: f64,
    /// Part de l'aile extérieure où commence le bout noir.
    bout: Option<f64>,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pattes {
    pub tibia: f64,
    pub tarse: f64,
    pub epais: f64,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Oiseau {
    pub nom: &'static str,
    pub long: f64,
    pub rayon: f64,
    queue: Option<Queue>,
    pub tete: f64,
    bec: [f64; 2],
    forme_bec: FormeBec,
    cou: Option<Cou>,
    pub aile: Option<Aile>,
    pub pattes: Option<Pattes>,
    pliee: bool,
    plumes: bool,
}
const fn queue(long: f64, large: f64) -> Option<Queue> {
    Some(Queue {
        long,
        large,
        fourche: false,
    })
}
const fn cou(long: f64, rayon: f64, forme: FormeCou) -> Option<Cou> {
    Some(Cou { long, rayon, forme })
}
const fn aile(
    int: [f64; 3],
    ext: [f64; 3],
    doigts: usize,
    fleche: f64,
    bout: Option<f64>,
) -> Option<Aile> {
    Some(Aile {
        int,
        ext,
        doigts,
        fleche,
        bout,
    })
}
const fn pattes(tibia: f64, tarse: f64, epais: f64) -> Option<Pattes> {
    Some(Pattes {
        tibia,
        tarse,
        epais,
    })
}
const BASE: Oiseau = Oiseau {
    nom: "",
    long: 0.,
    rayon: 0.,
    queue: None,
    tete: 0.,
    bec: [0.; 2],
    forme_bec: FormeBec::Droit,
    cou: None,
    aile: None,
    pattes: None,
    pliee: false,
    plumes: false,
};
const SINUEUX: FormeCou = FormeCou::Sinueux { tendu: false };
pub const MODELES: [Oiseau; 8] = [
    Oiseau {
        nom: "rapace",
        long: 0.42,
        rayon: 0.056,
        queue: queue(0.24, 0.145),
        tete: 0.042,
        bec: [0.048, 0.013],
        forme_bec: FormeBec::Crochu,
        aile: aile([0.34, 0.26, 0.25], [0.34, 0.24, 0.14], 5, 0.02, None),
        ..BASE
    },
    Oiseau {
        nom: "milan",
        long: 0.38,
        rayon: 0.050,
        queue: Some(Queue {
            long: 0.30,
            large: 0.11,
            fourche: true,
        }),
        tete: 0.038,
        bec: [0.042, 0.011],
        forme_bec: FormeBec::Crochu,
        aile: aile([0.34, 0.22, 0.21], [0.38, 0.20, 0.11], 4, 0.08, None),
        ..BASE
    },
    Oiseau {
        nom: "goeland",
        long: 0.34,
        rayon: 0.056,
        queue: queue(0.10, 0.06),
        tete: 0.035,
        bec: [0.054, 0.010],
        aile: aile([0.26, 0.16, 0.15], [0.42, 0.15, 0.032], 0, 0.12, Some(0.3)),
        pattes: pattes(0.065, 0.06, 1.9),
        pliee: true,
        ..BASE
    },
    Oiseau {
        nom: "flamant",
        long: 0.48,
        rayon: 0.102,
        queue: queue(0.08, 0.075),
        tete: 0.050,
        bec: [0.12, 0.024],
        forme_bec: FormeBec::Coude,
        cou: cou(0.68, 0.030, FormeCou::Sinueux { tendu: true }),
        aile: aile([0.35, 0.30, 0.27], [0.44, 0.27, 0.07], 0, 0.1, Some(0.55)),
        pattes: pattes(0.40, 0.46, 0.72),
        ..BASE
    },
    Oiseau {
        nom: "aigrette",
        long: 0.32,
        rayon: 0.062,
        queue: queue(0.075, 0.055),
        tete: 0.032,
        bec: [0.11, 0.010],
        cou: cou(0.46, 0.020, SINUEUX),
        aile: aile([0.33, 0.24, 0.23], [0.36, 0.23, 0.07], 0, 0.06, None),
        pattes: pattes(0.22, 0.27, 0.65),
        ..BASE
    },
    Oiseau {
        nom: "oie",
        long: 0.54,
        rayon: 0.118,
        queue: queue(0.11, 0.085),
        tete: 0.052,
        bec: [0.066, 0.022],
        cou: cou(0.32, 0.038, FormeCou::Oblique),
        aile: aile([0.37, 0.27, 0.25], [0.46, 0.24, 0.07], 0, 0.1, None),
        pattes: pattes(0.095, 0.08, 2.1),
        pliee: true,
        ..BASE
    },
    Oiseau {
        nom: "pelican",
        long: 0.74,
        rayon: 0.142,
        queue: queue(0.13, 0.11),
        tete: 0.062,
        bec: [0.34, 0.034],
        forme_bec: FormeBec::Poche,
        cou: cou(0.46, 0.048, SINUEUX),
        aile: aile([0.52, 0.36, 0.34], [0.54, 0.32, 0.10], 4, 0.06, None),
        pattes: pattes(0.11, 0.11, 2.3),
        pliee: true,
        ..BASE
    },
    Oiseau {
        nom: "autruche",
        long: 1.06,
        rayon: 0.265,
        tete: 0.064,
        bec: [0.082, 0.026],
        cou: cou(0.96, 0.048, FormeCou::Droit),
        pattes: pattes(0.52, 0.56, 2.0),
        plumes: true,
        ..BASE
    },
];

impl Oiseau {
    fn corps(&self, k: usize, s: usize) -> Vec<Triangle> {
        let (l, r) = (self.long, self.rayon);
        let us = [0., 0.12, 0.35, 0.6, 0.82, 0.95, 1.];
        let rayon = Courbe::nouvelle(
            &us,
            if self.plumes {
                vec![0.20, 0.62, 0.96, 1., 0.88, 0.58, 0.22]
            } else {
                vec![0.18, 0.48, 0.86, 1., 0.84, 0.54, 0.22]
            },
        );
        let sections: Vec<_> = (0..k)
            .map(|i| {
                let u = abscisse(i, k);
                let rr = r * rayon.a(u);
                let (y, h, b, large) = if self.plumes {
                    ((u - 0.48) * r * 0.48, 0.88, 1.08, 0.92)
                } else {
                    ((u - 0.58) * r * 0.22, 0.90, 1.06, 1.0)
                };
                Section::ronde([-l / 2. + u * l, y, 0.], rr * h, rr * b, rr * large)
                    .exposants(2.1, 2.)
            })
            .collect();
        let mut t = fuseau(&sections, s, HAUT, [l * 0.035, l * 0.035], None);
        if let Some(q) = self.queue {
            let x0 = -l * 0.38;
            if q.fourche {
                for z in [-1., 1.] {
                    let pts = [
                        [x0, 0., z * 0.012],
                        [x0 - q.long * 0.5, -0.004, z * q.large * 0.45],
                        [x0 - q.long, -0.01, z * q.large * 0.85],
                    ];
                    let rayons = [
                        [0.007, 0.007, 0.036],
                        [0.006, 0.006, 0.032],
                        [0.004, 0.004, 0.016],
                    ];
                    t.extend(tube(&pts, &rayons, 5, HAUT, None, None));
                }
            } else {
                let sections: Vec<_> = ligne(6, |s| [x0 - q.long * s, -0.006 * s, 0.])
                    .into_iter()
                    .enumerate()
                    .map(|(i, c)| {
                        let large = mix(r * 0.48, q.large, pow(i as f64 / 5., 0.75));
                        Section::ronde(c, 0.009, 0.009, large)
                    })
                    .collect();
                t.extend(fuseau(&sections, 6, HAUT, [0., 0.012], None));
            }
        }
        if self.plumes {
            // Croupion relevé de l'autruche.
            t.extend(ovoide(
                [-l * 0.36, r * 0.18, 0.],
                [r * 0.58, r * 0.48, r * 0.56],
                6,
                8,
                mz(0.22),
            ));
        }
        t
    }
    /// Ailes bouffantes et panache de l'autruche.
    fn panache(&self) -> Vec<Triangle> {
        let (l, r) = (self.long, self.rayon);
        let mut ailes = ovoide(
            [-l * 0.08, r * 0.16, r * 0.84],
            [l * 0.36, r * 0.40, r * 0.22],
            6,
            8,
            mz(-0.18),
        );
        ailes.extend(ovoide(
            [-l * 0.28, r * 0.02, r * 0.72],
            [l * 0.22, r * 0.30, r * 0.20],
            5,
            7,
            mz(-0.42),
        ));
        let mut tris = paire(ailes);
        for z in [-0.22, 0., 0.22] {
            let pts = [
                [-l * 0.38, r * 0.26, z * r],
                [-l * 0.56, r * 0.16, z * r * 1.4],
                [-l * 0.66, -r * 0.14, z * r * 1.6],
            ];
            let rayons = [[0.06, 0.06, 0.09], [0.075, 0.075, 0.11], [0.03, 0.03, 0.06]];
            tris.extend(tube(&pts, &rayons, 6, HAUT, None, None));
        }
        tris
    }
    fn crane(&self) -> Vec<Triangle> {
        let r = self.tete;
        let mut t = ovoide([0.; 3], [r * 1.16, r, r * 0.92], 7, 9, IDENTITE);
        t.extend(paire(ovoide(
            [r * 0.32, r * 0.22, r * 0.76],
            [r * 0.20, r * 0.20, r * 0.15],
            4,
            5,
            IDENTITE,
        )));
        t
    }
    fn bec(&self) -> Vec<Triangle> {
        let r = self.tete;
        let [lb, rb] = self.bec;
        let pts = match self.forme_bec {
            FormeBec::Crochu => vec![
                [r * 0.78, r * 0.08, 0.],
                [r * 0.78 + lb * 0.55, r * 0.04, 0.],
                [r * 0.78 + lb * 0.92, -lb * 0.30, 0.],
                [r * 0.78 + lb * 0.86, -lb * 0.66, 0.],
            ],
            FormeBec::Coude => vec![
                [r * 0.78, -r * 0.08, 0.],
                [r * 0.78 + lb * 0.45, -r * 0.15, 0.],
                [r * 0.78 + lb * 0.72, -r * 0.55, 0.],
                [r * 0.78 + lb * 0.88, -r * 1.38, 0.],
            ],
            _ => ligne(4, |s| [r * 0.78 + lb * s, -r * 0.14 * s, 0.]),
        };
        let rayons: [V3; 4] = std::array::from_fn(|i| {
            let s = i as f64 / 3.;
            let poche = if self.forme_bec == FormeBec::Poche {
                2.3 - s
            } else {
                1.
            };
            [
                rb * (1. - 0.68 * s),
                rb * (1. - 0.62 * s) * poche,
                rb * (1. - 0.58 * s) * 0.88,
            ]
        });
        tube(&pts, &rayons, 6, HAUT, Some([rb * 0.3, rb * 0.18]), None)
    }
    fn aile_de(&self, a: &Aile, exterieure: bool, k: usize, s: usize) -> Vec<Triangle> {
        let [span, c0, c1] = if exterieure { a.ext } else { a.int };
        let sections: Vec<_> = (0..k)
            .map(|i| {
                let s = i as f64 / (k - 1) as f64;
                let part = if exterieure { pow(s, 1.25) } else { s };
                let corde = mix(c0, c1, part);
                let recul = if exterieure { s * s } else { s * 0.3 };
                let bord = 0.08 - a.fleche * recul;
                let cambrure = if exterieure { 0.018 } else { 0.022 } * sin(PI * s)
                    + if exterieure { 0.020 * s * s } else { 0. };
                Section::ronde(
                    [bord - corde / 2., cambrure, s * span],
                    max(0.006, corde * 0.095),
                    max(0.003, corde * 0.045),
                    corde / 2.,
                )
            })
            .collect();
        let bout = if exterieure { 0.022 } else { 0.006 };
        let mut t = fuseau(&sections, s, HAUT, [0.012, bout], None);
        if exterieure {
            // Rémiges écartées en bout d'aile.
            for d in 0..a.doigts {
                let frac = d as f64 / a.doigts.saturating_sub(1).max(1) as f64;
                let x = 0.08 - a.fleche - c1 * (0.08 + 0.82 * frac);
                let lg = span * (0.34 + 0.10 * sin(PI * frac));
                let ang = -0.08 + 0.32 * frac;
                let releve = 0.035 * (1. - 0.5 * frac);
                let pts = [
                    [x, 0.016, span * 0.78],
                    [
                        x - sin(ang) * lg * 0.5,
                        0.018 + releve * 0.5,
                        span * 0.78 + cos(ang) * lg * 0.5,
                    ],
                    [
                        x - sin(ang) * lg,
                        0.018 + releve,
                        span * 0.78 + cos(ang) * lg,
                    ],
                ];
                let rayons = [
                    [0.007, 0.005, 0.022],
                    [0.006, 0.004, 0.018],
                    [0.003, 0.003, 0.008],
                ];
                t.extend(tube(&pts, &rayons, 5, HAUT, None, None));
            }
        }
        t
    }
}
impl Cou {
    /// Volume du cou et position de la tête à son bout.
    fn tube(&self, vol: bool, k: usize, s: usize) -> (Vec<Triangle>, V3) {
        let l = self.long;
        let pts = match self.forme {
            FormeCou::Droit => ligne(k, |s| {
                [0.06 * l * sin(PI * s) - 0.04 * l * sin(TAU * s), s * l, 0.]
            }),
            FormeCou::Oblique if vol => ligne(k, |s| [s * l, s * l * 0.08, 0.]),
            FormeCou::Oblique => ligne(k, |s| [s * l * 0.45, s * l * 0.9, 0.]),
            FormeCou::Sinueux { tendu: true } if vol => {
                ligne(k, |s| [s * l, -0.02 * sin(PI * s), 0.])
            }
            FormeCou::Sinueux { .. } if vol => ligne(k, |s| {
                [
                    l * 0.45 * sin(PI * s * 0.9) * 0.5 + s * l * 0.22,
                    l * 0.18 * sin(PI * s * 1.6),
                    0.,
                ]
            }),
            FormeCou::Sinueux { .. } => ligne(k, |s| {
                [
                    l * 0.16 * sin(TAU * s * 0.9),
                    l * 0.82 * s + l * 0.06 * sin(PI * s),
                    0.,
                ]
            }),
        };
        let rayons: Vec<_> = (0..k)
            .map(|i| rond(self.rayon * (1.38 - 0.52 * i as f64 / (k - 1) as f64)))
            .collect();
        let bout = pts[k - 1];
        (tube(&pts, &rayons, s, AVANT, None, None), bout)
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Voilure {
    pub int: Rang,
    pub ext: Rang,
    pub bout: Option<Rang>,
    pub loin: Rang,
    pub epaule: V3,
    /// Oiseau d'une seule pièce, ailes ouvertes.
    pub silhouette: Rang,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Encolure {
    pub pose: (Rang, V3),
    pub vol: (Rang, V3),
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Modele {
    pub o: Oiseau,
    pub corps: Rang,
    pub tete: Rang,
    pub bec: Rang,
    pub cou: Option<Encolure>,
    pub aile: Option<Voilure>,
    pub pliee: Option<Rang>,
    pub plumes: Option<Rang>,
    pub loin_pose: Option<Rang>,
    pub hauteur: f64,
    pub envergure: f64,
}
impl Modele {
    pub fn inscrire(f: &mut Formes, o: Oiseau) -> Self {
        let nom = |n: &str| format!("{}-{n}", o.nom);
        let (long, rayon) = (o.long, o.rayon);
        let corps = f.inscrire(&nom("corps"), o.corps(14, 12));
        let tete = f.inscrire(&nom("tete"), o.crane());
        let bec = f.inscrire(&nom("bec"), o.bec());
        let cou = o.cou.map(|c| {
            let (pose, bout_pose) = c.tube(false, 9, 7);
            let (vol, bout_vol) = c.tube(true, 9, 7);
            Encolure {
                pose: (f.inscrire(&nom("cou"), pose), bout_pose),
                vol: (f.inscrire(&nom("cou-vol"), vol), bout_vol),
            }
        });
        let aile = o.aile.map(|a| {
            let exterieure = o.aile_de(&a, true, 8, 8);
            let int = f.inscrire(&nom("aile-int"), o.aile_de(&a, false, 6, 8));
            let (ext, bout) = match a.bout {
                Some(part) => {
                    let [clair, noir] = decouper(&exterieure, |p| p[2] - a.ext[0] * part);
                    let ext = f.inscrire(&nom("aile-ext"), clair);
                    (ext, Some(f.inscrire(&nom("aile-bout"), noir)))
                }
                None => (f.inscrire(&nom("aile-ext"), exterieure), None),
            };
            let mut entiere = o.aile_de(&a, false, 3, 4);
            entiere.extend(deplacer(
                &o.aile_de(&a, true, 3, 4),
                IDENTITE,
                [0., 0., a.int[0]],
            ));
            let loin = f.inscrire(&nom("aile-loin"), entiere.clone());
            let epaule = [long * 0.08, rayon * 0.35, rayon * 0.55];
            let mut silhouette = o.corps(6, 5);
            silhouette.extend(deplacer(&entiere, mx(-0.08), epaule));
            silhouette.extend(deplacer(
                &entiere,
                mx(PI + 0.08),
                [epaule[0], epaule[1], -epaule[2]],
            ));
            Voilure {
                int,
                ext,
                bout,
                loin,
                epaule,
                silhouette: f.inscrire(&nom("loin-vol"), silhouette),
            }
        });
        let pliee = o.pliee.then(|| {
            let ailes = ovoide(
                [-long * 0.08, rayon * 0.25, rayon * 0.62],
                [long * 0.42, rayon * 0.5, rayon * 0.32],
                6,
                8,
                mz(-0.08),
            );
            f.inscrire(&nom("ailes-pliees"), paire(ailes))
        });
        let plumes = (o.plumes).then(|| f.inscrire(&nom("plumes"), o.panache()));
        let (mut loin_pose, mut hauteur) = (None, rayon * 2.);
        if let Some(p) = o.pattes {
            let h = p.tibia + p.tarse;
            let mut haut = [0., h + rayon * 0.6, 0.];
            let mut s = deplacer(&o.corps(6, 5), IDENTITE, haut);
            if let Some(c) = o.cou {
                let base = vadd(haut, [long * 0.4, rayon * 0.2, 0.]);
                let (tris, bout) = c.tube(false, 4, 4);
                s.extend(deplacer(&tris, IDENTITE, base));
                haut = vadd(base, bout);
            } else {
                haut = vadd(haut, [long * 0.5, rayon * 0.4, 0.]);
            }
            s.extend(ovoide(haut, [o.tete * 1.1, o.tete, o.tete], 4, 5, IDENTITE));
            for z in [-1., 1.] {
                let pied = z * rayon * 0.3;
                let rayons = [0.04 * p.epais * h * 0.2 + 0.008, 0.009 * p.epais].map(rond);
                s.extend(tube(
                    &[[0., h, pied], [0., 0.01, pied]],
                    &rayons,
                    3,
                    AVANT,
                    None,
                    None,
                ));
            }
            loin_pose = Some(f.inscrire(&nom("loin-pose"), s));
            hauteur = h
                + rayon * 1.6
                + match o.cou {
                    None => 0.,
                    Some(Cou {
                        long,
                        forme: FormeCou::Sinueux { .. },
                        ..
                    }) => long * 0.8,
                    Some(c) => c.long * 0.9,
                };
        }
        Self {
            o,
            corps,
            tete,
            bec,
            cou,
            aile,
            pliee,
            plumes,
            loin_pose,
            hauteur,
            envergure: o
                .aile
                .map_or(long, |a| 2. * (a.int[0] + a.ext[0] + rayon * 0.55)),
        }
    }
}

pub const LONGUEUR_BALEINE: f64 = 13.4;
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Baleine {
    pub corps: Rang,
    pub marbre: Rang,
    pub caudale: Rang,
    pub loin: Rang,
}
impl Baleine {
    pub fn inscrire(f: &mut Formes) -> Self {
        const K: usize = 22;
        let us = [0., 0.08, 0.2, 0.35, 0.55, 0.72, 0.86, 1.];
        let rh = Courbe::nouvelle(&us, vec![0.26, 0.66, 0.92, 1., 0.9, 0.54, 0.22, 0.1]);
        let rl = Courbe::nouvelle(&us, vec![0.28, 0.66, 0.94, 1., 0.86, 0.48, 0.2, 0.09]);
        let sections: [Section; K] = std::array::from_fn(|i| {
            let u = abscisse(i, K);
            Section::ronde(
                [LONGUEUR_BALEINE * (0.5 - u), -0.15 * u, 0.],
                1.38 * rh.a(u) * 0.84,
                1.42 * rh.a(u),
                1.35 * rl.a(u),
            )
            .exposants(2.25, 2.)
        });
        // Sillons de la gorge et crête des évents.
        let relief = |i: usize, _: usize, th: f64| {
            let u = abscisse(i, K);
            let ta = depuis_echine(th);
            let bas = PI - ta.abs();
            let mut g = 1.;
            if u < 0.52 && bas < 1.35 {
                g += 0.075 * sin(ta * 10.) * sin(PI * u / 0.52) * cos(bas * 0.9);
            }
            if u > 0.12 && u < 0.26 && ta.abs() < 0.45 {
                g += 0.09 * sin(PI * (u - 0.12) / 0.14) * exp(-(ta * ta) * 6.);
            }
            g
        };
        let mut corps = fuseau(&sections, 14, HAUT, [0.35, 0.22], Some(&relief));
        let aileron = [
            ([-0.60, 0.82, 0.], 0.85, 0.22),
            ([-0.78, 1.08, 0.], 0.64, 0.16),
            ([-1.02, 1.34, 0.], 0.40, 0.11),
            ([-1.28, 1.54, 0.], 0.20, 0.065),
            ([-1.52, 1.64, 0.], 0.07, 0.03),
        ]
        .map(|(c, h, l)| Section::ronde(c, h, h, l).exposants(2.2, 2.));
        corps.extend(fuseau(&aileron, 8, AVANT, [0.08, 0.06], None));
        for z in [-1., 1.] {
            let pts = [
                [2.0, -0.25, z * 0.95],
                [1.3, -0.42, z * 2.05],
                [0.2, -0.52, z * 3.10],
                [-0.75, -0.46, z * 3.75],
            ];
            let rayons = [
                [0.11, 0.07, 0.52],
                [0.09, 0.055, 0.44],
                [0.065, 0.04, 0.30],
                [0.035, 0.02, 0.11],
            ];
            corps.extend(tube(&pts, &rayons, 6, HAUT, None, None));
        }
        let [peau, taches] = decouper(&corps, voronoi(0.95, 0.13, 4111));
        let corps = f.inscrire("baleine-corps", peau);
        let marbre = f.inscrire("baleine-marbre", taches);
        let caudale: [Section; 13] = std::array::from_fn(|i| {
            let s = i as f64 / 12.;
            let d = (s - 0.5).abs() * 2.;
            let echancrure = exp(-carre(d / 0.14)) * -0.24;
            let h = 0.10 * (1. - d * 0.75);
            Section::ronde(
                [-0.75 * pow(d, 1.25) + echancrure, 0.04 * d, (s - 0.5) * 4.3],
                h,
                h,
                0.66 * (1. - d * d * 0.68),
            )
        });
        let caudale = f.inscrire(
            "baleine-caudale",
            fuseau(&caudale, 8, HAUT, [0.06, 0.06], None),
        );
        let gros: Vec<_> = (0..K)
            .filter(|k| k % 4 == 0 || *k == K - 1)
            .map(|k| sections[k])
            .collect();
        Self {
            corps,
            marbre,
            caudale,
            loin: f.inscrire("baleine-loin", fuseau(&gros, 6, HAUT, [0.3, 0.2], None)),
        }
    }
}
