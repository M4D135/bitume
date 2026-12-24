//! Pilote assis : casque intégral, combinaison posée sur ses os, bras.
use super::anatomie::{self, Corps};
use crate::export::outils::*;

const ABAISSE_ROBE: f64 = 0.10;
const RECUL_CASQUE: f64 = 0.045;
const ABAISSE_CASQUE: f64 = 0.010;
const LARGEUR: f64 = 0.80;
const EPAISSEUR_LONGUE: f64 = 0.85;
const EPAISSEUR: f64 = 0.72;
const HANCHE_REPOS: f64 = 0.95;
const EPAULE_REPOS: f64 = 1.42;
const EPAULE_X: f64 = 0.235;
const RETRAIT_EPAULE: f64 = 0.018;
const HANCHE_X: f64 = 0.105;
const GENOU_REPOS: f64 = 0.52;
const CHEVILLE_REPOS: f64 = 0.095;
const COUPE_EPAULE: f64 = 1.33;

/// Sommet et normale.
type Coin = (V, V);

fn produit_faces(a: V, c: V, d: V) -> V {
    croix(sous(c, a), sous(d, a))
}

// ------------------------------------------------------------------ casque
const CY: f64 = 1.695;
const CZ: f64 = 0.018;
const RX: f64 = 0.138;
const RY: f64 = 0.165;
const RZ: f64 = 0.136;
const N: usize = 36;
const NIVEAUX: [f64; 20] = [
    1.545,
    1.56,
    1.575,
    1.583,
    1.597,
    1.603,
    1.613,
    1.619,
    1.64,
    1.657,
    1.664,
    1.703,
    1.738,
    1.746,
    1.776,
    1.804,
    1.826,
    1.843,
    1.853,
    CY + RY,
];

/// Visage vers +z, y du sol → avant +x, droite +z.
fn tourner(q: V) -> V {
    [q[2], q[1], -q[0]]
}
fn placer(q: V) -> V {
    [q[2], q[1] - 0.781, -q[0]]
}
fn extraire(m: &Corps, garder: impl Fn(V) -> bool) -> Vec<Triangle> {
    m.indices
        .iter()
        .filter(|ids| {
            let [a, c, d] = ids.map(|i| m.positions[i]);
            garder([0, 1, 2].map(|k| (a[k] + c[k] + d[k]) / 3.))
        })
        .map(|ids| {
            let [a, c, d] = ids.map(|i| placer(m.positions[i]));
            let [na, nc, nd] = ids.map(|i| tourner(m.normales[i]));
            [a, c, d, na, nc, nd]
        })
        .collect()
}
fn point_casque(y: f64, k: f64, relief: f64) -> V {
    let a = k / N as f64 * 2. * PI;
    let avant = max(0., cos(a));
    // La mentonnière avance sous l’écran, qui se resserre vers ses charnières.
    let menton = pow(max(0., 1. - pow((y - 1.607) / 0.068, 2.)), 2.);
    let tempe = pow(min(1., (1. - avant) * 2.), 2.);
    let h = y + tempe
        * (0.014 * max(0., 1. - (y - 1.66).abs() / 0.038)
            - 0.008 * max(0., 1. - (y - 1.742).abs() / 0.033));
    let c = max(0., 1. - pow((h - CY) / RY, 2.)).sqrt();
    [
        (RX * c + relief + 0.009 * menton) * sin(a),
        h,
        CZ + (RZ * c + relief) * cos(a) + 0.051 * menton * pow(avant, 2.),
    ]
}
fn sommet_casque(y: f64, k: f64, relief: f64) -> Coin {
    let p = point_casque(y, k, relief);
    let n = if y == CY + RY {
        [0., 1., 0.]
    } else {
        produit_faces(
            p,
            point_casque(y, k + 0.001, relief),
            point_casque(y + 0.00001, k, relief),
        )
    };
    let l = longueur(n);
    (placer(p), tourner(n.map(|v| v / l)))
}

