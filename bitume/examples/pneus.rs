use bitume::pneus::*;
fn lire(v: &mut Vec<f64>, e: &EtatPneus) {
    v.extend([
        e.version_pneus as f64,
        TYPES
            .iter()
            .position(|&s| s == type_vers_str(e.pneus))
            .unwrap() as f64,
        e.service_pneus as f64,
    ]);
    for r in e.etat_pneus {
        v.extend([
            r.usure,
            r.salete,
            r.grainage,
            r.distance,
            r.sollicitation,
            r.graine as f64,
        ]);
    }
}
fn main() {
    let fichier = std::fs::read(std::env::args_os().nth(1).expect("référence .f64")).unwrap();
    let mut v = vec![];
    for r in ROUES.into_iter().chain(ROUES_VUES) {
        v.extend([
            r.indice as f64,
            u8::from(r.avant) as f64,
            r.cote as f64,
            r.x,
            r.z,
            r.r,
            r.l,
        ]);
    }
    for t in TYPES {
        let p = type_depuis_str(t).unwrap();
        let c = p.catalogue();
        let (neige, perte, _) = p.conditions();
        v.extend(c.cercle);
        v.extend([
            c.rainures as f64,
            c.adherence.sec,
            c.adherence.variation_eau,
            neige,
            perte.sec,
            perte.eau,
            perte.neige,
        ]);
    }
    let textes = [
        "0",
        "été",
        "🚥:é",
        "漢字",
        "a:b:9",
        "e\u{301}",
        "",
        "pluie❄️",
    ];
    let types = ["slicks", "inter", "pluie", "neige", "inconnu"];
    let mut services = 0;
    for i in 0..4096 {
        let id = Identite {
            seance: textes[i % 8],
            voiture: textes[(i >> 3) % 8],
        };
        let t = types[i % 5];
        lire(
            &mut v,
            &etat_neuf(type_depuis_str(t).unwrap_or_default(), &id, 0),
        );
        let service = [-1., 0., 1.75, i as f64, 4294967294., 4294967295., f64::NAN][i % 7];
        let roues: Vec<_> = (0..i % 5)
            .map(|k| {
                [
                    k as f64 / 2.,
                    i as f64 / 8192.,
                    -(k as f64),
                    i as f64 * 1e6,
                    f64::INFINITY,
                    [i as f64, f64::NAN, -1., 42.1][k],
                ]
            })
            .collect();
        let mut e = EtatPneus::normaliser(t, &id, service, &roues);
        lire(&mut v, &e);
        let rev = e.service_pneus.checked_add(u32::from(i % 11 == 0));
        if i % 13 == 0 {
            e.etat_pneus[2].distance = -1.;
        }
        for j in 0..2 {
            let bon = rev.is_some_and(|attendu| e.remplacer(types[(i + 2) % 5], &id, attendu));
            if j == 0 {
                services += u32::from(bon)
            } else {
                assert!(!bon)
            }
            v.push(u8::from(bon) as f64);
        }
        lire(&mut v, &e);
    }
    assert_eq!(v.len() * 8, fichier.len());
    for (i, (a, b)) in v.iter().zip(fichier.chunks_exact(8)).enumerate() {
        let b = f64::from_le_bytes(b.try_into().unwrap());
        assert_eq!(a.to_bits(), b.to_bits(), "valeur {i}, Rust {a}, JS {b}");
    }
    println!(
        "BITUME 4096 états, {services} remplacements, {} valeurs, 0 différences binaires",
        v.len()
    );
}
