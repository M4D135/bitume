//! Gants de conduite : cuir, coutures et plis sont de la géométrie, dans la pose fermée du poste.
//!
//! La main gauche est modelée ; la droite est son miroir, puis chaque prise reçoit son propre réglage.
use super::Peau;
use crate::export::outils::*;
use std::collections::HashMap;

const TAU: f64 = 2. * PI;
pub(in crate::export) const O: V = [0.308, 0.513, 0.];
pub(in crate::export) const R: f64 = 0.126;
pub(super) const RT: f64 = 0.0149;

/// Axe du volant, puis haut du volant.
pub(in crate::export) fn axes() -> [V; 2] {
    let n = norme_inverse([-0.9605, 0.2783, 0.]);
    [n, [n[1], -n[0], 0.]]
}
pub(in crate::export) fn norme_inverse(a: V) -> V {
    let l = longueur(a);
    fois(a, 1. / if l == 0. { 1. } else { l })
}
fn borne(x: f64, a: f64, b: f64) -> f64 {
    max(a, min(b, x))
}
fn gauss(x: f64, m: f64, s: f64) -> f64 {
    let q = (x - m) / s;
    exp(-0.5 * (q * q))
}
fn puissance(x: f64, e: f64) -> f64 {
    signe(x) * pow(x.abs(), e)
}
pub(in crate::export) fn fondu(x: f64, a: f64, b: f64) -> f64 {
    let t = max(0., min(1., (x - a) / (b - a)));
    t * t * (3. - 2. * t)
}
/// Un pli : une lèvre arrondie et un sillon, en mètres.
fn plisser(d: f64, largeur: f64, hauteur: f64) -> f64 {
    hauteur * (gauss(d, -largeur * 0.65, largeur) - 0.62 * gauss(d, largeur * 0.70, largeur * 0.55))
}
/// Repousse un point hors du boudin, épaisseur du cuir comprise.
pub(in crate::export) fn degager(p: V, marge: f64) -> V {
    let [n, h] = axes();
    let q = sous(p, O);
    let a = cumul(q, n);
    let v = sous(q, fois(n, a));
    let l = longueur(v);
    let b = l - R;
    let d = hypot2(a, b);
    let seuil = RT + marge;
    if d >= seuil {
        return p;
    }
    let f = seuil / if d == 0. { 1e-12 } else { d };
    let vr = if l > 1e-10 {
        fois(v, (R + b * f) / l)
    } else {
        fois(h, R)
    };
    plus(O, plus(fois(n, a * f), vr))
}
const PEAU: f64 = 0.00065;

/// Hermite à pentes limitées : les profils ne gonflent pas entre les sections.
fn courbe<const N: usize>(liste: &[[f64; N]], t: f64) -> [f64; N] {
    let x = borne(t, 0., 1.) * (liste.len() - 1) as f64;
    let i = (liste.len() - 2).min(x.floor() as usize);
    let u = x - i as f64;
    std::array::from_fn(|k| {
        let v = liste[i][k];
        let p = liste[i.saturating_sub(1)][k];
        let q = liste[i + 1][k];
        let z = liste[(liste.len() - 1).min(i + 2)][k];
        let d = q - v;
        let m0 = if (v - p) * d <= 0. {
            0.
        } else {
            2. * (v - p) * d / (v - p + d)
        };
        let m1 = if d * (z - q) <= 0. {
            0.
        } else {
            2. * d * (z - q) / (d + z - q)
        };
        (2. * u * u * u - 3. * u * u + 1.) * v
            + (u * u * u - 2. * u * u + u) * m0
            + (-2. * u * u * u + 3. * u * u) * q
            + (u * u * u - u * u) * m1
    })
}
fn tete<const N: usize>(q: [f64; N]) -> V {
    [q[0], q[1], q[2]]
}
struct Repere {
    d: V,
    l: V,
}
fn repere(tangente: V, normale: V) -> Repere {
    let t = norme_inverse(tangente);
    let d = norme_inverse(sous(normale, fois(t, cumul(normale, t))));
    Repere {
        d,
        l: norme_inverse(croix(t, d)),
    }
}

