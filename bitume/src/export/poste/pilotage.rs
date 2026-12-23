//! Assemblage du poste de pilotage : pièces regroupées par matière, posées au repos, et bras du pilote.
use super::{Peau, cadrans, coque, cuve, gants::Gant, retroviseurs, volant};
use crate::export::outils::*;

const CENTRE_VOLANT: V = [0.308, 0.513, 0.];
const AXE_VOLANT: V = [-0.9605, 0.2783, 0.];
const COURSE_VOLANT: f64 = 1.6;

/// Teintes de la livrée du joueur, en sRVB.
pub struct Livree {
    pub couleur: V,
    pub seconde: V,
}

/// Facteurs relevés à l’écran : métal, cuirs clairs et plancher des noirs.
struct Reglage {
    metal: f64,
    clair: V,
    noir: Option<V>,
}
fn reglage(nom: &str) -> Reglage {
    let (metal, clair, noir) = match nom {
        "coque" => (0.71, [1.; 3], Some([0.041, 0.032, 0.027])),
        "cuve" => (0.5, [1.; 3], Some([0.114, 0.087, 0.069])),
        "cadrans" => (1.3, [1.; 3], Some([0.245, 0.213, 0.182])),
        "volant" => (0.64, [1.; 3], Some([0.12, 0.09, 0.07])),
        "gants" => (1., [1.94, 1.53, 1.32], Some([0.020, 0.016, 0.013])),
        _ => (0.62, [1.; 3], None),
    };
    Reglage { metal, clair, noir }
}
/// Pièces cachées par le capot ou dans l’ombre.
const ABSENTES: [&str; 7] = [
    "amortisseur",
    "combine",
    "ressort",
    "disque",
    "etrier",
    "vis-bol",
    "grains-usure",
];
/// Tout ce qui partage groupe, matière et couleur ne fait qu’un objet.
struct Lot {
    nom: String,
    mat: f64,
    couleur: V,
    seconde: bool,
    groupe: String,
    triangles: Vec<Triangle>,
}
fn contient(nom: &str, mots: &[&str]) -> bool {
    mots.iter().any(|m| nom.contains(m))
}
fn regrouper(nom: &str, peaux: impl Iterator<Item = Peau>) -> Vec<Lot> {
    let r = reglage(nom);
    let instrument = nom == "cadrans";
    let mut lots: Vec<(String, Lot)> = Vec::new();
    for p in peaux {
        if p.triangles.is_empty() || contient(&p.nom, &ABSENTES) {
            continue;
        }
        let metal = (1. ..2.).contains(&p.mat);
        let noir = p.couleur[0] < 0.05;
        let bandage = nom == "volant" && p.mat == 28.;
        let bord = nom == "volant" && p.mat == 1.25;
        let lunette = instrument && p.nom.ends_with("-lunette");
        let vis = instrument && p.nom.ends_with("-tete");
        let cadran = instrument && matches!(&*p.nom, "tours-fond" | "eau-fond" | "huile-fond");
        let tablier = instrument && p.nom.starts_with("planche-grain");
        let couleur = [0, 1, 2].map(|k| {
            let v = p.couleur[k];
            if bandage {
                // Les trois degrés de patine du volant restent distincts.
                v * [2.25, 2.02, 1.86][k]
            } else if bord {
                v * 1.24
            } else if lunette {
                v * if p.nom == "tours-lunette" { 2.15 } else { 0.96 }
            } else if instrument && noir && !cadran {
                if tablier {
                    [0.34, 0.27, 0.21][k]
                } else {
                    [0.078, 0.060, 0.046][k]
                }
            } else if p.nom == "cuve-nervures" {
                v * 1.82
            } else if let (true, Some(plancher)) = (noir, r.noir) {
                max(v, plancher[k])
            } else {
                v * if metal { r.metal } else { r.clair[k] }
            }
        });
        let cuir = matches!(nom, "gants" | "volant") && (p.mat == 28.125 || p.mat == 28.);
        let poli =
            lunette || bord || nom == "retroviseurs" && contient(&p.nom, &["-jonc-", "-collier-"]);
        let moyeu = nom == "volant" && p.nom.ends_with("-bouchon");
        let brosse = vis
            || nom == "volant" && metal
            || nom == "coque" && contient(&p.nom, &["rivets", "vis-creuses"]);
        // Mat diffus à l’abri des glaces.
        let mat_instrument = instrument && !tablier && (p.mat == 7. || p.mat == 7.375);
        let mat = if p.nom == "coque-retour-laque" {
            17.25
        } else if cadran {
            18.0625
        } else if mat_instrument {
            18.
        } else if moyeu {
            1.4375
        } else if poli {
            17.375
        } else if brosse {
            1.375
        } else if cuir {
            28.25
        } else if nom == "cuve" && p.mat == 16. {
            18.125
        } else if p.mat == 16. && !instrument {
            17.125
        } else {
            p.mat
        };
        let lumineux = instrument
            && (contient(&p.nom, &["graduations", "chiffres", "zone-rouge"])
                || p.nom.ends_with("aiguille"));
        let seconde = nom == "coque"
            && (p.nom.starts_with("coque-bande-") || p.nom.starts_with("coque-patine-"));
        let cle = format!(
            "{}|{}|{mat}|{}|{lumineux}",
            p.groupe,
            if cadran { &*p.nom } else { "" },
            couleur.map(|v| fixe(v, 3)).join(",")
        );
        let rang = lots.iter().position(|l| l.0 == cle).unwrap_or_else(|| {
            let lot = Lot {
                nom: format!("poste-{nom}-{}", lots.len()),
                mat,
                couleur,
                seconde,
                groupe: p.groupe.clone(),
                triangles: Vec::new(),
            };
            lots.push((cle, lot));
            lots.len() - 1
        });
        lots[rang].1.triangles.extend(p.triangles);
    }
    lots.into_iter().map(|l| l.1).collect()
}

