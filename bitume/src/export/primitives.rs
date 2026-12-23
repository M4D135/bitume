//! Solides de base du moteur de rendu, inscrits dans le cube unité.
use super::outils::*;
use std::f64::consts::SQRT_2;

/// Oriente la face selon la normale de son premier sommet.
fn face(t: &mut Vec<Triangle>, [a, b, c]: Face, [na, nb, nc]: [V; 3]) {
    let n = croix(sous(b, a), sous(c, a));
    t.push(if scal(n, na) < 0. {
        [a, c, b, na, nc, nb]
    } else {
        [a, b, c, na, nb, nc]
    });
}
fn plane(t: &mut Vec<Triangle>, points: &[V], n: V) {
    for i in 2..points.len() {
        face(t, [points[0], points[i - 1], points[i]], [n; 3]);
    }
}
const CARRE: [[f64; 2]; 4] = [[-1., -1.], [1., -1.], [1., 1.], [-1., 1.]];
/// Les six faces d’un pavé, de demi-côté `dedans` dans leur plan.
fn faces(dedans: f64) -> Vec<Triangle> {
    let mut t = Vec::new();
    for axe in 0..3 {
        for signe in [-1., 1.] {
            let (a, b) = ((axe + 1) % 3, (axe + 2) % 3);
            let mut n = [0.; 3];
            n[axe] = signe;
            let points = CARRE.map(|q| {
                let mut p = [0.; 3];
                p[axe] = signe * 0.5;
                p[a] = q[0] * dedans;
                p[b] = q[1] * dedans;
                p
            });
            plane(&mut t, &points, n);
        }
    }
    t
}
pub(super) fn boite() -> Vec<Triangle> {
    faces(0.5)
}
/// Pavé aux arêtes et aux coins abattus.
pub(super) fn biseau() -> Vec<Triangle> {
    const DEDANS: f64 = 0.42;
    const DEHORS: f64 = 0.5;
    let mut t = faces(DEDANS);
    for (a, b, c) in [(0, 1, 2), (0, 2, 1), (1, 2, 0)] {
        for sa in [-1., 1.] {
            for sb in [-1., 1.] {
                let mut n = [0.; 3];
                n[a] = sa / SQRT_2;
                n[b] = sb / SQRT_2;
                let points = [
                    [DEHORS, DEDANS, -DEDANS],
                    [DEDANS, DEHORS, -DEDANS],
                    [DEDANS, DEHORS, DEDANS],
                    [DEHORS, DEDANS, DEDANS],
                ];
                let points = points.map(|q| {
                    let mut p = [0.; 3];
                    p[a] = q[0] * sa;
                    p[b] = q[1] * sb;
                    p[c] = q[2];
                    p
                });
                plane(&mut t, &points, n);
            }
        }
    }
    for x in [-1., 1.] {
        for y in [-1., 1.] {
            for z in [-1., 1.] {
                let coin = [
                    [x * DEHORS, y * DEDANS, z * DEDANS],
                    [x * DEDANS, y * DEHORS, z * DEDANS],
                    [x * DEDANS, y * DEDANS, z * DEHORS],
                ];
                plane(&mut t, &coin, [x, y, z].map(|v| v / 3_f64.sqrt()));
            }
        }
    }
    t
}
pub(super) fn sphere() -> Vec<Triangle> {
    const LONGITUDES: u32 = 16;
    const LATITUDES: u32 = 10;
    let point = |i: u32, j: u32| {
        let u = f64::from(i) * PI * 2. / f64::from(LONGITUDES);
        let v = f64::from(j) * PI / f64::from(LATITUDES);
        [sin(v) * cos(u) * 0.5, cos(v) * 0.5, sin(v) * sin(u) * 0.5]
    };
    let mut t = Vec::new();
    for j in 0..LATITUDES {
        for i in 0..LONGITUDES {
            let [a, b, c, d] = [
                point(i, j),
                point(i + 1, j),
                point(i + 1, j + 1),
                point(i, j + 1),
            ];
            let mut poser = |f: Face| face(&mut t, f, f.map(|p| fois(p, 2.)));
            if j > 0 {
                poser([a, b, c]);
            }
            if j < LATITUDES - 1 {
                poser([a, c, d]);
            }
        }
    }
    t
}
pub(super) fn cylindre() -> Vec<Triangle> {
    const COTES: u32 = 16;
    let mut t = Vec::new();
    for i in 0..COTES {
        let normale = |i: u32| {
            let a = f64::from(i) * PI * 2. / f64::from(COTES);
            [cos(a), 0., sin(a)]
        };
        let (na, nb) = (normale(i), normale(i + 1));
        let point = |n: V, y: f64| [n[0] * 0.5, y, n[2] * 0.5];
        let [a, b] = [point(na, -0.5), point(nb, -0.5)];
        let [c, d] = [point(nb, 0.5), point(na, 0.5)];
        face(&mut t, [a, b, c], [na, nb, nb]);
        face(&mut t, [a, c, d], [na, nb, na]);
        plane(&mut t, &[[0., -0.5, 0.], b, a], [0., -1., 0.]);
        plane(&mut t, &[[0., 0.5, 0.], d, c], [0., 1., 0.]);
    }
    t
}
