use bitume::{
    conduite::Pneus,
    pneus::RoueEtat,
    usure::{self, Contact, Lecture, Mouvement, Sol},
};
fn main() {
    let fichier = std::fs::read(std::env::args_os().nth(1).expect("référence .f64")).unwrap();
    assert_eq!(fichier.len(), 16384 * 79 * 8);
    let mut ecarts = 0usize;
    let mut ecart_max = 0.0_f64;
    for ligne in fichier.chunks_exact(79 * 8) {
        let v: [f64; 79] = std::array::from_fn(|i| {
            f64::from_le_bytes(ligne[i * 8..i * 8 + 8].try_into().unwrap())
        });
        let p = Mouvement {
            dt: v[0],
            distance: v[1],
            eau: v[2],
            neige: v[3],
            vitesse: v[4],
            patinage: v[5],
            exclu: v[6] != 0.,
            sol: match v[7] as u8 {
                1 => Sol::Vibreur,
                2 => Sol::Herbe,
                3 => Sol::Neige,
                _ => Sol::Piste,
            },
            pneus: match v[8] as u8 {
                1 => Pneus::Inter,
                2 => Pneus::Pluie,
                3 => Pneus::Neige,
                _ => Pneus::Slicks,
            },
            lecture: match v[9] as u8 {
                1 => Lecture::Fraiche,
                2 => Lecture::Recul,
                _ => Lecture::Perimee,
            },
        };
        let contacts = std::array::from_fn(|i| {
            let j = 10 + 11 * i;
            Contact {
                present: v[j] != 0.,
                contact: v[j + 1] != 0.,
                perdue: v[j + 2] != 0.,
                charge: v[j + 3],
                glisse: v[j + 4],
            }
        });
        let mut roues = std::array::from_fn(|i| {
            let j = 15 + 11 * i;
            RoueEtat {
                usure: v[j],
                salete: v[j + 1],
                grainage: v[j + 2],
                distance: v[j + 3],
                sollicitation: v[j + 4],
                graine: v[j + 5] as u32,
            }
        });
        let compte = usure::pas(&p, &contacts, &mut roues);
        assert_eq!(compte as f64, v[54]);
        for (i, r) in roues.iter().enumerate() {
            let j = 55 + 6 * i;
            for (k, a) in [
                r.usure,
                r.salete,
                r.grainage,
                r.distance,
                r.sollicitation,
                r.graine as f64,
            ]
            .into_iter()
            .enumerate()
            {
                let b = v[j + k];
                if a.to_bits() != b.to_bits() {
                    assert!(a.is_finite() && b.is_finite());
                    ecarts += 1;
                    ecart_max = ecart_max.max((a - b).abs());
                }
            }
        }
    }
    println!("BITUME usure, 409600 sorties, {ecarts} écarts, maximum {ecart_max:e}");
    assert_eq!(ecarts, 0);
}
