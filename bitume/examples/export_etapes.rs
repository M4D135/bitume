//! Écrit les formes, les pièces posées et les sommets avant leur abri, comme controles/export-voiture-ref.cjs.
//!   cargo run --release --example export_etapes -- SORTIE
use bitume::export::{
    assemblage::{Vue, assembler, octets},
    outils::Piece,
    voiture,
};
use std::{collections::BTreeSet, error::Error, fs};

fn texte(flux: &mut Vec<u8>, s: &str) {
    flux.extend((s.len() as u32).to_le_bytes());
    flux.extend(s.as_bytes());
}
fn pieces(flux: &mut Vec<u8>, liste: &[Piece]) {
    flux.extend((liste.len() as u32).to_le_bytes());
    for p in liste {
        texte(flux, &p.forme);
        texte(flux, &p.groupe);
        let v = [
            &[p.mat][..],
            &p.couleur,
            &p.p,
            &p.r,
            &p.s,
            &[p.alpha.unwrap_or(f64::NAN)],
        ];
        flux.extend(v.concat().iter().flat_map(|v| v.to_le_bytes()));
    }
}
fn main() -> Result<(), Box<dyn Error>> {
    let sortie = std::env::args().nth(1).ok_or("SORTIE attendue")?;
    let modele = voiture::modeler(&bitume::export::joueur())?;
    let noms: BTreeSet<&str> = modele
        .joueur
        .iter()
        .chain(&modele.cockpit)
        .map(|p| &*p.forme)
        .filter(|n| modele.formes.0.contains_key(*n))
        .collect();
    let mut flux = (noms.len() as u32).to_le_bytes().to_vec();
    for nom in noms {
        let triangles = &modele.formes.0[nom].triangles;
        texte(&mut flux, nom);
        flux.extend((triangles.len() as u32).to_le_bytes());
        flux.extend(
            triangles
                .iter()
                .flatten()
                .flatten()
                .flat_map(|v| v.to_le_bytes()),
        );
    }
    pieces(&mut flux, &modele.joueur);
    pieces(&mut flux, &modele.cockpit);
    for vue in [Vue::Voiture, Vue::Cockpit] {
        let tampon = octets(&assembler(&modele, vue)?);
        flux.extend((tampon.len() as u32).to_le_bytes());
        flux.extend(tampon);
    }
    fs::write(sortie, flux)?;
    Ok(())
}
