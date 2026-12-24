//! Roues avant du poste : géométrie locale, axe de rotation z.
use super::Peau;
use crate::export::outils::*;

const TAU: f64 = 2. * PI;
const TOUR: usize = 80;
const GOMME: V = [0.030, 0.027, 0.025];
const ALUMINIUM: V = [0.48, 0.51, 0.54];

fn produit(a: V, b: V) -> f64 {
    scal(a, b)
}
fn imul(a: i32, b: i32) -> i32 {
    a.wrapping_mul(b)
}
fn fraction(i: usize, sel: u32) -> f64 {
    let mut h = imul(i as i32 + 1, 0x45d9f3b) ^ sel as i32;
    h = imul(h ^ ((h as u32 >> 16) as i32), 0x45d9f3b);
    h = imul(h ^ ((h as u32 >> 16) as i32), 0x45d9f3b);
    ((h ^ ((h as u32 >> 16) as i32)) as u32) as f64 / 4294967296.
}
fn couronne(z: f64) -> f64 {
    0.29 - 0.0018 * pow(z / 0.1, 2.)
}
fn ajouter(tri: &mut Vec<Triangle>, a: V, b: V, c: V, na: V, nb: V, nc: V) {
    let face = croix(sous(b, a), sous(c, a));
    if longueur(face) > 1e-14 {
        tri.push([a, b, c, na, nb, nc]);
    }
}
type Profil = (f64, f64, Option<&'static str>, Option<[f64; 2]>);
fn revolution(profil: &[Profil], tour: usize) -> Vec<(&'static str, Vec<Triangle>)> {
    let m = profil.len();
    let mut anneaux: Vec<Vec<V>> = Vec::new();
    let mut normales: Vec<Vec<V>> = Vec::new();
    let mut lots: Vec<(&'static str, Vec<Triangle>)> = Vec::new();
    for i in 0..m {
        let a = profil[(i + m - 1) % m];
        let b = profil[i];
        let c = profil[(i + 1) % m];
        // Normale 2D de la coupe, par division comme `unitaire` de l'original.
        let n: [f64; 2] = if let Some(nn) = b.3 {
            unitaire2(nn)
        } else if b.1 == 0. {
            [0., -signe(c.1 - a.1)]
        } else {
            let avant = unitaire2([b.0 - a.0, a.1 - b.1]);
            let apres = unitaire2([c.0 - b.0, b.1 - c.1]);
            unitaire2([avant[0] + apres[0], avant[1] + apres[1]])
        };
        anneaux.push(
            (0..tour)
                .map(|j| {
                    let t = TAU * j as f64 / tour as f64;
                    [b.1 * cos(t), b.1 * sin(t), b.0]
                })
                .collect(),
        );
        normales.push(
            (0..tour)
                .map(|j| {
                    let t = TAU * j as f64 / tour as f64;
                    [n[0] * cos(t), n[0] * sin(t), n[1]]
                })
                .collect(),
        );
    }
    for i in 0..m {
        let k = (i + 1) % m;
        let role = profil[i].2.unwrap_or("corps");
        let rang = lots.iter().position(|l| l.0 == role).unwrap_or_else(|| {
            lots.push((role, Vec::new()));
            lots.len() - 1
        });
        for j in 0..tour {
            let q = (j + 1) % tour;
            let (a, b, na, nb) = (&anneaux[i], &anneaux[k], &normales[i], &normales[k]);
            ajouter(&mut lots[rang].1, a[j], a[q], b[q], na[j], na[q], nb[q]);
            ajouter(&mut lots[rang].1, a[j], b[q], b[j], na[j], nb[q], nb[j]);
        }
    }
    lots
}
fn unitaire2(a: [f64; 2]) -> [f64; 2] {
    let l = hypot2(a[0], a[1]);
    [a[0] / l, a[1] / l]
}
fn grain(tri: &mut Vec<Triangle>, centre: V, axes: &[V; 3], tailles: [f64; 3]) {
    let mut points: Vec<V> = Vec::new();
    let mut normes: Vec<V> = Vec::new();
    for (i, axe) in axes.iter().enumerate() {
        for s in [1., -1.] {
            points.push(std::array::from_fn(|k| centre[k] + s * tailles[i] * axe[k]));
            normes.push(axe.map(|v| s * v));
        }
    }
    for a in 0..2 {
        for b in 2..4 {
            for c in 4..6 {
                let face = croix(sous(points[b], points[a]), sous(points[c], points[a]));
                if produit(face, sous(points[a], centre)) > 0. {
                    ajouter(
                        tri, points[a], points[b], points[c], normes[a], normes[b], normes[c],
                    );
                } else {
                    ajouter(
                        tri, points[a], points[c], points[b], normes[a], normes[c], normes[b],
                    );
                }
            }
        }
    }
}
fn coupe_gomme() -> Vec<Profil> {
    let mut p: Vec<Profil> = vec![
        (-0.111, 0.162, None, None),
        (-0.118, 0.168, None, None),
        (-0.124, 0.175, None, None),
        (-0.129, 0.194, None, None),
        (-0.127, 0.207, None, None),
        (-0.129, 0.220, None, None),
        (-0.131, 0.226, None, None),
        (-0.1322, 0.227, None, None),
        (-0.132, 0.228, None, None),
        (-0.137, 0.249, None, None),
        (-0.14, 0.2697, None, None),
        (-0.138, 0.2731, None, None),
        (-0.134, 0.280, Some("moulage-exterieur"), None),
        (-0.132, 0.2828, Some("moulage-exterieur"), None),
        (-0.129, 0.2838, Some("moulage-exterieur"), None),
        (-0.126, 0.2838, None, None),
        (-0.119, 0.286, None, None),
        (-0.1, couronne(-0.1), Some("corps"), Some([1., -0.036])),
    ];
    let mut bande = vec![0.];
    for z in [-0.052, 0.006, 0.054] {
        for d in [-0.0014, -0.000925, -0.00045, 0.00045, 0.000925, 0.0014] {
            bande.push(z + d);
        }
    }
    bande.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
    for z in bande {
        let mut creux = 0.;
        let mut pente = 0.;
        for s in [-0.052f64, 0.006, 0.054] {
            let distance = (z - s).abs();
            if distance < 0.0014 {
                let t = min(1., (0.0014 - distance) / 0.00095);
                creux = 0.00042 * t * t * (3. - 2. * t);
                pente = -0.00042 * 6. * t * (1. - t) * signe(z - s) / 0.00095;
            }
        }
        p.push((
            z,
            couronne(z) - creux,
            Some("corps"),
            Some([1., 0.36 * z + pente]),
        ));
    }
    p.extend([
        (0.1, couronne(0.1), Some("corps"), Some([1., 0.036])),
        (0.113, 0.2848, None, None),
        (0.123, 0.2790, Some("moulage-interieur"), None),
        (0.1245, 0.2791, Some("moulage-interieur"), None),
        (0.126, 0.2774, Some("moulage-interieur"), None),
        (0.127, 0.2755, None, None),
        (0.134, 0.270, None, None),
        (0.14, 0.2573, None, None),
        (0.138, 0.247, None, None),
        (0.136, 0.240, None, None),
        (0.1369, 0.239, None, None),
        (0.135, 0.238, None, None),
        (0.129, 0.224, None, None),
        (0.126, 0.210, None, None),
        (0.127, 0.195, None, None),
        (0.124, 0.175, None, None),
        (0.118, 0.168, None, None),
        (0.111, 0.162, None, None),
        (0.091, 0.160, None, None),
        (-0.091, 0.160, None, None),
    ]);
    p
}
fn lot(lots: &[(&'static str, Vec<Triangle>)], role: &str) -> Vec<Triangle> {
    lots.iter()
        .find(|l| l.0 == role)
        .map(|l| l.1.clone())
        .unwrap_or_default()
}
pub fn creer() -> Vec<Peau> {
    let mut pieces: Vec<Peau> = Vec::new();
    for cote in ['g', 'd'] {
        let miroir = if cote == 'g' { 1 } else { -1 };
        let sel: u32 = if cote == 'g' { 0x419a53 } else { 0x730d91 };
        let mut piece = |nom: &str, mut tri: Vec<Triangle>, mat: f64, couleur: V| {
            if tri.is_empty() {
                return;
            }
            if miroir < 0 {
                tri = tri
                    .into_iter()
                    .map(|t| {
                        let q = [t[0], t[2], t[1], t[3], t[5], t[4]];
                        q.map(|v| [v[0], v[1], -v[2]])
                    })
                    .collect();
            }
            pieces.push(Peau {
                nom: format!("pneu-{cote}-{nom}"),
                triangles: tri,
                mat,
                couleur,
                groupe: format!("roue-{cote}"),
            });
        };
        let mut coupe = coupe_gomme();
        for i in 0..coupe.len() - 1 {
            let (a, b) = (coupe[i], coupe[i + 1]);
            if a.1 > 0.28 && b.1 > 0.28 && a.0 >= -0.126 && b.0 <= 0.123 {
                coupe[i].2 = Some("bande-contact");
            }
        }
        let peau = revolution(&coupe, TOUR);
        for (role, tri) in peau {
            piece(
                if role == "corps" { "carcasse" } else { role },
                tri,
                if role == "bande-contact" { 7. } else { 7.25 },
                GOMME,
            );
        }
        let jante = revolution(
            &[
                (-0.115, 0.156, None, None),
                (-0.119, 0.165, Some("rebords-polis"), None),
                (-0.116, 0.169, Some("rebords-polis"), None),
                (-0.112, 0.171, Some("rebords-polis"), None),
                (-0.108, 0.169, Some("rebords-polis"), None),
                (-0.104, 0.164, None, None),
                (-0.080, 0.159, None, None),
                (0.080, 0.159, None, None),
                (0.104, 0.164, Some("rebords-polis"), None),
                (0.108, 0.169, Some("rebords-polis"), None),
                (0.112, 0.171, Some("rebords-polis"), None),
                (0.116, 0.169, Some("rebords-polis"), None),
                (0.119, 0.165, None, None),
                (0.115, 0.156, None, None),
                (0.080, 0.152, None, None),
                (-0.080, 0.152, None, None),
            ],
            72,
        );
        piece("jante", lot(&jante, "corps"), 1.125, ALUMINIUM);
        piece(
            "rebords-polis",
            lot(&jante, "rebords-polis"),
            1.25,
            [0.66, 0.69, 0.72],
        );
        let voile = revolution(
            &[
                (-0.063, 0.042, None, None),
                (-0.061, 0.059, None, None),
                (-0.025, 0.119, None, None),
                (0.009, 0.151, None, None),
                (0.013, 0.157, None, None),
                (0.021, 0.153, None, None),
                (0.017, 0.149, None, None),
                (-0.018, 0.118, None, None),
                (-0.055, 0.058, None, None),
                (-0.057, 0.042, None, None),
            ],
            72,
        );
        piece(
            "voile-profond",
            lot(&voile, "corps"),
            1.125,
            [0.36, 0.38, 0.40],
        );
        let moyeu = revolution(
            &[
                (-0.065, 0.024, None, None),
                (-0.065, 0.043, None, None),
                (-0.061, 0.049, None, None),
                (0.042, 0.049, None, None),
                (0.048, 0.043, None, None),
                (0.048, 0.024, None, None),
            ],
            48,
        );
        piece("moyeu", lot(&moyeu, "corps"), 1.125, [0.25, 0.27, 0.29]);
        let rondelle = revolution(
            &[
                (0.047, 0.020, None, None),
                (0.047, 0.034, None, None),
                (0.049, 0.036, None, None),
                (0.052, 0.034, None, None),
                (0.052, 0.020, None, None),
            ],
            48,
        );
        piece(
            "rondelle",
            lot(&rondelle, "corps"),
            1.25,
            [0.52, 0.55, 0.58],
        );
        let ecrou = revolution(
            &[
                (0.052, 0., None, None),
                (0.052, 0.024, None, None),
                (0.055, 0.028, None, None),
                (0.070, 0.028, None, None),
                (0.074, 0.023, None, None),
                (0.074, 0., None, None),
            ],
            6,
        );
        piece(
            "ecrou-central",
            lot(&ecrou, "corps"),
            1.125,
            [0.42, 0.44, 0.46],
        );
        let support = |z: f64, a: f64| -> f64 {
            let mut r = 0.;
            for i in 0..coupe.len() {
                let u = coupe[i];
                let v = coupe[(i + 1) % coupe.len()];
                if z < min(u.0, v.0) || z > max(u.0, v.0) {
                    continue;
                }
                let t = if u.0 == v.0 {
                    0.
                } else {
                    (z - u.0) / (v.0 - u.0)
                };
                r = max(r, u.1 + t * (v.1 - u.1));
            }
            let angle = a % (TAU / TOUR as f64) - PI / TOUR as f64;
            r * cos(PI / TOUR as f64) / cos(angle)
        };
        let mut grains: Vec<Triangle> = Vec::new();
        for i in 0..440usize {
            let a = TAU * fraction(i, sel);
            let z = (if fraction(i, sel + 1) < 0.5 { -1. } else { 1. })
                * (0.030 + 0.061 * fraction(i, sel + 2));
            let mut r = support(z, a);
            if [-0.052, 0.006, 0.054]
                .iter()
                .any(|&s| (z - s).abs() < 0.003)
            {
                continue;
            }
            let relief = min(0.00065, (0.29 - r) * 0.75);
            let n = [cos(a), sin(a), 0.];
            let t = [-sin(a), cos(a), 0.];
            r += relief * 0.18;
            grain(
                &mut grains,
                [r * n[0], r * n[1], z],
                &[t, [0., 0., 1.], n],
                [
                    0.0008 + 0.0013 * fraction(i, sel + 3),
                    0.00045 + 0.0007 * fraction(i, sel + 4),
                    relief,
                ],
            );
        }
        let mut peluches: Vec<Triangle> = Vec::new();
        for i in 0..62usize {
            let a = TAU * fraction(i, sel + 7);
            let interieur = i % 2 == 0;
            let z = if interieur {
                0.123 + 0.003 * fraction(i, sel + 8)
            } else {
                -0.130 - 0.003 * fraction(i, sel + 8)
            };
            let r = support(z, a);
            let n = [
                cos(a) * 0.72,
                sin(a) * 0.72,
                if interieur {
                    0.6939740629
                } else {
                    -0.6939740629
                },
            ];
            let normal = norme(n);
            let t = [-sin(a), cos(a), 0.];
            let l = croix(normal, t);
            let centre = [r * cos(a), r * sin(a), z];
            let longueur = 0.0028 + 0.0022 * fraction(i, sel + 9);
            grain(
                &mut peluches,
                centre,
                &[t, l, normal],
                [longueur, 0.0009, 0.0006],
            );
        }
        piece("grains-usure", grains, 7.25, GOMME);
        piece("peluches-epaule", peluches, 7.25, GOMME);
    }
    pieces
}
