//! Tirages reproductibles du JavaScript d'origine.

/// Générateur mulberry32.
#[derive(Clone, Debug)]
pub struct Alea(pub u32);
impl Alea {
    /// Nombre de [0, 1[.
    pub fn tirer(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6D2B_79F5);
        let a = self.0;
        let mut t = (a ^ a >> 15).wrapping_mul(a | 1);
        t ^= t.wrapping_add((t ^ t >> 7).wrapping_mul(t | 61));
        f64::from(t ^ t >> 14) / 4294967296.
    }
    /// `true` avec la probabilité `p`.
    pub fn chance(&mut self, p: f64) -> bool {
        self.tirer() < p
    }
    /// −1 ou 1.
    pub fn cote(&mut self) -> f64 {
        if self.chance(0.5) { -1. } else { 1. }
    }
}
pub(super) fn melanger(n: u32) -> u32 {
    let n = (n ^ n >> 16).wrapping_mul(0x7feb_352d);
    let n = (n ^ n >> 15).wrapping_mul(0x846c_a68b);
    n ^ n >> 16
}
/// Nombre de [0, 1[ propre à `n`.
pub(super) fn bruit(n: u32) -> f64 {
    f64::from(melanger(n)) / 4294967296.
}
/// Empreinte FNV-1a d'un texte.
pub(super) fn hacher(texte: &str) -> u32 {
    texte
        .encode_utf16()
        .fold(2166136261, |h, c| (h ^ u32::from(c)).wrapping_mul(16777619))
}
