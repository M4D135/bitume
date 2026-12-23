use super::*;
use crate::circuit::{Maths, NOTRE_DAME, creer_marseille};

#[test]
fn releves_embarques() {
    let m = Marseille::charger();
    let relief = m.relief.as_ref().expect("relief");
    assert_eq!(relief.h.len(), 471 * 693);
    assert_eq!(batiments().expect("bâti").len(), 4677);
    assert!(m.formes().all(|f| !f.triangles.is_empty()));
    let frioul = m.frioul.as_ref().expect("îles");
    assert!(
        frioul
            .formes()
            .any(|f| f.nom == "marseille-frioul-if-pierre")
    );
    assert!(frioul.hauteur(-3850., 1800.).is_some());
    assert_eq!(frioul.hauteur(0., 0.), None);
}

#[test]
fn oreilles() {
    let carre = [[0., 0.], [1., 0.], [1., 1.], [0., 1.]];
    assert_eq!(trianguler(&carre), Some(vec![[3, 0, 1], [1, 2, 3]]));
    let envers = [carre[3], carre[2], carre[1], carre[0]];
    assert_eq!(trianguler(&envers), None);
    assert_eq!(trianguler(&carre[..2]), None);
}

#[test]
fn sol_sous_la_chaussee_et_hors_de_la_ville() {
    let m = Marseille::charger();
    let c = creer_marseille(313, Maths::V8);
    let reglages = Reglages {
        horizon: Horizon::Couloir,
        decor_cinema: true,
        ..Default::default()
    };
    let terrain = m.terrain(&c, &reglages).expect("Marseille");
    for i in (0..c.n).step_by(7) {
        assert!(
            terrain.sol(c.x[i], c.z[i]) <= c.y[i] - 0.5,
            "échantillon {i}"
        );
    }
    // Un point très lointain ou indéfini ne panique pas.
    for p in [1e12, -1e300, f64::NAN, f64::INFINITY] {
        terrain.sol(p, p);
        terrain.sol_rendu(p, -p);
        assert!(!m.bati.as_ref().is_some_and(|b| b.occupe(p, p, 3.)));
    }
}

#[test]
fn autre_circuit_et_tour_du_viaduc() {
    let mut c = creer_marseille(313, Maths::V8);
    let milieu = (c.ponts[0].debut + c.ponts[0].fin) * 0.5;
    assert!(couper_accotement(&c, milieu, "jupe"));
    assert!(!couper_accotement(&c, milieu, "enrobe"));
    assert_eq!(ouvrages(&c).len(), 2);
    let outils = Outils {
        sol: None,
        qualite: Qualite::Moyenne,
        qualite_arbres: None,
        saison: None,
        rochers: ROCHERS_GALETS,
        arbres: false,
    };
    let pose = Marseille::default().poser(&c, &outils).expect("Marseille");
    assert_eq!(pose.marqueurs.len(), 4);
    assert_eq!(
        pose.marqueurs[2].p,
        [NOTRE_DAME[0], NOTRE_DAME[1] + 46., NOTRE_DAME[2]]
    );
    c.id = "sierra".into();
    assert!(Marseille::default().poser(&c, &outils).is_none());
    assert!(ouvrages(&c).is_empty());
}
