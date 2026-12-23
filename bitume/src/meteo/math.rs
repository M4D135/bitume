//! Fonctions `Math` du jeu. La référence est JavaScriptCore sur Mac, dont les
//! fonctions sont celles du système, et V8 ailleurs. La fonctionnalité
//! `reference-node` choisit V8 sur Mac pour y contrôler la seconde variante.
#[cfg(all(target_os = "macos", not(feature = "reference-node")))]
mod moteur {
    // Appels séparés : fusionner sin et cos en sincos changerait l'arrondi.
    #[inline(never)]
    pub fn sin(x: f64) -> f64 {
        x.sin()
    }
    #[inline(never)]
    pub fn cos(x: f64) -> f64 {
        x.cos()
    }
    #[inline(never)]
    pub fn tan(x: f64) -> f64 {
        x.tan()
    }
    #[inline(never)]
    pub fn acos(x: f64) -> f64 {
        x.acos()
    }
    #[inline(never)]
    pub fn exp(x: f64) -> f64 {
        x.exp()
    }
    #[inline(never)]
    pub fn expm1(x: f64) -> f64 {
        x.exp_m1()
    }
    #[inline(never)]
    pub fn hypot(x: f64, y: f64) -> f64 {
        x.hypot(y)
    }
}
#[cfg(any(not(target_os = "macos"), feature = "reference-node"))]
mod moteur {
    pub use super::super::expm1::expm1;
    pub use ferro::fmath::{
        hypot2 as hypot,
        mac::tan,
        v8::{acos, cos, exp, sin},
    };
}
pub use moteur::*;

/// `Math.max` : un NaN l'emporte et +0 dépasse −0.
pub fn max(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a > b || (a == b && b.is_sign_negative()) {
        a
    } else {
        b
    }
}
/// `Math.min` : un NaN l'emporte et −0 passe sous +0.
pub fn min(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a < b || (a == b && a.is_sign_negative()) {
        a
    } else {
        b
    }
}
/// `Math.max(a, Math.min(b, x))`, qui laisse passer un NaN.
pub fn borner(x: f64, a: f64, b: f64) -> f64 {
    max(a, min(b, x))
}
/// `Math.round` : la demie monte, le signe d'un zéro négatif reste.
pub fn arrondir(x: f64) -> f64 {
    let bas = x.floor();
    if x - bas >= 0.5 { bas + 1. } else { bas }.copysign(x)
}
/// `x || 0` pour un nombre.
pub fn ou_zero(x: f64) -> f64 {
    if x.is_nan() || x == 0. { 0. } else { x }
}
/// Conversion d'un nombre en entier de 32 bits par les opérateurs binaires.
pub fn entier32(x: f64) -> u32 {
    if !x.is_finite() {
        return 0;
    }
    x.trunc().rem_euclid(4294967296.) as u32
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn conventions_javascript() {
        assert!(max(0., f64::NAN).is_nan() && min(f64::NAN, 1.).is_nan());
        assert_eq!(max(0., -0.).to_bits(), 0);
        assert_eq!(max(-0., 0.).to_bits(), 0);
        assert_eq!(min(0., -0.).to_bits(), (-0f64).to_bits());
        assert_eq!(arrondir(2.5), 3.);
        assert_eq!(arrondir(-2.5), -2.);
        assert_eq!(arrondir(0.49999999999999994), 0.);
        assert_eq!(arrondir(-0.2).to_bits(), (-0f64).to_bits());
        assert_eq!(entier32(-1.), u32::MAX);
        assert_eq!(entier32(4294967297.9), 1);
        assert_eq!(entier32(f64::INFINITY), 0);
    }
}
