//! Calendrier, heure civile et lever du soleil aux conditions réelles.
use super::Saison;
use super::reponses::Lieu;
use crate::meteo::math::{acos, arrondir, borner, cos, sin};
use std::f64::consts::PI;

pub(super) const JOUR: f64 = 86400000.;

/// Instant en millisecondes UTC, dans les bornes de `Date`.
#[derive(Clone, Copy, Debug, PartialEq, PartialOrd)]
pub struct Date(f64);
impl Date {
    /// `None` là où l'original lève « Date invalide ».
    pub fn depuis_ms(ms: f64) -> Option<Self> {
        (ms.abs() <= 8.64e15).then(|| Self(ms.trunc() + 0.))
    }
    pub fn ms(self) -> f64 {
        self.0
    }
}
/// Heure civile ; `mois` de 1 à 12.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct HeureCivile {
    pub mois: u32,
    pub heure: u32,
    pub minute: u32,
}
/// Fuseaux horaires du système hôte, désignés par leur nom IANA.
pub trait Fuseaux {
    /// Heure de la machine.
    fn locale(&self, date: Date) -> HeureCivile;
    /// `None` pour un fuseau inconnu.
    fn civile(&self, date: Date, fuseau: &str) -> Option<HeureCivile>;
    fn connu(&self, fuseau: &str) -> bool;
    fn nom_local(&self) -> Option<String>;
}
pub(super) fn heure_civile(f: &dyn Fuseaux, date: Date, fuseau: Option<&str>) -> HeureCivile {
    fuseau
        .filter(|z| !z.is_empty())
        .and_then(|z| f.civile(date, z))
        .unwrap_or_else(|| f.locale(date))
}

/// Année, mois de 0 à 11 et jour du calendrier grégorien.
fn calendrier(ms: f64) -> (i64, i64, i64) {
    let z = (ms / JOUR).floor() as i64 + 719468;
    let ere = z.div_euclid(146097);
    let doe = z.rem_euclid(146097);
    let an = (doe - doe / 1460 + doe / 36524 - doe / 146096) / 365;
    let doy = doe - (365 * an + an / 4 - an / 100);
    let mp = (5 * doy + 2) / 153;
    let mois = if mp < 10 { mp + 2 } else { mp - 10 };
    (
        an + ere * 400 + i64::from(mois < 2),
        mois,
        doy - (153 * mp + 2) / 5 + 1,
    )
}
/// `Date.UTC` : les années 0 à 99 désignent le vingtième siècle, et un
/// instant hors bornes vaut NaN.
fn utc(an: i64, mois: i64, jour: i64) -> f64 {
    let an = if (0..=99).contains(&an) {
        an + 1900
    } else {
        an
    };
    let a = an - i64::from(mois < 2);
    let ere = a.div_euclid(400);
    let yoe = a.rem_euclid(400);
    let doy = (153 * ((mois + 10) % 12) + 2) / 5 + jour - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    let ms = (ere * 146097 + doe - 719468) as f64 * JOUR;
    if ms.abs() <= 8.64e15 { ms } else { f64::NAN }
}

