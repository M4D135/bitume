//! Liaison des clients natifs avec le relais : délais, reprises et limites de trafic, traduits de
//! `natif/macos/physique/Salon.hpp`, de `natif/windows/protocole.js` et de la partie salon de `Simulation.hpp`.
//!
//! La WebSocket reste au système. L'application exécute les [`Ordre`] et rapporte ses [`Signal`].
use super::{Annonce, Fait, Salon, Trame, Vue};
use crate::reseau::{
    course::Course,
    valeurs::{Exception, couper},
};
use ferro::recettes::json::Texte;
use std::collections::VecDeque;

/// Les deux clients d'origine ne comptent pas pareil : les différences sont conservées.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Plateforme {
    Mac,
    Windows,
}
/// Travail pour la WebSocket. Le nombre désigne la connexion.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Ordre {
    /// Ouvrir l'adresse du salon, messages de 64 Kio au plus.
    Ouvrir(u32),
    Envoyer(u32, Trame),
    Fermer(u32),
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Signal<'a> {
    Ouverte,
    Texte(&'a str),
    Binaire(&'a [u8]),
    /// Le plus ancien message envoyé est parti.
    Emise,
    /// Erreur ou fermeture par le relais.
    Perdue,
}
#[derive(Clone, Debug, PartialEq)]
pub struct EtatSalon {
    pub ouvert: bool,
    pub hote: bool,
    pub connecte: bool,
    pub confirmation: bool,
    pub pret: bool,
    pub depart: bool,
    pub course: bool,
    pub synchronise: bool,
    pub code: String,
    pub message: String,
    pub rtt: i32,
    /// Rang de la reprise en cours, ou 0.
    pub reconnexion: i32,
    pub pilotes: i32,
    pub machines: i32,
    pub prets: i32,
    pub joueurs: i32,
    pub circuit: i32,
    pub tours: i32,
    pub difficulte: i32,
    pub saison: i32,
    pub vent: i32,
    pub moment: i32,
    pub pluie: f32,
}
impl Default for EtatSalon {
    fn default() -> Self {
        Self {
            ouvert: false,
            hote: false,
            connecte: false,
            confirmation: false,
            pret: false,
            depart: false,
            course: false,
            synchronise: false,
            code: String::new(),
            message: String::new(),
            rtt: 0,
            reconnexion: 0,
            pilotes: 0,
            machines: 0,
            prets: 0,
            joueurs: 1,
            circuit: 0,
            tours: 3,
            difficulte: 1,
            saison: 2,
            vent: 0,
            moment: 1,
            pluie: 1.,
        }
    }
}

const MESSAGE_MAX: usize = 65536;
const VOLUME_MAX: usize = 1024 * 1024;
const LOT_MAX: usize = 512;
/// Temps laissé pour obtenir un salon, en ms.
const DELAI: f64 = 15000.;
const ESSAIS: i32 = 3;

#[derive(Debug)]
enum Recu {
    Texte(Texte),
    Binaire(Vec<u8>),
}
#[derive(Debug, Default)]
struct Canal {
    numero: u32,
    /// Une WebSocket est en place, ouverte ou en cours d'ouverture.
    vivant: bool,
    ouvert: bool,
    perdu: bool,
    recus: Vec<Recu>,
    volume: usize,
    /// Tailles des messages envoyés et pas encore partis.
    envois: VecDeque<usize>,
}
impl Canal {
    fn attente(&self) -> usize {
        self.envois.iter().sum()
    }
}

#[derive(Debug)]
pub struct LiaisonSalon {
    plateforme: Plateforme,
    pub salon: Salon,
    pub etat: EtatSalon,
    /// Pneus de départ choisis au menu, par pilote local. −1 : pneus conseillés.
    pub pneus_depart: [i32; 2],
    canal: Option<Canal>,
    numero: u32,
    nom: String,
    code: String,
    places: usize,
    essais: i32,
    /// Heure de la prochaine connexion, pendant une reprise.
    reprise: Option<f64>,
    limite: Option<f64>,
    retard: i32,
    ordres: Vec<Ordre>,
}
impl LiaisonSalon {
    pub fn creer(plateforme: Plateforme, revision: &str) -> Self {
        Self {
            plateforme,
            salon: Salon::creer(revision),
            etat: EtatSalon::default(),
            pneus_depart: [-1; 2],
            canal: None,
            numero: 0,
            nom: String::new(),
            code: String::new(),
            places: 1,
            essais: 0,
            reprise: None,
            limite: None,
            retard: 0,
            ordres: Vec::new(),
        }
    }
    fn mac(&self) -> bool {
        self.plateforme == Plateforme::Mac
    }
    /// État vide. Le client Windows y laisse la pluie à zéro.
    fn vide(&self) -> EtatSalon {
        EtatSalon {
            pluie: if self.mac() { 1. } else { 0. },
            ..EtatSalon::default()
        }
    }
    /// Ordres à exécuter, dans l'ordre.
    pub fn ordres(&mut self) -> Vec<Ordre> {
        std::mem::take(&mut self.ordres)
    }

    fn connecter(&mut self, course: Option<&mut Course>) {
        self.etat = EtatSalon {
            ouvert: true,
            joueurs: self.places as i32,
            hote: self.code.is_empty(),
            message: "Connexion…".into(),
            reconnexion: self.essais,
            ..self.vide()
        };
        self.reprise = None;
        self.salon.ouvrir(
            &self.nom,
            &self.code,
            self.places,
            self.pneus_depart,
            course,
        );
        self.numero += 1;
        self.canal = Some(Canal {
            numero: self.numero,
            vivant: true,
            ..Canal::default()
        });
        self.ordres.push(Ordre::Ouvrir(self.numero));
    }
    fn raccrocher(&mut self) {
        if let Some(c) = self.canal.as_mut().filter(|c| c.vivant) {
            c.vivant = false;
            c.ouvert = false;
            self.ordres.push(Ordre::Fermer(c.numero));
        }
    }
    /// Crée un salon, ou rejoint celui de `code`, avec un ou deux pilotes sur cette machine.
    pub fn ouvrir(
        &mut self,
        nom: &str,
        code: &str,
        locaux: usize,
        mut course: Option<&mut Course>,
    ) {
        self.fermer(course.as_deref_mut());
        let code = code.to_ascii_uppercase();
        let lettre = |c: u8| c.is_ascii_uppercase() && c != b'I' && c != b'O';
        if !matches!(code.len(), 0 | 4) || !code.bytes().all(lettre) {
            self.etat.message = "Code de quatre lettres attendu".into();
            return;
        }
        if !(1..=2).contains(&locaux) {
            self.etat.message = "Un ou deux pilotes locaux".into();
            return;
        }
        let trop_long = !self.mac() && nom.len() > 128;
        self.nom = if trop_long { "Pilote" } else { nom }.into();
        (self.code, self.places) = (code, locaux);
        self.connecter(course);
    }
    pub fn fermer(&mut self, course: Option<&mut Course>) {
        if self.canal.is_some() {
            self.raccrocher();
            self.canal = None;
            self.salon.fermer(course);
        }
        self.etat = EtatSalon::default();
        self.essais = 0;
        (self.reprise, self.limite, self.retard) = (None, None, 0);
    }
    pub fn annoncer(&mut self, a: &Annonce) {
        if self.mac() || (self.etat.ouvert && self.etat.hote && !self.etat.course) {
            self.salon.annoncer(a);
        }
    }
    /// Se déclare prêt, ou se rétracte.
    pub fn pret(&mut self) {
        let e = &self.etat;
        let permis = self.mac() || (e.ouvert && !e.course);
        if permis && self.canal.is_some() && e.connecte && (e.hote || e.synchronise) {
            self.salon.pret(self.pneus_depart);
        }
    }
    /// La course du départ est chargée et affichée.
    pub fn en_piste(&mut self) {
        if std::mem::take(&mut self.etat.depart) {
            (self.etat.course, self.retard) = (true, 0);
        }
    }
    /// Pas de simulation à faire pour cette image, de −24 à 24. Sous Windows, ceux de la dernière actualisation.
    pub fn pas(&mut self, course: &Course) -> i32 {
        match (self.etat.course, self.plateforme) {
            (false, _) => 0,
            (true, Plateforme::Mac) => self.salon.retard(course).unwrap_or(0),
            (true, Plateforme::Windows) => self.retard,
        }
    }
    /// Ce qui arrive sur la connexion `numero`. Rien ne vient plus d'une connexion remplacée.
    pub fn signaler(&mut self, numero: u32, signal: Signal) {
        let mac = self.mac();
        let Some(c) = self
            .canal
            .as_mut()
            .filter(|c| c.vivant && c.numero == numero)
        else {
            return;
        };
        let (taille, recu) = match signal {
            Signal::Ouverte => {
                c.ouvert = true;
                return;
            }
            Signal::Perdue => {
                c.perdu = true;
                return;
            }
            Signal::Emise => {
                c.envois.pop_front();
                return;
            }
            Signal::Texte(t) => {
                let texte = Texte::from(t);
                let taille = if mac {
                    2 * texte.unites().len()
                } else {
                    t.len()
                };
                (taille, Recu::Texte(texte))
            }
            Signal::Binaire(o) => (o.len(), Recu::Binaire(o.to_vec())),
        };
        if c.perdu {
            return;
        }
        c.volume += taille;
        let refuse = !mac && (taille == 0 || taille > MESSAGE_MAX);
        if refuse || c.volume > VOLUME_MAX || c.recus.len() >= LOT_MAX {
            c.perdu = true;
        } else {
            c.recus.push(recu);
        }
    }
    /// Une image. `t` : horloge monotone, `date` : heure du système, en ms. Vrai si l'état du salon a pu changer.
    pub fn actualiser(
        &mut self,
        t: f64,
        date: f64,
        course: Option<&mut Course>,
    ) -> Result<bool, Exception> {
        if self.canal.is_none() || (!self.mac() && !self.etat.ouvert) {
            return Ok(false);
        }
        if self.mac() {
            self.actualiser_mac(t, date, course)
        } else {
            // Un état refusé laisse aussi en place les pas dus de l'image précédente.
            let avant = std::mem::take(&mut self.retard);
            let vu = self.actualiser_windows(t, date, course);
            if vu.is_err() {
                self.retard = avant;
            }
            vu
        }
    }
    fn reconnecter(&mut self, t: f64, reprise: f64, course: Option<&mut Course>) -> bool {
        if t < reprise {
            return false;
        }
        self.connecter(course);
        true
    }
    /// Seul un invité encore au salon peut revenir sous le même code : le relais lui donne un nouvel identifiant.
    fn interrompre(&mut self, t: f64, course: Option<&mut Course>) {
        let e = &self.etat;
        let revenir = !self.code.is_empty() && !e.course && !e.depart && self.essais < ESSAIS;
        self.raccrocher();
        self.salon.fermer(course);
        self.etat = self.vide();
        if revenir {
            self.reprise = Some(t + f64::from(500 << self.essais));
            self.essais += 1;
            self.etat.ouvert = true;
            self.etat.reconnexion = self.essais;
            self.etat.code.clone_from(&self.code);
            self.etat.joueurs = self.places as i32;
            self.etat.message = "Liaison interrompue, reconnexion…".into();
        } else {
            self.etat.message = "Liaison interrompue".into();
        }
    }
    /// Livre les messages reçus puis fait avancer le salon.
    fn echanger(
        &mut self,
        t: f64,
        date: f64,
        mut course: Option<&mut Course>,
    ) -> Result<Option<Vue>, Exception> {
        let Some(c) = &mut self.canal else {
            return Ok(None);
        };
        self.salon.dater(t);
        c.volume = 0;
        for recu in std::mem::take(&mut c.recus) {
            let course = course.as_deref_mut();
            match recu {
                Recu::Texte(m) => self.salon.entree_texte(&m, course)?,
                Recu::Binaire(o) if o.len() <= MESSAGE_MAX => {
                    self.salon.entree_binaire(&o, course)?;
                }
                Recu::Binaire(_) => {}
            }
        }
        let attente = c.attente() as f64;
        self.salon.actualiser(t, c.ouvert, attente, date, course)
    }
    fn actualiser_mac(
        &mut self,
        t: f64,
        date: f64,
        mut course: Option<&mut Course>,
    ) -> Result<bool, Exception> {
        if let Some(reprise) = self.reprise {
            let fait = self.reconnecter(t, reprise, course);
            if fait {
                self.limite = Some(t + DELAI);
            }
            return Ok(fait);
        }
        let limite = *self.limite.get_or_insert(t + DELAI);
        let perdu = self.canal.as_ref().is_none_or(|c| c.perdu);
        if perdu || (self.etat.code.is_empty() && t > limite) {
            self.interrompre(t, course.as_deref_mut());
            if self.reprise.is_none() {
                self.abandonner(course, "Liaison interrompue".into());
            }
            return Ok(true);
        }
        let vue = self.echanger(t, date, course.as_deref_mut())?;
        for m in self.salon.sorties() {
            let taille = match &m {
                Trame::Texte(t) => 2 * t.encode_utf16().count(),
                Trame::Binaire(o) => o.len(),
            };
            let Some(c) = &mut self.canal else { break };
            if c.attente() + taille > VOLUME_MAX {
                c.perdu = true;
                continue;
            }
            c.envois.push_back(taille);
            self.ordres.push(Ordre::Envoyer(c.numero, m));
        }
        let Some(vue) = vue else { return Ok(false) };
        if vue.erreur {
            self.abandonner(course, vue.message.to_string());
            return Ok(true);
        }
        self.etat = EtatSalon {
            reconnexion: self.etat.reconnexion,
            ..EtatSalon::from(vue)
        };
        if self.etat.synchronise {
            (self.etat.reconnexion, self.essais) = (0, 0);
        }
        Ok(true)
    }
    fn abandonner(&mut self, course: Option<&mut Course>, message: String) {
        self.fermer(course);
        self.etat.message = message;
    }
    /// Contrairement au Mac, une exception coupe la liaison et les essais ne repartent jamais de zéro.
    fn actualiser_windows(
        &mut self,
        t: f64,
        date: f64,
        mut course: Option<&mut Course>,
    ) -> Result<bool, Exception> {
        if let Some(reprise) = self.reprise {
            let fait = self.reconnecter(t, reprise, course);
            if fait {
                self.limite = None;
            }
            return Ok(fait);
        }
        let limite = *self.limite.get_or_insert(t + DELAI);
        let perdu = self.canal.as_ref().is_none_or(|c| c.perdu);
        let vue = if perdu || (self.etat.code.is_empty() && t > limite) {
            Err(Exception)
        } else {
            self.echanger(t, date, course.as_deref_mut())
        };
        let vue = vue.and_then(|vue| self.envoyer_windows().map(|()| vue));
        let Ok(vue) = vue else {
            self.interrompre(t, course);
            return Ok(true);
        };
        let change = vue.is_some();
        if let Some(vue) = vue {
            if vue.erreur {
                self.raccrocher();
                self.salon.fermer(course);
                self.etat = EtatSalon {
                    message: couper(&vue.message, 120).to_string(),
                    ..self.vide()
                };
                return Ok(true);
            }
            // Le client refuse un état démesuré ou illisible, et garde alors le précédent.
            if vue.rtt.abs() >= 1e9 {
                return Err(Exception);
            }
            self.mesurer_retard(vue.course, course)?;
            self.etat = EtatSalon {
                code: couper(&vue.code, 4).to_string(),
                ..EtatSalon::from(vue)
            };
        } else {
            self.mesurer_retard(self.etat.course, course)?;
        }
        Ok(change)
    }
    fn mesurer_retard(
        &mut self,
        en_course: bool,
        course: Option<&mut Course>,
    ) -> Result<(), Exception> {
        if let (true, Some(course)) = (en_course, course) {
            self.retard = self.salon.retard(course).ok_or(Exception)?;
        }
        Ok(())
    }
    fn envoyer_windows(&mut self) -> Result<(), Exception> {
        for m in self.salon.sorties() {
            let taille = match &m {
                Trame::Texte(t) => t.len(),
                Trame::Binaire(o) => o.len(),
            };
            let c = self.canal.as_mut().ok_or(Exception)?;
            if taille > MESSAGE_MAX || c.attente() + taille > VOLUME_MAX {
                return Err(Exception);
            }
            c.envois.push_back(taille);
            self.ordres.push(Ordre::Envoyer(c.numero, m));
        }
        Ok(())
    }
    /// Après chaque pas de simulation.
    pub fn apres_pas(&mut self, faits: &[Fait], course: &Course) {
        self.salon.apres_pas(faits, course);
    }
}
impl From<Vue> for EtatSalon {
    fn from(v: Vue) -> Self {
        Self {
            ouvert: true,
            hote: v.hote,
            connecte: v.connecte,
            confirmation: v.confirmation,
            pret: v.pret,
            depart: v.depart,
            course: v.course,
            synchronise: v.synchronise,
            code: v.code.to_string(),
            message: v.message.to_string(),
            // `ToInt32` de JavaScript, zéro pour une mesure illisible.
            rtt: crate::meteo::math::entier32(v.rtt) as i32,
            reconnexion: 0,
            pilotes: v.pilotes as i32,
            machines: v.machines as i32,
            prets: v.prets as i32,
            joueurs: v.joueurs as i32,
            circuit: v.circuit as i32,
            tours: v.tours as i32,
            difficulte: v.difficulte as i32,
            saison: v.saison as i32,
            vent: v.vent as i32,
            moment: v.moment as i32,
            pluie: v.pluie as f32,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn image(l: &mut LiaisonSalon, t: f64) -> Vec<Ordre> {
        l.actualiser(t, 0., None).unwrap();
        l.ordres()
    }
    #[test]
    fn code_refuse_sans_connexion() {
        for code in ["abc", "ABCI", "ab1d", "é1"] {
            let mut l = LiaisonSalon::creer(Plateforme::Mac, "r");
            l.ouvrir("Zoé", code, 1, None);
            assert!(l.ordres().is_empty() && !l.etat.ouvert, "{code}");
            assert_eq!(l.etat.message, "Code de quatre lettres attendu");
        }
    }
    #[test]
    fn invite_perdu_revient_trois_fois() {
        for plateforme in [Plateforme::Mac, Plateforme::Windows] {
            let mut l = LiaisonSalon::creer(plateforme, "r");
            l.ouvrir("Zoé", "abcd", 1, None);
            assert_eq!(l.ordres(), [Ordre::Ouvrir(1)]);
            let mut t = 1000.;
            for n in 1..=3 {
                l.signaler(n, Signal::Perdue);
                assert_eq!(image(&mut l, t), [Ordre::Fermer(n)]);
                t += f64::from(500 << (n - 1));
                assert!(image(&mut l, t - 1.).is_empty());
                assert_eq!(image(&mut l, t), [Ordre::Ouvrir(n + 1)]);
            }
            l.signaler(4, Signal::Perdue);
            image(&mut l, t);
            assert!(!l.etat.ouvert);
            assert_eq!(l.etat.message, "Liaison interrompue");
        }
    }
    #[test]
    fn createur_salue_le_relais() {
        let mut l = LiaisonSalon::creer(Plateforme::Windows, "r");
        l.ouvrir("Zoé", "", 2, None);
        l.ordres();
        assert!(image(&mut l, 0.).is_empty());
        l.signaler(1, Signal::Ouverte);
        let attendu = r#"{"t":"creer","nom":"Zoé","joueurs":2}"#;
        assert_eq!(
            image(&mut l, 16.),
            [Ordre::Envoyer(1, Trame::Texte(attendu.into()))]
        );
    }
}
