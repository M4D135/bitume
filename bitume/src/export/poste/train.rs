//! Trains de la maquette : bras ovales, porte-moyeux forgés, disques ventilés, étriers et soufflets.
use crate::export::outils::*;

const TAU: f64 = PI * 2.;
#[derive(Clone, Copy)]
pub enum Essieu {
    Avant,
    Arriere,
}
pub struct Piece {
    pub nom: String,
    pub mat: f64,
    pub triangles: Vec<Triangle>,
}

/// Tube elliptique ; `epaule` resserre ses deux bouts.
fn ovale(a: V, b: V, [rx, ry]: [f64; 2], n: usize, epaule: bool) -> Vec<Triangle> {
    let mut t = Vec::new();
    let axe = unite(sous(b, a));
    let l = longueur(sous(b, a));
    let aide = if axe[1].abs() < 0.95 {
        [0., 1., 0.]
    } else {
        [1., 0., 0.]
    };
    let u = unite(croix(aide, axe));
    let v = croix(axe, u);
    let bord = min(0.018, l * 0.12);
    let profil = if epaule {
        vec![[0., 0.79], [bord, 1.], [l - bord, 1.], [l, 0.79]]
    } else {
        vec![[0., 1.], [l, 1.]]
    };
    let fin: usize = profil.len() - 1;
    let anneaux: Vec<Vec<(V, V)>> = (0..=fin)
        .map(|j| {
            let [s, k] = profil[j];
            let (p0, p1) = (profil[j.saturating_sub(1)], profil[fin.min(j + 1)]);
            let pente = (p1[1] - p0[1]) / (p1[0] - p0[0]);
            (0..n)
                .map(|i| {
                    let q = TAU * i as f64 / n as f64;
                    let (co, si) = (cos(q), sin(q));
                    let p = plus(
                        plus(a, fois(axe, s)),
                        plus(fois(u, rx * k * co), fois(v, ry * k * si)),
                    );
                    let dt = plus(fois(u, -rx * k * si), fois(v, ry * k * co));
                    let ds = plus(
                        axe,
                        plus(fois(u, rx * pente * co), fois(v, ry * pente * si)),
                    );
                    (p, unite(croix(dt, ds)))
                })
                .collect()
        })
        .collect();
    for r in anneaux.windows(2) {
        for i in 0..n {
            let k = (i + 1) % n;
            let (a, c, d, e) = (r[0][i], r[1][k], r[1][i], r[0][k]);
            ranger4(&mut t, [a.0, e.0, c.0, d.0], [a.1, e.1, c.1, d.1]);
        }
    }
    for (j, p, normale) in [(0, a, fois(axe, -1.)), (fin, b, axe)] {
        for i in 0..n {
            let bord = [p, anneaux[j][i].0, anneaux[j][(i + 1) % n].0];
            ranger(&mut t, bord, [normale; 3]);
        }
    }
    t
}
fn boule(c: V, r: f64) -> Vec<Triangle> {
    const N: usize = 8;
    let mut t = Vec::new();
    let anneaux: Vec<Vec<(V, V)>> = (1..4)
        .map(|j| {
            let phi = PI * j as f64 / 4.;
            (0..N)
                .map(|i| {
                    let q = TAU * i as f64 / N as f64;
                    let n = [sin(phi) * cos(q), cos(phi), sin(phi) * sin(q)];
                    (plus(c, fois(n, r)), n)
                })
                .collect()
        })
        .collect();
    for r in anneaux.windows(2) {
        for i in 0..N {
            let k = (i + 1) % N;
            let (a, b, e, d) = (r[0][i], r[0][k], r[1][k], r[1][i]);
            ranger4(&mut t, [a.0, b.0, e.0, d.0], [a.1, b.1, e.1, d.1]);
        }
    }
    for i in 0..N {
        let k = (i + 1) % N;
        for (bord, sens) in [(&anneaux[0], 1.), (&anneaux[2], -1.)] {
            let pole = plus(c, [0., sens * r, 0.]);
            ranger(
                &mut t,
                [pole, bord[i].0, bord[k].0],
                [[0., sens, 0.], bord[i].1, bord[k].1],
            );
        }
    }
    t
}
/// Révolution autour d’un axe z : arêtes franches du profil (rayon, z), normales lissées sur le tour.
fn tour(x: f64, y: f64, profil: &[[f64; 2]], n: usize) -> Vec<Triangle> {
    let mut t = Vec::new();
    for (j, &[ra, za]) in profil.iter().enumerate() {
        let [rb, zb] = profil[(j + 1) % profil.len()];
        let normale = unite([zb - za, 0., ra - rb]);
        let point = |r: f64, z: f64, q: f64| [x + r * cos(q), y + r * sin(q), z];
        let norme = |q: f64| [normale[0] * cos(q), normale[0] * sin(q), normale[2]];
        for i in 0..n {
            let a = TAU * i as f64 / n as f64;
            let b = TAU * (i + 1) as f64 / n as f64;
            ranger4(
                &mut t,
                [
                    point(ra, za, a),
                    point(ra, za, b),
                    point(rb, zb, b),
                    point(rb, zb, a),
                ],
                [norme(a), norme(b), norme(b), norme(a)],
            );
        }
    }
    t
}
fn prisme(poly: &[[f64; 2]], z0: f64, z1: f64) -> Vec<Triangle> {
    let mut t = Vec::new();
    let n = poly.len();
    let p = |i: usize, z: f64| [poly[i][0], poly[i][1], z];
    for i in 1..n - 1 {
        for (z, sens) in [(z0, -1.), (z1, 1.)] {
            ranger(&mut t, [p(0, z), p(i, z), p(i + 1, z)], [[0., 0., sens]; 3]);
        }
    }
    for i in 0..n {
        let k = (i + 1) % n;
        let normale = unite([poly[k][1] - poly[i][1], poly[i][0] - poly[k][0], 0.]);
        ranger4(
            &mut t,
            [p(i, z0), p(k, z0), p(k, z1), p(i, z1)],
            [normale; 4],
        );
    }
    t
}
/// Porte-moyeu forgé : ventre du roulement, col supérieur et pied inférieur.
fn montant(x: f64, y: f64, z: f64) -> Vec<Triangle> {
    const N: usize = 10;
    const LIGNES: [[f64; 4]; 5] = [
        [-0.115, 0.020, 0.018, -0.010],
        [-0.072, 0.026, 0.026, -0.004],
        [0., 0.051, 0.038, 0.012],
        [0.063, 0.031, 0.025, -0.003],
        [0.110, 0.020, 0.017, -0.015],
    ];
    let mut t = Vec::new();
    let anneaux: Vec<Vec<(V, V)>> = (0..5_usize)
        .map(|j| {
            let [h, rx, rz, dz] = LIGNES[j];
            let (a, b) = (LIGNES[j.saturating_sub(1)], LIGNES[4.min(j + 1)]);
            let dh = b[0] - a[0];
            let [sx, sz, sc] = [1, 2, 3].map(|c| (b[c] - a[c]) / dh);
            (0..N)
                .map(|i| {
                    let q = TAU * i as f64 / N as f64;
                    let (co, si) = (cos(q), sin(q));
                    let n = [
                        co / rx,
                        -sx * co * co / rx - (sc + sz * si) * si / rz,
                        si / rz,
                    ];
                    ([x + rx * co, y + h, z + dz + rz * si], unite(n))
                })
                .collect()
        })
        .collect();
    for r in anneaux.windows(2) {
        for i in 0..N {
            let k = (i + 1) % N;
            let (a, b, c, d) = (r[0][i], r[0][k], r[1][k], r[1][i]);
            ranger4(&mut t, [a.0, b.0, c.0, d.0], [a.1, b.1, c.1, d.1]);
        }
    }
    for (j, sens) in [(0, -1.), (4, 1.)] {
        let c = [x, y + LIGNES[j][0], z + LIGNES[j][3]];
        for i in 0..N {
            let bord = [c, anneaux[j][i].0, anneaux[j][(i + 1) % N].0];
            ranger(&mut t, bord, [[0., sens, 0.]; 3]);
        }
    }
    t
}
fn chape(c: V) -> Vec<Triangle> {
    let [x, _, z] = c;
    let poly = [
        [x - 0.018, z - 0.020],
        [x + 0.018, z - 0.020],
        [x + 0.018, z + 0.009],
        [x + 0.010, z + 0.019],
        [x - 0.010, z + 0.019],
        [x - 0.018, z + 0.009],
    ];
    let mut t = Vec::new();
    for h in [-0.012, 0.012] {
        // L’échange de y et z est une réflexion : l’ordre des sommets change aussi.
        for f in prisme(&poly, c[1] + h - 0.003, c[1] + h + 0.003) {
            let q = f.map(|v| [v[0], v[2], v[1]]);
            t.push([q[0], q[2], q[1], q[3], q[5], q[4]]);
        }
    }
    t
}
/// Deux pistes, douze ailettes radiales et un vrai vide d’air entre elles.
fn disque(x: f64, y: f64, z: f64) -> Vec<Triangle> {
    let (r, ri) = (0.157, 0.065);
    let profil = [
        [ri, z],
        [r - 0.001, z],
        [r, z + 0.001],
        [r, z + 0.005],
        [0.077, z + 0.005],
        [0.077, z + 0.017],
        [r, z + 0.017],
        [r, z + 0.021],
        [r - 0.001, z + 0.022],
        [ri, z + 0.022],
    ];
    let mut t = tour(x, y, &profil, 32);
    for i in 0..12 {
        let (q, dq) = (TAU * i as f64 / 12., 0.022);
        let p = |r: f64, a: f64| [x + r * cos(a), y + r * sin(a)];
        let ailette = [
            p(0.076, q - dq),
            p(0.155, q - dq),
            p(0.155, q + dq),
            p(0.076, q + dq),
        ];
        t.extend(prisme(&ailette, z + 0.005, z + 0.017));
    }
    t
}
fn etrier(x: f64, y: f64, z: f64) -> Vec<Triangle> {
    let machoire = [
        [x - 0.151, y - 0.075],
        [x - 0.123, y - 0.053],
        [x - 0.121, y + 0.053],
        [x - 0.148, y + 0.078],
        [x - 0.174, y + 0.056],
        [x - 0.175, y - 0.051],
    ];
    let pont = [
        [x - 0.176, y - 0.045],
        [x - 0.162, y - 0.045],
        [x - 0.162, y + 0.045],
        [x - 0.176, y + 0.045],
    ];
    let mut t = prisme(&machoire, z - 0.013, z - 0.0015);
    t.extend(prisme(&machoire, z + 0.0235, z + 0.0355));
    t.extend(prisme(&pont, z - 0.013, z + 0.0355));
    for dy in [-0.032, 0.034] {
        for [a, b] in [[-0.016, -0.0015], [0.0235, 0.038]] {
            let bout = |d: f64| [x - 0.149, y + dy, z + d];
            t.extend(ovale(bout(a), bout(b), [0.018; 2], 8, false));
        }
    }
    t
}
fn soufflet(x: f64, y: f64, a: f64, b: f64) -> Vec<Triangle> {
    let mut profil = vec![[0.016, a]];
    for i in 0..=10 {
        let s = i as f64 / 10.;
        let r = (if i % 2 != 0 { 0.020 } else { 0.032 }) * (0.88 + 0.12 * sin(PI * s));
        profil.push([r, a + 0.005 + (b - a - 0.010) * s]);
    }
    profil.extend([[0.016, b], [0.014, b], [0.014, a]]);
    tour(x, y, &profil, 10)
}
fn boulon(c: V) -> Vec<Triangle> {
    ovale(
        plus(c, [0., -0.021, 0.]),
        plus(c, [0., 0.021, 0.]),
        [0.006; 2],
        6,
        false,
    )
}

