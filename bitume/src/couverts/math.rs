//! Fonctions `Math` des couverts. JavaScriptCore appelle celles du système sur Mac ; V8 porte les siennes. La
//! fonctionnalité `reference-node` choisit V8 sur Mac, pour y contrôler la seconde variante.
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
    pub fn asin(x: f64) -> f64 {
        x.asin()
    }
    #[inline(never)]
    pub fn atan2(y: f64, x: f64) -> f64 {
        y.atan2(x)
    }
    /// JavaScriptCore écarte les infinis puis passe trois arguments à `std::hypot` de libc++, contractée en FMA et
    /// sans la somme compensée de V8. Hors de 2^±512, les arguments sont mis à l'échelle.
    pub fn hypot3(x: f64, y: f64, z: f64) -> f64 {
        const SEUIL: f64 = f64::from_bits((1023 + 512) << 52);
        const ECHELLE: f64 = f64::from_bits((1023 - 532) << 52);
        if x.is_infinite() || y.is_infinite() || z.is_infinite() {
            return f64::INFINITY;
        }
        let grand = x.abs().max(y.abs()).max(z.abs());
        let echelle = if grand > SEUIL {
            ECHELLE
        } else if grand < 1. / SEUIL {
            1. / ECHELLE
        } else {
            1.
        };
        let (x, y, z) = (x * echelle, y * echelle, z * echelle);
        z.mul_add(z, x.mul_add(x, y * y)).sqrt() / echelle
    }
}
#[cfg(any(not(target_os = "macos"), feature = "reference-node"))]
mod moteur {
    pub use ferro::fmath::{
        hypot3,
        mac::{asin, tan},
        v8::{atan2, cos, sin},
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
pub fn borner(v: f64, a: f64, b: f64) -> f64 {
    max(a, min(b, v))
}
/// Reste positif sur un tour ; l'ordre des opérations est celui du jeu.
pub fn ramener(s: f64, l: f64) -> f64 {
    ((s % l) + l) % l
}
/// `x || 0` pour un nombre.
pub fn ou_zero(x: f64) -> f64 {
    if x.is_nan() || x == 0. { 0. } else { x }
}
