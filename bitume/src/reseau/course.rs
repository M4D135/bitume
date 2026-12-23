//! Ce que le jeu en ligne lit et écrit de la course. La course remplit ces états, appelle le réseau, puis reprend
//! ce qui a changé. Un nombre absent dans l'original vaut `None`.
use crate::{
    conduite::Pneus, couverts::math::ou_zero, feu_moteur::FeuMoteur, meteo::math::cos,
    pneus::EtatPneus, track::Circuit,
};
use std::f64::consts::PI;

/// `B.course.STANDS`, partagé avec la course.
pub const RESERVOIR: f64 = 72.;
pub const DEBIT: f64 = 4.;
pub const BRANCHEMENT: f64 = 0.27;
pub const DEBRANCHEMENT: f64 = 0.72;
/// Vitesse sous laquelle la voiture est arrêtée au box, en m/s.
pub const ARRET: f64 = 0.35;

/// Cap et courbure de l'axe de la piste.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Axe {
    pub cap: f64,
    pub courbure: f64,
}
pub trait Piste {
    fn longueur(&self) -> f64;
    fn ouvert(&self) -> bool;
    /// `circuit.echantillon`
    fn axe(&self, s: f64) -> Axe;
}
/// L'aller-retour par `a + π` fait partie du résultat d'origine.
fn angle(a: f64) -> f64 {
    let mut a = (a + PI) % (2. * PI);
    if a < 0. {
        a += 2. * PI;
    }
    a - PI
}
impl Piste for Circuit {
    fn longueur(&self) -> f64 {
        self.longueur
    }
    fn ouvert(&self) -> bool {
        self.ouvert
    }
    fn axe(&self, s: f64) -> Axe {
        let s = if !self.ouvert {
            let s = s % self.longueur;
            if s < 0. { s + self.longueur } else { s }
        } else if s < 0. {
            0.
        } else if s > self.longueur {
            self.longueur
        } else {
            s
        };
        let (n, f) = (self.nombre_stations(), s / self.pas);
        let i = f.floor() as usize % n;
        let t = f - f.floor();
        let (a, b) = (self.station(i), self.station((i + 1) % n));
        Axe {
            cap: a[3] + angle(b[3] - a[3]) * t,
            courbure: a[4] + (b[4] - a[4]) * t,
        }
    }
}

/// Emplacement du service sur la voie des stands.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Garage {
    pub debut: f64,
    pub fin: f64,
    /// Box marqué au sol, (s, d). Sans lui, tout le garage convient.
    pub place: Option<(f64, f64)>,
}
impl Garage {
    /// `B.course.dansLeGarage`
    pub fn contient(&self, piste: &dyn Piste, s: f64, d: f64, psi: f64) -> bool {
        let ecart = |s1: f64, s2: f64| {
            let l = piste.longueur();
            if piste.ouvert() {
                return s2 - s1;
            }
            let e = (s2 - s1) % l;
            if e < -l / 2. {
                e + l
            } else if e >= l / 2. {
                e - l
            } else {
                e
            }
        };
        match self.place {
            Some((s_box, d_box)) if d_box.is_finite() => {
                ecart(s_box, s).abs() <= 2.35
                    && (d - d_box).abs() <= 1.15
                    && cos(ou_zero(psi)) > 0.95
            }
            _ => ecart(s, (self.debut + self.fin) / 2.).abs() <= (self.fin - self.debut) / 2.,
        }
    }
}

macro_rules! cinematique {
    ($($champ:ident),+) => {
        /// Les quinze nombres d'une voiture qui voyagent à chaque image, dans leur ordre sur le fil.
        #[derive(Clone, Copy, Debug, Default, PartialEq)]
        pub struct Cinematique { $(pub $champ: f64),+ }
        impl Cinematique {
            pub fn valeurs(&self) -> [f64; CHAMPS] {
                [$(self.$champ),+]
            }
        }
        impl From<[f64; CHAMPS]> for Cinematique {
            fn from([$($champ),+]: [f64; CHAMPS]) -> Self {
                Self { $($champ),+ }
            }
        }
    };
}
pub const CHAMPS: usize = 15;
cinematique!(
    s, d, v, psi, beta, omega, y, tangage, roulis, regime, volant, rapport, gaz, frein, braquage
);

