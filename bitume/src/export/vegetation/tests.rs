use super::*;
use crate::circuit::{CATALOGUE, Maths, fabriquer};

#[test]
fn formes_dans_le_cube() {
    for tris in [fougere(), terreau()] {
        for t in &tris {
            assert!(t[..3].iter().flatten().all(|v| v.abs() <= 0.500_001));
            for n in &t[3..] {
                assert!((hypot3(n[0], n[1], n[2]) - 1.).abs() < 1e-12);
            }
        }
    }
    assert_eq!(terreau().len(), 11);
}
#[test]
fn une_couronne_par_fougere() {
    let def = CATALOGUE.iter().find(|d| d.troncons.is_empty()).unwrap();
    let mut c = fabriquer(def, Maths::V8).unwrap();
    c.theme = "foret".into();
    let e = Ecologie::nouvelle(c.graine.unwrap(), "foret");
    let bosquets = sous_bois(&c, &e);
    assert!(!bosquets.is_empty());
    for paire in bosquets.chunks(2) {
        assert_eq!(paire[0].forme, Forme::Fougere);
        assert_eq!(paire[1].forme, Forme::Humus);
        assert_eq!(paire[0].plants.len(), paire[1].plants.len());
    }
    let (mut b, mut lots, mut poses) = (Default::default(), Vec::new(), Vec::new());
    grouper(&mut b, &bosquets, &mut lots, &mut poses);
    assert_eq!(lots.len(), bosquets.len());
    assert_eq!(b.formes.len(), 2);
    c.theme = "desert".into();
    assert!(sous_bois(&c, &e).is_empty());
}
#[test]
fn ecologie_bornee() {
    let e = Ecologie::nouvelle(7, "pacifique");
    for i in 0..200 {
        let r = e.richesse(f64::from(i) * 37.5, f64::from(i * i) * -3.25);
        assert!((0. ..=1.).contains(&r.herbe) && (0. ..=1.).contains(&r.boisement));
    }
    assert_eq!(e.richesse(f64::NAN, 0.), Default::default());
}
