//! Mécanique apparente : bloc, boîte, trains arrière, échappements, diffuseur et feu stop.
use super::caisse::{orienter, plaque, quadrilatere};
use crate::export::{
    outils::*,
    poste::train::{self, Essieu},
};

/// Rayon des roues arrière vues.
const RAYON_ARRIERE: f64 = 0.369;

fn droit(a: V, b: V, r: f64) -> Vec<Triangle> {
    let options = Options {
        cotes: 8,
        pas: 1,
        bouts: false,
        ..NODE
    };
    tube_libre(&[a, b], &[r], options)
}
/// Repère direct dont l’axe y suit `axe`.
pub(super) fn selon_axe(axe: V) -> [V; 3] {
    let y = norme(axe);
    let aide = if y[1].abs() < 0.9 {
        [0., 1., 0.]
    } else {
        [1., 0., 0.]
    };
    let x = norme(croix(y, aide));
    [x, y, croix(x, y)]
}

fn bloc_et_boite(formes: &mut Formes) {
    let bloc = [
        [-0.51, 0.22, 0.47, 0.20, 4., 0.],
        [-1.06, 0.18, 0.465, 0.25, 5., 0.],
        [-1.39, 0.19, 0.44, 0.27, 5., 0.],
    ];
    let seize = Options {
        cotes: 16,
        pas: 2,
        ..NODE
    };
    formes.poser("bloc-moteur", &carene(&bloc, seize));
    let carter = [
        [-1.31, 0.18, 0.44, 0.24, 3., 0.],
        [-1.49, 0.17, 0.43, 0.22, 3., 0.],
        [-1.65, 0.18, 0.41, 0.17, 2.8, 0.],
        [-1.78, 0.21, 0.37, 0.12, 2.4, 0.],
    ];
    let boite = [
        [-1.15, 0.19, 0.40, 0.27, 4., 0.],
        [-1.34, 0.18, 0.44, 0.31, 4., 0.],
        [-1.46, 0.19, 0.41, 0.27, 3., 0.],
    ];
    let douze = Options {
        cotes: 12,
        pas: 1,
        ..NODE
    };
    formes.poser("boite-transversale", &carene(&boite, douze));
    formes.poser("carter-arriere", &carene(&carter, seize));
    let mut nervures = Vec::new();
    for x in [-1.40, -1.49, -1.58, -1.67] {
        let s = profil(&carter)(x);
        let bord: Vec<V> = (0..16)
            .map(|i| point_section(s, i as f64 * PI / 8.))
            .collect();
        let options = Options {
            cotes: 4,
            pas: 1,
            ferme: true,
            ..NODE
        };
        nervures.extend(tube_libre(&bord, &[0.005], options));
    }
    for z in [-0.11, -0.055, 0.055, 0.11] {
        nervures.extend(droit([-0.72, 0.468, z], [-1.24, 0.46, z], 0.004));
    }
    formes.poser("nervures-boite", &nervures);
    let mut auxiliaires = tube(&[[-0.87, 0.49, 0.], [-1.01, 0.49, 0.]], 0.083, 16, 1);
    let ouvert = Options {
        cotes: 10,
        pas: 1,
        bouts: false,
        ..NODE
    };
    auxiliaires.extend(tube_libre(
        &[[-0.82, 0.48, 0.], [-0.82, 0.66, 0.]],
        &[0.025],
        ouvert,
    ));
    for j in 0..8 {
        let a = j as f64 * PI / 4.;
        let (y, z) = (0.49 + 0.07 * sin(a), 0.07 * cos(a));
        auxiliaires.extend(tube(&[[-1.012, y, z], [-1.022, y, z]], 0.009, 6, 1));
    }
    formes.poser("moteur-auxiliaires", &auxiliaires);
}

fn amortisseurs(formes: &mut Formes) {
    let hausse = RAYON_ARRIERE - 0.335;
    let a = [-1.22, 0.36, 0.30];
    let b = [-1.41, 0.20 + hausse, 0.50];
    let cadre = selon_axe(norme(sous(b, a)));
    let spire: Vec<V> = (0..=72)
        .map(|i| {
            let t = i as f64 / 72.;
            let angle = t * 14. * PI;
            [0, 1, 2].map(|k| {
                a[k] + t * (b[k] - a[k])
                    + 0.025 * (cadre[0][k] * cos(angle) + cadre[2][k] * sin(angle))
            })
        })
        .collect();
    formes.poser("ressorts-arriere", &deux_cotes(tube(&spire, 0.004, 4, 1)));
    formes.poser("amortisseurs-arriere", &deux_cotes(droit(a, b, 0.015)));
}

