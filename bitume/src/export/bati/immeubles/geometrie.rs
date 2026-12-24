//! Anneaux des emprises : aire, onglets, retrait et rectangle englobant.
use super::P2;
use crate::circuit::{max, min};
use ferro::fmath::hypot2;

pub(super) fn surface(p: &[P2]) -> f64 {
    let mut a = 0.;
    for i in 0..p.len() {
        let (p0, q) = (p[i], p[(i + 1) % p.len()]);
        a += p0[0] * q[1] - q[0] * p0[1];
    }
    a / 2.
}
pub(super) fn dedans(p: &[P2], x: f64, z: f64) -> bool {
    let (mut oui, n) = (false, p.len());
    for i in 0..n {
        let (a, b) = (p[i], p[(i + n - 1) % n]);
        if (a[1] > z) != (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0] {
            oui = !oui;
        }
    }
    oui
}
fn croise(a: P2, b: P2, c: P2, d: P2) -> bool {
    let o = |p: P2, q: P2, r: P2| (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    o(a, b, c) * o(a, b, d) < 0. && o(c, d, a) * o(c, d, b) < 0.
}
/// Onglets aux angles. `d` positif rentre l'anneau (aire positive : l'extérieur d'une arête a → b est (dz, −dx)),
/// négatif le sort. Rien pour un rebroussement, dont l'onglet serait démesuré.
pub(super) fn decaler(p: &[P2], d: f64) -> Option<Vec<P2>> {
    let n = p.len();
    let mut q = Vec::with_capacity(n);
    for i in 0..n {
        let (a, b, c) = (p[(i + n - 1) % n], p[i], p[(i + 1) % n]);
        let (mut ux, mut uz, mut vx, mut vz) = (b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]);
        let (lu, lv) = (hypot2(ux, uz), hypot2(vx, vz));
        if lu < 1e-6 || lv < 1e-6 {
            return None;
        }
        ux /= lu;
        uz /= lu;
        vx /= lv;
        vz /= lv;
        let k = 1. + ux * vx + uz * vz;
        if k < 0.12 {
            return None;
        }
        q.push([b[0] + d * (-uz - vz) / k, b[1] + d * (ux + vx) / k]);
    }
    Some(q)
}
/// Anneau rentré de `d`, s'il ne se croise pas, ne se retourne pas et ne s'écrase pas.
pub(super) fn retrait(p: &[P2], d: f64) -> Option<Vec<P2>> {
    let (q, n) = (decaler(p, d)?, p.len());
    if surface(&q) < max(1.5, 0.06 * surface(p)) {
        return None;
    }
    for i in 0..n {
        let j = (i + 1) % n;
        let (dx, dz) = (p[j][0] - p[i][0], p[j][1] - p[i][1]);
        let l = hypot2(dx, dz);
        if (dx * (q[j][0] - q[i][0]) + dz * (q[j][1] - q[i][1])) / l < 0.06 {
            return None;
        }
    }
    for i in 0..n {
        for j in i + 2..n {
            if i == 0 && j == n - 1 {
                continue;
            }
            if croise(q[i], q[(i + 1) % n], q[j], q[(j + 1) % n]) {
                return None;
            }
        }
    }
    // Tout l'anneau rentré reste à d du contour : une aile plus mince que 2 d poserait sa face intérieure dans le
    // plan du mur d'en face.
    let loin = |q: P2, a: P2, b: P2| {
        let (dx, dz) = (b[0] - a[0], b[1] - a[1]);
        let t = max(
            0.,
            min(
                1.,
                ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / (dx * dx + dz * dz),
            ),
        );
        hypot2(q[0] - a[0] - t * dx, q[1] - a[1] - t * dz)
    };
    for i in 0..n {
        let s = q[i];
        let m = [
            (s[0] + q[(i + 1) % n][0]) / 2.,
            (s[1] + q[(i + 1) % n][1]) / 2.,
        ];
        if !dedans(p, s[0], s[1]) {
            return None;
        }
        for j in 0..n {
            let (a, b) = (p[j], p[(j + 1) % n]);
            if min(loin(s, a, b), loin(m, a, b)) < 0.9 * d {
                return None;
            }
        }
    }
    Some(q)
}
/// Rectangle englobant aligné sur une arête, et le toit à deux pans qu'il porte.
#[derive(Clone, Copy, Debug)]
pub(super) struct Cadre {
    aire: f64,
    pub faitage: P2,
    pub travers: P2,
    pub milieu: f64,
    pub demi: f64,
    pub petit: f64,
    pub a0: f64,
    pub a1: f64,
}
/// Rectangle d'aire minimale ; avec une direction imposée, le faîtage la suit.
pub(super) fn cadre(p: &[P2], direction: Option<P2>) -> Option<Cadre> {
    let essais: Vec<Option<P2>> = match direction {
        Some(d) => vec![Some(d)],
        None => (0..p.len())
            .map(|i| {
                let (a, b) = (p[i], p[(i + 1) % p.len()]);
                let l = hypot2(b[0] - a[0], b[1] - a[1]);
                (l > 1e-6).then(|| [(b[0] - a[0]) / l, (b[1] - a[1]) / l])
            })
            .collect(),
    };
    let mut meilleur: Option<Cadre> = None;
    for u in essais.into_iter().flatten() {
        let v = [-u[1], u[0]];
        let (mut u0, mut u1) = (f64::INFINITY, f64::NEG_INFINITY);
        let (mut v0, mut v1) = (f64::INFINITY, f64::NEG_INFINITY);
        for q in p {
            let (a, b) = (q[0] * u[0] + q[1] * u[1], q[0] * v[0] + q[1] * v[1]);
            u0 = min(u0, a);
            u1 = max(u1, a);
            v0 = min(v0, b);
            v1 = max(v1, b);
        }
        let (du, dv) = (u1 - u0, v1 - v0);
        if meilleur.is_some_and(|m| du * dv >= m.aire) {
            continue;
        }
        // Faîtage le long du grand côté, sauf direction imposée.
        let long = direction.is_some() || du >= dv;
        meilleur = Some(Cadre {
            aire: du * dv,
            faitage: if long { u } else { v },
            travers: if long { v } else { u },
            milieu: if long { (v0 + v1) / 2. } else { (u0 + u1) / 2. },
            demi: if long { dv } else { du } / 2.,
            petit: min(du, dv),
            a0: if long { u0 } else { v0 },
            a1: if long { u1 } else { v1 },
        });
    }
    meilleur
}
