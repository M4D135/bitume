//! Cartes de cellules en coordonnées du monde : gomme déposée et tapis de grêle.
use std::collections::{HashMap, VecDeque};

/// Côté d'une cellule de gomme (m) : la ligne roulée a 2 à 3 m de large.
pub const GOMME_CELLULE: f64 = 3.;
/// Côté d'une cellule du tapis de grêle (m).
pub const GRELE_CELLULE: f64 = 6.;
/// Au-delà, les premières cellules sont oubliées.
pub const MAX_CELLULES: usize = 32768;

/// Clé d'une cellule, calculée en virgule flottante comme l'original. Une
/// Map ne distingue ni les deux zéros ni deux NaN.
fn cle(cx: f64, cz: f64) -> u64 {
    let k = cx * 8388608. + cz;
    if k.is_nan() { f64::NAN } else { k + 0. }.to_bits()
}
/// Moyenne bilinéaire des quatre cellules voisines, pondérée par celles qui
/// existent.
fn moyenne(x: f64, z: f64, cote: f64, lire: impl Fn(f64, f64) -> Option<f64>) -> Option<f64> {
    let (fx, fz) = (x / cote, z / cote);
    let (cx, cz) = (fx.floor(), fz.floor());
    let (u, v) = (fx - cx, fz - cz);
    let (mut total, mut poids) = (0., 0.);
    for dz in [0., 1.] {
        for dx in [0., 1.] {
            let w = (if dx != 0. { u } else { 1. - u }) * (if dz != 0. { v } else { 1. - v });
            if w == 0. {
                continue;
            }
            if let Some(epaisseur) = lire(cx + dx, cz + dz) {
                total += w * epaisseur;
                poids += w;
            }
        }
    }
    // Un poids NaN vaut absence, comme le test d'origine.
    (poids > 0.).then(|| total / poids)
}

/// Gomme déposée sur un circuit, dans l'ordre de naissance des cellules.
#[derive(Clone, Debug, Default)]
pub struct Gomme {
    cellules: HashMap<u64, f64>,
    file: VecDeque<u64>,
}
impl Gomme {
    pub fn len(&self) -> usize {
        self.cellules.len()
    }
    pub fn is_empty(&self) -> bool {
        self.cellules.is_empty()
    }
    /// Clé et gomme de chaque cellule, de la plus ancienne à la plus récente.
    pub fn iter(&self) -> impl Iterator<Item = (f64, f64)> {
        self.file
            .iter()
            .filter_map(|k| Some((f64::from_bits(*k), *self.cellules.get(k)?)))
    }
    pub(super) fn deposer(&mut self, x: f64, z: f64, quantite: f64, plafond: f64) -> f64 {
        let k = cle((x / GOMME_CELLULE).floor(), (z / GOMME_CELLULE).floor());
        if !self.cellules.contains_key(&k) {
            if self.cellules.len() >= MAX_CELLULES
                && let Some(ancienne) = self.file.pop_front()
            {
                self.cellules.remove(&ancienne);
            }
            self.file.push_back(k);
        }
        let gomme = self.cellules.entry(k).or_insert(0.);
        *gomme = plafond.min(*gomme + quantite);
        *gomme
    }
    pub(super) fn moyenne(&self, x: f64, z: f64) -> Option<f64> {
        moyenne(x, z, GOMME_CELLULE, |cx, cz| {
            self.cellules.get(&cle(cx, cz)).copied()
        })
    }
}

/// Épaisseurs du tapis de grêle, tenues à jour par la séance.
#[derive(Clone, Debug, Default)]
pub struct Tapis {
    cellules: HashMap<u64, f64>,
}
impl Tapis {
    /// Fixe l'épaisseur de la cellule d'indices entiers (cx, cz).
    pub fn poser(&mut self, cx: f64, cz: f64, epaisseur: f64) {
        self.cellules.insert(cle(cx, cz), epaisseur);
    }
    pub fn retirer(&mut self, cx: f64, cz: f64) {
        self.cellules.remove(&cle(cx, cz));
    }
    pub(super) fn moyenne(&self, x: f64, z: f64) -> Option<f64> {
        const C: f64 = GRELE_CELLULE;
        // Aller-retour par le centre de la cellule, comme `grele.cle`.
        let indice = |c: f64| ((c + 0.5) * C / C).floor();
        moyenne(x, z, C, |cx, cz| {
            self.cellules.get(&cle(indice(cx), indice(cz))).copied()
        })
    }
}
