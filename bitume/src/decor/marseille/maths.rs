//! Bruits, seuils et repères communs au décor de Marseille.
//!
//! Le décor ne s'évalue qu'à la construction, sous Node 24 : les fonctions `Math` viennent de V8.
pub(super) use crate::circuit::{arrondi, max, min};
pub(super) use ferro::carene::{Triangle, V};
pub(super) use ferro::fmath::{
    hypot2, hypot3,
    v8::{asin, atan2, cos, exp, sin},
};
pub(super) use std::f64::consts::PI;

pub(super) fn borner(v: f64, bas: f64, haut: f64) -> f64 {
    if v < bas {
        bas
    } else if v > haut {
        haut
    } else {
        v
    }
}
pub(super) fn melange(a: f64, b: f64, t: f64) -> f64 {
    a + (b - a) * t
}
/// Marche lissée ; `bas` peut dépasser `haut`.
pub(super) fn lisse(bas: f64, haut: f64, x: f64) -> f64 {
    let t = borner((x - bas) / (haut - bas), 0., 1.);
    t * t * (3. - 2. * t)
}
pub(super) fn plus_petit<const N: usize>(v: [f64; N]) -> f64 {
    v.into_iter().fold(f64::INFINITY, min)
}

/// Tirage dans [0, 1] haché de deux entiers, ramenés sur 32 bits comme par `| 0`.
pub(super) fn hache(a: i64, b: i64) -> f64 {
    let melanger = |h: u32| ((h >> 16) ^ h).wrapping_mul(0x45d9f3b);
    let h = (a as u32).wrapping_mul(2654435761) ^ (b as u32).wrapping_mul(40503);
    let h = melanger(melanger(h));
    f64::from(((h >> 16) ^ h) & 0x7fff_ffff) / f64::from(0x7fff_ffff)
}
/// Élément tiré par `hache` dans une liste.
pub(super) fn tirer<T: Copy, const N: usize>(liste: &[T; N], tirage: f64) -> T {
    // Un tirage égal à 1, une fois sur deux milliards, sort de la liste d'origine : le dernier élément le remplace.
    liste[((tirage * N as f64) as usize).min(N - 1)]
}
fn bruit(x: f64, z: f64) -> f64 {
    let (ix, iz) = (x.floor(), z.floor());
    let (fx, fz) = (x - ix, z - iz);
    let sx = fx * fx * (3. - 2. * fx);
    let sz = fz * fz * (3. - 2. * fz);
    let (ix, iz) = (ix as i64, iz as i64);
    let (jx, jz) = (ix.wrapping_add(1), iz.wrapping_add(1));
    let (a, b, c, d) = (
        hache(ix, iz),
        hache(jx, iz),
        hache(ix, jz),
        hache(jx, jz),
    );
    a * (1. - sx) * (1. - sz) + b * sx * (1. - sz) + c * (1. - sx) * sz + d * sx * sz
}
fn octaves(nombre: u32, raison: f64, valeur: impl Fn(f64) -> f64) -> f64 {
    let (mut v, mut a, mut f, mut t) = (0., 1., 1., 0.);
    for _ in 0..nombre {
        v += a * valeur(f);
        t += a;
        a *= 0.5;
        f *= raison;
    }
    v / t
}
pub(super) fn fbm(x: f64, z: f64, nombre: u32) -> f64 {
    octaves(nombre, 2.03, |f| bruit(x * f, z * f))
}
pub(super) fn cretes(x: f64, z: f64, nombre: u32) -> f64 {
    octaves(nombre, 2.07, |f| {
        1. - (bruit(x * f, z * f) * 2. - 1.).abs()
    })
}

/// Triangle à normale plate ; une face nulle disparaît.
pub(super) fn face(triangles: &mut Vec<Triangle>, a: V, b: V, c: V) {
    let n = croix(a, b, c);
    let l = hypot3(n[0], n[1], n[2]);
    if l < 1e-10 {
        return;
    }
    let n = n.map(|v| v / l);
    triangles.push([a, b, c, n, n, n]);
}
/// Produit vectoriel des arêtes `ab` et `ac`.
pub(super) fn croix(a: V, b: V, c: V) -> V {
    let u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    let v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    [
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
    ]
}

/// Angles Rz·Ry·Rx d'une primitive tournée vers `avant`, sa face supérieure du côté de `dessus`.
pub(super) fn orienter(avant: V, dessus: V) -> V {
    let unite = |v: V| {
        let l = hypot3(v[0], v[1], v[2]);
        let l = if l == 0. || l.is_nan() { 1. } else { l };
        v.map(|k| k / l)
    };
    let x = unite(avant);
    let p = dessus[0] * x[0] + dessus[1] * x[1] + dessus[2] * x[2];
    let y = unite([
        dessus[0] - p * x[0],
        dessus[1] - p * x[1],
        dessus[2] - p * x[2],
    ]);
    let z2 = x[0] * y[1] - x[1] * y[0];
    [
        atan2(y[2], z2),
        -asin(max(-1., min(1., x[2]))),
        atan2(x[1], x[0]),
    ]
}
