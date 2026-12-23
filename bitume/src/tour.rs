//! Tour complet.
//!
//! Écarts entre voitures et cartouche de classement, façon télévision : portage de Tour.hpp. Les
//! écarts se mesurent au même endroit sur la piste, par rapport à la voiture immédiatement
//! précédente. L'hôte peint les commandes du cartouche.
pub mod cartouche;

use crate::championnat::{Client, Course, NOMS, Telemetrie};
pub use cartouche::{Cartouche, Commande};

/// Dernier passage d'une voiture sur une boucle de chronométrage, une tous les 100 m environ.
#[derive(Clone, Copy, PartialEq, Debug)]
pub struct Passage {
    /// Négatif avant la première mesure.
    pub boucle: i32,
    pub heure: f64,
}
const AUCUN: Passage = Passage {
    boucle: -1,
    heure: 0.,
};
#[derive(Clone, Copy, PartialEq, Debug)]
struct Concurrent {
    progression: f64,
    heure_arrivee: f64,
    changement: f64,
    rang: i32,
    sens: i32,
    pneu: i32,
    stand: bool,
    abandon: bool,
    dernier: Passage,
}
const NOUVEAU: Concurrent = Concurrent {
    progression: 0.,
    heure_arrivee: -1.,
    changement: -4.,
    rang: 0,
    sens: 0,
    pneu: 0,
    stand: false,
    abandon: false,
    dernier: AUCUN,
};

#[derive(Clone, Default, PartialEq, Eq, Debug)]
pub struct Ligne {
    pub rang: i32,
    pub id: usize,
    pub gomme: i32,
    /// 1 après une place gagnée, -1 après une place perdue, pendant trois secondes.
    pub fleche: i32,
    pub intervalle: String,
}
#[derive(Clone, Default, PartialEq, Eq, Debug)]
pub struct Affiche {
    pub titre: String,
    /// Six au plus : les trois premiers, puis la voiture suivie et ses voisines.
    pub lignes: Vec<Ligne>,
    pub couleur: usize,
    pub suivie: usize,
}

#[derive(Clone, Debug)]
pub struct TourTv {
    pub livree: i32,
    /// Voiture surlignée : celle du joueur, ou la voiture filmée de la démonstration, où la
    /// première n'est pas « VOUS ».
    suivie: usize,
    demo: bool,
    nb: i32,
    tour: i32,
    tours: i32,
    par_tour: i32,
    ouvert: bool,
    temps: f64,
    longueur: f64,
    pas: f64,
    voitures: [Concurrent; 12],
    ordre: [usize; 12],
    /// Deux tours de passages pour chaque voiture.
    passages: Vec<Passage>,
    image: Option<Cartouche>,
    affiche: Affiche,
    periode: i32,
}
impl Default for TourTv {
    fn default() -> Self {
        Self {
            livree: 0,
            suivie: 0,
            demo: false,
            nb: 0,
            tour: 0,
            tours: 0,
            par_tour: 0,
            ouvert: false,
            temps: -1.,
            longueur: 0.,
            pas: 1.,
            voitures: [NOUVEAU; 12],
            ordre: [0; 12],
            passages: Vec::new(),
            image: None,
            affiche: Affiche::default(),
            periode: -1,
        }
    }
}

