pub use ferro::carene;
pub mod track;
pub use track::{CIRCUITS, Circuit, Point};
pub const PROFIL: ferro::dynamics::Profil = ferro::dynamics::Profil {
    empattement: 2.85,
    repartition: 0.44,
    ralenti: 4000.,
    max_utile: 12800.,
    courbe: &[(4000., 0.62), (7000., 0.86), (10500., 1.), (12800., 0.88)],
    chute: 0.15,
    chute_largeur: 1.,
    marge: 1.,
    sensibilite: 0.06,
    charge_nominale: 1500.,
    v_suivi0: 2.,
    v_suivi1: 6.,
    mu_piste: 1.72,
    aero: 0.0022,
    braquage_meca: 0.38,
    alpha_av: 0.105,
};
pub mod conduite;
pub mod natif;
pub mod pneus;
pub mod son;

pub mod composition;
#[cfg(target_os = "macos")]
mod metal;
pub mod modele;

pub mod projection;
pub mod reflet;
pub mod suspensions;
pub mod visibilite;

pub mod chocs;
pub mod degats;
pub mod nez;
mod puissance;
pub mod secours;
pub mod soleil;
#[cfg(target_os = "macos")]
pub mod soleil_jsc;
pub mod usure;

#[cfg(any(windows, target_os = "macos"))]
pub use ferro::manettes as manettes_ferro;
