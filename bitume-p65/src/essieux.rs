//! Les lectures/écritures du tampon ne survivent jamais à un appel de l'hôte.
use super::DONNEES;
use bitume::conduite::essieux::{Caisse, Charges, charges, volant_pour};

#[unsafe(no_mangle)]
pub extern "C" fn p65_charges(m: f64, v: f64, x: f64, y: f64, physx: bool) {
    DONNEES.with_borrow_mut(|d| {
        let c = charges(m, v, [x, y], physx.then(|| std::array::from_fn(|i| d[i])));
        d[..4].copy_from_slice(&c.roues);
        d[4..6].copy_from_slice(&c.essieux);
        d[6] = c.appui;
    });
}
#[unsafe(no_mangle)]
pub extern "C" fn p65_efforts(
    masse: f64,
    aspiration: f64,
    herbe: bool,
    trainee: f64,
    roue_perdue: bool,
) {
    DONNEES.with_borrow_mut(|d| {
        let c = Caisse {
            masse,
            aspiration,
            herbe,
            trainee,
            roue_perdue,
        };
        let f = c.efforts([d[0], d[1]], [d[2], d[3]], [d[4], d[5]], [d[6], d[7], d[8]]);
        d[..2].copy_from_slice(&f.avant);
        d[2..4].copy_from_slice(&f.total);
        d[4..6].copy_from_slice(&f.acceleration);
        d[6..8].copy_from_slice(&f.resistance);
        d[8] = f.moment;
    });
}
#[unsafe(no_mangle)]
pub extern "C" fn p65_traces(
    v: f64,
    dt: f64,
    grele: f64,
    alpha_av: f64,
    alpha_ar: f64,
    patinage: f64,
    blocage: f64,
) {
    DONNEES.with_borrow_mut(|d| {
        let c = Charges {
            appui: 0.,
            essieux: [d[4], d[5]],
            roues: std::array::from_fn(|i| d[i]),
        };
        let t = c.traces([alpha_av, alpha_ar], patinage, blocage, v, dt, grele);
        d[..4].copy_from_slice(&t.roues);
        d[4..6].copy_from_slice(&t.essieux);
        d[6..10].copy_from_slice(&[t.sous_virage, t.glisse, t.depot, t.distance_usure]);
    });
}
#[unsafe(no_mangle)]
pub extern "C" fn p65_volant(v: f64, cap: f64, k: f64) -> f64 {
    volant_pour(v, cap, k)
}
