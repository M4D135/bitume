//! Dernières retouches de la carrosserie : passages de roue, joints, éclats, museau et aile de l’accueil.
use super::caisse::{S_COQUE, large};
use crate::export::outils::*;

/// Tour et quart de tour des éclats, arrondis comme dans l’original.
#[expect(clippy::approx_constant)]
const TOUR: f64 = 6.28;
#[expect(clippy::approx_constant)]
const QUART: f64 = 1.5708;

/// Triangles d’une forme, remis à leur place.
fn places(f: &Forme) -> Vec<Face> {
    let p = |v: V| [0, 1, 2].map(|k| v[k] * f.taille[k] + f.centre[k]);
    f.triangles
        .iter()
        .map(|t| [p(t[0]), p(t[1]), p(t[2])])
        .collect()
}

/// Angles des roues avant, gauche puis droite, pour un braquage donné.
fn braquages(d: f64) -> [f64; 2] {
    const EMPATTEMENT: f64 = 2.70;
    const DEMI_VOIE: f64 = 0.85;
    if d.abs() < 1e-5 {
        return [d, d];
    }
    let r = EMPATTEMENT / tan(d.abs());
    let interieur = atan(EMPATTEMENT / (r - DEMI_VOIE));
    let exterieur = atan(EMPATTEMENT / (r + DEMI_VOIE));
    if d > 0. {
        [exterieur, interieur]
    } else {
        [-interieur, -exterieur]
    }
}
/// Volume balayé par un pneu avant : centre, sinus et cosinus de son braquage.
struct Passage {
    x: f64,
    y: f64,
    z: f64,
    co: f64,
    si: f64,
}
const RAYON: f64 = 0.345;
const DEMI_LARGEUR: f64 = 0.34 / 2.;
fn passages() -> Vec<Passage> {
    let mut etats = Vec::new();
    for (i, z) in [-0.85, 0.85].into_iter().enumerate() {
        for course in [0., 0.075, -0.085] {
            for d in [-0.38, 0., 0.38] {
                let a = braquages(d)[i];
                etats.push(Passage {
                    x: 1.35,
                    y: RAYON + course,
                    z,
                    co: cos(a),
                    si: sin(a),
                });
            }
        }
    }
    etats
}
impl Passage {
    /// Point dans le repère de la roue braquée.
    fn local(&self, p: V) -> V {
        let (dx, dz) = (p[0] - self.x, p[2] - self.z);
        let (co, si) = (self.co, self.si);
        [dx * co + dz * si, p[1] - self.y, -dx * si + dz * co]
    }
    fn contient(&self, p: V, marge: f64) -> bool {
        let [x, y, z] = self.local(p);
        hypot2(x, y) < RAYON + marge && z.abs() < DEMI_LARGEUR + marge
    }
}
/// Sort un sommet des pneus le long du rayon, avec 8 mm de garde.
fn sortir(etats: &[Passage], v: V) -> (V, bool) {
    let (mut p, mut touche) = (v, false);
    for _ in 0..3 {
        for w in etats {
            let [x, y, z] = w.local(p);
            let rayon = hypot2(x, y);
            let garde = RAYON + 0.008;
            if rayon >= garde || z.abs() >= DEMI_LARGEUR + 0.008 {
                continue;
            }
            touche = true;
            let k = garde / max(rayon, 1e-6);
            p = [
                w.x + x * k * w.co - z * w.si,
                w.y + y * k,
                w.z + x * k * w.si + z * w.co,
            ];
        }
    }
    (p, touche)
}
/// Creuse les panneaux autour des pneus avant ; seules les faces qui franchissent le creux sont recoupées.
fn creuser(formes: &mut Formes) {
    let etats = passages();
    let milieu = |a: V, b: V| [0, 1, 2].map(|k| (a[k] + b[k]) / 2.);
    for nom in [
        "robe-caisson-claire",
        "robe-caisson-vive",
        "robe-caisson-bouche",
        "robe-avant-derives",
        "robe-avant-lames",
        "robe-deflecteur",
    ] {
        let Some(f) = formes.0.get(&format!("bitume-{nom}")) else {
            continue;
        };
        let mut touche = false;
        let mut mailles = places(f);
        for passe in 0..9 {
            let mut suite = Vec::with_capacity(mailles.len());
            let mut coupe = false;
            for face in mailles {
                let [a, b, c] = face.map(|v| {
                    let (p, pris) = sortir(&etats, v);
                    touche |= pris;
                    p
                });
                let (ab, bc, ca) = (milieu(a, b), milieu(b, c), milieu(c, a));
                let g = [0, 1, 2].map(|k| (a[k] + b[k] + c[k]) / 3.);
                let long = max(
                    max(longueur(sous(a, b)), longueur(sous(b, c))),
                    longueur(sous(c, a)),
                );
                let dedans = |p: V| etats.iter().any(|w| w.contient(p, 0.002));
                if passe < 8 && long > 0.02 && [ab, bc, ca, g].into_iter().any(dedans) {
                    suite.extend([[a, ab, ca], [ab, b, bc], [ca, bc, c], [ab, bc, ca]]);
                    coupe = true;
                } else {
                    suite.push([a, b, c]);
                }
            }
            mailles = suite;
            if !coupe {
                break;
            }
        }
        if touche {
            formes.poser(nom, &lisser(&mailles, 50.));
        }
    }
}

