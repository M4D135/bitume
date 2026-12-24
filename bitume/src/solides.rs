//! Solides de collision des circuits, figés à la construction.
//! Remplace `decor.construire` et `solidesPhysX.installer` au départ d'une course :
//! la table rend les mêmes appels au moteur physique, dans le même ordre.
//! Traduction de la partie en course de src/solides-physx.js. La table se régénère
//! par controles/generer-solides.sh.
pub mod format;
pub mod moteur;
pub mod physx;
pub mod tranches;

pub use moteur::Moteur;

use crate::obstacles::{Descripteur, Index};
use std::collections::HashMap;
use std::ops::Range;

pub const SOL: u32 = 1;
pub const OBSTACLES: u32 = 2;
pub const VOITURES: u32 = 4;
pub const DEBRIS: u32 = 8;
const SURFACES: [Option<&str>; 4] = [None, Some("piste"), Some("vibreur"), Some("herbe")];

type Vecteur = [f64; 3];

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pose {
    pub position: Vecteur,
    pub quaternion: [f64; 4],
}

/// Réglages communs d'un acteur PhysX.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Reglages {
    pub groupe: u32,
    pub masque: u32,
    pub requete: u32,
    pub frottement: f64,
    pub restitution: f64,
}

/// Moteur physique vu par les solides. Les numéros rendus désignent les acteurs.
pub trait Monde {
    type Erreur;
    fn boite(&mut self, pose: &Pose, demi: Vecteur, r: &Reglages) -> Result<u32, Self::Erreur>;
    fn maillage(
        &mut self,
        pose: &Pose,
        sommets: &[f32],
        indices: &[u32],
        r: &Reglages,
    ) -> Result<u32, Self::Erreur>;
    fn mobile(&mut self, m: &Mobile, r: &Reglages) -> Result<u32, Self::Erreur>;
    fn retirer(&mut self, id: u32) -> Result<(), Self::Erreur>;
}

/// Maillage unique, partagé par ses instances.
#[derive(Clone, Debug, PartialEq, Eq, Hash)]
pub struct Maillage {
    /// Réels de `Solides::sommets`, trois par sommet.
    pub sommets: Range<usize>,
    pub indices: Range<usize>,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Forme {
    Boite(Vecteur),
    Maillage(u32),
}
/// D'où vient l'acteur, avec son rang dans la liste d'origine.
#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Origine {
    /// Plage de `Solides::surfaces`, une valeur par triangle.
    Nappe(Range<usize>),
    Obstacle,
    /// Surface nommée, s'il y en a une.
    Primitive(Option<u32>),
}
#[derive(Clone, Debug, PartialEq)]
pub struct Solide {
    pub pose: Pose,
    pub forme: Forme,
    pub sol: bool,
    pub genre: u32,
    pub index: u32,
    pub origine: Origine,
}
/// Rocher dynamique : quatre convexes, un acteur.
#[derive(Clone, Debug, PartialEq)]
pub struct Mobile {
    pub pose: Pose,
    pub sections: Vec<Vec<f32>>,
    pub masse: f64,
    pub amortissement: f64,
    /// Modèle dessiné : forme, taille, rotation de départ, rayon englobant.
    pub modele: u32,
    pub taille: Vecteur,
    pub rotation: Vecteur,
    pub rayon: f64,
    pub genre: u32,
}

