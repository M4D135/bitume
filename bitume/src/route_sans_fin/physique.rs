//! Ce que la conduite native garde d'une fenêtre à l'autre, traduit de `natif/macos/route/physique.js` : solides posés
//! par petits lots, portiques, stations, bascule, secours et ligne de télémétrie. Les corps restent à la couche PhysX.
use super::PAS_CHECKPOINT;
use crate::circuit::{Erreur, Maths, Stands, max};
use crate::trafic_civil::Trafic;

const DT: f64 = 1. / 120.;
/// Triangles d'un maillage posé en un pas.
const TAILLE: usize = 512;
/// Valeurs d'un triangle.
const VALEURS: usize = 9;

/// Nature des cinq nappes de solides, dans leur ordre.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Nappe {
    Piste,
    Vibreur,
    Terrain,
    Glissiere,
    Portique,
}
impl Nappe {
    const TOUTES: [Self; 5] = [
        Self::Piste,
        Self::Vibreur,
        Self::Terrain,
        Self::Glissiere,
        Self::Portique,
    ];
    /// Genre de l'acteur dans la simulation.
    pub const fn genre(self) -> &'static str {
        match self {
            Self::Piste | Self::Vibreur => "chaussee",
            Self::Terrain => "terrain",
            Self::Glissiere => "glissiere",
            Self::Portique => "portique",
        }
    }
    pub const fn surface(self) -> Option<&'static str> {
        match self {
            Self::Piste => Some("piste"),
            Self::Vibreur => Some("vibreur"),
            Self::Terrain => Some("herbe"),
            _ => None,
        }
    }
    /// Groupe du sol plutôt que des obstacles.
    pub const fn sol(self) -> bool {
        matches!(self, Self::Piste | Self::Vibreur | Self::Terrain)
    }
    pub const fn frottement(self) -> f64 {
        if self.sol() { 0.8 } else { 0.6 }
    }
}
/// Maillage statique à poser : trois sommets par triangle, sans partage.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Lot<'a> {
    pub nappe: Nappe,
    pub sommets: &'a [f32],
}
/// Travail d'un pas. Après le dernier, le monde neuf avance d'un pas de 1/120 s pour adopter ses solides.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Etape<'a> {
    pub lot: Option<Lot<'a>>,
    pub dernier: bool,
}

/// Solides de la prochaine fenêtre, posés bien avant la bascule sans à-coup.
#[derive(Clone, Debug)]
pub struct Montage {
    pub longueur: f64,
    pub origine: f64,
    pub triangles_sol: f64,
    pub triangles_obstacles: f64,
    faces: [Vec<f32>; 5],
    i: usize,
    debut: usize,
}
impl Montage {
    /// `faces` : piste, vibreurs, terre, rails et portes.
    pub fn nouveau(longueur: f64, origine: f64, faces: [Vec<f32>; 5]) -> Result<Self, Erreur> {
        if faces[0].is_empty() {
            return Err(Erreur("Profil p65 de la route incomplet".into()));
        }
        Ok(Self {
            longueur,
            origine,
            triangles_sol: 0.,
            triangles_obstacles: 0.,
            faces,
            i: 0,
            debut: 0,
        })
    }
    pub fn pret(&self) -> bool {
        self.i == self.faces.len()
    }
    /// Un lot au plus ; rien quand tout est posé.
    pub fn avancer(&mut self) -> Option<Etape<'_>> {
        let nappe = *Nappe::TOUTES.get(self.i)?;
        let face = &self.faces[self.i];
        let reste = &face[self.debut..];
        let sommets = &reste[..reste.len().min(VALEURS * TAILLE)];
        self.debut += sommets.len();
        if self.debut >= face.len() {
            self.i += 1;
            self.debut = 0;
        }
        let triangles = sommets.len() as f64 / VALEURS as f64;
        if nappe.sol() {
            self.triangles_sol += triangles;
        } else {
            self.triangles_obstacles += triangles;
        }
        Some(Etape {
            lot: (!sommets.is_empty()).then_some(Lot { nappe, sommets }),
            dernier: self.i == Nappe::TOUTES.len(),
        })
    }
    /// La fenêtre dessinée et la fenêtre posée doivent être la même.
    pub fn verifier(&self, longueur: f64, origine: f64) -> Result<(), Erreur> {
        if self.longueur == longueur && self.origine == origine {
            Ok(())
        } else {
            Err(Erreur("Fenêtres Metal et PhysX différentes".into()))
        }
    }
}

/// Voiture du joueur, telle que la lisent le secours et la télémétrie.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Joueur {
    pub s: f64,
    pub d: f64,
    pub v: f64,
    pub psi: f64,
    pub gaz: f64,
    pub rapport: f64,
    pub abandon: bool,
    pub fini: bool,
    pub recuperation: bool,
    pub stands: bool,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Cause {
    Panne,
    Feu,
    Temps,
}
/// Avancement du joueur sur la route. `checkpoint` vaut −1 avant le premier portique.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Parcouru {
    pub s_max: f64,
    pub restant: f64,
    pub checkpoint: i32,
    pub cause: Option<Cause>,
}

