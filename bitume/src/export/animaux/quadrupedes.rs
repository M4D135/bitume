//! Quadrupèdes : proportions des neuf morphologies, sculpture du torse et de la tête, cornes, squelette.
use super::formes::*;
use crate::circuit::max;
use ferro::fmath::v8::{cos, exp, pow, sin};
use std::f64::consts::PI;

/// Coupes d'un membre : part de la longueur, demi-hauteurs avant et arrière, demi-largeur.
type Profil = [[f64; 4]];
const BRAS_FIN: &Profil = &[
    [0., 0.22, 0.19, 0.11],
    [0.14, 0.24, 0.21, 0.125],
    [0.34, 0.19, 0.16, 0.11],
    [0.55, 0.14, 0.11, 0.09],
    [0.72, 0.10, 0.085, 0.072],
    [0.86, 0.09, 0.08, 0.07],
    [0.94, 0.096, 0.086, 0.076],
    [1., 0.084, 0.076, 0.068],
];
const CUISSE_FINE: &Profil = &[
    [0., 0.31, 0.38, 0.17],
    [0.16, 0.33, 0.40, 0.185],
    [0.36, 0.25, 0.31, 0.15],
    [0.56, 0.155, 0.19, 0.105],
    [0.74, 0.096, 0.15, 0.08],
    [0.86, 0.084, 0.13, 0.072],
    [0.94, 0.08, 0.112, 0.068],
    [1., 0.076, 0.098, 0.066],
];
const CANON_SABOT: &Profil = &[
    [0., 0.094, 0.094, 0.082],
    [0.16, 0.064, 0.064, 0.056],
    [0.46, 0.058, 0.058, 0.052],
    [0.66, 0.068, 0.078, 0.062],
    [0.76, 0.086, 0.074, 0.078],
    [0.85, 0.074, 0.066, 0.068],
    [0.93, 0.112, 0.092, 0.098],
    [1., 0.132, 0.104, 0.112],
];
const BRAS_TRAPU: &Profil = &[
    [0., 0.24, 0.21, 0.135],
    [0.16, 0.27, 0.23, 0.155],
    [0.36, 0.21, 0.18, 0.13],
    [0.56, 0.15, 0.125, 0.10],
    [0.74, 0.112, 0.098, 0.084],
    [0.86, 0.102, 0.09, 0.08],
    [0.94, 0.108, 0.096, 0.088],
    [1., 0.098, 0.088, 0.08],
];
const CUISSE_TRAPUE: &Profil = &[
    [0., 0.33, 0.40, 0.195],
    [0.18, 0.35, 0.42, 0.21],
    [0.40, 0.27, 0.32, 0.175],
    [0.58, 0.17, 0.21, 0.13],
    [0.74, 0.114, 0.162, 0.092],
    [0.86, 0.096, 0.14, 0.082],
    [0.94, 0.09, 0.122, 0.078],
    [1., 0.086, 0.108, 0.075],
];
const CANON_TRAPU: &Profil = &[
    [0., 0.108, 0.108, 0.095],
    [0.20, 0.08, 0.08, 0.072],
    [0.48, 0.072, 0.072, 0.065],
    [0.68, 0.084, 0.092, 0.075],
    [0.79, 0.102, 0.09, 0.094],
    [0.88, 0.092, 0.084, 0.086],
    [0.95, 0.128, 0.108, 0.115],
    [1., 0.144, 0.118, 0.126],
];
const PATTE_COURTE: &Profil = &[
    [0., 0.17, 0.17, 0.15],
    [0.25, 0.18, 0.18, 0.16],
    [0.52, 0.14, 0.14, 0.12],
    [0.78, 0.11, 0.11, 0.096],
    [0.92, 0.115, 0.105, 0.102],
    [1., 0.125, 0.10, 0.11],
];
const PATTE_MOYENNE: &Profil = &[
    [0., 0.19, 0.19, 0.15],
    [0.52, 0.105, 0.105, 0.09],
    [0.88, 0.09, 0.09, 0.082],
    [1., 0.115, 0.10, 0.10],
];
const PATTE_OISEAU: &Profil = &[
    [0., 0.24, 0.22, 0.20],
    [0.18, 0.25, 0.23, 0.21],
    [0.46, 0.16, 0.15, 0.135],
    [0.76, 0.095, 0.095, 0.088],
    [1., 0.086, 0.086, 0.08],
];
const PIED_OISEAU: &Profil = &[
    [0., 0.09, 0.09, 0.084],
    [0.22, 0.07, 0.07, 0.066],
    [0.72, 0.068, 0.068, 0.064],
    [0.90, 0.096, 0.088, 0.092],
    [1., 0.092, 0.08, 0.092],
];

/// Membre de longueur 1 le long de −y ; `pli` avance le genou.
fn patte(cles: &Profil, k: usize, s: usize, pli: f64) -> Vec<Triangle> {
    let us: Vec<_> = cles.iter().map(|c| c[0]).collect();
    let [h, b, l] = [1, 2, 3].map(|i| Courbe::nouvelle(&us, cles.iter().map(|c| c[i]).collect()));
    let sections: Vec<_> = (0..k)
        .map(|i| {
            let s = i as f64 / (k - 1) as f64;
            Section::ronde([pli * sin(PI * s), -s, 0.], h.a(s), b.a(s), l.a(s))
        })
        .collect();
    fuseau(&sections, s, AVANT, [0.05, 0.012], None)
}
/// Tarse, trois doigts étalés vers l'avant et un éperon arrière.
fn pied_oiseau() -> Vec<Triangle> {
    let mut tris = patte(PIED_OISEAU, 7, 7, 0.);
    let doigts: [([V3; 3], [f64; 3], usize); 4] = [
        (
            [[0.04, -0.96, 0.], [0.52, -0.98, 0.], [0.96, -0.985, 0.]],
            [0.068, 0.052, 0.024],
            5,
        ),
        (
            [
                [0.02, -0.96, 0.04],
                [0.40, -0.98, 0.26],
                [0.72, -0.985, 0.44],
            ],
            [0.058, 0.044, 0.02],
            5,
        ),
        (
            [
                [0.02, -0.96, -0.04],
                [0.40, -0.98, -0.26],
                [0.72, -0.985, -0.44],
            ],
            [0.058, 0.044, 0.02],
            5,
        ),
        (
            [[-0.03, -0.96, 0.], [-0.28, -0.975, 0.], [-0.44, -0.985, 0.]],
            [0.048, 0.034, 0.016],
            4,
        ),
    ];
    for (points, rayons, s) in doigts {
        tris.extend(tube(&points, &rayons.map(rond), s, HAUT, None, None));
    }
    tris
}

