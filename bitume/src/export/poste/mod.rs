//! Poste de pilotage : chaque pièce est modelée à sa place dans la voiture, en mètres.
pub mod aileron_arriere_a;
pub mod aileron_avant_a;
pub mod arbres;
pub mod bouquet_feuilles_or_b;
pub mod branche;
pub mod cadrans;
pub mod coque;
pub mod cuve;
pub mod derive_avant_a;
pub mod feuillage;
pub mod feuilles;
pub mod feuilles_route_c;
pub mod fougere_rousse_b;
pub mod gants;
pub mod glissiere;
pub mod gouttes;
pub mod herbe;
pub mod herbe_bord_c;
pub mod herbe_haute_seche_c;
pub mod jeune_arbre_b;
pub mod lisiere;
pub mod pilotage;
pub mod pneus;
pub mod retroviseurs;
pub mod rochers;
pub mod roue;
pub mod sousbois;
pub mod suspension;
pub mod train;
pub mod vibreur;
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
