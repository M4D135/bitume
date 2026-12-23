//! Palettes des paysages et leur variante photographique.
use super::super::calcul::{Vecteur, lisse};
use super::super::lieux::destinations;
use super::super::ovale;
use super::outils::melange;
use crate::circuit::{Maths, max, min};
use crate::export::vegetation::Richesse;
use std::f64::consts::PI;

/// Rectangle où les surfaces reçoivent la lumière du dehors.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct ZoneExterieure {
    pub x: f64,
    pub z: f64,
    pub w: f64,
    pub d: f64,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Atmosphere {
    pub ciel_haut: Vecteur,
    pub ciel_bas: Vecteur,
    pub brume: Vecteur,
    pub direction_soleil: Vecteur,
    pub couleur_soleil: Vecteur,
    pub ambiance: Vecteur,
    pub densite_brume: f64,
    pub vent: f64,
    pub biome: &'static str,
    pub zones_exterieures: Vec<ZoneExterieure>,
}
#[derive(Clone, Debug, PartialEq)]
pub struct Theme {
    pub atmosphere: Atmosphere,
    pub herbe: Vecteur,
    pub herbe_claire: Vecteur,
    pub terre: Vecteur,
    pub roche: Option<Vecteur>,
    pub sable: Option<Vecteur>,
    pub neige: Option<Vecteur>,
    /// Part de terre que l'herbe rase couvre entre les prairies.
    pub couvert: f64,
    pub relief: f64,
    pub echelle: f64,
    pub essence: Option<&'static str>,
    pub densite: f64,
    pub marge: f64,
    pub eau: Option<f64>,
    pub montagnes: bool,
    pub volcanique: bool,
    pub aride: bool,
    pub karstique: bool,
    pub baikal: bool,
    pub pacifique: bool,
    pub alizes: bool,
    /// Matières FERRO calculées : béton 22, roche 23 et métal peint 24.
    pub matieres: bool,
    pub asphalte: f64,
}

pub(super) const BETON: f64 = 22.;
pub(super) const ROCHE: f64 = 23.;
pub(super) const METAL_PEINT: f64 = 24.;
pub(super) const ASPHALTE: f64 = 21.;
/// Variantes du catalogue FERRO.
pub(super) const CALCAIRE: f64 = 23.25;
pub(super) const PLANCHES: f64 = 10.125;
pub(super) const GALVANISE: f64 = 0.25;

const PUBLICITES: [Vecteur; 8] = [
    [0.86, 0.12, 0.08],
    [0.98, 0.78, 0.10],
    [0.10, 0.28, 0.70],
    [0.06, 0.52, 0.30],
    [0.95, 0.95, 0.92],
    [0.08, 0.08, 0.09],
    [0.92, 0.40, 0.06],
    [0.40, 0.14, 0.55],
];
/// Couleur de panneau ; en mode organique, délavée de 20 % vers le gris.
pub(super) fn publicite(rang: usize, organique: bool) -> Vecteur {
    let b = PUBLICITES[rang % PUBLICITES.len()];
    if organique { delaver(b) } else { b }
}
/// Tôle des glissières : en mode organique, le blanc jaunit et la valeur baisse pour ne pas brûler au soleil bas.
pub(super) fn publicite_tole(rang: usize, organique: bool) -> Vecteur {
    let b = PUBLICITES[rang % PUBLICITES.len()];
    if !organique {
        return b;
    }
    let blanc = b[0] > 0.9 && b[1] > 0.9 && b[2] > 0.85;
    delaver(if blanc { [0.78, 0.77, 0.71] } else { b }).map(|v| v * 0.42)
}
fn delaver(b: Vecteur) -> Vecteur {
    let lum = (b[0] + b[1] + b[2]) / 3.;
    b.map(|v| v + (lum - v) * 0.20)
}

/// Hauteur et azimut, en degrés : 0° vers −z, 90° vers +x.
fn direction_soleil(m: Maths, [hauteur, azimut]: [f64; 2]) -> Vecteur {
    let (h, a) = (hauteur * PI / 180., azimut * PI / 180.);
    [m.sin(a) * m.cos(h), m.sin(h), -m.cos(a) * m.cos(h)]
}

