//! Vérification portable et compilation directe des 38 programmes issus de Rust.
mod dxbc;
mod etapes;
#[cfg(windows)]
mod fxc;
use etapes::ETAPES;
use std::{
    env, fs,
    io::{Error, Result},
    path::Path,
};
const SOURCE: &str = ferro_nuanceurs::bitume_dx::programme::SOURCE;
fn catalogue() -> Result<()> {
    let mut noms = std::collections::BTreeSet::new();
    for (nom, _) in ETAPES {
        if !noms.insert(nom)
            || SOURCE
                .lines()
                .filter(|l| l.strip_prefix("#ifdef BITUME_") == Some(nom))
                .count()
                != 1
        {
            return Err(Error::other(format!("entrée absente ou répétée {nom}")));
        }
    }
    if SOURCE.matches("#ifdef BITUME_").count() != ETAPES.len() {
        return Err(Error::other("entrée non enregistrée"));
    }
    Ok(())
}
fn inspecter(d: &Path) -> Result<()> {
    for (nom, profil) in ETAPES {
        let data = fs::read(d.join(format!("{nom}.cso")))?;
        println!(
            "{}",
            dxbc::analyser(nom, profil, &data).map_err(|e| Error::other(format!("{nom} {e}")))?
        );
    }
    println!("38 programmes lus, profils et tailles des constantes validés");
    Ok(())
}
fn main() -> Result<()> {
    catalogue()?;
    let args: Vec<_> = env::args_os().skip(1).collect();
    match args.as_slice() {
        [mode, d] if mode == "--lire" => inspecter(Path::new(d)),
        #[cfg(windows)]
        [mode, d] if mode == "--comparer" => fxc::compiler(Path::new(d), true),
        #[cfg(windows)]
        [mode, d] if mode == "--compiler" => fxc::compiler(Path::new(d), false),
        _ => Err(Error::other(
            "bitume-cso --lire dossierCSO ou, sous Windows, --comparer dossierCSO / --compiler dossierCSO",
        )),
    }
}
#[test]
fn toutes_les_entrees() {
    catalogue().unwrap();
}
