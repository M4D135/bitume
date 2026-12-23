//! Axes, bords et trajectoires des neuf circuits.
use super::outils::*;
use crate::circuit::{Definition, Maths, fabriquer};

/// Fichiers d’un circuit et sa ligne d’index.
pub struct Piste {
    pub id: &'static str,
    /// Nombre de points, puis centre, demi-largeur, traverse et abscisse.
    pub axe: Vec<u8>,
    /// Trajectoire et vitesse visée.
    pub ia: Vec<u8>,
    pub index: String,
}

/// Le client Metal relit ces fichiers : ils viennent de Node, quel que soit le poste.
pub fn exporter(def: &Definition) -> Result<Piste, String> {
    let c = fabriquer(def, Maths::V8).map_err(|e| format!("{}: {e}", def.id))?;
    if c.n <= 2 || c.pas <= 0. || c.longueur <= 0. {
        return Err(format!("Circuit vide {}", def.id));
    }
    let (mut axe, mut ia) = (
        Vec::with_capacity(4 + 32 * c.n),
        Vec::with_capacity(8 * c.n),
    );
    axe.extend((c.n as u32).to_le_bytes());
    for i in 0..c.n {
        let s = i as f64 * c.pas;
        let r = c.repere(s).r;
        ecrire(&mut ia, [c.ligne[i], c.vitesse[i]])?;
        // La traverse inclinée est plus longue que sa projection au sol.
        let (gauche, droite) = (c.largeur_a(s, -1.), c.largeur_a(s, 1.));
        let demi = (droite + gauche) * 0.5 / cos(c.devers[i]);
        let [x, y, z] = c.point(s, (droite - gauche) * 0.5, 0.);
        if demi <= 1. || (longueur(r) - 1.).abs() >= 1e-6 {
            return Err(format!("Traverse invalide sur {} à {s} m", def.id));
        }
        ecrire(&mut axe, [x, y, z, demi, r[0], r[1], r[2], s])?;
    }
    let arrivee = if c.ouvert { c.arrivee } else { c.longueur };
    let index = format!(
        "{}\t{}\t{}\t{}\t{}\t{}\t{arrivee}\n",
        def.id,
        def.nom,
        def.theme,
        c.longueur,
        u8::from(c.ouvert),
        c.depart,
    );
    Ok(Piste {
        id: def.id,
        axe,
        ia,
        index,
    })
}
