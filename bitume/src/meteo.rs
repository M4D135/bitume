//! Météo de la course, avancée par pas de simulation : pluie, nuages, eau sur
//! la piste, vent et éclairs. Le rendu des gouttes n'est pas ici.
pub mod abri;
mod depart;
mod expm1;
pub(crate) mod math;
mod vent;
pub use depart::{Mulberry32, Observation, depuis_reel, initial, pour};
use math::{arrondir, borner, cos, entier32, expm1, max, min, ou_zero, sin};
pub use vent::{Vent, cap_vent, force_vent, vent_jeu};

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Phase {
    #[default]
    Clair,
    Couvre,
    Pluie,
    Orage,
}
/// Durée, pluie et nuages visés par chaque phase du cycle.
const DUREES: [f64; 4] = [26., 12., 22., 16.];
const PLUIE: [f64; 4] = [0., 0., 0.75, 1.];
const NUAGES: [f64; 4] = [0.12, 0.6, 0.85, 1.];
impl Phase {
    pub const TOUTES: [Self; 4] = [Self::Clair, Self::Couvre, Self::Pluie, Self::Orage];
    pub fn id(self) -> &'static str {
        ["clair", "couvre", "pluie", "orage"][self as usize]
    }
    pub fn depuis(id: &str) -> Option<Self> {
        Self::TOUTES.into_iter().find(|p| p.id() == id)
    }
    fn suivante(self) -> Self {
        Self::TOUTES[(self as usize + 1) % 4]
    }
}

