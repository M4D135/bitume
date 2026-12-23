//! Décor réel de Marseille : relief, bâti relevé, monuments, ponts et îles. Traduit de `src/marseille-decor.js`,
//! `marseille-bati.js` et `marseille-frioul.js`.
//!
//! [`Marseille::charger`] décode les relevés et bâtit les formes une fois ; [`Marseille::terrain`] donne le sol d'un
//! circuit, [`Marseille::poser`] ses objets.
mod bati;
mod donnees;
mod frioul;
mod maths;
mod objet;
mod pose;
mod releves;
mod route;
mod terrain;
#[cfg(test)]
mod tests;

pub use bati::{Bati, trianguler};
pub use donnees::{Batiment, Grille, batiments};
pub use frioul::Frioul;
pub use objet::{
    Arbre, FLOTTANTS, Forme, Groupe, Loin, Marqueur, Nappe, Objet, Origine, Pose, Solide, Surface,
};
pub use pose::{Outils, Qualite, ROCHERS_CALANQUES, ROCHERS_GALETS, Saison};
pub use route::{PONTS_MACONNES, Pont};
pub use terrain::{GrilleHabillage, Horizon, Reglages, Terrain};

use crate::circuit::{Parcours, Zone};

pub const NIVEAU_MER: f64 = -0.35;

/// Relevés et formes du décor. Sans relief, le sol est calculé ; sans bâti, des façades génériques le remplacent.
#[derive(Clone, Debug, Default)]
pub struct Marseille {
    pub relief: Option<Grille>,
    pub bati: Option<Bati>,
    pub frioul: Option<Frioul>,
}
impl Marseille {
    pub fn charger() -> Self {
        Self {
            relief: donnees::relief(),
            bati: Bati::charger(),
            frioul: Frioul::charger(),
        }
    }
    /// Formes à enregistrer auprès du moteur avant la première image.
    pub fn formes(&self) -> impl Iterator<Item = &Forme> {
        let bati = self.bati.iter().flat_map(Bati::formes);
        bati.chain(self.frioul.iter().flat_map(Frioul::formes))
    }
    /// Sol, îles et mer ; rien pour un autre circuit.
    pub fn terrain<'a>(&'a self, c: &'a Parcours, reglages: &Reglages) -> Option<Terrain<'a>> {
        (c.id == "marseille" && c.n > 0).then(|| Terrain::nouveau(c, self, reglages))
    }
    /// Objets du décor ; rien pour un autre circuit.
    pub fn poser(&self, c: &Parcours, outils: &Outils) -> Option<Pose> {
        (c.id == "marseille" && c.n > 1).then(|| pose::poser(self, c, outils))
    }
}

/// L'accotement `herbe` ou `jupe` s'interrompt sur les ponts, où l'eau passe dessous.
pub fn couper_accotement(c: &Parcours, s: f64, genre: &str) -> bool {
    c.id == "marseille"
        && matches!(genre, "herbe" | "jupe")
        && (route::sur_pont_maconne(s)
            || c.ponts.iter().any(|p| s > p.debut + 2. && s < p.fin - 2.))
}
/// Ouvrages propres à ce décor : les soutènements génériques ne s'y posent pas.
pub fn ouvrages(c: &Parcours) -> Vec<(&'static str, Zone)> {
    if c.id != "marseille" {
        return Vec::new();
    }
    (PONTS_MACONNES.iter())
        .map(|p| {
            let zone = Zone {
                debut: p.debut - route::PONT_MARGE,
                fin: p.fin + route::PONT_MARGE,
            };
            (p.nom, zone)
        })
        .collect()
}
