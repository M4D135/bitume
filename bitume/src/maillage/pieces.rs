//! Pièces d'un modèle et jeu entre celles qui se superposent.
use super::Sommet;
use super::calcul::*;
use std::collections::HashMap;
use std::collections::hash_map::Entry;
use std::hash::{BuildHasherDefault, Hash, Hasher};

/// Mélange de l'original pour les lieux, repris pour toutes les tables. Aucune
/// n'est parcourue : leur ordre interne ne change pas le résultat.
#[derive(Clone)]
pub(super) struct Hachage(u64);
impl Default for Hachage {
    fn default() -> Self {
        Self(1469598103934665603)
    }
}
impl Hasher for Hachage {
    fn finish(&self) -> u64 {
        self.0
    }
    fn write(&mut self, octets: &[u8]) {
        for &o in octets {
            self.write_u64(u64::from(o));
        }
    }
    fn write_i32(&mut self, v: i32) {
        self.write_u32(v as u32);
    }
    fn write_u32(&mut self, v: u32) {
        self.write_u64(u64::from(v));
    }
    fn write_u64(&mut self, v: u64) {
        let h = (self.0 ^ v).wrapping_mul(1099511628211);
        self.0 = h ^ (h >> 29);
    }
}
pub(super) type Table<K, V> = HashMap<K, V, BuildHasherDefault<Hachage>>;
pub(super) fn table<K, V>(places: usize) -> Table<K, V> {
    Table::with_capacity_and_hasher(places, BuildHasherDefault::default())
}
/// Rang d'une clé, numérotées dans l'ordre où elles arrivent. `neuve` est
/// appelé à la première rencontre.
pub(super) fn numeroter<K: Eq + Hash>(t: &mut Table<K, u32>, cle: K, neuve: impl FnOnce()) -> u32 {
    let suivant = t.len() as u32;
    match t.entry(cle) {
        Entry::Occupied(e) => *e.get(),
        Entry::Vacant(e) => {
            neuve();
            *e.insert(suivant)
        }
    }
}

/// Pièce d'un triangle plat.
pub const SANS_PIECE: u32 = u32::MAX;

/// Le modèle est fait de pièces sans lien entre elles. Un nœud réunit les
/// sommets d'un même endroit et d'un même groupe animé : le long d'une arête
/// vive il en porte plusieurs, un par normale.
pub struct Pieces {
    /// Sommet -> nœud.
    pub noeud: Vec<u32>,
    /// Nœud -> place.
    pub pos: Vec<P>,
    /// Triangle -> pièce.
    pub piece: Vec<u32>,
    pub nombre: u32,
}
impl Pieces {
    /// Les indices désignent tous un sommet.
    pub fn new(sommets: &[Sommet], indices: &[u32]) -> Self {
        let mut lieux = table(sommets.len());
        let mut pos = Vec::new();
        let noeud: Vec<u32> = sommets
            .iter()
            .map(|s| {
                let [x, y, z] = [s.x, s.y, s.z].map(|v| arrondi(v * 2e5));
                let lieu = (x, y, z, s.groupe.to_bits());
                numeroter(&mut lieux, lieu, || pos.push(p(s.x, s.y, s.z)))
            })
            .collect();
        let mut parent: Vec<u32> = (0..pos.len() as u32).collect();
        fn racine(parent: &mut [u32], mut x: u32) -> u32 {
            while parent[x as usize] != x {
                parent[x as usize] = parent[parent[x as usize] as usize];
                x = parent[x as usize];
            }
            x
        }
        let (triangles, _) = indices.as_chunks::<3>();
        let coins = |t: &[u32; 3]| t.map(|s| noeud[s as usize]);
        let plat = |[a, b, c]: [u32; 3]| a == b || b == c || a == c;
        for n in triangles.iter().map(coins).filter(|&n| !plat(n)) {
            let a = racine(&mut parent, n[0]);
            for autre in [n[1], n[2]] {
                let r = racine(&mut parent, autre);
                parent[r as usize] = a;
            }
        }
        let mut numero = vec![SANS_PIECE; pos.len()];
        let mut nombre = 0;
        let piece = triangles
            .iter()
            .map(coins)
            .map(|n| {
                if plat(n) {
                    return SANS_PIECE;
                }
                let rang = &mut numero[racine(&mut parent, n[0]) as usize];
                if *rang == SANS_PIECE {
                    *rang = nombre;
                    nombre += 1;
                }
                *rang
            })
            .collect();
        Self {
            noeud,
            pos,
            piece,
            nombre,
        }
    }
}

