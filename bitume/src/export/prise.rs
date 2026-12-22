//! Ajustement des gants à l’export : jointures côté pilote, pulpes refermées derrière le boudin.
use super::{
    outils::*,
    poste::gants::{Gant, O, R, axes, degager, fondu, norme_inverse},
};
use std::collections::{HashMap, HashSet};

const MARGE: f64 = 0.0011;
#[derive(Clone, Copy, PartialEq)]
enum Zone {
    /// Angle de départ, angle de retour de la pulpe et pli.
    Doigt([f64; 3]),
    Pouce,
    Index,
    Dos,
}
fn zone(nom: &str) -> Option<(&str, Zone)> {
    let segments: Vec<&str> = nom.split('-').collect();
    let dedans = segments.get(1..segments.len().saturating_sub(1))?;
    dedans.iter().find_map(|&s| {
        let z = match s {
            "majeur" => Zone::Doigt([15., 19.8, 1.41]),
            "annulaire" => Zone::Doigt([5., -2.9, 1.22]),
            "auriculaire" => Zone::Doigt([-4.5, -10., 0.86]),
            "dos" | "empiecement" | "ourlet" => Zone::Dos,
            "pouce" => Zone::Pouce,
            "index" => Zone::Index,
            _ => return None,
        };
        Some((s, z))
    })
}
fn cloche(x: f64, m: f64, s: f64) -> f64 {
    let q = (x - m) / s;
    exp(-0.5 * (q * q))
}
fn ajuster(point: V, gauche: bool, zone: Zone) -> V {
    let [n, h] = axes();
    let q = sous(point, O);
    let (a, haut) = (cumul(q, n), cumul(q, h));
    let signe = if gauche { -1. } else { 1. };
    let z = signe * q[2];
    let place = match zone {
        // Replier la dernière phalange vers la jante.
        Zone::Pouce => {
            let u = 1. - fondu(z, 0.087, 0.119);
            plus(point, fois(sous(point, [-0.61, 0.779, 0.]), 0.010 * u))
        }
        Zone::Index => plus(point, fois(n, 0.011 * fondu(z, 0.115, 0.145))),
        Zone::Doigt([angle, retour, pli]) => {
            let phi = angle * PI / 180.;
            let b = haut * sin(phi) + z * cos(phi) - R;
            let lateral = haut * cos(phi) - z * sin(phi);
            let theta = atan2(b, a);
            let t = (if theta < 0. { theta + 2. * PI } else { theta } - 0.43) / 3.;
            // Le même arc entraîne les coutures et l’extrémité aplatie des doigts.
            let u = theta + pli * fondu(t, 0.33, 1.);
            let rayon = hypot2(a, b);
            let v = phi + (retour - angle) * PI / 180. * fondu(t, 0.38, 0.94);
            let radial = R + rayon * sin(u);
            let monte = radial * sin(v) + lateral * cos(v);
            let travers = radial * cos(v) - lateral * sin(v);
            let cote = plus(fois(h, monte), [0., 0., signe * travers]);
            plus(O, plus(fois(n, rayon * cos(u)), cote))
        }
        // Bomber le cuir au-dessus des jointures sans faire traverser la doublure.
        Zone::Dos => {
            let peau =
                fondu(a, 0.008, 0.025) * fondu(z, 0.127, 0.150) * (1. - fondu(haut, 0.049, 0.058));
            let axe = haut - 0.28 * (z - 0.15);
            let mut relief = 0.;
            for centre in [0.046, 0.032, 0.018, 0.004] {
                relief += 0.0034 * cloche(axe, centre, 0.0048)
                    - 0.0014 * cloche(axe, centre - 0.007, 0.0030);
            }
            let bosse = peau * relief;
            plus(point, plus(fois(n, bosse), [0., 0., signe * bosse * 0.61]))
        }
    };
    degager(place, MARGE)
}

