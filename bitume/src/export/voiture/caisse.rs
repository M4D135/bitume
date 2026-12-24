//! Carrosserie de la monoplace d’exposition : pontons, coque, verre, capot, ailes et train apparent.
use super::decoupe::couper;
use crate::export::{outils::*, poste::coque::dessus as tole};
use std::{cmp::Ordering, collections::HashMap};

fn borne(t: f64) -> f64 {
    min(1., max(0., t))
}
fn rampe(t: f64) -> f64 {
    if t <= 0. {
        0.
    } else if t >= 1. {
        1.
    } else {
        t * t * (3. - 2. * t)
    }
}

// ------------------------------------------------------------------ pontons
const LARGE_Z0: f64 = 0.40;
const LARGE_K: f64 = (0.68 * 1.2 - LARGE_Z0) / (0.68 - LARGE_Z0);
pub(crate) fn large(z: f64) -> f64 {
    if z.abs() <= LARGE_Z0 {
        z
    } else {
        signe(z) * (LARGE_Z0 + (z.abs() - LARGE_Z0) * LARGE_K)
    }
}
/// Au-delà des épaules du cockpit, les flancs s’étirent en largeur ; les normales suivent.
pub(crate) fn elargir(triangles: &[Triangle]) -> Vec<Triangle> {
    triangles
        .iter()
        .map(|t| {
            let mut u = *t;
            for r in 0..3 {
                let (p, n) = (t[r], t[3 + r]);
                let pente = if p[2].abs() <= LARGE_Z0 { 1. } else { LARGE_K };
                u[r] = [p[0], p[1], large(p[2])];
                u[3 + r] = norme([n[0], n[1], n[2] / pente]);
            }
            u
        })
        .collect()
}

pub(crate) const S_PONTONS: [Section; 5] = [
    [0.96, 0.140, 0.43, 0.60, 2.2, 0.],
    [0.90, 0.105, 0.48, 0.68, 2.3, 0.],
    [-0.28, 0.105, 0.50, 0.68, 2.3, 0.],
    [-0.62, 0.100, 0.46, 0.60, 2.2, 0.],
    [-0.90, 0.115, 0.38, 0.44, 2.0, 0.],
];
pub(crate) const OUIE: [[f64; 2]; 5] = [
    [0.10, 0.302],
    [0.51, 0.302],
    [0.73, 0.392],
    [0.73, 0.416],
    [0.10, 0.438],
];
pub(crate) fn flanc_ponton(x: f64, y: f64) -> f64 {
    let [_, y0, y1, l, n, _] = profil(&S_PONTONS)(x);
    let h = (y1 - y0) / 2.;
    let r = pow(min(1., (y - (y0 + y1) / 2.).abs() / h), n / 2.);
    l * pow(max(0., 1. - r * r).sqrt(), 2. / n)
}
pub(crate) fn dessus_ponton(x: f64, z: f64) -> f64 {
    let [_, y0, y1, l, n, _] = profil(&S_PONTONS)(x);
    let r = pow(min(1., z.abs() / l), n / 2.);
    (y0 + y1) / 2. + (y1 - y0) / 2. * pow(max(0., 1. - r * r).sqrt(), 2. / n)
}
pub(crate) fn orienter(dest: &mut Vec<Face>, p: V, q: V, r: V, normale: V) {
    let n = croix(sous(q, p), sous(r, p));
    dest.push(if scal(n, normale) < 0. {
        [p, r, q]
    } else {
        [p, q, r]
    });
}
pub(crate) fn quadrilatere(dest: &mut Vec<Face>, [p, q, r, s]: [V; 4], n: V) {
    orienter(dest, p, q, r, n);
    orienter(dest, p, r, s, n);
}
pub(crate) fn conduits(formes: &mut Formes) {
    let anneau =
        |[x, y0, y1, z0, z1]: [f64; 5]| [[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]];
    let a = anneau([0.982, 0.175, 0.365, 0.335, 0.608]);
    let b = anneau([0.760, 0.190, 0.350, 0.350, 0.625]);
    let milieu = [0.875, 0.27, 0.4875];
    let mut parois = Vec::new();
    let mut face = |p, q, r| orienter(&mut parois, p, q, r, sous(milieu, p));
    for i in 0..4 {
        let j = (i + 1) % 4;
        face(a[i], b[i], b[j]);
        face(a[i], b[j], a[j]);
    }
    face(b[0], b[1], b[2]);
    face(b[0], b[2], b[3]);
    // Flanc ouvert et fond de radiateur en retrait.
    let bord = OUIE.map(|[x, y]| [x, y, flanc_ponton(x, y)]);
    let fond = OUIE.map(|[x, y]| [x, y, 0.625]);
    for i in 0..bord.len() {
        let j = (i + 1) % bord.len();
        let n = [
            0.40 - (bord[i][0] + bord[j][0]) / 2.,
            0.37 - (bord[i][1] + bord[j][1]) / 2.,
            0.,
        ];
        quadrilatere(&mut parois, [bord[i], fond[i], fond[j], bord[j]], n);
    }
    for i in 1..fond.len() - 1 {
        orienter(&mut parois, fond[0], fond[i], fond[i + 1], [0., 0., 1.]);
    }
    // Prises triangulaires à l’arrière du dessus.
    let haut = [
        [-0.855, 0.425],
        [-0.64, 0.488],
        [-0.64, 0.512],
        [-0.855, 0.575],
    ]
    .map(|[x, z]: [f64; 2]| {
        let z = z * profil(&S_PONTONS)(x)[3] / 0.72;
        [x, dessus_ponton(x, z), z]
    });
    let bas = haut.map(|[x, y, z]| [x, y - (0.043 - 0.029 * (x + 0.855) / 0.215), z]);
    let centre = haut.iter().fold([0., 0.], |c: [f64; 2], p| {
        [c[0] + p[0] / 4., c[1] + p[2] / 4.]
    });
    for i in 0..4 {
        let j = (i + 1) % 4;
        let n = [
            centre[0] - (haut[i][0] + haut[j][0]) / 2.,
            0.,
            centre[1] - (haut[i][2] + haut[j][2]) / 2.,
        ];
        quadrilatere(&mut parois, [haut[i], haut[j], bas[j], bas[i]], n);
    }
    for i in 1..3 {
        orienter(&mut parois, bas[0], bas[i], bas[i + 1], [0., 1., 0.]);
    }
    let conduits = deux_cotes(lisser(&parois, 70.));
    // L’ancrage longitudinal reste commun aux poses et aux modèles distants.
    let mut bornes = ferro::carene::boite(&conduits);
    bornes[0][0] = min(-0.97, bornes[0][0]);
    let bornes = bornes.map(|p| [p[0], p[1], large(p[2])]);
    formes.poser_dans("pontons-conduits", &elargir(&conduits), bornes);
}