fn casque(formes: &mut Formes) {
    let tete = anatomie::tete();
    let crane = extraire(&tete, |c| c[1] > 1.79)[0];
    let dehors = |n: V, v: V| 0. + n[0] * v[0] + n[1] * v[1] + n[2] * v[2];
    let sens = signe(dehors(
        produit_faces(crane[0], crane[1], crane[2]),
        crane[3],
    ));
    let face = |dest: &mut Vec<Triangle>, a: Coin, mut b: Coin, mut d: Coin| {
        let n = produit_faces(a.0, b.0, d.0);
        if longueur(n) < 1e-12 {
            return;
        }
        if sens * dehors(n, a.1) < 0. {
            (b, d) = (d, b);
        }
        dest.push([a.0, b.0, d.0, a.1, b.1, d.1]);
    };
    let [mut coque, mut visiere, mut bande, mut joint, mut attaches] = [const { Vec::new() }; 5];
    let anneaux =
        NIVEAUX.map(|y| std::array::from_fn::<_, N, _>(|k| sommet_casque(y, k as f64, 0.)));
    for j in 0..NIVEAUX.len() - 1 {
        for k in 0..N {
            let y = NIVEAUX[j];
            let secteur = k.min(N - k - 1);
            let suivant = (k + 1) % N;
            let ouvert = (1.664..1.738).contains(&y) && secteur < 6;
            let cadre = (1.657..1.746).contains(&y) && secteur < 7;
            let event = (y == 1.597 || y == 1.613) && secteur < 1;
            let dest = if ouvert {
                &mut visiere
            } else if cadre || event || y == 1.545 {
                &mut joint
            } else if y == 1.746 || y == 1.575 {
                &mut bande
            } else {
                &mut coque
            };
            let (bas, haut) = (&anneaux[j], &anneaux[j + 1]);
            face(dest, bas[k], bas[suivant], haut[suivant]);
            face(dest, bas[k], haut[suivant], haut[k]);
        }
    }
    // Rondelles bombées sur les deux tempes, avec axe sombre au centre.
    for cote in [-1., 1.] {
        let disque = |r: f64, relief: f64| -> Vec<Coin> {
            (0..16)
                .map(|i| {
                    let a = i as f64 * 2. * PI / 16.;
                    sommet_casque(
                        1.703 + r * sin(a),
                        cote * (6.5 + r * cos(a) / 0.024),
                        relief,
                    )
                })
                .collect()
        };
        let (base, bord, axe) = (
            disque(0.015, 0.0004),
            disque(0.012, 0.003),
            disque(0.004, 0.003),
        );
        let centre = sommet_casque(1.703, cote * 6.5, 0.002);
        for i in 0..16 {
            let k = (i + 1) % 16;
            face(&mut attaches, base[i], base[k], bord[k]);
            face(&mut attaches, base[i], bord[k], bord[i]);
            face(&mut attaches, bord[i], bord[k], axe[k]);
            face(&mut attaches, bord[i], axe[k], axe[i]);
            face(&mut joint, axe[i], axe[k], centre);
        }
    }
    formes.poser("pilote-casque", &coque);
    formes.poser("pilote-visiere", &visiere);
    formes.poser("pilote-bande", &bande);
    formes.poser(
        "pilote-visage",
        &extraire(&tete, |c| c[2] > -0.01 && c[1] > 1.6),
    );
    formes.poser("pilote-joint", &joint);
    formes.poser("pilote-attaches", &attaches);
}

// ------------------------------------------------------------------ posture
/// `Math.hypot` de V8 : pour les valeurs sous 1024, `sqrt(x² + y²)` (branche fdlibm).
fn hypot_v8(x: f64, y: f64) -> f64 {
    if x.is_infinite() || y.is_infinite() {
        return f64::INFINITY;
    }
    if x.is_nan() || y.is_nan() {
        return f64::NAN;
    }
    if x == 0. {
        return y.abs();
    }
    if y == 0. {
        return x.abs();
    }
    if x.abs().max(y.abs()) < 1024. {
        return (x * x + y * y).sqrt();
    }
    let (mx, mn) = if y.abs() > x.abs() {
        (y.abs(), x.abs())
    } else {
        (x.abs(), y.abs())
    };
    let r = mn / mx;
    (1. + r * r).sqrt() * mx
}

