//! Fabrication des circuits du catalogue, traduite de `src/circuit.js`, `circuit-raccords.js`, `route-des-cimes.js`
//! et `marseille.js`.
//!
//! [`fabriquer`] suit la fonction `circuit` du client natif, sauf ses limites le long des bords dangereux : tracé,
//! relief adouci, sauts. [`creer`], [`creer_depuis_trace`] et [`Parcours::preparer_parcours`] en sont les étapes.
//! Un nombre que l'original laisse indéfini vaut NaN ; une colonne absente est vide.
mod anneaux;
mod catalogue;
mod cimes;
mod lecture;
mod marseille;
mod maths;
mod raccords;
mod relief;
mod stands;
mod trace;

pub use catalogue::{CATALOGUE, Definition, Troncon};
pub use cimes::{Cimes, Fermeture, Mesures, Pente, Sequence, creer as creer_cimes};
pub use lecture::{Echantillon, Repere};
pub use marseille::{NOTRE_DAME, creer as creer_marseille};
pub use maths::Maths;
pub(crate) use maths::{arrondi, max, min, signe};
pub use raccords::creer as creer_raccord;
pub use relief::{Adouci, Adoucissement, ReglagesSaut, Saut, bosse_saut};
pub use stands::Stands;
pub use trace::{
    PointTrace, Source, VMAX, VitessesTroncon, choisir_tunnel, creer_depuis_trace, vitesses_troncon,
};

/// Pas des tracés générés et leur largeur (m).
pub const PAS: f64 = 2.;
pub const LARGEUR: f64 = 12.;
pub(crate) const LIMITE: f64 = 20.;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Erreur(pub String);
impl std::fmt::Display for Erreur {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.0)
    }
}
impl std::error::Error for Erreur {}
pub(crate) fn erreur<T>(message: impl Into<String>) -> Result<T, Erreur> {
    Err(Erreur(message.into()))
}

