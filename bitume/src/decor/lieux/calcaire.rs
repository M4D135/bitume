//! Rocher calcaire du catalogue Nature de FERRO (`nature.rocher-calcaire`), au niveau de détail 1 et de type 0 : le
//! seul que le décor emploie. Traduit de `src/world/ferro-nature.js`.
use crate::circuit::{Maths, max, min, signe};
use crate::decor::Triangle;
use crate::decor::calcul::{PI, TAU, Vecteur, croix, fraction, maximum, moins, plus, scalaire};

const PANS: usize = 12;
const LITS: [f64; 10] = [0., 0.13, 0.31, 0.324, 0.53, 0.548, 0.68, 0.699, 0.89, 1.];
const PROFIL: [f64; 10] = [0.83, 0.96, 1., 0.995, 0.98, 0.975, 0.925, 0.92, 0.84, 0.76];
/// Groupes de lissage au-delà des douze pans.
const ALVEOLE: usize = 100;
const SEMELLE: usize = 200;
const SOMMET: usize = 201;

struct Face {
    coins: [usize; 3],
    teinte: usize,
    lissage: usize,
}
struct Tirage(u32);
impl Tirage {
    fn alea(&self, i: i32) -> f64 {
        let n = self.0 ^ (i.wrapping_add(1) as u32).wrapping_mul(0x9e37_79b1) ^ 0x85eb_ca6b;
        let n = (n ^ (n >> 16)).wrapping_mul(0x7feb_352d);
        let n = (n ^ (n >> 15)).wrapping_mul(0x846c_a68b);
        fraction(n ^ (n >> 16))
    }
    fn bruit(&self, p: Vecteur) -> f64 {
        let i = p.map(f64::floor);
        let doux = |t: f64| t * t * (3. - 2. * t);
        let f: Vecteur = std::array::from_fn(|k| doux(p[k] - i[k]));
        let [x, y, z] = i.map(|v| v as i32);
        let valeur = |a: i32, b: i32, c: i32| {
            self.alea(
                a.wrapping_mul(73_856_093)
                    ^ b.wrapping_mul(19_349_663)
                    ^ c.wrapping_mul(83_492_791),
            )
        };
        let couche = |k| {
            melange(
                melange(valeur(x, y, k), valeur(x + 1, y, k), f[0]),
                melange(valeur(x, y + 1, k), valeur(x + 1, y + 1, k), f[0]),
                f[1],
            )
        };
        melange(couche(z), couche(z + 1), f[2])
    }
}
fn melange(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}
fn unite(m: Maths, v: Vecteur) -> Vecteur {
    let l = m.norme(v);
    if l > 1e-14 {
        v.map(|x| x / l)
    } else {
        [0., 1., 0.]
    }
}
fn quad(faces: &mut Vec<Face>, [a, b, c, d]: [usize; 4], teinte: usize, lissage: usize) {
    for coins in [[a, b, c], [a, c, d]] {
        faces.push(Face {
            coins,
            teinte,
            lissage,
        });
    }
}