/// Station encore devant l'abscisse `s` de la fenêtre. Tous les accès sont déjà maillés : en changer ne déplace rien.
pub fn station(stations: &[Stands], s: f64) -> Option<(usize, &Stands)> {
    (stations.iter().enumerate()).find(|(_, st)| st.fin > s)
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Conduite {
    pub chocs_rail: u32,
    pub chocs_civil: u32,
    /// Abscisses absolues des portiques.
    pub portiques: Vec<f64>,
    bloque: f64,
    hors_piste: f64,
}
/// Habileté du pilote automatique sur la route.
pub const HABILETE: f64 = 0.965;

impl Conduite {
    /// Portiques jusqu'au bout de la fenêtre et le premier au-delà.
    pub fn ajouter_portiques(&mut self, origine: f64, longueur: f64) {
        while (self.portiques.len() as f64) * PAS_CHECKPOINT < origine + longueur {
            let numero = self.portiques.len() + 1;
            self.portiques.push(numero as f64 * PAS_CHECKPOINT);
        }
    }
    /// Passe à la fenêtre `montage`. Les tracés se recouvrent à l'identique : seules les abscisses locales reculent, ni
    /// la pose ni le mouvement ne changent. Rend ce recul.
    pub fn basculer(
        &mut self,
        ancienne_origine: f64,
        montage: &Montage,
        abscisses: &mut [&mut f64],
    ) -> f64 {
        let delta = montage.origine - ancienne_origine;
        for s in abscisses {
            **s -= delta;
        }
        self.ajouter_portiques(montage.origine, montage.longueur);
        delta
    }
    /// Mêmes délais que le client web. Vrai s'il faut replacer la voiture, dont `s` est alors ramené sur la route.
    pub fn suivre(&mut self, m: Maths, j: &mut Joueur, largeur: f64, auto: bool) -> bool {
        if j.abandon || j.fini || j.recuperation || j.stands {
            (self.bloque, self.hors_piste) = (0., 0.);
            return false;
        }
        let coince = j.rapport >= 0.
            && j.v >= 0.
            && (j.v < 1.5 && j.gaz > 0.5 || m.cos(j.psi) < -0.5 && j.v < 3.);
        self.bloque = if !auto && coince {
            self.bloque + DT
        } else {
            0.
        };
        self.hors_piste = if j.d.abs() > largeur * 0.5 + 5.5 {
            self.hors_piste + DT
        } else {
            0.
        };
        // Au tout début, les roues arrière restent sur la fenêtre ouverte.
        let secours = j.s < 2. || self.bloque > 3. || self.hors_piste > 2.2;
        if secours {
            j.s = max(3., j.s);
            (self.bloque, self.hors_piste) = (0., 0.);
        }
        secours
    }
    /// Compte un choc contre une glissière ou un civil.
    pub fn choc(&mut self, obstacle: &str) {
        match obstacle {
            "glissiere" => self.chocs_rail += 1,
            "vehicule-civil" => self.chocs_civil += 1,
            _ => {}
        }
    }

    /// Cases 32 à 46 de la table, puis les quatre premières des dix lignes libres de la grille : les civils visibles.
    pub fn transmettre(&self, vue: &mut Vue, table: &mut [f64]) {
        let mut ecrire = |i: usize, v: f64| {
            if let Some(case) = table.get_mut(i) {
                *case = v;
            }
        };
        if vue.horloge == 0. {
            vue.parcouru.s_max = vue.s;
        }
        let p = &vue.parcouru;
        let suivant = p.checkpoint + 1;
        let portique = usize::try_from(suivant)
            .ok()
            .and_then(|i| self.portiques.get(i));
        ecrire(33, p.s_max);
        ecrire(34, p.restant);
        ecrire(35, vue.lancement);
        ecrire(36, f64::from(suivant));
        ecrire(37, portique.copied().unwrap_or(f64::NAN));
        ecrire(38, f64::from(self.chocs_rail));
        ecrire(39, f64::from(self.chocs_civil));
        ecrire(40, f64::from(vue.suite_prete));
        let (s, d) = (vue.s, vue.d);
        let active = station(vue.stations, s);
        let suivante = active.and_then(|(i, _)| vue.stations.get(i + 1));
        let voie = active.map_or([5000., 5000., 0., 0.], |(_, st)| {
            [st.debut - s, st.s_box - s, st.d_box - d, st.cote]
        });
        for (i, v) in voie.into_iter().enumerate() {
            ecrire(41 + i, v);
        }
        ecrire(45, suivante.map_or(5000., |st| st.s_box - s));
        ecrire(
            46,
            match p.cause {
                None => 0.,
                Some(Cause::Panne) => 1.,
                Some(Cause::Feu) => 2.,
                Some(Cause::Temps) => 3.,
            },
        );
        for i in 1..=10 {
            ecrire(48 + i * 40, 0.);
        }
        for v in vue.trafic.voitures().iter().filter(|v| v.visible) {
            let i = 1 + 2 * v.k.rem_euclid(5) as usize + usize::from(v.sens > 0);
            let k = 48 + i * 40;
            ecrire(k, 1. + f64::from(v.familial));
            ecrire(k + 1, v.s_absolu - vue.origine);
            ecrire(k + 2, v.d);
            ecrire(k + 3, vue.trafic.vitesse(v.sens));
        }
    }
}
/// Ce que la télémétrie lit de la course.
pub struct Vue<'a> {
    pub parcouru: &'a mut Parcouru,
    /// Temps de course ; avant le départ, l'avancement suit la voiture.
    pub horloge: f64,
    /// Position du joueur dans la fenêtre.
    pub s: f64,
    pub d: f64,
    /// Reste du départ lancé.
    pub lancement: f64,
    /// La fenêtre suivante a tous ses solides.
    pub suite_prete: bool,
    pub origine: f64,
    pub stations: &'a [Stands],
    pub trafic: &'a Trafic,
}
