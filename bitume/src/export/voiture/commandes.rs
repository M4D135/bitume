//! Volant, levier, gants et bras du pilote vus de l’extérieur, au repos.
use super::{
    mecanique::selon_axe,
    modele::{ABAISSE_ROBE, ACIER, ALCANTARA, Joueur, MAT, NOIR, PLASTIQUE, TISSU},
    pilote::{OS_AVANT_BRAS, OS_BRAS},
    siege::PIED_LEVIER,
};
use crate::export::outils::*;

/// Échelle du dessin de l’habitacle.
const K: f64 = 0.9;
const VOLANT_MONDE: V = [1.10, 0.655, 0.];
const VOLANT: V = [0.88, -0.244, 0.];
const RAYON: f64 = 0.14;
const PLANCHE_MONDE: V = [1.25, 0.68, 0.];
const PENTE_PLANCHE: f64 = 0.22;
const INCLINAISON: f64 = 0.12;
const LEVIER: V = [0.818, -0.27, 0.262];
const LEVIER_MONDE: V = [1.03, 0.46, 0.165];
const RECUL_ROBE: f64 = VOLANT_MONDE[0] - 0.745;
/// Pivot du deltoïde dans la coque courte.
const EPAULE: V = [0.442, 0.649, 0.235 * 0.80 - 0.018];
const ARGENT: V = [0.76, 0.77, 0.79];
const OR: V = [0.94, 0.74, 0.09];

fn origine() -> V {
    [0, 1, 2].map(|i| VOLANT_MONDE[i] - K * VOLANT[i])
}
fn vers_voiture(p: V) -> V {
    let o = origine();
    [0, 1, 2].map(|i| o[i] + K * p[i])
}
/// Point `c` du repère `m` posé en `a`.
fn point(a: V, m: &[V; 3], c: V) -> V {
    plus(
        plus(plus(a, fois(m[0], c[0])), fois(m[1], c[1])),
        fois(m[2], c[2]),
    )
}
fn borne(x: f64) -> f64 {
    max(0., min(1., x))
}

