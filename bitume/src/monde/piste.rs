//! Piste des clients natifs : points en simple précision, stations et repère local.
//! Portage de Types.hpp et des aides géométriques de Pilotage.hpp.
use super::calcul::{Calcul, V3, borner, max, min};

#[repr(C)]
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Point {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub demi_largeur: f32,
    pub droit_x: f32,
    pub droit_y: f32,
    pub droit_z: f32,
    pub distance: f32,
}
impl Point {
    pub fn axe(&self) -> V3 {
        V3::new(self.x, self.y, self.z)
    }
    pub fn droite(&self) -> V3 {
        V3::new(self.droit_x, self.droit_y, self.droit_z)
    }
}
/// Abscisses en mètres depuis l'origine de la fenêtre, cotes latérales signées dans son repère.
#[repr(C)]
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct StationRoute {
    pub debut: f32,
    pub fin: f32,
    pub garage0: f32,
    pub garage1: f32,
    pub cote: f32,
    pub mur0: f32,
    pub mur1: f32,
    pub d_mur: f32,
    pub s_box: f32,
    pub d_box: f32,
    pub d: f32,
    pub demi: f32,
    pub d_fond: f32,
    pub vitesse: f32,
}
impl StationRoute {
    pub fn transition(x: f32) -> f32 {
        let x = borner(x, 0., 1.);
        x * x * (3. - 2. * x)
    }
    /// Le bord réel de la chaussée reste la largeur minimale, même si le tronçon dépasse
    /// les 6 m nominaux.
    pub fn bord<C: Calcul>(&self, s: f32, demi_largeur: f32) -> f32 {
        if s <= self.debut || s >= self.fin {
            return demi_largeur;
        }
        let acces = Self::transition(min(
            (s - self.debut) / (self.mur0 - self.debut),
            (self.fin - s) / (self.fin - self.mur1),
        ));
        let aire = Self::transition(min(
            (s - self.garage0 + 18.) / 18.,
            (self.garage1 + 18. - s) / 18.,
        ));
        let voie = C::somme(self.cote, self.d, self.demi) + 0.8;
        let fond = C::somme(self.cote, self.d_fond, -voie);
        max(
            demi_largeur,
            C::somme(acces, C::somme(aire, fond, voie - 6.), 6.),
        )
    }
}
#[derive(Clone, Default, PartialEq, Debug)]
pub struct Circuit {
    pub id: String,
    pub nom: String,
    pub biome: String,
    pub longueur: f32,
    pub ouvert: bool,
    pub points: Vec<Point>,
    /// Fin absolue et thème de chaque tronçon de la Route sans fin.
    pub paysages: Vec<(f32, String)>,
    pub consignes: Vec<[f32; 2]>,
    pub stations: Vec<StationRoute>,
    /// Largeur libre au-delà du bord gauche et du bord droit, en décimètres.
    pub rails: Vec<[u8; 2]>,
    /// Lignes de départ et d'arrivée. Une spéciale finit avant la fin du tracé.
    pub depart: f32,
    pub arrivee: f32,
}
impl Circuit {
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
    /// Point de l'axe interpolé à l'abscisse `s`. Une piste vide rend un point nul.
    pub fn position<C: Calcul>(&self, s: f32) -> Point {
        let n = self.points.len();
        if n == 0 {
            return Point::default();
        }
        let ici = self.ramener::<C>(s);
        let f = ici * (n - usize::from(self.ouvert)) as f32 / self.longueur;
        let i = (n - 1).min(max(0., f) as usize);
        let j = match (i == n - 1, self.ouvert) {
            (false, _) => i + 1,
            (true, true) => i,
            (true, false) => 0,
        };
        let t = borner(f - i as f32, 0., 1.);
        let (a, b) = (&self.points[i], &self.points[j]);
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
            distance: ici,
        }
    }
}
/// Pied, droite, haut et avant.
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Cadre {
    pub p: V3,
    pub d: V3,
    pub h: V3,
    pub a: V3,
}
pub fn repere<C: Calcul>(p: &Point, direction: V3) -> Cadre {
    let d = p.droite();
    let h = C::normaliser(C::croix(d, direction));
    Cadre {
        p: p.axe(),
        d,
        h,
        a: C::croix(h, d),
    }
}
