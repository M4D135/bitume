//! Calcul commun aux générateurs : vecteurs, repères du circuit, conversions de JavaScript.
use crate::circuit::{Maths, Parcours, max, min};
use crate::couverts::{self, Couvert, Genre};
use ferro::fmath::v8;
use std::hint::black_box;

pub(super) type Vecteur = [f64; 3];
pub(super) const PI: f64 = std::f64::consts::PI;
pub(super) const TAU: f64 = PI * 2.;

impl Maths {
    /// `Math.pow`. JavaScriptCore multiplie quand l'exposant est entier.
    pub(super) fn puissance(self, x: f64, y: f64) -> f64 {
        match self {
            Self::V8 => v8::pow(x, y),
            Self::Systeme if y == 2. => x * x,
            Self::Systeme if y == 4. => (x * x) * (x * x),
            Self::Systeme => black_box(x).powf(black_box(y)),
        }
    }
    pub(super) fn exp(self, x: f64) -> f64 {
        match self {
            Self::V8 => v8::exp(x),
            Self::Systeme => black_box(x).exp(),
        }
    }
    pub(super) fn asin(self, x: f64) -> f64 {
        match self {
            Self::V8 => v8::asin(x),
            Self::Systeme => black_box(x).asin(),
        }
    }
    pub(super) fn acos(self, x: f64) -> f64 {
        match self {
            Self::V8 => v8::acos(x),
            Self::Systeme => black_box(x).acos(),
        }
    }
    pub(super) fn norme(self, v: Vecteur) -> f64 {
        self.hypot3(v[0], v[1], v[2])
    }
    /// Vecteur unité ; un vecteur nul reste nul.
    pub(super) fn unite(self, v: Vecteur) -> Vecteur {
        let l = non_nul(self.norme(v));
        v.map(|x| x / l)
    }
}

/// `x || 1`.
fn non_nul(x: f64) -> f64 {
    if x == 0. || x.is_nan() { 1. } else { x }
}
pub(super) fn plus(a: Vecteur, b: Vecteur) -> Vecteur {
    [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}
pub(super) fn moins(a: Vecteur, b: Vecteur) -> Vecteur {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}
pub(super) fn fois(a: Vecteur, s: f64) -> Vecteur {
    a.map(|v| v * s)
}
pub(super) fn scalaire(a: Vecteur, b: Vecteur) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}
pub(super) fn croix(a: Vecteur, b: Vecteur) -> Vecteur {
    [
        a[1] * b[2] - a[2] * b[1],
        a[2] * b[0] - a[0] * b[2],
        a[0] * b[1] - a[1] * b[0],
    ]
}
pub(super) fn minimum(v: &[f64]) -> f64 {
    v.iter().fold(f64::INFINITY, |a, &b| min(a, b))
}
pub(super) fn maximum(v: &[f64]) -> f64 {
    v.iter().fold(f64::NEG_INFINITY, |a, &b| max(a, b))
}
/// Passage adouci de 0 à 1 entre `a` et `b`.
pub(super) fn lisse(a: f64, b: f64, x: f64) -> f64 {
    let t = max(0., min(1., (x - a) / (b - a)));
    t * t * (3. - 2. * t)
}
pub(super) fn ramener(v: f64, periode: f64) -> f64 {
    ((v % periode) + periode) % periode
}
/// Couleur multipliée composante par composante, bornée entre 0,015 et 1.
pub(super) fn teinte_bornee(c: Vecteur, facteur: impl Fn(usize) -> f64) -> Vecteur {
    std::array::from_fn(|k| max(0.015, min(1., c[k] * facteur(k))))
}
/// Conversion d'un nombre en entier de 32 bits par les opérateurs binaires.
pub(super) fn entier32(x: f64) -> u32 {
    if x.is_finite() {
        x.trunc().rem_euclid(4_294_967_296.) as u32
    } else {
        0
    }
}
/// Entier de 32 bits lu comme une fraction de l'unité.
pub(super) fn fraction(h: u32) -> f64 {
    f64::from(h) / 4_294_967_296.
}