/// Joints de panneaux du museau, posés sur la peau.
fn joints(formes: &mut Formes) {
    let coque = profil(&S_COQUE);
    let mut t = Vec::new();
    let places: [fn(f64) -> f64; 2] = [|_| 1.95, |y| 1.78 - 0.12 * (y - 0.20)];
    for x in places {
        let (de, a) = (-0.35, PI + 0.35);
        let chemin: Vec<V> = (0..=28)
            .map(|i| {
                let angle = de + (a - de) * f64::from(i) / 28.;
                let mut q = point_section(coque(x(0.)), angle);
                for _ in 0..4 {
                    q = point_section(coque(x(q[1])), angle);
                }
                [q[0], q[1], large(q[2])]
            })
            .collect();
        t.extend(tube(&chemin, 0.0009, 5, 1));
    }
    formes.poser("robe-joints", &t);
}
/// Éclats tirés selon l’aire des faces, d’une suite fixe.
fn semer(peau: &[Face], nombre: usize, graine: u32, [petit, grand]: [f64; 2]) -> Vec<Triangle> {
    let mut n = graine;
    let mut hasard = || {
        n = (n ^ (n >> 15))
            .wrapping_mul(0x2c1b_3c6d)
            .wrapping_add(0x9e37_79b9);
        f64::from(n) / 4294967296.
    };
    let mut aire = 0.;
    let mut faces: Vec<(f64, Face, V)> = Vec::new();
    for &f in peau {
        let normale = croix(sous(f[1], f[0]), sous(f[2], f[0]));
        let l = longueur(normale);
        if l < 1e-9 {
            continue;
        }
        aire += l;
        faces.push((aire, f, normale.map(|v| v / l)));
    }
    let mut sortie = Vec::with_capacity(2 * nombre);
    for _ in 0..nombre {
        let cible = hasard() * aire;
        let rang = faces
            .partition_point(|f| f.0 < cible)
            .min(faces.len().saturating_sub(1));
        let Some(&(_, [a, b, c], normale)) = faces.get(rang) else {
            break;
        };
        let (u, v) = (hasard().sqrt(), hasard());
        let o = [0, 1, 2]
            .map(|k| a[k] * (1. - u) + b[k] * u * (1. - v) + c[k] * u * v + normale[k] * 0.0007);
        let aide = if normale[1].abs() < 0.8 {
            [0., 1., 0.]
        } else {
            [1., 0., 0.]
        };
        let e = norme(croix(normale, aide));
        let f = croix(normale, e);
        let t = petit + (grand - petit) * pow(hasard(), 4.);
        let w = hasard() * TOUR;
        let q = [0., 1., 2., 3.].map(|k| {
            let z = w + k * QUART;
            let m = t * (0.55 + 0.45 * hasard());
            [0, 1, 2].map(|j| o[j] + (e[j] * cos(z) + f[j] * sin(z)) * m)
        });
        for [i, j] in [[1, 2], [2, 3]] {
            sortie.push([q[0], q[i], q[j], normale, normale, normale]);
        }
    }
    sortie
}
fn eclats(formes: &mut Formes) {
    let mut t = Vec::new();
    for (i, (nom, nombre)) in [
        ("robe-goutte-claire", 620),
        ("robe-goutte-vive", 300),
        ("robe-avant-lames", 190),
        ("robe-avant-derives", 260),
        ("robe-caisson-claire", 320),
        ("robe-aile-claire", 160),
    ]
    .into_iter()
    .enumerate()
    {
        if let Some(f) = formes.0.get(&format!("bitume-{nom}")) {
            t.extend(semer(
                &places(f),
                nombre,
                911 + i as u32 * 7919,
                [0.0011, 0.0052],
            ));
        }
    }
    formes.poser("robe-eclats", &t);
}

