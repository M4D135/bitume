//! Décor des circuits, bâti de Marseille et carrosseries civiles, comme `natif/macos/decor.cjs`, `bati.cjs` et
//! `route/civils.cjs`.
//!   cargo run --release --example export_bati -- DOSSIER [options] [CIRCUIT…]
//! Sans circuit, tout le catalogue. Chaque fichier compressé est aussi écrit tel qu'avant compression (NOM.brut),
//! et le journal de l'original va dans DOSSIER/journal.txt.
//!   --garder-palettes   relit et contrôle les palettes déjà écrites au lieu de les refaire ;
//!   --bati              refait ensuite le seul bâti de Marseille, comme `node bati.cjs` ;
//!   --civils            écrit seulement compacte.bin et break.bin.
//! Pour le banc de la compression seule : export_bati --compresser NIVEAU chromium|glissant ENTREE SORTIE
use bitume::circuit::CATALOGUE;
use bitume::export::bati::compression::{Hachage, deflater_comme};
use bitume::export::bati::{Export, Fichier, civils};
use std::{error::Error, fs, path::PathBuf};

fn main() -> Result<(), Box<dyn Error>> {
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    if let [mode, niveau, hachage, entree, sortie] = &arguments[..]
        && mode == "--compresser"
    {
        let hachage = if hachage == "glissant" { Hachage::Glissant } else { Hachage::Chromium };
        fs::write(sortie, deflater_comme(&fs::read(entree)?, niveau.parse()?, hachage))?;
        return Ok(());
    }
    let Some((dossier, reste)) = arguments.split_first() else {
        return Err("export_bati DOSSIER [--garder-palettes] [--bati] [--civils] [CIRCUIT…]".into());
    };
    let dossier = PathBuf::from(dossier);
    fs::create_dir_all(&dossier)?;
    let option = |nom: &str| reste.iter().any(|a| a == nom);
    if option("--civils") {
        for (nom, octets, triangles) in civils::exporter()? {
            fs::write(dossier.join(nom), octets)?;
            println!("{} {triangles} triangles", nom.trim_end_matches(".bin"));
        }
        return Ok(());
    }
    let noms: Vec<&String> = reste.iter().filter(|a| !a.starts_with("--")).collect();
    let mut circuits = Vec::new();
    for nom in &noms {
        let def = CATALOGUE.iter().find(|d| d.id == nom.as_str());
        circuits.push(def.ok_or_else(|| format!("Circuit inconnu {nom}"))?);
    }
    if circuits.is_empty() {
        circuits = CATALOGUE.iter().collect();
    }
    let mut journal = String::new();
    let mut publier = |f: Fichier| -> Result<(), String> {
        let ecrire = |nom: String, octets: &[u8]| {
            fs::write(dossier.join(&nom), octets).map_err(|e| format!("{nom}: {e}"))
        };
        if let Some(brut) = &f.brut {
            ecrire(format!("{}.brut", f.nom), brut)?;
        }
        journal += &f.journal;
        journal.push('\n');
        ecrire(f.nom, &f.donnees)
    };
    let relire = |nom: &str| fs::read(dossier.join(nom)).map_err(|e| format!("{nom}: {e}"));
    let mut export = Export::nouveau()?;
    for def in circuits {
        let garder = option("--garder-palettes").then_some(&relire as _);
        export.circuit(def, garder, &mut publier)?;
    }
    publier(export.formes()?)?;
    if option("--bati") {
        let garde = dossier.join("marseille.bati");
        for suffixe in ["", ".brut"] {
            let (de, vers) = (format!("marseille.bati{suffixe}"), format!("marseille.bati.exporter{suffixe}"));
            if garde.with_file_name(&de).exists() {
                fs::rename(dossier.join(de), dossier.join(vers))?;
            }
        }
        publier(export.bati_seul()?)?;
    }
    fs::write(dossier.join("journal.txt"), journal)?;
    Ok(())
}