/// État de la météo. Un nombre que l'original laissait absent vaut NaN, sauf la
/// dérive, alors nulle. Une phase absente vaut `Clair`, comme son indice.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Meteo {
    pub t: f64,
    /// Temps passé dans la phase.
    pub tp: f64,
    pub phase: Phase,
    pub pluie: f64,
    pub nuage: f64,
    /// Eau sur la piste, de 0 à 1.
    pub mouille: f64,
    pub eclair: f64,
    pub prochain_eclair: f64,
    pub vent_x: f64,
    pub vent_z: f64,
    pub derive_x: f64,
    pub derive_z: f64,
    /// Pas de cycle : la phase dure toute la course.
    pub fixe: bool,
    /// Météo observée : seuls le temps et l'eau évoluent.
    pub reel: bool,
    pub neige: bool,
    pub giboulees: bool,
    pub precipitations_neige: Option<bool>,
    pub neige_sol: Option<f64>,
    pub pluie_fixe: Option<f64>,
    /// Force des rafales du déluge.
    pub furie: Option<f64>,
    /// Renfort du vent par le climat.
    pub vent: Option<f64>,
    pub vent_choisi: Option<f64>,
    pub cap_vent: Option<f64>,
    pub grele: Option<f64>,
    /// Phase imposée par le relief de la Route sans fin.
    pub cible: Option<Phase>,
}
/// Ciel clair, sans cycle fixé, tel que l'original le crée au premier pas.
impl Default for Meteo {
    fn default() -> Self {
        Self {
            t: 0.,
            tp: 0.,
            phase: Phase::Clair,
            pluie: 0.,
            nuage: 0.12,
            mouille: 0.,
            eclair: 0.,
            prochain_eclair: 0.,
            vent_x: 1.8,
            vent_z: 0.9,
            derive_x: 0.,
            derive_z: 0.,
            fixe: false,
            reel: false,
            neige: false,
            giboulees: false,
            precipitations_neige: None,
            neige_sol: None,
            pluie_fixe: None,
            furie: None,
            vent: None,
            vent_choisi: None,
            cap_vent: None,
            grele: None,
            cible: None,
        }
    }
}
/// Nombre stable de 0 à 1 tiré d'un entier.
fn hasard(n: u32) -> f64 {
    let n = (n ^ 0x9e37_79b9).wrapping_mul(0x85eb_ca6b);
    let n = (n ^ n >> 13).wrapping_mul(0xc2b2_ae35);
    f64::from(n ^ n >> 16) / 4294967296.
}
/// Attente avant l'éclair qui suit celui frappé à `t`.
fn attente(t: f64) -> f64 {
    hasard(entier32(arrondir(t * 1000.))) * 4.2
}
fn integrer_mouille(mouille: f64, apport: f64, sous_pluie: f64, seche: f64, pas: f64) -> f64 {
    let exposant = 0.012 * seche * pas;
    let variation = expm1(-exposant);
    let poids = if exposant > 0. {
        -variation / exposant
    } else {
        1.
    };
    let net = apport - (1. - seche) * sous_pluie;
    borner(mouille + mouille * variation + net * poids, 0., 1.)
}
impl Meteo {
    fn furie(&self) -> f64 {
        borner(self.furie.map_or(0., ou_zero), 0., 1.)
    }
    /// Vitesse du vent réglée au menu, en m/s.
    fn vent_regle(&self) -> Option<f64> {
        vent::fini(self.vent_choisi).map(|v| borner(v, 0., 40.))
    }
    /// Précipitations sous forme de neige.
    pub(crate) fn flocons(&self) -> bool {
        self.precipitations_neige.unwrap_or(self.reel && self.neige)
    }
    /// Avance d'un pas, plafonné à un dixième de seconde.
    pub fn avancer(&mut self, dt: f64) {
        if !dt.is_finite() || dt <= 0. {
            return;
        }
        if !self.mouille.is_finite() {
            self.mouille = 0.;
        }
        if self.reel {
            return self.avancer_reel(min(0.1, dt));
        }
        let mut reste = min(0.1, dt);
        // Découper aux frontières conserve le reliquat de chaque pas.
        while reste > 1e-12 {
            let duree = DUREES[self.phase as usize];
            let pas = if self.fixe {
                reste
            } else {
                min(reste, max(0., duree - self.tp))
            };
            self.troncon(pas);
            reste -= pas;
            if !self.fixe && self.tp + 1e-10 >= duree {
                self.tp = 0.;
                self.phase = self.cible.unwrap_or(self.phase.suivante());
                if self.phase == Phase::Orage {
                    self.prochain_eclair = self.t + 1.2;
                }
            }
        }
        let v = vent_jeu(
            self.t,
            self.furie(),
            self.vent,
            self.vent_regle(),
            self.cap_vent,
        );
        (self.vent_x, self.vent_z) = (v.x, v.z);
        (self.derive_x, self.derive_z) = (v.derive_x, v.derive_z);
    }
    fn avancer_reel(&mut self, pas: f64) {
        self.t += pas;
        self.tp += pas;
        self.eclair = max(0., self.eclair - pas * 6.);
        let liquide = if self.flocons() { 0. } else { self.pluie };
        let apport = liquide * 0.039 * pas;
        let sous_pluie = min(apport, 0.004 * pas);
        let seche = if liquide > 0. { 0. } else { 1. };
        self.mouille = integrer_mouille(self.mouille, apport, sous_pluie, seche, pas);
        if self.phase == Phase::Orage && self.t >= self.prochain_eclair {
            self.eclair = 1.;
            self.prochain_eclair = self.t + 2.8 + attente(self.t);
        }
    }
    /// Pas entièrement contenu dans une phase.
    fn troncon(&mut self, pas: f64) {
        let p = self.phase as usize;
        let cible = match vent::fini(self.pluie_fixe) {
            Some(force) if self.fixe => borner(force, 0., 1.),
            _ => PLUIE[p],
        };
        let k = -expm1(-pas / 2.5);
        let ancienne = self.pluie;
        self.pluie += (cible - self.pluie) * k;
        self.nuage += (NUAGES[p] - self.nuage) * k;
        // Intégrale de la pluie interpolée, au poids positif pour chaque
        // intensité.
        let liquide = self.precipitations_neige != Some(true);
        let poids = borner(2.5 * k, 0., pas);
        let eau = if liquide {
            ancienne * poids + cible * (pas - poids)
        } else {
            0.
        };
        // Le déluge noie la piste presque deux fois plus vite.
        let apport = eau * 0.039 * (1. + 0.8 * self.furie());
        let sous_pluie = min(apport, 0.004 * pas);
        // Après l'averse, reprendre le séchage sous le seuil des gouttes.
        let seche = if !liquide {
            1.
        } else if pas == 0. || cible > 0. {
            0.
        } else {
            borner(1. - eau / (0.025 * pas), 0., 1.)
        };
        self.mouille = integrer_mouille(self.mouille, apport, sous_pluie, seche, pas);
        self.t += pas;
        self.tp += pas;
        self.eclair = max(0., self.eclair - pas * 6.);
        if self.phase == Phase::Orage
            && self.prochain_eclair > 0.
            && self.t + 1e-10 >= self.prochain_eclair
        {
            let frappe = self.prochain_eclair;
            self.eclair = max(0., 1. - (self.t - frappe) * 6.);
            self.prochain_eclair = frappe + 2.8 + attente(frappe);
        }
    }
}
/// Éloignement du dernier éclair, de 0 (tout près) à 1 : commun à l'image, au
/// son et à toutes les vues.
pub fn distance_eclair(m: Option<&Meteo>) -> f64 {
    let prochain = m.map_or(0., |m| ou_zero(m.prochain_eclair));
    hasard(entier32(arrondir(prochain * 1000.)) ^ 0x2f6b)
}