impl TourTv {
    pub fn suivre_voiture(&mut self, voiture: usize, demonstration: bool) {
        self.suivie = voiture.min(11);
        self.demo = demonstration;
    }
    pub fn reinitialiser(&mut self) {
        self.temps = -1.;
        self.nb = 0;
        self.longueur = 0.;
        self.passages.clear();
        self.voitures = [NOUVEAU; 12];
        self.ordre = [0; 12];
        self.image = None;
        self.affiche = Affiche::default();
        self.periode = -1;
    }
    /// Lit une trame. Le moteur donne le rang officiel et la progression déroulée. Une piste de
    /// même longueur n'est pas distinguée de la précédente, même si elle s'ouvre.
    pub fn suivre<C: Client>(
        &mut self,
        c: &Course,
        longueur: f32,
        ouvert: bool,
        etats: &[Telemetrie; 12],
    ) {
        let longueur = f64::from(longueur);
        if c.temps < self.temps || c.participants != self.nb || longueur != self.longueur {
            self.reinitialiser();
            self.nb = c.participants.clamp(1, 12);
            self.longueur = longueur;
            self.ouvert = ouvert;
            let boucles = if longueur.is_finite() {
                longueur / 100.
            } else {
                0.
            };
            self.par_tour = (boucles.round() as i32).max(12);
            self.pas = longueur / f64::from(self.par_tour);
            self.passages = vec![AUCUN; 2 * self.par_tour as usize * self.nb as usize];
        }
        for (i, t) in etats.iter().enumerate().take(self.nb as usize) {
            let v = self.voitures[i];
            let (a, b) = (v.progression, t.progression);
            let mut dernier = v.dernier;
            if self.temps >= 0.
                && c.temps > self.temps
                && b > a
                && b - a < 0.25 * self.longueur
                && !t.abandon
                && v.heure_arrivee < 0.
            {
                let premiere = ((a / self.pas).floor() as i32).saturating_add(1).max(0);
                let fin = (b / self.pas).floor() as i32;
                for k in premiere..=fin {
                    let part = C::somme_double(f64::from(k), self.pas, -a) / (b - a);
                    let heure = C::somme_double(c.temps - self.temps, part, self.temps);
                    dernier = Passage { boucle: k, heure };
                    let case = self.case(i, k);
                    if let Some(p) = self.passages.get_mut(case) {
                        *p = dernier;
                    }
                }
            }
            let rang = t.position.clamp(1, self.nb);
            let v = &mut self.voitures[i];
            v.dernier = dernier;
            if v.rang != 0 && rang != v.rang && c.temps > 0. {
                v.sens = if rang < v.rang { 1 } else { -1 };
                v.changement = c.temps;
            }
            v.rang = rang;
            self.ordre[rang as usize - 1] = i;
            v.progression = b;
            v.pneu = t.pneus;
            v.abandon = t.abandon;
            v.heure_arrivee = t.temps_final;
            v.stand = t.stand != 0 && !c.pilotes[i].arrive;
        }
        self.temps = c.temps;
        self.tours = c.tours;
        self.tour = c.pilotes[self.ordre[0]].tour;
    }
    fn case(&self, voiture: usize, boucle: i32) -> usize {
        let memoire = 2 * self.par_tour as usize;
        voiture * memoire + boucle as usize % memoire.max(1)
    }
    /// Dernier passage mesuré d'une voiture, à l'heure de course.
    pub fn passage(&self, voiture: usize) -> Passage {
        self.voitures.get(voiture).map_or(AUCUN, |v| v.dernier)
    }
    pub fn classement(&self) -> Affiche {
        let titre = if self.ouvert {
            "CLASSEMENT".to_owned()
        } else if self.voitures[self.ordre[0]].heure_arrivee >= 0. {
            "ARRIVÉE".to_owned()
        } else if self.temps <= 0. {
            "DÉPART".to_owned()
        } else if self.tours > 1 && self.tour >= self.tours {
            "DERNIER TOUR".to_owned()
        } else {
            format!("TOUR {}/{}", self.tour, self.tours)
        };
        let suivie = self.voitures[self.suivie].rang;
        let lignes = (0..self.nb)
            .filter(|r| *r <= 2 || (r + 1 - suivie).abs() <= 1)
            .map(|r| {
                let id = self.ordre[r as usize];
                let v = &self.voitures[id];
                let recent = self.temps - v.changement < 3.;
                Ligne {
                    rang: r + 1,
                    id,
                    gomme: v.pneu,
                    fleche: if recent { v.sens } else { 0 },
                    intervalle: self.ecart(r as usize),
                }
            })
            .collect();
        Affiche {
            titre,
            lignes,
            couleur: self.livree.clamp(0, 11) as usize,
            suivie: self.suivie,
        }
    }
    /// Cartouche à peindre pour un écran de `largeur` sur `hauteur` pixels. Le booléen annonce un
    /// nouveau dessin ; sinon l'image précédente reste valable.
    pub fn dessiner<C: Client>(&mut self, largeur: f32, hauteur: f32) -> (&Cartouche, bool) {
        let periode = C::somme_double(self.temps, 6., 1e-7).floor() as i32;
        let ecran = [largeur, hauteur];
        let garde = self.image.as_ref().is_some_and(|i| i.ecran == ecran);
        let meme_instant = self.periode == periode
            && self.livree == self.affiche.couleur as i32
            && self.suivie == self.affiche.suivie;
        if !garde || !meme_instant {
            self.periode = periode;
            let affiche = self.classement();
            if !garde || affiche != self.affiche {
                self.affiche = affiche;
                self.image = None;
            }
        }
        let neuf = self.image.is_none();
        let (affiche, demo) = (&self.affiche, self.demo);
        let image = self
            .image
            .get_or_insert_with(|| Cartouche::composer(affiche, demo, ecran));
        (image, neuf)
    }
    /// Colonne des intervalles, pour la voiture du rang `r` compté depuis zéro.
    fn ecart(&self, r: usize) -> String {
        let v = &self.voitures[self.ordre[r]];
        if v.abandon {
            return "Abandon".to_owned();
        }
        if v.stand {
            return "Stand".to_owned();
        }
        if self.temps <= 0. {
            return String::new();
        }
        if r == 0 {
            return "TÊTE".to_owned();
        }
        let id = self.ordre[r - 1];
        let devant = &self.voitures[id];
        if v.heure_arrivee > 0. && devant.heure_arrivee > 0. {
            return secondes(v.heure_arrivee - devant.heure_arrivee);
        }
        let k = v.dernier.boucle;
        if k < 0 || devant.dernier.boucle < k {
            return SANS_MESURE.to_owned();
        }
        let retard = if self.ouvert {
            0
        } else {
            (devant.dernier.boucle - k) / self.par_tour.max(1)
        };
        if retard > 0 {
            return format!("+{retard} tour{}", if retard == 1 { "" } else { "s" });
        }
        // Pas de valeur de remplacement tant qu'il n'y a pas de mesure commune, notamment après
        // un dépassement ou un replacement.
        match self.passages.get(self.case(id, k)) {
            Some(p) if p.boucle == k => secondes(v.dernier.heure - p.heure),
            _ => SANS_MESURE.to_owned(),
        }
    }
}
const SANS_MESURE: &str = "—";
fn secondes(t: f64) -> String {
    if t < 0. {
        return SANS_MESURE.to_owned();
    }
    let ms = (t * 1000.).round() as i64;
    format!("+{},{:03}", ms / 1000, ms % 1000)
}
/// Code à trois lettres du pilote. La première voiture de la démonstration est celle d'Aubrac.
fn code(id: usize, demo: bool) -> String {
    match id {
        0 if demo => "AUB".to_owned(),
        0 => "VOUS".to_owned(),
        _ => {
            let nom = NOMS[id].rsplit(' ').next().unwrap_or("");
            nom.chars().take(3).collect::<String>().to_ascii_uppercase()
        }
    }
}

#[cfg(test)]
mod tests;
