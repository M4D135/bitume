//! Comparaison des trajectoires des sondes, changements de forme, efforts et appuis.
//! Les données originales sont ouvertes uniquement après tous les calculs.
use bitume::{
    conduite::{Pneus, Surface},
    suspensions::*,
};
#[derive(Default)]
struct Essai {
    k: usize,
    valeurs: Vec<f64>,
}
impl Sol for Essai {
    fn sonder(&mut self, i: usize, j: usize, o: Point, d: Point, l: f64) -> Impact {
        let n = self.k * 7 + i * 3 + j;
        self.valeurs.extend(o);
        self.valeurs.extend(d);
        self.valeurs.push(l);
        if n.is_multiple_of(7) || self.k.is_multiple_of(19) {
            return Impact::default();
        }
        let distance = l - 0.135 + (n % 15) as f64 / 256.;
        Impact {
            touche: true,
            distance,
            point: std::array::from_fn(|j| o[j] + d[j] * distance),
            normale: [0.04, if n.is_multiple_of(9) { 0.1 } else { 0.998 }, -0.02],
            surface: (n % 3) as u32,
        }
    }
    fn hauteur_vibreur(&self, s: f64, d: f64) -> f64 {
        0.026 + s * 0.00002 - d * 0.0004
    }
    fn forme(&mut self, i: usize, h: f64, qy: f64, qw: f64) {
        self.valeurs.extend([i as f64, h, qy, qw]);
    }
}
fn main() {
    let mut test = Essai::default();
    let mut debut = Vec::new();
    for k in 0..1024 {
        test.k = k;
        debut.push(test.valeurs.len());
        let r = |d: usize| (k % d) as f64;
        let x = k as f64;
        let cap = (r(51) - 25.) / 8.;
        let pose = Pose::nouvelle(
            [0.125 * x, 0., -0.25 * x],
            cap,
            (r(15) - 7.) / 128.,
            (r(17) - 8.) / 128.,
        );
        let mut a = Auto {
            masse: 600. + r(82),
            repartition: 0.44,
            vitesse: [r(25), -0.2, r(9)],
            omega: [0.25, -0.5, 0.125],
            cap,
            devers: (r(13) - 6.) / 128.,
            s: x * 0.25,
            d: (r(21) - 10.) * 0.125,
            braquage: (r(37) - 18.) / 64.,
            en_l_air: 0.2,
            saut_physx: Some(if k % 2 != 0 { 0.15 } else { 0.04 }),
            ..Default::default()
        };
        let mut roues = monoplace(a.masse, a.repartition);
        roues[0].cassee = k % 17 == 0;
        roues[3].cassee = k % 13 == 0;
        if k % 6 == 0 {
            for w in &mut roues {
                w.distant = Some(0.035);
            }
        }
        positionner(&mut a, &mut roues, pose);
        let v = &mut test.valeurs;
        v.push(x);
        v.extend(pose.position);
        v.extend(pose.quaternion);
        v.extend(a.cg);
        v.extend(a.avant);
        v.extend(a.haut);
        v.extend(a.droite);
        suspensions(&mut a, &mut roues, &mut test, 1. / 120.);
        let v = &mut test.valeurs;
        v.extend([
            a.au_sol as f64,
            a.surface as f64,
            a.en_l_air,
            a.saut_physx.unwrap_or(-1.),
        ]);
        let gomme = Gomme {
            pneus: [Pneus::Slicks, Pneus::Inter, Pneus::Pluie, Pneus::Neige][k % 4],
            usure: std::array::from_fn(|i| i as f64 * 0.2),
            adherence_degats: 0.96,
            chaussee: Surface {
                eau: r(11) / 10.,
                neige: r(9) / 8.,
                grele: r(6) / 5.,
                gomme: r(12) / 11.,
            },
        };
        for (i, w) in roues.iter_mut().enumerate() {
            w.capacite = gomme.capacite(i, w, if i < 2 { 1. } else { 1.08 });
            v.extend([
                w.distance,
                w.decalage,
                w.charge,
                w.capacite,
                w.surface as f64,
            ]);
            v.extend(w.vitesse);
            v.extend(w.normale);
            v.extend(w.tangente);
            v.extend(w.droite);
            v.extend(w.point);
        }
        let efforts = Efforts {
            avant: [800., -580.],
            arriere: [-300., 125.],
            resistance: [-120., 7.],
            appui: 1800.,
            retenue: k % 5 == 0,
            frein: 0.6,
            rapport: 1,
            vitesse: if k % 4 == 0 { 0.1 } else { 3. },
            ..Default::default()
        };
        appliquer(&a, pose, &mut roues, efforts, gomme, 1. / 120., |f, p| {
            v.extend(f);
            v.extend(p.unwrap_or_default());
        });
        for w in roues {
            v.extend([w.fx, w.fy, w.capacite]);
        }
    }
    let temoin = std::fs::read(
        std::env::args_os()
            .nth(1)
            .expect("fichier .f64 produit par suspensions-ref.mjs"),
    )
    .unwrap();
    assert_eq!(temoin.len(), test.valeurs.len() * 8);
    let mut ecarts = 0usize;
    for (i, (b, z)) in temoin.chunks_exact(8).zip(&test.valeurs).enumerate() {
        let y = f64::from_le_bytes(b.try_into().unwrap());
        if y.to_bits() != z.to_bits() {
            let k = debut.partition_point(|&d| d <= i) - 1;
            if ecarts < 8 {
                println!("cas {k}, valeur {} · JS {y:?}, Rust {z:?}", i - debut[k]);
            }
            ecarts += 1;
        }
    }
    println!(
        "BITUME · {} valeurs comparées bit à bit · {ecarts} écarts",
        test.valeurs.len()
    );
    if ecarts > 0 {
        std::process::exit(1);
    }
}
