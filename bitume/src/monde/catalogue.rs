//! Lecture des neuf circuits exportés à la construction (`index.txt`, `.bin`, `.ia`, `.rails`).
use super::piste::{Circuit, Point};
use std::path::Path;

/// Tableau de `N` octets par élément, précédé de son compte quand `entete` est vrai.
fn flux<const N: usize>(nom: &Path, entete: bool) -> Result<Vec<[u8; N]>, String> {
    let brut = std::fs::read(nom).unwrap_or_default();
    let taille = brut.len();
    if taille <= 4 || taille >= 200_000_000 {
        return Err(format!(
            "Fichier absent ou taille incorrecte {}",
            nom.display()
        ));
    }
    let (n, corps) = if entete {
        let (n, corps) = brut.split_at(4);
        (u32::from_le_bytes([n[0], n[1], n[2], n[3]]) as usize, corps)
    } else {
        (taille / N, &brut[..])
    };
    if n <= 1 || n * N != corps.len() {
        return Err(format!("Trame invalide {}", nom.display()));
    }
    Ok(corps.as_chunks().0.to_vec())
}
fn reels<const N: usize, const M: usize>(b: &[u8; M]) -> [f32; N] {
    let (mots, _) = b.as_chunks::<4>();
    std::array::from_fn(|i| mots.get(i).map_or(0., |m| f32::from_le_bytes(*m)))
}
/// Extraction d'un nombre à la façon de `std::istream` : le reste de la ligne suit.
fn nombre<'a>(texte: &mut &'a str) -> Option<&'a str> {
    let t = texte.trim_start_matches([' ', '\t', '\r', '\u{b}', '\u{c}']);
    let mut precedent = ' ';
    let mut exposant = false;
    let fin = t
        .find(|c: char| {
            let bon = c.is_ascii_digit()
                || (matches!(c, '+' | '-') && matches!(precedent, ' ' | 'e' | 'E'))
                || (c == '.' && !exposant)
                || (matches!(c, 'e' | 'E') && !std::mem::replace(&mut exposant, true));
            precedent = c;
            !bon
        })
        .unwrap_or(t.len());
    let (mot, reste) = t.split_at(fin);
    *texte = reste;
    (!mot.is_empty()).then_some(mot)
}
fn mesures(mut reste: &str) -> Option<(f32, bool, f32, f32)> {
    let reel = |r: &mut &str| nombre(r)?.parse::<f32>().ok().filter(|v| v.is_finite());
    let longueur = reel(&mut reste)?;
    let ouvert = match nombre(&mut reste)?.parse::<i32>() {
        Ok(0) => false,
        Ok(1) => true,
        _ => return None,
    };
    Some((longueur, ouvert, reel(&mut reste)?, reel(&mut reste)?))
}
pub fn catalogue(dossier: &Path) -> Result<Vec<Circuit>, String> {
    let index = std::fs::read(dossier.join("index.txt")).unwrap_or_default();
    let index = String::from_utf8_lossy(&index);
    let mut liste = vec![];
    for ligne in index.split('\n').filter(|l| !l.is_empty()) {
        let mut champs = ligne.splitn(4, '\t');
        let mut champ = || champs.next().unwrap_or_default();
        let (id, nom, biome) = (champ(), champ(), champ());
        let (longueur, ouvert, depart, arrivee) = mesures(champ())
            .filter(|&(l, _, d, a)| l > 100. && d >= 0. && a > d && a <= l + 1.)
            .ok_or("Index de piste invalide")?;
        let bin = if id.ends_with(".bin") {
            id.to_owned()
        } else {
            format!("{id}.bin")
        };
        let points: Vec<_> = flux::<32>(&dossier.join(bin), true)?
            .iter()
            .map(|b| {
                let [x, y, z, demi_largeur, droit_x, droit_y, droit_z, distance] = reels(b);
                Point {
                    x,
                    y,
                    z,
                    demi_largeur,
                    droit_x,
                    droit_y,
                    droit_z,
                    distance,
                }
            })
            .collect();
        let consignes: Vec<_> = flux::<8>(&dossier.join(format!("{id}.ia")), false)?
            .iter()
            .map(reels)
            .collect();
        if consignes.len() != points.len() {
            return Err("Consignes IA absentes".into());
        }
        let rails = flux::<2>(&dossier.join(format!("{id}.rails")), true)?;
        if rails.len() != points.len() {
            return Err("Bords de piste absents".into());
        }
        liste.push(Circuit {
            id: id.into(),
            nom: nom.into(),
            biome: biome.into(),
            longueur,
            ouvert,
            points,
            consignes,
            rails,
            depart,
            arrivee,
            ..Circuit::default()
        });
    }
    if liste.len() != 9 {
        return Err(format!(
            "La liste des neuf circuits manque dans {}",
            dossier.display()
        ));
    }
    Ok(liste)
}

#[cfg(test)]
mod tests {
    use super::mesures;

    #[test]
    fn mesures_de_l_index() {
        assert_eq!(
            mesures("9707.978526851392\t0\t0\t9707.978526851392"),
            Some((9707.978, false, 0., 9707.978))
        );
        assert_eq!(
            mesures("6004\t1\t0\t5764\r"),
            Some((6004., true, 0., 5764.))
        );
        for faux in ["", "12", "a 0 0 1", "6004\t2\t0\t1", "6004\t1\t0\t"] {
            assert_eq!(mesures(faux), None, "{faux}");
        }
    }
}
