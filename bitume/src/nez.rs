//! Les quatre profils de src/voiture.js. Les triangles de la robe native
//! sont déjà exprimés dans le repère voiture. Le cockpit reste intact.
//! Les plages de sommets proviennent de natif/macos/export.cjs (d0be5898).
const PROFILS: [(f64, f64); 4] = [(0.38, 0.), (0.82, 0.), (0.62, -1.), (0.62, 1.)];
const SOMMETS: usize = 421_641;
const PIECES: [(usize, usize); 5] = [
    (0, 5640),
    (6840, 33120),
    (81156, 91500),
    (106980, 109716),
    (377481, 378681),
];

pub fn profil(avant: f64, pli: f64) -> u32 {
    if !avant.is_finite() || avant < 0.12 {
        return 0;
    }
    if pli.abs() > 0.13 && pli.abs() > avant * 0.28 {
        return if pli < 0. { 3 } else { 4 };
    }
    if avant < 0.53 { 1 } else { 2 }
}

fn plier(v: &mut [f32; 12], (force, cote): (f64, f64)) {
    if v[0] <= 0.98 {
        return;
    }
    let [x, y, z, nx, ny, nz, ..] = v.map(f64::from);
    let u = ((x - 0.98) / 1.20).clamp(0., 1.25);
    let du = if u > 0. && u < 1.25 { 1. / 1.20 } else { 0. };
    let pli = (1. - (u - 0.49).abs() / 0.27).max(0.);
    let dpli = if pli > 0. {
        if u < 0.49 { 1. / 0.27 } else { -1. / 0.27 }
    } else {
        0.
    };
    let u2 = u * u;
    let recule = 0.57 * force;
    v[0] = (x - recule * u2) as f32;
    v[1] = (y + force * (0.11 * pli * pli - 0.10 * u2 + cote * 0.12 * z * u)) as f32;
    v[2] = (z + cote * 0.29 * force * u2) as f32;
    let xx = 1. - 2. * recule * u * du;
    let yx = force * (0.22 * pli * dpli - 0.20 * u + cote * 0.12 * z) * du;
    let zx = cote * 0.58 * force * u * du;
    let nz = nz - cote * 0.12 * force * u * ny;
    let nx = (nx - yx * ny - zx * nz) / xx;
    let norme = (nx * nx + ny * ny + nz * nz).sqrt();
    if norme > 0. {
        v[3] = (nx / norme) as f32;
        v[4] = (ny / norme) as f32;
        v[5] = (nz / norme) as f32;
    }
}
/// Même opération avant indexation Metal et sur les sommets uniques Direct3D.
pub fn deformer(sommets: &mut [[f32; 12]], indices: Option<&[u32]>, forme: u32) -> bool {
    let Some(&p) = PROFILS.get(forme.wrapping_sub(1) as usize) else {
        return false;
    };
    if indices.map_or(sommets.len(), |i| i.len()) != SOMMETS {
        return false;
    }
    if let Some(ids) = indices {
        if ids.iter().any(|&i| i as usize >= sommets.len()) {
            return false;
        }
        let mut vus = vec![false; sommets.len()];
        for (a, b) in PIECES {
            for &i in &ids[a..b] {
                let k = i as usize;
                if !vus[k] {
                    plier(&mut sommets[k], p);
                    vus[k] = true;
                }
            }
        }
    } else {
        for (a, b) in PIECES {
            for v in &mut sommets[a..b] {
                plier(v, p);
            }
        }
    }
    true
}

/// # Safety
/// `points` désigne n sommets de 48 octets modifiables. `indices` est nul
/// pour la version dépliée ou pointe vers total indices disjoints des points.
#[unsafe(no_mangle)]
pub unsafe extern "C" fn bitume_plier_nez(
    points: *mut [f32; 12],
    n: usize,
    indices: *const u32,
    total: usize,
    forme: u32,
) -> bool {
    if points.is_null() || n == 0 || n > SOMMETS {
        return false;
    }
    let indices = if indices.is_null() {
        None
    } else if total == SOMMETS {
        Some(unsafe { std::slice::from_raw_parts(indices, total) })
    } else {
        return false;
    };
    deformer(
        unsafe { std::slice::from_raw_parts_mut(points, n) },
        indices,
        forme,
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn choix_des_formes() {
        for (avant, pli, attendu) in [
            (0.119, 1., 0),
            (0.12, 0.13, 1),
            (0.53, -0.1, 2),
            (0.7, -0.2, 3),
            (0.6, 0.2, 4),
            (1., 0.28, 2),
        ] {
            assert_eq!(profil(avant, pli), attendu);
        }
    }
    #[test]
    fn cloison_et_normales() {
        let mut v = [0.98f32, 0.1, 0., 0., 1., 0., 0., 0., 0., 0., 0., 0.];
        let sain = v;
        for p in PROFILS {
            plier(&mut v, p);
            assert_eq!(v, sain);
            let mut nez = v;
            nez[0] = 2.18;
            plier(&mut nez, p);
            assert!(nez[0] < 2.);
            assert!((nez[3] * nez[3] + nez[4] * nez[4] + nez[5] * nez[5] - 1.).abs() < 1e-6);
        }
    }
}