/// Réglage d’une prise dans l’image de réception : dix contraintes gaussiennes et une part affine.
struct Pose {
    centres: [[f64; 2]; 10],
    poids: [[f64; 2]; 10],
    affine: [[f64; 2]; 3],
    origine: [f64; 2],
}
const POSE_G: Pose = Pose {
    centres: [
        [639.999998204, 788.318691387],
        [616.726014197, 800.005232173],
        [599.702652601, 839.998896865],
        [590.512202832, 880.000033408],
        [571.249680022, 920.001477654],
        [660.395007938, 920.000005893],
        [677.117360491, 880.000183111],
        [696.453545678, 850.000065054],
        [714.997333487, 830.000001911],
        [694.961296401, 806.52941994],
    ],
    poids: [
        [-40.385422076, -14.894187463],
        [65.318754838, 16.889401456],
        [-38.359609228, -8.644826314],
        [-0.677527083, 4.955535531],
        [4.815031455, -1.89358165],
        [-6.783182241, -0.264170903],
        [41.884480846, 0.526710362],
        [-51.554000543, 0.332221584],
        [17.531703073, -1.878447872],
        [8.209770959, 4.871345267],
    ],
    affine: [
        [1.829496879, -0.474680301],
        [13.9105013, -0.490845216],
        [4.600364115, 0.335325305],
    ],
    origine: [646.211509185, 851.48540074],
};
const POSE_D: Pose = Pose {
    centres: [
        [1030.004628903, 789.666004623],
        [1070.959825445, 809.939712647],
        [1080.297738484, 840.001956866],
        [1089.48771449, 879.999867785],
        [1108.74906708, 919.996944287],
        [1019.604990879, 920.000003409],
        [1002.882311167, 879.998463817],
        [983.545727554, 849.999311303],
        [965.002665368, 829.999993746],
        [979.000997121, 805.45458707],
    ],
    poids: [
        [74.910133163, 36.229263992],
        [-150.312071326, -45.998229052],
        [135.471493552, 36.145791314],
        [-35.9069748, -17.846939461],
        [8.207233325, 6.702964558],
        [-1.122242488, 0.685190131],
        [-21.039497627, 1.042548933],
        [2.585259538, -8.894995733],
        [20.170086958, 13.535338635],
        [-32.963420295, -21.600933317],
    ],
    affine: [
        [-9.811996591, 2.122055506],
        [-1.694440768, -1.3526046],
        [-3.90425626, -2.373717172],
    ],
    origine: [1032.953566649, 852.505684555],
};

fn contient(nom: &str, morceaux: &[&str]) -> bool {
    morceaux.iter().any(|m| nom.contains(&format!("-{m}-")))
}
/// Déplace un sommet dans l’axe du regard, puis le garde hors du boudin.
fn ajuster(point: V, gauche: bool, nom: &str) -> V {
    // Ces phalanges sont derrière le boudin : leur prise torique est déjà exacte.
    if contient(nom, &["majeur", "annulaire", "auriculaire"]) {
        return point;
    }
    let (cp, sp) = (cos(0.02245), sin(0.02245));
    let (x0, y0) = (point[0] + 0.61, point[1] - 0.779);
    let d = x0 * cp + y0 * sp;
    let x = 840. + 1314. * point[2] / d;
    let y = 470.5 - 1314. * (-x0 * sp + y0 * cp) / d;
    let f = if gauche { &POSE_G } else { &POSE_D };
    let dx = (x - f.origine[0]) / 100.;
    let dy = (y - f.origine[1]) / 100.;
    let [mut a, mut b] = [0, 1].map(|k| f.affine[0][k] + f.affine[1][k] * dx + f.affine[2][k] * dy);
    for (q, poids) in f.centres.iter().zip(&f.poids) {
        let (ex, ey) = (x - q[0], y - q[1]);
        let w = exp(-(ex * ex + ey * ey) / (2. * 48. * 48.));
        a += w * poids[0];
        b += w * poids[1];
    }
    let u = (470.5 - y - b) / 1314.;
    let z = (x + a - 840.) / 1314.;
    let rayon = [cp - u * sp, sp + u * cp, z];
    let sx = if gauche { x + a } else { 1680. - x - a };
    let sy = y + b;
    // Compression du cuir au poignet et éventail du creux du pouce : de vraies lèvres, de vrais sillons.
    let mut relief = 0.0052 * gauss(sx, 645., 17.) * gauss(sy, 820., 11.);
    for [niveau, h] in [
        [875., 0.0026],
        [887., 0.0036],
        [897., 0.0030],
        [907., 0.0012],
        [925., 0.0022],
    ] {
        let e = sx - 620.;
        relief += plisser(sy - niveau - 0.005 * (e * e), 2.85, h) * gauss(sx, 624., 40.);
    }
    relief += plisser(sx - 645. - 0.24 * (sy - 842.), 2.4, 0.0026) * gauss(sy, 858., 20.);
    // Le cuir se tend entre la base du pouce et la double couture.
    for niveau in [832., 843., 855.] {
        relief += plisser(sy - niveau + 0.28 * (sx - 652.), 2.3, 0.0018) * gauss(sx, 651., 18.);
    }
    // L’index ferme la prise par l’arrière.
    let index = contient(nom, &["index"]);
    let recul = match (index, gauche) {
        (true, true) => 0.0245,
        (true, false) => 0.031,
        _ => 0.,
    };
    let p = plus([-0.61, 0.779, 0.], fois(rayon, d - relief + recul));
    let [n, _] = axes();
    let garde = |q: V| {
        let v = sous(q, O);
        let ax = cumul(v, n);
        hypot2(ax, longueur(sous(v, fois(n, ax))) - R) - (RT + 0.0018)
    };
    if garde(p) >= 0. {
        return p;
    }
    let signe = if !index && cumul(sous(point, O), n) >= 0. {
        -1.
    } else {
        1.
    };
    let glisser = |h: f64| plus(p, fois(rayon, signe * h));
    let (mut bas, mut haut) = (0., 0.001);
    while haut < 0.08 && garde(glisser(haut)) < 0. {
        haut *= 2.;
    }
    for _ in 0..24 {
        let milieu = (bas + haut) * 0.5;
        if garde(glisser(milieu)) < 0. {
            bas = milieu;
        } else {
            haut = milieu;
        }
    }
    glisser(haut)
}

