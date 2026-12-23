//! Limites latérales de la route et index spatial de son axe.
use super::super::Proche;
use crate::circuit::{Parcours, arrondi, max, min};

/// Limites tenues par le circuit ou, à défaut, glissières rapprochées à l'intérieur des virages serrés.
pub(super) fn limites(c: &Parcours) -> [Vec<f64>; 2] {
    if !c.limite_g.is_empty() && !c.limite_d.is_empty() {
        return [c.limite_g.to_vec(), c.limite_d.to_vec()];
    }
    let demi = c.largeur / 2.;
    let fenetre = arrondi(36. / c.pas) as i64;
    let mut cotes = [Vec::with_capacity(c.n), Vec::with_capacity(c.n)];
    for i in 0..c.n {
        let (mut g, mut d) = (c.limite, c.limite);
        for j in -fenetre..=fenetre {
            let k = c
                .courbure
                .lire((i as i64 + j).rem_euclid(c.n as i64) as usize);
            if k > 1e-6 {
                d = min(d, 0.62 / k - 2.);
            } else if k < -1e-6 {
                g = min(g, 0.62 / -k - 2.);
            }
        }
        if c.ouvert {
            let k = c.courbure.lire(i);
            let borne = if k.abs() > 0.005 { 0.68 / k.abs() } else { 1e4 };
            if k > 0. {
                d = min(d, borne);
            } else if k < 0. {
                g = min(g, borne);
            }
        }
        for (cote, v) in cotes.iter_mut().zip([g, d]) {
            let v = if c.ouvert {
                max(demi + 1.8, min(v, demi + 4.5))
            } else {
                max(demi + 3.2, v)
            };
            cote.push(f64::from(v as f32));
        }
    }
    cotes
}

