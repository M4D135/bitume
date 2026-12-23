//! Klaxons.hpp : trois avertisseurs calculés d'avance, cinq voix.
use super::{HZ64, Plateforme, mini, serrer};
use std::f64::consts::PI;
use std::sync::atomic::{AtomicU32, AtomicUsize, Ordering};

pub struct Pavillons {
    pub sons: [Vec<f32>; 3],
}

struct Coup {
    debut: f64,
    duree: f64,
    /// Zéro : l'ancien avertisseur mécanique.
    note: f64,
    niveau: f64,
    graine: u32,
}

const TROMPE: [f64; 12] = [
    0.62, 0.95, 0.72, 0.44, 0.28, 0.18, 0.12, 0.075, 0.05, 0.03, 0.018, 0.01,
];
const MECANIQUE: [f64; 12] = [
    1., 0.82, 0.76, 0.54, 0.39, 0.28, 0.20, 0.14, 0.09, 0.055, 0.03, 0.018,
];

fn ajouter<P: Plateforme>(d: &mut [f32], coup: Coup) {
    let Coup {
        debut,
        duree,
        note,
        niveau,
        mut graine,
    } = coup;
    const TAU: f64 = 2. * PI;
    let ancien = note == 0.;
    let spectre = if ancien { &MECANIQUE } else { &TROMPE };
    let a = 1. - (-TAU * 4200. / HZ64).exp();
    let b = 1. - (-TAU * 650. / HZ64).exp();
    let fin = d.len().min(((debut + duree) * HZ64).ceil() as usize);
    let (mut phase, mut souffle, mut grave) = (0f64, 0f64, 0f64);
    let premier = (debut * HZ64).ceil() as usize;
    for (i, sortie) in d.iter_mut().enumerate().take(fin).skip(premier) {
        let t = i as f64 / HZ64 - debut;
        graine = graine.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
        souffle = P::fma64(
            a,
            f64::from(graine) / 2_147_483_648. - 1. - souffle,
            souffle,
        );
        grave = P::fma64(b, souffle - grave, grave);
        let pression = (-t / 0.008).exp();
        let f = if ancien {
            P::fma64(110. * (1. - (-t / 0.025).exp()), (-t / 0.3).exp(), 225.)
        } else {
            note * P::fma64(-0.012, pression, 1.)
        };
        phase += TAU * f * P::fma64(0.001, grave, 1.) / HZ64;
        if phase >= TAU {
            phase -= TAU;
        }
        let (s, c) = P::sin_cos64(phase);
        let (mut sn, mut cn, mut onde) = (s, c, 0f64);
        for amplitude in spectre {
            onde = P::fma64(*amplitude, sn, onde);
            let suivant = P::fma64(sn, c, cn * s);
            cn = P::fma64(cn, c, -(sn * s));
            sn = suivant;
        }
        let contact = P::fma64(0.14, pression, 0.025) * (souffle - grave);
        let mut x = 1f64;
        for y in [
            t / if ancien { 0.018 } else { 0.006 },
            (duree - t) / if ancien { 0.055 } else { 0.022 },
        ] {
            if y < x {
                x = y;
            }
        }
        let enveloppe = if t <= 0. || t >= duree {
            0.
        } else {
            P::fma64(-0.5, (PI * x).cos(), 0.5)
        };
        let brut = P::fma64(onde, P::fma64(0.018, grave, 1.), contact);
        *sortie = P::fma64(niveau * brut, enveloppe, f64::from(*sortie)) as f32;
    }
}

impl Pavillons {
    pub(super) fn construire<P: Plateforme>() -> Self {
        let mut sons = [0.42, 0.56, 0.96].map(|s: f64| vec![0f32; (s * HZ64).ceil() as usize]);
        let coup = |debut, duree, note, niveau, graine| Coup {
            debut,
            duree,
            note,
            niveau,
            graine,
        };
        ajouter::<P>(&mut sons[0], coup(0., 0.42, 400., 0.55, 0x40c11));
        ajouter::<P>(&mut sons[0], coup(0.006, 0.42 - 0.006, 500., 0.45, 0x50c11));
        ajouter::<P>(&mut sons[1], coup(0., 0.56, 0., 1., 0xa009a));
        let mariage = [
            (0., 0.115, 392.),
            (0.16, 0.115, 493.88),
            (0.32, 0.19, 587.33),
            (0.56, 0.36, 783.99),
        ];
        for ((debut, duree, note), graine) in mariage.into_iter().zip(0x6a71a9e..) {
            ajouter::<P>(&mut sons[2], coup(debut, duree, note, 1., graine));
        }
        for d in &mut sons {
            let mut pic = 0f32;
            for x in d.iter() {
                pic = super::maxi(pic, x.abs());
            }
            for x in d.iter_mut() {
                *x = (f64::from(*x) * (0.85 / f64::from(pic))) as f32;
            }
            if let [premier, .., dernier] = d.as_mut_slice() {
                *premier = 0.;
                *dernier = 0.;
            }
        }
        Self { sons }
    }
}

/// Une voix vide appartient au jeu. Une fois le timbre publié, seul le fil
/// audio en lit les paramètres et la libère à la fin de l'impulsion.
#[derive(Default)]
struct Voix {
    timbre: AtomicU32,
    position: AtomicUsize,
    gauche: AtomicU32,
    droite: AtomicU32,
}

#[derive(Default)]
pub struct Klaxons {
    voix: [Voix; 5],
}

impl Klaxons {
    /// Fil du jeu. Refuse une commande invalide ou une sixième voix.
    pub fn jouer<P: Plateforme>(&self, timbre: i32, niveau: f32, pan: f32) -> bool {
        let valide = niveau > 0. && niveau.is_finite() && pan.is_finite();
        if !(1..=3).contains(&timbre) || !valide {
            return false;
        }
        for v in &self.voix {
            if v.timbre.load(Ordering::Acquire) == 0 {
                let a = (1. + serrer(pan, -1., 1.)) * std::f32::consts::PI * 0.25;
                let g = 0.32 * mini(1., niveau);
                let (sin, cos) = P::sin_cos(a);
                v.position.store(0, Ordering::Relaxed);
                v.gauche.store((g * cos).to_bits(), Ordering::Relaxed);
                v.droite.store((g * sin).to_bits(), Ordering::Relaxed);
                v.timbre.store(timbre as u32, Ordering::Release);
                return true;
            }
        }
        false
    }
    /// Fil audio.
    pub fn melanger<P: Plateforme>(&self, stereo: &mut [f32], actif: bool, banque: &Pavillons) {
        for v in &self.voix {
            let timbre = v.timbre.load(Ordering::Acquire) as usize;
            if timbre == 0 {
                continue;
            }
            let Some(d) = banque.sons.get(timbre - 1) else {
                continue;
            };
            let mut position = v.position.load(Ordering::Relaxed);
            if actif {
                let gauche = f32::from_bits(v.gauche.load(Ordering::Relaxed));
                let droite = f32::from_bits(v.droite.load(Ordering::Relaxed));
                for (s, x) in stereo.chunks_exact_mut(2).zip(&d[position.min(d.len())..]) {
                    s[0] = P::fma(*x, gauche, s[0]);
                    s[1] = P::fma(*x, droite, s[1]);
                    position += 1;
                }
                v.position.store(position, Ordering::Relaxed);
            }
            if !actif || position == d.len() {
                v.timbre.store(0, Ordering::Release);
            }
        }
    }
}
