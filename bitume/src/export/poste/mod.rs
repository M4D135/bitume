//! Poste de pilotage : chaque pièce est modelée à sa place dans la voiture, en mètres.
pub mod cadrans;
pub mod coque;
pub mod cuve;
pub mod gants;
pub mod pilotage;
pub mod retroviseurs;
pub mod roue;
pub mod train;
pub mod volant;
use super::outils::{Triangle, V};

/// Pièce peinte d’un groupe animé.
#[derive(Clone, Debug)]
pub struct Peau {
    pub nom: String,
    pub triangles: Vec<Triangle>,
    pub mat: f64,
    pub couleur: V,
    pub groupe: String,
}
/// Ajoute une pièce vide et rend son rang.
fn ouvrir(
    peaux: &mut Vec<Peau>,
    nom: impl Into<String>,
    mat: f64,
    couleur: V,
    groupe: &str,
) -> usize {
    peaux.push(Peau {
        nom: nom.into(),
        triangles: Vec::new(),
        mat,
        couleur,
        groupe: groupe.into(),
    });
    peaux.len() - 1
}