/// Valeurs d'un paysage avant le calcul de la direction du soleil.
struct Modele {
    ciel: [Vecteur; 3],
    soleil: [f64; 2],
    couleur_soleil: Vecteur,
    ambiance: Vecteur,
    air: [f64; 2],
    sols: [Vecteur; 3],
    roche: Option<Vecteur>,
    sable: Option<Vecteur>,
    neige: Option<Vecteur>,
    relief: f64,
    echelle: f64,
    essence: Option<&'static str>,
    densite: f64,
    marge: f64,
    eau: Option<f64>,
}
#[rustfmt::skip]
fn modele(nom: &str) -> Option<(&'static str, Modele)> {
    Some(match nom {
        "foret" => ("foret", Modele {
            ciel: [[0.15, 0.35, 0.62], [0.66, 0.77, 0.85], [0.62, 0.70, 0.75]],
            soleil: [20., 120.], couleur_soleil: [1.32, 1.13, 0.90], ambiance: [0.30, 0.35, 0.38], air: [0.0011, 0.55],
            sols: [[0.19, 0.33, 0.10], [0.26, 0.40, 0.13], [0.25, 0.30, 0.12]], roche: None, sable: None, neige: None,
            relief: 26., echelle: 430., essence: Some("feuillu"), densite: 0.62, marge: 760., eau: None,
        }),
        "cote" => ("cote", Modele {
            ciel: [[0.11, 0.39, 0.72], [0.74, 0.84, 0.91], [0.70, 0.79, 0.86]],
            soleil: [20., 130.], couleur_soleil: [1.40, 1.20, 0.94], ambiance: [0.34, 0.38, 0.41], air: [0.0009, 0.85],
            sols: [[0.34, 0.40, 0.17], [0.42, 0.47, 0.21], [0.40, 0.40, 0.22]], roche: None, sable: Some([0.80, 0.72, 0.52]), neige: None,
            relief: 14., echelle: 380., essence: Some("pin"), densite: 0.38, marge: 820., eau: Some(-4.),
        }),
        "montagne" => ("montagne", Modele {
            ciel: [[0.09, 0.29, 0.62], [0.62, 0.74, 0.87], [0.67, 0.75, 0.83]],
            soleil: [18., 55.], couleur_soleil: [1.30, 1.19, 1.02], ambiance: [0.32, 0.37, 0.43], air: [0.00075, 0.7],
            sols: [[0.21, 0.33, 0.14], [0.29, 0.40, 0.17], [0.28, 0.31, 0.17]], roche: Some([0.47, 0.46, 0.43]), sable: None, neige: Some([0.94, 0.96, 0.99]),
            relief: 44., echelle: 520., essence: Some("conifere"), densite: 0.5, marge: 1050., eau: None,
        }),
        "islande" => ("islande", Modele {
            ciel: [[0.12, 0.25, 0.43], [0.66, 0.73, 0.77], [0.54, 0.62, 0.67]],
            soleil: [19., 232.], couleur_soleil: [1.12, 1.17, 1.22], ambiance: [0.31, 0.36, 0.41], air: [0.00062, 1.05],
            sols: [[0.19, 0.26, 0.105], [0.31, 0.39, 0.16], [0.095, 0.105, 0.115]], roche: Some([0.14, 0.15, 0.165]), sable: None, neige: None,
            relief: 42., echelle: 300., essence: None, densite: 0., marge: 1050., eau: None,
        }),
        "desert" => ("desert", Modele {
            ciel: [[0.12, 0.33, 0.60], [0.88, 0.76, 0.56], [0.74, 0.58, 0.39]],
            soleil: [20., 61.], couleur_soleil: [1.43, 1.16, 0.82], ambiance: [0.40, 0.34, 0.29], air: [0.00055, 0.8],
            sols: [[0.63, 0.39, 0.18], [0.78, 0.56, 0.29], [0.56, 0.29, 0.13]], roche: Some([0.43, 0.19, 0.09]), sable: Some([0.80, 0.61, 0.36]), neige: None,
            relief: 34., echelle: 390., essence: None, densite: 0., marge: 1050., eau: None,
        }),
        "asie" => ("asie", Modele {
            ciel: [[0.10, 0.31, 0.43], [0.69, 0.81, 0.77], [0.51, 0.66, 0.63]],
            soleil: [19., 205.], couleur_soleil: [1.20, 1.24, 1.06], ambiance: [0.30, 0.39, 0.36], air: [0.00056, 0.45],
            sols: [[0.13, 0.35, 0.24], [0.30, 0.48, 0.30], [0.24, 0.31, 0.22]], roche: Some([0.52, 0.57, 0.53]), sable: None, neige: None,
            relief: 24., echelle: 370., essence: Some("feuillu"), densite: 0.28, marge: 1120., eau: None,
        }),
        "baikal" => ("baikal", Modele {
            ciel: [[0.12, 0.31, 0.54], [0.70, 0.80, 0.85], [0.60, 0.70, 0.76]],
            soleil: [20., 300.], couleur_soleil: [1.22, 1.18, 1.08], ambiance: [0.31, 0.37, 0.41], air: [0.0007, 0.65],
            sols: [[0.20, 0.32, 0.17], [0.34, 0.42, 0.23], [0.30, 0.32, 0.25]], roche: Some([0.45, 0.46, 0.44]), sable: Some([0.42, 0.45, 0.43]), neige: None,
            relief: 30., echelle: 470., essence: Some("conifere"), densite: 0.48, marge: 1050., eau: Some(-8.),
        }),
        "pacifique" => ("pacifique", Modele {
            ciel: [[0.12, 0.32, 0.54], [0.73, 0.82, 0.85], [0.59, 0.70, 0.73]],
            soleil: [20., 55.], couleur_soleil: [1.36, 1.19, 0.93], ambiance: [0.31, 0.37, 0.40], air: [0.00048, 0.95],
            sols: [[0.30, 0.40, 0.16], [0.44, 0.56, 0.20], [0.37, 0.29, 0.20]], roche: Some([0.40, 0.36, 0.31]), sable: Some([0.23, 0.27, 0.27]), neige: None,
            relief: 31., echelle: 410., essence: Some("conifere"), densite: 0.35, marge: 1120., eau: Some(-58.),
        }),
        _ => return None,
    })
}
impl Theme {
    /// Palette d'un paysage du noyau, `None` pour une destination ou un nom inconnu.
    pub fn du_noyau(nom: &str, m: Maths) -> Option<Self> {
        if nom == "ovale" {
            return Some(Self::ovale());
        }
        let (biome, t) = modele(nom)?;
        Some(Self {
            atmosphere: Atmosphere {
                ciel_haut: t.ciel[0],
                ciel_bas: t.ciel[1],
                brume: t.ciel[2],
                direction_soleil: direction_soleil(m, t.soleil),
                couleur_soleil: t.couleur_soleil,
                ambiance: t.ambiance,
                densite_brume: t.air[0],
                vent: t.air[1],
                biome,
                zones_exterieures: Vec::new(),
            },
            herbe: t.sols[0],
            herbe_claire: t.sols[1],
            terre: t.sols[2],
            roche: t.roche,
            sable: t.sable,
            neige: t.neige,
            couvert: 0.,
            relief: t.relief,
            echelle: t.echelle,
            essence: t.essence,
            densite: t.densite,
            marge: t.marge,
            eau: t.eau,
            montagnes: biome == "montagne",
            volcanique: biome == "islande",
            aride: biome == "desert",
            karstique: biome == "asie",
            baikal: biome == "baikal",
            pacifique: biome == "pacifique",
            alizes: false,
            matieres: false,
            asphalte: f64::NAN,
        })
    }
    fn ovale() -> Self {
        let t = &ovale::THEME;
        Self {
            atmosphere: Atmosphere {
                ciel_haut: t.ciel_haut,
                ciel_bas: t.ciel_bas,
                brume: t.brume,
                direction_soleil: t.soleil,
                couleur_soleil: t.couleur_soleil,
                ambiance: t.ambiance,
                densite_brume: t.densite_brume,
                vent: t.vent,
                biome: t.biome,
                zones_exterieures: Vec::new(),
            },
            herbe: t.herbe,
            herbe_claire: t.herbe_claire,
            terre: t.terre,
            roche: Some(t.roche),
            sable: Some(t.sable),
            neige: None,
            couvert: 0.,
            relief: t.relief,
            echelle: t.echelle,
            essence: None,
            densite: t.densite,
            marge: t.marge,
            eau: Some(t.eau),
            montagnes: false,
            volcanique: false,
            aride: false,
            karstique: false,
            baikal: false,
            pacifique: false,
            alizes: true,
            matieres: false,
            asphalte: f64::NAN,
        }
    }
    /// Palette d'une destination de `lieux`.
    pub fn destination(nom: &str, m: Maths) -> Option<Self> {
        let t = destinations::theme(nom)?;
        Some(Self {
            atmosphere: Atmosphere {
                ciel_haut: t.ciel_haut,
                ciel_bas: t.ciel_bas,
                brume: t.brume,
                direction_soleil: t.direction_soleil(m),
                couleur_soleil: t.couleur_soleil,
                ambiance: t.ambiance,
                densite_brume: t.densite_brume,
                vent: t.vent,
                biome: t.biome,
                zones_exterieures: Vec::new(),
            },
            herbe: t.herbe,
            herbe_claire: t.herbe_claire,
            terre: t.terre,
            roche: Some(t.roche),
            sable: Some(t.sable),
            neige: Some(t.neige),
            couvert: 0.,
            relief: t.relief,
            echelle: t.echelle,
            essence: t.essence,
            densite: t.densite,
            marge: t.marge,
            eau: t.eau,
            montagnes: t.montagnes,
            volcanique: false,
            aride: t.aride,
            karstique: false,
            baikal: false,
            pacifique: t.pacifique,
            alizes: false,
            matieres: false,
            asphalte: f64::NAN,
        })
    }
    pub fn nomme(nom: &str, m: Maths) -> Option<Self> {
        Self::du_noyau(nom, m).or_else(|| Self::destination(nom, m))
    }
    /// Albédos plus profonds et vrai rapport du soleil à l'ombre, pour le mode organique.
    pub fn photo(mut self, nom: &str) -> Self {
        let Some(p) = palette_photo(nom).or_else(|| palette_photo(self.atmosphere.biome)) else {
            return self;
        };
        [self.herbe, self.herbe_claire, self.terre] = p.sols;
        self.roche = p.roche.or(self.roche);
        self.sable = p.sable.or(self.sable);
        self.neige = p.neige.or(self.neige);
        if p.couvert != 0. {
            self.couvert = p.couvert;
        }
        let a = &mut self.atmosphere;
        [a.ciel_haut, a.ciel_bas, a.brume] = p.ciel;
        a.couleur_soleil = p.soleil;
        a.ambiance = p.ambiance;
        a.densite_brume = p.densite_brume;
        self
    }
    /// Matière de l'enrobé du ruban : le tapis fin sur l'asphalte FERRO.
    pub(super) fn asphalte_route(&self) -> f64 {
        if self.asphalte == ASPHALTE {
            21.125
        } else {
            self.asphalte
        }
    }
    pub fn roche_ou_nan(&self) -> Vecteur {
        self.roche.unwrap_or([f64::NAN; 3])
    }
    pub fn sable_ou_nan(&self) -> Vecteur {
        self.sable.unwrap_or([f64::NAN; 3])
    }
}

