//! Marseille : ce qui quitte les lots d'objets pour l'archive du bâti. Les îlots BD TOPO, les volumes simples que le
//! tour du Vieux-Port remplace, les arbres de ville et les repères que la coupe des objets ne laisse jamais voir.
use super::releve::Fiche;
use crate::circuit::{Parcours, max, min};
use crate::decor::noyau::Decor;
use crate::decor::{Nappe, Objet};
use ferro::fmath::hypot2;
use std::collections::{HashMap, HashSet};
use std::f64::consts::PI;

/// La coupe des objets est à 622 m, plus le rayon de leur lot.
const JAMAIS_VU: f64 = 700.;

/// Pied enterré de 50 cm, hauteur, cap, largeur relative, graine et genre d'un arbre de ville.
pub type Arbre = [f64; 8];
#[derive(Clone, Debug, Default)]
pub struct Ville {
    /// Rangs des objets retirés des lots.
    pub retires: HashSet<u32>,
    /// Rangs des repères lointains, dans l'ordre des lots.
    pub reperes: Vec<u32>,
    pub arbres: Vec<Arbre>,
}

/// Boîtes sans façade du Web que le bâti natif remplace : rangée du quai, Panier, hôtel de ville, Joliette, forts,
/// musée et palais du Pharo. Restent le quai, l'Ombrière, les bateaux et la passerelle du fort.
fn volume_remplace(o: &Objet) -> bool {
    if o.collision.is_some_and(|c| !c.is_empty())
        || o.arbre_ville.is_some()
        || !["box", "bevel", "sphere"].contains(&&*o.forme)
    {
        return false;
    }
    let [x, _, z] = o.p;
    let pres = |cx: f64, cz: f64, r: f64| hypot2(x - cx, z - cz) < r;
    if x > -700. && x < 260. && z > -700. && z < 39. {
        return true;
    }
    if pres(-1004., -59., 62.) {
        return o.s[0] != 76.;
    }
    if pres(-940., 70., 40.) {
        return o.mat == 23.125 && o.s[0] < 60.;
    }
    pres(-898., 567., 66.) && [23.125, 23.].contains(&o.mat)
        || pres(-1222., 226., 62.) && [13.2, 23.875, 22.125].contains(&o.mat)
}
struct Emprise {
    points: Vec<[f64; 2]>,
    crete: f64,
    rayon: f64,
    x: f64,
    z: f64,
}
impl Emprise {
    fn nouvelle(f: &Fiche) -> Self {
        let points: Vec<_> = (f.sommets.iter())
            .map(|p| [(f.x + p[0]) / 100., (f.z + p[1]) / 100.])
            .collect();
        let (x, z) = (f.x / 100., f.z / 100.);
        Self {
            rayon: (points.iter())
                .fold(f64::NEG_INFINITY, |r, p| max(r, hypot2(p[0] - x, p[1] - z))),
            points,
            crete: f.y1.map_or(f64::NAN, |y| y / 100.),
            x,
            z,
        }
    }
    /// Un arbre dans un mur, sous la terrasse d'un fort ou dans un immeuble.
    fn gene(&self, [x, y, z]: [f64; 3]) -> bool {
        if hypot2(x - self.x, z - self.z) > self.rayon + 2. {
            return false;
        }
        let (mut dans, n) = (false, self.points.len());
        for i in 0..n {
            let ([ax, az], [bx, bz]) = (self.points[i], self.points[(i + n - 1) % n]);
            let (dx, dz) = (bx - ax, bz - az);
            let k = max(
                0.,
                min(1., ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)),
            );
            if hypot2(x - ax - k * dx, z - az - k * dz) < 1.8 {
                return true;
            }
            if (az > z) != (bz > z) && x < dx * (z - az) / dz + ax {
                dans = !dans;
            }
        }
        dans && !(y + 0.5 > self.crete - 1.2)
    }
}

