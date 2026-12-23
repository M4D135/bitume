//! Fonctions Math du moteur JavaScript que le client remplaçait.
use ferro::fmath::{self, v8};

/// V8 n'a pas les mêmes derniers bits sur x86-64 et sur arm64 : clang y fusionne
/// des multiplications-additions dans le second cas seulement.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum Moteur {
    /// Client Mac. Les fonctions sont celles de la bibliothèque du système :
    /// cette variante n'est fidèle que sur un Mac.
    Jsc,
    /// Client Windows autonome (node.exe).
    V8X64,
    /// Node d'un Mac Apple Silicon, qui sert à la construction.
    V8Arm64,
}

// Sans inline(never), le compilateur calcule les constantes avec ses propres arrondis.
mod systeme {
    #[inline(never)]
    pub fn sin(x: f64) -> f64 {
        x.sin()
    }
    #[inline(never)]
    pub fn cos(x: f64) -> f64 {
        x.cos()
    }
    #[inline(never)]
    pub fn atan2(y: f64, x: f64) -> f64 {
        y.atan2(x)
    }
    #[inline(never)]
    pub fn asin(x: f64) -> f64 {
        x.asin()
    }
    #[inline(never)]
    pub fn hypot(x: f64, y: f64) -> f64 {
        x.hypot(y)
    }
}

impl Moteur {
    pub const TOUS: [Self; 3] = [Self::V8X64, Self::Jsc, Self::V8Arm64];

    /// Référence du client compilé.
    pub const fn client() -> Self {
        if cfg!(feature = "reference-node") {
            Self::V8Arm64
        } else if cfg!(target_os = "macos") {
            Self::Jsc
        } else {
            Self::V8X64
        }
    }
    pub fn sin(self, x: f64) -> f64 {
        match self {
            Self::Jsc => systeme::sin(x),
            Self::V8X64 => fmath::sin(x),
            Self::V8Arm64 => v8::sin(x),
        }
    }
    pub fn cos(self, x: f64) -> f64 {
        match self {
            Self::Jsc => systeme::cos(x),
            Self::V8X64 => fmath::cos(x),
            Self::V8Arm64 => v8::cos(x),
        }
    }
    pub fn atan2(self, y: f64, x: f64) -> f64 {
        match self {
            Self::Jsc => systeme::atan2(y, x),
            Self::V8X64 => fmath::atan2(y, x),
            Self::V8Arm64 => v8::atan2(y, x),
        }
    }
    pub fn asin(self, x: f64) -> f64 {
        match self {
            Self::Jsc => systeme::asin(x),
            Self::V8X64 => fmath::asin(x),
            Self::V8Arm64 => fmath::mac::asin(x),
        }
    }
    /// V8 calcule hypot dans son propre code, identique sur les deux processeurs.
    pub fn hypot(self, x: f64, y: f64) -> f64 {
        match self {
            Self::Jsc => systeme::hypot(x, y),
            _ => fmath::hypot2(x, y),
        }
    }
}

/// Math.max : NaN se propage et +0 l'emporte sur -0.
pub fn max(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a > b || (a == b && a.is_sign_positive()) {
        a
    } else {
        b
    }
}
/// Math.min : NaN se propage et -0 l'emporte sur +0.
pub fn min(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else if a < b || (a == b && a.is_sign_negative()) {
        a
    } else {
        b
    }
}