/// Mouvement du châssis : vitesse, rotation, appuis des quatre roues, nombre de roues au sol.
pub const PHYSX: usize = 11;
pub type Mouvement = [f64; PHYSX];

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Chassis {
    /// Mouvement mesuré ici, envoyé aux autres machines.
    pub mouvement: Mouvement,
    /// Vrai si `distant` vient d'être reçu. L'ancien mouvement reste sinon en place.
    pub recu: bool,
    pub distant: Mouvement,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Phase {
    Voie,
    Service,
    Sortie,
}
/// Passage aux stands en cours.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Stand {
    pub phase: Phase,
    pub t: f64,
    pub duree: f64,
    pub s: f64,
    pub d: f64,
    pub pneus_avant: Option<Pneus>,
    pub pneus: Option<Pneus>,
    pub carburant_avant: Option<f64>,
    pub revision: Option<i64>,
    pub repare: bool,
    pub feu_avant: f64,
    pub fin_feu: Option<f64>,
    pub poudre: bool,
    /// Heure de course du début de la phase, pour une voiture distante.
    pub origine: Option<f64>,
    /// Dernier niveau annoncé par la machine qui conduit.
    pub carburant_confirme: Option<f64>,
}
impl Stand {
    pub fn neuf(phase: Phase) -> Self {
        Self {
            phase,
            t: f64::NAN,
            duree: f64::NAN,
            s: f64::NAN,
            d: f64::NAN,
            pneus_avant: None,
            pneus: None,
            carburant_avant: None,
            revision: None,
            repare: false,
            feu_avant: 0.,
            fin_feu: None,
            poudre: false,
            origine: None,
            carburant_confirme: None,
        }
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Etat {
    pub cinematique: Cinematique,
    pub chassis: Option<Chassis>,
    pub pneus: EtatPneus,
    pub pneus_prochain: Option<Pneus>,
    pub carburant: Option<f64>,
    pub stand: Option<Stand>,
    pub moteur: FeuMoteur,
}
impl Etat {
    pub fn en_service(&self) -> bool {
        self.stand.is_some_and(|s| s.phase == Phase::Service)
    }
}

/// Plan d'arrêt donné à l'IA qui reprend une voiture aux stands. L'arrêt est réussi si la voiture en sort déjà.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Reprise {
    pub phase: Phase,
    pub debut: f64,
    pub pneus: Pneus,
    pub revision: i64,
}
#[derive(Clone, Copy, Debug)]
pub struct Voiture {
    pub id: usize,
    /// Conduite par une autre machine.
    pub distant: bool,
    pub joueur: bool,
    pub humain: bool,
    /// Rendue à l'IA de l'hôte.
    pub reprise: bool,
    pub fini: bool,
    pub abandon: bool,
    pub temps_final: Option<f64>,
    pub temps_officiel: Option<f64>,
    /// Pneus de la livrée dessinée.
    pub livree: Pneus,
    /// L'IA de cette voiture peut suivre un plan d'arrêt.
    pub planifiable: bool,
    /// Plan à suivre après une reprise aux stands.
    pub plan: Option<Reprise>,
    pub etat: Etat,
}
/// Course en cours. Le rang d'une voiture est son identifiant.
pub struct Course<'a> {
    pub piste: &'a dyn Piste,
    pub garage: Option<Garage>,
    /// Secondes depuis le début de la séance, feux compris.
    pub horloge: f64,
    pub temps: f64,
    pub termine: bool,
    /// Pas de simulation effectués.
    pub pas: f64,
    pub voitures: Vec<Voiture>,
}
