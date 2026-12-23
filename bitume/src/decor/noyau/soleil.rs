//! Direction du soleil selon le lieu, la saison et l'heure, avec les fonctions `Math` du circuit.
use super::super::calcul::{PI, Vecteur};
use super::themes::Periode;
use crate::circuit::{Maths, Parcours, max, min};

const RAD: f64 = PI / 180.;

/// Latitude d'un circuit et azimut de son nord, en degrés.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Lieu {
    pub latitude: f64,
    pub nord: f64,
}
/// Soleil d'une saison en un lieu, au milieu du jour et au soir.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Course {
    pub lieu: Lieu,
    pub jour: Vecteur,
    pub soir: Vecteur,
}

/// Fonctions `Math` et latitude.
struct Ciel {
    m: Maths,
    latitude: f64,
}
impl Ciel {
    /// Déclinaison au milieu de la saison. L'été austral est en janvier.
    fn declinaison(&self, saison: Periode) -> f64 {
        let d = [9.5, 21.5, -8.5, -21.2][saison as usize];
        if self.latitude < 0. { -d } else { d }
    }
    /// Angles horaires du jour et du soir, en degrés.
    fn heures(&self, decl: f64) -> [f64; 2] {
        let produit = -self.m.tan(self.latitude * RAD) * self.m.tan(decl * RAD);
        let coucher = self.m.acos(max(-1., min(1., produit))) / RAD;
        let jour = max(0., min(45., coucher - 37.5));
        [jour, max((jour + coucher) / 2., coucher - 22.5)]
    }
    /// Hauteur et azimut vrai, en degrés.
    fn position(&self, decl: f64, heure: f64) -> [f64; 2] {
        let m = self.m;
        let (p, d, h) = (self.latitude * RAD, decl * RAD, heure * RAD);
        let y = m.sin(p) * m.sin(d) + m.cos(p) * m.cos(d) * m.cos(h);
        let est = -m.cos(d) * m.sin(h);
        let nord = m.cos(p) * m.sin(d) - m.sin(p) * m.cos(d) * m.cos(h);
        [m.asin(max(-1., min(1., y))) / RAD, m.atan2(est, nord) / RAD]
    }
}

/// `reference` : direction du soleil du thème, tenue pour celle d'un après-midi d'automne.
pub(super) fn course(c: &Parcours, theme: &str, reference: Vecteur, saison: Periode) -> Course {
    let m = c.maths;
    let latitude = match theme {
        "foret" => 47.5,
        "cote" => 43.3,
        "asie" => 20.5,
        "sierra" => 37.,
        "fjord" => 61.,
        "montagne" => 45.5,
        "baikal" => 52.,
        "ovale" => 41.,
        "islande" => 64.5,
        "desert" => 33.,
        "pacifique" => 21.,
        "ecosse" => 57.,
        "corail" => 17.,
        "andes" => -22.,
        _ => 46.,
    };
    let ciel = Ciel { m, latitude };
    let automne = ciel.declinaison(Periode::Automne);
    let [jour, soir] = ciel.heures(automne);
    let nord = if theme == "cote" && c.id == "marseille" {
        0.
    } else if c.id == "forets-du-pacifique" && c.cap.lire(0).is_finite() {
        // Le couchant d'automne tombe 23° à droite de la ligne de départ.
        c.cap[0] / RAD + 90. + 23. - ciel.position(automne, soir)[1]
    } else if m.hypot(reference[0], reference[2]) > 1e-6 {
        m.atan2(reference[0], -reference[2]) / RAD - ciel.position(automne, jour)[1]
    } else {
        0.
    };
    let nord = ((nord % 360.) + 540.) % 360. - 180.;
    let decl = ciel.declinaison(saison);
    let [jour, soir] = ciel.heures(decl).map(|heure| {
        let [hauteur, azimut] = ciel.position(decl, heure);
        let (a, h) = ((azimut + nord) * RAD, hauteur * RAD);
        [m.sin(a) * m.cos(h), m.sin(h), -m.cos(a) * m.cos(h)]
    });
    Course {
        lieu: Lieu { latitude, nord },
        jour,
        soir,
    }
}