/// Montants de grille, joints verticaux et radiateurs des pontons, élargis comme la peau.
pub(crate) fn pontons_details(formes: &mut Formes) {
    let mut grille = Vec::new();
    for i in 0..22 {
        let x = 0.113 + i as f64 * 0.0285;
        let bas = if x <= 0.51 {
            0.302
        } else {
            0.302 + (x - 0.51) * 0.09 / 0.22
        };
        let haut = 0.438 - (x - 0.10) * 0.022 / 0.63;
        let (z_bas, z_haut) = (flanc_ponton(x, bas), flanc_ponton(x, haut));
        let points = [
            [x - 0.0032, bas, z_bas],
            [x + 0.0032, bas, z_bas],
            [x + 0.0032, haut, z_haut],
            [x - 0.0032, haut, z_haut],
        ];
        let fond = points.map(|p| [p[0], p[1], p[2] - 0.025]);
        quadrilatere(&mut grille, points, [0., 0., 1.]);
        quadrilatere(
            &mut grille,
            [points[0], fond[0], fond[3], points[3]],
            [-1., 0., 0.],
        );
        quadrilatere(
            &mut grille,
            [points[1], points[2], fond[2], fond[1]],
            [1., 0., 0.],
        );
    }
    formes.poser(
        "pontons-grilles",
        &elargir(&deux_cotes(lisser(&grille, 45.))),
    );
    let vertical: Vec<V> = (0..=12)
        .map(|i| {
            let y = 0.115 + 0.365 * i as f64 / 12.;
            [-0.30, y, flanc_ponton(-0.30, y) + 0.0015]
        })
        .collect();
    let traverse: Vec<V> = (0..=12)
        .map(|i| {
            let z = 0.30 + 0.415 * i as f64 / 12.;
            [-0.30, dessus_ponton(-0.30, z) + 0.0015, z]
        })
        .collect();
    let bas_joint: Vec<V> = (0..=20)
        .map(|i| {
            let x = -0.965 + 1.86 * i as f64 / 20.;
            [x, 0.195, flanc_ponton(x, 0.195) + 0.0015]
        })
        .collect();
    let mut joints = Vec::new();
    for chemin in [&vertical, &traverse, &bas_joint] {
        joints.extend(tube(chemin, 0.0018, 4, 1));
    }
    formes.poser("pontons-joints", &elargir(&deux_cotes(joints)));
    let mut ailettes = Vec::new();
    for i in 0..6 {
        let y = 0.205 + i as f64 * 0.025;
        ailettes.extend(tube(&[[0.772, y, 0.355], [0.772, y, 0.620]], 0.0025, 4, 1));
    }
    formes.poser("pontons-radiateurs", &elargir(&deux_cotes(ailettes)));
}

const HAUT: f64 = 0.462;
const DEDANS: f64 = 0.24;
pub(crate) fn caisson(formes: &mut Formes) {
    const BAS: f64 = 0.112;
    const FLANC: f64 = 0.822;
    const RAYON: f64 = 0.050;
    const AVANT: f64 = 1.225;
    let coupe = |retrait: f64| {
        let (h, l) = (HAUT - retrait, FLANC - retrait);
        let rayon = max(0.012, RAYON - retrait);
        let mut pts = vec![[DEDANS, HAUT - retrait]];
        for i in 1..=5 {
            pts.push([DEDANS + (l - rayon - DEDANS) * i as f64 / 5., h]);
        }
        for i in 1..=8 {
            let a = PI / 2. * i as f64 / 8.;
            pts.push([l - rayon + rayon * sin(a), h - rayon + rayon * cos(a)]);
        }
        for i in 1..=7 {
            pts.push([l, h - rayon + (BAS - h + rayon) * i as f64 / 7.]);
        }
        pts
    };
    let arriere = |y: f64| -0.40 - 0.75 * (HAUT - y);
    // Devant, l’épaule du ponton se resserre vers la coque pour passer à l’intérieur de la roue.
    let serre = |x: f64, z: f64| {
        let t = borne((x - 0.66) / 0.34);
        if z <= DEDANS {
            z
        } else {
            DEDANS + (z - DEDANS) * (1. - 0.40 * t * t * (3. - 2. * t))
        }
    };
    let creux = |y: f64| y - if y > 0.39 { 0.012 } else { 0. };
    let mut rangs: Vec<Vec<V>> = Vec::new();
    for j in 0..=16 {
        let j = j as f64;
        rangs.push(
            coupe(0.)
                .iter()
                .map(|&[z, y]| {
                    let a = arriere(y);
                    let x = a + (AVANT - a) * j / 16.;
                    let plongee = if y > 0.40 {
                        0.012 * pow(j / 16., 2.)
                    } else {
                        0.
                    };
                    [x, y - plongee, serre(x, z)]
                })
                .collect(),
        );
    }
    for (x, e) in [
        (1.236, 0.005),
        (1.240, 0.013),
        (1.233, 0.021),
        (1.060, 0.021),
    ] {
        rangs.push(
            coupe(e)
                .iter()
                .map(|&[z, y]| [x, creux(y), serre(x, z)])
                .collect(),
        );
    }
    let mut peau: Vec<Face> = Vec::new();
    for r in rangs.windows(2) {
        for i in 0..r[0].len() - 1 {
            let (a, b, c, d) = (r[0][i], r[1][i], r[1][i + 1], r[0][i + 1]);
            peau.extend([[a, c, b], [a, d, c]]);
        }
    }
    let coin = [arriere(BAS), BAS, DEDANS];
    peau.extend(rangs[0].windows(2).map(|d| [coin, d[1], d[0]]));
    let cloison: Vec<V> = coupe(0.021)
        .iter()
        .map(|&[z, y]| [1.062, creux(y), serre(1.062, z)])
        .collect();
    let pied = [1.062, BAS, DEDANS];
    let bouche: Vec<Face> = cloison.windows(2).map(|c| [pied, c[0], c[1]]).collect();
    let [vive, claire] = couper(&deux_cotes(lisser(&peau, 38.)), |p| {
        p[0] + 0.06 + 0.68 * (HAUT - p[1])
    });
    formes.poser("robe-caisson-claire", &claire);
    formes.poser("robe-caisson-vive", &vive);
    formes.poser("robe-caisson-bouche", &deux_cotes(lisser(&bouche, 38.)));
}

