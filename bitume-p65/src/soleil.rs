//! L'interface p65 copie les vecteurs dans le tampon de l'hôte. Les
//! trajectoires réutilisent les angles du jour calculés au début de la course.
use super::DONNEES;

#[unsafe(no_mangle)]
pub extern "C" fn p65_soleil(op: u32, a: f64, b: f64, c: f64) {
    DONNEES.with_borrow_mut(|v| {
        let mut sortie = [0.; 10];
        sortie[..4].copy_from_slice(&v[..4]);
        bitume::soleil::commande(op, a, b, c, &mut sortie);
        v[..10].copy_from_slice(&sortie);
    });
}
#[test]
fn midi_solaire() {
    p65_soleil(4, 0., 0., 1.);
    p65_soleil(6, 0., 0., 0.);
    DONNEES.with_borrow(|v| {
        assert_eq!(v[0], 0.);
        assert!(v[1] > 0.92 && v[1] < 0.94);
        assert!(v[2] < 0.);
    });
}
