//! Essaims des rives herbeuses. Ils utilisent le même programme graphique que les animaux.
use super::{Faune, InstanceDecor, Vue};
use crate::monde::Abords;
use crate::monde::calcul::{Calcul, V3, distance, max, min, produit_scalaire, sinus_puis_cosinus};
use ferro_rendu::V4;
use std::f32::consts::{FRAC_PI_2, TAU};

#[repr(C)]
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Sommet {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub normale: u32,
    pub teinte: u32,
}
const INDIVIDUS: usize = 9;
/// Neuf insectes de six triangles, dont les deux côtés sont visibles.
pub type Essaim = [Sommet; INDIVIDUS * 6 * 3];
/// Copies d'un maillage dans un essaim.
const COPIES: usize = 11;
/// Instances d'une commande.
const BLOC: usize = 4 * COPIES;
const _: () = assert!(size_of::<Essaim>() < 4096 && BLOC * size_of::<InstanceDecor>() < 4096);

fn bruit(mut x: u32) -> f32 {
    x = (x ^ (x >> 16)).wrapping_mul(0x7feb352d);
    x = (x ^ (x >> 15)).wrapping_mul(0x846ca68b);
    (x ^ (x >> 16)) as f32 * (1. / 4294967296.)
}
/// Maillage d'un essaim à l'une des quatre poses du battement.
pub fn ailes<C: Calcul>(pose: u32) -> Essaim {
    let mut sortie = [Sommet::default(); INDIVIDUS * 6 * 3];
    let (triangles, _) = sortie.as_chunks_mut::<3>();
    let coder = |x: f32| x.round_ties_even() as i32 as u32 & 1023;
    let mut triangles = triangles.iter_mut();
    let mut triangle = |coins: [V3; 3]| {
        let [a, b, c] = coins;
        let v = C::normaliser(C::croix(b - a, c - a)) * 511.;
        let normale = coder(v.x) | coder(v.y) << 10 | coder(v.z) << 20;
        if let Some(t) = triangles.next() {
            *t = coins.map(|p| Sommet {
                x: p.x,
                y: p.y,
                z: p.z,
                normale,
                teinte: 0,
            });
        }
    };
    let s = C::somme;
    for i in 0..INDIVIDUS as u32 {
        let g = i * 23 + 1;
        let rang = i as f32;
        let (sinus, cosinus) = C::sinus_cosinus(s(rang, 2.399963, bruit(g) * 0.65));
        let r = 0.27 * ((rang + 0.5) / 9.).sqrt();
        let centre = V3::new(r * cosinus, 0.47 * (bruit(g + 1) - 0.5), r * sinus);
        let (sinus, cosinus) = C::sinus_cosinus(TAU * bruit(g + 3));
        let taille = 0.022 * s(0.4, bruit(g + 2), 0.76);
        let point = |x: f32, y: f32, z: f32| {
            let v = V3::new(s(cosinus, x, -(sinus * z)), y, s(sinus, x, cosinus * z));
            C::plus(centre, v, taille)
        };
        let nez = point(0.36, 0.03, 0.);
        let queue = point(-0.43, 0., 0.);
        let dos = point(0.01, 0.08, 0.);
        let vol = s(FRAC_PI_2, pose as f32, TAU * bruit(g + 4)).sin();
        for signe in [-1., 1.] {
            let bout = point(-0.27, 0.35 * vol, signe * 0.65);
            let coude = point(0.20, s(0.16, vol, 0.17), signe * 0.33);
            let arriere = point(-0.22, 0., signe * 0.20);
            triangle([nez, coude, arriere]);
            triangle([coude, bout, arriere]);
            triangle([dos, arriere, queue]);
        }
    }
    sortie
}

