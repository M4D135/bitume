//! Formes de la plage 1-963 et rotations sans allocation, comme controles/web-voiture-formes-ref.mjs.
//!   GRAINE=… voiture_formes SORTIE
use bitume::voiture::formes::{
    angles_dans, angles_pilote_produit, angles_produit, attitude_dans, euler_de, monde,
    produit_dans, table,
};
use ferro::fmath::v8::{cos, sin};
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
fn euler(rx: f64, ry: f64, rz: f64) -> [[f64; 3]; 3] {
    let (cx, sx, cy, sy, cz, sz) = (cos(rx), sin(rx), cos(ry), sin(ry), cos(rz), sin(rz));
    [
        [cz * cy, sz * cy, -sy],
        [cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx],
        [cz * sy * cx + sz * sx, sz * sy * cx - cz * sx, cy * cx],
    ]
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
    fs::write(sortie, flux)?;
    Ok(())
}
