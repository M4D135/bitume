//! Abri du ciel : part de la voûte que les pièces voisines cachent à chaque sommet.
//!
//! Le résultat se range au-dessus de l’opacité : 1 en plein air, 2 au fond d’un conduit, au 1/64.
use super::outils::*;
use std::{cmp::Ordering, collections::HashMap, thread};

/// Sommet exporté : position, normale, couleur, opacité, matière, groupe.
pub type Sommet = [f32; 12];
const RAYONS: usize = 64;
const CASES: usize = 12;

#[derive(Clone, Copy)]
struct Boite {
    lo: V,
    hi: V,
}
impl Boite {
    const VIDE: Self = Self {
        lo: [1e9; 3],
        hi: [-1e9; 3],
    };
    fn unir(&mut self, b: &Self) {
        for a in 0..3 {
            self.lo[a] = min(self.lo[a], b.lo[a]);
            self.hi[a] = max(self.hi[a], b.hi[a]);
        }
    }
    fn aire(&self) -> f64 {
        let [x, y, z] = sous(self.hi, self.lo);
        if x < 0. { 0. } else { x * y + y * z + z * x }
    }
}
struct Noeud {
    lo: V,
    hi: V,
    /// Second fils, ou première face d’une feuille.
    droite: usize,
    /// Faces de la feuille ; zéro pour un nœud.
    nombre: usize,
}
/// Hiérarchie de boîtes, coupes choisies par l’heuristique de surface.
struct Arbre {
    noeuds: Vec<Noeud>,
    /// Origine et deux arêtes par face, dans l’ordre des feuilles.
    faces: Vec<[V; 3]>,
}
struct Ecran {
    boite: Boite,
    centre: V,
    points: [V; 3],
}
impl Arbre {
    fn nouveau(triangles: &[[V; 3]]) -> Self {
        let mut ecrans: Vec<Ecran> = triangles
            .iter()
            .map(|&points| {
                let mut boite = Boite::VIDE;
                for p in points {
                    boite.unir(&Boite { lo: p, hi: p });
                }
                let [x, y, z] = points;
                let centre = [0, 1, 2].map(|a| f64::from(((x[a] + y[a] + z[a]) / 3.) as f32));
                Ecran {
                    boite,
                    centre,
                    points,
                }
            })
            .collect();
        let mut noeuds = Vec::new();
        couper(&mut noeuds, &mut ecrans, 0);
        let faces = ecrans
            .iter()
            .map(|e| {
                let [a, b, c] = e.points;
                [a, sous(b, a), sous(c, a)]
            })
            .collect();
        Self { noeuds, faces }
    }
    /// Premier contact entre `tmin` et `tmax`, négatif s’il est vu de dos, 0 sinon.
    fn lancer(&self, pile: &mut Vec<usize>, o: V, d: V, tmin: f64, tmax: f64) -> f64 {
        let i = d.map(|v| 1. / v);
        let (mut mieux, mut cote) = (tmax, 0.);
        pile.clear();
        pile.push(0);
        while let Some(rang) = pile.pop() {
            let n = &self.noeuds[rang];
            // Comparaisons gardées telles quelles : un rayon parallèle à une face donne NaN.
            let axe = |a: usize| {
                let (u, v) = ((n.lo[a] - o[a]) * i[a], (n.hi[a] - o[a]) * i[a]);
                if u > v { (v, u) } else { (u, v) }
            };
            let (mut entre, mut sort) = axe(0);
            for a in 1..3 {
                let (u, v) = axe(a);
                if u > entre {
                    entre = u;
                }
                if v < sort {
                    sort = v;
                }
            }
            if sort < entre || sort < tmin || entre > mieux {
                continue;
            }
            if n.nombre == 0 {
                pile.extend([rang + 1, n.droite]);
                continue;
            }
            for &[origine, u, v] in &self.faces[n.droite..n.droite + n.nombre] {
                let p = croix(d, v);
                let det = scal(u, p);
                if det > -1e-12 && det < 1e-12 {
                    continue;
                }
                let inverse = 1. / det;
                let s = sous(o, origine);
                let a = scal(s, p) * inverse;
                if !(0. ..=1.).contains(&a) {
                    continue;
                }
                let q = croix(s, u);
                let c = scal(d, q) * inverse;
                if c < 0. || a + c > 1. {
                    continue;
                }
                let t = scal(v, q) * inverse;
                if t > tmin && t < mieux {
                    mieux = t;
                    cote = if det > 0. { 1. } else { -1. };
                }
            }
        }
        cote * mieux
    }
}
fn couper(noeuds: &mut Vec<Noeud>, ecrans: &mut [Ecran], debut: usize) {
    let id = noeuds.len();
    let (mut tout, mut lieux) = (Boite::VIDE, Boite::VIDE);
    for e in ecrans.iter() {
        tout.unir(&e.boite);
        lieux.unir(&Boite {
            lo: e.centre,
            hi: e.centre,
        });
    }
    noeuds.push(Noeud {
        lo: tout.lo,
        hi: tout.hi,
        droite: debut,
        nombre: ecrans.len(),
    });
    let etendue = sous(lieux.hi, lieux.lo);
    let mut axe = 0;
    for a in 1..3 {
        if etendue[a] > etendue[axe] {
            axe = a;
        }
    }
    let (base, large) = (lieux.lo[axe], etendue[axe]);
    if ecrans.len() <= 4 || large <= 0. {
        return;
    }
    let rang =
        |e: &Ecran| (((e.centre[axe] - base) / large * CASES as f64) as usize).min(CASES - 1);
    let mut cases = [(0_usize, Boite::VIDE); CASES];
    for e in ecrans.iter() {
        let c = &mut cases[rang(e)];
        c.0 += 1;
        c.1.unir(&e.boite);
    }
    let mut gauche = [0.; CASES];
    let (mut cumul, mut n) = (Boite::VIDE, 0);
    for k in 0..CASES - 1 {
        cumul.unir(&cases[k].1);
        n += cases[k].0;
        gauche[k] = cumul.aire() * n as f64;
    }
    let (mut cumul, mut n) = (Boite::VIDE, 0);
    let (mut mieux, mut coupe) = (f64::INFINITY, 0);
    for k in (1..CASES).rev() {
        cumul.unir(&cases[k].1);
        n += cases[k].0;
        let cout = gauche[k - 1] + cumul.aire() * n as f64;
        if n > 0 && n < ecrans.len() && cout < mieux {
            (mieux, coupe) = (cout, k);
        }
    }
    ecrans.sort_by_key(|e| rang(e) >= coupe);
    let milieu = ecrans.partition_point(|e| rang(e) < coupe);
    let (a, b) = ecrans.split_at_mut(milieu);
    couper(noeuds, a, debut);
    noeuds[id].droite = noeuds.len();
    noeuds[id].nombre = 0;
    couper(noeuds, b, debut + milieu);
}
/// Directions réparties selon le cosinus, en spirale autour de la normale.
fn spirale() -> [V; RAYONS] {
    std::array::from_fn(|i| {
        let r = ((i as f64 + 0.5) / RAYONS as f64).sqrt();
        let a = i as f64 * 2.399963229728653;
        [r * cos(a), (1. - r * r).sqrt(), r * sin(a)]
    })
}

