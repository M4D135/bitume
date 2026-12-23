//! Allègement des modèles de voiture, d'après `natif/windows/Maillage.hpp`.
//!
//! Sert aux passes où le détail complet ne se voit pas : concurrents à plus de
//! quelques mètres, reflet de la chaussée mouillée, rétroviseurs, carte d'ombre.
//! Les sommets s'en vont un à un, chacun replié sur un voisin : un étage n'est
//! qu'une liste d'indices sur le tampon d'origine.
//!
//! Le client Windows (x86-64 sans FMA) fait référence : aucun produit-somme
//! n'est fondu, sur aucune plateforme.

mod calcul;
mod natif;
mod pieces;
mod pli;
mod tas;

pub use calcul::{P, distance_segment, longueur, melange, proche, prod, vectoriel};
pub use pieces::{Couches, Pieces, SANS_PIECE};

use calcul::max;
use std::cmp::Reverse;

/// Sommet partagé avec les nuanceurs : douze flottants, 48 octets.
#[repr(C)]
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Sommet {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub nx: f32,
    pub ny: f32,
    pub nz: f32,
    pub r: f32,
    pub g: f32,
    pub b: f32,
    pub a: f32,
    pub matiere: f32,
    pub groupe: f32,
}

#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Etage {
    /// Écart de forme permis, en mètres.
    pub erreur: f32,
    /// Cosinus minimal entre la normale d'origine et l'affichée.
    pub normale: f32,
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct EtageAllege {
    pub indices: Vec<u32>,
    /// Plus grand écart mesuré d'un témoin, en mètres.
    pub ecart: f32,
    /// Diagonale de la plus grande pièce disparue.
    pub disparue: f32,
}

const fn etage(erreur: f32, normale: f32) -> Etage {
    Etage { erreur, normale }
}
/// Étages de la monoplace, du plus serré au plus lointain.
pub const ETAGES_VOITURE: [Etage; 12] = [
    etage(0.0003, 0.9998),
    etage(0.0006, 0.9995),
    etage(0.001, 0.999),
    etage(0.0017, 0.998),
    etage(0.0025, 0.997),
    etage(0.004, 0.995),
    etage(0.006, 0.99),
    etage(0.01, 0.98),
    etage(0.016, 0.97),
    etage(0.025, 0.95),
    etage(0.04, 0.9),
    etage(0.08, 0.8),
];
/// Contour dans la carte d'ombre : voiture du joueur, puis les autres.
pub const ETAGES_OMBRE: [Etage; 2] = [etage(0.002, 0.3), etage(0.006, 0.3)];
/// Espacement des témoins le long des arêtes, en mètres.
pub const SEMIS: f32 = 0.008;

/// Étages de plus en plus sobres d'un modèle. Chaque pièce se plie seule : elles
/// sont réparties entre les fils selon leur poids, puis l'ordre des triangles du
/// modèle est rétabli. `fils` à zéro en prend un par processeur, huit au plus.
/// `superposees` : tenir le jeu entre pièces superposées, inutile à un contour.
///
/// Un indice hors des sommets, impossible après `ModeleRange`, rend des étages
/// vides, que le client refuse déjà.
pub fn alleger(
    sommets: &[Sommet],
    indices: &[u32],
    etages: &[Etage],
    superposees: bool,
    fils: u32,
    semis: f32,
) -> Vec<EtageAllege> {
    let mut sortie = vec![EtageAllege::default(); etages.len()];
    // Les indices en trop après le dernier triangle ne sont jamais lus.
    let (triangles, _) = indices.as_chunks::<3>();
    if triangles
        .as_flattened()
        .iter()
        .any(|&i| i as usize >= sommets.len())
    {
        return sortie;
    }
    let modele = Pieces::new(sommets, indices);
    let couches = superposees.then(|| Couches::new(indices, &modele));
    let sujets = repartir(&modele, nombre_de_fils(fils));
    let resultats: Vec<_> = std::thread::scope(|s| {
        let travaux: Vec<_> = sujets
            .iter()
            .map(|sujets| {
                let (modele, couches) = (&modele, couches.as_ref());
                s.spawn(move || {
                    pli::plier(sommets, indices, modele, couches, sujets, etages, semis)
                })
            })
            .collect();
        travaux
            .into_iter()
            .map(|t| t.join().unwrap_or_else(|e| std::panic::resume_unwind(e)))
            .collect()
    });
    let mut gardes = vec![Vec::new(); etages.len()];
    for plis in resultats {
        for ((gardes, sortie), pli) in gardes.iter_mut().zip(&mut sortie).zip(plis) {
            gardes.extend(pli.gardes);
            sortie.ecart = max(sortie.ecart, pli.ecart);
            sortie.disparue = max(sortie.disparue, pli.disparue);
        }
    }
    for (mut gardes, sortie) in gardes.into_iter().zip(&mut sortie) {
        gardes.sort_unstable_by_key(|&(triangle, _)| triangle);
        sortie.indices = gardes.into_iter().flat_map(|(_, coins)| coins).collect();
    }
    sortie
}

fn nombre_de_fils(fils: u32) -> usize {
    if fils != 0 {
        return fils as usize;
    }
    std::thread::available_parallelism().map_or(1, |n| n.get().min(8))
}

/// Triangles confiés à chaque fil : la pièce la plus lourde d'abord, au fil le
/// moins chargé.
fn repartir(modele: &Pieces, fils: usize) -> Vec<Vec<u32>> {
    let nombre = modele.nombre as usize;
    let mut poids = vec![0u32; nombre];
    let pieces = || modele.piece.iter().filter(|&&p| p != SANS_PIECE);
    for &p in pieces() {
        poids[p as usize] += 1;
    }
    let mut ordre: Vec<usize> = (0..nombre).collect();
    ordre.sort_by_key(|&p| Reverse(poids[p]));
    let mut charge = vec![0u64; fils];
    let mut fil = vec![0; nombre];
    for p in ordre {
        // À charge égale, le premier fil.
        let k = (0..fils).min_by_key(|&k| charge[k]).unwrap_or(0);
        fil[p] = k;
        charge[k] += u64::from(poids[p]);
    }
    let mut sujets = vec![Vec::new(); fils];
    for (t, &p) in modele.piece.iter().enumerate() {
        if p != SANS_PIECE {
            sujets[fil[p as usize]].push(t as u32);
        }
    }
    sujets
}

#[cfg(test)]
mod essais;
