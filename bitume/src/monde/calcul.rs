//! Vecteurs du monde et arrondis propres à chaque client.
//!
//! Le client Mac est compilé pour arm64 : clang y fusionne `a * b + c` et `simd_normalize`
//! d'Apple part de l'estimation `frsqrte`. Le client Windows, en x86-64, garde deux arrondis
//! et sa propre version de `simd.h`.
use ferro_rendu::V4;
use std::ops::{Add, Div, Mul, Neg, Sub};

#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct V3 {
    pub x: f32,
    pub y: f32,
    pub z: f32,
}
pub const HAUT: V3 = V3::new(0., 1., 0.);
impl V3 {
    pub const fn new(x: f32, y: f32, z: f32) -> Self {
        Self { x, y, z }
    }
    /// `vec` de Monde.hpp.
    pub const fn avec(self, w: f32) -> V4 {
        V4([self.x, self.y, self.z, w])
    }
    pub const fn de(v: V4) -> Self {
        Self::new(v.0[0], v.0[1], v.0[2])
    }
    fn paire(self, b: Self, f: impl Fn(f32, f32) -> f32) -> Self {
        Self::new(f(self.x, b.x), f(self.y, b.y), f(self.z, b.z))
    }
}
impl Add for V3 {
    type Output = Self;
    fn add(self, b: Self) -> Self {
        self.paire(b, |a, b| a + b)
    }
}
impl Sub for V3 {
    type Output = Self;
    fn sub(self, b: Self) -> Self {
        self.paire(b, |a, b| a - b)
    }
}
impl Neg for V3 {
    type Output = Self;
    fn neg(self) -> Self {
        Self::new(-self.x, -self.y, -self.z)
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

pub fn produit_scalaire(a: V3, b: V3) -> f32 {
    a.x * b.x + a.y * b.y + a.z * b.z
}
pub fn longueur(a: V3) -> f32 {
    produit_scalaire(a, a).sqrt()
}
pub fn distance(a: V3, b: V3) -> f32 {
    longueur(a - b)
}
/// `std::min`, `std::max` et `std::clamp` : le premier argument gagne les égalités et les NaN.
pub fn min(a: f32, b: f32) -> f32 {
    if b < a { b } else { a }
}
pub fn max(a: f32, b: f32) -> f32 {
    if a < b { b } else { a }
}
pub fn borner(x: f32, bas: f32, haut: f32) -> f32 {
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
    fn normaliser(v: V3) -> V3;
    /// `simd_min` et `simd_max`, par composante.
    fn mini(a: V3, b: V3) -> V3;
    fn maxi(a: V3, b: V3) -> V3;
    /// Conversion `uint32_t(float)`. Le C++ ne définit pas le résultat d'un nombre négatif.
    fn entier(x: f32) -> u32;
    /// `powf(x, 2)`.
    fn carre(x: f32) -> f32;
    /// `simd_dot` et `simd_normalize` sur quatre composantes.
    fn produit_scalaire4(a: V4, b: V4) -> f32;
    fn normaliser4(v: V4) -> V4;
    /// `sinf` et `cosf` du même angle, calculés au même endroit.
    fn sinus_cosinus(x: f32) -> (f32, f32);

    /// `base + v * k`.
    fn plus(base: V3, v: V3, k: f32) -> V3 {
        V3::new(
            Self::somme(v.x, k, base.x),
            Self::somme(v.y, k, base.y),
            Self::somme(v.z, k, base.z),
        )
    }
    /// `base - v * k`.
    fn moins(base: V3, v: V3, k: f32) -> V3 {
        Self::plus(base, v, -k)
    }
    fn croix(a: V3, b: V3) -> V3 {
        V3::new(
            Self::somme(a.y, b.z, -(a.z * b.y)),
            Self::somme(a.z, b.x, -(a.x * b.z)),
            Self::somme(a.x, b.y, -(a.y * b.x)),
        )
    }
}

/// Deux appels distincts. Sans cette barrière, LLVM peut les réunir en un seul, une autre
/// fonction de la bibliothèque du système.
pub fn sinus_puis_cosinus(x: f32) -> (f32, f32) {
    (x.sin(), std::hint::black_box(x).cos())
}
#[cfg(target_os = "macos")]
mod systeme {
    #[repr(C)]
    pub struct SinusCosinus {
        pub sinus: f32,
        pub cosinus: f32,
    }
    unsafe extern "C" {
        /// Clang la substitue à `sinf` et `cosf` d'un même angle. Ses derniers bits diffèrent.
        #[link_name = "__sincosf_stret"]
        pub safe fn sinus_cosinus(x: f32) -> SinusCosinus;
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

/// Mantisses de l'estimation, selon les neuf bits lus moins 128.
const ESTIMATIONS: [u8; 384] = {
    let mut table = [0; 384];
    let mut i = 0;
    while i < table.len() {
        let lu = i as u32 + 128;
        let a = if lu < 256 { 2 * lu + 1 } else { 2 * (lu | 1) };
        let mut b = 512u32;
        while a * (b + 1) * (b + 1) < 1 << 28 {
            b += 1;
        }
        table[i] = b.div_ceil(2) as u8; // le bit de tête, implicite, tombe
        i += 1;
    }
    table
};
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
    let lu = if exposant & 1 == 0 {
        256 | (fraction >> 15)
    } else {
        128 | (fraction >> 16)
    };
    let mantisse = u32::from(ESTIMATIONS[lu as usize - 128]);
    f32::from_bits(((380 - exposant) as u32 / 2) << 23 | mantisse << 15)
}
/// `frsqrts` : `(3 - a * b) / 2` en un seul arrondi.
fn pas_inverse(a: f32, b: f32) -> f32 {
    if (a.is_infinite() && b == 0.) || (a == 0. && b.is_infinite()) {
        return 1.5;
    }
    (-a).mul_add(b, 3.) * 0.5
}
/// `simd_precise_rsqrt` d'Apple : estimation et deux pas de Newton.
fn racine_inverse(x: f32) -> f32 {
    let r = estimation(x);
    let r = r * pas_inverse(x, r * r);
    r * pas_inverse(x, r * r)
}

impl Calcul for Mac {
    fn somme(a: f32, b: f32, c: f32) -> f32 {
        a.mul_add(b, c)
    }
    fn normaliser(v: V3) -> V3 {
        v * racine_inverse(produit_scalaire(v, v))
    }
    fn mini(a: V3, b: V3) -> V3 {
        a.paire(b, |a, b| {
            if a < b || b.is_nan() || (a == b && a.is_sign_negative()) {
                a
            } else {
                b
            }
        })
    }
    fn maxi(a: V3, b: V3) -> V3 {
        a.paire(b, |a, b| {
            if a > b || b.is_nan() || (a == b && a.is_sign_positive()) {
                a
            } else {
                b
            }
        })
    }
    fn entier(x: f32) -> u32 {
        x as u32
    }
    fn carre(x: f32) -> f32 {
        x * x
    }
    fn produit_scalaire4(V4(a): V4, V4(b): V4) -> f32 {
        (a[0] * b[0] + a[2] * b[2]) + (a[1] * b[1] + a[3] * b[3])
    }
    fn normaliser4(v: V4) -> V4 {
        let r = racine_inverse(Self::produit_scalaire4(v, v));
        V4(v.0.map(|x| x * r))
    }
    fn sinus_cosinus(x: f32) -> (f32, f32) {
        #[cfg(target_os = "macos")]
        {
            let r = systeme::sinus_cosinus(x);
            (r.sinus, r.cosinus)
        }
        #[cfg(not(target_os = "macos"))]
        sinus_puis_cosinus(x)
    }
}
impl Calcul for Windows {
    fn somme(a: f32, b: f32, c: f32) -> f32 {
        a * b + c
    }
    fn normaliser(v: V3) -> V3 {
        v / longueur(v)
    }
    fn mini(a: V3, b: V3) -> V3 {
        a.paire(b, |a, b| if a < b { a } else { b })
    }
    fn maxi(a: V3, b: V3) -> V3 {
        a.paire(b, |a, b| if a > b { a } else { b })
    }
    // `cvttss2si` sur 64 bits, dont le code garde la moitié basse.
    fn entier(x: f32) -> u32 {
        if x.abs() < 9_223_372_036_854_775_808. {
            x as i64 as u32
        } else {
            0
        }
    }
    // Pour cette cible, clang garde l'appel à la bibliothèque au lieu d'une multiplication.
    fn carre(x: f32) -> f32 {
        x.powf(std::hint::black_box(2.))
    }
    fn produit_scalaire4(V4(a): V4, V4(b): V4) -> f32 {
        a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]
    }
    fn normaliser4(v: V4) -> V4 {
        let l = Self::produit_scalaire4(v, v).sqrt();
        V4(v.0.map(|x| x / l))
    }
    fn sinus_cosinus(x: f32) -> (f32, f32) {
        sinus_puis_cosinus(x)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(target_arch = "aarch64")]
    #[test]
    fn estimation_du_processeur() {
        use std::arch::aarch64::{vdup_n_f32, vmov_n_f32};
        use std::arch::aarch64::{vget_lane_f32, vrsqrte_f32, vrsqrts_f32};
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
        for (a, b) in [(2., 0.7), (1e-3, 999.), (f32::INFINITY, 0.), (0., 5.)] {
            let vrai = unsafe { vget_lane_f32::<0>(vrsqrts_f32(vmov_n_f32(a), vmov_n_f32(b))) };
            assert_eq!(vrai.to_bits(), pas_inverse(a, b).to_bits());
        }
    }
    /// Un angle où la fonction double du système et les deux fonctions simples se séparent.
    #[cfg(all(target_os = "macos", target_arch = "aarch64"))]
    #[test]
    fn sinus_et_cosinus_reunis() {
        let x = f32::from_bits(0x39dda4c5);
        assert_ne!(Mac::sinus_cosinus(x), Windows::sinus_cosinus(x));
        assert_eq!(Windows::sinus_cosinus(x).0, x.sin());
    }
    #[test]
    fn negatifs_selon_la_plateforme() {
        assert_eq!(Mac::entier(-3.), 0);
        assert_eq!(Windows::entier(-3.), u32::MAX - 2);
        assert_eq!(Mac::entier(7.), Windows::entier(7.));
        assert_eq!(Windows::entier(f32::NAN), 0);
    }
}