/// Lame de l’aile avant ; les lèvres roulées gardent la peinture au-delà de la tangence.
fn lame(profil: &[[f64; 2]], seuil: usize, [aile, levres, dessous]: [&mut Vec<Face>; 3]) {
    const BORD: f64 = 0.815;
    for cote in [-1., 1.] {
        let point = |[x, y]: [f64; 2], i: usize| {
            let t = i as f64 / 10.;
            let z = cote * (0.052 + t * (BORD - 0.052));
            let q = z / BORD;
            [x + 0.044 * (1. - q * q), y + z.abs() * 0.008, z]
        };
        for (j, &p) in profil.iter().enumerate() {
            let q = profil[(j + 1) % profil.len()];
            for i in 0..10 {
                let (a, b) = (point(p, i), point(q, i));
                let (c, d) = (point(q, i + 1), point(p, i + 1));
                let lot = if j < 5 {
                    &mut *levres
                } else if j < seuil {
                    &mut *aile
                } else {
                    &mut *dessous
                };
                if cote > 0. {
                    lot.extend([[a, b, c], [a, c, d]]);
                } else {
                    lot.extend([[a, c, b], [a, d, c]]);
                }
            }
        }
    }
}
fn aile_avant(formes: &mut Formes) {
    let [mut panneaux, mut chants, mut dessous, mut aile, mut levres] = [const { Vec::new() }; 5];
    let basse = [
        [2.087, 0.146],
        [2.092, 0.149],
        [2.095, 0.154],
        [2.095, 0.160],
        [2.092, 0.165],
        [2.087, 0.169],
        [2.073, 0.172],
        [2.044, 0.176],
        [2.012, 0.181],
        [1.967, 0.189],
        [1.935, 0.193],
        [1.935, 0.188],
        [1.972, 0.174],
        [2.030, 0.156],
        [2.073, 0.146],
    ];
    let haute = [
        [2.010, 0.194],
        [2.017, 0.196],
        [2.020, 0.201],
        [2.020, 0.206],
        [2.017, 0.210],
        [2.012, 0.213],
        [1.996, 0.218],
        [1.964, 0.227],
        [1.930, 0.238],
        [1.901, 0.248],
        [1.901, 0.243],
        [1.943, 0.220],
        [1.976, 0.203],
        [1.997, 0.196],
    ];
    lame(&basse, 10, [&mut aile, &mut levres, &mut dessous]);
    lame(&haute, 9, [&mut aile, &mut levres, &mut dessous]);
    // Dérive de 9 mm, coins arrondis et chant apparent sur toute la hauteur.
    let bord = [
        [1.753, 0.082],
        [1.761, 0.081],
        [2.080, 0.106],
        [2.091, 0.109],
        [2.098, 0.116],
        [2.098, 0.181],
        [2.094, 0.192],
        [2.085, 0.202],
        [2.068, 0.213],
        [1.809, 0.332],
        [1.798, 0.334],
        [1.789, 0.330],
        [1.783, 0.321],
        [1.749, 0.091],
    ];
    for z in [0.815, -0.815] {
        let face = |i: usize, dz: f64| {
            let [x, y] = bord[i % bord.len()];
            [x, y, z + dz]
        };
        for i in 0..bord.len() {
            let (a, b) = (face(i, -0.0045), face(i + 1, -0.0045));
            let (c, d) = (face(i + 1, 0.0045), face(i, 0.0045));
            chants.extend([[a, b, c], [a, c, d]]);
            let gauche = [a, [1.856, 0.172, z - 0.0045], b];
            let droite = [d, c, [1.856, 0.172, z + 0.0045]];
            let (dehors, dedans) = if z < 0. {
                (gauche, droite)
            } else {
                (droite, gauche)
            };
            panneaux.push(dehors);
            dessous.push(dedans);
        }
    }
    panneaux.extend(chants);
    for (nom, faces) in [
        ("lames", aile),
        ("levres", levres),
        ("fente", dessous),
        ("derives", panneaux),
    ] {
        formes.poser(
            &format!("ferroview-accueil-avant-{nom}"),
            &lisser(&faces, 65.),
        );
    }
}
/// Resserre les 34 derniers centimètres du nez ; doublure, joints et éclats suivent la même peau.
fn museau(formes: &mut Formes) {
    for nom in ["goutte-claire", "goutte-dedans", "joints", "eclats"] {
        let Some(f) = formes.0.get(&format!("bitume-robe-{nom}")) else {
            continue;
        };
        let plier = |v: V, n: V| {
            let [x, y, z] = [0, 1, 2].map(|k| f.centre[k] + v[k] * f.taille[k]);
            // Les anciens éclats des lames ne doivent pas rester suspendus.
            if nom == "eclats" && x > 1.56 && z.abs() > 0.212 {
                return None;
            }
            let u = max(0., (x - 1.83) / 0.342);
            let q = u * u;
            let (sy, sz) = (1. - 0.09 * q, 1. - 0.12 * q);
            let hauteur = 0.015 + 0.09 * (y - 0.145);
            // Inverse transposée, pour ne pas casser le reflet sur le galbe.
            let [nx, ny, nz] = [0, 1, 2].map(|k| n[k] / f.taille[k]);
            let dq = 2. * u / 0.342;
            let pente = nx + dq * (hauteur * ny / sy + 0.12 * z * nz / sz);
            Some((
                [x + 0.035 * q, y - hauteur * q, z * sz],
                [pente / (1. + 0.035 * dq), ny / sy, nz / sz],
            ))
        };
        let triangles: Vec<Triangle> = f
            .triangles
            .iter()
            .filter_map(|t| {
                let (a, b, c) = (plier(t[0], t[3])?, plier(t[1], t[4])?, plier(t[2], t[5])?);
                Some([a.0, b.0, c.0, a.1, b.1, c.1])
            })
            .collect();
        formes.poser(&format!("ferroview-accueil-{nom}"), &triangles);
    }
}
pub(super) fn batir(formes: &mut Formes) {
    joints(formes);
    creuser(formes);
    eclats(formes);
    aile_avant(formes);
    museau(formes);
}
