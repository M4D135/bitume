//! Tirages du bâti. Le fragment de façade (`entier`, `cleBaie` et `facade` de `Piste.metal`) refait les mêmes pour
//! dessiner portes, garages et stores là où l'export les a posés.
use super::{Immeuble, MARGE};
use crate::circuit::{arrondi, max, min};
use crate::export::bati::releve::{Reference, Style};

/// Graine d'une emprise : sa référence lue comme un texte.
pub(super) fn hacher(reference: &Reference) -> u32 {
    let codes: Vec<u16> = match reference {
        Reference::Numero(n) => n.to_string().bytes().map(u16::from).collect(),
        Reference::Texte(t) => t.clone(),
    };
    codes.iter().fold(0x811c_9dc5, |h, &c| {
        (h ^ u32::from(c)).wrapping_mul(0x0100_0193)
    })
}
/// Suite de tirages entre 0 et 1.
#[derive(Clone, Debug)]
pub(super) struct Suite(u32);
impl Suite {
    pub fn nouvelle(graine: u32) -> Self {
        Self(graine)
    }
    pub fn tirer(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6d2b_79f5);
        let a = self.0;
        let t = (a ^ a >> 15).wrapping_mul(1 | a);
        let t = t.wrapping_add((t ^ t >> 7).wrapping_mul(61 | t)) ^ t;
        f64::from(t ^ t >> 14) / 4_294_967_296.
    }
}
pub(super) fn entier(x: u32) -> u32 {
    let x = (x ^ x >> 16).wrapping_mul(0x7feb_352d);
    let x = (x ^ x >> 15).wrapping_mul(0x846c_a68b);
    x ^ x >> 16
}
/// Longueur d'un mur au huitième de mètre, telle que l'archive la porte.
pub(super) fn numero_mur(l: f64) -> f64 {
    min(1023., arrondi(l * 8.))
}
/// Disposition des travées d'un mur.
#[derive(Clone, Copy, Debug)]
pub(super) struct Travees {
    pub mur: f64,
    pub marge: f64,
    pub utile: f64,
    pub nombre: f64,
    pub pas: f64,
}
pub(super) fn travees(im: &Immeuble, l: f64) -> Travees {
    let mur = numero_mur(l);
    let lq = mur / 8.;
    let marge = min(MARGE, 0.22 * lq);
    let utile = lq - 2. * marge;
    let nombre = max(1., (utile / f64::from(im.travee as f32)).floor());
    Travees {
        mur,
        marge,
        utile,
        nombre,
        pas: utile / nombre,
    }
}
/// Un commerce occupe deux travées.
pub(super) fn devantures(nombre: f64) -> f64 {
    max(1., (0.5 * nombre + 0.5).floor())
}
/// `x | 0`, puis lu sans signe.
fn bits(x: f64) -> u32 {
    crate::export::bati::garrigue::entier32(x)
}
/// Trois devantures sur cinq déroulent un store.
pub(super) fn store_pose(im: &Immeuble, k: u32, mur: f64) -> bool {
    let cle = im.graine
        ^ k.wrapping_mul(0x9e37_79b1)
        ^ 0x85eb_ca6b
        ^ bits(mur).wrapping_mul(0xc2b2_ae35);
    entier(cle.wrapping_add(17)) & 255 < 154
}
/// Travée de la porte et du garage d'un mur.
#[derive(Clone, Copy, Debug)]
pub(super) struct Entrees {
    pub v: Travees,
    pub porte: f64,
    /// Négatif sans garage.
    pub garage: f64,
    /// Porte de service d'un mur hors rue, une sur quatre.
    pub arriere: bool,
    pub possible: bool,
}
/// `decalage` (0 à 7, porté par la fiche) avance l'entrée jusqu'à une travée de plain-pied.
pub(super) fn entrees(im: &Immeuble, l: f64, decalage: u32) -> Entrees {
    let v = travees(im, l);
    let tirage = entier(im.graine ^ bits(v.mur).wrapping_mul(0x27d4_eb2f));
    let porte = ((f64::from(tirage & 255) * v.nombre / 256.).floor() + f64::from(decalage)) % v.nombre;
    let garagiste = matches!(
        im.style,
        Style::Villa | Style::Village | Style::Residence | Style::Hangar
    );
    let garage = if garagiste && v.nombre >= 2. && tirage & 1024 != 0 {
        (porte + 1.) % v.nombre
    } else {
        -1.
    };
    Entrees {
        v,
        porte,
        garage,
        arriere: tirage & 768 == 0,
        possible: v.utile >= 1.1,
    }
}