// ------------------------------------------------------------------ coque
pub(crate) const S_COQUE: [Section; 12] = [
    [2.172, 0.132, 0.158, 0.050, 2.6, 0.],
    [2.166, 0.118, 0.172, 0.082, 2.8, 0.],
    [2.150, 0.108, 0.186, 0.104, 3.0, 0.],
    [2.120, 0.102, 0.204, 0.120, 3.1, 0.],
    [2.00, 0.100, 0.276, 0.146, 3.2, 0.],
    [1.80, 0.100, 0.392, 0.182, 3.1, 0.],
    [1.55, 0.105, 0.505, 0.224, 3.1, 0.],
    [1.30, 0.115, 0.578, 0.255, 3.2, 0.],
    [1.10, 0.125, 0.616, 0.272, 3.3, 0.],
    [0.95, 0.130, 0.645, 0.285, 3.5, 0.],
    [0.44, 0.145, 0.690, 0.298, 3.7, 0.],
    [0.35, 0.350, 0.790, 0.285, 3.6, 0.],
];
const OUVERTURE_DE: f64 = 0.856;
const OUVERTURE_A: f64 = 0.42;
fn haut_coque(x: f64, z: f64) -> f64 {
    let [_, y0, y1, l, n, _] = profil(&S_COQUE)(x);
    let m = (y0 + y1) / 2.;
    m + (y1 - y0) / 2. * pow(max(0., 1. - pow(z.abs() / l, n)), 1. / n)
}
/// Sous le verre, la coque suit la même tôle que le dessus peint du poste.
fn raccorder(p: V) -> V {
    let [x, y, z] = p;
    if !(0.50..=1.36).contains(&x) || y < 0.32 {
        return p;
    }
    let u = max(-0.210, min(0.210, z));
    let cible = tole(x, u);
    let force = rampe((x - 0.50) / 0.24) * rampe((1.36 - x) / 0.29);
    let niveau = if z.abs() <= 0.210 {
        cible
    } else {
        0.32 + (y - 0.32) * (cible - 0.32) / (haut_coque(x, u) - 0.32)
    };
    [x, y + force * (niveau - y), z]
}
/// Raffine l’épaulement seul ; deux triangles voisins prennent le même milieu d’arête.
fn affiner(f: Face, faces: &mut Vec<Face>) {
    let (mut k, mut plus_long) = (None, 1.);
    for i in 0..3 {
        let (p, q) = (f[i], f[(i + 1) % 3]);
        if max(p[2].abs(), q[2].abs()) > 0.225
            || p[1] < 0.54
            || q[1] < 0.54
            || min(p[0], q[0]) < 0.73
            || max(p[0], q[0]) > 1.12
        {
            continue;
        }
        let (dx, dz) = ((p[0] - q[0]) / 0.080, (p[2] - q[2]) / 0.042);
        if dx * dx + dz * dz > plus_long {
            k = Some(i);
            plus_long = dx * dx + dz * dz;
        }
    }
    let Some(k) = k else {
        faces.push(f.map(raccorder));
        return;
    };
    let (u, v, w) = (f[k], f[(k + 1) % 3], f[(k + 2) % 3]);
    let milieu = [0, 1, 2].map(|d| (u[d] + v[d]) / 2.);
    affiner([u, milieu, w], faces);
    affiner([milieu, v, w], faces);
}
fn peau_coque() -> Vec<Triangle> {
    let brute = carene(
        &S_COQUE,
        Options {
            cotes: 36,
            pas: 5,
            ouverture: Some([OUVERTURE_DE, OUVERTURE_A, 1.92]),
            ..NODE
        },
    );
    let mut faces = Vec::new();
    for t in &brute {
        // Évaser le rebord autour des poignets.
        let evaser = |p: V| {
            let flanc = rampe((p[2].abs() - 0.146) / 0.070) * rampe((p[1] - 0.256) / 0.124);
            let volume = rampe((p[0] - 0.38) / 0.14) * rampe((1.05 - p[0]) / 0.21);
            [p[0], p[1], p[2] + signe(p[2]) * 0.037 * flanc * volume]
        };
        affiner([evaser(t[0]), evaser(t[1]), evaser(t[2])], &mut faces);
    }
    lisser(&faces, 50.)
}
pub(crate) fn coque(formes: &mut Formes) {
    let peau = peau_coque();
    // Le haut du flanc droit, derrière le saute-vent, laisse voir le paysage.
    let garder = |f: &&Triangle| {
        !f[..3]
            .iter()
            .all(|p| p[0] < 0.66 && p[1] > 0.60 && p[2] < -0.075)
    };
    let dedans: Vec<Triangle> = peau.iter().filter(garder).map(retourner).collect();
    formes.poser("robe-goutte-dedans", &dedans);
    let [dos, reste] = couper(&peau, |p| max(p[0] - 0.478, 0.655 - p[1]));
    let dos: Vec<Triangle> = dos.iter().filter(garder).copied().collect();
    formes.poser("robe-poste", &dos);
    let [reste, mut claire] = couper(&reste, |p| {
        let t = borne((p[2].abs() - 0.02) / 0.17);
        p[0] - 1.604 - 0.108 * t * t * (3. - 2. * t)
    });
    let [flancs, capot] = couper(&reste, |p| p[0] - 0.95 + 1.9 * max(0., p[1] - 0.55));
    claire.extend(flancs);
    formes.poser("robe-goutte-claire", &claire);
    formes.poser("robe-goutte-vive", &capot);
    verre(formes);
    retroviseurs(formes);
    jonc(formes, &peau);
}
fn verre(formes: &mut Formes) {
    let (mut pied, mut levre) = (Vec::new(), Vec::new());
    for i in 0..=40 {
        let t = PI * (i as f64 / 40. - 0.5);
        let (k, z) = (cos(t), 0.197 * sin(t));
        let x = OUVERTURE_DE + 0.007 + (1.032 - OUVERTURE_DE) * k;
        // Le joint de 4 mm encastre le pied de verre de 2,8 mm dans la tôle.
        let y = tole(x, z) - 0.0028;
        pied.push([x, y, z]);
        levre.push([
            OUVERTURE_DE + 0.007 + 0.066 * k,
            y + 0.002 + (0.720 - y) * k,
            z,
        ]);
    }
    let pans: Vec<Vec<V>> = (0..=6)
        .map(|j| {
            let u = j as f64 / 6.;
            let v = sin(u * PI / 2.);
            pied.iter()
                .zip(&levre)
                .map(|(&[x, y, z], l)| [x + (l[0] - x) * u, y + (l[1] - y) * v, z])
                .collect()
        })
        .collect();
    let mut verre = Vec::new();
    for i in 0..40 {
        for p in pans.windows(2) {
            let (a, b) = (&p[0], &p[1]);
            verre.extend([[a[i], b[i], a[i + 1]], [a[i + 1], b[i], b[i + 1]]]);
        }
    }
    formes.poser("robe-bulle", &lisser(&deux_faces(verre), 50.));
    let mut joint = tube(&levre, 0.00165, 8, 1);
    joint.extend(tube(&pied, 0.004, 8, 1));
    formes.poser("robe-jonc-bulle", &joint);
}
/// Point relevé sur l’image de la maquette, à la profondeur donnée.
fn depuis_image([px, py, d]: V) -> V {
    let u = (px - 836.) / 1800.;
    [
        6.262 + d * (-0.96618 + 0.25784 * u),
        0.766 + d * (436.3 - py) / 1800.,
        2.342 + d * (-0.25784 - 0.96618 * u),
    ]
}
fn retroviseurs(formes: &mut Formes) {
    let retro = |position: V, points: &[V], rayon: f64, cotes: usize, pas: usize| {
        let c = depuis_image(position);
        let z_poste = if c[2] < 0. { -0.335 } else { 0.3377 };
        let dz = z_poste - c[2];
        let section = |[x, e]: [f64; 2]| -> Section {
            [
                c[0] + x,
                c[1] - 0.0365 * e,
                c[1] + 0.0365 * e,
                0.071 * e,
                6.5,
                0.,
            ]
        };
        let sections = [
            [-0.052, 0.80],
            [-0.048, 0.92],
            [-0.020, 1.],
            [0.018, 1.],
            [0.030, 0.95],
            [0.036, 0.82],
        ]
        .map(section);
        let mut boitier = carene(
            &sections,
            Options {
                cotes: 40,
                pas: 2,
                ..NODE
            },
        );
        for t in &mut boitier {
            for p in &mut t[..3] {
                p[2] += z_poste;
            }
        }
        let mut chemin: Vec<V> = points.iter().map(|&p| depuis_image(p)).collect();
        let fin = chemin.len() - 1;
        // L’ancrage reste devant la découpe élargie pour le passage des mains.
        chemin[fin][0] = 0.91;
        let [x, y, z] = chemin[fin];
        let ancrage = raccorder([x, haut_coque(x, z), z])[1] - 0.003;
        for (i, p) in chemin.iter_mut().enumerate() {
            p[1] += (ancrage - y) * i as f64 / fin as f64;
            p[2] += dz * (1. - i as f64 / fin as f64);
        }
        (boitier, tube(&chemin, rayon, cotes, pas))
    };
    let (mut boitiers, mut pattes) = retro(
        [1017.5, 468.5, 5.70],
        &[
            [1026., 479., 5.73],
            [1032., 486., 5.76],
            [1038., 491., 5.80],
        ],
        0.0065,
        10,
        2,
    );
    let gauche = retro(
        [1181., 467.5, 5.92],
        &[[1172., 478., 5.93], [1166., 480., 5.90]],
        0.005,
        8,
        1,
    );
    boitiers.extend(gauche.0);
    pattes.extend(gauche.1);
    formes.poser("robe-retro", &boitiers);
    formes.poser("robe-retro-patte", &pattes);
}
/// Le jonc suit le bord réel de la peau : une arête intérieure se présente deux fois, celle du bord une seule.
fn jonc(formes: &mut Formes, peau: &[Triangle]) {
    let mut places: HashMap<[[u64; 3]; 2], usize> = HashMap::new();
    let mut bord: Vec<Option<V>> = Vec::new();
    for t in peau {
        for i in 0..3 {
            let (a, b) = (t[i], t[(i + 1) % 3]);
            if max(a[0], b[0]) > OUVERTURE_DE + 1e-6 || min(a[1], b[1]) < 0.4 {
                continue;
            }
            let (ka, kb) = (cle_exacte(a), cle_exacte(b));
            if let Some(i) = places.remove(&[kb, ka]) {
                bord[i] = None;
            } else {
                places.entry([ka, kb]).or_insert_with(|| {
                    bord.push(Some(a));
                    bord.len() - 1
                });
            }
        }
    }
    let angle = |p: &V| atan2(p[2], p[0] - (OUVERTURE_A + OUVERTURE_DE) / 2.);
    let mut tour: Vec<V> = bord.into_iter().flatten().collect();
    tour.sort_by(|a, b| angle(a).partial_cmp(&angle(b)).unwrap_or(Ordering::Equal));
    let options = Options {
        cotes: 8,
        ferme: true,
        pas: 1,
        ..NODE
    };
    formes.poser("robe-jonc", &tube_libre(&tour, &[0.007], options));
}

