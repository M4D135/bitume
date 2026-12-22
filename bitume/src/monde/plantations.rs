//! Lisière boisée et rives herbeuses.
use super::calcul::{Calcul, V3, distance, max, min, produit_scalaire};
use super::piste::{Circuit, Point};
use super::{Abords, Biome, Hasard, Lot, Monde, Plante, Rive, Semis, Tranche};
use ferro_rendu::V4;
use std::cmp::Ordering;
use std::collections::HashMap;

/// Tour complet, avec l'arrondi à deux décimales de l'original.
#[allow(clippy::approx_constant)]
const TOUR: f32 = 6.28;

/// Grille de proximité : pas de tronc dans un virage voisin.
pub(super) struct Voisinage<'a> {
    points: &'a [Point],
    cases: HashMap<u64, Vec<usize>>,
}
impl<'a> Voisinage<'a> {
    pub fn nouveau<C: Calcul>(points: &'a [Point]) -> Self {
        let mut cases = HashMap::<_, Vec<_>>::new();
        for (i, p) in points.iter().enumerate() {
            cases.entry(Self::cle::<C>(p.axe())).or_default().push(i);
        }
        Self { points, cases }
    }
    fn cle<C: Calcul>(p: V3) -> u64 {
        let case = |x: f32| u64::from(C::entier((x / 24.).floor()));
        case(p.x) << 32 | case(p.z)
    }
    fn libre<C: Calcul>(&self, p: V3) -> bool {
        let mut cases = (-1..=1).flat_map(|i| (-1..=1).map(move |j| (i, j)));
        !cases.any(|(i, j)| {
            let cle = Self::cle::<C>(p + V3::new(i as f32 * 24., 0., j as f32 * 24.));
            self.cases.get(&cle).into_iter().flatten().any(|&k| {
                let q = &self.points[k];
                let delta = V3 {
                    y: 0.,
                    ..q.axe() - p
                };
                produit_scalaire(delta, delta) < C::carre(q.demi_largeur + 3.4)
            })
        })
    }
}

