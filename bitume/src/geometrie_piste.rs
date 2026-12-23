//! Aides géométriques de la piste et des abords, telles que les clients natifs les emploient.
//! Portage de Pilotage.hpp (abscisses, intervalle, courbure, position) et de Abords.hpp
//! (relief, tunnels, stands).
pub mod calcul;

pub use crate::natif::{Intervalle, Point};
pub use calcul::{Calcul, V3};
use calcul::{borner, max, min};

impl Point {
    pub fn axe(&self) -> V3 {
        V3::new(self.x, self.y, self.z)
    }
    pub fn droite(&self) -> V3 {
        V3::new(self.droit_x, self.droit_y, self.droit_z)
    }
}

/// Emprise d'une station de la Route sans fin, en mètres depuis l'origine de la fenêtre.
/// `cote` est positif à droite.
#[repr(C)]
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct EmpriseStation {
    pub debut: f32,
    pub fin: f32,
    pub cote: f32,
}

/// Ce que l'on lit d'un circuit ou d'une fenêtre de la Route sans fin.
#[derive(Clone, Copy, Default, Debug)]
pub struct Piste<'a> {
    pub longueur: f32,
    pub ouvert: bool,
    /// Lignes de départ et d'arrivée. Une spéciale finit avant la fin du tracé.
    pub depart: f32,
    pub arrivee: f32,
    pub points: &'a [Point],
    /// Largeur libre au-delà du bord gauche et du bord droit, en décimètres. Vide sur la Route
    /// sans fin.
    pub rails: &'a [[u8; 2]],
    pub stations: &'a [EmpriseStation],
}
impl Piste<'_> {
    pub fn ramener<C: Calcul>(&self, s: f32) -> f32 {
        if self.ouvert {
            borner(s, 0., self.longueur)
        } else if s >= 0. && s < self.longueur {
            s
        } else {
            C::somme(-(s / self.longueur).floor(), self.longueur, s)
        }
    }
    /// Écart signé le plus court entre deux abscisses.
    pub fn ecart(&self, mut ds: f32) -> f32 {
        if !self.ouvert {
            if ds > self.longueur * 0.5 {
                ds -= self.longueur;
            }
            if ds < -self.longueur * 0.5 {
                ds += self.longueur;
            }
        }
        ds
    }
    /// Pas moyen entre deux sommets de l'axe.
    pub fn pas(&self) -> f32 {
        self.longueur / self.mailles() as f32
    }
    fn mailles(&self) -> usize {
        self.points.len().saturating_sub(usize::from(self.ouvert))
    }
    /// Sommets qui encadrent `s`. Une piste ouverte garde son ultime sommet.
    pub fn intervalle<C: Calcul>(&self, s: f32) -> Intervalle {
        let dernier = self.points.len().saturating_sub(1);
        let f = self.ramener::<C>(s) * self.mailles() as f32 / self.longueur;
        let a = dernier.min(max(0., f) as usize);
        let b = match (a == dernier, self.ouvert) {
            (false, _) => a + 1,
            (true, true) => a,
            (true, false) => 0,
        };
        let t = borner(f - a as f32, 0., 1.);
        Intervalle { a, b, t }
    }
    /// Point de l'axe interpolé à l'abscisse `s`. Une piste vide rend un point nul.
    pub fn position<C: Calcul>(&self, s: f32) -> Point {
        let Intervalle { a, b, t } = self.intervalle::<C>(s);
        let (Some(a), Some(b)) = (self.points.get(a), self.points.get(b)) else {
            return Point::default();
        };
        let m = |x: f32, y: f32| C::somme(y - x, t, x);
        let (x, y, z) = (
            m(a.droit_x, b.droit_x),
            m(a.droit_y, b.droit_y),
            m(a.droit_z, b.droit_z),
        );
        let inv = 1. / C::somme(z, z, C::somme(x, x, y * y)).sqrt();
        Point {
            x: m(a.x, b.x),
            y: m(a.y, b.y),
            z: m(a.z, b.z),
            demi_largeur: m(a.demi_largeur, b.demi_largeur),
            droit_x: x * inv,
            droit_y: y * inv,
            droit_z: z * inv,
            distance: self.ramener::<C>(s),
        }
    }
    /// Lieu à `d` mètres à droite de l'axe et `hauteur` mètres au-dessus.
    pub fn lieu<C: Calcul>(&self, s: f32, d: f32, hauteur: f32) -> V3 {
        let p = self.position::<C>(s);
        let mut r = C::plus(p.axe(), p.droite(), d);
        r.y += hauteur;
        r
    }
}
/// Courbure en plan entre deux points distants de `ds`, positive à droite.
pub fn courbure<C: Calcul>(a: &Point, b: &Point, ds: f32) -> f32 {
    let sinus = C::somme(a.droit_x, b.droit_z, -(a.droit_z * b.droit_x));
    let cosinus = C::somme(a.droit_z, b.droit_z, a.droit_x * b.droit_x);
    sinus.atan2(cosinus) / ds
}

