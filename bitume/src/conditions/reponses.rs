//! Réponses des services de localisation et de météo, décodées par l'hôte, et
//! leur lecture prudente.
use super::TypeMeteo;
use super::horloge::Fuseaux;
use crate::meteo::math::{arrondir, borner, cos, exp, max, sin};
use crate::meteo::{Meteo, Phase};
use std::f64::consts::PI;

/// Coordonnée reçue sous forme de nombre ou de texte.
#[derive(Clone, Debug, Default, PartialEq)]
pub enum Coordonnee {
    #[default]
    Absente,
    Nombre(f64),
    Texte(String),
}
/// Réponse du service de localisation. Un champ qui n'est pas un texte est
/// absent.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Localisation {
    pub latitude: Coordonnee,
    pub longitude: Coordonnee,
    pub timezone: Option<String>,
    pub fuseau: Option<String>,
    pub city: Option<String>,
    pub country: Option<String>,
}
/// Bloc `current` du service météo ; les champs absents sont `None`.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Actuel {
    /// Heure du relevé, en secondes.
    pub time: Option<f64>,
    pub interval: Option<f64>,
    pub weather_code: Option<f64>,
    pub cloud_cover: Option<f64>,
    pub precipitation: Option<f64>,
    pub wind_speed_10m: Option<f64>,
    pub wind_direction_10m: Option<f64>,
    pub temperature_2m: Option<f64>,
}
/// Bloc `daily` : instants en secondes.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Quotidien {
    pub sunrise: Vec<f64>,
    pub sunset: Vec<f64>,
}
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Prevision {
    pub current: Actuel,
    pub daily: Option<Quotidien>,
}

/// Lieu arrondi au dixième de degré : l'IP ne donne qu'une zone.
#[derive(Clone, Debug, PartialEq)]
pub(super) struct Lieu {
    pub latitude: f64,
    pub longitude: f64,
    pub fuseau: Option<String>,
    pub nom: Option<String>,
}
/// Espaces ignorés par `trim` et `Number`.
fn blanc(c: char) -> bool {
    matches!(c, '\t'..='\r' | ' ' | '\u{a0}' | '\u{1680}' | '\u{2000}'..='\u{200a}'
        | '\u{2028}' | '\u{2029}' | '\u{202f}' | '\u{205f}' | '\u{3000}' | '\u{feff}')
}
/// `Number(texte)` pour un texte non vide ; l'infini est refusé plus loin.
fn nombre(texte: &str) -> Option<f64> {
    let base = |prefixes: [&str; 2], base: u32| {
        let chiffres = prefixes.iter().find_map(|p| texte.strip_prefix(p))?;
        let valeur = chiffres.chars().try_fold(0., |n, c| {
            Some(n * f64::from(base) + f64::from(c.to_digit(base)?))
        });
        valeur.filter(|_| !chiffres.is_empty())
    };
    let decimal = |c: char| c.is_ascii_digit() || matches!(c, '.' | 'e' | 'E' | '+' | '-');
    if texte.chars().all(decimal) {
        return texte.parse().ok();
    }
    base(["0x", "0X"], 16)
        .or_else(|| base(["0o", "0O"], 8))
        .or_else(|| base(["0b", "0B"], 2))
}
fn coordonnee(c: &Coordonnee, limite: f64) -> Option<f64> {
    let valeur = match c {
        Coordonnee::Absente => None,
        Coordonnee::Nombre(x) => Some(*x),
        Coordonnee::Texte(t) => nombre(t.trim_matches(blanc)),
    };
    // Un NaN échoue aussi à la comparaison.
    let valeur = valeur.filter(|x| x.abs() <= limite)?;
    Some(arrondir(valeur * 10.) / 10.)
}
/// Texte affichable : sans caractères de contrôle, coupé à 80 unités UTF-16.
fn propre(texte: Option<&String>) -> Option<String> {
    let mut sortie = String::new();
    let mut unites = 0;
    let visibles = texte?
        .chars()
        .filter(|c| !matches!(c, '\0'..='\x1f' | '\x7f'));
    for c in visibles {
        if unites + c.len_utf16() > 80 {
            // L'original coupe la paire en deux ; sa moitié s'affiche ainsi.
            if unites < 80 {
                sortie.push('\u{fffd}');
            }
            break;
        }
        unites += c.len_utf16();
        sortie.push(c);
    }
    Some(sortie).filter(|s| !s.is_empty())
}
pub(super) fn localiser(f: &dyn Fuseaux, d: &Localisation) -> Option<Lieu> {
    let latitude = coordonnee(&d.latitude, 90.)?;
    let longitude = coordonnee(&d.longitude, 180.)?;
    let present = |z: &&String| !z.is_empty();
    let fuseau = d.timezone.as_ref().filter(present).or(d.fuseau.as_ref());
    let noms: Vec<_> = [&d.city, &d.country]
        .into_iter()
        .filter_map(|n| propre(n.as_ref()))
        .collect();
    Some(Lieu {
        latitude,
        longitude,
        fuseau: fuseau
            .filter(|z| !z.is_empty() && z.encode_utf16().count() <= 80 && f.connu(z))
            .cloned(),
        nom: (!noms.is_empty()).then(|| noms.join(", ")),
    })
}

