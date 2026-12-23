//! Tenue d'automne d'un spectateur : parties montrées, couleurs et traits, tirés de sa propre graine.
use super::maillages::{empaqueter, partie as p};
use super::{Place, Posture, V3};
use crate::export::animaux::hasard::Alea;

const HAUTS: [V3; 12] = [
    [0.20, 0.20, 0.22],
    [0.12, 0.16, 0.30],
    [0.42, 0.28, 0.16],
    [0.30, 0.32, 0.26],
    [0.55, 0.12, 0.10],
    [0.62, 0.55, 0.40],
    [0.38, 0.38, 0.40],
    [0.16, 0.30, 0.22],
    [0.58, 0.38, 0.14],
    [0.10, 0.10, 0.11],
    [0.70, 0.66, 0.58],
    [0.40, 0.12, 0.18],
];
const BAS: [V3; 10] = [
    [0.17, 0.23, 0.37],
    [0.23, 0.31, 0.47],
    [0.12, 0.15, 0.26],
    [0.62, 0.55, 0.42],
    [0.34, 0.24, 0.16],
    [0.36, 0.36, 0.38],
    [0.09, 0.09, 0.10],
    [0.30, 0.30, 0.20],
    [0.80, 0.78, 0.72],
    [0.20, 0.27, 0.42],
];
const COIFFES: [V3; 8] = [
    [0.80, 0.10, 0.08],
    [0.92, 0.90, 0.86],
    [0.10, 0.14, 0.32],
    [0.90, 0.74, 0.12],
    [0.08, 0.08, 0.09],
    [0.14, 0.42, 0.24],
    [0.85, 0.40, 0.10],
    [0.30, 0.52, 0.80],
];
const LAINES: [V3; 7] = [
    [0.70, 0.10, 0.10],
    [0.12, 0.16, 0.34],
    [0.38, 0.38, 0.40],
    [0.16, 0.36, 0.22],
    [0.86, 0.84, 0.80],
    [0.55, 0.30, 0.10],
    [0.45, 0.12, 0.30],
];
/// Sombres et unis : des couleurs vives les feraient passer pour des parasols.
const PARAPLUIES: [V3; 7] = [
    [0.030, 0.030, 0.034],
    [0.045, 0.045, 0.050],
    [0.028, 0.036, 0.070],
    [0.036, 0.034, 0.032],
    [0.060, 0.030, 0.032],
    [0.030, 0.030, 0.034],
    [0.040, 0.046, 0.052],
];
const DRAPEAUX: [V3; 5] = [
    [0.85, 0.10, 0.08],
    [0.92, 0.76, 0.10],
    [0.10, 0.26, 0.70],
    [0.10, 0.50, 0.26],
    [0.92, 0.92, 0.90],
];
/// Le rouge des monoplaces.
const ROUGE: V3 = [0.80, 0.09, 0.07];
const BLANC_CASSE: V3 = [0.90, 0.89, 0.85];

fn choisir(r: &mut Alea, l: &[V3]) -> V3 {
    l[entier(r, l.len() as f64) as usize % l.len()]
}
fn entier(r: &mut Alea, n: f64) -> u32 {
    (r.tirer() * n).floor() as u32
}
fn nuancer(r: &mut Alea, c: V3, k: f64) -> V3 {
    let f = 1. + (r.tirer() - 0.5) * k;
    c.map(|v| v * f)
}
/// Blanc, crème ou sable.
fn clair(c: V3) -> bool {
    0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] > 0.6
}
const fn bits(parties: &[u8]) -> u32 {
    let (mut masque, mut i) = (0, 0);
    while i < parties.len() {
        masque |= 1 << parties[i];
        i += 1;
    }
    masque
}

