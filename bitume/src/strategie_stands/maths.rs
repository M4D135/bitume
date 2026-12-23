//! Fonctions `Math` que `circuit::Maths` ne porte pas.
use crate::circuit::Maths;
use ferro::fmath::v8;
use std::hint::black_box;

pub fn asin(m: Maths, x: f64) -> f64 {
    match m {
        Maths::V8 => v8::asin(x),
        Maths::Systeme => black_box(x).asin(),
    }
}
pub fn atan(m: Maths, x: f64) -> f64 {
    match m {
        Maths::V8 => v8::atan(x),
        Maths::Systeme => black_box(x).atan(),
    }
}