/// Platines ajourées : l’ouverture est réelle.
fn platines(formes: &mut Formes) {
    const CONTOUR: [[f64; 2]; 8] = [
        [0.405, 0.31],
        [0.39, 0.39],
        [0.31, 0.46],
        [0.245, 0.39],
        [0.205, 0.31],
        [0.245, 0.22],
        [0.31, 0.19],
        [0.365, 0.23],
    ];
    let (cy, cz) = (0.31, 0.305);
    let anneau = |i: usize, x: f64, interieur: bool| {
        let a = i as f64 * PI / 4.;
        if interieur {
            [x, cy + 0.030 * sin(a), cz + 0.030 * cos(a)]
        } else {
            [x, CONTOUR[i][0], CONTOUR[i][1]]
        }
    };
    let mut faces = Vec::new();
    for i in 0..8 {
        let j = (i + 1) % 8;
        for sens in [-1., 1.] {
            let x = -1.49 + sens * 0.007;
            let q = [
                anneau(i, x, false),
                anneau(j, x, false),
                anneau(j, x, true),
                anneau(i, x, true),
            ];
            quadrilatere(&mut faces, q, [sens, 0., 0.]);
        }
        for interieur in [false, true] {
            let a = anneau(i, -1.497, interieur);
            let b = anneau(j, -1.497, interieur);
            let c = anneau(j, -1.483, interieur);
            let d = anneau(i, -1.483, interieur);
            let sens = if interieur { -1. } else { 1. };
            let n = [
                0.,
                sens * ((a[1] + b[1]) / 2. - cy),
                sens * ((a[2] + b[2]) / 2. - cz),
            ];
            quadrilatere(&mut faces, [a, b, c, d], n);
        }
    }
    formes.poser("platines-arriere", &deux_cotes(lisser(&faces, 50.)));
}

/// Tubes de la carrosserie. Les hauts, que `pots` remplace, ne servent plus qu’au cadre des peaux intérieures et
/// des lèvres, communes aux quatre sorties.
fn echappements(formes: &mut Formes) {
    const COTES: usize = 16;
    let options = Options {
        cotes: COTES,
        pas: 2,
        bouts: false,
        ..NODE
    };
    let hauts = [
        [-0.73, 0.575, 0.215],
        [-1.02, 0.575, 0.215],
        [-1.42, 0.575, 0.215],
    ];
    let bas = [
        [-0.62, 0.25, 0.31],
        [-0.92, 0.19, 0.36],
        [-1.36, 0.16, 0.36],
        [-1.62, 0.16, 0.36],
        [-1.82, 0.16, 0.36],
    ];
    let (mut dedans, mut levres) = (Vec::new(), Vec::new());
    for (points, rayon) in [(&hauts[..], 0.052), (&bas[..], 0.033)] {
        let creux = rayon - 0.004;
        dedans.extend(tube_libre(points, &[creux], options).iter().map(retourner));
        let fin = points[points.len() - 1];
        let axe = norme(sous(fin, points[points.len() - 2]));
        let cadre = selon_axe(axe);
        let cercle = |i: usize, r: f64| {
            let a = i as f64 * PI / 8.;
            [0, 1, 2].map(|k| fin[k] + r * (cadre[0][k] * cos(a) + cadre[2][k] * sin(a)))
        };
        for i in 0..COTES {
            let q = [
                cercle(i, rayon),
                cercle(i + 1, rayon),
                cercle(i + 1, creux),
                cercle(i, creux),
            ];
            quadrilatere(&mut levres, q, axe);
        }
    }
    let tubes = tube_libre(&bas, &[0.033], options);
    formes.poser("echappements-bas", &deux_cotes(tubes));
    formes.poser("echappements-interieurs", &deux_cotes(dedans));
    formes.poser("echappements-levres", &deux_cotes(lisser(&levres, 50.)));
}

fn plancher(formes: &mut Formes) {
    let mut fond = plaque(
        &[[-0.96, 0.092], [0.98, 0.092], [0.98, 0.106], [-0.96, 0.106]],
        -0.735,
        0.735,
    );
    fond.extend(plaque(
        &[
            [-1.15, 0.092],
            [-0.96, 0.092],
            [-0.96, 0.106],
            [-1.15, 0.106],
        ],
        -0.42,
        0.42,
    ));
    fond.extend(deux_cotes(plaque(
        &[[-0.96, 0.082], [0.96, 0.082], [0.96, 0.112], [-0.96, 0.112]],
        0.725,
        0.740,
    )));
    // Le plancher se resserre devant les pneus arrière avancés et file entre leurs flancs.
    let serrer = |[x, y, z]: V| {
        let retrait = if x < -0.50 && z.abs() > 0.42 {
            0.740 - 0.656
        } else {
            0.
        };
        [x, y, z - signe(z) * retrait]
    };
    let court: Vec<Face> = fond
        .iter()
        .map(|t| [serrer(t[0]), serrer(t[1]), serrer(t[2])])
        .collect();
    formes.poser("robe-fond-plat", &lisser(&court, 55.));
    let mut diffuseur = plaque(
        &[
            [-1.82, 0.195],
            [-1.14, 0.102],
            [-1.14, 0.122],
            [-1.82, 0.218],
        ],
        -0.42,
        0.42,
    );
    for z in [-0.405, -0.22, -0.07, 0.07, 0.22, 0.405] {
        let derive = [
            [-1.82, 0.102],
            [-1.20, 0.102],
            [-1.20, 0.130],
            [-1.82, 0.215],
        ];
        diffuseur.extend(plaque(&derive, z - 0.007, z + 0.007));
    }
    const AILES_K: f64 = 1.2;
    for t in &mut diffuseur {
        for r in 0..3 {
            t[r][2] *= AILES_K;
            t[3 + r] = norme([t[3 + r][0], t[3 + r][1], t[3 + r][2] / AILES_K]);
        }
    }
    formes.poser("diffuseur", &diffuseur);
}

