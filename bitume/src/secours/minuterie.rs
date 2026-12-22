//! Temps de simulation, exprimé en secondes. Pas d'horloge réelle en pause.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
#[repr(u8)]
pub enum Mode {
    Arcade = 0,
    #[default]
    Sport = 1,
    Simulation = 2,
}
#[derive(Clone, Copy, Debug, Default)]
pub struct Etat {
    pub attente: f64,
    pub blocage: f64,
}
#[derive(Clone, Copy, Debug, Default)]
pub struct Entree {
    pub active: bool,
    pub choc: bool,
    pub protege: bool,
    pub gaz: f64,
    pub frein: f64,
    pub recul: bool,
    pub vitesse: f64,
    pub dt: f64,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Action {
    Libre,
    Immobiliser,
    Reparer,
    Replacer,
}
const ARRET: f64 = 2.;
const BLOQUE: f64 = 3.;
const SEUIL: f64 = 10. / 3.6;
const PEDALE: f64 = 0.06;
const EPS: f64 = 1e-10;
impl Etat {
    pub fn pas(&mut self, mode: Mode, e: Entree) -> Action {
        if mode != Mode::Sport || !e.active || e.protege || !(e.dt > 0. && e.dt.is_finite()) {
            *self = Self::default();
            return Action::Libre;
        }
        if e.choc || self.attente > 0. {
            self.blocage = 0.;
            self.attente += e.dt;
            if self.attente + EPS >= ARRET {
                self.attente = 0.;
                return Action::Reparer;
            }
            return Action::Immobiliser;
        }
        if !e.recul
            && e.vitesse.abs() < SEUIL
            && e.gaz > PEDALE
            && e.gaz <= 1.
            && (0.0..=PEDALE).contains(&e.frein)
        {
            self.blocage += e.dt;
            if self.blocage + EPS >= BLOQUE {
                self.blocage = 0.;
                return Action::Replacer;
            }
        } else {
            self.blocage = 0.;
        }
        Action::Libre
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn au_pas_exact() {
        for hz in [30, 60, 120, 240] {
            let mut s = Etat::default();
            let mut e = Entree {
                dt: 1. / f64::from(hz),
                gaz: 1.,
                active: true,
                ..Default::default()
            };
            for _ in 1..3 * hz {
                assert_eq!(s.pas(Mode::Sport, e), Action::Libre);
            }
            assert_eq!(s.pas(Mode::Sport, e), Action::Replacer);
            e.choc = true;
            for _ in 1..2 * hz {
                assert_eq!(s.pas(Mode::Sport, e), Action::Immobiliser);
                e.choc = false;
            }
            assert_eq!(s.pas(Mode::Sport, e), Action::Reparer);
        }
    }
    #[test]
    fn interruptions() {
        let e = Entree {
            dt: 1. / 120.,
            gaz: 1.,
            active: true,
            ..Default::default()
        };
        for x in [
            Entree {
                vitesse: SEUIL,
                ..e
            },
            Entree { frein: 0.1, ..e },
            Entree { recul: true, ..e },
            Entree { active: false, ..e },
            Entree { gaz: 0.06, ..e },
            Entree { protege: true, ..e },
            Entree {
                vitesse: f64::NAN,
                ..e
            },
            Entree { dt: 0., ..e },
        ] {
            let mut s = Etat {
                blocage: 2.999,
                ..Default::default()
            };
            assert_eq!(s.pas(Mode::Sport, x), Action::Libre);
            assert_eq!(s.blocage, 0.);
        }
        for mode in [Mode::Arcade, Mode::Simulation] {
            let mut s = Etat::default();
            for _ in 0..400 {
                assert_eq!(s.pas(mode, Entree { choc: true, ..e }), Action::Libre);
            }
        }
    }
}
