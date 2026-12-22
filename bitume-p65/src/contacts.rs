//! Un pas de contacts. Les identifiants de corps PhysX restent distincts des
//! numéros de pilote. Aucune référence au monde précédent ne survit à debut.
use super::{DONNEES, Evenement, RefCell, bit, ecrire, lire, lire_chassis};
use bitume::chocs::{Collisions, Contact, Ecriture, Monde, Signal, Solide, Vehicule};
use bitume::{conduite::Etat, suspensions::monoplace};
use std::collections::BTreeMap;

#[derive(Default)]
struct Lot {
    contacts: Vec<Contact>,
    voitures: BTreeMap<u32, Vehicule>,
    solides: BTreeMap<u32, Solide>,
    suivi: Collisions,
    signaux: Vec<Signal>,
    ecritures: Vec<Ecriture>,
    reponse: Vec<f64>,
}
thread_local! { static LOT:RefCell<Lot>=RefCell::default(); }

#[unsafe(no_mangle)]
pub extern "C" fn p65_debut() {
    LOT.with_borrow_mut(|l| {
        l.contacts.clear();
        l.voitures.clear();
        l.solides.clear();
        l.suivi.chocs.clear();
        l.suivi.envols.clear();
        l.suivi.obstacles.clear();
        l.signaux.clear();
        l.ecritures.clear();
        l.reponse.clear();
    });
}

#[unsafe(no_mangle)]
pub extern "C" fn p65_voiture(id: u32) {
    DONNEES.with_borrow(|v| {
        LOT.with_borrow_mut(|l| {
            let mut etat = Etat::default();
            etat.degats = (v[17] != 0.).then(|| lire(v));
            etat.psi = v[18];
            etat.beta = v[19];
            etat.immunite = v[20];
            etat.recuperation = (v[21] >= 0.).then_some(v[21]);
            etat.derive.actif = v[22] != 0.;
            etat.turbo.reste = v[23];
            etat.rail = v[24] != 0.;
            // Un choc traité met le compteur à la durée du profil de conduite.
            etat.choc = -1.;
            l.voitures.insert(
                id,
                Vehicule {
                    id,
                    joueur: v[25] != 0.,
                    masse: v[26],
                    chassis: lire_chassis(&v[32..]),
                    etat,
                },
            );
        })
    });
}

#[unsafe(no_mangle)]
pub extern "C" fn p65_solide(id: u32, groupe: u32, n: usize) {
    DONNEES.with_borrow(|v| {
        LOT.with_borrow_mut(|l| {
            let genre = v[..n.min(v.len())]
                .iter()
                .filter_map(|&c| char::from_u32(c as u32))
                .collect();
            l.solides.insert(id, Solide { groupe, genre });
        })
    });
}

// 13 scalaires par point et au plus 19 points par échange. Le nombre
// d'échanges n'est pas limité par la taille du tampon partagé.
#[unsafe(no_mangle)]
pub extern "C" fn p65_points(n: usize) {
    DONNEES.with_borrow(|v| {
        LOT.with_borrow_mut(|l| {
            for a in v.chunks_exact(13).take(n) {
                let (x, y) = (a[0] as u32, a[1] as u32);
                let key = (x.min(y), x.max(y));
                if a[11].is_finite() {
                    l.suivi.chocs.insert(key, a[11]);
                }
                if a[12].is_finite() {
                    l.suivi.envols.insert(key, a[12]);
                }
                l.contacts.push(Contact {
                    a: x,
                    b: y,
                    impulsion: [a[2], a[3], a[4]],
                    position: [a[5], a[6], a[7]],
                    normale: [a[8], a[9], a[10]],
                });
            }
        })
    });
}

#[unsafe(no_mangle)]
pub extern "C" fn p65_resoudre(temps: f64, pas: u32) {
    LOT.with_borrow_mut(|l| {
        l.suivi.traiter(
            temps,
            pas.into(),
            &l.contacts,
            Monde {
                voitures: &mut l.voitures,
                solides: &l.solides,
                roues: &monoplace(600., 0.44),
                signaux: &mut l.signaux,
                ecritures: &mut l.ecritures,
            },
        );
        let r = &mut l.reponse;
        // Actions sur le monde. Les vitesses initiales sont lues avant ces écritures.
        for e in &l.ecritures {
            let (code, id, v) = match e {
                Ecriture::Vitesse(i, v) => (1., *i, v),
                Ecriture::Rotation(i, v) => (2., *i, v),
            };
            r.extend([code, id as f64, v[0], v[1], v[2]]);
        }
        for (&(id, a), &t) in &l.suivi.obstacles {
            r.extend([3., id as f64, a as f64, t]);
        }
        for (a, b, f, q) in l.suivi.impacts() {
            let key = (a.min(b), a.max(b));
            r.extend([
                4.,
                a as f64,
                b as f64,
                f[0],
                f[1],
                f[2],
                q.poids,
                q.p[0],
                q.p[1],
                q.p[2],
                q.n[0],
                q.n[1],
                q.n[2],
                bit(l.suivi.chocs.get(&key) == Some(&temps)),
                bit(l.suivi.envols.get(&key) == Some(&temps)),
            ]);
        }
        for e in &l.signaux {
            match *e {
                Signal::Envol {
                    id,
                    cible,
                    force,
                    roue,
                } => r.extend([5., id as f64, cible as f64, force, roue as f64]),
                Signal::Contact { a, b, force } => r.extend([6., a as f64, b as f64, force]),
                Signal::Choc {
                    id, force, acteur, ..
                } => r.extend([7., id as f64, force, acteur as f64]),
                Signal::Conduite(id, ref ev) => match *ev {
                    Evenement::Roue(i) => r.extend([8., id as f64, i as f64]),
                    Evenement::Casse { force, cote, avant } => {
                        r.extend([9., id as f64, force, cote, bit(avant)])
                    }
                    Evenement::TurboCoupe => r.extend([10., id as f64]),
                    Evenement::DeriveAnnulee => r.extend([11., id as f64]),
                    Evenement::Retour => r.extend([12., id as f64]),
                    Evenement::Choc(f) => r.extend([13., id as f64, f]),
                },
            }
        }
    })
}
#[unsafe(no_mangle)]
pub extern "C" fn p65_resultat() -> *const f64 {
    LOT.with_borrow(|l| l.reponse.as_ptr())
}
#[unsafe(no_mangle)]
pub extern "C" fn p65_taille() -> usize {
    LOT.with_borrow(|l| l.reponse.len())
}
#[unsafe(no_mangle)]
pub extern "C" fn p65_etat(id: u32) {
    LOT.with_borrow(|l| {
        DONNEES.with_borrow_mut(|v| {
            if let Some(ph) = l.voitures.get(&id) {
                let e = &ph.etat;
                if let Some(d) = &e.degats {
                    ecrire(v, d);
                }
                v[17..25].copy_from_slice(&[
                    bit(e.rail),
                    e.choc,
                    e.recuperation.unwrap_or(-1.),
                    bit(e.derive.actif),
                    e.psi,
                    e.regime,
                    e.v,
                    e.frein,
                ]);
            }
        })
    });
}
