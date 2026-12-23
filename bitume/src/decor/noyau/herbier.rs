//! Surface réellement libre pour l'herbe et la petite faune : triangles du sol, moins l'eau, la route, les obstacles et
//! les couches qui les recouvrent. Le découpage n'emploie que les quatre opérations et des comparaisons.
use super::super::calcul::{Vecteur, dans_couvert, maximum, minimum};
use super::super::nappe::PAS;
use super::super::{Limites, Masque, Nappe, Objet};
use super::amenagement::Enceinte;
use crate::circuit::{Parcours, max, min};
use std::collections::HashMap;
use std::f64::consts::PI;
use std::sync::Arc;

const EPS: f64 = 1e-7;
const MAILLE: f64 = 32.;

/// Boîte horizontale : x0, x1, z0, z1.
type Boite = [f64; 4];
fn boite(points: &[Vecteur]) -> Boite {
    let axe = |k: usize| points.iter().map(move |p| p[k]);
    [
        axe(0).fold(f64::INFINITY, min),
        axe(0).fold(f64::NEG_INFINITY, max),
        axe(2).fold(f64::INFINITY, min),
        axe(2).fold(f64::NEG_INFINITY, max),
    ]
}
/// Rangs des boîtes qui touchent chaque case de 32 m, dans l'ordre d'insertion.
#[derive(Clone, Debug, Default)]
struct Cases(HashMap<(i32, i32), Vec<u32>>);
impl Cases {
    fn neuves<'a>(boites: impl Iterator<Item = &'a Boite>) -> Self {
        let mut cases = Self::default();
        for (k, b) in boites.enumerate() {
            for cle in Self::plage(b) {
                cases.0.entry(cle).or_default().push(k as u32);
            }
        }
        cases
    }
    fn plage(b: &Boite) -> impl Iterator<Item = (i32, i32)> + use<> {
        let [x0, x1, z0, z1] = b.map(|v| (v / MAILLE).floor() as i32);
        (x0..=x1).flat_map(move |x| (z0..=z1).map(move |z| (x, z)))
    }
}
fn se_touchent(a: &Boite, b: &Boite) -> bool {
    a[0] < b[1] - EPS && a[1] > b[0] + EPS && a[2] < b[3] - EPS && a[3] > b[2] + EPS
}

/// Plan d'un triangle : y = h + dx·x + dz·z.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Plan {
    pub dx: f64,
    pub dz: f64,
    pub h: f64,
    pub normale: Vecteur,
    pub longueur: f64,
}
/// Triangle du sol, orienté dans le plan horizontal.
struct Face {
    points: [Vecteur; 3],
    dx: f64,
    dz: f64,
    h: f64,
    longueur: f64,
    boite: Boite,
    vegetalisable: bool,
}
/// Face où l'herbe pousse.
struct Source {
    face: usize,
    plan: Plan,
    couleur: Vecteur,
    genre: &'static str,
}
#[derive(Clone, Debug, PartialEq)]
pub struct TriangleHerbe {
    pub points: [Vecteur; 3],
    pub couleur: Vecteur,
    /// `terrain` ou `accotement`.
    pub genre: &'static str,
    pub aire: f64,
    pub plan: Plan,
    pub boite: Boite,
    /// Rang du triangle du sol d'où vient le morceau.
    pub source: u32,
}
#[derive(Clone, Debug)]
pub struct Herbier {
    pub triangles: Vec<TriangleHerbe>,
    pub aire_brute: f64,
    pub aire: f64,
    pub aire_accotements: f64,
    pub aire_terrain: f64,
    /// Triangles du sol lus, et zones refusées.
    pub sources: usize,
    pub masques: usize,
    /// Géométrie lue : deux saisons d'un même décor ont la même.
    pub empreinte: String,
    cases: Arc<Cases>,
}
/// Herbe sous un point.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Surface {
    pub y: f64,
    pub normale: Vecteur,
    pub couleur: Vecteur,
    pub genre: &'static str,
    /// Rayon où les brins restent sur le même triangle, 20 cm au plus.
    pub rayon_pied: f64,
}