/// Départ des rayons, rentré dans une face, et son aire.
struct Essai {
    aire: f64,
    p: V,
}
#[derive(Default)]
struct Point {
    places: Vec<usize>,
    essais: Vec<Essai>,
}
fn part(arbre: &Arbre, directions: &[V], point: &mut Point, n: V, portee: f64) -> f32 {
    // Repère continu autour de la normale : deux sommets voisins lancent les mêmes rayons.
    let [rx, ry] = if n[1].abs() < 0.9 { [0., 1.] } else { [1., 0.] };
    let u = [-n[2] * ry, n[2] * rx, n[0] * ry - n[1] * rx];
    let l = longueur(u);
    let u = u.map(|v| v / l);
    let v = croix(n, u);
    let (mut somme, mut poids) = (0., 0.);
    let mut pile = Vec::with_capacity(96);
    point
        .essais
        .sort_by(|a, b| b.aire.partial_cmp(&a.aire).unwrap_or(Ordering::Equal));
    for e in point.essais.iter().take(3) {
        let (mut masque, mut dos) = (0., 0);
        let o = plus(e.p, fois(n, 4e-4));
        for [a, b, c] in directions {
            let d = [0, 1, 2].map(|k| a * u[k] + b * n[k] + c * v[k]);
            let t = arbre.lancer(&mut pile, o, d, 0.0025, portee);
            if t == 0. {
                continue;
            }
            dos += usize::from(t < 0.);
            let reste = 1. - t.abs() / portee;
            masque += reste * reste.sqrt();
        }
        // Un point enfermé dans une autre pièce ne se voit pas.
        let enferme = dos as f64 > 0.55 * RAYONS as f64;
        let p = e.aire * if enferme { 1e-6 } else { 1. };
        somme += p * masque / RAYONS as f64;
        poids += p;
    }
    let abri = if poids != 0. {
        arrondi(64. * min(1., somme / poids)) / 64.
    } else {
        0.
    };
    (1. + abri) as f32
}

