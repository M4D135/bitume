//! Lecture des messages JSON avec les règles de JavaScript.
use ferro::recettes::json::{Objet, Texte, Valeur, nombre_en_texte};

/// L'original lève ici une exception JavaScript.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Exception;
impl std::fmt::Display for Exception {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("message de salon illisible")
    }
}
impl std::error::Error for Exception {}

pub const ENTIER_SUR: f64 = 9_007_199_254_740_991.;

/// `Number.isInteger`
pub fn entier(v: &Valeur) -> Option<f64> {
    v.nombre().filter(|x| x.is_finite() && x.fract() == 0.)
}
/// `Number.isSafeInteger`, entre deux bornes.
pub fn entier_entre(v: &Valeur, min: f64, max: f64) -> Option<f64> {
    entier(v).filter(|x| x.abs() <= ENTIER_SUR && (min..=max).contains(x))
}
pub fn fini(v: &Valeur) -> Option<f64> {
    v.nombre().filter(|x| x.is_finite())
}
/// Rang d'un tableau : un entier négatif n'en désigne aucun.
pub fn rang(v: &Valeur) -> Option<usize> {
    entier_entre(v, 0., f64::from(u32::MAX)).map(|x| x as usize)
}
pub fn vaut(v: &Valeur, texte: &str) -> bool {
    v.texte().is_some_and(|t| t.vaut(texte))
}
/// Rang du texte dans une liste, sans conversion.
pub fn parmi(v: &Valeur, liste: &[&str]) -> Option<usize> {
    liste.iter().position(|t| vaut(v, t))
}
pub fn vrai(v: &Valeur) -> bool {
    match v {
        Valeur::Indefini | Valeur::Nul => false,
        Valeur::Booleen(b) => *b,
        Valeur::Nombre(x) => *x != 0. && !x.is_nan(),
        Valeur::Texte(t) => !t.est_vide(),
        Valeur::Liste(_) | Valeur::Objet(_) => true,
    }
}
/// `===`, où deux objets distincts ne sont jamais égaux.
pub fn identiques(a: &Valeur, b: &Valeur) -> bool {
    match (a, b) {
        (Valeur::Indefini, Valeur::Indefini) | (Valeur::Nul, Valeur::Nul) => true,
        (Valeur::Booleen(a), Valeur::Booleen(b)) => a == b,
        (Valeur::Nombre(a), Valeur::Nombre(b)) => a == b,
        (Valeur::Texte(a), Valeur::Texte(b)) => a == b,
        _ => false,
    }
}
/// `Number(texte)`
fn lire_nombre(t: &Texte) -> f64 {
    let t = t.rogner().to_string();
    let base = |prefixes: [&str; 2], base: u32| {
        let chiffres = prefixes.iter().find_map(|p| t.strip_prefix(p))?;
        let valide = !chiffres.is_empty() && chiffres.chars().all(|c| c.is_digit(base));
        Some(if valide {
            entier_en_base(chiffres, base)
        } else {
            f64::NAN
        })
    };
    if t.is_empty() {
        return 0.;
    }
    if let Some(x) = base(["0x", "0X"], 16)
        .or_else(|| base(["0o", "0O"], 8))
        .or_else(|| base(["0b", "0B"], 2))
    {
        return x;
    }
    match t.trim_start_matches(['+', '-']) {
        "Infinity" if t.len() <= 9 => t.replace("Infinity", "inf").parse().unwrap_or(f64::NAN),
        // Rust accepte aussi « inf » et « nan ».
        _ if t
            .bytes()
            .all(|c| c.is_ascii_digit() || b"+-.eE".contains(&c)) =>
        {
            t.parse().unwrap_or(f64::NAN)
        }
        _ => f64::NAN,
    }
}
/// Arrondi au pair le plus proche, une seule fois, même au-delà de 53 bits.
fn entier_en_base(chiffres: &str, base: u32) -> f64 {
    let (mut haut, mut exposant, mut reste) = (0_u64, 0_i32, false);
    let largeur = base.trailing_zeros();
    for c in chiffres.chars() {
        let chiffre = u64::from(c.to_digit(base).unwrap_or(0));
        for i in (0..largeur).rev() {
            let bit = chiffre >> i & 1;
            if haut >> 62 == 0 {
                haut = haut << 1 | bit;
            } else {
                exposant = exposant.saturating_add(1);
                reste |= bit != 0;
            }
        }
    }
    (haut | u64::from(reste)) as f64 * 2_f64.powi(exposant)
}
/// `Number(valeur)`
pub fn en_nombre(v: &Valeur) -> Result<f64, Exception> {
    Ok(match v {
        Valeur::Indefini => f64::NAN,
        Valeur::Nul => 0.,
        Valeur::Booleen(b) => f64::from(*b),
        Valeur::Nombre(x) => *x,
        Valeur::Texte(t) => lire_nombre(t),
        Valeur::Liste(_) | Valeur::Objet(_) => lire_nombre(&en_texte(v)?),
    })
}
/// `String(valeur)`
pub fn en_texte(v: &Valeur) -> Result<Texte, Exception> {
    v.en_texte().map_err(|_| Exception)
}
/// `valeur + nombre`, qui colle les textes au lieu d'additionner, puis reconvertit.
pub fn ajouter(v: &Valeur, x: f64) -> Result<f64, Exception> {
    match v {
        Valeur::Texte(_) | Valeur::Liste(_) | Valeur::Objet(_) => {
            Ok(lire_nombre(&(en_texte(v)? + nombre_en_texte(x).as_str())))
        }
        _ => Ok(en_nombre(v)? + x),
    }
}
/// `texte.slice(0, n)`, en unités UTF-16.
pub fn couper(t: &Texte, n: usize) -> Texte {
    let u = t.unites();
    Texte::depuis_unites(u[..n.min(u.len())].to_vec())
}
/// `texte.toUpperCase()`
pub fn en_majuscules(t: &Texte) -> Texte {
    let mut u = Vec::with_capacity(t.unites().len());
    for c in char::decode_utf16(t.unites().iter().copied()) {
        match c {
            Ok(c) => u.extend(c.to_uppercase().collect::<String>().encode_utf16()),
            Err(isole) => u.push(isole.unpaired_surrogate()),
        }
    }
    Texte::depuis_unites(u)
}