/// Bras, cuisse et canon d'une famille de quadrupèdes.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Membres {
    pub bras: Rang,
    pub cuisse: Rang,
    pub canon: Rang,
}
/// Membres partagés entre les espèces.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Pattes {
    pub fines: Membres,
    pub trapues: Membres,
    pub courtes: Membres,
    pub moyenne: Rang,
    pub oiseau: Rang,
    pub pied_oiseau: Rang,
}
impl Pattes {
    pub fn inscrire(f: &mut Formes) -> Self {
        let mut membres = |noms: [&str; 3], profils: [&Profil; 3], k, pli| Membres {
            bras: f.inscrire(noms[0], patte(profils[0], k, 9, 0.)),
            cuisse: f.inscrire(noms[1], patte(profils[1], k, 9, pli)),
            canon: f.inscrire(noms[2], patte(profils[2], k, 8, 0.)),
        };
        let fines = membres(
            ["bras-fin", "cuisse-fine", "canon-sabot"],
            [BRAS_FIN, CUISSE_FINE, CANON_SABOT],
            12,
            -0.05,
        );
        let trapues = membres(
            ["bras-trapu", "cuisse-trapue", "canon-trapu"],
            [BRAS_TRAPU, CUISSE_TRAPUE, CANON_TRAPU],
            11,
            -0.04,
        );
        let courte = f.inscrire("patte-courte", patte(PATTE_COURTE, 8, 7, 0.));
        Self {
            fines,
            trapues,
            courtes: Membres {
                bras: courte,
                cuisse: courte,
                canon: courte,
            },
            moyenne: f.inscrire("patte-moyenne", patte(PATTE_MOYENNE, 5, 6, 0.)),
            oiseau: f.inscrire("patte-oiseau", patte(PATTE_OISEAU, 6, 7, 0.)),
            pied_oiseau: f.inscrire("pied-oiseau", pied_oiseau()),
        }
    }
    pub fn de(&self, q: &Quadrupede) -> Membres {
        match q.pattes {
            Famille::Fine => self.fines,
            Famille::Trapue => self.trapues,
            Famille::Courte => self.courtes,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Famille {
    Fine,
    Trapue,
    Courte,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Cou {
    pub long: f64,
    angle: f64,
    arc: f64,
    h: [f64; 2],
    b: [f64; 2],
    l: [f64; 2],
    base: f64,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Tete {
    pub long: f64,
    pub haut: f64,
    pub large: f64,
    pub angle: f64,
    haut7: [f64; 7],
    bas7: [f64; 7],
    larg7: [f64; 7],
    /// Longueur, largeur, épaisseur, écart et recul des oreilles.
    oreille: [f64; 5],
    /// Groin plat du sanglier.
    nez: bool,
}
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Queue {
    Courte,
    Crins,
    Laine,
    Fine,
    Touffe,
    Touffue,
}
/// Partage du torse entre plusieurs couleurs.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Regions {
    Unie,
    Croupe,
    Ventre,
    Bande,
    Taches,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Quadrupede {
    pub nom: &'static str,
    /// Longueur du torse, hauteur au garrot, profondeur de poitrine et demi-largeur.
    pub l: f64,
    pub h: f64,
    pub p: f64,
    pub w: f64,
    croupe: f64,
    bosse: f64,
    ventre: f64,
    hanches: f64,
    rond: f64,
    laine: f64,
    pattes: Famille,
    pub cou: Cou,
    pub tete: Tete,
    queue: Queue,
    regions: Regions,
    pub epaisseur: [f64; 3],
    /// Hauteur du mufle quand la bête broute.
    broute: f64,
    criniere: bool,
    barbe: bool,
    soies: bool,
    fanon: bool,
}
const SOL: f64 = 0.05;
const COU: Cou = Cou {
    long: 0.,
    angle: 0.,
    arc: 0.,
    h: [0.; 2],
    b: [0.; 2],
    l: [0.; 2],
    base: 0.30,
};
const TETE: Tete = Tete {
    long: 0.,
    haut: 0.,
    large: 0.,
    angle: 0.,
    haut7: [0.; 7],
    bas7: [0.; 7],
    larg7: [0.; 7],
    oreille: [0.; 5],
    nez: false,
};
const BASE: Quadrupede = Quadrupede {
    nom: "",
    l: 0.,
    h: 0.,
    p: 0.,
    w: 0.,
    croupe: 0.,
    bosse: 0.,
    ventre: 0.,
    hanches: 0.,
    rond: 2.,
    laine: 0.,
    pattes: Famille::Trapue,
    cou: COU,
    tete: TETE,
    queue: Queue::Fine,
    regions: Regions::Unie,
    epaisseur: [0.; 3],
    broute: SOL,
    criniere: false,
    barbe: false,
    soies: false,
    fanon: false,
};
pub const MODELES: [Quadrupede; 9] = [
    Quadrupede {
        nom: "cervide",
        l: 1.50,
        h: 1.14,
        p: 0.50,
        w: 0.205,
        croupe: 0.96,
        bosse: 0.025,
        ventre: -0.03,
        hanches: 1.02,
        pattes: Famille::Fine,
        cou: Cou {
            long: 0.64,
            angle: 1.0,
            arc: -0.28,
            h: [0.16, 0.072],
            b: [0.19, 0.072],
            l: [0.10, 0.058],
            ..COU
        },
        tete: Tete {
            long: 0.41,
            haut: 0.17,
            large: 0.08,
            angle: -0.94,
            haut7: [0.30, 0.46, 0.52, 0.40, 0.28, 0.25, 0.14],
            bas7: [-0.30, -0.46, -0.48, -0.35, -0.28, -0.26, -0.14],
            larg7: [0.46, 0.88, 1., 0.68, 0.48, 0.44, 0.28],
            oreille: [0.19, 0.072, 0.013, 0.55, 0.42],
            ..TETE
        },
        queue: Queue::Courte,
        regions: Regions::Croupe,
        epaisseur: [1.28, 1.32, 1.18],
        ..BASE
    },
    Quadrupede {
        nom: "equide",
        l: 1.68,
        h: 1.44,
        p: 0.64,
        w: 0.27,
        croupe: 1.01,
        bosse: 0.045,
        ventre: 0.04,
        hanches: 1.10,
        rond: 2.2,
        pattes: Famille::Fine,
        cou: Cou {
            long: 0.82,
            angle: 0.86,
            arc: -0.34,
            h: [0.29, 0.13],
            b: [0.27, 0.105],
            l: [0.148, 0.08],
            ..COU
        },
        tete: Tete {
            long: 0.60,
            haut: 0.245,
            large: 0.105,
            angle: -0.92,
            haut7: [0.30, 0.44, 0.48, 0.40, 0.35, 0.34, 0.23],
            bas7: [-0.30, -0.52, -0.58, -0.42, -0.34, -0.36, -0.24],
            larg7: [0.48, 0.88, 1., 0.64, 0.54, 0.64, 0.42],
            oreille: [0.15, 0.046, 0.013, 0.22, 0.24],
            ..TETE
        },
        queue: Queue::Crins,
        criniere: true,
        epaisseur: [1.45, 1.52, 1.35],
        ..BASE
    },
    Quadrupede {
        nom: "caprin",
        l: 1.20,
        h: 0.88,
        p: 0.47,
        w: 0.22,
        croupe: 0.97,
        bosse: 0.05,
        ventre: 0.04,
        hanches: 1.02,
        rond: 2.2,
        cou: Cou {
            long: 0.41,
            angle: 0.82,
            arc: -0.14,
            h: [0.16, 0.08],
            b: [0.17, 0.075],
            l: [0.118, 0.064],
            ..COU
        },
        tete: Tete {
            long: 0.31,
            haut: 0.155,
            large: 0.074,
            angle: -1.0,
            haut7: [0.30, 0.46, 0.54, 0.44, 0.32, 0.27, 0.15],
            bas7: [-0.30, -0.46, -0.46, -0.35, -0.30, -0.30, -0.16],
            larg7: [0.48, 0.88, 1., 0.72, 0.50, 0.44, 0.28],
            oreille: [0.12, 0.038, 0.011, 0.92, 0.65],
            ..TETE
        },
        queue: Queue::Courte,
        regions: Regions::Ventre,
        epaisseur: [1.45, 1.48, 1.32],
        barbe: true,
        ..BASE
    },
    Quadrupede {
        nom: "ovin",
        l: 1.00,
        h: 0.75,
        p: 0.50,
        w: 0.29,
        croupe: 1.0,
        bosse: 0.02,
        ventre: 0.12,
        hanches: 1.08,
        rond: 2.3,
        laine: 0.15,
        cou: Cou {
            long: 0.26,
            angle: 0.58,
            arc: -0.08,
            h: [0.21, 0.125],
            b: [0.22, 0.12],
            l: [0.19, 0.11],
            base: 0.35,
        },
        tete: Tete {
            long: 0.26,
            haut: 0.135,
            large: 0.066,
            angle: -1.0,
            haut7: [0.36, 0.54, 0.58, 0.48, 0.38, 0.30, 0.17],
            bas7: [-0.30, -0.44, -0.44, -0.34, -0.28, -0.26, -0.15],
            larg7: [0.52, 0.92, 1., 0.74, 0.54, 0.46, 0.30],
            oreille: [0.11, 0.038, 0.011, 1.42, 0.52],
            ..TETE
        },
        queue: Queue::Laine,
        epaisseur: [1.65, 1.60, 1.35],
        ..BASE
    },
    Quadrupede {
        nom: "suide",
        l: 1.24,
        h: 0.88,
        p: 0.62,
        w: 0.26,
        croupe: 0.80,
        bosse: 0.11,
        ventre: 0.02,
        hanches: 0.78,
        rond: 2.25,
        cou: Cou {
            long: 0.22,
            angle: 0.14,
            arc: 0.,
            h: [0.31, 0.24],
            b: [0.32, 0.24],
            l: [0.21, 0.16],
            base: 0.45,
        },
        tete: Tete {
            long: 0.52,
            haut: 0.38,
            large: 0.165,
            angle: -0.40,
            haut7: [0.42, 0.56, 0.52, 0.38, 0.26, 0.22, 0.24],
            bas7: [-0.36, -0.52, -0.48, -0.34, -0.24, -0.20, -0.22],
            larg7: [0.62, 0.98, 1., 0.68, 0.48, 0.44, 0.48],
            oreille: [0.14, 0.062, 0.014, 0.32, 0.22],
            nez: true,
        },
        epaisseur: [1.95, 1.90, 1.75],
        soies: true,
        ..BASE
    },
    Quadrupede {
        nom: "bovin",
        l: 2.06,
        h: 1.44,
        p: 0.85,
        w: 0.44,
        croupe: 0.94,
        bosse: 0.13,
        ventre: 0.14,
        hanches: 1.04,
        rond: 2.55,
        cou: Cou {
            long: 0.44,
            angle: 0.24,
            arc: 0.04,
            h: [0.38, 0.25],
            b: [0.46, 0.28],
            l: [0.28, 0.19],
            base: 0.46,
        },
        tete: Tete {
            long: 0.56,
            haut: 0.32,
            large: 0.175,
            angle: -0.76,
            haut7: [0.34, 0.50, 0.54, 0.46, 0.40, 0.38, 0.28],
            bas7: [-0.32, -0.50, -0.54, -0.44, -0.40, -0.40, -0.30],
            larg7: [0.54, 0.92, 1., 0.84, 0.78, 0.82, 0.66],
            oreille: [0.19, 0.068, 0.013, 1.42, 0.28],
            ..TETE
        },
        epaisseur: [1.95, 1.90, 1.70],
        fanon: true,
        ..BASE
    },
    Quadrupede {
        nom: "girafe",
        l: 2.08,
        h: 2.96,
        p: 0.96,
        w: 0.35,
        croupe: 0.72,
        bosse: 0.12,
        ventre: 0.04,
        hanches: 0.92,
        pattes: Famille::Fine,
        cou: Cou {
            long: 2.15,
            angle: 1.06,
            arc: -0.10,
            h: [0.32, 0.12],
            b: [0.38, 0.11],
            l: [0.21, 0.08],
            base: 0.25,
        },
        tete: Tete {
            long: 0.62,
            haut: 0.24,
            large: 0.105,
            angle: -1.08,
            haut7: [0.30, 0.46, 0.52, 0.40, 0.30, 0.27, 0.16],
            bas7: [-0.30, -0.44, -0.44, -0.34, -0.30, -0.30, -0.16],
            larg7: [0.46, 0.86, 1., 0.66, 0.46, 0.42, 0.30],
            oreille: [0.20, 0.056, 0.013, 1.18, 0.48],
            ..TETE
        },
        regions: Regions::Taches,
        criniere: true,
        epaisseur: [0.76, 0.80, 0.74],
        broute: 1.7,
        ..BASE
    },
    Quadrupede {
        nom: "antilope",
        l: 1.62,
        h: 1.22,
        p: 0.56,
        w: 0.24,
        croupe: 0.96,
        bosse: 0.04,
        ventre: 0.01,
        hanches: 1.02,
        rond: 2.1,
        pattes: Famille::Fine,
        cou: Cou {
            long: 0.60,
            angle: 0.88,
            arc: -0.18,
            h: [0.185, 0.088],
            b: [0.20, 0.08],
            l: [0.12, 0.065],
            ..COU
        },
        tete: Tete {
            long: 0.43,
            haut: 0.175,
            large: 0.078,
            angle: -0.96,
            haut7: [0.30, 0.46, 0.52, 0.42, 0.30, 0.26, 0.15],
            bas7: [-0.30, -0.46, -0.48, -0.36, -0.30, -0.27, -0.15],
            larg7: [0.46, 0.86, 1., 0.70, 0.48, 0.44, 0.28],
            oreille: [0.17, 0.052, 0.013, 0.58, 0.48],
            ..TETE
        },
        queue: Queue::Touffe,
        regions: Regions::Bande,
        epaisseur: [1.28, 1.32, 1.16],
        ..BASE
    },
    Quadrupede {
        nom: "marmotte",
        l: 0.52,
        h: 0.25,
        p: 0.21,
        w: 0.12,
        croupe: 1.06,
        bosse: 0.,
        ventre: 0.24,
        hanches: 1.18,
        pattes: Famille::Courte,
        cou: Cou {
            long: 0.07,
            angle: 0.5,
            arc: 0.,
            h: [0.078, 0.06],
            b: [0.08, 0.06],
            l: [0.068, 0.055],
            ..COU
        },
        tete: Tete {
            long: 0.12,
            haut: 0.092,
            large: 0.056,
            angle: -0.34,
            haut7: [0.38, 0.52, 0.54, 0.48, 0.38, 0.30, 0.18],
            bas7: [-0.38, -0.50, -0.50, -0.42, -0.32, -0.26, -0.14],
            larg7: [0.58, 0.94, 1., 0.88, 0.66, 0.48, 0.30],
            oreille: [0.028, 0.025, 0.011, 1.0, 0.48],
            ..TETE
        },
        queue: Queue::Touffue,
        epaisseur: [2.6, 2.6, 2.3],
        ..BASE
    },
];

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Genre {
    Bois,
    Cimeterre,
    Droites,
    Croissant,
    Volute,
    Ossicones,
    Defenses,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Cornes {
    pub genre: Genre,
    pub taille: f64,
    /// Taille chez la femelle, si elle en porte d'autres.
    pub femelle: Option<f64>,
}
impl Cornes {
    /// Taille propre à la femelle, quand elle diffère de celle du mâle.
    pub fn autre_taille(&self) -> Option<f64> {
        self.femelle.filter(|&f| f != self.taille)
    }
}
/// Point d'attache et volume d'une paire de cornes. `s` règle la finesse ; six côtés de près.
fn cornes(genre: Genre, t: &Tete, taille: f64, femelle: bool, s: usize) -> (V3, Vec<Triangle>) {
    let part = |i: usize, n: usize| i as f64 / (n - 1) as f64;
    let effiler = |r0: f64, r1: f64, k: usize| -> Vec<V3> {
        (0..k).map(|i| rond(mix(r0, r1, part(i, k)))).collect()
    };
    match genre {
        Genre::Bois => {
            let k = taille / 0.8;
            let merrain = [
                [0., 0., 0.],
                [-0.02, 0.24, 0.11],
                [-0.10, 0.46, 0.20],
                [-0.12, 0.66, 0.24],
                [-0.08, 0.82, 0.22],
                [-0.01, 0.94, 0.17],
            ]
            .map(|p| vmul(p, k));
            // Place sur le merrain, points et rayons des andouillers.
            let branches: [(f64, &[V3], [f64; 2]); 6] = [
                (
                    0.08,
                    &[[0., 0.02, 0.02], [0.16, 0.09, 0.05], [0.28, 0.19, 0.06]],
                    [0.022, 0.008],
                ),
                (
                    0.24,
                    &[[0., 0., 0.], [0.14, 0.08, 0.04], [0.22, 0.19, 0.05]],
                    [0.019, 0.007],
                ),
                (
                    0.55,
                    &[[0., 0., 0.], [0.13, 0.10, 0.06], [0.20, 0.20, 0.08]],
                    [0.017, 0.007],
                ),
                (0.85, &[[0., 0., 0.], [-0.07, 0.15, 0.04]], [0.014, 0.006]),
                (0.93, &[[0., 0., 0.], [0.05, 0.15, 0.03]], [0.014, 0.006]),
                (1., &[[0., 0., 0.], [0.08, 0.12, -0.05]], [0.013, 0.005]),
            ];
            let rayons: Vec<_> = (0..6)
                .map(|i| rond((0.038 - 0.021 * i as f64 / 5.) * k))
                .collect();
            let mut tris = tube(&merrain, &rayons, (s - 1).max(3), HAUT, None, None);
            for (de, points, r) in &branches[..if s < 4 { 3 } else { 6 }] {
                let u = de * 5.;
                let i = (u.floor() as usize).min(4);
                let o = vlerp(merrain[i], merrain[i + 1], u - i as f64);
                let pts: Vec<_> = points.iter().map(|&p| vadd(o, vmul(p, k))).collect();
                let n = pts.len();
                let rayons: Vec<_> = (0..n)
                    .map(|j| rond(mix(r[0], r[1], part(j, n)) * k))
                    .collect();
                tris.extend(tube(&pts, &rayons, (s - 2).max(3), HAUT, None, None));
            }
            ([0.07 * t.long / 0.4, t.haut * 0.48, 0.038], paire(tris))
        }
        Genre::Cimeterre => {
            let r = taille * 0.52;
            let arc = if femelle { 0.95 } else { 2.05 };
            let k = if s < 6 { 7 } else { 15 };
            let pts = ligne(k, |u| {
                [
                    -r * (1. - cos(arc * u)),
                    r * sin(arc * u),
                    0.024 + 0.12 * taille * u,
                ]
            });
            let (r0, r1) = if femelle {
                (0.026, 0.01)
            } else {
                (0.054, 0.014)
            };
            let nodosites = |i: usize, j: usize, _: f64| {
                1. + if i > 1 && i < k - 2 && (j < 2 || j > s - 1) {
                    0.22 * max(0., sin(i as f64 * 2.5))
                } else {
                    0.
                }
            };
            let bosse: Option<Bosse> = if femelle || s < 6 {
                None
            } else {
                Some(&nodosites)
            };
            let tris = tube(&pts, &effiler(r0, r1, k), s + 1, AVANT, None, bosse);
            ([0.10 * t.long / 0.3, t.haut * 0.5, 0.032], paire(tris))
        }
        Genre::Droites => {
            let a = 1.24;
            let k = if s < 6 { 4 } else { 11 };
            let pts = ligne(k, |u| {
                [
                    -cos(a) * taille * u - 0.05 * u * u,
                    sin(a) * taille * u,
                    0.016 + 0.05 * u,
                ]
            });
            let anneaux = |i: usize, _: usize, _: f64| {
                1. + if i < 6 {
                    0.18 * max(0., sin(i as f64 * 3.1))
                } else {
                    0.
                }
            };
            let bosse: Option<Bosse> = if s < 6 { None } else { Some(&anneaux) };
            let tris = tube(&pts, &effiler(0.032, 0.008, k), s, AVANT, None, bosse);
            ([0.12 * t.long / 0.42, t.haut * 0.5, 0.03], paire(tris))
        }
        Genre::Croissant => {
            let k = taille / 0.7;
            let pts = [
                [0., 0., 0.],
                [-0.04, 0.03, 0.20],
                [-0.18, 0.10, 0.38],
                [-0.36, 0.20, 0.45],
                [-0.54, 0.30, 0.40],
                [-0.66, 0.36, 0.30],
            ]
            .map(|p| vmul(p, k));
            let rayons: [V3; 6] = std::array::from_fn(|i| {
                let u = i as f64 / 5.;
                let fin = mix(0.064, 0.014, u) * k;
                [fin, fin, mix(0.092, 0.018, u) * k]
            });
            let anneaux = |i: usize, _: usize, _: f64| {
                1. + if i > 0 && i < 4 {
                    0.12 * if i & 1 == 1 { 1. } else { -1. }
                } else {
                    0.
                }
            };
            let bosse: Option<Bosse> = if s < 6 { None } else { Some(&anneaux) };
            let tris = tube(&pts, &rayons, s + 1, HAUT, None, bosse);
            ([0.10 * t.long / 0.55, t.haut * 0.48, 0.085], paire(tris))
        }
        Genre::Volute => {
            let r = 0.105 * taille / 0.3;
            let k = if s < 6 { 7 } else { 14 };
            let pts = ligne(k, |u| {
                let p = u * 1.6 * PI;
                let rr = r * (1. - 0.30 * u);
                [
                    -rr * sin(p),
                    rr * (cos(p) - 1.) * 0.95,
                    0.022 + 0.12 * taille * u,
                ]
            });
            let tris = tube(&pts, &effiler(0.044, 0.014, k), s, AVANT, None, None);
            ([0.09 * t.long / 0.26, t.haut * 0.5, 0.038], paire(tris))
        }
        Genre::Ossicones => {
            let pts = [[0., 0., 0.], [-0.02, 0.08, 0.012], [-0.038, 0.15, 0.018]];
            let mut tris = tube(&pts, &[0.034, 0.026, 0.038].map(rond), s, HAUT, None, None);
            tris.extend(ovoide(
                [-0.038, 0.16, 0.018],
                [0.038, 0.034, 0.038],
                if s < 6 { 3 } else { 5 },
                s,
                IDENTITE,
            ));
            ([0.12 * t.long / 0.62, t.haut * 0.5, 0.048], paire(tris))
        }
        Genre::Defenses => {
            let k = taille;
            let pts = [
                [0., 0., 0.],
                [0.055 * k, 0.025 * k, 0.055 * k],
                [0.085 * k, 0.078 * k, 0.078 * k],
                [0.072 * k, 0.128 * k, 0.062 * k],
            ];
            let gres = [
                [0., 0.03 * k, -0.006],
                [0.035 * k, 0.048 * k, 0.038 * k],
                [0.052 * k, 0.065 * k, 0.045 * k],
            ];
            let rayons = [0.024, 0.020, 0.014, 0.005].map(|r| rond(r * k));
            let mut tris = tube(&pts, &rayons, s.max(4), HAUT, None, None);
            if s >= 5 {
                let rayons = [0.016, 0.012, 0.005].map(|r| rond(r * k));
                tris.extend(tube(&gres, &rayons, 4, HAUT, None, None));
            }
            ([t.long * 0.68, -t.haut * 0.12, t.large * 0.42], paire(tris))
        }
    }
}

/// Part du corps à la coupe `i` sur `k`, serrée aux deux bouts.
pub fn abscisse(i: usize, k: usize) -> f64 {
    (1. - cos(PI * i as f64 / (k - 1) as f64)) / 2.
}
/// Angle compté depuis l'échine, de −π à π.
pub fn depuis_echine(th: f64) -> f64 {
    if th > PI { th - TAU } else { th }
}
struct ProfilTorse {
    dos: Courbe,
    prof: Courbe,
    larg: Courbe,
}
const COUPES_TETE: [f64; 7] = [0., 0.08, 0.25, 0.45, 0.7, 0.9, 1.];
struct ProfilTete {
    haut: Courbe,
    bas: Courbe,
    larg: Courbe,
}
impl Tete {
    fn profil(&self) -> ProfilTete {
        let courbe = |v: &[f64; 7], k: f64| {
            Courbe::nouvelle(&COUPES_TETE, v.iter().map(|v| v * k).collect())
        };
        ProfilTete {
            haut: courbe(&self.haut7, self.haut),
            bas: courbe(&self.bas7, self.haut),
            larg: courbe(&self.larg7, self.large),
        }
    }
}
impl Cou {
    /// Points de l'axe et direction du dessus.
    fn ligne(&self, k: usize) -> (Vec<V3>, Vec<V3>) {
        let mut pts = vec![[0.; 3]];
        let pas = (k - 1) as f64;
        let (mut x, mut y) = (0., 0.);
        for i in 1..k {
            let a = self.angle + self.arc * ((i as f64 - 0.5) / pas - 0.5);
            x += cos(a) * self.long / pas;
            y += sin(a) * self.long / pas;
            pts.push([x, y, 0.]);
        }
        let hauts = (0..k)
            .map(|i| {
                let a = self.angle + self.arc * (i as f64 / pas - 0.5);
                [-sin(a), cos(a), 0.]
            })
            .collect();
        (pts, hauts)
    }
}
fn effile(v: [f64; 2], s: f64) -> f64 {
    mix(v[0], v[1], pow(s, 0.8))
}
impl Quadrupede {
    fn profil(&self) -> ProfilTorse {
        let us = [0., 0.05, 0.16, 0.34, 0.55, 0.74, 0.87, 0.955, 1.];
        let dos = [0.84, 0.95, 0.985, 0.962, 0.955, 0.98, 1., 0.955, 0.85];
        let prof = [
            0.36,
            0.66,
            0.80,
            0.76 + self.ventre,
            0.86 + self.ventre * 0.6,
            0.96,
            1.,
            0.86,
            0.44,
        ];
        let larg = [
            0.34,
            0.80 * self.hanches,
            0.94 * self.hanches,
            0.95,
            1.,
            0.97,
            0.86,
            0.64,
            0.30,
        ];
        let dos = dos
            .iter()
            .zip(us)
            .map(|(v, u)| {
                let croupe = mix(self.croupe, 1., lisse(0.3, 0.8, u));
                (v * croupe + self.bosse * exp(-carre((u - 0.84) / 0.11))) * self.h
            })
            .collect();
        ProfilTorse {
            dos: Courbe::nouvelle(&us, dos),
            prof: Courbe::nouvelle(&us, prof.iter().map(|v| v * self.p).collect()),
            larg: Courbe::nouvelle(&us, larg.iter().map(|v| v * self.w).collect()),
        }
    }
    /// Muscles, laine, soies ou fanon ajoutés au fuseau du torse.
    fn relief(&self, k: usize, i: usize, j: usize, th: f64) -> f64 {
        let u = abscisse(i, k);
        let ta = depuis_echine(th);
        let (i, j) = (i as f64, j as f64);
        let bas = PI - ta.abs();
        let cote = ta.abs() - PI / 2.;
        if self.laine > 0. {
            let mouton = 0.52 * sin(i * 2.2 + j * 1.9) * cos(i * 1.5 - j * 2.7)
                + 0.36 * sin(j * 3.1 + i * 1.1)
                + 0.18 * cos(i * 3.7 + ta * 4.);
            let col = if u > 0.78 {
                0.10 * sin(PI * (u - 0.78) / 0.22)
            } else {
                0.
            };
            return 1. + self.laine * mouton + col;
        }
        if self.soies {
            let epaules = exp(-carre(u - 0.76) * 16.)
                * (0.14 * exp(-(cote * cote) * 2.5) + 0.12 * exp(-(ta * ta) * 5.));
            let croupe = if u < 0.32 {
                -0.08 * (1. - u / 0.32)
            } else {
                0.
            };
            let crete = exp(-(ta * ta) * 10.) * exp(-carre(u - 0.66) * 8.) * 0.16;
            return 1. + epaules + croupe + crete;
        }
        if self.fanon {
            let bosse = exp(-carre(u - 0.82) * 32.) * exp(-(ta * ta) * 4.5) * 0.16;
            let epaule = exp(-carre(u - 0.78) * 22.) * exp(-(cote * cote) * 2.4) * 0.09;
            let fanon = if u > 0.70 && bas < 0.9 {
                0.18 * sin(PI * (u - 0.70) / 0.30) * cos(bas * 1.4)
            } else {
                0.
            };
            return 1. + bosse + epaule + max(0., fanon);
        }
        let mut g = 1.;
        // Garrot, omoplates, poitrail, creux du flanc, puis croupe.
        if self.bosse > 0. {
            g += (0.06 + self.bosse * 0.9) * exp(-carre(u - 0.83) * 42.) * exp(-(ta * ta) * 4.5);
        }
        g += 0.085 * exp(-carre(u - 0.79) * 26.) * exp(-(cote * cote) * 2.8);
        if u > 0.84 && bas < 1.1 {
            g += 0.10 * sin(PI * (u - 0.84) / 0.16) * cos(bas * 1.1);
        }
        if u > 0.18 && u < 0.40 {
            g -= 0.065 * sin(PI * (u - 0.18) / 0.22) * exp(-(cote * cote) * 3.2);
        }
        if u < 0.24 {
            g += 0.08 * exp(-carre(u - 0.11) * 90.) * exp(-(cote * cote) * 2.0);
        }
        g
    }
    fn torse(&self, k: usize, s: usize) -> Vec<Triangle> {
        let ProfilTorse { dos, prof, larg } = self.profil();
        let sections: Vec<_> = (0..k)
            .map(|i| {
                let u = abscisse(i, k);
                let haut = dos.a(u);
                let bas = haut - prof.a(u);
                Section::ronde(
                    [-self.l / 2. + u * self.l, (haut + bas) / 2., 0.],
                    (haut - bas) / 2.,
                    (haut - bas) / 2.,
                    larg.a(u),
                )
                .exposants(self.rond + 0.35, self.rond)
            })
            .collect();
        let relief = |i: usize, j: usize, th: f64| self.relief(k, i, j, th);
        let bosse: Option<Bosse> = if k > 10 { Some(&relief) } else { None };
        let caps = [self.l * 0.035, self.l * 0.03];
        let mut t = fuseau(&sections, s, HAUT, caps, bosse);
        if self.soies && k > 10 {
            // Soies hérissées du garrot à l'échine.
            let pts = ligne(11, |s| {
                let u = 0.18 + 0.78 * s;
                [-self.l / 2. + u * self.l, dos.a(u) + 0.01, 0.]
            });
            let rayons: [V3; 11] = std::array::from_fn(|i| {
                let i = i as f64;
                let pic = sin(PI * pow(i / 10., 0.65)) * (0.82 + 0.18 * sin(i * 2.5));
                [0.095 * pic, 0.016, 0.026 * (0.6 + 0.4 * pic)]
            });
            t.extend(tube(&pts, &rayons, 5, HAUT, None, None));
        }
        t
    }
    fn encolure(&self, k: usize, s: usize) -> Vec<Triangle> {
        let c = &self.cou;
        let (pts, _) = c.ligne(k);
        let depart = vmul(vunit(vsub(pts[0], pts[1])), c.b[0] * 0.8);
        let mut sections = vec![Section::ronde(
            depart,
            c.h[0] * 0.8,
            c.b[0] * 0.8,
            c.l[0] * 0.85,
        )];
        sections.extend(pts.iter().enumerate().map(|(i, &p)| {
            let s = i as f64 / (k - 1) as f64;
            Section::ronde(p, effile(c.h, s), effile(c.b, s), effile(c.l, s)).exposants(2.1, 2.)
        }));
        let laine = |i: usize, j: usize, _: f64| {
            1. + self.laine * 0.7 * sin(i as f64 * 2.3 + j as f64 * 1.8)
        };
        let fanon = |i: usize, _: usize, th: f64| {
            let bas = PI - depuis_echine(th).abs();
            1. + if bas < 0.85 {
                0.24 * sin(PI * i as f64 / k as f64) * cos(bas * 1.4)
            } else {
                0.
            }
        };
        let bosse: Option<Bosse> = if k > 6 && self.laine > 0. {
            Some(&laine)
        } else if k > 6 && self.fanon {
            Some(&fanon)
        } else {
            None
        };
        fuseau(&sections, s, HAUT, [c.b[0] * 0.4, c.h[1] * 0.6], bosse)
    }
    /// Crinière de neuf coupes et six côtés, avec un toupet chez le cheval.
    pub fn criniere(&self, epais: f64) -> Vec<Triangle> {
        const K: usize = 9;
        let c = &self.cou;
        let (pts, hauts) = c.ligne(K);
        let cheval = c.long < 1.2;
        let sections: Vec<_> = (1..K)
            .map(|i| {
                let s = i as f64 / (K - 1) as f64;
                let h = effile(c.h, s) * 0.84;
                let retombe = if cheval {
                    0.038 * sin(PI * (0.15 + 0.8 * s)) * epais
                } else {
                    0.
                };
                let mut centre = vadd(pts[i], vmul(hauts[i], h));
                centre[2] += retombe * 0.55;
                Section::ronde(
                    centre,
                    (0.048 + 0.072 * sin(PI * (0.08 + 0.88 * s))) * epais,
                    0.022 + retombe * 0.7,
                    (0.030 + retombe * 0.55) * epais,
                )
            })
            .collect();
        let mut tris = fuseau(&sections, 6, HAUT, [0.035, 0.045], None);
        if cheval {
            let o = vadd(pts[K - 1], vmul(hauts[K - 1], c.h[1] * 0.88));
            let toupet = [
                o,
                [o[0] + 0.06, o[1] + 0.01, 0.01],
                [o[0] + 0.12, o[1] - 0.09, 0.018],
            ];
            let rayons = [0.036, 0.03, 0.01].map(|r| rond(r * epais));
            tris.extend(tube(&toupet, &rayons, 5, HAUT, None, None));
        }
        tris
    }
    /// Arcades, ganaches, chanfrein, mufle et menton.
    fn relief_tete(&self, k: usize, i: usize, th: f64) -> f64 {
        let u = abscisse(i, k);
        let ta = depuis_echine(th);
        let bas = PI - ta.abs();
        let cote = ta.abs() - PI / 2.;
        let mut g = 1.;
        if u > 0.14 && u < 0.36 {
            g += 0.12 * sin(PI * (u - 0.14) / 0.22) * exp(-carre(ta.abs() - 0.55) * 5.);
        }
        if u > 0.15 && u < 0.48 {
            let joue = if self.criniere || self.fanon {
                0.14
            } else {
                0.09
            };
            g += joue * sin(PI * (u - 0.15) / 0.33) * exp(-(cote * cote) * 2.5);
        }
        if u > 0.46 && u < 0.80 && !self.tete.nez {
            g -= 0.06 * sin(PI * (u - 0.46) / 0.34) * exp(-(ta * ta) * 6.);
        }
        if u > 0.78 {
            let mufle = if self.tete.nez { 0.18 } else { 0.10 };
            g += mufle
                * sin(PI * crate::circuit::min(1., (u - 0.78) / 0.22))
                * exp(-(cote * cote) * 2.8);
        }
        if u > 0.80 && bas < 0.9 {
            g += 0.07 * sin(PI * (u - 0.80) / 0.20) * cos(bas * 1.3);
        }
        g
    }
    fn crane(&self, k: usize, s: usize, avec_oreilles: bool) -> Vec<Triangle> {
        let t = &self.tete;
        let ProfilTete { haut, bas, larg } = t.profil();
        let sections: Vec<_> = (0..k)
            .map(|i| {
                let u = -0.06 + 1.06 * (1. - cos(PI * i as f64 / (k - 1) as f64)) / 2.;
                let (hu, bu) = (haut.a(u), bas.a(u));
                Section::ronde(
                    [u * t.long, (hu + bu) / 2., 0.],
                    (hu - bu) / 2.,
                    (hu - bu) / 2.,
                    larg.a(u),
                )
                .exposants(2.15, 2.)
            })
            .collect();
        let relief = |i: usize, _: usize, th: f64| self.relief_tete(k, i, th);
        let bosse: Option<Bosse> = if k > 10 { Some(&relief) } else { None };
        let bout = if t.nez { 0.005 } else { t.long * 0.045 };
        let mut tris = fuseau(&sections, s, HAUT, [t.haut * 0.12, bout], bosse);
        if t.nez && k > 8 {
            // Boutoir : disque évasé au bout du museau.
            let (hu, bu) = (haut.a(1.), bas.a(1.));
            let ym = (hu + bu) / 2.;
            let rm = max(0.058, (hu - bu) * 0.62);
            let lm = max(0.066, larg.a(1.) * 1.05);
            let groin = [
                Section::ronde([t.long * 0.94, ym, 0.], rm * 0.86, rm * 0.84, lm * 0.90)
                    .exposants(2.4, 2.2),
                Section::ronde(
                    [t.long * 1.01, ym + 0.006, 0.],
                    rm * 1.08,
                    rm * 1.02,
                    lm * 1.12,
                )
                .exposants(2.6, 2.4),
                Section::ronde(
                    [t.long * 1.045, ym + 0.008, 0.],
                    rm * 0.98,
                    rm * 0.92,
                    lm * 1.02,
                )
                .exposants(2.6, 2.4),
            ];
            tris.extend(fuseau(&groin, 10, HAUT, [0.01, 0.004], None));
        }
        if self.laine > 0. && k > 8 {
            tris.extend(ovoide(
                [t.long * 0.16, haut.a(0.16) * 1.05, 0.],
                [t.long * 0.22, t.haut * 0.28, t.large * 0.92],
                6,
                7,
                IDENTITE,
            ));
        }
        if avec_oreilles {
            let [lo, la, ep, ecart, recul] = t.oreille;
            let cornet: [Section; 7] = std::array::from_fn(|i| {
                let s = i as f64 / 6.;
                let e = ep * (1.15 - 0.55 * s);
                Section::ronde(
                    [0.20 * sin(PI * s) * la, s * lo, 0.],
                    e,
                    e,
                    la * pow(sin(PI * (0.08 + 0.88 * s)), 0.72),
                )
            });
            let o = fuseau(&cornet, 7, AVANT, [ep, lo * 0.06], None);
            let place = [t.long * 0.12, haut.a(0.12) * 0.84, t.large * 0.54];
            tris.extend(paire(deplacer(&o, mm(mz(recul), mx(ecart)), place)));
        }
        if self.barbe {
            let pts = [
                [t.long * 0.56, bas.a(0.56) * 0.9, 0.],
                [t.long * 0.50, bas.a(0.50) - 0.09, 0.],
                [t.long * 0.43, bas.a(0.44) - 0.16, 0.],
            ];
            tris.extend(tube(
                &pts,
                &[0.030, 0.024, 0.010].map(rond),
                5,
                HAUT,
                None,
                None,
            ));
        }
        if self.fanon {
            let pts = [(0.34, 0.01), (0.24, 0.10), (0.16, 0.18), (0.10, 0.24)]
                .map(|(u, h)| [t.long * u, bas.a(u) - h, 0.]);
            tris.extend(tube(
                &pts,
                &[0.055, 0.048, 0.036, 0.016].map(rond),
                6,
                HAUT,
                None,
                None,
            ));
        }
        tris
    }
    fn yeux(&self) -> Vec<Triangle> {
        let t = &self.tete;
        let ProfilTete { haut, larg, .. } = t.profil();
        let r = max(0.009, t.haut * 0.095);
        paire(ovoide(
            [t.long * 0.28, haut.a(0.28) * 0.42, larg.a(0.28) * 0.92],
            [r, r, r * 0.78],
            5,
            6,
            IDENTITE,
        ))
    }
    /// Attache et volume de la queue.
    fn appendice(&self) -> ([f64; 2], Vec<Triangle>) {
        const S: usize = 7;
        let attache = [-self.l / 2. + self.l * 0.03, self.h * self.croupe * 0.93];
        let queue = |pts: &[V3], r: &[V3]| tube(pts, r, S, HAUT, None, None);
        let tris = match self.queue {
            Queue::Crins => queue(
                &[
                    [0., 0., 0.],
                    [-0.14, -0.04, 0.],
                    [-0.24, -0.24, 0.],
                    [-0.27, -0.54, 0.],
                    [-0.24, -0.78, 0.],
                    [-0.18, -0.92, 0.],
                ],
                &[
                    [0.055, 0.055, 0.048],
                    [0.072, 0.072, 0.062],
                    [0.095, 0.095, 0.088],
                    [0.11, 0.11, 0.105],
                    [0.082, 0.082, 0.08],
                    [0.032, 0.032, 0.035],
                ],
            ),
            Queue::Courte => queue(
                &[[0., 0., 0.], [-0.045, -0.06, 0.], [-0.065, -0.16, 0.]],
                &[
                    [0.036, 0.036, 0.042],
                    [0.038, 0.036, 0.044],
                    [0.024, 0.022, 0.03],
                ],
            ),
            Queue::Laine => queue(
                &[[0., 0., 0.], [-0.06, -0.07, 0.], [-0.085, -0.18, 0.]],
                &[0.072, 0.076, 0.048].map(rond),
            ),
            Queue::Touffue => queue(
                &[[0., 0., 0.], [-0.07, -0.01, 0.], [-0.15, -0.04, 0.]],
                &[0.032, 0.046, 0.030].map(rond),
            ),
            Queue::Fine | Queue::Touffe => {
                let l = if self.queue == Queue::Touffe {
                    0.48
                } else {
                    self.l * 0.34
                };
                let mut t = queue(
                    &[
                        [0., 0., 0.],
                        [-0.05, -l * 0.3, 0.],
                        [-0.08, -l * 0.7, 0.],
                        [-0.08, -l, 0.],
                    ],
                    &[0.026, 0.020, 0.015, 0.012].map(rond),
                );
                t.extend(ovoide(
                    [-0.08, -l - 0.07, 0.],
                    [0.038, 0.105, 0.038],
                    5,
                    6,
                    IDENTITE,
                ));
                t
            }
        };
        (attache, tris)
    }
    fn squelette(&self) -> Squelette {
        let (t, c) = (&self.tete, &self.cou);
        let (pts, _) = c.ligne(9);
        let e = pts[8];
        let b = [self.l / 2. - self.l * 0.12, self.h - self.p * c.base];
        let membre = |x: f64, y: f64, z: f64, r: f64, t1: f64, t2: f64| {
            let long = y / (r * cos(t1) + (1. - r) * cos(t1 + t2));
            Attache {
                x,
                y,
                z,
                t1,
                t2,
                l1: r * long,
                l2: (1. - r) * long,
            }
        };
        let av = membre(
            self.l * 0.34,
            self.h - 0.62 * self.p,
            self.w * 0.58,
            0.5,
            0.03,
            -0.05,
        );
        let ar = membre(
            -self.l * 0.33,
            self.h * self.croupe - 0.44 * self.p,
            self.w * 0.52 * self.hanches,
            0.54,
            -0.2,
            0.34,
        );
        let museau = |d: f64, a: f64| {
            let r = mz(d);
            b[1] + mv(r, e)[1] + mv(mm(r, mz(t.angle + a)), [t.long, 0., 0.])[1]
        };
        // Inclinaison du cou qui pose le mufle à la hauteur broutée.
        let tete_broute = -0.35;
        let (mut bas, mut haut) = (-2.2, 0.4);
        for _ in 0..40 {
            let m = (bas + haut) / 2.;
            if museau(m, tete_broute) > self.broute {
                haut = m;
            } else {
                bas = m;
            }
        }
        Squelette {
            b,
            e,
            av,
            ar,
            cou_broute: max(-1.9, (bas + haut) / 2.),
            tete_broute,
            cou_alerte: 0.22,
            tete_alerte: 0.3,
            hauteur: max(self.h, b[1] + e[1] + t.haut * 0.6),
            longueur: self.l + c.long * cos(c.angle) + t.long * 0.5,
        }
    }
    /// Sépare les zones de couleur du torse.
    fn colorer(&self, tris: Vec<Triangle>) -> Vec<Vec<Triangle>> {
        let profil = self.profil();
        let u = |p: V3| borner((p[0] + self.l / 2.) / self.l, 0., 1.);
        let ventre = |marge: f64| {
            let profil = &profil;
            move |p: V3| (profil.dos.a(u(p)) - profil.prof.a(u(p)) + self.p * marge) - p[1]
        };
        match self.regions {
            Regions::Unie => vec![tris],
            Regions::Croupe => decouper(&tris, |p| {
                1. - carre((p[0] + self.l * 0.5) / (self.l * 0.16))
                    - carre((p[1] - self.h * 0.82) / (self.h * 0.2))
            })
            .into(),
            Regions::Ventre => decouper(&tris, ventre(0.2)).into(),
            Regions::Bande => {
                let [haut, bas] = decouper(&tris, ventre(0.32));
                let [bande, ventre] = decouper(&bas, ventre(0.19));
                vec![haut, bande, ventre]
            }
            Regions::Taches => {
                let [lignes, taches] = decouper(&tris, voronoi(0.24, 0.034, 977));
                vec![taches, lignes]
            }
        }
    }
}

/// Attache d'un membre et longueurs de ses deux segments.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Attache {
    pub x: f64,
    pub y: f64,
    pub z: f64,
    pub t1: f64,
    pub t2: f64,
    pub l1: f64,
    pub l2: f64,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Squelette {
    /// Base du cou, puis son bout depuis cette base.
    pub b: [f64; 2],
    pub e: V3,
    pub av: Attache,
    pub ar: Attache,
    pub cou_broute: f64,
    pub tete_broute: f64,
    pub cou_alerte: f64,
    pub tete_alerte: f64,
    pub hauteur: f64,
    pub longueur: f64,
}

/// Variantes d'une forme : sans cornes, cornes du mâle, cornes de la femelle.
pub type Variantes = [Rang; 3];
#[derive(Clone, Debug, PartialEq)]
pub struct Modele {
    pub q: Quadrupede,
    pub rig: Squelette,
    pub torse: Vec<Rang>,
    pub torse_moyen: Vec<Rang>,
    pub cou: Vec<Rang>,
    pub tete: Rang,
    pub yeux: Rang,
    pub criniere: Option<Rang>,
    pub queue: Rang,
    pub attache_queue: [f64; 2],
    /// Cou et tête d'une pièce, à moyenne distance.
    pub coutete: Variantes,
    pub loin: Variantes,
    /// Cornes du mâle et de la femelle.
    pub cornes: Option<[Rang; 2]>,
}
impl Modele {
    pub fn inscrire(f: &mut Formes, q: Quadrupede, porte: Option<Cornes>) -> Self {
        let nom = |n: &str| format!("{}-{n}", q.nom);
        let rig = q.squelette();
        let angle = q.tete.angle;
        let mut parts = |prefixe: &str, tris: Vec<Vec<Triangle>>| -> Vec<Rang> {
            (tris.into_iter().enumerate())
                .map(|(k, t)| f.inscrire(&nom(&format!("{prefixe}{k}")), t))
                .collect()
        };
        let torse = parts("torse", q.colorer(q.torse(22, 16)));
        let torse_moyen = parts("torse-moyen", q.colorer(q.torse(10, 8)));
        let encolure = q.encolure(9, 12);
        let cou = parts(
            "cou",
            if q.regions == Regions::Taches {
                let [lignes, taches] = decouper(&encolure, voronoi(0.24, 0.034, 977));
                vec![taches, lignes]
            } else {
                vec![encolure]
            },
        );
        let tete = f.inscrire(&nom("tete"), q.crane(16, 12, true));
        let yeux = f.inscrire(&nom("yeux"), q.yeux());
        let criniere = q.criniere.then(|| {
            let epais = if q.nom == "girafe" { 0.75 } else { 1.05 };
            f.inscrire(&nom("criniere"), q.criniere(epais))
        });
        let (attache_queue, tris) = q.appendice();
        let queue = f.inscrire(&nom("queue"), tris);

        let mut sans = q.encolure(4, 6);
        sans.extend(deplacer(&q.crane(6, 7, true), mz(angle), rig.e));
        let coutete = f.inscrire(&nom("coutete"), sans.clone());
        let loin = f.inscrire(&nom("loin"), q.silhouette(&rig, None));
        let mut md = Self {
            q,
            rig,
            torse,
            torse_moyen,
            cou,
            tete,
            yeux,
            criniere,
            queue,
            attache_queue,
            coutete: [coutete; 3],
            loin: [loin; 3],
            cornes: None,
        };
        let Some(porte) = porte else {
            return md;
        };
        let mut paire_de = |taille: f64, femelle: bool, suffixe: &str| {
            let sur_tete = |s| q.cornes(porte.genre, taille, femelle, s);
            let cornes = f.inscrire(&nom(&format!("cornes{suffixe}")), sur_tete(6));
            let mut tris = sans.clone();
            tris.extend(deplacer(&sur_tete(4), mz(angle), rig.e));
            let coutete = f.inscrire(&nom(&format!("coutete-cornes{suffixe}")), tris);
            let loin = f.inscrire(
                &nom(&format!("loin-cornes{suffixe}")),
                q.silhouette(&rig, Some(&sur_tete(3))),
            );
            [cornes, coutete, loin]
        };
        let male = paire_de(porte.taille, false, "");
        let femelle = porte
            .autre_taille()
            .map_or(male, |taille| paire_de(taille, true, "-f"));
        md.cornes = Some([male[0], femelle[0]]);
        md.coutete = [coutete, male[1], femelle[1]];
        md.loin = [loin, male[2], femelle[2]];
        md
    }
}
impl Quadrupede {
    /// Cornes dans le repère de la tête.
    fn cornes(&self, genre: Genre, taille: f64, femelle: bool, s: usize) -> Vec<Triangle> {
        let (base, tris) = cornes(genre, &self.tete, taille, femelle, s);
        // Les défenses suivent déjà la mâchoire.
        let m = if genre == Genre::Defenses {
            IDENTITE
        } else {
            mz(-self.tete.angle)
        };
        deplacer(&tris, m, base)
    }
    /// Animal d'une seule pièce pour le lointain.
    fn silhouette(&self, r: &Squelette, cornes: Option<&[Triangle]>) -> Vec<Triangle> {
        let b0 = [r.b[0], r.b[1], 0.];
        let mut s = self.torse(8, 6);
        let mut avant = self.encolure(3, 5);
        avant.extend(deplacer(&self.crane(5, 5, false), mz(self.tete.angle), r.e));
        s.extend(deplacer(&avant, IDENTITE, b0));
        if let Some(cornes) = cornes {
            s.extend(deplacer(cornes, mz(self.tete.angle), vadd(r.e, b0)));
        }
        for (p, epais) in [(&r.av, 0.14), (&r.ar, 0.2)] {
            for z in [-p.z, p.z] {
                let g = self.epaisseur[0] * epais * (p.l1 + p.l2) * 0.5;
                let genou = p.x + sin(p.t1) * p.l1;
                let pts = [
                    [p.x, p.y, z],
                    [genou, p.y - cos(p.t1) * p.l1, z],
                    [genou + sin(p.t1 + p.t2) * p.l2, 0.01, z],
                ];
                s.extend(tube(
                    &pts,
                    &[g, g * 0.55, g * 0.5].map(rond),
                    4,
                    AVANT,
                    Some([0., 0.]),
                    None,
                ));
            }
        }
        s
    }
}