/// Aire signée doublée d'un polygone, vu de dessus.
fn aire2(p: &[Vecteur]) -> f64 {
    let mut s = 0.;
    for (q, a) in p.iter().enumerate() {
        let b = p[(q + 1) % p.len()];
        // Deux arrondis : la différence des produits n'est jamais formée seule.
        s = s + a[0] * b[2] - b[0] * a[2];
    }
    s
}

struct Lecture {
    faces: Vec<Face>,
    /// Triangles des nappes lues, faces écartées comprises.
    total: usize,
    sources: Vec<Source>,
    masques: Vec<Vec<Vecteur>>,
    boites_masques: Vec<Boite>,
    eau: Option<f64>,
}
/// Ce que l'herbe évite.
pub(super) struct Entree<'a, I> {
    pub c: &'a Parcours,
    pub nappes: &'a [Nappe],
    pub objets: I,
    pub limites: Limites<'a>,
    pub enceinte: Enceinte,
    pub eau: Option<f64>,
}

impl Lecture {
    fn nouvelle<'a>(e: Entree<'a, impl Iterator<Item = &'a Objet>>) -> Self {
        let mut l = Self {
            faces: Vec::new(),
            total: 0,
            sources: Vec::new(),
            masques: Vec::new(),
            boites_masques: Vec::new(),
            eau: e.eau.filter(|v| v.is_finite()),
        };
        for n in e.nappes {
            if !n.horizon && n.genre != "soutenement" {
                l.lire_nappe(e.c, n);
            }
        }
        l.masquer_route(&e);
        for o in e.objets {
            l.masquer_objet(e.c, o);
        }
        l
    }
    fn lire_nappe(&mut self, c: &Parcours, n: &Nappe) {
        self.total += n.indices.len() / 3;
        let mut herbe = vec![false; n.indices.len() / 3];
        for &t in &n.herbe {
            if let Some(h) = herbe.get_mut(t as usize / 3) {
                *h = true;
            }
        }
        for (t, herbe) in n.indices.chunks_exact(3).zip(herbe) {
            let s = [0, 1, 2].map(|k| &n.sommets[t[k] as usize * PAS..][..PAS]);
            let [mut a, b, mut d] = s.map(|s| [0, 1, 2].map(|k| f64::from(s[k])));
            if aire2(&[a, b, d]) < 0. {
                std::mem::swap(&mut a, &mut d);
            }
            let (ux, uz, vx, vz) = (b[0] - a[0], b[2] - a[2], d[0] - a[0], d[2] - a[2]);
            let det = ux * vz - uz * vx;
            if det.abs() < 0.00001 {
                continue;
            }
            let (uy, vy) = (b[1] - a[1], d[1] - a[1]);
            let dx = (uy * vz - vy * uz) / det;
            let dz = (ux * vy - vx * uy) / det;
            let longueur = c.maths.hypot3(dx, 1., dz);
            let h = a[1] - dx * a[0] - dz * a[2];
            let vegetalisable = herbe && 1. / longueur >= 0.62;
            if vegetalisable {
                self.sources.push(Source {
                    face: self.faces.len(),
                    plan: Plan {
                        dx,
                        dz,
                        h,
                        normale: [-dx / longueur, 1. / longueur, -dz / longueur],
                        longueur,
                    },
                    couleur: [10, 11, 12]
                        .map(|k| s.iter().fold(0., |somme, s| somme + f64::from(s[k]) / 3.)),
                    genre: n.genre,
                });
            }
            let points = [a, b, d];
            self.faces.push(Face {
                points,
                dx,
                dz,
                h,
                longueur,
                boite: boite(&points),
                vegetalisable,
            });
        }
    }
    fn masquer(&mut self, mut points: Vec<Vecteur>) {
        if aire2(&points) < 0. {
            points.reverse();
        }
        self.boites_masques.push(boite(&points));
        self.masques.push(points);
    }
    fn masquer_route<I>(&mut self, e: &Entree<I>) {
        let (c, m, w) = (e.c, e.c.maths, e.c.largeur / 2.);
        for i in 0..c.n {
            let j = (i + 1) % c.n;
            let (si, sj) = (i as f64 * c.pas, j as f64 * c.pas);
            let s = c.ecart(0., si);
            let couvert = dans_couvert(c, si, 25.);
            let paddock = s > e.enceinte.debut - 20. && s < e.enceinte.fin + 20.;
            let limite = |v: &[f64]| max(v[i], v[j]) + 32.;
            let gauche = if couvert {
                limite(e.limites.g)
            } else {
                w + 1.24
            };
            let droite = if couvert {
                limite(e.limites.d)
            } else {
                let bord = max(c.bord_stands(si, 1.), c.bord_stands(sj, 1.));
                max(if paddock { w + 28. } else { w + 1.24 }, bord + 0.25)
            };
            let p = |k: usize, d: f64| {
                let a = c.cap.lire(k);
                [c.x.lire(k) - m.sin(a) * d, 0., c.z.lire(k) + m.cos(a) * d]
            };
            self.masquer(vec![
                p(i, -gauche),
                p(i, droite),
                p(j, droite),
                p(j, -gauche),
            ]);
            if let Some(v) = &c.stands
                && v.cote < 0.
                && si < v.fin
                && (i as f64 + 1.) * c.pas > v.debut
            {
                let [a0, a1] = c.bande_stands(si);
                let [b0, b1] = c.bande_stands((i as f64 + 1.) * c.pas);
                self.masquer(vec![
                    p(i, a0 - 0.25),
                    p(i, a1 + 0.25),
                    p(j, b1 + 0.25),
                    p(j, b0 - 0.25),
                ]);
            }
        }
    }
    fn masquer_objet(&mut self, c: &Parcours, o: &Objet) {
        if let Some(triangles) = &o.triangles_masque {
            for t in triangles.iter() {
                self.masquer(t.to_vec());
            }
            return;
        }
        let mat = (o.mat + 0.01).floor();
        let heurte = o.collision.is_some_and(|g| g != "poutre");
        if o.masque_herbier.is_none() && !heurte && mat != 9. && mat != 23. && mat != 13. {
            return;
        }
        let m = c.maths;
        let a = -o.r[1];
        let (co, si) = (m.cos(a), m.sin(a));
        let (hx, hz) = (o.s[0] / 2. + 0.10, o.s[2] / 2. + 0.10);
        let rond = o.masque_herbier == Some(Masque::Cylindre)
            || matches!(&*o.forme, "cylinder" | "sphere" | "octa");
        self.masquer(if rond {
            (0..8)
                .map(|k| {
                    let t = f64::from(k) * PI / 4.;
                    [
                        o.p[0] + m.cos(t) * hx * 1.08,
                        0.,
                        o.p[2] + m.sin(t) * hz * 1.08,
                    ]
                })
                .collect()
        } else {
            [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]]
                .map(|[x, z]| [o.p[0] + co * x - si * z, 0., o.p[2] + si * x + co * z])
                .to_vec()
        });
    }
    /// Deux voies de 32 bits sur la géométrie et les genres, sans les couleurs que la saison change.
    fn empreinte(&self) -> String {
        let (mut a, mut b) = (0x811c_9dc5_u32, 0x2545_f491_u32);
        let mut meler = |v: u32, decalage: u32| {
            a = (a ^ v).wrapping_mul(0x0100_0193);
            b = (b ^ v).wrapping_mul(0x5bd1_e995);
            b ^= b >> decalage;
        };
        let mut suite = |mots: &mut dyn Iterator<Item = u32>| {
            let mut n = 0_u32;
            for v in mots {
                meler(v, 15);
                n += 1;
            }
            meler(n, 13);
        };
        let doubles = |v: f64| {
            let bits = v.to_bits();
            [bits as u32, (bits >> 32) as u32]
        };
        let positions = self.faces.iter().flat_map(|f| f.points).flatten();
        let blancs = 9 * (self.total - self.faces.len());
        suite(&mut (positions.chain(std::iter::repeat_n(0., blancs))).flat_map(doubles));
        suite(&mut self.sources.iter().map(|s| s.face as u32));
        let masques = self.masques.iter().flatten();
        suite(&mut masques.flat_map(|p| [p[0], p[2]]).flat_map(doubles));
        let mut fin = 0;
        suite(&mut std::iter::once(0).chain(self.masques.iter().map(|m| {
            fin += m.len() as u32;
            fin
        })));
        suite(&mut doubles(self.eau.unwrap_or(f64::NAN)).into_iter());
        for s in &self.sources {
            let v = (s.genre.bytes()).fold(0x9e37_79b9_u32, |v, o| {
                (v ^ u32::from(o)).wrapping_mul(0x0100_0193)
            });
            meler(v, 15);
        }
        let (n, masques) = (self.faces.len(), self.masques.len());
        format!("{a:x}:{b:x}:{n}:{masques}")
    }
}

