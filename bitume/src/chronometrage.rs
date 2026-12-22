//! Chronométrage par secteurs, traduit de `src/chronometrage.js`.
//!
//! Affichage seulement : rien ici ne change la conduite ni le classement. La course appelle `avancer` à chaque pas,
//! `ligne` à chaque tour bouclé et `replacer` à chaque replacement. Le tour est coupé en trois secteurs ; des boucles
//! tous les ~100 m relèvent l'heure de passage, et l'écart entre deux voitures est la différence de leurs heures à la
//! même boucle. Les valeurs absentes restent des NaN et les identifiants absents −1, comme dans l'original.
//!
//! Aucune fonction transcendante : JavaScriptCore et V8 donnent les mêmes bits.

/// Distance visée entre deux boucles de chronométrage (m).
pub const ECART_BOUCLES: f64 = 100.;
/// Fins des secteurs 1 et 2, en part du tour, quand le circuit ne les donne pas.
pub const BORNES: [f64; 2] = [1. / 3., 2. / 3.];

/// `Violet` : meilleur de la séance ; `Vert` : meilleur du pilote ; `Invalide` : tour non homologué.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Couleur {
    #[default]
    Aucune,
    Jaune,
    Vert,
    Violet,
    Invalide,
}

/// Passage marquant, lu par l'affichage.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(i8)]
pub enum Passage {
    Secteur1,
    Secteur2,
    Tour,
}

/// Ce que le chronométrage lit d'une voiture de la course.
#[derive(Clone, Copy, Debug)]
pub struct Voiture {
    pub id: usize,
    /// Passages de ligne, −1 avant le premier.
    pub passages: i32,
    pub debut_tour: f64,
    pub tours: i32,
    pub tour_valide: bool,
    pub fini: bool,
    pub abandon: bool,
}

#[derive(Clone, Debug)]
pub struct Pilote {
    /// Borne attendue : 0, 1, puis 2 pour la ligne ; −1 sans tour chronométré.
    pub prochain: i8,
    /// Tour en cours : cumuls aux bornes, temps et couleurs des secteurs.
    pub cumuls: [f64; 2],
    pub secteurs: [f64; 3],
    pub couleurs: [Couleur; 3],
    pub perso_secteurs: [f64; 3],
    /// Cumuls du meilleur tour du pilote.
    pub perso_cumuls: [f64; 2],
    pub dernier_temps: f64,
    pub dernier_secteurs: [f64; 3],
    pub dernier_couleurs: [Couleur; 3],
    pub couleur_tour: Couleur,
    /// Heure de la ligne au dernier tour bouclé.
    pub t_fin: f64,
    pub n_passages: u32,
    pub passage: Option<Passage>,
    pub t_passage: f64,
    /// Cumul au secteur ou temps du tour, puis référence de la séance au même point et son détenteur.
    pub temps_passage: f64,
    pub ref_passage: f64,
    pub detenteur_passage: i16,
    pub couleur_passage: Couleur,
    pub tour_passage: i32,
    /// Dernière boucle franchie, en indice absolu (tour × n + boucle), et son heure.
    pub derniere: i32,
    pub t_derniere: f64,
}

#[derive(Clone, Debug)]
pub struct Seance {
    pub meilleurs_secteurs: [f64; 3],
    pub detenteurs_secteurs: [i16; 3],
    pub meilleur_tour: f64,
    pub detenteur_tour: i32,
    pub cumuls_meilleur: [f64; 2],
}

/// État d'une course, possédé par l'appelant.
#[derive(Clone, Debug)]
pub struct Chronometrage {
    pub longueur: f64,
    /// Nombre de boucles par tour.
    pub n: usize,
    pub pas: f64,
    pub bornes: [f64; 2],
    pub pilotes: Vec<Pilote>,
    pub seance: Seance,
    /// Heures aux boucles des deux derniers tours de chaque voiture (pair, impair), et tour où elles ont été prises.
    pub boucles: Vec<f64>,
    pub tours_boucles: Vec<i32>,
}

/// `temps` en secondes avec `tours` à 0, ou `tours` de retard avec `temps` NaN. NaN et 0 : pas de boucle commune.
#[derive(Clone, Copy, Debug)]
pub struct Ecart {
    pub temps: f64,
    pub tours: i32,
}

