//! Championnat.
//!
//! Règlement, calendrier, points et classement : portage de Championnat.hpp. Les résultats
//! validés sont conservés par identifiant de circuit et le classement en est toujours déduit.
pub mod ancienne_conduite;
pub mod arrondis;
pub mod sauvegarde;

use crate::geometrie_piste::calcul::max;
use ancienne_conduite::{Commandes, Trace};
pub use ancienne_conduite::{Course, Pilote};
pub use arrondis::Client;
pub use sauvegarde::{CLE, Valeur};

const BAREME: [i32; 12] = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0];
#[rustfmt::skip]
pub const NOMS: [&str; 12] = [
    "Vous", "R. Castagnet", "E. Varenne", "P. Morvan", "L. Brasquet", "H. Delacour",
    "T. Okafor", "J. Vanmeer", "S. Ferrandi", "K. Lindgren", "M. Duvernet", "A. Kowalczyk",
];
const EUROPE: [&str; 4] = [
    "forets-du-pacifique",
    "marseille",
    "nord-atlantique",
    "route-des-cimes",
];
const MONDE: [&str; 7] = [
    "forets-du-pacifique",
    "marseille",
    "karst-et-lagon",
    "nord-atlantique",
    "route-des-cimes",
    "sierra",
    "baikal",
];
const ANCIENNE_EUROPE: [&str; 5] = [
    "val-brule",
    "marseille",
    "fjord",
    "route-des-cimes",
    "larche",
];
const ANCIEN_MONDE: [&str; 8] = [
    "val-brule",
    "marseille",
    "corail",
    "cap-sequoia",
    "fjord",
    "route-des-cimes",
    "sierra",
    "brume-de-jade",
];

#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Resultat {
    pub id: usize,
    pub rang: i32,
    pub points: i32,
    pub abandon: bool,
    pub bonus: bool,
    pub meilleur_tour: f64,
    pub temps: f64,
}
#[derive(Clone, Default, PartialEq, Debug)]
pub struct Manche {
    pub circuit_id: String,
    /// Rang dans la liste des circuits. Absent si la piste n'existe plus.
    pub circuit: Option<usize>,
    pub pluie: bool,
    /// Nul tant que la manche n'est pas courue.
    pub tours: i32,
    /// Dans l'ordre d'arrivée.
    pub resultats: [Resultat; 12],
}
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct PiloteCoupe {
    pub id: usize,
    pub nom: &'static str,
    pub points: i32,
    pub victoires: i32,
    pub podiums: i32,
    pub meilleur_tour: f64,
}
/// Ce que la coupe et le tour complet lisent de la trame du moteur physique.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Telemetrie {
    pub position: i32,
    pub pneus: i32,
    pub stand: i32,
    pub abandon: bool,
    /// Distance déroulée, négative avant la ligne de départ.
    pub progression: f64,
    /// Négatif tant que la voiture court.
    pub temps_final: f64,
    pub meilleur: f64,
}
impl Default for Telemetrie {
    fn default() -> Self {
        Self {
            position: 0,
            pneus: 0,
            stand: 0,
            abandon: false,
            progression: 0.,
            temps_final: -1.,
            meilleur: 0.,
        }
    }
}

#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Passage {
    pub tours: i32,
    pub dernier: f64,
    pub meilleur: f64,
    pub arrivee: f64,
}
/// Tentative en cours, oubliée si le joueur quitte.
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Suivi {
    pub manche: Option<usize>,
    pub instant: f64,
    pub drapeau: f64,
    pub passages: [Passage; 12],
}

#[derive(Clone, PartialEq, Debug)]
pub struct Championnat {
    formule: String,
    calendrier: Vec<Manche>,
    prochaine: usize,
    stockage_ok: bool,
    suivi: Suivi,
}
impl Default for Championnat {
    fn default() -> Self {
        Self {
            formule: String::new(),
            calendrier: Vec::new(),
            prochaine: 0,
            stockage_ok: true,
            suivi: Suivi::default(),
        }
    }
}

pub fn titre(code: &str) -> Option<&'static str> {
    match code {
        "europe" => Some("Coupe d'Europe"),
        "monde" => Some("Tour du Monde"),
        "integral" => Some("Grand Championnat Intégral"),
        _ => None,
    }
}
fn chercher<S: AsRef<str>>(circuits: &[S], id: &str) -> Option<usize> {
    circuits.iter().position(|c| c.as_ref() == id)
}
/// Tri par insertion. L'ordre total des comparaisons rend le même résultat que `std::sort`, et
/// une abscisse invalide ne provoque pas la panique de `sort_by`.
fn trier<T>(liste: &mut [T], avant: impl Fn(&T, &T) -> bool) {
    for i in 1..liste.len() {
        for j in (1..=i).rev() {
            if !avant(&liste[j], &liste[j - 1]) {
                break;
            }
            liste.swap(j, j - 1);
        }
    }
}
/// Rangs, points et bonus d'une manche déjà classée. Le bonus va au premier tour le plus rapide
/// dans l'ordre du classement, sans redistribution si son auteur est au-delà de la dixième place.
fn attribuer(m: &mut Manche) {
    let mut rapide: Option<(usize, f64)> = None;
    for (i, r) in m.resultats.iter().enumerate() {
        if !r.abandon && r.meilleur_tour > 0. && rapide.is_none_or(|(_, t)| r.meilleur_tour < t) {
            rapide = Some((i, r.meilleur_tour));
        }
    }
    let rapide = rapide.map(|(i, _)| i).filter(|&i| i < 10);
    for (i, r) in m.resultats.iter_mut().enumerate() {
        r.bonus = rapide == Some(i);
        r.points = if r.abandon {
            0
        } else {
            BAREME[i] + i32::from(r.bonus)
        };
        r.rang = i as i32 + 1;
    }
}

