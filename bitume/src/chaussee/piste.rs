//! Lecture du tracé par la chaussée. Les opérations sont celles de
//! `circuit.js`, dont l'angle et l'extrémité d'une piste ouverte diffèrent
//! au dernier bit de ceux de `track::Circuit`.
use crate::track::Circuit;
use std::f64::consts::PI;

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Releve {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub cap: f64,
}
/// Fenêtre glissante de la Route sans fin, dont `k0` ne fait qu'avancer.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Fenetre {
    pub graine: u32,
    pub k0: i64,
}
/// Identité d'une carte de gomme : un circuit chargé, ou la route sans fin.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Trace {
    Circuit(usize),
    SansFin(Fenetre),
}
/// Ce que la chaussée demande au circuit de la course.
pub trait Route {
    fn trace(&self) -> Trace;
    fn largeur(&self) -> f64;
    fn longueur(&self) -> f64;
    /// `circuit.echantillon`
    fn relever(&self, s: f64) -> Releve;
    /// `circuit.vibreurA` ; `cote` négatif à gauche.
    fn vibreur(&self, s: f64, cote: f64) -> bool;
    /// `circuit.dansCouvert` sans marge.
    fn couvert(&self, s: f64) -> bool;
}
/// Circuit du catalogue et lecteur de ses ouvrages couverts.
pub struct Piste<'a, F> {
    pub circuit: &'a Circuit,
    pub couvert: F,
}
fn ramener(c: &Circuit, s: f64) -> f64 {
    if c.ouvert {
        return if s < 0. {
            0.
        } else if s > c.longueur {
            c.longueur
        } else {
            s
        };
    }
    let s = s % c.longueur;
    if s < 0. { s + c.longueur } else { s }
}
/// L'aller-retour par `a + π` fait partie du résultat d'origine.
fn angle(a: f64) -> f64 {
    let mut a = (a + PI) % (2. * PI);
    if a < 0. {
        a += 2. * PI;
    }
    a - PI
}
impl<F: Fn(f64) -> bool> Route for Piste<'_, F> {
    fn trace(&self) -> Trace {
        Trace::Circuit(std::ptr::from_ref(self.circuit).addr())
    }
    fn largeur(&self) -> f64 {
        self.circuit.largeur
    }
    fn longueur(&self) -> f64 {
        self.circuit.longueur
    }
    fn relever(&self, s: f64) -> Releve {
        let (c, n) = (self.circuit, self.circuit.nombre_stations());
        let f = ramener(c, s) / c.pas;
        let i = f.floor() as usize % n;
        let t = f - f.floor();
        let (a, b) = (c.station(i), c.station((i + 1) % n));
        let entre = |k: usize| a[k] + (b[k] - a[k]) * t;
        Releve {
            x: entre(0),
            y: entre(1),
            z: entre(2),
            cap: a[3] + angle(b[3] - a[3]) * t,
        }
    }
    fn vibreur(&self, s: f64, cote: f64) -> bool {
        let c = self.circuit;
        let i = crate::meteo::math::arrondir(ramener(c, s) / c.pas) as usize;
        let masque = if cote < 0. { 1 } else { 2 };
        c.station(i % c.nombre_stations())[11] as u8 & masque != 0
    }
    fn couvert(&self, s: f64) -> bool {
        (self.couvert)(s)
    }
}
