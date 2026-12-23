//! Nappe de triangles à treize réels par sommet : position, normale, trois réserves, matière et couleur.
use super::calcul::Vecteur;
use crate::circuit::Maths;

pub(super) const PAS: usize = 13;

#[derive(Clone, Debug, PartialEq)]
pub struct Nappe {
    pub sommets: Vec<f32>,
    pub indices: Vec<u32>,
    pub centre: Vecteur,
    pub rayon: f64,
    /// `terrain`, `accotement`, `eau`… ; vide si l'original ne l'a pas nommée.
    pub genre: &'static str,
    /// Pigment interpolé entre les sommets.
    pub teinte_lisse: bool,
}
/// Nappe en construction. Ses bornes gardent les doubles d'origine.
pub(super) struct Atelier {
    sommets: Vec<f32>,
    pub indices: Vec<u32>,
    min: Vecteur,
    max: Vecteur,
}
impl Atelier {
    pub fn neuf() -> Self {
        Self {
            sommets: Vec::new(),
            indices: Vec::new(),
            min: [f64::INFINITY; 3],
            max: [f64::NEG_INFINITY; 3],
        }
    }
    pub fn sommet(&mut self, p: Vecteur, normale: Vecteur, mat: f64, couleur: Vecteur) -> u32 {
        let rang = self.sommets.len() / PAS;
        self.sommets
            .extend(p.iter().chain(&normale).map(|&v| v as f32));
        self.sommets.extend([0., 0., 0., mat as f32]);
        self.sommets.extend(couleur.map(|v| v as f32));
        for (k, v) in p.into_iter().enumerate() {
            if v < self.min[k] {
                self.min[k] = v;
            }
            if v > self.max[k] {
                self.max[k] = v;
            }
        }
        rang as u32
    }
    pub fn finir(self, m: Maths, genre: &'static str, teinte_lisse: bool) -> Nappe {
        let (a, b) = (self.min, self.max);
        Nappe {
            sommets: self.sommets,
            indices: self.indices,
            centre: std::array::from_fn(|k| (a[k] + b[k]) / 2.),
            rayon: m.hypot3(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 2.,
            genre,
            teinte_lisse,
        }
    }
}