/// Triangles du bloc, rangés par teinte.
pub(super) fn rocher(m: Maths, graine: u32) -> Vec<Triangle> {
    let t = Tirage(graine);
    let phase = (t.alea(20) - 0.5) * 0.28;
    let mut sommets = anneaux(m, &t, phase);
    let mut faces = Vec::new();

    // Deux alvéoles remplacent chacune un panneau entier.
    let decalage = (t.alea(23) * 2.) as usize;
    let alveoles = [(1 + decalage, 3, 0.23), (7 + decalage, 5, 0.19)];
    for lit in 0..9 {
        for i in 0..PANS {
            if alveoles.iter().any(|a| (a.0, a.1) == (i, lit)) {
                continue;
            }
            let p = sommets[lit * PANS + i];
            let patine = t.bruit([p[0] * 1.7 + 27., p[1] * 2.5 + 17., p[2] * 1.7 + 19.]);
            let joint = [2, 4, 6].contains(&lit)
                && m.sin(i as f64 * TAU / PANS as f64 * 2. + (lit + 1) as f64 * 1.4 + phase) > 0.55;
            let teinte = match patine {
                _ if joint => 3,
                p if p < 0.28 => 4,
                p if p < 0.46 => 1,
                p if p > 0.72 => 2,
                _ => 0,
            };
            quad(&mut faces, panneau(i, lit), teinte, i);
        }
    }
    for (h, (col, lit, profondeur)) in alveoles.into_iter().enumerate() {
        creuser(
            m,
            &t,
            &mut sommets,
            &mut faces,
            (h, panneau(col, lit), col, profondeur),
        );
    }
    let bas = sommets.len();
    sommets.extend([[0.; 3], [0.06, 1.035, -0.02]]);
    let mut coin = |coins, teinte, lissage| {
        faces.push(Face {
            coins,
            teinte,
            lissage,
        })
    };
    for i in 0..PANS {
        coin([i, (i + 1) % PANS, bas], 3, SEMELLE);
    }
    for i in 0..PANS {
        let haut = 9 * PANS;
        coin([haut + i, bas + 1, haut + (i + 1) % PANS], 2, SOMMET);
    }

    // Cotes en mètres avant les normales : l'échelle n'est pas la même sur les trois axes.
    const COTES: Vecteur = [4.2, 3.25, 3.4];
    let mut mini = [f64::INFINITY; 3];
    let mut maxi = [f64::NEG_INFINITY; 3];
    for p in &sommets {
        for k in 0..3 {
            mini[k] = min(mini[k], p[k]);
            maxi[k] = max(maxi[k], p[k]);
        }
    }
    for p in &mut sommets {
        *p = std::array::from_fn(|k| {
            let taille = COTES[k] * (0.88 + 0.12 * t.alea(11 + k as i32));
            ((p[k] - mini[k]) / (maxi[k] - mini[k]) - if k == 1 { 0. } else { 0.5 }) * taille
        });
    }
    normales(m, &sommets, &faces)
}

/// Dix anneaux de douze sommets, entre les lits de la roche.
fn anneaux(m: Maths, t: &Tirage, phase: f64) -> Vec<Vecteur> {
    let contour: Vec<_> = (0..PANS)
        .map(|k| {
            let rang = k as i32;
            let a = k as f64 * TAU / 12. + phase + (t.alea(40 + rang) - 0.5) * 0.1;
            let r = 0.82 + 0.26 * t.alea(80 + rang);
            [m.cos(a), m.sin(a)].map(|v| signe(v) * m.puissance(v.abs(), 0.6) * r)
        })
        .collect();
    let fentes = [
        (2.3 + t.alea(26) * 0.4) * TAU / 12.,
        (7.3 + t.alea(27) * 0.4) * TAU / 12.,
    ];
    let mut sommets = Vec::new();
    for j in 0..10 {
        let lit = usize::min(8, j);
        let v = (j - lit) as f64;
        let h = melange(LITS[lit], LITS[lit + 1], v);
        let profil = melange(PROFIL[lit], PROFIL[lit + 1], v);
        for i in 0..PANS {
            let suivant = (i + 1) % PANS;
            let [x, z] = [0, 1].map(|k| melange(contour[i][k], contour[suivant][k], 0.));
            let angle = i as f64 * TAU / PANS as f64;
            let bruit_lit = |l: usize| {
                let rang = |s: usize| t.alea((140 + l * 12 + s) as i32);
                melange(rang(i), rang(suivant), 0.)
            };
            let lit_r = melange(bruit_lit(lit), bruit_lit(lit + 1), v);
            let usure = 0.025 * m.sin(angle * 3. + h * 9. + phase) + (lit_r - 0.5) * 0.06;
            let retrait = |l: usize| {
                if [3, 5, 7].contains(&l) {
                    let onde = max(0., m.sin(angle * 2. + l as f64 * 1.4 + phase));
                    0.07 * (onde * onde)
                } else {
                    0.
                }
            };
            let eclats = 0.14 * (t.bruit([x * 2.7 + 6., h * 3.1 + 4., z * 2.7 + 6.]) - 0.5);
            let fente = |a: f64| {
                let d = m.atan2(m.sin(angle - a), m.cos(angle - a)).abs();
                0.055 * max(0., 1. - d / 0.13) * m.sin(PI * h)
            };
            let r = profil - melange(retrait(lit), retrait(lit + 1), v)
                + usure
                + eclats
                + h * h * (0.105 * m.cos(angle + phase) + 0.045 * m.sin(angle * 3.))
                - fente(fentes[0])
                - fente(fentes[1]);
            let mut y = h * (1. + 0.14 * x + 0.055 * z)
                + 0.028 * m.sin(PI * h) * m.sin(angle * 2. + h * 3. + phase);
            if j == 9 {
                y += 0.05 * m.sin(angle * 3. + phase);
            }
            sommets.push([x * r + 0.1 * h * h, y, z * r + 0.055 * m.sin(h * 3.)]);
        }
    }
    sommets
}

