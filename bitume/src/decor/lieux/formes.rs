//! Formes des lieux, bâties par calcul : rochers organiques, pyramides, arches, toits. Chacune est fermée et
//! normalisée dans le cube [−0,5 ; 0,5]³.
use super::calcaire;
use crate::circuit::{Maths, max, signe};
use crate::decor::calcul::{Hasard, PI, TAU, Vecteur, croix, fois, moins, plus, scalaire};
use crate::decor::{MaillageSolide, Triangle};
use std::collections::HashMap;

type Face = [usize; 3];

fn maillage_lisse(m: Maths, sommets: &[Vecteur], faces: &[Face], plat: bool) -> Vec<Triangle> {
    // Volume signé : les normales doivent sortir.
    let mut volume = 0.;
    for f in faces {
        let [a, b, c] = f.map(|i| sommets[i]);
        volume += a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0])
            + a[2] * (b[0] * c[1] - b[1] * c[0]);
    }
    let retourner = volume < 0.;
    let mut normales = vec![[0.; 3]; sommets.len()];
    let mut gardees = Vec::with_capacity(faces.len());
    for &[i, j, k] in faces {
        let f = if retourner { [i, k, j] } else { [i, j, k] };
        let [a, b, c] = f.map(|i| sommets[i]);
        let n = croix(moins(b, a), moins(c, a));
        let aire = m.norme(n);
        if aire < 1e-11 {
            continue;
        }
        if !plat {
            for i in f {
                normales[i] = plus(normales[i], n);
            }
        }
        gardees.push((f, n.map(|v| v / aire)));
    }
    if !plat {
        for n in &mut normales {
            *n = m.unite(*n);
        }
    }
    gardees
        .into_iter()
        .map(|(f, u)| {
            let [a, b, c] = f.map(|i| sommets[i]);
            let [na, nb, nc] = f.map(|i| if plat { u } else { normales[i] });
            [a, b, c, na, nb, nc]
        })
        .collect()
}

pub(super) fn normaliser(m: Maths, triangles: &[Triangle]) -> Vec<Triangle> {
    let mut bas = [f64::INFINITY; 3];
    let mut haut = [f64::NEG_INFINITY; 3];
    for t in triangles {
        for p in &t[..3] {
            for k in 0..3 {
                if p[k] < bas[k] {
                    bas[k] = p[k];
                }
                if p[k] > haut[k] {
                    haut[k] = p[k];
                }
            }
        }
    }
    let centre: Vecteur = std::array::from_fn(|k| (bas[k] + haut[k]) / 2.);
    let taille: Vecteur = std::array::from_fn(|k| max(1e-4, haut[k] - bas[k]));
    let mut sortie = Vec::with_capacity(triangles.len());
    for t in triangles {
        let point = |p: Vecteur| std::array::from_fn(|k| (p[k] - centre[k]) / taille[k]);
        let normale = |n: Vecteur| m.unite(std::array::from_fn(|k| n[k] * taille[k]));
        let [p0, p1, p2] = [t[0], t[1], t[2]].map(point);
        let [n0, n1, n2] = [t[3], t[4], t[5]].map(normale);
        let n = croix(moins(p1, p0), moins(p2, p0));
        if m.norme(n) < 1e-12 {
            continue;
        }
        sortie.push(if scalaire(n, plus(plus(n0, n1), n2)) <= 0. {
            [p0, p2, p1, n0, n2, n1]
        } else {
            [p0, p1, p2, n0, n1, n2]
        });
    }
    sortie
}

