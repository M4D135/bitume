//! Route ouverte de Marseille, du Vieux-Port au rond-point du David. Traduit de `src/marseille.js`.
//!
//! Données routières © OpenStreetMap contributors (ODbL). Presque toutes les colonnes sont en simple précision : chaque
//! étape relit des valeurs déjà arrondies.
mod releves;

use super::maths::{Maths, PI, arrondi, borner, max, min};
use super::{Colonne, LARGEUR, Lieu, Ouvrage, Parcours};
use releves::{POINTS_BRUTS, PROFIL_ALT};

const PAS: f64 = 4.;
const DEMI: f64 = LARGEUR / 2.;
const TOUR: f64 = 2. * PI;

/// Notre-Dame de la Garde : x, altitude, z.
pub const NOTRE_DAME: [f64; 3] = [-193., 148., 1347.];

const LIEUX: [(&str, &str, f64, f64); 9] = [
    ("Vieux-Port · Quai de Rive-Neuve", "port", -100., 292.7),
    (
        "Fort Saint-Nicolas & Palais du Pharo",
        "monument",
        -1100.,
        440.,
    ),
    ("Plage des Catalans", "plage", -1450., 620.),
    ("Viaduc du Vallon des Auffes", "pont", -1841., 1171.),
    (
        "Malmousque · Anse de la Fausse-Monnaie",
        "anse",
        -1832.,
        1536.,
    ),
    ("Plage du Prophète", "plage", -1162., 2283.),
    ("Parc Valmer & Roucas-Blanc", "belvedere", -865., 2723.),
    (
        "Plages du Prado · Promenade Georges Pompidou",
        "plage",
        -1.,
        3531.,
    ),
    (
        "Rond-Point du David · Statue de David",
        "monument",
        115.,
        3948.,
    ),
];

fn melange(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}
fn catmull_rom(m: Maths, p: [[f64; 2]; 4], t: f64) -> [f64; 2] {
    let pas = |a: [f64; 2], b: [f64; 2]| max(m.hypot(a[0] - b[0], a[1] - b[1]), 1e-6).sqrt();
    let t0 = 0.;
    let t1 = t0 + pas(p[0], p[1]);
    let t2 = t1 + pas(p[1], p[2]);
    let t3 = t2 + pas(p[2], p[3]);
    let tt = melange(t1, t2, t);
    let entre = |ta: f64, tb: f64, a: [f64; 2], b: [f64; 2]| {
        let f = (tt - ta) / (tb - ta + 1e-12);
        [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]
    };
    let a1 = entre(t0, t1, p[0], p[1]);
    let a2 = entre(t1, t2, p[1], p[2]);
    let a3 = entre(t2, t3, p[2], p[3]);
    let b1 = entre(t0, t2, a1, a2);
    let b2 = entre(t1, t3, a2, a3);
    entre(t1, t2, b1, b2)
}
/// Polyligne passée à un pas uniforme.
fn reechantillonner(m: Maths, points: &[[f64; 2]]) -> (Colonne, Colonne) {
    let dernier = points.len() - 1;
    let mut abscisses = vec![0.];
    let mut longueur = 0.;
    for p in points.windows(2) {
        longueur += m.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]);
        abscisses.push(longueur);
    }
    let n = arrondi(longueur / PAS) as usize + 1;
    let (mut x, mut z) = (Colonne::simple(n), Colonne::simple(n));
    let mut i = 0;
    for k in 0..n {
        let s = min(longueur, k as f64 * PAS);
        while i < dernier - 1 && abscisses[i + 1] < s {
            i += 1;
        }
        let t = (s - abscisses[i]) / (abscisses[i + 1] - abscisses[i] + 1e-12);
        let voisins = [
            i.saturating_sub(1),
            i,
            (i + 1).min(dernier),
            (i + 2).min(dernier),
        ];
        let p = catmull_rom(m, voisins.map(|i| points[i]), borner(t, 0., 1.));
        x.ecrire(k, p[0]);
        z.ecrire(k, p[1]);
    }
    (x, z)
}
/// Étale les cassures de cap jusqu'à un rayon de 30 m, puis réintègre les positions.
fn lisser_courbes(m: Maths, x: &Colonne, z: &Colonne) -> (Colonne, Colonne) {
    let n = x.len();
    let mut cap = vec![0.; n];
    for i in 0..n - 1 {
        let mut a = m.atan2(z[i + 1] - z[i], x[i + 1] - x[i]);
        if i > 0 {
            while a - cap[i - 1] > PI {
                a -= TOUR;
            }
            while a - cap[i - 1] < -PI {
                a += TOUR;
            }
        }
        cap[i] = a;
    }
    cap[n - 1] = cap[n - 2];
    const BRISURE: f64 = PAS / 30.;
    for passe in 0..160 {
        let mut pire = 0.;
        let avant = cap.clone();
        for i in 1..n - 1 {
            let d1 = (avant[i] - avant[i - 1]).abs();
            let d2 = (avant[i + 1] - avant[i]).abs();
            if d1 > pire {
                pire = d1;
            }
            if d1 > BRISURE || d2 > BRISURE || passe < 10 {
                cap[i] = 0.25 * avant[i - 1] + 0.5 * avant[i] + 0.25 * avant[i + 1];
            }
        }
        if passe >= 10 && pire <= BRISURE * 1.01 {
            break;
        }
    }
    let (mut rx, mut rz) = (Colonne::simple(n), Colonne::simple(n));
    // Le cumul reste en double précision, seules les positions rendues s'arrondissent.
    let (mut cx, mut cz) = (x[0], z[0]);
    rx.ecrire(0, cx);
    rz.ecrire(0, cz);
    for i in 1..n {
        let a = 0.5 * (cap[i - 1] + cap[i]);
        cx += m.cos(a) * PAS;
        cz += m.sin(a) * PAS;
        rx.ecrire(i, cx);
        rz.ecrire(i, cz);
    }
    (rx, rz)
}
fn altitude(s: f64) -> f64 {
    if s <= PROFIL_ALT[0][0] {
        return PROFIL_ALT[0][1];
    }
    for p in PROFIL_ALT.windows(2) {
        let ([s0, y0], [s1, y1]) = (p[0], p[1]);
        if s <= s1 {
            let u = borner((s - s0) / max(1e-6, s1 - s0), 0., 1.);
            return melange(y0, y1, u * u * (3. - 2. * u));
        }
    }
    PROFIL_ALT[PROFIL_ALT.len() - 1][1]
}
/// Échantillon le plus proche d'un point, le premier à distance égale.
fn plus_proche(m: Maths, x: &Colonne, z: &Colonne, px: f64, pz: f64) -> usize {
    let mut meilleur = (0, f64::INFINITY);
    for (i, (&x, &z)) in x.iter().zip(z.iter()).enumerate() {
        let d = m.hypot(x - px, z - pz);
        if d < meilleur.1 {
            meilleur = (i, d);
        }
    }
    meilleur.0
}
fn remplir(n: usize, valeur: impl Fn(usize) -> f64) -> Colonne {
    let mut k = Colonne::simple(n);
    for i in 0..n {
        k.ecrire(i, valeur(i));
    }
    k
}

