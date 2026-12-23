//! Fenêtre glissante : le circuit des tronçons autour des joueurs.
//!
//! Les joueurs gardent leur abscisse absolue ; la fenêtre traduit entre elle et l'abscisse de son circuit.
use super::{Biome, PAS_CHECKPOINT, Route, Station, sauts_fenetre, station_active};
use crate::circuit::{Erreur, Maths, Parcours, Stands, creer_depuis_trace, max, min};
use std::{cell::RefCell, rc::Rc};

pub const DERRIERE: f64 = 600.;
pub const DEVANT: f64 = 2200.;
const MARGE: f64 = 600.;
/// Largeur commune de l'enrobé, indépendante du tronçon le plus étroit.
const ENROBE: f64 = 12.;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Options {
    pub derriere: f64,
    pub devant: f64,
    pub max_segments: f64,
}
impl Default for Options {
    fn default() -> Self {
        Self {
            derriere: DERRIERE,
            devant: DEVANT,
            max_segments: 10.,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct TronconTheme {
    pub theme: &'static str,
    pub biome: Biome,
    pub debut: f64,
    pub fin: f64,
}
/// Portique visible dans la fenêtre.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Portique {
    pub s: f64,
    pub s_abs: f64,
    pub numero: f64,
}
/// Circuit d'une fenêtre et son attache à la route.
#[derive(Clone, Debug)]
pub struct CircuitFenetre {
    pub parcours: Parcours,
    pub soleil: Option<[f64; 3]>,
    pub troncons: Vec<TronconTheme>,
    pub portiques: Vec<Portique>,
    pub k0: u32,
    pub k1: u32,
    pub s_origine: f64,
}
impl CircuitFenetre {
    /// Pose la voie d'une station et écarte les glissières le long de son aire.
    pub fn poser_station(&mut self, station: Option<&Station>) {
        self.parcours.stands = station.map(|st| en_fenetre(st, self.s_origine));
        self.parcours.preparer_stands();
    }
}
/// Voie d'une station, en abscisses de la fenêtre.
pub fn en_fenetre(st: &Station, origine: f64) -> Stands {
    Stands::neufs(
        st.cote,
        st.debut_abs - origine,
        st.fin_abs - origine,
        [st.garage0 - origine, st.garage1 - origine],
    )
}
/// Circuit partagé entre la fenêtre, la séance et le jeu, qui le reconnaissent à son adresse.
pub type Monde = Rc<RefCell<CircuitFenetre>>;

/// Tronçons `k0` à `k1` exclu, leur abscisse absolue et leur longueur.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Bornes {
    pub k0: u32,
    pub k1: u32,
    pub s_origine: f64,
    pub longueur: f64,
}
impl Bornes {
    fn nombre(&self) -> f64 {
        f64::from(self.k1) - f64::from(self.k0)
    }
    fn bout(&self) -> f64 {
        self.s_origine + self.longueur
    }
    fn etendre(&mut self, route: &Route, cible: f64, plafond: f64) {
        while self.bout() < cible + MARGE && self.nombre() < plafond + 2. {
            let l = route.profil(self.k1).longueur;
            self.k1 += 1;
            self.longueur += l;
        }
    }
    /// Libère les tronçons quittés par le dernier joueur : toujours s'il est connu, sinon quand la fenêtre est pleine
    /// ou que la route manque devant.
    fn liberer(&mut self, route: &Route, suivi: Suivi, plafond: f64, toujours: bool) -> bool {
        let mut libere = false;
        while self.nombre() > 2. {
            let l = route.profil(self.k0).longueur;
            let quitte = suivi.mini - suivi.derriere > self.s_origine + l;
            if !quitte
                || !(toujours
                    || self.nombre() > plafond
                    || self.bout() < suivi.maxi + suivi.devant + MARGE)
            {
                break;
            }
            self.s_origine += l;
            self.longueur -= l;
            self.k0 += 1;
            libere = true;
        }
        libere
    }
    pub fn construire(&self, route: &mut Route) -> Result<CircuitFenetre, Erreur> {
        let trace = route.creer_trace(self.k0, self.k1);
        let mut c = creer_depuis_trace(trace.source, route.maths)?;
        c.largeur = ENROBE;
        c.preparer_parcours();
        c.sauts = sauts_fenetre(&trace.sauts, &c);
        c.graine = Some(route.graine);
        c.theme = route.profil(self.k0).theme.to_owned();
        let profils: Vec<_> = (self.k0..self.k1).map(|k| route.profil(k)).collect();
        let brut = profils.iter().fold(0., |s, p| s + p.longueur);
        let echelle = if brut > 0. { c.longueur / brut } else { 1. };
        let mut cumul = 0.;
        let mut troncons: Vec<_> = profils
            .iter()
            .map(|p| {
                let debut = cumul;
                cumul += p.longueur * echelle;
                TronconTheme {
                    theme: p.theme,
                    biome: p.biome,
                    debut,
                    fin: min(c.longueur, cumul),
                }
            })
            .collect();
        if let Some(t) = troncons.last_mut() {
            t.fin = c.longueur;
        }
        let premier = max(1., ((self.s_origine + 10.) / PAS_CHECKPOINT).ceil());
        let portiques = (0..)
            .map(|i| premier + f64::from(i))
            .take_while(|m| m * PAS_CHECKPOINT <= self.s_origine + c.longueur - 10.)
            .map(|numero| Portique {
                s: numero * PAS_CHECKPOINT - self.s_origine,
                s_abs: numero * PAS_CHECKPOINT,
                numero,
            })
            .collect();
        Ok(CircuitFenetre {
            parcours: c,
            soleil: route.soleil(),
            troncons,
            portiques,
            k0: self.k0,
            k1: self.k1,
            s_origine: self.s_origine,
        })
    }
}

/// Joueurs extrêmes et route demandée autour d'eux.
#[derive(Clone, Copy)]
struct Suivi {
    mini: f64,
    maxi: f64,
    derriere: f64,
    devant: f64,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Plan {
    pub bornes: Bornes,
    pub plafond_segments: f64,
    pub change: bool,
}

pub struct Fenetre {
    pub route: Route,
    pub options: Options,
    pub bornes: Bornes,
    pub c: Monde,
    plafond: Option<f64>,
}
impl Fenetre {
    pub fn creer(mut route: Route, options: Options) -> Result<Self, Erreur> {
        let mut bornes = Bornes::default();
        bornes.etendre(&route, options.devant, options.max_segments);
        let c = Rc::new(RefCell::new(bornes.construire(&mut route)?));
        Ok(Self {
            route,
            options,
            bornes,
            c,
            plafond: None,
        })
    }
    pub fn nouvelle(graine: u32, maths: Maths) -> Result<Self, Erreur> {
        Self::creer(Route::nouvelle(graine, maths), Options::default())
    }
    pub fn plafond_segments(&self) -> f64 {
        self.plafond.unwrap_or(self.options.max_segments)
    }
    pub fn s_absolu(&self, s: f64) -> f64 {
        self.bornes.s_origine + s
    }
    pub fn s_fenetre(&self, s_abs: f64) -> f64 {
        s_abs - self.bornes.s_origine
    }

