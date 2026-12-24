//! Largeur libre de part et d'autre de la chaussée (`.rails`), pour les caméras de bord de piste : un octet par point
//! de l'axe et par côté, en décimètres au-delà du bord.
use crate::circuit::{Parcours, max, min};
use crate::decor::noyau::{Decor, Index};
use ferro::fmath::v8::{cos, sin};
use std::collections::HashSet;

/// Table du fichier et nombre d'obstacles qui resserrent le couloir.
pub fn mesurer(c: &Parcours, decor: &Decor, retires: Option<&HashSet<u32>>) -> (Vec<u8>, usize) {
    let n = c.n;
    let limite = |s: f64, cote: f64| {
        if c.limite_g.is_empty() {
            c.limite
        } else {
            c.limite_a(s, cote)
        }
    };
    let cotes = [-1., 1.];
    let bord = cotes.map(|cote| -> Vec<f64> {
        (0..n)
            .map(|i| c.largeur_a(i as f64 * c.pas, cote))
            .collect()
    });
    let mut libre = [0, 1].map(|j| -> Vec<f64> {
        (0..n)
            .map(|i| limite(i as f64 * c.pas, cotes[j]) - bord[j][i])
            .collect()
    });
    // La limite de la conduite, ramenée au muret des stands.
    if let Some(v) = &c.stands {
        let j = usize::from(v.cote > 0.);
        for i in 0..n {
            let s = i as f64 * c.pas;
            let dans = [0., c.longueur]
                .iter()
                .any(|t| s + t >= v.debut - 4. && s + t <= v.fin + 4.);
            if dans {
                libre[j][i] = min(libre[j][i], v.d_mur.abs() - 0.3 - bord[j][i]);
            }
        }
    }
    // Puis à l'obstacle le plus proche qui masquerait la vue. Un arc ou un portique enjambe la piste.
    let axe = Index::nouveau(c);
    let mut obstacles = 0;
    for &rang in decor.lots.iter().flat_map(|l| &l.objets) {
        let o = &decor.objets[rang as usize];
        if retires.is_some_and(|r| r.contains(&rang)) || max(max(o.s[0], o.s[1]), o.s[2]) > 100. {
            continue;
        }
        let Some(i) = axe.interroger(o.p[0], o.p[2], 60.).i else {
            continue;
        };
        let (dx, dz) = (o.p[0] - c.x[i], o.p[2] - c.z[i]);
        let (ct, st) = (cos(c.cap[i]), sin(c.cap[i]));
        let d = dz * ct - dx * st;
        let j = usize::from(d > 0.);
        // Demi-encombrement de la boîte tournée (rz·ry·rx) en long, en hauteur et en travers de la piste.
        let angle = |k: usize| if o.r[k].is_nan() { 0. } else { o.r[k] };
        let [cx, cy, cz] = [0, 1, 2].map(|k| cos(angle(k)));
        let [sx, sy, sz] = [0, 1, 2].map(|k| sin(angle(k)));
        let axes = [
            [cy * cz, cy * sz, -sy],
            [sx * sy * cz - cx * sz, sx * sy * sz + cx * cz, sx * cy],
            [cx * sy * cz + sx * sz, cx * sy * sz - sx * cz, cx * cy],
        ];
        let demi = |f: &dyn Fn([f64; 3]) -> f64| {
            (0..3).fold(0., |t, k| t + 0.5 * o.s[k] * f(axes[k]).abs())
        };
        let haut = demi(&|a| a[1]);
        let y = o.p[1] - c.y[i];
        if y + haut < 0.95 || y - haut > 3.4 {
            continue;
        }
        let long = demi(&|a| a[0] * ct + a[2] * st) + 2.;
        let reste = d.abs() - demi(&|a| a[2] * ct - a[0] * st) - bord[j][i];
        if d.abs() < bord[j][i] || reste > 6. {
            continue;
        }
        obstacles += 1;
        let m = (long / c.pas).ceil();
        if !m.is_finite() {
            continue;
        }
        let (m, i, n) = (m as i64, i as i64, n as i64);
        for k in -m..=m {
            let q = if c.ouvert {
                (i + k).clamp(0, n - 1)
            } else {
                (i + k + n) % n
            };
            if let Some(place) = usize::try_from(q).ok().and_then(|q| libre[j].get_mut(q)) {
                *place = min(*place, reste);
            }
        }
    }
    let mut table = (n as u32).to_le_bytes().to_vec();
    for i in 0..n {
        for cote in &libre {
            table.push(max(0., min(255., (10. * cote[i]).floor())) as u8);
        }
    }
    (table, obstacles)
}