/// Côté gardé d'une découpe.
#[derive(Clone, Copy)]
enum Coupe {
    /// Au-dessus de l'eau.
    Eau(f64),
    /// À gauche de l'arête horizontale a→b.
    Arete([f64; 4]),
    /// Sous un autre plan, au jeu près : écart en h, dx, dz et jeu.
    Dessus([f64; 4]),
}
impl Coupe {
    fn distance(self, p: Vecteur) -> f64 {
        match self {
            Self::Eau(y) => p[1] - y - 0.08,
            Self::Arete([ax, az, bx, bz]) => (bx - ax) * (p[2] - az) - (bz - az) * (p[0] - ax),
            Self::Dessus([dh, dx, dz, jeu]) => dh + dx * p[0] + dz * p[2] - jeu,
        }
    }
}
type Morceau = std::ops::Range<usize>;
/// Polygones en cours, bout à bout dans une même réserve vidée à chaque source.
#[derive(Default)]
struct Decoupe {
    points: Vec<Vecteur>,
    morceaux: Vec<Morceau>,
    suivants: Vec<Morceau>,
}
impl Decoupe {
    fn couper(&mut self, src: &Morceau, garder: bool, coupe: Coupe) -> Morceau {
        let debut = self.points.len();
        if src.len() < 3 {
            return debut..debut;
        }
        let signe = if garder { 1. } else { -1. };
        let mut a = self.points[src.end - 1];
        let mut da = coupe.distance(a) * signe;
        for q in src.clone() {
            let b = self.points[q];
            let db = coupe.distance(b) * signe;
            if (da >= -EPS) != (db >= -EPS) {
                let t = da / (da - db);
                (self.points).push(std::array::from_fn(|k| a[k] + (b[k] - a[k]) * t));
            }
            if db >= -EPS {
                self.points.push(b);
            }
            (a, da) = (b, db);
        }
        debut..self.points.len()
    }
    fn aire(&self, m: &Morceau) -> f64 {
        aire2(&self.points[m.clone()]).abs()
    }
    /// Garde dans `suivants` ce qui sort du masque convexe.
    fn retirer(&mut self, src: Morceau, masque: &[Vecteur]) {
        let aretes = (0..masque.len()).map(|i| {
            let (a, b) = (masque[i], masque[(i + 1) % masque.len()]);
            Coupe::Arete([a[0], a[2], b[0], b[2]])
        });
        let mut commun = src.clone();
        for arete in aretes.clone() {
            if commun.len() < 3 {
                break;
            }
            commun = self.couper(&commun, true, arete);
        }
        if commun.len() < 3 || self.aire(&commun) < 0.002 {
            self.suivants.push(src);
            return;
        }
        if self.aire(&commun) >= self.aire(&src) - 0.002 {
            return;
        }
        let mut dedans = src;
        for arete in aretes {
            if dedans.len() < 3 {
                break;
            }
            let dehors = self.couper(&dedans, false, arete);
            if dehors.len() >= 3 && self.aire(&dehors) > 0.002 {
                self.suivants.push(dehors);
            }
            dedans = self.couper(&dedans, true, arete);
        }
    }
    fn retirer_partout(&mut self, masque: &[Vecteur]) {
        self.suivants.clear();
        for m in std::mem::take(&mut self.morceaux) {
            self.retirer(m, masque);
        }
        std::mem::swap(&mut self.morceaux, &mut self.suivants);
    }
}

