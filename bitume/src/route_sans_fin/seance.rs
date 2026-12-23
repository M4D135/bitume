//! Ce que le client web pilote à chaque image : fenêtre glissante, portiques à venir et station active.
use super::calcul::texte;
use super::fenetre::{Bornes, Fenetre, Monde, Options};
use super::{Biome, PAS_CHECKPOINT, Route, Station, station_active};
use crate::circuit::{Erreur, max, min};
use std::{cell::RefCell, rc::Rc};

/// Secondes entre deux glissements.
pub const AVANCE_FENETRE: f64 = 0.25;
/// Route restante où l'on reprend le décor (m).
pub const REPRISE_DECOR: f64 = 1500.;
pub const PAS_REPRISE: f64 = 300.;
const ANTICIPATION_DECOR: f64 = 2550.;
const ANTICIPATION_STATION: f64 = 750.;
/// Une station quittée reste visible dans les rétroviseurs.
pub const RECUL_STATION: f64 = 450.;

fn station_visible(position: f64, liste: &[Station]) -> Option<Station> {
    station_active(position - RECUL_STATION, liste)
}

/// Début et fin absolus d'une station.
pub type Cle = [f64; 2];
fn cle(st: Option<&Station>) -> Option<Cle> {
    st.map(|st| [st.debut_abs, st.fin_abs])
}

#[derive(Clone, Debug, PartialEq)]
pub struct Checkpoint {
    pub s: f64,
    pub nom: String,
}

/// Prochaine fenêtre et sa station, à préparer hors du fil principal.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Anticipation {
    pub graine: u32,
    pub bornes: Bornes,
    pub station: Option<Station>,
}
impl Anticipation {
    pub fn cle(&self) -> String {
        let station = match cle(self.station.as_ref()) {
            Some([debut, fin]) => format!("{}:{}", texte(debut), texte(fin)),
            None => "none".into(),
        };
        format!(
            "{}:{}:{}:{station}",
            self.graine, self.bornes.k0, self.bornes.k1
        )
    }
    /// Travail de l'ouvrier : le circuit et la voie de sa station.
    pub fn preparer(&self, route: &mut Route) -> Result<Pret, Erreur> {
        let mut c = self.bornes.construire(route)?;
        c.poser_station(self.station.as_ref());
        Ok(Pret {
            c: Rc::new(RefCell::new(c)),
            station: self.station,
        })
    }
}
#[derive(Clone, Debug)]
pub struct Pret {
    pub c: Monde,
    pub station: Option<Station>,
}
/// État de l'ouvrier du client web.
#[derive(Clone, Copy, Debug, Default)]
pub struct Flux<'a> {
    pub pret: Option<&'a Pret>,
    pub en_preparation: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Phase {
    Clair,
    Couvre,
    Pluie,
    Orage,
}
impl Phase {
    pub const fn id(self) -> &'static str {
        match self {
            Self::Clair => "clair",
            Self::Couvre => "couvre",
            Self::Pluie => "pluie",
            Self::Orage => "orage",
        }
    }
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Meteo {
    pub phase: Phase,
    pub neige: bool,
}
const fn meteo_biome(biome: Biome) -> Meteo {
    let phase = match biome {
        Biome::Plage => Phase::Couvre,
        Biome::Plaine => Phase::Clair,
        Biome::PetiteMontagne => Phase::Pluie,
        Biome::GrandeMontagne => Phase::Orage,
    };
    Meteo {
        phase,
        neige: matches!(biome, Biome::GrandeMontagne),
    }
}
const HORIZON_METEO: f64 = 1500.;
/// Relief qu'un biome doit tenir pour changer le ciel (m).
const HYSTERESIS_METEO: f64 = 1200.;

