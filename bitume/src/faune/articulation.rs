//! Pose des membres : cycle du squelette, puis foulée des animaux en fuite.
use super::{Animal, CLES, Faune, InstanceDecor, Position, Reaction, melange3};
use crate::monde::calcul::{Calcul, V3, max, produit_scalaire};
use ferro_rendu::V4;
use std::f32::consts::TAU;

/// Repère de l'animal, à l'échelle.
struct Corps {
    x: V3,
    y: V3,
    z: V3,
}
impl Corps {
    fn nouveau<C: Calcul>(p: &Position, echelle: f32) -> Self {
        let (sa, ca) = C::sinus_cosinus(p.cap);
        let (st, ct) = C::sinus_cosinus(p.pente);
        let (sr, cr) = C::sinus_cosinus(p.roulis);
        let y = V3::new(-ca * st, ct, -sa * st);
        let z = V3::new(-sa, 0., ca);
        Self {
            x: V3::new(ca * ct, st, sa * ct) * echelle,
            y: C::plus(z * sr, y, cr) * echelle,
            z: C::plus(-(y * sr), z, cr) * echelle,
        }
    }
    fn tourner<C: Calcul>(&self, v: V3) -> V3 {
        C::plus(C::plus(self.y * v.y, self.x, v.x), self.z, v.z)
    }
}

impl<C: Calcul> Faune<C> {
    /// Ajoute les instances de l'animal `i`, au détail 0, 1 ou 2.
    pub fn articuler(&mut self, i: u32, p: &Position, t: f32, opacite: f32, detail: usize) {
        let Some(&a) = self.animaux.get(i as usize) else {
            return;
        };
        let detail = detail.min(2);
        let r = self.reaction(i).copied();
        let corps = Corps::nouveau::<C>(p, a.echelle);
        let mut phase = C::somme(t, a.frequence, a.phase);
        if let Some(r) = r {
            phase = C::somme(r.cle_alerte - phase, r.alerte, phase);
        }
        let j = (phase - phase.floor()) * CLES as f32;
        let cle = (j as usize).min(CLES - 1);
        let k = j - cle as f32;
        for n in a.debut[detail]..a.debut[detail + 1] {
            let piece = &self.pieces[n as usize];
            let (g, d) = (&piece.cycle[cle], &piece.cycle[(cle + 1) % CLES]);
            // Mélange sur le petit arc, y compris au retour à la première clé.
            let (V4(q0), V4(q1)) = (g.q, d.q);
            let vers = if C::produit_scalaire4(g.q, d.q) < 0. {
                -k
            } else {
                k
            };
            let mut q = C::normaliser4(V4(std::array::from_fn(|i| {
                C::somme(q0[i], 1. - k, q1[i] * vers)
            })));
            let mut origine = melange3::<C>(g.p, d.p, k);
            if let Some(r) = r.filter(|r| detail > 0 && r.allure > 0.) {
                self.marcher(&a, &r, detail, n, &mut origine, &mut q);
            }
            let piece = &self.pieces[n as usize];
            let centre = p.p + corps.tourner::<C>(origine);
            let (tourne, w) = (V3::de(q), q.0[3]);
            let axe = |v: V3, taille: f32| {
                let rot = C::croix(tourne, v) * 2.;
                let col = C::plus(v, rot, w) + C::croix(tourne, rot);
                let col = corps.tourner::<C>(col) * taille;
                col.avec(1. / max(1e-14, produit_scalaire(col, col)))
            };
            let pigment = self.couleurs[(a.teinte + (n - a.debut[0])) as usize];
            let canal = |bits: u32| {
                let x = ((pigment >> bits) & 255) as f32;
                x * x / (255. * 255.)
            };
            let lot = &mut self.lots[n as usize];
            if lot.is_empty() {
                self.actifs.push(n);
            }
            lot.push(InstanceDecor {
                p: centre.avec(opacite),
                a: axe(V3::new(1., 0., 0.), piece.taille.x),
                b: axe(V3::new(0., 1., 0.), piece.taille.y),
                c: axe(V3::new(0., 0., 1.), piece.taille.z),
                teinte: V4([canal(0), canal(8), canal(16), (pigment >> 24) as f32 / 8.]),
            });
        }
    }

    /// Foulée d'un membre. Les quatre pattes précèdent la queue ; les bipèdes terrestres ont deux
    /// pattes en fin de maillage. Au détail fin, chaque segment distal tourne autour du genou déjà
    /// déplacé.
    fn marcher(
        &self,
        a: &Animal,
        r: &Reaction,
        detail: usize,
        n: u32,
        centre: &mut V3,
        q: &mut V4,
    ) {
        let bipede = a.debut[3] - a.debut[2] < 12;
        let segments = if detail == 2 { 2 } else { 1 };
        let fin = a.debut[detail + 1] - u32::from(detail == 2 && !bipede);
        let nombre = segments * if bipede { 2 } else { 4 };
        if n >= fin || fin - n > nombre {
            return;
        }
        let patte = (nombre - (fin - n)) / segments;
        let deuxieme = segments == 2 && (fin - n) & 1 != 0;
        let decalage = if patte == 1 || patte == 2 { 0.5 } else { 0. };
        let (sinus, cosinus) = C::sinus_cosinus(TAU * (r.foulee + decalage));
        let mut angle = 0.40 * r.allure * sinus;
        let flexion = r.allure * max(0., -cosinus) * if patte < 2 { -0.88 } else { 0.76 };
        if segments == 1 {
            angle = C::somme(flexion, 0.45, angle);
        }
        let s = C::somme;
        let pivot = |indice: u32| {
            let piece = &self.pieces[indice as usize];
            let c = &piece.cycle[0];
            let [x, y, z, w] = c.q.0;
            let axe_y = V3::new(
                2. * s(x, y, -(z * w)),
                s(-2., s(x, x, z * z), 1.),
                2. * s(y, z, x * w),
            );
            C::plus(c.p, axe_y, piece.taille.y * 0.5)
        };
        let mut tourner = |axe: V3, theta: f32| {
            let (x, y) = (centre.x - axe.x, centre.y - axe.y);
            let (sinus, cosinus) = C::sinus_cosinus(theta);
            centre.x = s(-y, sinus, s(x, cosinus, axe.x));
            centre.y = s(x, sinus, s(y, cosinus, axe.y));
        };
        if deuxieme {
            tourner(pivot(n), flexion);
        }
        tourner(pivot(n - u32::from(deuxieme)), angle);
        let demi = 0.5 * (angle + if deuxieme { flexion } else { 0. });
        let (sinus, cosinus) = C::sinus_cosinus(demi);
        let [x, y, z, w] = q.0;
        let tourne = [-y, x, w, -z];
        *q = V4(std::array::from_fn(|i| {
            s(q.0[i], cosinus, tourne[i] * sinus)
        }));
    }
}
