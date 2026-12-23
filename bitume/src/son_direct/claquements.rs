//! Claquements.hpp : banque des treize coups d'échappement et lecteur à six voix.
use super::{HZ64, Plateforme, hasard, maxi, serrer};
use std::f64::consts::PI;

#[derive(Clone, Copy)]
enum Genre {
    Bas,
    Haut,
    Bande,
}

#[derive(Clone, Copy)]
struct Filtre {
    b0: f64,
    b1: f64,
    b2: f64,
    a0: f64,
    a1: f64,
    a2: f64,
    x1: f64,
    x2: f64,
    y1: f64,
    y2: f64,
}
impl Default for Filtre {
    fn default() -> Self {
        Self {
            b0: 1.,
            b1: 0.,
            b2: 0.,
            a0: 1.,
            a1: 0.,
            a2: 0.,
            x1: 0.,
            x2: 0.,
            y1: 0.,
            y2: 0.,
        }
    }
}
impl Filtre {
    fn new<P: Plateforme>(genre: Genre, f: f64, q: f64) -> Self {
        let (s, c) = P::sin_cos64(2. * PI * f / HZ64);
        let alpha = s / (2. * q);
        let (b0, b1, b2) = match genre {
            Genre::Bas => ((1. - c) / 2., 1. - c, (1. - c) / 2.),
            Genre::Haut => ((1. + c) / 2., -(1. + c), (1. + c) / 2.),
            Genre::Bande => (alpha, 0., -alpha),
        };
        Self {
            b0,
            b1,
            b2,
            a0: 1. + alpha,
            a1: -2. * c,
            a2: 1. - alpha,
            ..Self::default()
        }
    }
    #[inline(always)]
    fn appliquer<P: Plateforme>(&mut self, v: f64) -> f64 {
        let entree = P::fma64(self.b2, self.x2, P::fma64(self.b0, v, self.b1 * self.x1));
        let y = P::fma64(-self.a2, self.y2, P::fma64(-self.a1, self.y1, entree)) / self.a0;
        self.x2 = self.x1;
        self.x1 = v;
        self.y2 = self.y1;
        self.y1 = y;
        y
    }
}

fn crete(onde: &mut [f32], cible: f64) {
    let mut pic = 0f32;
    for x in onde.iter() {
        pic = maxi(pic, x.abs());
    }
    if pic > 0. {
        for x in onde {
            *x = (f64::from(*x) * (cible / f64::from(pic))) as f32;
        }
    }
}
fn coup(t: f64, a: f64, b: f64) -> f64 {
    if t < 0. {
        0.
    } else {
        (1. - (-t / a).exp()) * (-t / b).exp()
    }
}

/// synthEchappement de son.js. Quatre détonations, six crépitements, trois
/// ratés du rupteur.
pub struct TimbresEchappement {
    pub sons: [Vec<f32>; 13],
}

struct Atelier {
    graine: u32,
}
impl Atelier {
    fn bruit(&mut self) -> f64 {
        f64::from(hasard(&mut self.graine)) / 2_147_483_648. - 1.
    }
    /// Les sommes sont arrondies en f32 entre deux composantes d'un coup.
    fn ajouter<P: Plateforme>(
        &mut self,
        d: &mut [f32],
        gain: f64,
        mut f: Filtre,
        mut g: Filtre,
        enveloppe: impl Fn(f64) -> f64,
    ) {
        let mut piste: Vec<f32> = (0..d.len())
            .map(|i| {
                let x = g.appliquer::<P>(f.appliquer::<P>(self.bruit()));
                (x * enveloppe(i as f64 / HZ64)) as f32
            })
            .collect();
        crete(&mut piste, 1.);
        for (x, y) in d.iter_mut().zip(piste) {
            *x = P::fma64(gain, f64::from(y), f64::from(*x)) as f32;
        }
    }
}