/// Morceau d'herbe : rang de sa source, sommets et aire.
type Libre = (usize, [Vecteur; 3], f64);

fn decouper(l: &Lecture) -> Vec<Libre> {
    let cases_masques = Cases::neuves(l.boites_masques.iter());
    let cases_faces = Cases::neuves(l.faces.iter().map(|f| &f.boite));
    let mut vus_masques = vec![0_u32; l.masques.len()];
    let mut vus_faces = vec![0_u32; l.faces.len()];
    let mut d = Decoupe::default();
    let mut candidats = Vec::new();
    let mut libres = Vec::new();
    for (q, source) in l.sources.iter().enumerate() {
        let (tour, s) = (q as u32 + 1, source.face);
        let f = &l.faces[s];
        let mut chercher = |cases: &Cases, vus: &mut [u32], boite: &dyn Fn(usize) -> Boite| {
            candidats.clear();
            for cle in Cases::plage(&f.boite) {
                for &id in cases.0.get(&cle).into_iter().flatten() {
                    let vu = &mut vus[id as usize];
                    if *vu != tour {
                        *vu = tour;
                        if se_touchent(&f.boite, &boite(id as usize)) {
                            candidats.push(id as usize);
                        }
                    }
                }
            }
            std::mem::take(&mut candidats)
        };
        let masques = chercher(&cases_masques, &mut vus_masques, &|k| l.boites_masques[k]);
        let couches = chercher(&cases_faces, &mut vus_faces, &|k| l.faces[k].boite);
        d.points.clear();
        d.points.extend(f.points);
        d.morceaux.clear();
        match l.eau {
            Some(eau) => {
                let m = d.couper(&(0..3), true, Coupe::Eau(eau));
                if m.len() >= 3 {
                    d.morceaux.push(m);
                }
            }
            None => d.morceaux.push(0..3),
        }
        for k in masques {
            if d.morceaux.is_empty() {
                break;
            }
            d.retirer_partout(&l.masques[k]);
        }
        for k in couches {
            if d.morceaux.is_empty() {
                break;
            }
            if k == s {
                continue;
            }
            let autre = &l.faces[k];
            let (dh, dx, dz) = (autre.h - f.h, autre.dx - f.dx, autre.dz - f.dz);
            if autre.vegetalisable && dx.abs() + dz.abs() < 1e-8 && dh.abs() < 0.0005 && k > s {
                continue;
            }
            let debut = d.points.len();
            d.points.extend(autre.points);
            let jeu = if autre.vegetalisable { 0.0005 } else { -0.0005 };
            let m = d.couper(&(debut..debut + 3), true, Coupe::Dessus([dh, dx, dz, jeu]));
            let mut couvre = [[0.; 3]; 4];
            let n = m.len();
            couvre[..n].copy_from_slice(&d.points[m]);
            if n < 3 || !(aire2(&couvre[..n]).abs() > 0.002) {
                continue;
            }
            d.retirer_partout(&couvre[..n]);
        }
        for m in &d.morceaux {
            let p = &d.points[m.clone()];
            for k in 1..p.len() - 1 {
                let t = [p[0], p[k], p[k + 1]];
                let aire = aire2(&t).abs() / 2. * f.longueur;
                if aire >= 0.02 {
                    libres.push((q, t, aire));
                }
            }
        }
    }
    libres
}