    /// Bornes voulues pour des joueurs, sans rien construire.
    pub fn planifier(&self, positions: &[f64], dernier: Option<f64>) -> Plan {
        let vivantes = || positions.iter().copied().filter(|s| s.is_finite());
        let nombre = vivantes().count();
        let mut bornes = self.bornes;
        if nombre == 0 {
            return Plan {
                bornes,
                plafond_segments: self.plafond_segments(),
                change: false,
            };
        }
        let o = self.options;
        let suivi = Suivi {
            mini: vivantes().fold(dernier.unwrap_or(f64::INFINITY), min),
            maxi: vivantes().fold(f64::NEG_INFINITY, max),
            derriere: o.derriere,
            devant: o.devant,
        };
        let segments = max(1., bornes.nombre());
        let moyen = if bornes.longueur > 0. {
            bornes.longueur / segments
        } else {
            1000.
        };
        let etendue = suivi.maxi - suivi.mini + o.devant + o.derriere + 2. * MARGE;
        let besoin = (etendue / max(1., moyen)).ceil();
        // Des joueurs dispersés étirent la fenêtre, jusqu'à 24 tronçons.
        let plafond = if nombre >= 2 && besoin > o.max_segments {
            min(24., max(o.max_segments + 4., besoin))
        } else {
            o.max_segments
        };
        let cible = suivi.maxi + o.devant;
        bornes.etendre(&self.route, cible, plafond);
        let toujours = dernier.is_some_and(f64::is_finite);
        if bornes.liberer(&self.route, suivi, plafond, toujours) {
            bornes.etendre(&self.route, cible, plafond);
        }
        Plan {
            bornes,
            plafond_segments: plafond,
            change: (bornes.k0, bornes.k1) != (self.bornes.k0, self.bornes.k1),
        }
    }
    /// Suit les abscisses absolues des joueurs et rend le circuit courant, refait seulement si la fenêtre bouge.
    pub fn avancer(&mut self, positions: &[f64]) -> Result<Monde, Erreur> {
        if positions.iter().any(|s| s.is_finite()) {
            let plan = self.planifier(positions, None);
            self.plafond = Some(plan.plafond_segments);
            self.bornes = plan.bornes;
            if plan.change {
                self.c = Rc::new(RefCell::new(self.bornes.construire(&mut self.route)?));
            }
        }
        Ok(self.c.clone())
    }
    /// Adopte un circuit préparé d'avance.
    pub fn appliquer_prepare(&mut self, c: Monde) -> Monde {
        let (k0, k1, s_origine) = {
            let c = c.borrow();
            (c.k0, c.k1, c.s_origine)
        };
        self.bornes = Bornes {
            k0,
            k1,
            s_origine,
            longueur: (k0..k1).fold(0., |l, k| l + self.route.profil(k).longueur),
        };
        self.c = c.clone();
        c
    }
    /// Station encore devant le joueur le plus avancé, en abscisses de la fenêtre.
    pub fn station_active(&mut self, s_abs_max: f64) -> Option<Stands> {
        let b = self.bornes;
        let liste = (self.route).stations_entre(b.s_origine, b.bout() + self.options.devant);
        station_active(s_abs_max, &liste).map(|st| en_fenetre(&st, b.s_origine))
    }
}