/// Icosaèdre dont chaque face est coupée deux fois en quatre.
fn icosphere(m: Maths) -> (Vec<Vecteur>, Vec<Face>) {
    let phi = (1. + 5f64.sqrt()) / 2.;
    let mut sommets: Vec<Vecteur> = [
        [-1., phi, 0.],
        [1., phi, 0.],
        [-1., -phi, 0.],
        [1., -phi, 0.],
        [0., -1., phi],
        [0., 1., phi],
        [0., -1., -phi],
        [0., 1., -phi],
        [phi, 0., -1.],
        [phi, 0., 1.],
        [-phi, 0., -1.],
        [-phi, 0., 1.],
    ]
    .iter()
    .map(|&v| m.unite(v))
    .collect();
    let mut faces: Vec<Face> = vec![
        [0, 11, 5],
        [0, 5, 1],
        [0, 1, 7],
        [0, 7, 10],
        [0, 10, 11],
        [1, 5, 9],
        [5, 11, 4],
        [11, 10, 2],
        [10, 7, 6],
        [7, 1, 8],
        [3, 9, 4],
        [3, 4, 2],
        [3, 2, 6],
        [3, 6, 8],
        [3, 8, 9],
        [4, 9, 5],
        [2, 4, 11],
        [6, 2, 10],
        [8, 6, 7],
        [9, 8, 1],
    ];
    let mut milieux = HashMap::new();
    let mut milieu = |sommets: &mut Vec<Vecteur>, a: usize, b: usize| {
        *milieux.entry((a.min(b), a.max(b))).or_insert_with(|| {
            let (p, q) = (sommets[a], sommets[b]);
            sommets.push(m.unite(std::array::from_fn(|k| (p[k] + q[k]) * 0.5)));
            sommets.len() - 1
        })
    };
    for _ in 0..2 {
        let mut suivantes = Vec::with_capacity(4 * faces.len());
        for [a, b, c] in faces {
            let ab = milieu(&mut sommets, a, b);
            let bc = milieu(&mut sommets, b, c);
            let ca = milieu(&mut sommets, c, a);
            suivantes.extend([[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]]);
        }
        faces = suivantes;
    }
    (sommets, faces)
}
/// Icosphère déplacée sommet par sommet.
fn sphere_deformee(m: Maths, deplacer: impl Fn(Vecteur) -> Vecteur) -> Vec<Triangle> {
    let (sommets, faces) = icosphere(m);
    let sommets: Vec<_> = sommets.into_iter().map(deplacer).collect();
    normaliser(m, &maillage_lisse(m, &sommets, &faces, false))
}
fn harmonique(m: Maths, [x, y, z]: Vecteur, f: f64, ph: f64) -> f64 {
    m.sin(f * x + ph) * m.cos(f * 0.85 * y - ph * 0.7) * m.cos(f * 0.75 * z + ph * 1.1)
        + 0.55 * m.cos(f * 1.25 * z + ph * 1.4) * m.sin(f * 1.1 * y + ph * 0.5)
}
/// `ondes` : fréquence, phase et amplitude.
fn rocher(m: Maths, ondes: [[f64; 3]; 3], aplat: f64, hauteur: f64) -> Vec<Triangle> {
    sphere_deformee(m, |v| {
        let mut r = 1.;
        for [f, ph, amp] in ondes {
            r += amp * harmonique(m, v, f, ph);
        }
        let r = max(0.42, r);
        let mut y = v[1] * r * hauteur;
        if y < 0. {
            y *= aplat;
        }
        [v[0] * r, y, v[2] * r]
    })
}

