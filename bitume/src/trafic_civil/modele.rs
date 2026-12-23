//! Carrosseries des civils : une compacte et un break, en six pièces chacun.
//!
//! Elles ne se fabriquent qu'à la construction du jeu : la référence est Node 24.
use super::DIMENSIONS;
use crate::circuit::Maths;
use ferro::carene::{Face, Triangle, V, lisser, normaliser};
use std::f64::consts::PI;

/// Boîte commune des deux modèles, celle de la collision.
pub const ENVELOPPE: [V; 2] = [[-2.24, 0., -0.92], [2.24, 1.52, 0.92]];
const M: Maths = Maths::V8;

const TOLE: usize = 0;
const VERRE: usize = 1;
const NOIR: usize = 2;
const CHROME: usize = 3;
const OPTIQUE: usize = 4;
const FEU: usize = 5;

/// Abscisse, bas, haut, demi-largeurs en bas et en haut.
type Section = [f64; 5];
type Quad = [V; 4];

#[derive(Default)]
struct Pieces([Vec<Face>; 6]);
impl Pieces {
    fn quad(&mut self, piece: usize, [a, b, c, d]: Quad) {
        self.0[piece].extend([[a, b, c], [a, c, d]]);
    }
    /// Côté gauche ou droit : l'ordre des coins s'inverse.
    fn cote(&mut self, piece: usize, signe: f64, mut coins: Quad) {
        if signe < 0. {
            coins.reverse();
        }
        self.quad(piece, coins);
    }
    /// Volume tendu entre des sections. `flancs` faux ne garde que le dessous et le dessus.
    fn sections(
        &mut self,
        piece: usize,
        profils: &[Section],
        centre: f64,
        bout: bool,
        flancs: bool,
    ) {
        let mut dernier: Option<Quad> = None;
        for &[x, bas, haut, lb, lh] in profils {
            let a = [
                [x, bas, centre - lb],
                [x, bas, centre + lb],
                [x, haut, centre + lh],
                [x, haut, centre - lh],
            ];
            match dernier {
                Some(d) => {
                    for i in (0..4).filter(|i| flancs || i % 2 == 0) {
                        let j = (i + 1) % 4;
                        self.quad(piece, [d[i], a[i], a[j], d[j]]);
                    }
                }
                None => self.quad(piece, a),
            }
            dernier = Some(a);
        }
        if let Some(mut d) = dernier.filter(|_| bout) {
            d.reverse();
            self.quad(piece, d);
        }
    }
    /// Rectangle debout, tourné vers l'avant ou vers l'arrière.
    fn face(&mut self, piece: usize, x: f64, [y0, y1]: [f64; 2], [z0, z1]: [f64; 2], avant: bool) {
        let mut coins = [[x, y0, z0], [x, y1, z0], [x, y1, z1], [x, y0, z1]];
        if !avant {
            coins.reverse();
        }
        self.quad(piece, coins);
    }
}

