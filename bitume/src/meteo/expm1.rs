//! `Math.expm1` de V8, avec les multiplications-additions fusionnées d'ARM64.
//! Le séchage de la piste et la transition entre deux temps en dépendent.
/* fdlibm (s_expm1.c) : Copyright (C) 1993 by Sun Microsystems, Inc. All rights
 * reserved. Developed at SunSoft, a Sun Microsystems, Inc. business. Permission
 * to use, copy, modify, and distribute this software is freely granted, provided
 * that this notice is preserved. Modified by the V8 project authors. */
const LN2_HAUT: f64 = f64::from_bits(0x3fe62e42fee00000);
const LN2_BAS: f64 = f64::from_bits(0x3dea39ef35793c76);
const INV_LN2: f64 = f64::from_bits(0x3ff71547652b82fe);
const SEUIL: f64 = f64::from_bits(0x40862e42fefa39ef);
const Q: [f64; 5] = [
    f64::from_bits(0xbfa11111111110f4),
    f64::from_bits(0x3f5a01a019fe5585),
    f64::from_bits(0xbf14ce199eaadbb7),
    f64::from_bits(0x3ed0cfca86e65239),
    f64::from_bits(0xbe8afdb76e09c32d),
];
fn puissance(k: i32) -> f64 {
    f64::from_bits(((0x3ff + k) as u64) << 52)
}
#[cfg_attr(
    not(any(not(target_os = "macos"), feature = "reference-node")),
    allow(dead_code)
)]
pub fn expm1(x: f64) -> f64 {
    let mot = (x.to_bits() >> 32) as u32;
    let (negatif, hx) = (mot >> 31 != 0, mot & 0x7fff_ffff);
    if hx >= 0x4043_687a {
        if x.is_nan() {
            return x;
        }
        if negatif {
            return -1.;
        }
        if x > SEUIL {
            return f64::INFINITY;
        }
    }
    let (mut x, mut c, mut k) = (x, 0., 0);
    if hx > 0x3fd6_2e42 {
        let (haut, bas);
        if hx < 0x3ff0_a2b2 {
            if negatif {
                (haut, bas, k) = (x + LN2_HAUT, -LN2_BAS, -1);
            } else {
                (haut, bas, k) = (x - LN2_HAUT, LN2_BAS, 1);
            }
        } else {
            k = INV_LN2.mul_add(x, if negatif { -0.5 } else { 0.5 }) as i32;
            let t = k as f64;
            (haut, bas) = ((-t).mul_add(LN2_HAUT, x), t * LN2_BAS);
        }
        x = haut - bas;
        c = (haut - x) - bas;
    } else if hx < 0x3c90_0000 {
        return x;
    }
    let hfx = 0.5 * x;
    let hxs = x * hfx;
    let r1 = Q.iter().rev().fold(0., |a, &q| hxs.mul_add(a, q));
    let r1 = hxs.mul_add(r1, 1.);
    let t = (-r1).mul_add(hfx, 3.);
    let mut e = hxs * ((r1 - t) / (-x).mul_add(t, 6.));
    if k == 0 {
        return x - x.mul_add(e, -hxs);
    }
    e = x.mul_add(e - c, -c) - hxs;
    match k {
        -1 => 0.5f64.mul_add(x - e, -0.5),
        1 if x < -0.25 => -2. * (e - (x + 0.5)),
        1 => 2f64.mul_add(x - e, 1.),
        1024 => (1. - (e - x)) * 2. * puissance(1023) - 1.,
        _ if k <= -2 || k > 56 => (1. - (e - x)).mul_add(puissance(k), -1.),
        _ if k < 20 => ((1. - puissance(-k)) - (e - x)) * puissance(k),
        _ => ((x - (e + puissance(-k))) + 1.) * puissance(k),
    }
}
