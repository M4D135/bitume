//! Épicéa : verticilles vus de profil. Les branches arrière passent derrière le tronc, les rameaux
//! de devant masquent une partie de l'écorce.
use super::{Botanique, bout, lueur};
use crate::monde::calcul::Calcul;
use std::f32::consts::TAU;

const NIVEAUX: usize = 24;

/// Abscisse du tronc à la hauteur `y`.
fn axe<C: Calcul>(y: f32) -> f32 {
    let t = y * 0.001;
    let courbe = C::somme(7., (7. * t).sin(), 42.);
    C::somme(3., (14. * t).sin(), C::somme(-t, courbe, 546.))
}
/// Rayon du tronc.
fn rayon<C: Calcul>(y: f32) -> f32 {
    let t = C::somme(-y, 0.001, 1.);
    C::somme(7. * t * t * t, t, C::somme(24., t, 1.15))
}
struct Verticille {
    phase: f32,
    hauteur: f32,
}
/// Nœud d'une branche, d'où partent ses aiguilles.
struct Attache {
    x: f32,
    y: f32,
    /// Hauteur relative de l'étage et carré de l'avancement sur la branche.
    f: f32,
    u2: f32,
    face: f32,
    cote: f32,
    soleil: f32,
}

impl<C: Calcul> Botanique<C> {
    pub(super) fn epicea(&mut self) {
        let s = C::somme;
        let etages: [Verticille; NIVEAUX] = std::array::from_fn(|i| Verticille {
            phase: TAU * self.hasard(),
            hauteur: s(13., self.ecart(), s(33.1, i as f32, 207.)),
        });
        for devant in [false, true] {
            if devant {
                self.fut();
            }
            for (i, etage) in etages.iter().enumerate() {
                for j in 0..5 {
                    let (face, cote) = C::sinus_cosinus(s(1.2566371, j as f32, etage.phase));
                    if (face > 0.) == devant {
                        self.branche(i, etage.hauteur, face, cote);
                    }
                }
            }
        }
        for j in 0..46 {
            let (rang, y) = (j as f32, 965. + j as f32);
            let signe = if j & 1 != 0 { 1. } else { -1. };
            let dx = signe * s(-0.20, rang, 12.) * s(0.5, self.hasard(), 0.5);
            let x = s(0.55, dx, axe::<C>(y));
            let largeur = 0.71 + self.hasard();
            let longueur = s(2.2, self.hasard(), 4.3);
            let lumiere = s(0.44, self.hasard(), 0.47);
            self.feuille(x, y, largeur, longueur, 5f32.atan2(dx), lumiere);
        }
    }
    fn fut(&mut self) {
        let s = C::somme;
        for i in 0..50 {
            let y = i as f32 * 20.;
            let r = rayon::<C>(y);
            let pied = bout(axe::<C>(y), y, r);
            let cime = bout(axe::<C>(y + 20.), y + 20., rayon::<C>(y + 20.));
            let lumiere = s(0.15, self.hasard(), 0.20);
            self.tige(pied, cime, lumiere);
            // Écailles verticales, ombre à gauche, accroches à droite.
            for _ in 0..17 {
                let a = s(self.hasard(), 1.89, -0.945);
                let z = s(16., self.hasard(), y);
                let p = s(a, rayon::<C>(z), axe::<C>(z));
                let l = s(self.hasard(), 8., 3.);
                let c = s(0.42, self.ecart(), s(0.16, a, 0.32));
                let cime = bout(s(self.ecart(), 2.8, p), z + l, 0.37);
                self.tige(bout(p, z, s(0.055, r, 0.55)), cime, lueur(c));
            }
        }
        // Restes de rameaux secs sous la première ramure.
        for i in 0..11 {
            let y = s(113., self.hasard(), 117.);
            let x = axe::<C>(y);
            let d = if i & 1 != 0 { 1. } else { -1. } * s(73., self.hasard(), 27.);
            let coude = bout(s(d, 0.53, x), y - 9., 1.2);
            self.tige(bout(x, y, 2.4), coude, 0.25);
            let cime = bout(x + d, s(-20., self.hasard(), y - 7.), 0.34);
            self.tige(coude, cime, 0.42);
        }
    }
    fn branche(&mut self, i: usize, hauteur: f32, face: f32, cote: f32) {
        let s = C::somme;
        let f = i as f32 / 23.;
        let y0 = s(12., self.ecart(), hauteur);
        let x0 = axe::<C>(y0);
        let portee = s(-405., f, 438.) * s(0.24, self.hasard(), 0.76);
        let chute = portee * s(-0.119, f, s(0.057, face, s(0.090, self.hasard(), 0.103)));
        let pointe = s(portee, s(0.072, self.hasard(), 0.008), s(6., f, 4.));
        let courbe = (self.hasard() - 0.31) * portee * 0.083;
        let largeur = s(0.0095, portee, 1.5);
        let exposition = s(
            0.15,
            self.hasard(),
            s(0.064, cote, s(0.10, face, s(0.12, f, 0.29))),
        );
        // Les anciens étages perdent parfois leurs aiguilles.
        let mort = i < 5 && self.hasard() < 0.22;
        let n = 29 - i as i32;
        let (mut x, mut y) = (x0, y0);
        for k in 1..=n {
            let u = k as f32 / n as f32;
            let (v, u2) = (1. - u, u * u);
            let a = s(portee * cote, u, x0);
            let a = s(face * portee * 0.13 * u, v, a);
            let a = s(3., self.ecart(), a);
            let b = s(-(chute * u), s(-0.68, u, 1.68), y0);
            let b = s(-courbe, 4. * u * v, b);
            let b = s(pointe * u2 * u2, u2, b);
            let b = s(4., self.ecart(), b);
            let d = s(largeur, v, 0.37);
            let pied = bout(x, y, d + largeur / n as f32);
            self.tige(pied, bout(a, b, d), lueur(exposition * s(0.38, u, 0.36)));
            (x, y) = (a, b);
            if mort || u < 0.34 * self.hasard() || self.hasard() < 0.06 {
                continue;
            }
            let soleil = lueur(s(0.19, self.ecart(), s(0.17, u, exposition)));
            self.aiguilles(&Attache {
                x,
                y,
                f,
                u2,
                face,
                cote,
                soleil,
            });
        }
    }
    fn aiguilles(&mut self, o: &Attache) {
        let s = C::somme;
        // Les pousses terminales se redressent vers la lumière.
        for _ in 0..3 {
            let dx = s(7., self.hasard(), 3.) * o.cote;
            let dy = s(6., self.hasard(), 2.);
            let angle = s(0.93, self.ecart(), dy.atan2(dx));
            let largeur = s(1.65, self.hasard(), 0.64);
            let longueur = s(5., self.hasard(), 4.);
            let lumiere = lueur(o.soleil * s(0.89, self.hasard(), 0.78));
            let (x, y) = (s(dx, 0.6, o.x), s(dy, 0.5, o.y));
            self.feuille(x, y, largeur, longueur, angle, lumiere);
        }
        // Peignes pendants et asymétriques sur les deux côtés de la branche. Les rayons gardent des
        // trouées jusqu'au fût.
        for flanc in [-1., 1.] {
            if self.hasard() < 0.12 {
                continue;
            }
            let longueur = s(-32., o.f, 58.) * s(0.77, self.hasard(), 0.44) * s(-0.61, o.u2, 1.);
            let ecartement = flanc * s(0.53, o.face.abs(), 0.16);
            let derive = longueur * s(0.34, self.ecart(), s(0.34, o.cote, ecartement));
            let poids = s(0.55, self.hasard(), 0.55);
            let inclinaison = 0.22 * longueur * flanc;
            let (mut px, mut py) = (o.x, o.y);
            for m in 1..=4 {
                let t = 0.25 * m as f32;
                let qx = s(inclinaison * t * (1. - t), 3., s(derive, t, o.x));
                let qy = s(-(longueur * t), s(0.36, t - 1., poids), o.y);
                let angle = (qy - py).atan2(qx - px);
                let (cx, cy) = (0.5 * (px + qx), 0.5 * (py + qy));
                let jour = lueur(o.soleil * s(-0.57, t, 1.08) * s(0.61, self.hasard(), 0.72));
                let taille = s(-0.41, t, 1.) * s(0.37, self.hasard(), 0.77);
                self.feuille(
                    cx,
                    cy,
                    3.8 * taille,
                    s(0.17, longueur, 1.5),
                    angle,
                    lueur(0.63 * jour),
                );
                for z in 0..4 {
                    let sens = if z & 1 != 0 { 1. } else { -1. };
                    let orient = s(sens, s(1.13, self.hasard(), 0.41), angle);
                    let aile = taille * s(7., self.hasard(), 4.);
                    let (sinus, cosinus) = C::sinus_cosinus(orient);
                    let hx = s(3., self.ecart(), s(cosinus * aile, 0.72, cx));
                    let hy = s(5., self.ecart(), s(sinus * aile, 0.72, cy));
                    let largeur = s(1.72 * taille, self.hasard(), 0.53);
                    let lumiere = lueur(jour * s(1.08, self.hasard(), 0.59));
                    self.feuille(hx, hy, largeur, aile, orient, lumiere);
                }
                (px, py) = (qx, qy);
            }
        }
    }
}
