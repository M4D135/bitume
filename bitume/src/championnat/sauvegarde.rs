//! Format de la coupe enregistrée, sous la clé des préférences du client Mac.
//!
//! L'hôte convertit la property list depuis et vers `Valeur`, et garde le stockage. Le type de
//! chaque nombre fait partie du format : entier, réel ou booléen.
use super::{Championnat, Manche, attribuer, titre};
use std::collections::BTreeMap;

/// Clé des préférences qui porte la coupe.
pub const CLE: &str = "bitume.championnat.v1";

#[derive(Clone, PartialEq, Debug)]
pub enum Valeur {
    Booleen(bool),
    Entier(i64),
    Reel(f64),
    Texte(String),
    Liste(Vec<Valeur>),
    Dictionnaire(BTreeMap<String, Valeur>),
    /// Date, données, ou texte impossible à écrire en UTF-8. Toujours refusé.
    Autre,
}
impl Valeur {
    fn champ(&self, cle: &str) -> Option<&Self> {
        match self {
            Self::Dictionnaire(d) => d.get(cle),
            _ => None,
        }
    }
    /// Valeur numérique. L'original accepte un booléen ou un réel à la place d'un entier.
    fn nombre(&self) -> Option<f64> {
        match *self {
            Self::Booleen(b) => Some(f64::from(u8::from(b))),
            Self::Entier(n) => Some(n as f64),
            Self::Reel(x) => Some(x),
            _ => None,
        }
    }
    fn entier(&self, cle: &str, min: i32, max: i32) -> Option<i32> {
        let x = self.champ(cle)?.nombre()?;
        let entier = x as i32;
        (x >= f64::from(min) && x <= f64::from(max) && x == f64::from(entier)).then_some(entier)
    }
    fn duree(&self, cle: &str) -> Option<f64> {
        self.champ(cle)?
            .nombre()
            .filter(|x| x.is_finite() && *x >= 0. && *x < 1e12)
    }
    fn liste(&self, cle: &str) -> Option<&[Self]> {
        match self.champ(cle)? {
            Self::Liste(l) => Some(l),
            _ => None,
        }
    }
    /// Le texte passe par une chaîne C, qui s'arrête au premier caractère nul.
    fn texte(&self, cle: &str) -> Option<(&str, bool)> {
        match self.champ(cle)? {
            Self::Texte(t) => Some((t.split('\0').next().unwrap_or(""), t.is_empty())),
            _ => None,
        }
    }
}
fn dictionnaire<const N: usize>(champs: [(&str, Valeur); N]) -> Valeur {
    Valeur::Dictionnaire(champs.map(|(cle, v)| (cle.to_owned(), v)).into())
}
fn entier(n: i32) -> Valeur {
    Valeur::Entier(i64::from(n))
}

impl Championnat {
    pub fn donnees(&self) -> Valeur {
        let lignes = |m: &Manche| {
            let courue = if m.tours != 0 { &m.resultats[..] } else { &[] };
            courue
                .iter()
                .map(|r| {
                    dictionnaire([
                        ("id", entier(r.id as i32)),
                        ("abandon", Valeur::Booleen(r.abandon)),
                        ("meilleurTour", Valeur::Reel(r.meilleur_tour)),
                        ("temps", Valeur::Reel(r.temps)),
                    ])
                })
                .collect()
        };
        let manches = self.calendrier.iter().map(|m| {
            let circuit = m.circuit.map_or(-1, |i| i as i32);
            dictionnaire([
                ("circuitId", Valeur::Texte(m.circuit_id.clone())),
                ("circuitIndex", entier(circuit)),
                ("tours", entier(m.tours)),
                ("pluie", Valeur::Booleen(m.pluie)),
                ("resultats", Valeur::Liste(lignes(m))),
            ])
        });
        dictionnaire([
            ("version", entier(1)),
            ("saisonId", Valeur::Texte(self.formule.clone())),
            ("indexManche", entier(self.prochaine as i32)),
            ("termine", Valeur::Booleen(self.termine())),
            ("manches", Valeur::Liste(manches.collect())),
        ])
    }
    /// Reprend une coupe enregistrée. Un état refusé ne change rien.
    pub fn restaurer<S: AsRef<str>>(&mut self, objet: &Valeur, circuits: &[S]) -> bool {
        let lu = Self::lire(objet, circuits);
        let accepte = lu.is_some();
        if let Some(lu) = lu {
            *self = lu;
        }
        accepte
    }
    fn lire<S: AsRef<str>>(objet: &Valeur, circuits: &[S]) -> Option<Self> {
        objet.entier("version", 1, 1)?;
        let manches = objet.liste("manches")?;
        let (code, _) = objet.texte("saisonId")?;
        titre(code)?;
        if manches.is_empty() || manches.len() > 64 {
            return None;
        }
        let prochaine = objet.entier("indexManche", 0, manches.len() as i32)? as usize;
        if (objet.entier("termine", 0, 1)? != 0) != (prochaine == manches.len()) {
            return None;
        }
        let mut lu = Self {
            formule: code.to_owned(),
            prochaine,
            ..Self::default()
        };
        for (n, d) in manches.iter().enumerate() {
            let pluie = d.entier("pluie", 0, 1)? != 0;
            d.entier("circuitIndex", -1, 100_000)?;
            let tours = d.entier("tours", 0, 5)?;
            let (cle, vide) = d.texte("circuitId")?;
            if vide {
                return None;
            }
            let mut m = Manche {
                circuit_id: cle.to_owned(),
                circuit: rattacher(circuits, cle),
                pluie,
                tours,
                ..Manche::default()
            };
            let lignes = d.liste("resultats")?;
            if n < prochaine {
                if lignes.len() != 12 || !matches!(tours, 1 | 3 | 5) {
                    return None;
                }
                let mut vus = [false; 12];
                for (r, l) in m.resultats.iter_mut().zip(lignes) {
                    r.id = l.entier("id", 0, 11)? as usize;
                    r.abandon = l.entier("abandon", 0, 1)? != 0;
                    r.temps = l.duree("temps")?;
                    r.meilleur_tour = l.duree("meilleurTour")?;
                    if std::mem::replace(&mut vus[r.id], true) {
                        return None;
                    }
                }
                attribuer(&mut m);
            } else {
                if !lignes.is_empty() || tours != 0 {
                    return None;
                }
                // Une piste supprimée ne retire aucun point déjà acquis.
                let Some(id) = m.circuit.and_then(|i| circuits.get(i)) else {
                    continue;
                };
                m.circuit_id = id.as_ref().to_owned();
            }
            lu.calendrier.push(m);
        }
        lu.active().then_some(lu)
    }
    /// Enregistre la coupe par `ecrire`, qui rend faux quand les préférences refusent.
    pub fn sauver(&mut self, ecrire: impl FnOnce(&str, &Valeur) -> bool) -> bool {
        if !self.active() {
            return false;
        }
        self.stockage_ok = ecrire(CLE, &self.donnees());
        self.stockage_ok
    }
}

/// Circuit d'une ancienne sauvegarde, y compris les tronçons réunis depuis.
fn rattacher<S: AsRef<str>>(circuits: &[S], id: &str) -> Option<usize> {
    let actuel = |id: &str| match id {
        "val-brule" | "cap-sequoia" => Some("forets-du-pacifique"),
        "brume-de-jade" | "corail" => Some("karst-et-lagon"),
        "fjord" | "lande-noire" => Some("nord-atlantique"),
        _ => None,
    };
    super::chercher(circuits, id).or_else(|| super::chercher(circuits, actuel(id)?))
}
