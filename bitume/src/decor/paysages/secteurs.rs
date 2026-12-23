//! Paysages successifs d'un même parcours : `secteurs` de `src/saisons.js` et `secteursDesLieux` de `src/decor.js`.
use crate::circuit::{Parcours, min};
use crate::decor::calcul::ramener;
use std::sync::Arc;

/// Portion déclarée d'un parcours mixte. Une fin avant le début passe par la ligne de départ.
#[derive(Clone, Debug, PartialEq)]
pub struct Troncon {
    pub theme: String,
    pub debut: f64,
    pub fin: f64,
    pub graine: Option<u32>,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Plage {
    pub debut: f64,
    pub fin: f64,
    pub theme: String,
}
/// Découpage complet d'un tour : une plage pour chaque abscisse.
#[derive(Clone, Debug, PartialEq)]
pub struct Secteurs {
    pub plages: Vec<Plage>,
    /// Plage de chaque échantillon de l'axe.
    pub indices: Vec<u8>,
    longueur: f64,
    pas: f64,
}

/// Tronçons d'un parcours né d'un raccord ; vide sur un circuit à un seul paysage.
pub fn troncons(c: &Parcours) -> Vec<Troncon> {
    c.raccord
        .iter()
        .flat_map(|r| &r.troncons_themes)
        .map(|(t, zone)| Troncon {
            theme: t.theme.into(),
            debut: zone.debut,
            fin: zone.fin,
            graine: None,
        })
        .collect()
}

impl Secteurs {
    pub fn nouveau(c: &Parcours, troncons: &[Troncon]) -> Option<Self> {
        let l = c.longueur;
        if troncons.is_empty() || !(l > 0. && c.pas > 0.) || c.n == 0 {
            return None;
        }
        let parties: Vec<_> = troncons
            .iter()
            .filter(|t| !t.theme.is_empty() && t.debut.is_finite() && t.fin.is_finite())
            .collect();
        let repere = |v: f64| {
            if v >= 0. && v <= l { v } else { ramener(v, l) }
        };
        let mut bornes = Vec::new();
        for v in [0., l].into_iter().chain(
            parties
                .iter()
                .flat_map(|t| [repere(t.debut), repere(t.fin)]),
        ) {
            if !bornes.contains(&v) {
                bornes.push(v);
            }
        }
        bornes.sort_by(f64::total_cmp);
        let mut plages: Vec<Plage> = Vec::new();
        for b in bornes.windows(2) {
            let (debut, fin) = (b[0], b[1]);
            let milieu = (debut + fin) / 2.;
            let partie = parties.iter().find(|t| {
                let (a, b) = (repere(t.debut), repere(t.fin));
                if a <= b {
                    milieu >= a && milieu < b
                } else {
                    milieu >= a || milieu < b
                }
            });
            let theme = partie.map_or(&c.theme, |t| &t.theme);
            match plages.last_mut() {
                Some(p) if p.theme == *theme => p.fin = fin,
                _ => plages.push(Plage {
                    debut,
                    fin,
                    theme: theme.clone(),
                }),
            }
        }
        let mut p = 0;
        let indices = (0..c.n)
            .map(|i| {
                while p + 1 < plages.len() && i as f64 * c.pas >= plages[p].fin {
                    p += 1;
                }
                p as u8
            })
            .collect();
        Some(Self {
            plages,
            indices,
            longueur: l,
            pas: c.pas,
        })
    }
    /// Plage de l'échantillon `i`.
    pub fn plage(&self, i: usize) -> &Plage {
        let p = self.indices.get(i).copied().unwrap_or(0);
        &self.plages[usize::from(p)]
    }
    /// Plage à l'abscisse `s`, au mètre près.
    pub fn a(&self, s: f64) -> &Plage {
        let s = if s < 0. || s >= self.longueur {
            ramener(s, self.longueur)
        } else {
            s
        };
        let i = min((self.indices.len() - 1) as f64, (s / self.pas).floor());
        let mut p = usize::from(self.indices[i as usize]);
        while p + 1 < self.plages.len() && s >= self.plages[p].fin {
            p += 1;
        }
        &self.plages[p]
    }
}

/// Portion d'un parcours mixte où un paysage pose ses lieux.
#[derive(Clone, Debug, PartialEq)]
pub struct Secteur {
    pub theme: String,
    pub graine: Option<u32>,
    /// Échantillons de l'axe dans la portion.
    pub n: usize,
    pub decoupage: Arc<Secteurs>,
    premier: i64,
    debut: f64,
    fin: f64,
    tour: i64,
    longueur: f64,
}
impl Secteur {
    /// Échantillon à une fraction de la portion, décalé et rebouclé dans la portion.
    pub fn indice(&self, fraction: f64, decalage: i64) -> i64 {
        let n = self.n as i64;
        let dedans = ((fraction * n as f64).floor() as i64 + decalage).rem_euclid(n);
        (self.premier + dedans).rem_euclid(self.tour)
    }
    pub fn position(&self, fraction: f64, decalage: f64) -> f64 {
        let etendue = self.fin - self.debut;
        let dedans = ramener(fraction * etendue + decalage, etendue);
        ramener(self.debut + dedans, self.longueur)
    }
}

/// Portions où poser les lieux. `fenetre` : la Route sans fin prend ses tronçons tels quels, les autres parcours les
/// plages du découpage.
pub fn portions(
    c: &Parcours,
    troncons: &[Troncon],
    decoupage: &Arc<Secteurs>,
    fenetre: bool,
) -> Vec<Secteur> {
    let mut portions: Vec<Plage> = if fenetre {
        troncons
            .iter()
            .map(|t| Plage {
                debut: t.debut,
                fin: t.fin,
                theme: t.theme.clone(),
            })
            .collect()
    } else {
        decoupage.plages.clone()
    };
    // La première boucle peut traverser la ligne de départ.
    if let [premiere, .., derniere] = &portions[..]
        && !c.ouvert
        && premiere.theme == derniere.theme
    {
        let debut = derniere.debut - c.longueur;
        portions.pop();
        portions[0].debut = debut;
    }
    portions
        .into_iter()
        .filter_map(|p| {
            let premier = (p.debut / c.pas).ceil();
            let n = (p.fin / c.pas).ceil() - premier;
            (n > 0.).then(|| Secteur {
                graine: troncons
                    .iter()
                    .find(|t| t.theme == p.theme)
                    .and_then(|t| t.graine)
                    .or(c.graine),
                theme: p.theme,
                n: n as usize,
                decoupage: Arc::clone(decoupage),
                premier: premier as i64,
                debut: p.debut,
                fin: p.fin,
                tour: c.n as i64,
                longueur: c.longueur,
            })
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::circuit::{CATALOGUE, Maths, fabriquer};
    #[test]
    fn parcours_mixte_du_catalogue() {
        let def = CATALOGUE.iter().find(|d| !d.troncons.is_empty()).unwrap();
        let c = fabriquer(def, Maths::V8).unwrap();
        let troncons = troncons(&c);
        let s = Arc::new(Secteurs::nouveau(&c, &troncons).unwrap());
        assert_eq!(s.indices.len(), c.n);
        assert_eq!(s.a(-1.), s.a(c.longueur - 1.));
        let portions = portions(&c, &troncons, &s, false);
        for p in &portions {
            assert!((0..c.n as i64).contains(&p.indice(0.99, 7 * c.n as i64)));
            assert_eq!(s.a(p.position(0.5, 0.)).theme, p.theme);
        }
    }
}
