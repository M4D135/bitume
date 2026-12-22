//! Les deux anneaux dessinés par formule : l'Autodrome des Alizés et le Grand Huit.
use super::maths::{Maths, PI, angle, lisse, max, min};
use super::trace::{PointTrace, Source, creer_depuis_trace, limites};
use super::{Colonne, Croisement, Erreur, LIMITE, Options, PAS, Parcours, Stands, Zone, erreur};

/// Ovale à quatre virages relevés à 40°.
pub(super) fn ovale(graine: u32, options: &Options, m: Maths) -> Result<Parcours, Erreur> {
    if graine != 347 {
        return erreur("BITUME : identité de l’ovale caribéen invalide");
    }
    const DROITE: f64 = 400.;
    const COURTE: f64 = 120.;
    const VIRAGE: f64 = 140.;
    const RACCORD: f64 = 24.;
    const RACCORD_DEVERS: f64 = 64.;
    const AVANT_LIGNE: f64 = 112.;
    const DEMI_TOUR: f64 = DROITE + COURTE + 2. * VIRAGE;
    const LONGUEUR: f64 = 2. * DEMI_TOUR;
    const N: usize = (LONGUEUR / PAS) as usize;
    const PREMIER: f64 = DROITE - AVANT_LIGNE;
    const SECOND: f64 = PREMIER + VIRAGE + COURTE;
    const DEBUTS: [f64; 4] = [PREMIER, SECOND, PREMIER + DEMI_TOUR, SECOND + DEMI_TOUR];
    let angle_droit = PI / 2.;
    let courbure_max = angle_droit / (VIRAGE - RACCORD);
    // Intégrale de la courbure d'un virage : montée sur 24 m, arc, sortie symétrique. Elle vaut π/2 au bout.
    let rotation = |u: f64| {
        if u >= VIRAGE {
            return angle_droit;
        }
        let l = min(u, VIRAGE - u);
        let t = l / RACCORD;
        let r = courbure_max
            * if l < RACCORD {
                RACCORD * t * t * t * (1. - 0.5 * t)
            } else {
                l - RACCORD / 2.
            };
        if u > VIRAGE / 2. { angle_droit - r } else { r }
    };
    let direction = |s: f64| {
        (DEBUTS.iter())
            .take_while(|&&debut| s > debut)
            .fold(0., |a, debut| a - rotation(s - debut))
    };
    let (mut x, mut z) = (vec![0.; N], vec![0.; N]);
    let (mut cap, mut courbure, mut devers) = (vec![0.; N], vec![0.; N], vec![0.; N]);
    let mut vibreur = vec![0; N];
    let plein = 40. * PI / 180.;
    for i in 0..N {
        let s = i as f64 * PAS;
        cap[i] = angle(direction(s));
        if i + 1 < N {
            let milieu = direction(s + PAS / 2.);
            x[i + 1] = x[i] + PAS * m.cos(milieu);
            z[i + 1] = z[i] + PAS * m.sin(milieu);
        }
        let bord = |debut: &f64| min(s - debut, VIRAGE - (s - debut));
        if let Some(bord) = DEBUTS.iter().map(bord).find(|&b| b > -48.) {
            // La rampe du dévers s'étire de 48 m avant le virage à 64 m après son entrée.
            let t = max(0., min(1., (bord + 48.) / (RACCORD_DEVERS + 48.)));
            devers[i] = -40. * PI / 180. * t * t * t * (10. + t * (-15. + 6. * t));
            courbure[i] = -courbure_max * lisse(0., RACCORD, bord);
            if bord > 0. {
                vibreur[i] = 1;
            }
        }
    }
    const LARGEUR: f64 = 16.;
    let (limite_g, mut limite_d) = limites(&courbure, LARGEUR);
    // Le mur extérieur épouse le haut de l'anneau relevé.
    for (i, d) in devers.iter().enumerate() {
        let part = min(1., f64::abs(*d) / plein);
        if part > 0. {
            let mur = LARGEUR / 2. + 3.;
            let v = min(limite_d[i], mur + (LIMITE - mur) * (1. - part));
            limite_d.ecrire(i, v);
        }
    }
    // La grille tient derrière le départ ; le garage occupe l'autre grande droite.
    let droite_stands = SECOND + VIRAGE;
    let garage0 = droite_stands + 174.;
    let garage1 = droite_stands + 226.;
    let stands = Stands {
        detachee: true,
        retrait: 55.,
        raccord: 124.,
        ..Stands::neufs(
            -1.,
            droite_stands + 12.,
            droite_stands + DROITE - 12.,
            [garage0, garage1],
        )
    };
    let texte =
        |t: Option<&str>, defaut: &str| t.filter(|t| !t.is_empty()).unwrap_or(defaut).to_owned();
    let mut c = Parcours {
        id: "ovale-des-forges".into(),
        partition: "ovale-des-forges",
        graine: Some(graine),
        nom: texte(options.nom, "Autodrome des Alizés"),
        theme: texte(options.theme, "ovale"),
        longueur: LONGUEUR,
        pas: PAS,
        n: N,
        x: x.into(),
        y: Colonne::double(N),
        z: z.into(),
        cap: cap.into(),
        courbure: courbure.into(),
        pente: Colonne::double(N),
        devers: devers.into(),
        vibreur,
        largeur: LARGEUR,
        limite: LIMITE,
        limite_g,
        limite_d,
        ligne_droite: Some(Zone {
            debut: -AVANT_LIGNE,
            fin: PREMIER,
        }),
        secteurs: Some([LONGUEUR / 3., 2. * LONGUEUR / 3.]),
        stands: Some(stands),
        essais: 1,
        ..Parcours::vide(m)
    };
    c.preparer_parcours();
    // La trajectoire reste dans le couloir central bas : le haut de la rampe déleste les roues.
    for i in 0..N {
        let d = max(-2.8, min(2.8, c.ligne[i] * 0.42));
        c.ligne.ecrire(i, d);
    }
    let d_box = c.stands.map_or(f64::NAN, |v| v.d_box);
    for i in 0..N {
        let s = i as f64 * PAS;
        let marge = min(s - (garage0 - 10.), garage1 + 10. - s);
        let fond = LIMITE + (d_box.abs() + 13.5 - LIMITE) * lisse(-24., 0., marge);
        let v = max(c.limite_g[i], fond);
        c.limite_g.ecrire(i, v);
    }
    Ok(c)
}