impl TimbresEchappement {
    pub(super) fn construire<P: Plateforme>() -> Self {
        use Genre::{Bande, Bas, Haut};
        let mut sons: [Vec<f32>; 13] = std::array::from_fn(|i| {
            vec![
                0.;
                match i {
                    0..4 => 8160,
                    4..10 => 3360,
                    _ => 6240,
                }
            ]
        });
        let mut atelier = Atelier {
            graine: 0x2F6B_1D35,
        };
        let neutre = Filtre::default();
        for (v, d) in sons[..4].iter_mut().enumerate() {
            let double = v % 2 == 1;
            let rang = v as f64;
            let second = P::fma64(0.006, rang, 0.016);
            let env = |a: f64, b: f64| {
                move |t: f64| {
                    coup(t, a, b)
                        + if double {
                            0.55 * coup(t - second, a, b * 0.8)
                        } else {
                            0.
                        }
                }
            };
            let f = Filtre::new::<P>(Bas, 85. + 22. * rang, 2.2);
            atelier.ajouter::<P>(d, 0.75, f, neutre, env(0.0015, 0.045));
            let f = Filtre::new::<P>(Bande, 380. + 70. * ((v * 3) % 4) as f64, 3.);
            atelier.ajouter::<P>(d, 0.30, f, neutre, env(0.001, 0.022));
            let (f, g) = (
                Filtre::new::<P>(Haut, 900., 0.7),
                Filtre::new::<P>(Bas, 5200., 0.7),
            );
            atelier.ajouter::<P>(d, 0.40, f, g, |t| {
                (-t / 0.005).exp()
                    + if double && t > second {
                        0.6 * (-(t - second) / 0.004).exp()
                    } else {
                        0.
                    }
            });
            crete(d, 0.95);
        }
        for v in 0..6 {
            let d = &mut sons[4 + v];
            let rang = v as f64;
            let mut instants = [0f64; 4];
            let clics = 2 + v % 3;
            for j in 1..clics {
                let ecart = P::fma64(atelier.bruit(), 0.5, 0.5);
                instants[j] = P::fma64(0.012, ecart, instants[j - 1] + 0.004);
            }
            let f = Filtre::new::<P>(Bande, 1600. + 450. * rang, 1.2);
            atelier.ajouter::<P>(d, 0.6, f, neutre, |t| {
                let mut e = 0f64;
                for (j, instant) in instants[..clics].iter().enumerate() {
                    if t >= *instant {
                        let force = 0.7f64.powf(j as f64);
                        e = P::fma64(force, (-(t - instant) / 0.0012).exp(), e);
                    }
                }
                e
            });
            let f = Filtre::new::<P>(Bas, 230. + 40. * rang, 1.5);
            atelier.ajouter::<P>(d, 0.5, f, neutre, |t| coup(t, 0.001, 0.012));
            crete(d, 0.9);
        }
        for v in 0..3 {
            let d = &mut sons[10 + v];
            let rang = v as f64;
            let f = Filtre::new::<P>(Bas, 160. + 40. * rang, 1.8);
            atelier.ajouter::<P>(d, 0.85, f, neutre, |t| coup(t, 0.004, 0.05));
            let f = Filtre::new::<P>(Bande, 700. + 150. * rang, 0.8);
            atelier.ajouter::<P>(d, 0.20, f, neutre, |t| coup(t, 0.002, 0.02));
            crete(d, 0.9);
        }
        Self { sons }
    }
}

#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Claquement {
    pub numero: u64,
    pub timbre: u32,
    pub niveau: f32,
    pub pan: f32,
    pub coupe: f32,
    pub hauteur: f32,
}
impl Default for Claquement {
    fn default() -> Self {
        Self {
            numero: 0,
            timbre: 0,
            niveau: 0.,
            pan: 0.,
            coupe: 0.,
            hauteur: 1.,
        }
    }
}

/// Dernier coup d'échappement publié pour une voiture.
#[repr(C)]
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Echappement {
    pub numero: u64,
    pub genre: i32,
    pub force: f32,
    pub variante: i32,
    pub hauteur: f32,
}
impl Default for Echappement {
    fn default() -> Self {
        Self {
            numero: 0,
            genre: 0,
            force: 0.,
            variante: 0,
            hauteur: 1.,
        }
    }
}

