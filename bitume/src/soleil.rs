//! Orientation de la lumière de BITUME suivant le circuit, la saison et l'heure solaire.
//! Les angles restent en degrés jusqu'aux appels trigonométriques.
// Sur Apple Silicon, JavaScriptCore appelle séparément les fonctions
// système. Fusionner sin et cos en sincos change l'arrondi du vecteur.
#[cfg(all(target_os = "macos", not(feature = "reference-node")))]
use plateforme::*;
#[cfg(all(target_os = "macos", not(feature = "reference-node")))]
mod plateforme {
    #[inline(never)]
    pub(super) fn sin(x: f64) -> f64 {
        x.sin()
    }
    #[inline(never)]
    pub(super) fn cos(x: f64) -> f64 {
        x.cos()
    }
    #[inline(never)]
    pub(super) fn asin(x: f64) -> f64 {
        x.asin()
    }
    #[inline(never)]
    pub(super) fn acos(x: f64) -> f64 {
        x.acos()
    }
    #[inline(never)]
    pub(super) fn tan(x: f64) -> f64 {
        x.tan()
    }

    #[inline(never)]
    pub(super) fn atan2(y: f64, x: f64) -> f64 {
        y.atan2(x)
    }
    #[inline(never)]
    pub(super) fn hypot2(x: f64, y: f64) -> f64 {
        x.hypot(y)
    }
}
#[cfg(any(not(target_os = "macos"), feature = "reference-node"))]
use ferro::fmath::{
    acos, hypot2,
    mac::{asin, atan2, cos, sin},
    tan,
};
const RAD: f64 = std::f64::consts::PI / 180.;
pub const LATITUDES: [f64; 15] = [
    47.5, 43.3, 20.5, 37., 61., 45.5, 52., 41., 64.5, 33., 21., 46., 57., 17., -22.,
];
pub const DECLINAISONS: [f64; 4] = [9.5, 21.5, -8.5, -21.2];
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Lieu {
    pub latitude: f64,
    pub nord: f64,
}
#[derive(Clone, Copy, Debug)]
pub struct Course {
    pub lieu: Lieu,
    pub decl: f64,
    pub fin: f64,
    pub jour: f64,
    pub soir: f64,
}
pub fn declinaison(latitude: f64, saison: usize) -> f64 {
    let d = DECLINAISONS.get(saison).copied().unwrap_or(DECLINAISONS[2]);
    if latitude < 0. { -d } else { d }
}
pub fn coucher(latitude: f64, decl: f64) -> f64 {
    acos((-tan(latitude * RAD) * tan(decl * RAD)).clamp(-1., 1.)) / RAD
}
pub fn ciel(latitude: f64, decl: f64, angle: f64) -> [f64; 2] {
    let (p, d, h) = (latitude * RAD, decl * RAD, angle * RAD);
    let y = sin(p) * sin(d) + cos(p) * cos(d) * cos(h);
    let est = -cos(d) * sin(h);
    let nord = cos(p) * sin(d) - sin(p) * cos(d) * cos(h);
    [asin(y.clamp(-1., 1.)) / RAD, atan2(est, nord) / RAD]
}
pub fn angles(latitude: f64, decl: f64) -> [f64; 3] {
    let fin = coucher(latitude, decl);
    let jour = (fin - 37.5).clamp(0., 45.);
    let soir = ((jour + fin) / 2.).max(fin - 22.5);
    [fin, jour, soir]
}
#[derive(Clone, Copy)]
pub enum Circuit {
    Autre,
    Marseille,
    Pacifique(f64),
}
impl Lieu {
    pub fn nouveau(theme: usize, circuit: Circuit, reference: [f64; 2]) -> Self {
        let latitude = LATITUDES.get(theme).copied().unwrap_or(46.);
        let decl = declinaison(latitude, 2);
        let [_, jour, soir] = angles(latitude, decl);
        let [x, z] = reference;
        let nord = match circuit {
            Circuit::Marseille if theme == 1 => 0.,
            Circuit::Pacifique(cap) if cap.is_finite() => {
                cap / RAD + 90. + 23. - ciel(latitude, decl, soir)[1]
            }
            _ if hypot2(x, z) > 1e-6 => atan2(x, -z) / RAD - ciel(latitude, decl, jour)[1],
            _ => 0.,
        };
        Self {
            latitude,
            nord: ((nord % 360.) + 540.) % 360. - 180.,
        }
    }
    pub fn course(self, saison: usize) -> Course {
        let decl = declinaison(self.latitude, saison);
        let [fin, jour, soir] = angles(self.latitude, decl);
        Course {
            lieu: self,
            decl,
            fin,
            jour,
            soir,
        }
    }
}
impl Course {
    pub fn direction(&self, angle: f64) -> [f64; 3] {
        let [hauteur, azimut] = ciel(self.lieu.latitude, self.decl, angle);
        let a = (azimut + self.lieu.nord) * RAD;
        let h = hauteur * RAD;
        [sin(a) * cos(h), sin(h), -cos(a) * cos(h)]
    }
    pub fn trajet(&self, u: f64) -> [f64; 3] {
        let t = u.clamp(-1., 1.);
        let amplitude = if u >= 0. {
            self.fin - self.jour
        } else {
            self.fin + self.jour
        };
        self.direction(self.jour + amplitude * t)
    }
    pub fn reel(&self, u: f64) -> [f64; 3] {
        let amplitude = if self.fin > 0. { self.fin } else { 1. };
        self.direction(amplitude * u.clamp(-1.1, 1.1))
    }
}
/// Données du protocole p65, communes aux clients natifs et WebAssembly.
pub fn commande(op: u32, a: f64, b: f64, c: f64, v: &mut [f64; 10]) {
    match op {
        0 => v[0] = declinaison(a, b as usize),
        1 => v[..3].copy_from_slice(&angles(a, b)),
        2 => v[..2].copy_from_slice(&ciel(a, b, c)),
        3 => {
            let circuit = match b as u32 {
                1 => Circuit::Marseille,
                2 => Circuit::Pacifique(c),
                _ => Circuit::Autre,
            };
            let lieu = Lieu::nouveau(a as usize, circuit, [v[0], v[1]]);
            v[..2].copy_from_slice(&[lieu.latitude, lieu.nord]);
        }
        4 => {
            let course = Lieu {
                latitude: a,
                nord: b,
            }
            .course(c as usize);
            v[..4].copy_from_slice(&[course.decl, course.fin, course.jour, course.soir]);
            v[4..7].copy_from_slice(&course.direction(course.jour));
            v[7..10].copy_from_slice(&course.direction(course.soir));
        }
        5 | 6 => {
            let course = Course {
                lieu: Lieu {
                    latitude: a,
                    nord: b,
                },
                decl: v[0],
                fin: v[1],
                jour: v[2],
                soir: v[3],
            };
            let direction = if op == 5 {
                course.trajet(c)
            } else {
                course.reel(c)
            };
            v[..3].copy_from_slice(&direction);
        }
        _ => {}
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn reperes() {
        assert_eq!(Lieu::nouveau(1, Circuit::Marseille, [1., 1.]).nord, 0.);
        assert_eq!(declinaison(-22., 1), -21.5);
        assert_eq!(declinaison(46., 999), -8.5);
        let c = Lieu::nouveau(14, Circuit::Autre, [0.; 2]).course(1);
        assert_eq!(c.trajet(0.), c.direction(c.jour));
        assert_eq!(c.trajet(2.), c.trajet(1.));
        assert_eq!(c.reel(-2.), c.reel(-1.1));
    }
}
