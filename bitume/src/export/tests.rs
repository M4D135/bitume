use super::{
    abri::{Sommet, abriter},
    assemblage::{Vue, assembler},
    outils::*,
    pistes, primitives, voiture,
};
use crate::circuit::CATALOGUE;

/// Valeurs rendues par `toFixed` sous Node 24.
#[test]
fn arrondis_de_node() {
    for (v, chiffres, attendu) in [
        (2.5, 0, "3"),
        (-2.5, 0, "-3"),
        (1.005, 2, "1.00"),
        (0.25, 1, "0.3"),
        (0.125, 2, "0.13"),
        (1.45, 1, "1.4"),
        (-0., 0, "0"),
        (-0.4, 0, "-0"),
    ] {
        assert_eq!(fixe(v, chiffres), attendu);
    }
}

#[test]
fn angles_d_une_matrice() {
    let r = [0.3, -0.7, 1.1];
    let retour = angles(&euler(r[0], r[1], r[2]));
    assert!(longueur(sous(retour, r)) < 1e-12);
    // À la verticale, tout le lacet passe dans le premier angle.
    let [_, y, z] = angles(&euler(0.2, PI / 2., 0.));
    assert_eq!((y, z), (PI / 2., 0.));
}

/// Un solide fermé tourné vers l’extérieur a un volume positif : somme des tétraèdres depuis le centre.
#[test]
fn solides_fermes() {
    let volume = |t: &[Triangle]| -> f64 {
        let v = t.iter().map(|t| scal(t[0], croix(t[1], t[2])) / 6.);
        v.sum()
    };
    let boite = primitives::boite();
    assert_eq!(boite.len(), 12);
    assert!((volume(&boite) - 1.).abs() < 1e-12);
    for (t, nombre, plein) in [
        (primitives::biseau(), 44, 1.),
        (primitives::cylindre(), 64, PI / 4.),
        (primitives::sphere(), 288, PI / 6.),
    ] {
        let v = volume(&t);
        assert_eq!(t.len(), nombre);
        assert!(v < plein && v > 0.9 * plein, "{v} / {plein}");
    }
}

fn dalle(y: f32, haut: f32, groupe: f32) -> [Sommet; 6] {
    let s = |x: f32, z: f32| [x, y, z, 0., haut, 0., 1., 1., 1., 1., 0., groupe];
    [
        s(-1., -1.),
        s(-1., 1.),
        s(1., 1.),
        s(-1., -1.),
        s(1., 1.),
        s(1., -1.),
    ]
}
#[test]
fn abri_sous_un_toit() {
    let calculer = |toit: f32, groupe: f32| {
        let mut sommets = [dalle(0., 1., 0.), dalle(toit, -1., groupe)].concat();
        abriter(&mut sommets, |g| g == 0., |_| true, 0.5);
        sommets
    };
    let (pres, loin, hors) = (
        calculer(0.05, 0.),
        calculer(0.2, 0.),
        calculer(0.9, 0.)[0][9],
    );
    assert!(pres[0][9] > loin[0][9] && loin[0][9] > 1.);
    assert_eq!(hors, 1.);
    // Un groupe qui ne reçoit rien garde son opacité, et une vitre ne cache rien.
    assert_eq!(calculer(0.05, 5.)[6][9], 1.);
    let mut vitre = [dalle(0., 1., 0.), dalle(0.05, -1., 0.)].concat();
    vitre[6..].iter_mut().for_each(|s| s[9] = 0.4);
    abriter(&mut vitre, |_| true, |_| true, 0.5);
    assert_eq!((vitre[0][9], vitre[6][9]), (1., 0.4));
    abriter(&mut [], |_| true, |_| true, 0.5);
}

#[test]
fn modele_complet() {
    let modele = voiture::modeler(&super::joueur()).unwrap();
    assert_eq!((modele.joueur.len(), modele.cockpit.len()), (128, 92));
    for (vue, sommets) in [(Vue::Voiture, 421_641), (Vue::Cockpit, 425_382)] {
        assert_eq!(assembler(&modele, vue).unwrap().len(), sommets);
    }
}

#[test]
fn pistes_completes() {
    for def in &CATALOGUE {
        let p = pistes::exporter(def).unwrap();
        let n = u32::from_le_bytes(p.axe[..4].try_into().unwrap()) as usize;
        assert_eq!((p.axe.len(), p.ia.len()), (4 + 32 * n, 8 * n));
        assert_eq!(p.index.split('\t').count(), 7);
    }
}