/// La graine ne sert qu'à identifier le circuit : 313 si elle est nulle.
pub fn creer(graine: u32, m: Maths) -> Parcours {
    let (x, z) = reechantillonner(m, &POINTS_BRUTS);
    let (x, z) = lisser_courbes(m, &x, &z);
    let n = x.len();
    let longueur = (n - 1) as f64 * PAS;
    let abscisse = |i: usize| i as f64 * PAS;
    let voisins = |i: usize| (i.saturating_sub(1), (i + 1).min(n - 1));

    let mut y = remplir(n, |i| altitude(abscisse(i)));
    for _ in 0..18 {
        y = remplir(n, |i| {
            if i == 0 || i == n - 1 {
                y[i]
            } else {
                0.25 * y[i - 1] + 0.5 * y[i] + 0.25 * y[i + 1]
            }
        });
    }
    // Viaduc du Vallon des Auffes : la chaussée passe à 3 m ou plus du sol sur 88 m. Son tablier est aplani.
    let vallon = abscisse(plus_proche(m, &x, &z, -1861.5, 1200.));
    let pont_debut = max(1800., arrondi((vallon - 44.) / PAS) * PAS);
    let pont_fin = pont_debut + 88.;
    let tablier = y[(arrondi((pont_debut + pont_fin) * 0.5 / PAS) as usize).min(n - 1)];
    for i in 0..n {
        let s = abscisse(i);
        if s >= pont_debut - 32. && s <= pont_fin + 32. {
            let bord = if s < pont_debut {
                pont_debut - s
            } else if s > pont_fin {
                s - pont_fin
            } else {
                0.
            };
            let w = if bord <= 0. {
                1.
            } else {
                let u = 1. - bord / 32.;
                u * u * (3. - 2. * u)
            };
            let v = melange(y[i], tablier, w);
            y.ecrire(i, v);
        }
    }

    let cap = remplir(n, |i| {
        let (a, b) = voisins(i);
        m.atan2(z[b] - z[a], x[b] - x[a])
    });
    let brute = remplir(n, |i| {
        let (a, b) = voisins(i);
        let mut d = cap[b] - cap[a];
        while d > PI {
            d -= TOUR;
        }
        while d < -PI {
            d += TOUR;
        }
        d / ((b - a) as f64 * PAS)
    });
    let courbure = remplir(n, |i| {
        let (a, b) = voisins(i);
        let (a2, b2) = (i.saturating_sub(2), (i + 2).min(n - 1));
        let k = (brute[a2] + 2. * brute[a] + 3. * brute[i] + 2. * brute[b] + brute[b2]) / 9.;
        borner(k, -1. / 24., 1. / 24.)
    });
    let brute = remplir(n, |i| {
        let (a, b) = voisins(i);
        (y[b] - y[a]) / ((b - a) as f64 * PAS)
    });
    let pente = remplir(n, |i| {
        let (a, b) = voisins(i);
        (brute[a] + brute[i] + brute[b]) / 3.
    });

    let arrivee = arrondi((longueur - 240.) / PAS) * PAS;
    let sur_pont = |s: f64, marge: f64| s >= pont_debut - marge && s <= pont_fin + marge;
    let devers = remplir(n, |i| {
        let s = abscisse(i);
        if s < 140. || s > arrivee - 40. || sur_pont(s, 8.) {
            0.
        } else {
            borner(-courbure[i] * 1.15, -0.035, 0.035)
        }
    });
    let vibreur = (0..n)
        .map(|i| {
            let s = abscisse(i);
            if s >= 140. && s <= arrivee && courbure[i].abs() > 0.0085 {
                3
            } else {
                0
            }
        })
        .collect();
    let limite = |marge: f64| {
        remplir(n, |i| {
            DEMI + if sur_pont(abscisse(i), 0.) {
                1.1
            } else {
                marge
            }
        })
    };
    let lieux = (LIEUX.iter())
        .map(|&(nom, categorie, px, pz)| {
            let i = plus_proche(m, &x, &z, px, pz);
            Lieu {
                nom,
                court: "",
                categorie,
                debut: f64::NAN,
                fin: f64::NAN,
                s: abscisse(i),
                x: x[i],
                z: z[i],
            }
        })
        .collect();
    let mut c = Parcours {
        id: "marseille".into(),
        nom: "Marseille · Vieux-Port → Corniche".into(),
        graine: Some(if graine == 0 { 313 } else { graine }),
        theme: "cote".into(),
        ouvert: true,
        arrivee,
        n,
        pas: PAS,
        longueur,
        largeur: LARGEUR,
        limite_g: limite(2.4),
        limite_d: limite(2.2),
        x,
        y,
        z,
        cap,
        courbure,
        pente,
        devers,
        vibreur,
        ponts: vec![Ouvrage::nouveau(
            "Viaduc du Vallon des Auffes",
            pont_debut,
            pont_fin,
        )],
        lieux,
        ..Parcours::vide(m)
    };
    c.preparer_parcours();
    for i in 0..n {
        let s = abscisse(i);
        let v = borner(c.vitesse[i], 18., 84.);
        c.vitesse.ecrire(i, v);
        if s > arrivee {
            let f = (s - arrivee) / (longueur - arrivee + 1.);
            c.vitesse.ecrire(i, melange(v, 8., f));
        }
    }
    c
}