const PORTEE: f32 = 0.02;
struct Face {
    a: P,
    b: P,
    c: P,
    n: P,
    piece: u32,
}
/// Jeu entre une pièce et celles qui la recouvrent ou qu'elle recouvre, tournées
/// du même côté à 45° près. Au-delà de deux centimètres, il n'est pas cherché.
pub struct Couches {
    faces: Vec<Face>,
    cases: Table<u64, Vec<u32>>,
}
fn cle(x: i32, y: i32, z: i32) -> u64 {
    let v = |i: i32| u64::from(i.wrapping_add(1 << 20) as u32 & 0x1fffff);
    v(x) << 42 | v(y) << 21 | v(z)
}
fn rang(v: f32) -> i32 {
    entier((v / PORTEE).floor())
}
impl Couches {
    pub fn new(indices: &[u32], modele: &Pieces) -> Self {
        let mut faces = Vec::new();
        let mut cases: Table<u64, Vec<u32>> = table(0);
        for (t, &piece) in indices.as_chunks::<3>().0.iter().zip(&modele.piece) {
            if piece == SANS_PIECE {
                continue;
            }
            let [a, b, c] = t.map(|s| modele.pos[modele.noeud[s as usize] as usize]);
            let n = vectoriel(b - a, c - a);
            let l = longueur(n);
            if l.is_nan() || l <= 1e-12 {
                continue;
            }
            let n = n * (1. / l);
            let f = faces.len() as u32;
            faces.push(Face { a, b, c, n, piece });
            let etendue = |a, b, c| rang(min(min(a, b), c))..=rang(max(max(a, b), c));
            // Demi-diagonale d'une case : un grand panneau oblique n'entre que
            // dans celles que son plan traverse.
            let demi = 0.5 * PORTEE * (n.x.abs() + n.y.abs() + n.z.abs()) + 1e-6;
            let milieu = |i: i32| (i as f32 + 0.5) * PORTEE;
            for x in etendue(a.x, b.x, c.x) {
                for y in etendue(a.y, b.y, c.y) {
                    for z in etendue(a.z, b.z, c.z) {
                        let m = p(milieu(x), milieu(y), milieu(z));
                        if prod(m - a, n).abs() <= demi {
                            cases.entry(cle(x, y, z)).or_default().push(f);
                        }
                    }
                }
            }
        }
        Self { faces, cases }
    }
    pub fn jeu(&self, p: P, n: P, piece: u32) -> f32 {
        let mut m = PORTEE * PORTEE;
        let l = longueur(n) * 0.7;
        let autour = |v: f32| {
            let r = rang(v);
            r.saturating_sub(1)..=r.saturating_add(1)
        };
        for x in autour(p.x) {
            for y in autour(p.y) {
                for z in autour(p.z) {
                    let Some(case) = self.cases.get(&cle(x, y, z)) else {
                        continue;
                    };
                    for &i in case {
                        let f = &self.faces[i as usize];
                        if f.piece == piece || prod(f.n, n) < l {
                            continue;
                        }
                        let d = prod(p - f.a, f.n);
                        if d * d >= m {
                            continue;
                        }
                        let w = proche(p, f.a, f.b, f.c);
                        let e = p - melange(f.a, f.b, f.c, &w);
                        m = min(m, prod(e, e));
                    }
                }
            }
        }
        if m < PORTEE * PORTEE { m.sqrt() } else { 1e9 }
    }
}