struct Photo {
    sols: [Vecteur; 3],
    roche: Option<Vecteur>,
    sable: Option<Vecteur>,
    neige: Option<Vecteur>,
    couvert: f64,
    ciel: [Vecteur; 3],
    soleil: Vecteur,
    ambiance: Vecteur,
    densite_brume: f64,
}
#[rustfmt::skip]
fn palette_photo(nom: &str) -> Option<Photo> {
    Some(match nom {
        "foret" => Photo {
            sols: [[0.082, 0.185, 0.046], [0.142, 0.255, 0.072], [0.112, 0.118, 0.050]], roche: None, sable: None, neige: None, couvert: 0.,
            ciel: [[0.08, 0.25, 0.56], [0.52, 0.67, 0.80], [0.50, 0.61, 0.70]], soleil: [1.62, 1.38, 1.06], ambiance: [0.19, 0.23, 0.27], densite_brume: 0.00088,
        },
        "cote" => Photo {
            sols: [[0.135, 0.215, 0.072], [0.205, 0.275, 0.102], [0.235, 0.19, 0.115]], roche: None, sable: Some([0.55, 0.47, 0.32]), neige: None, couvert: 0.,
            ciel: [[0.06, 0.27, 0.64], [0.56, 0.72, 0.86], [0.54, 0.67, 0.79]], soleil: [1.72, 1.46, 1.12], ambiance: [0.21, 0.25, 0.30], densite_brume: 0.00072,
        },
        "montagne" => Photo {
            sols: [[0.092, 0.195, 0.058], [0.162, 0.265, 0.085], [0.155, 0.13, 0.085]], roche: Some([0.21, 0.215, 0.228]), sable: None, neige: Some([0.84, 0.88, 0.94]), couvert: 0.,
            ciel: [[0.05, 0.20, 0.54], [0.48, 0.64, 0.82], [0.52, 0.63, 0.75]], soleil: [1.62, 1.46, 1.24], ambiance: [0.19, 0.24, 0.30], densite_brume: 0.00062,
        },
        "baikal" => Photo {
            sols: [[0.095, 0.185, 0.080], [0.165, 0.255, 0.115], [0.165, 0.16, 0.12]], roche: Some([0.22, 0.23, 0.245]), sable: Some([0.26, 0.28, 0.27]), neige: None, couvert: 0.72,
            ciel: [[0.06, 0.21, 0.48], [0.54, 0.68, 0.78], [0.48, 0.60, 0.69]], soleil: [1.54, 1.46, 1.30], ambiance: [0.19, 0.24, 0.29], densite_brume: 0.00058,
        },
        "pacifique" => Photo {
            sols: [[0.125, 0.195, 0.078], [0.215, 0.265, 0.115], [0.175, 0.125, 0.075]], roche: Some([0.22, 0.205, 0.19]), sable: Some([0.15, 0.18, 0.18]), neige: None, couvert: 0.,
            ciel: [[0.07, 0.23, 0.48], [0.56, 0.70, 0.78], [0.49, 0.61, 0.67]], soleil: [1.64, 1.42, 1.09], ambiance: [0.19, 0.24, 0.28], densite_brume: 0.00042,
        },
        "asie" => Photo {
            sols: [[0.068, 0.205, 0.125], [0.155, 0.295, 0.165], [0.135, 0.165, 0.115]], roche: Some([0.28, 0.31, 0.29]), sable: None, neige: None, couvert: 0.,
            ciel: [[0.06, 0.22, 0.38], [0.54, 0.69, 0.68], [0.44, 0.58, 0.57]], soleil: [1.50, 1.50, 1.24], ambiance: [0.19, 0.26, 0.25], densite_brume: 0.00048,
        },
        "islande" => Photo {
            sols: [[0.105, 0.165, 0.058], [0.175, 0.24, 0.092], [0.065, 0.072, 0.080]], roche: Some([0.105, 0.112, 0.125]), sable: None, neige: None, couvert: 0.,
            ciel: [[0.07, 0.17, 0.36], [0.50, 0.60, 0.67], [0.44, 0.52, 0.59]], soleil: [1.44, 1.46, 1.48], ambiance: [0.20, 0.24, 0.29], densite_brume: 0.00052,
        },
        "desert" => Photo {
            sols: [[0.42, 0.24, 0.10], [0.56, 0.37, 0.17], [0.38, 0.18, 0.08]], roche: Some([0.30, 0.13, 0.06]), sable: Some([0.58, 0.42, 0.23]), neige: None, couvert: 0.,
            ciel: [[0.045, 0.205, 0.60], [0.66, 0.68, 0.66], [0.60, 0.54, 0.44]], soleil: [1.72, 1.38, 0.96], ambiance: [0.24, 0.21, 0.18], densite_brume: 0.00046,
        },
        "sierra" => Photo {
            sols: [[0.34, 0.22, 0.095], [0.48, 0.33, 0.15], [0.36, 0.17, 0.085]], roche: Some([0.32, 0.14, 0.075]), sable: Some([0.54, 0.39, 0.22]), neige: None, couvert: 0.,
            ciel: [[0.045, 0.205, 0.58], [0.64, 0.67, 0.66], [0.58, 0.53, 0.45]], soleil: [1.70, 1.38, 0.98], ambiance: [0.23, 0.20, 0.18], densite_brume: 0.00046,
        },
        "fjord" => Photo {
            sols: [[0.09, 0.18, 0.065], [0.155, 0.245, 0.095], [0.14, 0.135, 0.105]], roche: Some([0.19, 0.205, 0.225]), sable: None, neige: None, couvert: 0.72,
            ciel: [[0.06, 0.20, 0.46], [0.52, 0.66, 0.76], [0.47, 0.58, 0.67]], soleil: [1.52, 1.44, 1.28], ambiance: [0.19, 0.24, 0.29], densite_brume: 0.00052,
        },
        "corail" => Photo {
            sols: [[0.085, 0.22, 0.085], [0.16, 0.29, 0.115], [0.21, 0.175, 0.105]], roche: None, sable: Some([0.60, 0.54, 0.38]), neige: None, couvert: 0.,
            ciel: [[0.05, 0.28, 0.64], [0.56, 0.74, 0.85], [0.52, 0.68, 0.78]], soleil: [1.70, 1.48, 1.15], ambiance: [0.21, 0.26, 0.30], densite_brume: 0.00055,
        },
        "ovale" => Photo {
            sols: [[0.072, 0.248, 0.054], [0.142, 0.345, 0.086], [0.155, 0.132, 0.072]], roche: Some([0.24, 0.245, 0.235]), sable: Some([0.73, 0.67, 0.49]), neige: None, couvert: 0.,
            ciel: [[0.055, 0.27, 0.66], [0.58, 0.75, 0.87], [0.54, 0.69, 0.80]], soleil: [1.74, 1.47, 1.12], ambiance: [0.22, 0.26, 0.31], densite_brume: 0.00058,
        },
        _ => return None,
    })
}

