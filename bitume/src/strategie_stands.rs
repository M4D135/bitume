//! Arrêts aux stands des rivaux, traduits de `src/strategie-stands.js` : quand s'arrêter, puis comment conduire
//! l'approche, l'attente, la sortie et le dégagement d'une file bloquée.
//!
//! Rien ici n'écrit la pose ni ne répare une voiture : [`Strategie::commandes`] rend des pédales et un volant, et note
//! la monte voulue. La course ouvre le service après [`Strategie::autorise`] et [`Strategie::service_possible`]. La
//! décision se prend deux fois par seconde ; le guidage suit chaque pas de simulation.
mod decision;
mod etat;
mod guidage;
mod maths;

use crate::chaussee;
use crate::circuit::{Parcours, Stands, max, min};
use crate::conduite::{Surface, adherence_voiture};
use crate::couverts::{self, Couvert};
pub use etat::{Arret, Course, Etat, Ia, Motif, Phase, Plan, Service, Voiture};

/// Usure qui appelle un arrêt.
pub const USURE: f64 = 0.72;
/// Gain d'adhérence d'une autre monte, et durée pendant laquelle il doit tenir (s).
pub const GAIN_MONTE: f64 = 0.12;
pub const DUREE_MONTE: f64 = 8.;
/// Intervalle entre deux décisions (s).
pub const DECISION: f64 = 0.5;
/// Délai avant un nouvel arrêt (s).
pub const ATTENTE: f64 = 25.;
/// Durée maximale d'une approche (s).
pub const TEMPS_MAXIMUM: f64 = 90.;
pub const VITESSE_VOIE: f64 = 9.5;
/// Distance entre deux voitures en attente (m).
pub const INTERVALLE: f64 = 9.;
pub const MARGE_ARRET: f64 = 2.;
pub const RECUL_DISTANCE: f64 = 5.;
pub const RECUL_DUREE: f64 = 6.;
pub const RECUL_ESSAIS: u32 = 2;

/// `Math.max(a, Math.min(b, x))`.
fn borner(x: f64, a: f64, b: f64) -> f64 {
    max(a, min(b, x))
}
fn rampe(s: f64, a: f64, b: f64) -> f64 {
    let t = borner((s - a) / (b - a), 0., 1.);
    t * t * (3. - 2. * t)
}

/// Stratégie d'un circuit, à refaire si sa voie des stands change.
#[derive(Clone, Copy, Debug)]
pub struct Strategie<'a> {
    circuit: &'a Parcours,
    couverts: &'a [Couvert],
    stands: &'a Stands,
    /// −1 à gauche, 1 à droite.
    cote: f64,
    /// Voie séparée de la piste par un muret, avec un box en retrait : toute voie préparée par le circuit.
    separe: bool,
    /// Abscisse de sortie où le bord de la voie rejoint celui de la piste.
    jonction: f64,
}
impl<'a> Strategie<'a> {
    /// `None` sur un circuit sans stands : aucune voiture ne s'y arrête.
    pub fn nouvelle(circuit: &'a Parcours, couverts: &'a [Couvert]) -> Option<Self> {
        let stands = circuit.stands.as_ref()?;
        let cote = if stands.cote.is_nan() || stands.cote == 0. {
            1.
        } else {
            stands.cote
        };
        let mut jonction = stands.mur1;
        if stands.detachee {
            let bord = circuit.largeur / 2. + stands.demi + 0.8;
            let mut avant = stands.mur1;
            jonction = stands.fin;
            for _ in 0..20 {
                let milieu = (avant + jonction) / 2.;
                if cote * circuit.axe_stands(milieu) > bord {
                    avant = milieu;
                } else {
                    jonction = milieu;
                }
            }
        }
        Some(Self {
            circuit,
            couverts,
            stands,
            cote,
            separe: stands.d_box.is_finite(),
            jonction,
        })
    }

    /// Écart signé entre l'entrée de la voie et `s`.
    fn depuis_entree(&self, s: f64) -> f64 {
        self.circuit.ecart(self.stands.debut, s)
    }
    /// Garages, mesurés depuis l'entrée de la voie.
    fn garages(&self) -> [f64; 2] {
        let v = self.stands;
        [v.garage0 - v.debut, v.garage1 - v.debut]
    }
    /// Décalage du box.
    fn place(&self) -> f64 {
        if self.stands.d_box.is_nan() {
            self.stands.d
        } else {
            self.stands.d_box
        }
    }
    fn surface(&self, course: &Course, s: f64) -> chaussee::Surface {
        if couverts::segment(self.circuit.longueur, self.couverts, s, 0., None).is_some() {
            return chaussee::Surface {
                abri: true,
                ..Default::default()
            };
        }
        chaussee::exposee(course.meteo)
    }

    /// La voiture `i`, si cette machine la conduit et qu'elle court encore.
    fn eligible(&self, course: &Course, voitures: &[Voiture], i: usize) -> Option<Voiture> {
        let v = *voitures.get(i)?;
        let e = &v.etat;
        (!course.termine
            && course.en_course
            && !v.distant
            && !v.fini
            && !v.abandon
            && (!v.pilotee() || v.reprise)
            && e.s.is_finite()
            && e.d.is_finite()
            && e.v.is_finite())
        .then_some(v)
    }