/// Assise de la coque longue, dont la coque courte et le siège dérivent.
pub(crate) struct Assise {
    /// Hauteur du bassin sur le coussin.
    pub y: f64,
    /// Hauteur des épaules le long du dossier.
    pub epaules: f64,
}
pub(crate) fn assise() -> Assise {
    let hanche = [0.27, 0.70 - 0.27];
    let penche = -0.01 * EPAISSEUR_LONGUE;
    let lc = hypot_v8(penche, 1.515 - HANCHE_REPOS);
    let dx = (lc * lc - hanche[1] * hanche[1]).sqrt();
    let dossier = atan2(dx, hanche[1]) + atan2(penche, 1.515 - HANCHE_REPOS);
    let (c, s) = (cos(dossier), sin(dossier));
    let hauteur = |x: f64, y: f64| hanche[0] + x * s + (y - HANCHE_REPOS) * c;
    Assise {
        y: hauteur(-0.108 * EPAISSEUR_LONGUE, 0.87) - 0.003,
        epaules: hauteur(0., 1.42),
    }
}

/// Posture assise : coque longue (dossier droit) ou coque courte (arc de cercle).
pub(crate) struct Posture {
    hanche: V,
    dossier: f64,
    bras: f64,
    cuisse: f64,
    jambe: f64,
    pied: f64,
    epaisseur: f64,
    arc: Option<(f64, f64)>,
}
const DOS_BAS: f64 = 0.045;
const DOS_HAUT: f64 = 0.335;
impl Posture {
    fn longue() -> Self {
        let rad = PI / 180.;
        let penche = -0.01 * EPAISSEUR_LONGUE;
        let lc = hypot_v8(penche, 1.515 - HANCHE_REPOS);
        let dy = 0.70 - 0.27;
        let dx = (lc * lc - dy * dy).sqrt();
        let dossier = atan2(dx, dy) + atan2(penche, 1.515 - HANCHE_REPOS);
        Self {
            hanche: [0.515 + dx, 0.27, 0.],
            dossier,
            bras: 10. * rad,
            cuisse: 102. * rad,
            jambe: 82. * rad,
            pied: 67. * rad,
            epaisseur: EPAISSEUR_LONGUE,
            arc: None,
        }
    }
    fn courte() -> Self {
        let rad = PI / 180.;
        let dossier = -rad;
        let debut = 79. * rad;
        Self {
            hanche: [0.704, 0.26 + ABAISSE_ROBE, 0.],
            dossier,
            bras: 10. * rad,
            cuisse: 95. * rad,
            jambe: 76. * rad,
            pied: 67. * rad,
            epaisseur: EPAISSEUR,
            arc: Some((debut, (DOS_HAUT - DOS_BAS) / (dossier - debut))),
        }
    }
    fn angle(&self, y: f64) -> f64 {
        let (debut, rayon) = self.arc.expect("arc de la coque courte");
        debut + (max(DOS_BAS, min(DOS_HAUT, y)) - DOS_BAS) / rayon
    }
    fn torse(&self, v: V) -> V {
        let (x, y) = (v[0], v[1] - HANCHE_REPOS);
        match self.arc {
            Some((debut, rayon)) => {
                let t = self.angle(y);
                let (c, s) = (cos(t), sin(t));
                let (u, w) = (min(DOS_BAS, y), max(0., y - DOS_HAUT));
                [
                    self.hanche[0] - u * sin(debut) + rayon * (c - cos(debut)) - w * s + x * c,
                    self.hanche[1]
                        + u * cos(debut)
                        + rayon * (s - sin(debut))
                        + w * c
                        + x * s,
                    v[2],
                ]
            }
            None => {
                let (c, s) = (cos(self.dossier), sin(self.dossier));
                [
                    self.hanche[0] + x * c - y * s,
                    self.hanche[1] + x * s + y * c,
                    v[2],
                ]
            }
        }
    }
    fn normale_torse(&self, n: V, v: V) -> V {
        if self.arc.is_some() {
            tourner_z(self.angle(v[1] - HANCHE_REPOS), n)
        } else {
            tourner_z(self.dossier, n)
        }
    }
    fn epaule_y(&self) -> f64 {
        if self.arc.is_some() {
            0.649
        } else {
            self.torse([0., EPAULE_REPOS, 0.])[1]
        }
    }
}
fn tourner_z(a: f64, v: V) -> V {
    let (c, s) = (cos(a), sin(a));
    [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]]
}