/// Boîtier noir et quinze cabochons convexes, un seul objet pour une seule commande de frein.
fn feu_stop(formes: &mut Formes) {
    let boitier = [
        [-1.853, 0.252],
        [-1.765, 0.252],
        [-1.765, 0.390],
        [-1.853, 0.390],
    ];
    formes.poser("feu-stop-boitier", &plaque(&boitier, -0.112, 0.112));
    let mut cabochons = Vec::new();
    for j in -2..=2 {
        for k in -1..=1 {
            let (y, z) = (0.321 + f64::from(k) * 0.036, f64::from(j) * 0.038);
            let anneau = |x: f64, r: f64, i: usize| {
                let a = i as f64 * PI / 4.;
                [x, y + r * cos(a), z + r * sin(a)]
            };
            let pied = |i| anneau(-1.852, 0.017, i);
            let bord = |i| anneau(-1.860, 0.015, i);
            for i in 0..8 {
                let a = (i as f64 + 0.5) * PI / 4.;
                quadrilatere(
                    &mut cabochons,
                    [pied(i), pied(i + 1), bord(i + 1), bord(i)],
                    [-0.25, cos(a), sin(a)],
                );
                orienter(
                    &mut cabochons,
                    bord(i),
                    bord(i + 1),
                    [-1.864, y, z],
                    [-1., 0., 0.],
                );
            }
        }
    }
    formes.poser("feu-stop-lentille", &lisser(&cabochons, 48.));
}

fn fixations(formes: &mut Formes) {
    let (mut montures, mut goujons) = (Vec::new(), Vec::new());
    let mut goujon = |x: f64, y: f64, z: f64, r: f64| {
        goujons.extend(tube(
            &[[x + 0.002, y, z], [x - 0.002, y, z]],
            r * 1.34,
            10,
            1,
        ));
        goujons.extend(tube(&[[x - 0.002, y, z], [x - 0.008, y, z]], r, 6, 1));
    };
    for cote in [-1., 1.] {
        for j in 0..5 {
            let y = 0.247 + 0.038 * j as f64;
            montures.extend(droit(
                [-1.392, y, cote * 0.122],
                [-1.392, y, cote * 0.230],
                0.0046,
            ));
        }
        for y in [0.235, 0.323, 0.410] {
            goujon(-1.391, y, cote * 0.236, 0.0095);
        }
        for y in [0.265, 0.377] {
            goujon(-1.523, y, cote * 0.102, 0.0045);
        }
        // Brides du pied et du raccord supérieur des deux mâts d’aileron.
        for (x, y) in [(-1.534, 0.396), (-1.707, 0.810)] {
            let z = 0.055 * cote;
            let bride = [
                [x - 0.007, y - 0.021],
                [x + 0.053, y - 0.021],
                [x + 0.053, y + 0.021],
                [x - 0.022, y + 0.021],
            ];
            montures.extend(plaque(&bride, z - 0.023, z + 0.023));
            goujon(x - 0.015, y, z, 0.009);
        }
    }
    formes.poser("robe-brides", &montures);
    formes.poser("robe-goujons", &goujons);
}

fn trains(formes: &mut Formes) {
    let avant = train::creer(Essieu::Avant);
    let arriere = train::creer(Essieu::Arriere);
    let etrier = |nom: &str| nom.ends_with("-etrier");
    let prendre = |garder: &dyn Fn(&train::Piece) -> bool| -> Vec<Triangle> {
        arriere
            .iter()
            .filter(|p| garder(p))
            .flat_map(|p| p.triangles.iter().copied())
            .collect()
    };
    let etriers: Vec<Triangle> = avant
        .iter()
        .chain(&arriere)
        .filter(|p| etrier(&p.nom))
        .flat_map(|p| p.triangles.iter().copied())
        .collect();
    formes.poser("etriers-freins", &etriers);
    formes.poser(
        "suspension-arriere",
        &prendre(&|p| p.mat == 7. && !p.nom.ends_with("soufflets")),
    );
    formes.poser(
        "cardans-arriere",
        &prendre(&|p| p.nom.ends_with("-soufflets") || p.nom.ends_with("-demi-arbre")),
    );
    formes.poser(
        "freins-arriere",
        &prendre(&|p| p.mat != 7. && !etrier(&p.nom) && !p.nom.ends_with("-demi-arbre")),
    );
}

pub(super) fn batir(formes: &mut Formes) {
    bloc_et_boite(formes);
    amortisseurs(formes);
    platines(formes);
    echappements(formes);
    plancher(formes);
    feu_stop(formes);
    fixations(formes);
    trains(formes);
}
