//! Roue de la maquette : barillet ouvert, six branches galbées, lèvre usinée et écrou central.
use crate::export::outils::*;

const TAU: f64 = 2. * PI;
const SEGMENTS: usize = 72;

fn unitaire(v: V) -> V {
    let l = longueur(v);
    [v[0] / l, v[1] / l, v[2] / l]
}
/// Révolution d’un profil (rayon, y) autour de y ; normales des tangentes du profil.
fn revolution(profil: &[[f64; 2]], segments: usize, ferme: bool) -> Vec<Triangle> {
    let m = profil.len();
    let mut anneaux: Vec<Vec<(V, V)>> = Vec::with_capacity(m);
    for (j, &p) in profil.iter().enumerate() {
        let avant = if j > 0 {
            profil[j - 1]
        } else {
            profil[if ferme { m - 1 } else { 0 }]
        };
        let apres = if j < m - 1 {
            profil[j + 1]
        } else {
            profil[if ferme { 0 } else { m - 1 }]
        };
        let la = hypot2(p[0] - avant[0], p[1] - avant[1]);
        let lb = hypot2(apres[0] - p[0], apres[1] - p[1]);
        let part = |d: f64, l: f64| if l != 0. { d / l } else { 0. };
        let mut dr = part(p[0] - avant[0], la) + part(apres[0] - p[0], lb);
        let mut dy = part(p[1] - avant[1], la) + part(apres[1] - p[1], lb);
        if p[0] == 0. {
            dy = 0.;
            dr = if j == 0 { 1. } else { -1. };
        }
        let l = hypot2(dr, dy);
        let (nr, ny) = (dy / l, -dr / l);
        anneaux.push(
            (0..segments)
                .map(|i| {
                    let a = TAU * i as f64 / segments as f64;
                    let (cs, sn) = (cos(a), sin(a));
                    ([p[0] * cs, p[1], p[0] * sn], [nr * cs, ny, nr * sn])
                })
                .collect(),
        );
    }
    let mut t = Vec::new();
    // Les pôles deviennent des éventails, sans faces nulles.
    let mut triangle = |a: (V, V), b: (V, V), c: (V, V)| {
        if longueur(croix(sous(b.0, a.0), sous(c.0, a.0))) > 1e-14 {
            t.push([a.0, b.0, c.0, a.1, b.1, c.1]);
        }
    };
    for j in 0..if ferme { m } else { m - 1 } {
        let (r, s) = (&anneaux[j], &anneaux[(j + 1) % m]);
        for i in 0..segments {
            let k = (i + 1) % segments;
            triangle(r[i], s[i], s[k]);
            triangle(r[i], s[k], r[k]);
        }
    }
    t
}
/// Normales pondérées par angle : une longue diagonale ne déforme pas le reflet.
fn maillage(points: &[V], faces: &[[usize; 3]]) -> Vec<Triangle> {
    let mut normales = vec![[0.; 3]; points.len()];
    for f in faces {
        let [p0, p1, p2] = f.map(|i| points[i]);
        let n = unitaire(croix(sous(p1, p0), sous(p2, p0)));
        for j in 0..3 {
            let p = points[f[j]];
            let u = unitaire(sous(points[f[(j + 1) % 3]], p));
            let v = unitaire(sous(points[f[(j + 2) % 3]], p));
            let angle = acos(max(-1., min(1., scal(u, v))));
            normales[f[j]] = plus(normales[f[j]], fois(n, angle));
        }
    }
    for n in &mut normales {
        *n = unitaire(*n);
    }
    faces
        .iter()
        .map(|&[a, b, c]| {
            [
                points[a],
                points[b],
                points[c],
                normales[a],
                normales[b],
                normales[c],
            ]
        })
        .collect()
}
fn branche(angle: f64, cote: f64, voile: f64) -> Vec<Triangle> {
    const LONGUEUR: usize = 4;
    const TOUR: usize = 8;
    let mut points = Vec::new();
    let mut faces = Vec::new();
    for j in 0..=LONGUEUR {
        let t = j as f64 / LONGUEUR as f64;
        let r = 0.043 + 0.153 * t;
        let a = angle + 0.055 * sin(PI * t) + 0.018 * t;
        let (c, s) = (cos(a), sin(a));
        let y = cote * (voile + 0.048 * t * t - 0.007 * sin(PI * t));
        let largeur = 0.016 + 0.008 * t * t;
        let epaisseur = 0.008 - 0.002 * sin(PI * t);
        for k in 0..TOUR {
            let q = TAU * k as f64 / TOUR as f64;
            let travers = largeur * cos(q);
            points.push([
                r * c - travers * s,
                y + epaisseur * sin(q),
                r * s + travers * c,
            ]);
        }
    }
    for j in 0..LONGUEUR {
        for k in 0..TOUR {
            let suivant = (k + 1) % TOUR;
            let (a, b) = (j * TOUR + k, (j + 1) * TOUR + k);
            let (c, d) = ((j + 1) * TOUR + suivant, j * TOUR + suivant);
            faces.extend([[a, b, c], [a, c, d]]);
        }
    }
    // Les bouchons cachés gardent leurs propres normales, sans pincer le galbe.
    let debut = points.len();
    points.extend_from_within(..TOUR);
    let fin = points.len();
    points.extend_from_within(LONGUEUR * TOUR..debut);
    for k in 1..TOUR - 1 {
        faces.push([debut, debut + k, debut + k + 1]);
        faces.push([fin, fin + k + 1, fin + k]);
    }
    maillage(&points, &faces)
}

pub struct Roue {
    pub jante: Vec<Triangle>,
    pub rayons: Vec<Triangle>,
    pub moyeu: Vec<Triangle>,
}
/// Les pièces de la roue la plus détaillée pour une largeur donnée.
pub fn creer(largeur: f64) -> Roue {
    let e = largeur / 2. - 0.018;
    let voile = e - 0.078;
    let barillet = [
        [0.201, -e],
        [0.201, e],
        [0.198, e],
        [0.193, e - 0.006],
        [0.185, voile],
        [0.185, -voile],
        [0.193, -e + 0.006],
        [0.198, -e],
    ];
    let (mut levres, mut rayons) = (Vec::new(), Vec::new());
    for cote in [-1., 1.] {
        let y = cote * e;
        let profil = [
            [0.199, y - 0.0015],
            [0.205, y - 0.001],
            [0.205, y + 0.001],
            [0.199, y + 0.0015],
        ];
        levres.extend(revolution(&profil, SEGMENTS, true));
        for i in 0..6 {
            rayons.extend(branche(i as f64 * TAU / 6., cote, voile));
        }
    }
    let q = voile + 0.006;
    let axe = [
        [0., -q],
        [0.046, -q],
        [0.052, -q + 0.006],
        [0.052, q - 0.006],
        [0.046, q],
        [0., q],
    ];
    rayons.extend(revolution(&axe, 32, false));
    let mut moyeu = levres;
    for cote in [-1., 1.] {
        let bas = cote * (q + 0.005) - 0.011;
        let haut = bas + 0.022;
        let ecrou = [
            [0., bas],
            [0.026, bas],
            [0.030, bas + 0.003],
            [0.030, haut - 0.003],
            [0.026, haut],
            [0., haut],
        ];
        moyeu.extend(revolution(&ecrou, 6, false));
    }
    Roue {
        jante: revolution(&barillet, SEGMENTS, true),
        rayons,
        moyeu,
    }
}