/// Peinture de la livrée : la conversion garde le gain propre à chaque pièce.
fn peindre(l: &Lot, livree: &Livree) -> V {
    let [r, v, b] = l.couleur;
    let laque = (16. ..18.).contains(&l.mat);
    let vive = laque && r > 0.3 && v < 0.12 && b < 0.12;
    let seconde = l.seconde || !vive && laque && r > 0.5 && v > 0.5 && b > 0.4;
    let c = if seconde {
        livree.seconde
    } else if vive {
        livree.couleur
    } else {
        return l.couleur;
    };
    // Une livrée toute noire garde un maximum de 1.
    let m = max(max(c[0], c[1]), c[2]);
    let m = if m == 0. { 1. } else { m };
    let gain = if l.mat == 17.25 {
        0.46
    } else if seconde && l.nom.starts_with("poste-coque-") {
        0.91 * r / 0.42
    } else {
        0.76
    };
    let echelle = gain * m / lineaire(m);
    c.map(|v| echelle * lineaire(v))
}

// ------------------------------------------------------------------ manches
const HAUT: f64 = 0.40;
const AVANT: f64 = 0.365;
const EPAULE: V = [-0.445, 0.49, 0.24];
/// Anneau d’une manche : abscisse, rayon et teinte.
type Anneau = (f64, f64, &'static str);
fn gauss(t: f64) -> f64 {
    exp(-t * t)
}
fn lisse(u: f64) -> f64 {
    let u = u.clamp(0., 1.);
    u * u * (3. - 2. * u)
}
/// Centre, pente, largeur et épaisseur des plis de l’avant-bras.
const PLIS: [[f64; 4]; 11] = [
    [0.058, 0.019, 0.016, 0.0042],
    [0.102, -0.017, 0.014, 0.0042],
    [0.141, 0.028, 0.011, 0.0036],
    [0.168, 0.021, 0.017, 0.0048],
    [0.195, -0.024, 0.011, 0.0039],
    [0.222, -0.013, 0.009, 0.0038],
    [0.240, 0.021, 0.008, 0.0029],
    [0.258, 0.014, 0.009, 0.0030],
    [0.288, -0.009, 0.008, 0.0032],
    [0.309, -0.005, 0.006, 0.0035],
    [0.326, 0.004, 0.0046, 0.0021],
];
const PIQURE: f64 = 0.5 * PI;
fn point_manche(x: f64, r: f64, a: f64, avant: bool, signe: f64) -> V {
    let u = x / if avant { AVANT } else { HAUT };
    let t = lisse(u * 10.) * (1. - lisse((u - 0.88) * 9.));
    let angle = a + signe * (0.34 - 0.65 * u + 0.08 * sin(8. * u));
    let (y, z) = (cos(angle), sin(angle));
    // Ventre du muscle sur le bord externe.
    let ventre = t * gauss((u - 0.34) / 0.32);
    let mut relief = ventre * (0.0037 * signe * y + 0.0013 * cos(angle * 3. - signe * 4. * u));
    if avant && t > 0. {
        // Chaque repli a une lèvre et un creux décalés.
        for [centre, pente, largeur, epaisseur] in PLIS {
            let d = (x - centre - pente * signe * y - 0.003 * sin(3. * a + centre * 29.)) / largeur;
            relief += t
                * epaisseur
                * (0.70 + 0.30 * cos(a + centre * 58.))
                * (gauss(d + 0.55) - 0.70 * gauss((d - 0.55) * 1.4));
        }
        relief += t * (0.0011 * cos(5. * angle + 7. * u) + 0.0007 * cos(9. * angle - 12. * u));
        relief += t
            * (0.0011 * gauss(((a - PIQURE).abs() - 0.036) / 0.028)
                - 0.0006 * gauss((a - PIQURE) / 0.018));
    }
    [
        x,
        (r * (1. + t * 0.043) + relief) * y,
        (r * (1. - t * 0.048) + relief) * z,
    ]
}
/// Manche balayée le long de x, séparée par teinte.
fn manche(profil: &[Anneau], avant: bool, gauche: bool) -> Vec<(&'static str, Vec<Triangle>)> {
    let pas = if avant { 32 } else { 20 };
    let mut angles: Vec<f64> = (0..pas)
        .map(|i| f64::from(i) * 2. * PI / f64::from(pas))
        .collect();
    if avant {
        let serres = [-0.085, -0.062, -0.038, -0.012, 0.012, 0.038, 0.062, 0.085];
        angles.extend(serres.map(|d| PIQURE + d));
    }
    angles.sort_by(f64::total_cmp);
    let cotes = angles.len();
    let mut lignes: Vec<Anneau> = Vec::new();
    for w in profil.windows(2) {
        let ((x0, r0, teinte), (x1, r1, _)) = (w[0], w[1]);
        let maille = match (avant, x1 > 0.210) {
            (false, _) => 0.018,
            (true, true) => 0.0031,
            (true, false) => 0.0065,
        };
        let n = max(1., ((x1 - x0) / maille).ceil());
        lignes.extend((0..n as u32).map(|i| {
            let i = f64::from(i);
            (x0 + (x1 - x0) * i / n, r0 + (r1 - r0) * i / n, teinte)
        }));
    }
    lignes.extend(profil.last());
    let signe = if gauche { 1. } else { -1. };
    let anneaux: Vec<Vec<V>> = lignes
        .iter()
        .map(|&(x, r, _)| {
            let point = |&a| point_manche(x, r, a, avant, signe);
            angles.iter().map(point).collect()
        })
        .collect();
    let dernier = anneaux.len() - 1;
    let normale = |k: usize, i: usize| {
        if k == 0 || k == dernier {
            return [if k == 0 { -1. } else { 1. }, 0., 0.];
        }
        let d = sous(
            anneaux[k][(i + 1) % cotes],
            anneaux[k][(i + cotes - 1) % cotes],
        );
        let e = sous(anneaux[k + 1][i], anneaux[k - 1][i]);
        norme([d[1] * e[2] - d[2] * e[1], d[2] * e[0], -d[1] * e[0]])
    };
    let normales: Vec<Vec<V>> = (0..=dernier)
        .map(|k| (0..cotes).map(|i| normale(k, i)).collect())
        .collect();
    let mut lots: Vec<(&'static str, Vec<Triangle>)> = Vec::new();
    for k in 0..dernier {
        let (x, _, fond) = lignes[k];
        let (p, q, u, v) = (&anneaux[k], &anneaux[k + 1], &normales[k], &normales[k + 1]);
        let courant = avant && x > 0.03 && x < AVANT - 0.022;
        for i in 0..cotes {
            let j = (i + 1) % cotes;
            let couture = (angles[i] - PIQURE).abs() < 0.02 && (angles[j] - PIQURE).abs() < 0.02;
            // Deux rangs de fil écru bordent la gorge.
            let ecart = ((angles[i] + angles[j]) * 0.5 - PIQURE).abs();
            let teinte = if courant && couture {
                "couture"
            } else if courant && ecart > 0.04 && ecart < 0.06 && k % 2 == 0 {
                "fil"
            } else {
                fond
            };
            let rang = lots.iter().position(|l| l.0 == teinte).unwrap_or_else(|| {
                lots.push((teinte, Vec::new()));
                lots.len() - 1
            });
            let t = &mut lots[rang].1;
            if lignes[k].1 > 1e-5 {
                t.push([p[i], p[j], q[j], u[i], u[j], v[j]]);
            }
            if lignes[k + 1].1 > 1e-5 {
                t.push([p[i], q[j], q[i], u[i], v[j], v[i]]);
            }
        }
    }
    lots
}
fn calotte(x: f64, r: f64, sens: f64, teinte: &'static str) -> [Anneau; 5] {
    [0., 0.35, 0.65, 0.87, 1.].map(|u| {
        (
            x + sens * r * 0.9 * u,
            r * max(0., 1. - u * u).sqrt(),
            teinte,
        )
    })
}
/// Bras puis avant-bras d’un côté.
fn manches(gauche: bool) -> Vec<Lot> {
    const L: f64 = AVANT;
    let toile = |points: &[[f64; 2]]| -> Vec<Anneau> {
        points.iter().map(|p| (p[0], p[1], "toile")).collect()
    };
    let mut bras: Vec<Anneau> = calotte(0., 0.066, -1., "toile").into_iter().rev().collect();
    bras.extend(toile(&[
        [0.10, 0.068],
        [0.26, 0.064],
        [0.35, 0.059],
        [HAUT, 0.057],
    ]));
    bras.extend(&calotte(HAUT, 0.057, 1., "toile")[1..]);
    let mut avant: Vec<Anneau> = calotte(0., 0.057, -1., "toile").into_iter().rev().collect();
    avant.extend(toile(&[
        [0.054, 0.059],
        [0.105, 0.055],
        [0.16, 0.049],
        [0.216, 0.043],
    ]));
    avant.extend([
        (L - 0.111, 0.040, "bande"),
        (L - 0.094, 0.039, "toile"),
        (L - 0.084, 0.038, "bande"),
        (L - 0.079, 0.0378, "toile"),
        (L - 0.048, 0.0352, "toile"),
        (L - 0.033, 0.033, "toile"),
        (L - 0.025, 0.032, "bord"),
        (L - 0.022, 0.0309, "toile"),
        (L - 0.018, 0.0315, "toile"),
        (L - 0.011, 0.0283, "toile"),
        (L - 0.006, 0.026, "bord"),
        (L, 0.0226, "bord"),
    ]);
    avant.extend(&calotte(L, 0.0226, 1., "bord")[1..]);
    let cote = if gauche { 'g' } else { 'd' };
    let mut lots = Vec::new();
    for (nom, profil) in [("bras", bras), ("avant-bras", avant)] {
        for (teinte, triangles) in manche(&profil, nom == "avant-bras", gauche) {
            let couleur = match teinte {
                "toile" => [0.70, 0.58, 0.48],
                "bande" => [0.44, 0.050, 0.030],
                "bord" => [0.55, 0.43, 0.35],
                "couture" => [0.33, 0.24, 0.19],
                _ => [0.81, 0.70, 0.57],
            };
            lots.push(Lot {
                nom: format!("poste-{nom}-{teinte}-{cote}"),
                mat: if teinte == "bord" { 29.125 } else { 29.25 },
                couleur,
                seconde: false,
                groupe: format!("{nom}-{cote}"),
                triangles,
            });
        }
    }
    lots
}

// ------------------------------------------------------------------ pose
/// Repère d’un groupe : rotation autour du pivot, amené à sa place.
#[derive(Clone, Copy)]
struct Repere {
    m: [V; 3],
    pivot: V,
    place: V,
}
impl Repere {
    const FIXE: Self = Self {
        m: [[1., 0., 0.], [0., 1., 0.], [0., 0., 1.]],
        pivot: [0.; 3],
        place: [0.; 3],
    };
    fn placer(&self, p: V) -> V {
        let [a, b, c] = sous(p, self.pivot);
        [0, 1, 2].map(|k| self.place[k] + self.m[0][k] * a + self.m[1][k] * b + self.m[2][k] * c)
    }
}
/// Rotation d’un angle autour d’un axe.
fn autour([x, y, z]: V, a: f64) -> [V; 3] {
    let (c, s) = (cos(a), sin(a));
    let d = 1. - c;
    [
        [c + x * x * d, y * x * d + z * s, z * x * d - y * s],
        [x * y * d - z * s, c + y * y * d, z * y * d + x * s],
        [x * z * d + y * s, y * z * d - x * s, c + z * z * d],
    ]
}
/// Repère dont l’axe x suit `u` ; `appui` fixe le plan des deux autres.
fn vers_axe(u: V, appui: V) -> [V; 3] {
    let a = norme(u);
    let b = norme(croix(a, appui));
    [a, b, croix(a, b)]
}
/// Prise moyenne d’une main : ses points posés sur la jante.
fn prise<'a>(lots: impl Iterator<Item = &'a Lot>) -> V {
    let (mut q, mut n) = ([0.; 3], 0.);
    for t in lots.flat_map(|l| &l.triangles) {
        for p in t[..3].iter().filter(|p| p[0] > 0.30) {
            q = plus(q, *p);
            n += 1.;
        }
    }
    if n > 0. { q.map(|v| v / n) } else { q }
}
/// Bras puis avant-bras, de l’épaule au poignet, le coude plié vers le bas et l’extérieur.
fn poser_bras(poignet: V, gauche: bool) -> [Repere; 2] {
    let cote = if gauche { -1. } else { 1. };
    let s = [EPAULE[0], EPAULE[1], cote * EPAULE[2]];
    let d = sous(poignet, s);
    let l = min(longueur(d), HAUT + AVANT - 0.004);
    let u = norme(d);
    let le = (HAUT * HAUT - AVANT * AVANT + l * l) / (2. * l);
    let h = max(0., HAUT * HAUT - le * le).sqrt();
    let pole = [0., -1., cote * 0.22];
    let e = scal(pole, u);
    let w = norme([0, 1, 2].map(|k| pole[k] - e * u[k]));
    let coude = [0, 1, 2].map(|k| s[k] + u[k] * le + w[k] * h);
    let os = |de: V, a: V| Repere {
        m: vers_axe(sous(a, de), w),
        pivot: [0.; 3],
        place: de,
    };
    [os(s, coude), os(coude, poignet)]
}

/// Verre de la carrosserie, reposé avec la caisse du poste.
pub fn vitrer(p: &Piece, m: &[V; 3]) -> Piece {
    Piece {
        r: angles(&produit(m, &Repere::FIXE.m)),
        ..p.clone()
    }
}
/// Enregistre les formes du poste et rend ses pièces posées, voiture à l’attitude `m`.
pub fn assembler(
    formes: &mut Formes,
    gants: Vec<Gant>,
    poignets: [V; 2],
    livree: &Livree,
    m: &[V; 3],
) -> Vec<Piece> {
    let mut lots = regrouper("coque", coque::creer().into_iter());
    lots.extend(regrouper("cuve", cuve::creer().into_iter()));
    lots.extend(regrouper("cadrans", cadrans::creer().into_iter()));
    lots.extend(regrouper("volant", volant::creer().into_iter()));
    lots.extend(regrouper("gants", gants.into_iter().map(|g| g.peau)));
    lots.extend(regrouper("retroviseurs", retroviseurs::creer().into_iter()));

    // Au repos : volant droit, régime nul. Les mains tiennent la jante.
    let volant = Repere {
        m: autour(AXE_VOLANT, -0. * COURSE_VOLANT),
        pivot: CENTRE_VOLANT,
        place: CENTRE_VOLANT,
    };
    let mains = ["main-g", "main-d"].map(|nom| {
        let pivot = prise(lots.iter().filter(|l| l.groupe == nom));
        Repere {
            place: volant.placer(pivot),
            pivot,
            ..volant
        }
    });
    let bras = [0, 1].map(|i| poser_bras(mains[i].placer(poignets[i]), i == 0));
    let aiguille = |i: usize, u: f64| {
        let c = &cadrans::CADRANS[i];
        Repere {
            m: autour(cadrans::axe(c), -2.36 + (2.36 - -2.36) * u),
            pivot: c.centre,
            place: c.centre,
        }
    };
    let repere = |groupe: &str| match groupe {
        "volant" => volant,
        "main-g" => mains[0],
        "main-d" => mains[1],
        "bras-g" => bras[0][0],
        "bras-d" => bras[1][0],
        "avant-bras-g" => bras[0][1],
        "avant-bras-d" => bras[1][1],
        "aiguille-tours" => aiguille(0, 0.),
        "aiguille-eau" => aiguille(1, 0.56),
        "aiguille-huile" => aiguille(2, 0.30),
        _ => Repere::FIXE,
    };
    lots.extend(manches(true));
    lots.extend(manches(false));
    lots.into_iter()
        .map(|l| {
            let g = repere(&l.groupe);
            let couleur = peindre(&l, livree);
            let f = formes.enregistrer(&l.nom, &l.triangles);
            Piece {
                forme: format!("bitume-{}", l.nom),
                p: mul(m, g.placer(f.centre)).map(|v| 0. + v),
                s: f.taille,
                r: angles(&produit(m, &g.m)),
                mat: l.mat,
                couleur,
                alpha: None,
                groupe: l.groupe,
            }
        })
        .collect()
}
