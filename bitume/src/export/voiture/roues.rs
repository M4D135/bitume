//! Roues au détail le plus fin : pneu et lettrage, jante, moyeu, bague de monte et valve.
use super::lettrage;
use crate::export::{outils::*, poste::roue};

const SEGMENTS: usize = 96;
const JANTE: f64 = 0.205;
/// Rayon et largeur des roues vues, avant puis arrière.
const ROUES: [(&str, f64, f64); 2] = [("av", 0.345, 0.34), ("ar", 0.369, 0.44)];

/// Profil annulaire (y, rayon) : aucune face en éventail ne bouche le moyeu.
fn revolution(profil: &[[f64; 2]], lisse: bool) -> Vec<Triangle> {
    let n = profil.len();
    let tangente = |a: [f64; 2], b: [f64; 2]| {
        let (y, r) = (b[0] - a[0], b[1] - a[1]);
        let h = hypot2(y, r);
        [y / h, r / h]
    };
    let directions: Vec<[f64; 2]> = (0..n)
        .map(|i| {
            let a = tangente(profil[(i + n - 1) % n], profil[i]);
            let b = tangente(profil[i], profil[(i + 1) % n]);
            let h = hypot2(a[0] + b[0], a[1] + b[1]);
            [(a[0] + b[0]) / h, (a[1] + b[1]) / h]
        })
        .collect();
    let angle = |j: usize| 2. * PI * (j % SEGMENTS) as f64 / SEGMENTS as f64;
    let point = |p: [f64; 2], j: usize| [p[1] * cos(angle(j)), p[0], p[1] * sin(angle(j))];
    let normale = |t: [f64; 2], j: usize| [t[0] * cos(angle(j)), -t[1], t[0] * sin(angle(j))];
    let mut faces = Vec::new();
    for i in 0..n {
        let k = (i + 1) % n;
        let t = tangente(profil[i], profil[k]);
        let (de, vers) = if lisse {
            (directions[i], directions[k])
        } else {
            (t, t)
        };
        for j in 0..SEGMENTS {
            let (a, b) = (point(profil[i], j), point(profil[k], j));
            let (c, d) = (point(profil[k], j + 1), point(profil[i], j + 1));
            let (na, nb) = (normale(de, j), normale(vers, j));
            let (nc, nd) = (normale(vers, j + 1), normale(de, j + 1));
            faces.extend([[a, b, c, na, nb, nc], [a, c, d, na, nc, nd]]);
        }
    }
    faces
}
fn pneu(r: f64, w: f64) -> Vec<Triangle> {
    let h = w / 2.;
    let b = h - 0.049;
    let q0 = JANTE + 0.009;
    let dq = r - 0.074 - q0;
    // Ventre à la cote, trois nervures circulaires, bourrelet rentré contre la jante.
    let flanc = [
        [h - 0.030, q0],
        [h - 0.027, q0 + 0.006],
        [h - 0.028, q0 + 0.009],
        [h - 0.013, q0 + dq * 0.38],
        [h - 0.0145, q0 + dq * 0.44],
        [h - 0.004, q0 + dq * 0.56],
        [h, q0 + dq * 0.70],
        [h - 0.003, q0 + dq * 0.78],
        [h - 0.001, q0 + dq * 0.87],
    ];
    let mut profil: Vec<[f64; 2]> = flanc.iter().map(|&[y, q]| [-y, q]).collect();
    profil.extend([
        [-h + 0.006, r - 0.074],
        [-h + 0.012, r - 0.046],
        [-h + 0.024, r - 0.020],
        [-h + 0.037, r - 0.005],
        [-b - 0.006, r],
    ]);
    profil.extend([-1., -0.78, -0.43, -0.16, 0.11, 0.39, 0.67, 1.].map(|f| [f * b, r]));
    profil.extend([
        [b + 0.006, r],
        [h - 0.037, r - 0.005],
        [h - 0.024, r - 0.020],
        [h - 0.012, r - 0.046],
        [h - 0.006, r - 0.074],
    ]);
    profil.extend(flanc.iter().rev());
    profil.extend([[h - 0.036, JANTE + 0.005], [-h + 0.036, JANTE + 0.005]]);
    let mut t = revolution(&profil, true);
    for cote in [-1., 1.] {
        t.extend(lettrage::creer(r, w, cote, SEGMENTS, JANTE));
    }
    t
}

pub(super) fn batir(formes: &mut Formes) {
    for (essieu, r, w) in ROUES {
        formes.poser(&format!("pneu-{essieu}"), &pneu(r, w));
        let roue = roue::creer(w);
        formes.poser(&format!("jante-{essieu}-0"), &roue.jante);
        formes.poser(&format!("rayons-{essieu}-0"), &roue.rayons);
        formes.poser(&format!("moyeu-roue-{essieu}-0"), &roue.moyeu);
        let mut bague = Vec::new();
        for cote in [-1., 1.] {
            let (y, q) = (cote * (w / 2. + 0.001), r - 0.073);
            let profil = [
                [y - 0.0003, q - 0.004],
                [y - 0.0003, q],
                [y + 0.0003, q],
                [y + 0.0003, q - 0.004],
            ];
            bague.extend(revolution(&profil, false));
        }
        formes.poser(&format!("bague-pneu-{essieu}-0"), &bague);
    }
    let valve = [
        [-0.007, -0.0025, 0.0025, 0.0025, 2., 0.],
        [-0.004, -0.0045, 0.0045, 0.0045, 2., 0.],
        [0.004, -0.0045, 0.0045, 0.0045, 2., 0.],
        [0.007, -0.0025, 0.0025, 0.0025, 2., 0.],
    ];
    let options = Options {
        cotes: 8,
        pas: 2,
        ..NODE
    };
    formes.poser("valve-roue", &carene(&valve, options));
}