/// `recoit` et `cache` : groupes qui portent le résultat, et qui font écran. Les vitres laissent passer le ciel ;
/// au-delà de `portee` mètres une pièce ne compte plus. Sans aucun écran, l’original s’arrête : c’est une erreur.
pub fn abriter(
    sommets: &mut [Sommet],
    recoit: impl Fn(f64) -> bool,
    cache: impl Fn(f64) -> bool,
    portee: f64,
) -> Result<(), String> {
    let trois = |s: &Sommet, i: usize| [s[i], s[i + 1], s[i + 2]].map(f64::from);
    let mut ecrans = Vec::new();
    let mut rangs: HashMap<[u32; 7], usize> = HashMap::new();
    let mut points: Vec<Point> = Vec::new();
    for (i, t) in sommets.as_chunks::<3>().0.iter().enumerate() {
        if f64::from(t[0][9]) < 0.99999 {
            continue;
        }
        let groupe = f64::from(t[0][11]);
        let p = [0, 1, 2].map(|k| trois(&t[k], 0));
        if cache(groupe) {
            ecrans.push(p);
        }
        if !recoit(groupe) {
            continue;
        }
        let g = [0, 1, 2].map(|a| (p[0][a] + p[1][a] + p[2][a]) / 3.);
        let aire = 0.5 * longueur(croix(sous(p[1], p[0]), sous(p[2], p[0])));
        for (k, s) in t.iter().enumerate() {
            let cle = [s[0], s[1], s[2], s[3], s[4], s[5], s[11] + 0.].map(f32::to_bits);
            let rang = *rangs.entry(cle).or_insert_with(|| {
                points.push(Point::default());
                points.len() - 1
            });
            points[rang].places.push(3 * i + k);
            if aire < 1e-10 {
                continue;
            }
            // Rentrer d’un centimètre vers le centre de la face.
            let vers = sous(g, p[k]);
            let m = min(0.33, 0.012 / max(longueur(vers), 1e-6));
            points[rang].essais.push(Essai {
                aire,
                p: plus(p[k], fois(vers, m)),
            });
        }
    }
    if points.is_empty() {
        return Ok(());
    }
    if ecrans.is_empty() {
        return Err("Abri sans aucun écran".into());
    }
    let arbre = Arbre::nouveau(&ecrans);
    let directions = spirale();
    let ouvriers = thread::available_parallelism().map_or(1, usize::from);
    let lot = points.len().div_ceil(ouvriers);
    let normales: Vec<V> = points
        .iter()
        .map(|p| trois(&sommets[p.places[0]], 3))
        .collect();
    let mut abris = vec![0_f32; points.len()];
    thread::scope(|s| {
        let lots = points.chunks_mut(lot).zip(normales.chunks(lot));
        for ((points, normales), abris) in lots.zip(abris.chunks_mut(lot)) {
            let (arbre, directions) = (&arbre, &directions);
            s.spawn(move || {
                for ((p, &n), abri) in points.iter_mut().zip(normales).zip(abris) {
                    *abri = part(arbre, directions, p, n, portee);
                }
            });
        }
    });
    for (p, abri) in points.iter().zip(abris) {
        for &i in &p.places {
            sommets[i][9] = abri;
        }
    }
    Ok(())
}