pub fn ecouter_echappement(e: &Echappement, dedans: bool, distance: f32, pan: f32) -> Claquement {
    let muet = Claquement {
        numero: e.numero,
        ..Claquement::default()
    };
    // Niveau, premier timbre et nombre de variantes de chaque genre.
    let (niveau, debut, nombre) = match e.genre {
        1 => (0.42f32, 0, 4),
        2 => (0.24, 4, 6),
        3 => (0.30, 10, 3),
        _ => return muet,
    };
    // La négation écarte aussi une distance NaN.
    let a_portee = distance >= 0.;
    if e.numero == 0 || !a_portee || !pan.is_finite() || !e.hauteur.is_finite() {
        return muet;
    }
    let attenuation = 1. + distance / 14.;
    let niveau = niveau
        * serrer(e.force, 0., 1.2)
        * if dedans {
            0.7
        } else {
            1. / (attenuation * attenuation)
        };
    let audible = niveau >= 0.004;
    if !audible {
        return muet;
    }
    Claquement {
        numero: e.numero,
        timbre: debut + e.variante as u32 % nombre,
        niveau,
        pan: if dedans {
            0.
        } else {
            0.9 * serrer(pan, -1., 1.)
        },
        coupe: if dedans {
            2600.
        } else {
            serrer(9500. / (1. + distance / 35.), 700., 9500.)
        },
        hauteur: serrer(e.hauteur, 0.8, 1.25),
    }
}

#[derive(Clone, Copy, Default)]
struct Voix {
    /// Rang du timbre joué.
    son: Option<usize>,
    filtre: Filtre,
    gauche: f32,
    droite: f32,
    hauteur: f32,
    position: f32,
    niveau: f32,
}

#[derive(Default)]
pub struct Claquements {
    voix: [Voix; 6],
    lus: [u64; 12],
}
impl Claquements {
    /// Voix libre, sinon la plus éteinte sous 70 % du nouveau niveau.
    fn disponible(&mut self, niveau: f32, banque: &TimbresEchappement) -> Option<&mut Voix> {
        let mut faible = None;
        let mut reste = 0.7 * niveau;
        for (j, v) in self.voix.iter().enumerate() {
            let Some(son) = v.son else {
                faible = Some(j);
                break;
            };
            let energie = v.niveau * (1. - v.position / banque.sons[son].len() as f32);
            if energie < reste {
                reste = energie;
                faible = Some(j);
            }
        }
        self.voix.get_mut(faible?)
    }
    /// Les rangs changent de voiture : repartir de leurs derniers coups.
    pub fn suivre(&mut self, sources: &[Claquement; 12]) {
        self.lus = sources.map(|c| c.numero);
    }
    pub fn melanger<P: Plateforme>(
        &mut self,
        stereo: &mut [f32],
        sources: &[Claquement; 12],
        volume: f32,
        banque: &TimbresEchappement,
    ) {
        let ouvert = volume > 0.;
        if !ouvert {
            self.voix = Default::default();
        }
        let mut departs = 0;
        for (j, c) in sources.iter().enumerate() {
            if c.numero <= self.lus[j] {
                continue;
            }
            // Une impulsion masquée ou reçue en pause est consommée aussi.
            self.lus[j] = c.numero;
            let timbre = c.timbre as usize;
            if !ouvert || c.niveau == 0. || departs == 6 || timbre >= banque.sons.len() {
                continue;
            }
            let Some(v) = self.disponible(c.niveau, banque) else {
                continue;
            };
            let (sin, cos) = P::sin_cos((1. + c.pan) * std::f32::consts::PI * 0.25);
            *v = Voix {
                son: Some(timbre),
                filtre: Filtre::new::<P>(Genre::Bas, f64::from(c.coupe), 0.7),
                gauche: c.niveau * cos,
                droite: c.niveau * sin,
                hauteur: c.hauteur,
                position: 0.,
                niveau: c.niveau,
            };
            departs += 1;
        }
        for v in &mut self.voix {
            let Some(son) = v.son else { continue };
            let onde = &banque.sons[son];
            let fin = onde.len() as f32;
            for s in stereo.chunks_exact_mut(2) {
                let k = v.position as usize;
                let lisible = v.position < fin;
                let Some(&a) = onde.get(k).filter(|_| lisible) else {
                    break;
                };
                let b = onde.get(k + 1).copied().unwrap_or(0.);
                let lu = P::fma(b - a, v.position - k as f32, a);
                let x = volume * v.filtre.appliquer::<P>(f64::from(lu)) as f32;
                s[0] = P::fma(x, v.gauche, s[0]);
                s[1] = P::fma(x, v.droite, s[1]);
                v.position += v.hauteur;
            }
            if v.position >= fin {
                v.son = None;
            }
        }
    }
}