const CASE: f64 = 40.;
/// Échantillons de l'axe rangés par cases de 40 m.
#[derive(Clone, Debug)]
pub struct Index {
    x: Vec<f64>,
    y: Vec<f64>,
    z: Vec<f64>,
    x0: i64,
    x1: i64,
    z0: i64,
    z1: i64,
    debuts: Vec<u32>,
    indices: Vec<u32>,
}
/// Échantillon le plus proche et hauteur pondérée de l'axe alentour.
#[derive(Clone, Copy, Debug)]
pub struct Sonde {
    pub i: Option<usize>,
    pub d: f64,
    pub y: f64,
}
impl From<Sonde> for Proche {
    fn from(s: Sonde) -> Self {
        Self { i: s.i, d: s.d }
    }
}
impl Index {
    pub fn nouveau(c: &Parcours) -> Self {
        let case = |v: f64| (v / CASE).floor() as i64;
        let (mut x0, mut x1, mut z0, mut z1) = (i64::MAX, i64::MIN, i64::MAX, i64::MIN);
        for i in 0..c.n {
            let (x, z) = (case(c.x[i]), case(c.z[i]));
            (x0, x1) = (x0.min(x), x1.max(x));
            (z0, z1) = (z0.min(z), z1.max(z));
        }
        if c.n == 0 {
            (x0, x1, z0, z1) = (0, -1, 0, -1);
        }
        let nz = z1 - z0 + 1;
        let cases = ((x1 - x0 + 1) * nz) as usize;
        let rang = |i: usize| ((case(c.x[i]) - x0) * nz + case(c.z[i]) - z0) as usize;
        let mut debuts = vec![0_u32; cases + 1];
        for i in 0..c.n {
            debuts[rang(i) + 1] += 1;
        }
        for k in 1..=cases {
            debuts[k] += debuts[k - 1];
        }
        let mut curseurs = debuts.clone();
        let mut indices = vec![0; c.n];
        for i in 0..c.n {
            let place = &mut curseurs[rang(i)];
            indices[*place as usize] = i as u32;
            *place += 1;
        }
        Self {
            x: c.x.to_vec(),
            y: c.y.to_vec(),
            z: c.z.to_vec(),
            x0,
            x1,
            z0,
            z1,
            debuts,
            indices,
        }
    }
    /// Échantillons des cases à portée, colonne par colonne : l'ordre fixe les départages et les sommes.
    fn parcourir(&self, x: f64, z: f64, rayon: f64, mut voir: impl FnMut(usize, f64)) {
        let (cx, cz) = ((x / CASE).floor(), (z / CASE).floor());
        let r = (rayon / CASE).ceil();
        let (amin, amax) = (max(cx - r, self.x0 as f64), min(cx + r, self.x1 as f64));
        let (bmin, bmax) = (max(cz - r, self.z0 as f64), min(cz + r, self.z1 as f64));
        if !(amin <= amax && bmin <= bmax) {
            return;
        }
        let nz = self.z1 - self.z0 + 1;
        for a in amin as i64..=amax as i64 {
            let ligne = (a - self.x0) * nz - self.z0;
            let debut = self.debuts[(ligne + bmin as i64) as usize];
            let fin = self.debuts[(ligne + bmax as i64 + 1) as usize];
            for &i in &self.indices[debut as usize..fin as usize] {
                let i = i as usize;
                let (dx, dz) = (self.x[i] - x, self.z[i] - z);
                voir(i, dx * dx + dz * dz);
            }
        }
    }
    /// Plus proche échantillon, et hauteur pondérée par l'inverse de la distance à la puissance 8.
    pub fn sonder(&self, x: f64, z: f64, rayon: f64) -> Sonde {
        let (mut i, mut d2min) = (None, f64::INFINITY);
        let (mut somme, mut poids) = (0., 0.);
        self.parcourir(x, z, rayon, |k, d2| {
            if d2 < d2min {
                d2min = d2;
                i = Some(k);
            }
            let q = d2 + 1.;
            let q2 = q * q;
            let w = 1. / (q2 * q2);
            somme += w * self.y[k];
            poids += w;
        });
        Sonde {
            i,
            d: d2min.sqrt(),
            y: if poids > 0. { somme / poids } else { 0. },
        }
    }
    /// Plus proche échantillon seul.
    pub fn interroger(&self, x: f64, z: f64, rayon: f64) -> Proche {
        let (mut i, mut d2min) = (None, f64::INFINITY);
        self.parcourir(x, z, rayon, |k, d2| {
            if d2 < d2min {
                d2min = d2;
                i = Some(k);
            }
        });
        Proche { i, d: d2min.sqrt() }
    }
    /// Comme [`Self::interroger`], mais sans réponse au-delà du rayon exact.
    pub fn dans_rayon(&self, x: f64, z: f64, rayon: f64) -> Proche {
        let bord = rayon + 1e-7;
        let (mut i, mut d2min) = (None, bord * bord);
        self.parcourir(x, z, rayon, |k, d2| {
            if d2 < d2min {
                d2min = d2;
                i = Some(k);
            }
        });
        let d = d2min.sqrt();
        match i {
            Some(_) if d <= rayon => Proche { i, d },
            _ => Proche {
                i: None,
                d: f64::INFINITY,
            },
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::circuit::{Maths, Options, creer};
    #[test]
    fn la_recherche_bornee_suit_la_recherche_large() {
        let c = creer(42, &Options::default(), Maths::V8).expect("circuit");
        let index = Index::nouveau(&c);
        for k in 0..400 {
            let (x, z) = (
                c.x[k * 3 % c.n] + 37. - k as f64,
                c.z[k * 7 % c.n] - 21. + k as f64 * 0.5,
            );
            let large = index.interroger(x, z, 70.);
            let borne = index.dans_rayon(x, z, 70.);
            if large.d <= 70. {
                assert_eq!((borne.i, borne.d), (large.i, large.d));
            } else {
                assert_eq!((borne.i, borne.d), (None, f64::INFINITY));
            }
            assert_eq!(index.sonder(x, z, 70.).i, large.i);
        }
        let loin = index.sonder(1e7, 1e7, 120.);
        assert_eq!((loin.i, loin.d, loin.y), (None, f64::INFINITY, 0.));
    }
}
