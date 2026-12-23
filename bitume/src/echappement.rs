//! Flammes et détonations d'échappement : décision à chaque pas de la course.
//! Chaque épisode (passage de rapport, pied levé, rupteur) est daté sur
//! l'horloge de la course et tire ses nombres d'un hachage de la graine, de
//! la voiture, du genre et de l'instant.
mod calcul;
pub use calcul::Calcul;
pub(crate) use calcul::{borner, max, min, ou_zero};
use std::f64::consts::PI;

pub const REGIME_FLAMME: f64 = 7000.;
pub const REGIME_PLEIN: f64 = 12300.;
pub const REGIME_CREPITEMENT: f64 = 8500.;
pub const REGIME_MAX: f64 = 12800.;
const GAZ_LEVE: f64 = 0.12;
const GAZ_OUVERT: f64 = 0.45;
const REGIME_RUPTEUR: f64 = 12700.;
const REGIME_RUPTEUR_SORTIE: f64 = 12000.;
const GAZ_RUPTEUR: f64 = 0.5;
const FENETRE: [f64; 2] = [0.012, 0.055];
const SECOND: [f64; 2] = [0.07, 0.13];
const CADENCE_RUPTEUR: f64 = 0.1;
const CREPITEMENT_DUREE: f64 = 1.6;
const CREPITEMENTS_MAX: u32 = 18;
const RECENT: f64 = 0.6;
const VITESSE_PASSAGE: f64 = 4.;
/// Coupure des gaz posée par la conduite au pas du passage.
const RAPPORT_DUREE: f64 = 0.08;

pub const SORTIES: usize = 4;
/// Flammes retenues par sortie, en anneau.
pub const IMPULSIONS: usize = 4;
pub const VIE_BOUFFEE: f64 = 0.16;
/// Les deux tubes hauts, puis les deux bas.
const HAUTES: [bool; SORTIES] = [true, true, false, false];
const TOUTES: u32 = (1 << SORTIES) - 1;
/// Tube haut et tube bas d'un même côté.
const BANC: [u32; 2] = [1 | 4, 2 | 8];
/// Fuseaux de flamme : larme lisse, tordue, coudée.
const FORMES: f64 = 3.;
const COUDEE: u8 = 2;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
#[repr(u8)]
pub enum Genre {
    Detonation = 1,
    Crepitement = 2,
    Rate = 3,
}

fn melange(mut x: u32) -> u32 {
    x ^= x >> 16;
    x = x.wrapping_mul(0x7feb352d);
    x ^= x >> 15;
    x = x.wrapping_mul(0x846ca68b);
    x ^ x >> 16
}
/// Tirage `i` d'une clé, entre 0 et 1 exclu.
pub fn tirage(cle: u32, i: u32) -> f64 {
    f64::from(melange(cle ^ i.wrapping_add(1).wrapping_mul(0x85EBCA77))) / 4294967296.
}
/// Tirage `m` (0 à 47) de l'événement `i` d'un épisode.
fn u(cle: u32, i: u32, m: u32) -> f64 {
    tirage(cle, i.wrapping_mul(48).wrapping_add(m))
}
const EPISODE: u32 = 0x5bd1e995;
fn fract(x: f64) -> f64 {
    x - x.floor()
}

