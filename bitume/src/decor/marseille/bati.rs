//! Bâti relevé le long du circuit : murs, toits, fenêtres, persiennes et vitrines, fusionnés par îlot de 240 m.
//! Traduit de `src/marseille-bati.js`.
use super::donnees::{Batiment, batiments};
use super::maths::*;
use super::objet::{Forme, Groupe, Loin, Objet, Origine};
use std::collections::HashMap;

type P2 = [f64; 2];

const ILOT: f64 = 240.;
/// Tuiles canal : pente basse, montée d'au plus 20 % de la hauteur.
const PENTE: f64 = 0.30;
const MONTEE_MAX: f64 = 0.20;
const ACROTERE: f64 = 0.9;
/// Case de l'index des emprises (m).
const CASE: f64 = 24.;

const FACADES: [[V; 5]; 3] = [
    [
        [0.60, 0.52, 0.35],
        [0.63, 0.59, 0.49],
        [0.54, 0.35, 0.16],
        [0.60, 0.47, 0.23],
        [0.49, 0.44, 0.35],
    ],
    [
        [0.60, 0.54, 0.42],
        [0.57, 0.44, 0.25],
        [0.52, 0.33, 0.19],
        [0.60, 0.49, 0.35],
        [0.54, 0.33, 0.23],
    ],
    [
        [0.63, 0.60, 0.52],
        [0.54, 0.49, 0.39],
        [0.49, 0.39, 0.27],
        [0.60, 0.52, 0.37],
        [0.52, 0.47, 0.37],
    ],
];
const TUILES: [V; 3] = [[0.60, 0.33, 0.23], [0.56, 0.30, 0.21], [0.64, 0.39, 0.27]];
const VOLETS: [V; 3] = [[0.42, 0.50, 0.52], [0.32, 0.40, 0.30], [0.78, 0.78, 0.74]];

/// Formes d'un îlot, dans l'ordre où elles se posent.
const LOTS: [&str; 15] = [
    "facades-0",
    "facades-1",
    "facades-2",
    "facades-3",
    "facades-4",
    "toits-t-0",
    "toits-t-1",
    "toits-t-2",
    "toits-p",
    "baies",
    "volets-0",
    "volets-1",
    "volets-2",
    "bandeaux",
    "vitrines",
];
const TOITS_T: usize = 5;
const TOITS_P: usize = 8;
const BAIES: usize = 9;
const VOLET: usize = 10;
const BANDEAUX: usize = 13;
const VITRINES: usize = 14;

fn produit(a: P2, b: P2, p: P2) -> f64 {
    (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])
}
/// Découpe en oreilles d'un anneau d'aire positive ; rien si l'anneau se croise.
pub fn trianguler(poly: &[P2]) -> Option<Vec<[usize; 3]>> {
    let mut reste: Vec<usize> = (0..poly.len()).collect();
    let mut triangles = Vec::with_capacity(poly.len());
    while reste.len() > 3 {
        let n = reste.len();
        let oreille = (0..n).find(|&i| {
            let [a, b, c] = [(i + n - 1) % n, i, (i + 1) % n].map(|k| reste[k]);
            let dedans = |k: usize| {
                let p = poly[k];
                plus_petit([
                    produit(poly[a], poly[b], p),
                    produit(poly[b], poly[c], p),
                    produit(poly[c], poly[a], p),
                ]) >= 0.
            };
            produit(poly[a], poly[b], poly[c]) > 0.
                && !(reste.iter()).any(|&k| k != a && k != b && k != c && dedans(k))
        })?;
        triangles.push([(oreille + n - 1) % n, oreille, (oreille + 1) % n].map(|k| reste[k]));
        reste.remove(oreille);
    }
    triangles.push(reste.try_into().ok()?);
    Some(triangles)
}

