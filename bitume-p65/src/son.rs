//! Tampons de synthèse hors ligne de bitume/src/son.js.
//! Le module WebAssembly les prépare pour le graphe Web Audio de l'hôte.
use bitume::son::{synth_echappement, synth_klaxons};
use std::cell::RefCell;

const INVALIDE: u32 = u32::MAX;
const ENTETES_MAX: usize = 32;

thread_local! {
    static ECHANTILLONS: RefCell<Vec<f32>> = const { RefCell::new(Vec::new()) };
    static ENTETES: RefCell<[f64; ENTETES_MAX]> = const { RefCell::new([0.; ENTETES_MAX]) };
}

#[unsafe(no_mangle)]
pub extern "C" fn p65_son_echantillons() -> *const f32 {
    ECHANTILLONS.with(|s| s.borrow().as_ptr())
}

#[unsafe(no_mangle)]
pub extern "C" fn p65_son_entetes() -> *const f64 {
    ENTETES.with(|e| e.borrow().as_ptr())
}

fn ecrire(groupes: &[&[f32]]) -> u32 {
    ECHANTILLONS.with_borrow_mut(|sortie| {
        ENTETES.with_borrow_mut(|entetes| {
            sortie.clear();
            entetes.fill(0.);
            let mut total = 0usize;
            for (i, groupe) in groupes.iter().enumerate().take(ENTETES_MAX) {
                entetes[i] = groupe.len() as f64;
                sortie.extend_from_slice(groupe);
                total += groupe.len();
            }
            u32::try_from(total).unwrap_or(INVALIDE)
        })
    })
}

/// Retourne le nombre d'échantillons écrits. Les entêtes contiennent les
/// longueurs des 4 détonations, 6 crépitements et 3 ratés, dans cet ordre.
#[unsafe(no_mangle)]
pub extern "C" fn p65_son_echappement(sr: f64) -> u32 {
    if !(sr.is_finite() && (8000.0..=192000.0).contains(&sr)) {
        return INVALIDE;
    }
    let e = synth_echappement(sr);
    let mut groupes: Vec<&[f32]> = Vec::with_capacity(13);
    for groupe in &e.detonation {
        groupes.push(groupe);
    }
    for groupe in &e.crepitement {
        groupes.push(groupe);
    }
    for groupe in &e.rate {
        groupes.push(groupe);
    }
    ecrire(&groupes)
}

/// Retourne le nombre d'échantillons écrits. Les entêtes contiennent les
/// longueurs de classique, ancien et mariage, dans cet ordre.
#[unsafe(no_mangle)]
pub extern "C" fn p65_son_klaxons(sr: f64) -> u32 {
    let Some(k) = synth_klaxons(sr) else {
        return INVALIDE;
    };
    ecrire(&[&k.classique, &k.ancien, &k.mariage])
}

#[cfg(test)]
mod tests {
    use super::*;

    fn lire() -> (Vec<f64>, Vec<f32>) {
        let entetes = ENTETES.with(|e| e.borrow().to_vec());
        let total: usize = entetes.iter().take(13).map(|&n| n as usize).sum();
        let donnees = ECHANTILLONS.with(|s| s.borrow()[..total].to_vec());
        (entetes, donnees)
    }

    #[test]
    fn echappement_et_klaxons() {
        assert_eq!(p65_son_echappement(48000.), 4 * 8160 + 6 * 3360 + 3 * 6240);
        let (entetes, donnees) = lire();
        let direct = synth_echappement(48000.);
        assert_eq!(entetes[0], 8160.);
        assert_eq!(entetes[4], 3360.);
        assert_eq!(entetes[10], 6240.);
        assert_eq!(donnees[..8160], direct.detonation[0][..]);
        let attendu = synth_klaxons(48000.).unwrap();
        let longueurs = [
            attendu.classique.len(),
            attendu.ancien.len(),
            attendu.mariage.len(),
        ];
        let total = longueurs.iter().sum::<usize>();
        assert_eq!(p65_son_klaxons(48000.), total as u32);
        let (entetes, donnees) = lire();
        assert_eq!(entetes[..3], longueurs.map(|n| n as f64));
        assert_eq!(donnees[..longueurs[0]], attendu.classique[..]);
        assert_eq!(
            donnees[longueurs[0]..longueurs[0] + longueurs[1]],
            attendu.ancien[..]
        );
        assert_eq!(p65_son_klaxons(48000.5), INVALIDE);
        assert_eq!(p65_son_echappement(7999.), INVALIDE);
    }
}
