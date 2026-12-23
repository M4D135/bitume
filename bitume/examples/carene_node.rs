//! Rejoue les volumes de controles/carene-node-ref.cjs avec les puissances de Node et compare chaque f64, bit à bit.
//!   cargo run --release --example carene_node -- VOLUMES [client]
//! « client » prend les puissances du client web : l’écart attendu montre que les deux variantes diffèrent.
use ferro::carene::{Options, Section, V, carene, tube};
use std::{error::Error, fs};

fn main() -> Result<(), Box<dyn Error>> {
    let mut arguments = std::env::args().skip(1);
    let flux = fs::read(arguments.next().ok_or("VOLUMES attendu")?)?;
    let node = arguments.next().is_none();
    let mut mots = flux
        .as_chunks::<8>()
        .0
        .iter()
        .map(|m| f64::from_le_bytes(*m));
    let (mut volumes, mut valeurs, mut ecarts) = (0, 0_usize, 0_usize);
    while let Some(genre) = mots.next() {
        let mut lire = || mots.next().ok_or("fichier tronqué");
        let mut lignes: Vec<Section> = Vec::new();
        for _ in 0..lire()? as usize {
            let mut l = [0.; 6];
            for v in &mut l {
                *v = lire()?;
            }
            lignes.push(l);
        }
        let mut options = Options {
            cotes: lire()? as usize,
            pas: lire()? as usize,
            ferme: lire()? != 0.,
            bouts: lire()? != 0.,
            node,
            ..Options::default()
        };
        let present = |v: f64| (!v.is_nan()).then_some(v);
        options.vif = present(lire()?);
        let ouverture = [lire()?, lire()?, lire()?];
        options.ouverture = present(ouverture[0]).map(|_| ouverture);
        options.interieur = lire()? as u8;
        let rendu = if genre == 0. {
            carene(&lignes, options)
        } else {
            let points: Vec<V> = lignes.iter().map(|l| [l[0], l[1], l[2]]).collect();
            let rayons: Vec<f64> = lignes.iter().map(|l| l[3]).collect();
            tube(&points, &rayons, options)
        };
        let n = lire()? as usize;
        if n != rendu.len() {
            println!(
                "volume {volumes} : {n} triangles attendus, {} rendus",
                rendu.len()
            );
            ecarts += 1;
        }
        let mut rendu = rendu.iter().flatten().flatten();
        for _ in 0..18 * n {
            let attendu = lire()?;
            valeurs += 1;
            ecarts += usize::from(
                rendu
                    .next()
                    .is_none_or(|v| v.to_bits() != attendu.to_bits()),
            );
        }
        volumes += 1;
    }
    println!("{volumes} volumes, {valeurs} valeurs, {ecarts} écarts");
    if ecarts > 0 {
        return Err("carènes différentes de Node".into());
    }
    Ok(())
}
