//! Ordre des triangles et silhouettes issus de Rendu::modele.
use ferro_rendu::maillage::Maillage;
pub struct Modele {
    pub matiere: Maillage<12>,
    pub contour: Option<Maillage<4>>,
    pub opaques: usize,
    pub geste: bool,
}
impl Modele {
    pub fn lire(triangles: &[[u32; 12]], cockpit: bool) -> Option<Self> {
        let n = triangles.len();
        if n == 0 || !n.is_multiple_of(3) || n > u32::MAX as usize {
            return None;
        }
        let opaques = triangles
            .iter()
            .position(|v| f32::from_bits(v[9]) < 0.99999)
            .unwrap_or(n);
        if !opaques.is_multiple_of(3) {
            return None;
        }
        let geste = triangles.iter().any(|v| f32::from_bits(v[11]) == 5.5);
        let matiere = Maillage::indexer(triangles.iter().copied(), opaques);
        let contour = (!cockpit && opaques != 0).then(|| {
            Maillage::indexer(
                triangles[..opaques]
                    .iter()
                    .map(|v| [v[0], v[1], v[2], v[11]]),
                0,
            )
        });
        Some(Self {
            matiere,
            contour,
            opaques,
            geste,
        })
    }
}
/// Tranches de Direct3D. 0xffff est réservé à la coupure de bande.
#[repr(C)]
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Plage {
    pub debut: u32,
    pub fin: u32,
    pub base: u32,
}
pub fn plages(indices: &[u32]) -> Option<([Plage; 2], usize)> {
    let n = u32::try_from(indices.len()).ok()?;
    if n == 0 || !n.is_multiple_of(3) {
        return None;
    }
    let mut plages = [Plage::default(); 2];
    let (mut debut, mut bas, mut haut) = (0, u32::MAX, 0u32);
    for (i, t) in indices.chunks_exact(3).enumerate() {
        let min = t[0].min(t[1]).min(t[2]);
        let max = t[0].max(t[1]).max(t[2]);
        if max - min >= 65535 {
            return None;
        }
        if haut.max(max) - bas.min(min) >= 65535 {
            if debut != 0 {
                return None;
            }
            let fin = i as u32 * 3;
            plages[0] = Plage {
                debut,
                fin,
                base: bas,
            };
            (debut, bas, haut) = (fin, min, max)
        } else {
            bas = bas.min(min);
            haut = haut.max(max);
        }
    }
    let j = usize::from(debut != 0);
    plages[j] = Plage {
        debut,
        fin: n,
        base: bas,
    };
    Some((plages, j + 1))
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_indices(
    data: *const u32,
    n: usize,
    limites: &mut [Plage; 2],
    sortie: *mut u16,
) -> u32 {
    if data.is_null() || sortie.is_null() || n > u32::MAX as usize {
        return 0;
    }
    let src = unsafe { std::slice::from_raw_parts(data, n) };
    let Some((p, nombre)) = plages(src) else {
        return 0;
    };
    let dst = unsafe { std::slice::from_raw_parts_mut(sortie, n) };
    *limites = p;
    for r in &p[..nombre] {
        for i in r.debut as usize..r.fin as usize {
            dst[i] = (src[i] - r.base) as u16
        }
    }
    nombre as u32
}
#[test]
fn tranches_direct3d() {
    assert!(plages(&[]).is_none());
    assert!(plages(&[0, 65535, 1]).is_none());
    assert!(plages(&[0, 1, 2, 65536, 65537, 65538, 0, 1, 2]).is_none());
    let data = [1, 2, 65535, 70001, 70002, 70000, 70001, 69998, 69999];
    let mut p = [Plage::default(); 2];
    let mut out = [0; 9];
    let n = unsafe { bitume_indices(data.as_ptr(), 9, &mut p, out.as_mut_ptr()) };
    assert_eq!(n, 2);
    assert_eq!(
        p[1],
        Plage {
            debut: 3,
            fin: 9,
            base: 69998
        }
    );
    assert_eq!(out, [0, 1, 65534, 3, 4, 2, 3, 0, 1]);
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn coutures_et_gants() {
        let mut p = [0u32; 12];
        p[9] = 1f32.to_bits();
        p[11] = 5.5f32.to_bits();
        let mut q = p;
        q[5] = 1f32.to_bits();
        let mut r = p;
        r[0] = (-0.0f32).to_bits();
        let mut v = p;
        v[9] = 0.5f32.to_bits();
        let t = [p, q, r, v, v, v];
        let m = Modele::lire(&t, false).unwrap();
        assert!(m.geste);
        assert_eq!(m.opaques, 3);
        assert_eq!(m.matiere.points.len(), 4);
        assert_eq!(m.contour.unwrap().points.len(), 2);
        assert!(Modele::lire(&t, true).unwrap().contour.is_none());
        assert!(Modele::lire(&t[..4], false).is_none());
        assert!(Modele::lire(&[p, v, v], false).is_none());
    }
}
