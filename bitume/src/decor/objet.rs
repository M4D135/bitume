//! Primitives posées dans le décor.
use std::borrow::Cow;
use std::sync::Arc;

/// Trois positions puis leurs trois normales.
pub type Triangle = [[f64; 3]; 6];

/// Maillage de collision propre à un objet, dans le cube unité de sa forme.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct MaillageSolide {
    pub sommets: Vec<f32>,
    pub indices: Vec<u32>,
}
/// Marque `solidePhysX` de l'original.
#[derive(Clone, Debug, PartialEq)]
pub struct Solide {
    pub genre: &'static str,
    pub groupe: u32,
    pub surface: Option<&'static str>,
    pub maillage: Option<Arc<MaillageSolide>>,
}
impl Solide {
    /// Obstacle ordinaire, dont la collision suit la forme dessinée.
    pub fn obstacle(genre: &'static str) -> Self {
        Self {
            genre,
            groupe: 2,
            surface: None,
            maillage: None,
        }
    }
}
/// Pierre que les voitures poussent.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Mobile {
    pub genre: &'static str,
    pub masse: f64,
}
/// Place refusée à l'herbe.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Masque {
    Objet,
    Cylindre,
}
/// Cylindre que les animaux contournent.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Emprise {
    pub p: [f64; 3],
    pub s: [f64; 3],
    pub r: [f64; 3],
}

/// Forme placée, tournée par Rz·Ry·Rx et mise à l'échelle. Un champ absent de l'original vaut `None`.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Objet {
    pub forme: Cow<'static, str>,
    pub p: [f64; 3],
    pub s: [f64; 3],
    pub r: [f64; 3],
    pub mat: f64,
    pub couleur: [f64; 3],
    pub emission: Option<f64>,
    pub collision: Option<&'static str>,
    pub solide: Option<Solide>,
    pub mobile: Option<Mobile>,
    pub architecture: Option<&'static str>,
    pub partie: Option<&'static str>,
    pub lieu: Option<&'static str>,
    pub lieu_cimes: Option<&'static str>,
    pub ovale_forges: Option<&'static str>,
    pub masque_herbier: Option<Masque>,
    pub emprise_faune: Option<Emprise>,
    pub bois_arbre: Option<bool>,
    pub essence_alpine: Option<&'static str>,
    pub hauteur_arbre: Option<f64>,
}
impl Objet {
    pub fn neuf(
        forme: impl Into<Cow<'static, str>>,
        p: [f64; 3],
        s: [f64; 3],
        r: [f64; 3],
        mat: f64,
        couleur: [f64; 3],
    ) -> Self {
        Self {
            forme: forme.into(),
            p,
            s,
            r,
            mat,
            couleur,
            ..Self::default()
        }
    }
    pub(super) fn solide(mut self, genre: &'static str) -> Self {
        self.solide = Some(Solide::obstacle(genre));
        self
    }
    pub(super) fn emission(mut self, force: f64) -> Self {
        self.emission = Some(force);
        self
    }
}

/// Objet de la version lointaine : l'original y remet souvent l'objet proche lui-même, que l'assemblage modifie
/// ensuite une seule fois.
#[derive(Clone, Debug, PartialEq)]
pub enum Lointain {
    /// Rang dans la liste proche.
    Meme(usize),
    Propre(Box<Objet>),
}
/// Groupe d'objets et son point de rangement.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Lot {
    pub objets: Vec<Objet>,
    pub loin: Vec<Lointain>,
    pub x: f64,
    pub z: f64,
}
impl Lot {
    /// Ajoute un objet, repris au loin si `distant`.
    pub(super) fn poser(&mut self, o: Objet, distant: bool) {
        if distant {
            self.loin.push(Lointain::Meme(self.objets.len()));
        }
        self.objets.push(o);
    }
    /// Les `n` premiers objets, ou tous, sont repris au loin.
    pub(super) fn repris(objets: Vec<Objet>, n: usize, x: f64, z: f64) -> Self {
        let loin = (0..n.min(objets.len())).map(Lointain::Meme).collect();
        Self { objets, loin, x, z }
    }
}

/// Repère d'un lieu remarquable. Une cote absente vaut NaN, un genre absent est vide.
#[derive(Clone, Debug, PartialEq)]
pub struct Marqueur {
    pub nom: Cow<'static, str>,
    pub genre: &'static str,
    pub p: [f64; 3],
    pub rayon: f64,
    pub hauteur: f64,
}
impl Marqueur {
    pub(super) fn lieu(nom: &'static str, genre: &'static str, p: [f64; 3]) -> Self {
        Self {
            nom: Cow::Borrowed(nom),
            genre,
            p,
            rayon: f64::NAN,
            hauteur: f64::NAN,
        }
    }
}
