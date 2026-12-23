//! Tampon synchrone de géométrie partagé par l'export et les clients p65.
//! Positions, normales et paramètres restent en double jusqu'au chargement GPU.
use bitume::carene::{self, Face, Options, Triangle, V};
use std::cell::RefCell;

thread_local! {
    static TABLE: RefCell<Vec<f64>> = const { RefCell::new(Vec::new()) };
}

#[unsafe(no_mangle)]
pub extern "C" fn p65_geometrie_tampon(n: usize) -> *mut f64 {
    TABLE.with_borrow_mut(|v| {
        if n != 0 {
            v.resize(n, 0.);
        }
        v.as_mut_ptr()
    })
}

fn options(v: &[f64]) -> Options {
    Options {
        cotes: v[0] as usize,
        pas: v[1] as usize,
        bouts: v[2] != 0.,
        ferme: v[3] != 0.,
        vif: v[4].is_finite().then_some(v[4]),
        interieur: v[5] as u8,
        ouverture: v[6].is_finite().then_some([v[6], v[7], v[8]]),
        node: false,
    }
}
fn ecrire(v: &mut Vec<f64>, triangles: &[Triangle]) {
    v.extend_from_slice(triangles.as_flattened().as_flattened());
}

fn convertir<const N: usize>(v: &[f64]) -> Option<&[[f64; N]]> {
    let (a, b) = v.as_chunks::<N>();
    b.is_empty().then_some(a)
}
fn triangles(v: &[f64]) -> Option<&[Triangle]> {
    let (a, b) = convertir::<3>(v)?.as_chunks::<6>();
    b.is_empty().then_some(a)
}

fn appliquer(op: u32, v: &mut Vec<f64>) -> Option<()> {
    match op {
        0 | 1 => {
            let (params, donnees) = v.split_at_checked(10)?;
            let o = options(params);
            let n = params[9] as usize;
            let resultat = if op == 0 {
                carene::carene(convertir::<6>(donnees)?, o)
            } else {
                let (points, rayons) = donnees.split_at_checked(n.checked_mul(3)?)?;
                carene::tube(convertir::<3>(points)?, rayons, o)
            };
            v.clear();
            ecrire(v, &resultat);
        }
        2 => {
            let (&vif, entree) = v.split_first()?;
            let (faces, reste): (&[Face], _) = convertir::<3>(entree)?.as_chunks::<3>();
            if !reste.is_empty() {
                return None;
            }
            let resultat = carene::lisser(faces, vif);
            v.clear();
            ecrire(v, &resultat);
        }
        3 => {
            let b = carene::boite(triangles(v)?);
            v.clear();
            v.extend_from_slice(b.as_flattened());
        }
        4 => {
            let (param, entree) = v.split_at_checked(6)?;
            let b = param[0].is_finite().then(|| {
                [
                    param[..3].try_into().unwrap(),
                    param[3..].try_into().unwrap(),
                ]
            });
            let (t, c, s) = carene::normaliser(triangles(entree)?, b);
            v.clear();
            v.extend(c);
            v.extend(s);
            ecrire(v, &t);
        }
        5 => {
            let (param, entree) = v.split_at_checked(12)?;
            let [a, b, c, o]: [V; 4] = convertir::<3>(param)?.try_into().ok()?;
            let t = carene::transformer(triangles(entree)?, [a, b, c], o);
            v.clear();
            ecrire(v, &t);
        }
        6 => {
            let t = carene::miroir(triangles(v)?);
            v.clear();
            ecrire(v, &t);
        }
        7 if v.len() >= 3 => {
            let x = carene::monotone(&v[1..])(v[0]);
            v.clear();
            v.push(x);
        }
        8 if v.len() >= 13 => {
            let s = carene::profil(convertir::<6>(&v[1..])?)(v[0]);
            v.clear();
            v.extend(s);
        }
        9 if v.len() == 7 => {
            let p = carene::point_section(v[1..].try_into().ok()?, v[0]);
            v.clear();
            v.extend(p);
        }
        _ => return None,
    }
    Some(())
}
#[unsafe(no_mangle)]
pub extern "C" fn p65_geometrie(op: u32) -> i32 {
    TABLE.with_borrow_mut(|v| {
        if appliquer(op, v).is_none() {
            return -1;
        }
        v.len().try_into().unwrap_or(-1)
    })
}
