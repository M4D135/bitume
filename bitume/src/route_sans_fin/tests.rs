//! Propriétés de la route ; l'égalité à l'original se prouve avec `controles/comparer-route-sans-fin.sh`.
use super::calcul::texte;
use super::fenetre::{Fenetre, Options};
use super::physique::{Cause, Conduite, Joueur, Montage, Parcouru, Vue};
use super::pont::{COLONNES, Generateur, Preparation};
use super::seance::{Phase, Seance};
use super::*;
use crate::trafic_civil::{Consigne, Trafic};
use std::rc::Rc;

const M: Maths = Maths::V8;

#[test]
fn troncons_raccordes_dans_tout_ordre() {
    let mut route = Route::nouvelle(42, M);
    let loin = route.etat_bord(90);
    let mut autre = Route::nouvelle(42, M);
    for k in (0..12).rev() {
        assert_eq!(route.troncon(k), autre.troncon(k));
    }
    assert_eq!(loin, autre.etat_bord(90));
    let trace = route.creer_trace(3, 6);
    for p in trace.source.points.windows(2) {
        let ecart = (p[1].x - p[0].x).hypot(p[1].z - p[0].z);
        assert!((ecart - PAS).abs() < 0.05, "pas de {ecart} m");
    }
}

#[test]
fn stations_espacees_et_loin_des_sauts() {
    let mut route = Route::nouvelle(7, M);
    let stations = route.stations_entre(0., 40_000.);
    assert!(stations[0].debut_abs <= 2500.);
    for s in stations.windows(2) {
        let ecart = s[1].debut_abs - s[0].debut_abs;
        assert!((1800. ..=3600.).contains(&ecart), "{ecart} m");
    }
    let mut debut = 0.;
    for k in 0..20 {
        let t = route.troncon(k);
        for st in stations.iter().filter(|st| st.troncon == k) {
            if let Some(z) = t.saut {
                let (a, b) = (st.debut_abs - debut, st.fin_abs - debut);
                assert!(b <= z.debut - MARGE_SAUT_STATION || a >= z.fin + MARGE_SAUT_STATION);
            }
        }
        debut += t.profil.longueur;
    }
}

#[test]
fn fenetre_suit_le_joueur() {
    let mut f = Fenetre::nouvelle(1, M).unwrap();
    let depart = f.c.clone();
    assert!(Rc::ptr_eq(&depart, &f.avancer(&[f64::NAN]).unwrap()));
    assert!(Rc::ptr_eq(&depart, &f.avancer(&[100.]).unwrap()));
    for s in (0..20).map(|i| f64::from(i) * 900.) {
        f.avancer(&[s]).unwrap();
        assert!(f.bornes.s_origine <= s && f.bornes.s_origine + f.bornes.longueur >= s + 2200.);
        assert_eq!(f.s_fenetre(f.s_absolu(12.)), 12.);
    }
    assert!(!Rc::ptr_eq(&depart, &f.c));
}

#[test]
fn seance_change_de_monde_avant_la_fin() {
    let mut seance = Seance::creer(Route::nouvelle(3, M), Options::default()).unwrap();
    assert!(!seance.avancer(&[0.], 0.1, None).unwrap());
    let (mut absolu, mut reprises) = (0., 0);
    while absolu < 12_000. {
        absolu += 20.;
        let (origine, longueur) = {
            let c = seance.porteur.borrow();
            (c.s_origine, c.parcours.longueur)
        };
        assert!(origine + longueur - absolu > 1000.);
        reprises += u32::from(seance.avancer(&[absolu - origine], 0.25, None).unwrap());
    }
    assert!((4..20).contains(&reprises), "{reprises} reprises");
    assert!(seance.checkpoints.last().unwrap().s >= absolu);
    assert_ne!(seance.meteo_cible().phase, Phase::Orage);
}

#[test]
fn livraisons_jointives_et_fil_de_fond() {
    let (mut generateur, mut avant) = Generateur::creer(42, M).unwrap();
    let (mut fil, premiere) = Preparation::demarrer(42, M).unwrap();
    assert_eq!(premiere.points, avant.points);
    for _ in 0..4 {
        let l = generateur.suivante().unwrap();
        let autre = fil.suivante().unwrap();
        assert_eq!(
            (&l.points, &l.description),
            (&autre.points, &autre.description)
        );
        assert_eq!(l.colonnes.len(), COLONNES.len() * l.points.len());
        // La chaussée commune aux deux fenêtres est la même au bit près.
        let decalage = ((l.origine - avant.origine) / PAS) as usize;
        for (a, b) in avant.points[decalage..].iter().zip(&l.points) {
            assert_eq!(a[..7], b[..7]);
        }
        avant = l;
    }
}