impl Pilote {
    fn neuf(attendre: bool) -> Self {
        Self {
            prochain: if attendre { -1 } else { 0 },
            cumuls: [f64::NAN; 2],
            secteurs: [f64::NAN; 3],
            couleurs: [Couleur::Aucune; 3],
            perso_secteurs: [f64::INFINITY; 3],
            perso_cumuls: [f64::NAN; 2],
            dernier_temps: f64::NAN,
            dernier_secteurs: [f64::NAN; 3],
            dernier_couleurs: [Couleur::Aucune; 3],
            couleur_tour: Couleur::Aucune,
            t_fin: f64::NEG_INFINITY,
            n_passages: 0,
            passage: None,
            t_passage: f64::NEG_INFINITY,
            temps_passage: f64::NAN,
            ref_passage: f64::NAN,
            detenteur_passage: -1,
            couleur_passage: Couleur::Aucune,
            tour_passage: 0,
            derniere: -1,
            t_derniere: f64::NAN,
        }
    }

    fn nouveau_tour(&mut self) {
        self.prochain = 0;
        self.cumuls = [f64::NAN; 2];
        self.secteurs = [f64::NAN; 3];
        self.couleurs = [Couleur::Aucune; 3];
    }

    /// Fin du secteur `k` (0 ou 1) franchie à l'heure `t`.
    fn borne(&mut self, seance: &mut Seance, v: &Voiture, k: usize, t: f64) {
        let cumul = t - v.debut_tour;
        let temps = if k == 0 {
            cumul
        } else {
            cumul - self.cumuls[0]
        };
        self.cumuls[k] = cumul;
        self.secteurs[k] = temps;
        let couleur = self.couleur_secteur(seance, v.id, k, temps, v.tour_valide);
        self.couleurs[k] = couleur;
        self.marquer(Marque {
            quoi: if k == 0 {
                Passage::Secteur1
            } else {
                Passage::Secteur2
            },
            t,
            temps: cumul,
            reference: seance.cumuls_meilleur[k],
            detenteur: seance.detenteur_tour,
            couleur,
            tour: v.tours.wrapping_add(1),
        });
        self.prochain = k as i8 + 1;
    }

    fn couleur_secteur(
        &mut self,
        seance: &mut Seance,
        id: usize,
        k: usize,
        temps: f64,
        valide: bool,
    ) -> Couleur {
        if !valide || temps.is_nan() || temps <= 0. {
            return Couleur::Invalide;
        }
        let mut couleur = Couleur::Jaune;
        if temps < self.perso_secteurs[k] {
            self.perso_secteurs[k] = temps;
            couleur = Couleur::Vert;
        }
        if temps < seance.meilleurs_secteurs[k] {
            seance.meilleurs_secteurs[k] = temps;
            seance.detenteurs_secteurs[k] = id as i16;
            couleur = Couleur::Violet;
        }
        couleur
    }

    fn marquer(&mut self, m: Marque) {
        self.n_passages = self.n_passages.wrapping_add(1);
        self.passage = Some(m.quoi);
        self.t_passage = m.t;
        self.temps_passage = m.temps;
        self.ref_passage = m.reference;
        self.detenteur_passage = if m.reference.is_finite() {
            m.detenteur as i16
        } else {
            -1
        };
        self.couleur_passage = m.couleur;
        self.tour_passage = m.tour;
    }
}

struct Marque {
    quoi: Passage,
    t: f64,
    temps: f64,
    reference: f64,
    detenteur: i32,
    couleur: Couleur,
    tour: i32,
}

impl Chronometrage {
    /// `attendre` : le premier tour chronométré part de la ligne (tour lancé) et non du vert. `limites` : fins des
    /// secteurs 1 et 2 comptées depuis la ligne ; absentes ou incohérentes, le tiers et les deux tiers du tour.
    pub fn creer(nb: usize, longueur: f64, attendre: bool, limites: Option<&[f64]>) -> Self {
        let n = (longueur / ECART_BOUCLES).round().max(12.);
        let bornes = match limites {
            Some(&[a, b]) if a > 0. && b > a && b < longueur => [a, b],
            _ => BORNES.map(|f| f * longueur),
        };
        let releves = nb * 2 * n as usize;
        Self {
            longueur,
            n: n as usize,
            pas: longueur / n,
            bornes,
            pilotes: vec![Pilote::neuf(attendre); nb],
            seance: Seance {
                meilleurs_secteurs: [f64::INFINITY; 3],
                detenteurs_secteurs: [-1; 3],
                meilleur_tour: f64::INFINITY,
                detenteur_tour: -1,
                cumuls_meilleur: [f64::NAN; 2],
            },
            boucles: vec![f64::NAN; releves],
            tours_boucles: vec![-1; releves],
        }
    }

    fn boucle(&mut self, id: usize, tour: i32, k: f64, t: f64) {
        let n = self.n as f64;
        // Calcul en f64 comme l'original : une abscisse négative y désigne la case précédente, ou aucune.
        let case = (id as f64 * 2. + f64::from(tour & 1)) * n + k;
        if case >= 0. && case < self.boucles.len() as f64 {
            self.boucles[case as usize] = t;
            self.tours_boucles[case as usize] = tour;
        }
        let pilote = &mut self.pilotes[id];
        pilote.derniere = vers_int32(f64::from(tour) * n + k);
        pilote.t_derniere = t;
    }

