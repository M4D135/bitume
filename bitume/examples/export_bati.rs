//! Décor des circuits, bâti de Marseille et carrosseries civiles, comme `natif/macos/decor.cjs`, `bati.cjs` et
//! `route/civils.cjs`.
//!   cargo run --release --example export_bati -- DOSSIER [options] [CIRCUIT…]
//! Sans circuit, tout le catalogue. Un circuit s'écrit aussi graine:THÈME:GRAINE:LONGUEUR[:SAUTS], pour un tracé que
//! le catalogue n'a pas. Chaque fichier compressé est aussi écrit tel qu'avant compression (NOM.brut),
//! et le journal de l'original va dans DOSSIER/journal.txt.
//!   --garder-palettes   relit et contrôle les palettes déjà écrites au lieu de les refaire ;
//!   --bati              refait ensuite le seul bâti de Marseille, comme `node bati.cjs` ;
//!   --variantes         refait le bâti de Marseille sur les entrées que décrit DOSSIER/variantes.txt ;
//!   --formes=F          écrit dans F les formes du moteur que le décor emploie ;
//!   --civils            écrit seulement compacte.bin et break.bin.
//! Pour le banc de la compression seule : export_bati --compresser NIVEAU chromium|glissant ENTREE SORTIE
use bitume::circuit::{CATALOGUE, Definition, ReglagesSaut};
use bitume::export::bati::compression::{Hachage, deflater_comme};
use bitume::export::bati::releve::{self, Fiche};
use bitume::export::bati::{Export, Fichier, Variante, civils};
use std::{error::Error, fs, path::PathBuf};

/// Tracé hors catalogue : THÈME:GRAINE:LONGUEUR[:SAUTS].
fn tirer(nom: &str, libre: &str) -> Result<&'static Definition, Box<dyn Error>> {
    let k: Vec<&str> = libre.split(':').collect();
    let [theme, graine, longueur] = k[..3.min(k.len())] else {
        return Err(format!("Circuit illisible {nom}").into());
    };
    let nombre: usize = k.get(3).map_or(Ok(0), |s| s.parse())?;
    Ok(Box::leak(Box::new(Definition {
        id: nom.replace(':', "-").leak(),
        nom: "essai",
        theme: theme.to_owned().leak(),
        graine: graine.parse()?,
        longueur: Some(longueur.parse()?),
        partition: None,
        sauts: (nombre > 0).then_some(ReglagesSaut {
            nombre,
            ..ReglagesSaut::JEU
        }),
        troncons: &[],
    })))
}

fn main() -> Result<(), Box<dyn Error>> {
    let arguments: Vec<String> = std::env::args().skip(1).collect();
    if let [mode, niveau, hachage, entree, sortie] = &arguments[..]
        && mode == "--compresser"
    {
        let hachage = if hachage == "glissant" {
            Hachage::Glissant
        } else {
            Hachage::Chromium
        };
        fs::write(
            sortie,
            deflater_comme(&fs::read(entree)?, niveau.parse()?, hachage),
        )?;
        return Ok(());
    }
    let Some((dossier, reste)) = arguments.split_first() else {
        return Err(
            "export_bati DOSSIER [--garder-palettes] [--bati] [--civils] [CIRCUIT…]".into(),
        );
    };
    let dossier = PathBuf::from(dossier);
    fs::create_dir_all(&dossier)?;
    let option = |nom: &str| reste.iter().any(|a| a == nom);
    if option("--civils") {
        for c in civils::exporter()? {
            fs::write(dossier.join(c.nom), c.octets)?;
            println!(
                "{} {} triangles",
                c.nom.trim_end_matches(".bin"),
                c.triangles
            );
        }
        return Ok(());
    }
    let noms: Vec<&String> = reste.iter().filter(|a| !a.starts_with("--")).collect();
    let mut circuits = Vec::new();
    for nom in &noms {
        let def = match nom.strip_prefix("graine:") {
            Some(libre) => Some(tirer(nom, libre)?),
            None => CATALOGUE.iter().find(|d| d.id == nom.as_str()),
        };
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
            let (de, vers) = (
                format!("marseille.bati{suffixe}"),
                format!("marseille.bati.exporter{suffixe}"),
            );
            if garde.with_file_name(&de).exists() {
                fs::rename(dossier.join(de), dossier.join(vers))?;
            }
        }
        publier(export.bati_seul()?)?;
    }
    if option("--variantes") {
        // Rang, complément (aucun, rive ou fichier rangé), puis terrain, repères, arbres et stands.
        let rive = releve::rive_nord().ok_or("Relevés de la rive nord illisibles")?;
        for ligne in fs::read_to_string(dossier.join("variantes.txt"))?.lines() {
            let [rang, complement, terrain, reperes, arbres, stands] =
                ligne.split(' ').collect::<Vec<_>>()[..]
            else {
                return Err(format!("Variante illisible : {ligne}").into());
            };
            let lus: Option<Vec<Fiche>> = match complement {
                "aucun" => None,
                "rive" => Some(rive.clone()),
                fichier => Some(
                    releve::lire(&fs::read(dossier.join(fichier))?)
                        .ok_or("Complément illisible")?,
                ),
            };
            let variante = Variante {
                complement: lus.as_deref(),
                terrain: terrain == "1",
                reperes: reperes == "1",
                arbres: arbres == "1",
                stands: stands == "1",
            };
            publier(export.bati_variante(&format!("variante-{rang}"), &variante)?)?;
        }
    }
    fs::write(dossier.join("journal.txt"), journal)?;
    if let Some(sortie) = reste.iter().find_map(|a| a.strip_prefix("--formes=")) {
        // Sommets de chaque forme dans l'ordre de ses triangles : position et normale en simple précision.
        let moteur = export.moteur();
        let noms = moteur.noms();
        let mut flux = (noms.len() as u32).to_le_bytes().to_vec();
        for nom in noms {
            let triangles = moteur.lire(nom).unwrap_or_default();
            flux.extend((nom.len() as u32).to_le_bytes());
            flux.extend(nom.as_bytes());
            flux.extend((triangles.len() as u32 * 18).to_le_bytes());
            for t in triangles {
                for k in 0..3 {
                    for v in t[k].into_iter().chain(t[k + 3]) {
                        flux.extend((v as f32).to_le_bytes());
                    }
                }
            }
        }
        fs::write(sortie, flux)?;
    }
    Ok(())
}
