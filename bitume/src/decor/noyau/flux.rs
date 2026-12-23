//! Chargement progressif du décor : prépare les lots par distance croissante aux points de vue.
use super::super::calcul::Vecteur;
use super::image::LotImage;
use crate::circuit::{Maths, max};
use std::collections::{HashMap, HashSet};

const TAILLE: f64 = 320.;
const PORTEE: f64 = 800.;
/// Déplacement d'une vue qui relance la recherche.
const SEUIL: f64 = 64.;

/// File des lots à préparer. L'appelant repasse à chaque image la même liste de lots.
#[derive(Clone, Debug)]
pub struct Flux {
    m: Maths,
    cases: HashMap<(i64, i64), Vec<usize>>,
    /// Lots trop larges pour une case.
    grands: Vec<usize>,
    /// Lots à portée, du plus proche au plus lointain, et leur distance.
    candidats: Vec<(usize, f64)>,
    curseur: usize,
    vues: Vec<Vecteur>,
}
fn plage(centre: f64, rayon: f64) -> std::ops::RangeInclusive<i64> {
    ((centre - rayon) / TAILLE).floor() as i64..=((centre + rayon) / TAILLE).floor() as i64
}
impl Flux {
    pub fn nouveau(m: Maths, lots: &[LotImage]) -> Self {
        let mut f = Self {
            m,
            cases: HashMap::new(),
            grands: Vec::new(),
            candidats: Vec::new(),
            curseur: 0,
            vues: Vec::new(),
        };
        for (i, l) in lots.iter().enumerate() {
            if !l.rayon.is_finite() || l.rayon > TAILLE * 2. {
                f.grands.push(i);
                continue;
            }
            for x in plage(l.centre[0], l.rayon) {
                for z in plage(l.centre[2], l.rayon) {
                    f.cases.entry((x, z)).or_default().push(i);
                }
            }
        }
        f
    }
    pub fn reinitialiser(&mut self) {
        self.vues.clear();
        self.candidats.clear();
        self.curseur = 0;
    }
    /// Distance d'une sphère à la plus proche des vues, si elle est à portée.
    fn distance(&self, lot: &LotImage, vues: &[Vecteur]) -> Option<f64> {
        let cote = PORTEE + lot.rayon;
        let mut meilleure = (f64::INFINITY, [0.; 3]);
        for v in vues {
            let d: Vecteur = std::array::from_fn(|k| lot.centre[k] - v[k]);
            if d.iter().any(|d| d.abs() > cote) {
                continue;
            }
            let d2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
            if d2 < meilleure.0 {
                meilleure = (d2, d);
            }
        }
        let (d2, [x, y, z]) = meilleure;
        let d = max(0., self.m.hypot3(x, y, z) - lot.rayon);
        (d2 != f64::INFINITY && !(d > PORTEE)).then_some(d)
    }
    fn recadrer(&mut self, lots: &[LotImage], vues: &[Vecteur]) {
        self.vues = vues.to_vec();
        self.curseur = 0;
        let mut proches: HashSet<usize> = self.grands.iter().copied().collect();
        for p in vues {
            for x in plage(p[0], PORTEE) {
                for z in plage(p[2], PORTEE) {
                    proches.extend(self.cases.get(&(x, z)).into_iter().flatten());
                }
            }
        }
        let mut candidats: Vec<_> = (proches.into_iter())
            .filter_map(|i| Some((i, self.distance(lots.get(i)?, vues)?)))
            .collect();
        candidats.sort_by(|a, b| a.1.total_cmp(&b.1).then(a.0.cmp(&b.0)));
        self.candidats = candidats;
    }
    /// Prépare au plus trois lots et rend la main quand le budget de l'image est dépensé.
    /// `horloge` est en millisecondes. `preparer` reçoit le rang d'un lot et si sa version lointaine suffit, et rend
    /// vrai s'il a chargé quelque chose.
    pub fn approcher(
        &mut self,
        lots: &[LotImage],
        vues: &[Vecteur],
        dt: f64,
        mut horloge: impl FnMut() -> f64,
        mut preparer: impl FnMut(usize, bool) -> bool,
    ) {
        let carre = |v: f64| self.m.puissance(v, 2.);
        let bouge = vues.len() != self.vues.len()
            || vues.iter().zip(&self.vues).any(|(p, q)| {
                carre(p[0] - q[0]) + carre(p[1] - q[1]) + carre(p[2] - q[2]) >= SEUIL * SEUIL
            });
        if bouge {
            self.recadrer(lots, vues);
        }
        if self.curseur >= self.candidats.len() {
            return;
        }
        // Un lot visible au moins est servi, même après un changement brusque de caméra.
        let fin = horloge() + if dt > 1. / 55. { 0.32 } else { 1.15 };
        let mut charges = 0;
        while let Some(&(i, d)) = self.candidats.get(self.curseur) {
            self.curseur += 1;
            let bascule = lots.get(i).map_or(0., |l| l.bascule);
            let bascule = if bascule == 0. || bascule.is_nan() {
                240.
            } else {
                bascule
            };
            if preparer(i, d > bascule + SEUIL * 2.) {
                charges += 1;
            }
            if charges >= 3 || !(horloge() < fin) {
                break;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn lot(x: f64, rayon: f64) -> LotImage {
        LotImage {
            centre: [x, 0., 0.],
            rayon,
            ..LotImage::default()
        }
    }
    #[test]
    fn les_plus_proches_d_abord() {
        let lots = [
            lot(500., 10.),
            lot(50., 10.),
            lot(3000., 10.),
            lot(300., 700.),
        ];
        let mut flux = Flux::nouveau(Maths::V8, &lots);
        let mut vus = Vec::new();
        for _ in 0..4 {
            flux.approcher(
                &lots,
                &[[0.; 3]],
                0.01,
                || 0.,
                |i, loin| {
                    vus.push((i, loin));
                    true
                },
            );
        }
        assert_eq!(vus, [(3, false), (1, false), (0, true)]);
        flux.reinitialiser();
        flux.approcher(&lots, &[], 0.01, || 0., |_, _| panic!("aucune vue"));
    }
}
