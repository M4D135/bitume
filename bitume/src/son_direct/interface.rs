//! Interface C de l'hôte. Il garde la sortie audio et l'échange de la consigne.
//!
//! Un seul fil appelle `bitume_son_rendre` et `bitume_son_portable`. Le fil du
//! jeu peut appeler `bitume_son_klaxon` en même temps.
use super::ecoute::{Contact, Ecoute, Voiture, ecouter};
use super::klaxons::Klaxons;
use super::moteur::Synthese;
use super::{Consigne, Locale};
use std::cell::UnsafeCell;
use std::sync::Arc;

pub struct Son {
    synthese: UnsafeCell<Synthese<Locale>>,
    klaxons: Arc<Klaxons>,
}

/// À appeler sur le fil du jeu : construit aussi les tables.
#[unsafe(no_mangle)]
pub extern "C" fn bitume_son_creer() -> *mut Son {
    let synthese = Synthese::default();
    let klaxons = synthese.klaxons.clone();
    Box::into_raw(Box::new(Son {
        synthese: UnsafeCell::new(synthese),
        klaxons,
    }))
}
/// # Safety
/// `son` vient de `bitume_son_creer` et n'est plus utilisé par aucun fil.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn bitume_son_detruire(son: *mut Son) {
    if !son.is_null() {
        drop(unsafe { Box::from_raw(son) });
    }
}
/// Remplit `trames` couples gauche et droite.
///
/// # Safety
/// `son` est vivant, `stereo` désigne 2 × `trames` nombres initialisés et
/// `consigne` une consigne. Un seul fil appelle cette fonction.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn bitume_son_rendre(
    son: *const Son,
    stereo: *mut f32,
    trames: usize,
    consigne: *const Consigne,
) {
    if son.is_null() || stereo.is_null() || consigne.is_null() {
        return;
    }
    unsafe {
        let stereo = std::slice::from_raw_parts_mut(stereo, 2 * trames);
        (*(*son).synthese.get()).rendre(stereo, &*consigne);
    }
}
/// Haut-parleurs intégrés d'un portable : équilibre adouci.
///
/// # Safety
/// Comme `bitume_son_rendre`, sur le même fil.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn bitume_son_portable(son: *const Son, portable: bool) {
    if !son.is_null() {
        unsafe { (*(*son).synthese.get()).portable = portable };
    }
}
/// # Safety
/// `son` est vivant.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn bitume_son_klaxon(
    son: *const Son,
    timbre: i32,
    niveau: f32,
    pan: f32,
) -> bool {
    !son.is_null() && unsafe { (*son).klaxons.jouer::<Locale>(timbre, niveau, pan) }
}
/// # Safety
/// `voitures` désigne douze voitures, `ecoute` et `consigne` sont valides.
/// `sol` peut être nul.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn bitume_son_ecouter(
    voitures: *const Voiture,
    participants: i32,
    sol: *const Contact,
    ecoute: *const Ecoute,
    consigne: *mut Consigne,
) {
    if voitures.is_null() || ecoute.is_null() || consigne.is_null() {
        return;
    }
    unsafe {
        let voitures = &*voitures.cast::<[Voiture; 12]>();
        consigne.write(ecouter::<Locale>(
            voitures,
            participants,
            sol.as_ref(),
            &*ecoute,
        ));
    }
}