/// Pièce de gant ; `sommets` numérote les points partagés après la pose.
#[derive(Clone, Debug)]
pub struct Gant {
    pub peau: Peau,
    pub sommets: Vec<[usize; 3]>,
}
/// Écarte la normale d’un sommet des faces qu’elle ne regarderait plus.
fn detendre(mut n: V, voisins: &[V], passes: usize) -> V {
    for _ in 0..passes {
        for &nf in voisins {
            let d = cumul(n, nf);
            if d < 0.015 {
                n = norme_inverse(plus(n, fois(nf, 0.02 - d)));
            }
        }
    }
    n
}
fn poser(peaux: Vec<Peau>) -> Vec<Gant> {
    struct Sommet {
        p: V,
        n: V,
        voisins: Vec<V>,
    }
    let mut rangs: HashMap<(bool, [u64; 3]), usize> = HashMap::new();
    let mut sommets: Vec<Sommet> = Vec::new();
    let mut gants: Vec<Gant> = Vec::new();
    for peau in peaux {
        let gauche = peau.groupe == "main-g";
        let mut ids = Vec::with_capacity(peau.triangles.len());
        for t in &peau.triangles {
            let v = [t[0], t[1], t[2]].map(|p| {
                *rangs.entry((gauche, cle_exacte(p))).or_insert_with(|| {
                    sommets.push(Sommet {
                        p: ajuster(p, gauche, &peau.nom),
                        n: [0.; 3],
                        voisins: Vec::new(),
                    });
                    sommets.len() - 1
                })
            });
            let [a, b, c] = v.map(|i| sommets[i].p);
            let n = croix(sous(b, a), sous(c, a));
            for i in v {
                sommets[i].n = plus(sommets[i].n, n);
                sommets[i].voisins.push(norme_inverse(n));
            }
            ids.push(v);
        }
        gants.push(Gant { peau, sommets: ids });
    }
    for s in &mut sommets {
        s.n = detendre(norme_inverse(s.n), &s.voisins, 24);
    }
    for g in &mut gants {
        for (t, ids) in g.peau.triangles.iter_mut().zip(&g.sommets) {
            let p = ids.map(|i| sommets[i].p);
            let nf = norme_inverse(croix(sous(p[1], p[0]), sous(p[2], p[0])));
            for i in 0..3 {
                let n = sommets[ids[i]].n;
                t[i] = p[i];
                // Aux plis repliés à angle vif, séparer la normale plutôt que la retourner.
                t[i + 3] = if cumul(n, nf) > 0.001 { n } else { nf };
            }
        }
    }
    gants
}

