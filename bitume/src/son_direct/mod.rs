//! Synthèse sonore en direct des clients natifs : traduction de Son.hpp,
//! Radio.hpp, Claquements.hpp et Klaxons.hpp. Le calcul est commun à macOS et
//! à Windows ; la sortie audio reste chez l'hôte. Le rendu n'alloue rien.
//!
//! Clang contracte a × b + c en une seule opération sur arm64, jamais sur
//! x86-64. Toute expression concernée passe par [`Plateforme`], pour que les
//! deux variantes se vérifient sur la même machine.
pub mod claquements;
pub mod ecoute;
pub mod interface;
pub mod klaxons;
pub mod moteur;
pub mod pupitre;
pub mod radio;

#[cfg(test)]
mod essais;

use claquements::{Claquement, TimbresEchappement};
use klaxons::Pavillons;
use moteur::OndeMoteur;
use std::hint::black_box;
use std::sync::OnceLock;

pub const FREQUENCE: u32 = 48000;
pub const TAILLE: usize = 512;
const HZ: f32 = FREQUENCE as f32;
const HZ64: f64 = FREQUENCE as f64;
const TOUR: f32 = 6.283_185_5;

/// Arithmétique et fonctions du système propres à chaque client.
pub trait Plateforme: Copy + 'static {
    /// a × b + c, arrondi une fois ou deux selon la cible de compilation.
    fn fma(a: f32, b: f32, c: f32) -> f32;
    fn fma64(a: f64, b: f64, c: f64) -> f64;
    /// pow(10, x), que clang remplace par __exp10 sur macOS.
    fn dix(x: f64) -> f64;
    /// Sinus et cosinus d'un même angle. Sur macOS, clang réunit les deux
    /// appels en un seul, dont le dernier bit diffère parfois de sin et cos.
    fn sin_cos(x: f32) -> (f32, f32);
    fn sin_cos64(x: f64) -> (f64, f64);
    /// Tables construites une fois, avant l'ouverture de la sortie.
    fn banques() -> &'static Banques;
}

/// Client macOS arm64.
#[derive(Clone, Copy, Debug)]
pub struct Mac;
/// Client Windows x86-64.
#[derive(Clone, Copy, Debug)]
pub struct Windows;

#[cfg(all(target_os = "macos", target_arch = "aarch64"))]
pub type Locale = Mac;
#[cfg(not(all(target_os = "macos", target_arch = "aarch64")))]
pub type Locale = Windows;

/// Fonctions de la bibliothèque de macOS que Rust n'expose pas.
#[cfg(target_os = "macos")]
mod systeme {
    #[repr(C)]
    pub struct Paire<T> {
        pub sin: T,
        pub cos: T,
    }
    unsafe extern "C" {
        pub safe fn __exp10(x: f64) -> f64;
        pub safe fn __sincosf_stret(x: f32) -> Paire<f32>;
        pub safe fn __sincos_stret(x: f64) -> Paire<f64>;
    }
}

impl Plateforme for Mac {
    #[inline(always)]
    fn fma(a: f32, b: f32, c: f32) -> f32 {
        a.mul_add(b, c)
    }
    #[inline(always)]
    fn fma64(a: f64, b: f64, c: f64) -> f64 {
        a.mul_add(b, c)
    }
    fn dix(x: f64) -> f64 {
        #[cfg(target_os = "macos")]
        {
            systeme::__exp10(x)
        }
        #[cfg(not(target_os = "macos"))]
        {
            10f64.powf(x)
        }
    }
    fn sin_cos(x: f32) -> (f32, f32) {
        #[cfg(target_os = "macos")]
        {
            let r = systeme::__sincosf_stret(x);
            (r.sin, r.cos)
        }
        #[cfg(not(target_os = "macos"))]
        {
            x.sin_cos()
        }
    }
    fn sin_cos64(x: f64) -> (f64, f64) {
        #[cfg(target_os = "macos")]
        {
            let r = systeme::__sincos_stret(x);
            (r.sin, r.cos)
        }
        #[cfg(not(target_os = "macos"))]
        {
            x.sin_cos()
        }
    }
    fn banques() -> &'static Banques {
        static BANQUES: OnceLock<Banques> = OnceLock::new();
        BANQUES.get_or_init(Banques::construire::<Self>)
    }
}

impl Plateforme for Windows {
    #[inline(always)]
    fn fma(a: f32, b: f32, c: f32) -> f32 {
        a * b + c
    }
    #[inline(always)]
    fn fma64(a: f64, b: f64, c: f64) -> f64 {
        a * b + c
    }
    fn dix(x: f64) -> f64 {
        // black_box garde des appels séparés à pow, sin et cos, comme clang
        // pour Windows. LLVM choisirait sinon __exp10 sur macOS, et sincos de
        // mingw sous Windows, dont le dernier bit diffère.
        black_box(10f64).powf(x)
    }
    fn sin_cos(x: f32) -> (f32, f32) {
        (x.sin(), black_box(x).cos())
    }
    fn sin_cos64(x: f64) -> (f64, f64) {
        (x.sin(), black_box(x).cos())
    }
    fn banques() -> &'static Banques {
        static BANQUES: OnceLock<Banques> = OnceLock::new();
        BANQUES.get_or_init(Banques::construire::<Self>)
    }
}