/// Gant fermé : positions entières au dixième de millimètre, triangles et corrections de la prise.
fn gant(droite: bool) -> Result<Forme, String> {
    const DONNEES: &[u8] = include_bytes!("gant.bin");
    let tete = |i: usize| {
        let o = DONNEES.get(4 * i..4 * i + 4)?;
        Some(u32::from_le_bytes([o[0], o[1], o[2], o[3]]) as usize)
    };
    let (Some(n), Some(indices), Some(corrections)) = (tete(0), tete(1), tete(2)) else {
        return Err("Gant illisible".into());
    };
    let mots = DONNEES[12..].as_chunks::<2>().0;
    if mots.len() != 3 * n + indices + 4 * corrections {
        return Err("Gant tronqué".into());
    }
    let (p, reste) = mots.split_at(3 * n);
    let (ids, corrections) = reste.split_at(indices);
    let entier = |o: &[u8; 2]| f64::from(i16::from_le_bytes(*o));
    let cote = if droite { 1. } else { -1. };
    let mut points: Vec<V> = p
        .as_chunks::<3>()
        .0
        .iter()
        .map(|q| [0, 1, 2].map(|k| entier(&q[k]) * 0.0001 * if k == 2 { cote } else { 1. }))
        .collect();
    for c in corrections.as_chunks::<4>().0 {
        let q = &mut points[usize::from(u16::from_le_bytes(c[0]))];
        q[0] += entier(&c[1]) * 0.00001;
        q[1] += entier(&c[2]) * 0.00001;
        q[2] += cote * entier(&c[3]) * 0.00001;
    }
    let (mut lo, mut hi) = ([1.; 3], [-1.; 3]);
    for q in &points {
        for k in 0..3 {
            lo[k] = min(lo[k], q[k]);
            hi[k] = max(hi[k], q[k]);
        }
    }
    let faces: Vec<[usize; 3]> = ids
        .as_chunks::<3>()
        .0
        .iter()
        .map(|t| t.map(|o| usize::from(u16::from_le_bytes(o))))
        .collect();
    let mut normales = vec![[0.; 3]; n];
    for t in &faces {
        let [a, b, c] = t.map(|i| points[i]);
        let f = croix(sous(b, a), sous(c, a)).map(|v| cote * v);
        for &i in t {
            normales[i] = plus(normales[i], f);
        }
    }
    let taille = sous(hi, lo);
    let centre = fois(plus(hi, lo), 0.5);
    let unite = |q: V| [0, 1, 2].map(|k| (q[k] - centre[k]) / taille[k]);
    let axe = |q: V| norme([0, 1, 2].map(|k| q[k] * taille[k]));
    let triangles = faces.iter().map(|&[a, b, c]| {
        let t = if droite { [a, b, c] } else { [a, c, b] };
        let p = t.map(|i| unite(points[i]));
        let normale = croix(sous(p[1], p[0]), sous(p[2], p[0]));
        let face = norme(normale);
        let metrique = [0, 1, 2].map(|k| normale[k] / (taille[k] * taille[k]));
        let n = t.map(|i| {
            let n = axe(normales[i]);
            if scal(n, metrique) > 0. { n } else { face }
        });
        [p[0], p[1], p[2], n[0], n[1], n[2]]
    });
    Ok(Forme {
        centre,
        taille,
        triangles: triangles.collect(),
    })
}
/// Coude sur le cercle des deux os, guidé vers le bas et l’extérieur.
fn coude(poignet: V, droite: bool) -> [V; 2] {
    let cote = if droite { 1. } else { -1. };
    let epaule = [EPAULE[0], EPAULE[1], cote * EPAULE[2]];
    let d = sous(poignet, epaule);
    let distance = max(1e-9, (d[0] * d[0] + d[1] * d[1] + d[2] * d[2]).sqrt());
    let [ux, uy, uz] = d.map(|v| v / distance);
    let avance =
        (OS_BRAS * OS_BRAS - OS_AVANT_BRAS * OS_AVANT_BRAS + distance * distance) / (2. * distance);
    let passage = if droite {
        borne((LEVIER_MONDE[0] + 0.09 - poignet[0]) / 0.08)
            * borne((LEVIER_MONDE[1] + 0.18 - poignet[1]) / 0.10)
    } else {
        0.
    };
    let levee = borne((poignet[1] - 0.710) / 0.070);
    let bas = borne((0.670 - poignet[1]) / 0.125);
    let centre = borne((0.177 - cote * poignet[2]) / 0.027);
    let haut = borne((poignet[1] - 0.762) / 0.041);
    let retrait = borne((0.690 - poignet[0]) / 0.05);
    let ouverture_haute =
        0.058 + 0.026 * haut * centre - (0.066 - 0.030 * centre * (1. - haut)) * retrait;
    let ouverture_basse = 0.037 + 0.028 * borne((0.080 - cote * poignet[2]) / 0.046);
    let z = cote
        * (0.170 - 0.010 * passage
            + ouverture_basse * bas * bas * (3. - 2. * bas)
            + ouverture_haute * levee * levee * (3. - 2. * levee));
    let cercle = max(0., OS_BRAS * OS_BRAS - avance * avance).sqrt();
    let projection = max(0., 1. - uz * uz).sqrt();
    // Approche douce de l’extrême latéral.
    let vise = (z - epaule[2] - uz * avance) / (cercle * projection);
    let exces = max(0., vise.abs() - 0.85);
    let c = if vise.abs() <= 0.85 {
        vise
    } else {
        signe(vise) * (0.85 + 0.10 * exces / (0.10 + exces))
    };
    let s = max(0., 1. - c * c).sqrt();
    let sens = if ux >= 0. { 1. } else { -1. };
    let b = [
        (-ux * uz * c + uy * s * sens) / projection,
        (-uy * uz * c - ux * s * sens) / projection,
        projection * c,
    ];
    let rayon = cercle / (b[0] * b[0] + b[1] * b[1] + b[2] * b[2]).sqrt();
    let u = [ux, uy, uz];
    let place = [0, 1, 2].map(|k| epaule[k] + u[k] * avance + b[k] * rayon);
    [epaule, place]
}

