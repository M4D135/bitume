//! Fichiers de construction du jeu Metal, comme `natif/macos/export.cjs`.
//!   cargo run --release --example exporter -- DOSSIER_RESSOURCES
use std::{error::Error, fs, path::PathBuf};

fn main() -> Result<(), Box<dyn Error>> {
    let mut arguments = std::env::args().skip(1);
    let (Some(dossier), None) = (arguments.next(), arguments.next()) else {
        return Err("exporter DOSSIER_RESSOURCES".into());
    };
    let dossier = PathBuf::from(dossier);
    fs::create_dir_all(&dossier)?;
    bitume::export::exporter(|nom, donnees| {
        fs::write(dossier.join(nom), donnees).map_err(|e| format!("{nom}: {e}"))?;
        println!("{nom} {} octets", donnees.len());
        Ok(())
    })?;
    Ok(())
}
