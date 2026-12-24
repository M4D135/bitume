use super::geometrie::{cadre, decaler, dedans, retrait, surface};
use super::tirages::{Suite, entier, hacher, numero_mur};
use crate::export::bati::releve::Reference;

const CARRE: [[f64; 2]; 4] = [[0., 0.], [10., 0.], [10., 6.], [0., 6.]];

#[test]
fn tirages_de_l_original() {
    // Valeurs relevées sous Node sur `hacher`, `suite` et `entier` de bati.cjs.
    let texte = Reference::Texte("coeur:1342".encode_utf16().collect());
    assert_eq!(hacher(&Reference::Numero(273_401_312)), 1_870_289_128);
    assert_eq!(hacher(&texte), 284_947_135);
    assert_eq!(hacher(&Reference::Numero(5304)), 38_523_885);
    let mut suite = Suite::nouvelle(1_870_289_128);
    let tires = [suite.tirer(), suite.tirer(), suite.tirer()];
    assert_eq!(
        tires,
        [0.9923157412558794, 0.025235134409740567, 0.7988740839064121]
    );
    assert_eq!(
        [entier(0), entier(1), entier(0xdead_beef)],
        [0, 1_753_845_952, 3_861_431_939]
    );
    assert_eq!(
        [numero_mur(0.06), numero_mur(0.0625), numero_mur(500.)],
        [0., 1., 1023.]
    );
}
#[test]
fn anneaux_rentres_et_sortis() {
    assert_eq!(surface(&CARRE), 60.);
    assert!(dedans(&CARRE, 5., 3.) && !dedans(&CARRE, 5., 7.));
    let rentre = retrait(&CARRE, 1.).expect("retrait");
    assert_eq!(rentre, [[1., 1.], [9., 1.], [9., 5.], [1., 5.]]);
    let sorti = decaler(&CARRE, -0.5).expect("débord");
    assert_eq!(sorti[0], [-0.5, -0.5]);
    // Une aile plus mince que deux fois le retrait n'a pas d'anneau intérieur ; un rebroussement non plus.
    assert!(retrait(&CARRE, 3.).is_none());
    assert!(decaler(&[[0., 0.], [5., 0.], [0., 0.01]], 0.2).is_none());
}
#[test]
fn faitage_le_long_du_grand_cote() {
    let libre = cadre(&CARRE, None).expect("cadre");
    assert_eq!((libre.faitage, libre.demi, libre.petit), ([1., 0.], 3., 6.));
    assert_eq!((libre.a0, libre.a1, libre.milieu), (0., 10., 3.));
    // Une direction imposée l'emporte sur le grand côté.
    let impose = cadre(&CARRE, Some([0., 1.])).expect("cadre");
    assert_eq!((impose.faitage, impose.demi), ([0., 1.], 5.));
    assert!(cadre(&[[1., 1.], [1., 1.]], None).is_none());
}
