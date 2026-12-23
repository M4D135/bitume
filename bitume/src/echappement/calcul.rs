//! Fonctions Math du moteur JavaScript qui sert de référence à la plateforme.
use ferro::fmath::v8;

/// Le client Mac évaluait la simulation dans JavaScriptCore, dont les
/// fonctions Math sont celles du système ; le client Windows, dans V8.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Calcul {
    JavaScriptCore,
    V8,
}
impl Default for Calcul {
    fn default() -> Self {
        if cfg!(all(target_os = "macos", not(feature = "reference-node"))) {
            Self::JavaScriptCore
        } else {
            Self::V8
        }
    }
}
impl Calcul {
    pub(crate) fn sin(self, x: f64) -> f64 {
        match self {
            Self::JavaScriptCore => x.sin(),
            Self::V8 => v8::sin(x),
        }
    }
    pub(crate) fn exp(self, x: f64) -> f64 {
        match self {
            Self::JavaScriptCore => x.exp(),
            Self::V8 => v8::exp(x),
        }
    }
    /// Exposants fractionnaires seulement : 1,35 et 1,7.
    pub(crate) fn pow(self, x: f64, y: f64) -> f64 {
        match self {
            Self::JavaScriptCore => x.powf(y),
            Self::V8 => v8::pow(x, y),
        }
    }
}

/// Math.max : un NaN se propage, et +0 l'emporte sur -0.
pub(crate) fn max(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a == b {
        if a.is_sign_positive() { a } else { b }
    } else if a > b {
        a
    } else {
        b
    }
}
/// Math.min : un NaN se propage, et -0 l'emporte sur +0.
pub(crate) fn min(a: f64, b: f64) -> f64 {
    -max(-a, -b)
}
/// `x || 0` : NaN et -0 donnent +0.
pub(crate) fn ou_zero(x: f64) -> f64 {
    if x.is_nan() || x == 0. { 0. } else { x }
}
/// Rend `x` tel quel s'il est NaN, comme les deux comparaisons d'origine.
pub(crate) fn borner(x: f64, a: f64, b: f64) -> f64 {
    if x < a {
        a
    } else if x > b {
        b
    } else {
        x
    }
}
/// Math.round puis conversion en entier de 32 bits : la moitié s'arrondit
/// vers le haut, même en négatif, et le débordement reboucle.
pub(crate) fn arrondi(x: f64) -> u32 {
    if !x.is_finite() {
        return 0;
    }
    let bas = x.floor();
    let r = if x - bas >= 0.5 { bas + 1. } else { bas };
    r.rem_euclid(4294967296.) as u32
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn arrondi_de_javascript() {
        assert_eq!(arrondi(2.5), 3);
        assert_eq!(arrondi(-2.5), -2i32 as u32);
        assert_eq!(arrondi(-2.6), -3i32 as u32);
        assert_eq!(arrondi(0.49999999999999994), 0);
        assert_eq!(arrondi(4294967297.), 1);
        assert_eq!(arrondi(f64::INFINITY), 0);
    }
    #[test]
    fn extremes_de_javascript() {
        assert!(max(0., f64::NAN).is_nan() && min(f64::NAN, 1.).is_nan());
        assert!(max(-0., 0.).is_sign_positive() && min(0., -0.).is_sign_negative());
        assert_eq!((max(1., 2.), min(1., 2.)), (2., 1.));
    }
}