    /// Un pas d'une voiture sur circuit fermé, après le compte des passages de ligne du même pas. `a` et `b` :
    /// abscisses depuis la ligne avant et après le pas ; `t0`, `dt` : début et durée du pas.
    pub fn avancer(&mut self, v: &Voiture, a: f64, b: f64, t0: f64, dt: f64) {
        if v.fini || v.abandon || v.passages < 0 || v.id >= self.pilotes.len() {
            return;
        }
        let l = self.longueur;
        if a > 0.75 * l && b < 0.25 * l {
            // Même heure interpolée que le passage de ligne : boucle 0 du tour qui commence.
            self.boucle(v.id, v.passages, 0., t0 + dt * (l - a) / (l - a + b));
            return;
        }
        // Arrêt, recul, ou saut d'un replacement.
        let avance = b > a;
        if !avance || b - a > 0.25 * l {
            return;
        }
        let pilote = &mut self.pilotes[v.id];
        if let k @ (0 | 1) = pilote.prochain {
            let k = k as usize;
            let s = self.bornes[k];
            if a < s && b >= s {
                pilote.borne(&mut self.seance, v, k, t0 + dt * (s - a) / (b - a));
            }
        }
        let kb = (b / self.pas).floor();
        if kb > (a / self.pas).floor() && kb < self.n as f64 {
            self.boucle(
                v.id,
                v.passages,
                kb,
                t0 + dt * (kb * self.pas - a) / (b - a),
            );
        }
    }

    /// Tour bouclé à l'heure `t`, une fois `v.tours` à jour. `valide` : tour homologué ; `meilleur_perso` : meilleur
    /// tour du pilote.
    pub fn ligne(&mut self, v: &Voiture, t: f64, temps: f64, valide: bool, meilleur_perso: bool) {
        if v.id >= self.pilotes.len() {
            return;
        }
        // La boucle de la ligne est relevée ici aussi : une voiture finie ne passe plus par `avancer`.
        self.boucle(v.id, v.passages, 0., t);
        let (p, seance) = (&mut self.pilotes[v.id], &mut self.seance);
        let Ok(k) = usize::try_from(p.prochain) else {
            return;
        };
        if k == 2 {
            let temps3 = temps - p.cumuls[1];
            p.secteurs[2] = temps3;
            p.couleurs[2] = p.couleur_secteur(seance, v.id, 2, temps3, valide);
        } else {
            p.couleurs[k..].fill(Couleur::Invalide);
        }
        let (reference, detenteur) = (seance.meilleur_tour, seance.detenteur_tour);
        let mut couleur = Couleur::Invalide;
        if valide {
            couleur = Couleur::Jaune;
            if meilleur_perso {
                couleur = Couleur::Vert;
                p.perso_cumuls = p.cumuls;
            }
            if temps < seance.meilleur_tour {
                seance.meilleur_tour = temps;
                seance.detenteur_tour = v.id as i32;
                seance.cumuls_meilleur = p.cumuls;
                couleur = Couleur::Violet;
            }
        }
        p.dernier_temps = temps;
        p.couleur_tour = couleur;
        p.t_fin = t;
        p.dernier_secteurs = p.secteurs;
        p.dernier_couleurs = p.couleurs;
        p.marquer(Marque {
            quoi: Passage::Tour,
            t,
            temps,
            reference: if reference.is_finite() {
                reference
            } else {
                f64::NAN
            },
            detenteur,
            couleur,
            tour: v.tours,
        });
        p.nouveau_tour();
    }

    /// Chrono : premier passage de ligne, le tour lancé commence.
    pub fn depart(&mut self, id: usize) {
        if let Some(p) = self.pilotes.get_mut(id) {
            p.nouveau_tour();
        }
    }

    /// Voiture replacée à l'abscisse `b` : les bornes sautées en avant sont déclassées, la suite reste dans l'ordre.
    pub fn replacer(&mut self, id: usize, b: f64) {
        let Some(p) = self.pilotes.get_mut(id) else {
            return;
        };
        while let k @ (0 | 1) = p.prochain
            && b >= self.bornes[k as usize]
        {
            let k = k as usize;
            p.couleurs[k] = Couleur::Invalide;
            p.secteurs[k] = f64::NAN;
            p.cumuls[k] = f64::NAN;
            p.prochain += 1;
        }
    }