impl<C: Calcul> Faune<C> {
    /// Pose les essaims sur les rives. L'original ne le demande ni pour Baïkal ni pour la Sierra.
    /// Les appuis viennent du semis d'herbe, sans avancer son tirage.
    pub fn peupler(&mut self, sol: &Abords) {
        self.habitats.clear();
        if self.animaux.is_empty() {
            return;
        }
        for (i, b) in (0u32..).zip(&sol.bandes) {
            if bruit(i.wrapping_add(1991)) > 0.074 {
                continue;
            }
            let milieu = (b.a + b.b + b.c + b.d) * 0.25;
            if distance(b.a, b.b) < 3. || (b.a.y - b.b.y).abs() > 1.3 {
                continue;
            }
            let phase = TAU * bruit(i.wrapping_add(491));
            self.habitats
                .push((milieu + V3::new(0., 1.08, 0.)).avec(phase));
        }
    }
    /// Lieu et phase de chaque essaim.
    pub fn habitats(&self) -> &[V4] {
        &self.habitats
    }

    /// Rend le nombre d'essaims visibles et confie leurs instances à `dessiner`, avec le maillage de
    /// l'instant. `ombres` n'est pas lu : l'hôte n'appelle pas cette fonction pour elles.
    pub fn insectes(
        &self,
        vue: &Vue,
        mut visible: impl FnMut(V3, f32, f32) -> bool,
        mut dessiner: impl FnMut(&Essaim, &[InstanceDecor]),
    ) -> u32 {
        let maximum = match vue.niveau {
            1 => 2,
            2 => 6,
            3 => 60,
            4 => 80,
            _ => return 0,
        };
        if !self.reactions.en_course || vue.saison == 3 || !vue.temps.is_finite() {
            return 0;
        }
        let s = C::somme;
        let maille = &self.cycles[((vue.temps.abs() * 16.) % 4.) as usize & 3];
        let nuit = vue.nuit > 0.55;
        let mut poses = [InstanceDecor::default(); BLOC];
        let (mut n, mut total) = (0, 0);
        for &h in &self.habitats {
            let (lieu, graine) = (V3::de(h), h.0[3]);
            let ecart = vue.oeil - lieu;
            let d2 = produit_scalaire(ecart, ecart);
            if d2 >= 24.2 * 24.2 || !visible(lieu, 3.2, 21.) {
                continue;
            }
            let d = d2.sqrt();
            let pixels = 0.032 * vue.focale / max(1., d - 3.2);
            let fondu = min(min(1., (24.2 - d) / 5.04), (pixels - 0.55) / 0.55);
            let k = fondu * s(-0.64, vue.pluie, 1.);
            if k < 0.01 {
                continue;
            }
            let angle = s(vue.temps, 1.34, graine);
            let (sinus, cosinus) = C::sinus_cosinus(angle);
            let centre = lieu
                + V3::new(
                    1.1 * cosinus,
                    0.38 * s(angle, 0.5, graine).sin(),
                    1.1 * sinus,
                );
            for (i, pose) in poses[n..n + COPIES].iter_mut().enumerate() {
                let phase = s(2.399963, i as f32, angle);
                let cap = s(i as f32, 0.59, phase);
                let (sinus, cosinus) = C::sinus_cosinus(phase);
                // Le choix de la couleur sépare ces deux appels, que clang ne réunit pas.
                let (sinus_cap, cosinus_cap) = sinus_puis_cosinus(cap);
                let position = centre + V3::new(0.25 * cosinus, 0.15 * sinus_cap, 0.25 * sinus);
                let alpha = if nuit {
                    k * s(0.3, s(vue.temps, 2., phase).sin(), 0.7)
                } else {
                    k
                };
                *pose = InstanceDecor {
                    p: position.avec(alpha),
                    a: V4([cosinus_cap, 0., sinus_cap, 1.]),
                    b: V4([0., 1., 0., 1.]),
                    c: V4([-sinus_cap, 0., cosinus_cap, 1.]),
                    teinte: V4(if nuit {
                        [0.65, 0.95, 0.25, 7.]
                    } else {
                        [0.4, 0.29, 0.12, 18.]
                    }),
                };
            }
            n += COPIES;
            if n == BLOC {
                dessiner(maille, &poses);
                n = 0;
            }
            total += 1;
            if total >= maximum {
                break;
            }
        }
        if n > 0 {
            dessiner(maille, &poses[..n]);
        }
        total
    }
}
