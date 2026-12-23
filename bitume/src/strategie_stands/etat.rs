//! Ce que la stratégie lit et écrit de la course. Un nombre absent vaut NaN.
use super::ATTENTE;
use crate::conduite::{Commande, Pneus};
use crate::meteo::Meteo;

#[derive(Clone, Copy, Debug, Default)]
pub struct Course<'a> {
    /// Sans météo, la piste est sèche.
    pub meteo: Option<&'a Meteo>,
    /// Mode `course` : ni chrono ni Route sans fin.
    pub en_course: bool,
    /// Phase `course` : le départ est donné et le joueur n'est pas arrivé.
    pub partie: bool,
    pub termine: bool,
    /// Le drapeau à damier est sorti.
    pub drapeau: bool,
    /// Temps de course (s).
    pub temps: f64,
    pub tours_total: i32,
}

/// Service du stand en cours, tenu par la course.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Service {
    Voie,
    Service,
    Sortie,
}
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Etat {
    pub s: f64,
    pub d: f64,
    /// Négative en marche arrière.
    pub v: f64,
    pub psi: f64,
    pub beta: f64,
    /// −1 en marche arrière.
    pub rapport: i8,
    pub cap_av: f64,
    /// Charge des quatre roues, nulle avant le premier contact.
    pub charges: [f64; 4],
    pub pneus: Pneus,
    pub usure: [f64; 4],
    /// Révision du train de pneus.
    pub service_pneus: u32,
    /// Litres, NaN quand l'essence n'est pas comptée.
    pub carburant: f64,
    pub feu: f64,
    pub integrite_moteur: f64,
    pub stands: Option<Service>,
    /// Sortie d'un arrêt, encore dans la voie.
    pub stands_sortie: bool,
    pub recuperation: bool,
    pub accident: bool,
    pub saut: bool,
    pub reparation: bool,
    pub casse: bool,
    /// Monte demandée au prochain arrêt, écrite par la stratégie.
    pub pneus_prochain_arret: Option<Pneus>,
}
impl Etat {
    pub(super) fn empechee(&self) -> bool {
        self.recuperation || self.accident || self.saut || self.reparation || self.casse
    }
    pub(super) fn en_feu(&self) -> bool {
        self.feu > 0. || self.integrite_moteur < 1.
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Phase {
    #[default]
    Repos,
    Approche,
    Voie,
    Service,
    Sortie,
    /// Quitte la file ou la voie sans service.
    Degager,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Motif {
    Feu,
    Carburant,
    Usure,
    Monte,
}
/// Plan d'arrêt d'une voiture. Les heures sont en temps de course.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Plan {
    pub phase: Phase,
    pub motif: Option<Motif>,
    /// Monte retenue.
    pub pneus: Option<Pneus>,
    /// Monte conseillée par la chaussée, et depuis combien de temps.
    pub candidat: Option<Pneus>,
    pub duree_candidat: f64,
    pub prochaine_decision: f64,
    pub derniere_decision: f64,
    /// Aucun nouvel arrêt avant cette heure ni avant le passage de ligne suivant.
    pub attendre: f64,
    pub passage_attente: i32,
    pub debut: f64,
    pub revision: u32,
    pub vu_stand: bool,
    pub reussi: bool,
    /// Le box est libre et rien ne barre la voie.
    pub admission: bool,
    /// 0 : aucun recul ; 1 : en cours ; 2 : retour en marche avant.
    pub recul: u8,
    pub recul_s: f64,
    pub recul_d: f64,
    pub recul_debut: f64,
    pub recul_essais: u32,
    pub contourne: bool,
    pub bloqueur: Option<usize>,
}
impl Default for Plan {
    fn default() -> Self {
        Self {
            phase: Phase::Repos,
            motif: None,
            pneus: None,
            candidat: None,
            duree_candidat: 0.,
            prochaine_decision: 0.,
            derniere_decision: 0.,
            attendre: 0.,
            passage_attente: -2,
            debut: 0.,
            revision: 0,
            vu_stand: false,
            reussi: false,
            admission: false,
            recul: 0,
            recul_s: 0.,
            recul_d: 0.,
            recul_debut: 0.,
            recul_essais: 0,
            contourne: false,
            bloqueur: None,
        }
    }
}
/// Mémoire du pilote. Hors du plan, la stratégie ne fait que remettre ces champs à zéro.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Ia {
    pub plan: Plan,
    /// Voiture attaquée, côté et décalages de l'attaque.
    pub cible: Option<usize>,
    pub cote: f64,
    pub decal_vise: f64,
    pub decal_dep: f64,
    pub sillage: Option<usize>,
    pub defend: f64,
    pub presse: Option<usize>,
    pub bloque: f64,
    pub degagement: f64,
    pub retour_bloque: bool,
}
impl Ia {
    fn oublier_attaque(&mut self) {
        self.cible = None;
        self.cote = 0.;
        self.decal_vise = 0.;
        self.decal_dep = 0.;
    }
    pub(super) fn oublier_duels(&mut self) {
        self.oublier_attaque();
        self.sillage = None;
        self.defend = 0.;
        self.presse = None;
        self.bloque = 0.;
        self.degagement = 0.;
    }
    pub(super) fn degager(&mut self) {
        self.bloque = 0.;
        self.retour_bloque = false;
    }
}

/// Une voiture ; son rang dans la course est son identifiant.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Voiture {
    /// Conduite par une autre machine.
    pub distant: bool,
    pub fini: bool,
    pub abandon: bool,
    pub joueur: bool,
    pub humain: bool,
    /// Humain parti, repris par l'IA.
    pub reprise: bool,
    /// Franchit l'arrivée pendant un arrêt à finir.
    pub arrivee_apres_stand: bool,
    pub max_passages: i32,
    pub tours: i32,
    pub etat: Etat,
    pub ia: Ia,
}
impl Voiture {
    pub(super) fn pilotee(&self) -> bool {
        self.joueur || self.humain
    }
    /// Rend la voiture à la conduite ordinaire. `debut`, `motif` et la monte retenue restent lisibles.
    pub(super) fn finir(&mut self, temps: f64) {
        let p = &mut self.ia.plan;
        p.phase = Phase::Repos;
        p.attendre = temps + ATTENTE;
        p.passage_attente = self.max_passages;
        p.vu_stand = false;
        p.admission = false;
        p.candidat = None;
        p.duree_candidat = 0.;
        p.recul = 0;
        p.contourne = false;
        p.bloqueur = None;
        p.prochaine_decision = p.attendre;
        self.ia.oublier_attaque();
    }
}

/// Commandes d'un arrêt : boîte automatique, un tiers d'aide, ni dérive ni guidage.
#[derive(Clone, Copy, Default)]
pub struct Arret {
    pub commande: Commande,
    /// Autorise le frein à faire reculer la voiture arrêtée.
    pub marche_arriere: bool,
}
impl Arret {
    pub(super) fn nouveau(gaz: f64, frein: f64, volant: f64) -> Self {
        Self {
            commande: Commande {
                gaz,
                frein,
                volant,
                aide: 0.35,
                ..Default::default()
            },
            marche_arriere: false,
        }
    }
}
