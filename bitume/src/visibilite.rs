//! Champ de vue de Rendu.hpp et portée des lanceurs dans Ombrage.hpp.
use ferro_rendu::V4;

#[repr(C)]
#[derive(Clone, Copy, Default)]
pub struct Champ {
    pub oeil: V4,
    pub plans: [V4; 5],
}
fn vecteur(f: impl Fn(usize) -> f32) -> V4 {
    V4([f(0), f(1), f(2), 0.])
}
fn delta(p: V4, o: V4) -> V4 {
    vecteur(|i| p.0[i] - o.0[i])
}
fn dot(a: V4, b: V4) -> f32 {
    a.0[0] * b.0[0] + a.0[1] * b.0[1] + a.0[2] * b.0[2]
}
fn normaliser(a: V4) -> V4 {
    let n = dot(a, a).sqrt();
    #[cfg(target_os = "macos")]
    {
        let inv = 1. / n;
        vecteur(|i| a.0[i] * inv)
    }
    #[cfg(not(target_os = "macos"))]
    {
        vecteur(|i| a.0[i] / n)
    }
}
impl Champ {
    pub fn ouvrir([oeil, axe, droit, haut]: [V4; 4]) -> Self {
        let x = vecteur(|i| droit.0[i] * droit.0[3]);
        let y = vecteur(|i| haut.0[i] * haut.0[3]);
        let plus = |v: V4| vecteur(|i| axe.0[i] + v.0[i]);
        Self {
            oeil,
            plans: [axe, plus(x), delta(axe, x), plus(y), delta(axe, y)].map(normaliser),
        }
    }
    pub fn contient(&self, p: V4, rayon: f32) -> bool {
        let d = delta(p, self.oeil);
        !self.plans.iter().any(|&n| dot(d, n) < -rayon)
    }
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_champ(champ: &mut Champ, vue: &[V4; 4]) {
    *champ = Champ::ouvrir(*vue);
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_plafond(champ: &mut Champ, vue: &[V4; 3], y: usize, hauteur: usize) {
    if y <= 2 || y >= hauteur {
        return;
    }
    let [axe, haut, decalage] = *vue;
    let plafond = 1. - 2. * (y - 2) as f32 / hauteur as f32 - decalage.0[1];
    champ.plans[4] = normaliser(vecteur(|i| {
        super::reflet::somme(plafond, axe.0[i], -haut.0[3] * haut.0[i])
    }));
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_contient(champ: &Champ, x: f32, y: f32, z: f32, rayon: f32) -> bool {
    champ.contient(V4([x, y, z, 0.]), rayon)
}
#[unsafe(no_mangle)]
pub extern "C" fn bitume_portee(
    d: &V4,
    axes: &[V4; 2],
    rayon: f32,
    portee: f32,
    ombre: bool,
    partage: bool,
) -> bool {
    let limite = portee + rayon + if ombre && partage { 17. } else { 0. };
    if dot(*d, *d) > limite * limite {
        return false;
    }
    !ombre || axes.iter().all(|&n| dot(*d, n).abs() <= 1. + rayon / 68.)
}

pub fn utile(vues: &[Champ], centre: V4, soleil: V4, p: V4, rayon: f32) -> bool {
    if vues.is_empty() {
        return true;
    }
    let longueur = (dot(delta(p, centre), soleil) + 120.).max(0.) + rayon;
    let fin = vecteur(|i| super::reflet::somme(-longueur, soleil.0[i], p.0[i]));
    let marge = rayon + 1.;
    vues.iter().any(|c| {
        let debut = delta(p, c.oeil);
        let fin = delta(fin, c.oeil);
        !c.plans
            .iter()
            .any(|&n| dot(debut, n) < -marge && dot(fin, n) < -marge)
    })
}

#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_ombre_utile(
    vues: *const Champ,
    n: usize,
    scene: &[V4; 3],
    rayon: f32,
) -> bool {
    if n == 0 {
        return true;
    }
    // Le vecteur de vues appartient à Ombrage et reste stable pendant l'appel.
    let vues = unsafe { std::slice::from_raw_parts(vues, n) };
    let [centre, soleil, p] = *scene;
    utile(vues, centre, soleil, p, rayon)
}

#[test]
fn arriere_et_bords() {
    let mut c = Champ::ouvrir([
        V4::default(),
        V4([0., 0., 1., 0.]),
        V4([1., 0., 0., 1.]),
        V4([0., 1., 0., 1.]),
    ]);
    let p = V4([0., 0.75, 1., 0.]);
    assert!(c.contient(p, 0.));
    assert!(!c.contient(V4([0., 0., -1., 0.]), 0.));
    bitume_plafond(
        &mut c,
        &[V4([0., 0., 1., 0.]), V4([0., 1., 0., 1.]), V4::default()],
        52,
        100,
    );
    assert!(!c.contient(p, 0.));
    assert!(utile(&[], V4::default(), V4::default(), p, 0.));
    assert!(utile(&[c], V4::default(), V4([0., 1., 0., 0.]), p, 0.));
}

/// Les cinq plans laissent passer des sphères proches des coins. Tester en
/// complément l'arête commune, sans écarter celles qui touchent le plan proche.
#[unsafe(no_mangle)]
pub extern "C" fn bitume_rayons(v: &[V4; 4], q: &V4, rayon: f32) -> bool {
    let [axe, droit, haut, decalage] = *v;
    let z = dot(*q, axe);
    if z <= rayon {
        return true;
    }
    let largeur = (1. + decalage.0[0].abs()) / droit.0[3];
    let x = dot(*q, droit).abs();
    if x <= largeur * z {
        return true;
    }
    let hauteur = (1. + decalage.0[1].abs()) / haut.0[3];
    let y = dot(*q, haut).abs();
    if y <= hauteur * z {
        return true;
    }
    use super::reflet::somme;
    let t = somme(y, hauteur, somme(x, largeur, z))
        / somme(hauteur, hauteur, somme(largeur, largeur, 1.));
    if x < largeur * t || y < hauteur * t {
        return true;
    }
    let ecart = V4([somme(-largeur, t, x), somme(-hauteur, t, y), z - t, 0.]);
    dot(ecart, ecart) <= (rayon + 0.02) * (rayon + 0.02)
}

#[repr(C)]
struct Tuile {
    centre: [f32; 3],
    rayon: f32,
    premier: u32,
    nombre: u32,
    origine: u32,
    instances: u32,
    genre: u32,
}
#[repr(C)]
struct Donnees {
    sommets: *const [u8; 20],
    nombre: usize,
    indices: *const u32,
    n_indices: usize,
    tuiles: *const Tuile,
    n_tuiles: usize,
    palettes: [*const [u8; 4]; 3],
}

struct Zone {
    centre: V4,
    rayon: f32,
    plage: std::ops::Range<usize>,
}
#[derive(Default)]
struct Limite {
    triangles: Vec<[V4; 3]>,
    zones: Vec<Zone>,
}

impl Limite {
    fn construire(
        sommets: &[[u8; 20]],
        indices: &[u32],
        tuiles: &[Tuile],
        palettes: [Option<&[[u8; 4]]>; 3],
    ) -> Option<Self> {
        let mut limite = Self::default();
        let sec =
            |i: usize| sommets[i][19] == 200 && palettes.iter().flatten().all(|p| p[i][3] == 200);
        let point = |i: usize| {
            let b = &sommets[i];
            vecteur(|j| f32::from_le_bytes(b[4 * j..4 * j + 4].try_into().unwrap()))
        };
        for l in tuiles.iter().filter(|x| x.genre == 1) {
            let debut = limite.triangles.len();
            let groupe = indices
                .get(l.premier as usize..)?
                .get(..l.nombre as usize)?;
            if !groupe.len().is_multiple_of(3) {
                return None;
            }
            for t in groupe.chunks_exact(3) {
                let ids = [t[0] as usize, t[1] as usize, t[2] as usize];
                if ids.iter().any(|&i| i >= sommets.len()) {
                    return None;
                }
                if !ids.into_iter().all(sec) {
                    limite.triangles.push(ids.map(point));
                }
            }
            if debut < limite.triangles.len() {
                limite.zones.push(Zone {
                    centre: vecteur(|j| l.centre[j]),
                    rayon: l.rayon,
                    plage: debut..limite.triangles.len(),
                });
            }
        }
        Some(limite)
    }

    fn premiere_ligne(&self, vue: &[V4; 6], hauteur: usize) -> usize {
        if self.zones.is_empty() {
            return 0;
        }
        let [oeil, axe, droit, haut, decalage, temps] = *vue;
        let champ = Champ::ouvrir([oeil, axe, droit, haut]);
        let mut pic = 0_f32;
        use super::reflet::{bitume_marge_reflet, somme};
        let vertical = vecteur(|j| somme(haut.0[j], haut.0[3], axe.0[j] * decalage.0[1]));
        for zone in &self.zones {
            let portee = 622. + zone.rayon;
            let d = delta(zone.centre, oeil);
            if dot(d, d) > portee * portee || !champ.contient(zone.centre, zone.rayon) {
                continue;
            }
            for triangle in &self.triangles[zone.plage.clone()] {
                let t = triangle.map(|p| delta(p, oeil));
                let y = t.map(|p| dot(p, vertical));
                if y.iter().all(|&x| x <= 0.) {
                    continue;
                }
                let z = t.map(|p| dot(p, axe));
                if z.iter().all(|&x| x <= 0.) {
                    continue;
                }
                // Un triangle coupé par le plan proche impose le reflet entier.
                if z.iter().any(|&x| x < 0.05) {
                    return 0;
                }
                for j in 0..3 {
                    pic = pic.max(y[j] / z[j]);
                }
                if pic >= 1. {
                    return 0;
                }
            }
        }
        let horizon = haut.0[3] * (droit.0[1].abs() / droit.0[3] - axe.0[1]) / haut.0[1].max(0.2);
        let marge = bitume_marge_reflet(pic, horizon, hauteur as f32, temps.0[1]);
        somme(0.5 * (1. - pic), hauteur as f32, -marge).max(0.) as usize
    }
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_limite_creer(d: &Donnees) -> *mut Limite {
    if d.sommets.is_null() || d.indices.is_null() || d.tuiles.is_null() {
        return std::ptr::null_mut();
    }
    // Les tampons appartiennent à Decor et restent valides pendant la copie.
    // Les trois palettes saisonnières absentes sont indiquées par un pointeur nul.
    let limite = unsafe {
        use std::slice::from_raw_parts;
        Limite::construire(
            from_raw_parts(d.sommets, d.nombre),
            from_raw_parts(d.indices, d.n_indices),
            from_raw_parts(d.tuiles, d.n_tuiles),
            d.palettes
                .map(|p| (!p.is_null()).then(|| from_raw_parts(p, d.nombre))),
        )
    };
    limite.map_or(std::ptr::null_mut(), |l| Box::into_raw(Box::new(l)))
}
#[unsafe(no_mangle)]
unsafe extern "C" fn bitume_limite_detruire(p: *mut Limite) {
    if !p.is_null() {
        // Dernière référence du propriétaire natif créé par bitume_limite_creer.
        unsafe { drop(Box::from_raw(p)) };
    }
}
#[unsafe(no_mangle)]
extern "C" fn bitume_premiere_ligne(l: Option<&Limite>, v: &[V4; 6], hauteur: usize) -> usize {
    l.map_or(0, |limite| limite.premiere_ligne(v, hauteur))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn coins_et_plan_proche() {
        let v = [
            V4([0., 0., 1., 0.]),
            V4([1., 0., 0., 1.]),
            V4([0., 1., 0., 1.]),
            V4::default(),
        ];
        assert!(!bitume_rayons(&v, &V4([2., 2., 1., 0.]), 0.1));
        assert!(bitume_rayons(&v, &V4([2., 2., 0.1, 0.]), 0.1));
        assert!(bitume_rayons(&v, &V4([1.01, 1.01, 1., 0.]), 0.1));
    }
    #[test]
    fn quatre_saisons() {
        let t = Tuile {
            centre: [0., 0., 1.],
            rayon: 0.1,
            premier: 0,
            nombre: 3,
            origine: 0,
            instances: 0,
            genre: 1,
        };
        let mut points = [[0u8; 20]; 3];
        for p in &mut points {
            p[19] = 200;
            p[8..12].copy_from_slice(&1f32.to_le_bytes());
        }
        let construire = |palette: Option<&[[u8; 4]]>| {
            Limite::construire(
                &points,
                &[0, 1, 2],
                std::slice::from_ref(&t),
                [None, palette, None],
            )
            .unwrap()
        };
        assert!(construire(None).zones.is_empty());
        let mut palette = [[200; 4]; 3];
        palette[1][3] = 0;
        let l = construire(Some(&palette));
        assert_eq!(l.triangles.len(), 1);
        let vue = [
            V4::default(),
            V4([0., 0., 1., 0.]),
            V4([1., 0., 0., 1.]),
            V4([0., 1., 0., 1.]),
            V4::default(),
            V4([1600., 900., 0., 0.]),
        ];
        assert_eq!(l.premiere_ligne(&vue, 900), 409);
        assert!(Limite::construire(&points, &[0, 1, 3], &[t], [None; 3]).is_none());
    }
}
