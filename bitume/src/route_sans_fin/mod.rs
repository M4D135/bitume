//! Route sans fin, traduite de `src/route-sans-fin*.js` et de `natif/macos/route/`.
//!
//! [`Route`] tire les tronçons d'une graine, [`fenetre`] en assemble un circuit glissant, [`seance`] le fait suivre aux
//! joueurs du client web, [`pont`] prépare les fenêtres du client natif sur un fil de fond et [`physique`] tient ce que
//! la conduite native garde d'une fenêtre à l'autre. Un tronçon ne dépend que de sa graine et de son rang.
pub(crate) mod calcul;
pub mod client;
pub mod fenetre;
pub mod physique;
pub mod pont;
pub mod seance;
mod stations;
#[cfg(test)]
mod tests;
mod troncon;

use crate::circuit::{Maths, Parcours, PointTrace, Saut, Source, arrondi, min};
pub use stations::{LONG_STATION, MARGE_SAUT_STATION, Station, station_active};
use std::{collections::HashMap, sync::Arc};
pub use troncon::{Deplacement, PointLocal, Profil, Regle, SautLocal, Troncon};

pub const PAS: f64 = 2.;
/// Distance entre deux portiques chronométrés (m).
pub const PAS_CHECKPOINT: f64 = 1500.;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Biome {
    Plage,
    Plaine,
    PetiteMontagne,
    GrandeMontagne,
}
/// Ordre imposé des paysages.
pub const CYCLE: [Biome; 6] = [
    Biome::Plage,
    Biome::Plaine,
    Biome::PetiteMontagne,
    Biome::GrandeMontagne,
    Biome::PetiteMontagne,
    Biome::Plaine,
];
impl Biome {
    pub const fn pour(k: u32) -> Self {
        CYCLE[(k % 6) as usize]
    }
    pub const fn id(self) -> &'static str {
        match self {
            Self::Plage => "plage",
            Self::Plaine => "plaine",
            Self::PetiteMontagne => "petite-montagne",
            Self::GrandeMontagne => "grande-montagne",
        }
    }
    pub const fn libelle(self) -> &'static str {
        match self {
            Self::Plage => "Plage",
            Self::Plaine => "Plaine",
            Self::PetiteMontagne => "Petite montagne",
            Self::GrandeMontagne => "Grande montagne",
        }
    }
    pub const fn variantes(self) -> [&'static str; 3] {
        match self {
            Self::Plage => ["cote", "pacifique", "corail"],
            Self::Plaine => ["foret", "asie", "pacifique"],
            Self::PetiteMontagne => ["carpates", "ecosse", "sierra"],
            Self::GrandeMontagne => ["montagne", "andes", "islande"],
        }
    }
    pub const fn regle(self) -> Regle {
        let [amplitude, pente, courbure, virages, cap_max] = match self {
            Self::Plage => [6., 0.03, 1. / 60., 0.35, 0.45],
            Self::Plaine => [14., 0.05, 1. / 45., 0.55, 0.68],
            Self::PetiteMontagne => [22., 0.10, 1. / 34., 0.8, 0.90],
            Self::GrandeMontagne => [34., 0.18, 1. / 26., 1., 1.05],
        };
        Regle {
            amplitude,
            pente,
            courbure,
            virages,
            cap_max,
        }
    }
}

/// Position et cap de l'entrée d'un tronçon dans le monde.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Bord {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub cap: f64,
}
/// Saut d'un tracé, en rangs de ses sommets.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct SautTrace {
    pub i_debut: usize,
    pub i_sommet: usize,
    pub i_fin: usize,
    pub hauteur: f64,
}
pub struct Trace {
    pub source: Source,
    pub sauts: Vec<SautTrace>,
}
/// Sauts en abscisses du circuit tiré du tracé.
pub fn sauts_fenetre(sauts: &[SautTrace], c: &Parcours) -> Vec<Saut> {
    let s = |i: usize| c.abscisses_source.get(i).copied().unwrap_or(f64::NAN);
    let vitesse = |i: usize| {
        let rang = min(c.n as f64 - 1., arrondi(s(i) / c.pas));
        c.vitesse.get(rang as usize).copied().unwrap_or(f64::NAN)
    };
    sauts
        .iter()
        .map(|z| Saut {
            debut: s(z.i_debut),
            sommet: s(z.i_sommet),
            fin: s(z.i_fin),
            hauteur: z.hauteur,
            vitesse: vitesse(z.i_sommet),
        })
        .collect()
}

/// Tronçons gardés : une fenêtre en compte une douzaine, vingt-six au plus avec des joueurs dispersés.
const NB_TRONCONS: usize = 64;

