use bitume::{CIRCUITS, conduite::*};
#[test]
fn trajectoires_p65() {
    let mut rows = include_str!("p65.txt").lines();
    for (id, c) in CIRCUITS.iter().enumerate() {
        let mut piste = Piste::default();
        let mut e = Etat::new(0., 0.);
        for i in 0..720 {
            let cmd = Commande {
                gaz: if i < 510 { 1. } else { 0. },
                frein: if i > 540 { 0.65 } else { 0. },
                volant: if i < 180 {
                    0.
                } else {
                    (i as f64 / 50.).sin() * 0.07
                },
                ..Default::default()
            };
            piste.pas(&mut e, cmd, c);
            if i % 30 == 29 {
                let actual = [
                    id as f64,
                    i as f64,
                    e.s,
                    e.d,
                    e.v,
                    e.psi,
                    e.beta,
                    e.omega,
                    e.regime,
                    e.rapport as f64,
                    e.volant,
                    e.braquage,
                    e.cap_av,
                    e.cap_ar,
                    e.roues[0],
                    e.roues[1],
                    e.roues[2],
                    e.roues[3],
                ];
                let expected: Vec<f64> = rows
                    .next()
                    .unwrap()
                    .split_whitespace()
                    .map(|s| s.parse().unwrap())
                    .collect();
                assert_eq!(expected.len(), actual.len());
                for (k, v) in actual.iter().enumerate() {
                    assert!(
                        (v - expected[k]).abs() < 1e-6,
                        "piste {id}, pas {i}, valeur {k} : {v} / {}",
                        expected[k]
                    )
                }
            }
        }
    }
    assert_eq!(rows.next(), None);
}
