//! Cuve, siège, harnais et console du levier.
use super::{caisse::S_COQUE, pilote::assise};
use crate::export::outils::*;

const S_CUVE: [Section; 4] = [
    [0.39, 0.12, 0.70, 0.25, 4., 0.],
    [1.00, 0.12, 0.68, 0.25, 4., 0.],
    [1.30, 0.13, 0.66, 0.22, 4., 0.],
    [1.345, 0.135, 0.64, 0.20, 4., 0.],
];
fn part(t: f64) -> f64 {
    min(1., max(0., t))
}
/// Fond de la cuve en (x, z).
fn fond(x: f64, z: f64) -> f64 {
    let [_, y0, y1, l, n, _] = profil(&S_CUVE)(x);
    let h = (y1 - y0) / 2.;
    (y1 + y0) / 2. - h * pow(max(0., 1. - pow(z.abs() / l, n)), 1. / n)
}
/// Évase la cuve au-dessus du bassin et recule sa paroi côté coude.
fn evaser(p: V) -> V {
    let haut = part((p[1] - 0.17) / 0.12);
    let arriere = max(0., (0.6 - p[0]) / 0.21);
    let cote = part((1.25 - p[0]) / 0.25);
    // Bossage embouti sous la console, à droite.
    let bossage = 0.019
        * max(0., 1. - (1. - p[0]).abs() / 0.16)
        * max(0., 1. - (0.13 - p[1]).abs() / 0.055)
        * max(0., min(1., (p[2] - 0.06) / 0.05));
    [
        p[0] - 0.043 * haut * arriere,
        if p[1] <= 0.36 {
            p[1] + bossage
        } else {
            0.36 + (p[1] - 0.36) * 0.48
        },
        p[2] * (1. + 0.17 * haut * cote),
    ]
}
fn cuve(formes: &mut Formes) {
    let options = Options {
        cotes: 24,
        ouverture: Some([1.30, 0.39, 2.6]),
        interieur: 2,
        ..NODE
    };
    let mut peau = carene(&S_CUVE, options);
    // Cloison avant doublée vers l’arrière : le pédalier reste clos.
    let cloison: Vec<Triangle> = peau
        .iter()
        .filter(|t| t[..3].iter().all(|p| (p[0] - 1.345).abs() < 1e-6))
        .map(retourner)
        .collect();
    peau.extend(cloison);
    let faces: Vec<Face> = peau
        .iter()
        .map(|t| [t[0], t[1], t[2]].map(evaser))
        .collect();
    formes.poser("cuve", &lisser(&faces, 38.));
}
/// Hauteurs du dossier et abscisse de sa surface.
fn lignes_dossier() -> Vec<[f64; 2]> {
    let a = assise();
    vec![
        [a.y + 0.004, 0.780],
        [0.176, 0.779],
        [0.226, 0.748],
        [0.292, 0.689],
        [0.375, 0.623],
        [0.480, 0.543],
        [0.550, 0.493],
        [0.596, 0.476],
        [a.epaules, 0.472],
        [0.668, 0.470],
        [0.702, 0.476],
    ]
}
fn siege(formes: &mut Formes) {
    let a = assise();
    const X: [f64; 5] = [0.74, 0.80, 0.88, 0.96, 1.02];
    let coussin: Vec<Section> = X
        .iter()
        .enumerate()
        .map(|(i, &x)| {
            let l = if i == 0 || i == X.len() - 1 {
                0.12
            } else {
                0.155
            };
            [x, fond(x, 0.) - 0.004, a.y, l, 4., 0.]
        })
        .collect();
    let options = |cotes: usize, pas: usize| Options { cotes, pas, ..NODE };
    formes.poser("assise-pilote", &carene(&coussin, options(24, 1)));
    let traverses: Vec<Triangle> = [0.80, 0.96]
        .iter()
        .flat_map(|&x| {
            let bas = fond(x, 0.);
            let bout = |x: f64| [x, bas - 0.004, bas + 0.006, 0.100, 4., 0.];
            carene(&[bout(x - 0.012), bout(x + 0.012)], options(12, 1))
        })
        .collect();
    formes.poser("siege-supports", &traverses);

    let lignes = lignes_dossier();
    let sections: Vec<Section> = lignes
        .iter()
        .map(|[y, x]| [*y, x - 0.028, x - 0.004, 0.170, 4., 0.])
        .collect();
    formes.poser(
        "siege-dossier",
        &redresser(carene(&sections, options(24, 2))),
    );
    let bas = lignes[0][0];
    let surface = |y: f64| profil(&sections)(y)[2];
    let fil = |points: &[V]| tube(points, 0.003, 6, 2);
    let mut stries = Vec::new();
    for i in 0..8 {
        let y = bas + 0.03 + f64::from(i) * (a.epaules - bas - 0.04) / 7.;
        let x = surface(y) - 0.004;
        stries.extend(fil(&[[x, y, -0.143], [x, y, 0.], [x, y, 0.143]]));
    }
    let (mut coutures, mut sangles) = (Vec::new(), Vec::new());
    for k in [-1., 1.] {
        let x = |y: f64| surface(y) - 0.002;
        coutures.extend(fil(&[
            [X[3], a.y + 0.002, k * 0.148],
            [X[1], a.y + 0.002, k * 0.150],
            [x(0.40), 0.40, k * 0.166],
            [x(0.69), 0.69, k * 0.155],
        ]));
        // Sangles libres épousant le dossier.
        let sangle: Vec<Section> = lignes
            .iter()
            .map(|[y, x]| {
                let z = k * (0.060 + 0.035 * (y - bas) / (0.70 - bas));
                [*y, x - 0.011, x - 0.005, 0.021, 4., z]
            })
            .collect();
        sangles.extend(redresser(carene(&sangle, options(8, 2))));
    }
    formes.poser("siege-stries", &stries);
    formes.poser("siege-coutures", &coutures);
    formes.poser("harnais-poses", &sangles);
}
/// Pied du levier de vitesses, effacé contre la paroi de la coque.
pub(super) const PIED_LEVIER: V = [1.03, 0.27, 0.165 + 0.0108];
fn console(formes: &mut Formes) {
    let [x, y, z] = PIED_LEVIER;
    let bas = fond(x, z) - 0.004;
    let sections = [
        [x - 0.06, bas, y - 0.012, 0.012, 3., z],
        [x - 0.025, bas, y + 0.002, 0.030, 4., z],
        [x + 0.025, bas, y + 0.002, 0.030, 4., z],
        [x + 0.06, bas, y - 0.012, 0.012, 3., z],
    ];
    let options = Options {
        cotes: 16,
        pas: 3,
        ..NODE
    };
    let coque = profil(&S_COQUE);
    let rentrer = |p: V| {
        let [_, y0, y1, l, n, _] = coque(p[0]);
        let (m, h) = ((y0 + y1) / 2., (y1 - y0) / 2.);
        let u = min(1., (p[1] - m).abs() / h);
        let paroi = l * pow(1. - pow(u, n), 1. / n) - 0.016;
        [p[0], p[1], signe(p[2]) * min(p[2].abs(), max(0., paroi))]
    };
    let faces: Vec<Face> = carene(&sections, options)
        .iter()
        .map(|t| [t[0], t[1], t[2]].map(rentrer))
        .collect();
    formes.poser("console-levier-pilote", &lisser(&faces, 50.));
}
pub(super) fn batir(formes: &mut Formes) {
    cuve(formes);
    siege(formes);
    console(formes);
}