/// Pièces posées depuis le dessin de l’habitacle.
struct Pose {
    m: [V; 3],
    pieces: Vec<Piece>,
}
impl Pose {
    /// `o` : place en mètres dans la voiture ; la colonne recule avec la coque courte.
    fn poser(&mut self, forme: &str, o: V, s: V, mat: f64, couleur: V, repere: Option<[V; 3]>) {
        let r = match repere {
            Some(m) => angles(&produit(&self.m, &m)),
            None => angles(&self.m),
        };
        self.pieces.push(Piece {
            forme: forme.into(),
            p: mul(&self.m, o).map(|v| 0. + v),
            s,
            r,
            mat,
            couleur,
            alpha: None,
            groupe: String::new(),
        });
    }
}
fn reculer([x, y, z]: V) -> V {
    [x - RECUL_ROBE, y - ABAISSE_ROBE, z]
}

/// Commandes et bras, dans l’ordre du jeu ; enregistre les deux gants.
pub(super) fn poser(formes: &mut Formes, j: &Joueur, m: [V; 3]) -> Result<Vec<Piece>, String> {
    for (nom, droite) in [("g", false), ("d", true)] {
        formes
            .0
            .insert(format!("bitume-main-gant-{nom}"), gant(droite)?);
    }
    let forme = |nom: &str| {
        let f = formes.0.get(&format!("bitume-{nom}"));
        f.ok_or_else(|| format!("Forme absente {nom}"))
    };
    let taille = |s: V| s.map(|v| v * K);
    // Volant : WU vers le haut de la jante, WN vers le pilote. Planche : PU et PN de même.
    let wn = [-cos(INCLINAISON), sin(INCLINAISON), 0.];
    let wu = [sin(INCLINAISON), cos(INCLINAISON), 0.];
    let wr = [0., 0., 1.];
    let pn = [-cos(PENTE_PLANCHE), sin(PENTE_PLANCHE), 0.];
    let pu = [sin(PENTE_PLANCHE), cos(PENTE_PLANCHE), 0.];
    let (cp, sp) = (cos(0.), sin(0.));
    let u = [0, 1, 2].map(|k| wu[k] * cp + wr[k] * sp);
    let rd = [0, 1, 2].map(|k| -wu[k] * sp + wr[k] * cp);
    let jante = [u, wn, croix(u, wn)];
    let mut b = Pose {
        m,
        pieces: Vec::new(),
    };
    let colonne = |p: V| reculer(vers_voiture(p));

    let f = forme("jante")?;
    let o = colonne(point(VOLANT, &jante, f.centre));
    b.poser(
        "bitume-jante",
        o,
        taille(f.taille),
        ALCANTARA,
        [0.045, 0.045, 0.05],
        Some(jante),
    );
    let f = forme("branches")?;
    let o = colonne(point(plus(VOLANT, fois(wn, -0.004)), &jante, f.centre));
    b.poser(
        "bitume-branches",
        o,
        taille(f.taille),
        0.,
        [0.025, 0.025, 0.028],
        Some(jante),
    );
    let f = forme("moyeu-capitonne")?;
    let o = colonne(plus(VOLANT, fois(wn, f.centre[1])));
    b.poser(
        "bitume-moyeu-capitonne",
        o,
        taille(f.taille),
        ALCANTARA,
        NOIR,
        Some(jante),
    );
    let face = f.centre[1] + f.taille[1] / 2.;
    let o = colonne(plus(VOLANT, fois(wn, face + 0.0015)));
    b.poser(
        "bevel",
        o,
        taille([0.022, 0.005, 0.017]),
        ALCANTARA,
        OR,
        Some(jante),
    );
    for (cote, couleur) in [(-1., [0.86, 0.11, 0.09]), (1., OR)] {
        let o = [0, 1, 2].map(|k| VOLANT[k] + cote * (rd[k] * 0.072) + wn[k] * 0.012);
        let s = taille([0.010, 0.008, 0.010]);
        b.poser("cylinder", colonne(o), s, ALCANTARA, couleur, Some(jante));
    }

    // Traverse mince et sa lèvre antireflet, propres à la coque courte.
    let cadre = [wr, pu, pn];
    let centre = plus(PLANCHE_MONDE, fois(pu, -0.046));
    let sombre = [0.045, 0.045, 0.05];
    b.poser(
        "bevel",
        reculer(centre),
        [0.240, 0.048, 0.016],
        MAT,
        sombre,
        Some(cadre),
    );
    let levre = plus(plus(centre, fois(pu, 0.023)), fois(pn, 0.003));
    b.poser(
        "bevel",
        reculer(levre),
        [0.230, 0.008, 0.026],
        PLASTIQUE,
        NOIR,
        Some(cadre),
    );

    // Repère jaune en haut de la jante.
    let tube = 0.0225 * (RAYON / 0.105) + 0.0016;
    let o = colonne(plus(VOLANT, fois(u, RAYON)));
    b.poser(
        "cylinder",
        o,
        taille([tube, 0.012, tube]),
        TISSU,
        [0.95, 0.76, 0.08],
        Some(selon_axe(rd)),
    );

    // Arbre du volant jusqu’à la planche, palier et attache.
    let planche = [0, 1, 2].map(|i| (PLANCHE_MONDE[i] - origine()[i]) / K);
    let profondeur = ((VOLANT[0] - planche[0]) * pn[0] + (VOLANT[1] - planche[1]) * pn[1])
        / (wn[0] * pn[0] + wn[1] * pn[1]);
    let fond = plus(VOLANT, fois(wn, -profondeur));
    let fixe = [wu, wn, wr];
    let o = colonne(plus(VOLANT, fois(wn, -0.5 * profondeur)));
    b.poser(
        "cylinder",
        o,
        taille([0.029, profondeur + 0.010, 0.029]),
        0.,
        ACIER,
        Some(fixe),
    );
    let o = colonne(plus(fond, fois(wn, 0.012)));
    b.poser(
        "cylinder",
        o,
        taille([0.055, 0.034, 0.055]),
        MAT,
        [0.065, 0.065, 0.07],
        Some(fixe),
    );
    let o = colonne(plus(fond, fois(pn, -0.004)));
    b.poser(
        "box",
        o,
        taille([0.084, 0.028, 0.018]),
        MAT,
        [0.055, 0.055, 0.06],
        Some(cadre),
    );
    // Deux longerons vers la cloison du pédalier.
    for k in [-1., 1.] {
        let haut = plus(plus(centre, fois(pu, -0.016)), fois(wr, k * 0.058));
        let axe = sous(reculer(haut), [1.345, 0.417, k * 0.068]);
        let o = reculer(plus(haut, fois(axe, -0.5)));
        let s = [0.020, longueur(axe) + 0.004, 0.020];
        b.poser(
            "cylinder",
            o,
            s,
            0.,
            [0.17, 0.175, 0.19],
            Some(selon_axe(axe)),
        );
    }

    // Levier au point mort, ancré à la cuve.
    let decale = [0, 1, 2].map(|i| (LEVIER_MONDE[i] - origine()[i] - K * LEVIER[i]) / 0.9);
    let pommeau = plus(LEVIER, decale);
    let pied = [
        LEVIER[0] + decale[0],
        LEVIER[1] + decale[1] + (PIED_LEVIER[1] - LEVIER_MONDE[1]) / 0.9,
        LEVIER[2] + 0.012 + decale[2],
    ];
    let tige = sous(pommeau, pied);
    let o = vers_voiture(plus(pied, fois(tige, 0.5)));
    let s = [0.011 * K, longueur(tige) * K, 0.011 * K];
    b.poser("cylinder", o, s, 0., ARGENT, Some(selon_axe(tige)));
    b.poser(
        "sphere",
        vers_voiture(pommeau),
        taille([0.040; 3]),
        0.,
        [0.80, 0.81, 0.83],
        None,
    );
    let f = forme("console-levier-pilote")?;
    b.poser(
        "bitume-console-levier-pilote",
        f.centre,
        f.taille,
        MAT,
        [0.035, 0.035, 0.04],
        None,
    );

    // Mains à 9 h 15, puis humérus et avant-bras jusqu’aux épaules.
    const PRISE: f64 = PI / 2.;
    let echelle = RAYON / 0.135;
    let echelle_gant = RAYON / 0.1525;
    let manche = [0.108 * cos(0.64), -0.108 * sin(0.64), -0.027];
    let manche = manche.map(|v| v * echelle_gant / echelle);
    for (nom, k) in [("g", -1.), ("d", 1.)] {
        let ex = [0, 1, 2].map(|i| u[i] * cos(PRISE) + rd[i] * k * sin(PRISE));
        let ht = [0, 1, 2].map(|i| u[i] * sin(PRISE) - rd[i] * k * cos(PRISE));
        let prise = [wn, ht, fois(ex, -k)];
        let mut centre = plus(VOLANT, fois(ex, RAYON));
        centre[0] -= RECUL_ROBE / K;
        let nom = format!("main-gant-{nom}");
        let f = forme(&nom)?;
        let c = fois(f.centre, echelle_gant);
        let o = vers_voiture(plus(centre, mul(&prise, c)));
        let s = taille(fois(f.taille, echelle_gant));
        let abaisser = |p: V| [p[0], p[1] - ABAISSE_ROBE, p[2]];
        let gris = [0.40, 0.41, 0.395];
        b.poser(
            &format!("bitume-{nom}"),
            abaisser(o),
            s,
            TISSU,
            gris,
            Some(prise),
        );
        let q = [
            manche[0] * echelle,
            manche[1] * echelle,
            k * manche[2] * echelle,
        ];
        let poignet = vers_voiture(point(centre, &prise, q));
        let [epaule, coude] = coude(poignet, k > 0.);
        for (nom, de, a) in [
            ("pilote-humerus", epaule, coude),
            ("pilote-avant-bras", coude, poignet),
        ] {
            let f = forme(nom)?;
            let axe = sous(a, de);
            let o = plus(de, fois(axe, f.centre[1] / longueur(axe)));
            let repere = Some(selon_axe(axe));
            let nom = format!("bitume-{nom}");
            b.poser(&nom, abaisser(o), f.taille, TISSU, j.combinaison, repere);
        }
    }
    Ok(b.pieces)
}