/// Section d’un volume : centre, contour, pôle éventuel du bouchon.
struct Rang {
    c: V,
    p: Vec<V>,
    pole: Option<V>,
}
fn matiere(nom: &str) -> (f64, V) {
    match nom {
        "cuir" => (28.125, [0.34, 0.305, 0.26]),
        "noir" => (28.125, [0.014, 0.012, 0.010]),
        "rouge" => (28.125, [0.245, 0.029, 0.017]),
        "fil" => (28.125, [0.37, 0.335, 0.29]),
        "creux" => (28.125, [0.16, 0.145, 0.12]),
        _ => (29.125, [0.108, 0.085, 0.064]),
    }
}
#[derive(Default)]
struct Atelier {
    morceaux: Vec<Peau>,
}
impl Atelier {
    fn piece(&mut self, nom: String, triangles: Vec<Triangle>, mat: &str) {
        if triangles.is_empty() {
            return;
        }
        if let Some(p) = self.morceaux.iter_mut().find(|p| p.nom == nom) {
            p.triangles.extend(triangles);
            return;
        }
        let (mat, couleur) = matiere(mat);
        self.morceaux.push(Peau {
            nom,
            triangles,
            mat,
            couleur,
            groupe: "main-g".into(),
        });
    }
    /// Relie les sections ; les normales sont calculées avant la séparation des matières.
    fn mailler(&mut self, nom: &str, rangs: &[Rang], choix: impl Fn(usize, usize) -> &'static str) {
        struct Face {
            f: [usize; 3],
            g: V,
            mat: &'static str,
        }
        let n = rangs[0].p.len();
        let mut points: Vec<V> = rangs
            .iter()
            .flat_map(|r| &r.p)
            .map(|&p| degager(p, PEAU))
            .collect();
        let mut faces: Vec<Face> = Vec::new();
        let mut orientation = 0.;
        let mut face = |points: &[V], f: [usize; 3], interieur: V, mat: &'static str| {
            let [a, b, c] = f.map(|i| points[i]);
            let g = croix(sous(b, a), sous(c, a));
            orientation += cumul(g, sous(fois(plus(plus(a, b), c), 1. / 3.), interieur));
            if longueur(g) > 1e-13 {
                faces.push(Face { f, g, mat });
            }
        };
        let dernier = rangs.len() - 1;
        for i in 0..dernier {
            for j in 0..n {
                let k = (j + 1) % n;
                let (a, b, c, d) = (i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j);
                let dedans = fois(plus(rangs[i].c, rangs[i + 1].c), 0.5);
                let mat = choix(i, j);
                face(&points, [a, b, c], dedans, mat);
                face(&points, [a, c, d], dedans, mat);
            }
        }
        for (i, voisin) in [(0, 1), (dernier, dernier - 1)] {
            let pole = points.len();
            points.push(degager(rangs[i].pole.unwrap_or(rangs[i].c), PEAU));
            for j in 0..n {
                let k = (j + 1) % n;
                let (a, b) = if i == 0 { (k, j) } else { (j, k) };
                let mat = choix(i.saturating_sub(1), j);
                face(&points, [pole, i * n + a, i * n + b], rangs[voisin].c, mat);
            }
        }
        // Le même enroulement partout : orienter chaque creux à part retournerait des plis.
        if orientation < 0. {
            for f in &mut faces {
                f.f.swap(1, 2);
                f.g = fois(f.g, -1.);
            }
        }
        let mut soudure = HashMap::new();
        let id: Vec<usize> = points
            .iter()
            .enumerate()
            .map(|(i, p)| *soudure.entry(p.map(|v| fixe(v, 10))).or_insert(i))
            .collect();
        let mut normales = vec![[0.; 3]; points.len()];
        let mut voisins = vec![Vec::new(); points.len()];
        for f in &mut faces {
            f.f = f.f.map(|i| id[i]);
            for i in f.f {
                normales[i] = plus(normales[i], f.g);
                voisins[i].push(norme_inverse(f.g));
            }
        }
        for (n, voisins) in normales.iter_mut().zip(&voisins) {
            *n = detendre(norme_inverse(*n), voisins, 12);
        }
        let mut lots: Vec<(&str, Vec<Triangle>)> = Vec::new();
        for Face { f, mat, .. } in &faces {
            let k = lots.iter().position(|l| l.0 == *mat).unwrap_or_else(|| {
                lots.push((mat, Vec::new()));
                lots.len() - 1
            });
            let [a, b, c] = f.map(|i| points[i]);
            if longueur(croix(sous(b, a), sous(c, a))) > 1e-13 {
                let [na, nb, nc] = f.map(|i| normales[i]);
                lots[k].1.push([a, b, c, na, nb, nc]);
            }
        }
        for (mat, triangles) in lots {
            self.piece(format!("{nom}-{mat}"), triangles, mat);
        }
    }
    fn tube(&mut self, nom: &str, points: &[V], rayon: f64, mat: &'static str, cotes: usize) {
        let mut precedent: Option<V> = None;
        let fin = points.len() - 1;
        let rangs: Vec<Rang> = (0..=fin)
            .map(|i| {
                let c = points[i];
                let t = norme_inverse(sous(points[fin.min(i + 1)], points[i.saturating_sub(1)]));
                let d = match precedent {
                    Some(d) => norme_inverse(sous(d, fois(t, cumul(d, t)))),
                    None => repere(t, axes()[0]).d,
                };
                let l = norme_inverse(croix(t, d));
                precedent = Some(d);
                let p = (0..cotes)
                    .map(|j| {
                        let a = j as f64 * TAU / cotes as f64;
                        plus(c, plus(fois(d, rayon * cos(a)), fois(l, rayon * sin(a))))
                    })
                    .collect();
                Rang { c, p, pole: None }
            })
            .collect();
        self.mailler(nom, &rangs, |_, _| mat);
    }
    /// Points de couture indépendants, légèrement bombés au-dessus du cuir.
    fn piquer(&mut self, nom: &str, nombre: usize, chemin: impl Fn(f64) -> V) {
        let n = nombre as f64;
        for i in 0..nombre {
            let t = (i as f64 + 0.5) / n;
            let vitesse = longueur(sous(chemin(t + 0.002), chemin(t - 0.002))) / 0.004;
            let dt = min(0.28 / n, 0.00080 / if vitesse == 0. { 1. } else { vitesse });
            self.tube(nom, &[chemin(t - dt), chemin(t + dt)], 0.00033, "fil", 3);
        }
    }
}
fn suivre(n: usize, chemin: impl Fn(f64) -> V) -> Vec<V> {
    (0..=n).map(|i| chemin(i as f64 / n as f64)).collect()
}

