//! Cuve du poste : parois, plancher, cloison avant et prolongement des flancs sous le cadre.
use super::{Peau, ouvrir};
use crate::export::outils::*;

const ARRIERE: f64 = -0.10;
const AVANT: f64 = 1.28;
const N: usize = 7;
const X: [f64; N] = [ARRIERE, 0.15, 0.40, 0.64, 0.86, 1.06, AVANT];
const HAUT: [f64; N] = [0.505, 0.505, 0.505, 0.505, 0.505, 0.488, 0.470];
const LARGE: [f64; N] = [0.236, 0.236, 0.236, 0.236, 0.234, 0.222, 0.200];

fn face(t: &mut Vec<Triangle>, [a, b, c]: Face, n: V) {
    let v = croix(sous(b, a), sous(c, a));
    let l = longueur(v);
    if l < 1e-12 {
        return;
    }
    let envers = scal(v, n) < 0.;
    let k = if envers { -1. } else { 1. } / l;
    let u = fois(v, k);
    t.push(if envers {
        [a, c, b, u, u, u]
    } else {
        [a, b, c, u, u, u]
    });
}
fn quad(t: &mut Vec<Triangle>, [a, b, c, d]: [V; 4], n: V) {
    face(t, [a, b, c], n);
    face(t, [a, c, d], n);
}
/// Coupe d’une paroi, du bord de la coque au plancher.
fn coupe(i: usize) -> [V; N] {
    let serre = max(0., min(1., (X[i] - 0.30) / 0.40));
    let l = LARGE[i];
    let tablette = min(HAUT[i] - 0.012, 0.474);
    [
        [HAUT[i], l],
        [tablette, l],
        [0.43, l - 0.010 - 0.050 * serre],
        [0.34, l - 0.022 - 0.092 * serre],
        [0.20, l - 0.040 - 0.085 * serre],
        [0.125, l - 0.075 - 0.065 * serre],
        [0.105, 0.],
    ]
    .map(|[y, z]| [X[i], y, z])
}

pub fn creer() -> Vec<Peau> {
    let mut p = Vec::new();
    let tole = ouvrir(&mut p, "cuve-parois", 7., [0.005, 0.0045, 0.004], "caisse");
    let plancher = ouvrir(&mut p, "cuve-plancher", 7., [0.030, 0.029, 0.028], "caisse");
    let nervures = ouvrir(
        &mut p,
        "cuve-nervures",
        7.375,
        [0.10, 0.098, 0.094],
        "caisse",
    );
    let coupes: [[V; N]; N] = std::array::from_fn(coupe);
    for (k, nom) in [(-1., "gauche"), (1., "droit")] {
        let cote = |p: V| [p[0], p[1], p[2] * k];
        for i in 0..N - 1 {
            for j in 0..N - 1 {
                let coins = [
                    coupes[i][j],
                    coupes[i + 1][j],
                    coupes[i + 1][j + 1],
                    coupes[i][j + 1],
                ];
                let (lot, n) = if j >= 4 {
                    (plancher, [0., 1., -k * 0.2])
                } else {
                    (tole, [0., 0.12, -k])
                };
                quad(&mut p[lot].triangles, coins.map(cote), n);
            }
        }
        // Cloison avant, derrière les pieds : ferme la cuve jusque sous le capot.
        for f in coupes[N - 1].windows(2) {
            let bord = [[AVANT, 0.56, 0.], cote(f[0]), cote(f[1])];
            face(&mut p[tole].triangles, bord, [-1., 0., 0.]);
        }
        // Lisses en relief qui accrochent un peu de jour.
        for j in [2, 3] {
            for i in 0..N - 1 {
                let (a, b, e, s) = (coupes[i][j], coupes[i + 1][j], 0.007, 0.009);
                let t = &mut p[nervures].triangles;
                let q = |v: V, dy: f64, dz: f64| [v[0], v[1] + dy + 0., k * (v[2] - dz)];
                quad(
                    t,
                    [q(a, e, s), q(b, e, s), q(b, -e, s), q(a, -e, s)],
                    [0., 0., -k],
                );
                quad(
                    t,
                    [q(a, e, s), q(b, e, s), q(b, e, -0.004), q(a, e, -0.004)],
                    [0., 1., 0.],
                );
                quad(
                    t,
                    [q(a, -e, s), q(b, -e, s), q(b, -e, -0.004), q(a, -e, -0.004)],
                    [0., -1., 0.],
                );
            }
        }
        // Le flanc peint continue sous le bord bas de l’image.
        let flanc = ouvrir(
            &mut p,
            format!("cuve-flanc-{nom}-rouge"),
            16.,
            [0.62, 0.035, 0.018],
            "caisse",
        );
        let t = &mut p[flanc].triangles;
        let pan = |ya: f64, za: f64, yb: f64, zb: f64| {
            [
                [ARRIERE, ya, k * za],
                [0.1505, ya, k * za],
                [0.1505, yb, k * zb],
                [ARRIERE, yb, k * zb],
            ]
        };
        quad(t, pan(0.51, 0.235, 0.533, 0.256), [0., 1., -k * 0.9]);
        quad(t, pan(0.533, 0.256, 0.470, 0.262), [0., 0., k]);
    }
    p
}