/// Trie les objets du décor de Marseille. `complement` : les ouvrages du tour du Vieux-Port.
pub fn trier(c: &Parcours, decor: &Decor, complement: &[Fiche]) -> Ville {
    let vers_axe = |x: f64, z: f64| {
        (0..c.n).fold(f64::INFINITY, |d, i| min(d, hypot2(c.x[i] - x, c.z[i] - z)))
    };
    let mut v = Ville::default();
    for &rang in decor.lots.iter().flat_map(|l| &l.objets) {
        let o = &decor.objets[rang as usize];
        if o.architecture == Some("marseille-bati") {
            v.retires.insert(rang);
            continue;
        }
        if let Some(essence) = o.arbre_ville.filter(|e| !e.is_empty()) {
            // Genre 1 : épicéa serré en fuseau, qui tient lieu de cyprès de Provence. Genre .5 : pin, silhouette du
            // chêne (cap sous π), vert en toute saison. Genre 0 et cap au-dessus de π : hêtre (platane).
            let (cypres, pin) = (essence == "conifere", essence == "pin");
            let cap = (o.r[1] % PI + PI) % PI + if cypres || pin { 0. } else { PI };
            v.arbres.push([
                o.p[0],
                o.p[1] - o.s[1] / 2. - 0.5,
                o.p[2],
                o.s[1] + 0.5,
                cap,
                if cypres {
                    0.16
                } else {
                    min(0.98, o.s[0] / o.s[1])
                },
                (o.p[0] * 0.731 + o.p[2] * 0.377).abs() % 1.,
                if cypres {
                    1.
                } else if pin {
                    0.5
                } else {
                    0.
                },
            ]);
            v.retires.insert(rang);
            continue;
        }
        if volume_remplace(o) {
            v.retires.insert(rang);
            continue;
        }
        let heurte = o.collision.is_some_and(|c| !c.is_empty());
        if o.forme.is_empty() || heurte || vers_axe(o.p[0], o.p[2]) <= JAMAIS_VU {
            continue;
        }
        v.retires.insert(rang);
        v.reperes.push(rang);
    }
    // Aucun arbre dans un mur, sous la terrasse d'un fort ni dans un immeuble.
    let emprises: Vec<_> = complement.iter().map(Emprise::nouvelle).collect();
    v.arbres
        .retain(|a| !emprises.iter().any(|e| e.gene([a[0], a[1], a[2]])));
    v
}

const CASE: f64 = 12.;
/// Terrain réellement dessiné : nappes de terrain, accotements et soutènements, sans l'eau ni le panorama.
pub struct TerrainDessine {
    triangles: Vec<[f64; 9]>,
    cases: HashMap<i64, Vec<u32>>,
}
impl TerrainDessine {
    pub fn nouveau(nappes: &[Nappe]) -> Self {
        let mut t = Self {
            triangles: Vec::new(),
            cases: HashMap::new(),
        };
        for n in nappes {
            let s = &n.sommets;
            if n.indices.is_empty() || s.get(9) == Some(&12.) || n.genre == "panorama" {
                continue;
            }
            for coins in n.indices.as_chunks::<3>().0 {
                let mut p = [0.; 9];
                for (k, &i) in coins.iter().enumerate() {
                    for a in 0..3 {
                        p[3 * k + a] = s
                            .get(13 * i as usize + a)
                            .copied()
                            .map_or(f64::NAN, f64::from);
                    }
                }
                if ((p[5] - p[8]) * (p[0] - p[6]) + (p[6] - p[3]) * (p[2] - p[8])).abs() < 1e-6 {
                    continue;
                }
                let case = |v: f64| (v / CASE).floor() as i64;
                let (x0, x1) = (
                    case(min(min(p[0], p[3]), p[6])),
                    case(max(max(p[0], p[3]), p[6])),
                );
                let (z0, z1) = (
                    case(min(min(p[2], p[5]), p[8])),
                    case(max(max(p[2], p[5]), p[8])),
                );
                let rang = t.triangles.len() as u32;
                t.triangles.push(p);
                for x in x0..=x1 {
                    for z in z0..=z1 {
                        t.cases.entry(x * 65536 + z).or_default().push(rang);
                    }
                }
            }
        }
        t
    }
    /// Plus haute surface à la verticale d'un point.
    pub fn hauteur(&self, x: f64, z: f64) -> Option<f64> {
        let cle = (x / CASE).floor() as i64 * 65536 + (z / CASE).floor() as i64;
        let mut y = f64::NEG_INFINITY;
        for &rang in self.cases.get(&cle).into_iter().flatten() {
            let [ax, ay, az, bx, by, bz, cx, cy, cz] = self.triangles[rang as usize];
            let det = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
            let u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / det;
            let v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / det;
            if u >= -1e-6 && v >= -1e-6 && u + v <= 1. + 1e-6 {
                y = max(y, u * ay + v * by + (1. - u - v) * cy);
            }
        }
        (y > f64::NEG_INFINITY).then_some(y)
    }
}
