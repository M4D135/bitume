use super::{DONNEES, RefCell};
use bitume::pneus::{DonneesRoue, EtatPneus, TYPES};
thread_local! { static IDENTITE:RefCell<Vec<u16>>=const{RefCell::new(Vec::new())}; }

#[unsafe(no_mangle)]
pub extern "C" fn p65_identite(longueur: usize) -> *mut u16 {
    IDENTITE.with_borrow_mut(|id| {
        id.resize(longueur, 0);
        id.as_mut_ptr()
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn p65_pneus(t: usize, frontiere: usize, revision: f64) {
    IDENTITE.with_borrow(|id| {
        DONNEES.with_borrow_mut(|v| {
            let (s, a) = id.split_at(frontiere.min(id.len()));
            let entrees: [DonneesRoue; 4] =
                std::array::from_fn(|i| v[i * 6..i * 6 + 6].try_into().unwrap());
            let e = EtatPneus::normaliser_utf16(
                TYPES.get(t).unwrap_or(&"slicks"),
                s,
                a,
                revision,
                &entrees,
            );
            for (r, sortie) in e.etat_pneus.iter().zip(v.chunks_exact_mut(6)) {
                sortie.copy_from_slice(&[
                    r.usure,
                    r.salete,
                    r.grainage,
                    r.distance,
                    r.sollicitation,
                    r.graine as f64,
                ]);
            }
            v[24] = e.service_pneus as f64;
            v[25] = e.version_pneus as f64;
            v[26] = e.pneus as u8 as f64;
        })
    });
}

#[test]
fn sauvegarde_incomplete() {
    p65_identite(3);
    IDENTITE.with_borrow_mut(|s| s.copy_from_slice(&[0x41, 0x42, 0x43]));
    DONNEES.with_borrow_mut(|v| v.fill(f64::NAN));
    p65_pneus(1, 1, 1.5);
    DONNEES.with_borrow(|v| {
        assert_eq!(&v[24..27], &[1., 1., 1.]);
        assert_ne!(v[5], v[11]);
        assert_eq!(v[0], 0.);
    })
}
