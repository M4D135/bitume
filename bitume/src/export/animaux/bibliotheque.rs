//! Formes communes aux neuf circuits : chaque forme rejoint une seule fois le tampon partagé.
use super::formes::Triangle;
use crate::circuit::{arrondi, max, min};
use ferro::fmath::hypot3;
use std::collections::HashMap;

/// Indices d'une forme dans le tampon commun.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Plage {
    pub depart: u32,
    pub compte: u32,
}
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Prototype {
    /// Distance du sommet le plus éloigné de l'origine.
    pub rayon: f64,
    pub plage: Plage,
}
/// Sommets de 20 octets (position, normale sur 30 bits, teinte) et indices de 32 bits.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Bibliotheque {
    pub n: u32,
    pub m: u32,
    pub sommets: Vec<u8>,
    pub indices: Vec<u8>,
    /// Noms et plages, dans l'ordre d'ajout.
    pub formes: Vec<(String, Plage)>,
    connues: HashMap<String, Prototype>,
}
/// Normale sur trois fois dix bits signés.
pub fn normale([x, y, z]: [f64; 3]) -> u32 {
    let l = hypot3(x, y, z);
    let n = 511. / if l == 0. || l.is_nan() { 1. } else { l };
    let [x, y, z] = [x, y, z].map(|v| arrondi(v * n) as i32 as u32 & 1023);
    x | y << 10 | z << 20
}
/// Couleur en racine carrée sur trois octets, et matière en huitièmes.
pub fn pigment(couleur: [f64; 3], matiere: f64) -> u32 {
    let [x, y, z] = couleur.map(|t| arrondi(max(0., min(1., t)).sqrt() * 255.) as u32);
    x | y << 8 | z << 16 | (arrondi(matiere * 8.) as i64 as u32) << 24
}
impl Bibliotheque {
    /// Ajoute des sommets (position et normale) et leurs indices locaux.
    pub fn ajouter(&mut self, nom: &str, sommets: &[([f64; 6], u32)], indices: &[u32]) -> Plage {
        for &([x, y, z, nx, ny, nz], teinte) in sommets {
            for v in [x, y, z] {
                self.sommets.extend((v as f32).to_le_bytes());
            }
            self.sommets.extend(normale([nx, ny, nz]).to_le_bytes());
            self.sommets.extend(teinte.to_le_bytes());
        }
        for i in indices {
            self.indices.extend((self.n + i).to_le_bytes());
        }
        let plage = Plage {
            depart: self.m,
            compte: indices.len() as u32,
        };
        self.n += sommets.len() as u32;
        self.m += plage.compte;
        self.formes.push((nom.into(), plage));
        plage
    }
    /// Forme nommée, ajoutée à sa première demande. Deux sommets égaux au bit près n'en font qu'un.
    pub fn enregistrer(&mut self, nom: &str, triangles: &[Triangle], teinte: u32) -> Prototype {
        if let Some(&p) = self.connues.get(nom) {
            return p;
        }
        let mut connus = HashMap::new();
        let mut sommets = Vec::new();
        let mut rayon = 0.;
        let indices: Vec<_> = super::sommets(triangles)
            .map(|v| {
                *connus.entry(v.map(f32::to_bits)).or_insert_with(|| {
                    let v = v.map(f64::from);
                    rayon = max(rayon, hypot3(v[0], v[1], v[2]));
                    sommets.push((v, teinte));
                    sommets.len() as u32 - 1
                })
            })
            .collect();
        let p = Prototype {
            rayon,
            plage: self.ajouter(nom, &sommets, &indices),
        };
        self.connues.insert(nom.into(), p);
        p
    }
}
