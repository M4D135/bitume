use super::*;

/// Contrôles de `verifications/circuit.test.mjs` sur les trois graines d'origine.
#[test]
fn circuits_generes_valides() {
    for (graine, theme, vise) in [
        (11, "foret", 4200.),
        (29, "cote", 3600.),
        (47, "montagne", 5200.),
    ] {
        for maths in [Maths::V8, Maths::Systeme] {
            let options = Options {
                theme: Some(theme),
                longueur: Some(vise),
                ..Default::default()
            };
            let c = creer(graine, &options, maths).unwrap();
            assert_eq!(c.valider(), Vec::<String>::new());
            assert_eq!(c.longueur % 2., 0.);
            assert!((c.longueur - vise).abs() <= vise * 0.08);
            assert!(c.ligne.iter().all(|d| d.abs() <= c.largeur / 2. - 1.4));
            assert!(c.vitesse.iter().all(|&v| v > 15. && v <= VMAX));
            let e = c.echantillon(100.);
            assert_eq!([e.x, e.z, e.cap], [c.x[50], c.z[50], c.cap[50]]);
            let p = c.point(100., 0., 0.);
            assert_eq!([p[0], p[2]], [c.x[50], c.z[50]]);
            for s in (-60..=40).map(|i| f64::from(i) * 2.) {
                assert!(c.echantillon(s).courbure.abs() < 1. / 900.);
            }
            let Repere { t, r, n } = c.repere(100.);
            let scalaire = |a: [f64; 3], b: [f64; 3]| a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
            for v in [t, r, n] {
                assert!((scalaire(v, v) - 1.).abs() < 1e-6);
            }
            assert!(scalaire(t, r).abs() + scalaire(t, n).abs() + scalaire(r, n).abs() < 1e-6);
            assert_eq!(c.ecart(c.longueur - 10., 10.), 20.);
        }
    }
}
#[test]
fn catalogue_complet() {
    for def in &CATALOGUE {
        let c = fabriquer(def, Maths::HOTE).unwrap();
        assert_eq!(
            c.sauts.len(),
            def.sauts.map_or(0, |s| s.nombre),
            "{}",
            def.id
        );
        assert!(c.stands.is_some_and(|v| v.d_box.is_finite()), "{}", def.id);
        assert!(
            c.relief_adouci.is_some_and(|a| a.residu < 1e-6),
            "{}",
            def.id
        );
    }
}
#[test]
fn identites_refusees() {
    let partition = |p| Options {
        partition: Some(p),
        ..Default::default()
    };
    for (graine, p) in [(1, "ovale-des-forges"), (1, "route-des-cimes"), (1, "?")] {
        assert!(creer(graine, &partition(p), Maths::HOTE).is_err());
    }
    let def = Definition {
        troncons: CATALOGUE[2].troncons,
        ..CATALOGUE[0].clone()
    };
    assert!(creer_raccord(&def, Maths::HOTE).is_err());
}
#[test]
fn boucle_courte_sans_panique() {
    let points = |n: usize| -> Vec<PointTrace> {
        (0..=n)
            .map(|i| {
                let a = (i % n) as f64 / n as f64 * std::f64::consts::TAU;
                PointTrace::plat(3. * a.cos(), 3. * a.sin(), 1., 1.)
            })
            .collect()
    };
    let source = Source {
        points: points(8),
        ..Default::default()
    };
    let mut c = creer_depuis_trace(source, Maths::HOTE).unwrap();
    c.preparer_parcours();
    c.adoucir_catalogue();
    c.poser_sauts(&ReglagesSaut::JEU);
    assert!(c.sauts.is_empty());
}
#[test]
fn valeurs_limites_sans_panique() {
    let vise = |l| Options {
        longueur: Some(l),
        ..Default::default()
    };
    for maths in [Maths::V8, Maths::Systeme] {
        assert!(creer(1, &vise(f64::INFINITY), maths).is_err());
        assert!(creer(1, &vise(f64::NAN), maths).is_ok_and(|c| c.longueur > 4000.));
    }
    let mut c = creer(271, &vise(5000.), Maths::HOTE).unwrap();
    c.pente = Colonne::default();
    c.adoucir_catalogue();
    assert!(c.relief_adouci.is_some_and(|a| a.touches > 0) && c.pente.is_empty());
}

/// Les stations embarquées viennent de Node. Leurs limites ont en plus été resserrées par les bords dangereux.
#[test]
fn stations_embarquees() {
    for (def, piste) in CATALOGUE.iter().zip(&crate::CIRCUITS) {
        let c = fabriquer(def, Maths::V8).unwrap();
        assert_eq!(
            (def.id, c.pas, c.n),
            (piste.id, piste.pas, piste.nombre_stations())
        );
        let colonnes = [
            &c.x,
            &c.y,
            &c.z,
            &c.cap,
            &c.courbure,
            &c.pente,
            &c.devers,
            &c.ligne,
            &c.vitesse,
        ];
        for i in 0..c.n {
            let station = piste.station(i);
            for (k, colonne) in colonnes.iter().enumerate() {
                let bits = (station[k].to_bits(), colonne[i].to_bits());
                assert_eq!(bits.0, bits.1, "{} colonne {k}, station {i}", def.id);
            }
            assert!(station[9] <= c.limite_g[i] && station[10] <= c.limite_d[i]);
            assert_eq!(station[11], f64::from(c.vibreur[i]));
        }
    }
}
#[test]
fn circuits_dessines_valides() {
    for maths in [Maths::V8, Maths::Systeme] {
        for c in [
            creer_cimes(false, maths).unwrap(),
            creer_marseille(313, maths),
        ] {
            assert_eq!(c.valider(), Vec::<String>::new(), "{}", c.id);
        }
    }
}
