//! Écrit le flux de controles/fmath-appels.mjs avec les traductions Rust.
use bitume::conduite::transmis;
use ferro::couches::compensation;

fn main() -> std::io::Result<()> {
    let mut graine = 0x2468_ace1_u32;
    let mut entre = |a: f64, b: f64| {
        graine = graine.wrapping_mul(1664525).wrapping_add(1013904223);
        a + (b - a) * (f64::from(graine) / 4294967296.)
    };
    let mut sortie = Vec::new();
    for _ in 0..20000 {
        sortie.push(compensation(
            entre(-60., 5.),
            entre(-2., 40.),
            entre(0.5, 20.),
        ));
    }
    for (t, g, r) in [
        (-19., 18., 5.),
        (-10., 0., 3.),
        (0., 0., 1.),
        (f64::NAN, 18., 5.),
        (f64::INFINITY, 1., 2.),
        (-24., 20., 7.),
    ] {
        sortie.push(compensation(t, g, r));
    }
    for _ in 0..100000 {
        sortie.push(transmis(entre(-20000., 20000.), entre(-500., 12000.)));
    }
    for fx in [0., -0., 1., -1., 1e300, -1e300, f64::from_bits(1)] {
        for cap in [0., -0., 1., 1e-300] {
            sortie.push(transmis(fx, cap));
        }
    }
    let octets: Vec<u8> = sortie
        .iter()
        .flat_map(|v| if v.is_nan() { f64::NAN } else { *v }.to_le_bytes())
        .collect();
    let chemin = std::env::args_os().nth(1).expect("fichier à écrire");
    std::fs::write(chemin, octets)
}