/// Coins du panneau `i` du lit `lit`, dans l'ordre du quadrilatère.
fn panneau(i: usize, lit: usize) -> [usize; 4] {
    let (a, b) = (lit * PANS + i, lit * PANS + (i + 1) % PANS);
    [a, a + PANS, b + PANS, b]
}
/// Parois et fond d'une alvéole : rang, bord, pan et profondeur.
fn creuser(
    m: Maths,
    t: &Tirage,
    sommets: &mut Vec<Vecteur>,
    faces: &mut Vec<Face>,
    (h, bord, pan, profondeur): (usize, [usize; 4], usize, f64),
) {
    let mut centre = [0.; 3];
    for i in bord {
        for k in 0..3 {
            centre[k] += sommets[i][k] / 4.;
        }
    }
    let radial = unite(m, [centre[0] - 0.05, 0., centre[2] - 0.03]);
    let tangente = [radial[2], 0., -radial[0]];
    let coordonnees = bord.map(|i| {
        let q = moins(sommets[i], centre);
        [scalaire(q, tangente), q[1]]
    });
    let rx = maximum(&coordonnees.map(|p| p[0].abs()));
    let ry = maximum(&coordonnees.map(|p| p[1].abs()));
    let debut = sommets.len();
    for q in coordonnees {
        let a = m.atan2(q[1] / ry, q[0] / rx);
        let variation = 0.91
            + 0.075 * m.sin(a * 3. + t.alea(600 + h as i32) * TAU)
            + 0.035 * m.sin(a * 5. + h as f64);
        let u = m.cos(a) * rx * variation;
        let v = m.sin(a) * ry * variation;
        let vertical = |d: usize, y: f64| if d == 1 { y } else { 0. };
        sommets.push(std::array::from_fn(|d| {
            centre[d] + tangente[d] * u * 0.74 + vertical(d, v * 0.76) - radial[d] * 0.018
        }));
        sommets.push(std::array::from_fn(|d| {
            centre[d] + tangente[d] * u * 0.36 + vertical(d, v * 0.38 - ry * 0.1)
                - radial[d] * profondeur
        }));
    }
    let bout = sommets.len();
    sommets.push(std::array::from_fn(|d| {
        centre[d] - radial[d] * profondeur * 1.06 - if d == 1 { ry * 0.1 } else { 0. }
    }));
    for k in 0..4 {
        let s = (k + 1) % 4;
        let (entree, fond) = (|k| debut + 2 * k, |k| debut + 2 * k + 1);
        quad(faces, [bord[k], bord[s], entree(s), entree(k)], 1, pan);
        let lissage = ALVEOLE + h;
        quad(faces, [entree(k), entree(s), fond(s), fond(k)], 5, lissage);
        faces.push(Face {
            coins: [fond(k), fond(s), bout],
            teinte: 6,
            lissage,
        });
    }
}

/// Normales pondérées par l'aire, lissées dans chaque groupe tant que l'arête reste douce.
fn normales(m: Maths, sommets: &[Vecteur], faces: &[Face]) -> Vec<Triangle> {
    let mut voisins = vec![Vec::new(); sommets.len()];
    let plans: Vec<_> = faces
        .iter()
        .enumerate()
        .map(|(rang, f)| {
            let [a, b, c] = f.coins.map(|i| sommets[i]);
            for i in f.coins {
                voisins[i].push(rang);
            }
            let aire = croix(moins(b, a), moins(c, a));
            (aire, unite(m, aire))
        })
        .collect();
    let mut pieces: [Vec<Triangle>; 8] = Default::default();
    for (f, (_, normale)) in faces.iter().zip(&plans) {
        let [na, nb, nc] = f.coins.map(|i| {
            let mut somme = [0.; 3];
            for &v in &voisins[i] {
                if faces[v].lissage == f.lissage && scalaire(*normale, plans[v].1) > 0.72 {
                    somme = plus(somme, plans[v].0);
                }
            }
            unite(m, somme)
        });
        let [a, b, c] = f.coins.map(|i| sommets[i]);
        pieces[f.teinte].push([a, b, c, na, nb, nc]);
    }
    pieces.concat()
}
