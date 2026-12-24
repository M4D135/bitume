//! Voiture 1 : rotations sans allocation, découpes de la cellule et formes de l’ancienne livrée.
use crate::circuit::{max, min};
use crate::export::outils::{Forme, Formes};
pub use crate::export::voiture::{attitude, euler, mul, mul_m, produit};
use crate::export::voiture::{caisse, pilote, poser_forme};
use ferro::carene::{Options, Section, Triangle, V, carene, lisser, miroir, profil};

fn poser(formes: &mut Formes, nom: &str, triangles: &[Triangle]) {
    poser_forme(formes, nom, triangles);
}
fn sous(a: V, b: V) -> V {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
fn croix(a: V, b: V) -> V {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}
fn norme(a: V) -> V {
    let l = hypot3(a[0], a[1], a[2]);
    let l = if l == 0. { 1. } else { l };
    [a[0] / l, a[1] / l, a[2] / l]
}
fn melange(a: V, b: V, t: f64) -> V {
    [
        a[0] + (b[0] - a[0]) * t,
        a[1] + (b[1] - a[1]) * t,
        a[2] + (b[2] - a[2]) * t,
    ]
}
fn deux_cotes(mut t: Vec<Triangle>) -> Vec<Triangle> {
    t.extend(miroir(&t));
    t
}
fn retourner(t: &Triangle) -> Triangle {
    let n = |v: V| v.map(|x| -x);
    [t[0], t[2], t[1], n(t[3]), n(t[5]), n(t[4])]
}
const NODE: Options = Options {
    cotes: 0,
    pas: 0,
    ferme: false,
    bouts: true,
    vif: None,
    ouverture: None,
    interieur: 0,
    node: true,
};
use ferro::fmath::hypot3;
use ferro::fmath::v8::{asin, atan2, cos, pow, sin};
use std::sync::LazyLock;

/// `angles` de la voiture. Celle de l’export (`outils::angles`) traite en plus le verrouillage à ±90°.
pub fn angles(m: &[V; 3]) -> V {
    let b = -asin(max(-1., min(1., m[0][2])));
    [atan2(m[1][2], m[2][2]), b, atan2(m[0][1], m[0][0])]
}

// ------------------------------------------------------------------ rotations sans allocation
/// `eulerDe` : rotation sur un seul axe, dans `o` (colonne après colonne).
/// Axe hors de 0-2 : matrice identité ; `i` hors de `a` : NaN, comme `undefined` en JS.
pub fn euler_de(o: &mut [f64; 9], a: &[f64], i: usize, axe: usize) {
    let a = a.get(i).copied().unwrap_or(f64::NAN);
    let (c, s) = (cos(a), sin(a));
    let (cx, sx, cy, sy, cz, sz) = match axe {
        0 => (c, s, 1., 0., 1., 0.),
        1 => (1., 0., c, s, 1., 0.),
        2 => (1., 0., 1., 0., c, s),
        _ => (1., 0., 1., 0., 1., 0.),
    };
    o[0] = cz * cy;
    o[1] = sz * cy;
    o[2] = -sy;
    o[3] = cz * sy * sx - sz * cx;
    o[4] = sz * sy * sx + cz * cx;
    o[5] = cy * sx;
    o[6] = cz * sy * cx + sz * sx;
    o[7] = sz * sy * cx - cz * sx;
    o[8] = cy * cx;
}
/// `produitDans` : `mulM(a, b)` dans `o`, distinct de `a` et de `b`.
pub fn produit_dans(o: &mut [f64; 9], a: &[f64; 9], b: &[f64; 9]) {
    for c in (0..9).step_by(3) {
        let (x, y, z) = (b[c], b[c + 1], b[c + 2]);
        o[c] = a[0] * x + a[3] * y + a[6] * z;
        o[c + 1] = a[1] * x + a[4] * y + a[7] * z;
        o[c + 2] = a[2] * x + a[5] * y + a[8] * z;
    }
}
/// `anglesDans` : angles d’une matrice tenue en neuf nombres.
pub fn angles_dans(r: &mut [f64; 3], m: &[f64; 9]) {
    r[0] = atan2(m[5], m[8]);
    r[1] = -asin(max(-1., min(1., m[2])));
    r[2] = atan2(m[1], m[0]);
}
/// `anglesProduit` : angles de `mulM(M, m)`, cinq cases du produit suffisent.
pub fn angles_produit(r: &mut [f64; 3], big: &[f64; 9], m: &[f64; 9]) {
    let (x, y, z) = (m[0], m[1], m[2]);
    let a00 = big[0] * x + big[3] * y + big[6] * z;
    let a01 = big[1] * x + big[4] * y + big[7] * z;
    let a02 = big[2] * x + big[5] * y + big[8] * z;
    let a12 = big[2] * m[3] + big[5] * m[4] + big[8] * m[5];
    let a22 = big[2] * m[6] + big[5] * m[7] + big[8] * m[8];
    r[0] = atan2(a12, a22);
    r[1] = -asin(max(-1., min(1., a02)));
    r[2] = atan2(a01, a00);
}
/// `anglesPiloteProduit` : comme `anglesProduit`, avec le lacet libre au verrouillage.
pub fn angles_pilote_produit(r: &mut [f64; 3], big: &[f64; 9], m: &[f64; 9]) {
    angles_produit(r, big, m);
    let a02 = big[2] * m[0] + big[5] * m[1] + big[8] * m[2];
    if a02.abs() > 1. - 1e-12 {
        let a10 = big[0] * m[3] + big[3] * m[4] + big[6] * m[5];
        let a11 = big[1] * m[3] + big[4] * m[4] + big[7] * m[5];
        r[0] = atan2(-a02 * a10, a11);
        r[2] = 0.;
    }
}
fn js_ou_zero(v: Option<f64>) -> f64 {
    match v {
        Some(v) if v != 0. && !v.is_nan() => v,
        _ => 0.,
    }
}
/// `attitudeDans` : `attitude(cap, tangage || 0, roulis || 0)` dans `m`.
pub fn attitude_dans(m: &mut [f64; 9], cap: f64, tangage: Option<f64>, roulis: Option<f64>) {
    let ang = [-cap, js_ou_zero(tangage), js_ou_zero(roulis)];
    let mut ta = [0.; 9];
    let mut tb = [0.; 9];
    let mut tc = [0.; 9];
    let mut td = [0.; 9];
    euler_de(&mut ta, &ang, 0, 1);
    euler_de(&mut tc, &ang, 1, 2);
    euler_de(&mut td, &ang, 2, 0);
    produit_dans(&mut tb, &tc, &td);
    produit_dans(m, &ta, &tb);
}
/// `monde` : `p = P + mul(M, o)` dans `p`.
pub fn monde(p: &mut [f64; 3], m: &[f64; 9], o: [f64; 3], base: [f64; 3]) {
    let (x, y, z) = (o[0], o[1], o[2]);
    p[0] = base[0] + (m[0] * x + m[3] * y + m[6] * z);
    p[1] = base[1] + (m[1] * x + m[4] * y + m[7] * z);
    p[2] = base[2] + (m[2] * x + m[5] * y + m[8] * z);
}

// ------------------------------------------------------------------ découpes
#[derive(Clone, Copy)]
struct Coin {
    p: V,
    n: V,
}
fn decouper(poly: &[Coin], axe: usize, limite: f64, sens: f64, dedans: bool) -> Vec<Coin> {
    let mut resultat = Vec::new();
    for i in 0..poly.len() {
        let (a, b) = (poly[i], poly[(i + 1) % poly.len()]);
        let (da, db) = ((a.p[axe] - limite) * sens, (b.p[axe] - limite) * sens);
        let (ia, ib) = if dedans {
            (da >= 0., db >= 0.)
        } else {
            (da <= 0., db <= 0.)
        };
        if ia {
            resultat.push(a);
        }
        if ia != ib {
            let t = da / (da - db);
            resultat.push(Coin {
                p: melange(a.p, b.p, t),
                n: norme(melange(a.n, b.n, t)),
            });
        }
    }
    resultat
}
fn ajouter(sortie: &mut Vec<Triangle>, poly: &[Coin]) {
    for i in 1..poly.len().saturating_sub(1) {
        let (a, b, c) = (poly[0], poly[i], poly[i + 1]);
        let f = croix(sous(b.p, a.p), sous(c.p, a.p));
        if hypot3(f[0], f[1], f[2]) > 1e-12 {
            sortie.push([a.p, b.p, c.p, a.n, b.n, c.n]);
        }
    }
}
/// `creuserCellule` : vide une cavité définie par des plans axiaux.
pub fn creuser_cellule(triangles: &[Triangle], plans: &[(usize, f64, f64)]) -> Vec<Triangle> {
    let mut sortie = Vec::new();
    for t in triangles {
        if plans
            .iter()
            .any(|(axe, limite, sens)| t[..3].iter().all(|p| (p[*axe] - limite) * sens < 0.))
        {
            sortie.push(*t);
            continue;
        }
        let mut poly: Vec<Coin> = (0..3)
            .map(|i| Coin {
                p: t[i],
                n: t[3 + i],
            })
            .collect();
        for (axe, limite, sens) in plans {
            ajouter(&mut sortie, &decouper(&poly, *axe, *limite, *sens, false));
            poly = decouper(&poly, *axe, *limite, *sens, true);
            if poly.len() < 3 {
                break;
            }
        }
    }
    sortie
}
const PLANS_DEFAUT: &[(usize, f64, f64)] = &[
    (0, 0.39, 1.),
    (0, 1.35, -1.),
    (1, 0.105, 1.),
    (1, 0.755, -1.),
    (2, -0.25, 1.),
    (2, 0.25, -1.),
];
/// `creuserQuille` : trois cavités successives sous la cuve.
pub fn creuser_quille(triangles: &[Triangle]) -> Vec<Triangle> {
    let t = creuser_cellule(
        triangles,
        &[
            (0, 0.39, 1.),
            (0, 0.94, -1.),
            (1, 0.105, 1.),
            (1, 0.755, -1.),
            (2, -0.25, 1.),
            (2, 0.25, -1.),
        ],
    );
    let t = creuser_cellule(
        &t,
        &[
            (0, 0.94, 1.),
            (0, 1.00, -1.),
            (1, 0.128, 1.),
            (1, 0.755, -1.),
            (2, -0.25, 1.),
            (2, 0.25, -1.),
        ],
    );
    creuser_cellule(
        &t,
        &[
            (0, 1.00, 1.),
            (0, 1.35, -1.),
            (1, 0.145, 1.),
            (1, 0.755, -1.),
            (2, -0.25, 1.),
            (2, 0.25, -1.),
        ],
    )
}

// ------------------------------------------------------------------ pontons ouverts
fn plans_prisme(contour: &[[f64; 2]], axes: [usize; 2], min: f64, max: f64) -> Vec<(V, f64)> {
    let mut plans = Vec::new();
    let axe_libre = 3 - axes[0] - axes[1];
    for i in 0..contour.len() {
        let (a, b) = (contour[i], contour[(i + 1) % contour.len()]);
        let mut n = [0.; 3];
        n[axes[0]] = -(b[1] - a[1]);
        n[axes[1]] = b[0] - a[0];
        plans.push((n, -n[axes[0]] * a[0] - n[axes[1]] * a[1]));
    }
    let mut n = [0.; 3];
    n[axe_libre] = 1.;
    plans.push((n, -min));
    let mut r = [0.; 3];
    r[axe_libre] = -1.;
    plans.push((r, max));
    plans
}
fn retirer_volume_ponton(triangles: &[Triangle], plans: &[(V, f64)]) -> Vec<Triangle> {
    let distance = |p: V, (n, c): &(V, f64)| c + n[0] * p[0] + n[1] * p[1] + n[2] * p[2];
    let mut sortie = Vec::new();
    for t in triangles {
        if plans
            .iter()
            .any(|plan| t[..3].iter().all(|v| distance(*v, plan) < 0.))
        {
            sortie.push(*t);
            continue;
        }
        let mut poly: Vec<Coin> = (0..3)
            .map(|i| Coin {
                p: t[i],
                n: t[3 + i],
            })
            .collect();
        for plan in plans {
            let mut resultat = Vec::new();
            for i in 0..poly.len() {
                let (a, b) = (poly[i], poly[(i + 1) % poly.len()]);
                let (da, db) = (distance(a.p, plan), distance(b.p, plan));
                let (ia, ib) = (da <= 0., db <= 0.);
                if ia {
                    resultat.push(a);
                }
                if ia != ib {
                    let k = da / (da - db);
                    resultat.push(Coin {
                        p: melange(a.p, b.p, k),
                        n: norme(melange(a.n, b.n, k)),
                    });
                }
            }
            ajouter(&mut sortie, &resultat);
            // Côté intérieur : même découpage avec le sens inversé.
            let mut dedans = Vec::new();
            for i in 0..poly.len() {
                let (a, b) = (poly[i], poly[(i + 1) % poly.len()]);
                let (da, db) = (distance(a.p, plan), distance(b.p, plan));
                let (ia, ib) = (da >= 0., db >= 0.);
                if ia {
                    dedans.push(a);
                }
                if ia != ib {
                    let k = da / (da - db);
                    dedans.push(Coin {
                        p: melange(a.p, b.p, k),
                        n: norme(melange(a.n, b.n, k)),
                    });
                }
            }
            poly = dedans;
            if poly.len() < 3 {
                break;
            }
        }
    }
    sortie
}
fn prise_pontons() -> (Vec<[f64; 2]>, f64) {
    let profil_ponton = profil(&caisse::S_PONTONS);
    let prise: Vec<[f64; 2]> = [
        [-0.855, 0.425],
        [-0.64, 0.488],
        [-0.64, 0.512],
        [-0.855, 0.575],
    ]
    .into_iter()
    .map(|[x, z]| [x, z * profil_ponton(x)[3] / 0.72])
    .collect();
    let bas: Vec<f64> = prise
        .iter()
        .map(|&[x, z]| caisse::dessus_ponton(x, z) - (0.043 - 0.029 * (x + 0.855) / 0.215))
        .collect();
    let plancher = bas.iter().copied().fold(f64::INFINITY, f64::min) - 0.015;
    (prise, plancher)
}
fn ouvrir_flancs_pontons(triangles: &[Triangle]) -> Vec<Triangle> {
    let (prise, plancher) = prise_pontons();
    let mut triangles = triangles.to_vec();
    for k in [-1., 1.] {
        let (min, max) = if k < 0. { (-0.86, -0.62) } else { (0.62, 0.86) };
        triangles =
            retirer_volume_ponton(&triangles, &plans_prisme(&caisse::OUIE, [0, 1], min, max));
        let prise_cote: Vec<[f64; 2]> = if k < 0. {
            prise.iter().map(|&[x, z]| [x, -z]).rev().collect()
        } else {
            prise.clone()
        };
        triangles = retirer_volume_ponton(
            &triangles,
            &plans_prisme(&prise_cote, [0, 2], plancher, 0.56),
        );
    }
    triangles
}
fn ouvrir_pontons(triangles: &[Triangle]) -> Vec<Triangle> {
    let mut triangles = triangles.to_vec();
    for k in [-1., 1.] {
        let plans = [
            (0, 0.755, 1.),
            (0, 1.005, -1.),
            (1, 0.175, 1.),
            (1, 0.365, -1.),
            (2, if k < 0. { -0.640 } else { 0.335 }, 1.),
            (2, if k < 0. { -0.335 } else { 0.640 }, -1.),
        ];
        triangles = creuser_cellule(&triangles, &plans);
    }
    ouvrir_flancs_pontons(&triangles)
}

// ------------------------------------------------------------------ formes
const S_QUILLE: [Section; 7] = [
    [2.20, 0.105, 0.195, 0.055, 4., 0.],
    [1.95, 0.125, 0.29, 0.115, 4., 0.],
    [1.72, 0.175, 0.42, 0.165, 4., 0.],
    [1.56, 0.25, 0.52, 0.20, 4., 0.],
    [1.30, 0.12, 0.32, 0.175, 4.5, 0.],
    [0.98, 0.07, 0.28, 0.16, 5., 0.],
    [0.55, 0.07, 0.30, 0.20, 5., 0.],
];
const S_FLECHE: [Section; 7] = [
    [2.16, 0.118, 0.205, 0.05, 4.5, 0.],
    [1.95, 0.128, 0.31, 0.105, 4.2, 0.],
    [1.75, 0.172, 0.43, 0.155, 4., 0.],
    [1.56, 0.25, 0.52, 0.19, 4., 0.],
    [1.45, 0.155, 0.34, 0.245, 4., 0.],
    [1.10, 0.15, 0.35, 0.30, 4., 0.],
    [0.70, 0.18, 0.38, 0.20, 4., 0.],
];
const S_GOUTTE: [Section; 11] = [
    [2.34, 0.112, 0.160, 0.040, 2.4, 0.],
    [2.29, 0.094, 0.198, 0.078, 2.6, 0.],
    [2.10, 0.094, 0.300, 0.122, 2.8, 0.],
    [1.90, 0.105, 0.408, 0.166, 3., 0.],
    [1.72, 0.150, 0.505, 0.205, 3., 0.],
    [1.55, 0.230, 0.598, 0.248, 3.2, 0.],
    [1.40, 0.295, 0.68, 0.285, 3.4, 0.],
    [1.30, 0.28, 0.705, 0.298, 3.5, 0.],
    [0.95, 0.28, 0.725, 0.30, 3.8, 0.],
    [0.44, 0.28, 0.745, 0.298, 3.8, 0.],
    [0.35, 0.35, 0.84, 0.285, 3.6, 0.],
];

fn quille(formes: &mut Formes) {
    let t = carene(&S_QUILLE, Options { cotes: 16, ..NODE });
    poser(formes, "quille", &creuser_quille(&t));
}
fn fleche(formes: &mut Formes) {
    let t = carene(
        &S_FLECHE,
        Options {
            cotes: 28,
            pas: 5,
            ..NODE
        },
    );
    poser(formes, "fleche", &creuser_cellule(&t, PLANS_DEFAUT));
}
fn pontons(formes: &mut Formes) -> Vec<Triangle> {
    let t = carene(&caisse::S_PONTONS, Options { cotes: 28, ..NODE });
    let peau = ouvrir_pontons(&creuser_cellule(&t, PLANS_DEFAUT));
    poser(formes, "pontons", &caisse::elargir(&peau));
    peau
}
fn bande(formes: &mut Formes, peau: &[Triangle]) {
    let mut decalee = Vec::new();
    for t in peau {
        if (t[0][1] + t[1][1] + t[2][1]) / 3. >= 0.17 {
            continue;
        }
        let mut u = *t;
        for r in 0..3 {
            for k in 0..3 {
                u[r][k] = t[r][k] + t[3 + r][k] * 0.004;
            }
        }
        decalee.push(u);
    }
    poser(formes, "bande", &caisse::elargir(&decalee));
}
/// `construireSauteVent` : verre, embase et bord du saute-vent posé sur la goutte.
fn construire_saute_vent(peau: &[Triangle]) -> (Vec<Triangle>, Vec<V>, Vec<V>) {
    let dessus = |x: f64, z: f64| -> f64 {
        let mut haut = f64::NEG_INFINITY;
        for t in peau {
            let (a, b, c) = (t[0], t[1], t[2]);
            let (bx, bz) = (b[0] - a[0], b[2] - a[2]);
            let (cx, cz) = (c[0] - a[0], c[2] - a[2]);
            let det = bx * cz - cx * bz;
            if det.abs() < 1e-12 {
                continue;
            }
            let u = ((x - a[0]) * cz - (z - a[2]) * cx) / det;
            let v = (bx * (z - a[2]) - bz * (x - a[0])) / det;
            if u >= -1e-8 && v >= -1e-8 && u + v <= 1. + 1e-8 {
                haut = max(haut, a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]));
            }
        }
        assert!(
            haut.is_finite(),
            "Saute-vent : fixation hors de la carrosserie"
        );
        haut
    };
    const ARCS: usize = 48;
    const ETAGES: usize = 5;
    let (arriere, avance) = (1.245, 0.255);
    let levee = 0.82 - dessus(arriere + avance, 0.);
    let (mut embase, mut lignes) = (Vec::new(), Vec::new());
    for i in 0..=ARCS {
        let angle = std::f64::consts::PI * (i as f64 / ARCS as f64 - 0.5);
        let arrondi = if i == 0 || i == ARCS {
            0.
        } else {
            pow(cos(angle), 0.8)
        };
        let (x, z) = (arriere + avance * arrondi, 0.268 * sin(angle));
        let y = dessus(x, z);
        embase.push([x, y, z]);
        let ligne: Vec<V> = (0..=ETAGES)
            .map(|j| {
                let t = j as f64 / ETAGES as f64;
                [
                    x - avance * t * arrondi,
                    y - 0.003 + levee * arrondi * sin(t * std::f64::consts::PI / 2.),
                    z,
                ]
            })
            .collect();
        lignes.push(ligne);
    }
    let mut faces = Vec::new();
    for i in 0..ARCS {
        let (a, b) = (&lignes[i], &lignes[i + 1]);
        for j in 0..ETAGES {
            if i > 0 {
                faces.push([a[j], a[j + 1], b[j]]);
            }
            if i + 1 < ARCS {
                faces.push([b[j], a[j + 1], b[j + 1]]);
            }
        }
    }
    let interieur: Vec<[V; 3]> = faces.iter().map(|[a, b, c]| [*a, *c, *b]).collect();
    let verre = lisser(&faces, 50.)
        .into_iter()
        .chain(lisser(&interieur, 50.))
        .collect();
    let bord = lignes[1..ARCS].iter().map(|l| l[ETAGES]).collect();
    (verre, embase, bord)
}
fn goutte(formes: &mut Formes) {
    let exterieur = carene(
        &S_GOUTTE,
        Options {
            cotes: 28,
            pas: 5,
            ouverture: Some([1.30, 0.42, 1.35]),
            ..NODE
        },
    );
    let peau = creuser_cellule(&exterieur, PLANS_DEFAUT);
    poser(formes, "goutte", &peau);
    let dedans: Vec<Triangle> = peau.iter().map(retourner).collect();
    poser(formes, "goutte-dedans", &dedans);
    let (verre, embase, _) = construire_saute_vent(&peau);
    poser(formes, "bulle", &verre);
    // Jonc du bord de l’ouverture : bord gauche, arc arrière, bord droit, arc avant.
    let g = profil(&S_GOUTTE);
    let (de, a, w) = (1.30, 0.42, 1.35 / 2.);
    let mut bord = Vec::new();
    for i in 0..=6 {
        let x = de + (a - de) * i as f64 / 6.;
        bord.push(ferro::carene::point_section_node(
            g(x),
            std::f64::consts::PI / 2. + w,
        ));
    }
    for k in 1..=3 {
        bord.push(ferro::carene::point_section_node(
            g(a),
            std::f64::consts::PI / 2. + w - 2. * w * k as f64 / 4.,
        ));
    }
    for i in (0..=6).rev() {
        let x = de + (a - de) * i as f64 / 6.;
        bord.push(ferro::carene::point_section_node(
            g(x),
            std::f64::consts::PI / 2. - w,
        ));
    }
    for k in 1..=3 {
        bord.push(ferro::carene::point_section_node(
            g(de),
            std::f64::consts::PI / 2. - w + 2. * w * k as f64 / 4.,
        ));
    }
    let mut jonc = ferro::carene::tube(
        &bord,
        &[0.012],
        Options {
            cotes: 8,
            ferme: true,
            pas: 3,
            ..NODE
        },
    );
    jonc.extend(ferro::carene::tube(
        &embase,
        &[0.0045],
        Options {
            cotes: 8,
            pas: 2,
            ..NODE
        },
    ));
    poser(formes, "jonc", &jonc);
}
fn filet(formes: &mut Formes) {
    let (f, p) = (profil(&S_FLECHE), profil(&caisse::S_PONTONS));
    let mut nez = Vec::new();
    let mut x = 2.04;
    while x > 1.00 {
        let s = f(x);
        nez.push([x, (s[1] + s[2]) / 2., s[3] + 0.002]);
        x -= 0.12;
    }
    let ponton: Vec<V> = [0.90, 0.50, -0.15, -0.52, -0.85]
        .map(|x| [x, 0.208, p(x)[3] + 0.002])
        .into_iter()
        .collect();
    let mut t = ferro::carene::tube(
        &nez,
        &[0.008],
        Options {
            cotes: 6,
            pas: 2,
            ..NODE
        },
    );
    t.extend(ferro::carene::tube(
        &ponton,
        &[0.008],
        Options {
            cotes: 6,
            pas: 2,
            ..NODE
        },
    ));
    poser(formes, "filet", &caisse::elargir(&deux_cotes(t)));
}
fn ecopes(formes: &mut Formes) {
    // L’original appelle carene sur les triangles déjà bâtis : aucune section, d’où une forme vide.
    let triangles: Vec<Triangle> = Vec::new();
    poser(formes, "ecopes", &triangles);
}
fn retros(formes: &mut Formes) {
    let sections: [Section; 3] = [
        [0.61, 0.560, 0.575, 0.02, 2., 0.47],
        [0.57, 0.540, 0.592, 0.072, 3., 0.47],
        [0.53, 0.538, 0.594, 0.078, 4., 0.47],
    ];
    let mut t = carene(
        &sections,
        Options {
            cotes: 16,
            pas: 3,
            ..NODE
        },
    );
    t.extend(ferro::carene::tube(
        &[[0.565, 0.53, 0.27], [0.565, 0.55, 0.40]],
        &[0.009],
        Options { cotes: 6, ..NODE },
    ));
    poser(formes, "retros", &deux_cotes(t));
}

