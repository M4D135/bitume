//! Lecture des neuf circuits exportés à la construction (`index.txt`, `.bin`, `.ia`, `.rails`).
use super::piste::{Circuit, Point};
use std::path::Path;

/// Tableau de `N` octets par élément, précédé de son compte quand `entete` est vrai.
fn flux<const N: usize>(nom: &Path, entete: bool) -> Result<Vec<[u8; N]>, String> {
    // La taille est jugée avant de charger le fichier.
    let taille = std::fs::metadata(nom).map_or(0, |m| m.len());
    let brut = match taille {
        5..200_000_000 => std::fs::read(nom).unwrap_or_default(),
        _ => vec![],
    };
    let taille = brut.len();
    if taille <= 4 {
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
/// Lecture de `std::istream` : le texte non consommé reste pour le champ suivant.
struct Champs<'a>(&'a str);
impl Champs<'_> {
    fn mot(&mut self, garde: impl FnMut(char) -> bool) -> &str {
        let blanc = |c: char| c.is_ascii_whitespace() || c == '\u{b}';
        let t = self.0.trim_start_matches(blanc);
        let mut garde = garde;
        let fin = t.find(|c| !garde(c)).unwrap_or(t.len());
        let mot;
        (mot, self.0) = t.split_at(fin);
        mot
    }
    /// Comme `strtof`, un débordement ou un nombre trop petit est un échec. Seule l'écriture
    /// hexadécimale, que l'exporteur ne produit jamais, est refusée ici.
    fn reel(&mut self) -> Option<f32> {
        let (mut precedent, mut entiere) = (' ', true);
        let mot = self.mot(|c| {
            let bon = match c {
                '.' => std::mem::take(&mut entiere),
                '+' | '-' => matches!(precedent, ' ' | 'e' | 'E'),
                'e' | 'E' => {
                    entiere = false;
                    true
                }
                _ => c.is_ascii_hexdigit() || matches!(c, 'x' | 'X' | 'p' | 'P'),
            };
            precedent = c;
            bon
        });
        let v: f32 = mot.parse().ok()?;
        let mantisse = mot.split(['e', 'E']).next()?;
        let nul = !mantisse.contains(|c| matches!(c, '1'..='9'));
        (v.is_normal() || nul).then_some(v)
    }
    fn booleen(&mut self) -> Option<bool> {
        let mut premier = true;
        let mot = self
            .mot(|c| c.is_ascii_digit() || std::mem::take(&mut premier) && matches!(c, '+' | '-'));
        match mot.parse::<i64>() {
            Ok(0) => Some(false),
            Ok(1) => Some(true),
            _ => None,
        }
    }
}
fn mesures(reste: &str) -> Option<(f32, bool, f32, f32)> {
    let mut c = Champs(reste);
    Some((c.reel()?, c.booleen()?, c.reel()?, c.reel()?))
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
            Some((9707.979, false, 0., 9707.979))
        );
        assert_eq!(
            mesures("6004\t1\t0\t5764\r"),
            Some((6004., true, 0., 5764.))
        );
        assert_eq!(
            mesures("5e3 1.5 0x"),
            None,
            "le booléen s'arrête au point, puis 0x n'est pas un nombre"
        );
        assert_eq!(mesures("5e3 1.5 9.1.2"), Some((5000., true, 0.5, 9.1)));
        for faux in [
            "",
            "12",
            "a 0 0 1",
            "6004\t2\t0\t1",
            "6004\t1\t0\t",
            "1e99 0 0 1",
            "6004 0 1e-60 1",
        ] {
            assert_eq!(mesures(faux), None, "{faux}");
        }
    }
}
