//! Fonctions `Math` propres à la route et au trafic, en plus de celles des circuits.
use crate::circuit::Maths;
use ferro::fmath::v8;
use std::hint::black_box;

/// `Math.pow` : les deux moteurs appellent la bibliothèque du système.
pub(crate) fn puissance(m: Maths, x: f64, y: f64) -> f64 {
    match m {
        Maths::V8 => v8::pow(x, y),
        Maths::Systeme => black_box(x).powf(black_box(y)),
    }
}
pub(crate) fn atan(m: Maths, x: f64) -> f64 {
    match m {
        Maths::V8 => v8::atan(x),
        Maths::Systeme => black_box(x).atan(),
    }
}
pub(crate) fn asin(m: Maths, x: f64) -> f64 {
    match m {
        Maths::V8 => v8::asin(x),
        Maths::Systeme => black_box(x).asin(),
    }
}
/// `v < a ? a : v > b ? b : v`.
pub(crate) fn borner(v: f64, a: f64, b: f64) -> f64 {
    if v < a {
        a
    } else if v > b {
        b
    } else {
        v
    }
}

/// Texte d'un nombre JavaScript : chiffres les plus courts, exposant hors de 1e-6 à 1e21.
pub(crate) fn texte(x: f64) -> String {
    if x == 0. {
        return "0".into();
    }
    if !x.is_finite() {
        return if x.is_nan() {
            "NaN".into()
        } else if x > 0. {
            "Infinity".into()
        } else {
            "-Infinity".into()
        };
    }
    let brut = format!("{:e}", x.abs());
    let (mantisse, exposant) = brut.split_once('e').unwrap_or((&brut, "0"));
    let chiffres = mantisse.replace('.', "");
    // Position de la virgule comptée depuis le premier chiffre.
    let n = exposant.parse::<i32>().unwrap_or(0) + 1;
    let k = chiffres.len() as i32;
    let corps = if (k..=21).contains(&n) {
        chiffres + &"0".repeat((n - k) as usize)
    } else if (1..=21).contains(&n) {
        let (a, b) = chiffres.split_at(n as usize);
        format!("{a}.{b}")
    } else if (-5..=0).contains(&n) {
        format!("0.{}{chiffres}", "0".repeat(-n as usize))
    } else {
        let (a, b) = chiffres.split_at(1);
        let point = if b.is_empty() { "" } else { "." };
        format!("{a}{point}{b}e{:+}", n - 1)
    };
    if x < 0. { format!("-{corps}") } else { corps }
}
