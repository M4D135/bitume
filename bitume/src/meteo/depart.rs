//! Météo au départ d'une séance : réglage du menu, tirage ou mesure reçue.
use super::math::borner;
use super::{Meteo, Phase, hasard};
use crate::conditions::{Saison, TypeMeteo};

/// Tirages mulberry32 : même graine, même suite.
#[derive(Clone, Copy, Debug)]
pub struct Mulberry32(u32);
impl Mulberry32 {
    pub fn new(graine: u32) -> Self {
        Self(graine)
    }
    pub fn tirer(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6D2B_79F5);
        let a = self.0;
        let mut t = (a ^ a >> 15).wrapping_mul(1 | a);
        t = t.wrapping_add((t ^ t >> 7).wrapping_mul(61 | t)) ^ t;
        f64::from(t ^ t >> 14) / 4294967296.
    }
}
/// Météo observée, telle que l'hôte de la course la transmet.
#[derive(Clone, Copy, Debug, Default)]
pub struct Observation {
    pub reel: bool,
    pub phase: Option<Phase>,
    pub pluie: Option<f64>,
    pub nuage: Option<f64>,
    pub mouille: Option<f64>,
    pub vent_x: Option<f64>,
    pub vent_z: Option<f64>,
    pub neige: bool,
}
impl From<&Meteo> for Observation {
    fn from(m: &Meteo) -> Self {
        Self {
            reel: m.reel,
            phase: Some(m.phase),
            pluie: Some(m.pluie),
            nuage: Some(m.nuage),
            mouille: Some(m.mouille),
            vent_x: Some(m.vent_x),
            vent_z: Some(m.vent_z),
            neige: m.neige,
        }
    }
}
/// Copie bornée des seules observations utiles au jeu.
pub fn depuis_reel(o: &Observation) -> Option<Meteo> {
    let nombre = |x: Option<f64>, a: f64, b: f64, defaut: f64| match x {
        Some(x) if x.is_finite() => borner(x, a, b),
        _ => defaut,
    };
    o.reel.then(|| Meteo {
        reel: true,
        fixe: true,
        phase: o.phase.unwrap_or(Phase::Couvre),
        pluie: nombre(o.pluie, 0., 1., 0.),
        nuage: nombre(o.nuage, 0., 1., 0.4),
        mouille: nombre(o.mouille, 0., 1., 0.),
        vent_x: nombre(o.vent_x, -60., 60., 0.),
        vent_z: nombre(o.vent_z, -60., 60., 0.),
        neige: o.neige,
        prochain_eclair: if o.phase == Some(Phase::Orage) {
            3.
        } else {
            0.
        },
        ..Meteo::default()
    })
}
/// Météo choisie au menu.
pub fn pour(mode: TypeMeteo) -> Meteo {
    let (phase, pluie, nuage) = match mode {
        TypeMeteo::Pluie => (Phase::Pluie, 0.75, 0.85),
        _ => (Phase::Clair, 0., 0.12),
    };
    Meteo {
        phase,
        pluie,
        nuage,
        fixe: mode != TypeMeteo::Variable,
        ..Meteo::default()
    }
}
/// Météo tirée d'une graine, selon le climat de la saison s'il est donné.
pub fn initial(graine: u32, saison: Option<Saison>) -> Meteo {
    if let Some(saison) = saison {
        return initial_saison(graine, saison);
    }
    let r = hasard(graine.wrapping_add(1));
    pour(if r < 1. / 3. {
        TypeMeteo::Soleil
    } else if r < 2. / 3. {
        TypeMeteo::Pluie
    } else {
        TypeMeteo::Variable
    })
}
fn initial_saison(graine: u32, saison: Saison) -> Meteo {
    let mut tirage = Mulberry32::new(graine);
    let variable = pour(TypeMeteo::Variable);
    let pluie_fixe = |force: f64, vent: f64| Meteo {
        phase: Phase::Pluie,
        pluie: force,
        pluie_fixe: Some(force),
        nuage: 0.85,
        fixe: true,
        vent: Some(vent),
        ..Meteo::default()
    };
    match saison {
        // Pluie brève et éclaircies se succèdent.
        Saison::Printemps => Meteo {
            giboulees: true,
            ..variable
        },
        Saison::Ete => {
            let r = tirage.tirer();
            if r < 0.5 {
                let force = 0.75 + 0.25 * tirage.tirer();
                Meteo {
                    phase: Phase::Orage,
                    pluie: force,
                    pluie_fixe: Some(force),
                    nuage: 1.,
                    fixe: true,
                    grele: Some(0.3 + 0.7 * tirage.tirer()),
                    prochain_eclair: 1.2,
                    ..Meteo::default()
                }
            } else if r < 0.8 {
                variable
            } else {
                Meteo {
                    pluie_fixe: Some(0.),
                    nuage: 0.08,
                    fixe: true,
                    ..Meteo::default()
                }
            }
        }
        Saison::Automne => {
            let r = tirage.tirer();
            let force = 0.55 + 0.45 * tirage.tirer();
            let vent = 0.6 + 0.5 * tirage.tirer();
            if r < 0.75 {
                pluie_fixe(force, vent)
            } else {
                Meteo {
                    vent: Some(vent),
                    ..variable
                }
            }
        }
        Saison::Hiver => {
            let force = 0.35 + 0.4 * tirage.tirer();
            pluie_fixe(force, 0.3 + 0.4 * tirage.tirer())
        }
    }
}
