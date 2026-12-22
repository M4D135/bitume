//! ABI du profil p65. Les roues et la transmission utilisent le tampon
//! commun lors d'appels synchrones distincts, sans allocation.
use super::{DONNEES, bit};
use bitume::conduite::{
    Commande, Derive, Etat, Pneus, Resultat, Surface, Transmission, Turbo, adherence_voiture,
    conseil,
};

fn propre(x: f64) -> f64 {
    if x.is_finite() { x } else { 0. }
}
fn type_pneu(t: usize) -> Pneus {
    match t {
        1 => Pneus::Inter,
        2 => Pneus::Pluie,
        3 => Pneus::Neige,
        _ => Pneus::Slicks,
    }
}
#[unsafe(no_mangle)]
pub extern "C" fn p65_adherence(
    op: u32,
    t: usize,
    abri: bool,
    eau: f64,
    neige: f64,
    grele: f64,
    gomme: f64,
    usure: f64,
) -> f64 {
    let s = Surface {
        gomme: propre(gomme),
        ..if abri {
            Surface::default()
        } else {
            Surface {
                eau: propre(eau),
                neige: propre(neige),
                grele: propre(grele),
                gomme: 0.,
            }
        }
    };
    let p = type_pneu(t);
    match op {
        0 => p.adherence(s, propre(usure)),
        1 => match conseil(s) {
            Pneus::Slicks => 0.,
            Pneus::Inter => 1.,
            Pneus::Pluie => 2.,
            Pneus::Neige => 3.,
        },
        _ => DONNEES.with_borrow(|v| {
            adherence_voiture(
                p,
                s,
                std::array::from_fn(|i| v[i]),
                std::array::from_fn(|i| propre(v[4 + i])),
            )
        }),
    }
}
use bitume::conduite::Filtres;
#[unsafe(no_mangle)]
pub extern "C" fn p65_filtres(dt: f64) {
    DONNEES.with_borrow_mut(|v| v[64..71].copy_from_slice(&Filtres::calculer(dt).0));
}
#[unsafe(no_mangle)]
pub extern "C" fn p65_moteur(grille: bool) {
    DONNEES.with_borrow_mut(|v| {
        let mut e = Etat::new(0., 0.);
        e.derive = Derive {
            actif: v[0] != 0.,
            sens: v[1],
            duree: v[2],
            charge: v[3],
            niveau: v[4] as usize,
            palier: v[5] as usize,
            fenetre: v[6],
            qualite: v[7],
            contre: v[8],
            perte: v[9],
            grace: v[10],
            amorce: v[11],
            melange: v[12],
            tirage: v[13],
            verrou: v[14] != 0.,
            arme: v[15],
            relache: v[16],
        };
        e.turbo = Turbo {
            reste: v[17],
            niveau: v[18] as usize,
            parfait: v[19] != 0.,
            duree: v[20],
            ecoule: v[21],
            poussee: v[22],
        };
        e.v = v[23];
        e.volant = v[24];
        e.beta = v[25];
        e.rapport = v[26] as usize;
        e.regime = v[27];
        e.coupure = v[28];
        e.rupteur_t = v[29];
        e.bond_t = v[30];
        e.herbe = v[31] != 0.;
        let gaz = v[32];
        let dt = v[33];
        let filtres = Filtres(std::array::from_fn(|i| v[64 + i]));
        let r = if grille {
            Resultat {
                rupteur: e.sur_grille(gaz, filtres),
                ..Default::default()
            }
        } else {
            e.moteur(Transmission {
                commande: Commande {
                    gaz,
                    frein: v[34],
                    derive: v[35] != 0.,
                    manuelle: v[36] != 0.,
                    haut: v[37] != 0.,
                    bas: v[38] != 0.,
                    ..Default::default()
                },
                courbure: v[39],
                en_piste: v[40] != 0.,
                boite_h: v[41] != 0.,
                embrayage: v[42],
                physx: v[43] != 0.,
                dt,
                filtres,
            })
        };
        let d = e.derive;
        let t = e.turbo;
        v[..31].copy_from_slice(&[
            bit(d.actif),
            d.sens,
            d.duree,
            d.charge,
            d.niveau as f64,
            d.palier as f64,
            d.fenetre,
            d.qualite,
            d.contre,
            d.perte,
            d.grace,
            d.amorce,
            d.melange,
            d.tirage,
            bit(d.verrou),
            d.arme,
            d.relache,
            t.reste,
            t.niveau as f64,
            bit(t.parfait),
            t.duree,
            t.ecoule,
            t.poussee,
            e.v,
            e.volant,
            e.beta,
            e.rapport as f64,
            e.regime,
            e.coupure,
            e.rupteur_t,
            e.bond_t,
        ]);
        v[44..58].copy_from_slice(&[
            r.moteur,
            r.embrayage,
            r.melange,
            r.tirage,
            r.sens,
            r.enveloppe,
            r.debut,
            r.niveau as f64,
            bit(r.annule),
            r.duree,
            r.turbo as f64,
            bit(r.parfait),
            r.rapport as f64,
            bit(r.rupteur),
        ]);
    });
}