/// Tube fermé le long d'une courbe. `rayons` : demi-axes suivant la normale et la binormale.
fn tube(
    m: Maths,
    centres: &[Vecteur],
    rayons: &[[f64; 2]],
    segments: usize,
    reference: Vecteur,
    deformer: impl Fn(f64, f64) -> f64,
) -> Vec<Triangle> {
    let k_max = centres.len() - 1;
    let tangentes: Vec<_> = (0..=k_max)
        .map(|k| {
            m.unite(moins(
                centres[(k + 1).min(k_max)],
                centres[k.saturating_sub(1)],
            ))
        })
        .collect();
    let projeter = |n: Vecteur, t: Vecteur| moins(n, fois(t, scalaire(n, t)));
    let mut n = projeter(reference, tangentes[0]);
    if m.norme(n) < 1e-6 {
        n = if tangentes[0][1].abs() < 0.9 {
            [0., 1., 0.]
        } else {
            [1., 0., 0.]
        };
        n = projeter(n, tangentes[0]);
    }
    n = m.unite(n);
    let (mut sommets, mut faces) = (Vec::new(), Vec::new());
    for (k, (&t, &[rx, ry])) in tangentes.iter().zip(rayons).enumerate() {
        if k > 0 {
            let q = projeter(n, t);
            if m.norme(q) > 1e-9 {
                n = m.unite(q);
            }
        }
        let b = croix(t, n);
        for j in 0..segments {
            let a = j as f64 / segments as f64 * TAU;
            let (ca, sa) = (m.cos(a), m.sin(a));
            let g = deformer(k as f64, a);
            sommets.push(std::array::from_fn(|i| {
                centres[k][i] + (n[i] * ca * rx + b[i] * sa * ry) * g
            }));
        }
    }
    let rang = |k: usize, j: usize| k * segments + j % segments;
    for k in 0..k_max {
        for j in 0..segments {
            let (a, d) = (rang(k, j), rang(k, j + 1));
            let (b, c) = (rang(k + 1, j), rang(k + 1, j + 1));
            faces.extend([[a, c, b], [a, d, c]]);
        }
    }
    let debut = sommets.len();
    sommets.extend([centres[0], centres[k_max]]);
    for j in 0..segments {
        faces.push([debut, rang(0, j + 1), rang(0, j)]);
        faces.push([debut + 1, rang(k_max, j), rang(k_max, j + 1)]);
    }
    maillage_lisse(m, &sommets, &faces, false)
}

/// Révolution fermée autour de y, à douze pans. `profil` : rayon et hauteur.
fn revolution(m: Maths, profil: &[[f64; 2]], plat: bool) -> Vec<Triangle> {
    const PANS: usize = 12;
    let (mut sommets, mut faces) = (Vec::new(), Vec::new());
    for &[r, y] in profil {
        for j in 0..PANS {
            let a = j as f64 / PANS as f64 * TAU;
            sommets.push([r * m.cos(a), y, r * m.sin(a)]);
        }
    }
    let k_max = profil.len() - 1;
    let rang = |k: usize, j: usize| k * PANS + j % PANS;
    for k in 0..k_max {
        for j in 0..PANS {
            let (a, d) = (rang(k, j), rang(k, j + 1));
            let (b, c) = (rang(k + 1, j), rang(k + 1, j + 1));
            faces.extend([[a, b, c], [a, c, d]]);
        }
    }
    let bas = sommets.len();
    sommets.extend([[0., profil[0][1], 0.], [0., profil[k_max][1], 0.]]);
    for j in 0..PANS {
        faces.push([bas, rang(0, j), rang(0, j + 1)]);
        faces.push([bas + 1, rang(k_max, j + 1), rang(k_max, j)]);
    }
    normaliser(m, &maillage_lisse(m, &sommets, &faces, plat))
}

/// Lac asymétrique à dix-huit rives.
fn lac(m: Maths) -> Vec<Triangle> {
    const N: usize = 18;
    let mut hasard = Hasard::neuf(0xac1d_0001);
    let mut tirer = || hasard.tirer();
    let amp1 = 0.34 + tirer() * 0.1;
    let amp2 = 0.13 + tirer() * 0.07;
    let amp3 = 0.06 + tirer() * 0.04;
    let (ph1, ph2, ph3) = (tirer() * TAU, tirer() * TAU, tirer() * TAU);
    let (mut sommets, mut faces) = (Vec::new(), Vec::new());
    for i in 0..N {
        let a = (i as f64 / N as f64) * TAU;
        let r = 0.52
            + amp1 * m.sin(a + ph1) * 0.45
            + amp2 * m.sin(3. * a + ph2)
            + amp3 * m.sin(5. * a + ph3);
        let x = m.cos(a) * r;
        let z = m.sin(a) * r * (0.76 + 0.18 * m.sin(2. * a + ph2));
        sommets.extend([[x, 0.04, z], [x * 0.96, -0.04, z * 0.96]]);
    }
    let dessus = sommets.len();
    sommets.extend([[0., 0.05, 0.], [0., -0.05, 0.]]);
    for i in 0..N {
        let (t0, t1) = (i * 2, (i + 1) % N * 2);
        let (b0, b1) = (t0 + 1, t1 + 1);
        faces.extend([
            [dessus, t1, t0],
            [dessus + 1, b0, b1],
            [t0, t1, b1],
            [t0, b1, b0],
        ]);
    }
    normaliser(m, &maillage_lisse(m, &sommets, &faces, false))
}

