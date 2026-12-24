//! Ce que le public et les animaux lisent du décor d'un circuit, tel que `foule.cjs` et `faune` de `decor.cjs` le
//! reçoivent.
use crate::circuit::{Parcours, Zone};
use crate::decor::noyau::Decor;
use crate::export::animaux::bibliotheque::Bibliotheque;
use crate::export::animaux::habitat::{self, Grille, Lagon, Maillage, Obstacle, Sol};
use crate::export::animaux::{self, Bestiaire};
use crate::export::public::{Collision, Corps, Lot, Pose, Solide, Terrain, Tribune};

/// Spectateurs des gradins : leurs lots et leurs poses, et leur nombre.
pub fn public(
    c: &Parcours,
    decor: &Decor,
    corps: &mut Corps,
    b: &mut Bibliotheque,
    lots: &mut Vec<Lot>,
    poses: &mut Vec<Pose>,
) -> usize {
    let Some(gradins) = &decor.gradins else {
        return 0;
    };
    let objets = || (decor.lots.iter().flat_map(|l| &l.objets)).map(|&i| &decor.objets[i as usize]);
    let solides: Vec<_> = objets()
        .filter(|o| o.forme == "box" || o.forme == "cylinder")
        .map(|o| Solide {
            rond: o.forme == "cylinder",
            collision: match o.collision {
                None | Some("") => Collision::Aucune,
                Some("gradin") => Collision::Gradin,
                Some("toit") => Collision::Toit,
                Some(_) => Collision::Autre,
            },
            p: o.p,
            s: o.s,
            cap: o.r[1],
        })
        .collect();
    let tribunes: Vec<_> = (gradins.tribunes.iter())
        .map(|t| Tribune {
            s: t.s,
            x: t.x,
            y: t.y,
            z: t.z,
            a: t.a,
            cote: t.cote,
            recul: t.recul,
            longueur: t.longueur,
            marches: f64::from(t.marches),
            profondeur: t.profondeur,
            haut: t.haut,
            couvert: t.couvert,
        })
        .collect();
    let stands: Vec<_> = gradins.stands.iter().map(|s| [s.s, s.longueur]).collect();
    let sol = |x, z| decor.terrain.sol(x, z);
    let enceinte = gradins.enceinte;
    let terrain = Terrain {
        sol: &sol,
        solides: &solides,
        enceinte: (!enceinte.debut.is_nan()).then_some([enceinte.debut, enceinte.fin]),
        tribunes: &tribunes,
        stands: &stands,
    };
    corps.peupler(b, c, &terrain, lots, poses)
}

/// Contenu du fichier `.faune` avant compression ; les formes des animaux rejoignent la bibliothèque.
pub fn faune(c: &Parcours, decor: &Decor, bete: &Bestiaire, b: &mut Bibliotheque) -> Vec<u8> {
    let grille = decor.terrain.grille();
    let hauteurs: Vec<f64> = grille.map_or(Vec::new(), |g| {
        g.hauteurs.iter().map(|&h| h.into()).collect()
    });
    let sol = |x, z| decor.terrain.sol(x, z);
    let lagon = decor.terrain.lagon.as_ref();
    let eau = |x, z| lagon.map_or(f64::NAN, |l| l.niveau_eau_a(x, z));
    let rivage = |x, z| lagon.map_or(f64::NAN, |l| l.niveau_habitat_a(x, z));
    // Le pied circulaire d'un palmier remplace son stipe : un cylindre de même matière, sans collision.
    let obstacles: Vec<_> = (decor.lots.iter().flat_map(|l| &l.objets))
        .map(|&i| {
            let o = &decor.objets[i as usize];
            match &o.emprise_faune {
                Some(e) => Obstacle {
                    forme: "cylinder",
                    roche: false,
                    couvre_sol: false,
                    matiere: 26.,
                    p: e.p,
                    s: e.s,
                    cap: if e.r[1].is_nan() { 0. } else { e.r[1] },
                },
                None => Obstacle {
                    forme: &o.forme,
                    roche: o.collision == Some("roche"),
                    couvre_sol: false,
                    matiere: o.mat,
                    p: o.p,
                    s: o.s,
                    cap: if o.r[1].is_nan() { 0. } else { o.r[1] },
                },
            }
        })
        .collect();
    let enceinte = decor.enceinte;
    let vu = habitat::Decor {
        sol: match grille {
            Some(g) => Sol::Maillage(Maillage {
                x0: g.x0,
                z0: g.z0,
                pas: g.pas,
                nx: g.nx,
                nz: g.nz,
                alterne: g.alterne,
                h: &hauteurs,
            }),
            None => Sol::Fonction(&sol),
        },
        eau: decor.terrain.niveau_eau.filter(|v| !v.is_nan()),
        lagon: lagon.map(|l| Lagon {
            s: l.site.s,
            niveau: l.site.niveau,
            cap: l.site.cap,
            mouillage: l.reperes.mouillage.map(|p| [p.x, p.z]),
            eau: &eau,
            habitat: Some(&rivage),
        }),
        obstacles: &obstacles,
        arbres: &decor.arbres,
        enceinte: (!enceinte.debut.is_nan()).then_some(Zone {
            debut: enceinte.debut,
            fin: enceinte.fin,
        }),
    };
    let grille = Grille::nouvelle(c, &vu);
    animaux::fabriquer(c, &vu, &grille, bete, b, |_| {})
}