// ------------------------------------------------------------------ habitacle vu du dehors
pub(crate) fn appuie_tete(formes: &mut Formes) {
    const R: f64 = 0.026;
    let (haut, bas, y0, y1) = (0.076, 0.112, 0.675, 0.890);
    let mut contour: Vec<[f64; 2]> = Vec::new();
    for (z, y, a) in [
        (haut - R, y1 - R, 0.),
        (-haut + R, y1 - R, PI / 2.),
        (-bas + R, y0 + R, PI),
        (bas - R, y0 + R, 3. * PI / 2.),
    ] {
        for i in 0..=6 {
            let t = a + i as f64 / 6. * PI / 2.;
            contour.push([y + R * sin(t), z + R * cos(t)]);
        }
    }
    let etages = [
        [0.260, 1.],
        [0.317, 1.],
        [0.334, 0.975],
        [0.343, 0.90],
        [0.347, 0.70],
        [0.349, 0.35],
    ];
    let n = contour.len();
    let cy = contour.iter().fold(0., |s, p| s + p[0]) / n as f64;
    let cz = contour.iter().fold(0., |s, p| s + p[1]) / n as f64;
    let p = |k: usize, i: usize| {
        let ([x, e], q) = (etages[k], contour[i % n]);
        [x, cy + (q[0] - cy) * e, cz + (q[1] - cz) * e]
    };
    let mut f: Vec<Face> = Vec::new();
    for k in 0..5 {
        for i in 0..n {
            f.push([p(k, i), p(k, i + 1), p(k + 1, i + 1)]);
            f.push([p(k, i), p(k + 1, i + 1), p(k + 1, i)]);
        }
    }
    for i in 0..n {
        f.push([p(5, i), p(5, i + 1), [etages[5][0] + 0.002, cy, cz]]);
    }
    formes.poser("robe-appui", &lisser(&deux_faces(f), 60.));
}
pub(crate) fn garniture(formes: &mut Formes) {
    let a = [
        [992., 455., 5.98],
        [996., 440., 6.0],
        [1000., 425., 6.02],
        [1005., 412., 6.04],
    ]
    .map(depuis_image);
    let b = [
        [999., 455., 5.98],
        [1002., 440., 6.0],
        [1006., 425., 6.02],
        [1010., 412.5, 6.04],
    ]
    .map(depuis_image);
    let mut f: Vec<Face> = Vec::new();
    for i in 0..3 {
        for j in 0..2 {
            let p = |k: usize, v: usize| {
                let w = (j + v) as f64 / 2.;
                let e = sin(PI * w) * 0.012;
                let q = melange(a[k], b[k], w);
                [q[0] + 0., q[1] + e, q[2] + 0.]
            };
            f.push([p(i, 0), p(i + 1, 0), p(i + 1, 1)]);
            f.push([p(i, 0), p(i + 1, 1), p(i, 1)]);
        }
    }
    formes.poser("robe-garniture", &lisser(&deux_faces(f), 50.));
}
pub(crate) fn arceau(formes: &mut Formes) {
    let demi = [
        [0.104, 0.83],
        [0.099, 0.91],
        [0.089, 0.965],
        [0.069, 1.010],
        [0.038, 1.036],
    ];
    let point = |[z, y]: [f64; 2], k: f64| [0.08 - 0.06 * (y - 0.83), y, k * z];
    let mut cintre: Vec<V> = demi.iter().map(|&d| point(d, -1.)).collect();
    cintre.push([0.068, 1.044, 0.]);
    cintre.extend(demi.iter().rev().map(|&d| point(d, 1.)));
    let mut t = tube(&cintre, 0.0175, 14, 4);
    for k in [-1., 1.] {
        let jambe = [
            [0.068, 0.985, k * 0.080],
            [-0.10, 0.915, k * 0.092],
            [-0.28, 0.835, k * 0.104],
        ];
        t.extend(tube(&jambe, 0.0085, 10, 3));
    }
    formes.poser("robe-arceau", &t);
}
/// Bras noirs, rotules prises dans la coque et fond de roue fermé par son tambour.
pub(crate) fn train_avant(formes: &mut Formes) {
    let (mut bras, mut rotules) = (Vec::new(), Vec::new());
    let mut fonds: Vec<Face> = Vec::new();
    for k in [-1., 1.] {
        for (a, b, r) in [
            ([1.40, 0.455, 0.70], [1.607, 0.363, 0.235], 0.0165),
            ([1.33, 0.452, 0.70], [1.500, 0.398, 0.238], 0.0150),
            ([1.36, 0.245, 0.68], [1.455, 0.372, 0.245], 0.0135),
            ([1.38, 0.205, 0.70], [1.600, 0.205, 0.225], 0.0150),
            ([1.32, 0.200, 0.70], [1.210, 0.225, 0.26], 0.0140),
            ([1.47, 0.315, 0.70], [1.560, 0.300, 0.225], 0.0095),
        ] {
            let bout = |p: V| [p[0], p[1], p[2] * k];
            bras.extend(tube(&[bout(a), bout(b)], r, 14, 1));
        }
        let mut noeud = |p: V, r: f64, l: f64| {
            let bout = |z: f64| [p[0], p[1], z * k];
            rotules.extend(tube(&[bout(p[2] - l), bout(p[2] + l)], r, 16, 1));
        };
        for p in [
            [1.607, 0.363, 0.238],
            [1.500, 0.398, 0.240],
            [1.600, 0.205, 0.228],
            [1.455, 0.372, 0.247],
        ] {
            noeud(p, 0.030, 0.016);
            noeud(p, 0.019, 0.036);
        }
        for p in [
            [1.40, 0.455, 0.70],
            [1.33, 0.452, 0.70],
            [1.38, 0.205, 0.70],
            [1.32, 0.200, 0.70],
        ] {
            noeud(p, 0.024, 0.020);
        }
        for [r0, z0, r1, z1] in [
            [0.001, 0.735, 0.060, 0.735],
            [0.060, 0.735, 0.064, 0.715],
            [0.064, 0.715, 0.128, 0.715],
            [0.128, 0.715, 0.134, 0.735],
            [0.134, 0.735, 0.176, 0.745],
            [0.176, 0.745, 0.212, 0.800],
        ] {
            for i in 0..48 {
                let a = i as f64 / 48. * 2. * PI;
                let b = (i + 1) as f64 / 48. * 2. * PI;
                let q = |r: f64, z: f64, w: f64| [1.35 + r * cos(w), 0.345 + r * sin(w), z * k];
                let mut f = [q(r0, z0, a), q(r0, z0, b), q(r1, z1, b), q(r1, z1, a)];
                if k > 0. {
                    f.reverse();
                }
                fonds.push([f[0], f[1], f[2]]);
                fonds.push([f[0], f[2], f[3]]);
            }
        }
    }
    formes.poser("robe-bras", &bras);
    formes.poser("robe-rotules", &rotules);
    let envers: Vec<Face> = fonds.iter().map(|f| [f[0], f[2], f[1]]).collect();
    let mut t = lisser(&fonds, 30.);
    t.extend(lisser(&envers, 30.));
    formes.poser("robe-fonds", &t);
}