enum Copie<'a> {
    Valeur(&'a Valeur),
    Liste(usize),
    Objet(&'a [(Texte, Valeur)]),
}
/// Copie sans récursion : un message peut imbriquer des dizaines de milliers de listes.
pub fn copier(v: &Valeur) -> Valeur {
    let (mut taches, mut faites) = (vec![Copie::Valeur(v)], Vec::new());
    while let Some(tache) = taches.pop() {
        match tache {
            Copie::Valeur(v) => match v {
                Valeur::Liste(l) => {
                    taches.push(Copie::Liste(l.len()));
                    taches.extend(l.iter().rev().map(Copie::Valeur));
                }
                Valeur::Objet(o) => {
                    taches.push(Copie::Objet(o.paires()));
                    taches.extend(o.paires().iter().rev().map(|(_, v)| Copie::Valeur(v)));
                }
                Valeur::Indefini => faites.push(Valeur::Indefini),
                Valeur::Nul => faites.push(Valeur::Nul),
                Valeur::Booleen(b) => faites.push(Valeur::Booleen(*b)),
                Valeur::Nombre(x) => faites.push(Valeur::Nombre(*x)),
                Valeur::Texte(t) => faites.push(Valeur::Texte(t.clone())),
            },
            Copie::Liste(n) => {
                let l = faites.split_off(faites.len().saturating_sub(n));
                faites.push(l.into());
            }
            Copie::Objet(paires) => {
                let valeurs = faites.split_off(faites.len().saturating_sub(paires.len()));
                let cles = paires.iter().map(|(k, _)| k.clone());
                faites.push(Valeur::Objet(Objet::depuis_paires(
                    cles.zip(valeurs).collect(),
                )));
            }
        }
    }
    faites.pop().unwrap_or_default()
}
fn paires(v: &Valeur) -> impl Iterator<Item = (Texte, Valeur)> {
    let paires = match v {
        Valeur::Objet(o) => o.paires(),
        _ => &[],
    };
    paires.iter().map(|(k, v)| (k.clone(), copier(v)))
}
/// `{ ...base, …ajouts }` : une clé déjà présente garde sa place.
pub fn completer(base: &Valeur, ajouts: Vec<(&str, Valeur)>) -> Valeur {
    let ajouts = ajouts.into_iter().map(|(k, v)| (k.into(), v));
    Valeur::Objet(Objet::depuis_paires(paires(base).chain(ajouts).collect()))
}
/// `{ t: genre, ...suite }`
pub fn message(genre: &str, suite: &Valeur) -> Valeur {
    let genre = std::iter::once(("t".into(), genre.into()));
    Valeur::Objet(Objet::depuis_paires(genre.chain(paires(suite)).collect()))
}
pub fn liste<T: Into<Valeur>>(v: impl IntoIterator<Item = T>) -> Valeur {
    v.into_iter()
        .map(Into::into)
        .collect::<Vec<Valeur>>()
        .into()
}

#[cfg(test)]
mod tests {
    use super::*;
    use ferro::recettes::json::{ecrire, lire};
    fn v(t: &str) -> Valeur {
        lire(Texte::from(t).unites()).unwrap()
    }
    #[test]
    fn nombres_de_javascript() {
        for (t, x) in [
            ("null", 0.),
            ("true", 1.),
            ("\" 12 \"", 12.),
            ("\"\"", 0.),
            ("[]", 0.),
            ("[7]", 7.),
            ("\"0x1F\"", 31.),
            ("\"0b101\"", 5.),
            ("\"-Infinity\"", f64::NEG_INFINITY),
            ("\".5e1\"", 5.),
            ("\"0x20000000000001\"", 9007199254740992.),
            ("\"0x20000000000003\"", 9007199254740996.),
        ] {
            assert_eq!(en_nombre(&v(t)), Ok(x), "{t}");
        }
        for t in [
            "{}",
            "[1,2]",
            "\"inf\"",
            "\"1_0\"",
            "\"0x\"",
            "\"--1\"",
            "\"+-Infinity\"",
        ] {
            assert!(en_nombre(&v(t)).unwrap().is_nan(), "{t}");
        }
        assert_eq!(en_nombre(&v("{\"toString\":1}")), Err(Exception));
        assert_eq!(ajouter(&v("\"1\""), 2.5), Ok(12.5));
        assert_eq!(ajouter(&v("null"), 2.5), Ok(2.5));
    }
    #[test]
    fn copie_profonde_et_ordre() {
        let t = r#"{"a":[1,{"b":null}],"c":"é"}"#;
        let c = completer(&v(t), vec![("a", 3.0.into()), ("d", true.into())]);
        assert_eq!(
            ecrire(&c, 0).unwrap().to_string(),
            r#"{"a":3,"c":"é","d":true}"#
        );
        assert_eq!(ecrire(&copier(&v(t)), 0).unwrap().to_string(), t);
        let n = 60_000;
        let t = "[".repeat(n) + &"]".repeat(n);
        assert_eq!(ecrire(&copier(&v(&t)), 0).unwrap().to_string(), t);
    }
}