/// Pièce de droite, puis son miroir à gauche.
fn poser(pieces: &mut Vec<Piece>, nom: &str, mat: f64, triangles: Vec<Triangle>) {
    let gauche = triangles
        .iter()
        .map(|f| {
            let q = f.map(|p| [p[0], p[1], p[2] * -1.]);
            [q[0], q[2], q[1], q[3], q[5], q[4]]
        })
        .collect();
    for (cote, triangles) in [("d", triangles), ("g", gauche)] {
        pieces.push(Piece {
            nom: format!("{cote}-{nom}"),
            mat,
            triangles,
        });
    }
}

/// Les deux pattes qui portent l’étrier.
fn pattes(x: f64, y: f64, z_montant: f64, z_frein: f64) -> Vec<Triangle> {
    [-0.050, 0.050]
        .into_iter()
        .flat_map(|dy| {
            ovale(
                [x - 0.026, y + dy, z_montant + 0.015],
                [x - 0.145, y + dy, z_frein - 0.008],
                [0.0075, 0.009],
                8,
                false,
            )
        })
        .collect()
}

/// La carrosserie ne prend au train avant que ses étriers et leurs pattes ; l’arrière est complet.
pub fn creer(essieu: Essieu) -> Vec<Piece> {
    let mut pieces = Vec::new();
    if matches!(essieu, Essieu::Avant) {
        let support = pattes(1.35, 0.345, 0.650, 0.702);
        poser(&mut pieces, "porte-moyeu-pattes-etrier", 1.125, support);
        poser(&mut pieces, "etrier", 1.125, etrier(1.35, 0.345, 0.702));
        return pieces;
    }
    let (x, y, z_frein, z_montant) = (-1.35, 0.41, 0.573, 0.518);
    let ancrages = [
        [-1.68, 0.46, 0.22],
        [-1.05, 0.44, 0.22],
        [-1.75, 0.20, 0.22],
        [-1.00, 0.22, 0.22],
    ];
    let extremites = [
        [-1.40, 0.505, 0.500],
        [-1.30, 0.505, 0.500],
        [-1.40, 0.30, 0.510],
        [-1.30, 0.30, 0.510],
    ];
    let noms = [
        "superieur-arriere",
        "superieur-avant",
        "inferieur-arriere",
        "inferieur-avant",
    ];
    let [mut rotules, mut chapes, mut boulons] = [const { Vec::new() }; 3];
    for i in 0..4 {
        let c = ancrages[i];
        let bras = ovale(c, extremites[i], [0.016, 0.0095], 12, true);
        poser(&mut pieces, &format!("bras-{}", noms[i]), 7., bras);
        rotules.extend(boule(c, 0.010));
        chapes.extend(chape(c));
        boulons.extend(boulon(c));
    }
    for c in extremites {
        rotules.extend(boule(c, 0.012));
    }
    let arbre = ovale([x, y, 0.225], [x, y, 0.640], [0.015; 2], 10, false);
    poser(&mut pieces, "demi-arbre", 1.125, arbre);
    let mut soufflets = soufflet(x, y, 0.265, 0.336);
    soufflets.extend(soufflet(x, y, 0.461, 0.532));
    poser(&mut pieces, "soufflets", 7., soufflets);
    let mut colliers = Vec::new();
    for z in [0.266, 0.333, 0.462, 0.529] {
        let profil = [
            [0.0155, z],
            [0.019, z],
            [0.019, z + 0.003],
            [0.0155, z + 0.003],
        ];
        colliers.extend(tour(x, y, &profil, 8));
    }
    poser(&mut pieces, "colliers-soufflets", 1.125, colliers);
    poser(&mut pieces, "rotules", 1.125, rotules);
    poser(&mut pieces, "chapes", 7., chapes);
    poser(&mut pieces, "porte-moyeu", 1.125, montant(x, y, z_montant));
    let mut traverses = ovale(extremites[0], extremites[1], [0.014; 2], 6, false);
    traverses.extend(ovale(extremites[2], extremites[3], [0.014; 2], 6, false));
    poser(&mut pieces, "porte-moyeu-traverses", 1.125, traverses);
    let support = pattes(x, y, z_montant, z_frein);
    poser(&mut pieces, "porte-moyeu-pattes-etrier", 1.125, support);
    poser(&mut pieces, "disque-ventile", 1.125, disque(x, y, z_frein));
    poser(&mut pieces, "etrier", 1.125, etrier(x, y, z_frein));
    let moyeu = [
        [0.025, z_montant],
        [0.046, z_montant],
        [0.046, z_frein - 0.005],
        [0.068, z_frein - 0.005],
        [0.068, z_frein + 0.003],
        [0.039, z_frein + 0.003],
        [0.039, z_frein + 0.063],
        [0.025, z_frein + 0.063],
    ];
    poser(&mut pieces, "moyeu", 1.125, tour(x, y, &moyeu, 16));
    for i in 0..5 {
        let q = TAU * i as f64 / 5.;
        let p = [x + 0.053 * cos(q), y + 0.053 * sin(q), z_frein - 0.008];
        boulons.extend(ovale(p, plus(p, [0., 0., 0.007]), [0.005; 2], 6, false));
    }
    poser(&mut pieces, "boulons", 1.125, boulons);
    pieces
}
