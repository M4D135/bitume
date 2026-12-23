use super::*;
use crate::monde::Abords;
use crate::monde::calcul::{Mac, Windows};
use miniz_oxide::deflate::compress_to_vec;

const SAISON: i32 = 1;

/// Un troupeau, un planeur et une pâture de l'été, tous du même membre par détail.
fn archive(animaux: &[(u32, u32, f32)], abimer: impl Fn(&mut Vec<u32>)) -> Vec<u8> {
    let positions: u32 = animaux.iter().map(|a| a.1).sum();
    let mut m = vec![0x42464131, animaux.len() as u32, 3, positions, 3];
    let f = f32::to_bits;
    let mut debut = 0;
    for &(genre, n, _) in animaux {
        m.extend([0, 1, 2, 3, 0, SAISON as u32, genre, debut, n]);
        m.extend([1., 1.2, 1., 0.3, 0., 8., 8., 0.1].map(f));
        debut += n;
    }
    for i in 0..3 {
        m.extend([3 * i, 3, f(1.), f(2.), f(0.5)]);
        for _ in 0..CLES {
            m.extend([0., 0.5, 0., 0., 0., 0., 1.].map(f));
        }
    }
    for &(_, n, x) in animaux {
        for i in 0..n {
            m.extend([x + i as f32, 0., 0., 0.2 * i as f32, 0., 0.].map(f));
        }
    }
    m.extend([0x01804020; 3]);
    abimer(&mut m);
    let brut: Vec<u8> = m.iter().flat_map(|v| v.to_le_bytes()).collect();
    compress_to_vec(&brut, 1)
}
const TROIS: [(u32, u32, f32); 3] = [(TROUPEAU, 1, 0.), (PLANEUR, 8, 20.), (PATURE, 1, 5.)];

fn vue(temps: f32) -> Vue {
    Vue {
        saison: SAISON,
        niveau: 4,
        temps,
        oeil: V3::new(0., 2., -10.),
        focale: 900.,
        pluie: 0.,
        nuit: 0.,
        ombres: false,
    }
}
fn lire<C: Calcul>() -> Faune<C> {
    Faune::charger("essai", &archive(&TROIS, |_| ()), 9).expect("archive valable")
}

#[test]
fn choisit_et_articule() {
    let mut f = lire::<Mac>();
    assert_eq!(f.saisons(), [0, 0, 3, 3, 3]);
    let mut dessinees = 0;
    f.afficher(&vue(1.), |_, _, _| true, |_, lot| dessinees += lot.len());
    assert_eq!((dessinees, f.candidats().len()), (3, 3));
    assert!(f.candidats().is_sorted_by(|a, b| a.px >= b.px));
    // Les oiseaux se posent sous la pluie, rien ne se dessine hors de la saison.
    f.selectionner(
        &Vue {
            pluie: 0.6,
            ..vue(1.)
        },
        |_, _, _| true,
    );
    assert_eq!(f.candidats().len(), 2);
    for v in [
        Vue {
            saison: 4,
            ..vue(1.)
        },
        Vue {
            saison: 0,
            ..vue(1.)
        },
        Vue {
            niveau: 0,
            ..vue(1.)
        },
        vue(f32::NAN),
    ] {
        f.selectionner(&v, |_, _, _| true);
        assert_eq!(f.groupes().count(), 0);
    }
}
#[test]
fn fuit_puis_revient() {
    let sol = Abords {
        altitudes: vec![0.; 4],
        nx: 2,
        nz: 2,
        x0: -50.,
        z0: -50.,
        pas: 100.,
        ..Abords::default()
    };
    let mut f = lire::<Windows>();
    let voiture = |x: f32| move |_: usize| (V3::new(x, 0., 12.), 60.);
    let axe = |_: usize| V3::new(1., 0., 0.);
    let mut progression = 0f32;
    for k in 0..60 * 60 {
        let t = k as f32 / 60.;
        f.peloton(1, voiture(if t < 4. { 0. } else { 9000. }), axe);
        f.reagir(&sol, t, SAISON);
        progression = progression.max(f.reactions().0[0].progression);
    }
    let r = f.reactions().0[0];
    assert_eq!(
        (progression, r.progression, r.retour, r.allure),
        (1., 0., 0., 0.)
    );
    f.peloton(0, voiture(0.), axe);
    f.reagir(&sol, 61., SAISON);
    assert!(f.reaction(0).is_none());
}
#[test]
fn archives_refusees() {
    type Defaut = fn(&mut Vec<u32>);
    // L'entête prend 5 mots, les trois animaux 51.
    let cas: [(Defaut, &str); 7] = [
        (|m| m[0] = 0, "Format de faune invalide"),
        (|m| m[1] = u32::MAX, "Format de faune invalide"),
        (|m| m.truncate(4), "Faune illisible essai"),
        (|m| m[5 + 51] = 7, "Maillage animal invalide"),
        (
            |m| m[5 + 51 + 8] = f32::NAN.to_bits(),
            "Clé d'articulation invalide",
        ),
        (|m| m[5 + 4] = 1, "Habitat ou articulation invalide"),
        (|m| m[5 + 5] = 7, "Habitat ou articulation invalide"),
    ];
    for (abimer, raison) in cas {
        let lue = Faune::<Mac>::charger("essai", &archive(&TROIS, abimer), 9);
        assert_eq!(lue.err().as_deref(), Some(raison));
    }
    assert!(Faune::<Mac>::charger("essai", &[7; 40], 9).is_err());
}
#[test]
fn reste_au_plus_proche_pair() {
    // `remainderf(k y / 2, y)` : le quotient à mi-chemin va au pair.
    for (x, r) in [
        (1., 1.),
        (3., -1.),
        (-1., -1.),
        (-3., 1.),
        (5., 1.),
        (4., 0.),
        (0., 0.),
    ] {
        assert_eq!(reste(x, 2.), r, "{x}");
    }
    assert!(reste(f32::NAN, 2.).is_nan() && reste(f32::INFINITY, 2.).is_nan());
}
