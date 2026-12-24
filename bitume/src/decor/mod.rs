//! Générateurs du décor visuel.
mod calcul;
mod nappe;
mod objet;

pub mod batiments;
pub mod bord_piste;
pub mod bosquets;
pub mod botanique;
pub mod cache_relief;
pub mod ferro_monde;
pub mod forets;
pub mod lieux;
pub mod lisiere;
pub mod marseille;
pub mod noyau;
pub mod ovale;
pub mod paysages;
pub mod signalisation;
pub mod vegetation;

pub use calcul::{Cadre, angles, base, cadre, hauteur_route};
pub use nappe::{Nappe, PlageSoutenement};
pub use objet::{
    Emprise, EmpriseStand, Lointain, Lot, MaillageSolide, Marqueur, Masque, Mobile, Objet,
    PartieArbre, Repere, Solide, Triangle,
};

/// Échantillon de l'axe le plus proche d'un point. Sans échantillon dans la portée, `i` est absent et `d` infini.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Proche {
    pub i: Option<usize>,
    pub d: f64,
}
/// Recherche dans l'index de l'axe : x, z et portée.
pub type Interroger<'a> = dyn Fn(f64, f64, f64) -> Proche + 'a;

/// Limites de la chaussée à gauche et à droite, une valeur par échantillon.
#[derive(Clone, Copy, Debug)]
pub struct Limites<'a> {
    pub g: &'a [f64],
    pub d: &'a [f64],
}
impl Limites<'_> {
    /// `limite || defaut` de l'original.
    fn ou(v: &[f64], i: usize, defaut: f64) -> f64 {
        v.get(i)
            .copied()
            .filter(|v| !v.is_nan() && *v != 0.)
            .unwrap_or(defaut)
    }
    fn gauche(&self, i: usize, defaut: f64) -> f64 {
        Self::ou(self.g, i, defaut)
    }
    fn droite(&self, i: usize, defaut: f64) -> f64 {
        Self::ou(self.d, i, defaut)
    }
}

/// Sol dessiné du circuit, vu par les poseurs.
pub trait Terrain {
    fn sol(&self, x: f64, z: f64) -> f64;
    fn niveau_eau(&self) -> Option<f64> {
        None
    }
    /// Nappes du relief ; `None` quand le terrain n'a qu'une fonction d'altitude.
    fn nappes(&self) -> Option<&[Nappe]> {
        None
    }
    fn nappes_route(&self) -> &[Nappe] {
        &[]
    }
    fn lagon(&self) -> Option<&paysages::lagon::Reperes> {
        None
    }
    /// Niveau de l'eau à cet endroit, NaN à sec.
    fn niveau_eau_a(&self, _x: f64, _z: f64) -> f64 {
        f64::NAN
    }
}

/// Ce que l'assemblage du décor prête à un poseur.
pub struct Outils<'a> {
    pub terrain: &'a dyn Terrain,
    pub limites: Limites<'a>,
    pub interroger: &'a Interroger<'a>,
    /// Palier de construction léger.
    pub leger: bool,
    pub neige: bool,
    /// Portion d'un circuit à plusieurs paysages.
    pub secteur: Option<&'a paysages::secteurs::Secteur>,
    /// Reçoit chaque groupe d'objets, dans l'ordre de pose.
    pub ajouter: &'a mut dyn FnMut(Lot),
}
