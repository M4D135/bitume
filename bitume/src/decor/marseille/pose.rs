//! Pose des objets, dans l'ordre d'origine : Vieux-Port, rive nord, ponts, Corniche, monuments et arbres.
mod arbres;
mod corniche;
mod immeubles;
mod monuments;
mod ponton;
mod ponts;
mod rive_nord;
mod vieux_port;

pub use arbres::Saison;

use super::bati::Bati;
use super::maths::*;
use super::objet::{Groupe, Loin, Marqueur, Objet, Origine, Pose};
use super::route::Route;
use super::{Marseille, NIVEAU_MER};
use crate::circuit::{NOTRE_DAME, Parcours};

pub(super) const PIERRE_DE_TAILLE: f64 = 23.125;
const BETON_BANCHE: f64 = 22.375;
const DALLES_CALCAIRES: f64 = 22.125;
const CALCAIRE: f64 = 23.25;
const ACIER_GALVANISE: f64 = 0.25;
const ALUMINIUM: f64 = 0.375;
const PLATELAGE: f64 = 26.125;
const TUILES_CANAL: f64 = 24.25;
const ZINC: f64 = 24.375;
const ARDOISE: f64 = 23.875;
const ENDUIT: f64 = 13.2;

/// Rochers de la Corniche quand la bibliothèque FERRO Nature est chargée, comme sur le web.
pub const ROCHERS_CALANQUES: [&str; 3] = [
    "bitume-lieu-calanque-13007",
    "bitume-lieu-calanque-13008",
    "bitume-lieu-galet-c",
];
/// Rochers de la Corniche sans elle, comme à la construction des clients natifs.
pub const ROCHERS_GALETS: [&str; 3] = [
    "bitume-lieu-galet-a",
    "bitume-lieu-galet-b",
    "bitume-lieu-galet-c",
];

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Qualite {
    Basse,
    #[default]
    Moyenne,
    Haute,
}
pub struct Outils<'a> {
    /// Altitude du sol, celle de [`super::Terrain::sol`].
    pub sol: Option<&'a dyn Fn(f64, f64) -> f64>,
    pub qualite: Qualite,
    /// Palier des arbres, sinon celui du décor.
    pub qualite_arbres: Option<Qualite>,
    pub saison: Option<Saison>,
    pub rochers: [&'static str; 3],
    /// Les arbres demandent les modèles de FERRO Botany, absents à la construction des clients natifs.
    pub arbres: bool,
}

/// Repère de la chaussée à une abscisse.
#[derive(Clone, Copy)]
struct Position {
    x: f64,
    y: f64,
    z: f64,
    cap: f64,
    indice: usize,
    /// Vers l'avant.
    tx: f64,
    tz: f64,
    /// Vers la mer.
    rx: f64,
    rz: f64,
}
impl Position {
    fn nouvelle([x, y, z]: V, cap: f64, indice: usize) -> Self {
        let (co, si) = (cos(cap), sin(cap));
        Self {
            x,
            y,
            z,
            cap,
            indice,
            tx: co,
            tz: si,
            rx: -si,
            rz: co,
        }
    }
    /// Point décalé de `d` vers la mer.
    fn cote(&self, d: f64) -> [f64; 2] {
        [self.x + self.rx * d, self.z + self.rz * d]
    }
    /// Point décalé de `d` vers les terres.
    fn cote_terre(&self, d: f64) -> [f64; 2] {
        self.cote(-d)
    }
    fn lacet(&self) -> V {
        [0., -self.cap, 0.]
    }
}

struct Chantier<'a> {
    c: &'a Parcours,
    route: Route<'a>,
    outils: &'a Outils<'a>,
    bati: Option<&'a Bati>,
    /// Relief mesuré en place.
    mesure: bool,
    graine: u32,
    /// Demi-largeur de la chaussée.
    w: f64,
    leger: bool,
    groupes: Vec<Groupe>,
}

