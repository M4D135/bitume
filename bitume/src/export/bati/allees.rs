//! Arbres des bords dangereux : le client natif les redessine d'une seule pose. Leurs trois pièces (tronc, bande
//! ivoire, houppier) quittent les lots ; l'obstacle physique reste.
use super::archive::Pose;
use crate::decor::noyau::{Contour, Decor};
use crate::export::animaux::bibliotheque::pigment;
use std::collections::{HashMap, HashSet};

#[derive(Default)]
struct Arbre {
    /// Pied et hauteur du prisme physique.
    y: f64,
    haut: f64,
    tronc: Option<u32>,
    bande: Option<u32>,
    couronne: Option<u32>,
}
/// Pied écrit comme un texte : −0 et 0 se confondent, tous les NaN aussi.
fn pied(p: [f64; 3]) -> [u64; 2] {
    [p[0], p[2]].map(|v| if v.is_nan() { f64::NAN } else { v + 0. }.to_bits())
}
/// Rangs des objets retirés des lots, et pose de chaque arbre dans l'ordre des obstacles.
pub fn relever(decor: &Decor) -> Result<(HashSet<u32>, Vec<Pose>), String> {
    let mut rangs = HashMap::new();
    let mut arbres: Vec<Arbre> = Vec::new();
    for o in &decor.obstacles {
        if o.genre != "tronc" {
            continue;
        }
        let Contour::Prisme { p, s, .. } = o.contour else {
            return Err("Obstacle de bord ambigu".into());
        };
        if rangs.insert(pied(p), arbres.len()).is_some() {
            return Err("Obstacle de bord ambigu".into());
        }
        arbres.push(Arbre {
            y: p[1],
            haut: s[1],
            ..Arbre::default()
        });
    }
    let mut retires = HashSet::new();
    for &rang in decor.lots.iter().flat_map(|l| &l.objets) {
        let o = &decor.objets[rang as usize];
        let ruban = o.forme == "cylinder" && o.s[1] == 0.45 && (o.mat == 24. || o.mat == 16.);
        let a = rangs.get(&pied(o.p)).map(|&i| &mut arbres[i]);
        let piece = if o.collision == Some("tronc") {
            a.map(|a| &mut a.tronc)
        } else if o.forme == "foliage" {
            if a.is_none() && o.mat != 11. {
                continue;
            }
            a.map(|a| &mut a.couronne)
        } else if ruban {
            match a {
                Some(a) if !((o.p[1] - a.y + a.haut / 2. - 1.1).abs() > 1e-5) => Some(&mut a.bande),
                _ => continue,
            }
        } else {
            continue;
        };
        match piece {
            Some(place @ None) => *place = Some(rang),
            _ => return Err("Pièce d’arbre isolée ou en double".into()),
        }
        retires.insert(rang);
    }
    let mut poses = Vec::with_capacity(arbres.len());
    for a in &arbres {
        let (Some(tronc), Some(_), Some(couronne)) = (a.tronc, a.bande, a.couronne) else {
            return Err("Arbre de bord incomplet".into());
        };
        let (tronc, couronne) = (
            &decor.objets[tronc as usize],
            &decor.objets[couronne as usize],
        );
        let hauteur = tronc.s[1] / 0.84;
        let y = tronc.p[1] - tronc.s[1] / 2.;
        let essence = tronc.arbre.map(|p| p.essence);
        let attendu = tronc.forme == "cylinder"
            && tronc.mat == 10.
            && couronne.mat == 11.
            && a.y == tronc.p[1]
            && a.haut == tronc.s[1]
            && (couronne.p[1] - y - 0.8 * hauteur).abs() < 1e-5
            && (couronne.s[1] - 0.4 * hauteur).abs() < 1e-5
            && matches!(essence, Some("conifere" | "feuillu"))
            && couronne.arbre.map(|p| p.essence) == essence;
        if !attendu {
            return Err("Géométrie ou essence de bord inattendue".into());
        }
        // La pose contient le pied, la largeur du houppier, la hauteur totale et le diamètre du tronc.
        poses.push(Pose {
            p: [tronc.p[0], y, tronc.p[2]],
            s: [couronne.s[0], hauteur, tronc.s[0]],
            r: [0., couronne.r[1], 0.],
            pigment: pigment(tronc.couleur, 10.),
            emissif: essence == Some("conifere"),
            abrite: false,
        });
    }
    Ok((retires, poses))
}
