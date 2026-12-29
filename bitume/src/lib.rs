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
pub use ferro_route::natif;
pub mod pneus;
pub use ferro_route::son;

pub use ferro_route::composition;
#[cfg(target_os = "macos")]
pub mod metal;
pub use ferro_route::modele;

pub mod projection;
pub use ferro_route::reflet;
pub mod suspensions;
pub use ferro_route::visibilite;

pub mod chocs;
pub mod degats;
pub mod nez;
mod puissance;
pub mod secours;
pub use ferro_route::soleil;
#[cfg(target_os = "macos")]
pub mod soleil_jsc;
pub mod usure;

#[cfg(any(windows, target_os = "macos"))]
pub use ferro::manettes as manettes_ferro;

// Modules du portage intégral, un lot par agent.
pub mod animaux;
pub use ferro_route::bords;
pub use ferro_route::canopee;
pub mod catalogue_ferro;
pub mod championnat;
pub mod chaussee;
pub use ferro_route::chronometrage;
pub mod circuit;
pub mod conditions;
pub mod course;
pub use ferro_route::couverts;
pub mod decor;
pub use ferro_route::echappement;
pub mod export;
pub use ferro_route::faune;
pub mod ferroview;
pub use ferro_route::feu_moteur;
pub use ferro_route::geometrie_piste;
pub use ferro_route::gerbes;
pub use ferro_route::maillage;
pub mod main_pilote;
pub mod matieres_cockpit;
pub mod meteo;
pub use ferro_route::monde;
pub mod mouvements_stand;
pub mod obstacles;
pub mod physique;
pub mod pneus_reseau;
pub use ferro_route::pots;
pub mod public;
pub mod realisateur;
pub mod reseau;
pub mod route_sans_fin;
pub mod salon;
pub mod simulation;
pub mod solides;
pub mod son_direct;
pub mod strategie_stands;
pub mod tour;
pub mod trafic_civil;
pub mod types_natifs;
pub mod virages;
pub mod voiture;