/// Rideau d'eau incurvé, de largeur variable.
fn cascade(m: Maths) -> Vec<Triangle> {
    const SH: usize = 12;
    const SW: usize = 8;
    const RANGEE: usize = SW + 1;
    const DOS: usize = (SH + 1) * RANGEE;
    let mut hasard = Hasard::neuf(0xca5c_0002);
    let (mut sommets, mut faces) = (Vec::new(), Vec::new());
    let coupes: Vec<_> = (0..=SH)
        .map(|j| {
            let t = j as f64 / SH as f64;
            let largeur = 0.36 + 0.11 * m.sin(t * PI * 2.3 + 0.4) + 0.05 * m.sin(t * PI * 5.2);
            [
                max(0.18, largeur),
                0.07 * m.sin(t * PI * 1.7 + 0.4) + 0.03 * m.sin(t * PI * 4.1),
                0.06 * m.cos(t * PI * 1.9 + 0.7) + 0.03 * m.sin(t * PI * 3.3),
            ]
        })
        .collect();
    for (recul, bombe) in [(-0.05, -0.04), (0.05, 0.02)] {
        for (j, &[largeur, cx, cz]) in coupes.iter().enumerate() {
            let y = 0.5 - j as f64 / SH as f64;
            for i in 0..=SW {
                let u = (i as f64 / SW as f64) * 2. - 1.;
                let x = u * largeur + cx + (hasard.tirer() - 0.5) * 0.018;
                let y = y + (hasard.tirer() - 0.5) * 0.012;
                sommets.push([x, y, cz + recul + m.cos(u * PI * 0.5) * bombe]);
            }
        }
    }
    for j in 0..SH {
        for i in 0..SW {
            let a = j * RANGEE + i;
            let (b, c, d) = (a + 1, a + RANGEE, a + RANGEE + 1);
            faces.extend([
                [a, c, b],
                [b, c, d],
                [DOS + a, DOS + b, DOS + c],
                [DOS + b, DOS + d, DOS + c],
            ]);
        }
    }
    for j in 0..SH {
        let (g0, g1) = (j * RANGEE, (j + 1) * RANGEE);
        let (d0, d1) = (g0 + SW, g1 + SW);
        faces.extend([
            [g0, DOS + g0, g1],
            [g1, DOS + g0, DOS + g1],
            [d0, d1, DOS + d0],
            [d1, DOS + d1, DOS + d0],
        ]);
    }
    for i in 0..SW {
        let b0 = SH * RANGEE + i;
        faces.extend([
            [i, i + 1, DOS + i],
            [i + 1, DOS + i + 1, DOS + i],
            [b0, DOS + b0, b0 + 1],
            [b0 + 1, DOS + b0, DOS + b0 + 1],
        ]);
    }
    normaliser(m, &maillage_lisse(m, &sommets, &faces, false))
}

fn piton(m: Maths) -> Vec<Triangle> {
    sphere_deformee(m, |v| {
        let t = (v[1] + 1.) * 0.5;
        let fuseau = 0.96 - 0.62 * t * t;
        let onde = 1. + 0.16 * harmonique(m, v, 3.1, 0.8) + 0.09 * harmonique(m, v, 5.4, 2.1);
        let r = max(0.22, fuseau * onde);
        let mut y = v[1] * 1.45;
        if y < 0. {
            y *= 0.32;
        }
        [v[0] * r, y, v[2] * r]
    })
}
fn dune(m: Maths) -> Vec<Triangle> {
    sphere_deformee(m, |v| {
        let a = m.atan2(v[2], v[0]);
        let asymetrie = 1. + 0.26 * m.sin(a + 0.4) + 0.14 * m.cos(2. * a - 0.6);
        let x = v[0] * 1.35 * asymetrie;
        let z = (v[2] + 0.28 * v[0] * v[0]) * 0.92;
        let y = if v[1] > 0. {
            m.puissance(v[1], 1.25) * (0.55 + 0.18 * m.cos(a - 0.3))
        } else {
            v[1] * 0.12
        };
        [x, y, z]
    })
}

