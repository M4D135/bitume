//! Interface C de l'allègement, pour le client Windows encore en C++.
use super::{Etage, EtageAllege, Sommet, alleger};

/// Un étage, valable jusqu'à `bitume_allegement_liberer`.
#[repr(C)]
pub struct Vue {
    indices: *const u32,
    nombre: usize,
    ecart: f32,
    disparue: f32,
}

/// Tableau C, dont l'adresse peut être nulle quand il est vide.
///
/// # Safety
/// `n` valeurs lisibles à partir de `v` si `n` n'est pas nul.
unsafe fn tranche<'a, T>(v: *const T, n: usize) -> &'a [T] {
    if v.is_null() || n == 0 {
        return &[];
    }
    unsafe { std::slice::from_raw_parts(v, n) }
}

/// # Safety
/// Chaque adresse désigne autant de valeurs que l'annonce le nombre qui la suit.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn bitume_alleger(
    sommets: *const Sommet,
    nombre_sommets: usize,
    indices: *const u32,
    nombre_indices: usize,
    etages: *const Etage,
    nombre_etages: usize,
    superposees: bool,
    fils: u32,
    semis: f32,
) -> *mut Vec<EtageAllege> {
    let (sommets, indices, etages) = unsafe {
        (
            tranche(sommets, nombre_sommets),
            tranche(indices, nombre_indices),
            tranche(etages, nombre_etages),
        )
    };
    let a = alleger(sommets, indices, etages, superposees, fils, semis);
    Box::into_raw(Box::new(a))
}
/// Faux au-delà du dernier étage.
///
/// # Safety
/// `a` vient de `bitume_alleger` et n'est pas libéré ; `vue` est inscriptible.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn bitume_allegement_etage(
    a: *const Vec<EtageAllege>,
    etage: usize,
    vue: *mut Vue,
) -> bool {
    let Some(e) = unsafe { a.as_ref() }.and_then(|a| a.get(etage)) else {
        return false;
    };
    let v = Vue {
        indices: e.indices.as_ptr(),
        nombre: e.indices.len(),
        ecart: e.ecart,
        disparue: e.disparue,
    };
    unsafe { vue.write(v) };
    true
}
/// # Safety
/// `a` vient de `bitume_alleger` et n'est libéré qu'une fois.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn bitume_allegement_liberer(a: *mut Vec<EtageAllege>) {
    if !a.is_null() {
        drop(unsafe { Box::from_raw(a) });
    }
}