/// Déplace les pièces des mains, puis recalcule leurs normales par aire.
pub fn ajuster_prise(gants: &mut [Gant]) -> Result<(), String> {
    struct Sommet {
        p: V,
        n: V,
    }
    let mut sommets: HashMap<usize, Sommet> = HashMap::new();
    let mut modifies = HashSet::new();
    for g in gants.iter_mut() {
        let Some((nom, zone)) = zone(&g.peau.nom) else {
            continue;
        };
        let gauche = g.peau.groupe == "main-g";
        let doigt = matches!(zone, Zone::Doigt(_));
        if doigt && g.peau.nom.ends_with("-noir") {
            g.peau.couleur = [0.089, 0.065, 0.048];
        }
        for (t, ids) in g.peau.triangles.iter().zip(&g.sommets) {
            for i in 0..3 {
                sommets.entry(ids[i]).or_insert_with(|| {
                    let p = ajuster(t[i], gauche, zone);
                    if doigt && longueur(sous(t[i], p)) > 0.001 {
                        modifies.insert((gauche, nom.to_owned()));
                    }
                    Sommet { p, n: [0.; 3] }
                });
            }
            let p = ids.map(|i| sommets[&i].p);
            let n = croix(sous(p[1], p[0]), sous(p[2], p[0]));
            for i in ids {
                if let Some(s) = sommets.get_mut(i) {
                    s.n = plus(s.n, n);
                }
            }
        }
    }
    if modifies.len() != 6 {
        return Err("Jointures manquantes sur les gants".into());
    }
    for s in sommets.values_mut() {
        s.n = norme_inverse(s.n);
    }
    for g in gants.iter_mut().filter(|g| zone(&g.peau.nom).is_some()) {
        for (t, ids) in g.peau.triangles.iter_mut().zip(&g.sommets) {
            let v = ids.map(|i| &sommets[&i]);
            let n = norme_inverse(croix(sous(v[1].p, v[0].p), sous(v[2].p, v[0].p)));
            for i in 0..3 {
                t[i] = v[i].p;
                t[i + 3] = if cumul(v[i].n, n) > 0.001 { v[i].n } else { n };
            }
        }
    }
    Ok(())
}

/// Occlusion de proximité des gants et de la jante, rangée dans les couleurs du pilote.
pub fn ombrer(sommets: &mut [[f32; 12]], triangles: &[usize]) {
    const PORTEE: f64 = 0.024;
    let trois = |s: &[f32; 12], i: usize| [s[i], s[i + 1], s[i + 2]].map(f64::from);
    let cle = |[x, y, z]: V| {
        (x / PORTEE).floor() as i64
            + 128 * (y / PORTEE).floor() as i64
            + 16384 * (z / PORTEE).floor() as i64
    };
    // Chaque face devient un disque de même aire, centré au barycentre.
    let mut cellules: HashMap<i64, Vec<[f64; 7]>> = HashMap::new();
    for t in sommets.as_chunks::<3>().0 {
        if t[0][11] != 5. {
            continue;
        }
        let [a, b, c] = [0, 1, 2].map(|i| trois(&t[i], 0));
        let centre = fois(plus(plus(a, b), c), 1. / 3.);
        let n = croix(sous(b, a), sous(c, a));
        let aire = longueur(n) * 0.5;
        if aire < 1e-8 {
            continue;
        }
        let u = norme_inverse(n);
        let disque = [centre[0], centre[1], centre[2], u[0], u[1], u[2], aire / PI];
        cellules.entry(cle(centre)).or_default().push(disque);
    }
    let occlusion = |s: &[f32; 12]| {
        let (p, n) = (trois(s, 0), trois(s, 3));
        let base = cle(p);
        let mut somme = 0.;
        for x in -1..=1 {
            for y in -1..=1 {
                for z in -1..=1 {
                    let Some(lot) = cellules.get(&(base + x + 128 * y + 16384 * z)) else {
                        continue;
                    };
                    for q in lot {
                        let (a, b, c) = (q[0] - p[0], q[1] - p[1], q[2] - p[2]);
                        let d = a * a + b * b + c * c;
                        if !(1e-8..=PORTEE * PORTEE).contains(&d) {
                            continue;
                        }
                        let entrant = a * n[0] + b * n[1] + c * n[2];
                        let sortant = -a * q[3] - b * q[4] - c * q[5];
                        if entrant <= 0. || sortant <= 0. {
                            continue;
                        }
                        somme += entrant * sortant / d
                            * (q[6] / (q[6] + d))
                            * (1. - d / (PORTEE * PORTEE));
                    }
                }
            }
        }
        0.24 + 0.76 * exp(-1.85 * somme)
    };
    let mut facteurs: HashMap<[u32; 6], f64> = HashMap::new();
    for &t in triangles {
        for s in &mut sommets[t..t + 3] {
            if s[11] != 5. {
                continue;
            }
            let id = std::array::from_fn(|i| s[i].to_bits());
            let gain = *facteurs.entry(id).or_insert_with(|| occlusion(s));
            for v in &mut s[6..9] {
                *v = (f64::from(*v) * gain) as f32;
            }
        }
    }
}