/// Route d'une graine. Les mémoires évitent de refaire un calcul, sans effet sur son résultat.
pub struct Route {
    pub graine: u32,
    pub maths: Maths,
    /// Les thèmes du décor sont chargés : [`Route::soleil`] répond. Faux dans le client natif.
    pub decor: bool,
    troncons: HashMap<u32, Arc<Troncon>>,
    /// Entrée de chaque tronçon, depuis l'origine.
    bords: Vec<Bord>,
    stations: stations::Liste,
}
impl Route {
    pub fn nouvelle(graine: u32, maths: Maths) -> Self {
        Self {
            graine,
            maths,
            decor: false,
            troncons: HashMap::new(),
            bords: vec![Bord::default()],
            stations: stations::Liste::default(),
        }
    }
    pub fn profil(&self, k: u32) -> Profil {
        troncon::profil(k, self.graine)
    }
    pub fn troncon(&mut self, k: u32) -> Arc<Troncon> {
        if let Some(t) = self.troncons.get(&k) {
            return t.clone();
        }
        let t = Arc::new(troncon::calculer(self.maths, k, self.graine));
        if self.troncons.len() >= NB_TRONCONS {
            self.troncons.clear();
        }
        self.troncons.insert(k, t.clone());
        t
    }
    /// Somme des déplacements des tronçons précédents.
    pub fn etat_bord(&mut self, k: u32) -> Bord {
        while self.bords.len() <= k as usize {
            let j = self.bords.len() - 1;
            let d = self.troncon(j as u32).deplacement;
            let Bord { x, y, z, cap } = self.bords[j];
            let (c, s) = (self.maths.cos(cap), self.maths.sin(cap));
            self.bords.push(Bord {
                x: x + (c * d.dx - s * d.dz),
                y: y + d.dy,
                z: z + (s * d.dx + c * d.dz),
                cap: cap + d.dcap,
            });
        }
        self.bords[k as usize]
    }
    /// Sommets du tronçon `k` dans le repère du monde.
    fn sommets(&mut self, k: u32) -> Vec<PointTrace> {
        let (t, bord) = (self.troncon(k), self.etat_bord(k));
        let (c, s) = (self.maths.cos(bord.cap), self.maths.sin(bord.cap));
        let largeur = t.profil.largeur;
        let limite = largeur + t.profil.degagement;
        let poser = |q: &PointLocal| PointTrace {
            x: bord.x + c * q.x - s * q.z,
            y: bord.y + q.y,
            z: bord.z + s * q.x + c * q.z,
            largeur_g: largeur,
            largeur_d: largeur,
            devers: 0.,
            limite_g: limite,
            limite_d: limite,
        };
        t.points.iter().map(poser).collect()
    }
    /// Tracé des tronçons `k0` à `k1` exclu. Une jonction appartient au tronçon précédent.
    pub fn creer_trace(&mut self, k0: u32, k1: u32) -> Trace {
        let mut points = Vec::new();
        let mut sauts = Vec::new();
        let mut total = 0.;
        for k in k0..k1 {
            let t = self.troncon(k);
            let debut = usize::from(k > k0);
            if let Some(z) = t.saut {
                let place = |i: usize| points.len() + i - debut;
                sauts.push(SautTrace {
                    i_debut: place(z.i_debut),
                    i_sommet: place(z.i_sommet),
                    i_fin: place(z.i_fin),
                    hauteur: z.hauteur,
                });
            }
            points.extend_from_slice(&self.sommets(k)[debut..]);
            total += t.profil.longueur;
        }
        Trace {
            source: Source {
                points,
                nom: Some(format!("Route sans fin {k0}-{k1}")),
                ouvert: true,
                pas_max: Some(PAS),
                pas_source: Some(PAS),
                depart: Some(0.),
                arrivee: Some(total),
            },
            sauts,
        }
    }
    /// Stations dont le début tombe dans [`s0`, `s1`[, en abscisses absolues.
    pub fn stations_entre(&mut self, s0: f64, s1: f64) -> Vec<Station> {
        while self.stations.s_debut < s1 + 2400. {
            let t = self.troncon(self.stations.k);
            self.stations.allonger(&t, self.graine);
        }
        let dedans = |st: &&Station| st.debut_abs >= s0 && st.debut_abs < s1;
        self.stations.liste.iter().filter(dedans).copied().collect()
    }
    /// Un seul soleil pour toute la route : celui du thème du premier tronçon.
    pub fn soleil(&self) -> Option<[f64; 3]> {
        if !self.decor {
            return None;
        }
        // Le premier tronçon est toujours une plage.
        let [hauteur, azimut] = match self.profil(0).theme {
            "cote" => [20., 130.],
            "pacifique" => [20., 55.],
            _ => [20., 125.],
        };
        let m = self.maths;
        let (h, a) = (
            hauteur * std::f64::consts::PI / 180.,
            azimut * std::f64::consts::PI / 180.,
        );
        Some([m.sin(a) * m.cos(h), m.sin(h), -m.cos(a) * m.cos(h)])
    }
}