impl Herbier {
    /// `ancien` : herbier d'une autre saison, dont le découpage sert encore si la géométrie n'a pas changé.
    pub(super) fn nouveau<'a>(
        e: Entree<'a, impl Iterator<Item = &'a Objet>>,
        ancien: Option<&Self>,
    ) -> Self {
        let l = Lecture::nouvelle(e);
        let empreinte = l.empreinte();
        let ancien = ancien.filter(|a| a.empreinte == empreinte);
        let libres = match ancien {
            Some(a) => {
                let rangs: HashMap<_, _> = (l.sources.iter().enumerate())
                    .map(|(q, s)| (s.face as u32, q))
                    .collect();
                (a.triangles.iter())
                    .map(|t| (rangs[&t.source], t.points, t.aire))
                    .collect()
            }
            None => decouper(&l),
        };
        let aire_brute = l.sources.iter().fold(0., |somme, s| {
            let f = &l.faces[s.face];
            somme + aire2(&f.points).abs() / 2. * f.longueur
        });
        let (mut aire_accotements, mut aire_terrain) = (0., 0.);
        let triangles: Vec<_> = libres
            .into_iter()
            .map(|(q, points, aire)| {
                let s = &l.sources[q];
                if s.genre == "accotement" {
                    aire_accotements += aire;
                } else {
                    aire_terrain += aire;
                }
                TriangleHerbe {
                    points,
                    couleur: s.couleur,
                    genre: s.genre,
                    aire,
                    plan: s.plan,
                    boite: [
                        minimum(&points.map(|p| p[0])),
                        maximum(&points.map(|p| p[0])),
                        minimum(&points.map(|p| p[2])),
                        maximum(&points.map(|p| p[2])),
                    ],
                    source: s.face as u32,
                }
            })
            .collect();
        let cases = match ancien {
            Some(a) => a.cases.clone(),
            None => Arc::new(Cases::neuves(triangles.iter().map(|t| &t.boite))),
        };
        Self {
            aire_brute,
            aire: aire_accotements + aire_terrain,
            aire_accotements,
            aire_terrain,
            sources: l.sources.len(),
            masques: l.masques.len(),
            empreinte,
            cases,
            triangles,
        }
    }
    /// Herbe la plus haute sous (x, z).
    pub fn surface(&self, x: f64, z: f64) -> Option<Surface> {
        let cle = [x, z].map(|v| (v / MAILLE).floor() as i32);
        let (mut meilleur, mut y) = (None, f64::NEG_INFINITY);
        for &k in self.cases.0.get(&(cle[0], cle[1]))? {
            let t = &self.triangles[k as usize];
            let [a, b, c] = t.points;
            let (abx, abz, acx, acz) = (b[0] - a[0], b[2] - a[2], c[0] - a[0], c[2] - a[2]);
            let det = abx * acz - abz * acx;
            let u = ((x - a[0]) * acz - (z - a[2]) * acx) / det;
            let v = (abx * (z - a[2]) - abz * (x - a[0])) / det;
            if u < -1e-6 || v < -1e-6 || u + v > 1.000001 {
                continue;
            }
            let h = t.plan.h + t.plan.dx * x + t.plan.dz * z;
            if h > y {
                (meilleur, y) = (Some(t), h);
            }
        }
        let t = meilleur?;
        let rayon_pied = (0..3).fold(0.2, |rayon, j| {
            let (a, b) = (t.points[j], t.points[(j + 1) % 3]);
            let (dx, dz) = (b[0] - a[0], b[2] - a[2]);
            let ecart = (dx * (z - a[2]) - dz * (x - a[0])).abs();
            min(rayon, ecart / max(0.0001, (dx * dx + dz * dz).sqrt()))
        });
        Some(Surface {
            y,
            normale: t.plan.normale,
            couleur: t.couleur,
            genre: t.genre,
            rayon_pied,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn carre(cote: f64) -> Vec<Vecteur> {
        vec![
            [0., 0., 0.],
            [cote, 0., 0.],
            [cote, 0., cote],
            [0., 0., cote],
        ]
    }
    #[test]
    fn un_masque_au_milieu_laisse_le_tour() {
        let mut d = Decoupe {
            points: carre(10.),
            ..Default::default()
        };
        d.morceaux.push(0..4);
        let masque: Vec<_> = carre(2.)
            .iter()
            .map(|p| [p[0] + 4., 0., p[2] + 4.])
            .collect();
        d.retirer_partout(&masque);
        let reste: f64 = d.morceaux.iter().map(|m| d.aire(m) / 2.).sum();
        assert!((reste - 96.).abs() < 1e-9);
    }
    #[test]
    fn un_masque_plus_grand_efface_tout() {
        let mut d = Decoupe {
            points: carre(2.),
            ..Default::default()
        };
        d.morceaux.push(0..4);
        d.retirer_partout(&carre(5.));
        assert!(d.morceaux.is_empty());
    }
}