/// Quatre coins d'un carré horizontal, dans l'ordre de l'original.
fn carre(w: f64, y: f64) -> [Vecteur; 4] {
    [[-w, y, -w], [w, y, -w], [w, y, w], [-w, y, w]]
}
fn pyramide(m: Maths) -> Vec<Triangle> {
    let mut sommets = carre(0.5, -0.5).to_vec();
    sommets.push([0., 0.5, 0.]);
    let faces = [
        [0, 4, 1],
        [1, 4, 2],
        [2, 4, 3],
        [3, 4, 0],
        [0, 1, 2],
        [0, 2, 3],
    ];
    normaliser(m, &maillage_lisse(m, &sommets, &faces, true))
}
/// Cinq gradins.
fn pyramide_degres(m: Maths) -> Vec<Triangle> {
    let (mut sommets, mut faces) = (Vec::new(), Vec::new());
    for degre in 0..5 {
        let d = f64::from(degre);
        let (y0, y1) = (-0.5 + d / 5., -0.5 + (d + 1.) / 5.);
        let w0 = 0.5 * (1. - d / 5. * 0.78);
        let w1 = w0 * 0.93;
        let o = sommets.len();
        sommets.extend(carre(w0, y0));
        sommets.extend(carre(w1, y1));
        for s in 0..4 {
            let s1 = (s + 1) % 4;
            faces.extend([[o + s, o + 4 + s1, o + s1], [o + s, o + 4 + s, o + 4 + s1]]);
        }
        faces.extend([[o + 4, o + 7, o + 6], [o + 4, o + 6, o + 5]]);
        if degre == 0 {
            faces.extend([[o, o + 1, o + 2], [o, o + 2, o + 3]]);
        }
    }
    normaliser(m, &maillage_lisse(m, &sommets, &faces, true))
}
fn obelisque(m: Maths) -> Vec<Triangle> {
    let mut sommets = carre(0.5, -0.5).to_vec();
    sommets.extend(carre(0.32, 0.36));
    sommets.push([0., 0.5, 0.]);
    let mut faces = Vec::new();
    for s in 0..4 {
        let s1 = (s + 1) % 4;
        faces.extend([[s, 4 + s1, s1], [s, 4 + s, 4 + s1], [4 + s, 8, 4 + s1]]);
    }
    faces.extend([[0, 1, 2], [0, 2, 3]]);
    normaliser(m, &maillage_lisse(m, &sommets, &faces, true))
}

