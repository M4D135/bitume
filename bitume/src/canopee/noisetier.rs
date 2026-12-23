//! Noisetier : rejets de la cépée, des hautes tiges du fond aux branches basses du premier plan.
use super::{Botanique, bout, lueur};
use crate::monde::calcul::Calcul;

/// Cible d'un rejet, flèche de son arc, qui s'ajoute à la hauteur, et lumière.
#[rustfmt::skip]
const REJETS: [[f32; 4]; 20] = [
    [320., 792., 62., 0.66], [565., 854., 43., 0.76], [200., 657., 85., 0.58],
    [708., 766., 54., 0.68], [461., 898., 38., 0.85], [834., 612., 66., 0.66],
    [131., 441., 95., 0.47], [626., 858., 54., 0.79], [389., 696., 77., 0.53],
    [906., 408., 89., 0.63], [121., 250., 93., 0.47], [746., 494., 99., 0.48],
    [275., 373., 108., 0.40], [535., 611., 76., 0.44], [646., 338., 95., 0.52],
    [341., 486., 51., 0.59], [875., 208., 75., 0.38], [224., 142., 56., 0.32],
    [688., 145., 59., 0.37], [484., 301., 43., 0.29],
];

impl<C: Calcul> Botanique<C> {
    pub(super) fn noisetier(&mut self) {
        let s = C::somme;
        for [rx, ry, fleche, clarte] in REJETS {
            let cote = if rx < 450. { -1. } else { 1. };
            let pied = s(34., self.ecart(), s(14., cote, 450.));
            let mut ici = bout(pied, 0., s(5., self.hasard(), 6.));
            let courbe = 76. * self.ecart();
            for i in 1..=9 {
                let t = i as f32 / 9.;
                let b = 4. * t * (1. - t);
                let u = s(b, courbe, s(rx - pied, t, pied));
                let u = s(13., self.ecart(), u);
                let v = s(13., self.ecart(), s(ry, t, b * fleche));
                let fin = s(1. - t, s(3., self.hasard(), 6.), 0.8);
                let suite = bout(u, v, fin);
                self.tige(ici, suite, s(0.33, t, 0.16));
                let axe = (v - ici.y).atan2(u - ici.x);
                ici = suite;
                if i < 3 {
                    continue;
                }
                // Deux ramifications inégales.
                for sens in [-1., 1.] {
                    if i != 9 && self.hasard() < 0.16 {
                        continue;
                    }
                    let a = s(sens, s(0.91, self.hasard(), 0.31), axe);
                    let longueur = s(0.32, t, 0.68) * s(66., self.hasard(), 51.);
                    let jour = s(0.22, self.ecart(), clarte);
                    self.brin(u, v, a, longueur * 0.25, jour);
                }
            }
        }
    }
    /// Chaque brin se redresse à l'extrémité, même sur les tiges retombantes du pourtour.
    fn brin(&mut self, mut px: f32, mut py: f32, mut a: f32, pas: f32, jour: f32) {
        let s = C::somme;
        for j in 0..4 {
            let j = j as f32;
            a += s(0.26, a.cos(), 0.43 * self.ecart());
            let (sinus, cosinus) = C::sinus_cosinus(a);
            let (nx, ny) = (s(pas * 0.81, cosinus, px), s(pas, sinus, py));
            if !(35. ..=989.).contains(&nx) || !(32. ..=987.).contains(&ny) {
                break;
            }
            self.tige(
                bout(px, py, s(-0.39, j, 2.)),
                bout(nx, ny, s(-0.39, j, 1.58)),
                s(0.081, j, 0.22),
            );
            (px, py) = (nx, ny);
            // Les feuilles alternent autour des rameaux courts. Un même panache capte un éclat
            // commun sur sa face haute.
            for k in [-1., 0., 1.] {
                let angle = s(k, s(0.52, self.hasard(), 0.67), a);
                let angle = s(0.38, self.ecart(), angle);
                let (dy, dx) = C::sinus_cosinus(angle);
                let taille = s(31., self.hasard(), 14.);
                let (lx, ly) = (s(0.72 * taille, dx, px), s(taille, dy, py));
                if !(16. ..=1005.).contains(&lx) || !(17. ..=1003.).contains(&ly) {
                    continue;
                }
                let face = s(0.10, dy, s(0.26, self.ecart(), jour));
                let face = s(0.044, j, face) - 0.14;
                self.tige(bout(px, py, 0.85), bout(lx, ly, 0.28), lueur(face - 0.14));
                self.panache([px, py], [lx, ly], angle, face);
            }
        }
    }
    fn panache(&mut self, [px, py]: [f32; 2], [lx, ly]: [f32; 2], angle: f32, face: f32) {
        let s = C::somme;
        for m in 0..10 {
            let part = s(0.087, m as f32, 0.22);
            let signe = if m % 2 != 0 { 1. } else { -1. };
            let direction = s(signe, s(0.97, self.hasard(), 0.48), angle);
            let (ey, ex) = C::sinus_cosinus(direction);
            let taille = s(8., self.hasard(), 5.);
            let rayon = taille * s(0.35, self.hasard(), 0.24);
            let cx = s(0.65 * taille, ex, s(lx - px, part, px));
            let cy = s(0.65 * taille, ey, s(ly - py, part, py));
            let l = s(0.093, ey, s(0.12, part, s(0.21, self.ecart(), face)));
            self.feuille(cx, cy, rayon, taille, direction, lueur(l));
            if self.hasard() < 0.23 {
                let (x, y) = (s(-(0.36 * rayon), ey, cx), s(0.36 * rayon, ex, cy));
                self.feuille(
                    x,
                    y,
                    0.29 * rayon,
                    0.83 * taille,
                    direction,
                    lueur(l + 0.20),
                );
            }
        }
    }
}
