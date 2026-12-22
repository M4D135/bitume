//! Géométrie en simple précision, opération par opération comme l'original.
use super::Sommet;
use std::ops::{Add, Mul, Sub};

#[repr(C)]
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct P {
    pub x: f32,
    pub y: f32,
    pub z: f32,
}
impl Add for P {
    type Output = P;
    fn add(self, b: P) -> P {
        p(self.x + b.x, self.y + b.y, self.z + b.z)
    }
}
impl Sub for P {
    type Output = P;
    fn sub(self, b: P) -> P {
        p(self.x - b.x, self.y - b.y, self.z - b.z)
    }
}
impl Mul<f32> for P {
    type Output = P;
    fn mul(self, k: f32) -> P {
        p(self.x * k, self.y * k, self.z * k)
    }
}
pub(super) const fn p(x: f32, y: f32, z: f32) -> P {
    P { x, y, z }
}

// std::min et std::max : sur un NaN ou une égalité, le premier argument reste.
// f32::min et f32::max choisissent autrement.
pub(super) fn min(a: f32, b: f32) -> f32 {
    if b < a { b } else { a }
}
pub(super) fn max(a: f32, b: f32) -> f32 {
    if a < b { b } else { a }
}
/// Conversion `int(v)` du processeur : hors bornes, x86-64 rend le plus petit
/// entier et arm64 sature.
pub(super) fn entier(v: f32) -> i32 {
    if cfg!(target_arch = "x86_64") && !(-2147483648. ..2147483648.).contains(&v) {
        return i32::MIN;
    }
    v as i32
}
/// `int32_t(std::lround(v))`, avec un `long` de 64 bits. Celui de Windows en a
/// 32 : même résultat tant que `v` y tient, soit à moins de 10 737 m.
pub(super) fn arrondi(v: f32) -> i32 {
    let v = v.round();
    if cfg!(target_arch = "x86_64") && !(-9223372036854775808. ..9223372036854775808.).contains(&v)
    {
        return 0;
    }
    v as i64 as i32
}

pub fn prod(a: P, b: P) -> f32 {
    a.x * b.x + a.y * b.y + a.z * b.z
}
pub fn vectoriel(a: P, b: P) -> P {
    p(
        a.y * b.z - a.z * b.y,
        a.z * b.x - a.x * b.z,
        a.x * b.y - a.y * b.x,
    )
}
pub fn longueur(a: P) -> f32 {
    prod(a, a).sqrt()
}
pub(super) fn dose(a: f32, b: f32, c: f32, w: &[f32; 3]) -> f32 {
    a * w[0] + b * w[1] + c * w[2]
}
pub fn melange(a: P, b: P, c: P, w: &[f32; 3]) -> P {
    p(
        dose(a.x, b.x, c.x, w),
        dose(a.y, b.y, c.y, w),
        dose(a.z, b.z, c.z, w),
    )
}

/// Point le plus proche sur un triangle (Ericson) : poids de a, b et c. En
/// double : un longeron de deux mètres large d'un centimètre y perdrait sinon
/// plusieurs dixièmes de millimètre.
pub fn proche(p: P, a: P, b: P, c: P) -> [f32; 3] {
    let moins = |u: P, v: P| {
        [
            f64::from(u.x) - f64::from(v.x),
            f64::from(u.y) - f64::from(v.y),
            f64::from(u.z) - f64::from(v.z),
        ]
    };
    let par = |u: [f64; 3], v: [f64; 3]| u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
    let (ab, ac, ap) = (moins(b, a), moins(c, a), moins(p, a));
    let (d1, d2) = (par(ab, ap), par(ac, ap));
    if d1 <= 0. && d2 <= 0. {
        return [1., 0., 0.];
    }
    let bp = moins(p, b);
    let (d3, d4) = (par(ab, bp), par(ac, bp));
    if d3 >= 0. && d4 <= d3 {
        return [0., 1., 0.];
    }
    let vc = d1 * d4 - d3 * d2;
    if vc <= 0. && d1 >= 0. && d3 <= 0. {
        let v = (d1 / (d1 - d3)) as f32;
        return [1. - v, v, 0.];
    }
    let cp = moins(p, c);
    let (d5, d6) = (par(ab, cp), par(ac, cp));
    if d6 >= 0. && d5 <= d6 {
        return [0., 0., 1.];
    }
    let vb = d5 * d2 - d1 * d6;
    if vb <= 0. && d2 >= 0. && d6 <= 0. {
        let w = (d2 / (d2 - d6)) as f32;
        return [1. - w, 0., w];
    }
    let va = d3 * d6 - d5 * d4;
    if va <= 0. && d4 - d3 >= 0. && d5 - d6 >= 0. {
        let w = ((d4 - d3) / ((d4 - d3) + (d5 - d6))) as f32;
        return [0., 1. - w, w];
    }
    let s = va + vb + vc;
    // Un NaN prend cette sortie comme une somme nulle.
    if s.is_nan() || s <= 0. {
        return [1., 0., 0.];
    }
    let (v, w) = ((vb / s) as f32, (vc / s) as f32);
    [1. - v - w, v, w]
}
pub fn distance_segment(p: P, a: P, b: P) -> f32 {
    let ab = b - a;
    let l = prod(ab, ab);
    // f32::clamp laisse passer un NaN, comme std::clamp.
    let t = if l > 0. {
        (prod(p - a, ab) / l).clamp(0., 1.)
    } else {
        0.
    };
    longueur(p - (a + ab * t))
}

impl Sommet {
    pub(super) fn normale(&self) -> P {
        p(self.nx, self.ny, self.nz)
    }
    /// Jusqu'à 1, le canal `a` porte l'opacité…
    fn opacite(&self) -> f32 {
        min(self.a, 1.)
    }
    /// … et au-dessus, la part de ciel que les pièces voisines cachent.
    pub(super) fn abri(&self) -> f32 {
        max(self.a, 1.) - 1.
    }
    /// Même aspect, à la normale et à l'abri près.
    pub(super) fn pareil(&self, b: &Sommet) -> bool {
        self.matiere == b.matiere
            && self.groupe == b.groupe
            && self.r == b.r
            && self.g == b.g
            && self.b == b.b
            && self.opacite() == b.opacite()
    }
}
/// Laque, visière et métal poli renvoient le paysage : un reflet y tourne deux
/// fois plus vite que la normale, l'angle permis y est donc moitié moindre.
pub(super) fn brillante(matiere: f32) -> bool {
    (15.8..17.4).contains(&matiere) || (1. ..2.).contains(&matiere)
}