/// Section de tunnel, de galerie ou de stands. `galerie` vaut 2 pour les stands.
#[repr(C)]
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Abri {
    pub debut: f32,
    pub fin: f32,
    pub demi_largeur: f32,
    pub galerie: f32,
}
/// Pied et hauteur, puis angle, largeur relative, graine et essence.
#[repr(C)]
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Plante {
    pub p: [f32; 4],
    pub d: [f32; 4],
}
/// Altitude rendue hors de la grille ou sur un nœud immergé.
pub const SANS_SOL: f32 = -1e5;

/// Relief, abris et arbres du décor affiché.
#[derive(Clone, Copy, Default, Debug)]
pub struct Abords<'a> {
    pub abris: &'a [Abri],
    pub altitudes: &'a [f32],
    pub arbres: &'a [Plante],
    pub nx: i32,
    pub nz: i32,
    pub x0: f32,
    pub z0: f32,
    pub pas: f32,
}
impl Abords<'_> {
    fn dans(&self, s: f32, marge: f32, stands: bool) -> bool {
        self.abris
            .iter()
            .any(|a| (a.galerie == 2.) == stands && s >= a.debut - marge && s < a.fin + marge)
    }
    pub fn stands(&self, s: f32, marge: f32) -> bool {
        self.dans(s, marge, true)
    }
    pub fn couvert(&self, s: f32, marge: f32) -> bool {
        self.dans(s, marge, false)
    }
    pub fn altitude<C: Calcul>(&self, x: f32, z: f32) -> f32 {
        let (nx, nz) = (self.nx, self.nz);
        if nx < 2 || nz < 2 {
            return SANS_SOL;
        }
        let (fx, fz) = ((x - self.x0) / self.pas, (z - self.z0) / self.pas);
        if fx < 0. || fz < 0. || fx >= (nx - 1) as f32 || fz >= (nz - 1) as f32 {
            return SANS_SOL;
        }
        let (i, j) = (fx as usize, fz as usize);
        let (u, v) = (fx - i as f32, fz - j as f32);
        let k = j * nx as usize + i;
        let paire = |k: usize| self.altitudes.get(k..)?.first_chunk::<2>();
        let (Some(&[a, b]), Some(&[c, d])) = (paire(k), paire(k + nx as usize)) else {
            return SANS_SOL;
        };
        if min(min(min(a, b), c), d) < -90000. {
            return SANS_SOL;
        }
        let plan = |h: f32, dx: f32, u: f32, dz: f32, v: f32| C::somme(dz, v, C::somme(dx, u, h));
        // Même diagonale alternée que le sol affiché.
        if (i + j) & 1 != 0 {
            if u + v <= 1. {
                plan(a, b - a, u, c - a, v)
            } else {
                plan(d, c - d, 1. - u, b - d, 1. - v)
            }
        } else if u >= v {
            plan(a, b - a, u, d - b, v)
        } else {
            plan(a, d - c, u, c - a, v)
        }
    }
}

#[cfg(test)]
mod tests {
    use super::calcul::{Mac, Windows};
    use super::*;

    fn axe(n: usize) -> Vec<Point> {
        (0..n)
            .map(|i| Point {
                x: i as f32 * 2.,
                demi_largeur: 5.,
                droit_z: 1.,
                distance: i as f32 * 2.,
                ..Point::default()
            })
            .collect()
    }
    #[test]
    fn bouts_de_piste() {
        let points = axe(11);
        let mut piste = Piste {
            longueur: 20.,
            ouvert: true,
            points: &points,
            ..Piste::default()
        };
        let i = piste.intervalle::<Mac>(99.);
        assert_eq!((i.a, i.b), (10, 10));
        assert_eq!(piste.position::<Windows>(7.).x, 7.);
        piste = Piste {
            longueur: 22.,
            ouvert: false,
            ..piste
        };
        let i = piste.intervalle::<Mac>(-1.);
        assert_eq!((i.a, i.b, i.t), (10, 0, 0.5));
        assert_eq!(piste.ecart(21.), -1.);
    }
    #[test]
    fn pistes_vides() {
        for ouvert in [false, true] {
            let piste = Piste {
                ouvert,
                ..Piste::default()
            };
            assert_eq!(piste.position::<Mac>(3.).x, 0.);
            assert_eq!(piste.intervalle::<Windows>(f32::NAN).a, 0);
        }
        let creux = Abords {
            nx: 9,
            nz: 9,
            pas: 1.,
            ..Abords::default()
        };
        assert_eq!(creux.altitude::<Mac>(1., 1.), SANS_SOL);
    }
}