pub(super) fn valider(c: &Parcours) -> Vec<String> {
    let mut problemes = Vec::new();
    let mut signaler = |defaut: bool, message: &str| {
        if defaut {
            problemes.push(message.to_owned());
        }
    };
    signaler(!c.ouvert, "c.ouvert !== true");
    signaler(c.depart != 0., "c.depart !== 0");
    let hors_plage = c.longueur < 5500. || c.longueur > 6500.;
    signaler(hors_plage, &format!("longueur hors plage: {}", c.longueur));
    let courte = c.arrivee <= 5000. || c.longueur <= c.arrivee + 180.;
    signaler(courte, "arrivee invalide");
    signaler(c.ponts.len() != 1, "Viaduc du Vallon des Auffes manquant");
    let colonnes = [&c.x, &c.y, &c.z, &c.cap, &c.courbure, &c.pente];
    if colonnes.iter().any(|k| k.len() < c.n) {
        problemes.push("tableaux manquants".into());
        return problemes;
    }
    for i in 0..c.n {
        if ![c.x[i], c.y[i], c.z[i]].iter().all(|v| v.is_finite()) {
            problemes.push(format!("non-fini i={i}"));
            break;
        }
        if c.pente[i].abs() > 0.12 {
            problemes.push(format!("pente excessive i={i}: {}", c.pente[i]));
            break;
        }
    }
    problemes
}