pub struct Seance {
    pub fenetre: Fenetre,
    pub checkpoints: Vec<Checkpoint>,
    pub prochain_checkpoint: f64,
    pub t_depuis_glissement: f64,
    pub pas: f64,
    /// Station posée sur le monde bâti.
    pub station: Option<Station>,
    /// Monde où vit le jeu, celui dont le décor est bâti.
    pub porteur: Monde,
    /// Fenêtre la plus récente, en construction devant.
    pub c: Monde,
    pub s_joueur: Option<f64>,
    pub meteo_biome: Option<Biome>,
}
impl Seance {
    pub fn creer(route: Route, options: Options) -> Result<Self, Erreur> {
        let fenetre = Fenetre::creer(route, options)?;
        let c = fenetre.c.clone();
        let mut seance = Self {
            fenetre,
            checkpoints: Vec::new(),
            prochain_checkpoint: PAS_CHECKPOINT,
            t_depuis_glissement: 0.,
            pas: AVANCE_FENETRE,
            station: None,
            porteur: c.clone(),
            c,
            s_joueur: None,
            meteo_biome: None,
        };
        seance.allonger_checkpoints(0.);
        Ok(seance)
    }
    fn allonger_checkpoints(&mut self, s_abs_max: f64) {
        while self.prochain_checkpoint <= s_abs_max + 4. * PAS_CHECKPOINT {
            let nom = format!("checkpoint {}", self.checkpoints.len() + 1);
            self.checkpoints.push(Checkpoint {
                s: self.prochain_checkpoint,
                nom,
            });
            self.prochain_checkpoint += PAS_CHECKPOINT;
        }
    }
    pub fn cle_station(&self) -> Option<Cle> {
        cle(self.station.as_ref())
    }
    /// Origine et bout du monde bâti.
    fn bati(&self) -> (f64, f64) {
        let c = self.porteur.borrow();
        (c.s_origine, c.s_origine + c.parcours.longueur)
    }
    fn station_en(&mut self, position: f64, debut: f64, longueur: f64) -> Option<Station> {
        let devant = self.fenetre.options.devant;
        let liste = (self.fenetre.route).stations_entre(debut, debut + longueur + devant);
        station_visible(position, &liste)
    }

    /// Prochaine fenêtre et prochaine station, environ un kilomètre avant le besoin, sans rien changer. Deux reprises
    /// proches sont fondues en une.
    pub fn anticiper(&mut self, positions: &[f64]) -> Option<Anticipation> {
        let (origine, bout) = self.bati();
        let abs = || (positions.iter().map(|s| origine + s)).filter(|s| s.is_finite());
        abs().next()?;
        let mini = abs().fold(f64::INFINITY, min);
        let maxi = abs().fold(0., max);
        let proche_bord = bout - maxi < ANTICIPATION_DECOR;
        let elan = max(ANTICIPATION_STATION, if proche_bord { 1150. } else { 0. });
        let quittee = (self.station)
            .map(|st| st.fin_abs)
            .filter(|fin| fin + RECUL_STATION - maxi < elan);
        if !proche_bord && quittee.is_none() {
            return None;
        }
        let projection = match quittee {
            Some(fin) => max(maxi + 950., fin + RECUL_STATION + 650.),
            None => maxi + 1050.,
        };
        // Seul le dernier joueur réel autorise la libération des anciens tronçons.
        let vises = [max(mini, projection - (maxi - mini)), projection];
        let bornes = self.fenetre.planifier(&vises, Some(mini)).bornes;
        let cible = match quittee {
            Some(fin) => max(maxi, fin + RECUL_STATION + 4.),
            None => maxi,
        };
        let station = self.station_en(cible, bornes.s_origine, bornes.longueur);
        let memes = {
            let b = self.porteur.borrow();
            (b.k0, b.k1) == (bornes.k0, bornes.k1)
        };
        if memes && cle(station.as_ref()) == self.cle_station() {
            return None;
        }
        Some(Anticipation {
            graine: self.fenetre.route.graine,
            bornes,
            station,
        })
    }