    /// Heure de passage à la boucle d'indice absolu `idx` (tour × n + boucle), NaN si elle est inconnue.
    pub fn heure(&self, id: usize, idx: i32) -> f64 {
        let Ok(boucle) = usize::try_from(idx) else {
            return f64::NAN;
        };
        if id >= self.pilotes.len() {
            return f64::NAN;
        }
        let (tour, k) = (boucle / self.n, boucle % self.n);
        let case = (id * 2 + (tour & 1)) * self.n + k;
        if self.tours_boucles[case] == tour as i32 {
            self.boucles[case]
        } else {
            f64::NAN
        }
    }

    /// Écart de `derriere` sur `devant`, relevé à la dernière boucle franchie par `derriere`.
    pub fn ecart(&self, devant: usize, derriere: usize) -> Ecart {
        let inconnu = Ecart {
            temps: f64::NAN,
            tours: 0,
        };
        let (Some(d), Some(p)) = (self.pilotes.get(devant), self.pilotes.get(derriere)) else {
            return inconnu;
        };
        if p.derniere < 0 || d.derniere < 0 {
            return inconnu;
        }
        let avance = d.derniere - p.derniere;
        if let Ok(avance) = usize::try_from(avance)
            && avance >= self.n
        {
            return Ecart {
                tours: (avance / self.n) as i32,
                ..inconnu
            };
        }
        Ecart {
            temps: p.t_derniere - self.heure(devant, p.derniere),
            tours: 0,
        }
    }
}

/// Rangement d'un entier dans un Int32Array : modulo 2³².
fn vers_int32(x: f64) -> i32 {
    x.rem_euclid(4_294_967_296.) as u32 as i32
}

#[cfg(test)]
mod tests {
    use super::*;

    const VOITURE: Voiture = Voiture {
        id: 0,
        passages: 0,
        debut_tour: 0.,
        tours: 0,
        tour_valide: true,
        fini: false,
        abandon: false,
    };

    /// Deuxième contrôle de `verifications/chronometrage.test.mjs`.
    #[test]
    fn tour_lance_et_replacement() {
        let mut t = Chronometrage::creer(1, 2400., true, None);
        let mut v = VOITURE;
        t.avancer(&v, 100., 900., 0., 1.);
        assert!(t.pilotes[0].secteurs[0].is_nan());
        t.depart(0);
        v.debut_tour = 10.;
        t.avancer(&v, 700., 900., 20., 1.);
        assert_eq!(t.pilotes[0].secteurs[0], 10.5);
        assert_eq!(t.pilotes[0].couleurs[0], Couleur::Violet);
        v.tour_valide = false;
        t.replacer(0, 1700.);
        assert_eq!(t.pilotes[0].couleurs[1], Couleur::Invalide);
        assert_eq!(t.pilotes[0].prochain, 2);
        v.tours = 1;
        t.ligne(&v, 50., 40., false, false);
        assert_eq!(t.pilotes[0].couleur_tour, Couleur::Invalide);
        assert_eq!(t.pilotes[0].couleurs[0], Couleur::Aucune);
        assert_eq!(t.seance.meilleur_tour, f64::INFINITY);
        assert_eq!(t.seance.meilleurs_secteurs[0], 10.5);
    }

    #[test]
    fn ecart_en_secondes_puis_en_tours() {
        let mut t = Chronometrage::creer(2, 1200., false, None);
        let derriere = Voiture { id: 1, ..VOITURE };
        assert!(t.ecart(0, 1).temps.is_nan());
        t.avancer(&VOITURE, 90., 110., 10., 1.);
        t.avancer(&derriere, 90., 110., 13., 1.);
        assert_eq!((t.ecart(0, 1).temps, t.ecart(0, 1).tours), (3., 0));
        let devant = Voiture {
            passages: 1,
            ..VOITURE
        };
        t.avancer(&devant, 90., 110., 40., 1.);
        assert!(t.ecart(0, 1).temps.is_nan());
        assert_eq!(t.ecart(0, 1).tours, 1);
    }

    #[test]
    fn entrees_hors_du_jeu_sans_panique() {
        let mut t = Chronometrage::creer(1, 0., false, Some(&[1.]));
        let inconnue = Voiture { id: 9, ..VOITURE };
        for x in [f64::NAN, f64::INFINITY, f64::NEG_INFINITY, -1e300, 1e300] {
            for v in [VOITURE, inconnue] {
                t.avancer(&v, x, 1., x, x);
                t.avancer(&v, 0., x, x, x);
                t.ligne(&v, x, x, true, true);
                t.replacer(v.id, x);
                t.depart(v.id);
            }
        }
        assert!(t.heure(9, 3).is_nan() && t.heure(0, i32::MIN).is_nan());
        assert!(t.ecart(0, 9).temps.is_nan());
    }
}
