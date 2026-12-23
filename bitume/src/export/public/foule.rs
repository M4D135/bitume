//! Public de l'archive : six corps partagés entre les circuits, une pose par spectateur, groupées par tuiles de 12 m.
use super::maillages::{DEUX_OS, Maillages, Sommet, partie};
use super::{Lot, Pose, Spectateur, Terrain, V3};
use crate::circuit::{Parcours, max};
use crate::export::animaux::bibliotheque::{Bibliotheque, Plage};

use ferro::fmath::{
    hypot3,
    v8::{cos, sin},
};
use std::collections::HashMap;
use std::f64::consts::PI;

/// Côté d'une tuile.
const TUILE: f64 = 12.;
/// Matière d'un spectateur ; la variante garde le pivot de l'épaule d'un corps assis.
const DEBOUT: f64 = 18.;
const ASSIS: f64 = 18.125;
/// Pivots : hanche, coude, et hauteur du bassin.
const HANCHE: f64 = 0.963;
const COUDE: f64 = 1.19;

/// Place un point (`part` 1) ou une direction (`part` 0) selon l'os qui le porte.
fn articuler([x, mut y, mut z]: V3, os: u8, assis: bool, part: f64) -> V3 {
    let mut pivoter = |y: &mut f64, axe: f64, angle: f64| {
        let (c, s) = (cos(angle), sin(angle));
        let d = *y - axe * part;
        *y = axe * part + c * d - s * z;
        z = s * d + c * z;
    };
    if !assis {
        if matches!(os, 18 | 19) {
            pivoter(&mut y, COUDE, -0.28);
        }
        return [x, y, z];
    }
    match os {
        4 | 5 => pivoter(&mut y, HANCHE, -PI / 2.),
        18 | 19 => pivoter(&mut y, COUDE, -1.23),
        16 | 17 | 20 | 21 => {
            y += 0.44 * part;
            z += 0.44 * part;
        }
        _ => {}
    }
    y -= HANCHE * part;
    [x, y, z]
}
fn poser(s: &Sommet, assis: bool) -> ([f64; 6], u32) {
    let poids = if s.matiere & DEUX_OS != 0 {
        f64::from(s.poids as f32)
    } else {
        0.
    };
    let place = |v: V3, part: f64| {
        let v = v.map(|t| f64::from(t as f32));
        let a = articuler(v, s.os, assis, part);
        if poids == 0. {
            return a;
        }
        let b = articuler(v, s.second_os, assis, part);
        std::array::from_fn(|k| a[k] + (b[k] - a[k]) * poids)
    };
    let ([x, y, z], [nx, ny, nz]) = (place(s.position, 1.), place(s.normale, 0.));
    (
        [x, y, z, nx, ny, nz],
        u32::from(s.teinte) | u32::from(s.os) << 8,
    )
}

/// Corps déjà rangés dans la bibliothèque, par posture et niveau.
#[derive(Debug)]
pub struct Corps {
    maillages: Maillages,
    plages: [Option<Plage>; 6],
}
impl Corps {
    pub fn nouveaux(maillages: Maillages) -> Self {
        Self {
            maillages,
            plages: [None; 6],
        }
    }
    fn plage(&mut self, b: &mut Bibliotheque, assis: bool, niveau: usize) -> Plage {
        let Self { maillages, plages } = self;
        *plages[3 * usize::from(assis) + niveau].get_or_insert_with(|| {
            let g = maillages.niveaux[niveau];
            let mut connus = HashMap::new();
            let mut sommets = Vec::new();
            let mut indices = Vec::new();
            for t in maillages.indices[g.premier..g.premier + g.compte].chunks_exact(3) {
                let montree = maillages.sommets[t[0] as usize].partie;
                if !matches!(montree, partie::CORPS | partie::CHEVEUX_DESSUS) {
                    continue;
                }
                for &i in t {
                    indices.push(*connus.entry(i).or_insert_with(|| {
                        sommets.push(poser(&maillages.sommets[i as usize], assis));
                        sommets.len() as u32 - 1
                    }));
                }
            }
            b.ajouter("corps", &sommets, &indices)
        })
    }
    /// Place et range le public d'un circuit. Sans tribune, l'archive n'a personne, pas même aux glissières.
    pub fn peupler(
        &mut self,
        b: &mut Bibliotheque,
        c: &Parcours,
        terrain: &Terrain,
        lots: &mut Vec<Lot>,
        poses: &mut Vec<Pose>,
    ) -> usize {
        if terrain.tribunes.is_empty() {
            return 0;
        }
        let foule = super::creer(c, terrain);
        self.grouper(b, &foule, lots, poses);
        foule.len()
    }
    /// Trois lots par tuile, du plus lointain au plus proche, sur les mêmes poses.
    pub fn grouper(
        &mut self,
        b: &mut Bibliotheque,
        foule: &[Spectateur],
        lots: &mut Vec<Lot>,
        poses: &mut Vec<Pose>,
    ) {
        let mut rangs = HashMap::new();
        let mut tuiles: Vec<(bool, Vec<Pose>)> = Vec::new();
        for s in foule {
            let [x, y, z, cap, avance, _, taille, largeur] = s.flottants.map(f64::from);
            let assis = avance > 0.;
            let case = [x, z].map(|v| (v / TUILE).floor() as i64);
            let rang = *rangs.entry((assis, case)).or_insert_with(|| {
                tuiles.push((assis, Vec::new()));
                tuiles.len() - 1
            });
            let couleur =
                [16, 8, 0].map(|d| 0.018 + 0.64 * f64::from(s.entiers[4] >> d & 255) / 255.);
            tuiles[rang].1.push(Pose {
                p: [x, y, z],
                s: [taille * largeur, taille, taille],
                r: [0., cap, 0.],
                couleur,
                matiere: if assis { ASSIS } else { DEBOUT },
            });
        }
        for (assis, tuile) in tuiles {
            let n = tuile.len() as f64;
            let centre: V3 = std::array::from_fn(|j| tuile.iter().fold(0., |s, o| s + o.p[j]) / n);
            let ecart =
                |o: &Pose| hypot3(o.p[0] - centre[0], o.p[1] - centre[1], o.p[2] - centre[2]);
            let rayon = 2.2 + tuile.iter().map(ecart).fold(-f64::INFINITY, max);
            for niveau in [2, 1, 0] {
                lots.push(Lot {
                    centre,
                    rayon,
                    plage: self.plage(b, assis, niveau),
                    depart: poses.len() as u32,
                    nombre: tuile.len() as u32,
                    genre: 7 - niveau as u32,
                });
            }
            poses.extend(tuile);
        }
    }
}
