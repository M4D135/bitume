use bitume::soleil::*;
fn main() {
    let fichier = std::fs::read(std::env::args_os().nth(1).unwrap()).unwrap();
    let mut valeurs = fichier.chunks_exact(8);
    let mut ecarts = [0u32; 20];
    let mut simple = 0;
    for theme in 0..16 {
        for saison in 0..5 {
            for k in 0..4 {
                let circuit = match k {
                    2 => Circuit::Marseille,
                    3 => Circuit::Pacifique(-1.785),
                    _ => Circuit::Autre,
                };
                let ou = Lieu::nouveau(theme, circuit, if k == 0 { [0.; 2] } else { [0.41, -0.5] });
                let c = ou.course(saison);
                let mut lire = |i: usize, v: f64| {
                    let x = f64::from_le_bytes(valeurs.next().unwrap().try_into().unwrap());
                    if x.to_bits() != v.to_bits() {
                        if ecarts[i] == 0 {
                            println!("champ {i}, {theme}/{saison}/{k}, {x} contre {v}");
                        }
                        ecarts[i] += 1;
                    }
                    if x as f32 != v as f32 {
                        simple += 1;
                    }
                };
                for (i, v) in [ou.latitude, ou.nord, c.decl, c.fin, c.jour, c.soir]
                    .into_iter()
                    .chain(c.direction(c.jour))
                    .chain(c.direction(c.soir))
                    .enumerate()
                {
                    lire(i, v);
                }
                for n in -64..=64 {
                    let u = n as f64 / 50.;
                    for (i, v) in ciel(ou.latitude, c.decl, u * 98.)
                        .into_iter()
                        .chain(c.trajet(u))
                        .chain(c.reel(u))
                        .enumerate()
                    {
                        lire(i + 12, v);
                    }
                }
            }
        }
    }
    assert!(valeurs.next().is_none());
    println!(
        "BITUME soleil, {} valeurs, écarts par champ {ecarts:?}, {simple} écarts f32",
        fichier.len() / 8
    );
    assert_eq!(ecarts, [0; 20]);
}
