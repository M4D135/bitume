use super::*;
use crate::circuit::{CATALOGUE, Maths, fabriquer};
use crate::conduite::Pneus;
use crate::meteo::Meteo;

fn piste(id: &str) -> Parcours {
    let def = CATALOGUE.iter().find(|k| k.id == id).unwrap();
    fabriquer(def, Maths::V8).unwrap()
}
fn course(meteo: Option<&Meteo>) -> Course<'_> {
    Course {
        meteo,
        en_course: true,
        partie: true,
        temps: 30.,
        tours_total: 12,
        ..Course::default()
    }
}
/// Un joueur à 1 500 m et un rival usé, à `distance` mètres de l'entrée.
fn voitures(c: &Parcours, distance: f64, usure: f64) -> [Voiture; 2] {
    let debut = c.stands.unwrap().debut;
    let v = |avant: f64, joueur, usure| Voiture {
        joueur,
        etat: Etat {
            s: ferro::dynamics::ramener(debut - avant, c.longueur),
            v: 25.,
            rapport: 3,
            usure: [usure; 4],
            carburant: f64::NAN,
            integrite_moteur: 1.,
            ..Etat::default()
        },
        ..Voiture::default()
    };
    [v(1500., true, 0.), v(distance, false, usure)]
}

#[test]
fn un_pneu_use_engage_l_approche() {
    let c = piste("sierra");
    let s = Strategie::nouvelle(&c, &[]).unwrap();
    let (co, mut v) = (course(None), voitures(&c, 200., 0.9));
    assert!(s.commandes(&co, &mut v, 0).is_none());
    assert!(s.commandes(&co, &mut v, 1).is_some());
    assert_eq!(v[1].ia.plan.phase, Phase::Approche);
    assert_eq!(v[1].ia.plan.motif, Some(Motif::Usure));
    assert_eq!(v[1].etat.pneus_prochain_arret, Some(Pneus::Slicks));
    assert!(!s.autorise(&co, &v, 1));
    for (distance, usure) in [(200., 0.1), (20., 0.9), (1400., 0.9)] {
        let mut v = voitures(&c, distance, usure);
        assert!(s.commandes(&co, &mut v, 1).is_none());
        assert_eq!(v[1].ia.plan.phase, Phase::Repos);
    }
}
#[test]
fn une_averse_breve_ne_change_pas_la_monte() {
    let c = piste("sierra");
    let s = Strategie::nouvelle(&c, &[]).unwrap();
    let pluie = Meteo {
        pluie: 1.,
        mouille: 1.,
        ..Meteo::default()
    };
    let (mut co, mut v) = (course(Some(&pluie)), voitures(&c, 350., 0.1));
    let attendre = |co: &mut Course, v: &mut [Voiture], secondes: usize| {
        (0..2 * secondes).any(|_| {
            co.temps += DECISION;
            s.commandes(co, v, 1).is_some()
        })
    };
    assert!(!attendre(&mut co, &mut v, 5));
    co.meteo = None;
    assert!(!attendre(&mut co, &mut v, 2));
    co.meteo = Some(&pluie);
    assert!(!attendre(&mut co, &mut v, 5));
    assert!(attendre(&mut co, &mut v, 5));
    assert_eq!(v[1].etat.pneus_prochain_arret, Some(Pneus::Pluie));
    assert_eq!(v[1].etat.pneus, Pneus::Slicks);
}
#[test]
fn un_humain_au_garage_ferme_l_admission() {
    let c = piste("sierra");
    let s = Strategie::nouvelle(&c, &[]).unwrap();
    let (co, mut v) = (course(None), voitures(&c, 0., 0.9));
    let stands = c.stands.unwrap();
    v[1].etat = Etat {
        s: stands.garage0 + 10.,
        d: stands.d_box,
        v: 0.,
        stands: Some(Service::Voie),
        ..v[1].etat
    };
    v[1].ia.plan.phase = Phase::Voie;
    assert!(s.autorise(&co, &v, 1) && s.service_possible(&co, &v, 1));
    v[0].etat = Etat {
        s: stands.garage0 + 30.,
        stands: None,
        ..v[1].etat
    };
    assert!(!s.service_possible(&co, &v, 1));
    s.commandes(&co, &mut v, 1).unwrap();
    assert_eq!(v[1].ia.plan.phase, Phase::Degager);
    assert_eq!(v[1].ia.plan.bloqueur, Some(0));
}
#[test]
fn etats_hors_du_jeu() {
    let mut c = piste("marseille");
    let co = course(None);
    let s = Strategie::nouvelle(&c, &[]).unwrap();
    assert!(!s.autorise(&co, &[], 3));
    let mut v = voitures(&c, 200., 0.9);
    v[1].ia.plan.phase = Phase::Voie;
    v[1].ia.plan.bloqueur = Some(9);
    v[0].etat.s = f64::NAN;
    assert!(s.commandes(&co, &mut v, 1).is_some());
    v[1].etat.s = 1e300;
    s.commandes(&co, &mut v, 1);
    c.stands = None;
    assert!(Strategie::nouvelle(&c, &[]).is_none());
}
