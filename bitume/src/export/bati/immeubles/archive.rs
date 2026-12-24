//! Archive `.bati`. Sommets rangés par colonnes, 18 octets chacun : position en centimètres autour du centre du lot
//! (x, y, z en i16), immeuble (u16), coordonnées de façade au 1/64 m (u, v en i16), longueur du mur au 1/8 m sur
//! 10 bits et drapeaux sur 6 bits (u16), normale 3 × 10 bits et partie sur 2 bits (u32). Les trois colonnes de
//! position et les indices (16 bits, relatifs au premier sommet du lot) sont écrits en écarts successifs.
use super::faces::Faces;
use super::tirages::hacher;
use super::{Immeuble, Stats, Toiture, appareil};
use crate::circuit::{arrondi, max, min};
use crate::decor::Objet;
use crate::export::animaux::bibliotheque::pigment;
use crate::export::bati::garrigue::entier32;
use crate::export::bati::releve::{Reference, Style};
use crate::export::bati::ville::Arbre;
use ferro::fmath::hypot3;
use std::collections::HashMap;

/// « BAT1 ».
const SIGNATURE: u32 = 0x4241_5431;
const STYLE_REPERE: u32 = 15;

/// Teintes, cotes et style d'un immeuble ou d'un repère, lus par le fragment de façade.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(super) struct Fiche {
    /// Mur, toit, menuiserie et store.
    pigments: [u32; 4],
    /// Sol, égout, rez-de-chaussée, étage, travée et recul.
    cotes: [f64; 6],
    style: u32,
    graine: u32,
}
impl Fiche {
    pub fn immeuble(im: &Immeuble) -> Self {
        let plat = im.plat();
        let carreaux = im.secteur == 0 && !im.moderne && !im.ouvrage;
        let toit = match (plat, carreaux, im.ouvrage) {
            (false, ..) => im.tuile,
            (true, true, _) => [0.41, 0.225, 0.15],
            (true, false, true) => im.enduit.map(|x| 0.62 * x),
            (true, false, false) => [0.37, 0.36, 0.34],
        };
        let matiere_toit = match (plat, carreaux) {
            (true, true) => 23.75,
            (true, false) => 22.375,
            (false, _) if im.mecanique => 23.75,
            (false, _) => 24.25,
        };
        let matiere_mur = if im.style == Style::Pierre || im.ouvrage {
            if im.baie == appareil::LISSE && im.ouvrage {
                22.375
            } else {
                23.125
            }
        } else if matches!(im.style, Style::Residence | Style::Hangar) {
            22.375
        } else {
            22.25
        };
        let forme = match im.toiture {
            Toiture::Croupes => 1,
            Toiture::DeuxPans => 2,
            _ => 0,
        };
        let style = im.style as u32
            | entier32(im.niveaux) << 4
            | im.baie << 8
            | u32::from(im.commerce) << 11
            | u32::from(im.balcons) << 12
            | u32::from(plat) << 13
            | u32::from(im.premier) << 14
            | u32::from(im.moderne) << 15
            | im.secteur << 16
            | forme << 20
            | im.entree << 22
            | u32::from(im.arriere) << 25
            | u32::from(im.garages) << 26;
        Self {
            pigments: [
                pigment(im.enduit, matiere_mur),
                pigment(toit, matiere_toit),
                pigment(im.volet, 10.25),
                pigment(im.store, 0.),
            ],
            cotes: [im.sol, im.egout, im.rdc, im.etage, im.travee, im.f.d],
            style,
            graine: im.graine,
        }
    }
    /// Fiche d'un objet lointain : sa teinte et sa matière d'origine.
    pub fn repere(o: &Objet, rang: usize) -> Self {
        let haut = o.s[1].abs();
        Self {
            pigments: [
                pigment(o.couleur, if o.mat.is_nan() { 0. } else { o.mat }),
                0,
                0,
                0,
            ],
            cotes: [o.p[1] - haut / 2., haut, 0., 0., 0., 0.],
            style: STYLE_REPERE,
            graine: hacher(&Reference::Numero(rang as u32)),
        }
    }
}