/// Points de passage d'une arche ou d'une voile, du paramètre 0 au paramètre 1.
fn courbe(pas: usize, f: impl Fn(f64) -> (Vecteur, [f64; 2])) -> (Vec<Vecteur>, Vec<[f64; 2]>) {
    (0..=pas).map(|k| f(k as f64 / pas as f64)).unzip()
}
fn arche_naturelle(m: Maths) -> Vec<Triangle> {
    let (points, rayons) = courbe(18, |s| {
        let u = s * 2. - 1.;
        let z = signe(u) * m.puissance(u.abs(), 0.72) * 0.46;
        let y = -0.5 + m.puissance(max(0., 1. - u * u), 0.62) * 0.92;
        let epaisseur = 0.085 + 0.075 * m.puissance(u.abs(), 1.6);
        (
            [0.025 * m.sin(s * PI * 3.), y, z],
            [epaisseur * 1.15, epaisseur * 0.88],
        )
    });
    let deformer =
        |k: f64, a: f64| 1. + 0.16 * m.sin(k * 1.3 + a * 2.) + 0.09 * m.cos(k * 2.1 - a * 3.);
    normaliser(m, &tube(m, &points, &rayons, 10, [1., 0., 0.], deformer))
}
fn arche_pont(m: Maths) -> Vec<Triangle> {
    let (points, rayons) = courbe(18, |s| {
        let u = s * 2. - 1.;
        let y = -0.5 + max(0., 1. - u * u * 0.96).sqrt() * 0.94;
        ([0., y, u * 0.47], [0.14, 0.055 + 0.032 * u * u])
    });
    normaliser(m, &tube(m, &points, &rayons, 8, [1., 0., 0.], |_, _| 1.))
}
fn voile(m: Maths) -> Vec<Triangle> {
    let (points, rayons) = courbe(10, |s| {
        let large = 0.38 * (1. - s * 0.88) + 0.02;
        let ventre = 0.14 * m.sin(PI * s);
        ([ventre, -0.48 + s * 0.96, -0.12 * (1. - s)], [0.028, large])
    });
    normaliser(m, &tube(m, &points, &rayons, 8, [1., 0., 0.], |_, _| 1.))
}
/// Toit concave dont les quatre coins se relèvent.
fn toit_pagode(m: Maths) -> Vec<Triangle> {
    const R: usize = 6;
    let (mut sommets, mut faces) = (Vec::new(), Vec::new());
    for r in 0..=R {
        let t = r as f64 / R as f64;
        let w = 0.04 + 0.46 * t;
        let milieu = 0.45 * m.puissance(1. - t, 1.55) - 0.35;
        let coin = milieu + 0.13 * m.puissance(t, 2.4);
        sommets.extend([
            [-w, coin, -w],
            [0., milieu, -w * 0.94],
            [w, coin, -w],
            [w * 0.94, milieu, 0.],
            [w, coin, w],
            [0., milieu, w * 0.94],
            [-w, coin, w],
            [-w * 0.94, milieu, 0.],
        ]);
    }
    for r in 0..R {
        for j in 0..8 {
            let j1 = (j + 1) % 8;
            let (a, b, c, d) = (r * 8 + j, r * 8 + 8 + j, r * 8 + 8 + j1, r * 8 + j1);
            faces.extend([[a, c, b], [a, d, c]]);
        }
    }
    let sommet = sommets.len();
    sommets.extend([[0., 0.5, 0.], [0., -0.42, 0.]]);
    for j in 0..8 {
        let j1 = (j + 1) % 8;
        faces.extend([[sommet, j1, j], [sommet + 1, R * 8 + j, R * 8 + j1]]);
    }
    normaliser(m, &maillage_lisse(m, &sommets, &faces, true))
}
/// Sept palmes recourbées.
fn palme(m: Maths) -> Vec<Triangle> {
    let mut triangles = Vec::new();
    for p in 0..7 {
        let a = f64::from(p) / 7. * TAU + 0.25;
        let (ca, sa) = (m.cos(a), m.sin(a));
        let (points, rayons) = courbe(6, |t| {
            let distance = 0.04 + t * 0.46;
            let y = 0.12 + 0.18 * m.sin(t * PI * 0.75) - 0.32 * t * t;
            (
                [ca * distance, y, sa * distance],
                [
                    0.022 * (1. - 0.6 * t),
                    0.078 * m.sin(PI * (0.12 + 0.82 * t)),
                ],
            )
        });
        triangles.extend(tube(m, &points, &rayons, 6, [0., 1., 0.], |_, _| 1.));
    }
    normaliser(m, &triangles)
}

pub(super) const GALETS: [&str; 3] = [
    "bitume-lieu-galet-a",
    "bitume-lieu-galet-b",
    "bitume-lieu-galet-c",
];
/// Blocs à strates de la Corniche, bâtis seulement quand le catalogue Nature est chargé.
pub(super) const CALANQUES: [(&str, u32); 2] = [
    ("bitume-lieu-calanque-13007", 13007),
    ("bitume-lieu-calanque-13008", 13008),
];
pub(super) const ARCHE_NATURELLE: &str = "bitume-lieu-arche-naturelle";