/// Sections dorsales : centre de surface, largeur et épaisseur.
const DOS: [[f64; 5]; 6] = [
    [0.180, 0.49054, -0.14580, 0.0295, 0.0168],
    [0.205, 0.50766, -0.14490, 0.0285, 0.0168],
    [0.230, 0.52264, -0.14427, 0.0275, 0.0160],
    [0.267, 0.54098, -0.13595, 0.0280, 0.0122],
    [0.293, 0.55904, -0.14076, 0.0230, 0.0105],
    [0.300, 0.5700, -0.1370, 0.0170, 0.0095],
];
struct Point {
    p: V,
    c: V,
    d: V,
    w: V,
}
/// L’ourlet et la tension de la peau suivent la même courbe.
fn bordure(t: f64) -> f64 {
    2.35 - 0.8 * t - 0.25 * gauss(t, 0.62, 0.15) + 0.15 * gauss(t, 0.4, 0.10)
}
fn surface(t: f64, a: f64, surepaisseur: f64, detail: bool) -> Point {
    let q = courbe(&DOS, t);
    let tangente = sous(
        tete(courbe(&DOS, min(1., t + 0.002))),
        tete(courbe(&DOS, max(0., t - 0.002))),
    );
    let axe = norme_inverse(tangente);
    let w = norme_inverse(sous([0., 0., -1.], fois(axe, cumul([0., 0., -1.], axe))));
    let d = norme_inverse(croix(axe, w));
    let (ca, sa) = (cos(a), sin(a));
    let front = max(0., sa);
    let pli = (0.00065 * cos(t * 43. + 2.7 * ca) * gauss(t, 0.37, 0.17)
        + 0.00035 * cos(t * 39. - 4. * ca) * gauss(t, 0.66, 0.13))
        * front
        * front;
    let tendon = 0.00115 * (gauss(ca, -0.27, 0.13) + gauss(ca, 0.32, 0.13)) * sin(t * PI) * front
        + 0.0033 * gauss(ca, -0.55, 0.25) * gauss(t, 0.66, 0.20) * front;
    let hors_bande = if t < 0.325 {
        1. - fondu(t, 0.285, 0.325)
    } else {
        fondu(t, 0.425, 0.447)
    };
    let hors_renfort = 1. - fondu(t, 0.51, 0.55) * (1. - fondu(a, 1.10, 1.32));
    let mut relief = 0.;
    if detail {
        // Trois plis obliques comprimés au poignet, puis éventail vers le pouce.
        for [centre, hauteur] in [[0.465, 0.0028], [0.520, 0.0025], [0.580, 0.0019]] {
            relief += plisser(t - centre - 0.055 * ca, 0.017, hauteur);
        }
        for centre in [0.68, 0.79] {
            relief +=
                plisser(t - centre + 0.13 * (a - 1.85), 0.022, 0.00125) * gauss(a, 2.13, 0.46);
        }
        relief += plisser(t - 0.22 + 0.045 * ca, 0.024, 0.00105);
        relief += plisser(t - 0.105 - 0.053 * ca, 0.028, 0.00145) * (1. - 0.70 * ca * ca);
        // La couture pince le dos en deux lèvres.
        let ecart = a - bordure(t);
        let surpiqure = 0.0012 * gauss(ecart, 0., 0.115) - 0.00078 * gauss(ecart.abs(), 0.20, 0.10);
        let pince = plisser(t - 0.325 + 0.043 * ca, 0.026, 0.0026)
            + plisser(t - 0.44 + 0.036 * ca, 0.022, 0.0017)
            + plisser(t - 0.65 - 0.11 * ca, 0.025, 0.0025) * gauss(a, 1.42, 0.52)
            + plisser(t - 0.805 + 0.13 * ca, 0.038, 0.0022) * gauss(a, 1.52, 0.5);
        relief = (borne(relief, -0.0015, 0.0028) * hors_bande + pince + surpiqure)
            * front
            * front
            * hors_renfort;
    }
    // L’extrémité du dos se recourbe derrière la tête de l’index, en s’amincissant.
    let coude = borne((t - 0.91) / 0.09, 0., 1.);
    let coude = coude * coude;
    let section = 1. - 0.70 * coude;
    let c = plus(
        sous(tete(q), fois(d, q[4])),
        fois([0.007, 0.003, -0.002], coude),
    );
    let travers = plus(
        fois(w, q[3] * puissance(ca, 0.90)),
        fois(
            d,
            (q[4] + surepaisseur) * puissance(sa, 0.84) + pli + tendon + relief,
        ),
    );
    Point {
        p: degager(plus(c, fois(travers, section)), PEAU),
        c,
        d,
        w,
    }
}
const COTES: usize = 32;
fn tour(cotes: usize, f: impl Fn(f64) -> V) -> Vec<V> {
    (0..cotes)
        .map(|j| f(j as f64 * TAU / cotes as f64))
        .collect()
}
fn milieu(j: usize, cotes: usize) -> f64 {
    (j as f64 + 0.5) * TAU / cotes as f64
}
fn dos(at: &mut Atelier) -> Rang {
    let mut ts: Vec<f64> = (0..15).map(|i| 0.35 * f64::from(i) / 14.).collect();
    ts.extend([0.375, 0.4, 0.425]);
    ts.extend((1..=25).map(|i| 0.425 + 0.195 * f64::from(i) / 25.));
    ts.extend((1..=16).map(|i| 0.62 + 0.38 * f64::from(i) / 16.));
    let mut rangs: Vec<Rang> = ts
        .iter()
        .map(|&t| Rang {
            c: surface(t, PI / 2., 0., true).c,
            p: tour(COTES, |a| surface(t, a, 0., true).p),
            pole: None,
        })
        .collect();
    at.mailler("dos", &rangs, |i, j| {
        let t = (ts[i] + ts[i + 1]) * 0.5;
        if (0.35..=0.425).contains(&t) {
            "rouge"
        } else if sin(milieu(j, COTES)) < -0.12 {
            "noir"
        } else {
            "cuir"
        }
    });
    rangs.swap_remove(0)
}