    /// Ouvre le service de la course à un rival engagé dans son arrêt.
    pub fn autorise(&self, course: &Course, voitures: &[Voiture], i: usize) -> bool {
        let Some(v) = self.eligible(course, voitures, i) else {
            return false;
        };
        match v.ia.plan.phase {
            Phase::Approche => {
                self.depuis_entree(v.etat.s) >= 0.
                    && (v.arrivee_apres_stand || course.partie && !course.drapeau)
            }
            Phase::Voie | Phase::Service => true,
            Phase::Sortie => v.etat.stands.is_some(),
            Phase::Repos | Phase::Degager => false,
        }
    }

    /// Le box est libre et personne n'est devant dans la file. À relire après les contacts, juste avant l'admission.
    pub fn service_possible(&self, course: &Course, voitures: &[Voiture], i: usize) -> bool {
        let Some(v) = self.eligible(course, voitures, i) else {
            return false;
        };
        if !matches!(v.ia.plan.phase, Phase::Voie | Phase::Service) {
            return false;
        }
        let x = self.depuis_entree(v.etat.s);
        !voitures.iter().enumerate().any(|(j, o)| {
            let ox = self.depuis_entree(o.etat.s);
            j != i
                && (self.au_garage(o, ox)
                    && (o.etat.stands == Some(Service::Service) || self.gene_garage(o))
                    || self.precede((j, o, ox), (i, x)))
        })
    }
    fn au_garage(&self, o: &Voiture, ox: f64) -> bool {
        let [g0, g1] = self.garages();
        (o.etat.d - self.place()).abs() < 2.8 && ox >= g0 - 12. && ox <= g1 + 6.
    }
    /// Pilote humain, dans la voie ou assez lent pour s'y garer.
    fn gene_garage(&self, o: &Voiture) -> bool {
        o.pilotee() && !o.reprise && (o.etat.stands.is_some() || o.etat.v.abs() < 13.)
    }
    /// La voiture `j` compte dans la file, devant la voiture `i`. Les abscisses partent de l'entrée de la voie.
    fn precede(&self, (j, o, ox): (usize, &Voiture, f64), (i, x): (usize, f64)) -> bool {
        let phase = o.ia.plan.phase;
        let fin = if phase == Phase::Sortie {
            self.garages()[1] + 12.
        } else {
            self.stands.fin - self.stands.debut + 12.
        };
        !o.distant
            && !o.fini
            && !o.abandon
            && phase != Phase::Repos
            && phase != Phase::Degager
            && ox <= fin
            && (ox > x + 0.25 || (ox - x).abs() <= 0.25 && j < i)
    }

    /// Commandes de la voiture `i`, ou `None` pour lui laisser sa conduite ordinaire.
    pub fn commandes(&self, course: &Course, voitures: &mut [Voiture], i: usize) -> Option<Arret> {
        let mut v = self.eligible(course, voitures, i)?;
        let arret = self.conduire(course, voitures, i, &mut v);
        voitures[i] = v;
        arret
    }
    fn conduire(
        &self,
        course: &Course,
        voitures: &[Voiture],
        i: usize,
        v: &mut Voiture,
    ) -> Option<Arret> {
        if v.etat.empechee() {
            if v.ia.plan.phase != Phase::Repos {
                v.finir(course.temps);
            }
            return None;
        }
        if v.ia.plan.phase == Phase::Repos && !self.engager(course, v) {
            return None;
        }
        self.changer_phase(course, v);
        if v.ia.plan.phase == Phase::Service {
            return Some(Arret::nouveau(0., 1., 0.));
        }
        self.guider(course, voitures, i, v)
    }
    fn changer_phase(&self, course: &Course, v: &mut Voiture) {
        let p = &mut v.ia.plan;
        let stands = v.etat.stands;
        if stands.is_none()
            && !v.arrivee_apres_stand
            && p.phase == Phase::Approche
            && (course.drapeau || !course.partie)
        {
            p.phase = Phase::Degager;
        }
        match stands {
            Some(service) if p.phase != Phase::Degager => {
                p.vu_stand = true;
                p.phase = match service {
                    Service::Voie => Phase::Voie,
                    Service::Service => Phase::Service,
                    Service::Sortie => Phase::Sortie,
                };
                p.reussi |= service == Service::Sortie;
            }
            _ if p.vu_stand && p.phase != Phase::Sortie => p.phase = Phase::Degager,
            _ => {}
        }
        if matches!(p.phase, Phase::Approche | Phase::Voie)
            && (self.depuis_entree(v.etat.s) > self.garages()[1]
                || course.temps - p.debut > TEMPS_MAXIMUM)
        {
            p.phase = Phase::Degager;
        }
    }
}

/// Adhérence de la voiture. Une usure absente vaut zéro, comme dans l'original.
fn adherence(e: &Etat, s: chaussee::Surface) -> f64 {
    let usure = e.usure.map(|u| if u.is_finite() { u } else { 0. });
    adherence_voiture(e.pneus, revetement(s), e.charges, usure)
}
fn revetement(s: chaussee::Surface) -> Surface {
    Surface {
        eau: s.eau,
        neige: s.neige,
        ..Default::default()
    }
}

#[cfg(test)]
mod tests;
