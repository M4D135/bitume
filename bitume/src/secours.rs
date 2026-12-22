//! Dépannage local des pilotes p65. État de chaque voiture dans la simulation,
//! jamais d'horloge de présentation ni de temporisateur commun aux joueurs.
mod minuterie;
use crate::degats::Degats;
pub use minuterie::{Action, Entree, Etat, Mode};

pub const RELANCE: f64 = 50. / 3.6;
pub const PROTECTION: f64 = 3.;

impl Mode {
    /// Même ordre que le sélecteur de réalisme Mac/Windows. Les rivaux et les
    /// salons gardent leur règlement initial, sans avantage local sur le réseau.
    pub fn profil(niveau: f64, pilote: bool, reseau: bool) -> Self {
        if reseau || !pilote || niveau == 2. {
            Self::Simulation
        } else if niveau == 0. {
            Self::Arcade
        } else {
            Self::Sport
        }
    }
}

#[derive(Default, Debug, Clone, Copy)]
pub struct Contexte {
    pub course: bool,
    pub termine: bool,
    pub stands: bool,
    pub panne: bool,
    pub distant: bool,
    pub accident: bool,
    pub protection: f64,
    pub sauter: bool,
    pub incendie_thermique: bool,
}

impl Contexte {
    pub fn commande(self, d: &Degats, mut entree: Entree) -> Entree {
        entree.active = self.course
            && !self.termine
            && !self.stands
            && !self.panne
            && !self.distant
            && !self.incendie_thermique;
        entree.choc = self.accident || d.casse || d.une_roue_perdue();
        entree.protege = self.protection > 0.;
        if self.sauter {
            entree.gaz = 0.;
        }
        entree
    }
}
/// Une relance ne crédite ni distance ni carburant, ne change pas les pneus
/// et ne restaure jamais une voiture saine à une valeur inférieure.
pub fn depanner(d: &mut Degats, action: Action) {
    if action == Action::Reparer || (action == Action::Replacer && d.sante() < 0.75) {
        d.casse = false;
        d.roues = [false; 4];
        // La santé de caisse vaut 1 − 0,4 × perte d’adhérence − 0,2 ×
        // excès de traînée, chaque terme étant normalisé sur 0,08.
        // On conserve l'aspect de la caisse. Le moteur repart à pleine puissance.
        d.adher = 0.97;
        d.trainee = 1.04;
    }
}

/// Masques des cinq formes physiques d'une monoplace. La coque garde le
/// sol et les obstacles, les pneus conservent leurs sondes de suspension.
/// La voiture ne traverse jamais le rail ni la piste.
pub fn masques(protege: bool) -> [u32; 2] {
    const SOL: u32 = 1;
    const OBSTACLE: u32 = 2;
    const VOITURE: u32 = 4;
    const DEBRIS: u32 = 8;
    let roues = if protege {
        OBSTACLE
    } else {
        OBSTACLE | VOITURE | DEBRIS
    };
    [SOL | roues, roues]
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::chocs::{Localisation, Zone};
    #[test]
    fn choix_natif_et_pas_de_secours_en_ligne() {
        for (n, m) in [
            (0., Mode::Arcade),
            (1., Mode::Sport),
            (2., Mode::Simulation),
            (f64::NAN, Mode::Sport),
        ] {
            assert_eq!(Mode::profil(n, true, false), m);
            assert_eq!(Mode::profil(n, true, true), Mode::Simulation);
            assert_eq!(Mode::profil(n, false, false), Mode::Simulation);
        }
        assert_eq!(Mode::default(), Mode::Sport);
    }
    #[test]
    fn choc_visuel_et_service_arcade() {
        let mut d = Degats {
            visuel: true,
            ..Default::default()
        };
        let impact = Localisation {
            zone: Zone::Avant,
            front: true,
            cote: -1.,
            oblique: 0.3,
            roue: Some(0),
        };
        for _ in 0..3 {
            assert!(d.choc(46., Some(impact)).is_empty());
            assert_eq!(d.sante(), 1.);
            assert!(!d.casse && !d.une_roue_perdue());
            assert!(d.zones.avant > 0. && d.teinte > 0.);
            d.reparer();
            assert!(d.visuel);
            assert_eq!(d.zones.avant, 0.);
        }
    }
    #[test]
    fn sport_et_stands() {
        let mut d = Degats::default();
        d.choc(40., None);
        d.zones.avant = 0.93;
        let avant = d.zones;
        depanner(&mut d, Action::Reparer);
        assert!((d.sante() - 0.75).abs() < 1e-12);
        assert!(!d.casse && !d.une_roue_perdue());
        assert_eq!(d.zones, avant);
        d.reparer();
        assert_eq!(d, Degats::default());
        depanner(&mut d, Action::Replacer);
        assert_eq!(d, Degats::default());
    }
    #[test]
    fn securite_physique() {
        assert_eq!(masques(true), [3, 2]);
        assert_eq!(masques(false), [15, 14]);
        assert_eq!(RELANCE * 3.6, 50.);
    }
}