fn pieces(familial: bool) -> [Vec<Face>; 6] {
    let mut f = Pieces::default();
    let (ar, av) = if familial {
        (-2.15, 2.16)
    } else {
        (-1.87, 1.86)
    };
    let ceinture: [Section; 6] = [
        [ar, 0.38, 0.75, 0.72, 0.70],
        [ar + 0.16, 0.29, 0.86, 0.80, 0.82],
        [-1.04, 0.28, 0.91, 0.83, 0.84],
        [0.63, 0.28, 0.88, 0.83, 0.83],
        [av - 0.20, 0.32, 0.80, 0.80, 0.77],
        [av, 0.41, 0.71, 0.72, 0.70],
    ];
    f.sections(TOLE, &ceinture, 0., false, false);
    let x_ar = ar + 0.20;
    let x_toit = if familial { x_ar + 0.15 } else { x_ar + 0.38 };
    let toit = if familial { 1.46 } else { 1.39 };
    let ar_bas = [x_ar, 0.86, 0.76];
    let ar_haut = [x_toit, toit, 0.64];
    let av_haut = [0.42, toit - 0.035, 0.64];
    let av_bas = [1.02, 0.885, 0.76];
    let bord = |c: V, signe: f64, delta: f64| -> V { [c[0], c[1], signe * (c[2] + delta)] };
    // Une seule épaisseur de verre à chaque baie.
    f.quad(
        VERRE,
        [
            bord(av_bas, 1., 0.),
            bord(av_bas, -1., 0.),
            bord(av_haut, -1., 0.),
            bord(av_haut, 1., 0.),
        ],
    );
    f.quad(
        VERRE,
        [
            bord(ar_bas, -1., 0.),
            bord(ar_bas, 1., 0.),
            bord(ar_haut, 1., 0.),
            bord(ar_haut, -1., 0.),
        ],
    );
    let pavillon = [
        [x_toit - 0.018, toit - 0.027, toit + 0.012, 0.654, 0.64],
        [0.44, toit - 0.060, toit - 0.025, 0.654, 0.63],
    ];
    f.sections(TOLE, &pavillon, 0., true, true);
    // Tablette arrière, planche de bord et deux sièges.
    f.quad(
        NOIR,
        [
            [x_ar, 0.903, -0.74],
            [x_ar, 0.903, 0.74],
            [0.94, 0.903, 0.74],
            [0.94, 0.903, -0.74],
        ],
    );
    f.quad(
        NOIR,
        [
            [0.52, 0.94, -0.71],
            [0.52, 0.94, 0.71],
            [1.01, 0.895, 0.73],
            [1.01, 0.895, -0.73],
        ],
    );
    for cote in [-0.39, 0.39] {
        let dossier = [
            [-0.30, 0.89, 1.115, 0.23, 0.205],
            [-0.16, 0.89, 1.095, 0.23, 0.205],
        ];
        f.sections(NOIR, &dossier, cote, false, true);
        let tete = [
            [-0.27, 1.09, 1.245, 0.135, 0.12],
            [-0.17, 1.09, 1.235, 0.135, 0.12],
        ];
        f.sections(NOIR, &tete, cote, true, true);
    }
    // Boucliers, calandre et plaques.
    let bouclier_av = [
        [av - 0.14, 0.31, 0.49, 0.78, 0.79],
        [av + 0.045, 0.34, 0.485, 0.715, 0.736],
    ];
    f.sections(NOIR, &bouclier_av, 0., true, true);
    let bouclier_ar = [
        [ar - 0.035, 0.34, 0.49, 0.71, 0.73],
        [ar + 0.12, 0.31, 0.50, 0.78, 0.79],
    ];
    f.sections(NOIR, &bouclier_ar, 0., true, true);
    f.face(NOIR, av - 0.047, [0.47, 0.713], [-0.71, 0.71], true);
    f.face(NOIR, av + 0.004, [0.655, 0.713], [-0.32, 0.32], true);
    for y in [0.54, 0.58, 0.62] {
        f.face(CHROME, av - 0.022, [y, y + 0.009], [-0.29, 0.29], true);
    }
    f.face(NOIR, av + 0.052, [0.35, 0.477], [-0.29, 0.29], true);
    f.face(CHROME, av + 0.055, [0.372, 0.46], [-0.235, 0.235], true);
    f.face(CHROME, ar - 0.040, [0.38, 0.465], [-0.235, 0.235], false);
    for z in [-0.16, -0.11, -0.06, 0.035, 0.09, 0.14] {
        f.face(NOIR, av + 0.056, [0.388, 0.440], [z, z + 0.014], true);
    }
    f.face(NOIR, ar - 0.005, [0.52, 0.70], [-0.70, 0.70], false);
    for signe in [-1., 1.] {
        let z = |x: f64| signe * x;
        f.cote(
            VERRE,
            signe,
            [
                bord(ar_bas, signe, 0.),
                bord(av_bas, signe, 0.),
                bord(av_haut, signe, 0.),
                bord(ar_haut, signe, 0.),
            ],
        );
        let arriere = if familial { -0.14 } else { -0.18 };
        for (haut, bas, epaisseur) in [(av_haut, av_bas, 0.070), (ar_haut, ar_bas, arriere)] {
            let (a, b) = (bord(bas, signe, 0.008), bord(haut, signe, 0.008));
            let mut montant = [
                a,
                [a[0] + epaisseur, a[1], a[2]],
                [b[0] + epaisseur, b[1], b[2]],
                b,
            ];
            if epaisseur < 0. {
                montant.reverse();
            }
            f.cote(TOLE, signe, montant);
        }
        f.cote(
            NOIR,
            signe,
            [
                [-0.08, 0.865, z(0.775)],
                [0.015, 0.865, z(0.775)],
                [0.015, toit - 0.04, z(0.658)],
                [-0.08, toit - 0.04, z(0.658)],
            ],
        );
        f.cote(
            NOIR,
            signe,
            [
                [ar + 0.23, 0.51, z(0.835)],
                [av - 0.24, 0.51, z(0.835)],
                [av - 0.24, 0.555, z(0.84)],
                [ar + 0.23, 0.555, z(0.84)],
            ],
        );
        flanc(&mut f, &ceinture, [ar + 0.60, av - 0.61], signe);
        // Poignée, rétroviseur et arête du capot.
        f.cote(
            NOIR,
            signe,
            [
                [-0.43, 0.733, z(0.833)],
                [-0.28, 0.733, z(0.833)],
                [-0.28, 0.756, z(0.835)],
                [-0.43, 0.756, z(0.835)],
            ],
        );
        let retroviseur = [
            [0.70, 0.93, 1.00, 0.065, 0.07],
            [0.82, 0.94, 1.01, 0.071, 0.061],
        ];
        f.sections(NOIR, &retroviseur, z(0.833), true, true);
        f.quad(
            TOLE,
            [
                [0.72, 0.878, z(0.56)],
                [0.69, 0.885, z(0.61)],
                [av - 0.22, 0.810, z(0.68)],
                [av - 0.23, 0.806, z(0.65)],
            ],
        );
        for (piece, x, [y0, y1], [interieur, exterieur], decalage) in [
            (CHROME, av - 0.015, [0.495, 0.706], [0.321, 0.681], -0.013),
            (OPTIQUE, av - 0.006, [0.514, 0.688], [0.334, 0.430], 0.011),
            (OPTIQUE, av + 0.005, [0.519, 0.687], [0.430, 0.598], -0.022),
            (OPTIQUE, av - 0.017, [0.524, 0.680], [0.625, 0.671], -0.003),
            (FEU, ar - 0.009, [0.537, 0.690], [0.39, 0.683], 0.018),
        ] {
            let mut coins = [
                [x, y0, z(interieur)],
                [x + decalage, y0 + 0.011, z(exterieur)],
                [x + decalage, y1 - 0.012, z(exterieur)],
                [x, y1, z(interieur)],
            ];
            if signe * x > 0. {
                coins.reverse();
            }
            f.quad(piece, coins);
        }
        for x in [ar + 0.60, av - 0.61] {
            roue(&mut f, x, signe);
        }
    }
    f.0
}

