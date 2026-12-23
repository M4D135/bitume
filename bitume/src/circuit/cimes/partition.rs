//! Séquences de la Route-des-Cimes, reprises de `src/route-des-cimes.js`.
use super::{Pente, Sequence};

const N: f64 = f64::NAN;
/// Droite de `droite` mètres à `pente` pour cent.
const fn d(droite: f64, pente: f64) -> Sequence {
    Sequence {
        droite,
        rayon: N,
        angle: N,
        pente: Pente::Fixe(pente),
        ajuste: false,
        stands: false,
        devers: None,
        lieu: 0,
        vibreurs: true,
        limite_d: None,
        bord: None,
        couvert: None,
        pont: None,
        longueur: N,
        courbure: N,
        debut: N,
        fin: N,
    }
}
/// Courbe de rayon et d'angle donnés ; un angle positif tourne à droite.
const fn c(rayon: f64, angle: f64, pente: f64) -> Sequence {
    Sequence {
        droite: N,
        rayon,
        angle,
        ..d(N, pente)
    }
}
impl Sequence {
    const fn a(self, lieu: u8) -> Self {
        Self { lieu, ..self }
    }
    const fn ajustee(self) -> Self {
        Self {
            ajuste: true,
            ..self
        }
    }
    const fn devers(self, devers: f64) -> Self {
        Self {
            devers: Some(devers),
            ..self
        }
    }
    const fn stands(self) -> Self {
        Self {
            stands: true,
            ..self
        }
    }
    const fn sans_vibreurs(self) -> Self {
        Self {
            vibreurs: false,
            ..self
        }
    }
    const fn bord(self, genre: &'static str, nom: &'static str, cote: &'static str) -> Self {
        Self {
            bord: Some([genre, nom, cote]),
            ..self
        }
    }
    const fn couvert(self, genre: &'static str, nom: &'static str, ouvert: &'static str) -> Self {
        Self {
            couvert: Some([genre, nom, ouvert]),
            ..self
        }
    }
}

/// Nom et description des lieux, numérotés à partir de 1.
pub(super) const LIEUX: [(&str, &str); 7] = [
    (
        "Le Bois Noir",
        "forêt dense de sapins, esses en montée, troncs à 3 m du bord",
    ),
    (
        "Le Mur",
        "rampe droite, près de 300 m au-delà de 20 % et une pointe à 30 %, après la gauche lente de la Scierie",
    ),
    (
        "Les Lacets",
        "trois épingles empilées, murs de pierre sèche entre les branches",
    ),
    (
        "Le Balcon du Cirque",
        "corniche taillée dans la paroi, grand virage, le vide à gauche",
    ),
    (
        "Col de l'Aiglière",
        "replat sommital, lac, refuge, galerie paravalanche",
    ),
    (
        "Pont de la Gorge",
        "arche de pierre au-dessus de la gorge, cascade en aval",
    ),
    (
        "Virage du Vide",
        "gauche convexe, contre-dévers, parapet bas au-dessus de la vallée",
    ),
];

/// Longueurs archivées des raccords paraboliques du profil en long.
pub(super) const RACCORDS_PENTE: [f64; 54] = [
    0.,
    60.,
    0.,
    60.,
    60.,
    60.,
    0.,
    60.,
    60.,
    60.,
    0.,
    0.,
    0.,
    60.,
    0.,
    0.,
    60.,
    60.,
    60.,
    72.,
    63.,
    60.,
    60.,
    60.,
    60.,
    60.,
    60.,
    60.,
    60.,
    60.,
    0.,
    60.,
    60.,
    60.,
    60.,
    60.,
    60.,
    60.,
    0.,
    0.,
    60.,
    0.,
    60.,
    60.,
    60.,
    60.,
    79.89977032156744,
    60.,
    0.,
    60.,
    60.,
    60.,
    75.33460365676834,
    60.,
];

const ETUDE: [Sequence; 54] = [
    d(300., 0.).devers(0.).stands(),
    c(260., -30., 1.),
    d(240., 1.).ajustee(),
    c(130., -50., 2.),
    d(180., 3.5).a(1).bord("arbres", "Sapins du Bois Noir", "D"),
    c(90., 50., 4.5).a(1),
    c(80., -70., 4.5).a(1),
    d(220., 3.5).a(1).bord("arbres", "Sapins du Bois Noir", "G"),
    c(110., 45., 4.5).a(1),
    c(95., -45., 3.5).a(1),
    d(160., 3.5).a(1),
    c(130., 35., 3.5).a(1),
    d(260., 3.5).a(1).bord("arbres", "Sapins du Bois Noir", "D"),
    c(130., 65., 4.).a(1).ajustee(),
    d(100., 4.),
    c(45., -90., 4.),
    d(110., 22.).a(2).sans_vibreurs(),
    d(130., 30.).a(2).sans_vibreurs(),
    d(80., 24.).a(2).sans_vibreurs(),
    d(90., 14.).a(2).sans_vibreurs(),
    d(70., 7.).a(2).sans_vibreurs(),
    c(60., 90., 2.).a(3),
    d(320., 6.5).a(3),
    c(32., -180., 4.).a(3).devers(-3.),
    d(230., 7.5).a(3).bord("muret", "Murs des Lacets", "D"),
    c(32., 180., 4.).a(3).devers(3.),
    d(230., 7.5).a(3).bord("muret", "Murs des Lacets", "G"),
    c(34., -180., 4.).a(3).devers(-3.),
    d(200., 5.),
    c(300., 20., 4.).couvert("tunnel", "Tunnel du Rocher", ""),
    d(200., 4.).couvert("tunnel", "Tunnel du Rocher", ""),
    Sequence {
        limite_d: Some(8.2),
        ..c(420., -110., 1.5).a(4).devers(-2.5).sans_vibreurs().bord(
            "vide",
            "Balcon du Cirque",
            "G",
        )
    },
    d(160., 1.)
        .a(4)
        .sans_vibreurs()
        .bord("vide", "Balcon du Cirque", "G"),
    c(180., 40., 0.5).a(5),
    d(260., 0.).a(5),
    c(180., -40., -3.).a(5),
    d(300., -7.).couvert("galerie", "Galerie des Avalanches", "G"),
    c(250., 40., -8.),
    d(170., -8.).couvert("tunnel", "Tunnel des Échelles", ""),
    c(250., 80., -8.),
    d(200., -9.).ajustee(),
    c(170., -40., -9.),
    c(170., 35., -10.),
    d(160., -9.),
    c(160., -125., -8.),
    Sequence {
        pont: Some(["arche", "Pont de la Gorge", ""]),
        ..d(130., -1.).a(6)
    },
    c(150., 40., -8.),
    d(180., -9.).ajustee(),
    c(150., -40., -9.),
    d(120., -7.).ajustee(),
    c(140., -80., -5.)
        .a(7)
        .devers(2.)
        .sans_vibreurs()
        .bord("vide", "Virage du Vide", "D"),
    Sequence {
        pente: Pente::Auto,
        ..d(560., N).ajustee()
    },
    d(220., -1.5),
    d(120., 0.).devers(0.).stands(),
];

/// Partition du jeu, ou celle de l'étude : le jeu allonge deux paliers du Mur et adoucit la première branche des Lacets.
pub(super) fn partition(etude: bool) -> [Sequence; 54] {
    let mut seq = ETUDE;
    if !etude {
        seq[16].droite = 150.;
        seq[20].droite = 100.;
        seq[22].pente = Pente::Fixe(3.);
    }
    seq
}
