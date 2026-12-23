//! Stations-service : une tous les 1 800 à 3 600 m, la première avant 2 500 m.
use super::PAS;
use super::troncon::{Alea, PointLocal, SautLocal, Troncon};
use crate::circuit::{max, min};

pub const LONG_STATION: f64 = 208.;
/// Distance gardée entre une station et le saut du tronçon.
pub const MARGE_SAUT_STATION: f64 = 140.;
const CIBLE_STATION: f64 = 2400.;
const PREMIERE_MAX: f64 = 2500.;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Station {
    pub debut_abs: f64,
    pub fin_abs: f64,
    pub garage0: f64,
    pub garage1: f64,
    pub vitesse: f64,
    /// −1 à gauche, 1 à droite.
    pub cote: f64,
    pub troncon: u32,
}
/// Station la plus proche encore devant l'abscisse absolue donnée.
pub fn station_active(s_absolu: f64, liste: &[Station]) -> Option<Station> {
    liste.iter().find(|st| st.fin_abs > s_absolu).copied()
}

/// Stations depuis l'origine, allongées tronçon par tronçon : chacune ne dépend que de la précédente.
#[derive(Default)]
pub(super) struct Liste {
    pub liste: Vec<Station>,
    pub s_debut: f64,
    pub k: u32,
}
impl Liste {
    /// Examine le tronçon de rang `k`, qui commence à `s_debut`.
    pub fn allonger(&mut self, t: &Troncon, graine: u32) {
        let (s_debut, k, l) = (self.s_debut, self.k, t.profil.longueur);
        let derniere = self.liste.last();
        // L'échéance rend la pose obligatoire dans le tronçon courant.
        let (cible, mini, echeance) = match derniere.map(|d| d.debut_abs) {
            Some(d) => (d + CIBLE_STATION, d + 1800., d + 3600.),
            None => (1500., 400., PREMIERE_MAX),
        };
        let bas = max(s_debut, mini);
        let haut = min(s_debut + l, max(echeance, s_debut + LONG_STATION));
        if haut - bas >= LONG_STATION {
            let mut r = Alea::nouveau(graine, 3266489917., k, 374761393., 29.);
            let bande = [bas - s_debut, haut - s_debut];
            let urgence = s_debut + l >= echeance;
            if let Some(debut) = meilleur_creneau(t, bande, cible - s_debut, urgence) {
                self.liste.push(Station {
                    debut_abs: s_debut + debut,
                    fin_abs: s_debut + debut + LONG_STATION,
                    garage0: s_debut + debut + 74.,
                    garage1: s_debut + debut + 126.,
                    vitesse: 11.,
                    cote: if r.tirer() < 0.5 { -1. } else { 1. },
                    troncon: k,
                });
            }
        }
        self.s_debut = s_debut + l;
        self.k = k + 1;
    }
}

struct Creneau {
    debut: f64,
    courbe: f64,
    pente: f64,
    cout: f64,
}
/// Début du créneau le moins cher dans la bande, en abscisses du tronçon. Hors urgence, il doit être droit et plat.
fn meilleur_creneau(t: &Troncon, [bas, haut]: [f64; 2], cible: f64, urgence: bool) -> Option<f64> {
    let ecarts = |f: fn(&PointLocal) -> f64| -> Vec<f64> {
        (t.points.windows(2))
            .map(|p| (f(&p[1]) - f(&p[0])).abs() / PAS)
            .collect()
    };
    let (courbes, pentes) = (ecarts(|p| p.cap), ecarts(|p| p.y));
    let gene = |z: SautLocal, debut: f64, fin: f64| {
        fin > z.debut - MARGE_SAUT_STATION && debut < z.fin + MARGE_SAUT_STATION
    };
    const BESOIN: usize = (LONG_STATION / PAS) as usize;
    let mut creneaux = Vec::new();
    let mut suite = 0;
    for i in 0..courbes.len() {
        if courbes[i] > 1. / 15. || pentes[i] > 0.30 {
            suite = 0;
            continue;
        }
        suite += 1;
        if suite < BESOIN {
            continue;
        }
        let premier = i + 1 - BESOIN;
        let debut = t.points[premier].s;
        let fin = debut + LONG_STATION;
        if debut < bas || fin > haut || t.saut.is_some_and(|z| gene(z, debut, fin)) {
            continue;
        }
        let plus_grand = |k: &[f64]| k[premier..=i].iter().fold(0., |m, &v| max(m, v));
        let (courbe, pente) = (plus_grand(&courbes), plus_grand(&pentes));
        creneaux.push(Creneau {
            debut,
            courbe,
            pente,
            cout: courbe * 100. + pente + (debut - cible).abs() / 400.,
        });
    }
    let propre = |c: &&Creneau| c.courbe <= 1. / 90. && c.pente <= 0.055;
    // À coût égal, le premier l'emporte.
    let moins_cher = |a: &Creneau, b: &Creneau| a.cout.total_cmp(&b.cout);
    let choisi = (creneaux.iter().filter(propre))
        .min_by(|a, b| moins_cher(a, b))
        .or_else(|| {
            creneaux
                .iter()
                .filter(|_| urgence)
                .min_by(|a, b| moins_cher(a, b))
        });
    choisi.map(|c| c.debut)
}
