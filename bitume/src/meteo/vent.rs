//! Vent du jeu et sa dérive, analytiques en t : la pluie ne saute pas quand
//! le vent change.
use super::math::{borner, cos, hypot, min, sin};
use super::{Meteo, hasard};
use std::f64::consts::PI;

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Vent {
    pub x: f64,
    pub z: f64,
    /// Intégrales exactes de `x` et `z` depuis le départ.
    pub derive_x: f64,
    pub derive_z: f64,
}
pub(super) fn fini(x: Option<f64>) -> Option<f64> {
    x.filter(|v| v.is_finite())
}
/// Direction naturelle du vent.
pub(super) fn cap_naturel() -> (f64, f64) {
    let n = hypot(1.8, 0.55);
    (1.8 / n, 0.55 / n)
}
/// `furie` de 0 à 1 : rafales du déluge. `bonus` : renfort du climat, borné à
/// 5 fois le vent. `choisi` : vitesse réglée au menu en m/s, qui remplace le
/// tout et souffle vers `cap` en radians.
pub fn vent_jeu(
    t: f64,
    furie: f64,
    bonus: Option<f64>,
    choisi: Option<f64>,
    cap: Option<f64>,
) -> Vent {
    if let Some(choisi) = fini(choisi) {
        let (cx, cz) = fini(cap).map_or_else(cap_naturel, |c| (cos(c), sin(c)));
        let v = borner(choisi, 0., 40.);
        let long = v * (1. + 0.24 * sin(t * 0.61) + 0.12 * sin(t * 1.47));
        let travers = v * 0.14 * sin(t * 0.43);
        let derive_long =
            v * (t + 0.24 / 0.61 * (1. - cos(t * 0.61)) + 0.12 / 1.47 * (1. - cos(t * 1.47)));
        let derive_travers = v * 0.14 / 0.43 * (1. - cos(t * 0.43));
        return Vent {
            x: cx * long - cz * travers,
            z: cz * long + cx * travers,
            derive_x: cx * derive_long - cz * derive_travers,
            derive_z: cz * derive_long + cx * derive_travers,
        };
    }
    let (k, g) = (1. + 3.2 * furie, 4.5 * furie);
    let mut v = Vent {
        x: k * (1.8 + 0.9 * sin(t * 0.61) + 0.5 * sin(t * 1.47))
            + g * (sin(t * 0.37) + 0.6 * sin(t * 0.91 + 1.)),
        z: k * (0.55 + 0.35 * cos(t * 0.43)) + g * 0.5 * sin(t * 0.29 + 2.),
        derive_x: k
            * (1.8 * t + 0.9 / 0.61 * (1. - cos(t * 0.61)) + 0.5 / 1.47 * (1. - cos(t * 1.47)))
            + g * ((1. - cos(t * 0.37)) / 0.37 + 0.6 * (cos(1.) - cos(t * 0.91 + 1.)) / 0.91),
        derive_z: k * (0.55 * t + 0.35 / 0.43 * sin(t * 0.43))
            + g * 0.5 * (cos(2.) - cos(t * 0.29 + 2.)) / 0.29,
    };
    if let Some(b) = fini(bonus).filter(|b| *b > 0.) {
        let e = 1. + min(4., b);
        for x in [&mut v.x, &mut v.z, &mut v.derive_x, &mut v.derive_z] {
            *x *= e;
        }
    }
    v
}
/// Direction du vent d'une course : la même pour tous les pilotes d'une salle.
pub fn cap_vent(graine: u32) -> f64 {
    2. * PI * hasard(graine ^ 0x5bd1_e995)
}
/// Force du grand vent, de 0 sous 2 m/s à 1 pour la tempête.
pub fn force_vent(m: &Meteo) -> f64 {
    let v = match m.vent_regle() {
        Some(v) => v,
        None if m.reel => hypot(
            super::math::ou_zero(m.vent_x),
            super::math::ou_zero(m.vent_z),
        ),
        None => 2. + 9. * m.furie(),
    };
    borner((v - 2.) / 21., 0., 1.)
}