/// Entier de 16 bits signé, rangé sans signe.
fn court(x: f64, quoi: &str) -> Result<u16, String> {
    if x.fract() != 0. || !(-32768. ..=32767.).contains(&x) {
        return Err(format!("{quoi} hors bornes {x}"));
    }
    Ok(x as i16 as u16)
}
/// Écarts successifs modulo 65 536.
fn ecarts(t: &mut [u16]) {
    for i in (1..t.len()).rev() {
        t[i] = t[i].wrapping_sub(t[i - 1]);
    }
}
struct Lot {
    centre: [f64; 3],
    rayon: f64,
    entiers: [u32; 5],
}
/// Contenu de l'archive avant compression. Les lots et les fiches d'abord : le lecteur connaît les centres avant les
/// sommets.
pub(super) fn ecrire(
    faces: &Faces,
    fiches: &[Fiche],
    arbres: &[Arbre],
    stats: &mut Stats,
) -> Result<Vec<u8>, String> {
    let mut lots: Vec<Lot> = Vec::new();
    let mut colonnes: [Vec<u16>; 7] = Default::default();
    let mut normales: Vec<u32> = Vec::new();
    let mut indices: Vec<u16> = Vec::new();
    for (anneau, table) in faces.anneaux.iter().enumerate() {
        for toutes in table {
            // Un lot ne dépasse ni 65 536 sommets ni ±327 m autour de son centre.
            let mut debut = 0;
            while debut < toutes.len() {
                let (mut bas, mut haut) = ([f64::INFINITY; 3], [f64::NEG_INFINITY; 3]);
                let (mut fin, mut sommets) = (debut, 0);
                while fin < toutes.len() && sommets + toutes[fin].points.len() <= 65536 {
                    let (mut m, mut g) = (bas, haut);
                    for p in &toutes[fin].points {
                        for k in 0..3 {
                            m[k] = min(m[k], p[k]);
                            g[k] = max(g[k], p[k]);
                        }
                    }
                    if fin > debut && (0..3).any(|k| g[k] - m[k] > 640.) {
                        break;
                    }
                    (bas, haut) = (m, g);
                    sommets += toutes[fin].points.len();
                    fin += 1;
                }
                if fin == debut {
                    return Err("Face trop grande pour un lot".into());
                }
                let centre: [f64; 3] =
                    std::array::from_fn(|k| arrondi((bas[k] + haut[k]) * 50.) / 100.);
                let mut rangs: HashMap<([u16; 7], u32), u16> = HashMap::new();
                let premier = indices.len();
                let origine = normales.len();
                for q in &toutes[debut..fin] {
                    let n511 = q.n.map(|x| entier32(arrondi(x * 511.)) & 1023);
                    let normale = n511[0] | n511[1] << 10 | n511[2] << 20 | q.partie << 30;
                    let mur = entier32(min(1023., arrondi(q.l * 8.))) | q.drapeaux << 10;
                    // L'immeuble et le mot du mur tiennent sur 16 bits : deux sommets que l'original distingue
                    // gardent ici des colonnes différentes.
                    let (Ok(im), Ok(mur)) = (u16::try_from(q.im), u16::try_from(mur)) else {
                        return Err("Immeuble ou mot de mur hors bornes".into());
                    };
                    let mut ids = Vec::with_capacity(q.points.len());
                    for (p, uv) in q.points.iter().zip(&q.uv) {
                        let mut s = [0; 7];
                        for k in 0..3 {
                            s[k] = court(arrondi((p[k] - centre[k]) * 100.), "Position")?;
                        }
                        s[3] = im;
                        for k in 0..2 {
                            s[4 + k] = court(arrondi(uv[k] * 64.), "Coordonnée de façade")?;
                        }
                        s[6] = mur;
                        let neuf = rangs.len();
                        let rang = *rangs.entry((s, normale)).or_insert_with(|| {
                            for (colonne, v) in colonnes.iter_mut().zip(s) {
                                colonne.push(v);
                            }
                            normales.push(normale);
                            neuf as u16
                        });
                        ids.push(rang);
                    }
                    for i in 2..ids.len() {
                        indices.extend([ids[0], ids[i - 1], ids[i]]);
                    }
                }
                if rangs.len() > 65536 {
                    return Err("Trop de sommets dans un lot".into());
                }
                let portee: [f64; 3] =
                    std::array::from_fn(|k| max(haut[k] - centre[k], centre[k] - bas[k]));
                lots.push(Lot {
                    centre,
                    rayon: hypot3(portee[0], portee[1], portee[2]) + 0.01,
                    entiers: [
                        premier as u32,
                        (indices.len() - premier) as u32,
                        origine as u32,
                        rangs.len() as u32,
                        anneau as u32,
                    ],
                });
                debut = fin;
            }
        }
    }
    let (nombre, total) = (normales.len(), indices.len());
    let mut o = Vec::with_capacity(
        32 + 36 * lots.len() + 48 * fiches.len() + 32 * arbres.len() + 18 * nombre + 2 * total,
    );
    let entier = |o: &mut Vec<u8>, v: u32| o.extend(v.to_le_bytes());
    let reel = |o: &mut Vec<u8>, v: f64| o.extend((v as f32).to_le_bytes());
    for v in [nombre, total, lots.len(), fiches.len(), arbres.len()] {
        if v > u32::MAX as usize {
            return Err("Archive du bâti trop grande".into());
        }
    }
    for v in [
        SIGNATURE,
        nombre as u32,
        total as u32,
        lots.len() as u32,
        fiches.len() as u32,
        arbres.len() as u32,
        0,
        0,
    ] {
        entier(&mut o, v);
    }
    for l in &lots {
        for v in l.centre.into_iter().chain([l.rayon]) {
            reel(&mut o, v);
        }
        for v in l.entiers {
            entier(&mut o, v);
        }
    }
    for f in fiches {
        for v in f.pigments {
            entier(&mut o, v);
        }
        for v in f.cotes {
            reel(&mut o, v);
        }
        entier(&mut o, f.style);
        entier(&mut o, f.graine);
    }
    for a in arbres {
        for &v in a {
            if !v.is_finite() {
                return Err("Arbre de ville mal placé".into());
            }
            reel(&mut o, v);
        }
    }
    for (k, colonne) in colonnes.iter_mut().enumerate() {
        if k < 3 {
            ecarts(colonne);
        }
        o.extend(colonne.iter().flat_map(|v| v.to_le_bytes()));
    }
    o.extend(normales.iter().flat_map(|v| v.to_le_bytes()));
    ecarts(&mut indices);
    o.extend(indices.iter().flat_map(|v| v.to_le_bytes()));
    (stats.sommets, stats.lots, stats.arbres, stats.brut) =
        (nombre, lots.len(), arbres.len(), o.len());
    Ok(o)
}
