//! Fonctions `Math` du moteur JavaScript de référence, choisies par paramètre.
//!
//! JavaScriptCore appelle la bibliothèque mathématique du système ; V8 porte la sienne. Les deux variantes se
//! contrôlent sur le même Mac.
use ferro::fmath::{self, v8};
use std::hint::black_box;

pub(crate) const PI: f64 = std::f64::consts::PI;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Maths {
    /// V8 : Node 24 et le client Windows.
    V8,
    /// JavaScriptCore : le client Mac.
    Systeme,
}
impl Default for Maths {
    fn default() -> Self {
        Self::HOTE
    }
}
// `black_box` sépare les appels au système : LLVM fondrait sin et cos en sincos, et pow à exposant constant en
// produits ou en racines, avec d'autres derniers bits.
impl Maths {
    /// Moteur du client de cette plateforme.
    pub const HOTE: Self = if cfg!(all(target_os = "macos", not(feature = "reference-node"))) {
        Self::Systeme
    } else {
        Self::V8
    };
    pub fn sin(self, x: f64) -> f64 {
        match self {
            Self::V8 => v8::sin(x),
            Self::Systeme => black_box(black_box(x).sin()),
        }
    }
    pub fn cos(self, x: f64) -> f64 {
        match self {
            Self::V8 => v8::cos(x),
            Self::Systeme => black_box(black_box(x).cos()),
        }
    }
    pub fn tan(self, x: f64) -> f64 {
        match self {
            Self::V8 => v8::tan(x),
            Self::Systeme => black_box(x).tan(),
        }
    }
    pub fn atan2(self, y: f64, x: f64) -> f64 {
        match self {
            Self::V8 => v8::atan2(y, x),
            Self::Systeme => black_box(y).atan2(x),
        }
    }
    pub fn hypot(self, x: f64, y: f64) -> f64 {
        match self {
            Self::V8 => fmath::hypot2(x, y),
            Self::Systeme => black_box(x).hypot(y),
        }
    }
    /// JavaScriptCore emploie `std::hypot` de libc++, contracté en FMA. Sa mise à l'échelle au-delà de 2^512 n'est
    /// pas reprise : les trois nombres sont ici de l'ordre de l'unité.
    pub fn hypot3(self, x: f64, y: f64, z: f64) -> f64 {
        match self {
            Self::V8 => fmath::hypot3(x, y, z),
            Self::Systeme => z.mul_add(z, x.mul_add(x, y * y)).sqrt(),
        }
    }
    /// `x ** 1.5`.
    pub fn puissance_3_2(self, x: f64) -> f64 {
        black_box(x).powf(black_box(1.5))
    }
    /// `x ** 4` : JavaScriptCore élève deux fois au carré, V8 appelle pow.
    pub fn puissance_4(self, x: f64) -> f64 {
        match self {
            Self::V8 => v8::pow(x, 4.),
            Self::Systeme => (x * x) * (x * x),
        }
    }
}

/// `Math.max` : un NaN l'emporte et +0 dépasse −0.
pub(crate) fn max(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a > b || (a == b && b.is_sign_negative()) {
        a
    } else {
        b
    }
}
/// `Math.min` : un NaN l'emporte et −0 passe sous +0.
pub(crate) fn min(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a < b || (a == b && a.is_sign_negative()) {
        a
    } else {
        b
    }
}
/// `Math.round` : les demis montent.
pub(crate) fn arrondi(x: f64) -> f64 {
    let haut = x.ceil();
    if haut - 0.5 > x { haut - 1. } else { haut }
}
/// `Math.sign`.
pub(crate) fn signe(x: f64) -> f64 {
    if x > 0. {
        1.
    } else if x < 0. {
        -1.
    } else {
        x
    }
}
/// `borner` de l'original : un NaN traverse.
pub(crate) fn borner(v: f64, a: f64, b: f64) -> f64 {
    if v < a {
        a
    } else if v > b {
        b
    } else {
        v
    }
}
pub(crate) fn angle(a: f64) -> f64 {
    let mut a = (a + PI) % (2. * PI);
    if a < 0. {
        a += 2. * PI;
    }
    a - PI
}
pub(crate) fn lisse(a: f64, b: f64, x: f64) -> f64 {
    let t = borner((x - a) / (b - a), 0., 1.);
    t * t * (3. - 2. * t)
}
/// Moyenne sur 2F + 1 cases d'un tour. La somme glisse : ses arrondis dépendent de tout le tour.
pub(crate) fn moyenne_circulaire(tab: &[f64], f: usize) -> Vec<f64> {
    let n = tab.len();
    let mut somme = 0.;
    for j in 0..=2 * f {
        somme += tab[(j + n - f) % n];
    }
    (0..n)
        .map(|i| {
            let m = somme / (2 * f + 1) as f64;
            somme += tab[(i + f + 1) % n] - tab[(i + n - f) % n];
            m
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn arrondis_de_javascript() {
        assert_eq!(arrondi(2.5), 3.);
        assert_eq!(arrondi(-2.5), -2.);
        assert_eq!(arrondi(0.49999999999999994), 0.);
        assert!(max(f64::NAN, 1.).is_nan() && min(1., f64::NAN).is_nan());
        assert_eq!(max(-0., 0.).to_bits(), 0);
        assert_eq!(signe(-3.), -1.);
        assert!((angle(3. * PI) + PI).abs() < 1e-12);
    }
}