/// Flanc de tôle, interrompu en arche au passage des roues.
fn flanc(f: &mut Pieces, ceinture: &[Section], essieux: [f64; 2], signe: f64) {
    const RAYON: f64 = 0.335;
    let mut abscisses: Vec<f64> = ceinture.iter().map(|q| q[0]).collect();
    for x in essieux {
        abscisses.extend([-RAYON, -0.29, -0.17, 0., 0.17, 0.29, RAYON].map(|dx| x + dx));
    }
    abscisses.sort_by(f64::total_cmp);
    abscisses.dedup();
    let mut avant: Option<[V; 2]> = None;
    for x in abscisses {
        let mut i = 0;
        while i + 2 < ceinture.len() && ceinture[i + 1][0] < x {
            i += 1;
        }
        let (g, h) = (ceinture[i], ceinture[i + 1]);
        let u = (x - g[0]) / (h[0] - g[0]);
        let entre = |k: usize| g[k] + u * (h[k] - g[k]);
        let (y, l, pied) = (entre(2), entre(4), entre(1));
        let dx = (x - essieux[0]).abs().min((x - essieux[1]).abs());
        let arc = if dx < RAYON {
            0.32 + (RAYON * RAYON - dx * dx).sqrt()
        } else {
            pied
        };
        let (haut, bas) = ([x, y, signe * l], [x, arc, signe * (l - 0.025)]);
        if let Some([haut0, bas0]) = avant {
            f.cote(TOLE, signe, [bas0, bas, haut, haut0]);
        }
        avant = Some([haut, bas]);
    }
}

/// Pneu, flanc et enjoliveur étoilé, en dix secteurs.
fn roue(f: &mut Pieces, x: f64, signe: f64) {
    for i in 0..10 {
        let (angle, suite) = (f64::from(i) * PI / 5., f64::from(i + 1) * PI / 5.);
        let point = |a: f64, r: f64, largeur: f64| -> V {
            [x + r * M.cos(a), 0.30 + r * M.sin(a), signe * largeur]
        };
        let (a, b) = (point(angle, 0.30, 0.865), point(suite, 0.30, 0.865));
        let (c, d) = (point(suite, 0.30, 0.73), point(angle, 0.30, 0.73));
        let (r0, r1) = if i % 2 == 1 {
            (0.123, 0.159)
        } else {
            (0.159, 0.123)
        };
        let (ca, cb) = (point(angle, r0, 0.870), point(suite, r1, 0.870));
        // La bande de roulement ne se voit que sous la caisse.
        if i > 4 {
            f.quad(
                NOIR,
                if signe > 0. {
                    [d, c, b, a]
                } else {
                    [a, b, c, d]
                },
            );
        }
        f.quad(
            NOIR,
            if signe > 0. {
                [a, b, cb, ca]
            } else {
                [ca, cb, b, a]
            },
        );
        let moyeu = [x, 0.30, signe * 0.872];
        f.0[CHROME].push(if signe > 0. {
            [ca, cb, moyeu]
        } else {
            [moyeu, cb, ca]
        });
    }
}

/// Six pièces d'un civil dans le cube unité, à étirer aux [`DIMENSIONS`].
pub fn modele(familial: bool) -> [Vec<Triangle>; 6] {
    debug_assert!((0..3).all(|k| {
        let taille = ENVELOPPE[1][k] - ENVELOPPE[0][k];
        (taille - DIMENSIONS[k]).abs() < 1e-12
    }));
    pieces(familial).map(|faces| normaliser(&lisser(&faces, 34.), Some(ENVELOPPE)).0)
}