/// Lemniscate qui repasse au même point à un demi-tour d'écart, avec un tremplin au croisement.
pub(super) fn grand_huit(graine: u32, options: &Options, m: Maths) -> Result<Parcours, Erreur> {
    const N: usize = 1024;
    let mut points: Vec<PointTrace> = (0..N)
        .map(|i| {
            let t = (i as f64 / N as f64 - 1. / 8.) * 2. * PI;
            PointTrace {
                limite_g: 17.,
                limite_d: 17.,
                ..PointTrace::plat(245. * m.sin(t), 129. * m.sin(2. * t), 5.5, 5.5)
            }
        })
        .collect();
    points.push(points[0]);
    let source = |points: &[PointTrace], nom: Option<&str>| Source {
        points: points.to_vec(),
        nom: nom.map(str::to_owned),
        ..Default::default()
    };
    let abscisses = creer_depuis_trace(source(&points, None), m)?.abscisses_source;
    let (haut, bas) = (abscisses[N / 8], abscisses[5 * N / 8]);
    for (p, s) in points[..N].iter_mut().zip(&abscisses) {
        let d = s - haut;
        // Lèvre 10 m avant le croisement, à quatre mètres de haut.
        if d > -60. && d <= -10. {
            p.y = 4. * m.puissance_4((d + 60.) / 50.);
        }
        if d > -10. && d < 10. {
            p.y = 4. - 0.05 * (d + 10.);
        }
        if (10. ..60.).contains(&d) {
            let u = (60. - d) / 50.;
            p.y = 3. * (u * u);
        }
    }
    let nom = options.nom.filter(|t| !t.is_empty());
    let mut c = creer_depuis_trace(source(&points, nom.or(Some("Le Grand Huit"))), m)?;
    c.id = "grand-huit".into();
    c.partition = "grand-huit";
    c.graine = Some(graine);
    c.theme = "foret".into();
    c.largeur = 11.;
    c.limite = 17.;
    c.secteurs = Some([c.longueur / 3., 2. * c.longueur / 3.]);
    c.ligne_droite = Some(Zone {
        debut: -70.,
        fin: 75.,
    });
    c.stands = Some(Stands::neufs(1., 20., 150., [73., 99.]));
    c.croisement = Some(Croisement {
        haut,
        bas,
        envol: haut - 10.,
        reception: haut + 10.,
    });
    c.vibreur = (c.courbure.iter())
        .map(|&k| match k.abs() > 0.012 {
            true if k > 0. => 2,
            true => 1,
            false => 0,
        })
        .collect();
    c.preparer_parcours();
    Ok(c)
}