pub struct Banques {
    pub onde: OndeMoteur,
    pub pavillons: Pavillons,
    pub timbres: TimbresEchappement,
}
impl Banques {
    fn construire<P: Plateforme>() -> Self {
        Self {
            onde: OndeMoteur::construire::<P>(),
            pavillons: Pavillons::construire::<P>(),
            timbres: TimbresEchappement::construire::<P>(),
        }
    }
}

#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Passage {
    /// Régime entendu, Doppler compris.
    pub regime: f32,
    pub gauche: f32,
    pub droite: f32,
    pub gaz: f32,
    /// Régime réel, pour le passe-bas. Zéro : celui de la hauteur.
    pub tours: f32,
}
impl Default for Passage {
    fn default() -> Self {
        Self {
            regime: 0.,
            gauche: 0.,
            droite: 0.,
            gaz: 0.5,
            tours: 0.,
        }
    }
}

/// Mêmes champs, même ordre et même disposition que la Consigne C++.
#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Consigne {
    pub regime: f32,
    pub charge: f32,
    pub vitesse: f32,
    pub crissement: f32,
    pub pluie: f32,
    pub gain: f32,
    pub moteurs: f32,
    pub effets: f32,
    pub frequence_gomme: f32,
    pub roulement: f32,
    pub vibreur_g: f32,
    pub vibreur_d: f32,
    pub choc: f32,
    pub numero: u64,
    pub rivaux: [Passage; 11],
    pub station: i32,
    pub general: f32,
    pub echappements: [Claquement; 12],
    pub changement: bool,
    pub rupteur: u64,
    /// Change avec la voiture écoutée, aux coupes de la démonstration.
    pub oreille: u32,
    pub finesse_gomme: f32,
    pub dedans: bool,
    pub longitudinal: f32,
    pub frequence_longitudinale: f32,
    pub aigus: f32,
    /// Écoute depuis une caméra fixe.
    pub pose: f32,
    pub propre: f32,
    pub propre_g: f32,
    pub propre_d: f32,
    pub echo: f32,
    pub echo_delai: f32,
}
impl Default for Consigne {
    fn default() -> Self {
        Self {
            regime: 0.,
            charge: 0.,
            vitesse: 0.,
            crissement: 0.,
            pluie: 0.,
            gain: 0.,
            moteurs: 1.,
            effets: 1.,
            frequence_gomme: 880.,
            roulement: 0.,
            vibreur_g: 0.,
            vibreur_d: 0.,
            choc: 0.,
            numero: 0,
            rivaux: [Passage::default(); 11],
            station: 0,
            general: 1.,
            echappements: [Claquement::default(); 12],
            changement: false,
            rupteur: 0,
            oreille: 0,
            finesse_gomme: 2.4,
            dedans: true,
            longitudinal: 0.,
            frequence_longitudinale: 760.,
            aigus: 1.,
            pose: 0.,
            propre: 1.,
            propre_g: 1.,
            propre_d: 1.,
            echo: 0.,
            echo_delai: 0.06,
        }
    }
}

// std::max, std::min et std::clamp : l'ordre des comparaisons fixe le sort
// des NaN et des zéros signés.
#[inline(always)]
fn maxi(a: f32, b: f32) -> f32 {
    if a < b { b } else { a }
}
#[inline(always)]
fn mini(a: f32, b: f32) -> f32 {
    if b < a { b } else { a }
}
#[inline(always)]
fn serrer(x: f32, bas: f32, haut: f32) -> f32 {
    if x < bas {
        bas
    } else if haut < x {
        haut
    } else {
        x
    }
}
#[inline(always)]
pub fn borner(x: f32) -> f32 {
    serrer(x, 0., 1.)
}
/// std::lerp de libc++, contraction comprise.
#[inline(always)]
fn interpoler<P: Plateforme>(a: f32, b: f32, t: f32) -> f32 {
    if (a <= 0. && b >= 0.) || (a >= 0. && b <= 0.) {
        return P::fma(t, b, (1. - t) * a);
    }
    if t == 1. {
        return b;
    }
    let x = P::fma(t, b - a, a);
    if (t > 1.) == (b > a) {
        if b < x { x } else { b }
    } else if x < b {
        x
    } else {
        b
    }
}
/// Rampe posée sur sa cible à moins de −160 dB, sans nombres dénormalisés.
#[inline(always)]
fn glisser<P: Plateforme>(x: &mut f32, cible: f32, pas: f32) {
    *x = P::fma(cible - *x, pas, *x);
    if (cible - *x).abs() < 1e-8 {
        *x = cible;
    }
}
/// Bruit commun à toutes les sources, de −1 à 1.
#[inline(always)]
fn hasard(graine: &mut u32) -> u32 {
    *graine ^= *graine << 13;
    *graine ^= *graine >> 17;
    *graine ^= *graine << 5;
    *graine
}
#[inline(always)]
fn souffle(graine: &mut u32) -> f32 {
    (hasard(graine) >> 8) as f32 * (1. / 8_388_608.) - 1.
}