const NUANCE_SOL_NU: Vecteur = [1.10, 0.86, 0.96];
/// Couleur du sol sous les prairies, à distance : pousse, poches de fleurs et bosquets.
pub(super) fn couleur_prairie(th: &Theme, couleur: Vecteur, habitat: &Richesse) -> Vecteur {
    if th.aride {
        return couleur;
    }
    if th.volcanique {
        return melange(
            couleur,
            th.herbe_claire,
            lisse(0.22, 0.85, habitat.herbe) * 0.82,
        );
    }
    if th.karstique {
        return melange(
            couleur,
            th.herbe_claire,
            lisse(0.30, 0.90, habitat.herbe) * 0.18,
        );
    }
    if th.pacifique {
        return melange(
            melange(th.terre, th.herbe_claire, 0.66),
            [0.20, 0.28, 0.16],
            lisse(0.05, 0.70, habitat.boisement) * 0.88,
        );
    }
    let ras = th.couvert;
    let pousse = ras + (1. - ras) * lisse(0.02, 0.85, habitat.herbe);
    let fleurs = habitat.fleurs * 0.14;
    let fleur: Vecteur = match th.essence {
        Some("pin") => [0.73, 0.64, 0.35],
        Some("conifere") => [0.53, 0.44, 0.61],
        _ => [0.66, 0.55, 0.29],
    };
    std::array::from_fn(|k| {
        let nu = th.terre[k] * NUANCE_SOL_NU[k];
        let riche = th.herbe[k] * 0.75 + th.herbe_claire[k] * 0.25;
        let sol = nu + (riche - nu) * pousse;
        couleur[k] * 0.15 + (sol + (fleur[k] - sol) * fleurs) * 0.85
    })
}

