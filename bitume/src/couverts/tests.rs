use super::*;

fn couvert(genre: Genre, debut: f64, fin: f64) -> Couvert {
    Couvert {
        genre: Some(genre),
        ouvert: Some(Cote::Gauche),
        debut,
        fin,
        mur: 6.,
        hauteur: 5.,
        id: None,
    }
}
/// Ligne droite de 400 m vers +x, bouclée sur elle-même.
fn droite() -> [Vec<f64>; 2] {
    [(0..200).map(|i| 2. * i as f64).collect(), vec![0.; 200]]
}
fn trace<'a>([x, zero]: &'a [Vec<f64>; 2]) -> Trace<'a> {
    Trace {
        n: 200,
        pas: 2.,
        longueur: 400.,
        ouvert: false,
        explicite: false,
        x,
        y: zero,
        z: zero,
        cap: zero,
        devers: zero,
    }
}

#[test]
fn portails_ouverts_et_ligne_de_depart() {
    let liste = [couvert(Genre::Tunnel, 390., 10.)];
    assert_eq!(longueur(400., &liste[0]), 20.);
    assert!(dans_tunnel(400., &liste, 0., 0.) && dans_tunnel(400., &liste, 395., 0.));
    assert!(!dans_tunnel(400., &liste, 390., 0.) && !dans_tunnel(400., &liste, 10., 0.));
    assert_eq!(sortie(400., &liste, 0., 25., 5.), Some(40.));
    assert_eq!(sortie(400., &liste, 0., 300., 5.), None);
}
#[test]
fn liste_vide_avant_tunnel_historique() {
    let t = couvert(Genre::Tunnel, 10., 20.);
    assert!(liste(Some(&[]), Some(&t)).is_empty());
    assert_eq!(liste(None, Some(&t)).len(), 1);
}
#[test]
fn abri_sous_la_voute_seulement() {
    let colonnes = droite();
    let ouvrages = [
        couvert(Genre::Tunnel, 100., 200.),
        couvert(Genre::Galerie, 250., 300.),
    ];
    let c = Couverts::preparer(&trace(&colonnes), &ouvrages).unwrap();
    let a = c.position([150., 1., 2.]).unwrap();
    assert_eq!(
        (a.couvert, a.s, a.d, a.exposition),
        (0, 150., 2., 1. + (1.32 - 1.))
    );
    assert!(c.interieur([150., 1., 2.]) && !c.interieur([275., 1., 0.]));
    assert!(c.abri([275., 1., 0.]));
    for p in [
        [150., 5., 0.],
        [150., 1., 6.1],
        [99., 1., 0.],
        [f64::NAN, 1., 0.],
    ] {
        assert!(!c.abri(p));
    }
}
#[test]
fn ouvrages_refuses() {
    let colonnes = droite();
    let bon = couvert(Genre::Galerie, 20., 60.);
    let refuse = |f: &dyn Fn(&mut Couvert)| {
        let mut t = bon.clone();
        f(&mut t);
        Couverts::preparer(&trace(&colonnes), &[t]).unwrap_err()
    };
    assert_eq!(refuse(&|t| t.genre = None), Erreur::Genre);
    assert_eq!(refuse(&|t| t.fin = 420.), Erreur::Intervalle);
    assert_eq!(refuse(&|t| t.mur = f64::NAN), Erreur::Dimensions);
    assert_eq!(refuse(&|t| t.ouvert = None), Erreur::Cote);
    assert_eq!(refuse(&|t| t.id = Some(String::new())), Erreur::Identifiant);
}
#[test]
fn galerie_droite() {
    let colonnes = droite();
    let t = couvert(Genre::Galerie, 20., 60.);
    let g = construire_galerie(&trace(&colonnes), &t).unwrap();
    // Sept tronçons, dont quatre éclairés, et cinq piliers.
    assert_eq!((g.lots.len(), g.lampes.len()), (12, 4));
    assert_eq!(g.lots[0].objets.len(), 4);
}