/// Faîtage : normale horizontale, milieu et demi-largeur du plus petit rectangle qui contient l'emprise.
struct Faitage {
    n: P2,
    milieu: f64,
    demi: f64,
}
impl Faitage {
    fn nouveau(poly: &[P2]) -> Option<Self> {
        let mut aire = f64::INFINITY;
        let mut faitage = None;
        for (a, b) in aretes(poly) {
            let (dx, dz) = (b[0] - a[0], b[1] - a[1]);
            let l = hypot2(dx, dz);
            if l == 0. || l.is_nan() {
                continue;
            }
            let u = [dx / l, dz / l];
            let v = [-u[1], u[0]];
            let etendue = |axe: P2| {
                poly.iter()
                    .map(|p| p[0] * axe[0] + p[1] * axe[1])
                    .fold([f64::INFINITY, f64::NEG_INFINITY], |[bas, haut], p| {
                        [min(bas, p), max(haut, p)]
                    })
            };
            let (pu, pv) = (etendue(u), etendue(v));
            let (du, dv) = (pu[1] - pu[0], pv[1] - pv[0]);
            if du * dv >= aire {
                continue;
            }
            aire = du * dv;
            let (n, [bas, haut]) = if du > dv { (v, pv) } else { (u, pu) };
            faitage = Some(Self {
                n,
                milieu: (haut + bas) * 0.5,
                demi: min(du, dv) * 0.5,
            });
        }
        faitage
    }
    fn coupe(&self, p: P2) -> f64 {
        p[0] * self.n[0] + p[1] * self.n[1] - self.milieu
    }
    /// Point du faîte entre deux sommets de part et d'autre.
    fn croiser(&self, a: P2, b: P2) -> P2 {
        let u = self.coupe(a) / (self.coupe(a) - self.coupe(b));
        [a[0] + u * (b[0] - a[0]), a[1] + u * (b[1] - a[1])]
    }
}
fn aretes(poly: &[P2]) -> impl Iterator<Item = (P2, P2)> {
    (0..poly.len()).map(|i| (poly[i], poly[(i + 1) % poly.len()]))
}
fn lever(p: P2, y: f64) -> V {
    [p[0], y, p[1]]
}
/// Triangle de moins de 2 mm de haut sous sa plus grande arête.
fn aiguille(a: V, b: V, c: V) -> bool {
    let n = croix(a, b, c);
    let aire2 = hypot3(n[0], n[1], n[2]);
    let d = |p: V, q: V| hypot3(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    let long = max(max(d(a, b), d(b, c)), d(c, a));
    !(long > 0. && aire2 >= 0.002 * long)
}
fn emprise(f: &Batiment) -> Vec<P2> {
    (f.sommets.iter())
        .map(|p| [f64::from(f.x + p[0]) / 100., f64::from(f.z + p[1]) / 100.])
        .collect()
}

#[derive(Default)]
struct Chantier {
    lots: [Vec<Triangle>; LOTS.len()],
    empreintes: Vec<[V; 3]>,
}
impl Chantier {
    fn batiment(&mut self, f: &Batiment) {
        let poly = emprise(f);
        let Some(tri) = trianguler(&poly) else {
            return;
        };
        let median = f64::from(f.sol[1]) / 100.;
        let base = f64::from(f.sol[0]) / 100. - 0.6;
        let h = f64::from(f.hauteur) / 100.;
        // Sommet des murs vus : la rive, ou le dessus du toit plat.
        let haut = if f.tuiles {
            let Some(faitage) = Faitage::nouveau(&poly) else {
                return;
            };
            let montee = min(h * MONTEE_MAX, faitage.demi * PENTE);
            let rive = median + h - montee;
            self.deux_pans(f, &poly, &tri, &faitage, [base, rive, montee]);
            rive
        } else {
            let dessus = median + h;
            let crete = dessus + ACROTERE;
            let facades = &mut self.lots[f.teinte];
            for (a, b) in aretes(&poly) {
                face(facades, lever(a, base), lever(a, crete), lever(b, crete));
                face(facades, lever(a, base), lever(b, crete), lever(b, base));
                // Face intérieure de l'acrotère, vue depuis le toit.
                face(facades, lever(a, dessus), lever(b, crete), lever(a, crete));
                face(facades, lever(a, dessus), lever(b, dessus), lever(b, crete));
            }
            for t in &tri {
                let [a, b, c] = t.map(|i| lever(poly[i], dessus));
                face(&mut self.lots[TOITS_P], a, c, b);
            }
            dessus
        };
        self.empreintes
            .extend(tri.iter().map(|t| t.map(|i| lever(poly[i], 0.))));
        for &i in &f.rue {
            if let Some(&a) = poly.get(i) {
                self.baies(f, a, poly[(i + 1) % poly.len()], median, haut);
            }
        }
    }

    fn deux_pans(
        &mut self,
        f: &Batiment,
        poly: &[P2],
        tri: &[[usize; 3]],
        faitage: &Faitage,
        [base, rive, montee]: V,
    ) {
        let coupe = |p| faitage.coupe(p);
        let toit = |p| {
            lever(
                p,
                rive + montee * max(0., 1. - coupe(p).abs() / faitage.demi),
            )
        };
        let facades = &mut self.lots[f.teinte];
        for (a, b) in aretes(poly) {
            face(facades, lever(a, base), lever(a, rive), lever(b, rive));
            face(facades, lever(a, base), lever(b, rive), lever(b, base));
            let mut pignon = |u: P2, v: P2| {
                let [t1, t2, t3, t4] = [lever(u, rive), toit(u), toit(v), lever(v, rive)];
                if !aiguille(t1, t2, t3) {
                    face(facades, t1, t2, t3);
                }
                if !aiguille(t1, t3, t4) {
                    face(facades, t1, t3, t4);
                }
            };
            if coupe(a) * coupe(b) < 0. {
                let faite = faitage.croiser(a, b);
                pignon(a, faite);
                pignon(faite, b);
            } else {
                pignon(a, b);
            }
        }
        let toits = &mut self.lots[TOITS_T + f.numero % 3];
        for t in tri {
            for cote in [-1., 1.] {
                let mut pan = Vec::with_capacity(4);
                for i in 0..3 {
                    let (a, b) = (poly[t[i]], poly[t[(i + 1) % 3]]);
                    let (da, db) = (coupe(a) * cote, coupe(b) * cote);
                    if da >= 0. {
                        pan.push(toit(a));
                    }
                    if da * db < 0. {
                        pan.push(toit(faitage.croiser(a, b)));
                    }
                }
                for i in 2..pan.len() {
                    if !aiguille(pan[0], pan[i], pan[i - 1]) {
                        face(toits, pan[0], pan[i], pan[i - 1]);
                    }
                }
            }
        }
    }

    /// Percements d'une façade sur rue : un étage courant au-dessus d'un haut rez-de-chaussée.
    fn baies(&mut self, f: &Batiment, a: P2, b: P2, median: f64, haut: f64) {
        let (dx, dz) = (b[0] - a[0], b[1] - a[1]);
        let l = hypot2(dx, dz);
        let (ux, uz, nx, nz) = (dx / l, dz / l, dz / l, -dx / l);
        let moderne = !f.tuiles && f.hauteur > 2400;
        let (etage, allege) = if moderne { (3.0, 3.7) } else { (3.2, 3.9) };
        let mut panneau = |lot: usize, d: f64, y: f64, largeur: f64, hauteur: f64, avance: f64| {
            let coin = |u: f64, v: f64| {
                [
                    a[0] + (d + u) * ux + avance * nx,
                    y + v,
                    a[1] + (d + u) * uz + avance * nz,
                ]
            };
            let (p, q) = (coin(-largeur / 2., 0.), coin(-largeur / 2., hauteur));
            let (r, t) = (coin(largeur / 2., hauteur), coin(largeur / 2., 0.));
            face(&mut self.lots[lot], p, q, r);
            face(&mut self.lots[lot], p, r, t);
        };
        let utile = l - 1.8;
        if utile > 0.8 {
            let colonnes = max(1., (utile / if moderne { 3.3 } else { 2.6 }).floor());
            let pas = utile / colonnes;
            let (largeur, hauteur) = if moderne {
                (min(2.0, pas - 0.5), 1.35)
            } else {
                (1.05, 1.75)
            };
            let mut y = median + allege;
            while y + hauteur <= haut - 0.8 {
                for k in 0..colonnes as u32 {
                    let d = 0.9 + (f64::from(k) + 0.5) * pas;
                    panneau(BAIES, d, y, largeur, hauteur, 0.05);
                    if !moderne && pas >= 2.4 {
                        panneau(VOLET + f.volet, d - 0.80, y, 0.50, 1.75, 0.08);
                        panneau(VOLET + f.volet, d + 0.80, y, 0.50, 1.75, 0.08);
                    }
                }
                y += etage;
            }
            if moderne {
                let mut y = median + allege;
                while y + 1.35 <= haut - 0.8 {
                    panneau(BANDEAUX, l / 2., y - 0.32, utile, 0.22, 0.10);
                    y += etage;
                }
            }
        }
        if (f.usage == 'C' || f.s < 800) && l >= 3.4 {
            let n = max(1., ((l - 1.2) / 4.6).floor());
            let pas = (l - 1.2) / n;
            for k in 0..n as u32 {
                let d = 0.6 + (f64::from(k) + 0.5) * pas;
                panneau(VITRINES, d, median + 0.25, min(2.4, pas - 0.6), 2.5, 0.05);
            }
        }
    }
}

/// Bâtiments d'une tranche de 240 m d'abscisse.
#[derive(Clone, Debug)]
struct Ilot {
    cle: i32,
    /// Une forme par lot ; un lot vide n'en a pas.
    facettes: [Option<Forme>; LOTS.len()],
    empreintes: Vec<[V; 3]>,
}
impl Ilot {
    fn couleur(&self, lot: usize) -> V {
        let s = (f64::from(self.cle) + 0.5) * ILOT;
        match lot {
            TOITS_T..TOITS_P => TUILES[lot - TOITS_T],
            TOITS_P if s < 960. => [0.58, 0.34, 0.24],
            TOITS_P | BANDEAUX => [0.60, 0.58, 0.54],
            BAIES => [0.07, 0.09, 0.11],
            VOLET..BANDEAUX => VOLETS[lot - VOLET],
            VITRINES => [0.06, 0.08, 0.09],
            _ => FACADES[usize::from(s >= 800.) + usize::from(s >= 4900.)][lot],
        }
    }
    /// Tuiles plates sur les couvertures basses du Vieux-Port, béton banché sur les autres terrasses et les bandeaux.
    fn matiere(&self, lot: usize) -> f64 {
        match lot {
            BAIES | VITRINES => 19.1,
            TOITS_T..TOITS_P => 24.25,
            VOLET..BANDEAUX => 10.25,
            TOITS_P if (f64::from(self.cle) + 0.5) * ILOT < 960. => 23.75,
            TOITS_P | BANDEAUX => 22.375,
            _ => 22.25,
        }
    }
}

/// Emprise et ses bornes `[x0, x1, z0, z1]`.
#[derive(Clone, Debug)]
struct Emprise {
    poly: Vec<P2>,
    bornes: [f64; 4],
}
impl Emprise {
    fn contient(&self, x: f64, z: f64, r: f64) -> bool {
        let [x0, x1, z0, z1] = self.bornes;
        if x < x0 - r || x > x1 + r || z < z0 - r || z > z1 + r {
            return false;
        }
        let mut dedans = false;
        let mut d2 = f64::INFINITY;
        for (pj, pi) in aretes(&self.poly) {
            if (pi[1] > z) != (pj[1] > z)
                && x < (pj[0] - pi[0]) * (z - pi[1]) / (pj[1] - pi[1]) + pi[0]
            {
                dedans = !dedans;
            }
            let (dx, dz) = (pj[0] - pi[0], pj[1] - pi[1]);
            let l2 = dx * dx + dz * dz;
            let l2 = if l2 == 0. { 1. } else { l2 };
            let t = max(
                0.,
                min(1., ((x - pi[0]) * dx + (z - pi[1]) * dz) / l2),
            );
            let (ex, ez) = (x - pi[0] - t * dx, z - pi[1] - t * dz);
            d2 = min(d2, ex * ex + ez * ez);
        }
        dedans || d2 <= r * r
    }
}

#[derive(Clone, Debug)]
pub struct Bati {
    ilots: Vec<Ilot>,
    emprises: Vec<Emprise>,
    index: HashMap<(i64, i64), Vec<u32>>,
}
fn cases(bas: f64, haut: f64) -> std::ops::RangeInclusive<i64> {
    (bas / CASE).floor() as i64..=(haut / CASE).floor() as i64
}
impl Bati {
    pub fn charger() -> Option<Self> {
        let batiments = batiments()?;
        let mut chantiers: Vec<(i32, Chantier)> = Vec::new();
        for f in &batiments {
            let cle = f.s.div_euclid(ILOT as i32);
            let place = (chantiers.iter().position(|(k, _)| *k == cle)).unwrap_or_else(|| {
                chantiers.push((cle, Chantier::default()));
                chantiers.len() - 1
            });
            chantiers[place].1.batiment(f);
        }
        let ilots = (chantiers.into_iter())
            .map(|(cle, chantier)| Ilot {
                cle,
                facettes: std::array::from_fn(|lot| {
                    let nom = format!("marseille-bati-ilot-{cle}-{}", LOTS[lot]);
                    Forme::nouvelle(nom, &chantier.lots[lot])
                }),
                empreintes: chantier.empreintes,
            })
            .collect();
        let mut index: HashMap<_, Vec<_>> = HashMap::new();
        let emprises = (0..)
            .zip(&batiments)
            .map(|(rang, f)| {
                let poly = emprise(f);
                let etendue = |k: usize| {
                    (poly.iter()).fold([f64::INFINITY, f64::NEG_INFINITY], |[bas, haut], p| {
                        [min(bas, p[k]), max(haut, p[k])]
                    })
                };
                let ([x0, x1], [z0, z1]) = (etendue(0), etendue(1));
                for a in cases(x0, x1) {
                    for b in cases(z0, z1) {
                        index.entry((a, b)).or_default().push(rang);
                    }
                }
                Emprise {
                    poly,
                    bornes: [x0, x1, z0, z1],
                }
            })
            .collect();
        Some(Self {
            ilots,
            emprises,
            index,
        })
    }

    /// Formes à enregistrer auprès du moteur, dans l'ordre d'origine.
    pub fn formes(&self) -> impl Iterator<Item = &Forme> {
        self.ilots.iter().flat_map(|i| i.facettes.iter().flatten())
    }

    /// Le point est-il dans un bâtiment relevé, ou à moins de `r` mètres de ses murs ?
    pub fn occupe(&self, x: f64, z: f64, r: f64) -> bool {
        cases(x - r, x + r).any(|a| {
            cases(z - r, z + r).any(|b| {
                (self.index.get(&(a, b)).into_iter().flatten())
                    .any(|&e| self.emprises[e as usize].contient(x, z, r))
            })
        })
    }

    /// Une pièce par forme ; le palier léger omet les percements.
    pub(super) fn poser(&self, leger: bool, groupes: &mut Vec<Groupe>) {
        for ilot in &self.ilots {
            let mut masque = true;
            for (lot, forme) in ilot.facettes.iter().enumerate() {
                let Some(forme) = forme else { continue };
                if leger && lot >= BAIES {
                    continue;
                }
                let mut objet = Objet::bati(
                    forme.nom.clone(),
                    forme.centre,
                    forme.taille,
                    ilot.matiere(lot),
                    ilot.couleur(lot),
                    "marseille-bati",
                );
                objet.partie = LOTS[lot];
                if masque && lot < TOITS_T {
                    objet.masque = ilot.empreintes.clone();
                    masque = false;
                }
                groupes.push(Groupe {
                    origine: Origine::Bati,
                    x: forme.centre[0],
                    z: forme.centre[2],
                    objets: vec![objet],
                    loin: Loin::Memes,
                });
            }
        }
    }
}