/// Doigt fermé autour du boudin : trois segments et une pulpe aplatie.
struct Doigt {
    v: V,
    l: V,
    largeur: f64,
    recul: f64,
}
impl Doigt {
    /// Point de peau, centre de la section et pôle du bout.
    fn surface(&self, t: f64, a: f64) -> [V; 3] {
        let [n, _] = axes();
        let theta = 0.43 + 3.00 * t;
        let d = plus(fois(n, cos(theta)), fois(self.v, sin(theta)));
        let renfle = 1. + 0.085 * gauss(t, 0.31, 0.06) + 0.075 * gauss(t, 0.67, 0.06);
        let rayon = self.largeur * (1. - 0.18 * t);
        let bout = if t > 0.90 {
            let q = (t - 0.90) / 0.11;
            max(0.04, 1. - q * q).sqrt()
        } else {
            1.
        };
        let ecart = RT + rayon * 0.80 + 0.0015 + self.recul;
        let c = plus(O, plus(fois(self.v, R), fois(d, ecart)));
        let (ca, sa) = (cos(a), sin(a));
        let pli = (plisser(t - 0.30 - 0.018 * sa, 0.030, 0.00115)
            + plisser(t - 0.65 + 0.012 * sa, 0.027, 0.00105)
            + plisser(t - 0.84, 0.026, 0.00065))
            * max(0., ca);
        // Un espace réel entre les doigts après la jointure.
        let separation = 1. - 0.16 * fondu(t, 0.14, 0.27);
        let dessus = (rayon * if ca < 0. { 0.77 } else { 0.96 } * renfle + pli) * ca * bout;
        let point = plus(
            c,
            plus(
                fois(d, dessus),
                fois(self.l, rayon * sa * bout * separation),
            ),
        );
        let avant = plus(fois(n, -sin(theta)), fois(self.v, cos(theta)));
        [degager(point, PEAU), c, plus(c, fois(avant, rayon * 0.30))]
    }
}
fn doigts(at: &mut Atelier) {
    const PAS: usize = 22;
    const TOUR: usize = 14;
    let [_, h] = axes();
    for (nom, angle, largeur) in [
        ("index", 22.0, 0.0086),
        ("majeur", 15.0, 0.0090),
        ("annulaire", 5.0, 0.0085),
        ("auriculaire", -4.5, 0.0074),
    ] {
        let phi = angle * PI / 180.;
        let doigt = Doigt {
            v: plus(fois(h, sin(phi)), [0., 0., -cos(phi)]),
            l: plus(fois(h, cos(phi)), [0., 0., sin(phi)]),
            largeur,
            recul: if nom == "index" { 0.0017 } else { 0. },
        };
        let rangs: Vec<Rang> = (0..=PAS)
            .map(|i| {
                let t = i as f64 / PAS as f64;
                let [_, c, fin] = doigt.surface(t, 0.);
                Rang {
                    c,
                    p: tour(TOUR, |a| doigt.surface(t, a)[0]),
                    pole: (i == PAS).then_some(fin),
                }
            })
            .collect();
        at.mailler(nom, &rangs, |i, j| {
            let ca = cos(milieu(j, TOUR));
            if i as f64 / PAS as f64 > 0.63 || ca < 0.05 {
                "noir"
            } else if ca < 0.43 {
                "creux"
            } else {
                "cuir"
            }
        });
        for (rang, decalage) in [("a", -0.075), ("b", 0.075)] {
            let chemin = |t: f64| {
                let [p, c, _] = doigt.surface(0.04 + 0.88 * t, 0.98 + decalage);
                plus(p, fois(norme_inverse(sous(p, c)), 0.0004))
            };
            at.tube(
                &format!("{nom}-couture-{rang}"),
                &suivre(11, chemin),
                0.00022,
                "creux",
                4,
            );
            at.piquer(&format!("{nom}-points-{rang}"), 8, chemin);
        }
    }
}

