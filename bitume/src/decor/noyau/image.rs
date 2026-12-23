//! Lots de dessin : sphère englobante, distance de bascule et cases d'arbres.
use super::super::Objet;
use super::super::calcul::{PI, Vecteur};
use super::arbres::{CASE_ARBRES, Cases};
use super::themes::Periode;
use crate::circuit::{Maths, arrondi, max, min};
use std::collections::{HashMap, HashSet};

/// Distance de bascule d'une case, mesurée pour un champ vertical de 60° et 1 080 pixels.
pub const BASCULE_ARBRES: f64 = 80.;
/// Hauteur projetée qu'aucun arbre ne dépasse à la bascule.
pub const PIXELS_BASCULE: f64 = 150.;
/// Au-dessous de ce nombre d'arbres, une case rejoint une grande case, deux fois plus large.
pub const ARBRES_EPARS: usize = 3;

/// Champ vertical en degrés et hauteur en pixels pour lesquels une bascule est mesurée.
pub const REFERENCE_BASCULE: [f64; 2] = [60., 1080.];

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct CaseArbres {
    /// Hauteur du plus grand arbre.
    pub hauteur: f64,
    /// Bascule d'un arbre mesuré seul.
    pub seuil: f64,
}
/// Lot de dessin. Les listes gardent des rangs dans la réserve d'objets du décor. Aucun lot n'a de portée : la brume
/// fait la limite.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct LotImage {
    pub objets: Vec<u32>,
    pub loin: Vec<u32>,
    pub centre: Vecteur,
    pub rayon: f64,
    /// Distance où la version lointaine prend le relais.
    pub bascule: f64,
    /// Case d'arbres, mesurée à [`REFERENCE_BASCULE`] et fondue d'une version à l'autre.
    pub arbres: Option<CaseArbres>,
    /// Fête de saison, mesurée elle aussi à [`REFERENCE_BASCULE`].
    pub saison: Option<Periode>,
}

/// Plus grand demi-côté des formes libres, en unités locales.
#[derive(Clone, Debug, Default)]
pub(super) struct DemiFormes(HashMap<String, Vecteur>);
impl DemiFormes {
    /// Les trois premières entrées de chaque triangle sont ses sommets.
    pub fn ajouter<const N: usize>(&mut self, nom: &str, triangles: &[[Vecteur; N]]) {
        if triangles.is_empty() {
            return;
        }
        let mut demi = [0.; 3];
        for p in triangles.iter().flat_map(|t| &t[..3]) {
            for k in 0..3 {
                demi[k] = max(demi[k], p[k].abs());
            }
        }
        self.0.insert(nom.into(), demi);
    }
    fn lire(&self, nom: &str) -> Vecteur {
        self.0.get(nom).copied().unwrap_or([0.5; 3])
    }
}

