//! Fenêtre telle que le client natif la garde, traduite de `route/Generateur.hpp` : axe et stations en simple
//! précision, abscisses de dessin comptées depuis l'origine de la route.
use super::fenetre::CircuitFenetre;
use super::pont::{Livraison, TronconLivre};
use crate::circuit::{Erreur, Stands};
use crate::natif::Point;

/// Station en abscisses de la fenêtre, cotes latérales signées.
#[repr(C)]
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct StationRoute {
    pub debut: f32,
    pub fin: f32,
    pub garage0: f32,
    pub garage1: f32,
    pub cote: f32,
    pub mur0: f32,
    pub mur1: f32,
    pub d_mur: f32,
    pub s_box: f32,
    pub d_box: f32,
    pub d: f32,
    pub demi: f32,
    pub d_fond: f32,
    pub vitesse: f32,
}
impl From<&Stands> for StationRoute {
    fn from(s: &Stands) -> Self {
        Self {
            debut: s.debut as f32,
            fin: s.fin as f32,
            garage0: s.garage0 as f32,
            garage1: s.garage1 as f32,
            cote: s.cote as f32,
            mur0: s.mur0 as f32,
            mur1: s.mur1 as f32,
            d_mur: s.d_mur as f32,
            s_box: s.s_box as f32,
            d_box: s.d_box as f32,
            d: s.d as f32,
            demi: s.demi as f32,
            d_fond: s.d_fond as f32,
            vitesse: s.vitesse as f32,
        }
    }
}
impl StationRoute {
    fn valide(&self, longueur: f32) -> bool {
        self.debut >= 0.
            && self.fin <= longueur
            && self.debut < self.mur0
            && self.mur0 < self.s_box
            && self.s_box < self.mur1
            && self.mur1 < self.fin
            && self.cote.abs() == 1.
            && self.cote * self.d_box > self.cote * self.d
    }
}

/// Circuit ouvert d'une fenêtre. Sa lumière est unique ; ses paysages changent aux abscisses absolues données.
#[derive(Clone, Debug, Default)]
pub struct Piste {
    pub longueur: f32,
    pub points: Vec<Point>,
    /// Fin absolue et thème de chaque tronçon.
    pub paysages: Vec<(f32, &'static str)>,
    /// Ligne et vitesse visées à chaque point.
    pub consignes: Vec<[f32; 2]>,
    pub stations: Vec<StationRoute>,
}
/// Fenêtre du client : piste à dessiner et profil de conduite.
#[derive(Clone, Debug)]
pub struct Fenetre {
    pub piste: Piste,
    pub circuit: CircuitFenetre,
    pub prevues: Vec<Stands>,
    pub troncons: Vec<TronconLivre>,
    pub description: String,
    pub colonnes: Vec<f64>,
    pub origine: f64,
    pub bascule: f64,
    pub checkpoint: f64,
}

fn exiger(ok: bool, raison: &str) -> Result<(), Erreur> {
    if ok {
        Ok(())
    } else {
        Err(Erreur(format!("Route sans fin — {raison}")))
    }
}
impl TryFrom<Livraison> for Fenetre {
    type Error = Erreur;
    fn try_from(l: Livraison) -> Result<Self, Erreur> {
        let longueur = l.longueur as f32;
        let n = l.points.len();
        exiger(
            (2..=25000).contains(&n)
                && f64::from(longueur) > l.bascule
                && l.bascule > 0.
                && l.origine >= 0.
                && l.checkpoint > 0.,
            "fenêtre invalide",
        )?;
        exiger(!l.troncons.is_empty(), "biomes absents")?;
        let stations: Vec<_> = l.stations.iter().map(StationRoute::from).collect();
        exiger(
            stations.iter().all(|s| s.valide(longueur)),
            "station incompatible avec la fenêtre",
        )?;
        let absolue = |s: f64| (l.origine + s) as f32;
        let mut points = Vec::with_capacity(n);
        let mut consignes = Vec::with_capacity(n);
        for p in &l.points {
            exiger(
                p.iter().sum::<f32>().is_finite() && p[3] >= 2.5 && p[9] > 0.,
                "profil non valide",
            )?;
            let [x, y, z, demi, dx, dy, dz, s, ligne, vitesse] = *p;
            points.push(Point {
                x,
                y,
                z,
                demi_largeur: demi,
                droit_x: dx,
                droit_y: dy,
                droit_z: dz,
                distance: absolue(f64::from(s)),
            });
            consignes.push([ligne, vitesse]);
        }
        let compte = l.colonnes.len();
        exiger(
            compte > 0 && compte.is_multiple_of(n) && compte <= 32 * n,
            "taille du profil invalide",
        )?;
        Ok(Self {
            piste: Piste {
                longueur,
                points,
                paysages: (l.troncons.iter())
                    .map(|t| (absolue(t.fin), t.theme))
                    .collect(),
                consignes,
                stations,
            },
            circuit: l.circuit,
            prevues: l.prevues,
            troncons: l.troncons,
            description: l.description,
            colonnes: l.colonnes,
            origine: l.origine,
            bascule: l.bascule,
            checkpoint: l.checkpoint,
        })
    }
}