/// Pouce opposé : base large, articulation amincie, bout posé sur la branche.
const POUCE: [[f64; 4]; 5] = [
    [0.253, 0.53086, -0.12440, 0.0146],
    [0.268, 0.54525, -0.11665, 0.0150],
    [0.281, 0.55450, -0.10530, 0.0126],
    [0.292, 0.56056, -0.09475, 0.0100],
    [0.297, 0.55943, -0.08374, 0.00025],
];
/// Point de peau, centre et dos de la section.
fn point_pouce(t: f64, a: f64) -> [V; 3] {
    let q = courbe(&POUCE, t);
    let avant = courbe(&POUCE, max(0., t - 0.002));
    let apres = courbe(&POUCE, min(1., t + 0.002));
    let Repere { d, l } = repere(sous(tete(apres), tete(avant)), axes()[0]);
    let rayon = if t > 0.75 {
        let u = (t - 0.75) / 0.25;
        0.0100 * max(0.000025, 1. - u * u).sqrt()
    } else {
        q[3]
    };
    let (ca, sa) = (cos(a), sin(a));
    let aplati = 1. - 0.38 * fondu(t, 0.38, 0.76);
    let articulation = 1. + 0.09 * gauss(t, 0.52, 0.06) - 0.045 * gauss(t, 0.63, 0.035);
    let h = rayon * 0.52 * aplati;
    let c = sous(tete(q), fois(d, h));
    let angle = atan2(sa, ca);
    let pli = (plisser(t - 0.23 + 0.19 * sa, 0.032, 0.0022) * gauss(angle, 0.38, 0.48)
        + plisser(t - 0.39 + 0.14 * sa, 0.024, 0.00155) * gauss(angle, 0.55, 0.42)
        + plisser(t - 0.61 - 0.05 * sa, 0.022, 0.00145) * gauss(angle, -0.18, 0.65))
        * max(0., ca)
        * fondu(t, 0., 0.06)
        * (1. - fondu(t, 0.83, 0.97));
    let travers = plus(
        fois(d, h * puissance(ca, 0.78) + pli),
        fois(l, rayon * articulation * puissance(sa, 0.91)),
    );
    [degager(plus(c, travers), PEAU), c, d]
}
fn pouce(at: &mut Atelier) {
    const N: usize = 36;
    const TOUR: usize = 20;
    let rangs: Vec<Rang> = (0..=N)
        .map(|i| {
            let t = i as f64 / N as f64;
            Rang {
                c: point_pouce(t, 0.)[1],
                p: tour(TOUR, |a| point_pouce(t, a)[0]),
                pole: (i == N).then(|| tete(courbe(&POUCE, t))),
            }
        })
        .collect();
    at.mailler("pouce", &rangs, |_, j| {
        if cos(milieu(j, TOUR)) < -0.22 {
            "noir"
        } else {
            "cuir"
        }
    });
    for (rang, decalage) in [("a", -0.065), ("b", 0.065)] {
        let chemin = |t: f64| {
            let [p, c, _] = point_pouce(0.05 + 0.88 * t, 1.10 + decalage);
            plus(p, fois(norme_inverse(sous(p, c)), 0.00045))
        };
        at.tube(
            &format!("couture-pouce-{rang}"),
            &suivre(23, chemin),
            0.00026,
            "creux",
            4,
        );
        at.piquer(&format!("points-pouce-{rang}"), 13, chemin);
    }
    // Un ourlet transversal discret accompagne le bout.
    for (rang, signe) in [("a", -1.), ("b", 1.)] {
        let chemin = |u: f64| {
            let [p, _, d] = point_pouce(0.86 + signe * 0.012, -1.15 + 2.3 * u);
            plus(p, fois(d, 0.00030))
        };
        at.tube(
            &format!("couture-bout-pouce-{rang}"),
            &suivre(12, chemin),
            0.00016,
            "fil",
            3,
        );
    }
}
/// Renfort noir bordé de rouge, sur le bord externe du dos.
fn empiecement(at: &mut Atelier) {
    const NL: usize = 17;
    const NW: usize = 6;
    let points: Vec<[V; NW + 1]> = (0..=NL)
        .map(|i| {
            let i = i as f64;
            let nl = NL as f64;
            let t = 0.59 + 0.335 * i / nl;
            let milieu = 0.71 - 0.16 * sin(i / nl * PI);
            let largeur = 0.31 * sin(0.32 + 0.68 * i / nl * PI);
            std::array::from_fn(|j| {
                let a = milieu + (j as f64 / NW as f64 - 0.5) * 2. * largeur;
                let s = surface(t, a, 0., false);
                let n = norme_inverse(plus(fois(s.w, cos(a)), fois(s.d, sin(a))));
                degager(plus(s.p, fois(n, 0.00075)), PEAU)
            })
        })
        .collect();
    let mut normales = vec![[[0.; 3]; NW + 1]; NL + 1];
    let mut faces = Vec::new();
    for i in 0..NL {
        let dehors = surface(0.59 + 0.335 * (i as f64 + 0.5) / NL as f64, 0.6, 0., false).w;
        for j in 0..NW {
            let bord = i == 0 || i == NL - 1 || j == 0 || j == NW - 1;
            for mut ids in [
                [[i, j], [i + 1, j], [i + 1, j + 1]],
                [[i, j], [i + 1, j + 1], [i, j + 1]],
            ] {
                let p = ids.map(|[x, y]| points[x][y]);
                let mut n = croix(sous(p[1], p[0]), sous(p[2], p[0]));
                if cumul(n, dehors) < 0. {
                    ids.swap(1, 2);
                    n = fois(n, -1.);
                }
                for [x, y] in ids {
                    normales[x][y] = plus(normales[x][y], n);
                }
                faces.push((ids, bord));
            }
        }
    }
    for (mat, bande) in [("rouge", true), ("noir", false)] {
        let lot = faces
            .iter()
            .filter(|f| f.1 == bande)
            .map(|(ids, _)| {
                let [a, b, c] = ids.map(|[x, y]| points[x][y]);
                let [na, nb, nc] = ids.map(|[x, y]| norme_inverse(normales[x][y]));
                [a, b, c, na, nb, nc]
            })
            .collect();
        at.piece(format!("empiecement-{mat}"), lot, mat);
    }
}
/// Manchette dans le prolongement du dos ; le cuir se retourne autour de la toile. Rend le centre du revers.
fn manchette(at: &mut Atelier, dos: Rang) -> V {
    let s0 = surface(0., PI / 2., 0., true);
    let axe = norme_inverse(sous(tete(DOS[0]), tete(DOS[1])));
    let mut rangs = vec![dos];
    // Distance au gant, demi-largeur et épaisseur.
    for [x, w, h] in [
        [0.002, 0.0298, 0.0174],
        [0.006, 0.0302, 0.0182],
        [0.011, 0.0308, 0.0200],
        [0.015, 0.0309, 0.0218],
        [0.019, 0.0310, 0.0236],
        [0.022, 0.0311, 0.0246],
        [0.024, 0.0321, 0.0263],
        [0.026, 0.0320, 0.0265],
        [0.0275, 0.0312, 0.0258],
        [0.0277, 0.0298, 0.0243],
        [0.025, 0.0280, 0.0234],
    ] {
        let c = plus(s0.c, fois(axe, x));
        let p = tour(COTES, |a| {
            let t = x / 0.0277;
            let plis = (0.00065 * sin(5. * a + 3. * t) + 0.00045 * cos(8. * a - t)) * sin(PI * t);
            let travers = plus(
                fois(s0.w, (w + plis) * puissance(cos(a), 0.90)),
                fois(s0.d, (h + plis) * puissance(sin(a), 0.84)),
            );
            plus(c, travers)
        });
        rangs.push(Rang { c, p, pole: None });
    }
    at.mailler("manche", &rangs, |i, _| match i {
        9 => "creux",
        0..9 => "cuir",
        _ => "manche",
    });
    // Double piqûre côté pouce, prolongée jusqu’à la lèvre du revers.
    for (rang, decalage) in [("a", -0.029), ("b", 0.029)] {
        let chemin = |u: f64| {
            let t = 0.96 * u;
            surface(t, bordure(t) + decalage, 0.00085, true).p
        };
        let indice = (2.35 + decalage) * COTES as f64 / TAU;
        let i = indice.floor() as usize;
        let mut points: Vec<V> = rangs[1..8]
            .iter()
            .rev()
            .map(|Rang { p, .. }| {
                let bord = plus(p[i], fois(sous(p[i + 1], p[i]), indice - i as f64));
                plus(bord, fois(s0.d, 0.00066))
            })
            .collect();
        points.extend(suivre(28, chemin));
        at.tube(&format!("couture-dos-{rang}"), &points, 0.00032, "creux", 4);
        at.piquer(&format!("points-dos-{rang}"), 28, chemin);
    }
    for (nom, t) in [("ourlet-350", 0.350), ("ourlet-425", 0.425)] {
        let points: Vec<V> = (0..=24)
            .map(|i| surface(t, 0.10 + (PI - 0.20) * f64::from(i) / 24., 0.00045, true).p)
            .collect();
        at.tube(nom, &points, 0.00035, "creux", 4);
    }
    rangs[rangs.len() - 1].c
}

/// Les deux gants posés et l’ancrage de chaque avant-bras, gauche puis droit.
pub fn creer() -> (Vec<Gant>, [V; 2]) {
    let mut at = Atelier::default();
    let rang = dos(&mut at);
    doigts(&mut at);
    pouce(&mut at);
    empiecement(&mut at);
    let c = manchette(&mut at, rang);
    let mut peaux = Vec::new();
    for m in at.morceaux {
        let miroir = |v: V| [v[0], v[1], -v[2]];
        let droite = Peau {
            nom: format!("gant-d-{}", m.nom),
            triangles: m
                .triangles
                .iter()
                .map(|t| {
                    let q = t.map(miroir);
                    [q[0], q[2], q[1], q[3], q[5], q[4]]
                })
                .collect(),
            groupe: "main-d".into(),
            ..m
        };
        peaux.push(Peau {
            nom: format!("gant-g-{}", m.nom),
            ..m
        });
        peaux.push(droite);
    }
    let poignets = [
        ajuster(c, true, "gant-g-manche-manche"),
        ajuster([c[0], c[1], -c[2]], false, "gant-d-manche-manche"),
    ];
    (poser(peaux), poignets)
}
