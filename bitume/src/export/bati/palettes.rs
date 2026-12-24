//! Palettes des autres saisons (`.saisons`) : un mot de teinte par sommet de l'archive, pour le printemps, l'été et
//! l'hiver. La position, la matière et les indices restent ceux de l'unique `.btd`, bâti en automne.
use super::archive::entier;
use super::garrigue::{Garrigue, sol_ville};
use super::{genre_nappe, reglages, sommet};
use crate::circuit::{Definition, Parcours};
use crate::decor::Nappe;
use crate::decor::noyau::{Decor, Periode, Ressources, construire};
use crate::export::animaux::bibliotheque::pigment;
use miniz_oxide::inflate::decompress_to_vec_with_limit;

const SIGNATURE: u32 = 0x4254_5331;
const SAISONS: [Periode; 3] = [Periode::Printemps, Periode::Ete, Periode::Hiver];

fn pleines<'d>(decor: &'d Decor) -> Vec<&'d Nappe> {
    decor
        .nappes
        .iter()
        .filter(|n| !n.indices.is_empty())
        .collect()
}
/// Contenu du fichier avant compression. `n` : nombre de sommets de l'archive du circuit.
pub fn peindre(
    def: &Definition,
    c: &Parcours,
    ressources: &Ressources,
    reference: &Decor,
    n: u32,
) -> Result<Vec<u8>, String> {
    let marseille = def.id == "marseille";
    let nappes = pleines(reference);
    let mut o = Vec::with_capacity(8 + 12 * n as usize);
    entier(&mut o, SIGNATURE);
    entier(&mut o, n);
    for saison in SAISONS {
        // L'original refait le circuit à chaque saison : il est le même.
        let decor = construire(c, ressources, &reglages(saison, false));
        let autres = pleines(&decor);
        if autres.len() != nappes.len() {
            return Err("Nappes d'une saison en nombre différent".into());
        }
        let seche = marseille.then(|| Garrigue::nouvelle(saison, c));
        for (a, b) in nappes.iter().zip(&autres) {
            if a.sommets.len() != b.sommets.len() || a.indices != b.indices {
                return Err("Maillage différent d'une saison à l'autre".into());
            }
            let sol = b.genre == "terrain" || b.genre == "accotement";
            let sec = seche.as_ref().filter(|_| sol);
            for j in 0..b.sommets.len() / 13 {
                let (s, r) = (sommet(&b.sommets, j), sommet(&a.sommets, j));
                let (Some(s), Some(r)) = (s, r) else {
                    return Err("Nappe tronquée".into());
                };
                // Position, normale et matière : les mêmes valeurs, un zéro négatif n'étant pas un zéro.
                let memes =
                    |k: usize| r[k].to_bits() == s[k].to_bits() || (r[k].is_nan() && s[k].is_nan());
                if !(0..6).chain([9]).all(memes) {
                    return Err("Sommet déplacé d'une saison à l'autre".into());
                }
                let (mut teinte, mut maquis) = ([s[10], s[11], s[12]], false);
                if let Some(sec) = sec.filter(|_| b.genre == "terrain" || s[9] == 25.) {
                    (teinte, maquis) =
                        sec.teindre(s[0], s[2], s[4], teinte, b.genre == "accotement");
                }
                let ville = marseille && genre_nappe(b) == 0 && s[9] == 25.;
                entier(
                    &mut o,
                    pigment(teinte, if ville { sol_ville(maquis) } else { s[9] }),
                );
            }
        }
    }
    if o.len() != 8 + 12 * n as usize {
        return Err("Palettes et archive de tailles différentes".into());
    }
    Ok(o)
}
/// `--garder-palettes` : le fichier déjà écrit doit porter trois palettes pour les `n` sommets de l'archive.
pub fn controler(fichier: &[u8], n: u32) -> Result<(), String> {
    let attendu = 8 + 12 * n as usize;
    let brut =
        decompress_to_vec_with_limit(fichier, attendu.max(8)).map_err(|_| "Palettes illisibles")?;
    let lire = |k: usize| {
        brut.get(k..k + 4)
            .map(|v| u32::from_le_bytes([v[0], v[1], v[2], v[3]]))
    };
    if brut.len() != attendu || lire(0) != Some(SIGNATURE) || lire(4) != Some(n) {
        return Err("Palettes d'un autre décor".into());
    }
    Ok(())
}
