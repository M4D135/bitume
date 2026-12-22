//! Lecture du tracé et annonces de virages, traduites de `src/virages.js`. Aucune action sur la conduite.
//!
//! Distances et rayons en mètres, vitesses en m/s, angles en radians. L'original range plans et suivis dans des caches
//! attachés aux objets ; ici un [`Suivi`] appartient à un affichage et se refait à chaque séance ou circuit. La voix
//! de synthèse du navigateur n'est pas reprise.
use crate::circuit::{Parcours, arrondi, max, min, signe};

/// Rayon sous lequel un virage est dit serré.
pub const RAYON_SERRE: f64 = 85.;

fn borner(x: f64, a: f64, b: f64) -> f64 {
    max(a, min(b, x))
}
fn ramener(s: f64, l: f64) -> f64 {
    ((s % l) + l) % l
}

/// Ce que la lecture prend d'un circuit. `vitesse` peut être vide, `arrivee` et `depart` NaN.
#[derive(Clone, Copy, Debug)]
pub struct Axe<'a> {
    pub longueur: f64,
    pub pas: f64,
    pub n: usize,
    pub ouvert: bool,
    pub depart: f64,
    pub arrivee: f64,
    pub courbure: &'a [f64],
    pub vitesse: &'a [f64],
}
impl<'a> From<&'a Parcours> for Axe<'a> {
    fn from(c: &'a Parcours) -> Self {
        Self {
            longueur: c.longueur,
            pas: c.pas,
            n: c.n,
            ouvert: c.ouvert,
            depart: c.depart,
            arrivee: c.arrivee,
            courbure: &c.courbure,
            vitesse: &c.vitesse,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Virage {
    pub id: usize,
    pub debut: f64,
    pub sommet: f64,
    pub fin: f64,
    pub longueur: f64,
    /// 1 à droite, −1 à gauche.
    pub sens: f64,
    pub rayon_min: f64,
    pub angle: f64,
    pub vitesse_min: f64,
    /// 1 marqué, 2 serré, 3 épingle.
    pub difficulte: u8,
}
impl Virage {
    pub fn libelle(&self) -> &'static str {
        match (self.difficulte, self.sens > 0.) {
            (3, true) => "Épingle à droite",
            (3, false) => "Épingle à gauche",
            (2, true) => "Droite serrée",
            (2, false) => "Gauche serrée",
            (_, true) => "Droite marquée",
            (_, false) => "Gauche marquée",
        }
    }
}

/// Suite d'échantillons de même sens. `fin` dépasse `n` quand le virage enjambe la ligne.
#[derive(Clone, Copy)]
struct Lobe {
    debut: usize,
    fin: usize,
    sens: f64,
}
/// Courbures cumulées depuis la ligne, à droite puis à gauche.
struct Cumuls {
    n: usize,
    tables: [Vec<f64>; 2],
}
impl Cumuls {
    fn integrale(&self, sens: f64, a: usize, b: usize) -> f64 {
        let table = &self.tables[usize::from(sens <= 0.)];
        let cumul = |i: usize| (i / self.n) as f64 * table[self.n] + table[i % self.n];
        cumul(b) - cumul(a)
    }
    /// Réunit les lobes de même sens séparés d'au plus 36 m presque droits, raccord de fin de tour compris.
    fn fusionner(&self, liste: &mut Vec<Lobe>, axe: &Axe) {
        let mut i = 0;
        while liste.len() > 1 && i < liste.len() - usize::from(axe.ouvert) {
            let j = (i + 1) % liste.len();
            let (a, b) = (liste[i], liste[j]);
            let decalage = if j == 0 { self.n } else { 0 };
            let debut = b.debut + decalage;
            i += 1;
            // Au tour suivant, la fin d'un lobe peut déjà dépasser le début de l'autre.
            let ecart = debut as f64 - a.fin as f64;
            if a.sens != b.sens || ecart * axe.pas > 36. {
                continue;
            }
            // Une vraie inversion dépasse le seuil : la courbure se compte en valeur absolue.
            if self.integrale(1., a.fin, debut) + self.integrale(-1., a.fin, debut) > 0.08 {
                continue;
            }
            liste[i - 1].fin = b.fin + decalage;
            liste.remove(j);
            i = 0;
        }
    }
}

/// Virages du circuit, dans l'ordre des abscisses. Vide si la grille est invalide.
pub fn planifier(axe: &Axe) -> Vec<Virage> {
    let (l, pas, k) = (axe.longueur, axe.pas, axe.courbure);
    let segments = axe.n.saturating_sub(usize::from(axe.ouvert));
    if segments < 3
        || k.len() != axe.n
        || !l.is_finite()
        || l <= 0.
        || !pas.is_finite()
        || pas <= 0.
        || (segments as f64 * pas - l).abs() > 0.001
    {
        return Vec::new();
    }
    let arrivee = if axe.ouvert && axe.arrivee.is_finite() {
        borner(axe.arrivee, 0., l)
    } else {
        l
    };
    let n = segments.min((arrivee / pas).ceil() as usize);
    let abscisse = |i: f64| {
        if axe.ouvert {
            min(i * pas, arrivee)
        } else {
            ramener(i * pas, l)
        }
    };

    // Le bord large (350 m de rayon) garde les raccords d'entrée ; la sélection vient après.
    let mut cumuls = Cumuls {
        n,
        tables: [vec![0.; n + 1], vec![0.; n + 1]],
    };
    let mut lobes = Vec::new();
    let mut ouvert: Option<Lobe> = None;
    for i in 0..=n {
        let c = if i < n && k[i].is_finite() { k[i] } else { 0. };
        if i < n {
            let ds = if axe.ouvert {
                abscisse((i + 1) as f64) - abscisse(i as f64)
            } else {
                pas
            };
            for (table, c) in cumuls.tables.iter_mut().zip([c, -c]) {
                table[i + 1] = table[i] + max(0., c) * ds;
            }
        }
        let sens = if c.abs() >= 1. / 350. { signe(c) } else { 0. };
        if let Some(lobe) = ouvert.take_if(|o| o.sens != sens) {
            lobes.push(Lobe { fin: i, ..lobe });
        }
        if sens != 0. && ouvert.is_none() {
            ouvert = Some(Lobe {
                debut: i,
                fin: i + 1,
                sens,
            });
        }
    }
    cumuls.fusionner(&mut lobes, axe);
    lobes.retain(|v| cumuls.integrale(v.sens, v.debut, v.fin) >= 0.08);
    cumuls.fusionner(&mut lobes, axe);

    let mut virages = Vec::new();
    for v in lobes {
        let longueur = if axe.ouvert {
            abscisse(v.fin as f64) - abscisse(v.debut as f64)
        } else {
            (v.fin as f64 - v.debut as f64) * pas
        };
        let angle = cumuls.integrale(v.sens, v.debut, v.fin);
        let (mut maximum, mut vitesse_min) = (0., f64::INFINITY);
        for i in v.debut..v.fin {
            if k[i % n].is_finite() {
                maximum = max(maximum, k[i % n] * v.sens);
            }
            let vitesse = axe.vitesse.get(i % n).copied().unwrap_or(f64::NAN);
            if vitesse.is_finite() && vitesse > 0. {
                vitesse_min = min(vitesse_min, vitesse);
            }
        }
        if maximum < 1. / 180. || angle < 0.30 || longueur < 14. {
            continue;
        }
        // Centre du plus long plateau de courbure maximale.
        let (mut pic, mut taille, mut sommet) = (None, 0, v.debut as f64);
        for i in v.debut..=v.fin {
            if i < v.fin && k[i % n] * v.sens >= 0.98 * maximum {
                pic.get_or_insert(i);
            } else if let Some(debut) = pic.take()
                && i - debut > taille
            {
                taille = i - debut;
                sommet = (debut + i - 1) as f64 / 2.;
            }
        }
        let rayon_min = 1. / maximum;
        // Une épingle change aussi de direction : un coude à 90° reste « serré ».
        let difficulte = if rayon_min <= 45. && angle >= 2. {
            3
        } else if rayon_min <= RAYON_SERRE {
            2
        } else {
            1
        };
        if !vitesse_min.is_finite() {
            // Sans enveloppe de vitesse : la loi des circuits, sur le rayon de l'axe.
            let den = maximum - 1.55 * 0.00155;
            vitesse_min = if den <= 0. {
                86.
            } else {
                min(86., (1.55 * 9.81 / den).sqrt())
            };
        }
        virages.push(Virage {
            id: 0,
            debut: abscisse(v.debut as f64),
            sommet: abscisse(sommet),
            fin: abscisse(v.fin as f64),
            longueur,
            sens: v.sens,
            rayon_min,
            angle,
            vitesse_min,
            difficulte,
        });
    }
    virages.sort_by(|a, b| a.debut.total_cmp(&b.debut));
    for (id, v) in virages.iter_mut().enumerate() {
        v.id = id;
    }
    virages
}

/// Mesure d'une voiture. `progression` compte depuis le départ, `s` est l'abscisse sur le circuit.
#[derive(Clone, Copy, Debug)]
pub struct Position {
    pub s: f64,
    pub progression: f64,
    pub vitesse: f64,
    pub actif: bool,
    /// 1 si elle n'est pas finie.
    pub adherence: f64,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Annonce {
    pub virage: Virage,
    /// Passage sur la ligne : avec l'identifiant du virage, il distingue deux annonces.
    pub tour: i64,
    pub distance: f64,
    /// Distance arrondie à la dizaine.
    pub distance_affichee: f64,
    /// Première lecture de cette annonce.
    pub nouveau: bool,
}
#[derive(Clone, Copy, Debug)]
struct EnCours {
    virage: Virage,
    entree: f64,
    fin: f64,
    tour: i64,
}

/// Annonces d'un affichage : un suivi par écran, refait à chaque séance.
#[derive(Clone, Debug)]
pub struct Suivi {
    plan: Vec<Virage>,
    longueur: f64,
    ouvert: bool,
    depart: f64,
    maximum: f64,
    precedente: Option<f64>,
    decalage: f64,
    /// Dernier passage annoncé de chaque virage.
    annonces: Vec<Option<i64>>,
    actuelle: Option<EnCours>,
}
impl Suivi {
    pub fn nouveau(axe: &Axe) -> Self {
        let plan = planifier(axe);
        Self {
            annonces: vec![None; plan.len()],
            plan,
            longueur: axe.longueur,
            ouvert: axe.ouvert,
            depart: axe.depart,
            maximum: f64::NEG_INFINITY,
            precedente: None,
            decalage: 0.,
            actuelle: None,
        }
    }
    pub fn plan(&self) -> &[Virage] {
        &self.plan
    }

    /// Virage à annoncer, ou `None`. Une position absente efface l'annonce en cours.
    pub fn lire(&mut self, position: Option<&Position>) -> Option<Annonce> {
        self.actuelle = self.chercher(position);
        let EnCours {
            virage,
            entree,
            tour,
            ..
        } = self.actuelle?;
        let distance = max(0., entree - self.deroulee());
        let dernier = &mut self.annonces[virage.id];
        let nouveau = dernier.is_none_or(|d| tour > d);
        if nouveau {
            *dernier = Some(tour);
        }
        Some(Annonce {
            virage,
            tour,
            distance,
            distance_affichee: max(0., arrondi(distance / 10.) * 10.),
            nouveau,
        })
    }
    /// Progression déroulée de la dernière mesure.
    fn deroulee(&self) -> f64 {
        let p = self.precedente.unwrap_or(f64::NAN);
        if self.ouvert { p } else { p + self.decalage }
    }
    fn chercher(&mut self, position: Option<&Position>) -> Option<EnCours> {
        let l = self.longueur;
        let &Position {
            s,
            progression,
            vitesse,
            actif,
            adherence,
        } = position?;
        if !s.is_finite()
            || !progression.is_finite()
            || !vitesse.is_finite()
            || self.plan.is_empty()
        {
            return None;
        }
        let avant = self.precedente.map(|_| self.deroulee());
        // Déroule les passages de la ligne dans les deux sens, à moins d'un demi-tour par mesure.
        if let Some(precedente) = self.precedente
            && !self.ouvert
            && (0. ..=l).contains(&precedente)
            && (0. ..=l).contains(&progression)
        {
            let delta = progression - precedente;
            if delta < -l / 2. {
                self.decalage += l;
            } else if delta > l / 2. {
                self.decalage -= l;
            }
        }
        self.precedente = Some(if self.ouvert {
            borner(progression, 0., l)
        } else {
            progression
        });
        let p = self.deroulee();
        let recul = avant.is_some_and(|a| p < a - 0.25) || p < self.maximum - 0.75;
        self.maximum = max(self.maximum, p);
        // Les annonces faites restent en mémoire pendant un arrêt ou un recul : aucune ne se répète.
        if !actif || vitesse < 1.5 || recul {
            return None;
        }
        if let Some(a) = self.actuelle
            && p <= a.fin
            && p >= a.entree - 440.
        {
            return Some(a);
        }
        let s = if self.ouvert { s } else { ramener(s, l) };
        let mut prochain: Option<(&Virage, f64)> = None;
        for v in &self.plan {
            let d = if self.ouvert {
                v.debut - s
            } else {
                ramener(v.debut - s, l)
            };
            if d >= 0. && prochain.is_none_or(|(_, distance)| d < distance) {
                prochain = Some((v, d));
            }
        }
        let (virage, distance) = prochain?;
        let adherence = if adherence.is_finite() {
            borner(adherence, 0.2, 1.2)
        } else {
            1.
        };
        let v = borner(vitesse, 0., 120.);
        let cible = virage.vitesse_min * adherence.sqrt();
        // 1,8 s pour lire et réagir, puis freinage à 14 m/s² sur le sec.
        let freinage = max(0., v * v - cible * cible) / (28. * adherence);
        if distance > borner(30. + 1.8 * v + freinage, 70., 420.) {
            return None;
        }
        let entree = p + distance;
        let depart = if self.depart.is_finite() {
            self.depart
        } else {
            0.
        };
        Some(EnCours {
            virage: *virage,
            entree,
            fin: entree + ramener(virage.sommet - virage.debut, l),
            tour: if self.ouvert {
                0
            } else {
                arrondi((entree + depart - virage.debut) / l) as i64
            },
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::circuit::{CATALOGUE, Maths, fabriquer};

    #[test]
    fn grille_invalide_sans_virage() {
        let mut axe = Axe {
            longueur: 100.,
            pas: 1.,
            n: 0,
            ouvert: true,
            depart: 0.,
            arrivee: 0.,
            courbure: &[],
            vitesse: &[],
        };
        assert!(planifier(&axe).is_empty());
        let droit = [0.; 101];
        (axe.n, axe.courbure) = (101, &droit);
        assert!(planifier(&axe).is_empty());
        assert!(Suivi::nouveau(&axe).lire(None).is_none());
    }
    #[test]
    fn une_annonce_par_virage_et_par_tour() {
        let c = fabriquer(&CATALOGUE[3], Maths::HOTE).unwrap();
        let mut suivi = Suivi::nouveau(&(&c).into());
        assert!(
            suivi
                .plan()
                .iter()
                .all(|v| v.rayon_min <= 180. && v.angle >= 0.30)
        );
        let mut nouvelles = 0;
        for i in 0..(c.longueur / 5.) as usize {
            let s = i as f64 * 5.;
            nouvelles += usize::from(
                (suivi.lire(Some(&Position {
                    s,
                    progression: s,
                    vitesse: 60.,
                    actif: true,
                    adherence: 1.,
                })))
                .is_some_and(|a| a.nouveau),
            );
        }
        assert!(nouvelles > 0 && nouvelles <= suivi.plan().len() + 1);
    }
}
