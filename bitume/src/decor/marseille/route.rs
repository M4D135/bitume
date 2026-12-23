//! Point du circuit le plus proche et ponts maçonnés de la Corniche.
use super::maths::*;
use crate::circuit::Parcours;
use std::collections::HashMap;

/// Axe du bassin du Vieux-Port, du quai des Belges aux forts : (−710, 90) rendu unitaire.
fn axe_bassin() -> [f64; 2] {
    let (dx, dz) = (-710., 90.);
    let l = hypot2(dx, dz);
    [dx / l, dz / l]
}

/// Pont maçonné : emprise de la BD TOPO, arches et pierre relevées. L'eau passe dessous.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pont {
    pub nom: &'static str,
    pub debut: f64,
    pub fin: f64,
    /// Hauteur des retombées des arches au-dessus de l'eau.
    pub naissance: f64,
    /// Abscisse du centre et portée.
    pub arches: &'static [[f64; 2]],
    pub pierre: V,
}
pub const PONTS_MACONNES: [Pont; 2] = [
    Pont {
        nom: "Pont de la Fausse-Monnaie",
        debut: 2844.5,
        fin: 2892.,
        naissance: 6.0,
        arches: &[[2855.5, 10.], [2868., 10.], [2880.5, 10.]],
        pierre: [0.80, 0.76, 0.67],
    },
    Pont {
        nom: "Pont à une arche de la Corniche",
        debut: 3115.,
        fin: 3145.5,
        naissance: 4.0,
        arches: &[[3126., 6.]],
        pierre: [0.74, 0.71, 0.64],
    },
];
/// Prolongement des culées dans le mur de soutènement voisin.
pub(super) const PONT_MARGE: f64 = 6.;
pub(super) fn sur_pont_maconne(s: f64) -> bool {
    (PONTS_MACONNES.iter()).any(|p| s >= p.debut - PONT_MARGE && s <= p.fin + PONT_MARGE)
}

const CASE: f64 = 360.;
/// Un échantillon sur deux du circuit, rangé par cases de 360 m. Une question lit sept cases sur sept.
pub(super) struct Route<'a> {
    pub c: &'a Parcours,
    cases: HashMap<(i64, i64), Vec<u32>>,
    bassin: [f64; 2],
}
/// Place d'un point par rapport au circuit.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Place {
    pub indice: usize,
    /// Écart signé : positif côté mer.
    pub d: f64,
    /// Distance à l'échantillon le plus proche.
    pub distance: f64,
    pub y_route: f64,
    /// Altitude de la route, moyennée sur 320 m autour du point.
    pub y_douce: f64,
    pub s: f64,
}
impl<'a> Route<'a> {
    pub fn nouvelle(c: &'a Parcours) -> Self {
        let mut cases: HashMap<_, Vec<_>> = HashMap::new();
        for i in (0..c.n).step_by(2) {
            let cle = (
                (c.x[i] / CASE).floor() as i64,
                (c.z[i] / CASE).floor() as i64,
            );
            cases.entry(cle).or_default().push(i as u32);
        }
        Self {
            c,
            cases,
            bassin: axe_bassin(),
        }
    }
    pub fn situer(&self, x: f64, z: f64) -> Place {
        let c = self.c;
        let carre = |i: usize| {
            let (dx, dz) = (c.x[i] - x, c.z[i] - z);
            dx * dx + dz * dz
        };
        let (cx, cz) = ((x / CASE).floor() as i64, (z / CASE).floor() as i64);
        let (mut meilleur, mut d2_min) = (None, 1e18);
        let (mut somme, mut poids) = (0., 0.);
        for dx in -3..=3 {
            for dz in -3..=3 {
                let cle = (cx.wrapping_add(dx), cz.wrapping_add(dz));
                for &i in self.cases.get(&cle).into_iter().flatten() {
                    let i = i as usize;
                    let d2 = carre(i);
                    if d2 < d2_min {
                        d2_min = d2;
                        meilleur = Some(i);
                    }
                    if d2 < 320. * 320. {
                        let w = 1. / ((d2 + 160.) * (d2 + 160.));
                        somme += c.y[i] * w;
                        poids += w;
                    }
                }
            }
        }
        if meilleur.is_none() {
            for i in (0..c.n).step_by(4) {
                let d2 = carre(i);
                if d2 < d2_min {
                    d2_min = d2;
                    meilleur = Some(i);
                }
            }
        }
        // Voisins impairs compris. La borne suit le meilleur échantillon : la recherche peut dépasser deux rangs.
        let mut i = meilleur.unwrap_or(0);
        let mut k = i.saturating_sub(2);
        while k <= (i + 2).min(c.n - 1) {
            let d2 = carre(k);
            if d2 < d2_min {
                d2_min = d2;
                i = k;
            }
            k += 1;
        }
        let (suivant, precedent) = ((i + 1).min(c.n - 1), i.saturating_sub(1));
        let (tx, tz) = (c.x[suivant] - c.x[precedent], c.z[suivant] - c.z[precedent]);
        let tl = hypot2(tx, tz);
        let tl = if tl == 0. || tl.is_nan() { 1. } else { tl };
        let (rx, rz) = (-tz / tl, tx / tl);
        let mut d = (x - c.x[i]) * rx + (z - c.z[i]) * rz;
        // Avant le départ, l'écart se mesure sur l'axe du bassin, avec un fondu sur 60 m.
        if i == 0 {
            let avant = -((x - c.x[0]) * tx + (z - c.z[0]) * tz) / tl;
            if avant > 0. {
                let bassin = -(x - c.x[0]) * self.bassin[1] + (z - c.z[0]) * self.bassin[0];
                d = melange(d, bassin, lisse(0., 60., avant));
            }
        }
        Place {
            indice: i,
            d,
            distance: d2_min.sqrt(),
            y_route: c.y[i],
            y_douce: if poids > 0. { somme / poids } else { c.y[i] },
            s: i as f64 * c.pas,
        }
    }
}