/// Toutes les formes, dans l'ordre d'enregistrement de l'original.
pub(super) fn toutes(m: Maths, nature: bool) -> Vec<(&'static str, Vec<Triangle>)> {
    let mut formes = vec![
        (
            GALETS[0],
            rocher(
                m,
                [[2.2, 0.7, 0.22], [3.6, 1.9, 0.14], [5.4, 0.4, 0.08]],
                0.48,
                0.85,
            ),
        ),
        (
            GALETS[1],
            rocher(
                m,
                [[2.7, 1.4, 0.24], [4.1, 0.6, 0.13], [6.2, 2.3, 0.07]],
                0.52,
                0.72,
            ),
        ),
        (
            GALETS[2],
            rocher(
                m,
                [[1.9, 2.2, 0.26], [3.3, 0.9, 0.15], [5., 1.7, 0.09]],
                0.45,
                1.05,
            ),
        ),
        (
            "bitume-lieu-rocher-volcan",
            rocher(
                m,
                [[2.4, 0.5, 0.2], [4.4, 2.1, 0.14], [6.8, 1.1, 0.08]],
                0.32,
                0.68,
            ),
        ),
        (
            "bitume-lieu-rocher-alpin",
            rocher(
                m,
                [[2.1, 1.1, 0.28], [3.9, 2.6, 0.16], [5.7, 0.8, 0.09]],
                0.38,
                1.18,
            ),
        ),
    ];
    if nature {
        for (nom, graine) in CALANQUES {
            formes.push((nom, normaliser(m, &calcaire::rocher(m, graine))));
        }
    }
    let bulbe = [
        [0.24, -0.5],
        [0.3, -0.38],
        [0.46, -0.2],
        [0.5, -0.02],
        [0.42, 0.14],
        [0.22, 0.28],
        [0.08, 0.4],
        [0.02, 0.5],
    ];
    let fumerolle = [
        [0.5, -0.5],
        [0.44, -0.22],
        [0.34, 0.06],
        [0.26, 0.3],
        [0.22, 0.48],
        [0.14, 0.42],
    ];
    let cone = [[0.5, -0.5], [0.36, -0.15], [0.2, 0.18], [0.02, 0.5]];
    formes.extend([
        ("bitume-lieu-lac-organique", lac(m)),
        ("bitume-lieu-cascade", cascade(m)),
        ("bitume-lieu-rocher-calcaire", piton(m)),
        ("bitume-lieu-dune", dune(m)),
        ("bitume-lieu-pyramide", pyramide(m)),
        ("bitume-lieu-pyramide-degres", pyramide_degres(m)),
        ("bitume-lieu-obelisque", obelisque(m)),
        (ARCHE_NATURELLE, arche_naturelle(m)),
        ("bitume-lieu-arche-pont", arche_pont(m)),
        ("bitume-lieu-toit-pagode", toit_pagode(m)),
        ("bitume-lieu-bulbe", revolution(m, &bulbe, false)),
        ("bitume-lieu-voile", voile(m)),
        ("bitume-lieu-palme", palme(m)),
        ("bitume-lieu-fumerolle", revolution(m, &fumerolle, false)),
        ("bitume-lieu-cone", revolution(m, &cone, true)),
    ]);
    formes
}

/// Positions distinctes d'une forme et rang de chaque coin. L'original compare leur écriture décimale : +0 et −0 se
/// confondent, la première rencontrée reste.
pub(super) fn points(triangles: &[Triangle]) -> (Vec<Vecteur>, Vec<u32>) {
    let (mut points, mut rangs) = (Vec::new(), HashMap::new());
    let indices = triangles
        .iter()
        .flat_map(|t| &t[..3])
        .map(|&p| {
            *rangs
                .entry(p.map(|v| (v + 0.).to_bits()))
                .or_insert_with(|| {
                    points.push(p);
                    points.len() as u32 - 1
                })
        })
        .collect();
    (points, indices)
}
/// Maillage de collision de l'arche et ses points d'appui : les deux disques de dix triangles sous les pieds.
pub(super) fn arche_solide(triangles: &[Triangle]) -> (MaillageSolide, Vec<Vecteur>) {
    let (points, indices) = points(triangles);
    let mut pieds = Vec::new();
    for &i in &indices[(3 * triangles.len()).saturating_sub(60)..] {
        if !pieds.contains(&i) {
            pieds.push(i);
        }
    }
    let pieds = pieds.into_iter().map(|i| points[i as usize]).collect();
    let sommets = points.into_iter().flatten().map(|v| v as f32).collect();
    (MaillageSolide { sommets, indices }, pieds)
}