pub(super) fn poser(m: &Marseille, c: &Parcours, outils: &Outils) -> Pose {
    let ou = |v: f64, defaut: f64| if v == 0. || v.is_nan() { defaut } else { v };
    let mut chantier = Chantier {
        c,
        route: Route::nouvelle(c),
        outils,
        bati: m.bati.as_ref(),
        mesure: m.relief.is_some(),
        graine: c.graine.filter(|&g| g != 0).unwrap_or(313),
        w: ou(c.largeur, 12.) * 0.5,
        leger: outils.qualite == Qualite::Basse,
        groupes: Vec::new(),
    };
    if let Some(bati) = &m.bati {
        bati.poser(chantier.leger, &mut chantier.groupes);
    }
    chantier.vieux_port();
    chantier.rive_nord();
    chantier.viaduc();
    chantier.ponts_maconnes();
    chantier.corniche();
    chantier.notre_dame();
    if !chantier.leger
        && let Some(frioul) = &m.frioul
    {
        frioul.poser(&mut chantier.groupes);
    }
    chantier.prado();
    chantier.cours_julien();
    if outils.arbres {
        chantier.arbres();
    }
    Pose {
        marqueurs: chantier.marqueurs(),
        groupes: chantier.groupes,
    }
}

impl Chantier<'_> {
    fn ajouter(&mut self, objet: Objet, loin: Loin, [x, z]: [f64; 2]) {
        self.groupes.push(Groupe {
            origine: Origine::Lieu,
            objets: vec![objet],
            loin,
            x,
            z,
        });
    }
    /// Objet visible à toute distance.
    fn loin(&mut self, objet: Objet, place: [f64; 2]) {
        self.ajouter(objet, Loin::Memes, place);
    }
    /// Détail omis au loin.
    fn pres(&mut self, objet: Objet, place: [f64; 2]) {
        self.ajouter(objet, Loin::Rien, place);
    }

    /// Repère de l'échantillon le plus proche.
    fn position(&self, s: f64) -> Position {
        let c = self.c;
        let i = max(0., min(c.n as f64 - 1., arrondi(s / c.pas))) as usize;
        Position::nouvelle([c.x[i], c.y[i], c.z[i]], c.cap.lire(i), i)
    }
    fn degage(&self, [x, z]: [f64; 2], marge: f64) -> bool {
        let q = self.route.situer(x, z);
        q.distance >= self.w + marge && !self.c.emprise_stands(q.s, q.d, marge)
    }
    fn sol(&self, x: f64, z: f64, defaut: f64) -> f64 {
        self.outils.sol.map_or(defaut, |sol| sol(x, z))
    }
    /// Sol le plus bas sous des points.
    fn sol_bas<const N: usize>(&self, points: [[f64; 2]; N]) -> Option<f64> {
        let sol = self.outils.sol?;
        Some(plus_petit(points.map(|[x, z]| sol(x, z))))
    }
    /// Sol le plus bas sous un point et ses quatre voisins à `r` mètres.
    fn sol_autour(&self, x: f64, z: f64, r: f64) -> f64 {
        self.sol_bas([[x, z], [x - r, z], [x + r, z], [x, z - r], [x, z + r]])
            .unwrap_or(2.)
    }
    /// Sol le plus bas sous les coins et le centre d'une emprise droite.
    fn assise(&self, x: f64, z: f64, dx: f64, dz: f64) -> Option<f64> {
        self.sol_bas([
            [x - dx, z - dz],
            [x - dx, z + dz],
            [x + dx, z - dz],
            [x + dx, z + dz],
            [x, z],
        ])
    }
    fn david(&self) -> Position {
        let c = self.c;
        self.position(min(c.longueur - 40., c.arrivee + 56.))
    }

    fn marqueurs(&self) -> Vec<Marqueur> {
        let port = self.position(80.);
        let viaduc =
            self.position((self.c.ponts.first()).map_or(2150., |p| (p.debut + p.fin) * 0.5));
        let david = self.david();
        let [nx, ny, nz] = NOTRE_DAME;
        let [dx, dz] = david.cote(20.5);
        [
            (
                "Vieux-Port de Marseille",
                [port.x, port.y + 8., port.z],
                110.,
                42.,
            ),
            (
                "Viaduc du Vallon des Auffes",
                [viaduc.x, viaduc.y + 10., viaduc.z],
                110.,
                44.,
            ),
            (
                "Notre-Dame de la Garde",
                [nx, self.sol(nx, nz, ny) + 46., nz],
                135.,
                58.,
            ),
            (
                "Rond-Point du David · Statue de David",
                [dx, david.y + 10., dz],
                95.,
                36.,
            ),
        ]
        .map(|(nom, p, rayon, hauteur)| Marqueur {
            nom,
            p,
            rayon,
            hauteur,
        })
        .into()
    }
}