/// Colonne d'un tracé. L'original mêle Float64Array et Float32Array : une colonne simple arrondit à chaque écriture.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Colonne {
    valeurs: Vec<f64>,
    simple: bool,
}
impl Colonne {
    pub fn double(n: usize) -> Self {
        Self::from(vec![0.; n])
    }
    pub fn simple(n: usize) -> Self {
        Self {
            valeurs: vec![0.; n],
            simple: true,
        }
    }
    pub fn est_simple(&self) -> bool {
        self.simple
    }
    pub fn ecrire(&mut self, i: usize, v: f64) {
        self.valeurs[i] = if self.simple { f64::from(v as f32) } else { v };
    }
    /// Lecture hors bornes : NaN, comme un `undefined` pris dans un calcul.
    pub(crate) fn lire(&self, i: usize) -> f64 {
        self.valeurs.get(i).copied().unwrap_or(f64::NAN)
    }
    pub(crate) fn remplie(n: usize, v: f64) -> Self {
        Self::from(vec![v; n])
    }
}
impl From<Vec<f64>> for Colonne {
    fn from(valeurs: Vec<f64>) -> Self {
        Self {
            valeurs,
            simple: false,
        }
    }
}
impl std::ops::Deref for Colonne {
    type Target = [f64];
    fn deref(&self) -> &[f64] {
        &self.valeurs
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Zone {
    pub debut: f64,
    pub fin: f64,
}
/// Couvert, pont ou bord nommé. Un texte absent est vide, une cote absente vaut NaN.
#[derive(Clone, Debug, PartialEq)]
pub struct Ouvrage {
    pub id: String,
    /// `tunnel`, `galerie`, `arche`, `arbres`, `muret` ou `vide`.
    pub genre: &'static str,
    pub nom: &'static str,
    /// Côté du bord ou de l'ouverture : `G` ou `D`.
    pub cote: &'static str,
    pub debut: f64,
    pub fin: f64,
    pub mur: f64,
    pub hauteur: f64,
}
impl Ouvrage {
    pub(crate) fn nouveau(nom: &'static str, debut: f64, fin: f64) -> Self {
        Self {
            id: String::new(),
            genre: "",
            nom,
            cote: "",
            debut,
            fin,
            mur: f64::NAN,
            hauteur: f64::NAN,
        }
    }
}
/// Lieu nommé : une plage d'abscisses sur la Route-des-Cimes, un repère projeté à Marseille.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Lieu {
    pub nom: &'static str,
    pub court: &'static str,
    pub categorie: &'static str,
    pub debut: f64,
    pub fin: f64,
    pub s: f64,
    pub x: f64,
    pub z: f64,
}
/// Passage du Grand Huit au-dessus de lui-même.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Croisement {
    pub haut: f64,
    pub bas: f64,
    pub envol: f64,
    pub reception: f64,
}
/// Raccord entre deux tracés du catalogue.
#[derive(Clone, Debug, PartialEq)]
pub struct Raccord {
    pub corridors: [Zone; 2],
    pub troncons_themes: [(Troncon, Zone); 2],
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Genre {
    /// Circuit généré à partir d'une graine.
    #[default]
    Genere,
    /// Colonnes de largeur propres : tracé fourni, raccord ou Grand Huit.
    TraceExplicite,
    /// Route-des-Cimes.
    TraceDirige,
}

#[derive(Clone, Debug)]
pub struct Parcours {
    /// Fonctions `Math` des lectures et des étapes suivantes.
    pub maths: Maths,
    pub id: String,
    pub partition: &'static str,
    pub nom: String,
    pub graine: Option<u32>,
    pub theme: String,
    pub genre: Genre,
    pub generation: u8,
    pub essais: u32,
    pub pret_pour_course: bool,
    pub ouvert: bool,
    pub longueur: f64,
    pub pas: f64,
    pub n: usize,
    pub depart: f64,
    pub arrivee: f64,
    pub largeur: f64,
    pub limite: f64,
    pub x: Colonne,
    pub y: Colonne,
    pub z: Colonne,
    pub cap: Colonne,
    pub courbure: Colonne,
    pub pente: Colonne,
    pub devers: Colonne,
    pub largeur_g: Colonne,
    pub largeur_d: Colonne,
    pub limite_g: Colonne,
    pub limite_d: Colonne,
    pub ligne: Colonne,
    pub vitesse: Colonne,
    /// Bit 0 : vibreur à gauche ; bit 1 : à droite.
    pub vibreur: Vec<u8>,
    pub ligne_droite: Option<Zone>,
    pub secteurs: Option<[f64; 2]>,
    pub stands: Option<Stands>,
    /// `stands` nul, et non indéfini : [`Parcours::preparer_stands`] cherche alors une halte en ligne.
    pub sans_stands: bool,
    pub tunnel: Option<Ouvrage>,
    pub couverts: Vec<Ouvrage>,
    pub ponts: Vec<Ouvrage>,
    pub bords: Vec<Ouvrage>,
    pub lieux: Vec<Lieu>,
    pub sauts: Vec<Saut>,
    pub relief_adouci: Option<Adouci>,
    pub croisement: Option<Croisement>,
    pub raccord: Option<Raccord>,
    pub cimes: Option<Box<Cimes>>,
    /// Sommets du tracé fourni et leurs abscisses.
    pub source: Vec<PointTrace>,
    pub abscisses_source: Vec<f64>,
}
impl Parcours {
    pub(crate) fn vide(maths: Maths) -> Self {
        Self {
            maths,
            id: String::new(),
            partition: "",
            nom: String::new(),
            graine: None,
            theme: String::new(),
            genre: Genre::Genere,
            generation: 0,
            essais: 0,
            pret_pour_course: false,
            ouvert: false,
            longueur: f64::NAN,
            pas: f64::NAN,
            n: 0,
            depart: 0.,
            arrivee: f64::NAN,
            largeur: f64::NAN,
            limite: f64::NAN,
            x: Colonne::default(),
            y: Colonne::default(),
            z: Colonne::default(),
            cap: Colonne::default(),
            courbure: Colonne::default(),
            pente: Colonne::default(),
            devers: Colonne::default(),
            largeur_g: Colonne::default(),
            largeur_d: Colonne::default(),
            limite_g: Colonne::default(),
            limite_d: Colonne::default(),
            ligne: Colonne::default(),
            vitesse: Colonne::default(),
            vibreur: Vec::new(),
            ligne_droite: None,
            secteurs: None,
            stands: None,
            sans_stands: false,
            tunnel: None,
            couverts: Vec::new(),
            ponts: Vec::new(),
            bords: Vec::new(),
            lieux: Vec::new(),
            sauts: Vec::new(),
            relief_adouci: None,
            croisement: None,
            raccord: None,
            cimes: None,
            source: Vec::new(),
            abscisses_source: Vec::new(),
        }
    }

