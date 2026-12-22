//! Compare positions, normales, couleurs, matériaux et articulations, après
//! développement de tous les indices de la version Direct3D.
use bitume::nez::{deformer, profil};
use std::{env, fs, path::Path};
fn lire(f: &Path) -> Vec<[f32; 12]> {
    fs::read(f)
        .unwrap()
        .chunks_exact(48)
        .map(|p| {
            std::array::from_fn(|i| f32::from_le_bytes(p[4 * i..4 * i + 4].try_into().unwrap()))
        })
        .collect()
}
fn main() {
    let racine = env::args().nth(1).unwrap();
    let d = Path::new(&racine);
    let mac = lire(Path::new(&env::args().nth(2).unwrap()));
    let win = lire(&d.join("points"));
    let indices: Vec<_> = fs::read(d.join("indices"))
        .unwrap()
        .chunks_exact(4)
        .map(|v| u32::from_le_bytes(v.try_into().unwrap()))
        .collect();
    let choix = fs::read(d.join("profils")).unwrap();
    for (i, p) in choix.iter().enumerate() {
        assert_eq!(
            profil((i / 201) as f64 / 100., ((i % 201) as f64 - 100.) / 100.),
            u32::from(*p)
        );
    }
    println!("{} choix de profil comparés", choix.len());
    for id in 1..=4 {
        let mut a = mac.clone();
        let mut b = win.clone();
        assert!(deformer(&mut a, None, id) && deformer(&mut b, Some(&indices), id));
        let reference = lire(&d.join(format!("profil{id}")));
        let mut changes = 0;
        for (i, v) in a.iter().enumerate() {
            assert_eq!(
                v.map(f32::to_bits),
                reference[i].map(f32::to_bits),
                "témoin {i}"
            );
            assert_eq!(
                v.map(f32::to_bits),
                b[indices[i] as usize].map(f32::to_bits),
                "sommet {i}"
            );
            changes += usize::from(v != &mac[i]);
        }
        assert!(changes > 0);
        println!(
            "Profil {id}, {} sommets dont {changes} modifiés, aucun écart de données entre témoin, Metal et Direct3D",
            a.len()
        );
    }
}
