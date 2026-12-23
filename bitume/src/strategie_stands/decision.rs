//! Décision au repos : faut-il s'arrêter à la prochaine entrée des stands ?
use super::{
    Course, DECISION, DUREE_MONTE, GAIN_MONTE, Motif, Phase, Strategie, USURE, Voiture, adherence,
    borner, max, min, revetement,
};
use crate::conduite::conseil;

impl Strategie<'_> {
    /// Engage l'approche si un motif tient et que l'entrée est à bonne distance.
    pub(super) fn engager(&self, course: &Course, v: &mut Voiture) -> bool {
        let (c, stands, temps) = (self.circuit, self.stands, course.temps);
        let e = &mut v.etat;
        let p = &mut v.ia.plan;
        if temps < p.prochaine_decision {
            return false;
        }
        let duree = borner(temps - p.derniere_decision, 0., DECISION * 2.);
        p.derniere_decision = temps;
        p.prochaine_decision = temps + DECISION;
        // En feu, elle n'attend ni le délai ni le passage suivant d'un arrêt précédent.
        let feu = e.en_feu();
        if !course.partie
            || course.drapeau
            || temps < 5.
            || e.stands_sortie
            || !feu && (temps < p.attendre || v.max_passages <= p.passage_attente)
            || e.v < 0.
            || !e.usure.iter().all(|u| u.is_finite())
        {
            return false;
        }
        let usure = e.usure.into_iter().fold(0., max);
        let surface = self.surface(course, e.s);
        let mut conseillee = e.pneus;
        if !surface.abri {
            let sol = revetement(surface);
            conseillee = conseil(sol);
            let gain = conseillee.adherence(sol, 0.) / max(0.05, e.pneus.adherence(sol, 0.)) - 1.;
            if conseillee != e.pneus && gain >= GAIN_MONTE {
                p.duree_candidat = if p.candidat == Some(conseillee) {
                    p.duree_candidat + duree
                } else {
                    0.
                };
                p.candidat = Some(conseillee);
            } else {
                p.candidat = None;
                p.duree_candidat = 0.;
            }
        }
        let usee = usure >= USURE;
        let inadapte = p.duree_candidat >= DUREE_MONTE;
        let distance = c.ecart(e.s, stands.debut);
        let derniers = f64::from(course.tours_total - v.tours.max(0));
        let restant = if c.ouvert {
            let arrivee = if c.arrivee.is_nan() {
                c.longueur
            } else {
                c.arrivee
            };
            arrivee - e.s
        } else {
            derniers * c.longueur - e.s
        };
        let avant_prochain = if c.ouvert {
            restant
        } else {
            min(restant, c.longueur + max(0., distance))
        };
        // 0,72 L/km à pleine charge et le ralenti, avec une marge d'approche.
        let essence =
            e.carburant.is_finite() && e.carburant < max(0., avant_prochain) * 0.00076 + 0.25;
        let trop_tard = if c.ouvert {
            restant < 1500.
        } else {
            derniers <= 1.
        };
        if !feu && !essence && (!(usee || inadapte) || trop_tard) {
            return false;
        }
        // Le toit d'un tunnel ne doit pas faire choisir des slicks. En feu, la voiture garde sa monte.
        if surface.abri && !feu {
            return false;
        }
        let adhesion = max(0.25, adherence(e, surface));
        let freinage = max(0., e.v * e.v - stands.vitesse * stands.vitesse) / (12. * adhesion)
            + 1.5 * e.v
            + 35.;
        let portee = min(c.longueur * 0.4, max(350., freinage + 100.));
        if distance < 35. || distance > portee || distance < freinage * 0.8 {
            return false;
        }
        p.phase = Phase::Approche;
        p.motif = Some(if feu {
            Motif::Feu
        } else if essence {
            Motif::Carburant
        } else if usee {
            Motif::Usure
        } else {
            Motif::Monte
        });
        p.pneus = if inadapte {
            p.candidat
        } else if usee {
            Some(conseillee)
        } else {
            Some(e.pneus)
        };
        p.debut = temps;
        p.revision = e.service_pneus;
        p.vu_stand = false;
        p.reussi = false;
        p.recul = 0;
        p.recul_essais = 0;
        p.contourne = false;
        p.bloqueur = None;
        e.pneus_prochain_arret = p.pneus;
        v.ia.oublier_duels();
        true
    }
}