    /// `positions` : abscisses, dans le monde bâti, des voitures encore en course. Vrai s'il faut reprendre le décor et
    /// les solides. Sans `flux`, la fenêtre se calcule sur place.
    pub fn avancer(
        &mut self,
        positions: &[f64],
        dt: f64,
        flux: Option<Flux>,
    ) -> Result<bool, Erreur> {
        self.t_depuis_glissement += dt;
        if self.t_depuis_glissement < self.pas {
            return Ok(false);
        }
        self.t_depuis_glissement = 0.;
        let (origine, bout) = self.bati();
        let abs: Vec<f64> = positions.iter().map(|s| origine + s).collect();
        let mini = abs.iter().copied().fold(f64::INFINITY, min);
        let maxi = abs.iter().copied().fold(0., max);
        self.allonger_checkpoints(maxi);
        self.s_joueur = Some(maxi);
        let marge = bout - maxi;
        let longueur = self.porteur.borrow().parcours.longueur;
        let courante = self.station_en(maxi, origine, longueur);
        let changee = cle(courante.as_ref()) != self.cle_station();
        let fin_proche = courante.is_some_and(|st| {
            let fin = st.fin_abs + RECUL_STATION;
            fin >= maxi && fin - maxi < 320. && marge > 900.
        });

        if let Some(flux) = flux {
            let besoin = !fin_proche && marge < REPRISE_DECOR || changee;
            if let Some(pret) = flux
                .pret
                .filter(|p| besoin && cle(p.station.as_ref()) == cle(courante.as_ref()))
            {
                let (o, l) = {
                    let c = pret.c.borrow();
                    (c.s_origine, c.parcours.longueur)
                };
                if (changee || o + l > bout + 1.) && mini >= o - 10. && maxi <= o + l - 450. {
                    self.c = self.fenetre.appliquer_prepare(pret.c.clone());
                    self.porteur = self.c.clone();
                    self.station = pret.station;
                    return Ok(true);
                }
            }
            // Rouler sur la chaussée encore disponible ; le montage sur place attend la vraie fin du monde.
            if marge > 200. && flux.en_preparation || marge > 620. && !changee {
                return Ok(false);
            }
        }

        self.c = self.fenetre.avancer(&abs)?;
        let neuf = !Rc::ptr_eq(&self.c, &self.porteur);
        let fusion = changee && marge < REPRISE_DECOR + 450.;
        let bascule = neuf && (!fin_proche && marge < REPRISE_DECOR || fusion);
        if bascule {
            self.porteur = self.c.clone();
        }
        // La station se pose dans le repère du monde bâti ; son changement impose de reposer les solides.
        let (origine, longueur) = {
            let b = self.porteur.borrow();
            (b.s_origine, b.parcours.longueur)
        };
        let station = self.station_en(maxi, origine, longueur);
        if bascule || cle(station.as_ref()) != self.cle_station() {
            self.station = station;
            self.porteur.borrow_mut().poser_station(station.as_ref());
            return Ok(true);
        }
        Ok(false)
    }

    /// Ciel voulu par le relief des 1 500 m devant le joueur. L'arrivée de nouveaux tronçons ne le change pas.
    pub fn meteo_cible(&mut self) -> Meteo {
        let (mut s, mut k) = {
            let b = self.porteur.borrow();
            (b.s_origine, b.k0)
        };
        let debut = max(s, self.s_joueur.unwrap_or(s));
        let fin = debut + HORIZON_METEO;
        // Dans l'ordre de rencontre : à égalité, le premier biome l'emporte.
        let mut longueurs: Vec<(Biome, f64)> = Vec::new();
        while s < fin {
            let l = self.fenetre.route.profil(k).longueur;
            let (de, vers) = (max(s, debut), min(s + l, fin));
            if vers > de {
                let biome = Biome::pour(k);
                match longueurs.iter_mut().find(|(b, _)| *b == biome) {
                    Some((_, somme)) => *somme += vers - de,
                    None => longueurs.push((biome, vers - de)),
                }
            }
            s += l;
            k += 1;
        }
        let (mut dominant, mut meilleure) = (Biome::Plaine, -1.);
        for (biome, longueur) in longueurs {
            if longueur > meilleure {
                (dominant, meilleure) = (biome, longueur);
            }
        }
        if meilleure < HYSTERESIS_METEO
            && let Some(garde) = self.meteo_biome
        {
            dominant = garde;
        }
        self.meteo_biome = Some(dominant);
        meteo_biome(dominant)
    }
    pub fn biome_a(&self, s: f64) -> (Biome, &'static str) {
        let b = self.porteur.borrow();
        biome_a(&self.fenetre.route, b.k0, b.k1, b.s_origine, s)
    }
}

/// Biome et thème à une abscisse de la fenêtre ; une abscisse non finie vaut le début.
pub fn biome_a(route: &Route, k0: u32, k1: u32, origine: f64, s: f64) -> (Biome, &'static str) {
    let s_abs = origine + if s.is_finite() { s } else { 0. };
    let mut fin = origine;
    for k in k0..k1 {
        let p = route.profil(k);
        fin += p.longueur;
        if s_abs < fin || k + 1 == k1 {
            return (p.biome, p.theme);
        }
    }
    (Biome::Plage, "cote")
}
