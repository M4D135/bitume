use super::*;
use crate::geometrie_piste::calcul::Natif;

const LISTE: [&str; 5] = ["c0", "c1", "c2", "c3", "c4"];

/// Trois tours, dernier passage dans l'ordre des identifiants. `rapide` fait le meilleur premier
/// tour sans changer sa place.
fn manche(coupe: &mut Championnat, circuit: &str, rapide: usize, abandon: bool) {
    let mut c = Course::depart(false, 12, 3);
    assert!(coupe.demarrer(&c, circuit));
    for tour in 1..=3 {
        for k in 0..12 {
            let id = if tour == 1 { (k + rapide) % 12 } else { k };
            if abandon && tour == 3 && id == 0 {
                continue;
            }
            c.temps = if tour == 1 {
                50.
            } else {
                60. * f64::from(tour)
            } + k as f64 * 0.125;
            if tour < 3 {
                c.pilotes[id].tour += 1;
            } else {
                c.pilotes[id].arrive = true;
            }
            coupe.suivre(&c);
        }
    }
    c.fini = !abandon;
    let trace = Trace::default();
    assert!(coupe.valider_sans_moteur::<Natif>(&c, circuit, &trace, 0., abandon));
    assert!(!coupe.valider_sans_moteur::<Natif>(&c, circuit, &trace, 0., abandon));
}
#[test]
fn bareme_bonus_et_abandon() {
    let mut coupe = Championnat::default();
    assert!(!coupe.creer("autre", &LISTE) && coupe.creer("integral", &LISTE));
    manche(&mut coupe, "c0", 0, false);
    let points = |c: &Championnat| c.derniere().unwrap().resultats.map(|r| r.points);
    assert_eq!(points(&coupe), [26, 18, 15, 12, 10, 8, 6, 4, 2, 1, 0, 0]);
    manche(&mut coupe, "c1", 9, false);
    assert_eq!(points(&coupe)[9], 2);
    manche(&mut coupe, "c2", 10, false);
    assert!(coupe.derniere().unwrap().resultats.iter().all(|r| !r.bonus));
    manche(&mut coupe, "c3", 0, true);
    let dernier = coupe.derniere().unwrap().resultats[11];
    assert!(dernier.id == 0 && dernier.abandon && dernier.points == 0);
    manche(&mut coupe, "c4", 1, false);
    let tete = coupe.classement()[0];
    assert!(coupe.termine() && coupe.circuit().is_none());
    assert_eq!(
        (tete.id, tete.points, tete.victoires, tete.podiums),
        (0, 101, 4, 4)
    );
}
#[test]
fn reprise_apres_retrait_de_circuits() {
    let mut coupe = Championnat::default();
    coupe.creer("integral", &LISTE);
    manche(&mut coupe, "c0", 0, false);
    let donnees = coupe.donnees();
    let mut suite = Championnat::default();
    assert!(suite.restaurer(&donnees, &["c4", "c3", "c2"]));
    assert_eq!(
        (suite.index(), suite.nombre(), suite.circuit()),
        (1, 4, Some(2))
    );
    assert_eq!(suite.classement()[0].points, 26);
    let Valeur::Dictionnaire(mut d) = donnees else {
        panic!()
    };
    d.insert("indexManche".into(), Valeur::Entier(-1));
    let avant = suite.clone();
    assert!(!suite.restaurer(&Valeur::Dictionnaire(d), &LISTE) && suite == avant);
}
#[test]
fn stockage_refuse() {
    let mut coupe = Championnat::default();
    assert!(!coupe.sauver(|_, _| true) && coupe.sauvegarde_ok());
    coupe.creer("monde", &LISTE);
    assert!(!coupe.sauver(|cle, _| cle != CLE) && !coupe.sauvegarde_ok());
}
