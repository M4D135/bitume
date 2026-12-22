//! Usure p65 par roue, en mètres parcourus à chaque pas de simulation.
use crate::conduite::Pneus;
use crate::pneus::{DISTANCE_MAX, RoueEtat, SOLLICITATION_MAX};

pub enum Sol {
    Piste,
    Vibreur,
    Herbe,
    Neige,
}

pub enum Lecture {
    Fraiche,
    Perimee,
    Recul,
}

pub struct Contact {
    pub present: bool,
    pub contact: bool,
    pub perdue: bool,
    pub charge: f64,
    pub glisse: f64,
}

pub struct Mouvement {
    pub dt: f64,
    pub distance: f64,
    pub eau: f64,
    pub neige: f64,
    pub vitesse: f64,
    pub patinage: f64,
    pub exclu: bool,
    pub sol: Sol,
    pub pneus: Pneus,
    pub lecture: Lecture,
}

const CHARGE_REFERENCE: f64 = 1500.0;
const CHARGE_MAX: f64 = 4.0;
const CHARGE_RECUL: f64 = 1471.5;
const ABRASION_PAR_METRE: f64 = 1.0 / 250000.0;
const SURCROIT_GLISSE: f64 = 8.0;
const VITESSE_PATINAGE: f64 = 2.0;
const DISTANCE_GRAINAGE: f64 = 180.0;
const DISTANCE_SALISSURE: f64 = 24.0;
const DISTANCE_NETTOYAGE: f64 = 110.0;
const PAS_MAX: f64 = 0.1;
const VITESSE_CONTACT_MAX: f64 = 180.0;

struct TypeCoeffs {
    sec: f64,
    mouille: f64,
    neige: f64,
}

struct SurfCoeffs {
    abrasion: f64,
    salete: f64,
}

fn borne(n: f64, maximum: f64) -> f64 {
    if n.is_finite() {
        let v = if n <= 0.0 { 0.0 } else { n };
        if v > maximum { maximum } else { v }
    } else {
        0.0
    }
}

fn borne1(n: f64) -> f64 {
    borne(n, 1.0)
}

fn type_coeffs(p: Pneus) -> TypeCoeffs {
    match p {
        Pneus::Slicks => TypeCoeffs {
            sec: 1.0,
            mouille: 0.85,
            neige: 0.18,
        },
        Pneus::Inter => TypeCoeffs {
            sec: 1.35,
            mouille: 0.9,
            neige: 0.20,
        },
        Pneus::Pluie => TypeCoeffs {
            sec: 1.8,
            mouille: 0.95,
            neige: 0.22,
        },
        Pneus::Neige => TypeCoeffs {
            sec: 2.4,
            mouille: 1.8,
            neige: 0.32,
        },
    }
}

fn surf_coeffs(s: &Sol) -> SurfCoeffs {
    match s {
        Sol::Piste => SurfCoeffs {
            abrasion: 1.0,
            salete: 0.0,
        },
        Sol::Vibreur => SurfCoeffs {
            abrasion: 1.12,
            salete: 0.04,
        },
        Sol::Herbe => SurfCoeffs {
            abrasion: 0.35,
            salete: 0.85,
        },
        Sol::Neige => SurfCoeffs {
            abrasion: 1.0,
            salete: 0.45,
        },
    }
}

pub fn pas(p: &Mouvement, contacts: &[Contact; 4], roues: &mut [RoueEtat; 4]) -> u32 {
    pas_masque(p, contacts, roues).count_ones()
}

/// Un bit par pneu modifié. Une roue écartée conserve ses valeurs d'origine.
pub fn pas_masque(p: &Mouvement, contacts: &[Contact; 4], roues: &mut [RoueEtat; 4]) -> u32 {
    let recul = matches!(p.lecture, Lecture::Recul);
    if matches!(p.lecture, Lecture::Perimee) {
        return 0;
    }
    if p.exclu {
        return 0;
    }
    if !p.dt.is_finite() || p.dt <= 0.0 || p.dt > PAS_MAX {
        return 0;
    }
    if !p.distance.is_finite() {
        return 0;
    }
    if recul && (!p.vitesse.is_finite() || p.vitesse >= 0.0) {
        return 0;
    }
    let d = p.distance.abs();
    if d / p.dt > VITESSE_CONTACT_MAX {
        return 0;
    }
    let eau = borne1(p.eau);
    let neige = match p.sol {
        Sol::Neige => 1.0,
        _ => borne1(p.neige),
    };
    let t = type_coeffs(p.pneus);
    let surf = surf_coeffs(&p.sol);
    let climat = (t.sec + (t.mouille - t.sec) * eau) * (1.0 - neige) + t.neige * neige;
    let patinage = if recul { 0.0 } else { borne1(p.patinage) };
    let salete_cible = {
        let a = surf.salete;
        let b = 0.45 * neige;
        if a > b { a } else { b }
    };
    let mut touches: u32 = 0;
    for i in 0..4 {
        let c = &contacts[i];
        if !c.present || !c.contact || c.perdue {
            continue;
        }
        if !recul && (!c.charge.is_finite() || c.charge <= 0.0) {
            continue;
        }
        let charge = if recul {
            CHARGE_RECUL / CHARGE_REFERENCE
        } else {
            borne(c.charge / CHARGE_REFERENCE, CHARGE_MAX)
        };
        let glisse = if recul { 0.0 } else { borne1(c.glisse) };
        let frottement_arret = if i >= 2 {
            VITESSE_PATINAGE * patinage * glisse * p.dt
        } else {
            0.0
        };
        let distance_active = d + frottement_arret;
        if distance_active <= 1e-9 {
            continue;
        }
        let sollicitation = charge
            * (d * (1.0 + SURCROIT_GLISSE * glisse * glisse)
                + (1.0 + SURCROIT_GLISSE) * frottement_arret);
        let u = &mut roues[i];
        u.distance = {
            let base = borne(u.distance, DISTANCE_MAX) + d;
            if base < DISTANCE_MAX {
                base
            } else {
                DISTANCE_MAX
            }
        };
        u.sollicitation = {
            let base = borne(u.sollicitation, SOLLICITATION_MAX) + sollicitation;
            if base < SOLLICITATION_MAX {
                base
            } else {
                SOLLICITATION_MAX
            }
        };
        u.usure = {
            let base =
                borne1(u.usure) + sollicitation * ABRASION_PAR_METRE * climat * surf.abrasion;
            if base < 1.0 { base } else { 1.0 }
        };
        let grain_cible = {
            let g = glisse * glisse * (if charge < 1.0 { charge } else { 1.0 });
            g * (1.0 - 0.55 * eau) * (1.0 - 0.6 * neige)
        };
        u.grainage = borne1(u.grainage);
        u.grainage += (grain_cible - u.grainage)
            * (1.0 - ferro::fmath::exp(-distance_active / DISTANCE_GRAINAGE));
        u.salete = borne1(u.salete);
        let nettoyage = if salete_cible > u.salete {
            DISTANCE_SALISSURE
        } else {
            DISTANCE_NETTOYAGE / (1.0 + 2.0 * eau)
        };
        u.salete +=
            (salete_cible - u.salete) * (1.0 - ferro::fmath::exp(-distance_active / nettoyage));
        touches |= 1 << i;
    }
    touches
}