/// Temps observé, traduit pour la course.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Traduction {
    pub meteo: TypeMeteo,
    pub code: f64,
    pub libelle: &'static str,
    pub neige: bool,
    pub reelle: Meteo,
}
/// `None` pour un code de l'OMM absent ou inconnu.
pub fn meteo_wmo(a: &Actuel) -> Option<Traduction> {
    let fini = |x: Option<f64>| x.filter(|v| v.is_finite());
    let recu = a
        .weather_code
        .filter(|c| (0. ..=99.).contains(c) && c.fract() == 0.)?;
    let code = recu as u8;
    if !matches!(code, 0..=3 | 45 | 48 | 51 | 53 | 55..=57 | 61 | 63 | 65..=67
        | 71 | 73 | 75 | 77 | 80..=82 | 85 | 86 | 95..=97 | 99)
    {
        return None;
    }
    let orage = code >= 95;
    let neige = matches!(code, 71 | 73 | 75 | 77 | 85 | 86);
    let (humide, couvert) = (code >= 51, code >= 2);
    let nuage = match fini(a.cloud_cover) {
        Some(c) => borner(c / 100., 0., 1.),
        None => match code {
            95.. => 1.,
            45.. => 0.9,
            3 => 1.,
            2 => 0.5,
            1 => 0.2,
            0 => 0.08,
            _ => 0.5,
        },
    };
    let intervalle = fini(a.interval).filter(|i| *i > 0.).unwrap_or(900.);
    let pluie = match fini(a.precipitation) {
        _ if !humide => 0.,
        Some(p) => {
            let mm = max(0., p) * 3600. / intervalle;
            borner(1. - exp(-mm / 2.2), 0.08, 1.)
        }
        None if orage => 1.,
        None => 0.55,
    };
    let vitesse = fini(a.wind_speed_10m).map_or(0., |v| borner(v, 0., 100.));
    let direction = fini(a.wind_direction_10m).map_or(0., |d| d * PI / 180.);
    let libelle = match code {
        95.. => "Orage",
        _ if neige => "Neige",
        60.. => "Pluie",
        51.. => "Bruine",
        45.. => "Brouillard",
        3.. => "Couvert",
        2 => "Nuages épars",
        1 => "Éclaircies",
        0 => "Soleil",
    };
    let phase = if orage {
        Phase::Orage
    } else if humide {
        Phase::Pluie
    } else if couvert {
        Phase::Couvre
    } else {
        Phase::Clair
    };
    Some(Traduction {
        meteo: if humide {
            TypeMeteo::Pluie
        } else {
            TypeMeteo::Soleil
        },
        code: recu,
        libelle,
        neige,
        reelle: Meteo {
            reel: true,
            fixe: true,
            neige,
            phase,
            pluie,
            nuage,
            mouille: if humide { max(0.2, pluie * 0.75) } else { 0. },
            prochain_eclair: if orage { 1.2 } else { 0. },
            // La direction est une provenance ; x va vers l'est, z au nord.
            vent_x: -sin(direction) * vitesse,
            vent_z: -cos(direction) * vitesse,
            ..Meteo::default()
        },
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn nombres_en_texte() {
        assert_eq!(nombre("-33.9"), Some(-33.9));
        assert_eq!(nombre("+.5e1"), Some(5.));
        assert_eq!(nombre("0x1F"), Some(31.));
        for faux in ["inf", "NaN", "1_0", "0x", "-0x1", "12,5", ".", "1e"] {
            assert_eq!(nombre(faux), None, "{faux}");
        }
    }
    #[test]
    fn textes_affichables() {
        let court = |s: &str| propre(Some(&s.to_owned()));
        assert_eq!(court("a\n\u{7f}b").as_deref(), Some("ab"));
        assert_eq!(court("\t"), None);
        let coupe = court(&("x".repeat(79) + "🏁")).unwrap();
        assert!(coupe.ends_with("x\u{fffd}"));
    }
}
