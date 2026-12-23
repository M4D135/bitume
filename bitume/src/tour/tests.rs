use super::*;
use crate::geometrie_piste::calcul::Natif;

fn trame() -> [Telemetrie; 12] {
    std::array::from_fn(|i| Telemetrie {
        position: if i == 0 { 12 } else { i as i32 },
        pneus: i as i32 % 4,
        ..Telemetrie::default()
    })
}
fn rouler(tv: &mut TourTv, c: &mut Course, t: &mut [Telemetrie; 12], pas: std::ops::Range<i32>) {
    for k in pas {
        c.temps = f64::from(k) / 120.;
        for e in t.iter_mut() {
            let delai =
                f64::from(e.position - 1) * 0.317 + if e.position == 12 { 0.211 } else { 0. };
            e.progression = 47.83 * (c.temps - delai) - 2.;
        }
        tv.suivre::<Natif>(c, 1200., false, t);
    }
}
#[test]
fn intervalles_a_la_boucle() {
    let (mut tv, mut c, mut t) = (TourTv::default(), Course::default(), trame());
    rouler(&mut tv, &mut c, &mut t, 0..1);
    let a = tv.classement();
    assert_eq!(
        (a.titre.as_str(), a.lignes.len(), a.lignes[4].id),
        ("DÉPART", 5, 0)
    );
    rouler(&mut tv, &mut c, &mut t, 1..11);
    assert_eq!(tv.classement().lignes[1].intervalle, "—");
    rouler(&mut tv, &mut c, &mut t, 11..701);
    let ecarts = tv.classement().lignes.into_iter().map(|l| l.intervalle);
    assert_eq!(
        ecarts.collect::<Vec<_>>(),
        ["TÊTE", "+0,317", "+0,317", "+0,317", "+0,528"]
    );
}
#[test]
fn image_gardee_entre_deux_rafraichissements() {
    let (mut tv, mut c, mut t) = (TourTv::default(), Course::default(), trame());
    rouler(&mut tv, &mut c, &mut t, 0..700);
    assert!(tv.dessiner::<Natif>(1920., 1080.).1);
    assert!(!tv.dessiner::<Natif>(1920., 1080.).1);
    assert!(tv.dessiner::<Natif>(1280., 720.).1);
    tv.suivre_voiture(7, true);
    assert!(tv.dessiner::<Natif>(1280., 720.).1);
}
#[test]
fn trames_extremes() {
    let mut tv = TourTv::default();
    tv.classement();
    for (longueur, participants) in [(0., 0), (f32::NAN, 40), (f32::INFINITY, 12), (90., 1)] {
        for x in [f64::NAN, f64::INFINITY, -1e300, 1e300, 3.] {
            let etats = [Telemetrie {
                progression: x,
                ..Telemetrie::default()
            }; 12];
            let c = Course {
                participants,
                temps: 1.,
                ..Course::default()
            };
            tv.suivre::<Natif>(&c, longueur, false, &etats);
            tv.dessiner::<Natif>(0., 0.);
        }
    }
}
#[test]
fn codes_des_pilotes() {
    assert_eq!(
        [0, 1, 7, 11].map(|i| code(i, false)),
        ["VOUS", "CAS", "VAN", "KOW"]
    );
    assert_eq!(code(0, true), "AUB");
}
