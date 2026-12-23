//! Bestiaire : corps, robes, effectifs et habitats des espèces, et leur répartition par paysage.
use super::formes::V3;
use super::quadrupedes::{Cornes, Genre};

/// Couleur linéaire.
pub type Rgb = V3;
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Saison {
    Printemps,
    Ete,
    Automne,
    Hiver,
}
impl Saison {
    /// Ordre des quatre peuplements d'un circuit.
    pub const TOUTES: [Self; 4] = [Self::Printemps, Self::Ete, Self::Automne, Self::Hiver];
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Famille {
    Troupeau,
    Terrier,
    Echassier,
    Coureur,
    /// Rapaces en ascendance thermique.
    Plane,
    Cotier,
    Migrateur,
    Marin,
}
impl Famille {
    pub fn au_sol(self) -> bool {
        matches!(
            self,
            Self::Troupeau | Self::Terrier | Self::Echassier | Self::Coureur
        )
    }
}
/// Morphologie employée par une espèce.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Corps {
    Quadrupede(&'static str),
    Oiseau(&'static str),
    Baleine,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pelage {
    pub torse: &'static [Rgb],
    pub cou: &'static [Rgb],
    pub tete: Rgb,
    pub pattes: Rgb,
    pub bas: Rgb,
    pub queue: Rgb,
    pub cornes: Rgb,
    /// À défaut, la crinière prend la couleur du cou.
    pub crins: Option<Rgb>,
}
impl Pelage {
    const fn nouveau(
        torse: &'static [Rgb],
        cou: &'static [Rgb],
        tete: Rgb,
        pattes: Rgb,
        bas: Rgb,
        queue: Rgb,
    ) -> Self {
        Self {
            torse,
            cou,
            tete,
            pattes,
            bas,
            queue,
            cornes: [0.; 3],
            crins: None,
        }
    }
    const fn cornes(self, cornes: Rgb) -> Self {
        Self { cornes, ..self }
    }
    const fn crins(self, crins: Rgb) -> Self {
        Self {
            crins: Some(crins),
            ..self
        }
    }
}
/// Une part absente prend la couleur du corps.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Plumage {
    pub corps: Rgb,
    pub ailes: Option<Rgb>,
    pub bout: Option<Rgb>,
    pub cou: Option<Rgb>,
    pub tete: Option<Rgb>,
    pub bec: Option<Rgb>,
    pub pattes: Option<Rgb>,
    pub dos: Option<Rgb>,
    pub plumes: Option<Rgb>,
}
const PLUMAGE: Plumage = Plumage {
    corps: [0.; 3],
    ailes: None,
    bout: None,
    cou: None,
    tete: None,
    bec: None,
    pattes: None,
    dos: None,
    plumes: None,
};
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Robes {
    Pelages(&'static [Pelage]),
    Plumages(&'static [Plumage]),
    /// Peau, marbrures et caudale.
    Baleine([Rgb; 3]),
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Male {
    pub part: f64,
    pub echelle: f64,
    pub cou: Option<&'static [Rgb]>,
    pub sans_bois_au: Option<Saison>,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Jeunes {
    pub part: f64,
    pub echelle: f64,
    pub saisons: &'static [Saison],
    pub pelage: Option<Pelage>,
}
/// Terrain qu'une espèce accepte.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Habitat {
    /// Distance au bord de la piste.
    pub d: [f64; 2],
    /// Pente : composante verticale de la normale.
    pub ny: [f64; 2],
    /// Profondeur d'eau.
    pub eau: [f64; 2],
    /// Arbres voisins.
    pub arbres: [f64; 2],
    /// Étendue d'un groupe et écart entre groupes de même espèce.
    pub rayon: f64,
    pub espace: f64,
    /// Bande de rivage étroite.
    pub etroit: bool,
    pub marge: f64,
    /// Largeur des abords habités, comptée depuis le bord.
    pub bande: Option<f64>,
}
const HABITAT: Habitat = Habitat {
    d: [0.; 2],
    ny: [0., 1.],
    eau: [0.; 2],
    arbres: [0., 255.],
    rayon: 0.,
    espace: 0.,
    etroit: false,
    marge: 2.,
    bande: None,
};
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Espece {
    pub cle: &'static str,
    pub corps: Corps,
    pub famille: Famille,
    pub robes: Robes,
    pub hiver: Option<&'static [Pelage]>,
    pub echelle: f64,
    pub crin_epais: bool,
    pub cornes: Option<Cornes>,
    pub cornes_deux_sexes: bool,
    pub male: Option<Male>,
    pub jeunes: Option<Jeunes>,
    pub taille: [f64; 2],
    pub effectif: [f64; 2],
    /// Saisons de présence.
    pub saisons: &'static [Saison],
    pub fuite: f64,
    pub altitude: [f64; 2],
    pub habitat: Habitat,
}
const ESPECE: Espece = Espece {
    cle: "",
    corps: Corps::Baleine,
    famille: Famille::Troupeau,
    robes: Robes::Pelages(&[]),
    hiver: None,
    echelle: 1.,
    crin_epais: false,
    cornes: None,
    cornes_deux_sexes: false,
    male: None,
    jeunes: None,
    taille: [0.95, 1.05],
    effectif: [1., 1.],
    saisons: &Saison::TOUTES,
    fuite: 0.,
    altitude: [0.; 2],
    habitat: HABITAT,
};

/// Espèces d'un paysage et largeur de ses abords habités.
pub fn biome(theme: &str) -> Option<(&'static [&'static str], f64)> {
    Some(match theme {
        "marseille" => (&["goelandPose", "goeland"], 40.),
        "ovale" => (&["goelandPose", "aigrette", "pelican"], 46.),
        "corail" => (&["goelandPose", "aigrette", "pelican"], 45.),
        "fjord" => (&["cerf", "mouton", "aigle"], 42.),
        "sierra" => (&["wapiti", "urubu"], 42.),
        "foret" => (&["cerf", "sanglier", "buse"], 38.),
        "cote" => (&["camarguais", "flamant", "goeland"], 50.),
        "montagne" => (&["bouquetin", "marmotte", "aigle"], 42.),
        "islande" => (&["islandais", "mouton", "oie"], 42.),
        "desert" => (&["girafe", "oryx", "autruche", "vautour"], 42.),
        "asie" => (&["buffle", "aigrette", "milan"], 38.),
        "pacifique" => (&["wapiti", "pelican", "baleine", "urubu"], 42.),
        "baikal" => (&["cerf", "sanglier", "aigle", "oie"], 42.),
        _ => return None,
    })
}
pub const ESPECES: [Espece; 24] = [
    Espece {
        cle: "cerf",
        corps: Corps::Quadrupede("cervide"),
        famille: Famille::Troupeau,
        robes: Robes::Pelages(&[Pelage::nouveau(
            &[[0.43, 0.27, 0.15], [0.8, 0.7, 0.52]],
            &[[0.37, 0.24, 0.14]],
            [0.42, 0.28, 0.17],
            [0.36, 0.24, 0.14],
            [0.27, 0.19, 0.12],
            [0.62, 0.52, 0.38],
        )
        .cornes([0.56, 0.48, 0.37])]),
        effectif: [4., 7.],
        cornes: Some(Cornes {
            genre: Genre::Bois,
            taille: 0.82,
            femelle: None,
        }),
        hiver: Some(&[Pelage::nouveau(
            &[[0.33, 0.27, 0.21], [0.74, 0.66, 0.52]],
            &[[0.27, 0.22, 0.17]],
            [0.34, 0.27, 0.2],
            [0.29, 0.23, 0.17],
            [0.22, 0.18, 0.14],
            [0.58, 0.5, 0.4],
        )
        .cornes([0.56, 0.48, 0.37])]),
        male: Some(Male {
            part: 0.25,
            echelle: 1.12,
            cou: Some(&[[0.27, 0.17, 0.1]]),
            sans_bois_au: Some(Saison::Printemps),
        }),
        jeunes: Some(Jeunes {
            part: 0.2,
            echelle: 0.62,
            saisons: &[Saison::Ete],
            pelage: None,
        }),
        taille: [0.92, 1.06],
        fuite: 85.,
        habitat: Habitat {
            d: [45., 230.],
            ny: [0.9, 1.],
            eau: [-1e9, -0.6],
            arbres: [1., 40.],
            rayon: 22.,
            espace: 320.,
            ..HABITAT
        },
        ..ESPECE
    },
    Espece {
        cle: "sanglier",
        corps: Corps::Quadrupede("suide"),
        famille: Famille::Troupeau,
        robes: Robes::Pelages(&[Pelage::nouveau(
            &[[0.2, 0.17, 0.14]],
            &[[0.19, 0.16, 0.13]],
            [0.24, 0.2, 0.16],
            [0.14, 0.12, 0.1],
            [0.1, 0.09, 0.08],
            [0.16, 0.14, 0.12],
        )
        .cornes([0.92, 0.88, 0.76])]),
        effectif: [4., 7.],
        cornes: Some(Cornes {
            genre: Genre::Defenses,
            taille: 1.,
            femelle: None,
        }),
        cornes_deux_sexes: true,
        jeunes: Some(Jeunes {
            part: 0.45,
            echelle: 0.5,
            saisons: &[Saison::Printemps, Saison::Ete],
            pelage: Some(Pelage::nouveau(
                &[[0.42, 0.3, 0.18]],
                &[[0.4, 0.29, 0.18]],
                [0.42, 0.31, 0.2],
                [0.3, 0.22, 0.14],
                [0.2, 0.15, 0.1],
                [0.3, 0.22, 0.14],
            )),
        }),
        taille: [0.9, 1.08],
        fuite: 55.,
        habitat: Habitat {
            d: [40., 170.],
            ny: [0.88, 1.],
            eau: [-1e9, -0.6],
            arbres: [4., 255.],
            rayon: 18.,
            espace: 300.,
            ..HABITAT
        },
        ..ESPECE
    },
    Espece {
        cle: "buse",
        corps: Corps::Oiseau("rapace"),
        famille: Famille::Plane,
        robes: Robes::Plumages(&[Plumage {
            corps: [0.36, 0.26, 0.17],
            ailes: Some([0.31, 0.23, 0.15]),
            bec: Some([0.25, 0.22, 0.18]),
            ..PLUMAGE
        }]),
        effectif: [1., 2.],
        altitude: [45., 120.],
        ..ESPECE
    },
    Espece {
        cle: "camarguais",
        corps: Corps::Quadrupede("equide"),
        famille: Famille::Troupeau,
        robes: Robes::Pelages(&[
            Pelage::nouveau(
                &[[0.84, 0.84, 0.81]],
                &[[0.83, 0.83, 0.8]],
                [0.8, 0.8, 0.77],
                [0.74, 0.74, 0.7],
                [0.5, 0.5, 0.48],
                [0.92, 0.92, 0.9],
            )
            .crins([0.93, 0.93, 0.91]),
            Pelage::nouveau(
                &[[0.74, 0.74, 0.72]],
                &[[0.72, 0.72, 0.7]],
                [0.66, 0.66, 0.64],
                [0.6, 0.6, 0.58],
                [0.36, 0.36, 0.35],
                [0.88, 0.88, 0.86],
            )
            .crins([0.9, 0.9, 0.88]),
        ]),
        effectif: [5., 8.],
        echelle: 0.94,
        jeunes: Some(Jeunes {
            part: 0.18,
            echelle: 0.6,
            saisons: &[Saison::Printemps, Saison::Ete],
            pelage: Some(
                Pelage::nouveau(
                    &[[0.24, 0.2, 0.17]],
                    &[[0.24, 0.2, 0.17]],
                    [0.22, 0.19, 0.16],
                    [0.2, 0.17, 0.14],
                    [0.12, 0.1, 0.09],
                    [0.18, 0.15, 0.13],
                )
                .crins([0.18, 0.15, 0.13]),
            ),
        }),
        taille: [0.95, 1.04],
        fuite: 60.,
        habitat: Habitat {
            d: [45., 300.],
            ny: [0.93, 1.],
            eau: [-6., -0.5],
            arbres: [0., 255.],
            rayon: 26.,
            espace: 300.,
            ..HABITAT
        },
        ..ESPECE
    },
    Espece {
        cle: "flamant",
        corps: Corps::Oiseau("flamant"),
        famille: Famille::Echassier,
        robes: Robes::Plumages(&[Plumage {
            corps: [0.95, 0.62, 0.66],
            ailes: Some([0.93, 0.5, 0.55]),
            bout: Some([0.06, 0.05, 0.06]),
            cou: Some([0.96, 0.66, 0.7]),
            tete: Some([0.96, 0.7, 0.73]),
            bec: Some([0.92, 0.82, 0.8]),
            pattes: Some([0.88, 0.45, 0.48]),
            ..PLUMAGE
        }]),
        effectif: [8., 16.],
        taille: [0.9, 1.08],
        fuite: 90.,
        habitat: Habitat {
            d: [50., 420.],
            ny: [0.9, 1.],
            eau: [-0.3, 0.7],
            arbres: [0., 255.],
            rayon: 14.,
            espace: 160.,
            etroit: true,
            ..HABITAT
        },
        ..ESPECE
    },
    Espece {
        cle: "goeland",
        corps: Corps::Oiseau("goeland"),
        famille: Famille::Cotier,
        robes: Robes::Plumages(&[Plumage {
            corps: [0.94, 0.94, 0.93],
            ailes: Some([0.64, 0.67, 0.72]),
            bout: Some([0.07, 0.07, 0.08]),
            tete: Some([0.95, 0.95, 0.94]),
            bec: Some([0.95, 0.8, 0.2]),
            pattes: Some([0.86, 0.62, 0.55]),
            dos: Some([0.64, 0.67, 0.72]),
            ..PLUMAGE
        }]),
        effectif: [4., 7.],
        altitude: [6., 22.],
        ..ESPECE
    },
    Espece {
        cle: "bouquetin",
        corps: Corps::Quadrupede("caprin"),
        famille: Famille::Troupeau,
        robes: Robes::Pelages(&[Pelage::nouveau(
            &[[0.47, 0.41, 0.33], [0.76, 0.72, 0.64]],
            &[[0.44, 0.38, 0.31]],
            [0.45, 0.39, 0.32],
            [0.3, 0.26, 0.21],
            [0.2, 0.18, 0.15],
            [0.3, 0.26, 0.21],
        )
        .cornes([0.34, 0.3, 0.24])]),
        effectif: [3., 6.],
        cornes: Some(Cornes {
            genre: Genre::Cimeterre,
            taille: 0.78,
            femelle: Some(0.26),
        }),
        cornes_deux_sexes: true,
        hiver: Some(&[Pelage::nouveau(
            &[[0.36, 0.31, 0.25], [0.66, 0.62, 0.55]],
            &[[0.33, 0.28, 0.23]],
            [0.36, 0.31, 0.25],
            [0.24, 0.2, 0.17],
            [0.17, 0.15, 0.13],
            [0.24, 0.2, 0.17],
        )
        .cornes([0.34, 0.3, 0.24])]),
        male: Some(Male {
            part: 0.4,
            echelle: 1.14,
            cou: Some(&[[0.36, 0.31, 0.25]]),
            sans_bois_au: None,
        }),
        jeunes: Some(Jeunes {
            part: 0.15,
            echelle: 0.6,
            saisons: &[Saison::Ete],
            pelage: None,
        }),
        taille: [0.92, 1.06],
        fuite: 55.,
        habitat: Habitat {
            d: [60., 420.],
            ny: [0.5, 0.93],
            eau: [-1e9, -0.6],
            arbres: [0., 255.],
            rayon: 16.,
            espace: 300.,
            ..HABITAT
        },
        ..ESPECE
    },
    Espece {
        cle: "marmotte",
        corps: Corps::Quadrupede("marmotte"),
        famille: Famille::Terrier,
        robes: Robes::Pelages(&[Pelage::nouveau(
            &[[0.5, 0.4, 0.27]],
            &[[0.46, 0.37, 0.26]],
            [0.36, 0.29, 0.21],
            [0.34, 0.27, 0.19],
            [0.25, 0.2, 0.15],
            [0.3, 0.24, 0.17],
        )]),
        effectif: [3., 5.],
        taille: [0.9, 1.08],
        saisons: &[Saison::Printemps, Saison::Ete, Saison::Automne],
        fuite: 75.,
        habitat: Habitat {
            d: [40., 230.],
            ny: [0.86, 1.],
            eau: [-1e9, -0.6],
            arbres: [0., 6.],
            rayon: 9.,
            espace: 160.,
            ..HABITAT
        },
        ..ESPECE
    },
    Espece {
        cle: "aigle",
        corps: Corps::Oiseau("rapace"),
        famille: Famille::Plane,
        robes: Robes::Plumages(&[Plumage {
            corps: [0.24, 0.16, 0.1],
            ailes: Some([0.2, 0.14, 0.09]),
            bec: Some([0.25, 0.22, 0.18]),
            ..PLUMAGE
        }]),
        effectif: [1., 1.],
        echelle: 1.75,
        altitude: [70., 160.],
        ..ESPECE
    },
    Espece {
        cle: "islandais",
        corps: Corps::Quadrupede("equide"),
        famille: Famille::Troupeau,
        robes: Robes::Pelages(&[
            Pelage::nouveau(
                &[[0.48, 0.26, 0.12]],
                &[[0.47, 0.26, 0.12]],
                [0.45, 0.25, 0.12],
                [0.42, 0.23, 0.11],
                [0.3, 0.17, 0.09],
                [0.82, 0.72, 0.55],
            )
            .crins([0.84, 0.74, 0.56]),
            Pelage::nouveau(
                &[[0.08, 0.07, 0.07]],
                &[[0.08, 0.07, 0.07]],
                [0.08, 0.07, 0.07],
                [0.07, 0.06, 0.06],
                [0.05, 0.05, 0.05],
                [0.06, 0.05, 0.05],
            )
            .crins([0.06, 0.05, 0.05]),
            Pelage::nouveau(
                &[[0.4, 0.22, 0.12]],
                &[[0.38, 0.21, 0.12]],
                [0.37, 0.21, 0.12],
                [0.15, 0.1, 0.07],
                [0.08, 0.06, 0.05],
                [0.06, 0.05, 0.05],
            )
            .crins([0.06, 0.05, 0.05]),
            Pelage::nouveau(
                &[[0.68, 0.56, 0.37]],
                &[[0.66, 0.54, 0.36]],
                [0.6, 0.5, 0.34],
                [0.3, 0.24, 0.17],
                [0.14, 0.11, 0.08],
                [0.12, 0.1, 0.08],
            )
            .crins([0.12, 0.1, 0.08]),
            Pelage::nouveau(
                &[[0.7, 0.7, 0.68]],
                &[[0.62, 0.62, 0.6]],
                [0.55, 0.55, 0.53],
                [0.5, 0.5, 0.48],
                [0.3, 0.3, 0.29],
                [0.85, 0.85, 0.83],
            )
            .crins([0.85, 0.85, 0.83]),
            Pelage::nouveau(
                &[[0.78, 0.64, 0.4]],
                &[[0.76, 0.62, 0.39]],
                [0.72, 0.6, 0.38],
                [0.66, 0.55, 0.35],
                [0.4, 0.33, 0.22],
                [0.93, 0.9, 0.8],
            )
            .crins([0.93, 0.9, 0.8]),
        ]),
        effectif: [5., 9.],
        echelle: 0.86,
        crin_epais: true,
        taille: [0.94, 1.05],
        fuite: 55.,
        habitat: Habitat {
            d: [45., 320.],
            ny: [0.92, 1.],
            eau: [-1e9, -0.6],
            arbres: [0., 255.],
            rayon: 26.,
            espace: 320.,
            ..HABITAT
        },
        ..ESPECE
    },
    Espece {
        cle: "mouton",
        corps: Corps::Quadrupede("ovin"),
        famille: Famille::Troupeau,
        robes: Robes::Pelages(&[
            Pelage::nouveau(
                &[[0.86, 0.84, 0.78]],
                &[[0.85, 0.83, 0.77]],
                [0.88, 0.86, 0.8],
                [0.84, 0.82, 0.76],
                [0.8, 0.78, 0.72],
                [0.85, 0.83, 0.77],
            )
            .cornes([0.62, 0.56, 0.46]),
            Pelage::nouveau(
                &[[0.88, 0.86, 0.8]],
                &[[0.86, 0.84, 0.78]],
                [0.16, 0.14, 0.13],
                [0.18, 0.16, 0.14],
                [0.12, 0.11, 0.1],
                [0.86, 0.84, 0.78],
            )
            .cornes([0.62, 0.56, 0.46]),
            Pelage::nouveau(
                &[[0.34, 0.24, 0.16]],
                &[[0.33, 0.23, 0.15]],
                [0.3, 0.21, 0.14],
                [0.26, 0.19, 0.13],
                [0.2, 0.15, 0.1],
                [0.33, 0.23, 0.15],
            )
            .cornes([0.55, 0.5, 0.42]),
            Pelage::nouveau(
                &[[0.12, 0.11, 0.1]],
                &[[0.12, 0.11, 0.1]],
                [0.1, 0.09, 0.09],
                [0.1, 0.09, 0.09],
                [0.08, 0.07, 0.07],
                [0.12, 0.11, 0.1],
            )
            .cornes([0.5, 0.45, 0.38]),
            Pelage::nouveau(
                &[[0.56, 0.54, 0.5]],
                &[[0.54, 0.52, 0.48]],
                [0.86, 0.84, 0.8],
                [0.8, 0.78, 0.74],
                [0.7, 0.68, 0.64],
                [0.56, 0.54, 0.5],
            )
            .cornes([0.6, 0.55, 0.45]),
        ]),
        effectif: [2., 5.],
        cornes: Some(Cornes {
            genre: Genre::Volute,
            taille: 0.3,
            femelle: None,
        }),
        male: Some(Male {
            part: 0.2,
            echelle: 1.06,
            cou: None,
            sans_bois_au: None,
        }),
        jeunes: Some(Jeunes {
            part: 0.3,
            echelle: 0.6,
            saisons: &[Saison::Printemps, Saison::Ete],
            pelage: None,
        }),
        taille: [0.92, 1.06],
        saisons: &[Saison::Printemps, Saison::Ete, Saison::Automne],
        fuite: 42.,
        habitat: Habitat {
            d: [40., 300.],
            ny: [0.85, 1.],
            eau: [-1e9, -0.6],
            arbres: [0., 255.],
            rayon: 16.,
            espace: 220.,
            ..HABITAT
        },
        ..ESPECE
    },
    Espece {
        cle: "oie",
        corps: Corps::Oiseau("oie"),
        famille: Famille::Migrateur,
        robes: Robes::Plumages(&[Plumage {
            corps: [0.52, 0.5, 0.46],
            ailes: Some([0.42, 0.4, 0.37]),
            bout: Some([0.3, 0.29, 0.28]),
            cou: Some([0.42, 0.4, 0.36]),
            tete: Some([0.44, 0.42, 0.38]),
            bec: Some([0.92, 0.5, 0.22]),
            pattes: Some([0.92, 0.6, 0.5]),
            dos: Some([0.4, 0.38, 0.35]),
            ..PLUMAGE
        }]),
        effectif: [9., 13.],
        saisons: &[Saison::Printemps, Saison::Ete, Saison::Automne],
        altitude: [70., 110.],
        ..ESPECE
    },
    Espece {
        cle: "girafe",
        corps: Corps::Quadrupede("girafe"),
        famille: Famille::Troupeau,
        robes: Robes::Pelages(&[Pelage::nouveau(
            &[[0.6, 0.34, 0.14], [0.9, 0.83, 0.68]],
            &[[0.6, 0.34, 0.14], [0.9, 0.83, 0.68]],
            [0.78, 0.6, 0.38],
            [0.86, 0.76, 0.58],
            [0.88, 0.82, 0.7],
            [0.7, 0.5, 0.3],
        )
        .cornes([0.35, 0.24, 0.14])
        .crins([0.42, 0.25, 0.12])]),
        effectif: [2., 4.],
        cornes: Some(Cornes {
            genre: Genre::Ossicones,
            taille: 1.,
            femelle: Some(1.),
        }),
        cornes_deux_sexes: true,
        jeunes: Some(Jeunes {
            part: 0.2,
            echelle: 0.62,
            saisons: &Saison::TOUTES,
            pelage: None,
        }),
        taille: [0.9, 1.06],
        fuite: 80.,
        habitat: Habitat {
            d: [55., 330.],
            ny: [0.9, 1.],
            eau: [-1e9, -0.6],
            arbres: [0., 255.],
            rayon: 24.,
            espace: 320.,
            ..HABITAT
        },
        ..ESPECE
    },
    Espece {
        cle: "oryx",
        corps: Corps::Quadrupede("antilope"),
        famille: Famille::Troupeau,
        robes: Robes::Pelages(&[Pelage::nouveau(
            &[[0.72, 0.67, 0.58], [0.07, 0.07, 0.07], [0.93, 0.92, 0.89]],
            &[[0.72, 0.67, 0.58]],
            [0.88, 0.87, 0.84],
            [0.12, 0.11, 0.1],
            [0.88, 0.87, 0.84],
            [0.08, 0.08, 0.08],
        )
        .cornes([0.09, 0.08, 0.08])]),
        effectif: [4., 8.],
        cornes: Some(Cornes {
            genre: Genre::Droites,
            taille: 0.82,
            femelle: Some(0.78),
        }),
        cornes_deux_sexes: true,
        male: Some(Male {
            part: 0.4,
            echelle: 1.03,
            cou: None,
            sans_bois_au: None,
        }),
        taille: [0.93, 1.05],
        fuite: 100.,
        habitat: Habitat {
            d: [50., 300.],
            ny: [0.9, 1.],
            eau: [-1e9, -0.6],
            arbres: [0., 255.],
            rayon: 22.,
            espace: 300.,
            ..HABITAT
        },
        ..ESPECE
    },
    Espece {
        cle: "autruche",
        corps: Corps::Oiseau("autruche"),
        famille: Famille::Coureur,
        robes: Robes::Plumages(&[
            Plumage {
                corps: [0.08, 0.07, 0.07],
                cou: Some([0.78, 0.62, 0.58]),
                tete: Some([0.74, 0.6, 0.56]),
                bec: Some([0.7, 0.62, 0.5]),
                pattes: Some([0.82, 0.64, 0.6]),
                plumes: Some([0.94, 0.93, 0.9]),
                ..PLUMAGE
            },
            Plumage {
                corps: [0.42, 0.36, 0.3],
                cou: Some([0.72, 0.62, 0.56]),
                tete: Some([0.7, 0.6, 0.55]),
                bec: Some([0.7, 0.62, 0.5]),
                pattes: Some([0.72, 0.6, 0.55]),
                plumes: Some([0.6, 0.55, 0.48]),
                ..PLUMAGE
            },
        ]),
        effectif: [2., 4.],
        taille: [0.94, 1.05],
        fuite: 90.,
        habitat: Habitat {
            d: [45., 280.],
            ny: [0.92, 1.],
            eau: [-1e9, -0.6],
            arbres: [0., 255.],
            rayon: 20.,
            espace: 280.,
            ..HABITAT
        },
        ..ESPECE
    },
    Espece {
        cle: "vautour",
        corps: Corps::Oiseau("rapace"),
        famille: Famille::Plane,
        robes: Robes::Plumages(&[Plumage {
            corps: [0.4, 0.31, 0.22],
            ailes: Some([0.3, 0.23, 0.16]),
            bec: Some([0.72, 0.68, 0.6]),
            ..PLUMAGE
        }]),
        effectif: [2., 3.],
        echelle: 2.1,
        altitude: [60., 150.],
        ..ESPECE
    },
    Espece {
        cle: "buffle",
        corps: Corps::Quadrupede("bovin"),
        famille: Famille::Troupeau,
        robes: Robes::Pelages(&[Pelage::nouveau(
            &[[0.21, 0.21, 0.23]],
            &[[0.2, 0.2, 0.22]],
            [0.22, 0.22, 0.24],
            [0.24, 0.23, 0.24],
            [0.42, 0.4, 0.38],
            [0.18, 0.18, 0.2],
        )
        .cornes([0.2, 0.19, 0.18])]),
        effectif: [2., 4.],
        cornes: Some(Cornes {
            genre: Genre::Croissant,
            taille: 0.7,
            femelle: Some(0.55),
        }),
        cornes_deux_sexes: true,
        male: Some(Male {
            part: 0.3,
            echelle: 1.08,
            cou: None,
            sans_bois_au: None,
        }),
        jeunes: Some(Jeunes {
            part: 0.2,
            echelle: 0.58,
            saisons: &Saison::TOUTES,
            pelage: None,
        }),
        taille: [0.93, 1.05],
        fuite: 32.,
        habitat: Habitat {
            d: [40., 260.],
            ny: [0.95, 1.],
            eau: [-1e9, -0.6],
            arbres: [0., 255.],
            rayon: 18.,
            espace: 280.,
            ..HABITAT
        },
        ..ESPECE
    },
    Espece {
        cle: "aigrette",
        corps: Corps::Oiseau("aigrette"),
        famille: Famille::Echassier,
        robes: Robes::Plumages(&[Plumage {
            corps: [0.95, 0.95, 0.94],
            ailes: Some([0.95, 0.95, 0.94]),
            cou: Some([0.95, 0.95, 0.94]),
            tete: Some([0.95, 0.95, 0.94]),
            bec: Some([0.86, 0.72, 0.22]),
            pattes: Some([0.1, 0.1, 0.1]),
            ..PLUMAGE
        }]),
        effectif: [3., 7.],
        taille: [0.92, 1.06],
        fuite: 55.,
        habitat: Habitat {
            d: [42., 300.],
            ny: [0.95, 1.],
            eau: [-1e9, -0.6],
            arbres: [0., 255.],
            rayon: 14.,
            espace: 200.,
            ..HABITAT
        },
        ..ESPECE
    },
    Espece {
        cle: "milan",
        corps: Corps::Oiseau("milan"),
        famille: Famille::Plane,
        robes: Robes::Plumages(&[Plumage {
            corps: [0.3, 0.22, 0.15],
            ailes: Some([0.26, 0.19, 0.13]),
            bec: Some([0.25, 0.22, 0.18]),
            ..PLUMAGE
        }]),
        effectif: [1., 2.],
        echelle: 1.05,
        altitude: [40., 110.],
        ..ESPECE
    },
    Espece {
        cle: "wapiti",
        corps: Corps::Quadrupede("cervide"),
        famille: Famille::Troupeau,
        robes: Robes::Pelages(&[Pelage::nouveau(
            &[[0.6, 0.47, 0.31], [0.86, 0.78, 0.6]],
            &[[0.25, 0.17, 0.11]],
            [0.38, 0.28, 0.18],
            [0.27, 0.19, 0.12],
            [0.2, 0.15, 0.1],
            [0.8, 0.72, 0.55],
        )
        .cornes([0.6, 0.52, 0.4])]),
        effectif: [5., 9.],
        echelle: 1.3,
        cornes: Some(Cornes {
            genre: Genre::Bois,
            taille: 1.05,
            femelle: None,
        }),
        male: Some(Male {
            part: 0.2,
            echelle: 1.1,
            cou: Some(&[[0.18, 0.12, 0.08]]),
            sans_bois_au: Some(Saison::Printemps),
        }),
        jeunes: Some(Jeunes {
            part: 0.18,
            echelle: 0.6,
            saisons: &[Saison::Ete],
            pelage: None,
        }),
        taille: [0.93, 1.05],
        fuite: 70.,
        habitat: Habitat {
            d: [45., 300.],
            ny: [0.9, 1.],
            eau: [-1e9, -0.6],
            arbres: [0., 255.],
            rayon: 26.,
            espace: 320.,
            ..HABITAT
        },
        ..ESPECE
    },
    Espece {
        cle: "pelican",
        corps: Corps::Oiseau("pelican"),
        famille: Famille::Cotier,
        robes: Robes::Plumages(&[Plumage {
            corps: [0.42, 0.4, 0.38],
            ailes: Some([0.36, 0.34, 0.32]),
            cou: Some([0.86, 0.84, 0.78]),
            tete: Some([0.92, 0.9, 0.82]),
            bec: Some([0.62, 0.56, 0.46]),
            pattes: Some([0.15, 0.14, 0.13]),
            dos: Some([0.4, 0.38, 0.36]),
            ..PLUMAGE
        }]),
        effectif: [4., 7.],
        altitude: [4., 14.],
        ..ESPECE
    },
    Espece {
        cle: "baleine",
        corps: Corps::Baleine,
        famille: Famille::Marin,
        robes: Robes::Baleine([[0.3, 0.32, 0.34], [0.52, 0.54, 0.56], [0.26, 0.28, 0.3]]),
        effectif: [1., 1.],
        ..ESPECE
    },
    Espece {
        cle: "urubu",
        corps: Corps::Oiseau("rapace"),
        famille: Famille::Plane,
        robes: Robes::Plumages(&[Plumage {
            corps: [0.13, 0.11, 0.1],
            ailes: Some([0.11, 0.09, 0.08]),
            bec: Some([0.62, 0.2, 0.16]),
            ..PLUMAGE
        }]),
        effectif: [1., 2.],
        echelle: 1.5,
        altitude: [40., 120.],
        ..ESPECE
    },
    Espece {
        cle: "goelandPose",
        corps: Corps::Oiseau("goeland"),
        famille: Famille::Echassier,
        robes: Robes::Plumages(&[Plumage {
            corps: [0.94, 0.94, 0.93],
            ailes: Some([0.64, 0.67, 0.72]),
            bout: Some([0.07, 0.07, 0.08]),
            tete: Some([0.95, 0.95, 0.94]),
            bec: Some([0.95, 0.8, 0.2]),
            pattes: Some([0.86, 0.62, 0.55]),
            dos: Some([0.64, 0.67, 0.72]),
            ..PLUMAGE
        }]),
        effectif: [3., 6.],
        taille: [0.9, 1.1],
        fuite: 35.,
        habitat: Habitat {
            d: [14., 40.],
            ny: [0.83, 1.],
            eau: [-1e9, 0.15],
            arbres: [0., 8.],
            rayon: 6.,
            espace: 120.,
            etroit: true,
            ..HABITAT
        },
        ..ESPECE
    },
];