/// Enveloppe fermée de la combinaison, du bassin au col : hauteur, dos, devant, demi-largeur.
pub(crate) fn torse_pilote(cotes: usize, pas: usize, posture: &Posture) -> Vec<Triangle> {
    let longue = Posture::longue();
    let (x_assis, epaule) = (longue.hanche[0], longue.torse([0., EPAULE_REPOS, 0.]));
    let dos_long = [
        [assise().y, x_assis - 0.026, x_assis + 0.026, 0.073],
        [0.176, 0.788, 0.965, 0.116],
        [0.226, 0.748, 0.981, 0.141],
        [0.292, 0.689, 0.955, 0.141],
        [0.375, 0.623, 0.884, 0.128],
        [0.480, 0.543, 0.779, 0.115],
        [0.550, 0.493, 0.716, 0.117],
        [0.596, 0.476, 0.685, 0.121],
        [epaule[1], 0.472, 2. * epaule[0] - 0.472, 0.151],
        [0.668, 0.470, 0.655, 0.129],
        [0.702, 0.476, 0.612, 0.070],
        [0.738, 0.492, 0.567, 0.051],
    ];
    let dos = if posture.arc.is_some() {
        [
            [assise().y + ABAISSE_ROBE + 0.023, 0.678, 0.730, 0.073],
            [0.298, 0.611, 0.771, 0.112],
            [0.325, 0.566, 0.790, 0.117],
            [0.380, 0.503, 0.666, 0.097],
            [0.433, 0.457, 0.587, 0.100],
            [0.510, 0.427, 0.557, 0.110],
            [0.555, 0.409, 0.546, 0.107],
            [0.610, 0.400, 0.526, 0.102],
            [0.649, 0.393, 0.491, 0.151],
            [0.697, 0.401, 0.546, 0.123],
            [0.755, 0.482, 0.565, 0.076],
            [0.809, 0.487, 0.571, 0.052],
        ]
    } else {
        dos_long
    };
    // Au niveau de l’emmanchure, rabattre le coin antérieur de la combinaison.
    let epaule = posture.epaule_y();
    let sections: Vec<Section> = dos
        .map(|[x, y0, y1, l]| {
            let n = if (x - epaule).abs() < 0.053 { 1.24 } else { 2. };
            [x, y0, y1, l, n, 0.]
        })
        .to_vec();
    redresser(carene(
        &sections,
        Options {
            cotes,
            pas,
            ..NODE
        },
    ))
}

/// Os posé : angle, pivot au repos, pivot en place.
#[derive(Clone, Copy, Default)]
struct Os {
    a: f64,
    p: V,
    c: V,
}

