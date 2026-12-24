//! Formes de la plage 1-963 et rotations sans allocation, comme controles/web-voiture-formes-ref.mjs.
//!   GRAINE=… voiture_formes SORTIE
use bitume::voiture::formes::{
    angles, angles_dans, angles_pilote_produit, angles_produit, attitude, attitude_dans, euler,
    euler_de, monde, mul, mul_m, produit_dans, table,
};
use std::{env, error::Error, fs};

fn nombre(flux: &mut Vec<u8>, v: f64) {
    let bits = if v.is_nan() {
        0x7ff8_0000_0000_0000
    } else {
        v.to_bits()
    };
    flux.extend(bits.to_le_bytes());
}
fn texte(flux: &mut Vec<u8>, s: &str) {
    let unités: Vec<u16> = s.encode_utf16().collect();
    flux.extend((unités.len() as u32).to_le_bytes());
    for u in unités {
        flux.extend(u.to_le_bytes());
    }
}
/// Versions avec allocation que voiture.js publie : euler, mul, mulM, angles, attitude.
fn publiques(flux: &mut Vec<u8>, [a, b, c]: [f64; 3], n: &[[f64; 3]; 3], v: [f64; 3]) {
    let m = euler(a, b, c);
    let mn = mul_m(&m, n);
    for l in [
        &m[..],
        &[mul(&m, v)],
        &mn,
        &[angles(&m)],
        &[angles(&mn)],
        &attitude(a, b, c),
    ] {
        for x in l.iter().flatten() {
            nombre(flux, *x);
        }
    }
}
fn aplatir(m: &[[f64; 3]; 3]) -> [f64; 9] {
    [
        m[0][0], m[0][1], m[0][2], m[1][0], m[1][1], m[1][2], m[2][0], m[2][1], m[2][2],
    ]
}

fn main() -> Result<(), Box<dyn Error>> {
    let sortie = env::args().nth(1).ok_or("voiture_formes SORTIE")?;
    let graine: u32 = env::var("GRAINE")
        .ok()
        .and_then(|g| g.parse().ok())
        .unwrap_or(20261224);
    let mut flux = Vec::new();
    for (nom, forme) in table() {
        texte(&mut flux, nom);
        for v in forme.centre {
            nombre(&mut flux, v);
        }
        for v in forme.taille {
            nombre(&mut flux, v);
        }
        flux.extend((forme.triangles.len() as u32).to_le_bytes());
        for t in &forme.triangles {
            for v in t.iter().flatten() {
                nombre(&mut flux, *v);
            }
        }
    }
    let mut hasard = ferro::Random(graine);
    let angle =
        |h: &mut ferro::Random| -std::f64::consts::PI + 2. * std::f64::consts::PI * h.unit();
    for i in 0..10_000 {
        let (a, b, c) = (angle(&mut hasard), angle(&mut hasard), angle(&mut hasard));
        let (d, e, f) = (angle(&mut hasard), angle(&mut hasard), angle(&mut hasard));
        let (idx, axe) = ((hasard.unit() * 3.) as usize, (hasard.unit() * 3.) as usize);
        let (cap, tangage, roulis) = (angle(&mut hasard), angle(&mut hasard), angle(&mut hasard));
        let o = [
            2. * hasard.unit() - 1.,
            2. * hasard.unit() - 1.,
            2. * hasard.unit() - 1.,
        ];
        let base = [
            2. * hasard.unit() - 1.,
            2. * hasard.unit() - 1.,
            2. * hasard.unit() - 1.,
        ];
        let (tangage, roulis) = if i % 997 == 0 {
            (None, Some(f64::NAN))
        } else if i % 991 == 0 {
            (Some(0.), None)
        } else {
            (Some(tangage), Some(roulis))
        };
        let a_vec = [a, b, c];
        let mut o9 = [0.; 9];
        euler_de(&mut o9, &a_vec, idx, axe);
        for v in o9 {
            nombre(&mut flux, v);
        }
        let (m, m2) = (euler(a, b, c), euler(d, e, f));
        let (fm, fm2) = (aplatir(&m), aplatir(&m2));
        let mut produit = [0.; 9];
        produit_dans(&mut produit, &fm, &fm2);
        for v in produit {
            nombre(&mut flux, v);
        }
        let mut r = [0.; 3];
        angles_dans(&mut r, &fm);
        for v in r {
            nombre(&mut flux, v);
        }
        angles_produit(&mut r, &fm, &fm2);
        for v in r {
            nombre(&mut flux, v);
        }
        angles_pilote_produit(&mut r, &fm, &fm2);
        for v in r {
            nombre(&mut flux, v);
        }
        let mut att = [0.; 9];
        attitude_dans(&mut att, cap, tangage, roulis);
        for v in att {
            nombre(&mut flux, v);
        }
        let mut p = [0.; 3];
        monde(&mut p, &att, o, base);
        for v in p {
            nombre(&mut flux, v);
        }
        publiques(&mut flux, a_vec, &m2, o);
    }
    // Cas déterminés : tous les axes, le verrouillage et les angles absents.
    for axe in 0..3 {
        for val in [
            0.,
            std::f64::consts::PI / 2.,
            -std::f64::consts::PI / 2.,
            std::f64::consts::PI,
            1.234,
        ] {
            let mut o9 = [0.; 9];
            euler_de(&mut o9, &[val, 0.5, -0.25], 0, axe);
            for v in o9 {
                nombre(&mut flux, v);
            }
        }
    }
    for m in [
        euler(0., std::f64::consts::PI / 2., 0.),
        euler(0., -std::f64::consts::PI / 2., 0.),
        euler(0., 0., 0.),
    ] {
        let mut r = [0.; 3];
        angles_pilote_produit(&mut r, &aplatir(&m), &aplatir(&euler(0., 0., 0.)));
        for v in r {
            nombre(&mut flux, v);
        }
    }
    let mut att = [0.; 9];
    attitude_dans(&mut att, 0.5, None, None);
    for v in att {
        nombre(&mut flux, v);
    }
    let mut p = [0.; 3];
    monde(
        &mut p,
        &[1., 0., 0., 0., 1., 0., 0., 0., 1.],
        [1., 2., 3.],
        [4., 5., 6.],
    );
    for v in p {
        nombre(&mut flux, v);
    }
    let quart = std::f64::consts::PI / 2.;
    let droits = [0., -0., quart, -quart, std::f64::consts::PI, f64::NAN];
    for a in droits {
        for b in droits {
            for c in droits {
                publiques(&mut flux, [a, b, c], &euler(b, c, a), [1., -0., 0.5]);
            }
        }
    }
    fs::write(sortie, flux)?;
    Ok(())
}
