//! Faces du bâti, rangées par anneau de portée et par case.
use super::{Immeuble, P2, P3};
use crate::circuit::{arrondi, max, min};
use ferro::fmath::hypot3;
use std::collections::HashMap;

/// Même pas que les lots d'objets du décor.
const CASE: f64 = 84.;

pub(super) mod anneau {
    pub const VOLUMES: usize = 0;
    pub const DETAIL: usize = 1;
    pub const REPERES: usize = 2;
}
pub(super) mod partie {
    pub const MUR: u32 = 0;
    pub const TUILES: u32 = 1;
    pub const PLAT: u32 = 2;
    pub const SAILLIE: u32 = 3;
}
pub(super) mod saillie {
    pub const GENOISE: u32 = 0;
    pub const CORNICHE: u32 = 1;
    pub const BANDEAU: u32 = 2;
    pub const DALLE: u32 = 4;
    pub const STORE: u32 = 6;
    pub const SOUCHE: u32 = 8;
    pub const ACROTERE: u32 = 9;
    pub const EDICULE: u32 = 10;
    pub const REPERE: u32 = 11;
    pub const EMISSIF: u32 = 13;
    pub const ALLEGE: u32 = 14;
    pub const COIFFE: u32 = 15;
}
/// Triangle ou quadrilatère posé.
#[derive(Clone, Debug)]
pub(super) struct Face {
    pub im: usize,
    pub points: Vec<P3>,
    pub n: P3,
    pub partie: u32,
    /// Nature du mur et vis-à-vis, ou genre de la saillie.
    pub drapeaux: u32,
    /// Longueur du mur ou du rampant.
    pub l: f64,
    pub uv: Vec<P2>,
}
/// Ce qu'une face lit de celui qui la porte : un immeuble, ou la fiche d'un repère lointain.
#[derive(Clone, Copy, Debug)]
pub(super) struct Porteur {
    pub indice: usize,
    pub lointain: bool,
    pub cx: f64,
    pub cz: f64,
}
impl From<&Immeuble> for Porteur {
    fn from(im: &Immeuble) -> Self {
        Self {
            indice: im.indice,
            lointain: im.lointain,
            cx: im.cx,
            cz: im.cz,
        }
    }
}
/// Case d'un lot : celle de l'immeuble, trois fois plus large sur l'autre rive, ou celle d'un repère.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub(super) enum Case {
    Proche(i64, i64),
    Lointaine(i64, i64),
    Repere(i64, i64),
}
#[derive(Default)]
pub(super) struct Faces {
    /// Lots de chaque anneau, dans l'ordre de leur première face.
    pub anneaux: [Vec<Vec<Face>>; 3],
    rangs: [HashMap<Case, usize>; 3],
    /// Boîtes des saillies horizontales déjà posées, par cote au double centimètre.
    plats: HashMap<i64, Vec<([f64; 4], usize)>>,
    pub triangles: [usize; 3],
}
impl Faces {
    /// Pose une face, sauf si elle est dégénérée ou partagerait le plan d'une autre. `case` : celle d'un repère.
    #[allow(clippy::too_many_arguments)]
    pub fn poser(
        &mut self,
        mut anneau: usize,
        im: Porteur,
        points: Vec<P3>,
        partie: u32,
        drapeaux: u32,
        l: f64,
        uv: Vec<P2>,
        case: Option<Case>,
    ) -> Option<&mut Face> {
        let (a, b, c) = (*points.first()?, *points.get(1)?, *points.get(2)?);
        let sous = |p: P3, q: P3| [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
        let (u, v) = (sous(b, a), sous(c, a));
        let mut n = [
            u[1] * v[2] - u[2] * v[1],
            u[2] * v[0] - u[0] * v[2],
            u[0] * v[1] - u[1] * v[0],
        ];
        if let [_, _, _, d] = points[..] {
            // Normale de Newell : un quadrilatère garde son plan moyen.
            let w = sous(d, a);
            n = [
                n[0] + v[1] * w[2] - v[2] * w[1],
                n[1] + v[2] * w[0] - v[0] * w[2],
                n[2] + v[0] * w[1] - v[1] * w[0],
            ];
        }
        let l_n = hypot3(n[0], n[1], n[2]);
        if l_n < 1e-5 {
            return None;
        }
        if im.lointain && anneau == anneau::VOLUMES {
            anneau = anneau::REPERES;
        }
        // Aiguille de moins de 12 mm sous sa plus grande arête : le centimètre des positions la retournerait.
        if points.len() == 3 {
            let longueur = |p: P3| hypot3(p[0], p[1], p[2]);
            let arete = max(max(longueur(u), longueur(v)), longueur(sous(u, v)));
            if l_n < 0.012 * arete {
                return None;
            }
        }
        let n = n.map(|x| x / l_n);
        // Deux saillies horizontales d'immeubles différents peuvent tomber à la même cote au centimètre. La seconde
        // venue s'efface plutôt que de partager le plan de la première.
        if anneau == anneau::DETAIL && n[1].abs() > 0.99 {
            let borne = |k: usize, f: fn(f64, f64) -> f64, depart: f64| {
                points.iter().fold(depart, |m, p| f(m, p[k]))
            };
            let y = arrondi(a[1] * 50.) as i64;
            let boite = [
                borne(0, min, f64::INFINITY) - 0.03,
                borne(0, max, f64::NEG_INFINITY) + 0.03,
                borne(2, min, f64::INFINITY) - 0.03,
                borne(2, max, f64::NEG_INFINITY) + 0.03,
            ];
            for cote in [y - 1, y, y + 1] {
                for (o, autre) in self.plats.get(&cote).into_iter().flatten() {
                    if *autre != im.indice
                        && o[0] < boite[1]
                        && boite[0] < o[1]
                        && o[2] < boite[3]
                        && boite[2] < o[3]
                    {
                        return None;
                    }
                }
            }
            self.plats.entry(y).or_default().push((boite, im.indice));
        }
        let case = case.unwrap_or_else(|| {
            let cases = |pas: f64| {
                [
                    (im.cx / CASE / pas).floor() as i64,
                    (im.cz / CASE / pas).floor() as i64,
                ]
            };
            if im.lointain {
                let [i, j] = cases(3.);
                Case::Lointaine(i, j)
            } else {
                let [i, j] = [(im.cx / CASE).floor() as i64, (im.cz / CASE).floor() as i64];
                Case::Proche(i, j)
            }
        });
        let lots = &mut self.anneaux[anneau];
        let rang = *self.rangs[anneau].entry(case).or_insert_with(|| {
            lots.push(Vec::new());
            lots.len() - 1
        });
        self.triangles[anneau] += points.len() - 2;
        lots[rang].push(Face {
            im: im.indice,
            points,
            n,
            partie,
            drapeaux,
            l: if l.is_nan() { 0. } else { l },
            uv,
        });
        lots[rang].last_mut()
    }
    /// Saillie du détail, ou d'un autre anneau.
    pub fn saillie(
        &mut self,
        im: Porteur,
        points: Vec<P3>,
        genre: u32,
        l: f64,
        uv: Vec<P2>,
        anneau: usize,
    ) -> Option<&mut Face> {
        self.poser(anneau, im, points, partie::SAILLIE, genre, l, uv, None)
    }
    /// Boîte droite : quatre flancs et un dessus, sans fond (posée sur un toit).
    #[allow(clippy::too_many_arguments)]
    pub fn boite(
        &mut self,
        im: Porteur,
        centre: P2,
        u: P2,
        [demi_u, demi_v]: [f64; 2],
        [y0, y1]: [f64; 2],
        genre: u32,
        anneau: usize,
    ) {
        let v = [-u[1], u[0]];
        let coin = |[a, b]: [f64; 2], y: f64| {
            [
                centre[0] + u[0] * a * demi_u + v[0] * b * demi_v,
                y,
                centre[1] + u[1] * a * demi_u + v[1] * b * demi_v,
            ]
        };
        let tour = [[-1., -1.], [1., -1.], [1., 1.], [-1., 1.]];
        for i in 0..4 {
            let (p, q) = (tour[i], tour[(i + 1) % 4]);
            let l = if i % 2 == 1 { 2. * demi_v } else { 2. * demi_u };
            self.saillie(
                im,
                vec![coin(p, y0), coin(p, y1), coin(q, y1), coin(q, y0)],
                genre,
                0.,
                vec![[0., 0.], [0., y1 - y0], [l, y1 - y0], [l, 0.]],
                anneau,
            );
        }
        self.saillie(
            im,
            [0, 3, 2, 1].map(|i| coin(tour[i], y1)).to_vec(),
            genre,
            0.,
            vec![
                [0., 0.],
                [0., 2. * demi_v],
                [2. * demi_u, 2. * demi_v],
                [2. * demi_u, 0.],
            ],
            anneau,
        );
    }
}