// ------------------------------------------------------------------ capot moteur
const S_CAPOT: [Section; 5] = [
    [0.24, 0.40, 0.886, 0.205, 2.9, 0.],
    [-0.10, 0.40, 0.874, 0.222, 2.7, 0.],
    [-0.45, 0.40, 0.832, 0.232, 2.5, 0.],
    [-0.90, 0.38, 0.752, 0.215, 2.3, 0.],
    [-1.35, 0.36, 0.640, 0.165, 2.2, 0.],
];
fn capot(formes: &mut Formes) {
    let peau = carene(
        &S_CAPOT,
        Options {
            cotes: 32,
            pas: 3,
            ..NODE
        },
    );
    let [avant, reste] = couper(&peau, |p| 0.232 - p[0]);
    let [arriere, dos] = couper(&reste, |p| p[0] + 0.297 - 1.82 * (p[1] - 0.775));
    // À droite de l’appuie-tête, la face noire s’arrête derrière le coussin.
    let face: Vec<Triangle> = avant
        .into_iter()
        .filter(|f| f[..3].iter().any(|p| p[2] > -0.085))
        .collect();
    formes.poser("robe-capot-face", &face);
    let section = profil(&S_CAPOT)(0.24);
    let bord: Vec<V> = (0..=26)
        .map(|i| point_section(section, PI * (0.98 - i as f64 / 26. * 0.84)))
        .collect();
    formes.poser("robe-jonc-capot", &tube(&bord, 0.0065, 10, 2));
    formes.poser("robe-capot-clair", &dos);
    formes.poser("robe-capot-vif", &arriere);
    // Deux trappes vitrées par flanc, posées sur la peau.
    let flanc = |x: f64, y: f64, e: f64| {
        let [_, y0, y1, l, n, _] = profil(&S_CAPOT)(x);
        let (m, h) = ((y0 + y1) / 2., (y1 - y0) / 2.);
        [
            x,
            y,
            e + l * pow(max(0., 1. - pow((y - m).abs() / h, n)), 1. / n),
        ]
    };
    let (mut vitres, mut cadres) = (Vec::new(), Vec::new());
    for [a, b, c, d] in [
        [
            [-0.067, 0.782],
            [-0.067, 0.826],
            [0.181, 0.831],
            [0.143, 0.781],
        ],
        [
            [-0.329, 0.694],
            [-0.227, 0.767],
            [0.150, 0.774],
            [0.039, 0.698],
        ],
    ] {
        let pt = |u: f64, v: f64, e: f64| {
            let [x, y] = [0, 1]
                .map(|k| (a[k] + (d[k] - a[k]) * u) * (1. - v) + (b[k] + (c[k] - b[k]) * u) * v);
            flanc(x, y, e)
        };
        for i in 0..10 {
            for j in 0..5 {
                let [p, q, t, w] = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
                    .map(|(u, v)| pt(u as f64 / 10., v as f64 / 5., 0.0022));
                vitres.extend([[p, q, t], [p, t, w]]);
            }
        }
        let mut tour = Vec::new();
        tour.extend((0..6).map(|i| pt(i as f64 / 6., 0., 0.002)));
        tour.extend((0..3).map(|i| pt(1., i as f64 / 3., 0.002)));
        tour.extend((1..=6).rev().map(|i| pt(i as f64 / 6., 1., 0.002)));
        tour.extend((1..=3).rev().map(|i| pt(0., i as f64 / 3., 0.002)));
        let options = Options {
            cotes: 6,
            pas: 1,
            ferme: true,
            ..NODE
        };
        cadres.extend(tube_libre(&tour, &[0.0024], options));
    }
    formes.poser("robe-trappes", &deux_cotes(lisser(&vitres, 40.)));
    formes.poser("robe-trappes-cadre", &deux_cotes(cadres));
}

