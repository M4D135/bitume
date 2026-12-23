//! Ce que le décor transmet à l'assembleur du circuit.
use super::maths::{Triangle, V};
use std::borrow::Cow;

/// Primitive ou forme nommée, placée dans le monde.
#[derive(Clone, Debug, PartialEq)]
pub struct Objet {
    pub forme: Cow<'static, str>,
    pub p: V,
    pub s: V,
    /// Absente des formes déjà bâties à leur place.
    pub r: Option<V>,
    pub mat: f64,
    pub couleur: V,
    pub emission: Option<f64>,
    /// Pièce d'un modèle FERRO World, déclarée dehors et de surface `object`.
    pub monde: bool,
    /// `marseille-bati` ou `marseille-frioul`.
    pub architecture: &'static str,
    /// Lot d'une forme du bâti.
    pub partie: &'static str,
    /// Emprises au sol de l'îlot, portées par sa première façade.
    pub masque: Vec<[V; 3]>,
    pub solide: Option<Solide>,
    pub arbre: Option<Arbre>,
}
/// Solide de collision à la forme de l'objet, dans le groupe 2.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Solide {
    Batiment,
    Pilier,
    Muret,
}
impl Solide {
    pub const GROUPE: u8 = 2;
    pub fn genre(self) -> &'static str {
        match self {
            Self::Batiment => "batiment",
            Self::Pilier => "pilier",
            Self::Muret => "muret",
        }
    }
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Arbre {
    pub bois: bool,
    /// Hauteur et espèce, sur la première pièce du modèle proche.
    pub releve: Option<(f64, &'static str)>,
}
impl Objet {
    pub(super) fn nouveau(
        forme: impl Into<Cow<'static, str>>,
        p: V,
        s: V,
        r: V,
        mat: f64,
        couleur: V,
    ) -> Self {
        Self {
            r: Some(r),
            ..Self::bati(forme, p, s, mat, couleur, "")
        }
    }
    pub(super) fn bati(
        forme: impl Into<Cow<'static, str>>,
        p: V,
        s: V,
        mat: f64,
        couleur: V,
        architecture: &'static str,
    ) -> Self {
        Self {
            forme: forme.into(),
            p,
            s,
            r: None,
            mat,
            couleur,
            emission: None,
            monde: false,
            architecture,
            partie: "",
            masque: Vec::new(),
            solide: None,
            arbre: None,
        }
    }
    pub(super) fn lumineux(mut self, emission: f64) -> Self {
        self.emission = Some(emission);
        self
    }
    pub(super) fn solide(mut self, solide: Solide) -> Self {
        self.solide = Some(solide);
        self
    }
}

/// Ce qui remplace un groupe d'objets vu de loin.
#[derive(Clone, Debug, PartialEq)]
pub enum Loin {
    Rien,
    /// Les mêmes objets.
    Memes,
    Autres(Vec<Objet>),
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Origine {
    /// Bâti relevé le long du circuit.
    Bati,
    Lieu,
    Frioul,
    /// À ranger aussi parmi les arbres du circuit.
    Arbre,
}
/// Un appel d'`ajouter` : des objets rangés ensemble dans le lot du point `x`, `z`.
#[derive(Clone, Debug, PartialEq)]
pub struct Groupe {
    pub origine: Origine,
    pub objets: Vec<Objet>,
    pub loin: Loin,
    pub x: f64,
    pub z: f64,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Marqueur {
    pub nom: &'static str,
    pub p: V,
    pub rayon: f64,
    pub hauteur: f64,
}
#[derive(Clone, Debug, Default)]
pub struct Pose {
    pub groupes: Vec<Groupe>,
    pub marqueurs: Vec<Marqueur>,
}
impl Pose {
    /// Objets que `poser` rend à son appelant : ni les îles, ni les arbres.
    pub fn objets(&self) -> impl Iterator<Item = &Objet> {
        (self.groupes.iter())
            .filter(|g| matches!(g.origine, Origine::Bati | Origine::Lieu))
            .flat_map(|g| &g.objets)
    }
}

/// Forme enregistrée auprès du moteur, ramenée au cube unité.
#[derive(Clone, Debug)]
pub struct Forme {
    pub nom: String,
    pub centre: V,
    pub taille: V,
    pub triangles: Vec<Triangle>,
}
impl Forme {
    /// Ramène des triangles du monde au cube unité ; les faces devenues nulles disparaissent.
    pub(super) fn nouvelle(nom: String, triangles: &[Triangle]) -> Option<Self> {
        if triangles.is_empty() {
            return None;
        }
        let (mut bas, mut haut) = ([f64::INFINITY; 3], [f64::NEG_INFINITY; 3]);
        for v in triangles.iter().flat_map(|t| &t[..3]) {
            for k in 0..3 {
                if v[k] < bas[k] {
                    bas[k] = v[k];
                }
                if v[k] > haut[k] {
                    haut[k] = v[k];
                }
            }
        }
        let centre: V = std::array::from_fn(|k| (bas[k] + haut[k]) / 2.);
        let taille: V = std::array::from_fn(|k| super::maths::max(haut[k] - bas[k], 1e-6));
        let local = |v: V| std::array::from_fn(|k| (v[k] - centre[k]) / taille[k]);
        let mut locaux = Vec::with_capacity(triangles.len());
        for t in triangles {
            super::maths::face(&mut locaux, local(t[0]), local(t[1]), local(t[2]));
        }
        Some(Self {
            nom,
            centre,
            taille,
            triangles: locaux,
        })
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Surface {
    Terrain,
    Eau,
    Panorama,
}
/// Nappe de triangles : position, normale, coordonnées (u, v, w), matière et couleur par sommet.
#[derive(Clone, Debug)]
pub struct Nappe {
    pub sommets: Vec<f32>,
    pub indices: Vec<u32>,
    pub centre: V,
    pub rayon: f64,
    /// Premier indice des triangles qui portent de l'herbe.
    pub herbe: Vec<u32>,
    pub surface: Surface,
}
/// Nombres par sommet d'une [`Nappe`].
pub const FLOTTANTS: usize = 13;
