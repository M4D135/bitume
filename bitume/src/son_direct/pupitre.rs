//! Partie commune des classes Son : réglages du joueur côté jeu, et passage
//! de la dernière consigne au fil audio.
use super::ecoute::{Contact, Ecoute, Voiture, ecouter};
use super::klaxons::Klaxons;
use super::{Consigne, Plateforme, borner, radio};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex, MutexGuard};

pub struct Pupitre {
    pub moteurs: f32,
    pub effets: f32,
    pub aigus: f32,
    /// À changer quand la voiture écoutée change.
    pub oreille: u32,
    station: i32,
    audible: bool,
    derniere: Consigne,
}
impl Default for Pupitre {
    fn default() -> Self {
        Self {
            moteurs: 1.,
            effets: 1.,
            aigus: 1.,
            oreille: 0,
            station: 0,
            audible: false,
            derniere: Consigne::default(),
        }
    }
}
impl Pupitre {
    pub fn musique(&mut self, titre: bool, canal: i32) {
        self.station = radio::selection(titre, canal);
    }
    pub fn emettre<P: Plateforme>(
        &mut self,
        voitures: &[Voiture; 12],
        participants: i32,
        sol: Option<&Contact>,
        ecoute: &Ecoute,
    ) -> Consigne {
        self.audible = ecoute.actif && ecoute.volume > 0.;
        let mut c = ecouter::<P>(voitures, participants, sol, ecoute);
        c.moteurs = borner(self.moteurs);
        c.effets = borner(self.effets);
        c.aigus = borner(self.aigus);
        c.station = self.station;
        c.general = borner(ecoute.volume);
        c.oreille = self.oreille;
        if self.station == radio::TITRE {
            c.moteurs *= 0.4;
        }
        self.derniere = c;
        c
    }
    /// Silence demandé par le jeu : tout descend par ses rampes, et les
    /// compteurs sont conservés pour qu'aucun coup ancien ne rejoue.
    pub fn taire(&mut self) -> Consigne {
        self.audible = false;
        Consigne {
            gain: 0.,
            general: 0.,
            changement: false,
            ..self.derniere
        }
    }
    pub fn klaxon<P: Plateforme>(
        &self,
        klaxons: &Klaxons,
        ouvert: bool,
        timbre: i32,
        niveau: f32,
        pan: f32,
    ) -> bool {
        self.audible && ouvert && klaxons.jouer::<P>(timbre, niveau * self.effets, pan)
    }
}

const NEUF: usize = 4;
/// Trois cases, dont une seule est échangée. Chaque fil détient la sienne :
/// son verrou n'est jamais disputé et le fil audio n'attend pas.
struct Cases {
    cases: [Mutex<Consigne>; 3],
    milieu: AtomicUsize,
}
impl Cases {
    fn case(&self, i: usize) -> MutexGuard<'_, Consigne> {
        self.cases[i % 3].lock().unwrap_or_else(|e| e.into_inner())
    }
}
/// Côté jeu.
pub struct Emetteur {
    commun: Arc<Cases>,
    case: usize,
}
/// Côté audio.
pub struct Recepteur {
    commun: Arc<Cases>,
    case: usize,
}
pub fn transmission() -> (Emetteur, Recepteur) {
    let commun = Arc::new(Cases {
        cases: std::array::from_fn(|_| Mutex::default()),
        milieu: AtomicUsize::new(2),
    });
    // Un premier verrouillage, pour que le système prépare chaque verrou ici
    // et non sur le fil audio.
    for i in 0..3 {
        drop(commun.case(i));
    }
    let emetteur = Emetteur {
        commun: commun.clone(),
        case: 0,
    };
    (emetteur, Recepteur { commun, case: 1 })
}
impl Emetteur {
    pub fn publier(&mut self, c: &Consigne) {
        *self.commun.case(self.case) = *c;
        let milieu = &self.commun.milieu;
        self.case = milieu.swap(self.case | NEUF, Ordering::AcqRel) & 3;
    }
}
impl Recepteur {
    /// Dernière consigne publiée, entière.
    pub fn lire(&mut self) -> Consigne {
        let milieu = &self.commun.milieu;
        if milieu.load(Ordering::Relaxed) & NEUF != 0 {
            self.case = milieu.swap(self.case, Ordering::AcqRel) & 3;
        }
        *self.commun.case(self.case)
    }
}