/// Soleil d'une journée : instants en ms, et `polaire` à 1 pour le jour
/// permanent, −1 pour la nuit permanente.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Journee {
    pub midi: f64,
    pub lever: Option<f64>,
    pub coucher: Option<f64>,
    pub polaire: i8,
}
impl Journee {
    fn bornes(&self) -> Option<(f64, f64)> {
        let (a, b) = (self.lever?, self.coucher?);
        (a.is_finite() && b.is_finite() && b > a).then_some((a, b))
    }
}
/// Horloge d'une course à l'heure réelle, partagée par l'hôte. Sans journées
/// solaires, l'heure civile du fuseau décide.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Horloge {
    pub solaire: bool,
    pub source: &'static str,
    pub fuseau: Option<String>,
    pub jours: Vec<Journee>,
}
/// Lever et coucher approchés, de la veille à sept jours plus tard.
pub(super) fn horloge_solaire(date: Date, lieu: &Lieu) -> Horloge {
    let (an, mois, jour) = calendrier(date.0);
    let origine = utc(an, mois, jour);
    let rad = PI / 180.;
    let jours = (-1..=7).map(|i| {
        let base = origine + f64::from(i) * JOUR;
        let (debut, fin) = match Date::depuis_ms(base) {
            Some(d) => {
                let an = calendrier(d.0).0;
                (utc(an, 0, 1), utc(an + 1, 0, 1))
            }
            None => (f64::NAN, f64::NAN),
        };
        let longueur = (fin - debut) / JOUR;
        let g = 2. * PI / longueur * ((base - debut) / JOUR);
        let eq = 229.18
            * (0.000075 + 0.001868 * cos(g)
                - 0.032077 * sin(g)
                - 0.014615 * cos(2. * g)
                - 0.040849 * sin(2. * g));
        let decl = 0.006918 - 0.399912 * cos(g) + 0.070257 * sin(g) - 0.006758 * cos(2. * g)
            + 0.000907 * sin(2. * g)
            - 0.002697 * cos(3. * g)
            + 0.00148 * sin(3. * g);
        let lat = borner(lieu.latitude, -89.9999, 89.9999) * rad;
        let angle = (cos(90.833 * rad) - sin(lat) * sin(decl)) / (cos(lat) * cos(decl));
        let midi = base + (720. - 4. * lieu.longitude - eq) * 60000.;
        let polaire = if angle < -1. {
            1
        } else if angle > 1. {
            -1
        } else {
            0
        };
        let demi = acos(borner(angle, -1., 1.)) / rad * 4. * 60000.;
        let bord = |x: f64| (polaire == 0).then(|| arrondir(x));
        Journee {
            midi: arrondir(midi),
            lever: bord(midi - demi),
            coucher: bord(midi + demi),
            polaire,
        }
    });
    Horloge {
        solaire: true,
        source: "calcul-solaire",
        fuseau: lieu.fuseau.clone(),
        jours: jours.collect(),
    }
}
/// Journée la plus proche, prolongée par jours entiers pour une très longue
/// course.
pub(super) fn jour_proche(ms: f64, h: &Horloge) -> Option<Journee> {
    let mut proche = None;
    let mut ecart = f64::INFINITY;
    for jour in h.jours.iter().take(16).filter(|j| j.midi.is_finite()) {
        let d = (ms - jour.midi).abs();
        if d < ecart {
            (proche, ecart) = (Some(*jour), d);
        }
    }
    let jour = proche?;
    let decalage = if (ms - jour.midi).abs() > JOUR / 2. {
        arrondir((ms - jour.midi) / JOUR) * JOUR
    } else {
        0.
    };
    Some(Journee {
        lever: jour.lever.map(|x| x + decalage),
        coucher: jour.coucher.map(|x| x + decalage),
        ..jour
    })
}
fn lisse(a: f64, b: f64, x: f64) -> f64 {
    let t = borner((x - a) / (b - a), 0., 1.);
    t * t * (3. - 2. * t)
}
/// Place de l'heure dans la journée : −1 au lever, 0 au midi solaire, 1 au
/// coucher, au-delà la nuit.
pub fn part_jour(f: &dyn Fuseaux, date: Date, h: Option<&Horloge>) -> f64 {
    let jour = h.filter(|h| h.solaire).and_then(|h| jour_proche(date.0, h));
    if let Some((lever, coucher)) = jour.and_then(|j| j.bornes()) {
        return (date.0 - (lever + coucher) / 2.) / ((coucher - lever) / 2.);
    }
    let p = heure_civile(f, date, h.and_then(|h| h.fuseau.as_deref()));
    (f64::from(p.heure) + f64::from(p.minute) / 60. - 12.) / 6.
}
/// Heures civiles déjà lues, une par fuseau, valables pour leur minute UTC.
#[derive(Clone, Debug, Default)]
pub(super) struct Heures(Vec<(String, f64, f64)>);
impl Heures {
    fn lire(&mut self, f: &dyn Fuseaux, date: Date, fuseau: Option<&str>, minute: f64) -> f64 {
        let cle = fuseau.filter(|z| !z.is_empty()).unwrap_or("locale");
        let place = self.0.iter().position(|h| h.0 == cle);
        if let Some(i) = place
            && self.0[i].1 == minute
        {
            return self.0[i].2;
        }
        let p = heure_civile(f, date, fuseau);
        let valeur = f64::from(p.heure * 60 + p.minute);
        if self.0.len() >= 8 {
            self.0.clear();
        } else if let Some(i) = place {
            self.0.remove(i);
        }
        self.0.push((cle.to_owned(), minute, valeur));
        valeur
    }
    /// Nuit de 0 à 1, avec vingt-cinq minutes de crépuscule de part et
    /// d'autre du lever et du coucher.
    pub fn nuit(&mut self, f: &dyn Fuseaux, date: Date, h: Option<&Horloge>) -> f64 {
        let ms = date.0;
        if let Some(jour) = h.filter(|h| h.solaire).and_then(|h| jour_proche(ms, h)) {
            match jour.polaire {
                1 => return 0.,
                -1 => return 1.,
                _ => {}
            }
            if let Some((lever, coucher)) = jour.bornes() {
                const CREPUSCULE: f64 = 25. * 60000.;
                return 1.
                    - lisse(lever - CREPUSCULE, lever + CREPUSCULE, ms)
                        * (1. - lisse(coucher - CREPUSCULE, coucher + CREPUSCULE, ms));
            }
        }
        let minute = (ms / 60000.).floor();
        let valeur = self.lire(f, date, h.and_then(|h| h.fuseau.as_deref()), minute);
        let heure = (valeur + (ms - minute * 60000.) / 60000.) / 60.;
        // Lever conventionnel à 6 h, coucher à 18 h.
        1. - lisse(5.5, 6.5, heure) * (1. - lisse(17.5, 18.5, heure))
    }
}
/// Saison météorologique, inversée au sud de l'équateur.
pub fn saison_reelle(f: &dyn Fuseaux, date: Date, latitude: f64, fuseau: Option<&str>) -> Saison {
    let mois = heure_civile(f, date, fuseau).mois;
    let sud = if latitude < 0. { 6 } else { 0 };
    match (mois + sud) % 12 / 3 {
        0 => Saison::Hiver,
        1 => Saison::Printemps,
        2 => Saison::Ete,
        _ => Saison::Automne,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn calendrier_aller_retour() {
        for j in (-800_000i64..800_000).step_by(97) {
            let ms = j as f64 * JOUR;
            let (an, mois, jour) = calendrier(ms);
            if !(0..=99).contains(&an) {
                assert_eq!(utc(an, mois, jour), ms, "{an} {mois} {jour}");
            }
        }
        assert_eq!(calendrier(951_782_400_000.), (2000, 1, 29));
        assert_eq!(utc(26, 0, 1), utc(1926, 0, 1));
        assert!(utc(300_000, 0, 1).is_nan());
    }
    #[test]
    fn dates_bornees() {
        assert_eq!(Date::depuis_ms(-1.7).map(Date::ms), Some(-1.));
        assert!(Date::depuis_ms(8.64e15 + 1.).is_none());
        assert!(Date::depuis_ms(f64::NAN).is_none());
    }
}