// ------------------------------------------------------------------ ailes
/// Plaque droite tendue sur un contour du plan x, y.
pub(crate) fn plaque(points: &[[f64; 2]], z0: f64, z1: f64) -> Vec<Triangle> {
    let mut points = points.to_vec();
    let n = points.len();
    let aire = (0..n).fold(0., |s, i| {
        let (a, b) = (points[i], points[(i + 1) % n]);
        s + a[0] * b[1] - b[0] * a[1]
    });
    if aire < 0. {
        points.reverse();
    }
    let p = |i: usize, z: f64| [points[i][0], points[i][1], z];
    let mut faces = Vec::new();
    for i in 1..n - 1 {
        orienter(&mut faces, p(0, z0), p(i + 1, z0), p(i, z0), [0., 0., -1.]);
        orienter(&mut faces, p(0, z1), p(i, z1), p(i + 1, z1), [0., 0., 1.]);
    }
    for i in 0..n {
        let j = (i + 1) % n;
        let normale = [points[j][1] - points[i][1], points[i][0] - points[j][0], 0.];
        quadrilatere(
            &mut faces,
            [p(i, z0), p(j, z0), p(j, z1), p(i, z1)],
            normale,
        );
    }
    lisser(&faces, 55.)
}
/// Coins cassés à la distance `r` du sommet.
fn adoucir(contour: &[[f64; 2]], r: f64) -> Vec<[f64; 2]> {
    let n = contour.len();
    let mut pts = Vec::new();
    for (i, p) in contour.iter().enumerate() {
        for q in [contour[(i + n - 1) % n], contour[(i + 1) % n]] {
            let l = hypot2(q[0] - p[0], q[1] - p[1]);
            pts.push([p[0] + (q[0] - p[0]) / l * r, p[1] + (q[1] - p[1]) / l * r]);
        }
    }
    pts
}
fn bande(
    ligne: &[[f64; 2]],
    l: f64,
    de: f64,
    pas: usize,
    hauteur: impl Fn(f64) -> f64,
) -> Vec<Triangle> {
    let point = |[x, y]: [f64; 2], z: f64| [x, y + hauteur(z), z];
    let mut f: Vec<Face> = Vec::new();
    for s in ligne.windows(2) {
        for k in 0..pas {
            let z0 = de + (l - de) * k as f64 / pas as f64;
            let z1 = de + (l - de) * (k + 1) as f64 / pas as f64;
            let (a, b) = (point(s[0], z0), point(s[1], z0));
            let (c, d) = (point(s[1], z1), point(s[0], z1));
            f.extend([[a, c, d], [a, b, c]]);
        }
    }
    lisser(&f, 40.)
}
fn ailes(formes: &mut Formes) {
    const L: f64 = 0.512;
    let droite = |ligne: &[[f64; 2]]| bande(ligne, L, -L, 8, |_| 0.);
    let levre: Vec<[f64; 2]> = (0..=10)
        .map(|i| {
            let t = -PI * 0.56 + PI * 1.08 * i as f64 / 10.;
            [-1.520 + 0.024 * cos(t), 0.900 + 0.0215 * sin(t)]
        })
        .collect();
    let mut claire = droite(&[levre[10], [-1.60, 0.930], [-1.70, 0.943], [-1.815, 0.961]]);
    claire.extend(droite(&[
        [-1.838, 0.974],
        [-1.90, 0.990],
        [-1.98, 1.018],
        [-2.05, 1.050],
        [-2.105, 1.084],
    ]));
    formes.poser("robe-aile-claire", &claire);
    let derive = plaque(
        &adoucir(
            &[
                [-2.14, 0.52],
                [-2.14, 1.088],
                [-1.478, 1.062],
                [-1.478, 0.62],
                [-1.60, 0.52],
            ],
            0.030,
        ),
        L - 0.004,
        L + 0.014,
    );
    let derive: Vec<Face> = derive.iter().map(|t| [t[0], t[1], t[2]]).collect();
    let mut vive = droite(&levre);
    vive.extend(deux_cotes(lisser(&derive, 40.)));
    formes.poser("robe-aile-vive", &vive);
    let mut sombre = droite(&[
        [-1.815, 0.961],
        [-1.79, 0.900],
        [-1.74, 0.850],
        [-1.66, 0.834],
        [-1.58, 0.848],
        levre[0],
    ]);
    sombre.extend(droite(&[
        [-2.105, 1.084],
        [-2.05, 1.036],
        [-1.98, 1.004],
        [-1.90, 0.976],
        [-1.838, 0.974],
    ]));
    let mat = [[-1.50, 0.30], [-1.33, 0.34], [-1.54, 0.862], [-1.73, 0.862]];
    sombre.extend(deux_cotes(plaque(&mat, 0.047, 0.063)));
    formes.poser("robe-aile-sombre", &sombre);
    aile_avant(formes);
    let deflecteur = [
        [0.95, 0.125],
        [1.47, 0.125],
        [1.47, 0.400],
        [1.42, 0.436],
        [1.35, 0.452],
        [0.95, 0.446],
    ];
    formes.poser(
        "robe-deflecteur",
        &deux_cotes(plaque(&deflecteur, 0.302, 0.310)),
    );
}
/// Deux lames droites qui entrent dans le nez, fente sombre et dérives en voile.
fn aile_avant(formes: &mut Formes) {
    const BORD_D: f64 = 0.835;
    let poser = |ligne: &[[f64; 2]], dedans: f64| {
        let fleche = |z: f64| 0.021 - 0.014 * pow(z / BORD_D, 2.);
        let mut t = bande(ligne, 0.760, dedans, 6, fleche);
        t.extend(miroir(&bande(ligne, BORD_D, dedans, 6, fleche)));
        t
    };
    let mut lames = poser(
        &[
            [2.094, 0.121],
            [2.0945, 0.126],
            [2.092, 0.130],
            [2.084, 0.136],
            [2.059, 0.151],
            [2.019, 0.181],
            [2.007, 0.186],
            [1.997, 0.183],
            [1.990, 0.172],
        ],
        0.080,
    );
    lames.extend(poser(
        &[
            [2.028, 0.196],
            [2.0284, 0.199],
            [2.027, 0.202],
            [2.018, 0.209],
            [1.994, 0.222],
            [1.959, 0.249],
            [1.944, 0.255],
            [1.936, 0.253],
            [1.930, 0.246],
        ],
        0.110,
    ));
    formes.poser("robe-avant-lames", &lames);
    let mut fente = poser(&[[1.990, 0.172], [1.979, 0.188], [1.972, 0.205]], 0.100);
    fente.extend(poser(
        &[
            [1.990, 0.172],
            [2.030, 0.140],
            [2.078, 0.108],
            [2.086, 0.1084],
            [2.091, 0.112],
            [2.094, 0.121],
        ],
        0.080,
    ));
    fente.extend(poser(
        &[
            [1.930, 0.246],
            [1.972, 0.210],
            [2.010, 0.187],
            [2.019, 0.1865],
            [2.024, 0.189],
            [2.028, 0.196],
        ],
        0.110,
    ));
    formes.poser("robe-avant-fente", &fente);
    let voile = |z0, z1| {
        plaque(
            &[
                [1.606, 0.075],
                [2.098, 0.073],
                [2.088, 0.168],
                [2.030, 0.186],
                [1.961, 0.212],
                [1.905, 0.238],
                [1.849, 0.266],
                [1.775, 0.303],
                [1.712, 0.326],
                [1.696, 0.320],
            ],
            z0,
            z1,
        )
    };
    let mut derives = voile(0.757, 0.769);
    derives.extend(miroir(&voile(BORD_D - 0.003, BORD_D + 0.009)));
    formes.poser("robe-avant-derives", &derives);
}