#[test]
fn nombres_en_texte_javascript() {
    for (x, attendu) in [
        (0., "0"),
        (-0., "0"),
        (1500., "1500"),
        (-0.1, "-0.1"),
        (1e-6, "0.000001"),
        (1.5e-7, "1.5e-7"),
        (1e21, "1e+21"),
        (123456789012345680000., "123456789012345680000"),
        (f64::NAN, "NaN"),
        (f64::NEG_INFINITY, "-Infinity"),
    ] {
        assert_eq!(texte(x), attendu);
    }
}

#[test]
fn montage_en_lots_et_secours() {
    let faces = [513, 0, 1, 512, 2].map(|n| vec![0f32; 9 * n]);
    let mut montage = Montage::nouveau(100., 0., faces).unwrap();
    let mut lots = Vec::new();
    while let Some(e) = montage.avancer() {
        lots.push((e.lot.map(|l| l.sommets.len() / 9), e.dernier));
    }
    assert_eq!(
        lots,
        [
            (Some(512), false),
            (Some(1), false),
            (None, false),
            (Some(1), false),
            (Some(512), false),
            (Some(2), true)
        ]
    );
    assert!(montage.pret() && montage.verifier(100., 1.).is_err());
    assert!(Montage::nouveau(1., 0., Default::default()).is_err());

    let mut conduite = Conduite::default();
    let mut j = Joueur {
        s: 1000.,
        d: 0.,
        v: 0.5,
        psi: 0.,
        gaz: 1.,
        rapport: 1.,
        abandon: false,
        fini: false,
        recuperation: false,
        stands: false,
    };
    let pas = (1..).find(|_| conduite.suivre(M, &mut j, 12., false));
    assert!((360..=361).contains(&pas.unwrap()));
    assert!((0..1000).all(|_| !conduite.suivre(M, &mut j, 12., true)));
}

/// Une table trop courte ou un portique inconnu ne font pas paniquer la télémétrie.
#[test]
fn telemetrie_prudente() {
    let trafic = Trafic::nouveau(1);
    let mut parcouru = Parcouru {
        s_max: 0.,
        restant: 3.,
        checkpoint: 5,
        cause: Some(Cause::Feu),
    };
    let mut vue = Vue {
        parcouru: &mut parcouru,
        horloge: 0.,
        s: 12.,
        d: 0.,
        lancement: 0.,
        suite_prete: true,
        origine: 0.,
        stations: &[],
        trafic: &trafic,
    };
    let mut table = [0.; 47];
    Conduite::default().transmettre(&mut vue, &mut table);
    assert_eq!(
        (table[33], table[40], table[45], table[46]),
        (12., 1., 5000., 2.)
    );
    assert!(table[37].is_nan());
}

#[test]
fn trafic_garde_un_corps_pres_du_joueur() {
    let f = Fenetre::nouvelle(9, M).unwrap();
    let c = f.c.borrow();
    let mut trafic = Trafic::nouveau(9);
    let mut corps = std::collections::HashSet::new();
    for i in 0..1200 {
        let (t, s) = (f64::from(i) / 30., 30. + f64::from(i) * 1.8);
        let voiture = c.parcours.point(s, 0., 0.);
        for consigne in trafic.actualiser(&c.parcours, 0., t, &[s], &[voiture]) {
            match consigne {
                Consigne::Creer { cle, .. } => assert!(corps.insert(*cle)),
                Consigne::Viser { cle, .. } => assert!(corps.contains(cle)),
                Consigne::Retirer { cle } => assert!(corps.remove(cle)),
            }
        }
    }
    let tenus = trafic.voitures().iter().filter(|v| v.corps).count();
    assert_eq!(tenus, corps.len());
    // Un joueur perdu ne fait pas boucler le relevé.
    trafic.actualiser(&c.parcours, 0., 100., &[f64::NAN, f64::INFINITY], &[]);
}