/// Les 56 formes de la plage 1-963, dans l’ordre d’enregistrement de l’original.
pub fn batir(formes: &mut Formes) {
    pilote::batir(formes);
    pilote::longues(formes);
    caisse::conduits(formes);
    caisse::pontons_details(formes);
    quille(formes);
    fleche(formes);
    let peau = pontons(formes);
    bande(formes, &peau);
    caisse::caisson(formes);
    goutte(formes);
    caisse::coque(formes);
    caisse::appuie_tete(formes);
    caisse::garniture(formes);
    caisse::arceau(formes);
    caisse::train_avant(formes);
    filet(formes);
    ecopes(formes);
    retros(formes);
    caisse::raffiner_panneaux(formes);
}

const NOMS: &[&str] = &[
    "pilote-casque",
    "pilote-visiere",
    "pilote-bande",
    "pilote-visage",
    "pilote-joint",
    "pilote-attaches",
    "pilote-corps",
    "pilote-bottines",
    "pilote-corps-robe",
    "pilote-bottines-robe",
    "pilote-cou-robe",
    "pilote-cou",
    "pilote-buste",
    "pilote-buste-moyen",
    "pilote-buste-simple",
    "pilote-buste-robe",
    "pilote-buste-moyen-robe",
    "pilote-buste-simple-robe",
    "pilote-humerus",
    "pilote-humerus-simple",
    "pilote-avant-bras",
    "pilote-avant-bras-simple",
    "pontons-conduits",
    "pontons-grilles",
    "pontons-joints",
    "pontons-radiateurs",
    "quille",
    "fleche",
    "pontons",
    "robe-caisson-claire",
    "robe-caisson-vive",
    "robe-caisson-bouche",
    "bande",
    "goutte",
    "robe-goutte-dedans",
    "robe-poste",
    "robe-goutte-claire",
    "robe-goutte-vive",
    "goutte-dedans",
    "bulle",
    "robe-bulle",
    "robe-jonc-bulle",
    "robe-retro",
    "robe-retro-patte",
    "robe-jonc",
    "robe-appui",
    "robe-garniture",
    "robe-arceau",
    "robe-bras",
    "robe-rotules",
    "robe-fonds",
    "jonc",
    "bulle-pilote",
    "filet",
    "ecopes",
    "retros",
];
static TABLE: LazyLock<Vec<(String, Forme)>> = LazyLock::new(|| {
    let mut formes = Formes::default();
    batir(&mut formes);
    NOMS.iter()
        .map(|nom| {
            let forme = if *nom == "bulle-pilote" {
                formes.0["bitume-bulle"].clone()
            } else {
                formes
                    .0
                    .get(&format!("bitume-{nom}"))
                    .unwrap_or_else(|| panic!("forme absente de la table : {nom}"))
                    .clone()
            };
            (nom.to_string(), forme)
        })
        .collect()
});
/// Table ordonnée des formes de la plage 1-963, construite une seule fois.
pub fn table() -> &'static [(String, Forme)] {
    &TABLE
}