/// `Math.hypot` de V8 à deux arguments : échelle par le plus grand, puis `sqrt(a² + b²)`.
fn hypot2_v8(x: f64, y: f64) -> f64 {
    if x.is_infinite() || y.is_infinite() {
        return f64::INFINITY;
    }
    if x.is_nan() || y.is_nan() {
        return f64::NAN;
    }
    let mx = x.abs().max(y.abs());
    let (a, b) = (x.abs() / mx, y.abs() / mx);
    mx * (a * a + b * b).sqrt()
}
fn braquages(d: f64) -> [f64; 2] {
    if d.abs() < 1e-5 {
        return [d, d];
    }
    let r = 2.70 / tan(d.abs());
    let interieur = atan(2.70 / (r - 0.85));
    let exterieur = atan(2.70 / (r + 0.85));
    if d > 0. {
        [exterieur, interieur]
    } else {
        [-interieur, -exterieur]
    }
}
/// `C.lisser` de l'original, fidèle au bit près : `longueur` est `Math.hypot`, `unitaire` divise.
fn lisser_v8(faces: &[Face], vif: f64) -> Vec<Triangle> {
    let seuil = cos(vif * PI / 180.);
    let cle = |p: V| p.map(|x| arrondi(x * 1e6) as i64);
    let mut garde: Vec<Face> = Vec::new();
    let mut normales_face: Vec<V> = Vec::new();
    let mut aires: Vec<f64> = Vec::new();
    let mut par_sommet: std::collections::HashMap<[i64; 3], Vec<usize>> =
        std::collections::HashMap::new();
    for f in faces {
        let c = croix(sous(f[1], f[0]), sous(f[2], f[0]));
        let a = longueur(c);
        if a.is_nan() || a <= 1e-14 {
            continue;
        }
        let i = garde.len();
        garde.push(*f);
        normales_face.push(c.map(|v| v * (1. / a)));
        aires.push(a);
        for p in f {
            par_sommet.entry(cle(*p)).or_default().push(i);
        }
    }
    garde
        .iter()
        .enumerate()
        .map(|(i, f)| {
            let nf = normales_face[i];
            let normales = f.map(|p| {
                let mut s: V = [0.; 3];
                if let Some(liste) = par_sommet.get(&cle(p)) {
                    for j in liste {
                        if scal(normales_face[*j], nf) >= seuil {
                            s = plus(s, normales_face[*j].map(|v| v * aires[*j]));
                        }
                    }
                }
                let l = longueur(s);
                let l = if l == 0. || l.is_nan() { 1. } else { l };
                s.map(|v| v / l)
            });
            [f[0], f[1], f[2], normales[0], normales[1], normales[2]]
        })
        .collect()
}

