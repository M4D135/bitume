//! Tirages, bruits et repères propres à l'assemblage.
use super::super::calcul::{Vecteur, fraction};
use super::super::{Cadre, cadre};
use crate::circuit::{Parcours, max};

/// Entier de 32 bits d'un nombre de l'ordre du terrain. NaN donne zéro.
fn mot(x: f64) -> u32 {
    x as i64 as u32
}
/// Graine du circuit, NaN si elle manque : les sommes puis les bruits retombent alors sur zéro.
pub(super) fn graine(c: &Parcours) -> f64 {
    c.graine.map_or(f64::NAN, f64::from)
}
/// Tirages mulberry32 du décor ; contrairement à [`super::super::calcul::Hasard`], une graine nulle reste nulle.
#[derive(Clone, Copy, Debug)]
pub(super) struct Alea(u32);
impl Alea {
    pub fn neuf(graine: u32) -> Self {
        Self(graine)
    }
    pub fn tirer(&mut self) -> f64 {
        self.0 = self.0.wrapping_add(0x6d2b_79f5);
        let s = self.0;
        let mut t = (s ^ (s >> 15)).wrapping_mul(s | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        fraction(t ^ (t >> 14))
    }
    /// Couleur éclaircie ou foncée d'un bloc : un tirage par composante.
    pub fn varier(&mut self, c: Vecteur, ampleur: f64) -> Vecteur {
        c.map(|v| max(0., v * (1. + (self.tirer() - 0.5) * ampleur)))
    }
}

pub(super) fn hache(x: f64, z: f64, g: f64) -> f64 {
    hacher(mot(x), mot(z), mot(g).wrapping_mul(2_246_822_519))
}
fn hacher(x: u32, z: u32, sel: u32) -> f64 {
    let h = x.wrapping_mul(374_761_393) ^ z.wrapping_mul(668_265_263) ^ sel;
    let h = (h ^ (h >> 13)).wrapping_mul(1_274_126_177);
    fraction(h ^ (h >> 16))
}
pub(super) fn bruit(x: f64, z: f64, g: f64) -> f64 {
    let (xi, zi) = (x.floor(), z.floor());
    let (fx, fz) = (x - xi, z - zi);
    let u = fx * fx * (3. - 2. * fx);
    let v = fz * fz * (3. - 2. * fz);
    let sel = mot(g).wrapping_mul(2_246_822_519);
    let (i, j, i1, j1) = (mot(xi), mot(zi), mot(xi + 1.), mot(zi + 1.));
    let (a, b) = (hacher(i, j, sel), hacher(i1, j, sel));
    let (c, d) = (hacher(i, j1, sel), hacher(i1, j1, sel));
    a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
/// Somme d'octaves ramenée entre 0 et 1.
pub(super) fn fbm(x: f64, z: f64, g: f64, octaves: u32) -> f64 {
    let (mut somme, mut amp, mut freq) = (0., 0.5, 1.);
    for o in 0..octaves {
        somme += amp * bruit(x * freq, z * freq, g + f64::from(o * 31));
        amp *= 0.5;
        freq *= 2.03;
    }
    somme / (1. - 2. * amp)
}
pub(super) fn melange(a: Vecteur, b: Vecteur, t: f64) -> Vecteur {
    std::array::from_fn(|k| a[k] + (b[k] - a[k]) * t)
}
/// Rotation d'une primitive dont le x local suit le cap `a`.
pub(super) fn cap_rot(a: f64) -> Vecteur {
    [0., -a, 0.]
}
/// Repère à l'indice fractionnaire `i` : un portail peut tomber entre deux échantillons.
pub(super) fn cadre_ouvrage(c: &Parcours, i: f64) -> Cadre {
    if i.fract() == 0. {
        return cadre(c, i as i64);
    }
    let e = c.echantillon(i * c.pas);
    let (sin, cos) = (c.maths.sin(e.cap), c.maths.cos(e.cap));
    Cadre {
        i: cadre(c, i.floor() as i64).i,
        s: i * c.pas,
        x: e.x,
        y: e.y,
        z: e.z,
        a: e.cap,
        t: [cos, 0., sin],
        r: [-sin, 0., cos],
        devers: e.devers,
        k: e.courbure,
    }
}
/// Point à `d` mètres à droite de l'axe et à l'altitude `y`.
pub(super) fn point_plan(f: &Cadre, d: f64, y: f64) -> Vecteur {
    [f.x + f.r[0] * d, y, f.z + f.r[2] * d]
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn bruits_bornes_et_deterministes() {
        for k in 0..200 {
            let v = fbm(f64::from(k) * 0.37 - 20., f64::from(k) * -1.3, 271., 4);
            assert!((0. ..1.).contains(&v));
        }
        assert_eq!(hache(-1., 2., f64::NAN), hache(-1., 2., 0.));
        assert_eq!(bruit(3., -4., 9.), hache(3., -4., 9.));
    }
}
