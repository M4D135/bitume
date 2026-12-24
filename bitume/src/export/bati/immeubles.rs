//! Bâti de Marseille pour Metal et Direct3D 11 (`natif/macos/bati.cjs`).
use super::formes::Formes;
use super::releve::Fiche;
use super::ville::Arbre;
use crate::circuit::Parcours;
use crate::decor::Objet;

pub struct Entree<'a> {
    pub c: &'a Parcours,
    pub reperes: &'a [&'a Objet],
    pub formes: &'a Formes,
    pub arbres: &'a [Arbre],
    pub complement: &'a [Fiche],
    pub terrain: &'a dyn Fn(f64, f64) -> Option<f64>,
}
#[derive(Default)]
pub struct Stats {}
impl Stats {
    pub fn journal(&self, _id: &str, _reperes: usize, _octets: usize) -> String {
        String::new()
    }
}
pub struct Bati {
    pub brut: Vec<u8>,
    pub stats: Stats,
}
pub fn construire(_e: &Entree) -> Result<Bati, String> {
    Err("à écrire".into())
}
