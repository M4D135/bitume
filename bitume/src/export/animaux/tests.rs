use super::bibliotheque::{Bibliotheque, normale, pigment};
use super::formes::{Triangle, V3};
use super::hasard::Alea;
use super::*;

const TRIANGLE: Triangle = [
    [0., 0., 0.],
    [1., 0., 0.],
    [0., 0., 1.],
    [0., 1., 0.],
    [0., 1., 0.],
    [0., 1., 0.],
];
const VOISIN: Triangle = [
    [1., 0., 0.],
    [1., 0., 1.],
    [0., 0., 1.],
    [0., 1., 0.],
    [0., 1., 0.],
    [0., 1., 0.],
];

#[test]
fn normales_et_pigments() {
    assert_eq!(normale([0., 0., 0.]), 0);
    assert_eq!(normale([2., 0., 0.]), 511);
    assert_eq!(normale([0., -1., 0.]), (-511i32 as u32 & 1023) << 10);
    assert_eq!(pigment([1., 0., 2.], 0.), 0x00ff_00ff);
    assert_eq!(pigment([0.25, -1., 0.], 2.), 128 | 16 << 24);
}
#[test]
fn une_forme_n_est_rangee_qu_une_fois() {
    let mut b = Bibliotheque::default();
    let tout = [TRIANGLE, VOISIN];
    let p = b.enregistrer("carré", &tout, 0);
    assert_eq!((p.plage.depart, p.plage.compte), (0, 6));
    assert_eq!(p.rayon, 2f64.sqrt());
    assert_eq!((b.n, b.m), (4, 6), "deux sommets partagés");
    assert_eq!(b.enregistrer("carré", &tout, 0), p);
    let q = b.enregistrer("autre", &tout[..1], 1);
    assert_eq!(q.plage.depart, 6);
    // Les indices suivent les sommets déjà rangés.
    assert_eq!(b.indices[24..28], 4u32.to_le_bytes());
    assert_eq!(b.sommets.len(), 7 * 20);
    assert_eq!(b.formes.len(), 2);
}
#[test]
fn quaternion_unitaire() {
    assert_eq!(rotation([0.; 3]), [0., 0., 0., 1.]);
    let [a, b, c, d] = rotation([0.4, -1.1, 2.]);
    assert!((a * a + b * b + c * c + d * d - 1.).abs() < 1e-12);
}
#[test]
fn formes_dans_leur_boite() {
    let bete = Bestiaire::nouveau();
    assert!(bete.formes.0.len() > 100);
    for f in &bete.formes.0 {
        assert!(!f.triangles.is_empty(), "{}", f.nom);
        let dedans = |p: &V3| p.iter().all(|v| v.abs() <= 0.500_001);
        assert!(
            f.triangles.iter().all(|t| t[..3].iter().all(dedans)),
            "{}",
            f.nom
        );
    }
}
#[test]
fn hasard_du_jeu() {
    // Premier tirage de mulberry32 pour la graine nulle.
    assert_eq!(Alea(0).tirer(), 1_144_304_738. / 4_294_967_296.);
}
