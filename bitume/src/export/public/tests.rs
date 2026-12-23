use super::maillages::{DEUX_OS, Maillages, partie};
use super::*;
use crate::circuit::{CATALOGUE, Maths, fabriquer};
use crate::export::animaux::bibliotheque::Bibliotheque;

const TRIBUNE: Tribune = Tribune {
    s: 0.,
    x: 0.,
    y: 0.,
    z: 0.,
    a: 0.,
    cote: 1.,
    recul: 20.,
    longueur: 40.,
    marches: 6.,
    profondeur: 0.8,
    haut: 0.4,
    couvert: true,
};
fn terrain<'a>(solides: &'a [Solide], tribunes: &'a [Tribune]) -> Terrain<'a> {
    Terrain {
        sol: &|_, _| 0.,
        solides,
        enceinte: None,
        tribunes,
        stands: &[],
    }
}

#[test]
fn trois_niveaux() {
    let m = Maillages::nouveaux();
    let [a, b, c] = m.niveaux;
    assert_eq!(
        (a.premier, b.premier, c.premier),
        (0, a.compte, a.compte + b.compte)
    );
    assert_eq!(c.premier + c.compte, m.indices.len());
    assert!(a.compte > 4 * b.compte && b.compte > c.compte);
    assert!(m.indices.iter().all(|&i| (i as usize) < m.sommets.len()));
    assert_eq!(m.octets().len(), m.sommets.len() * 36);
    for s in &m.sommets {
        assert_eq!(s.matiere & DEUX_OS != 0, s.second_os != s.os);
        assert!(s.partie <= partie::MOUSTACHE);
    }
}
#[test]
fn places_et_tuiles() {
    let def = CATALOGUE
        .iter()
        .find(|d| d.troncons.is_empty() && d.id != "marseille");
    let c = fabriquer(def.unwrap(), Maths::V8).unwrap();
    let toit = Solide {
        rond: false,
        collision: Collision::Toit,
        p: [c.x[0], 8., c.z[0] + 22.],
        s: [60., 0.2, 14.],
        cap: 0.,
    };
    let tribune = Tribune {
        x: c.x[0],
        z: c.z[0],
        ..TRIBUNE
    };
    let foule = creer(&c, &terrain(&[toit], &[tribune]));
    let assis: Vec<_> = foule.iter().filter(|s| s.flottants[4] > 0.).collect();
    assert!(assis.len() > 100);
    // Sous un toit, personne n'ouvre de parapluie.
    let abrites = assis.iter().filter(|s| s.entiers[2] >> 22 & 3 == 3);
    assert!(abrites.clone().count() > 50);
    assert!(
        abrites
            .clone()
            .all(|s| s.entiers[1] >> partie::PARAPLUIE & 1 == 0)
    );
    let mut corps = Corps::nouveaux(Maillages::nouveaux());
    let (mut b, mut lots, mut poses) = (Bibliotheque::default(), Vec::new(), Vec::new());
    corps.grouper(&mut b, &foule, &mut lots, &mut poses);
    assert_eq!(poses.len(), foule.len());
    assert_eq!(lots.len() % 3, 0);
    assert_eq!(b.formes.len(), 6);
    let couverts: u32 = lots.iter().filter(|l| l.genre == 7).map(|l| l.nombre).sum();
    assert_eq!(couverts as usize, foule.len());
}
#[test]
fn sans_tribune() {
    let def = CATALOGUE.iter().find(|d| d.troncons.is_empty()).unwrap();
    let c = fabriquer(def, Maths::V8).unwrap();
    // Il reste ceux des glissières.
    assert!(
        creer(&c, &terrain(&[], &[]))
            .iter()
            .all(|s| s.entiers[2] & 3 == 2)
    );
}
