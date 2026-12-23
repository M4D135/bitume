//! Public des tribunes et des glissières : corps humains, places, tenues d'automne et lots de l'archive.
//!
//! Les équipes de stand n'ont rien ici : le fichier de construction ne contient aucun de leurs personnages.
mod anatomie;
mod foule;
pub mod maillages;
mod places;
mod tenues;
#[cfg(test)]
mod tests;

use crate::circuit::{Parcours, max, min};
use crate::export::animaux::bibliotheque::Plage;
pub use foule::Corps;

pub(crate) type V3 = [f64; 3];

/// Pose d'une instance de l'archive.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pose {
    pub p: V3,
    pub s: V3,
    pub r: V3,
    pub couleur: V3,
    pub matiere: f64,
}
/// Instances d'une même forme, dans la sphère qui les contient.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Lot {
    pub centre: V3,
    pub rayon: f64,
    pub plage: Plage,
    pub depart: u32,
    pub nombre: u32,
    /// 4 pour le mobilier et le sous-bois, 5 à 7 pour les niveaux du public.
    pub genre: u32,
}
/// Rôle d'un solide pour le public, qui s'assoit sur les gradins et s'abrite sous les toits.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Collision {
    Aucune,
    Gradin,
    Toit,
    Autre,
}
/// Boîte ou cylindre du décor, tourné de `cap` autour de la verticale.
#[derive(Clone, Copy, Debug)]
pub struct Solide {
    pub rond: bool,
    pub collision: Collision,
    pub p: V3,
    pub s: V3,
    pub cap: f64,
}
/// Tribune posée en (x, y, z) face à la piste, du côté −1 ou 1.
#[derive(Clone, Copy, Debug)]
pub struct Tribune {
    pub s: f64,
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub a: f64,
    pub cote: f64,
    pub recul: f64,
    pub longueur: f64,
    pub marches: f64,
    pub profondeur: f64,
    pub haut: f64,
    /// Toit sur piliers.
    pub couvert: bool,
}
/// Ce que le décor donne au public.
#[derive(Clone, Copy)]
pub struct Terrain<'a> {
    pub sol: &'a dyn Fn(f64, f64) -> f64,
    pub solides: &'a [Solide],
    /// Abscisses entre lesquelles le public se tient.
    pub enceinte: Option<[f64; 2]>,
    pub tribunes: &'a [Tribune],
    /// Abscisse et longueur de chaque stand.
    pub stands: &'a [[f64; 2]],
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Posture {
    Assis,
    Debout,
    Glissiere,
}
/// Place candidate, avec son tirage et sa chance d'être prise.
#[derive(Clone, Copy, Debug)]
struct Place {
    poids: f64,
    tirage: f64,
    enfant: bool,
    debout: bool,
    p: V3,
    chute: f64,
    cap: f64,
    s: f64,
    stature: f64,
    carrure: f64,
    abrite: bool,
}
/// Position, cap, avance, chute, taille et carrure ; graine, parties, traits, section et couleurs.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Spectateur {
    pub flottants: [f32; 8],
    pub entiers: [u32; 8],
}

/// Spectateurs d'un circuit en qualité haute, l'automne.
pub fn creer(c: &Parcours, terrain: &Terrain) -> Vec<Spectateur> {
    places::choisir(c, terrain)
}
fn borner(v: f64, a: f64, b: f64) -> f64 {
    max(a, min(b, v))
}
/// Transition douce, dans un sens comme dans l'autre.
fn lisse(a: f64, b: f64, x: f64) -> f64 {
    let t = borner((x - a) / (b - a), 0., 1.);
    t * t * (3. - 2. * t)
}
