//! Obstacles de course, tirés des primitives heurtables des lots.
use super::super::Objet;
use super::super::calcul::Vecteur;

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Contour {
    /// Tronc : prisme à seize côtés, incliné comme le cylindre dessiné.
    Prisme { p: Vecteur, s: Vecteur, r: Vecteur },
    Cercle {
        x: f64,
        z: f64,
        bas: f64,
        haut: f64,
        r: f64,
    },
    Boite {
        x: f64,
        z: f64,
        bas: f64,
        haut: f64,
        angle: f64,
        hx: f64,
        hz: f64,
    },
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Obstacle {
    pub genre: &'static str,
    pub contour: Contour,
}
impl Obstacle {
    pub const COTES_PRISME: u32 = 16;
    pub(super) fn lire(o: &Objet) -> Option<Self> {
        let genre = o.collision?;
        let (p, s, r) = (o.p, o.s, o.r);
        if genre == "tronc" {
            let contour = Contour::Prisme { p, s, r };
            return Some(Self { genre, contour });
        }
        let [x, _, z] = p;
        let (bas, haut) = match o.emprise_stand {
            Some(e) => (e.ymin, e.ymax),
            None => (p[1] - s[1] / 2., p[1] + s[1] / 2.),
        };
        let contour = if o.forme == "cylinder" {
            let r = s[0] / 2.;
            Contour::Cercle { x, z, bas, haut, r }
        } else {
            Contour::Boite {
                x,
                z,
                bas,
                haut,
                angle: o.emprise_stand.map_or(-r[1], |e| e.angle),
                hx: s[0] / 2.,
                hz: s[2] / 2.,
            }
        };
        Some(Self { genre, contour })
    }
}
