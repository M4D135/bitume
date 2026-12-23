//! Arrondis que la coupe et le tour complet ajoutent à ceux de la géométrie.
use crate::geometrie_piste::calcul::{Calcul, Mac, Windows};
use std::hint::black_box;

/// Ce que chaque compilateur fait des mêmes lignes de C++.
pub trait Client: Calcul {
    /// `a * b + c` en double précision, écrit dans une seule expression.
    fn somme_double(a: f64, b: f64, c: f64) -> f64;
    /// `std::sin(x)` et `std::cos(x)` demandés pour le même angle.
    fn sinus_cosinus(x: f32) -> (f32, f32);
}
impl Client for Mac {
    fn somme_double(a: f64, b: f64, c: f64) -> f64 {
        a.mul_add(b, c)
    }
    /// clang réunit les deux appels en un `__sincosf_stret`, dont le dernier bit diffère parfois
    /// de celui de `sinf` et de `cosf`.
    fn sinus_cosinus(x: f32) -> (f32, f32) {
        #[cfg(target_os = "macos")]
        {
            #[repr(C)]
            struct Paire {
                sinus: f32,
                cosinus: f32,
            }
            unsafe extern "C" {
                // Fonction pure de la bibliothèque du système, déclarée comme dans son_direct.
                safe fn __sincosf_stret(x: f32) -> Paire;
            }
            let p = __sincosf_stret(x);
            (p.sinus, p.cosinus)
        }
        #[cfg(not(target_os = "macos"))]
        Windows::sinus_cosinus(x)
    }
}
impl Client for Windows {
    fn somme_double(a: f64, b: f64, c: f64) -> f64 {
        a * b + c
    }
    /// MinGW garde `errno` : `sinf` et `cosf` restent deux appels. Sans la barrière, LLVM les
    /// réunirait ici.
    fn sinus_cosinus(x: f32) -> (f32, f32) {
        (x.sin(), black_box(x).cos())
    }
}
