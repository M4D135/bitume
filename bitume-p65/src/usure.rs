//! Chaque roue commence à 16 + 10*i. Le masque évite de réécrire les
//! objets non touchés, dont les champs peuvent être absents dans l'hôte.
use super::DONNEES;
use bitume::{
    conduite::Pneus,
    pneus::RoueEtat,
    usure::{self, Contact, Lecture, Mouvement, Sol},
};

#[unsafe(no_mangle)]
pub extern "C" fn p65_usure() -> u32 {
    DONNEES.with_borrow_mut(|v| {
        let p = Mouvement {
            dt: v[0],
            distance: v[1],
            eau: v[2],
            neige: v[3],
            vitesse: v[4],
            patinage: v[5],
            exclu: v[6] != 0.,
            sol: match v[7] as u8 {
                1 => Sol::Vibreur,
                2 => Sol::Herbe,
                3 => Sol::Neige,
                _ => Sol::Piste,
            },
            pneus: match v[8] as u8 {
                1 => Pneus::Inter,
                2 => Pneus::Pluie,
                3 => Pneus::Neige,
                _ => Pneus::Slicks,
            },
            lecture: match v[9] as u8 {
                1 => Lecture::Fraiche,
                2 => Lecture::Recul,
                _ => Lecture::Perimee,
            },
        };
        let contacts = std::array::from_fn(|i| {
            let j = 16 + 10 * i;
            Contact {
                present: v[j] != 0.,
                contact: v[j + 1] != 0.,
                perdue: v[j + 2] != 0.,
                charge: v[j + 3],
                glisse: v[j + 4],
            }
        });
        let mut roues = std::array::from_fn(|i| {
            let j = 21 + 10 * i;
            RoueEtat {
                usure: v[j],
                salete: v[j + 1],
                grainage: v[j + 2],
                distance: v[j + 3],
                sollicitation: v[j + 4],
                graine: 0,
            }
        });
        let masque = usure::pas_masque(&p, &contacts, &mut roues);
        for (i, u) in roues.iter().enumerate() {
            let j = 21 + 10 * i;
            if masque & (1 << i) != 0 {
                v[j..j + 5].copy_from_slice(&[
                    u.usure,
                    u.salete,
                    u.grainage,
                    u.distance,
                    u.sollicitation,
                ]);
            }
        }
        masque
    })
}
#[test]
fn pas_en_recul_sans_lire_la_charge() {
    DONNEES.with_borrow_mut(|v| {
        v.fill(0.);
        v[0] = 0.01;
        v[1] = -0.2;
        v[4] = -20.;
        v[9] = 2.;
        v[36] = 1.;
        v[37] = 1.;
        v[39] = f64::NAN;
    });
    assert_eq!(p65_usure(), 4);
    DONNEES.with_borrow(|v| assert_eq!(v[44], 0.2));
}