/// Ce que l'image et le son reçoivent de la météo. La lumière de la foudre
/// s'y ajoute pendant un éclair ; elle vient de la tempête.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Ambiance {
    pub pluie: f64,
    pub nuage: f64,
    pub eclair: f64,
    pub mouille: f64,
    pub vent_x: f64,
    pub vent_z: f64,
    /// Les nuages suivent la dérive, pas la rafale de l'instant.
    pub derive_x: f64,
    pub derive_z: f64,
    pub orage: f64,
    /// Direction x et z, puis force de 0 à 1.
    pub grand_vent: [f64; 3],
}
pub fn ambiance(m: &Meteo) -> Ambiance {
    let (furie, force, regle) = (m.furie(), force_vent(m), m.vent_regle());
    let mouille = ou_zero(m.mouille);
    let pluie = if m.flocons() {
        0.
    } else {
        m.pluie * (0.72 + 0.28 * furie)
    };
    let tempete = if regle.is_some_and(|v| v > 18.) {
        1.
    } else {
        0.
    };
    let (vent_x, vent_z) = (ou_zero(m.vent_x), ou_zero(m.vent_z));
    let (derive_x, derive_z) = if m.reel {
        (ou_zero(m.t) * vent_x, ou_zero(m.t) * vent_z)
    } else {
        (ou_zero(m.derive_x), ou_zero(m.derive_z))
    };
    let (x, z) = match vent::fini(m.cap_vent) {
        _ if m.reel && force > 0. => (vent_x, vent_z),
        Some(cap) if regle.is_some() => (cos(cap), sin(cap)),
        _ => vent::cap_naturel(),
    };
    Ambiance {
        pluie: max(pluie, mouille * 0.14),
        nuage: m.nuage * (0.86 + 0.14 * furie),
        eclair: m.eclair * (0.30 + 0.2 * max(furie, tempete)),
        mouille,
        vent_x,
        vent_z,
        derive_x,
        derive_z,
        orage: force
            * borner((ou_zero(m.pluie) - 0.2) / 0.5, 0., 1.)
            * if regle.is_none() { 0.6 } else { 1. },
        grand_vent: [x, z, force],
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::conditions::{Saison, TypeMeteo};
    #[test]
    fn le_cycle_enchaine_ses_phases() {
        let mut m = pour(TypeMeteo::Variable);
        let mut vues = vec![m.phase];
        for _ in 0..800 {
            m.avancer(0.1);
            if vues.last() != Some(&m.phase) {
                vues.push(m.phase);
            }
        }
        assert_eq!(vues[..4], Phase::TOUTES);
        assert_eq!(vues[4], Phase::Clair);
        assert!(m.mouille > 0.9, "la piste sort trempée du cycle");
    }
    #[test]
    fn un_pas_invalide_ne_change_rien() {
        let mut m = initial(7, Some(Saison::Ete));
        let avant = m;
        for dt in [0., -1., f64::NAN, f64::INFINITY] {
            m.avancer(dt);
        }
        assert_eq!(m, avant);
    }
    #[test]
    fn la_neige_ne_mouille_pas() {
        let mut m = pour(TypeMeteo::Pluie);
        m.precipitations_neige = Some(true);
        m.avancer(0.1);
        assert_eq!(m.mouille, 0.);
        assert_eq!(ambiance(&m).pluie, 0.);
    }
    #[test]
    fn une_mesure_absente_a_son_defaut() {
        assert!(depuis_reel(&Observation::default()).is_none());
        let m = depuis_reel(&Observation {
            reel: true,
            vent_x: Some(90.),
            ..Observation::default()
        })
        .unwrap();
        assert_eq!((m.phase, m.nuage, m.vent_x), (Phase::Couvre, 0.4, 60.));
    }
}