    /// Voie des stands, vibreurs, trajectoire et vitesses d'un tracé qui a déjà sa géométrie.
    pub fn preparer_parcours(&mut self) {
        if self.largeur.is_nan() && !self.largeur_g.is_empty() && !self.largeur_d.is_empty() {
            let mut largeur = f64::INFINITY;
            for (g, d) in self.largeur_g.iter().zip(self.largeur_d.iter()) {
                largeur = min(largeur, g + d);
            }
            self.largeur = if largeur.is_finite() && largeur > 0. {
                largeur
            } else {
                LARGEUR
            };
        }
        self.preparer_stands();
        if self.vibreur.is_empty() {
            self.vibreur = vec![0; self.n];
        }
        self.ligne = trace::trajectoire(
            self.maths,
            &self.x,
            &self.z,
            &self.cap,
            self.largeur,
            self.ouvert,
        )
        .into();
        self.vitesse = trace::vitesses(self).into();
        if self.genre == Genre::TraceExplicite {
            self.pret_pour_course = true;
        }
    }

    /// Défauts du tracé ; vide s'il est bon.
    pub fn valider(&self) -> Vec<String> {
        if self.partition == "route-des-cimes" {
            return cimes::valider(self);
        }
        if self.id == "marseille" {
            return marseille::valider(self);
        }
        if self.genre == Genre::TraceExplicite {
            return trace::valider_trace(self);
        }
        trace::valider(self)
    }
}

#[derive(Clone, Copy, Debug, Default)]
pub struct Options<'a> {
    /// `foret` par défaut.
    pub theme: Option<&'a str>,
    /// Longueur visée, 4 500 m par défaut.
    pub longueur: Option<f64>,
    pub nom: Option<&'a str>,
    /// `route-des-cimes`, `ovale-des-forges`, `grand-huit` ou `marseille` ; sinon le tracé vient de la graine.
    pub partition: Option<&'a str>,
    pub sans_tunnel: bool,
    /// Laisse la trajectoire et les vitesses à [`Parcours::preparer_parcours`].
    pub differer_trajectoire: bool,
}

/// Crée un circuit à partir de sa graine, ou une des partitions dessinées à la main.
pub fn creer(graine: u32, options: &Options, maths: Maths) -> Result<Parcours, Erreur> {
    match options.partition {
        None => trace::generer(graine, options, maths),
        Some("grand-huit") => anneaux::grand_huit(graine, options, maths),
        Some("ovale-des-forges") => anneaux::ovale(graine, options, maths),
        Some("marseille") => Ok(marseille::creer(graine, maths)),
        Some("route-des-cimes") if graine == 181 => cimes::creer(false, maths),
        Some(_) => erreur("BITUME : partition absente ou identité invalide"),
    }
}

/// Circuit du catalogue : créé, relief adouci, sauts posés. Le client resserre ensuite les limites d'une boucle le long
/// de ses bords dangereux (`bords.limites`) ; cette étape n'est pas faite ici.
pub fn fabriquer(def: &Definition, maths: Maths) -> Result<Parcours, Erreur> {
    let mut c = if !def.troncons.is_empty() {
        raccords::creer(def, maths)?
    } else if def.id == "marseille" {
        marseille::creer(def.graine, maths)
    } else {
        let options = Options {
            theme: Some(def.theme),
            longueur: def.longueur,
            nom: Some(def.nom),
            partition: def.partition,
            ..Default::default()
        };
        creer(def.graine, &options, maths)?
    };
    c.nom = def.nom.to_owned();
    c.adoucir_catalogue();
    if let Some(reglages) = &def.sauts {
        c.poser_sauts(reglages);
    }
    Ok(c)
}

#[cfg(test)]
mod tests;