/// Saison du décor.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Periode {
    Printemps,
    /// Aussi la saison d'un réglage absent ou inconnu.
    #[default]
    Ete,
    Automne,
    Hiver,
}
impl Periode {
    pub fn nom(self) -> &'static str {
        ["printemps", "ete", "automne", "hiver"][self as usize]
    }
    pub fn lire(nom: &str) -> Self {
        match nom {
            "printemps" => Self::Printemps,
            "automne" => Self::Automne,
            "hiver" => Self::Hiver,
            _ => Self::Ete,
        }
    }
}
/// Saison d'un paysage.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Profil {
    pub id: Periode,
    pub theme: &'static str,
    pub neige: bool,
    pub feuilles: bool,
    pub faune: f64,
    pub soleil: f64,
    pub teinte_soleil: Vecteur,
}
/// Famille de pigments que la saison déplace.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Famille {
    Sol,
    /// Ni sol ni plante : tout autre nom de l'original.
    Pierre,
    /// Persistant, sauf en forêt et en Asie.
    Feuillage,
    Caduc,
    Persistant,
    Fleurs,
}
const SEC: Vecteur = [0.24, 0.27, 0.095];

fn bruit_saison(x: f64, z: f64, sel: u32) -> f64 {
    let (px, pz) = ((x * 0.8 - z * 0.6) / 73., (x * 0.6 + z * 0.8) / 73.);
    let (ix, iz) = (px.floor(), pz.floor());
    let (fx, fz) = (px - ix, pz - iz);
    let u = fx * fx * (3. - 2. * fx);
    let v = fz * fz * (3. - 2. * fz);
    let hache = |a: f64, b: f64| {
        let h = (a as i64 as u32).wrapping_mul(374_761_393)
            ^ (b as i64 as u32).wrapping_mul(668_265_263)
            ^ sel;
        let h = (h ^ (h >> 13)).wrapping_mul(1_274_126_177);
        super::super::calcul::fraction(h ^ (h >> 16))
    };
    let (a, b) = (hache(ix, iz), hache(ix + 1., iz));
    let (c, d) = (hache(ix, iz + 1.), hache(ix + 1., iz + 1.));
    a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
impl Profil {
    pub fn nouveau(id: Periode, theme: &str) -> Self {
        let theme = match theme {
            "corail" | "ovale" | "cote" => "cote",
            "montagne" => "montagne",
            "islande" => "islande",
            "desert" => "desert",
            "asie" => "asie",
            "pacifique" => "pacifique",
            "baikal" => "baikal",
            _ => "foret",
        };
        let (soleil, teinte_soleil, faune) = match id {
            Periode::Printemps => (1.04, [1., 1.01, 1.02], 1.),
            Periode::Ete => (1.18, [1.04, 1.01, 0.94], 0.85),
            Periode::Automne => (0.93, [1.05, 0.97, 0.87], 0.48),
            Periode::Hiver => (0.87, [0.94, 1., 1.07], 0.28),
        };
        let neige = id == Periode::Hiver && theme != "cote";
        Self {
            id,
            theme,
            neige,
            feuilles: id == Periode::Automne
                && matches!(theme, "foret" | "montagne" | "asie" | "baikal"),
            faune: if neige || matches!(theme, "islande" | "desert") {
                0.
            } else {
                faune
            },
            soleil,
            teinte_soleil,
        }
    }
    /// Pigment `base` vu à cette saison au point (x, z).
    pub fn teinte(
        &self,
        famille: Famille,
        base: Vecteur,
        x: f64,
        z: f64,
        habitat: Option<&Richesse>,
    ) -> Vecteur {
        let n = bruit_saison(x, z, 139);
        let nuance = bruit_saison(x + 197., z - 311., 277);
        let feuillage = matches!(
            famille,
            Famille::Feuillage | Famille::Caduc | Famille::Persistant
        );
        let fleurs = famille == Famille::Fleurs;
        let caduc = famille == Famille::Caduc
            || famille == Famille::Feuillage && matches!(self.theme, "foret" | "asie");
        let (cible, part): (Vecteur, f64) = if self.neige {
            let part = if feuillage {
                0.55 + 0.32 * n
            } else if famille == Famille::Sol {
                0.93 + 0.04 * n
            } else {
                0.78 + 0.12 * n
            };
            ([0.91, 0.94, 0.97], part)
        } else if self.theme == "islande" {
            let mousse = max(0., min(1., (base[1] - base[0]) * 8.));
            let cible = match self.id {
                Periode::Printemps => [0.25, 0.36, 0.14],
                Periode::Automne => [0.33, 0.29, 0.13],
                _ => [0.31, 0.36, 0.17],
            };
            let part = if self.id == Periode::Automne {
                0.35
            } else {
                0.16
            };
            (cible, mousse * part)
        } else if self.theme == "desert" {
            let cible = match self.id {
                Periode::Printemps => [0.67, 0.45, 0.25],
                Periode::Automne => [0.59, 0.32, 0.14],
                _ => [0.82, 0.59, 0.31],
            };
            let part = if self.id == Periode::Ete { 0.10 } else { 0.06 };
            (cible, part + 0.04 * n)
        } else {
            match self.id {
                Periode::Printemps if caduc => {
                    let floraison = lisse(0.38, 0.72, n + habitat.map_or(0., |h| h.fleurs) * 0.24);
                    let cible = if nuance < 0.5 {
                        [0.96, 0.94, 0.88]
                    } else {
                        [0.96, 0.64, 0.76]
                    };
                    (cible, floraison * 0.94)
                }
                Periode::Printemps if feuillage => (
                    [
                        base[0] * 0.88,
                        min(1., base[1] * 1.22 + 0.025),
                        base[2] * 0.94,
                    ],
                    0.30,
                ),
                Periode::Printemps if fleurs => ([0.96, 0.64, 0.76], 0.42),
                Periode::Printemps => (
                    [base[0] * 0.88, min(1., base[1] * 1.16), base[2] * 0.91],
                    0.40,
                ),
                Periode::Ete => {
                    let part = if caduc {
                        0.10 + 0.10 * n
                    } else if feuillage {
                        0.04 + 0.05 * n
                    } else if fleurs {
                        0.10
                    } else {
                        0.09 + 0.09 * n + habitat.map_or(0., |h| (1. - h.herbe) * 0.06)
                    };
                    (SEC, part)
                }
                Periode::Automne if caduc => {
                    let f = 0.92 + 0.16 * nuance;
                    ([0.68 * f, 0.30 * f, 0.075 * f], 0.84 + 0.12 * nuance)
                }
                Periode::Automne if feuillage => {
                    if self.theme == "foret" {
                        ([base[1] * 0.34, base[1] * 0.36, base[1] * 0.16], 0.85)
                    } else {
                        ([base[0] * 0.96, base[1] * 0.92, base[2] * 1.03], 0.55)
                    }
                }
                Periode::Automne if fleurs => (SEC, 0.30),
                Periode::Automne => {
                    let f = if self.theme == "foret" { 0.58 } else { 1. };
                    let seche = [base[1] * 0.62 * f, base[1] * 0.62 * f, base[1] * 0.18 * f];
                    (seche, 0.72 + 0.14 * nuance)
                }
                Periode::Hiver => ([0.25, 0.32, 0.28], if feuillage { 0.13 } else { 0.20 }),
            }
        };
        std::array::from_fn(|k| max(0., min(1., base[k] + (cible[k] - base[k]) * part)))
    }
    pub(super) fn atmosphere(&self, base: &Atmosphere) -> Atmosphere {
        let mut a = base.clone();
        a.couleur_soleil =
            std::array::from_fn(|k| base.couleur_soleil[k] * self.soleil * self.teinte_soleil[k]);
        if self.neige {
            a.ambiance = std::array::from_fn(|k| base.ambiance[k] * [1.08, 1.12, 1.18][k]);
            a.brume = std::array::from_fn(|k| base.brume[k] * 0.65 + [0.77, 0.83, 0.89][k] * 0.35);
        }
        a
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn tous_les_paysages_ont_une_palette() {
        let noms = [
            "ovale",
            "foret",
            "cote",
            "montagne",
            "islande",
            "desert",
            "asie",
            "baikal",
            "pacifique",
            "fjord",
            "carpates",
            "ecosse",
            "sierra",
            "corail",
            "andes",
        ];
        for nom in noms {
            let t = Theme::nomme(nom, Maths::V8).expect(nom);
            assert_ne!(t.clone().photo(nom).herbe, t.herbe);
        }
        assert!(Theme::nomme("lune", Maths::V8).is_none());
    }
    #[test]
    fn neige_partout_sauf_au_sud() {
        assert!(Profil::nouveau(Periode::Hiver, "sierra").neige);
        assert!(!Profil::nouveau(Periode::Hiver, "corail").neige);
        assert_eq!(Periode::lire("juillet"), Periode::Ete);
    }
}