impl Championnat {
    pub fn active(&self) -> bool {
        !self.calendrier.is_empty()
    }
    pub fn termine(&self) -> bool {
        self.active() && self.prochaine == self.calendrier.len()
    }
    /// Rang de la prochaine manche, égal à leur nombre quand la coupe est finie.
    pub fn index(&self) -> usize {
        self.prochaine
    }
    pub fn nombre(&self) -> usize {
        self.calendrier.len()
    }
    pub fn circuit(&self) -> Option<usize> {
        self.calendrier.get(self.prochaine)?.circuit
    }
    pub fn saison(&self) -> &str {
        &self.formule
    }
    pub fn nom(&self) -> &'static str {
        titre(&self.formule).unwrap_or("")
    }
    pub fn sauvegarde_ok(&self) -> bool {
        self.stockage_ok
    }
    pub fn manches(&self) -> &[Manche] {
        &self.calendrier
    }
    pub fn derniere(&self) -> Option<&Manche> {
        self.calendrier.get(self.prochaine.checked_sub(1)?)
    }
    pub fn suivi(&self) -> &Suivi {
        &self.suivi
    }
    /// Ouvre une saison. Une formule inconnue ou une liste vide ne change rien.
    pub fn creer<S: AsRef<str>>(&mut self, code: &str, circuits: &[S]) -> bool {
        if titre(code).is_none() || circuits.is_empty() {
            return false;
        }
        let des = |ids: &[&str]| -> Vec<usize> {
            ids.iter().filter_map(|id| chercher(circuits, id)).collect()
        };
        let (actuels, anciens, secours): (&[&str], &[&str], &[usize]) = match code {
            "europe" => (&EUROPE, &ANCIENNE_EUROPE, &[0, 1, 4, 5, 6]),
            "monde" => (&MONDE, &ANCIEN_MONDE, &[0, 1, 2, 3, 4, 5, 6, 7]),
            _ => (&[], &[], &[]),
        };
        let choix = if code == "integral" {
            (0..circuits.len()).collect()
        } else {
            // Un seul circuit retiré depuis suffit à reprendre tout l'ancien calendrier.
            let ancien = anciens
                .iter()
                .any(|id| !actuels.contains(id) && chercher(circuits, id).is_some());
            let mut choix = des(if ancien { anciens } else { actuels });
            if choix.is_empty() {
                choix.extend(secours.iter().filter(|&&i| i < circuits.len()));
            }
            choix
        };
        if choix.is_empty() {
            return false;
        }
        *self = Self {
            formule: code.to_owned(),
            calendrier: choix
                .into_iter()
                .map(|i| Manche {
                    circuit_id: circuits[i].as_ref().to_owned(),
                    circuit: Some(i),
                    ..Manche::default()
                })
                .collect(),
            ..Self::default()
        };
        true
    }
    /// Un redémarrage ne touche pas au championnat enregistré. Quitter depuis la pause annule
    /// cette tentative et conserve la même manche.
    pub fn annuler(&mut self) {
        self.suivi = Suivi::default();
    }
    fn attendu(&self, circuit: &str) -> bool {
        self.calendrier
            .get(self.prochaine)
            .is_some_and(|m| m.circuit_id == circuit)
    }
    pub fn demarrer(&mut self, course: &Course, circuit: &str) -> bool {
        self.annuler();
        if !self.attendu(circuit) || course.participants != 12 || course.fini || course.temps != 0.
        {
            return false;
        }
        self.suivi.manche = Some(self.prochaine);
        true
    }
    /// Relève les passages sur la ligne, une fois par instant de course.
    pub fn suivre(&mut self, course: &Course) {
        if self.suivi.manche == Some(self.prochaine) {
            self.suivi.relever(course);
        }
    }
    fn validable(&self, course: &Course, circuit: &str) -> bool {
        self.suivi.manche == Some(self.prochaine)
            && self.attendu(circuit)
            && course.participants == 12
            && course.tours >= 1
    }
    /// Résultats du moteur physique : instants interpolés, tours invalidés, abandons et son
    /// propre départage des places, sans convertir une élimination en passage de la ligne.
    pub fn valider(
        &mut self,
        course: &Course,
        circuit: &str,
        pluie: f32,
        abandon: bool,
        etats: &[Telemetrie; 12],
    ) -> bool {
        if !self.validable(course, circuit) || (!course.fini && !abandon) {
            return false;
        }
        let mut resultats = [Resultat::default(); 12];
        for (i, (r, e)) in resultats.iter_mut().zip(etats).enumerate() {
            r.id = i;
            r.abandon = e.abandon || (i == 0 && abandon);
            r.meilleur_tour = max(0., e.meilleur);
            r.temps = max(0., e.temps_final);
        }
        trier(&mut resultats, |a, b| {
            if a.abandon != b.abandon {
                return !a.abandon;
            }
            (etats[a.id].position, a.id) < (etats[b.id].position, b.id)
        });
        self.terminer_manche(course, pluie, resultats);
        true
    }
    /// Repli sans télémétrie : les rivaux finissent leurs tours avec l'ancienne conduite, au pas
    /// réel, sans prolonger ni modifier la course affichée au joueur.
    pub fn valider_sans_moteur<C: Client>(
        &mut self,
        course: &Course,
        circuit: &str,
        trace: &Trace,
        pluie: f32,
        abandon: bool,
    ) -> bool {
        if !self.validable(course, circuit)
            || course.temps < self.suivi.instant
            || (!abandon && (!course.fini || !course.pilotes[0].arrive))
        {
            return false;
        }
        let suivi = &mut self.suivi;
        suivi.relever(course);
        let mut fin = *course;
        if !abandon {
            let drapeau = suivi.drapeau;
            let limite = drapeau + max(40., 1.25 * drapeau / f64::from(course.tours));
            fin.fini = false;
            let mut pas = 0;
            while pas < 120 * 240 && fin.temps < limite && fin.pilotes.iter().any(|p| !p.arrive) {
                fin.avancer::<C>(trace, Commandes::default(), 1. / 120., pluie);
                suivi.relever(&fin);
                pas += 1;
            }
        }
        let mut resultats = [Resultat::default(); 12];
        for (i, (r, t)) in resultats.iter_mut().zip(&suivi.passages).enumerate() {
            r.id = i;
            r.abandon = i == 0 && abandon;
            r.meilleur_tour = if i == 0 && course.meilleur > 0. {
                course.meilleur
            } else {
                t.meilleur
            };
            r.temps = t.arrivee;
        }
        trier(&mut resultats, |a, b| {
            if a.abandon != b.abandon {
                return !a.abandon;
            }
            let (u, v) = (&fin.pilotes[a.id], &fin.pilotes[b.id]);
            if u.arrive != v.arrive {
                return u.arrive;
            }
            if u.arrive && a.temps != b.temps {
                return a.temps < b.temps;
            }
            if u.tour != v.tour {
                return u.tour > v.tour;
            }
            if u.s != v.s {
                return u.s > v.s;
            }
            a.id < b.id
        });
        self.terminer_manche(course, pluie, resultats);
        true
    }
    fn terminer_manche(&mut self, course: &Course, pluie: f32, resultats: [Resultat; 12]) {
        if let Some(m) = self.calendrier.get_mut(self.prochaine) {
            m.pluie = pluie > 0.;
            m.tours = course.tours;
            m.resultats = resultats;
            attribuer(m);
            self.prochaine += 1;
        }
        self.annuler();
    }
    /// Classement général : points, victoires, podiums, puis ordre alphabétique.
    pub fn classement(&self) -> [PiloteCoupe; 12] {
        let mut liste = std::array::from_fn(|id| PiloteCoupe {
            id,
            nom: NOMS[id],
            ..PiloteCoupe::default()
        });
        for r in self.calendrier[..self.prochaine]
            .iter()
            .flat_map(|m| &m.resultats)
        {
            let p: &mut PiloteCoupe = &mut liste[r.id];
            p.points += r.points;
            if !r.abandon {
                p.victoires += i32::from(r.rang == 1);
                p.podiums += i32::from(r.rang <= 3);
            }
            if r.meilleur_tour > 0. && (p.meilleur_tour == 0. || r.meilleur_tour < p.meilleur_tour)
            {
                p.meilleur_tour = r.meilleur_tour;
            }
        }
        liste.sort_by_key(|p| {
            use std::cmp::Reverse;
            (Reverse((p.points, p.victoires, p.podiums)), p.nom)
        });
        liste
    }
}
impl Suivi {
    fn relever(&mut self, course: &Course) {
        if course.temps <= self.instant {
            return;
        }
        self.instant = course.temps;
        for (t, p) in self.passages.iter_mut().zip(&course.pilotes) {
            let tours = p.tour.saturating_sub(1) + i32::from(p.arrive);
            if tours <= t.tours {
                continue;
            }
            let duree = course.temps - t.dernier;
            // Plusieurs tours d'un coup ne donnent aucun chrono.
            if tours == t.tours + 1 && (t.meilleur == 0. || duree < t.meilleur) {
                t.meilleur = duree;
            }
            t.tours = tours;
            t.dernier = course.temps;
            if p.arrive {
                t.arrivee = course.temps;
                if self.drapeau == 0. {
                    self.drapeau = course.temps;
                }
            }
        }
    }
}

#[cfg(test)]
mod tests;