impl Monde {
    #[allow(clippy::too_many_arguments)]
    pub(super) fn planter<C: Calcul>(
        &mut self,
        c: &Circuit,
        site: Option<&Abords>,
        voisinage: &Voisinage,
        hasard: &mut Hasard,
        biome: &Biome,
        &Tranche { s, t, .. }: &Tranche,
        &Rive { pa, pb, da, .. }: &Rive,
        cote: f32,
    ) {
        if site.is_some_and(|a| a.couvert(s, 12.) || a.nx < 2) {
            return;
        }
        let retrait = if site.is_some_and(|a| a.stands(s, 48.) || s < 225. || s > c.longueur - 100.)
        {
            28.
        } else {
            0.
        };
        let alpin = biome.alpin;
        // Altitude du pied, ou rien si le relief s'écarte trop de la piste.
        let pied = |a: &Abords, p: V3| {
            let sol = a.altitude::<C>(p.x, p.z);
            let loin = (sol - p.y).abs() > 42.;
            (!loin).then_some(sol)
        };
        let mut u = (s / 1.1).ceil() * 1.1;
        while u < t {
            let ici = u;
            if u + 1.1 == u {
                break;
            }
            u += 1.1;
            let couvert = C::somme(
                0.17,
                (ici * 0.27).sin(),
                C::somme(0.21, C::somme(ici, 0.116, cote).sin(), 0.75),
            );
            if hasard.tirer() > self.densite * couvert {
                continue;
            }
            let dist = C::somme(hasard.tirer(), 18., retrait + 5.8);
            let mut p = C::plus(C::plus(pa, pb - pa, (ici - s) / (t - s)), da, dist);
            if !voisinage.libre::<C>(p) {
                continue;
            }
            let h = C::somme(hasard.tirer(), 16., if alpin { 10. } else { 8. });
            match site {
                Some(a) => match pied(a, p) {
                    Some(sol) => p.y = sol - 0.70,
                    None => continue,
                },
                None => {
                    let talus = if dist < 16. {
                        (dist - 5.) * 0.11
                    } else {
                        C::somme(-0.17, dist - 16., 1.28)
                    };
                    p.y += talus - 1.;
                }
            }
            let angle = hasard.tirer() * TOUR;
            let largeur = C::somme(hasard.tirer(), 0.34, if alpin { 0.38 } else { 0.64 });
            let essence = if alpin { 1. } else { 0. };
            self.arbres.push(Plante {
                p: p.avec(h),
                d: V4([angle, largeur, hasard.tirer(), essence]),
            });
            // Un sous-bois irrégulier entre le rail et les fûts, et une seconde strate plus
            // haute dans les trouées derrière les premiers feuillus.
            for (ecart, base, hauteur, socle) in
                [(2.5, 4.7, 1.75, 0.64), (7., 7., 4.7, 2.), (7., 15., 8., 4.)]
            {
                let recul = C::somme(hasard.tirer(), ecart, base) + retrait;
                let mut b = C::plus(C::plus(pa, pb - pa, hasard.tirer()), da, recul);
                let hauteur = C::somme(hasard.tirer(), hauteur, socle);
                if !voisinage.libre::<C>(b) {
                    continue;
                }
                match site {
                    Some(a) => match pied(a, b) {
                        Some(sol) => b.y = C::somme(-hauteur, 0.22, sol),
                        None => continue,
                    },
                    None => b.y += C::somme(-hauteur, 0.25, min((recul - 5.) * 0.11, 1.3)),
                }
                let angle = hasard.tirer() * TOUR;
                let largeur = C::somme(hasard.tirer(), 0.75, 1.17);
                self.arbres.push(Plante {
                    p: b.avec(hauteur),
                    d: V4([angle, largeur, hasard.tirer(), 2.]),
                });
            }
        }
    }

    /// Prairie d'un décor construit. Une bande utilise les quatre sommets du sol.
    pub(super) fn rives<C: Calcul>(&mut self, site: &Abords) -> Result<(), String> {
        if site.pigments.len() != site.bandes.len() {
            return Err("Palettes des rives incomplètes".into());
        }
        for (rive, pigments) in site.bandes.iter().zip(&site.pigments) {
            let &super::BandeHerbe { a, b, c, d } = rive;
            let centre = (a + b + c + d) * 0.25;
            let longueur = 0.5 * (distance(a, d) + distance(b, c));
            let largeur = 0.5 * (distance(a, b) + distance(d, c));
            if largeur < 0.05 || longueur < 0.05 {
                continue;
            }
            let suite = |l: &Lot| {
                l.brins != 0
                    && distance(centre, l.centre).partial_cmp(&10.) != Some(Ordering::Greater)
            };
            if !self.lots.last().is_some_and(suite) {
                self.lots.push(Lot {
                    centre,
                    prairie: self.prairie.len(),
                    ..Lot::default()
                });
            }
            let nb = ((longueur * 1.35).ceil() as i32).max(1);
            if let Some(l) = self.lots.last_mut() {
                for v in [a, b, c, d] {
                    l.rayon_herbe = max(l.rayon_herbe, distance(l.centre, v) + 1.);
                }
                l.brins += nb as usize;
            }
            let (da, db) = ((b - a) / 4.3, (c - d) / 4.3);
            let total = nb as f32;
            for q in 0..nb {
                let u = q as f32 / total;
                self.pigments.push(*pigments);
                // q et nb retrouvent la diagonale du maillage dans `herbe`.
                self.prairie.push(Semis {
                    p: C::plus(a, d - a, u).avec(0.),
                    d: C::plus(da, db - da, u).avec(q as f32),
                    a: ((d - a) / total).avec(total),
                    db: ((db - da) / total).avec(0.),
                });
            }
        }
        Ok(())
    }
}