/// Tirages à graine (mulberry32) ; une graine nulle vaut 1.
pub(super) struct Hasard(u32);
impl Hasard {
    pub fn neuf(graine: u32) -> Self {
        Self(graine.max(1))
    }
    pub fn tirer(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6d2b_79f5);
        let s = self.0;
        let mut t = (s ^ (s >> 15)).wrapping_mul(1 | s);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(61 | t));
        fraction(t ^ (t >> 14))
    }
}

/// Repère horizontal d'un échantillon de l'axe : tangente `t`, droite `r`.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Cadre {
    pub i: usize,
    pub s: f64,
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub a: f64,
    pub t: Vecteur,
    pub r: Vecteur,
    pub devers: f64,
    pub k: f64,
}
/// Cadre de l'échantillon `i`, rebouclé sur un tour et borné sur une route ouverte.
pub fn cadre(c: &Parcours, i: i64) -> Cadre {
    let n = (c.n as i64).max(1);
    let i = if c.ouvert {
        i.clamp(0, n - 1)
    } else {
        i.rem_euclid(n)
    } as usize;
    let a = c.cap.lire(i);
    let (sin, cos) = (c.maths.sin(a), c.maths.cos(a));
    Cadre {
        i,
        s: i as f64 * c.pas,
        x: c.x.lire(i),
        y: c.y.lire(i),
        z: c.z.lire(i),
        a,
        t: [cos, 0., sin],
        r: [-sin, 0., cos],
        devers: c.devers.lire(i),
        k: c.courbure.lire(i),
    }
}
/// Hauteur de la chaussée à `d` mètres de l'axe ; au-delà de la demi-largeur `w`, la pente s'arrête.
pub fn hauteur_route(m: Maths, f: &Cadre, d: f64, w: f64) -> f64 {
    let d = max(-w, min(w, d));
    f.y - d * m.tan(f.devers)
}
/// Angles de Rz·Ry·Rx pour des axes locaux x, y et z donnés dans le monde.
pub fn angles(m: Maths, [ax, ay, az]: [Vecteur; 3]) -> Vecteur {
    let b = -m.asin(max(-1., min(1., ax[2])));
    [m.atan2(ay[2], az[2]), b, m.atan2(ax[1], ax[0])]
}
/// Axes d'une primitive dont le x local suit `avant` et le y reste au plus près de `haut`.
pub fn base(m: Maths, avant: Vecteur, haut: Vecteur) -> [Vecteur; 3] {
    let x = m.unite(avant);
    let p = scalaire(haut, x);
    let y = m.unite(moins(haut, x.map(|v| p * v)));
    [x, y, croix(x, y)]
}
/// Inclinaison d'une poutre posée le long de `v`.
pub(super) fn inclinaison(m: Maths, v: Vecteur) -> Vecteur {
    angles(m, base(m, v, [0., 1., 0.]))
}
/// Un couvert à moins de `marge` mètres de l'abscisse.
pub(super) fn dans_couvert(c: &Parcours, s: f64, marge: f64) -> bool {
    let ouvrages = if c.couverts.is_empty() {
        c.tunnel.as_slice()
    } else {
        &c.couverts
    };
    ouvrages.iter().any(|o| {
        let couvert = Couvert {
            genre: match o.genre {
                "tunnel" | "" => Some(Genre::Tunnel),
                "galerie" => Some(Genre::Galerie),
                _ => None,
            },
            ouvert: None,
            debut: o.debut,
            fin: o.fin,
            mur: o.mur,
            hauteur: o.hauteur,
            id: None,
        };
        couverts::segment(c.longueur, &[couvert], s, marge, None).is_some()
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn conversions_de_javascript() {
        assert_eq!(entier32(-1.), u32::MAX);
        assert_eq!(entier32(4_294_967_297.9), 1);
        assert_eq!(entier32(f64::NAN), 0);
        assert_eq!(ramener(-1., 5.), 4.);
        assert_eq!(Maths::V8.unite([0.; 3]), [0.; 3]);
        assert_eq!(minimum(&[2., -1., 3.]), -1.);
    }
    #[test]
    fn repere_d_une_poutre() {
        let [x, y, z] = base(Maths::V8, [3., 0., 0.], [0., 1., 0.]);
        assert_eq!([x, y, z], [[1., 0., 0.], [0., 1., 0.], [0., 0., 1.]]);
        assert_eq!(angles(Maths::V8, [x, y, z]), [0.; 3]);
    }
}