fn corps_posture(formes: &mut Formes, posture: &Posture, nom_corps: &str, nom_bottines: &str) {
    let b = anatomie::vetements();
    let repos = |p: V| [p[2] * posture.epaisseur, p[1], -p[0] * LARGEUR];
    let repos_n = |n: V| norme([n[2] / posture.epaisseur, n[1], -n[0] / LARGEUR]);
    // 0 torse ; à gauche 3 humérus, 5 cuisse, 17 jambe, 21 pied ; à droite 2, 4, 16, 20.
    let mut os = [Os::default(); 22];
    let poser = |os: &[Os; 22], o: usize, v: V| {
        if o == 0 {
            return posture.torse(v);
        }
        let t = os[o];
        plus(t.c, tourner_z(t.a, sous(v, t.p)))
    };
    let normale = |os: &[Os; 22], o: usize, v: V, n: V| {
        if o == 0 {
            posture.normale_torse(n, v)
        } else {
            tourner_z(os[o].a, n)
        }
    };
    let epaule = posture.dossier + posture.bras;
    for (o, parent, a, y, x) in [
        (2, 0, epaule, EPAULE_REPOS, EPAULE_X),
        (3, 0, epaule, EPAULE_REPOS, EPAULE_X),
        (4, 0, posture.cuisse, HANCHE_REPOS, HANCHE_X),
        (5, 0, posture.cuisse, HANCHE_REPOS, HANCHE_X),
        (16, 4, posture.jambe, GENOU_REPOS, HANCHE_X),
        (17, 5, posture.jambe, GENOU_REPOS, HANCHE_X),
        (20, 16, posture.pied, CHEVILLE_REPOS, HANCHE_X),
        (21, 17, posture.pied, CHEVILLE_REPOS, HANCHE_X),
    ] {
        let cote = if o % 2 == 0 { 1. } else { -1. };
        let p = [0., y, cote * x * LARGEUR];
        let mut c = poser(&os, parent, p);
        if o == 2 || o == 3 {
            c[2] -= cote * RETRAIT_EPAULE;
        }
        os[o] = Os { a, p, c };
    }
    // Mains et avant-bras exclus ; des manches, seul le haut de l’épaule reste ici.
    let poses: Vec<Option<Coin>> = (0..b.positions.len())
        .map(|i| {
            let anatomie::Os(b1, b2, w) = b.os[i];
            let garder = b.matieres[i] != 0
                && (matches!(b1, 4 | 5 | 20 | 21)
                    || (matches!(b1, 2 | 3) && b.positions[i][1] >= COUPE_EPAULE));
            if !garder {
                return None;
            }
            let (v, n) = (repos(b.positions[i]), repos_n(b.normales[i]));
            let (a, na) = (poser(&os, b1, v), normale(&os, b1, v, n));
            let (d, nd) = if w > 0. {
                (poser(&os, b2, v), normale(&os, b2, v, n))
            } else {
                (a, na)
            };
            Some((melange(a, d, w), norme(melange(na, nd, w))))
        })
        .collect();
    let (mut costume, mut bottines) = (torse_pilote(28, 3, posture), Vec::new());
    for ids in &b.indices {
        let [Some(p), Some(q), Some(r)] = ids.map(|i| poses[i]) else {
            continue;
        };
        let dest = if b.matieres[ids[0]] == 4 {
            &mut bottines
        } else {
            &mut costume
        };
        dest.push([p.0, q.0, r.0, p.1, q.1, r.1]);
    }
    formes.poser(nom_corps, &costume);
    formes.poser(nom_bottines, &bottines);
}

