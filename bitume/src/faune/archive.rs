//! Lecture et contrôle de l'archive `.faune`.
use super::{Animal, CLES, COTIER, Cle, Faune, PATURE, PLANEUR, Piece, Position, TROUPEAU};
use crate::monde::calcul::{Calcul, V3, max};
use ferro_rendu::V4;
use miniz_oxide::inflate::decompress_to_vec_with_limit;

const MARQUE: u32 = 0x42464131;
/// Borne du client Windows, pour qu'un fichier abîmé ne remplisse pas la mémoire.
const LIMITE: usize = 200_000_000;
const ENTETE: usize = 20;
const TAILLES: [usize; 4] = [68, 20 + 28 * CLES, 24, 4];

struct Mots<'a>(std::slice::ChunksExact<'a, u8>);
impl Mots<'_> {
    /// Zéro au-delà de la fin, que la longueur contrôlée exclut.
    fn entier(&mut self) -> u32 {
        self.0
            .next()
            .and_then(|b| b.try_into().ok())
            .map_or(0, u32::from_le_bytes)
    }
    fn reel(&mut self) -> f32 {
        f32::from_bits(self.entier())
    }
    fn vecteur(&mut self) -> V3 {
        V3::new(self.reel(), self.reel(), self.reel())
    }
    fn table<T>(&mut self, n: u32, mut un: impl FnMut(&mut Self) -> T) -> Vec<T> {
        (0..n).map(|_| un(self)).collect()
    }
    fn animal(&mut self) -> Animal {
        Animal {
            debut: std::array::from_fn(|_| self.entier()),
            teinte: self.entier(),
            saison: self.entier(),
            genre: self.entier(),
            position: self.entier(),
            n: self.entier(),
            rayon: self.reel(),
            hauteur: self.reel(),
            echelle: self.reel(),
            phase: self.reel(),
            depart: self.reel(),
            duree: self.reel(),
            periode: self.reel(),
            frequence: self.reel(),
        }
    }
    fn piece(&mut self) -> Piece {
        Piece {
            premier: self.entier(),
            nombre: self.entier(),
            taille: self.vecteur(),
            cycle: std::array::from_fn(|_| Cle {
                p: self.vecteur(),
                q: V4(std::array::from_fn(|_| self.reel())),
            }),
        }
    }
    fn position(&mut self) -> Position {
        Position {
            p: self.vecteur(),
            cap: self.reel(),
            pente: self.reel(),
            roulis: self.reel(),
        }
    }
}
fn verifier(vrai: bool, raison: &str) -> Result<(), String> {
    if vrai { Ok(()) } else { Err(raison.into()) }
}

impl<C: Calcul> Faune<C> {
    /// Lit l'archive compressée `octets` du fichier `nom`. `indices` est la taille du maillage
    /// commun où les membres prennent leurs triangles.
    pub fn charger(nom: &str, octets: &[u8], indices: u32) -> Result<Self, String> {
        let brut = decompress_to_vec_with_limit(octets, LIMITE).unwrap_or_default();
        verifier(brut.len() >= ENTETE, &format!("Faune illisible {nom}"))?;
        let mut mots = Mots(brut.chunks_exact(4));
        let marque = mots.entier();
        let n: [u32; 4] = std::array::from_fn(|_| mots.entier());
        let corps: u64 = n
            .iter()
            .zip(TAILLES)
            .map(|(&n, t)| u64::from(n) * t as u64)
            .sum();
        verifier(
            marque == MARQUE && brut.len() as u64 == ENTETE as u64 + corps,
            "Format de faune invalide",
        )?;
        let mut f = Self {
            animaux: mots.table(n[0], Mots::animal),
            pieces: mots.table(n[1], Mots::piece),
            positions: mots.table(n[2], Mots::position),
            couleurs: mots.table(n[3], Mots::entier),
            lots: vec![vec![]; n[1] as usize],
            ..Self::default()
        };
        f.controler::<C>(indices)?;
        Ok(f)
    }

    fn controler<K: Calcul>(&mut self, indices: u32) -> Result<(), String> {
        for piece in &self.pieces {
            let (n, t) = (piece.nombre, piece.taille);
            let fin = u64::from(piece.premier) + u64::from(n);
            verifier(
                n != 0
                    && n.is_multiple_of(3)
                    && fin <= u64::from(indices)
                    && t.x > 0.
                    && t.y > 0.
                    && t.z > 0.,
                "Maillage animal invalide",
            )?;
            for c in &piece.cycle {
                let [x, y, z, w] = c.q.0;
                let norme = K::somme(w, w, K::somme(z, z, K::somme(x, x, y * y)));
                verifier(
                    (c.p.x + c.p.y + c.p.z).is_finite() && (norme - 1.).abs() < 0.001,
                    "Clé d'articulation invalide",
                )?;
            }
        }
        for p in &self.positions {
            let somme = p.p.x + p.p.y + p.p.z + p.cap + p.pente + p.roulis;
            verifier(somme.is_finite(), "Position animale invalide")?;
        }
        let (pieces, positions) = (self.pieces.len() as u32, self.positions.len() as u64);
        let mut saison = 0;
        let mut fin = 0u64;
        for a in &self.animaux {
            let [d0, d1, d2, d3] = a.debut;
            let suite = u64::from(a.position) + u64::from(a.n);
            verifier(
                a.saison >= saison
                    && a.saison < 4
                    && a.genre <= PATURE
                    && u64::from(a.position) == fin
                    && if matches!(a.genre, TROUPEAU | PATURE) {
                        a.n == 1
                    } else {
                        a.n >= 4
                    }
                    && suite <= positions
                    && d0 < d1
                    && d1 < d2
                    && d2 < d3
                    && d3 <= pieces
                    && u64::from(a.teinte) + u64::from(d3 - d0) <= self.couleurs.len() as u64
                    && a.rayon > 0.
                    && a.hauteur > 0.
                    && a.echelle > 0.
                    && a.duree > 0.
                    && a.periode >= a.duree
                    && (a.depart + a.periode + a.frequence + a.phase).is_finite(),
                "Habitat ou articulation invalide",
            )?;
            saison = a.saison;
            self.saisons[saison as usize + 1] += 1;
            fin = suite;
            if matches!(a.genre, PLANEUR | COTIER) {
                fermer::<K>(&mut self.positions[a.position as usize..suite as usize]);
            }
        }
        for i in 1..5 {
            self.saisons[i] += self.saisons[i - 1];
        }
        Ok(())
    }
}

/// Raccorde une orbite. Dans le jeu Web le centre du thermique dérive lentement et l'altitude
/// oscille sur une autre période que le tour : la dérive est répartie sur le cycle. L'altitude ne
/// descend jamais sous la courbe issue du relief.
fn fermer<C: Calcul>(p: &mut [Position]) {
    let n = p.len();
    let mut corriger = |axe: fn(&mut Position) -> &mut f32, hauteur: bool| {
        let mut lire = |i: usize| *axe(&mut p[i]);
        let (debut, fin) = (lire(0), lire(n - 1));
        let pente = (lire(1) - debut + fin - lire(n - 2)) * 0.5;
        let derive = fin - debut + pente;
        let marge = if hauteur { max(0., derive) } else { 0. };
        for (i, q) in p.iter_mut().enumerate() {
            *axe(q) += C::somme(-derive, i as f32 / n as f32, marge);
        }
    };
    corriger(|p| &mut p.p.x, false);
    corriger(|p| &mut p.p.y, true);
    corriger(|p| &mut p.p.z, false);
    corriger(|p| &mut p.pente, false);
    corriger(|p| &mut p.roulis, false);
}
