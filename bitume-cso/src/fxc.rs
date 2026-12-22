//! Seule la compilation Shader Model 5 passe par le compilateur système.
//! Le texte, les options et les contrôles sont communs aux 38 entrées.
use crate::{ETAPES, SOURCE, dxbc};
use std::{
    ffi::CString,
    fs,
    io::{Error, Result},
    path::Path,
};
use windows::{
    Win32::Graphics::Direct3D::{
        D3D_SHADER_MACRO,
        Fxc::{D3DCOMPILE_ENABLE_STRICTNESS, D3DCOMPILE_OPTIMIZATION_LEVEL3, D3DCompile},
        ID3DBlob,
    },
    core::PCSTR,
};

fn octets(b: &ID3DBlob) -> &[u8] {
    // SAFETY: mémoire du blob renvoyé par FXC, empruntée tant qu'il est vivant.
    unsafe {
        let len = b.GetBufferSize();
        if len == 0 {
            return &[];
        }
        std::slice::from_raw_parts(b.GetBufferPointer().cast::<u8>(), len)
    }
}
fn assembler(nom: &str, profil: &str) -> Result<Vec<u8>> {
    let entree = CString::new(nom)?;
    let modele = CString::new(profil)?;
    let cle = CString::new(format!("BITUME_{nom}"))?;
    let macros = [
        D3D_SHADER_MACRO {
            Name: PCSTR(cle.as_ptr().cast()),
            Definition: PCSTR(c"1".as_ptr().cast()),
        },
        D3D_SHADER_MACRO::default(),
    ];
    let (mut code, mut alerte) = (None, None);
    // SAFETY: les chaînes terminées par zéro, la table avec sa sentinelle,
    // les deux sorties COM et la source sont vivantes pendant cet appel synchrone.
    let resultat = unsafe {
        D3DCompile(
            SOURCE.as_ptr().cast(),
            SOURCE.len(),
            PCSTR(c"Piste.hlsl".as_ptr().cast()),
            Some(macros.as_ptr()),
            None,
            PCSTR(entree.as_ptr().cast()),
            PCSTR(modele.as_ptr().cast()),
            D3DCOMPILE_ENABLE_STRICTNESS | D3DCOMPILE_OPTIMIZATION_LEVEL3,
            0,
            &mut code,
            Some(&mut alerte),
        )
    };
    if let Some(b) = alerte {
        let msg = String::from_utf8_lossy(octets(&b));
        let msg = msg.trim_end_matches(char::from(0)).trim();
        if !msg.is_empty() {
            return Err(Error::other(format!("{nom} {msg}")));
        }
    }
    resultat.map_err(|e| Error::other(format!("{nom} {e}")))?;
    let code = code.ok_or_else(|| Error::other("aucun programme renvoyé par FXC"))?;
    Ok(octets(&code).to_vec())
}

pub fn compiler(dossier: &Path, comparer: bool) -> Result<()> {
    let mut programmes = Vec::new();
    for (nom, profil) in ETAPES {
        let code = assembler(nom, profil)?;
        println!(
            "{}",
            dxbc::analyser(nom, profil, &code).map_err(|e| Error::other(format!("{nom} {e}")))?
        );
        programmes.push((dossier.join(format!("{nom}.cso")), code));
    }
    if comparer {
        let mut ecarts = 0;
        for (fichier, code) in programmes {
            let original = fs::read(&fichier)?;
            if original != code {
                ecarts += 1;
                println!(
                    "{} diffère, {} octets contre {}",
                    fichier.display(),
                    code.len(),
                    original.len()
                );
            }
        }
        println!("{ecarts} programmes différents sur 38");
        if ecarts != 0 {
            return Err(Error::other("parité binaire incomplète"));
        }
    } else {
        fs::create_dir_all(dossier)?;
        for (fichier, code) in programmes {
            fs::write(fichier, code)?;
        }
        println!("38 programmes Direct3D validés");
    }
    Ok(())
}
