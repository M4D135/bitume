//! Une couronne d'arbre vue d'un poste de caméra.
use crate::geometrie_piste::Plante;
use crate::geometrie_piste::calcul::{Calcul, V3, max, min};
use std::marker::PhantomData;

/// Étendue de part et d'autre du pied, en soixante-quatrièmes de la largeur, sur seize tranches
/// de bas en haut. Relevée sur les détourages du jeu : deux feuillus, un conifère, un buisson.
#[rustfmt::skip]
const SILHOUETTES: [[[i8; 2]; 16]; 4] = [
    [[-3,3],[-3,2],[-3,1],[-9,4],[-22,18],[-20,18],[-20,21],[-27,22],[-27,22],[-25,20],[-24,18],[-20,19],[-19,14],[-20,9],[-14,8],[-1,5]],
    [[-2,1],[-2,2],[0,3],[1,4],[2,5],[-8,18],[-11,28],[-17,29],[-15,31],[-14,32],[-14,33],[-13,33],[-6,30],[-4,28],[0,22],[0,0]],
    [[-2,2],[-2,2],[-13,20],[-21,19],[-23,17],[-20,17],[-20,16],[-17,12],[-17,13],[-14,10],[-10,9],[-12,8],[-10,5],[-8,4],[-6,2],[-5,0]],
    [[-4,18],[-19,18],[-25,31],[-25,32],[-23,30],[-24,34],[-25,32],[-23,32],[-23,32],[-16,27],[-19,27],[-20,27],[-11,18],[-13,19],[-9,15],[-1,15]],
];

/// Constante de l'original, un bit au-dessus de π en simple précision.
#[allow(clippy::approx_constant)]
const DEMI_TOUR: f32 = 3.141_593;

/// Nappe tournée vers l'œil, dont les bords reculent, comme dans le nuanceur des arbres.
#[derive(Clone, Copy, Debug)]
pub struct Ramure<C> {
    vers_x: f32,
    vers_z: f32,
    pub distance: f32,
    largeur: f32,
    hauteur: f32,
    base: f32,
    essence: usize,
    inverse: bool,
    calcul: PhantomData<C>,
}
impl<C: Calcul> Ramure<C> {
    pub fn new(arbre: &Plante, oeil: V3) -> Self {
        let [x, y, z, hauteur] = arbre.p;
        let [angle, large, graine, genre] = arbre.d;
        // Les arbres balisés du bord de piste portent 3 pour un feuillu et 4 pour un conifère.
        let balise = genre >= 3.;
        let (genre, graine) = if balise {
            (genre - 3., angle * 0.754_877_7)
        } else {
            (genre, graine)
        };
        let essence = if genre == 2. {
            3
        } else if genre == 1. {
            2
        } else {
            usize::from(angle > DEMI_TOUR)
        };
        let (vers_x, vers_z) = (x - oeil.x, z - oeil.z);
        let distance = vers_x.hypot(vers_z);
        let mut largeur = hauteur * large;
        if !balise && essence == 1 {
            largeur *= 0.81;
        }
        if essence == 3 {
            let plafond = if hauteur < 2.4 {
                1.86
            } else if hauteur < 6.71 {
                5.25
            } else {
                16.
            };
            largeur = min(largeur, plafond);
        }
        Self {
            vers_x: vers_x / max(distance, 0.001),
            vers_z: vers_z / max(distance, 0.001),
            distance,
            largeur,
            hauteur,
            base: y - oeil.y,
            essence,
            inverse: graine - graine.floor() < 0.5,
            calcul: PhantomData,
        }
    }
    /// Part du rayon, parti de l'œil, parcourue à la traversée des feuilles. Rend une valeur
    /// négative s'il les évite.
    pub fn traversee(&self, rayon: V3) -> f32 {
        let avance = C::somme(rayon.x, self.vers_x, rayon.z * self.vers_z);
        let travers = C::somme(rayon.z, self.vers_x, -(rayon.x * self.vers_z)) / self.largeur;
        if avance <= 1e-4 {
            return -1.;
        }
        let t = self.distance / avance;
        let recul = 0.48 * self.largeur * t * t * travers;
        let t = C::somme(recul, travers, self.distance) / avance;
        let v = C::somme(rayon.y, t, -self.base) / self.hauteur * 16.;
        if v < 0. {
            return -1.;
        }
        // Au-dessus de la cime, aucune tranche.
        let Some(&[gauche, droite]) = SILHOUETTES[self.essence].get(v as usize) else {
            return -1.;
        };
        let x = 64. * t * if self.inverse { -travers } else { travers };
        if x >= f32::from(gauche) && x <= f32::from(droite) {
            t
        } else {
            -1.
        }
    }
}
