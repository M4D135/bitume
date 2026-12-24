//! Carrosseries de la Route sans fin (`natif/macos/route/civils.cjs`) : la compacte et le break, vitres rangées après
//! la géométrie opaque.
use crate::export::abri::{Sommet, abriter};
use crate::trafic_civil::modele;
use ferro::fmath::hypot3;

const COULEURS: [[f64; 3]; 6] = [
    [0.69, 0.28, 0.12],
    [0.14, 0.20, 0.20],
    [0.035, 0.038, 0.042],
    [0.56, 0.55, 0.49],
    [0.54, 0.58, 0.51],
    [0.55, 0.027, 0.019],
];
const MATIERES: [f64; 6] = [17.125, 18., 7.25, 1., 16., 16.];
const TAILLE: [f64; 3] = [4.48, 1.52, 1.84];
const CENTRE: [f64; 3] = [0., 0.76, 0.];
/// Les vitres, pièce 1, viennent en dernier.
const ORDRE: [usize; 6] = [0, 2, 3, 4, 5, 1];

/// Fichier d'une carrosserie : douze réels par sommet.
#[derive(Clone, Debug, PartialEq)]
pub struct Carrosserie {
    pub nom: &'static str,
    pub octets: Vec<u8>,
    pub triangles: usize,
}
/// La compacte, puis le break.
pub fn exporter() -> Result<[Carrosserie; 2], String> {
    let mut fichiers = Vec::new();
    for (nom, familial) in [("compacte.bin", false), ("break.bin", true)] {
        let pieces = modele(familial);
        let mut sommets: Vec<Sommet> = Vec::new();
        for i in ORDRE {
            if pieces[i].is_empty() {
                return Err(format!("Pièce {i} absente de {nom}"));
            }
            for t in &pieces[i] {
                for k in 0..3 {
                    let p: [f64; 3] = std::array::from_fn(|j| t[k][j] * TAILLE[j] + CENTRE[j]);
                    let n: [f64; 3] = std::array::from_fn(|j| t[k + 3][j] / TAILLE[j]);
                    let l = hypot3(n[0], n[1], n[2]);
                    let [r, g, b] = COULEURS[i];
                    let v = [
                        p[0],
                        p[1],
                        p[2],
                        n[0] / l,
                        n[1] / l,
                        n[2] / l,
                        r,
                        g,
                        b,
                        if i == 1 { 0.48 } else { 1. },
                        MATIERES[i],
                        if i == 0 { 8. } else { 0. },
                    ];
                    if v.iter().any(|x| !x.is_finite()) {
                        return Err(format!("Nombre non fini dans {nom}"));
                    }
                    sommets.push(v.map(|x| x as f32));
                }
            }
        }
        abriter(&mut sommets, |_| true, |_| true, 0.7)?;
        let octets = sommets
            .iter()
            .flatten()
            .flat_map(|v| v.to_le_bytes())
            .collect();
        fichiers.push(Carrosserie {
            nom,
            octets,
            triangles: sommets.len() / 3,
        });
    }
    fichiers
        .try_into()
        .map_err(|_| "Deux carrosseries attendues".into())
}
