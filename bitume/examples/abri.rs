//! Rejoue l’abri du ciel sur les soupes de controles/abri-ref.cjs et compare chaque opacité, bit à bit.
//!   cargo run --release --example abri -- SOUPES
use bitume::export::abri::{Sommet, abriter};
use std::{error::Error, fs};

fn main() -> Result<(), Box<dyn Error>> {
    let flux = fs::read(std::env::args().nth(1).ok_or("SOUPES attendu")?)?;
    let mut mots = flux.as_chunks::<4>().0.iter();
    let mut mot = || mots.next().copied().ok_or("fichier tronqué");
    let (mut sommets, mut ecarts) = (0, 0);
    let cas = u32::from_le_bytes(mot()?);
    for c in 0..cas {
        let [n, recoit, cache] = [mot()?, mot()?, mot()?].map(u32::from_le_bytes);
        let (bas, haut) = (u32::from_le_bytes(mot()?), u32::from_le_bytes(mot()?));
        let portee = f64::from_bits(u64::from(haut) << 32 | u64::from(bas));
        let mut soupe: Vec<Sommet> = Vec::new();
        for _ in 0..n {
            let mut s = [0.; 12];
            for v in &mut s {
                *v = f32::from_le_bytes(mot()?);
            }
            soupe.push(s);
        }
        let filtre = |masque: u32| move |g: f64| masque >> g.floor() as u32 & 1 == 1;
        abriter(&mut soupe, filtre(recoit), filtre(cache), portee)?;
        for (i, s) in soupe.iter().enumerate() {
            let attendu = f32::from_le_bytes(mot()?);
            sommets += 1;
            if s[9].to_bits() != attendu.to_bits() {
                ecarts += 1;
                if ecarts <= 10 {
                    println!("soupe {c}, sommet {i} : {attendu} attendu, {} rendu", s[9]);
                }
            }
        }
    }
    println!("{cas} soupes, {sommets} sommets, {ecarts} écarts");
    if ecarts > 0 || mot().is_ok() {
        return Err("abri différent de l’original".into());
    }
    Ok(())
}
