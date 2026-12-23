//! Fougères et litière des circuits de forêt. Les herbes, fleurs, taillis et arbres poussent sur place dans le jeu.
mod ecologie;
mod formes;
mod plantation;
#[cfg(test)]
mod tests;

use crate::circuit::max;
use crate::export::animaux::bibliotheque::Bibliotheque;
use crate::export::public::{Lot, Pose};
pub use ecologie::{Ecologie, Richesse};
use ferro::fmath::hypot3;
pub use formes::{fougere, terreau};
pub use plantation::sous_bois;

/// Plants d'une même forme sur 420 m de tracé.
#[derive(Clone, Debug, PartialEq)]
pub struct Bosquet {
    pub forme: Forme,
    pub plants: Vec<Pose>,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Forme {
    Fougere,
    Humus,
}
impl Forme {
    pub fn nom(self) -> &'static str {
        match self {
            Self::Fougere => "fougeres-val",
            Self::Humus => "humus-val",
        }
    }
}
/// Ajoute un lot par bosquet à l'archive, et les deux formes à la bibliothèque commune.
pub fn grouper(
    b: &mut Bibliotheque,
    bosquets: &[Bosquet],
    lots: &mut Vec<Lot>,
    poses: &mut Vec<Pose>,
) {
    for l in bosquets {
        // Teinte 1 : l'hiver cache ensemble fronde et litière.
        let forme = match l.forme {
            Forme::Fougere => b.enregistrer(l.forme.nom(), &fougere(), 1),
            Forme::Humus => b.enregistrer(l.forme.nom(), &terreau(), 1),
        };
        let n = l.plants.len() as f64;
        let centre: [f64; 3] =
            std::array::from_fn(|j| l.plants.iter().fold(0., |s, o| s + o.p[j]) / n);
        let portee = |o: &Pose| {
            let [x, y, z] = std::array::from_fn(|j| o.p[j] - centre[j]);
            hypot3(x, y, z) + forme.rayon * max(max(o.s[0], o.s[1]), o.s[2])
        };
        lots.push(Lot {
            centre,
            rayon: l.plants.iter().map(portee).fold(-f64::INFINITY, max),
            plage: forme.plage,
            depart: poses.len() as u32,
            nombre: l.plants.len() as u32,
            genre: 4,
        });
        poses.extend(&l.plants);
    }
}
