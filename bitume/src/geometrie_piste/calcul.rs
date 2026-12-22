//! Vecteurs et arrondis propres à chaque client.
//!
//! Le client Mac est compilé pour arm64 : clang y fusionne `a * b + c` écrit dans une seule
//! expression, et `simd_normalize` d'Apple part de l'estimation `frsqrte`. Le client Windows,
//! en x86-64, garde deux arrondis et sa propre version de `simd.h`.
use std::ops::{Add, Div, Mul, Sub};

#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct V3 {
    pub x: f32,
    pub y: f32,
    pub z: f32,
}
impl V3 {
    pub const fn new(x: f32, y: f32, z: f32) -> Self {
        Self { x, y, z }
    }
    /// Au-dessus de `self`, comme `+ V{0, h, 0}`. Les zéros ajoutés comptent pour `-0`.
    pub fn monter(self, h: f32) -> Self {
        self + Self::new(0., h, 0.)
    }
}
impl Add for V3 {
    type Output = Self;
    fn add(self, b: Self) -> Self {
        Self::new(self.x + b.x, self.y + b.y, self.z + b.z)
    }
}
impl Sub for V3 {
    type Output = Self;
    fn sub(self, b: Self) -> Self {
        Self::new(self.x - b.x, self.y - b.y, self.z - b.z)
    }
}
impl Mul<f32> for V3 {
    type Output = Self;
    fn mul(self, k: f32) -> Self {
        Self::new(self.x * k, self.y * k, self.z * k)
    }
}
impl Div<f32> for V3 {
    type Output = Self;
    fn div(self, k: f32) -> Self {
        Self::new(self.x / k, self.y / k, self.z / k)
    }
}

/// `simd_length` : un appel de fonction en C++, donc sans fusion sur aucun client.
pub fn longueur(a: V3) -> f32 {
    carre(a).sqrt()
}
fn carre(a: V3) -> f32 {
    a.x * a.x + a.y * a.y + a.z * a.z
}
/// `std::min`, `std::max` et `std::clamp` : le premier argument gagne les égalités et les NaN.
pub fn min<T: PartialOrd>(a: T, b: T) -> T {
    if b < a { b } else { a }
}
pub fn max<T: PartialOrd>(a: T, b: T) -> T {
    if a < b { b } else { a }
}
pub fn borner<T: PartialOrd>(x: T, bas: T, haut: T) -> T {
    if x < bas {
        bas
    } else if haut < x {
        haut
    } else {
        x
    }
}

/// Ce que chaque compilateur fait des mêmes lignes de C++.
pub trait Calcul: Copy {
    /// `a * b + c` écrit dans une seule expression.
    fn somme(a: f32, b: f32, c: f32) -> f32;
    /// `simd_normalize`.
    fn normaliser(v: V3) -> V3;

    /// `base + v * k`.
    fn plus(base: V3, v: V3, k: f32) -> V3 {
        V3::new(
            Self::somme(v.x, k, base.x),
            Self::somme(v.y, k, base.y),
            Self::somme(v.z, k, base.z),
        )
    }
    fn croix(a: V3, b: V3) -> V3 {
        V3::new(
            Self::somme(a.y, b.z, -(a.z * b.y)),
            Self::somme(a.z, b.x, -(a.x * b.z)),
            Self::somme(a.x, b.y, -(a.y * b.x)),
        )
    }
}

/// Client Mac : clang -O3 pour arm64 et `simd/simd.h` d'Apple.
#[derive(Clone, Copy, Debug)]
pub struct Mac;
/// Client Windows : clang -O2 pour x86-64 sans FMA et `natif/windows/simd/simd.h`.
#[derive(Clone, Copy, Debug)]
pub struct Windows;
/// Variante de la machine qui exécute.
#[cfg(target_os = "macos")]
pub type Natif = Mac;
#[cfg(not(target_os = "macos"))]
pub type Natif = Windows;

/// Estimation de `1 / sqrt(x)` sur huit bits, celle de l'instruction `frsqrte`.
fn estimation(x: f32) -> f32 {
    let bits = x.to_bits();
    if x.is_nan() {
        return x;
    }
    if x == 0. {
        return f32::INFINITY.copysign(x);
    }
    if x < 0. {
        return f32::NAN;
    }
    if x.is_infinite() {
        return 0.;
    }
    let mut exposant = (bits >> 23) as i32;
    let mut fraction = bits & 0x7f_ffff;
    if exposant == 0 {
        while fraction & 0x40_0000 == 0 {
            fraction <<= 1;
            exposant -= 1;
        }
        fraction = (fraction << 1) & 0x7f_ffff;
    }
    // Mantisse sur neuf bits dans [128, 512[, selon la parité de l'exposant.
    let mut a = if exposant & 1 == 0 {
        256 | (fraction >> 15)
    } else {
        128 | (fraction >> 16)
    };
    a = if a < 256 { 2 * a + 1 } else { 2 * (a | 1) };
    let mut b = 512u32;
    while a * (b + 1) * (b + 1) < 1 << 28 {
        b += 1;
    }
    let mantisse = b.div_ceil(2) & 0xff;
    f32::from_bits(((380 - exposant) as u32 / 2) << 23 | mantisse << 15)
}
/// `frsqrts` : `(3 - a * b) / 2` en un seul arrondi.
fn pas_inverse(a: f32, b: f32) -> f32 {
    if (a.is_infinite() && b == 0.) || (a == 0. && b.is_infinite()) {
        return 1.5;
    }
    (-a).mul_add(b, 3.) * 0.5
}

impl Calcul for Mac {
    fn somme(a: f32, b: f32, c: f32) -> f32 {
        a.mul_add(b, c)
    }
    /// `simd_precise_rsqrt` d'Apple : estimation et deux pas de Newton.
    fn normaliser(v: V3) -> V3 {
        let x = carre(v);
        let r = estimation(x);
        let r = r * pas_inverse(x, r * r);
        v * (r * pas_inverse(x, r * r))
    }
}
impl Calcul for Windows {
    fn somme(a: f32, b: f32, c: f32) -> f32 {
        a * b + c
    }
    fn normaliser(v: V3) -> V3 {
        v / longueur(v)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(target_arch = "aarch64")]
    #[test]
    fn estimation_du_processeur() {
        use std::arch::aarch64::{vdup_n_f32, vget_lane_f32, vrsqrte_f32};
        // Tous les exposants, tous les bits de mantisse que lit l'instruction et leurs voisins.
        for bits in (0..=u32::MAX >> 13).flat_map(|k| [k << 13, k << 13 | 0x1fff]) {
            let x = f32::from_bits(bits);
            let vrai = unsafe { vget_lane_f32::<0>(vrsqrte_f32(vdup_n_f32(x))) };
            let ici = estimation(x);
            assert!(
                vrai.to_bits() == ici.to_bits() || (vrai.is_nan() && ici.is_nan()),
                "{bits:08x} {vrai} {ici}"
            );
        }
    }
    #[test]
    fn bornes_du_cpp() {
        assert!(min(f32::NAN, 1.).is_nan());
        assert_eq!(min(1., f32::NAN), 1.);
        assert_eq!(max(1., f32::NAN), 1.);
        assert!(borner(f32::NAN, 0., 1.).is_nan());
    }
}