/// Ce que lit l'échappement dans une voiture, après un pas de conduite.
#[derive(Clone, Copy, Debug, Default)]
pub struct Moteur {
    pub regime: f64,
    pub gaz: f64,
    pub rapport: i32,
    pub vitesse: f64,
    pub coupure: f64,
    pub abandon: bool,
    pub casse: bool,
    pub accident: bool,
    pub recuperation: bool,
    pub reparation: bool,
}
impl Moteur {
    /// Le moteur ne crache plus rien.
    fn hors(&self) -> bool {
        self.abandon || self.casse || self.accident || self.recuperation || self.reparation
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Impulsion {
    pub t0: f64,
    pub vie: f32,
    pub force: f32,
    pub long: f32,
    pub large: f32,
    pub genre: Option<Genre>,
    pub forme: u8,
    pub teinte: f32,
    pub roulis: f32,
    pub lacet: f32,
    pub tangage: f32,
    pub bouffee: f32,
}
const ETEINTE: Impulsion = Impulsion {
    t0: f64::NEG_INFINITY,
    vie: 0.,
    force: 0.,
    long: 0.,
    large: 0.,
    genre: None,
    forme: 0,
    teinte: 0.,
    roulis: 0.,
    lacet: 0.,
    tangage: 0.,
    bouffee: 0.,
};
#[derive(Clone, Copy, Debug)]
pub struct Sortie {
    pub impulsions: [Impulsion; IMPULSIONS],
    pub prochaine: u8,
}
/// Détonation d'un passage, ou son second claquement.
#[derive(Clone, Copy, Debug)]
pub struct Attente {
    pub t: f64,
    pub force: f32,
    pub genre: Genre,
    pub cle: u32,
    pub indice: u8,
}
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Phase {
    #[default]
    Eteint,
    EnCours,
    /// Attend que le pied revienne.
    Epuise,
}
#[derive(Clone, Copy, Debug, Default)]
pub struct Crepitements {
    pub phase: Phase,
    pub t0: f64,
    pub cle: u32,
    pub k: u16,
    pub prochain: f64,
    pub intensite: f32,
}
#[derive(Clone, Copy, Debug, Default)]
pub struct Rupteur {
    pub actif: bool,
    pub t0: f64,
    pub cle: u32,
    pub k: u32,
    pub prochain: f64,
}
impl Rupteur {
    fn instant(&self, i: u32) -> f64 {
        self.t0 + 0.022 + f64::from(i) * CADENCE_RUPTEUR + (u(self.cle, i, 1) - 0.5) * 0.03
    }
}
#[derive(Clone, Debug)]
pub struct Voiture {
    pub vu: bool,
    pub rapport: i8,
    pub vitesse: f32,
    pub regime: f32,
    pub gaz: f32,
    /// Dernier instant pied à fond.
    pub t_gaz: f64,
    pub attentes: [Option<Attente>; 2],
    pub crepitements: Crepitements,
    pub rupteur: Rupteur,
    pub sorties: [Sortie; SORTIES],
    /// Fin de la dernière flamme ou bouffée.
    pub fin: f64,
    pub intensite: f32,
}
impl Default for Voiture {
    fn default() -> Self {
        Self {
            vu: false,
            rapport: 0,
            vitesse: 0.,
            regime: 0.,
            gaz: 0.,
            t_gaz: f64::NEG_INFINITY,
            attentes: [None; 2],
            crepitements: Crepitements::default(),
            rupteur: Rupteur::default(),
            sorties: [Sortie {
                impulsions: [ETEINTE; IMPULSIONS],
                prochaine: 0,
            }; SORTIES],
            fin: f64::NEG_INFINITY,
            intensite: 0.,
        }
    }
}
impl Voiture {
    fn eteindre(&mut self) {
        self.attentes = [None; 2];
        self.crepitements.phase = Phase::Eteint;
        self.rupteur.actif = false;
    }
    /// Dernier état lu, rapports et places des anneaux restent en place.
    fn reinitialiser(&mut self) {
        self.vu = false;
        self.eteindre();
        self.t_gaz = f64::NEG_INFINITY;
        for i in self.sorties.iter_mut().flat_map(|s| &mut s.impulsions) {
            i.t0 = f64::NEG_INFINITY;
        }
        self.fin = f64::NEG_INFINITY;
        self.intensite = 0.;
    }
    fn memoriser(&mut self, m: &Moteur) {
        self.rapport = m.rapport as i8;
        self.vitesse = m.vitesse as f32;
        self.regime = m.regime as f32;
        self.gaz = m.gaz as f32;
    }
}

#[derive(Clone, Copy, Debug)]
pub struct Son {
    pub voiture: usize,
    pub genre: Genre,
    pub t: f64,
    pub force: f64,
    pub variante: u8,
    pub hauteur: f64,
}
pub const SONS: usize = 64;
/// File circulaire que lit le mixeur.
#[derive(Clone, Debug)]
pub struct Sons {
    /// Nombre d'événements depuis la création.
    pub n: usize,
    liste: [Son; SONS],
}
impl Sons {
    fn ajouter(&mut self, son: Son) {
        self.liste[self.n % SONS] = son;
        self.n += 1;
    }
    /// Événements ajoutés depuis le compte `avant` ; au-delà de 64, les
    /// plus anciens sont perdus.
    pub fn depuis(&self, avant: usize) -> impl Iterator<Item = &Son> {
        (avant.max(self.n.saturating_sub(SONS))..self.n).map(|i| &self.liste[i % SONS])
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Bilan {
    /// Flammes et bouffées en vol.
    pub flammes: usize,
    pub evenements: usize,
    pub detonations: u32,
    pub crepitements: u32,
    pub rates: u32,
}

#[derive(Clone, Debug)]
pub struct Echappement {
    pub calcul: Calcul,
    graine: u32,
    libere: bool,
    pub horloge: f64,
    /// Horloge du dernier pas ; garde un retour en arrière d'une course à l'autre.
    pub dernier: f64,
    pub voitures: Vec<Voiture>,
    pub sons: Sons,
    compte: [u32; 3],
}
impl Echappement {
    /// `n` voitures ; `graine` : celle de la course, mêlée à un sel propre.
    pub fn creer(n: usize, graine: u32) -> Self {
        Self::avec_calcul(n, graine, Calcul::default())
    }
    pub fn avec_calcul(n: usize, graine: u32, calcul: Calcul) -> Self {
        const SEL: u32 = 0x45434841;
        const VIDE: Son = Son {
            voiture: 0,
            genre: Genre::Detonation,
            t: 0.,
            force: 0.,
            variante: 0,
            hauteur: 1.,
        };
        Self {
            calcul,
            graine: graine ^ SEL,
            libere: false,
            horloge: 0.,
            dernier: f64::NEG_INFINITY,
            voitures: vec![Voiture::default(); n],
            sons: Sons {
                n: 0,
                liste: [VIDE; SONS],
            },
            compte: [0; 3],
        }
    }
    pub fn liberer(&mut self) {
        self.libere = true;
        self.reinitialiser();
    }
    fn reinitialiser(&mut self) {
        self.voitures.iter_mut().for_each(Voiture::reinitialiser);
    }
    /// Clé d'un épisode. L'instant est compté en pas de 1/120 s.
    pub fn cle(&self, k: usize, genre: Genre, t: f64) -> u32 {
        let voiture = (k as u32).wrapping_add(1).wrapping_mul(0x9E3779B1);
        let instant = calcul::arrondi(t * 120.) & 0xffffff;
        melange(melange(self.graine ^ voiture) ^ ((genre as u32) << 24 ^ instant))
    }

    /// Décision d'un pas. `horloge` : temps de la course après le pas.
    pub fn pas(&mut self, moteurs: &[Option<Moteur>], horloge: f64) {
        if self.libere || !horloge.is_finite() {
            return;
        }
        // Horloge reprise en arrière : nouvelle séance.
        if horloge < self.dernier - 1e-9 {
            self.reinitialiser();
        }
        self.dernier = horloge;
        self.horloge = horloge;
        let n = self.voitures.len().min(moteurs.len());
        for (k, m) in moteurs[..n].iter().enumerate() {
            if let Some(m) = m {
                let m = Moteur {
                    regime: ou_zero(m.regime),
                    gaz: ou_zero(m.gaz),
                    vitesse: ou_zero(m.vitesse).abs(),
                    coupure: ou_zero(m.coupure),
                    ..*m
                };
                self.pas_voiture(k, &m, horloge);
            }
        }
    }
    fn pas_voiture(&mut self, k: usize, m: &Moteur, horloge: f64) {
        let v = &mut self.voitures[k];
        let hors = m.hors();
        if hors || !v.vu {
            v.vu = !hors;
            v.memoriser(m);
            if hors {
                v.eteindre();
            }
            return;
        }
        if m.gaz >= GAZ_OUVERT {
            v.t_gaz = horloge;
        }
        let leve = m.regime >= REGIME_CREPITEMENT && m.gaz <= GAZ_LEVE;

        // Régime et gaz d'avant le passage : ceux du pas précédent.
        let avant = i32::from(v.rapport);
        if m.rapport != avant
            && avant >= 1
            && m.rapport >= 1
            && m.rapport.abs_diff(avant) == 1
            && m.vitesse > VITESSE_PASSAGE
        {
            let t = if m.coupure > 0. && m.coupure <= RAPPORT_DUREE {
                horloge - (RAPPORT_DUREE - m.coupure)
            } else {
                horloge
            };
            let regime = max(m.regime, v.regime.into());
            let gaz = v.gaz.into();
            self.passage(k, t, m.rapport > avant, regime, gaz, leve);
        }

        let actif = self.voitures[k].rupteur.actif;
        let seuil = if actif {
            REGIME_RUPTEUR_SORTIE
        } else {
            REGIME_RUPTEUR
        };
        let au_rupteur = m.gaz >= GAZ_RUPTEUR && m.regime >= seuil;
        if actif {
            let limite = if au_rupteur { horloge } else { horloge - 1e-9 };
            self.avancer_rupteur(k, limite, m.vitesse);
            self.voitures[k].rupteur.actif = au_rupteur;
        } else if au_rupteur {
            self.demarrer_rupteur(k, horloge);
            self.avancer_rupteur(k, horloge, m.vitesse);
        }

        self.avancer_crepitements(k, if leve { horloge } else { horloge - 1e-9 });
        if !leve {
            self.voitures[k].crepitements.phase = Phase::Eteint;
        } else if self.voitures[k].crepitements.phase == Phase::Eteint {
            let recent = horloge - self.voitures[k].t_gaz <= RECENT;
            self.demarrer_crepitements(k, horloge, m.regime, recent);
            self.avancer_crepitements(k, horloge);
        }

        for j in 0..2 {
            let Some(a) = self.voitures[k].attentes[j].take_if(|a| a.t <= horloge) else {
                continue;
            };
            let i = a.indice.into();
            let masque = if a.genre == Genre::Detonation {
                TOUTES
            } else {
                BANC[usize::from(u(a.cle, i, 3) >= 0.5)]
            };
            self.emettre(k, a.genre, a.t, a.force.into(), masque, a.cle, i);
        }
        let intensite = if horloge < self.voitures[k].fin {
            self.intensite(k, horloge)
        } else {
            0.
        };
        let v = &mut self.voitures[k];
        v.memoriser(m);
        v.intensite = intensite as f32;
    }

    /// La détonation suit presque toujours une montée à haut régime ; un
    /// rétrogradage claque moins souvent et relance les crépitements.
    fn passage(&mut self, k: usize, t: f64, haut: bool, regime: f64, gaz: f64, leve: bool) {
        if !haut {
            if self.voitures[k].crepitements.phase == Phase::EnCours {
                self.avancer_crepitements(k, t - 1e-9);
                self.voitures[k].crepitements.phase = Phase::Eteint;
            }
            if leve {
                self.demarrer_crepitements(k, t, regime, true);
            }
        }
        if regime < REGIME_FLAMME {
            return;
        }
        let cle = self.cle(k, Genre::Detonation, t);
        let alea = |i| tirage(cle ^ EPISODE, i);
        let f = borner(
            (regime - REGIME_FLAMME) / (REGIME_PLEIN - REGIME_FLAMME),
            0.,
            1.,
        );
        let chance = if haut {
            min(1., 0.3 + 0.85 * f)
        } else {
            0.25 + 0.45 * f
        };
        if alea(0) >= chance {
            return;
        }
        let force = if haut {
            (0.45 + 0.55 * f) * (0.55 + 0.45 * borner(gaz, 0., 1.))
        } else {
            (0.3 + 0.4 * f) * 0.8
        };
        let second = alea(2) < if haut { 0.45 } else { 0.6 };
        self.voitures[k].attentes = [
            Some(Attente {
                t: t + FENETRE[0] + (FENETRE[1] - FENETRE[0]) * alea(1),
                force: force as f32,
                genre: Genre::Detonation,
                cle,
                indice: 0,
            }),
            second.then(|| Attente {
                t: t + SECOND[0] + (SECOND[1] - SECOND[0]) * alea(3),
                force: (force * (0.3 + 0.3 * alea(4))) as f32,
                genre: Genre::Crepitement,
                cle,
                indice: 1,
            }),
        ];
    }

    fn demarrer_crepitements(&mut self, k: usize, t: f64, regime: f64, recent: bool) {
        let cle = self.cle(k, Genre::Crepitement, t);
        let charge = borner(
            (regime - REGIME_CREPITEMENT) / (REGIME_MAX - REGIME_CREPITEMENT),
            0.,
            1.,
        );
        self.voitures[k].crepitements = Crepitements {
            phase: Phase::EnCours,
            t0: t,
            cle,
            k: 0,
            prochain: t + 0.016 + 0.05 * tirage(cle ^ EPISODE, 0),
            intensite: ((0.35 + 0.65 * charge) * if recent { 1. } else { 0.7 }) as f32,
        };
    }
    /// Claquements dus jusqu'à `limite` : espacés de 30 à 150 ms au début,
    /// de plus en plus rares et faibles.
    fn avancer_crepitements(&mut self, k: usize, limite: f64) {
        loop {
            let e = self.voitures[k].crepitements;
            if e.phase != Phase::EnCours || e.prochain > limite {
                return;
            }
            let (i, c, t) = (u32::from(e.k), e.cle, e.prochain);
            let age = t - e.t0;
            let force =
                f64::from(e.intensite) * self.calcul.exp(-age / 0.8) * (0.4 + 0.6 * u(c, i, 2));
            // Un banc entier, sinon un seul tube, le haut plus souvent.
            let banc = usize::from(u(c, i, 3) >= 0.5);
            let choix = u(c, i, 7);
            let masque = if choix < 0.55 {
                BANC[banc]
            } else {
                1 << (banc + if choix < 0.82 { 0 } else { 2 })
            };
            self.emettre(k, Genre::Crepitement, t, force, masque, c, i);
            let prochain = t + (0.03 + 0.12 * self.calcul.pow(u(c, i, 1), 1.7)) * (1. + age / 0.6);
            let e = &mut self.voitures[k].crepitements;
            e.k += 1;
            e.prochain = prochain;
            if i + 1 >= CREPITEMENTS_MAX || prochain - e.t0 > CREPITEMENT_DUREE || force < 0.04 {
                e.phase = Phase::Epuise;
            }
        }
    }

    fn demarrer_rupteur(&mut self, k: usize, t: f64) {
        let mut r = Rupteur {
            actif: true,
            t0: t,
            cle: self.cle(k, Genre::Rate, t),
            k: 0,
            prochain: 0.,
        };
        r.prochain = r.instant(0);
        self.voitures[k].rupteur = r;
    }
    /// Une coupure par dixième de seconde, à 15 ms près ; à l'arrêt, le
    /// moteur rebondit sans charge et crache moins.
    fn avancer_rupteur(&mut self, k: usize, limite: f64, vitesse: f64) {
        let arret = vitesse < 1.;
        loop {
            let r = self.voitures[k].rupteur;
            if r.prochain > limite {
                return;
            }
            let (i, c) = (r.k, r.cle);
            if u(c, i, 0) < if arret { 0.45 } else { 0.7 } {
                let force = (0.55 + 0.4 * u(c, i, 2)) * if arret { 0.75 } else { 1. };
                let masque = if u(c, i, 3) < 0.6 {
                    TOUTES
                } else {
                    BANC[(i & 1) as usize]
                };
                self.emettre(k, Genre::Rate, r.prochain, force, masque, c, i);
            }
            let suivant = i.wrapping_add(1);
            let e = &mut self.voitures[k].rupteur;
            e.k = suivant;
            e.prochain = r.instant(suivant);
        }
    }

    /// Une entrée de la file des sons et une flamme dans chaque sortie du masque.
    #[allow(clippy::too_many_arguments)]
    fn emettre(&mut self, k: usize, genre: Genre, t: f64, force: f64, masque: u32, c: u32, i: u32) {
        self.sons.ajouter(Son {
            voiture: k,
            genre,
            t,
            force,
            variante: (u(c, i, 5) * 7.) as u8,
            hauteur: 0.9 + 0.2 * u(c, i, 6),
        });
        self.compte[genre as usize - 1] += 1;
        let bleue = u(c, i, 4) < 0.25;
        let forme = (u(c, i, 40) * FORMES) as u8;
        let v = &mut self.voitures[k];
        for (o, sortie) in v.sorties.iter_mut().enumerate() {
            if masque & 1 << o != 0 {
                let f = impulsion(o, genre, t, force, c, i, bleue, forme);
                let fin = f.t0 + f.duree();
                sortie.impulsions[usize::from(sortie.prochaine) % IMPULSIONS] = f.arrondir();
                sortie.prochaine = (sortie.prochaine + 1) % IMPULSIONS as u8;
                if fin > v.fin {
                    v.fin = fin;
                }
            }
        }
    }

    /// Intensité de flamme d'une voiture, 0 à 1 environ : la plus forte de
    /// ses sorties.
    pub fn intensite(&self, k: usize, t: f64) -> f64 {
        let mut m = 0.;
        let sorties = self.voitures.get(k).map_or(&[][..], |v| &v.sorties);
        for i in sorties.iter().flat_map(|s| &s.impulsions) {
            let v = enveloppe(self.calcul, t - i.t0, i.vie.into()) * f64::from(i.force);
            if v > m {
                m = v;
            }
        }
        m
    }
    pub fn bilan(&self) -> Bilan {
        let flammes = self
            .voitures
            .iter()
            .flat_map(|v| &v.sorties)
            .flat_map(|s| &s.impulsions)
            .filter(|i| {
                let a = self.horloge - i.t0;
                let bouffee = if i.bouffee > 0. { VIE_BOUFFEE } else { 0. };
                a >= 0. && a < max(i.vie.into(), bouffee)
            })
            .count();
        let [detonations, crepitements, rates] = self.compte;
        Bilan {
            flammes,
            evenements: self.sons.n,
            detonations,
            crepitements,
            rates,
        }
    }
}

/// Flamme avant son rangement en binaire32 : la fin se calcule sur les
/// valeurs en binaire64.
struct Flamme {
    t0: f64,
    vie: f64,
    force: f64,
    long: f64,
    large: f64,
    genre: Genre,
    forme: u8,
    teinte: f64,
    roulis: f64,
    lacet: f64,
    tangage: f64,
    bouffee: f64,
}
impl Flamme {
    fn duree(&self) -> f64 {
        max(self.vie, if self.bouffee > 0. { VIE_BOUFFEE } else { 0. })
    }
    fn arrondir(&self) -> Impulsion {
        Impulsion {
            t0: self.t0,
            vie: self.vie as f32,
            force: self.force as f32,
            long: self.long as f32,
            large: self.large as f32,
            genre: Some(self.genre),
            forme: self.forme,
            teinte: self.teinte as f32,
            roulis: self.roulis as f32,
            lacet: self.lacet as f32,
            tangage: self.tangage as f32,
            bouffee: self.bouffee as f32,
        }
    }
}
#[allow(clippy::too_many_arguments)]
fn impulsion(
    o: usize,
    genre: Genre,
    t: f64,
    force: f64,
    c: u32,
    i: u32,
    bleue: bool,
    forme: u8,
) -> Flamme {
    let alea = |n: u32| u(c, i, 8 + o as u32 * 8 + n);
    let (u0, u1, u2, u7) = (alea(0), alea(1), alea(2), alea(7));
    let (vie, mut long, mut large, teinte, bouffee, t0);
    match genre {
        Genre::Detonation => {
            vie = 0.095 + 0.05 * u0;
            long = (0.3 + 0.34 * force) * (0.85 + 0.3 * u1);
            large = (0.17 + 0.1 * force) * (0.9 + 0.2 * u2);
            teinte = 0.8 + 0.2 * fract(u7 * 7.31);
            bouffee = force * (0.7 + 0.3 * fract(u7 * 13.37));
            t0 = t + 0.005 * u7;
        }
        Genre::Crepitement => {
            vie = 0.035 + 0.045 * u0;
            long = (0.14 + 0.34 * force) * (0.8 + 0.4 * u1);
            large = (0.08 + 0.08 * force) * (0.85 + 0.3 * u2);
            // Bleue ou orangée, jamais un mélange des deux.
            let nuance = 0.2 * fract(u7 * 5.17);
            teinte = if bleue { nuance } else { 0.8 + nuance };
            bouffee = if u7 < 0.12 { 0.35 * force } else { 0. };
            t0 = t;
        }
        Genre::Rate => {
            vie = 0.07 + 0.04 * u0;
            long = (0.25 + 0.3 * force) * (0.85 + 0.3 * u1);
            large = (0.11 + 0.07 * force) * (0.9 + 0.2 * u2);
            teinte = 0.85 + 0.15 * fract(u7 * 3.7);
            bouffee = if u7 < 0.5 { 0.6 * force } else { 0. };
            t0 = t;
        }
    }
    if !HAUTES[o] {
        long *= 0.9;
        large *= 0.92;
    }
    Flamme {
        t0,
        vie,
        force,
        long,
        large,
        genre,
        forme,
        teinte,
        // La larme coudée garde son coude vers le haut.
        roulis: if forme == COUDEE {
            (alea(4) - 0.5) * 0.9
        } else {
            alea(4) * 2. * PI
        },
        lacet: (alea(5) - 0.5) * 0.16,
        tangage: (alea(6) - 0.5) * 0.2,
        bouffee,
    }
}

/// Montée brève, 14 ms au plus, puis extinction ; nulle hors de la vie de la flamme.
pub fn enveloppe(calcul: Calcul, a: f64, vie: f64) -> f64 {
    if a.is_nan() || a < 0. || a >= vie {
        return 0.;
    }
    let ta = min(0.014, vie * 0.22);
    if a < ta {
        (a / ta).sqrt()
    } else {
        calcul.pow(1. - (a - ta) / (vie - ta), 1.35)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const DT: f64 = 1. / 120.;
    fn moteur(regime: f64, gaz: f64, rapport: i32) -> Option<Moteur> {
        Some(Moteur {
            regime,
            gaz,
            rapport,
            vitesse: 40.,
            ..Default::default()
        })
    }
    /// Montée de 3e en 4e au pas 120, à la fin d'une accélération.
    fn montee(graine: u32, regime: f64) -> Echappement {
        let mut e = Echappement::creer(1, graine);
        for i in 0..240 {
            let mut m = moteur(regime, 1., if i < 120 { 3 } else { 4 });
            if let Some(m) = m.as_mut().filter(|_| i == 120) {
                m.coupure = RAPPORT_DUREE;
            }
            e.pas(&[m], f64::from(i) * DT);
        }
        e
    }
    #[test]
    fn detonation_apres_un_passage_a_haut_regime() {
        for graine in 0..20 {
            let e = montee(graine, 12300.);
            let son = e.sons.depuis(0).next().unwrap();
            assert_eq!(son.genre, Genre::Detonation);
            let retard = son.t - 120. * DT;
            assert!((0.012..=0.055 + 1e-9).contains(&retard));
            assert_eq!(montee(graine, 6500.).sons.n, 0);
        }
    }
    #[test]
    fn crepitements_du_pied_leve_puis_silence() {
        let mut e = Echappement::creer(1, 5);
        for i in 0..600 {
            let gaz = if i < 60 { 1. } else { 0. };
            e.pas(&[moteur(11000., gaz, 4)], f64::from(i) * DT);
        }
        let b = e.bilan();
        assert!((3..=CREPITEMENTS_MAX).contains(&b.crepitements));
        assert_eq!((b.flammes, b.detonations, b.rates), (0, 0, 0));
        assert_eq!(e.voitures[0].crepitements.phase, Phase::Epuise);
    }
    #[test]
    fn retour_en_arriere_et_liberation() {
        let mut e = montee(3, 12300.);
        e.pas(&[moteur(12300., 1., 4)], 0.5);
        assert_eq!(e.voitures[0].fin, f64::NEG_INFINITY);
        let n = e.sons.n;
        assert_eq!(e.intensite(1, 0.5), 0.);
        e.liberer();
        e.pas(&[moteur(12800., 1., 4)], 9.);
        assert_eq!((e.horloge, e.sons.n), (0.5, n));
    }
    #[test]
    fn file_limitee_a_64_sons() {
        let mut e = Echappement::creer(1, 8);
        e.pas(&[moteur(12800., 1., 5)], 0.);
        e.pas(&[moteur(12800., 1., 5)], 1.);
        e.pas(&[moteur(12800., 1., 5)], 60.);
        assert!(e.sons.n > SONS);
        assert_eq!(e.sons.depuis(0).count(), SONS);
    }
}