/// Dégagement des pneus avant sur le panneau clair du caisson : sommets sortis du volume
/// de la roue, faces recoupées en quatre tant qu’un milieu reste dans la gomme.
pub(crate) fn raffiner_caisson_claire(formes: &mut Formes) {
    let f = formes
        .0
        .get("bitume-robe-caisson-claire")
        .expect("robe-caisson-claire absente")
        .clone();
    let mut mailles: Vec<Face> = f
        .triangles
        .iter()
        .map(|t| [t[0], t[1], t[2]].map(|p| [0, 1, 2].map(|k| p[k] * f.taille[k] + f.centre[k])))
        .collect();
    let etats: Vec<(&super::modele::Roue, f64, f64)> = [0, 1]
        .iter()
        .flat_map(|&i| {
            [0., 0.075, -0.085].into_iter().flat_map(move |c| {
                [-0.38, 0., 0.38]
                    .into_iter()
                    .map(move |d| (&super::modele::ROUES[i], c, braquages(d)[i]))
            })
        })
        .collect();
    let dedans = |p: V, marge: f64| {
        etats.iter().any(|(w, c, a)| {
            let (dx, dz) = (p[0] - w.x, p[2] - w.z);
            let (co, si) = (cos(*a), sin(*a));
            hypot2_v8(dx * co + dz * si, p[1] - (w.r + c)) < w.r + marge
                && (-dx * si + dz * co).abs() < w.l / 2. + marge
        })
    };
    let mut touche = false;
    for passe in 0..9 {
        let mut suite = Vec::new();
        let mut coupe = false;
        for face in &mailles {
            let mut points = [face[0], face[1], face[2]];
            for p in &mut points {
                let mut v = *p;
                for _tour in 0..3 {
                    for (w, c, a) in &etats {
                        let (dx, dz) = (v[0] - w.x, v[2] - w.z);
                        let (co, si) = (cos(*a), sin(*a));
                        let x = dx * co + dz * si;
                        let y = v[1] - (w.r + c);
                        let rad = hypot2_v8(x, y);
                        let (r, l) = (w.r + 0.008, w.l / 2. + 0.008);
                        let z = -dx * si + dz * co;
                        if rad >= r || z.abs() >= l {
                            continue;
                        }
                        touche = true;
                        let k = r / max(rad, 1e-6);
                        v = [
                            w.x + x * k * co - z * si,
                            w.r + c + y * k,
                            w.z + x * k * si + z * co,
                        ];
                    }
                }
                *p = v;
            }
            let (a, bq, cq) = (points[0], points[1], points[2]);
            let mi = |u: V, v: V| [0, 1, 2].map(|k| (u[k] + v[k]) / 2.);
            let (ab, bc, ca) = (mi(a, bq), mi(bq, cq), mi(cq, a));
            let g = [0, 1, 2].map(|k| (a[k] + bq[k] + cq[k]) / 3.);
            let long = max(
                hypot3(a[0] - bq[0], a[1] - bq[1], a[2] - bq[2]),
                max(
                    hypot3(bq[0] - cq[0], bq[1] - cq[1], bq[2] - cq[2]),
                    hypot3(cq[0] - a[0], cq[1] - a[1], cq[2] - a[2]),
                ),
            );
            if passe < 8 && long > 0.02 && [ab, bc, ca, g].iter().any(|&p| dedans(p, 0.002)) {
                suite.push([a, ab, ca]);
                suite.push([ab, bq, bc]);
                suite.push([ca, bc, cq]);
                suite.push([ab, bc, ca]);
                coupe = true;
            } else {
                suite.push([a, bq, cq]);
            }
        }
        mailles = suite;
        if !coupe {
            break;
        }
    }
    if touche {
        formes.poser("robe-caisson-claire", &lisser_v8(&mailles, 50.));
    }
}

pub(crate) fn batir(formes: &mut Formes) {
    conduits(formes);
    caisson(formes);
    coque(formes);
    appuie_tete(formes);
    garniture(formes);
    arceau(formes);
    train_avant(formes);
    capot(formes);
    ailes(formes);
}
