//! Fougère à cinq frondes et couronne de terreau, ramenées au cube unité.
use crate::circuit::{max, min};
use crate::export::animaux::formes::{TAU, Triangle, V3, vsub};
use crate::export::animaux::hasard::Alea;
use crate::export::public::maillages::unite;
use ferro::fmath::{
    hypot3,
    v8::{cos, sin},
};
use std::f64::consts::PI;

fn croix(a: V3, b: V3) -> V3 {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}
fn triangle(sortie: &mut Vec<Triangle>, a: V3, b: V3, c: V3, deux_faces: bool) {
    let n = croix(vsub(b, a), vsub(c, a));
    let aire = hypot3(n[0], n[1], n[2]);
    if aire < 1e-10 {
        return;
    }
    let n = n.map(|v| v / aire);
    sortie.push([a, b, c, n, n, n]);
    if deux_faces {
        let n = n.map(|v| -v);
        sortie.push([a, c, b, n, n, n]);
    }
}
/// Axe d'une tige et direction qui le croise.
fn axes(a: V3, b: V3) -> [V3; 2] {
    let axe = unite(vsub(b, a));
    let appui = if axe[1].abs() < 0.9 {
        [0., 1., 0.]
    } else {
        [1., 0., 0.]
    };
    [axe, unite(croix(axe, appui))]
}
fn tige(sortie: &mut Vec<Triangle>, a: V3, b: V3, rayon: f64) {
    let [axe, cote] = axes(a, b);
    let face = croix(axe, cote);
    let anneau = |p: V3, r: f64| -> [V3; 3] {
        std::array::from_fn(|i| {
            let angle = i as f64 * TAU / 3.;
            std::array::from_fn(|k| p[k] + r * (cote[k] * cos(angle) + face[k] * sin(angle)))
        })
    };
    let (bas, haut) = (anneau(a, rayon), anneau(b, rayon * 0.45));
    for i in 0..3 {
        let j = (i + 1) % 3;
        triangle(sortie, bas[i], haut[j], haut[i], false);
        triangle(sortie, bas[i], bas[j], haut[j], false);
    }
}
/// Équivalent lointain d'une tige : un seul plan des deux faces.
fn lance(sortie: &mut Vec<Triangle>, a: V3, b: V3, largeur: f64) {
    let [_, cote] = axes(a, b);
    let l = largeur / 2.;
    triangle(
        sortie,
        std::array::from_fn(|k| a[k] - cote[k] * l),
        std::array::from_fn(|k| a[k] + cote[k] * l),
        b,
        true,
    );
}
fn frondes(proche: bool) -> Vec<Triangle> {
    let mut r = Alea(2411);
    let mut tri = Vec::new();
    for i in 0..5 {
        let a = f64::from(i) * TAU / 5. + (r.tirer() - 0.5) * 0.55;
        let h = 0.34 + r.tirer() * 0.20;
        let pied = [0.; 3];
        let milieu = [cos(a) * 0.07, h * 0.62, sin(a) * 0.07];
        let bout = [cos(a) * 0.30, h * 0.94, sin(a) * 0.30];
        let avant = [cos(a), 0., sin(a)];
        let cote = [-avant[2], 0., avant[0]];
        if proche {
            tige(&mut tri, pied, milieu, 0.010);
            tige(&mut tri, milieu, bout, 0.006);
        } else {
            lance(&mut tri, pied, milieu, 0.050);
            lance(&mut tri, milieu, bout, 0.034);
        }
        for j in 0..8 {
            let t = (f64::from(j) + 0.5) / 8.;
            let sens = if j % 2 == 1 { 1. } else { -1. };
            let p: V3 = std::array::from_fn(|k| {
                if t < 0.5 {
                    pied[k] + (milieu[k] - pied[k]) * (t / 0.5)
                } else {
                    milieu[k] + (bout[k] - milieu[k]) * ((t - 0.5) / 0.5)
                }
            });
            let l = (0.055 + r.tirer() * 0.05) * sin(PI * min(1., t * 1.15)) + 0.015;
            let e = [
                p[0] + cote[0] * l * sens,
                p[1] + 0.014,
                p[2] + cote[2] * l * sens,
            ];
            let q = [
                p[0] + avant[0] * 0.085,
                p[1] + 0.008,
                p[2] + avant[2] * 0.085,
            ];
            let eq = std::array::from_fn(|k| q[k] + (e[k] - p[k]));
            if proche {
                triangle(&mut tri, p, e, eq, true);
                triangle(&mut tri, p, eq, q, true);
            } else {
                triangle(&mut tri, e, q, eq, true);
            }
        }
    }
    tri
}
fn couronne(n: u32) -> Vec<Triangle> {
    let mut tri = Vec::new();
    let point = |i: u32| {
        let a = f64::from(i) * TAU / f64::from(n);
        let rayon = 0.115 + 0.022 * cos(5. * a + 0.7) + 0.011 * sin(3. * a + 1.9);
        [cos(a) * rayon, 0.004, sin(a) * rayon]
    };
    for i in 0..n {
        triangle(&mut tri, [0., 0.035, 0.], point(i), point(i + 1), false);
    }
    tri
}
/// Forme proche dans le cube unité des deux niveaux de détail.
fn normaliser(proche: Vec<Triangle>, loin: &[Triangle]) -> Vec<Triangle> {
    let (mut bas, mut haut) = ([f64::INFINITY; 3], [-f64::INFINITY; 3]);
    for p in proche.iter().chain(loin).flat_map(|t| &t[..3]) {
        for k in 0..3 {
            bas[k] = min(bas[k], p[k]);
            haut[k] = max(haut[k], p[k]);
        }
    }
    let taille = vsub(haut, bas);
    let centre: V3 = std::array::from_fn(|k| (haut[k] + bas[k]) / 2.);
    let convertir = |t: Triangle| -> Triangle {
        std::array::from_fn(|i| {
            if i < 3 {
                std::array::from_fn(|k| (t[i][k] - centre[k]) / taille[k])
            } else {
                unite(std::array::from_fn(|k| t[i][k] * taille[k]))
            }
        })
    };
    proche.into_iter().map(convertir).collect()
}
pub fn fougere() -> Vec<Triangle> {
    normaliser(frondes(true), &frondes(false))
}
/// Couronne de terreau sous une fougère.
pub fn terreau() -> Vec<Triangle> {
    normaliser(couronne(11), &couronne(5))
}