/// Parties montrées et traits, puis haut, seconde couleur, bas, couvre-chef et accessoire.
///
/// Traits : 0-1 posture, 2-4 peau, 5-7 cheveux, 8-9 chaussures, 10 féminin, 14 casquette à l'envers, 15 deux bras,
/// 16 applaudit, 17 sautille, 18-21 motif, 22-23 abri, 24-27 visage, 28-29 maintien. Les manches courtes (11), le short
/// (12) et les gants (13) n'existent qu'en d'autres saisons.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(super) struct Tenue {
    pub masque: u32,
    pub traits: u32,
    pub haut: u32,
    pub second: u32,
    pub bas: u32,
    pub coiffe: u32,
    pub accessoire: u32,
}
impl Tenue {
    pub fn tirer(r: &mut Alea, posture: Posture, place: &Place) -> Self {
        let feminin = r.tirer() < 0.38;
        let peau = if r.tirer() < 0.72 {
            4 + entier(r, 4.)
        } else {
            entier(r, 4.)
        };
        let age = if place.enfant { 0. } else { r.tirer() };
        let mut cheveux = entier(r, 6.);
        if age > 0.78 {
            cheveux = if r.tirer() < 0.6 { 6 } else { 7 };
        } else if peau < 3 && cheveux > 2 {
            cheveux = entier(r, 2.);
        }
        const COURTS: u32 = bits(&[p::CHEVEUX_DESSUS, p::CHEVEUX_TOUR]);
        let mut masque = bits(&[p::CORPS, p::YEUX]);
        let coupe = r.tirer();
        masque |= if feminin {
            if coupe < 0.45 {
                COURTS | bits(&[p::CHEVEUX_LONGS])
            } else if coupe < 0.72 {
                COURTS | bits(&[p::QUEUE])
            } else if coupe < 0.86 {
                bits(&[p::VOLUME])
            } else {
                COURTS
            }
        } else if age > 0.62 && coupe < 0.45 {
            if coupe < 0.12 {
                0
            } else {
                bits(&[p::CHEVEUX_TOUR])
            }
        } else if coupe < 0.08 {
            bits(&[p::VOLUME])
        } else if coupe < 0.14 {
            COURTS | bits(&[p::CHEVEUX_LONGS])
        } else {
            COURTS
        };
        if !feminin && !place.enfant && r.tirer() < 0.26 {
            masque |= bits(&[p::MOUSTACHE]);
        }
        let tete = r.tirer();
        let mut coiffe = choisir(r, &COIFFES);
        let mut envers = false;
        const CASQUETTE: f64 = 0.20;
        const BOB: f64 = 0.04;
        const BONNET: f64 = 0.10;
        const SANS_DESSUS: u32 = !bits(&[p::CHEVEUX_DESSUS, p::VOLUME]);
        if tete < CASQUETTE {
            masque = masque & SANS_DESSUS | bits(&[p::CASQUETTE]);
            envers = r.tirer() < 0.12;
            if r.tirer() < 0.3 {
                coiffe = BLANC_CASSE;
            }
        } else if tete < CASQUETTE + BOB {
            masque = masque & SANS_DESSUS | bits(&[p::BOB]);
        } else if tete < CASQUETTE + BOB + BONNET {
            masque = masque & !(COURTS | bits(&[p::VOLUME, p::QUEUE])) | bits(&[p::BONNET]);
            coiffe = choisir(r, &LAINES);
        }
        let teinte = choisir(r, &HAUTS);
        let mut haut = nuancer(r, teinte, 0.22);
        if r.tirer() < 0.12 {
            haut = nuancer(r, ROUGE, 0.12);
        }
        let m = r.tirer();
        let motif = [0.56, 0.66, 0.73, 0.80, 0.88, 0.94]
            .iter()
            .filter(|&&seuil| m >= seuil)
            .count() as u32;
        let second = if r.tirer() < 0.55 {
            BLANC_CASSE
        } else {
            let teinte = choisir(r, &COIFFES);
            nuancer(r, teinte, 0.2)
        };
        let teinte = choisir(r, &BAS);
        let mut bas = nuancer(r, teinte, 0.18);
        // Blanc sur blanc ferait un mannequin : le bas passe au bleu du jean.
        if clair(haut) && clair(bas) {
            bas = [bas[0] * 0.26, bas[1] * 0.32, bas[2] * 0.52];
        }
        let echarpe = r.tirer() < 0.14;
        if echarpe {
            masque |= bits(&[p::ECHARPE]);
        }
        // Au sec sous un toit ; à découvert, parapluie, capuche ou rien. Le tirage a toujours lieu.
        let t = r.tirer();
        let abri = if place.abrite {
            3
        } else if t < 0.46 {
            1
        } else if t < 0.80 {
            2
        } else {
            0
        };
        if abri == 1 {
            masque |= bits(&[p::PARAPLUIE]);
        }
        if abri == 2 {
            masque |= bits(&[p::CAPUCHE]);
        }
        let palette: &[V3] = if abri == 1 {
            &PARAPLUIES
        } else if echarpe {
            &LAINES
        } else {
            &DRAPEAUX
        };
        let accessoire = choisir(r, palette);
        if abri != 1 && !echarpe && r.tirer() < 0.10 {
            masque |= bits(&[p::DRAPEAU]);
        }
        let chaussures = entier(r, 4.);
        let deux_bras = r.tirer() < 0.45;
        let applaudit = r.tirer() < 0.25;
        let sautille = posture != Posture::Assis && r.tirer() < 0.35;
        let maintien = if r.tirer() < 0.62 {
            0
        } else if r.tirer() < 0.55 {
            1
        } else {
            2
        };
        let visage = entier(r, 16.);
        let oui = |v: bool, rang: u32| u32::from(v) << rang;
        Self {
            masque,
            traits: posture as u32
                | peau << 2
                | cheveux << 5
                | chaussures << 8
                | oui(feminin, 10)
                | oui(envers, 14)
                | oui(deux_bras, 15)
                | oui(applaudit, 16)
                | oui(sautille, 17)
                | motif << 18
                | abri << 22
                | visage << 24
                | maintien << 28,
            haut: empaqueter(haut),
            second: empaqueter(second),
            bas: empaqueter(bas),
            coiffe: empaqueter(coiffe),
            accessoire: empaqueter(accessoire),
        }
    }
}