/// Jante, branches et moyeu, dans le repère du volant.
pub(super) fn batir(formes: &mut Formes) {
    const E: f64 = RAYON / 0.105;
    let cercle: Vec<V> = (0..24)
        .map(|i| {
            let a = f64::from(i) * PI / 12.;
            [RAYON * cos(a), 0., RAYON * sin(a)]
        })
        .collect();
    let options = Options {
        cotes: 10,
        ferme: true,
        pas: 2,
        ..NODE
    };
    formes.poser("jante", &tube_libre(&cercle, &[0.0225 * E / 2.], options));
    let options = |cotes: usize| Options {
        cotes,
        pas: 2,
        ..NODE
    };
    let branche = [
        [0.028 * E, -0.003, 0.003, 0.016 * E, 4., 0.],
        [0.070 * E, -0.003, 0.003, 0.014 * E, 4., 0.],
        [RAYON * 0.98, -0.003, 0.003, 0.0115 * E, 4., 0.],
    ];
    let branche = carene(&branche, options(12));
    let branches: Vec<Triangle> = [-PI / 2. - 0.46, PI / 2. + 0.46, PI]
        .iter()
        .flat_map(|&a| {
            let tour = [[cos(a), 0., -sin(a)], [0., 1., 0.], [sin(a), 0., cos(a)]];
            ferro::carene::transformer(&branche, tour, [0.; 3])
        })
        .collect();
    formes.poser("branches", &branches);
    let coussin = [
        [-0.010, 0.031],
        [-0.004, 0.039],
        [0.005, 0.040],
        [0.018, 0.0385],
        [0.026, 0.030],
    ];
    let coussin = coussin.map(|[x, r]| [x, -r * E, r * E, r * E, 2., 0.]);
    let debout = [[0., 1., 0.], [1., 0., 0.], [0., 0., -1.]];
    let coussin = carene(&coussin, options(48));
    formes.poser(
        "moyeu-capitonne",
        &ferro::carene::transformer(&coussin, debout, [0.; 3]),
    );
}
