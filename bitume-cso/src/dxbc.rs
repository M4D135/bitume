//! Lecture des descriptions Shader Model 5 sur les deux plateformes.
//! Les offsets de RDEF sont relatifs au début de la charge de la section.
use std::fmt::Write;
use std::io::{Error, Result};

fn lire(data: &[u8], i: usize) -> Result<u32> {
    let s = data
        .get(i..i + 4)
        .ok_or_else(|| Error::other("mot tronqué"))?;
    Ok(u32::from_le_bytes(s.try_into().unwrap()))
}
fn valeur(data: &[u8], i: usize) -> Result<usize> {
    Ok(lire(data, i)? as usize)
}
fn nom(data: &[u8], i: usize) -> Result<&[u8]> {
    let fin = data
        .get(valeur(data, i)?..)
        .ok_or_else(|| Error::other("chaîne absente"))?;
    let n = fin
        .iter()
        .position(|&b| b == 0)
        .ok_or_else(|| Error::other("chaîne tronquée"))?;
    Ok(&fin[..n])
}
fn verifier(condition: bool, raison: &str) -> Result<()> {
    if condition {
        Ok(())
    } else {
        Err(Error::other(raison.to_owned()))
    }
}
fn bloc(data: &[u8], etiquette: &[u8; 4]) -> Result<(usize, usize)> {
    let n = valeur(data, 28)?;
    verifier(n <= (data.len() - 32) / 4, "table des sections")?;
    for j in 0..n {
        let d = valeur(data, 32 + j * 4)?;
        let len = valeur(data, d + 4)?;
        verifier(
            d >= 32 + 4 * n && d + 8 + len <= data.len(),
            "section hors fichier",
        )?;
        if &data[d..d + 4] == etiquette {
            return Ok((d + 8, len));
        }
    }
    Err(Error::other(format!(
        "section absente {}",
        String::from_utf8_lossy(etiquette)
    )))
}

pub fn analyser(programme: &str, profil: &str, data: &[u8]) -> Result<String> {
    verifier(
        data.starts_with(b"DXBC") && valeur(data, 24)? == data.len(),
        "format DXBC",
    )?;
    let section = |id: &[u8; 4]| -> Result<&[u8]> {
        let (p, l) = bloc(data, id)?;
        Ok(&data[p..p + l])
    };
    let code = section(b"SHEX")?;
    let attendu = if profil == "vs_5_0" { 0x10050 } else { 0x50 };
    verifier(
        lire(code, 0)? == attendu && valeur(code, 4)? * 4 == code.len(),
        "type ou taille du programme",
    )?;
    let compte = valeur(section(b"STAT")?, 0)?;
    verifier(compte > 0, "aucune instruction")?;
    let mut rapport = format!("{programme:<17} {profil} {compte:4} instructions");
    let r = section(b"RDEF")?;
    let (nb, debut, n, liens) = (valeur(r, 0)?, valeur(r, 4)?, valeur(r, 8)?, valeur(r, 12)?);
    verifier(
        debut + 24 * nb <= r.len() && liens + 32 * n <= r.len(),
        "table RDEF",
    )?;
    for i in 0..n {
        let d = liens + 32 * i;
        let ty = lire(r, d + 4)?;
        let slot = valeur(r, d + 20)?;
        let lettre = match ty {
            0 => 'b',
            3 => 's',
            _ => 't',
        };
        write!(rapport, " {lettre}{slot}").unwrap();
        if ty != 0 {
            continue;
        }
        let identifiant = nom(r, d)?;
        let taille = match slot {
            0 if programme == "tableau" => 16,
            0 if matches!(programme, "compositionMetal" | "vitrineMetal") => 176,
            0 | 1 => 1024,
            2 => 112,
            3 => 16,
            _ => return Err(Error::other("bloc constant inconnu")),
        };
        let mut valide = false;
        for j in 0..nb {
            let entree = debut + 24 * j;
            if nom(r, entree)? == identifiant {
                let octets = valeur(r, entree + 12)?;
                verifier(
                    octets == taille,
                    &format!("b{slot} attend {taille} octets et reçoit {octets}"),
                )?;
                valide = true;
                break;
            }
        }
        verifier(valide, "description du bloc constant absente")?;
    }
    Ok(rapport)
}

#[test]
fn formats_incomplets() {
    for n in 0..=48 {
        let mut data = vec![0; n];
        if n >= 4 {
            data[..4].copy_from_slice(b"DXBC");
        }
        if n >= 28 {
            data[24..28].copy_from_slice(&(n as u32).to_le_bytes());
        }
        assert!(analyser("fond", "vs_5_0", &data).is_err());
    }
}
