//! Interface de transition p65. Les deux clients exécutent le même module
//! Rust compilé en WebAssembly dans leur contexte de simulation historique.
//! Un seul échange synchrone par appel, sans pointeur d'entrée.
mod contacts;
mod essieux;
mod geometrie;
mod moteur;
mod pneus;
mod secours;
mod son;
use bitume::{
    chocs::{Chassis, Localisation, Pression, Zone, zone_impact},
    degats::{Degats, Evenement, Zones},
    suspensions::Pose,
};
use std::cell::RefCell;
type Tampon = [f64; 256];
thread_local! {static DONNEES:RefCell<Tampon>=const{RefCell::new([0.;256])};}
#[unsafe(no_mangle)]
pub extern "C" fn p65_tampon() -> *mut f64 {
    DONNEES.with(|v| v.borrow_mut().as_mut_ptr())
}
fn bit(b: bool) -> f64 {
    u8::from(b).into()
}
fn lire(v: &Tampon) -> Degats {
    Degats {
        visuel: v[31] == 1.,
        adher: v[0],
        trainee: v[1],
        chocs: v[2] as u32,
        pire: v[3],
        roues: std::array::from_fn(|i| v[i + 4] != 0.),
        casse: v[8] != 0.,
        teinte: v[9],
        cote: v[10],
        avant: v[11] != 0.,
        zones: Zones {
            avant: v[12],
            arriere: v[13],
            gauche: v[14],
            droite: v[15],
            pli: v[16],
        },
    }
}
fn ecrire(v: &mut Tampon, d: &Degats) {
    let z = d.zones;
    v[..4].copy_from_slice(&[d.adher, d.trainee, d.chocs as f64, d.pire]);
    v[4..8].copy_from_slice(&d.roues.map(bit));
    v[8..17].copy_from_slice(&[
        bit(d.casse),
        d.teinte,
        d.cote,
        bit(d.avant),
        z.avant,
        z.arriere,
        z.gauche,
        z.droite,
        z.pli,
    ]);
}
const ZONES: [Zone; 4] = [Zone::Avant, Zone::Arriere, Zone::Gauche, Zone::Droite];
#[unsafe(no_mangle)]
pub extern "C" fn p65_degats(action: u32) -> f64 {
    DONNEES.with_borrow_mut(|v| {
        let mut d = lire(v);
        match action {
            0 => d.reparer(),
            1 => {
                let impact = ZONES.get(v[18] as i32 as usize).map(|&zone| Localisation {
                    zone,
                    front: v[19] != 0.,
                    cote: v[20],
                    oblique: v[21],
                    roue: (v[22] >= 0.).then_some(v[22] as usize),
                });
                let ev = d.choc(v[17], impact);
                v[23] = ev.len() as f64;
                for (i, e) in ev.iter().enumerate() {
                    v[24 + i] = match e {
                        Evenement::Roue(k) => *k as f64,
                        Evenement::Casse { .. } => 4.,
                        _ => unreachable!(),
                    };
                }
            }
            2 => d.reparer_urgence(),
            3 => return d.sante(),
            4 => return d.chiffrer_service(),
            5 => return bit(d.une_roue_perdue()),
            6 | 7 => {
                let mut n = 0;
                for nom in d.avaries(action == 7) {
                    if n != 0 {
                        v[n] = 0.;
                        n += 1;
                    }
                    for c in nom.encode_utf16() {
                        v[n] = f64::from(c);
                        n += 1;
                    }
                }
                return n as f64;
            }
            _ => return f64::NAN,
        }
        ecrire(v, &d);
        0.
    })
}
fn lire_chassis(a: &[f64]) -> Chassis {
    let vec = |k| [a[k], a[k + 1], a[k + 2]];
    Chassis {
        pose: Pose {
            position: vec(0),
            quaternion: a[3..7].try_into().unwrap(),
        },
        distant: a[7] != 0.,
        velocity: vec(8),
        before_velocity: vec(11),
        right: vec(14),
        forward: vec(17),
        up: vec(20),
        angular: vec(23),
        airborne: a[26],
        offsets: a[27..31].try_into().unwrap(),
    }
}
fn pression(v: &Tampon) -> Pression {
    Pression {
        poids: v[0],
        p: [v[1], v[2], v[3]],
        n: [v[4], v[5], v[6]],
    }
}
#[unsafe(no_mangle)]
pub extern "C" fn p65_zone() {
    DONNEES.with_borrow_mut(|v| {
        let r = zone_impact(&lire_chassis(&v[8..]), pression(v));
        v[0] = r.zone as u8 as f64;
        v[1] = bit(r.front);
        v[2] = r.cote;
        v[3] = r.oblique;
        v[4] = r.roue.map_or(-1., |i| i as f64);
    })
}
#[test]
fn caisse() {
    p65_degats(0);
    DONNEES.with_borrow_mut(|v| v[17..23].copy_from_slice(&[31., 0., 1., 1., 0.75, 1.]));
    p65_degats(1);
    DONNEES.with_borrow(|v| assert_eq!(v[23..29], [5., 1., 0., 2., 3., 4.]));
    assert_eq!(p65_degats(5), 1.);
    p65_degats(2);
    assert_eq!(p65_degats(5), 0.);
    assert!(p65_degats(3) < 1.);
    p65_degats(0);
    assert_eq!(p65_degats(3), 1.);
}
mod soleil;
mod usure;