// ------------------------------------------------------------------ bras
fn rayon_manche(y: f64) -> f64 {
    const PROFIL: [[f64; 3]; 7] = [
        [0.955, 0.039, 0.041],
        [1.04, 0.039, 0.043],
        [1.12, 0.044, 0.048],
        [1.19, 0.044, 0.048],
        [1.30, 0.069, 0.076],
        [1.40, 0.070, 0.076],
        [1.43, 0.061, 0.068],
    ];
    let mut i = 0;
    while i < PROFIL.len() - 2 && y > PROFIL[i + 1][0] {
        i += 1;
    }
    let (p, q) = (PROFIL[i], PROFIL[i + 1]);
    let u = max(0., min(1., (y - p[0]) / (q[0] - p[0])));
    ((p[1] + (q[1] - p[1]) * u) * LARGEUR + (p[2] + (q[2] - p[2]) * u) * EPAISSEUR_LONGUE) / 2.
}
/// Os du bras, axe y de l’articulation de départ vers celle d’arrivée, calotte aux articulations.
pub(crate) fn segment(longueur: f64, depart: f64, arrivee: f64, prolonge: f64, cotes: usize) -> Vec<Triangle> {
    let humerus = depart == EPAULE_REPOS;
    let r0 = if humerus { 0.023 } else { rayon_manche(depart) };
    let r1 = rayon_manche(arrivee);
    let mut profil: Vec<[f64; 2]> = Vec::new();
    let n = if humerus { 4 } else { 6 };
    for k in 1..=n {
        let a = k as f64 / n as f64 * PI / 2.;
        profil.push([if k == n { 0. } else { -r0 * cos(a) }, r0 * sin(a)]);
    }
    if humerus {
        profil.extend([[0., 0.0325], [0.012, 0.0235]]);
    }
    for k in 1..12 {
        let u = k as f64 / 12.;
        let r = rayon_manche(depart + (arrivee - depart) * u);
        let r = if humerus {
            min(r, r0 + 0.07 * u * u)
        } else {
            r
        };
        profil.push([u * longueur, r]);
    }
    if prolonge > 0. {
        profil.extend([[longueur, r1], [longueur + prolonge, 0.031]]);
    } else {
        for k in 0..6 {
            let a = k as f64 / 6. * PI / 2.;
            profil.push([longueur + r1 * sin(a), r1 * cos(a)]);
        }
    }
    let sections: Vec<Section> = profil.iter().map(|&[x, r]| [x, -r, r, r, 2., 0.]).collect();
    redresser(carene(
        &sections,
        Options {
            cotes,
            pas: 1,
            ..NODE
        },
    ))
}

pub(crate) const OS_BRAS: f64 = 0.33;
pub(crate) const OS_AVANT_BRAS: f64 = 0.27;

/// Formes de la coque longue et allégées : corps, cou, six bustes et bras simples.
pub(crate) fn longues(formes: &mut Formes) {
    let longue = Posture::longue();
    let courte = Posture::courte();
    corps_posture(formes, &longue, "pilote-corps", "pilote-bottines");
    formes.poser(
        "pilote-cou",
        &tube(
            &[
                longue.torse([-0.0085, 1.47, 0.]),
                longue.torse([-0.0085, 1.515, 0.]),
                [0.528, 0.760, 0.],
                [0.536, 0.805, 0.],
            ],
            0.043,
            18,
            3,
        ),
    );
    formes.poser("pilote-buste", &torse_pilote(28, 2, &longue));
    formes.poser(
        "pilote-buste-moyen",
        &torse_pilote(16, 1, &longue),
    );
    formes.poser(
        "pilote-buste-simple",
        &torse_pilote(12, 1, &longue),
    );
    formes.poser("pilote-buste-robe", &torse_pilote(28, 2, &courte));
    formes.poser(
        "pilote-buste-moyen-robe",
        &torse_pilote(16, 1, &courte),
    );
    formes.poser(
        "pilote-buste-simple-robe",
        &torse_pilote(12, 1, &courte),
    );
    formes.poser(
        "pilote-humerus-simple",
        &segment(OS_BRAS, 1.42, 1.19, 0., 10),
    );
    formes.poser(
        "pilote-avant-bras-simple",
        &segment(OS_AVANT_BRAS, 1.19, 0.955, 0.015, 10),
    );
}

pub(crate) fn batir(formes: &mut Formes) {
    casque(formes);
    corps_posture(formes, &Posture::courte(), "pilote-corps-robe", "pilote-bottines-robe");
    formes.poser(
        "pilote-cou-robe",
        &tube(
            &[
                [0.500, 0.755, 0.],
                [0.515, 0.795, 0.],
                [0.500, 0.860, 0.],
                [
                    0.536 - RECUL_CASQUE,
                    0.845 + ABAISSE_ROBE - ABAISSE_CASQUE,
                    0.,
                ],
            ],
            0.043,
            18,
            3,
        ),
    );
    formes.poser("pilote-humerus", &segment(OS_BRAS, 1.42, 1.19, 0., 20));
    // L’avant-bras entre de 1,5 cm dans la manchette du gant.
    formes.poser(
        "pilote-avant-bras",
        &segment(OS_AVANT_BRAS, 1.19, 0.955, 0.015, 18),
    );
}