/// Table d'un circuit pour un moteur JavaScript donné.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Solides {
    pub textes: Vec<String>,
    pub sommets: Vec<f32>,
    pub indices: Vec<u32>,
    pub surfaces: Vec<u8>,
    pub maillages: Vec<Maillage>,
    pub solides: Vec<Solide>,
    pub mobiles: Vec<Mobile>,
    /// Descripteurs du décor, matière de `Index::creer`.
    pub obstacles: Vec<Descripteur>,
    pub triangles_eau: u32,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Statistiques {
    pub nappes: u32,
    pub obstacles: u32,
    pub complements: u32,
    pub triangles_sol: u32,
    pub triangles_obstacles: u32,
    pub triangles_eau: u32,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Acteur {
    Solide(u32),
    Mobile(u32),
}

/// Acteurs présents dans un monde.
#[derive(Clone, Debug, Default)]
pub struct Montage {
    /// Numéros dans l'ordre d'insertion.
    pub ids: Vec<u32>,
    acteurs: HashMap<u32, Acteur>,
    pub statistiques: Statistiques,
}

impl Solides {
    pub fn texte(&self, k: u32) -> &str {
        self.textes.get(k as usize).map_or("", String::as_str)
    }
    pub fn index(&self, m: Moteur) -> Index {
        Index::creer(&self.obstacles, m)
    }
    pub fn maillage(&self, k: u32) -> (&[f32], &[u32]) {
        self.maillages
            .get(k as usize)
            .and_then(|g| {
                Some((
                    self.sommets.get(g.sommets.clone())?,
                    self.indices.get(g.indices.clone())?,
                ))
            })
            .unwrap_or_default()
    }
    fn reglages(&self, sol: bool) -> Reglages {
        let groupe = if sol { SOL } else { OBSTACLES };
        // Les acteurs fixes ne s'intéressent aux obstacles que s'il en existe de mobiles.
        let mobiles = if self.mobiles.is_empty() {
            0
        } else {
            OBSTACLES
        };
        Reglages {
            groupe,
            masque: VOITURES | DEBRIS | mobiles,
            requete: groupe,
            frottement: if sol { 0.8 } else { 0.6 },
            restitution: 0.,
        }
    }

    /// Rejoue tous les appels d'origine. En cas d'échec, le monde est vidé de ces acteurs.
    pub fn installer<M: Monde>(&self, monde: &mut M) -> Result<Montage, M::Erreur> {
        let mut montage = Montage::default();
        match self.poser(monde, &mut montage) {
            Ok(()) => Ok(montage),
            Err(e) => {
                // Comme l'original, l'erreur de montage prime sur celle du nettoyage.
                let _ = montage.liberer(monde);
                Err(e)
            }
        }
    }
    fn poser<M: Monde>(&self, monde: &mut M, montage: &mut Montage) -> Result<(), M::Erreur> {
        montage.statistiques.triangles_eau = self.triangles_eau;
        for (k, s) in self.solides.iter().enumerate() {
            let r = self.reglages(s.sol);
            let stat = &mut montage.statistiques;
            let id = match s.forme {
                Forme::Boite(demi) => monde.boite(&s.pose, demi, &r)?,
                Forme::Maillage(g) => {
                    let (sommets, indices) = self.maillage(g);
                    let total = if s.sol {
                        &mut stat.triangles_sol
                    } else {
                        &mut stat.triangles_obstacles
                    };
                    *total += indices.len() as u32 / 3;
                    monde.maillage(&s.pose, sommets, indices, &r)?
                }
            };
            match s.origine {
                Origine::Nappe(_) => stat.nappes += 1,
                Origine::Obstacle => stat.obstacles += 1,
                Origine::Primitive(_) => stat.complements += 1,
            }
            montage.ajouter(id, Acteur::Solide(k as u32));
        }
        let r = Reglages {
            groupe: OBSTACLES,
            masque: SOL | OBSTACLES | VOITURES | DEBRIS,
            requete: OBSTACLES,
            frottement: 0.85,
            restitution: 0.025,
        };
        for (k, m) in self.mobiles.iter().enumerate() {
            let id = monde.mobile(m, &r)?;
            montage.ajouter(id, Acteur::Mobile(k as u32));
        }
        Ok(())
    }

    /// Surface roulée sous un triangle ; rien hors du sol. Une face inconnue donne la
    /// surface ordinaire du genre.
    pub fn surface(&self, montage: &Montage, id: u32, face: Option<u32>) -> Option<&str> {
        let Acteur::Solide(k) = montage.acteur(id)? else {
            return None;
        };
        let s = self.solides.get(k as usize)?;
        if !s.sol {
            return None;
        }
        let precise = match &s.origine {
            Origine::Primitive(nom) => nom.map(|k| self.texte(k)),
            Origine::Nappe(plage) => face
                .and_then(|f| self.surfaces.get(plage.clone())?.get(f as usize))
                .and_then(|&v| *SURFACES.get(v as usize)?),
            Origine::Obstacle => None,
        };
        precise.or(Some(if self.texte(s.genre) == "terrain" {
            "herbe"
        } else {
            "piste"
        }))
    }
}

impl Montage {
    fn ajouter(&mut self, id: u32, a: Acteur) {
        self.ids.push(id);
        self.acteurs.insert(id, a);
    }
    pub fn acteur(&self, id: u32) -> Option<Acteur> {
        self.acteurs.get(&id).copied()
    }
    /// Retire les acteurs du dernier au premier. Ceux que le monde refuse de rendre
    /// restent dans le montage, et la première erreur est rendue.
    pub fn liberer<M: Monde>(&mut self, monde: &mut M) -> Result<(), M::Erreur> {
        let (mut gardes, mut erreur) = (Vec::new(), None);
        for id in self.ids.drain(..).rev() {
            match monde.retirer(id) {
                Ok(()) => {
                    self.acteurs.remove(&id);
                }
                Err(e) => {
                    gardes.push(id);
                    erreur.get_or_insert(e);
                }
            }
        }
        gardes.reverse();
        self.ids = gardes;
        erreur.map_or(Ok(()), Err)
    }
}

/// Rotation Rz·Ry·Rx d'un rocher mobile, relue de sa pose PhysX pour le dessin.
pub fn rotation(quaternion: [f64; 4], m: Moteur) -> Vecteur {
    let [x, y, z, w] = quaternion;
    [
        m.atan2(2. * (w * x + y * z), 1. - 2. * (x * x + y * y)),
        m.asin(moteur::max(-1., moteur::min(1., 2. * (w * y - z * x)))),
        m.atan2(2. * (w * z + x * y), 1. - 2. * (y * y + z * z)),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Monde qui refuse un appel donné, puis un retrait donné.
    #[derive(Default)]
    struct Essai {
        presents: Vec<u32>,
        appels: u32,
        refus: u32,
        tenace: u32,
    }
    impl Essai {
        fn poser(&mut self) -> Result<u32, u32> {
            self.appels += 1;
            if self.appels == self.refus {
                return Err(self.appels);
            }
            self.presents.push(self.appels);
            Ok(self.appels)
        }
    }
    impl Monde for Essai {
        type Erreur = u32;
        fn boite(&mut self, _: &Pose, _: Vecteur, _: &Reglages) -> Result<u32, u32> {
            self.poser()
        }
        fn maillage(&mut self, _: &Pose, _: &[f32], _: &[u32], _: &Reglages) -> Result<u32, u32> {
            self.poser()
        }
        fn mobile(&mut self, _: &Mobile, _: &Reglages) -> Result<u32, u32> {
            self.poser()
        }
        fn retirer(&mut self, id: u32) -> Result<(), u32> {
            if id == self.tenace {
                return Err(100 + id);
            }
            self.presents.retain(|&x| x != id);
            Ok(())
        }
    }
    fn sierra() -> Solides {
        let nom = concat!(env!("CARGO_MANIFEST_DIR"), "/solides/sierra.sol");
        Solides::lire(&std::fs::read(nom).unwrap(), Moteur::V8X64).unwrap()
    }

    #[test]
    fn echec_vide_le_monde() {
        let t = sierra();
        let mut monde = Essai {
            refus: 4048,
            ..Default::default()
        };
        assert_eq!(t.installer(&mut monde).unwrap_err(), 4048);
        assert!(monde.presents.is_empty());
    }
    #[test]
    fn retrait_refuse_reste_au_montage() {
        let t = sierra();
        let mut monde = Essai {
            tenace: 7,
            ..Default::default()
        };
        let mut montage = t.installer(&mut monde).unwrap();
        assert_eq!(montage.ids.len(), 4049);
        assert_eq!(montage.statistiques.triangles_sol, 132_392);
        assert_eq!(montage.acteur(4049), Some(Acteur::Mobile(3)));
        assert_eq!(t.surface(&montage, 4049, None), None);
        assert_eq!(montage.liberer(&mut monde), Err(107));
        assert_eq!(
            (montage.ids.as_slice(), monde.presents.as_slice()),
            (&[7][..], &[7][..])
        );
        assert!(montage.acteur(7).is_some() && montage.acteur(8).is_none());
        monde.tenace = 0;
        assert_eq!(montage.liberer(&mut monde), Ok(()));
        assert!(montage.ids.is_empty());
    }
}