/// Sphère d'un lot : la boîte de ses objets, vent compris, donne le centre.
fn borner(lot: &mut LotImage, reserve: &[Objet], formes: &DemiFormes) {
    let objets: Vec<_> = (lot.objets.iter().chain(&lot.loin))
        .map(|&i| {
            let o = &reserve[i as usize];
            let h = formes.lire(&o.forme);
            let [sx, sy, sz] = [o.s[0].abs() * h[0], o.s[1] * h[1], o.s[2] * h[2]];
            let vent = if o.mat > 10.5 && o.mat < 11.5 {
                0.14 * (h[1] + 0.5)
            } else if o.mat > 26.5 && o.mat < 27.5 {
                0.80
            } else {
                0.
            };
            (o.p, (sx * sx + sy * sy + sz * sz).sqrt() + vent)
        })
        .collect();
    let (mut bas, mut haut) = ([f64::INFINITY; 3], [f64::NEG_INFINITY; 3]);
    for (p, r) in &objets {
        for k in 0..3 {
            bas[k] = min(bas[k], p[k] - r);
            haut[k] = max(haut[k], p[k] + r);
        }
    }
    let c: Vecteur = std::array::from_fn(|k| (bas[k] + haut[k]) / 2.);
    let rayon = objets.iter().fold(0., |rayon, (p, r)| {
        let [dx, dy, dz] = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
        max(rayon, (dx * dx + dy * dy + dz * dz).sqrt() + r)
    });
    lot.centre = c;
    // Le processeur graphique reçoit des simples : la marge couvre leur arrondi.
    lot.rayon = rayon * 1.00001 + 0.003 + 0.000002 * (1. + c[0].abs() + c[1].abs() + c[2].abs());
}
fn etendre_rayon(m: Maths, rayon: f64, o: &Objet, c: Vecteur) -> f64 {
    let [dx, dy, dz] = [o.p[0] - c[0], o.p[1] - c[1], o.p[2] - c[2]];
    let [sx, sy, sz] = o.s;
    // La somme des demi-axes majore la seconde norme : un objet bien à l'intérieur ne change rien.
    let interieur = rayon - 0.5 * (sx.abs() + sy.abs() + sz.abs()) - 1e-12 * max(1., rayon);
    if interieur > 0. && dx * dx + dy * dy + dz * dz < interieur * interieur {
        return rayon;
    }
    max(rayon, m.hypot3(dx, dy, dz) + m.hypot3(sx, sy, sz) / 2.)
}
/// Ce que les lots lisent de la réserve d'objets.
pub(super) struct Mesure<'a> {
    pub m: Maths,
    pub reserve: &'a [Objet],
    /// Formes mesurées en mode organique ; sans elles, la sphère part de la moyenne des positions.
    pub formes: Option<&'a DemiFormes>,
}
impl Mesure<'_> {
    pub fn mesurer(&self, lot: &mut LotImage) {
        if let Some(formes) = self.formes {
            return borner(lot, self.reserve, formes);
        }
        let objets = || lot.objets.iter().map(|&i| &self.reserve[i as usize]);
        let mut centre = [0.; 3];
        for o in objets() {
            for (somme, p) in centre.iter_mut().zip(o.p) {
                *somme += p;
            }
        }
        centre = centre.map(|v| v / lot.objets.len() as f64);
        let rayon = objets().fold(0., |r, o| etendre_rayon(self.m, r, o, centre));
        (lot.centre, lot.rayon) = (centre, rayon);
    }
    /// Sépare les arbres du mobilier : ils prennent leurs propres cases.
    pub fn lots_image(&self, lots: &[LotImage], cases: &Cases) -> Vec<LotImage> {
        let mut sortie = Vec::new();
        for l in lots {
            let sans = |v: &[u32]| -> Vec<u32> {
                (v.iter().copied())
                    .filter(|o| !cases.membres.contains(o))
                    .collect()
            };
            let (objets, loin) = (sans(&l.objets), sans(&l.loin));
            if objets.len() == l.objets.len() && loin.len() == l.loin.len() {
                sortie.push(l.clone());
            } else if !objets.is_empty() || self.formes.is_some() && !loin.is_empty() {
                let mut mobilier = LotImage {
                    objets,
                    loin,
                    ..l.clone()
                };
                if self.formes.is_some() {
                    self.mesurer(&mut mobilier);
                }
                sortie.push(mobilier);
            }
        }
        // Les cases éparses se regroupent par quatre, dans l'ordre de leur premier arbre.
        let mut groupes: Vec<[Vec<u32>; 2]> = Vec::new();
        let mut eparses = HashMap::new();
        for c in &cases.liste {
            let arbre = |o: &&u32| {
                let o = &self.reserve[**o as usize];
                o.collision == Some("tronc") || o.hauteur_arbre.is_some_and(|h| h > 0.)
            };
            if c.objets.iter().filter(arbre).take(ARBRES_EPARS).count() == ARBRES_EPARS {
                groupes.push([c.objets.clone(), c.loin.clone()]);
                continue;
            }
            let grande = (c.i.div_euclid(2), c.j.div_euclid(2));
            let rang = *eparses.entry(grande).or_insert_with(|| {
                groupes.push(Default::default());
                groupes.len() - 1
            });
            groupes[rang][0].extend(&c.objets);
            groupes[rang][1].extend(&c.loin);
        }
        sortie.extend(groupes.into_iter().map(|g| self.case_d_arbres(g)));
        sortie
    }
    fn case_d_arbres(&self, [objets, loin]: [Vec<u32>; 2]) -> LotImage {
        let (mut bas, mut haut) = ([f64::INFINITY; 3], [f64::NEG_INFINITY; 3]);
        let mut hauteur = 0.;
        for &i in &objets {
            let o = &self.reserve[i as usize];
            for k in 0..3 {
                bas[k] = min(bas[k], o.p[k]);
                haut[k] = max(haut[k], o.p[k]);
            }
            // Le tronc porte 84 % de la hauteur de son arbre.
            if o.collision == Some("tronc") {
                hauteur = max(hauteur, o.s[1] / 0.84);
            } else if let Some(h) = o.hauteur_arbre
                && h > hauteur
            {
                hauteur = h;
            }
        }
        let centre = std::array::from_fn(|k| (bas[k] + haut[k]) / 2.);
        let rayon = (objets.iter().chain(&loin)).fold(0., |r, &i| {
            etendre_rayon(self.m, r, &self.reserve[i as usize], centre)
        });
        let bascule = bascule_case(self.m, hauteur, BASCULE_ARBRES);
        LotImage {
            objets,
            loin,
            centre,
            rayon,
            bascule,
            arbres: Some(CaseArbres {
                hauteur,
                seuil: bascule + CASE_ARBRES / 2.,
            }),
            saison: None,
        }
    }
    /// Le cylindre d'un arbre au bois détaillé ne sert qu'aux collisions : l'image l'ignore.
    pub fn cacher_troncs(&self, lots: &[LotImage], image: &mut [LotImage]) {
        let pied = |o: &Objet| [o.p[0], o.p[2]].map(|v| (v + 0.).to_bits());
        let detailles: HashSet<_> = (lots.iter().flat_map(|l| &l.objets))
            .map(|&i| &self.reserve[i as usize])
            .filter(|o| o.bois_arbre == Some(true))
            .map(pied)
            .collect();
        if detailles.is_empty() {
            return;
        }
        for l in image {
            for liste in [&mut l.objets, &mut l.loin] {
                liste.retain(|&i| {
                    let o = &self.reserve[i as usize];
                    o.collision != Some("tronc") || !detailles.contains(&pied(o))
                });
            }
        }
    }
}
/// Une case dont un arbre dépasse 12,8 m recule sa bascule d'autant.
fn bascule_case(m: Maths, hauteur: f64, base: f64) -> f64 {
    let recul = hauteur * 1080. / (2. * m.tan(PI / 6.) * PIXELS_BASCULE);
    max(base, recul)
}
/// Règle la distance de bascule des cases d'arbres et rend leur nombre. La case d'un géant garde son recul.
pub fn basculer_arbres(m: Maths, lots: &mut [LotImage], metres: f64) -> usize {
    if !metres.is_finite() || metres <= 0. {
        return 0;
    }
    let mut n = 0;
    for l in lots {
        if let Some(a) = l.arbres {
            l.bascule = bascule_case(m, a.hauteur, metres);
            n += 1;
        }
    }
    n
}
/// Lots d'un second moteur, comme celui des rétroviseurs.
/// `arbres_lointains` ne garde des arbres que leur version lointaine ; `glaces` n'en garde alors qu'une seule liste.
pub fn lots_second_moteur(
    lots: &[LotImage],
    arbres_lointains: bool,
    glaces: bool,
) -> Vec<LotImage> {
    let copier = |l: &LotImage| {
        let mut l = l.clone();
        if arbres_lointains && l.arbres.is_some() && !l.loin.is_empty() {
            l.objets.clone_from(&l.loin);
            if glaces {
                l.loin.clear();
            }
        }
        l
    };
    lots.iter().map(copier).collect()
}
/// Multiplie les distances de bascule, arrondies au mètre. Un lot repris tel quel par l'image change aussi à l'herbier.
///
/// Une case d'arbres ou une fête de saison n'est jamais un lot de l'herbier, même faite des mêmes objets : quand tous
/// les objets d'un lot lointain sont les arbres d'une seule case, l'original garde deux lots et n'étire que celui de l'image.
pub(super) fn etirer_bascules(lots: &mut [LotImage], herbier: &mut [LotImage], echelle: f64) {
    if !echelle.is_finite() || echelle <= 0. || echelle == 1. {
        return;
    }
    let repris: HashSet<_> = (lots.iter())
        .filter(|l| l.arbres.is_none() && l.saison.is_none())
        .map(|l| (&l.objets, &l.loin))
        .collect();
    let mut partages: Vec<_> = (herbier.iter_mut())
        .filter(|l| repris.contains(&(&l.objets, &l.loin)))
        .collect();
    drop(repris);
    for l in lots.iter_mut().chain(partages.drain(..)) {
        if l.bascule.is_finite() && l.bascule > 0. {
            l.bascule = arrondi(l.bascule * echelle);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn un_geant_bascule_plus_loin() {
        assert_eq!(bascule_case(Maths::V8, 12., 80.), 80.);
        assert!(bascule_case(Maths::V8, 47., 80.) > 280.);
        let mut lots = [
            LotImage::default(),
            LotImage {
                arbres: Some(CaseArbres {
                    hauteur: 7.,
                    seuil: 110.,
                }),
                ..LotImage::default()
            },
        ];
        assert_eq!(basculer_arbres(Maths::V8, &mut lots, 55.), 1);
        assert_eq!(lots[1].bascule, 55.);
        assert_eq!(basculer_arbres(Maths::V8, &mut lots, f64::NAN), 0);
    }
    #[test]
    fn une_case_d_arbres_n_etire_pas_le_lot_de_l_herbier() {
        let lointain = LotImage {
            objets: vec![4, 5],
            loin: vec![4],
            bascule: 900.,
            ..LotImage::default()
        };
        let mobilier = LotImage {
            objets: vec![1, 2],
            bascule: 520.,
            ..LotImage::default()
        };
        // Les deux arbres du lot lointain forment à eux seuls une case : mêmes objets, autre lot.
        let case = LotImage {
            bascule: 80.,
            arbres: Some(CaseArbres {
                hauteur: 9.,
                seuil: 110.,
            }),
            ..lointain.clone()
        };
        let mut herbier = [mobilier.clone(), lointain];
        let mut image = [mobilier, case];
        etirer_bascules(&mut image, &mut herbier, 1.7);
        assert_eq!([image[0].bascule, image[1].bascule], [884., 136.]);
        assert_eq!([herbier[0].bascule, herbier[1].bascule], [884., 900.]);
    }
    #[test]
    fn la_glace_ne_garde_que_le_lointain() {
        let lots = [LotImage {
            objets: vec![1, 2],
            loin: vec![3],
            arbres: Some(CaseArbres {
                hauteur: 7.,
                seuil: 110.,
            }),
            ..LotImage::default()
        }];
        let glace = lots_second_moteur(&lots, true, true);
        assert_eq!((&glace[0].objets, glace[0].loin.len()), (&vec![3], 0));
        assert_eq!(lots_second_moteur(&lots, false, false), lots);
    }
}
