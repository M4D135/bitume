//! Écrit les formes, les pièces posées et les sommets avant leur abri, comme controles/export-voiture-ref.cjs.
//!   cargo run --release --example export_etapes -- SORTIE [COULEUR SECONDE CASQUE COMBINAISON NUMERO]
//! Une couleur s’écrit r,v,b. Avec une livrée, un refus des contrôles de l’export s’écrit à la place des sommets.
use bitume::export::{
    assemblage::{Vue, assembler, octets},
    outils::Piece,
    poste::pilotage::Livree,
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
fn livree(v: &[String]) -> Result<voiture::Joueur, Box<dyn Error>> {
    let teinte = |i: usize| -> Result<[f64; 3], Box<dyn Error>> {
        let v: Result<Vec<f64>, _> = v[i].split(',').map(str::parse).collect();
        v?.try_into().map_err(|_| "trois composantes".into())
    };
    Ok(voiture::Joueur {
        livree: Livree {
            couleur: teinte(0)?,
            seconde: teinte(1)?,
        },
        casque: teinte(2)?,
        combinaison: teinte(3)?,
        numero: v[4].parse()?,
    })
}
fn main() -> Result<(), Box<dyn Error>> {
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    let (sortie, joueur) = match &arguments[..] {
        [sortie] => (sortie, bitume::export::joueur()),
        [sortie, v @ ..] if v.len() == 5 => (sortie, livree(v)?),
        _ => return Err("SORTIE [COULEUR SECONDE CASQUE COMBINAISON NUMERO]".into()),
    };
    let modele = voiture::modeler(&joueur)?;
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
    let sommets: Result<Vec<_>, String> = [Vue::Voiture, Vue::Cockpit]
        .into_iter()
        .map(|vue| assembler(&modele, vue))
        .collect();
    match sommets {
        Ok(sommets) => {
            for tampon in sommets.iter().map(|s| octets(s)) {
                flux.extend((tampon.len() as u32).to_le_bytes());
                flux.extend(tampon);
            }
        }
        Err(e) if arguments.len() > 1 => {
            println!("refus : {e}");
            texte(&mut flux, "refus");
        }
        Err(e) => return Err(e.into()),
    }
    fs::write(sortie, flux)?;
    Ok(())
}
